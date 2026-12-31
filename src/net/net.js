// Peer to peer rooms. The oldest member hosts the world; if they leave, the next oldest takes over.
// Two public meeting points (nostr and mqtt) are used at once to find each other; tabs of one browser use a BroadcastChannel.
const RELAY = new URLSearchParams(location.search).get('relay'); // tests point this at a local relay
export const PROTOCOL = 4, MAX = 10; const APP = 'khung-long-dai-chien-v' + PROTOCOL;
const uid = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
export class Net {
  constructor(on) { this.on = on; this.id = uid(); this.peers = new Map(); this.links = []; this.code = null; this.born = performance.now(); this.host = this.id; this.lost = 0; }
  get isHost() { return this.host === this.id; }
  get size() { return this.peers.size + 1; }
  async open(code, { only } = {}) {
    await this.close(); this.code = code; this.born = performance.now(); this.closed = false; const me = code; const ok = () => this.code === me && !this.closed; this.host = this.id; this.status = 'searching';
    if (!only || only === 'tab') this.tab(code); this.timer = setInterval(() => this.beat(), 1500);
    if (!only || only !== 'tab') { const S = [['nostr', () => import('@trystero-p2p/nostr')], ['mqtt', () => import('@trystero-p2p/mqtt')]].filter(([n]) => !only || only === 'p2p' || only === n); for (const [n, f] of S) f().then((m) => ok() && this.rtc(n, m, code)).catch((e) => console.warn('net', n, e?.message)); }
  }
  tab(code) {
    if (!('BroadcastChannel' in window)) return; const c = new BroadcastChannel(APP + code), key = uid(); const say = (m, to) => c.postMessage({ f: key, to, m }); c.onmessage = ({ data: d }) => { if (d.to && d.to !== key) return; if (d.m === 'hi') { say('yo', d.f); this.link('tab', d.f, (m) => say(m, d.f)); } else if (d.m === 'yo') this.link('tab', d.f, (m) => say(m, d.f)); else this.recv('tab', d.f, d.m); }; say('hi'); this.links.push(() => c.close());
  }
  rtc(name, mod, code) {
    const room = mod.joinRoom({ appId: APP, ...(RELAY && { relayConfig: { urls: [RELAY] } }), password: code + '#' + APP, rtcConfig: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } }, code), a = room.makeAction('m');
    a.onMessage((m, c) => this.recv(name, c.peerId, m)); room.onPeerJoin(({ peerId }) => this.link(name, peerId, (m) => a.send(m, { target: peerId }).catch(() => {}))); room.onPeerLeave(({ peerId }) => this.unlink(name, peerId)); room.onError?.(() => {}); this.links.push(() => room.leave().catch?.(() => {}));
  }
  hello() { return { k: 'hello', id: this.id, age: Math.round(performance.now() - this.born), v: PROTOCOL, n: this.size, name: this.name }; }
  link(t, key, send) { (this.raw ??= new Map()).set(t + key, send); send(this.hello()); }
  unlink(t, key) { this.raw?.delete(t + key); for (const [id, p] of this.peers) if (p.links.delete(t + key) && !p.links.size) this.drop(id); }
  recv(t, key, m) {
    if (!m || typeof m !== 'object') return; const lk = t + key;
    if (m.k === 'hello') {
      if (typeof m.id !== 'string' || m.id === this.id) return; if (m.v !== PROTOCOL) return this.on.version?.(); let p = this.peers.get(m.id); const send = this.raw?.get(lk); if (!send) return; if (!p) { p = { id: m.id, links: new Map(), since: performance.now() - (+m.age || 0), seen: 0, name: m.name }; this.peers.set(m.id, p); this.on.peer?.(m.id); } p.links.set(lk, send); p.seen = performance.now(); (this.byKey ??= new Map()).set(lk, m.id); this.elect(); return;
    }
    const id = this.byKey?.get(lk); const p = id && this.peers.get(id); if (!p) return; p.seen = performance.now(); if (m.k === 'bye') return this.drop(id); this.on.message(id, m);
  }
  send(id, m) { const p = this.peers.get(id); if (!p) return; const f = p.links.values().next().value; f?.(m); }
  all(m) { for (const id of this.peers.keys()) this.send(id, m); }
  beat() { const h = this.hello(); for (const f of this.raw?.values() || []) f(h); const now = performance.now(); for (const [id, p] of this.peers) if (now - p.seen > 9000) this.drop(id); }
  drop(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); this.on.left?.(id); this.elect(); }
  elect() { let best = this.id, s = this.born; for (const [id, p] of this.peers) if (p.since < s - 300 || (Math.abs(p.since - s) <= 300 && id < best)) { best = id; s = p.since; } if (best !== this.host) { this.host = best; this.on.host(best); } }
  async close() { if (this.code) this.all({ k: 'bye' }); this.closed = true; clearInterval(this.timer); for (const f of this.links) try { f(); } catch {} this.links = []; this.peers.clear(); this.raw = new Map(); this.byKey = new Map(); this.code = null; this.host = this.id; }
}
