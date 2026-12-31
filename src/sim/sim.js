// The match itself. No drawing, no network: this runs the same in a browser, in a worker and in the tests.
import { World, BUILDINGS, CAMPS, FOUNTAIN, ROUTE, EGG, rng, clamp, along } from './map.js';
import { CHAMPS, spells } from './champs.js';
import { ITEMS, price, isBoot } from './items.js'; import { GEAR } from './gear.js';
import { TROOPS, WILD, HOUSES, BUFFS, PETS, RUN, EYES, HUNT, byLv } from './units.js';
import { think, plan, LEVELS } from './bot.js';

const { sin, cos, hypot, atan2, min, max, abs, PI, sqrt, floor, round } = Math;
export const DT = .05, MAXLV = 18, SIGHT = { champ: 18, tower: 15, minion: 11, nest: 12, egg: 14, ward: 11 }, RECALL = 6;
export const K = { champ: 0, minion: 1, tower: 2, nest: 3, egg: 4, wild: 5, pet: 6, ward: 7 };
/** buildings: they take no skills and never move */
export const built = (e) => K[e.kind] > 1 && K[e.kind] < 5;
/** experience needed to leave a level */
export const need = (lv) => 165 + 62 * (lv - 1);
const CC = { stun: 1, air: 1, root: 1, fear: 1, slow: 1, taunt: 1, sil: 1, blind: 1 }, HARD = { stun: 1, air: 1, fear: 1, taunt: 1 };
const HOOKS = ['stat', 'tick', 'deal', 'take', 'hit', 'skill', 'struck', 'down', 'cast', 'aid', 'crit', 'est', 'fired', 'over', 'after', 'cc', 'warded'];
const wrap = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };
export const turn = (a, b, d) => { const q = wrap(b - a); return abs(q) <= d ? b : wrap(a + (q > 0 ? d : -d)); };
/** state bits that the picture needs */
export const F = { hide: 1, stun: 2, slow: 4, root: 8, unt: 16, big: 32, shield: 64, recall: 128, frost: 256, ember: 512, giga: 1024, ice: 2048, fear: 4096, brush: 8192, locked: 16384, bot: 32768, move: 65536, taunt: 131072, amber: 262144, sil: 524288, blind: 1048576, guard: 2097152, bold: 4194304, bless: 8388608, mark: 16777216, scan: 33554432, off: 67108864 };

let WORLD; export const world = () => (WORLD ||= new World());

export class Sim {
  /** slots: ten of { team, ch, name, pid (null for a bot), lane, lvl (skill of a bot 0..2) } */
  constructor(slots, seed = 1) {
    this.W = world(); this.seed = seed | 0; this.t = 0; this.n = 1; this.rnd = rng(seed); this.units = []; this.by = new Map(); this.champs = []; this.houses = []; this.shots = []; this.zones = []; this.todo = []; this.ev = []; this.over = -1; this.wave = 0; this.next = 12; this.drakes = [0, 0]; this.towers = [0, 0]; this.kills = [0, 0]; this.first = 0; this.look = 0; this.goal = [null, null];
    for (const b of BUILDINGS) this.build(b);
    this.camps = CAMPS.map((c, i) => ({ ...c, i, at: WILD[c.ty].first, live: [], kn: [WILD[c.ty].first, WILD[c.ty].first] }));
    for (const s of slots) this.enlist(s);
  }
  nid() { return this.n++; }
  put(u) { u.id = this.nid(); u.fx = []; u.dead = false; u.see = 3; u.show = 0; u.hurtAt = -99; u.wait = 0; u.yaw ??= 0; this.units.push(u); this.by.set(u.id, u); return u; }
  build(b) { const h = HOUSES[b.kind], u = this.put({ kind: b.kind, team: b.team, lane: b.lane, tier: b.tier, x: b.x, z: b.z, r: h.r, still: 1, el: b.team ? 0 : 1, sp: b.kind }); u.S = { mx: h.hp[b.tier], ad: h.ad ? h.ad[b.tier] : 0, ar: h.ar, mr: h.ar, as: h.as || 0, range: h.range || 0, ms: 0 }; u.hp = u.S.mx; this.houses.push(u); return u; }
  enlist(s) {
    const c = CHAMPS[s.ch], f = FOUNTAIN[s.team], i = this.champs.filter((q) => q.team === s.team).length, a = i * 1.257;
    const u = this.put({ kind: 'champ', team: s.team, ch: s.ch, sp: s.ch, el: c.el, name: s.name, pid: s.pid ?? null, lane: s.lane, skill: s.lvl ?? 1, x: f.x + sin(a) * 3, z: f.z + cos(a) * 3, r: c.r, yaw: s.team ? -2.36 : .785 + PI / 2, lv: 1, xp: 0, gold: 500, earned: 500, items: [], pots: 0, sk: [0, 0, 0, 0], pts: 1, cd: [0, 0, 0, 0], sum: [0, 0], hunt: 0, souls: 0, run: 0, tr: 0, tw: 1, tc: byLv(EYES[0].back, 1), scan: 0, k: 0, d: 0, a: 0, cs: 0, dealt: 0, healed: 0, tanked: 0, streak: 0, multi: 0, g: {}, shoots: !!c.shot, multiAt: -99, hitBy: new Map(), helpBy: new Map(), ord: null, path: null, back: 0, idle: 0, slot: this.champs.length });
    this.champs.push(u); this.stat(u); u.hp = u.S.mx; u.mp = u.S.mm; return u;
  }
  get(id) { return this.by.get(id); }
  /** a person sits down in the seat of a bot: the one they left before, else the wished team, else the team with fewer people */
  seat(pid, name, ch, team) {
    const free = this.champs.filter((c) => c.pid === null), n = [0, 1].map((t) => this.champs.filter((c) => c.team === t && c.pid !== null).length), old = free.find((c) => c.left === name && c.ch === ch), t = team >= 0 && n[team] <= n[1 - team] + 1 ? team : n[0] <= n[1] ? 0 : 1, u = old || free.find((c) => c.team === t && c.ch === ch) || free.find((c) => c.team === t) || free[0]; if (!u) return null; u.bot = u.bot || u.name; u.pid = pid; u.name = name; this.order(u, null); return u;
  }
  /** the seat of someone who went away is played by a bot again */
  leave(pid) { const u = this.champs.find((c) => c.pid === pid); if (!u) return; u.left = u.name; u.pid = null; u.name = u.bot || u.name; u.skill = max(1, u.skill); this.order(u, null); }
  d(a, b) { return hypot(a.x - b.x, a.z - b.z); }
  has(u, k) { for (const f of u.fx) if (f.k === k) return f; return null; }

  // ---- numbers of a champion ------------------------------------------------------
  stat(u) {
    const c = CHAMPS[u.ch], b = c.st, l = u.lv - 1, it = u.it || (u.it = {}), S = u.S || (u.S = {}), old = S.mx || 0;
    if (u.stale !== false) this.refit(u);
    let ms = 0, slow = 0, asp = 0, hpx = 0, adx = 0, vamp = 0, ap = 0, ar = 0, mr = 0, rng = 0, cr = 0, ten = 1 - (it.ten || 0), sund = 0;
    for (const f of u.fx) switch (f.k) { case 'haste': ms += f.v; break; case 'slow': slow = max(slow, f.v); break; case 'asp': asp += f.v; break; case 'hpmax': hpx += f.v; break; case 'ad': adx += f.v; break; case 'vamp': vamp += f.v; break; case 'ap': ap += f.v; break; case 'ar': ar += f.v; break; case 'mr': mr += f.v; break; case 'rng': rng += f.v; break; case 'crit': cr += f.v; break; case 'ten': ten *= 1 - f.v; break; case 'sund': sund += f.n * f.v; }
    const G = this.has(u, 'giga'), dk = 1 + this.drakes[u.team] * .05, dr = this.drakes[u.team] * 4, fr = this.has(u, 'frost'), em = this.has(u, 'ember'); if (this.own(u, 'wind3')) slow *= .7;
    const base = b.ad[0] + b.ad[1] * l; S.bad = ((it.ad || 0) + adx + (G ? 30 : 0)) * dk; S.ad = base * dk + S.bad; S.ap = ((it.ap || 0) + ap + (G ? 45 : 0)) * dk * (1 + (it.amp || 0));
    S.mx = b.hp[0] + b.hp[1] * l + (it.hp || 0) + hpx; S.mm = b.mp[0] + b.mp[1] * l; S.ar = b.ar[0] + b.ar[1] * l + (it.ar || 0) + ar + dr; S.mr = b.mr[0] + b.mr[1] * l + (it.mr || 0) + mr + dr;
    S.asx = b.as[1] * l + (it.as || 0) + asp; S.as = max(.2, min(2.5, b.as[0] * (1 + S.asx))); S.ms = (b.ms + (it.ms || 0)) * (1 + min(.8, ms)) * (1 - slow); S.range = b.range + c.r + rng; S.crit = (it.crit || 0) + cr; S.critd = 1.8 + (it.critd || 0); S.vamp = (it.vamp || 0) + vamp; S.omni = 0; S.haste = (it.haste || 0) + (fr ? 10 : 0); S.pen = it.pen || 0; S.leth = it.leth || 0; S.mpen = it.mpen || 0; S.mleth = it.mleth || 0; S.healp = it.healp || 0; S.ten = 1 - ten;
    S.hpr = (1.5 + l * .12 + (it.regen || 0) / 5 + (em ? 2 + S.mx * .002 : 0)); S.mpr = (1.7 + l * .12 + (it.mreg || 0) / 5 + (fr ? 2.5 : 0)); for (const f of u.hk.stat) f(this, u, S); c.stat?.(this, u, S); S.crit = min(1, S.crit); if (sund) S.ar *= 1 - min(.6, sund);
    if (old && S.mx > old && u.hp > 0 && !hpx) u.hp += S.mx - old; if (u.hp > S.mx) u.hp = S.mx; if (u.mp > S.mm) u.mp = S.mm;
  }
  /** the bag changed: add up its numbers and collect what the items want to hear about */
  refit(u) { const it = u.it, hk = (u.hk = {}); for (const h of HOOKS) hk[h] = []; for (const k in it) delete it[k]; hk.got = hk.vs = 1; for (const id of u.items) { const q = ITEMS[id], g = GEAR[id]; for (const k in q.st) it[k] = k === 'ten' ? 1 - (1 - (it.ten || 0)) * (1 - q.st.ten) : (it[k] || 0) + q.st[k]; if (q.amp) it.amp = q.amp; if (g) { for (const h of HOOKS) if (g[h]) hk[h].push(g[h]); if (g.got) hk.got *= g.got; if (g.shieldmul) hk.vs *= g.shieldmul; } } if (u.hunt === 2) { hk.hit.push(GEAR.hunt0.hit); hk.skill.push(GEAR.hunt0.skill); } u.stale = false; }
  tagged(u, tag) { for (const f of u.fx) if (f.tag === tag) return f; return null; }
  own(u, id) { return u.items.includes(id); }
  /** number of a skill at a rank for this champion */
  val(u, q, r) { const S = u.S; return q.v[min(r, q.v.length) - 1] + (q.ad || 0) * S.ad + (q.bad || 0) * S.bad + (q.ap || 0) * S.ap + (q.hp || 0) * S.mx; }

