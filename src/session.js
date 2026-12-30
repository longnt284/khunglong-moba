// One place that hides whether the match runs here or on a friend's machine. The oldest member of a room runs it for everybody.
import { Sim, DT } from './sim/sim.js'; import { lineup } from './sim/line.js'; import { IDS } from './sim/champs.js'; import { Net, MAX } from './net/net.js';
const ONLY = new URLSearchParams(location.search).get('net') || undefined; // tests can force one way of meeting
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Bạn mới';
/** on: frame, events, self, board, start(team), lobby(lobby), note(text), version() */
export class Session {
  constructor(on) {
    this.on = on; this.sim = null; this.me = null; this.phase = 'menu'; this.mode = 'solo'; this.lobby = { people: [], level: 0 }; this.acc = 0; this.k = 0; this.paused = false; this.seed = 1; this.saved = null;
    this.net = new Net({ host: (id) => this.rehost(id), message: (id, m) => this.message(id, m), left: (id) => this.gone(id), peer: () => this.on.lobby?.(this.lobby), version: () => this.on.version?.() });
    const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))); let t0 = performance.now(); w.onmessage = () => { const n = performance.now(), d = Math.min(.5, (n - t0) / 1000); t0 = n; this.tick(d * (globalThis.slow ?? 1)); };
  }
  get host() { return this.mode === 'solo' || this.net.isHost; }
  who() { return { pid: this.net.id, name: clean(this.me.name), ch: this.me.ch, team: this.me.team ?? 0 }; }
  // ---- before a match ----------------------------------------------------------------
  solo(me, level) { this.leave(); this.mode = 'solo'; this.me = { ...me, team: me.team ?? 0 }; this.lobby = { people: [this.who()], level }; this.begin(); }
  /** opens a room, or walks into it if someone is already there */
  room(code, me, level) { this.leave(); this.mode = 'room'; this.code = code; this.me = { ...me, team: 0 }; this.phase = 'lobby'; this.lobby = { people: [this.who()], level }; this.net.name = clean(me.name); this.net.open(code, { only: ONLY }); this.on.lobby?.(this.lobby); }
  leave() { this.sim = null; this.saved = null; this.unit = null; this.phase = 'menu'; this.paused = false; this.net.close(); }
  /** changes what I bring: { ch, team, name } */
  change(o) { Object.assign(this.me, o); if (this.mode !== 'room' || this.phase !== 'lobby') return; if (this.host) { this.sit(this.who()); this.share(); } else this.net.send(this.net.host, { k: 'me', i: this.who() }); }
  level(l) { this.lobby.level = l; if (this.phase === 'lobby' && this.host) this.share(); }
  sit(p) { const l = this.lobby.people, i = l.findIndex((q) => q.pid === p.pid), n = (t) => l.filter((q) => q.team === t && q.pid !== p.pid).length; p = { pid: p.pid, name: clean(p.name), ch: IDS.includes(p.ch) ? p.ch : 'rex', team: p.team === 1 ? 1 : 0 }; if (n(p.team) >= 5) p.team = 1 - p.team; if (i >= 0) l[i] = p; else if (l.length < MAX) l.push(p); else return false; return true; }
  share() { this.net.all({ k: 'lobby', l: this.lobby }); this.on.lobby?.(this.lobby); }
  begin() { if (!this.host) return; this.seed = (Math.random() * 1e9) | 0; const slots = lineup(this.lobby.people, this.lobby.level, this.seed); this.sim = new Sim(slots, this.seed); this.run(); this.net.all({ k: 'go' }); }
  run() { this.phase = 'play'; this.paused = false; this.acc = 0; this.k = 0; this.told = false; const u = this.sim.champs.find((c) => c.pid === this.net.id); this.unit = u; this.on.start?.(u ? u.team : 0); this.push(this.sim); }
  /** back to the same room after a match */
  again() { this.sim = null; this.saved = null; if (this.mode === 'solo') return this.begin(); this.phase = 'lobby'; if (this.host) { this.net.all({ k: 'back' }); this.share(); } this.on.lobby?.(this.lobby); }
  // ---- people come and go ------------------------------------------------------------
  rehost(id) {
    if (this.mode !== 'room') return; if (this.net.isHost) {
      this.lobby.people = this.lobby.people.filter((p) => p.pid === this.net.id || this.net.peers.has(p.pid)); if (this.phase === 'play') { const s = this.saved; if (!s) { this.phase = 'lobby'; this.lobby.people = [this.who()]; return this.share(); } for (const c of s.champs) if (c.pid && c.pid !== this.net.id && !this.net.peers.has(c.pid)) { c.pid = null; c.skill = Math.max(1, c.skill); } this.sim = Sim.load(s); this.run(); this.on.note?.('Chủ phòng rời đi, máy bạn chạy tiếp trận'); }
      else { this.sit(this.who()); this.share(); }
    } else { if (this.phase === 'lobby') { this.sim = null; this.net.send(id, { k: 'me', i: this.who() }); } else if (this.phase === 'play') { this.sim = null; this.last = 0; } this.on.lobby?.(this.lobby); }
  }
  gone(id) { if (!this.host) return; const p = this.lobby.people.find((q) => q.pid === id); this.lobby.people = this.lobby.people.filter((q) => q.pid !== id); if (this.sim) this.sim.leave(id); if (p) this.on.note?.(p.name + ' đã rời phòng'); this.share(); }
  message(id, m) {
    if (this.mode !== 'room') return; if (this.net.isHost) {
      if (m.k === 'me' && m.i) { const p = { ...m.i, pid: id }, had = this.lobby.people.some((q) => q.pid === id); if (!had && !('t' in p)) { const n = [0, 1].map((t) => this.lobby.people.filter((q) => q.team === t).length); p.team = n[0] <= n[1] ? 0 : 1; } if (!this.sit(p)) return this.net.send(id, { k: 'full' }); if (!had) this.on.note?.(clean(p.name) + ' vừa vào phòng'); if (this.sim && this.phase === 'play' && !this.sim.champs.some((c) => c.pid === id)) { const q = this.lobby.people.find((r) => r.pid === id); if (this.sim.seat(id, q.name, q.ch, q.team)) this.net.send(id, { k: 'go' }); } this.share(); }
      else if (m.k === 'in' && this.sim) this.sim.input(this.sim.champs.find((c) => c.pid === id), m.m || {}); return;
    }
    if (id !== this.net.host) return; if (m.k === 'lobby') { this.lobby = m.l; const p = this.lobby.people.find((q) => q.pid === this.net.id); if (p) { this.me.team = p.team; } this.on.lobby?.(this.lobby); } else if (m.k === 'go') { this.phase = 'play'; this.fresh = true; }
    else if (m.k === 's') { if (this.phase !== 'play' || this.fresh || m.f.t < (this.last || 0) - 1 || !this.last) { this.phase = 'play'; this.fresh = false; this.on.start?.(m.tm); } this.last = m.f.t; this.on.frame(m.f); if (m.me) this.on.self(m.me); } else if (m.k === 'ev') this.on.events(m.e); else if (m.k === 'b') this.on.board(m.b); else if (m.k === 'save') this.saved = m.s;
    else if (m.k === 'back') { this.phase = 'lobby'; this.saved = null; this.last = 0; this.on.lobby?.(this.lobby); } else if (m.k === 'full') { this.on.note?.('Phòng đã đủ mười người'); this.leave(); this.on.lobby?.(this.lobby); }
  }
  // ---- the match ---------------------------------------------------------------------
  send(m) { if (this.phase !== 'play') return; if (this.sim) this.sim.input(this.unit, m); else if (this.mode === 'room') this.net.send(this.net.host, { k: 'in', m }); }
  push(S) { const t = this.unit?.team ?? 0; this.on.board(S.board(t)); this.on.frame(S.frame(t)); if (this.unit) this.on.self(S.self(this.unit)); }
  tick(d) {
    if (this.mode === 'room' && this.phase === 'lobby' && !this.net.isHost && (this.ask = (this.ask || 0) - d) <= 0) { this.ask = 2; if (!this.lobby.people.some((p) => p.pid === this.net.id)) this.net.send(this.net.host, { k: 'me', i: this.who() }); }
    const S = this.sim; if (!S || this.phase !== 'play' || (this.paused && this.mode === 'solo')) return; this.acc += d; let n = 0; while (this.acc >= DT && n++ < 10) { this.acc -= DT; try { S.step(DT); } catch (e) { console.error(e); } } if (this.acc > 1) this.acc = 0; if (!n) return;
    const me = this.unit, t = me?.team ?? 0, ev = S.drain(); if (ev[t].length) this.on.events(ev[t]); this.on.frame(S.frame(t)); if (me) this.on.self(S.self(me)); this.k++; const others = this.mode === 'room' ? S.champs.filter((c) => c.pid !== null && c !== me) : [];
    if (others.length) { for (const c of others) if (ev[c.team].length) this.net.send(c.pid, { k: 'ev', e: ev[c.team] }); if (this.k % 2 === 0) { const F = [null, null]; for (const c of others) this.net.send(c.pid, { k: 's', tm: c.team, f: (F[c.team] ??= S.frame(c.team)), me: S.self(c) }); } if (this.k % 80 === 4) { const s = S.save(); this.net.all({ k: 'save', s }); } }
    if (this.k % 10 === 0 || (S.over >= 0 && !this.told)) { this.told = S.over >= 0; const B = [S.board(0), S.board(1)]; this.on.board(B[t]); for (const c of others) this.net.send(c.pid, { k: 'b', b: B[c.team] }); }
  }
}
