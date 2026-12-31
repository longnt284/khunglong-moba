// The rules of the match, without any picture: node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { Sim, DT } from '../src/sim/sim.js'; import { lineup } from '../src/sim/line.js'; import { CHAMPS, IDS, ROLES, byRole } from '../src/sim/champs.js'; import { ITEMS, price } from '../src/sim/items.js'; import { BUILDINGS, CAMPS, FOUNTAIN, EGG, ROUTE, W } from '../src/sim/map.js'; import { HUNT } from '../src/sim/units.js';
const me = 'p1', game = (ch = 'rex', seed = 5) => { const s = new Sim(lineup([{ pid: me, name: 'Thử', ch, team: 0 }], 0, seed), seed), u = s.champs.find((c) => c.pid === me); return { s, u }; };
const run = (s, sec) => { for (let i = 0; i < sec / DT; i++) s.step(DT); };
/** everybody but me stands still and far away; one enemy is put in front of me */
function duel(ch, dist = 3) { const { s, u } = game(ch); for (const c of s.champs) if (c !== u) { c.pid = 'x' + c.id; c.x = c.team ? 70 : -70; c.z = c.team ? -78 : 78; } const e = s.champs.find((c) => c.team === 1), a = s.champs.find((c) => c.team === 0 && c !== u); s.next = 1e9; u.x = -8; u.z = 8; e.x = u.x + dist * .7; e.z = u.z - dist * .7; a.x = u.x - 2; a.z = u.z + 2; for (const c of [u, e, a]) { c.lv = 12; c.sk = [3, 3, 3, 2]; c.pts = 0; c.stale = true; s.stat(c); c.hp = c.S.mx; c.mp = c.S.mm; } e.yaw = 0; run(s, .1); return { s, u, e, a }; }