  // ---- who is where ------------------------------------------------------------------
  /** living enemies of u round a spot, no buildings and no wards */
  foes(u, x, z, r) { const o = []; for (const e of this.units) if (e.team !== u.team && !e.dead && !built(e) && e.kind !== 'ward' && hypot(e.x - x, e.z - z) < r + e.r && !(e.kind === 'champ' && this.has(e, 'unt'))) o.push(e); return o; }
  around(u, x, z, r, f) { for (const e of this.foes(u, x, z, r)) f(e); }
  fan(u, yaw, r, arc, f) { for (const e of this.foes(u, u.x, u.z, r)) { const d = this.d(u, e); if (d < u.r + e.r + .3 || abs(wrap(atan2(e.x - u.x, e.z - u.z) - yaw)) < arc / 2 + e.r / max(d, 1)) f(e); } }
  strip(u, yaw, len, w, f) { const s = sin(yaw), c = cos(yaw); for (const e of this.foes(u, u.x, u.z, len + 1)) { const dx = e.x - u.x, dz = e.z - u.z, a = dx * s + dz * c; if (a > -e.r && a < len + e.r && abs(dx * c - dz * s) < w + e.r) f(e); } }
  /** living champions of the same team, u included */
  pals(u, x, z, r, f) { const o = this.champs.filter((e) => e.team === u.team && !e.dead && hypot(e.x - x, e.z - z) < r + e.r); if (f) o.forEach(f); return o; }
  weak(u, r) { return this.pals(u, u.x, u.z, r).sort((a, b) => a.hp / a.S.mx - b.hp / b.S.mx)[0]; }
  /** may this building be hurt yet */
  open(e) {
    if (e.kind === 'tower' && e.tier === 1) return true; const H = this.houses, up = (f) => H.some((h) => h.team === e.team && !h.dead && f(h));
    if (e.kind === 'tower' && e.tier < 4) return !up((h) => h.kind === 'tower' && h.lane === e.lane && h.tier === e.tier - 1); if (e.kind === 'nest') return !up((h) => h.kind === 'tower' && h.lane === e.lane);
    if (e.kind === 'tower') return H.some((h) => h.team === e.team && h.kind === 'nest' && h.dead); return !up((h) => h.kind === 'tower' && h.tier === 4);
  }
  sees(team, e) { return e.team === team || (e.see >> team) & 1; }

  // ---- lasting effects --------------------------------------------------------------
  add(e, f) {
    if (e.dead) return; const cc = CC[f.k], by = f.src && this.by.get(f.src), foe = cc && by && by.team !== e.team;
    if (cc) { if (e.still || e.boss) return; if (f.src && (this.has(e, 'unt') || (foe && this.has(e, 'bold') && f.k !== 'slow'))) return; if (e.wardT > this.t && e.wardBy === f.src) return; if (e.S.ten && f.k !== 'air') f.t *= 1 - e.S.ten; }
    if (foe && by.hk && e.kind === 'champ') for (const q of by.hk.cc) q(this, by, e, f);
    if (f.tag) { const o = e.fx.find((q) => q.k === f.k && q.tag === f.tag); if (o) { if (o.end && f.end) o.end = null; Object.assign(o, f, { t: max(o.t, f.t) }); return o; } }
    if (HARD[f.k] || f.k === 'amber') { e.wind = null; e.cst = null; e.rec = 0; if (e.mv && !e.mv.forced) e.mv = null; if (e.dash) e.dash = null; } if (f.k === 'root' && e.mv && !e.mv.forced) e.mv = null; if (f.k === 'sil') e.cst = null; if (f.k === 'taunt' && e.kind !== 'champ') { e.foe = f.src; e.aid = { id: f.src, t: this.t + f.t }; }
    e.fx.push(f); return f;
  }
  dot(u, e, v, t, ty, tag) { this.add(e, { k: 'dot', dps: v / t, ty, src: u.id, t, tag: tag + u.id, acc: 0 }); }
  shield(u, e, v, t, tag, end) { v *= (1 + (u.S.healp || 0)) * (e.hk?.got || 1); const c = CHAMPS[u.ch]; const f = this.add(e, { k: 'shield', v, t, tag, end }); if (u !== e) { e.helpBy?.set(u.id, this.t); u.healed += v; } if (tag !== 'old') { c?.aided?.(this, u, e, v); if (u.hk) for (const q of u.hk.aid) q(this, u, e, v, 0); } return f; }
  /** quiet: 1 = no words from the champion's own passive, 2 = nor from its items */
  heal(u, e, v, quiet) { if (e.dead) return 0; const c = CHAMPS[u.ch]; v *= (1 + (u.S.healp || 0)) * (e.hk?.got || 1); if (c?.healMod) v *= c.healMod(this, u, e); const g = this.has(e, 'griev'); if (g) v *= 1 - g.v; const a = min(v, e.S.mx - e.hp); e.hp += a; if (a > 1) { this.say(e, 'heal', e.id, round(a)); if (u !== e) { u.healed += a; e.helpBy?.set(u.id, this.t); } } if (!quiet && u !== e) c?.aided?.(this, u, e, v); if (quiet !== 2 && u.hk) for (const q of u.hk.aid) q(this, u, e, v, 1); return a; }
  /** Dilophosaurus: poison that stacks */
  venom(u, e, n) { if (e.still) return; const o = e.fx.find((f) => f.k === 'venom' && f.src === u.id); if (o) { o.n = min(5, o.n + n); o.t = 4; } else this.add(e, { k: 'venom', n, src: u.id, t: 4, acc: 0 }); }
  /** Utahraptor: the third charge goes off */
  charge(u, e) { if (e.kind !== 'champ' || e.dead) return; const o = e.fx.find((f) => f.k === 'charge' && f.src === u.id); if (!o) { this.add(e, { k: 'charge', n: 1, src: u.id, t: 6 }); return; } o.t = 6; if (++o.n < 3) return; e.fx.splice(e.fx.indexOf(o), 1); this.fx('bolt', u.el, e.x, e.z); this.hit(u, e, 30 + 10 * u.lv + u.S.ap * .3, 'm', { quiet: 1 }); this.add(e, { k: 'stun', t: .3, src: u.id }); }
  clearHide(u) { for (let i = u.fx.length; i--;) if (u.fx[i].k === 'hide') u.fx.splice(i, 1); }

