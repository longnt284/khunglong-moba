// One whole match between bots: it must end, stay sane and be quick enough to run beside the picture.
import test from 'node:test'; import assert from 'node:assert/strict'; import { Sim, DT } from '../src/sim/sim.js'; import { lineup } from '../src/sim/line.js';
test('a match between bots ends with a winner', () => {
  const s = new Sim(lineup([], 1, 20), 2), t0 = performance.now(); let n = 0; while (s.over < 0 && s.t < 2700) { s.step(DT); s.ev.length = 0; if (n++ % 40 === 0) for (const u of s.units) assert.ok(Number.isFinite(u.x + u.z + u.hp), u.kind); }
  assert.ok(s.over >= 0, 'nobody won in 45 minutes'); assert.ok(s.t > 480, `over too soon: ${s.t | 0} s`); assert.ok(s.houses.some((h) => h.kind === 'egg' && h.dead)); assert.ok(s.champs.every((c) => c.lv > 5), 'everybody grows'); assert.ok(s.units.length < 260, `${s.units.length} units left over`); assert.ok((performance.now() - t0) / n < 5, 'a step takes less than 5 ms');
});
