// The battlefield as pure maths: the rules, the bots, the renderer and the tests all read the same map.
//
// Layout is written in lane coordinates (a, b):
//   a = distance from the river, positive on the blue side
//   b = distance from the middle lane, positive towards the top lane
// The jungle is described once for a, b > 0 and mirrored three times, so neither team has a better side.
export const HALF = 128, STEP = 1, N = (HALF * 2) / STEP + 1;
const { floor, sqrt, min, max, abs, hypot, PI, sin, cos } = Math;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
/** integer hash, identical in every browser */
export const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const noise = (x, y, s = 0) => { const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), a), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b); };
export const fbm = (x, y, s = 0, o = 4) => { let a = .5, r = 0, t = 0; for (let k = 0; k < o; k++) { r += a * noise(x, y, s + k); t += a; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; a *= .5; } return r / t; };

const S2 = Math.SQRT1_2;
/** lane coordinates to world */
export const W = (a, b) => ({ x: -(a + b) * S2, z: (a - b) * S2 });
/** world to lane coordinates */
export const L = (x, z) => ({ a: (z - x) * S2, b: (-x - z) * S2 });

const EDGE = 92; // the playable square ends here
const BASE = 122, RING = 40; // middle and radius of a base
const seg = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)); return hypot(px - a[0] - dx * t, pz - a[1] - dz * t); };
const arc = (r, from, to, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const t = lerp(from, to, i / n); return [BASE - cos(t) * r, sin(t) * r]; });
/** walls of one jungle quarter: [radius, points...] in (|a|, |b|) */
const WALLS = [
  [4.4, [20, 14.6], [31, 15.4], [40, 14.4]], [4.2, [55, 14.4], [70, 15.2]], // along the middle lane
  [4.6, [14.6, 22], [16.5, 33], [15.6, 39]], // along the river
  [4, [17.5, 57], [20.5, 66], [18, 76], [15, 87], [13.4, 95]], // round the boss basin up to the side lane
  [2.8, [9.6, 52], [16.500, 54.500]], [2.8, [8.800, 84.500], [14, 87]], // the two gates of a pit: one to the river, one to the side lane
  [4.2, [24, 78], [34, 68.5], [44, 57]], [4.2, [55, 46], [68, 32.5]], // along the side lane
  [3.6, [31, 30], [37, 38.5]], [3.4, [33, 50], [40, 46]], [3.3, [52, 30.5], [58, 27]], // islands inside the jungle
  [2.6, ...arc(RING, .28, .56)], [2.6, ...arc(RING, .86, 1.16)], // ring round the base, open at the three lanes and the two jungle gates
];
/** tall ferns that hide whoever stands inside: [radius, points...] in (|a|, |b|) */
const BRUSH = [
  [2.5, [11, 13], [12.4, 17]], [2.6, [12, 45.5], [12, 50.5]], [2.7, [21, 88], [25.5, 86]],
  [2.3, [22, 105], [29, 98]], [2.3, [46, 81], [53, 74]], [2.4, [45, 27], [45, 32]], [2.3, [24, 46], [24, 50]], [2.2, [66, 23.5], [70, 23.5]],
];
const poly = (A, B, w) => { let d = 1e9; for (let i = 2; i < w.length; i++) d = min(d, seg(A, B, w[i - 1], w[i])); return d - w[0]; };

/** metres to the nearest wall; negative inside one */
export function rawWall(x, z) {
  const q = L(x, z), A = abs(q.a), B = abs(q.b); let d = 1e9;
  for (const w of WALLS) d = min(d, poly(A, B, w));
  // the outer border is a square with round corners, rounder where the river meets the side lanes
  const R = A > B ? 16 : 24, ax = abs(x) - (EDGE - R), az = abs(z) - (EDGE - R);
  d = min(d, R - (ax > 0 && az > 0 ? hypot(ax, az) : max(ax, az)));
  return d + (fbm(x / 7, z / 7, 21, 3) - .5) * 1.9;
}
/** 1 in the middle of the river, 0 on dry land */
export const river = (x, z) => { const q = L(x, z), A = abs(q.a), B = abs(q.b), w = min(A - 7.4, hypot(A - 10.5, B - 30.5) - 4.6) + (fbm(x / 9, z / 9, 33, 2) - .5) * 2.4; return sstep(.5, -2.2, w) * max(sstep(51, 47, B), sstep(89, 94, B) * sstep(121, 112, B)); };
/** the two pits lie on the river line: the dragon sleeps in the lower right one, the baron in the upper left one */
export const PIT = 66;
/** 1 inside a pit, 0 outside; which < 0 is the dragon's, > 0 the baron's */
export const pit = (x, z, which) => { const q = L(x, z); return q.b * which < 0 ? 0 : sstep(16.500, 11, hypot(q.a, abs(q.b) - PIT * 1.03) * .92); };
/** how much of a trodden lane this spot is */
export const laneness = (x, z) => { const q = L(x, z), A = abs(q.a), B = abs(q.b), n = (fbm(x / 6, z / 6, 51, 2) - .5) * 3; const mid = B, side = abs(max(abs(x), abs(z)) - 84), base = hypot(A - BASE, B) - 27; return max(sstep(6.6, 3.6, min(mid, side) + n), sstep(3, -3, base + n)); };