  // ---- damage and death ---------------------------------------------------------------
  /** o: basic = a normal blow, crit, quiet = wakes no passive, gear = comes from an item, onhit = a skill that counts as a blow, self = own delayed pain */
  hit(u, e, v, ty, o = {}) {
    if (!e || e.dead || this.over >= 0) return 0; if (e.kind === 'ward') return o.basic && u.kind === 'champ' ? this.chip(u, e) : 0; const S = u.S, hero = e.kind === 'champ', me = u.kind === 'champ', c = me ? CHAMPS[u.ch] : null, house = built(e); if (hero && this.has(e, 'unt') && !o.self) return 0;
    if (hero && me && !o.basic && !o.gear && !o.self) { if (e.wardT > this.t && e.wardBy === u.id) return 0; const w = o.quiet ? null : this.has(e, 'ward'); if (w) { e.fx.splice(e.fx.indexOf(w), 1); e.wardT = this.t + .5; e.wardBy = u.id; for (const f of e.hk.warded) f(this, e); return 0; } }
    if (house) { if (!o.basic || !this.open(e)) return 0; if (me) { v = (S.ad + S.ap * .45) * .92; if (!this.units.some((q) => q.kind === 'minion' && q.team === u.team && !q.dead && this.d(q, e) < 14)) v *= .4; } if (u.ram) v *= u.ram; }
    else if (!o.self && !o.fix) {
      if (me) { if (c.dmgMod) v *= c.dmgMod(this, u, e, ty, o); for (const f of u.hk.deal) v *= f(this, u, e, ty, o); }
      for (const f of u.fx) if (f.k === 'weak') v *= 1 - f.v; else if (f.k === 'might') v *= 1 + f.v; for (const f of e.fx) if (f.k === 'dr') v *= 1 - f.v; else if (f.k === 'vul' || (f.k === 'vulm' && ty === 'm')) v *= 1 + f.v;
      if (hero) { const q = CHAMPS[e.ch]; if (q.take) v *= q.take(this, e, u, ty, o); for (const f of e.hk.take) v *= f(this, e, u, ty, o); if (!o.shared) { const sh = this.has(e, 'share'), p = sh && this.get(sh.to); if (p && !p.dead && p !== e) { this.hit(u, p, v * sh.v, ty, { quiet: 1, gear: 1, shared: 1 }); v *= 1 - sh.v; } } }
    }
    if (ty !== 't') { let a = ty === 'p' ? e.S.ar : e.S.mr ?? e.S.ar; a = ty === 'p' ? max(0, a * (1 - (S.pen || 0)) - (S.leth || 0)) : max(0, a * (1 - (S.mpen || 0)) - (S.mleth || 0)); v *= 100 / (100 + a); }
    if (hero && u.kind === 'minion') v *= .75; const raw = v, vs = u.hk?.vs || 1; for (let i = 0; i < e.fx.length && v > 0; i++) { const f = e.fx[i]; if (f.k !== 'shield' || (f.only && f.only !== ty)) continue; const a = min(f.v, v * vs); f.v -= a; v -= a / vs; if (f.v <= .01 && f.tag !== 'bloodfang') { e.fx.splice(i--, 1); f.end?.(); } }
    if (e.dead) return 0; e.hp -= v; e.hurtAt = this.t; e.rec = 0; const calm = me ? this.t - max(u.hurtAt, u.foughtAt || -99) : 0;
    if (me) {
      if (e.hitBy && u !== e) e.hitBy.set(u.id, this.t); if (e.kind === 'minion') (e.by ||= new Map()).set(u.id, this.t); if (hero) u.dealt += min(raw, e.S.mx * 2); u.foughtAt = this.t; if (u.pid !== null || e.pid != null || hero) this.say(e, 'dmg', e.id, round(min(raw, e.hp + v)), ty, o.crit ? 1 : 0, u.id, o.gear ? 1 : 0);
      const vp = o.basic ? S.vamp : o.gear || o.quiet ? S.omni : S.omni + S.vamp * .3; if (vp > 0 && !house && !o.self) { let h = raw * vp * (hero || o.basic ? 1 : .5); const g = this.has(u, 'griev'); if (g) h *= 1 - g.v; h *= u.hk.got; const a = min(h, S.mx - u.hp); u.hp += a; if (h > a) for (const f of u.hk.over) f(this, u, h - a); }
    } else if (e.pid != null) this.say(e, 'dmg', e.id, round(raw), ty, 0, u.id);
    if (hero) { e.tanked += raw; if (me && u !== e) { e.lastBy = u.id; e.lastAt = this.t; if (o.basic || !o.quiet) this.call(u, e); } }
    if (e.kind === 'wild' && u.team < 2) this.rouse(e, u);
    if (e.hp <= 0) { this.kill(u, e); return raw; }
    if (hero) { if (o.basic) CHAMPS[e.ch].struck?.(this, e, u, raw); CHAMPS[e.ch].hurt?.(this, e, u, raw, ty, o); for (const f of e.hk.struck) f(this, e, u, raw, ty, o); if (e.dead) return raw; }
    if (me && !house && !o.self) {
      if (!o.quiet) { if (o.basic || o.onhit) this.onhit(u, e, { ...o, calm }); if (!o.basic && !e.dead) { c.skillHit?.(this, u, e, o); for (const f of u.hk.skill) f(this, u, e, o); } const pr = this.has(e, 'prey'); if (pr && pr.src !== u.id && !e.dead) { e.fx.splice(e.fx.indexOf(pr), 1); const q = this.get(pr.src); if (q) { this.fx('area', q.el, e.x, e.z, 2, 'impact', q.id, 0); this.hit(q, e, pr.v, 'm', { quiet: 1, gear: 1 }); } } }
      if (!o.execute && !e.dead) for (const f of u.hk.after) f(this, u, e, ty, o);
    }
    return raw;
  }
  /** everything that rides on a normal blow */
  onhit(u, e, o) { if (!o.twice) CHAMPS[u.ch].onhit?.(this, u, e, o); for (const f of u.hk.hit) { if (e.dead) return; f(this, u, e, o); } for (const f of u.fx) if (f.k === 'oh' && !e.dead) this.hit(u, e, f.v, 'm', { quiet: 1, gear: 1 }); }
  /** what my next blow would take from each kind of lane troop. Only the bots ask; people judge by eye */
  lasthit(u) { const S = u.S; let x = 0; for (const f of u.hk.est) x += f(this, u); const em = this.has(u, 'emp'); if (em) x += em.v; const o = []; for (const k in TROOPS) o.push(round((S.ad * 100) / (100 + max(0, TROOPS[k].ar * (1 - S.pen) - S.leth)) + (x * 100) / (100 + TROOPS[k].ar))); return o; }
  /** towers and lane troops come to the help of a champion under attack */
  call(u, e) { for (const q of this.units) if (q.team === e.team && !q.dead && (q.kind === 'tower' || q.kind === 'minion') && hypot(q.x - u.x, q.z - u.z) < q.S.range + u.r + (q.kind === 'minion' ? 0 : q.r) && hypot(q.x - e.x, q.z - e.z) < 13) q.aid = { id: u.id, t: this.t + (q.kind === 'tower' ? 3 : 2) }; }
  rouse(e, u) { const c = this.camps[e.camp]; for (const id of c.live) { const q = this.get(id); if (q && !q.dead) { q.foe ??= u.id; q.calm = this.t + 5; } } }
  /** easy bots earn less, hard bots earn more; people always earn the full amount */
  grow(u) { return u.pid === null ? (LEVELS[u.skill] || LEVELS[1]).grow : 1; }
  pay(u, g, why) { if (!u || g <= 0) return; g *= this.grow(u); u.gold += g; u.earned += g; if (why && u.pid !== null) this.say(u, 'gold', u.id, round(g)); }
  learnXp(u, x) { if (u.lv >= MAXLV) return; u.xp += x * this.grow(u); while (u.lv < MAXLV && u.xp >= need(u.lv)) { u.xp -= need(u.lv); u.lv++; u.pts++; const m = u.S.mm; this.stat(u); u.mp += u.S.mm - m; this.say(u, 'level', u.id, u.lv); } }
  down(c, e, own) { if (c.dead) return; CHAMPS[c.ch].takedown?.(this, c, e, own); for (const f of c.hk.down) f(this, c, e); }
  shareXp(team, x, z, v, R = 17) { const l = this.champs.filter((c) => c.team === team && !c.dead && hypot(c.x - x, c.z - z) < R); const k = [0, 1, .64, .48, .4, .34][l.length]; for (const c of l) this.learnXp(c, v * k * (c.lv < this.avg(1 - team) - 1 ? 1.25 : 1)); return l; }
  avg(team) { let s = 0, n = 0; for (const c of this.champs) if (c.team === team) { s += c.lv; n++; } return n ? s / n : 1; }
  kill(u, e) {
    if (e.dead) return; const bl = e.kind === 'champ' && this.has(e, 'bless'); if (bl) { e.fx.length = 0; e.hp = 1; e.wind = e.cst = e.mv = null; this.order(e, null); this.add(e, { k: 'unt', t: 2.2, tag: 'egg' }); this.add(e, { k: 'amber', t: 2.2, tag: 'egg', egg: 1 }); this.fx('area', bl.el ?? 10, e.x, e.z, 3, 'nova', e.id, 0); const q = this.get(bl.src) || e; this.later(2.2, () => { if (e.dead) return; e.hp = 1; this.heal(q, e, bl.v, 1); this.fx('area', bl.el ?? 10, e.x, e.z, 2.5, 'pillar', e.id, 0); }); return; }
    e.hp = 0; e.dead = true; e.diedAt = this.t; for (const f of e.fx.splice(0)) if (f.k === 'shield') f.end = null; e.wind = e.cst = e.mv = null; const t = this.t; let q = u;
    if (e.kind === 'champ') {
      let c = u.kind === 'champ' ? u : null; if (!c) { let b = -99; for (const [id, at] of e.hitBy) if (t - at < 10 && at > b) { b = at; c = this.get(id); } } e.d++; e.ord = null; e.path = null; e.back = t + 5 + e.lv * 1.75 + min(14, t / 90); e.rec = 0; const w = clamp(300 + e.streak * 60 - max(0, e.d - e.k - 2) * 25, 140, 700), foe = 1 - e.team; e.streak = 0; e.fell = { by: c ? c.id : u.id, kind: u.kind, sp: u.sp };
      this.kills[foe]++; const xp = 90 + e.lv * 42; const help = new Set(); for (const [id, at] of e.hitBy) if (t - at < 10 && id !== c?.id) help.add(id); if (c) for (const [id, at] of c.helpBy) if (t - at < 8 && id !== c.id) help.add(id); e.hitBy.clear(); const near = this.shareXp(foe, e.x, e.z, xp * 1.5, 20);
      if (c) { c.k++; c.streak++; c.multi = t - c.multiAt < 10 ? c.multi + 1 : 1; c.multiAt = t; const fb = this.first ? 0 : 1; this.first = 1; this.pay(c, w + (fb ? 100 : 0), 1); if (!near.includes(c)) this.learnXp(c, xp * .5); this.down(c, e, 1); const l = [...help].map((id) => this.get(id)).filter((h) => h && h.team === foe); for (const h of l) { h.a++; this.pay(h, max(50, w * .5 / sqrt(l.length)), 1); this.down(h, e); } this.ev.push([0, 0, 3, ['kill', c.id, e.id, l.map((h) => h.id), fb, c.multi, c.streak]]); }
      else this.ev.push([0, 0, 3, ['kill', 0, e.id, [], 0, 0, 0, u.kind]]);
      // was that the whole team
      if (!this.champs.some((k) => k.team === e.team && !k.dead)) this.ev.push([0, 0, 3, ['ace', foe]]);
    } else if (e.kind === 'minion') {
      const near = this.shareXp(1 - e.team, e.x, e.z, e.xp); if (u.kind === 'champ') { u.cs++; this.clean(u, e); q = u; } else { q = null; this.missed(u, e); } for (const c of near) if (c !== q) this.pay(c, e.gold * (CHAMPS[c.ch].role === 'healer' ? .5 : q ? 0 : .3) / max(1, near.length - (q ? 1 : 0)));
    } else if (e.kind === 'pet') { q = null; PETS[e.ty].gone?.(this, e, u); if (u.kind === 'champ') this.pay(u, 5);
    } else if (e.kind === 'wild') {
      const c = this.camps[e.camp], w = WILD[c.ty]; c.live = c.live.filter((id) => id !== e.id); const k = u.kind === 'champ' ? u : null; if (!c.live.length) { c.at = t + w.back; for (const q of [0, 1]) if (w.boss || c.team === q || u.team === q || this.sight(q, c.x, c.z)) c.kn[q] = c.at; if (k) this.feast(k, w.boss ? 3 : 1); } if (k) { k.cs += c.ty === 'pack' ? 1 : 3; this.pay(k, e.gold, 1); this.shareXp(k.team, e.x, e.z, e.xp); if (w.buff) this.add(k, { k: w.buff, t: BUFFS[w.buff].t, tag: 'buff' }); }
      const tm = u.team; if (tm < 2 && c.ty === 'drake') { this.drakes[tm]++; for (const h of this.champs) if (h.team === tm) this.pay(h, 60); this.ev.push([0, 0, 3, ['boss', 'drake', tm, k ? k.id : 0]]); } if (tm < 2 && c.ty === 'giga') { for (const h of this.champs) if (h.team === tm) { this.pay(h, 250); if (!h.dead) this.add(h, { k: 'giga', t: BUFFS.giga.t, tag: 'buff' }); } this.ev.push([0, 0, 3, ['boss', 'giga', tm, k ? k.id : 0]]); }
    } else {
      const foe = 1 - e.team; if (e.kind === 'tower') { this.towers[foe]++; const l = this.champs.filter((c) => c.team === foe && !c.dead && this.d(c, e) < 20); for (const c of this.champs) if (c.team === foe) this.pay(c, 90); for (const c of l) this.pay(c, 200 / l.length, 1); this.shareXp(foe, e.x, e.z, 160, 22); }
      if (e.kind === 'nest') { e.back = t + 210; for (const c of this.champs) if (c.team === foe) this.pay(c, 60); } this.ev.push([0, 0, 3, ['fall', e.id, e.kind, e.team, e.lane, u.kind === 'champ' ? u.id : 0]]); if (e.kind === 'egg') { this.over = foe; this.ev.push([0, 0, 3, ['over', foe]]); }
    }
    if (e.kind !== 'champ' && !e.still) this.by.delete(e.id); this.say(e, 'die', e.id);
  }

  // ---- last hits in a row --------------------------------------------------------------
  /** a lane troop fell to a champion */
  clean(u, e) { u.run++; u.ranAt = this.t; const x = RUN.gold(u.run), g = e.gold * (u.hunt === 1 ? HUNT.lane : 1) + x; this.pay(u, g, 1); if (u.pid !== null) this.say(u, 'run', u.id, u.run, x, e.id); }
  /** a lane troop fell to somebody else's troops or tower. It only counts against a champion who stood close enough to take it, or had just struck it, and had its hands free */
  missed(u, e) { const t = this.t; for (const c of this.champs) { if (c.team === e.team || c.dead || !c.run || u.owner === c.id || t - (c.ranAt ?? -9) < .8 || t - (c.lastAt ?? -9) < 2 || this.held(c)) continue; if (this.d(c, e) > c.S.range + e.r && !(t - (e.by?.get(c.id) ?? -9) < 3)) continue; const n = c.run; c.run = 0; if (c.pid !== null) this.say(c, 'lost', c.id, n, e.id); } }

  // ---- the hunter ------------------------------------------------------------------------
  /** a camp was emptied by u */
  feast(u, n) { if (u.hunt !== 1 || (u.souls += n) < HUNT.need) return; const i = u.items.indexOf('hunt0'); if (i >= 0) u.items.splice(i, 1); u.hunt = 2; u.stale = true; this.stat(u); this.say(u, 'hatch', u.id); }
  /** the finishing bite: the monster that was pointed at, else the biggest one in reach. Its harm is exact, so whoever counts well takes the dragon */
  finish(u, id) {
    const ok = (e) => e && e.kind === 'wild' && !e.dead && this.d(u, e) <= HUNT.range + u.r + e.r && this.sees(u.team, e); let e = this.get(id); if (!ok(e)) { e = null; for (const q of this.units) if (ok(q) && (!e || q.S.mx > e.S.mx || (q.S.mx === e.S.mx && q.hp > e.hp))) e = q; } if (!e) return false;
    this.say(e, 'bite', u.id, e.id, e.x, e.z); u.yaw = atan2(e.x - u.x, e.z - u.z); u.rec = 0; this.hit(u, e, HUNT.bite(u), 't', { quiet: 1, gear: 1, fix: 1 }); this.heal(u, u, u.S.mx * HUNT.heal, 2); return true;
  }

