// Bots. A bot only acts through the same orders as a player and only knows what its team can see.
import { CHAMPS } from './champs.js';
import { ITEMS, price, piece, isBoot } from './items.js';
import { FOUNTAIN, along, pointOn, BOSS, SPOTS, clamp, hash } from './map.js';
import { WILD, HUNT, EYES } from './units.js';

const { sin, cos, hypot, atan2, min, max, sqrt, PI } = Math;
/** 0 easy, 1 normal, 2 hard. aim = metres of error, lead = how well it predicts, last = share of last hits it goes for, grow = share of gold and experience it earns, eye = how eagerly it plants wards and looks for them */
export const LEVELS = [
  { name: 'Dễ', tick: .5, aim: 2.6, lead: .15, last: .4, nerve: .8, combo: .3, ult: .4, grow: .72, eye: .3 },
  { name: 'Vừa', tick: .28, aim: 1.3, lead: .6, last: .7, nerve: .97, combo: .6, ult: .75, grow: .95, eye: .7 },
  { name: 'Khó', tick: .16, aim: .45, lead: 1, last: .95, nerve: 1.06, combo: .95, ult: 1, grow: 1.15, eye: 1 },
];
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);
const melee = (u) => !CHAMPS[u.ch].shot;
/** rough worth of a champion in a fight */
export const power = (u) => { const S = u.S; let sh = 0; for (const f of u.fx) if (f.k === 'shield') sh += f.v; const life = (u.hp + sh) * (1 + (S.ar + S.mr) / 220), burst = S.ad * S.as * (1 + S.crit * .8) + S.ap * .55 + (u.sk[0] + u.sk[1] + u.sk[2]) * 7 + (u.sk[3] && u.cd[3] <= 0 ? u.sk[3] * 35 : 0) + S.healp * 60; return sqrt(life * burst) / 100; };

/** the shopping lists of a champion: [[name, ids], ...] */
export const paths = (ch) => Object.entries(CHAMPS[ch].paths);
/** the finished thing to work towards. u.way = which of the lists is followed */
export function want(u) { if (u.lane < 0 && !u.hunt) return 'hunt0'; const l = paths(u.ch), own = [...u.items], shod = own.some((q) => isBoot(q) && q !== 'boots'); for (const id of (l[u.way || 0] || l[0])[1]) { const i = own.indexOf(id); if (i >= 0) { own.splice(i, 1); continue; } if ((ITEMS[id].tier === 0 && (u.earned > 1500 || u.hunt)) || (isBoot(id) && shod)) continue; return id; } return null; }
export function shop(s, u) {
  u.way ??= s.rnd() < .5 ? 0 : 1 + Math.floor(s.rnd() * (paths(u.ch).length - 1));
  for (let g = 0; g < 14; g++) {
    const id = want(u); if (!id) break; const p = price(id, u.items), full = u.items.length - p.used.length >= 6; if (full) { const i = u.items.findIndex((q) => ITEMS[q].tier === 0 && !ITEMS[q].hunt); if (i < 0) break; s.sell(u, i); continue; }
    if (u.gold >= p.cost) { if (!s.buy(u, id)) break; continue; } const f = piece(id, u.items, u.gold); if (!f) break; if (u.items.length - f.used.length >= 6) { const i = u.items.findIndex((q) => ITEMS[q].tier === 0 && !ITEMS[q].hunt); if (i < 0) break; s.sell(u, i); continue; } if (!s.buy(u, f.id)) break;
  }
  while (u.pots < (u.lv < 9 ? 2 : 1) && u.gold >= 50 && s.buy(u, 'potion'));
}
export function study(s, u) { const o = CHAMPS[u.ch].order; let g = 0; while (u.pts > 0 && g++ < 20) { if (s.learn(u, 3)) continue; if (u.lv <= 3) { const i = o.find((k) => u.sk[k] === 0); if (i !== undefined && s.learn(u, i)) continue; } if (!o.some((k) => s.learn(u, k))) break; } }

