// Finds out which champions are too strong: many bot matches, then a fit of every champion's own share in winning (its team mates and enemies taken out).
//   node tools/balance.mjs [matches] [first seed] [level] [file to add the results to]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os'; import fs from 'node:fs';
import { Sim, DT } from '../src/sim/sim.js'; import { lineup } from '../src/sim/line.js'; import { CHAMPS, IDS } from '../src/sim/champs.js';
const N = +(process.argv[2] ?? 48), S0 = +process.argv[3] || 0, L = +(process.argv[4] ?? 1), F = process.argv[5];
if (!isMainThread) for (const m of workerData.l) {
  const l = lineup([], 1, m * 17 + 3); l.forEach((s) => (s.lvl = workerData.L)); const s = new Sim(l, m + 1); while (s.over < 0 && s.t < 3000) { s.step(DT); s.ev.length = 0; }
  parentPort.postMessage({ m, over: s.over, t: s.t, c: s.champs.map((c) => [c.ch, c.team, c.k, c.d, c.a, Math.round(c.earned), Math.round(c.dealt), Math.round(c.healed), Math.round(c.tanked), c.cs]) });
} else {
  let out = F && fs.existsSync(F) ? fs.readFileSync(F, 'utf8').trim().split('\n').filter(Boolean).map((r) => JSON.parse(r)) : []; const n = os.availableParallelism(), todo = Array.from({ length: N }, (_, i) => S0 + i), fresh = [];
  if (N > 0) await Promise.all(Array.from({ length: n }, (_, i) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { l: todo.filter((_, k) => k % n === i), L }, argv: process.argv.slice(2) }); w.on('message', (r) => fresh.push(r)); w.on('error', no); w.on('exit', ok); })));
  if (F && fresh.length) fs.appendFileSync(F, fresh.map((r) => JSON.stringify(r)).join('\n') + '\n'); out.push(...fresh);
  // two fits with a little pull towards zero: who wins, and how much gold the team is ahead
  const K = IDS.length, fit = (ys, lam) => { const A = Array.from({ length: K }, (_, i) => Array.from({ length: K }, (_, j) => (i === j ? lam : 0))), b = Array(K).fill(0); out.forEach((r, q) => { const x = Array(K).fill(0); for (const c of r.c) x[IDS.indexOf(c[0])] += c[1] ? -1 : 1; for (let i = 0; i < K; i++) if (x[i]) { b[i] += x[i] * ys[q]; for (let j = 0; j < K; j++) A[i][j] += x[i] * x[j]; } }); for (let i = 0; i < K; i++) { const p = A[i][i]; for (let j = i; j < K; j++) A[i][j] /= p; b[i] /= p; for (let k = 0; k < K; k++) if (k !== i) { const f = A[k][i]; for (let j = i; j < K; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; } } return b; };
  const lead = (r) => r.c.reduce((a, c) => a + (c[1] ? -1 : 1) * c[5], 0) / r.c.reduce((a, c) => a + c[5], 0), w = fit(out.map((r) => (r.over === 0 ? .5 : -.5)), 4), g = fit(out.map(lead), 4), row = {};
  const T = out.map((r) => r.t / 60).sort((a, b) => a - b); console.log(`${out.length} matches, blue won ${out.filter((r) => r.over === 0).length}, ${T[0].toFixed(1)} to ${T.at(-1).toFixed(1)} min, median ${T[T.length >> 1].toFixed(1)}`);
  IDS.forEach((id, i) => { const l = out.flatMap((r) => r.c.filter((c) => c[0] === id).map((c) => [r, c])), av = (k) => l.reduce((a, [, c]) => a + c[k], 0) / l.length; row[id] = { role: CHAMPS[id].role, n: l.length, 'win%': Math.round(100 * l.filter(([r, c]) => c[1] === r.over).length / l.length), 'own%': Math.round(50 + 100 * w[i]), lead: +(g[i] * 100).toFixed(1), k: +av(2).toFixed(1), d: +av(3).toFixed(1), a: +av(4).toFixed(1), gold: Math.round(av(5)), dmg: Math.round(av(6)), heal: Math.round(av(7)), tank: Math.round(av(8)), cs: Math.round(av(9)) }; }); console.table(row);
}