  // ---- wards and the scanner ---------------------------------------------------------------
  /** uses what hangs beside the bag: plants a ward at a spot, or starts the scanner */
  eye(u, t) {
    const E = EYES[u.tr]; if (u.dead || u.tw < 1 || this.stuck(u) || u.mv) return false; if (u.tr) { u.scan = this.t + E.t; this.look = 0; this.say(u, 'scan', u.id, E.t); }
    else { const d = hypot(t.x - u.x, t.z - u.z), k = min(1, E.range / max(.1, d)), p = this.W.nearest(u.x + (t.x - u.x) * k, u.z + (t.z - u.z) * k), old = this.units.filter((e) => e.kind === 'ward' && e.owner === u.id && !e.dead); while (old.length >= E.field) this.snuff(old.shift()); this.plant(u.team, u.id, p.x, p.z, byLv(E.life, u.lv)); this.say(p, 'ward', u.id, p.x, p.z); }
    if (u.tw === E.most) u.tc = byLv(E.back, u.lv); u.tw--; u.rec = 0; return true;
  }
  plant(team, owner, x, z, life, hp = EYES[0].hits) { const e = this.put({ kind: 'ward', team, owner, ty: 'ward', sp: 'ward', el: -1, x, z, r: .55, life, hp, off: 0, lit: 0, S: { mx: EYES[0].hits, ar: 0, mr: 0, ms: 0, range: 0, as: 1 } }); e.show = this.t + EYES[0].fresh; e.see = 1 << team; e.br = this.W.brush(x, z); this.look = 0; return e; }
  /** every normal blow takes one of its three hits, whoever strikes */
  chip(u, e) { e.hp--; u.foughtAt = this.t; this.say(e, 'chip', e.id, u.id); if (e.hp < 1) { this.pay(u, EYES[0].gold, 1); this.learnXp(u, EYES[0].xp); this.snuff(e); } return 1; }
  snuff(e) { if (e.dead) return; e.dead = true; this.say(e, 'die', e.id); this.by.delete(e.id); }
  /** changes wards for the scanner and back, at home. Charges are kept, so changing twice wins nothing */
  swap(u) { if (!(u.dead || this.home(u))) return false; u.tr = 1 - u.tr; const E = EYES[u.tr], b = byLv(E.back, u.lv); u.tw = min(u.tw, E.most); u.tc = u.tw >= E.most ? b : min(b, max(u.tc, 30)); u.scan = 0; return true; }

  // ---- things in flight, on the ground, and forced moves ---------------------------------
  /** an event for the picture, only for teams that can see the spot */
  say(at, ...e) { this.ev.push([at.x, at.z, 0, e]); }
  fx(k, ...a) {
    let x, z; if (k === 'area' || k === 'line' || k === 'bolt' || k === 'puff' || k === 'rain') { x = a[1]; z = a[2]; } else if (k === 'zone') { x = a[2]; z = a[3]; } else if (k === 'proj') { x = a[2]; z = a[4]; } else { const u = this.get(k === 'chain' ? a[1][0] : a[0]); if (u) { x = u.x; z = u.z; } }
    this.ev.push([x ?? 0, z ?? 0, x === undefined ? 3 : 0, [k, ...a]]);
  }
  later(t, f) { this.todo.push({ at: this.t + t, f }); }
  shoot(u, o) {
    const a = o.from || u, id = this.nid(), y = u.kind === 'tower' ? 6.4 : u.kind === 'champ' ? 1.7 : 1.1; let yaw = o.yaw; if (o.tgt) yaw = atan2(o.tgt.x - a.x, o.tgt.z - a.z); const s = { id, u, x: a.x + sin(yaw) * a.r * .8, z: a.z + cos(yaw) * a.r * .8, vx: sin(yaw) * o.speed, vz: cos(yaw) * o.speed, left: o.range ?? 60, w: o.w || 0, ...o, seen: new Set() };
    this.shots.push(s); if (!o.hidden) { const d = o.tgt ? this.d(s, o.tgt) : 0, T = o.tgt ? max(.05, d / o.speed) : o.range / o.speed; this.fx('proj', id, u.el, s.x, y, s.z, s.vx, o.tgt ? (1.2 - y) / T : 0, s.vz, o.tgt ? T + .6 : T, o.size || .5, o.vis, o.tgt ? o.tgt.id : 0, o.tgt ? o.speed : 0, 0, 0); }
  }
  fly(dt) {
    const wall = this.champs.filter((c) => !c.dead && c.fx.length && this.has(c, 'guard'));
    for (let i = this.shots.length; i--;) { const s = this.shots[i], u = s.u; let end = false, on = 0;
      if (wall.length && !s.heavy) for (const c of wall) if (c.team !== u.team && hypot(s.x - c.x, s.z - c.z) < c.r + 2.4 && abs(wrap(atan2(s.x - c.x, s.z - c.z) - c.yaw)) < 1.25) { end = true; on = 1; s.hidden || this.fx('area', c.el, s.x, s.z, 1.2, 'impact', c.id, 0); break; }
      if (end) { this.shots.splice(i, 1); if (!s.hidden) this.ev.push([s.x, s.z, 0, ['pend', s.id, s.x, 1.2, s.z, on]]); continue; }
      if (s.tgt) { const e = s.tgt, dx = e.x - s.x, dz = e.z - s.z, d = hypot(dx, dz), m = s.speed * dt; if (e.dead) end = true; else if (d <= m + e.r * .4) { s.x = e.x; s.z = e.z; s.hit(e); end = true; on = 1; } else { s.x += (dx / d) * m; s.z += (dz / d) * m; } s.left -= m; if (s.left <= 0) end = true; }
      else {
        const m = min(s.left, s.speed * dt), k = max(1, Math.ceil(m / 1)); for (let j = 0; j < k && !end; j++) { s.x += (s.vx / s.speed) * (m / k); s.z += (s.vz / s.speed) * (m / k); const l = this.foes(u, s.x, s.z, s.w); if (l.length > 1 && !s.pierce) l.sort((a, b) => this.d(a, s) - this.d(b, s)); for (const e of l) { if (s.seen.has(e) || (s.champ && e.kind !== 'champ')) continue; s.seen.add(e); s.hit(e); on = 1; if (!s.pierce) { end = true; break; } } if (s.ally) for (const e of this.pals(u, s.x, s.z, s.w)) if (e !== u && !s.seen.has(e)) { s.seen.add(e); s.ally(e); } }
        s.left -= m; if (s.left <= 1e-3) { end = true; if (!s.pierce && !on) on = 0; }
      }
      if (end) { this.shots.splice(i, 1); s.done?.(s.x, s.z, on); if (!s.hidden) this.ev.push([s.x, s.z, 0, ['pend', s.id, s.x, 1.2, s.z, on]]); }
    }
  }
  /** a patch of ground: foe / pal are called for whoever stands on it, each once per beat; vx, vz drift, fid follows a unit, wall keeps champions of the other side in, dead = 1 ends it */
  zone(u, o) { const id = this.nid(), z = { id, u, ...o, el: u.el, till: this.t + o.dur, at: this.t }; if (o.wall) z.in = this.champs.filter((c) => c.team !== u.team && !c.dead && hypot(c.x - o.x, c.z - o.z) < o.r).map((c) => [c, c.hop || 0]); this.zones.push(z); this.fx('zone', id, u.el, o.x, o.z, o.r, o.dur, o.vis, o.fid || 0, o.vx || 0, o.vz || 0); return z; }
  lie(dt) { for (let i = this.zones.length; i--;) { const z = this.zones[i]; if (z.fid) { const v = this.get(z.fid); if (!v || v.dead) z.dead = 1; else { z.x = v.x; z.z = v.z; } } else if (z.vx || z.vz) { z.x += z.vx * dt; z.z += z.vz * dt; } if (z.dead) { this.zones.splice(i, 1); this.ev.push([z.x, z.z, 0, ['zend', z.id]]); continue; }
    if (z.in) for (const q of z.in) { const [c, hop] = q; if (c.dead || (c.hop || 0) !== hop || c.mv?.over) { q[0] = { dead: 1 }; continue; } const dx = c.x - z.x, dz = c.z - z.z, d = hypot(dx, dz), R = z.r - c.r; if (d > R && !c.dead) { c.x = z.x + (dx / d) * R; c.z = z.z + (dz / d) * R; if (c.mv && !c.mv.forced) c.mv = null; } }
    if (this.t >= z.at) { z.at += z.every; if (z.foe) this.around(z.u, z.x, z.z, z.r, (e) => { z.foe(e); }); if (z.pal) this.pals(z.u, z.x, z.z, z.r, (e) => z.pal(e)); z.each?.(); if (z.dead) continue; } if (this.t >= z.till) this.zones.splice(i, 1); } }
  dash(u, o) { u.mv = { ...o, seen: new Set(), left: 1.6 }; u.wind = null; u.path = null; this.say(u, 'dash', u.id, o.speed); }
  push(u, e, yaw, dist, wall) { if (e.still || e.boss || e.dead) return; if (e.kind === 'champ' && this.has(e, 'unt')) return; e.mv = { x: e.x + sin(yaw) * dist, z: e.z + cos(yaw) * dist, speed: 20, forced: 1, wall, left: .6 }; e.wind = e.cst = null; e.rec = 0; }
  force(u, e, x, z, speed) { if (e.still || e.boss || e.dead) return; e.mv = { x, z, speed, forced: 1, over: 1, left: 1.2 }; e.wind = e.cst = null; e.rec = 0; }
  carry(u, dt) {
    const m = u.mv; let x = m.x, z = m.z, stop = m.forced ? .1 : .15; if (m.id) { const e = this.get(m.id); if (!e || e.dead) { u.mv = null; return; } x = e.x; z = e.z; stop = u.r + e.r + .3; }
    const dx = x - u.x, dz = z - u.z, d = hypot(dx, dz), s = m.speed * dt; m.left -= dt; let end = d <= stop + s || m.left <= 0; if (d > .05) { const k = m.id ? max(0, min(s, d - stop)) : min(s, d); u.x += (dx / d) * k; u.z += (dz / d) * k; if (!m.forced) u.yaw = atan2(dx, dz); }
    if (!m.over && this.W.wall(u.x, u.z) < .9) { this.W.slide(u); if (m.forced && m.wall) { m.wall(); end = true; } else if (!m.id) { m.stuck = (m.stuck || 0) + 1; if (m.stuck > 3) end = true; } }
    if (m.hit) for (const e of this.foes(u, u.x, u.z, u.r + (m.w || 0) * .5)) { if (m.seen.has(e)) continue; m.seen.add(e); if (m.hit(e)) { end = true; break; } }
    if (end && u.mv === m) { u.mv = null; this.W.slide(u); m.end?.(); }
  }
  blink(u, x, z, face) { const x0 = u.x, z0 = u.z, p = this.W.nearest(x, z); u.x = p.x; u.z = p.z; this.W.slide(u); u.path = null; u.wind = null; u.hop = (u.hop || 0) + 1; if (face) u.yaw = atan2(face.x - u.x, face.z - u.z); else if (hypot(u.x - x0, u.z - z0) > .3) u.yaw = atan2(u.x - x0, u.z - z0); this.ev.push([x0, z0, 0, ['blink', u.id, u.el, x0, z0, u.x, u.z]]); }