/** somebody has to walk the jungle: a person who bought the hunter's egg, else one bot. The others share the lanes */
function roles(s) {
  const at = (c) => (c.pid === null ? c.lane : c.dead || s.home(c) ? c.lane : [0, 1, 2].reduce((b, l) => (along(c.team, l, c.x, c.z).off < along(c.team, b, c.x, c.z).off ? l : b), 1)), trade = (u, a, b) => { const i = u.items.indexOf(a); if (i >= 0) { u.items[i] = b; u.stale = true; } };
  for (const team of [0, 1]) {
    const l = s.champs.filter((c) => c.team === team), bots = l.filter((c) => c.pid === null), man = l.some((c) => c.pid !== null && c.hunt), hunter = bots.find((c) => c.lane < 0), n = [0, 0, 0]; for (const c of l) if (!(c.lane < 0 && c.pid === null) && !c.hunt) { const k = at(c); if (k >= 0) n[k]++; } n[2] *= .55;
    if (man && hunter) { hunter.lane = [1, 0, 2].reduce((b, k) => (n[k] < n[b] ? k : b), 1); if (hunter.hunt === 1) { trade(hunter, 'hunt0', paths(hunter.ch)[0][1][0]); hunter.hunt = 0; hunter.souls = 0; } }
    else if (!man && !hunter && s.t > 26) { const w = { fighter: 0, tank: .2, assassin: .3, healer: 1.2, marksman: 2 }, u = bots.sort((a, b) => (b.hunt ? 9 : 0) - (a.hunt ? 9 : 0) || n[b.lane] - w[CHAMPS[b.ch].role] - (n[a.lane] - w[CHAMPS[a.ch].role]))[0]; if (u) { u.lane = -1; const b = u.items.find((q) => ITEMS[q].tier === 0); if (!u.hunt && b) { trade(u, b, 'hunt0'); u.hunt = 1; } } }
  }
}
/** the finishing bite: always for dragon and baron, for camps only while no boss is near */
function bite(s, u, L) {
  if (!u.hunt || u.sum[1] > 0) return; const v = HUNT.bite(u), g = s.goal[u.team], soon = g?.k === 'boss' || s.camps.some((c) => WILD[c.ty].boss && !c.live.length && c.at - s.t < 40);
  for (const e of s.units) if (e.kind === 'wild' && !e.dead && dist(e, u) < HUNT.range + u.r + e.r && s.sees(u.team, e)) if (e.boss ? e.hp <= v && s.rnd() < .3 + L.combo * .7 : !soon && e.S.mx > 700 && e.hp > v * .5) return s.spell(u, 1, { x: e.x, z: e.z, id: e.id });
}
/** wards and the scanner. True while the bot is busy with one */
function eyes(s, u, c) {
  const L = c.L; if (c.foes.some((q) => dist(q, u) < 10)) return false; let w = null, wd = u.scan > s.t ? 14 : u.S.range + 7; for (const e of s.units) if (e.kind === 'ward' && e.team !== u.team && !e.dead && s.sees(u.team, e) && dist(e, u) < wd) { wd = dist(e, u); w = e; } if (w && !c.tower) { s.order(u, { t: 'atk', id: w.id }); return true; }
  if (u.tw < 1 || s.t < (u.eyeAt ?? 45)) return false; const f = FOUNTAIN[u.team], o = FOUNTAIN[1 - u.team], g = s.goal[u.team], rest = () => (u.eyeAt = s.t + 6 + (1 - L.eye) * 130 * s.rnd());
  if (u.tr) { if ((g?.k === 'boss' && dist(g, u) < 17) || (dist(u, o) < dist(u, f) + 14 && SPOTS.some((p) => dist(p, u) < 8))) { s.eye(u, u); rest(); } return false; }
  const own = s.units.filter((e) => e.kind === 'ward' && e.team === u.team && !e.dead); let b = null, bd = u.hp > u.S.mx * .55 ? 21 : 7; for (const p of SPOTS) { const d = dist(p, u); if (d < bd && dist(p, o) > 88 && !own.some((e) => dist(e, p) < 16)) { bd = d; b = p; } } if (!b) return false;
  if (bd <= EYES[0].range - .3) { s.eye(u, b); rest(); u.eyeGo = 0; return false; } if (u.eyeGo && s.t > u.eyeGo) { u.eyeGo = 0; u.eyeAt = s.t + 20; return false; } u.eyeGo ||= s.t + 6; step(s, u, b.x, b.z); return true;
}