test('five roles with four different champions each', () => {
  assert.deepEqual(Object.keys(ROLES).sort(), ['assassin', 'fighter', 'healer', 'marksman', 'tank']); for (const r in ROLES) assert.equal(byRole(r).length, 4, r); assert.equal(new Set(IDS.map((i) => CHAMPS[i].name)).size, 20); assert.equal(new Set(IDS.map((i) => CHAMPS[i].el)).size, 20, 'every champion has its own look'); assert.equal(new Set(IDS.flatMap((i) => CHAMPS[i].k.map((k) => k.name))).size, 80, 'eighty different skills');
});
test('the map is fair and every place can be walked to', () => {
  const w = new Sim(lineup([], 0, 1), 1).W, key = (b) => [b.kind, b.tier, Math.round(b.x), Math.round(b.z)].join(), red = new Set(BUILDINGS.filter((b) => b.team).map(key)); for (const b of BUILDINGS.filter((q) => !q.team)) assert.ok(red.has(key({ ...b, x: -b.x, z: -b.z })), 'mirrored ' + key(b));
  const f = FOUNTAIN[0]; for (const g of [...CAMPS, ...ROUTE[0].flat(), FOUNTAIN[1]]) { const p = w.path(f.x, f.z, g.x, g.z), end = p.at(-1); assert.ok(Math.hypot(end.x - g.x, end.z - g.z) < 3, `path to ${g.ty || ''} ${g.x},${g.z}`); }
});
test('line-up: ten seats, people keep their champion, one of each role in a team of bots', () => {
  const l = lineup([{ pid: 'a', name: 'A', ch: 'para', team: 1 }, { pid: 'b', name: 'B', ch: 'rex', team: 0 }], 0, 3); assert.equal(l.length, 10); assert.equal(l.find((s) => s.pid === 'a').ch, 'para'); for (const t of [0, 1]) { const m = l.filter((s) => s.team === t); assert.equal(new Set(m.map((s) => s.ch)).size, 5); assert.equal(new Set(m.map((s) => CHAMPS[s.ch].role)).size, 5); }
});
for (const ch of IDS) test(`all four skills of ${CHAMPS[ch].name} do something`, () => {
  for (let i = 0; i < 4; i++) {
    const k = CHAMPS[ch].k[i], { s, u, e, a } = duel(ch); a.hp = a.S.mx * .3; u.hp = u.S.mx * .6; run(s, .05); s.drain(); const t = k.aim === 'ally' ? a : e, before = [e.hp, a.hp, u.x, u.z, u.fx.length].join(); s.input(u, { k: 'cast', i, x: t.x, z: t.z, id: t.id }); assert.ok(u.cd[i] > 0, k.name + ' goes on cooldown'); assert.ok(u.mp < u.S.mm, k.name + ' costs energy'); run(s, 2.8);
    assert.notEqual([e.hp, a.hp, u.x, u.z, u.fx.length].join(), before, k.name + ' changes something'); assert.ok(s.ev.some(([, , , q]) => q[0] === 'cast'), k.name + ' is shown'); for (const q of s.units) assert.ok(Number.isFinite(q.x + q.z + q.hp), k.name); if (['dmg', 'aoe', 'cc', 'kill', 'team', 'gap'].includes(k.ai) && k.n.a && !(ch === 'utah' && i === 2)) assert.ok(e.hp < e.S.mx, k.name + ' hurts');
  }
});
test('a skill that was not learnt cannot be used, and the last skill needs level 6', () => {
  const { s, u } = game(); s.input(u, { k: 'cast', i: 0, x: 0, z: 0 }); assert.equal(u.cd[0], 0); s.input(u, { k: 'learn', i: 3 }); assert.equal(u.sk[3], 0); s.input(u, { k: 'learn', i: 0 }); assert.equal(u.sk[0], 1); s.input(u, { k: 'learn', i: 1 }); assert.equal(u.sk[1], 0, 'only one point at level 1');
});
test('walking to a point: the right button', () => { const { s, u } = game(); u.x = -8; u.z = 8; s.input(u, { k: 'move', x: 6, z: -6 }); run(s, 4); assert.ok(Math.hypot(u.x - 6, u.z + 6) < 1, `${u.x},${u.z}`); assert.equal(u.ord, null); });
test('walking by direction: WASD', () => {
  const { s, u } = duel('rex', 30); const x = u.x, z = u.z; for (let i = 0; i < 10; i++) { s.input(u, { k: 'dir', x: 1, z: 0 }); s.step(DT); s.step(DT); } const d = u.x - x; assert.ok(Math.abs(d - u.S.ms) < .8, `one second at ${u.S.ms} m/s went ${d}`); assert.ok(Math.abs(u.z - z) < .6);
  s.input(u, { k: 'dir', x: 0, z: 0 }); const q = u.x; run(s, .5); assert.ok(Math.abs(u.x - q) < .01, 'stands still when the key is let go');
  s.input(u, { k: 'dir', x: 3, z: 4 }); run(s, .1); assert.ok(Math.abs(Math.hypot(u.ord.x, u.ord.z) - 1) < 1e-6, 'a longer arrow is not faster'); run(s, 3); assert.equal(u.ord, null, 'stops by itself when nothing is heard any more'); s.input(u, { k: 'dir', x: NaN, z: 'a' }); run(s, .1); assert.ok(Number.isFinite(u.x));
});
test('WASD never walks into a wall', () => { const { s, u } = duel('rex', 30); for (let a = 0; a < 16; a++) { u.x = -8; u.z = 8; for (let i = 0; i < 60; i++) { s.input(u, { k: 'dir', x: Math.sin(a * .393), z: Math.cos(a * .393) }); s.step(DT); assert.ok(s.W.wall(u.x, u.z) > .8, `${u.x},${u.z} is ${s.W.wall(u.x, u.z)} from the wall`); } } });
test('striking while walking', () => {
  const { s, u, e } = duel('dilo', 6); const x = u.x; for (let i = 0; i < 40; i++) { s.input(u, { k: 'dir', x: -.7, z: .7, id: e.id }); s.step(DT); } assert.ok(e.hp < e.S.mx, 'shot on the way'); assert.ok(u.x < x - 3, 'and kept walking'); s.input(u, { k: 'dir', x: 0, z: 0, id: e.id }); assert.equal(u.ord?.t, 'atk', 'goes on striking when the feet stop');
});
test('shop: only at home, parts count, recommended items exist', () => {
  const { s, u } = game(); s.input(u, { k: 'buy', id: 'fang0' }); assert.deepEqual(u.items, ['fang0']); assert.equal(Math.round(u.gold), 100); u.gold = 9999; u.x = 0; u.z = 0; s.input(u, { k: 'buy', id: 'boots' }); assert.equal(u.items.length, 1, 'too far away'); for (const i of IDS) for (const l of Object.values(CHAMPS[i].paths)) for (const b of l) assert.ok(ITEMS[b], `${i} ${b}`);
  for (const id in ITEMS) if (ITEMS[id].from?.length) assert.ok(price(id, ITEMS[id].from).cost < ITEMS[id].cost, id);
});
test('death, waiting, and coming back; the killer is paid', () => { const { s, u, e } = duel('rex'); const g = u.gold; e.hp = 1; s.hit(u, e, 50, 't'); assert.ok(e.dead); assert.ok(u.gold > g + 100); assert.equal(u.k, 1); assert.equal(e.d, 1); run(s, e.back - s.t + .2); assert.ok(!e.dead); assert.ok(Math.hypot(e.x - FOUNTAIN[1].x, e.z - FOUNTAIN[1].z) < 6); });
test('recall brings you home, a blow stops it', () => { const { s, u, e } = duel('rex', 40); s.input(u, { k: 'recall' }); run(s, 3); assert.ok(u.rec > 0); s.hit(e, u, 20, 'p'); run(s, .1); assert.ok(!(u.rec > 0)); s.input(u, { k: 'recall' }); run(s, 6.2); assert.ok(s.home(u)); });
test('towers fall in order, one alone hits them weakly, the egg ends the match', () => {
  const { s, u } = duel('rex', 60), t = (tier) => s.houses.find((h) => h.team === 1 && h.lane === 1 && h.kind === 'tower' && h.tier === tier), a = t(1), b = t(2); assert.ok(s.open(a)); assert.ok(!s.open(b)); assert.equal(s.hit(u, b, 500, 'p', { basic: 1 }), 0); const h0 = a.hp; s.hit(u, a, 1, 'p', { basic: 1 }); const alone = h0 - a.hp; const m = s.spawn(0, 1, 'melee', 0); m.x = a.x - 3; m.z = a.z + 3; const h1 = a.hp; s.hit(u, a, 1, 'p', { basic: 1 }); assert.ok(alone > 0 && alone < (h1 - a.hp) * .5, 'without troops it hurts much less');
  for (const h of s.houses) if (h.team === 1 && h.kind !== 'egg') { h.dead = true; h.hp = 0; h.back = 1e9; } const egg = s.houses.find((h) => h.team === 1 && h.kind === 'egg'); egg.hp = 1; s.hit(u, egg, 1, 'p', { basic: 1 }); assert.equal(s.over, 0); const at = s.t; s.input(u, { k: 'move', x: 0, z: 0 }); run(s, .2); assert.ok(s.t >= at);
});
test('nobody sees through the fog', () => { const { s, u, e } = duel('rex', 60); run(s, 1); assert.ok(!s.frame(0).u.some((q) => q[0] === e.id)); e.x = u.x + 4; e.z = u.z - 4; run(s, .5); assert.ok(s.frame(0).u.some((q) => q[0] === e.id)); });
test('someone joins late, leaves, and the match goes on', () => { const { s } = game(); run(s, 5); const v = s.seat('p2', 'Bạn', 'theri', 1); assert.equal(v.pid, 'p2'); assert.equal(v.team, 1); s.leave('p2'); assert.equal(v.pid, null); run(s, 5); });
test('another computer can take the match over', () => { const { s, u } = game(); run(s, 60); u.items = ['boots']; const o = JSON.parse(JSON.stringify(s.save())), q = Sim.load(o); assert.ok(Math.abs(q.t - s.t) < .01); assert.equal(q.champs.length, 10); const v = q.champs.find((c) => c.pid === me); assert.deepEqual(v.items, ['boots']); assert.equal(v.ch, 'rex'); assert.ok(q.units.filter((m) => m.kind === 'minion').length > 0); for (let i = 0; i < 200; i++) q.step(DT); });
test('rubbish from the network does no harm', () => { const { s, u } = game(); for (const m of [{}, { k: 'cast', i: 99 }, { k: 'cast', i: -1 }, { k: 'learn', i: 'x' }, { k: 'buy', id: '__proto__' }, { k: 'buy' }, { k: 'sell', i: 1e9 }, { k: 'atk', id: {} }, { k: 'move', x: Infinity, z: null }, { k: 'sum', i: 7 }, { k: 'dir', x: 1e99, z: 0, id: 'q' }, { k: 'ping' }]) { s.input(u, m); s.step(DT); } assert.ok(Number.isFinite(u.x + u.z + u.hp + u.gold)); void EGG; void W; });
test('last hits in a row pay a little more, and only a fair miss ends them', () => {
  const { s, u, e } = duel('rex', 40), T = (hp = 1) => { const m = s.spawn(1, 1, 'melee', 0); m.x = u.x + 1.5; m.z = u.z; m.hp = hp; m.S.ms = m.ms = 0; return m; }, own = s.spawn(0, 1, 'melee', 1); own.x = -60; own.z = 60; const got = [];
  for (let i = 0; i < 10; i++) { const m = T(), g = u.gold; s.hit(u, m, 50, 'p', { basic: 1 }); assert.ok(m.dead); got.push(Math.round((u.gold - g - m.gold) * 100) / 100); } assert.deepEqual(got, [0, 0, 1, 2, 3, 4, 4, 4, 4, 24]); assert.equal(u.run, 10);
  // somebody else's blow, far away: no miss. A friend's blow: no miss. While an enemy champion is at me: no miss
  s.t += 5; let m = T(); m.x = u.x + 30; s.hit(own, m, 50, 'p'); assert.equal(u.run, 10, 'too far away to count'); const pal = s.champs.find((c) => c.team === 0 && c !== u); m = T(); s.hit(pal, m, 50, 'p', { basic: 1 }); assert.equal(u.run, 10, 'a friend took it'); s.hit(e, u, 5, 'p'); m = T(); s.hit(own, m, 50, 'p'); assert.equal(u.run, 10, 'busy with a champion');
  s.t += 5; m = T(); s.drain(); s.hit(own, m, 50, 'p'); assert.ok(m.dead); assert.equal(u.run, 0, 'in reach and let go'); assert.ok(s.drain()[0].some((q) => q[0] === 'lost' && q[2] === 10));
});
test('nothing tells a player which blow would kill', () => { const { s, u } = duel('rex'); assert.ok(!('lh' in s.self(u))); assert.ok(!/ĐÁNH/.test(fs.readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8'))); });
/** one monster next to me */
const beast = (s, u, ty) => { s.t = 600; s.step(DT); const c = s.camps.find((q) => q.ty === ty), m = s.get(c.live[0]); u.x = m.x + 3; u.z = m.z; s.watch(); return { c, m }; };
test('the finishing bite: exact, only for monsters, comes with the egg and goes with it', () => {
  const { s, u, e } = duel('rex', 3); s.t = 20; const f = FOUNTAIN[0]; s.input(u, { k: 'sum', i: 1 }); assert.ok(u.sum[1] > 100, 'the healing spell first'); u.sum[1] = 0; const [x, z] = [u.x, u.z]; u.x = f.x; u.z = f.z; s.input(u, { k: 'buy', id: 'hunt0' }); assert.equal(u.hunt, 1); s.input(u, { k: 'buy', id: 'hunt0' }); assert.equal(u.items.length, 1, 'only one egg'); u.x = x; u.z = z;
  s.input(u, { k: 'sum', i: 1, id: e.id }); assert.equal(u.sum[1], 0, 'not for champions, and no waiting time for nothing'); const { m } = beast(s, u, 'drake'), h = m.hp; s.input(u, { k: 'sum', i: 1 }); assert.ok(Math.abs(h - m.hp - HUNT.bite(u)) < 1e-6, 'no armour, no bonus'); assert.equal(u.sum[1], 50);
  // whoever bites last gets the dragon
  const o = s.champs.find((c) => c.team === 1 && c !== e); o.hunt = 1; o.x = m.x - 3; o.z = m.z; m.hp = HUNT.bite(o) - 1; s.watch(); s.input(o, { k: 'sum', i: 1, id: m.id }); assert.ok(m.dead); assert.deepEqual(s.drakes, [0, 1]);
  u.x = f.x; u.z = f.z; s.input(u, { k: 'sell', i: 0 }); assert.equal(u.hunt, 0);
});
test('the egg hatches after enough camps, and camps can be cleared by one hunter', () => {
  const { s, u } = duel('spino', 60); u.items = ['hunt0']; u.hunt = 1; u.stale = true; u.sk = [1, 0, 0, 0]; u.lane = -1; s.t = 34; run(s, 2); const c = s.camps.find((q) => q.team === 0 && q.ty === 'ember'); u.x = c.x + 3; u.z = c.z; const t0 = s.t; while (c.live.length && s.t < t0 + 60) { if (u.sum[1] <= 0) s.input(u, { k: 'sum', i: 1 }); s.input(u, { k: 'atk', id: c.live[0] }); s.step(DT); } assert.ok(!u.dead && s.t - t0 < 35, `took ${s.t - t0} s, dead ${u.dead}`); assert.equal(u.souls, 1); assert.ok(s.has(u, 'ember'));
  const g = () => { const m = s.spawn(1, 1, 'melee', 0), b = u.gold; u.run = 0; s.hit(u, m, 1e4, 't'); return (u.gold - b) / m.gold; }; assert.ok(Math.abs(g() - .6) < .01, 'troops pay the hunter less'); u.souls = HUNT.need - 1; s.feast(u, 1); assert.equal(u.hunt, 2); assert.deepEqual(u.items, []); assert.ok(Math.abs(g() - 1) < .01);
});
test('a team only knows of a camp what it saw', () => {
  const { s, u, e } = duel('rex', 60); s.t = 34.9; run(s, .2); const i = s.camps.findIndex((q) => q.team === 0 && q.ty === 'brute'), c = s.camps[i], m = s.get(c.live[0]); assert.equal(s.board(0).up[i], 0); s.hit(u, m, 1e5, 't'); assert.ok(s.board(0).up[i] > 80); assert.equal(s.board(1).up[i], 0, 'they saw nothing'); void e;
});
test('wards: seen by their own side only, blocked by walls, open a fern patch, three at most, three blows', () => {
  const { s, u, e } = duel('rex', 60); s.t = 60; const b = W(12, 48), spot = s.W.nearest(b.x, b.z); assert.ok(s.W.brush(spot.x, spot.z)); u.x = spot.x + 5; u.z = spot.z; const p = s.W.nearest(u.x, u.z); u.x = p.x; u.z = p.z; u.tw = 2; s.input(u, { k: 'eye', x: spot.x, z: spot.z }); const w = s.units.find((q) => q.kind === 'ward'); assert.ok(w && w.team === 0); assert.equal(u.tw, 1); assert.ok(w.br > 0);
  u.x = -70; u.z = 70; e.x = spot.x; e.z = spot.z + 1; const eb = s.W.brush(e.x, e.z); run(s, 2.2); const sees = (t, id) => s.frame(t).u.some((q) => q[0] === id); assert.ok(eb && sees(0, e.id), 'whoever hides in the ferns is seen'); assert.ok(!sees(1, w.id), 'the ward is not'); s.input(e, { k: 'atk', id: w.id }); assert.ok(e.ord?.id !== w.id, 'and cannot be struck');
  for (const f of s.units) if (f.kind === 'ward') assert.ok(!s.foes(e, e.x, e.z, 9).includes(f), 'skills pass it by');
  // the scanner of the other side
  e.tr = 1; e.tw = 1; s.input(e, { k: 'eye' }); run(s, .3); assert.ok(sees(1, w.id), 'laid bare'); assert.ok(!sees(0, e.id), 'and blind'); const g = e.gold; for (let i = 0; i < 3; i++) { assert.ok(!w.dead); s.hit(e, w, 500, 'p', { basic: 1 }); } assert.ok(w.dead); assert.ok(e.gold - g >= 29); assert.equal(s.hit(e, w, 1, 'p', { basic: 1 }), 0);
  for (let i = 0; i < 5; i++) { u.tw = 1; s.input(u, { k: 'eye', x: u.x + i, z: u.z }); } assert.equal(s.units.filter((q) => q.kind === 'ward' && !q.dead).length, 3); run(s, 160); assert.equal(s.units.filter((q) => q.kind === 'ward' && !q.dead).length, 0, 'they wither');
});
test('a scan lasts nine seconds, then the ward works again', () => {
  const { s, u, e, a } = duel('rex', 60); a.x = -70; a.z = 74; s.t = 60; u.x = 0; u.z = 0; s.input(u, { k: 'eye', x: 3, z: 0 }); const w = s.units.find((q) => q.kind === 'ward'); u.x = -70; u.z = 70; e.x = 6; e.z = 2; e.tr = 1; e.tw = 1; run(s, 2); assert.ok(s.sees(0, e)); s.input(e, { k: 'eye' }); run(s, 1); assert.ok(!s.sees(0, e)); run(s, 9); assert.ok(s.sees(0, e)); assert.ok(!w.dead && !s.sees(1, w));
});
test('ward or scanner: one at a time, changed at home, charges come back and are not won by changing', () => {
  const { s, u } = game(); assert.equal(u.tr, 0); assert.equal(u.tw, 1); s.input(u, { k: 'eye', x: u.x + 2, z: u.z }); assert.equal(u.tw, 0); s.input(u, { k: 'swap' }); assert.equal(u.tr, 1); assert.equal(u.tw, 0); s.input(u, { k: 'swap' }); s.input(u, { k: 'swap' }); assert.equal(u.tw, 0); s.input(u, { k: 'eye' }); assert.equal(u.scan, 0); u.x = 0; u.z = 0; s.input(u, { k: 'swap' }); assert.equal(u.tr, 1, 'not out in the field'); u.dead = false; u.x = FOUNTAIN[0].x; u.z = FOUNTAIN[0].z; run(s, 90); assert.equal(u.tw, 1);
});
test('one bot walks the jungle unless a person does', () => {
  const { s, u } = game('rex', 9); s.input(u, { k: 'buy', id: 'hunt0' }); run(s, 6); assert.ok(!s.champs.some((c) => c.team === 0 && c.pid === null && c.lane < 0)); assert.equal(s.champs.filter((c) => c.team === 1 && c.lane < 0 && c.hunt).length, 1); const l = s.champs.filter((c) => c.team === 0 && c !== u).map((c) => c.lane).sort(); assert.deepEqual([...new Set(l)], [0, 1, 2]);
  const g = game('rex', 9); g.s.input(g.u, { k: 'buy', id: 'fang0' }); run(g.s, 32); assert.equal(g.s.champs.filter((c) => c.team === 0 && c.pid === null && c.lane < 0 && c.hunt).length, 1, 'a bot fills in');
});
test('wards, eggs and streaks survive a change of host', () => { const { s, u } = game(); run(s, 60); u.hunt = 1; u.souls = 4; u.run = 6; u.tr = 0; u.tw = 1; s.eye(u, u); const n = s.units.filter((q) => q.kind === 'ward' && !q.dead).length, q = Sim.load(JSON.parse(JSON.stringify(s.save()))), v = q.champs.find((c) => c.pid === me); assert.deepEqual([v.hunt, v.souls, v.run], [1, 4, 6]); assert.equal(q.units.filter((w) => w.kind === 'ward').length, n); run(q, 5); assert.equal(q.board(0).up.length, CAMPS.length); });