  // ---- orders ------------------------------------------------------------------------
  order(u, o) { if (u.dead) return; const p = u.ord; if (o && p && o.t === 'atk' && p.t === 'atk' && o.id === p.id) return; u.ord = o; u.idle = 0; if (!o || o.t !== 'atk' || (u.wind && u.wind.id !== o.id)) u.wind = null; if (o) u.rec = 0; if (!o || o.t === 'move' || o.t === 'amove') u.path = null; }
  /** walking by direction (WASD or a thumb stick), refreshed several times a second; id: whoever to strike on the way */
  steer(u, x, z, id) {
    if (u.dead) return; const l = hypot(x, z), e = id ? this.get(id) : null, foe = e && !e.dead && e.team !== u.team && this.sees(u.team, e) ? id : 0; let o = u.ord;
    if (l < .1) { if (o?.t === 'dir') this.order(u, foe ? { t: 'atk', id: foe } : null); return; }
    if (o?.t !== 'dir') { const w = u.wind; this.order(u, (o = { t: 'dir' })); if (w && w.id === foe) u.wind = w; } o.x = x / l; o.z = z / l; o.id = foe; o.at = this.t;
  }
  /** one step straight ahead, sliding along walls */
  drift(u, x, z, dt) { u.path = null; if (u.fx.length && this.has(u, 'root')) return; const s = u.S.ms * dt; u.x += x * s; u.z += z * s; u.goYaw = atan2(x, z); u.yaw = turn(u.yaw, u.goYaw, 15 * dt); u.moved = this.t; this.W.slide(u, .95); }
  /** what a player (or a bot) wants: the only door from outside into the rules */
  input(u, m) {
    if (!u || this.over >= 0) return; const n = (v) => (Number.isFinite(v) ? clamp(v, -130, 130) : 0);
    switch (m.k) {
      case 'move': this.order(u, { t: 'move', x: n(m.x), z: n(m.z) }); break; case 'amove': this.order(u, { t: 'amove', x: n(m.x), z: n(m.z) }); break; case 'stop': this.order(u, null); u.idle = -99; break;
      case 'dir': this.steer(u, n(m.x), n(m.z), m.id | 0); break;
      case 'atk': { const e = this.get(m.id); if (e && !e.dead && e.team !== u.team && this.sees(u.team, e)) this.order(u, { t: 'atk', id: e.id }); break; }
      case 'cast': this.cast(u, m.i | 0, { x: n(m.x), z: n(m.z), id: m.id }); break; case 'sum': this.spell(u, m.i | 0, { x: n(m.x), z: n(m.z), id: m.id }); break; case 'eye': this.eye(u, { x: n(m.x), z: n(m.z) }); break; case 'swap': this.swap(u); break;
      case 'learn': this.learn(u, m.i | 0); break; case 'buy': this.buy(u, m.id); break; case 'sell': this.sell(u, m.i | 0); break; case 'pot': this.pot(u); break; case 'recall': this.recall(u); break;
      case 'auto': u.auto = !!m.on; break;
      case 'ping': this.ev.push([0, 0, 3, ['ping', u.id, n(m.x), n(m.z), m.w | 0]]); if (u.pid !== null) this.pinged = { team: u.team, x: n(m.x), z: n(m.z), t: this.t }; break;
    }
  }
  learn(u, i) { if (!(i >= 0 && i < 4) || u.pts < 1) return false; const r = u.sk[i]; if (i === 3 ? r >= 3 || u.lv < [6, 11, 16][r] : r >= 5 || r >= Math.ceil(u.lv / 2)) return false; u.sk[i]++; u.pts--; return true; }
  home(u) { return hypot(u.x - FOUNTAIN[u.team].x, u.z - FOUNTAIN[u.team].z) < 17; }
  buy(u, id) {
    const it = Object.hasOwn(ITEMS, String(id)) ? ITEMS[id] : null; if (!it || !(u.dead || this.home(u))) return false; if (it.use) { if (u.pots >= 5 || u.gold < it.cost) return false; u.gold -= it.cost; u.pots++; return true; }
    if (it.hunt && u.hunt) return false; const p = price(id, u.items); if (isBoot(id) && u.items.some((q) => isBoot(q) && !p.used.includes(q))) return false; if (it.tier === 3 && this.own(u, id)) return false; if (u.gold < p.cost || u.items.length - p.used.length >= 6) return false; for (const f of p.used) u.items.splice(u.items.indexOf(f), 1); u.gold -= p.cost; u.items.push(id); if (it.hunt) u.hunt = 1; u.stale = true; this.stat(u); this.say(u, 'buy', u.id, id); return true;
  }
  sell(u, i) { const id = u.items[i]; if (!id || !(u.dead || this.home(u))) return; u.items.splice(i, 1); if (ITEMS[id].hunt) { u.hunt = 0; u.souls = 0; } u.gold += round(ITEMS[id].cost * .7); u.stale = true; this.stat(u); }
  pot(u) { if (u.dead || u.pots < 1 || u.fx.some((f) => f.k === 'pot') || u.hp >= u.S.mx) return; u.pots--; this.add(u, { k: 'pot', t: 10 }); this.say(u, 'eat', u.id); }
  recall(u) { if (u.dead || u.rec > 0 || this.stuck(u) || u.mv) return; u.ord = null; u.path = null; u.wind = null; u.rec = this.has(u, 'giga') ? RECALL * .55 : RECALL; this.say(u, 'recall', u.id); }
  /** cannot move or strike */
  held(u) { for (const f of u.fx) if (f.k === 'stun' || f.k === 'air' || f.k === 'fear' || f.k === 'amber') return true; return false; }
  /** cannot use skills */
  stuck(u) { for (const f of u.fx) if (f.k === 'stun' || f.k === 'air' || f.k === 'fear' || f.k === 'amber' || f.k === 'taunt' || f.k === 'sil') return true; return false; }
  spell(u, i, t) {
    const q = spells(u.hunt)[i]; if (!q || u.dead || u.sum[i] > 0 || this.stuck(u) || u.mv) return false; if (i === 0) { if (this.has(u, 'root')) return false; const d = hypot(t.x - u.x, t.z - u.z), k = min(1, q.range / max(.1, d)); this.blink(u, u.x + (t.x - u.x) * k, u.z + (t.z - u.z) * k); u.rec = 0; }
    else if (u.hunt) { if (!this.finish(u, t.id)) return false; }
    else { const v = 80 + u.lv * 16, o = this.pals(u, u.x, u.z, q.r).filter((e) => e !== u).sort((a, b) => a.hp / a.S.mx - b.hp / b.S.mx)[0]; for (const e of o ? [u, o] : [u]) { this.heal(u, e, v, 1); this.add(e, { k: 'haste', v: .3, t: 1.5, tag: 'mend' }); this.fx('area', 10, e.x, e.z, 2, 'pillar', e.id, 0); } }
    u.sum[i] = q.cd; return true;
  }
  mana(u, sk, r) { return Array.isArray(sk.mp) ? sk.mp[r - 1] : sk.mp; }
  ready(u, i) { const sk = CHAMPS[u.ch].k[i], r = u.sk[i]; return r > 0 && u.cd[i] <= 0 && u.mp >= this.mana(u, sk, r); }
  cast(u, i, t) {
    const sk = CHAMPS[u.ch].k[i], r = u.sk[i], ag = sk?.again && u.fx.find((f) => f.k === 'again' && f.i === i); if (ag && !u.dead && !this.stuck(u) && !u.mv && !u.cst) { if (this.t < (ag.from || 0)) return false; const d = hypot(t.x - u.x, t.z - u.z); u.fx.splice(u.fx.indexOf(ag), 1); u.rec = 0; this.say(u, 'cast', u.id, i, sk.act2 || sk.act, 0); sk.again(this, u, r, { x: t.x, z: t.z, id: t.id, yaw: d > .05 ? atan2(t.x - u.x, t.z - u.z) : u.yaw }, ag); return true; }
    if (!sk || u.dead || !this.ready(u, i) || this.stuck(u) || u.mv || u.cst) return false; const far = hypot(t.x - u.x, t.z - u.z); const mob = sk.aim === 'dash' || sk.ai === 'gap' || sk.ai === 'kite'; if (mob && this.has(u, 'root')) return false; const g = { x: t.x, z: t.z, id: t.id, yaw: far > .05 ? atan2(t.x - u.x, t.z - u.z) : u.yaw };
    if (sk.aim === 'unit') { const e = this.get(t.id); if (!e || e.dead || e.team === u.team || e.still || (sk.champ && e.kind !== 'champ') || e.kind === 'pet' || e.kind === 'ward' || !this.sees(u.team, e) || (e.kind === 'champ' && this.has(e, 'unt'))) return false; if (this.d(u, e) > sk.range + e.r + u.r) { this.order(u, { t: 'cast', i, id: e.id }); return false; } g.yaw = atan2(e.x - u.x, e.z - u.z); }
    if (sk.aim === 'ally') { let e = this.get(t.id); if (!e || e.dead || e.kind !== 'champ' || e.team !== u.team) e = this.weak(u, sk.range); if (this.d(u, e) > sk.range + 1.5) { this.order(u, { t: 'cast', i, id: e.id }); return false; } g.id = e.id; if (e !== u) g.yaw = atan2(e.x - u.x, e.z - u.z); }
    if (sk.aim === 'point' && far > sk.range) { g.x = u.x + ((t.x - u.x) * sk.range) / far; g.z = u.z + ((t.z - u.z) * sk.range) / far; }
    u.mp -= this.mana(u, sk, r); u.cd[i] = (sk.cd[r - 1] * 100) / (100 + u.S.haste); u.rec = 0; if (!(sk.ai === 'stealth')) this.clearHide(u); if (sk.aim !== 'self' && !(sk.aim === 'ally' && g.id === u.id)) u.yaw = g.yaw; u.show = this.t + 1; u.wind = null; this.say(u, 'cast', u.id, i, sk.act, sk.ct || 0); for (const f of u.hk.cast) f(this, u, i); CHAMPS[u.ch].casted?.(this, u, i);
    if (sk.ct) u.cst = { t: sk.ct, i, r, g }; else sk.run(this, u, r, g); return true;
  }

