// Plays whole matches between bots, one per processor core at a time, and prints how they went:
//   node tools/match.mjs [matches] [level blue] [level red]      one match prints its whole story
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os';
import { Sim, DT } from '../src/sim/sim.js'; import { lineup } from '../src/sim/line.js'; import { CHAMPS } from '../src/sim/champs.js';
const N = +process.argv[2] || 1, A = +(process.argv[3] ?? 1), B = +(process.argv[4] ?? 1);
function play(m, story) {
  const l = lineup([], 1, m * 17 + 3); l.forEach((s) => (s.lvl = s.team ? B : A)); const s = new Sim(l, m + 1), t0 = performance.now(), log = []; let worst = 0;
  while (s.over < 0 && s.t < 3000) {
    const a = performance.now(); s.step(DT); worst = Math.max(worst, performance.now() - a);
    if (story) { for (const [, , , e] of s.ev) if (['kill', 'fall', 'boss', 'over', 'ace'].includes(e[0])) log.push(`${Math.floor(s.t / 60)}:${String(Math.floor(s.t % 60)).padStart(2, 0)} ${e[0]} ${e.slice(1).map((v) => { const u = s.get(v); return u?.ch ? u.ch + u.team : JSON.stringify(v); }).join(' ')}`); if (s.t % 60 < DT) log.push(`-- ${Math.round(s.t / 60)} min, units ${s.units.length}, lv ${s.champs.map((c) => c.lv).join(' ')}, gold ${s.champs.map((c) => Math.round(c.earned / 100) / 10).join(' ')}`); }
    s.ev.length = 0; for (const u of s.units) if (!Number.isFinite(u.x + u.z + u.hp)) throw new Error('not a number: ' + JSON.stringify([u.kind, u.sp, u.x, u.z, u.hp]));
  }
  return { m, story: log, over: s.over, t: s.t, ms: performance.now() - t0, worst, kills: s.kills, towers: s.towers, drakes: s.drakes, champs: s.champs.map((c) => ({ ch: c.ch, w: c.team === s.over ? 1 : 0, k: c.k, d: c.d, a: c.a, cs: c.cs, lv: c.lv, gold: c.earned, dmg: c.dealt, heal: c.healed, tank: c.tanked })) };
}
if (!isMainThread) { for (const m of workerData) parentPort.postMessage(play(m)); }
else {
  const out = []; if (N === 1) out.push(play(0, 1)); else { const n = Math.min(N, os.availableParallelism()); await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: Array.from({ length: N }, (_, m) => m).filter((m) => m % n === i), argv: process.argv.slice(2) }); w.on('message', (r) => out.push(r)); w.on('error', no); w.on('exit', ok); }))); }
  const wins = [0, 0], sum = {}; for (const r of out.sort((a, b) => a.m - b.m)) { if (r.story.length) console.log(r.story.join('\n')); if (r.over >= 0) wins[r.over]++; if (N < 20) console.log(`match ${r.m}: team ${r.over} in ${(r.t / 60).toFixed(1)} min, kills ${r.kills}, towers ${r.towers}, drakes ${r.drakes}, slowest step ${r.worst.toFixed(1)} ms`); for (const c of r.champs) { const q = (sum[c.ch] ??= { n: 0 }); q.n++; for (const k in c) if (k !== 'ch') q[k] = (q[k] || 0) + c[k]; } }
  const T = out.map((r) => r.t / 60).sort((a, b) => a - b); console.log('wins', wins, 'length', T[0].toFixed(1), 'to', T.at(-1).toFixed(1), 'min, median', T[T.length >> 1].toFixed(1), '| slowest step', Math.max(...out.map((r) => r.worst)).toFixed(1), 'ms');
  console.table(Object.fromEntries(Object.entries(sum).map(([k, q]) => [k, { role: CHAMPS[k].role, n: q.n, 'win%': Math.round((q.w / q.n) * 100), ...Object.fromEntries(['k', 'd', 'a', 'cs', 'lv', 'gold', 'dmg', 'heal', 'tank'].map((f) => [f, +(q[f] / q.n).toFixed(q[f] / q.n > 60 ? 0 : 1)])) }])));
}