/** what a whole team is after; looked at again every few seconds */
export function plan(s, dt) {
  if ((s.planAt = (s.planAt ?? 1) - dt) > 0) return; s.planAt = 2.5; roles(s); const late = s.t > 480 || s.towers[0] + s.towers[1] >= 5;
  for (const team of [0, 1]) {
    const mine = s.champs.filter((c) => c.team === team), up = mine.filter((c) => !c.dead), foes = s.champs.filter((c) => c.team !== team), alive = foes.filter((c) => !c.dead).length, old = s.goal[team]; let g = null;
    // somebody knocks at our door
    let worst = 0; for (const h of s.houses) { if (h.team !== team || h.dead || !s.open(h)) continue; const n = foes.filter((c) => !c.dead && s.sees(team, c) && dist(c, h) < 17).length, w = n * (1 + h.tier * .4) + (h.tier > 3 && s.units.some((u) => u.kind === 'minion' && u.team !== team && !u.dead && dist(u, h) < 13) ? 1.5 : 0); if (w > worst && (late || h.tier > 2)) { worst = w; g = { k: 'defend', x: h.x, z: h.z, lane: h.lane, n: Math.ceil(n) + 1 }; } }
    const hp = up.reduce((a, c) => a + c.hp / c.S.mx, 0) / max(1, up.length);
    if (!g && s.t > 200 && up.length >= 3 && hp > .6) for (const ty of ['giga', 'drake']) { const c = s.camps.find((q) => q.ty === ty); if (!c.live.length || s.t < (s.skip?.[team + ty] || 0)) continue; if (old?.k === 'boss' && old.ty === ty && s.t - old.at > (ty === 'giga' ? 80 : 50)) { (s.skip ??= {})[team + ty] = s.t + 70; continue; } const h = up.some((q) => q.hunt && q.sum[1] < 4), edge = up.length - alive - (h ? 0 : 1), m = s.get(c.live[0]), theft = h && m && s.sees(team, m) && m.hp < m.S.mx * .75 && s.get(m.foe)?.team === 1 - team && up.length >= alive - 1; if (theft || (ty === 'giga' ? up.length >= 4 && (edge >= 1 || (old?.k === 'boss' && old.ty === ty) || (up.length === 5 && hp > .8 && hash(Math.floor(s.t / 40), team, 5 + s.seed) < .35)) : edge >= 1 || (late && hash(Math.floor(s.t / 40), team, 3 + s.seed) < .4) || (old?.k === 'boss' && old.ty === ty))) { const p = BOSS[ty]; g = { k: 'boss', ty, x: p.x, z: p.z, id: c.live[0], at: old?.k === 'boss' && old.ty === ty ? old.at : s.t }; break; } }
    if (!g && late) { let best = -1e9; for (const lane of [0, 1, 2]) { const t = target(s, team, lane); if (!t) continue; const a = front(s, team, lane), v = a.at / a.len + (t.tier - 1) * .12 + (1 - t.hp / t.S.mx) * .35 + (old?.k === 'push' && old.lane === lane ? .22 : 0) + (lane === 1 ? .06 : 0); if (v > best) { best = v; g = { k: 'push', lane, x: t.x, z: t.z, id: t.id }; } } }
    s.goal[team] = g;
  }
}
/** next enemy building on a lane */
export function target(s, team, lane) { let b = null; for (const h of s.houses) if (h.team !== team && !h.dead && (h.lane === lane || h.lane === 3) && s.open(h) && (!b || h.tier < b.tier || (h.tier === b.tier && h.hp < b.hp))) b = h; return b; }
/** how far our troops have come on a lane */
export function front(s, team, lane) { let at = 0, n = 0, len = 1; for (const u of s.units) if (u.kind === 'minion' && u.team === team && u.lane === lane && !u.dead) { const q = along(team, lane, u.x, u.z); len = q.len; if (q.off < 9) { n++; if (q.at > at) at = q.at; } } const h = post(s, team, lane), q = along(team, lane, h.x, h.z); return { at: max(at, q.at + 4), n, len: q.len, home: q.at }; }
const post = (s, team, lane) => { let b = null; for (const h of s.houses) if (h.team === team && h.kind === 'tower' && !h.dead && (h.lane === lane || h.lane === 3) && (!b || h.tier < b.tier)) b = h; return b || FOUNTAIN[team]; };
/** nearest spot behind own towers */
function refuge(s, u) { let b = FOUNTAIN[u.team], bd = 1e9; const f = FOUNTAIN[u.team], me = dist(u, f); for (const h of s.houses) if (h.team === u.team && h.kind === 'tower' && !h.dead) { const d = dist(u, h); if (dist(h, f) < me + 4 && d < bd) { bd = d; const k = dist(h, f) || 1; b = { x: h.x + ((f.x - h.x) / k) * 3.5, z: h.z + ((f.z - h.z) / k) * 3.5 }; } } return b; }