  // ---- one unit, one step -------------------------------------------------------------
  /** walks towards a spot; true once there */
  go(u, x, z, dt, near = .25) {
    if (hypot(x - u.x, z - u.z) <= near) return true; if (u.fx.length && this.has(u, 'root')) return false; const p = u.path; if (!p || (hypot(p.x - x, p.z - z) > 1.2 && this.t >= p.at)) { const w = u.kind === 'minion' ? [{ x, z }] : this.W.path(u.x, u.z, x, z); u.path = { x, z, w, i: 0, at: this.t + .3 }; }
    let left = u.S.ms * dt; const q = u.path; while (left > 1e-4 && q.i < q.w.length) { const w = q.w[q.i], dx = w.x - u.x, dz = w.z - u.z, d = hypot(dx, dz); if (d < .05) { q.i++; continue; } const m = min(left, d); u.x += (dx / d) * m; u.z += (dz / d) * m; left -= m; u.goYaw = atan2(dx, dz); if (m >= d - 1e-4) q.i++; } u.moved = this.t; if (u.goYaw !== undefined) u.yaw = turn(u.yaw, u.goYaw, 15 * dt); this.W.slide(u, u.kind === 'minion' ? .7 : .95); return q.i >= q.w.length;
  }
  reach(u, e) { return this.d(u, e) <= u.S.range + e.r; }
  /** stands and strikes; a blow lands after a short wind-up, and walking away before that loses it */
  /** seconds between the first move of a blow and the hurt: every animal has its own rhythm, and it shrinks as it strikes faster */
  windup(u) { return (u.kind === 'champ' ? CHAMPS[u.ch].wu || (u.shoots ? .2 : .24) : .3) / u.S.as; }
  strike(u, e) { const gun = u.fx.length && this.has(u, 'gun'); if (!gun) u.path = null; if (!u.still && !gun) u.yaw = turn(u.yaw, atan2(e.x - u.x, e.z - u.z), .9); if (u.wait > 0 || u.wind) return; const w = this.windup(u); u.wait = 1 / u.S.as; u.wind = { id: e.id, t: w, of: w }; u.aim = e.id; this.say(u, 'atk', u.id, w, e.id); }
  land(u, e) {
    const c = CHAMPS[u.ch], S = u.S; if (e.dead || (e.kind === 'champ' && this.has(e, 'unt'))) return; this.clearHide(u); u.show = this.t + 1.2;
    if (u.kind !== 'champ') { let v = S.ad; if (u.kind === 'tower') { if (u.last === e.id && e.kind === 'champ') u.heat = min(4, (u.heat || 0) + 1); else u.heat = 0; u.last = e.id; if (e.kind === 'champ') v *= 1 + u.heat * .4; else if (e.kind === 'minion') v = e.S.mx * (e.troop === 'melee' ? .45 : e.troop === 'ranged' ? .7 : .16); } const f = (q) => this.hit(u, q, v, u.kind === 'tower' && q.kind === 'minion' ? 't' : 'p', { basic: 1 }); if (u.shot) this.shoot(u, { tgt: e, speed: u.kind === 'tower' ? 22 : 18, vis: u.shot, size: u.kind === 'tower' ? .62 : .26, hit: f }); else f(e); return; }
    if (this.has(u, 'blind')) return this.say(u, 'whiff', u.id, e.id); /* a bite needs the target to still be there: whoever got well away is missed, and the blow is ready again at once */ if (!u.shoots && this.d(u, e) > S.range + e.r + 1.7) { u.wait = min(u.wait, .12); return this.say(u, 'whiff', u.id, e.id); }
    let v = S.ad, crit = c.crit?.(this, u) || this.rnd() < S.crit; if (crit) { v *= S.critd; for (const q of u.hk.crit) q(this, u, e); } const f = (q) => { if (q.kind === 'ward') return void this.hit(u, q, 1, 'p', { basic: 1 }); const em = this.has(u, 'emp'); if (em && !q.still) { u.fx.splice(u.fx.indexOf(em), 1); this.hit(u, q, em.v, em.ty, { onhit: 0, quiet: 1 }); this.fx('area', u.el, q.x, q.z, 1.6, 'impact', u.id, 0); if (q.dead) return; } this.hit(u, q, v, 'p', { basic: 1, crit }); if (this.has(u, 'ember') && !q.dead && !q.still) { this.dot(u, q, 14 + u.lv * 3, 2, 't', 'ember'); this.add(q, { k: 'slow', v: .12, t: 1, src: u.id, tag: 'ember' }); } };
    if (c.shot) { this.shoot(u, { tgt: e, speed: c.sv || 32, vis: c.shot, size: crit ? c.shotSize * 1.5 : c.shotSize, hit: f }); c.fired?.(this, u, e); for (const q of u.hk.fired) q(this, u, e); } else { f(e); this.say(u, 'claw', u.id, e.id, crit ? 1 : 0); }
  }
  effects(u, dt) {
    for (let i = u.fx.length; i--;) { const f = u.fx[i]; if (!f) continue; f.t -= dt; if (f.k === 'dot' || f.k === 'venom') { f.acc += dt; if (f.acc >= .5) { f.acc -= .5; const s = this.get(f.src); if (s) this.hit(s, u, f.k === 'dot' ? f.dps * .5 : f.n * (2 + s.lv * .45 + s.S.bad * .04) * .5, f.k === 'dot' ? f.ty : 'm', f.self ? { quiet: 1, gear: 1, self: 1 } : { quiet: 1 }); if (u.dead) return; } } else if (f.k === 'pot') u.hp = min(u.S.mx, u.hp + 15 * dt); else if (f.k === 'sap') { const m = min(f.left, (f.left / max(.05, f.t + dt)) * dt), a = min(m, u.S.mx - u.hp), q = this.get(f.src); f.left -= m; u.hp += a; if (q) q.healed += a; } if (f.t <= 0 && u.fx[i] === f) { u.fx.splice(i, 1); if (f.k === 'shield') f.end?.(); if (u.dead) return; } }
  }
  /** shared by everybody with legs: forced moves, wind-ups, being held. False while busy */
  body(u, dt) {
    u.wait -= dt; if (u.mv) { this.carry(u, dt); return false; } const fe = u.fx.length && this.has(u, 'fear'); if (fe) { const a = atan2(u.x - fe.x, u.z - fe.z); if (!this.has(u, 'root')) { u.x += sin(a) * u.S.ms * .55 * dt; u.z += cos(a) * u.S.ms * .55 * dt; u.yaw = turn(u.yaw, a, 12 * dt); u.moved = this.t; this.W.slide(u); } return false; } if (u.fx.length && this.held(u)) return false;
    if (u.cst) { const c = u.cst; c.t -= dt; if (c.t <= 0) { u.cst = null; const sk = CHAMPS[u.ch].k[c.i]; if (sk.aim === 'line' || sk.aim === 'cone') u.yaw = c.g.yaw; sk.run(this, u, c.r, c.g); } return false; }
    if (u.wind) { const w = u.wind, e = this.get(w.id); if (!e || e.dead) { u.wind = null; u.wait = min(u.wait, .1); return true; } w.t -= dt; if (!u.still && !(u.fx.length && this.has(u, 'gun'))) u.yaw = turn(u.yaw, atan2(e.x - u.x, e.z - u.z), .9); if (w.t <= 0) { u.wind = null; this.land(u, e); } return !!(u.fx.length && this.has(u, 'gun')); } return true;
  }
  champ(u, dt) {
    const f = FOUNTAIN[u.team], foe = FOUNTAIN[1 - u.team]; for (let i = 0; i < 4; i++) if (u.cd[i] > 0) u.cd[i] -= dt; for (let i = 0; i < 2; i++) if (u.sum[i] > 0) u.sum[i] -= dt; if (u.tw < EYES[u.tr].most && (u.tc -= dt) <= 0) { u.tw++; u.tc = byLv(EYES[u.tr].back, u.lv); } if (this.t > 15) { const g = 3.5 * dt * this.grow(u); u.gold += g; u.earned += g; }
    if (u.dead) { if (this.t >= u.back) this.revive(u); return; } this.effects(u, dt); if (u.dead) return; this.stat(u); const S = u.S, c = CHAMPS[u.ch]; u.hp = min(S.mx, u.hp + S.hpr * dt); u.mp = min(S.mm, u.mp + S.mpr * dt); c.tick?.(this, u, dt); for (const f of u.hk.tick) f(this, u, dt); if (u.dead) return;
    if (hypot(u.x - f.x, u.z - f.z) < 14) { u.hp = min(S.mx, u.hp + S.mx * .16 * dt); u.mp = min(S.mm, u.mp + S.mm * .16 * dt); } if (hypot(u.x - foe.x, u.z - foe.z) < 12) { u.hp -= S.mx * .3 * dt; u.hurtAt = this.t; if (u.hp <= 0) { this.kill(this.houses.find((h) => h.kind === 'egg' && h.team !== u.team), u); return; } }
    if (u.rec > 0) { u.rec -= dt; if (u.rec <= 0) { u.rec = 0; this.fx('area', u.el, u.x, u.z, 2.5, 'pillar', u.id, 0); u.x = f.x + sin(u.slot) * 2; u.z = f.z + cos(u.slot) * 2; u.hop = (u.hop || 0) + 1; this.fx('area', u.el, u.x, u.z, 2.5, 'pillar', u.id, 0); } return; }
    if (!this.body(u, dt)) return; const o = u.ord, ta = u.fx.length && this.has(u, 'taunt'), gun = u.fx.length && this.has(u, 'gun');
    if (ta) { const e = this.get(ta.src); if (e && !e.dead) { if (this.reach(u, e)) this.strike(u, e); else this.go(u, e.x, e.z, dt, S.range + e.r - .2); } return; }
    if (gun && u.wait <= 0 && !u.wind) { const q = this.get(u.aim), e = q && !q.dead && q.team !== u.team && this.reach(u, q) && this.sees(u.team, q) && !this.has(q, 'unt') ? q : this.pick(u, S.range); if (e) this.strike(u, e); }
    if (!o) { u.idle += dt; if (u.idle > .25 && u.pid !== null) { const e = this.pick(u, S.range); if (e && (u.auto || e.kind === 'champ' || e.kind === 'wild')) this.strike(u, e); } return; }
    if (o.t === 'dir') { if (this.t - o.at > .7) return this.order(u, null); const e = o.id && this.get(o.id); if (e && !e.dead && u.wait <= 0 && this.reach(u, e) && this.sees(u.team, e) && !(e.kind === 'champ' && this.has(e, 'unt'))) { this.strike(u, e); if (!gun) return; } this.drift(u, o.x, o.z, dt); return; }
    if (o.t === 'move') { if (this.go(u, o.x, o.z, dt)) this.order(u, null); return; }
    if (o.t === 'cast') { const e = this.get(o.id); if (!e || e.dead || !this.sees(u.team, e)) return this.order(u, null); const sk = c.k[o.i]; if (this.d(u, e) <= sk.range + (e.team === u.team ? 1.2 : e.r + u.r - .1)) { u.ord = e.team === u.team ? null : { t: 'atk', id: e.id }; this.cast(u, o.i, { x: e.x, z: e.z, id: e.id }); } else this.go(u, e.x, e.z, dt); return; }
    if (o.t === 'atk') { const e = this.get(o.id); if (!e || e.dead || !this.sees(u.team, e) || (e.kind === 'champ' && this.has(e, 'unt'))) { this.order(u, null); return; } if (this.reach(u, e)) this.strike(u, e); else this.go(u, e.x, e.z, dt, u.S.range + e.r - .2); return; }
    if (o.t === 'amove') { let e = o.on && this.get(o.on); if (!e || e.dead || !this.sees(u.team, e) || this.d(u, e) > S.range + 7) { e = this.pick(u, max(S.range, 9)); o.on = e ? e.id : 0; } if (e) { if (this.reach(u, e)) this.strike(u, e); else this.go(u, e.x, e.z, dt, S.range + e.r - .2); } else if (this.go(u, o.x, o.z, dt)) this.order(u, null); }
  }
  /** best target in reach: champions first, then whatever is nearest, wards last */
  pick(u, r) { let b = null, s = 1e9; for (const e of this.units) { if (e.team === u.team || e.dead || !this.sees(u.team, e)) continue; const d = this.d(u, e) - e.r; if (d > r || (e.kind === 'wild' && !e.foe) || (e.kind === 'champ' && this.has(e, 'unt')) || (e.still && !this.open(e))) continue; const v = d + (e.kind === 'champ' ? -6 : e.kind === 'ward' ? 7 : e.still ? 4 : e.hp / 200); if (v < s) { s = v; b = e; } } return b; }
  revive(u) { const f = FOUNTAIN[u.team]; u.dead = false; u.fx.length = 0; u.x = f.x + sin(u.slot * 1.257) * 3; u.z = f.z + cos(u.slot * 1.257) * 3; u.yaw = u.team ? -2.36 : 2.36; u.hop = (u.hop || 0) + 1; u.mv = null; this.stat(u); u.hp = u.S.mx; u.mp = u.S.mm; u.hurtAt = -99; this.say(u, 'live', u.id); }
  /** a helper that a champion put on the field */
  pet(u, dt) {
    const P = PETS[u.ty], o = this.get(u.owner); if ((u.life -= dt) <= 0 || !o) { this.kill(u, u); return; } if (u.fx.length) { this.effects(u, dt); if (u.dead) return; } let sl = 0; for (const f of u.fx) if (f.k === 'slow') sl = max(sl, f.v); u.S.ms = P.ms * (1 - sl); if (!this.body(u, dt)) return; P.tick?.(this, u, dt, o); if (!P.ms || u.dead) return;
    let e = u.foe && this.get(u.foe); if (e && (e.dead || !this.sees(u.team, e) || this.d(e, o) > 17 || this.has(e, 'unt'))) e = null; if (!e || (u.nextLook -= dt) <= 0) { u.nextLook = .4; let b = null, s = 1e9; const w = o.wind ? o.wind.id : o.ord?.t === 'atk' ? o.ord.id : 0; for (const q of this.units) { if (q.team === u.team || q.dead || built(q) || q.kind === 'ward' || !this.sees(u.team, q) || (q.kind === 'wild' && !q.foe) || this.has(q, 'unt')) continue; const d = this.d(u, q); if (d > 9) continue; const v = d - (q.id === w ? 30 : 0) - (q.kind === 'champ' ? 5 : 0); if (v < s) { s = v; b = q; } } e = b; u.foe = e ? e.id : 0; }
    if (e && this.d(u, o) < 15) { if (this.reach(u, e)) this.strike(u, e); else this.go(u, e.x, e.z, dt, u.S.range + e.r - .2); return; } const a = u.id * 2.4; if (this.d(u, o) > 26) { u.x = o.x; u.z = o.z; u.hop = (u.hop || 0) + 1; } this.go(u, o.x + sin(a) * 2.4, o.z + cos(a) * 2.4, dt, .7);
  }
  /** owner u puts a helper on the field */
  call_(u, ty, x, z, o = {}) { const P = PETS[ty], q = this.put({ kind: 'pet', team: u.team, ty, sp: P.sp, el: u.el, owner: u.id, x, z, r: P.r, ms: P.ms, life: P.life, nextLook: 0, foe: 0, yaw: u.yaw, ...o }); const l = u.lv - 1; q.S = { mx: P.hp + P.hpG * l, ad: P.ad + (P.adG || 0) * l + u.S.ap * (P.ap || 0) + u.S.bad * (P.bad || 0), ar: 10 + l * 2, mr: 10 + l * 2, as: P.as || 1, ms: P.ms, range: (P.range || 1) + P.r }; q.hp = q.S.mx; this.W.slide(q, .7); return q; }
  pets(u, ty) { return this.units.filter((q) => q.kind === 'pet' && q.owner === u.id && !q.dead && (!ty || q.ty === ty)); }
  minion(u, dt) {
    if (u.fx.length) { this.effects(u, dt); if (u.dead) return; let sl = 0, h = 0; for (const f of u.fx) if (f.k === 'slow') sl = max(sl, f.v); else if (f.k === 'haste') h += f.v; u.S.ms = u.ms * (1 - sl) * (1 + h); } else u.S.ms = u.ms; if (!this.body(u, dt)) return;
    if ((u.nextLook -= dt) <= 0) { u.nextLook = .35; u.S.ad = u.ad; u.S.ar = u.ar; for (const c of this.champs) if (c.team === u.team && !c.dead && this.d(c, u) < 11 && this.has(c, 'giga')) { u.S.ad = u.ad * 1.7 + 15; u.S.ar = u.ar + 40; break; } const R = max(8.5, u.S.range + 1); let e = u.foe && this.get(u.foe); if (e && (e.dead || !this.sees(u.team, e) || this.d(u, e) > R + 3)) e = null; const aid = u.aid && u.aid.t > this.t && this.get(u.aid.id); if (aid && !aid.dead && this.sees(u.team, aid)) e = aid; else if (!e || e.kind === 'champ' || e.still) { let b = null, s = 1e9; for (const q of this.units) { if (q.team === u.team || q.team === 2 || q.dead || q.kind === 'ward') continue; const d = this.d(u, q) - q.r; if (d > R || !this.sees(u.team, q) || (q.still && !this.open(q))) continue; const v = d + (q.kind === 'minion' ? 0 : q.still ? 5 : 7); if (v < s) { s = v; b = q; } } e = b; } u.foe = e ? e.id : 0; if (e && along(u.team, u.lane, u.x, u.z).off > 9) u.foe = 0; }
    const e = u.foe && this.get(u.foe); if (e && !e.dead) { if (this.reach(u, e)) this.strike(u, e); else this.go(u, e.x, e.z, dt, u.S.range + e.r - .15); return; }
    const r = ROUTE[u.team][u.lane]; let w = r[u.wp]; if (u.wp < r.length - 1) { const n = r[u.wp + 1]; if (hypot(w.x - u.x, w.z - u.z) < 5 || (u.x - w.x) * (n.x - w.x) + (u.z - w.z) * (n.z - w.z) > 0) w = r[++u.wp]; } this.go(u, w.x + u.ox, w.z + u.oz, dt);
  }
  wild(u, dt) {
    if (u.fx.length) { this.effects(u, dt); if (u.dead) return; } let sl = 0; for (const f of u.fx) if (f.k === 'slow') sl = max(sl, f.v); u.S.ms = u.ms * (1 - sl); if (!this.body(u, dt)) return; const h = hypot(u.x - u.hx, u.z - u.hz);
    if (u.foe) { const e = this.get(u.foe); if (!e || e.dead || h > (u.boss ? 11 : 13) || this.t > u.calm + 3 || (e.kind === 'champ' && this.has(e, 'hide'))) { let b = null, s = 9; if (h < 10 && this.t < u.calm) for (const c of this.champs) if (!c.dead && this.d(c, u) < s && !this.has(c, 'hide')) { s = this.d(c, u); b = c; } u.foe = b ? b.id : null; return; } if (this.reach(u, e)) { this.strike(u, e); if (u.boss && (u.slam = (u.slam ?? 5) - dt) <= 0 && !u.wind) { u.slam = u.sp === 'giga' ? 6 : 7; this.say(u, 'cast', u.id, 0, 'slam', .5); const x = u.x, z = u.z, R = u.sp === 'giga' ? 8 : 6.5; this.fx('tell', x, z, R, .8); this.later(.8, () => { if (u.dead) return; this.fx('area', u.el, x, z, R, 'slam', u.id, 0); this.around(u, x, z, R, (q) => { this.hit(u, q, u.S.ad * 1.1, 'm'); this.add(q, { k: 'slow', v: .4, t: 1.5, src: u.id }); }); }); } } else this.go(u, e.x, e.z, dt, u.S.range + e.r - .2); return; }
    if (h > 1) this.go(u, u.hx, u.hz, dt, .6); else if (u.hp < u.S.mx) u.hp = min(u.S.mx, u.hp + u.S.mx * .12 * dt); if (h > 1 && u.hp < u.S.mx) u.hp = min(u.S.mx, u.hp + u.S.mx * .1 * dt);
  }
  tower(u, dt) {
    u.wait -= dt; if (u.wind) { this.body(u, dt); u.wait += dt; return; } const R = u.S.range; let e = u.foe && this.get(u.foe); const ok = (q) => q && !q.dead && this.d(q, u) <= R + q.r && this.sees(u.team, q) && !(q.kind === 'champ' && this.has(q, 'unt')); if (!ok(e)) { e = null; u.heat = 0; }
    const aid = u.aid && u.aid.t > this.t && this.get(u.aid.id); if (aid && ok(aid) && (!e || e.kind !== 'champ')) e = aid; if (!e) { let s = 1e9; for (const q of this.units) { if (q.team === u.team || q.team === 2 || q.still || q.kind === 'ward' || !ok(q)) continue; const v = this.d(q, u) + (q.kind === 'champ' ? 50 : q.troop === 'super' || q.troop === 'siege' ? 0 : q.troop === 'melee' ? 10 : 20); if (v < s) { s = v; e = q; } } }
    const id = e ? e.id : 0; if (id !== u.foe) { u.foe = id; if (e && e.kind === 'champ') this.say(u, 'aim', u.id, id); } if (e) this.strike(u, e);
  }