export class World {
  constructor() {
    const h = (this.g = new Float32Array(N * N)), w = (this.w = new Float32Array(N * N)); this.b = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * STEP - HALF, z = j * STEP - HALF, k = j * N + i, d = (w[k] = rawWall(x, z)); h[k] = ground(x, z, d); if (d > .5) this.b[k] = brush(x, z); }
    this.open = new Uint8Array(N * N); for (let k = 0; k < N * N; k++) this.open[k] = w[k] > .95 ? 1 : 0;
    // only ground that can be reached from a fountain counts, so nobody is ever sent into a closed pocket
    const q = [this.cell(...pos(FOUNTAIN[0]))], ok = new Uint8Array(N * N); ok[q[0]] = 1; while (q.length) { const k = q.pop(); for (const d of [1, -1, N, -N]) { const n = k + d; if (this.open[n] && !ok[n]) { ok[n] = 1; q.push(n); } } } this.open = ok;
    this.gs = new Float32Array(N * N); this.from = new Int32Array(N * N); this.mark = new Int32Array(N * N); this.run = 0;
  }
  cell(x, z) { return clamp(Math.round((z + HALF) / STEP), 1, N - 2) * N + clamp(Math.round((x + HALF) / STEP), 1, N - 2); }
  sample(f, x, z) { const u = clamp((x + HALF) / STEP, 0, N - 1.001), v = clamp((z + HALF) / STEP, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b; }
  height(x, z) { return this.sample(this.g, x, z); }
  wall(x, z) { return this.sample(this.w, x, z); }
  normal(x, z, o, e = 1) { o.x = this.height(x - e, z) - this.height(x + e, z); o.z = this.height(x, z - e) - this.height(x, z + e); o.y = 2 * e; const l = hypot(o.x, o.y, o.z); o.x /= l; o.y /= l; o.z /= l; return o; }
  slope(x, z) { const e = 1, dx = this.height(x + e, z) - this.height(x - e, z), dz = this.height(x, z + e) - this.height(x, z - e); return hypot(dx, dz) / (2 * e); }
  /** which patch of tall ferns, 0 = none */
  brush(x, z) { return this.b[this.cell(x, z)]; }
  wet(x, z) { return this.height(x, z) < .12; }
  free(x, z) { return this.open[this.cell(x, z)] === 1; }
  /** pushes a point out of the walls */
  slide(o, r = .95) {
    for (let i = 0; i < 4; i++) { const d = this.wall(o.x, o.z); if (d >= r) return; const e = .6; let gx = this.wall(o.x + e, o.z) - this.wall(o.x - e, o.z), gz = this.wall(o.x, o.z + e) - this.wall(o.x, o.z - e); const l = hypot(gx, gz); if (l < 1e-4) break; o.x += (gx / l) * (r - d) * 1.02; o.z += (gz / l) * (r - d) * 1.02; }
    if (!this.free(o.x, o.z)) { const p = this.nearest(o.x, o.z); if (hypot(p.x - o.x, p.z - o.z) > 1.2) { o.x = p.x; o.z = p.z; } }
  }
  /** closest walkable spot */
  nearest(x, z) {
    if (this.free(x, z)) return { x, z }; const i0 = Math.round(x + HALF), j0 = Math.round(z + HALF); let best = null, bd = 1e9;
    for (let r = 1; r < 90 && !(best && r > bd + 1); r++) for (let k = -r; k <= r; k++) for (const [i, j] of [[i0 + k, j0 - r], [i0 + k, j0 + r], [i0 - r, j0 + k], [i0 + r, j0 + k]]) { if (i < 1 || j < 1 || i > N - 2 || j > N - 2 || !this.open[j * N + i]) continue; const d = hypot(i - HALF - x, j - HALF - z); if (d < bd) { bd = d; best = { x: i - HALF, z: j - HALF }; } }
    return best || { x: 0, z: 0 };
  }
  /** can a body walk straight from one point to the other */
  clear(x0, z0, x1, z1) { const d = hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .7); for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; if (this.wall(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) < .9) return false; } return true; }
  /** can an eye look from one point to the other */
  sees(x0, z0, x1, z1) { const d = hypot(x1 - x0, z1 - z0), n = floor(d / 1.2); for (let i = 1; i < n; i++) { const t = i / n; if (this.w[this.cell(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)] < -.7) return false; } return true; }
  /** way points from here to there, corners cut where the ground allows */
  path(x0, z0, x1, z1) {
    const e = this.nearest(x1, z1); if (this.clear(x0, z0, e.x, e.z)) return [e];
    const s = this.nearest(x0, z0), A = this.cell(s.x, s.z), B = this.cell(e.x, e.z), G = this.gs, F = this.from, M = this.mark, run = (this.run += 2), O = this.open, Wd = this.w, bi = B % N, bj = floor(B / N);
    const heap = [], fs = [], push = (k, f) => { let i = heap.length; heap.push(k); fs.push(f); while (i) { const p = (i - 1) >> 1; if (fs[p] <= f) break; heap[i] = heap[p]; fs[i] = fs[p]; i = p; } heap[i] = k; fs[i] = f; };
    const pop = () => { const k = heap[0], lk = heap.pop(), lf = fs.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && fs[c + 1] < fs[c]) c++; if (fs[c] >= lf) break; heap[i] = heap[c]; fs[i] = fs[c]; i = c; } heap[i] = lk; fs[i] = lf; } return k; };
    const H = (k) => { const dx = abs((k % N) - bi), dz = abs(floor(k / N) - bj); return (dx > dz ? dx + dz * .4142 : dz + dx * .4142) * 1.001; };
    G[A] = 0; F[A] = -1; M[A] = run; push(A, H(A)); let found = A === B;
    while (heap.length && !found) {
      const k = pop(); if (M[k] === run + 1) continue; M[k] = run + 1; if (k === B) { found = true; break; }
      for (let q = 0; q < 8; q++) { const dx = [1, -1, 0, 0, 1, 1, -1, -1][q], dz = [0, 0, 1, -1, 1, -1, 1, -1][q], n = k + dx + dz * N; if (!O[n] || M[n] === run + 1) continue; if (q > 3 && (!O[k + dx] || !O[k + dz * N])) continue; const c = G[k] + (q > 3 ? 1.4142 : 1) * (Wd[n] < 2 ? 1.35 : 1); if (M[n] !== run || c < G[n]) { M[n] = run; G[n] = c; F[n] = k; push(n, c + H(n)); } }
    }
    this.run++; if (!found) return [e]; const raw = [e]; for (let k = F[B]; k > 0 && k !== A; k = F[k]) raw.push({ x: (k % N) - HALF, z: floor(k / N) - HALF }); raw.reverse();
    const out = []; let cx = x0, cz = z0, i = 0; while (i < raw.length) { let j = min(raw.length - 1, i + 60); while (j > i && !this.clear(cx, cz, raw[j].x, raw[j].z)) j -= j - i > 8 ? 4 : 1; out.push(raw[j]); cx = raw[j].x; cz = raw[j].z; i = j + 1; } return out;
  }
}
/** walls become cliffs with trees on top, the river is a shallow ford, the rest is nearly flat */
function ground(x, z, d) {
  const n = fbm(x / 13, z / 13, 5, 3) - .5, rv = river(x, z); let h = 1 + n * .5; h = lerp(h, -.42 + n * .3, rv); const q = L(x, z), pd = hypot(q.a, abs(q.b) - PIT); h += sstep(17, 9, pd) * .22;
  const up = sstep(.25, -1.7, d), out = max(0, max(abs(x), abs(z)) - EDGE); h += up * (2.5 + (fbm(x / 10, z / 10, 61, 3)) * 1.7 + sstep(0, 26, out) * 5 + min(2, max(0, -d) * .22) + sstep(25, 15, pd) * 1.5); return h;
}
function brush(x, z) { const q = L(x, z), A = abs(q.a), B = abs(q.b); for (let i = 0; i < BRUSH.length; i++) if (poly(A, B, BRUSH[i]) < 0) return 1 + i * 4 + (q.a > 0 ? 0 : 1) + (q.b > 0 ? 0 : 2); return 0; }

