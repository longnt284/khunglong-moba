// Mouse, keys and thumbs, turned into orders for one champion. Nothing here decides what is allowed: the rules do.
import { M } from '../fx/shapes.js'; import { EL } from '../elements.js'; import { CHAMPS, spells } from '../sim/champs.js'; import { EYES } from '../sim/units.js';
const { hypot, atan2, sin, cos, min, max, abs } = Math;
/** two layouts: walk with WASD (the right button works too), or walk with the right button alone and keep QWER. 0-3 skills, 4-5 spells, 6 fruit, 7 ward or scanner */
const SETS = { wasd: { KeyQ: 0, KeyF: 1, KeyE: 2, KeyR: 3, Digit1: 4, Digit2: 5, Digit3: 6, KeyC: 7, Digit4: 7 }, qwer: { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3, KeyD: 4, KeyF: 5, Digit1: 6, KeyC: 7, Digit4: 7 } }, LABELS = { wasd: ['Q', 'F', 'E', 'R', '1', '2', '3', 'C'], qwer: ['Q', 'W', 'E', 'R', 'D', 'F', '1', 'C'] }, WALK = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
/** g: { eye, views, houses, shapes, T, opt, touch, send(m), self(), playing(), key(code, down) } */
export class Controls {
  constructor(cv, g) {
    Object.assign(this, g); this.cv = cv; this.m = { x: innerWidth / 2, y: innerHeight / 2, in: false }; this.right = false; this.rt = 0; this.edge = { x: 0, z: 0 }; this.aim = null; this.marks = {}; this.at = { x: 0, z: 0 }; this.hover = null; this.stick = null; this.st = 0; this.drag = null; this.down = new Set(); this.left = false; this.lt = 0; this.tgt = 0; this.tt = 0; this.wx = this.wz = 0; this.went = false;
    const pos = (e) => { this.m.x = e.clientX; this.m.y = e.clientY; this.m.in = true; };
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') pos(e); }); document.addEventListener('pointerleave', () => (this.m.in = false)); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', () => { this.right = this.left = false; this.down.clear(); this.stopAim(); this.eye.hold = false; });
    cv.addEventListener('pointerdown', (e) => { if (!this.playing() || e.pointerType === 'touch') return; pos(e); this.look(); if (e.button === 2) { if (this.aim) return this.stopAim(); this.right = true; this.rt = .16; this.click(true); } else if (e.button === 0) { if (this.aim) { const a = this.aim; this.stopAim(); return this.fire(a.i); } if (this.wasd) { this.left = true; this.lt = .14; this.hunt(true); } else if (this.hover && this.enemy(this.hover)) this.attack(this.hover); } });
    addEventListener('pointerup', (e) => { if (e.button === 2) this.right = false; if (e.button === 0) this.left = false; }); addEventListener('wheel', (e) => { if (this.playing() && e.target === cv) this.eye.wheel(e.deltaY); }, { passive: true });
    addEventListener('keydown', (e) => { if (e.target.matches?.('input, select')) return; if (['Tab', 'Space', 'F1'].includes(e.code) || ((e.ctrlKey || e.altKey) && this.live?.() && (e.code in this.keys || e.code in WALK))) e.preventDefault(); if (e.repeat || !this.live?.()) return this.key(e.code, true, e.repeat, e); this.down.add(e.code); if (this.playing() && this.press(e)) return; this.key(e.code, true, false, e); });
    addEventListener('keyup', (e) => { this.down.delete(e.code); if (e.code === 'Space') this.eye.hold = false; if (this.aim?.code === e.code) { const i = this.aim.i; this.stopAim(); if (this.playing()) this.fire(i); } this.key(e.code, false, false, e); });
  }
  get wasd() { return !this.touch && this.opt.keys !== 'qwer'; }
  get keys() { return SETS[this.opt.keys] || SETS.wasd; }
  /** what is written on the button of a skill (0-3), a spell (4-5), the fruit (6), the ward or scanner (7) */
  label(i) { return (LABELS[this.opt.keys] || LABELS.wasd)[i]; }
  enemy(v) { return v.team !== this.views.team; }
  press(e) {
    const c = e.code, i = this.keys[c]; if (i === 6) { this.send({ k: 'pot' }); return true; } if (i < 4 && (e.shiftKey || e.ctrlKey || e.altKey)) { this.send({ k: 'learn', i }); return true; } if (i >= 0) { if (this.opt.fast || this.skill(i).aim === 'self' || this.skill(i).aim === 'wild') this.fire(i); else this.startAim(i, c); return true; }
    if (this.wasd) { if (c in WALK) return true; if (c === 'KeyX') { this.send({ k: 'stop' }); return true; } } else if (c === 'KeyA') { this.look(); this.send({ k: 'amove', x: this.at.x, z: this.at.z }); this.mark(this.at.x, this.at.z, 1); return true; } else if (c === 'KeyS') { this.send({ k: 'stop' }); return true; } if (c === 'KeyB') { this.send({ k: 'recall' }); return true; } if (c === 'KeyG') { this.look(); this.send({ k: 'ping', x: this.at.x, z: this.at.z, w: this.hover && this.enemy(this.hover) ? 1 : 0 }); return true; }
    if (c === 'Space') { this.eye.hold = true; return true; } if (c === 'KeyY') { this.eye.locked = !this.eye.locked; this.note(this.eye.locked ? 'Máy quay bám theo bạn' : 'Máy quay tự do, đưa chuột ra mép để dời'); return true; } return false;
  }
  /** the skill (0-3), spell (4-5), ward or scanner (7) behind a button */
  skill(i) { const s = this.self(); return i < 4 ? CHAMPS[s.ch].k[i] : i === 7 ? (s.tr ? { aim: 'self' } : { aim: 'point', range: EYES[0].range, r: 1.1 }) : spells(s.hunt)[i - 4]; }
  me() { const s = this.self(); return s && this.views.m.get(s.id); }
  // ---- what is under the pointer ----------------------------------------------------------
  look() {
    const e = this.eye, X = (this.m.x / innerWidth) * 2 - 1, Y = 1 - (this.m.y / innerHeight) * 2, p = e.ground(X, Y); this.at.x = p.x; this.at.z = p.z; let best = null, bs = 1; const me = this.self()?.id;
    for (const l of [this.views.list, this.houses.list]) for (const v of l) { if (v.dead || v.id === me || (!v.house && !v.o?.visible)) continue; const y = v.house ? v.y : v.gy || 0, h = v.house ? v.top : v.o.def.info.size[1] * v.k, r = v.r + (v.kind === 'minion' ? .75 : .55) + (v.kind === 'champ' ? .35 : 0); let d = 9; for (const f of [0, .35, .7, 1]) { const q = e.hit(X, Y, y + h * f); d = min(d, hypot(q.x - v.x, q.z - v.z) / r); } d *= v.kind === 'champ' ? .7 : v.house ? 1.1 : 1; if (d < bs) { bs = d; best = v; } } this.hover = best; return best;
  }
  click(first) { const v = this.hover; if (v && this.enemy(v)) { if (first || v.kind !== 'minion') this.attack(v); return; } this.send({ k: 'move', x: this.at.x, z: this.at.z }); if (first) this.mark(this.at.x, this.at.z, 0); }
  attack(v) { this.send({ k: 'atk', id: v.id }); this.mark(v.x, v.z, 1, v.r * 1.2); }
  /** left button held in the WASD layout: whoever is under the pointer, else the last one, else the nearest that can be reached. Works while walking */
  hunt(first) {
    this.look(); const me = this.me(); if (!me) return; const R = this.self().S.range + 1.5, far = (v) => hypot(v.x - me.x, v.z - me.z) - v.r, h = this.hover; let v = h && this.enemy(h) && (!h.house || h.open) ? h : null;
    if (!v && !first) { const q = this.views.at(this.tgt); if (q && !q.dead && this.enemy(q) && far(q) < R + 3) v = q; } if (!v) { v = this.near(this.at.x, this.at.z, 3.5); if (v && far(v) > R) v = null; } if (!v) v = this.reachable(R); if (!v) { this.tgt = 0; return; }
    const fresh = v.id !== this.tgt; this.tgt = v.id; this.tt = .35; if (this.went) this.st = 0; else this.send({ k: 'atk', id: v.id }); if (first || fresh) this.mark(v.x, v.z, 1, v.r * 1.2);
  }
  mark(x, z, red, r = .9) { const c = red ? this.red : this.green; for (const [k, a] of [[1, 1], [.55, .6]]) this.shapes.add({ geo: 'disc', m: M.RANGE, el: 0, col: c, x, z, s: [r * k, 1, r * k], life: .38, a, p: [.14, .1], tick: (q) => { const s = r * k * (1.35 - q.t * 1.4); q.me.scale.set(s, 1, s); q.u.uA.value = a * (1 - q.t / .38); } }); }
  // ---- aiming --------------------------------------------------------------------------------
  startAim(i, code) { this.stopAim(); this.aim = { i, code }; }
  stopAim() { this.aim = null; for (const k in this.marks) { if (this.marks[k]) this.marks[k].dead = true; } this.marks = {}; }
  /** where a skill goes: the pointer, or the drag of a thumb, or the best target when nothing was pointed at */
  target(i) {
    const me = this.me(); if (!me) return null; const k = this.skill(i), R = k.range || k.r || 8; if (this.touch) { const d = this.drag; if (d && d.i === i && hypot(d.x, d.y) > 14) { const l = hypot(d.x, d.y), f = min(1, l / 74) * R, x = me.x + (d.x / l) * f, z = me.z + (d.y / l) * f; return { x, z, id: this.near(x, z, 5, k.aim === 'ally')?.id }; } if (i === 7) return { x: me.x + sin(me.yaw) * 4, z: me.z + cos(me.yaw) * 4 }; const v = this.near(me.x, me.z, R + 3, k.aim === 'ally', k.champ); return v ? { x: v.x, z: v.z, id: v.id } : { x: me.x + sin(me.yaw) * R * .8, z: me.z + cos(me.yaw) * R * .8 }; }
    this.look(); const ally = k.aim === 'ally', h = this.hover; let v = h && !h.house && this.enemy(h) !== ally && (!ally || h.kind === 'champ') ? h : null; if (!v && (k.aim === 'unit' || ally)) v = this.near(this.at.x, this.at.z, 3.2, ally, k.champ); return { x: v && k.aim !== 'point' ? v.x : this.at.x, z: v && k.aim !== 'point' ? v.z : this.at.z, id: v?.id };
  }
  near(x, z, r, ally, champ) { let b = null, s = 1e9; const me = this.self().id; for (const v of this.views.list) { if (v.dead || v.id === me || v.kind === 'ward' || this.enemy(v) === !!ally || ((ally || champ) && v.kind !== 'champ')) continue; const d = hypot(v.x - x, v.z - z) - v.r; if (d > r) continue; const q = d + (v.kind === 'champ' ? 0 : v.kind === 'wild' ? 5 : 9) + (v.hp / v.mx) * 2; if (q < s) { s = q; b = v; } } return b; }
  fire(i) {
    const s = this.self(), k = this.skill(i), me = this.me(); if (!me) return; if (i === 7) { if (s.tw < 1) return this.note(`${EYES[s.tr].name} hồi sau ${s.tc} giây`); const t = this.target(i); return this.send({ k: 'eye', x: t.x, z: t.z }); }
    if (k.aim === 'wild') { this.look(); const h = this.hover, ok = (v) => v.kind === 'wild' && !v.dead && hypot(v.x - me.x, v.z - me.z) - v.r - me.r <= k.range; if (s.sum[1] <= 0 && !this.views.list.some(ok)) return this.note('Chưa có quái rừng nào trong tầm 7 mét'); return this.send({ k: 'sum', i: 1, id: h && ok(h) ? h.id : 0, x: me.x, z: me.z }); }
    const t = this.target(i); if (!t) return; this.send(i < 4 ? { k: 'cast', i, x: t.x, z: t.z, id: t.id } : { k: 'sum', i: i - 4, x: t.x, z: t.z });
  }
  shape(key, o) { let q = this.marks[key]; if (!q || q.dead) q = this.marks[key] = this.shapes.add({ geo: 'disc', el: 0, life: 1e9, hold: 1, x: 0, z: 0, s: [1, 1, 1], a: .9, ...o }); if (!q) return; q.me.position.set(o.x, 0, o.z); q.me.scale.set(...o.s); q.me.rotation.y = o.yaw || 0; q.u.uP.value.set(...o.p, 0, 0, 0); }
  /** paints the reach of the skill that is being aimed */
  draw() {
    const a = this.aim, me = this.me(); if (!a || !me || me.dead) return; const k = this.skill(a.i), t = this.target(a.i), el = a.i < 4 ? EL[CHAMPS[this.self().ch].el] ?? CHAMPS[this.self().ch].el : 10, dx = t.x - me.x, dz = t.z - me.z, d = hypot(dx, dz), yaw = d > .1 ? atan2(dx, dz) : me.yaw, R = k.range || k.r || 0, own = k.aim === 'ally' || k.ally; const col = own ? this.green : this.blue;
    if (R && k.aim !== 'cone') this.shape('range', { m: M.RANGE, col, x: me.x, z: me.z, s: [R, 1, R], p: [.13 / R * 2, .1] });
    if (k.aim === 'line' || k.aim === 'dash') { const w = (k.w || me.r * 2) * .5 + .25; this.shape('main', { m: M.ARROW, el, col, x: me.x + sin(yaw) * R * .5, z: me.z + cos(yaw) * R * .5, s: [w, 1, R * .5], yaw, p: [.16 / w, .3 / R, R / 2] }); }
    else if (k.aim === 'cone') this.shape('main', { m: M.CONE, el, col, x: me.x, z: me.z, s: [R, 1, R], yaw, p: [k.arc, .12 / R] });
    else if (k.aim === 'point') { const r = k.r || 1.4, f = min(1, R / max(.01, d)), X = me.x + dx * f, Z = me.z + dz * f; this.shape('main', { m: M.RANGE, el, col, x: X, z: Z, s: [r, 1, r], p: [.2 / r, .34] }); }
    else if (k.aim === 'unit' || k.aim === 'ally') { const v = t.id && this.views.m.get(t.id), r = v ? v.r * 1.6 : .8; this.shape('main', { m: M.RANGE, el, col: v ? (own ? this.green : this.red) : col, x: v ? v.x : this.at.x, z: v ? v.z : this.at.z, s: [r, 1, r], p: [.18, .3] }); }
  }
  /** warns with a circle when an enemy tower could reach me */
  guard() {
    const me = this.me(); let t = null; if (me && !me.dead) for (const h of this.houses.list) if (h.kind === 'tower' && !h.dead && this.enemy(h) && hypot(h.x - me.x, h.z - me.z) < 15.5) t = h; const q = this.gq; if (q && (!t || q.dead || q.h !== t)) { q.dead = true; this.gq = null; } if (!t) return; const R = 10.5 + me.r;
    if (!this.gq) { this.gq = this.shapes.add({ geo: 'disc', m: M.RANGE, el: 0, col: this.red, x: t.x, z: t.z, s: [R, 1, R], life: 1e9, hold: 1, a: .7, p: [.2 / R, .05] }); if (this.gq) this.gq.h = t; }
  }
  /** the circle my blows reach, and a ring round whoever I am hitting. A target is in reach when the two touch */
  reach() {
    const s = this.self(), me = this.me(), o = this.opt.ring, put = (k, on, q) => { let g = this.rg?.[k]; this.rg ||= {}; if (!on) { if (g) { g.dead = true; this.rg[k] = null; } return; } if (!g || g.dead) g = this.rg[k] = this.shapes.add({ geo: 'disc', m: M.RANGE, el: 0, life: 1e9, hold: 1, a: .6, ...q }); if (!g) return; g.me.position.set(q.x, 0, q.z); g.me.scale.set(q.s[0], 1, q.s[2]); g.u.uP.value.set(q.p[0], q.p[1], 0, 0); g.u.uA.value = q.a; };
    const on = this.playing() && s && me && !me.dead; let tg = on && s.tgt ? this.views.at(s.tgt) : null; if (tg?.dead) tg = null; const R = on ? s.S.range : 1; let close = o === 'always'; if (on && o === 'near') { close = !!tg; if (!close) for (const v of this.views.list) if (!v.dead && this.enemy(v) && v.o?.visible && hypot(v.x - me.x, v.z - me.z) - v.r < R + 4) { close = true; break; } }
    put('own', on && close && o !== 'off', on && { col: this.pale, x: me.x, z: me.z, s: [R, 1, R], p: [.05 / R, .01], a: .55 }); const r = tg ? tg.r : 1, inr = tg && hypot(tg.x - me.x, tg.z - me.z) <= R + r; put('tgt', !!tg, tg && { col: this.red, x: tg.x, z: tg.z, s: [r + .12, 1, r + .12], p: [.16 / r, inr ? .3 : .08], a: inr ? .95 : .55 });
  }
  // ---- every frame ---------------------------------------------------------------------------
  update(dt) {
    this.guard(); this.reach(); this.tt -= dt; if (this.left && this.playing() && (this.lt -= dt) <= 0) { this.lt = .12; this.hunt(false); } if (this.playing()) this.walk(dt); else this.went = false; const e = this.edge; e.x = e.z = 0; if (!this.playing()) { this.hover = null; this.cv.style.cursor = ''; if (this.aim) this.stopAim(); } else if (this.touch) this.draw();
    else { this.look(); const v = this.hover; this.cv.style.cursor = this.aim ? 'crosshair' : v ? (this.enemy(v) ? 'pointer' : 'default') : 'default'; if (this.right && (this.rt -= dt) <= 0) { this.rt = .12; this.click(false); } this.draw(); }
    if (!this.touch && this.m.in && !this.eye.locked && this.live?.()) { const b = 14, { x, y } = this.m; if (x < b) e.x = -1; else if (x > innerWidth - b) e.x = 1; if (y < b) e.z = -1; else if (y > innerHeight - b) e.z = 1; } for (const [k, x, z] of [['ArrowLeft', -1, 0], ['ArrowRight', 1, 0], ['ArrowUp', 0, -1], ['ArrowDown', 0, 1]]) if (this.down.has(k)) { e.x += x; e.z += z; this.eye.locked = false; } this.views.hover = this.hover?.id || 0;
  }
  /** WASD or the thumb stick: a direction, sent at once when it changes and repeated while it is held */
  walk(dt) {
    let x = 0, z = 0; if (this.touch) { const s = this.stick; if (s && hypot(s.x, s.y) > .22) { x = s.x; z = s.y; } } else if (this.wasd) for (const k in WALK) if (this.down.has(k)) { x += WALK[k][0]; z += WALK[k][1]; }
    const l = hypot(x, z), id = this.tt > 0 ? this.tgt : 0; this.st -= dt; if (l < .1) { if (this.went) { this.went = false; this.send({ k: 'dir', x: 0, z: 0, id }); } return; } x /= l; z /= l;
    const turned = abs(x - this.wx) + abs(z - this.wz); if (!this.went || turned > (this.touch ? .12 : .01) || this.st <= 0) { this.send({ k: 'dir', x, z, id }); this.st = .15; this.wx = x; this.wz = z; } this.went = true; this.eye.locked = true;
  }
  /** thumb lets go of the stick */
  halt() { this.stick = null; }
  /** nearest thing worth hitting within r of me, champions first, open houses too */
  reachable(r) { const me = this.me(); let v = this.near(me.x, me.z, r), s = v ? hypot(v.x - me.x, v.z - me.z) + (v.kind === 'champ' ? 0 : 3) : 1e9; for (const h of this.houses.list) { const d = hypot(h.x - me.x, h.z - me.z) - h.r; if (!h.dead && h.open && this.enemy(h) && d < r && d + 1 < s) { s = d + 1; v = h; } } if (!v) for (const w of this.views.list) if (w.kind === 'ward' && !w.dead && this.enemy(w) && hypot(w.x - me.x, w.z - me.z) - w.r < r) v = w; return v; }
  /** big round button: whoever makes most sense to hit from here */
  strike() { const me = this.me(); if (!me) return; const v = this.reachable(this.self().S.range + (this.went ? 0 : 5)); if (v) { this.tgt = v.id; this.tt = .45; if (this.went) this.st = 0; else this.attack(v); } else if (this.went) return; else this.send({ k: 'amove', x: me.x + sin(me.yaw) * 7, z: me.z + cos(me.yaw) * 7 }); }
}
