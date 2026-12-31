// The rules of the match, without any picture: node --test
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT } from '../src/sim/sim.js'; import { lineup } from '../src/sim/line.js'; import { CHAMPS, IDS, ROLES, byRole } from '../src/sim/champs.js'; import { ITEMS, price } from '../src/sim/items.js'; import { BUILDINGS, CAMPS, FOUNTAIN, EGG, ROUTE, W } from '../src/sim/map.js';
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
