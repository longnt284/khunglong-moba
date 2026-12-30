// Turns what the rules say into animals on screen: champions, troops and monsters, between two snapshots.
import * as THREE from 'three'; import { DinoModel, loadModel } from '../dino/model.js'; import { Gait } from '../dino/gait.js'; import { DUST, SPLASH, SP } from '../fx/particles.js';
import { CHAMPS } from '../sim/champs.js'; import { TROOPS, WILD, scaleOf } from '../sim/units.js'; import { F } from '../sim/sim.js';
const { sin, cos, max, min, hypot, abs, exp, PI, random } = Math; export const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
export const MODELS = [...new Set([...Object.keys(CHAMPS), ...Object.values(TROOPS).map((t) => t.sp), ...Object.values(WILD).map((t) => t.sp)])];
/** how each kind of animal hits */
const HIT = { raptor: 'swipe', utah: 'swipe', anky: 'headbutt', trike: 'headbutt', rex: 'bite', spino: 'swipe', dilo: 'spit', kentro: 'tail', para: 'spit', theri: 'swipe', proto: 'headbutt', psitta: 'spit', styra: 'headbutt', cryo: 'bite', carno: 'bite', ovi: 'bite', stego: 'tail', bary: 'swipe', giga: 'bite' };
const KG = { champ: 3000, minion: 90, wild: 2600 }, KIND = ['champ', 'minion', 'tower', 'nest', 'egg', 'wild'];
const TROOP = [[.16, .42, 1, .34], [1, .2, .1, .34]], RING = [0x54b4ff, 0xff4a34, 0xffd45a];
export class Views {
  constructor(scene, T, fx, snd) { Object.assign(this, { scene, T, fx, snd }); this.m = new Map(); this.list = []; this.defs = new Map(); this.pool = new Map(); this.me = 0; this.team = 0; this.off = null; this.rect = [-99, 99, -99, 99]; this.shake = 0; this.quality = 1;
    const g = new THREE.RingGeometry(.86, 1, 40).rotateX(-PI / 2); this.rings = RING.map((c, i) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: i === 2 ? .95 : .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, toneMapped: false })); this.ringGeo = g; this.bubble = new THREE.SphereGeometry(1, 20, 14);
    this.bub = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } }, vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 p; void main(){ p = position; vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n; varying vec3 v; varying vec3 p; uniform float uT; void main(){ float r = 1. - abs(dot(n, v)); float w = .5 + .5 * sin(p.y * 14. - uT * 5.); gl_FragColor = vec4(vec3(.75, .86, 1.) * (pow(r, 2.4) * .8 + w * .05), 1.); }' }); }
  async preload(cb) { let n = 0; await Promise.all(MODELS.map(async (id) => { this.defs.set(id, await loadModel(id)); cb?.(++n / MODELS.length); })); }
  info(k, name) { return k === 0 ? CHAMPS[name] : k === 1 ? TROOPS[name] : WILD[name]; }
  /** bodies are kept and used again, because troops come and go all the time */
  body(v) { const sp = v.sp, l = this.pool.get(sp); let b = l?.pop(); if (!b) { const o = new DinoModel(this.defs.get(sp), 0); b = { o, g: new Gait(o) }; } v.o = b.o; v.g = b.g; v.g.dead = 0; v.g.act = null; const o = v.o; o.hurt = 0; o.ghost = 0; o.mine = 0; o.tint.w = 0; o.visible = false; this.scene.add(o); if (v.kind === 'champ') { v.ring = new THREE.Mesh(this.ringGeo, this.rings[v.id === this.me ? 2 : v.team === this.team ? 0 : 1]); v.ring.renderOrder = 2; this.scene.add(v.ring); } }
  /** tells which champion is mine: its ring turns gold */
  own(id) { this.me = id; for (const v of this.m.values()) if (v.ring) v.ring.material = this.rings[v.id === id ? 2 : v.team === this.team ? 0 : 1]; }
  kill(v) { if (v.o) { this.scene.remove(v.o); (this.pool.get(v.sp) || this.pool.set(v.sp, []).get(v.sp)).push({ o: v.o, g: v.g }); v.o = null; } if (v.ring) { this.scene.remove(v.ring); v.ring = null; } if (v.bub) { this.scene.remove(v.bub); v.bub = null; } }
  clear() { for (const v of this.m.values()) this.kill(v); this.m.clear(); this.list = []; this.off = null; this.lastT = -1; }
  snapshot(s) {
    const now = performance.now() / 1000, o = now - s.t; if (this.off === null || abs(o - this.off) > 1) this.off = o; else this.off += (min(o, this.off + .05) - this.off) * .1; if (s.t <= this.lastT) return; const gap = s.t - (this.lastT > 0 ? this.lastT : s.t - .05); this.gap = (this.gap || .05) * .9 + min(.3, gap) * .1; this.lastT = s.t;
    for (const a of s.u) {
      const [id, k, name, team, x, z, yaw, hp, mx, sh, f, hop] = a; let v = this.m.get(id); if (v && v.dead) { this.kill(v); this.m.delete(id); v = null; }
      if (!v) { const I = this.info(k, name), sp = k ? I.sp : name; v = { id, kind: KIND[k], name, I, team, sp, k: 0, k0: scaleOf(sp, I.len), len: I.len, r: I.r, el: k === 0 || k === 5 ? I.el : -1, x, z, y: 0, yaw, v: 0, b: [], a: 0, born: now, hop }; this.m.set(id, v); this.body(v); }
      v.hp = hp; v.mx = mx; v.sh = sh; v.f = f; v.seen = now; if (k === 0) { v.lv = a[12]; v.mp = a[13]; v.mm = a[14]; } if (v.hop !== hop) { v.hop = hop; v.b.length = 0; v.x = x; v.z = z; v.yaw = yaw; } v.b.push([s.t, x, z, 0, yaw]); if (v.b.length > 8) v.b.shift();
    }
    for (const [id, v] of this.m) if (!v.dead && v.seen < now - .001) { if (now - v.seen > .25) { this.kill(v); this.m.delete(id); } } this.list = [...this.m.values()];
  }
  die(id) { const v = this.m.get(id); if (!v || v.dead) return; v.dead = performance.now() / 1000; v.hp = 0; if (v.ring) v.ring.visible = false; this.sound(v, 'die'); }
  sound(v, what) { const s = this.snd, d = v.d ?? 99; if (d > 44 || !s.c) return; const p = this.pan(v), k = min(1, 12 / (d + 6)), kg = KG[v.kind] * (v.len / 5) ** 3; if (what === 'die') s.roar(kg, v.kind === 'minion' ? .05 * k : .4 * k, p, v.kind === 'minion' ? 'yelp' : 'growl'); else if (what === 'roar') s.roar(kg * 2, .5 * k, p); else if (what === 'bite') s.bite(kg, (v.kind === 'minion' ? .1 : .34) * k, p); }
  /** animation of a normal attack or a skill */
  act(id, kind, dur) { const v = this.m.get(id); if (!v?.g || v.dead) return v; v.g.play(kind, dur ? max(.28, min(1.6, dur)) : undefined); if (kind === 'roar' && v.d < 40) this.sound(v, 'roar'); return v; }
  attack(id, dur, tgt) { const v = this.act(id, HIT[this.m.get(id)?.sp] || 'bite', dur * 1.3), e = this.at(tgt); if (v && e) v.face = { a: Math.atan2(e.x - v.x, e.z - v.z), t: .3 }; }
  at(id) { return this.m.get(id) || this.houses?.m.get(id); }
  hurt(id) { const v = this.m.get(id); if (v?.o) v.o.hurt = min(1, v.o.hurt + .5); }
  /** the spot over the head, for bars and numbers */
  head(v, out) { out.x = v.x; out.z = v.z; out.y = v.house ? v.y + v.top : (v.gy || 0) + (v.o ? v.o.def.info.size[1] * v.k * 1.04 : 2) + (v.kind === 'champ' ? 1.3 : .6); return out; }
  pan(v) { return max(-1, min(1, (v.x - this.eye.x) / 24)); }
  eye = { x: 0, z: 0 };
  /** eye: middle of the picture; rect: ground that is in view; dt seconds */
  update(dt, eye, rect) {
    const now = performance.now() / 1000, t = now - (this.off ?? 0) - max(.03, (this.gap || .05) * 1.25), fx = this.fx; this.eye = eye; this.frame = (this.frame || 0) + 1; this.bub.uniforms.uT.value = now % 1000; let shake = 0; const [x0, x1, z0, z1] = rect;
    for (const v of this.list) {
      if (!v.o) continue; const o = v.o, b = v.b, mine = v.id === this.me; let turn = 0;
      if (v.dead) { const q = now - v.dead; if (q > (v.kind === 'minion' ? 1.5 : 2.6)) { this.kill(v); this.m.delete(v.id); this.list = [...this.m.values()]; continue; } v.v = 0; }
      else if (b.length) { let i = b.length - 1; while (i > 0 && b[i - 1][0] > t) i--; const B = b[i], A = b[max(0, i - 1)], k = B[0] > A[0] ? max(0, min(1.3, (t - A[0]) / (B[0] - A[0]))) : 1, x = A[1] + (B[1] - A[1]) * k, z = A[2] + (B[2] - A[2]) * k, q = 1 - exp(-26 * dt), px = v.x, pz = v.z; if (hypot(x - v.x, z - v.z) > 14) { v.x = x; v.z = z; } v.x += (x - v.x) * q; v.z += (z - v.z) * q; let ny = A[4] + wrap(B[4] - A[4]) * k; if (v.face && (v.face.t -= dt) > 0) ny = v.face.a; const dy = wrap(ny - v.yaw) * (1 - exp(-13 * dt)); v.yaw = wrap(v.yaw + dy); turn = max(-1, min(1, dy / dt / 4)); const sp = dt > 0 ? hypot(v.x - px, v.z - pz) / dt : 0; v.v += (min(sp, 30) - v.v) * (1 - exp(-14 * dt)); }
      const gy = this.T.height(v.x, v.z), d = (v.d = hypot(v.x - eye.x, v.z - eye.z)), want = v.k0 * (v.f & F.big ? 1.34 : 1) * (v.name === 'super' ? 1 : 1); v.k = v.k ? v.k + (want - v.k) * min(1, dt * 5) : want; v.gy = gy; const L = v.len, vis = v.x > x0 - L && v.x < x1 + L && v.z > z0 - L && v.z < z1 + L * 1.6; o.visible = vis; if (v.ring) v.ring.visible = vis && !v.dead; if (!vis) { v.a = 0; if (v.bub) v.bub.visible = false; continue; }
      const born = min(1, (now - v.born) * 4), sink = v.dead ? max(0, now - v.dead - (v.kind === 'minion' ? .7 : 1.5)) * L * .3 : 0, h = o.def.info.size[1] * v.k; o.scale.setScalar(v.k * (.4 + .6 * born)); o.position.set(v.x, gy - sink, v.z); o.rotation.set(0, v.yaw, 0, 'YXZ');
      o.setLod(this.close || v.kind === 'champ' ? (this.quality > 1 || this.close ? 0 : 1) : v.kind === 'wild' ? 1 : this.quality > 1 ? 1 : 2); o.setElement(v.el); const hid = v.f & F.hide, st = v.f & (F.ice | F.stun | F.fear); o.ghost = v.f & F.unt ? 1 : hid ? 1.8 : 0; o.meshes[o.lod].castShadow = !o.ghost; o.hurt = max(0, o.hurt - dt * 5); o.mine = v.id === this.hover ? .55 : mine ? .16 : .05;
      if (v.f & F.ice) o.tint.set(.62, .88, 1, .6); else if (v.kind === 'minion') o.tint.set(...TROOP[v.team]); else if (v.f & F.slow) o.tint.set(.4, .62, .9, .2); else if (v.f & F.big) o.tint.set(1, .22, .05, .16 + .06 * sin(now * 9)); else o.tint.w = 0;
      if (v.ring) { v.ring.position.set(v.x, gy + .26, v.z); v.ring.scale.setScalar(v.r * 1.35 * (v.k / v.k0)); }
      if (v.sh > 0 && !v.dead) { if (!v.bub) { v.bub = new THREE.Mesh(this.bubble, this.bub); v.bub.renderOrder = 4; this.scene.add(v.bub); } v.bub.visible = true; v.bub.position.set(v.x, gy + h * .5, v.z); v.bub.scale.set(L * .46, h * .78, L * .56); v.bub.rotation.y = v.yaw; } else if (v.bub) v.bub.visible = false;
      const e = L * .2, s = sin(v.yaw), c = cos(v.yaw), sl = (this.T.height(v.x + s * e, v.z + c * e) - this.T.height(v.x - s * e, v.z - c * e)) / (2 * e); v.sl = (v.sl || 0) + (max(-.5, min(.5, sl)) - (v.sl || 0)) * min(1, dt * 6); o.rotation.x = -v.sl * .8;
      v.a += v.f & F.ice ? 0 : dt; const every = v.kind === 'minion' && this.quality < 2 ? 2 : 1; if (this.frame % every === v.id % every) { v.g.update(min(.1, v.a), { speed: v.dead ? 0 : v.v / v.k, turn, look: 0, dead: !!v.dead, graze: 0, tired: v.hp / v.mx < .25 && v.kind === 'champ', mouth: v.mouth || 0 }); v.mouth = max(0, (v.mouth || 0) - v.a * 3); v.a = 0; if (st && !v.dead && !(v.f & F.ice)) o.rotation.z = sin(now * 9) * .07;
        if (v.g.step && v.kind !== 'minion') { const w = v.g.step; if (d < 26) this.snd.step(KG[v.kind] * (L / 5) ** 3, min(.16, w * .12 + .02) * (mine ? 1 : .6), this.pan(v)); if (v.kind === 'wild' && L > 7) shake = max(shake, w * .12); if (gy < .05) fx.burst(3, v.x, .05, v.z, { ...SPLASH, s: .16, j: L * .12 }); else if (v.v > 4) fx.burst(1, v.x, gy + .1, v.z, { ...DUST, s: L * .12, j: L * .1, a: .2 }); } }
      this.aura(v, dt, h, now);
    }
    return shake;
  }
  /** small signs of what an animal carries: stars when dizzy, roots, buffs */
  aura(v, dt, h, now) {
    if (v.dead) return; const f = v.f, q = (n) => random() < dt * n, L = v.len, S = this.sfx, y = v.gy, fx = this.fx, ring = (r) => { const a = random() * 6.28; return [v.x + sin(a) * r, v.z + cos(a) * r]; };
    if (f & (F.stun | F.fear) && q(16)) { const a = now * 5 + random() * .4, r = L * .16 + .3; fx.add(v.x + sin(a) * r, y + h + .5, v.z + cos(a) * r, { ty: SP.star, c: f & F.fear ? [1.6, .4, 2] : [2.2, 1.9, .6], s: .4, l: .5, v: 0, vy: .1, add: 1, a: 1, j: 0 }); }
    if (f & F.root && q(14)) { const [x, z] = ring(v.r); S.emit(8, .7, x, y + .3, z, .1, .2, .6); } if (f & F.slow && q(9)) { const [x, z] = ring(v.r); fx.add(x, y + .2, z, { ty: SP.dot, c: [.5, .9, 1.6], s: .12, l: .6, vy: .4, v: .3, add: .8, a: .9, j: .1 }); }
    if (f & F.ember && q(9)) { const [x, z] = ring(v.r * 1.1); S.emit(0, .55, x, y + .1, z, .1, .2, .5); } if (f & F.frost && q(8)) { const [x, z] = ring(v.r * 1.1); S.emit(3, .5, x, y + .1, z, .1, .2, .5); } if (f & F.giga && q(14)) { const [x, z] = ring(v.r); S.emit(9, .8, x, y + h * .4, z, .3, .4, .8); } if (f & F.big && q(26)) { const [x, z] = ring(v.r); S.emit(0, 1, x, y + h * random(), z, .3, .4, .9); }
    if (v.el >= 0 && q(v.kind === 'wild' ? 4 : 3)) { const k = (random() - .6) * L * .6; S.emit(v.el, .5, v.x + sin(v.yaw) * k, y + h * .8, v.z + cos(v.yaw) * k, L * .05, .18, .4); }
    if (f & F.recall && q(30)) { const a = now * 4 + random() * .5, r = v.r * 1.5; fx.add(v.x + sin(a) * r, y + .1, v.z + cos(a) * r, { ty: SP.spark, c: [.6, 1.3, 2.4], s: .24, l: 1, vy: 3.4, v: .1, add: 1, st: .2, a: 1, j: 0 }); fx.add(v.x - sin(a) * r, y + .1, v.z - cos(a) * r, { ty: SP.glow, c: [.4, .9, 2], s: .3, l: .8, vy: 2.4, v: .1, add: 1, a: .8, j: 0 }); }
  }
}