  // ---- the war -----------------------------------------------------------------------
  spawn(team, lane, troop, i) {
    const q = TROOPS[troop], r = ROUTE[team][lane], s = EGG[team], d = r[0], l = hypot(d.x - s.x, d.z - s.z), W = this.wave, n = min(W, 30); const u = this.put({ kind: 'minion', team, lane, troop, sp: q.sp, el: team ? 0 : 1, x: s.x + ((d.x - s.x) / l) * (8 + (5 - i) * 1.5), z: s.z + ((d.z - s.z) / l) * (8 + (5 - i) * 1.5), r: q.r, ms: q.ms + min(.6, W * .02), wp: 0, ox: (i % 2 ? 1 : -1) * 1.1, oz: (i % 2 ? 1 : -1) * 1.1, nextLook: this.rnd() * .3, foe: 0, gold: q.gold + n * .35, xp: q.xp, shot: q.shot, ram: q.ram });
    u.ad = q.ad + q.adG * n; u.ar = q.ar; u.S = { mx: q.hp + q.hpG * n, ad: u.ad, ar: q.ar, mr: q.ar, as: q.as, ms: u.ms, range: q.range + q.r }; u.hp = u.S.mx; u.yaw = atan2(d.x - s.x, d.z - s.z); return u;
  }
  waves() {
    if (this.t >= this.next) { this.next += 30; this.wave++; for (const team of [0, 1]) for (const lane of [0, 1, 2]) { const down = this.houses.find((h) => h.kind === 'nest' && h.team !== team && h.lane === lane)?.dead, l = ['melee', 'melee', 'melee', 'ranged', 'ranged']; if (down) l.unshift('super'); else if (this.wave % 3 === 0) l.splice(3, 0, 'siege'); l.forEach((k, i) => this.spawn(team, lane, k, i)); } }
    for (const h of this.houses) if (h.kind === 'nest' && h.dead && this.t >= h.back) { h.dead = false; h.hp = h.S.mx; this.ev.push([0, 0, 3, ['rise', h.id]]); } else if (h.kind === 'nest' && !h.dead && h.hp < h.S.mx && this.t - h.hurtAt > 8) h.hp = min(h.S.mx, h.hp + 15 * DT);
    for (const c of this.camps) if (!c.live.length && this.t >= c.at) { const w = WILD[c.ty], m = floor(this.t / 60); if (c.ty === 'giga' && this.over >= 0) continue; for (let i = 0; i < w.n; i++) { const a = i * 2.1, o = w.n > 1 ? 1.7 : 0, u = this.put({ kind: 'wild', team: 2, sp: w.sp, el: w.el, camp: c.i, ty: c.ty, x: c.x + sin(a) * o, z: c.z + cos(a) * o, r: w.r, ms: w.ms, gold: w.gold, xp: w.xp * (1 + m * .06), boss: w.boss, foe: null, calm: 0, yaw: a + c.i }); u.hx = u.x; u.hz = u.z; u.S = { mx: w.hp + w.hpG * m, ad: w.ad + w.adG * m, ar: w.ar, mr: w.ar, as: w.as, ms: w.ms, range: w.range + w.r }; u.hp = u.S.mx; c.live.push(u.id); } c.at = 1e9; c.kn = [0, 0]; if (w.boss) this.ev.push([0, 0, 3, ['wake', c.ty]]); }
  }
  /** nobody stands inside somebody else */
  apart() {
    const l = this.units.filter((u) => !u.dead && !u.still && u.kind !== 'ward'), n = l.length; for (let i = 0; i < n; i++) { const a = l[i]; for (let j = i + 1; j < n; j++) { const b = l[j], dx = b.x - a.x; if (dx > 3 || dx < -3) continue; const dz = b.z - a.z; if (dz > 3 || dz < -3) continue; const R = (a.r + b.r) * (a.kind === 'champ' || b.kind === 'champ' ? .62 : .85), d = hypot(dx, dz); if (d >= R || a.mv || b.mv || (a.kind === 'champ' && this.has(a, 'slip')) || (b.kind === 'champ' && this.has(b, 'slip'))) continue; const q = d < .01 ? [1, 0] : [dx / d, dz / d], m = (R - d) * .35, wa = a.kind === 'wild' || a.boss ? .1 : a.kind === 'champ' && b.kind === 'minion' ? .15 : a.wind && !b.wind ? .3 : .5; a.x -= q[0] * m * wa * 2; a.z -= q[1] * m * wa * 2; b.x += q[0] * m * (1 - wa) * 2; b.z += q[1] * m * (1 - wa) * 2; } }
    for (const a of l) { for (const h of this.houses) { if (h.dead) continue; const dx = a.x - h.x, dz = a.z - h.z, R = a.r * .7 + h.r, d = hypot(dx, dz); if (d < R && d > .01) { const s = (R - d) * .9, side = a.moved === this.t ? .5 : 0; a.x += (dx / d) * s - (dz / d) * s * side; a.z += (dz / d) * s + (dx / d) * s * side; } } if (this.W.wall(a.x, a.z) < .7) this.W.slide(a, .8); }
  }
  /** which team can see which unit; tall ferns, walls and stealth hide. A ward is an eye like any other, but the other side only sees it just after it was planted or near a scanner, and near a scanner it is blind */
  watch() {
    const W = this.W, us = this.units, V = [[], []], T = this.t; for (const c of this.champs) if (c.scan > T && !c.dead) for (const w of us) if (w.kind === 'ward' && !w.dead && w.team !== c.team && this.d(w, c) < EYES[1].r) w.off = w.lit = T + .35; for (const u of us) if (!u.dead) { u.br = u.still ? 0 : W.brush(u.x, u.z); if (u.team < 2 && !(u.off > T)) V[u.team].push(u); }
    for (const e of us) { if (e.dead || e.still) continue; let m = e.team < 2 ? 1 << e.team : 0; const hid = e.kind === 'ward' || (e.kind === 'champ' && this.has(e, 'hide')); if (e.lit > T) m |= 1 << (1 - e.team); for (const t of [0, 1]) { if (e.team === t || (hid && e.show < this.t)) continue; for (const v of V[t]) { const R = SIGHT[v.kind] || 10, dx = v.x - e.x, dz = v.z - e.z, q = dx * dx + dz * dz; if (q > R * R) continue; if (e.br && e.br !== v.br && e.show < this.t && q > 6) continue; if (q > 9 && !W.sees(v.x, v.z, e.x, e.z)) continue; m |= 1 << t; break; } } e.see = m; }
  }
  sight(team, x, z) { for (const v of this.units) if (v.team === team && !v.dead && !(v.off > this.t)) { const R = (SIGHT[v.kind] || 10) + 2; if ((v.x - x) ** 2 + (v.z - z) ** 2 < R * R) return true; } return false; }
  step(dt = DT) {
    if (this.over >= 0) { this.t += dt; return; } this.t += dt; if ((this.look -= dt) <= 0) { this.look = .15; this.watch(); } this.waves(); if (this.todo.length) { const l = this.todo.filter((q) => q.at <= this.t); if (l.length) { this.todo = this.todo.filter((q) => q.at > this.t); for (const q of l) q.f(); } }
    plan(this, dt); for (const c of this.champs) if (c.pid === null) think(this, c, dt); for (const u of this.units) { if (u.kind === 'champ') this.champ(u, dt); else if (u.dead) continue; else if (u.kind === 'minion') this.minion(u, dt); else if (u.kind === 'wild') this.wild(u, dt); else if (u.kind === 'tower') this.tower(u, dt); else if (u.kind === 'pet') this.pet(u, dt); else if (u.kind === 'ward' && (u.life -= dt) <= 0) this.snuff(u); if (this.over >= 0) return; }
    this.fly(dt); this.lie(dt); this.apart(); if (this.units.length > 60) this.units = this.units.filter((u) => !u.dead || u.kind === 'champ' || u.still);
  }