function lead(s, u, e, speed, L, ct = .2) { const d = dist(u, e), t = (speed ? d / speed : .1) + ct, k = e.moved >= s.t - .12 && e.goYaw !== undefined ? e.S.ms * t * L.lead : 0, a = s.rnd() * 2 * PI, r = s.rnd() * L.aim * min(1, d / 9); return { x: e.x + sin(e.goYaw || 0) * k + sin(a) * r, z: e.z + cos(e.goYaw || 0) * k + cos(a) * r, id: e.id }; }
/** tries the skills that make sense now; true when one was used */
function skills(s, u, e, c) {
  const L = c.L, C = CHAMPS[u.ch], d = e ? dist(u, e) - e.r : 99, hero = e?.kind === 'champ', near = c.foes.filter((q) => dist(q, u) < 7).length;
  for (const i of [3, 1, 0, 2]) {
    const k = C.k[i]; if (k.re) { const f = u.fx.find((q) => q.k === 'again' && q.i === i); if (f) { if (s.t < (f.from || 0) || s.rnd() > L.combo) continue; let q = k.re(s, u, e, c, f); if (q === 'away') q = refuge(s, u); if (q && s.cast(u, i, { x: q.x, z: q.z, id: q.id })) return true; continue; } }
    if (!s.ready(u, i) || s.rnd() > (i === 3 ? L.ult : L.combo)) continue; const R = k.range || k.r || 5, ct = (k.ct || 0) + .1; let g = null; if (k.bot) g = k.bot(s, u, e, c); else
    switch (k.ai) {
      case 'dmg': if (e && d < R * .92 && (hero || (c.farm && u.mp > u.S.mm * .45))) g = lead(s, u, e, k.aim === 'line' ? 28 : 0, L, ct + (k.aim === 'point' ? .5 : 0)); break;
      case 'cc': if (hero && d < R * .85) g = lead(s, u, e, k.aim === 'point' ? 0 : 27, L, ct + (k.aim === 'point' ? .6 : 0)); else if (e?.kind === 'wild' && !e.boss && d < R * .7) g = e; break;
      case 'aoe': if (e && d < k.r * .85 && (hero || (c.farm && u.mp > u.S.mm * .45))) g = u; break;
      case 'gap': if (e && ((c.fight && hero && d < R * .95 && d > 1.8) || (e.kind === 'wild' && d < R && d > 2.5)) && !(c.tower && !c.kill)) g = { x: e.x, z: e.z, id: e.id }; break;
      case 'stealth': if ((c.fight && hero && d < 12 && d > 3) || (c.flee && near)) g = u; break;
      case 'kill': if (c.fight && hero && d < R * .95) { const need = k.aim === 'unit' ? s.val(u, k.n.a, u.sk[3]) * .7 + (e.S.mx - e.hp) * .18 + u.S.ad * 1.3 : e.S.mx * .62; if (e.hp < need) g = { x: e.x, z: e.z, id: e.id }; } break;
      case 'guard': if ((near && s.t - u.hurtAt < 1) || (e?.kind === 'wild' && d < 3)) g = u; break;
      case 'team': { const n = c.foes.filter((q) => dist(q, u) < R * .8).length; if (hero && c.fight && d < R * .75 && (n >= 2 || e.hp < e.S.mx * .55 || c.foes.length === 1)) g = lead(s, u, e, 22, L); break; }
      case 'snipe': if (hero && d < R * .88) { const v = s.val(u, k.n.a, u.sk[3]) * (100 / (100 + e.S.ar)); if (e.hp < v * 1.15 + (e.S.mx - e.hp) * .1 || (c.fight && e.hp < e.S.mx * .7)) g = lead(s, u, e, k.aim === 'line' && k.act !== 'breath' ? 26 : 0, L, ct); } break;
      case 'charge': if ((c.fight && hero && d < 14 && d > 2) || (c.flee && near)) g = u; break;
      case 'aimed': if (c.fight && hero && d < u.S.range + 3 && nearest(c.foes, u) > 6.5) g = u; else if (c.farm && e?.boss) g = u; break;
      case 'fight': if (e && c.fight && hero && d < (C.shot ? u.S.range : 5)) g = u; else if (i !== 3 && e && (e.boss || (e.kind === 'wild' && d < 3))) g = u; break;
      case 'zone': if (e && d < R * .95 && (hero || (c.farm && c.crowd >= 3 && u.mp > u.S.mm * .5) || e.boss)) g = lead(s, u, e, 0, L); break;
      case 'kite': { const q = c.foes.find((f) => dist(f, u) < 4.5); if (q) { const a = atan2(u.x - q.x, u.z - q.z) + (s.rnd() - .5) * .9; g = { x: u.x + sin(a) * 5, z: u.z + cos(a) * 5 }; } else if (c.fight && hero && d < u.S.range && s.rnd() < .5) { const a = atan2(e.x - u.x, e.z - u.z) + (s.rnd() < .5 ? 1.4 : -1.4); g = { x: u.x + sin(a) * 5, z: u.z + cos(a) * 5 }; } break; }
      case 'peel': if (c.foes.some((f) => dist(f, u) < 4.6)) g = u; break;
      case 'shield': { const q = c.pals.filter((p) => dist(p, u) < k.r && s.t - p.hurtAt < 1.2 && p.hp < p.S.mx * .9); if (q.length && c.foes.length) g = u; break; }
      case 'heal': { const q = c.pals.filter((p) => dist(p, u) < R).sort((a, b) => a.hp / a.S.mx - b.hp / b.S.mx)[0]; if (q && q.hp / q.S.mx < (u.mp > u.S.mm * .6 ? .82 : .6)) g = { x: q.x, z: q.z, id: q.id }; break; }
      case 'healzone': { const q = c.pals.filter((p) => dist(p, u) < R + 2).sort((a, b) => a.hp / a.S.mx - b.hp / b.S.mx)[0]; if (q && q.hp / q.S.mx < .75) g = { x: q.x, z: q.z }; break; }
      case 'shield1': { const q = c.pals.filter((p) => dist(p, u) < R && s.t - p.hurtAt < .9).sort((a, b) => a.hp / a.S.mx - b.hp / b.S.mx)[0]; if (q && (c.foes.length || q.hp < q.S.mx * .5)) g = { x: q.x, z: q.z, id: q.id }; break; }
      case 'save': { const q = c.pals.filter((p) => dist(p, u) < R && p.hp / p.S.mx < .4 && s.t - p.hurtAt < 1.5)[0]; if (q && c.foes.length) g = { x: q.x, z: q.z, id: q.id }; break; }
    }
    if (g && s.cast(u, i, { x: g.x, z: g.z, id: g.id })) return true;
  }
  return false;
}
const nearest = (l, u) => l.reduce((a, q) => min(a, dist(q, u)), 99);
const step = (s, u, x, z, amove) => { const p = s.W.nearest(clamp(x, -91, 91), clamp(z, -91, 91)), o = u.ord; if (o && o.t === (amove ? 'amove' : 'move') && hypot(o.x - p.x, o.z - p.z) < 1.5) return; if (hypot(u.x - p.x, u.z - p.z) < .8) { if (o && o.t === 'move') s.order(u, null); return; } s.order(u, { t: amove ? 'amove' : 'move', x: p.x, z: p.z }); };
const away = (s, u, e, m) => { const f = refuge(s, u), a = atan2(u.x - e.x, u.z - e.z), b = atan2(f.x - u.x, f.z - u.z); step(s, u, u.x + (sin(a) * .6 + sin(b)) * m * .7, u.z + (cos(a) * .6 + cos(b)) * m * .7); };