// ---- where things stand ----------------------------------------------------------
const pos = (p) => [p.x, p.z];
const flip = (p) => ({ x: -p.x || 0, z: -p.z || 0 }); // blue spot to the matching red spot
export const FOUNTAIN = [W(123, 0), W(-123, 0)];
export const LANES = ['top', 'mid', 'bot'];
/** the way minions of a team walk down a lane */
const TOP = [{ x: -84, z: 50 }, { x: -84, z: -60 }, { x: -80.500, z: -73 }, { x: -73, z: -80.500 }, { x: -60, z: -84 }, { x: 50, z: -84 }, W(-111, 0)], MID = [W(88, 0), W(-111, 0)], mirror = (p) => ({ x: -p.z || 0, z: -p.x || 0 }); // across the middle lane
export const ROUTE = [[TOP, MID, TOP.map(mirror)], []];
// red walks the same roads the other way, ending at the blue egg
ROUTE[1] = [TOP.map(mirror).map(flip), MID.map(flip), TOP.map(flip)];
const side = (z) => ({ x: -84, z });
/** buildings: kind, lane (3 = by the egg), tier (1 outer, 2 inner, 3 base, 4 egg guard) */
const HOME = [
  ['tower', 0, 1, side(-28)], ['tower', 0, 2, side(9)], ['tower', 0, 3, side(42)], ['nest', 0, 3, side(49.500)],
  ['tower', 1, 1, W(36, 0)], ['tower', 1, 2, W(60, 0)], ['tower', 1, 3, W(82, 0)], ['nest', 1, 3, W(90, 0)],
  ['tower', 3, 4, W(104, 7.500)], ['tower', 3, 4, W(104, -7.500)], ['egg', 3, 5, W(112, 0)],
];
export const BUILDINGS = [];
for (const [kind, lane, tier, p] of HOME) { const both = lane === 0 ? [[0, p], [2, mirror(p)]] : [[lane, p]]; for (const [ln, q] of both) { BUILDINGS.push({ kind, team: 0, lane: ln, tier, ...q }); const r = flip(q); BUILDINGS.push({ kind, team: 1, lane: ln === 3 ? 3 : 2 - ln, tier, ...r }); } }
/** neutral camps. side: which team's jungle; buff camps differ between the two quarters of a team */
const CAMP = [['buff', 29.500, 61.500], ['pack', 47.500, 38], ['brute', 27.500, 24]];
export const CAMPS = [];
for (const [ty, a, b] of CAMP) for (const s of [1, -1]) for (const u of [1, -1]) CAMPS.push({ ty: ty === 'buff' ? (s * u > 0 ? 'frost' : 'ember') : ty, team: s > 0 ? 0 : 1, ...W(a * s, b * u) });
/** where a ward tells most: ferns by the river, the gates of the two pits, ferns at the side lanes and at the crossings of the jungle */
export const SPOTS = [[12, 48], [11.7, 15], [4.5, 53], [4.5, 81], [23, 87], [45, 29.5], [24, 48]].flatMap(([a, b]) => [1, -1].flatMap((s) => [1, -1].map((u) => W(a * s, b * u))));
export const BOSS = { drake: W(0, -PIT), giga: W(0, PIT) };
/** where water comes down the cliffs into the river: place and the way it falls */
export const FALLS = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([s, u]) => ({ ...W(13.200 * s, 30.500 * u), dx: -s * S2, dz: s * S2 }));
CAMPS.push({ ty: 'giga', team: 2, ...BOSS.giga }, { ty: 'drake', team: 2, ...BOSS.drake });
export const EGG = [W(112, 0), W(-112, 0)];
/** distance along a lane, 0 at the team's own base */
export function along(team, lane, x, z) { const r = ROUTE[team][lane]; let best = 1e9, at = 0, s = 0; for (let i = 1; i < r.length; i++) { const a = [r[i - 1].x, r[i - 1].z], b = [r[i].x, r[i].z], len = hypot(b[0] - a[0], b[1] - a[1]), t = clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (len * len)), d = hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t); if (d < best) { best = d; at = s + t * len; } s += len; } return { at, off: best, len: s }; }
export function pointOn(team, lane, at) { const r = ROUTE[team][lane]; for (let i = 1; i < r.length; i++) { const l = hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z); if (at <= l) { const t = max(0, at / l); return { x: lerp(r[i - 1].x, r[i].x, t), z: lerp(r[i - 1].z, r[i].z, t) }; } at -= l; } return { ...r[r.length - 1] }; }
export { PI, sin, cos, sqrt };