  // ---- what a player gets to see --------------------------------------------------------
  flags(u) { let f = 0; for (const q of u.fx) f |= q.k === 'air' ? F.stun : F[q.k] || 0; for (const q of u.fx) if (q.ice) f |= F.ice; if (u.rec > 0) f |= F.recall; if (u.br) f |= F.brush; if (u.still && !this.open(u)) f |= F.locked; if (u.moved >= this.t - .06) f |= F.move; if (u.scan > this.t) f |= F.scan; if (u.off > this.t) f |= F.off; return f; }
  /** moving things, many times a second */
  frame(team) { const r = (v) => round(v * 100) / 100, o = []; for (const u of this.units) { if (u.still || (u.dead && u.kind !== 'champ') || (u.team !== team && !this.sees(team, u)) || u.dead) continue; let sh = 0; for (const f of u.fx) if (f.k === 'shield') sh += f.v; const a = [u.id, K[u.kind], u.kind === 'minion' ? u.troop : u.kind === 'champ' ? u.ch : u.ty, u.team, r(u.x), r(u.z), r(u.yaw), round(u.hp), round(u.S.mx), round(sh), this.flags(u), u.hop || 0]; if (u.kind === 'champ') a.push(u.lv, round(u.mp), round(u.S.mm), r(u.S.as)); else if (u.kind === 'ward' && u.team === team) a.push(round(u.life)); o.push(a); } return { t: r(this.t), u: o }; }
  /** slow things: buildings, scores, timers */
  board(team) { return { t: this.t, w: this.over, h: this.houses.map((h) => [h.id, h.kind, h.team, h.lane, h.tier, h.x, h.z, round(h.hp), h.S.mx, h.dead ? 1 : 0, this.open(h) ? 1 : 0]), c: this.champs.map((c) => ({ id: c.id, ch: c.ch, team: c.team, name: c.name, pid: c.pid, lv: c.lv, k: c.k, d: c.d, a: c.a, cs: c.cs, items: c.items, back: c.dead ? max(0, c.back - this.t) : 0, hp: c.team === team ? c.hp / c.S.mx : 1, ult: c.team === team ? (c.sk[3] ? max(0, c.cd[3]) : -1) : -2, gold: round(c.earned), dealt: round(c.dealt), healed: round(c.healed), tanked: round(c.tanked), x: c.team === team && !c.dead ? c.x : null, z: c.z })), kills: this.kills, tw: this.towers, dk: this.drakes, camps: this.camps.filter((c) => c.team === 2).map((c) => [c.ty, c.live.length ? 0 : max(0, c.at - this.t)]), up: this.camps.map((c) => this.knows(team, c)) }; }
  /** what a team knows of a camp: 0 it should be there, above 0 seconds until it is back, -1 found empty, nobody saw when. Emptied in the dark it still looks full to the other side */
  knows(team, c) { const k = c.kn[team]; if (k > this.t) return Math.ceil(k - this.t); if (k === 0 && !c.live.length && this.t > 40 && this.sight(team, c.x, c.z)) c.kn[team] = -1; return c.kn[team] < 0 ? -1 : 0; }
  /** everything about one's own champion */
  self(u) { return { id: u.id, ch: u.ch, gold: floor(u.gold), items: u.items, pots: u.pots, sk: u.sk, pts: u.pts, cd: u.cd.map((v) => max(0, round(v * 10) / 10)), sum: u.sum.map((v) => max(0, round(v * 10) / 10)), S: u.S, lv: u.lv, xp: u.xp, need: need(u.lv), hp: u.hp, mp: u.mp, dead: u.dead ? max(0, u.back - this.t) : 0, by: u.dead ? u.fell : null, rec: u.rec > 0 ? u.rec : 0, home: this.home(u) ? 1 : 0, fx: u.fx.filter((f) => f.k !== 'dot').map((f) => [f.k, min(999, round(f.t * 10) / 10), f.tag || '', f.k === 'again' ? f.i : f.n || 0]), cst: u.cst ? 1 : 0, sw: [max(0, round(u.wait * 1000)), round(1000 / u.S.as), u.wind ? round(u.wind.t * 1000) : -1, round(this.windup(u) * 1000), u.wind ? u.wind.id : 0], run: u.run, hunt: u.hunt, souls: u.souls, tr: u.tr, tw: u.tw, tc: u.tw < EYES[u.tr].most ? round(u.tc) : 0, scan: max(0, round((u.scan - this.t) * 10) / 10), g: u.gauge ?? -1, tgt: u.ord?.t === 'atk' ? u.ord.id : 0 }; }
  /** events since the last call, for every team */
  drain() { const l = this.ev; this.ev = []; const o = [[], []]; for (const [x, z, all, e] of l) for (const t of [0, 1]) if (all === 3 || this.sight(t, x, z)) o[t].push(e); return o; }

  // ---- a new host takes over ---------------------------------------------------------------
  save() { return { t: this.t, wave: this.wave, next: this.next, drakes: this.drakes, towers: this.towers, kills: this.kills, first: this.first, houses: this.houses.map((h) => [round(h.hp), h.dead ? 1 : 0, h.back || 0]), camps: this.camps.map((c) => (c.live.length ? this.t : c.at)), kn: this.camps.map((c) => c.kn), wards: this.units.filter((u) => u.kind === 'ward' && !u.dead).map((u) => [u.team, this.champs.findIndex((c) => c.id === u.owner), round(u.x * 10) / 10, round(u.z * 10) / 10, round(u.life), u.hp]), champs: this.champs.map((c) => ({ team: c.team, ch: c.ch, name: c.name, pid: c.pid, lane: c.lane, skill: c.skill, x: c.x, z: c.z, hp: c.hp, mp: c.mp, lv: c.lv, xp: c.xp, gold: c.gold, earned: c.earned, items: c.items, pots: c.pots, sk: c.sk, pts: c.pts, cd: c.cd, sum: c.sum, hunt: c.hunt, souls: c.souls, run: c.run, tr: c.tr, tw: c.tw, tc: c.tc, k: c.k, d: c.d, a: c.a, cs: c.cs, dealt: c.dealt, healed: c.healed, tanked: c.tanked, dead: c.dead, back: c.back, grown: c.g.giant || 0 })), army: this.units.filter((u) => u.kind === 'minion' && !u.dead).map((u) => [u.team, u.lane, u.troop, round(u.x), round(u.z), round(u.hp), u.wp]) }; }
  static load(o, seed = 7) {
    const s = new Sim(o.champs.map((c) => ({ team: c.team, ch: c.ch, name: c.name, pid: c.pid, lane: c.lane, lvl: c.skill })), seed); for (const k of ['t', 'wave', 'next', 'drakes', 'towers', 'kills', 'first']) s[k] = o[k]; o.houses.forEach((h, i) => { const q = s.houses[i]; q.hp = h[0]; q.dead = !!h[1]; q.back = h[2]; }); o.camps.forEach((at, i) => { s.camps[i].at = at; s.camps[i].kn = o.kn[i]; });
    o.champs.forEach((c, i) => { const u = s.champs[i]; Object.assign(u, c); u.stale = true; u.g.giant = c.grown || 0; s.stat(u); u.hp = c.hp; u.mp = c.mp; if (u.dead) u.hp = 0; }); for (const [team, lane, troop, x, z, hp, wp] of o.army) { const u = s.spawn(team, lane, troop, 0); u.x = x; u.z = z; u.hp = min(u.S.mx, hp); u.wp = wp; } for (const [team, i, x, z, life, hp] of o.wards) s.plant(team, s.champs[i]?.id || 0, x, z, life, hp).show = 0; return s;
  }
}