export function think(s, u, dt) {
  if ((u.brain = (u.brain ?? s.rnd()) - dt) > 0) return; const L = LEVELS[u.skill] || LEVELS[1]; u.brain = L.tick * (.75 + s.rnd() * .5); if (u.pts) study(s, u); if (u.dead) { shop(s, u); return; }
  const hp = u.hp / u.S.mx, home = s.home(u); bite(s, u, L); if (home) { shop(s, u); if (!u.tr && s.t > 240 && L.eye > .5 && (u.lane < 0 || CHAMPS[u.ch].role === 'tank')) s.swap(u); if (hp < .93 || (u.mp < u.S.mm * .75 && s.t > 30)) { if (u.ord) s.order(u, null); return; } u.tired = false; } if (u.cst || u.mv || s.stuck(u)) return;
  const C = CHAMPS[u.ch], foes = [], pals = []; let nd = 99, near = null; for (const c of s.champs) { if (c.dead) continue; const d = dist(c, u); if (c.team === u.team) { if (d < 15) pals.push(c); } else if (d < 21 && s.sees(u.team, c) && !s.has(c, 'unt')) { foes.push(c); if (d < nd) { nd = d; near = c; } } }
  if (u.rec > 0) { if (nd < 13) s.order(u, null), (u.rec = 0); else return; }
  const c = { L, foes, pals, fight: false, flee: false, farm: false, tower: false, kill: false, crowd: 0 };
  let tw = null; for (const h of s.houses) if (h.kind === 'tower' && h.team !== u.team && !h.dead && dist(h, u) < h.S.range + 5) tw = h; const tank = tw ? s.units.filter((q) => q.kind === 'minion' && q.team === u.team && !q.dead && dist(q, tw) < tw.S.range).length : 0; const inTw = tw && dist(tw, u) < tw.S.range + u.r + .6; c.tower = !!inTw;
  if (hp < .55 && u.pots && s.t - u.hurtAt < 8 && !home) s.pot(u);
  // weigh the fight
  let P = 0, E = 0; for (const q of pals) if (dist(q, u) < 13) P += power(q) * (q === u ? 1 : .85); for (const q of foes) if (dist(q, u) < 15) E += power(q); let ratio = E ? (P / E) * L.nerve : 9; let tgt = null, best = 1e9; for (const q of foes) { const d = dist(q, u), v = q.hp * (1 + q.S.ar / 150) * (C.role === 'assassin' ? 1.4 : 1) + d * (melee(u) ? 90 : 60) + (d > u.S.range + 7 ? 900 : 0); if (v < best) { best = v; tgt = q; } }
  const guard = tgt && s.houses.find((h) => h.kind === 'tower' && h.team !== u.team && !h.dead && dist(h, tgt) < h.S.range + 1.5), burst = u.S.ad * 3 + u.S.ap * 1.2 + (u.sk[0] + u.sk[2]) * 35; c.kill = !!tgt && tgt.hp < burst * .8 && hp > .35; if (guard && tank < 2 && !c.kill) ratio *= .5; const back = s.houses.some((h) => h.kind === 'tower' && h.team === u.team && !h.dead && tgt && dist(h, tgt) < h.S.range); if (back) ratio *= 1.5;
  const eng = u.eng && s.t - u.eng < 4, td = tgt ? dist(tgt, u) : 99, reach = u.S.range + (melee(u) ? 8 : 4);
  // healers look after the others whatever else happens
  if (C.role === 'healer' && skills(s, u, null, c)) return;
  if (hp < .2 || u.tired || (hp < .33 && E > 0 && !c.kill) || (ratio < .72 && nd < 13 && !(c.kill && td < u.S.range + 3))) {
    if (hp < .33) u.tired = true; c.flee = true; if (near && nd < 7) { skills(s, u, near, c); if (hp < .2 && u.skill > 0 && !u.hunt && u.sum[1] <= 0) s.spell(u, 1, u); if (hp < .16 && nd < 5 && u.sum[0] <= 0 && s.rnd() < .3 * u.skill) { const f = refuge(s, u); s.spell(u, 0, f); } for (let i = 0; i < 3; i++) { const k = C.k[i]; if ((k.aim === 'dash' || k.aim === 'point') && (k.ai === 'gap' || k.ai === 'kite') && s.ready(u, i) && s.rnd() < L.combo) { const f = refuge(s, u); s.cast(u, i, f); return; } } }
    const f = refuge(s, u); if (nd > 15 && dist(u, f) < 9 && s.t - u.hurtAt > 2.5 && hp < .6) { if (!home) s.recall(u); return; } if (hp > .7) u.tired = false; if (nd > 18 && dist(u, FOUNTAIN[u.team]) < 45 && hp < .6) return step(s, u, FOUNTAIN[u.team].x, FOUNTAIN[u.team].z); return near && nd < 9 ? away(s, u, near, 9) : step(s, u, f.x, f.z);
  }
  if (tgt && td < reach && (ratio > 1.12 || (eng && ratio > .88) || c.kill)) {
    c.fight = true; if (u.tired !== true) u.eng = s.t; if (skills(s, u, tgt, c)) return; if (u.skill > 0 && hp < .4 && !u.hunt && u.sum[1] <= 0) s.spell(u, 1, u);
    if (!melee(u) && td < u.S.range * .55 && u.wait > .15 && near && melee(near) && nd < 6 && s.rnd() < .35 + L.lead * .5) return away(s, u, near, 5); return s.order(u, { t: 'atk', id: tgt.id });
  }
  // standing in tower fire for nothing
  if (inTw && (tw.foe === u.id || tank < 1)) { const a = atan2(u.x - tw.x, u.z - tw.z), f = refuge(s, u), b = atan2(f.x - u.x, f.z - u.z); return step(s, u, u.x + (sin(a) + sin(b)) * 6, u.z + (cos(a) + cos(b)) * 6); }
  // shopping trip
  if (nd > 17 && !home && s.t - u.hurtAt > 4) { const id = want(u), p = id && price(id, u.items).cost; if (((p && u.gold > p + 100 && p > 900) || hp < .42 || (u.mp < u.S.mm * .12 && u.lv > 2)) && !c.fight) { const f = refuge(s, u); if (dist(u, f) > 14) return step(s, u, f.x, f.z); if (s.goal[u.team]?.k !== 'defend') return s.recall(u); } }
  if (eyes(s, u, c)) return;
  const ping = s.pinged && s.pinged.team === u.team && s.t - s.pinged.t < 8 && dist(s.pinged, u) < 60 ? s.pinged : null; if (ping && dist(ping, u) > 7) return step(s, u, ping.x, ping.z, 1);
  const g = s.goal[u.team]; if (g && (g.k !== 'defend' || dist(g, u) < 95 || s.t > 480)) { if (g.k === 'boss') { const m = s.get(g.id); if (m && !m.dead) { const n = s.champs.filter((q) => q.team === u.team && !q.dead && dist(q, m) < 16).length, w = g.ty === 'giga' ? 4 : 2; if (dist(u, m) > 14 || n < w) return step(s, u, g.x + sin(u.slot * 2) * 9, g.z + cos(u.slot * 2) * 9); if (skills(s, u, m, { ...c, farm: true })) return; return s.order(u, { t: 'atk', id: m.id }); } } else if (g.k === 'defend') { const prefer = s.champs.filter((q) => q.team === u.team && !q.dead).sort((a, b) => dist(a, g) - dist(b, g)).slice(0, max(2, g.n)); if (prefer.includes(u)) { if (dist(u, g) > 11) return step(s, u, g.x, g.z); return lane(s, u, c, g.lane === 3 ? 1 : g.lane, ratio, tgt, td); } } else if (g.k === 'push') { const lone = u.lane >= 0 && u.lane !== g.lane && C.role === 'fighter'; return lane(s, u, c, lone ? u.lane : g.lane, ratio, tgt, td); } }
  if (u.lane < 0) return jungle(s, u, c, ratio); return lane(s, u, c, u.lane, ratio, tgt, td);
}
/** stands with the troops, takes last hits, pokes, and helps to break towers */
function lane(s, u, c, ln, ratio, tgt, td) {
  const f = front(s, u.team, ln), T = target(s, u.team, ln), me = along(u.team, ln, u.x, u.z), L = c.L, R = u.S.range; if (me.off > 22 && dist(u, pointOn(u.team, ln, f.at)) > 24) { const p = pointOn(u.team, ln, max(f.home, f.at - 12)); return step(s, u, p.x, p.z); }
  const h = s.lasthit(u), blow = { melee: h[0], ranged: h[1], siege: h[2], super: h[3] }; let last = null, any = null, ad = 1e9, n = 0, ripe = false; for (const m of s.units) { if (m.kind !== 'minion' || m.team === u.team || m.dead || !s.sees(u.team, m)) continue; const d = dist(m, u) - m.r; if (d < 12) n++; if (d > R + 4) continue; const v = blow[m.troop]; if (m.hp < v * 1.05 + (.25 + (melee(u) ? 0 : d / 32)) * 32 && hash(m.id, u.id, 5) < L.last) { if (!last || m.hp < last.hp) last = m; } else if (d < R + .5 && m.hp < v * 1.05 + 70 && hash(m.id, u.id, 5) < L.last) ripe = true; if (d < ad) { ad = d; any = m; } } c.crowd = n;
  // poke
  if (tgt && td < R + 1 && ratio > .8 && !c.tower && s.rnd() < .25 + L.combo * .35) { if (skills(s, u, tgt, c)) return; if (td < R + tgt.r) { u.eng = 0; return s.order(u, { t: 'atk', id: tgt.id }); } }
  if (last && !(c.tower && dist(last, u) > R)) return s.order(u, { t: 'atk', id: last.id });
  const own = s.units.filter((q) => q.kind === 'minion' && q.team === u.team && !q.dead && T && dist(q, T) < 11.5).length; if (T && dist(T, u) < 24 && (own >= 2 || (T.kind !== 'tower' && c.pals.length > 1)) && ratio > .9) { if (dist(T, u) < R + T.r + 2 || T.foe !== u.id) return s.order(u, { t: 'atk', id: T.id }); }
  if (ripe && n < 9) { if (u.ord?.t === 'atk') s.order(u, null); return; } // saves the blow for a troop that is about to fall
  const push = s.t > 330 || !c.foes.length || n > 6; if (any && ad < R + (melee(u) ? 3 : .5) && (push || s.rnd() < .3)) { if (push && n >= 3) { c.farm = true; if (skills(s, u, any, c)) return; } return s.order(u, { t: 'atk', id: any.id }); }
  const hold = melee(u) ? 1.5 : R * .62; let at = f.at - hold; if (T && f.n && own < 2) { const q = along(u.team, ln, T.x, T.z); at = min(at, q.at - (T.kind === 'tower' ? T.S.range + 2.5 : 4)); } if (!f.n && !c.pals.some((p) => p !== u)) at = f.home + 1; const p = pointOn(u.team, ln, max(0, at)), o = (u.slot % 5) - 2, q = pointOn(u.team, ln, at + 2), a = atan2(q.x - p.x, q.z - p.z) + PI / 2; step(s, u, p.x + sin(a) * o * 1.2 + (s.rnd() - .5) * 1.4, p.z + cos(a) * o * 1.2 + (s.rnd() - .5) * 1.4);
}
/** walks from camp to camp, and drops in on a lane when an enemy stands too far forward */
function jungle(s, u, c, ratio) {
  const f = FOUNTAIN[u.team], hp = u.hp / u.S.mx; if (u.lv >= 4 && hp > .6 && s.t > (u.gankAt || 0)) { let b = null, v = 0; for (const e of s.champs) { if (e.team === u.team || e.dead || !s.sees(u.team, e)) continue; const k = dist(e, f) < dist(e, FOUNTAIN[e.team]) + 14 ? 1 : 0, d = dist(e, u); if (!k || d > 62 || s.houses.some((h) => h.team === e.team && h.kind === 'tower' && !h.dead && dist(h, e) < 12)) continue; const w = (1.6 - e.hp / e.S.mx) * 40 - d * .5; if (w > v) { v = w; b = e; } } if (b) { u.gank = { id: b.id, t: s.t + 11 }; u.gankAt = s.t + 34; } }
  if (u.gank) { const e = s.get(u.gank.id); if (e && !e.dead && s.t < u.gank.t && s.sees(u.team, e) && hp > .45) return step(s, u, e.x, e.z); u.gank = null; }
  let m = null, v = 1e9; for (const q of s.camps) { const far = hypot(q.x - u.x, q.z - u.z); if (q.team !== u.team || (!q.live.length && q.at - s.t > far / u.S.ms)) continue; const d = far - (WORTH[q.ty] || 0); if (d < v) { v = d; m = q; } }
  if (m && (hp > .38 || u.lv > 8)) { if (!m.live.length) return step(s, u, m.x, m.z); const w = m.live.map((id) => s.get(id)).filter((q) => q && !q.dead).sort((a, b) => a.hp - b.hp)[0]; if (w) { if (dist(w, u) > 13) return step(s, u, m.x, m.z); if (skills(s, u, w, { ...c, farm: true })) return; return s.order(u, { t: 'atk', id: w.id }); } }
  // nothing to hunt: wait for the first camps, or stand in the middle
  if (s.t < 36) { const q = s.camps.find((k) => k.team === u.team && k.ty === 'ember'); return step(s, u, q.x + 3, q.z); } if (hp < .5) { const r = refuge(s, u); if (dist(u, r) > 8) return step(s, u, r.x, r.z); return s.recall(u); } return lane(s, u, c, u.id % 2 ? 1 : u.team === 0 ? 0 : 2, ratio, null, 99);
}
const WORTH = { frost: 14, ember: 14, brute: 5, pack: 4 };
