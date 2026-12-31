// How the battlefield looks: ground cover, trees and stones. The shape itself comes from the rules in ../sim/map.js.
import { HALF, L, river, laneness, pit, FALLS, hash, fbm, clamp, sstep } from '../sim/map.js';
export * from '../sim/map.js';
export const TREE = { araucaria: 0, redwood: 1, treefern: 2, cycad: 3, ginkgo: 4, rock: 5, log: 6, calamite: 7, palm: 8, scaletree: 9 };
/** ground texture: dry = trodden sand, wet = mud, ash = dark rock, forest = deep moss */
export function biome(x, z) { const l = laneness(x, z), r = river(x, z); const pd = pit(x, z, -1), pb = pit(x, z, 1); return { dry: clamp((l * .82 + r * .5) * (1 - pd)), wet: clamp(.18 + pd + r * .5 + (fbm(x / 8, z / 8, 91, 2) - .5) * .8), ash: pb, forest: clamp((1 - l) * .95 * (1 - pd) * (1 - pb)) }; }
/** warm on the red side, cool on the blue side: one look at the ground tells whose half it is */
export const sideOf = (x, z) => sstep(-14, 14, L(x, z).a);

const INNER = [TREE.treefern, TREE.palm, TREE.cycad, TREE.ginkgo, TREE.araucaria, TREE.calamite], SIZE = { 0: .24, 1: .22, 2: .6, 3: 1.25, 4: .4, 7: .36, 8: .52, 9: .24 };
/** everything that stands still: trees on the cliffs, stones at their feet, tall ferns to hide in, glowing plants for light */
export function plant(T) {
  const trees = [], tall = [], deco = []; let n = 0;
  for (let z = -HALF + 3; z < HALF - 3; z += 2.3) for (let x = -HALF + 3; x < HALF - 3; x += 2.3) {
    const i = n++, h = (k) => hash(i, 17, k), X = x + (h(1) - .5) * 1.9, Z = z + (h(2) - .5) * 1.9, d = T.wall(X, Z), out = Math.max(Math.abs(X), Math.abs(Z)) - 92; if (out > 30 || FALLS.some((f) => Math.hypot(X - f.x, Z - f.z) < 3.4)) continue;
    if (d < -1 && h(3) < (out > 3 ? .5 : .62)) { const warm = sideOf(X, Z) < .5, r = h(4); let ty = out > 5 ? [TREE.araucaria, TREE.redwood, TREE.scaletree, TREE.palm][(r * 4) | 0] : INNER[(r * INNER.length) | 0]; const front = T.wall(X, Z - 3.6) > -.4; /* right in front of a path, seen from the camera: keep it low */ if (warm && ty === TREE.treefern) ty = TREE.ginkgo; if (front) ty = r < .55 ? TREE.cycad : TREE.treefern; const s = (front && ty !== TREE.cycad ? .6 : 1) * SIZE[ty] * (.75 + h(5) * .5) * (out > 5 ? 1 + Math.min(1.1, out * .06) : 1); trees.push({ ty, x: X, z: Z, y: T.height(X, Z) - .15, s, rot: h(6) * 6.28 }); }
    else if (d < .35 && d > -1 && h(3) < .42) trees.push({ ty: TREE.rock, x: X, z: Z, y: T.height(X, Z), s: .55 + h(5) * .85, rot: h(6) * 6.28 });
    else if (d > .7 && d < 2.6 && !T.b[T.cell(X, Z)] && h(3) < .1 && T.height(X, Z) > .4 && laneness(X, Z) < .3) deco.push({ i: (h(7) * 8) | 0, x: X, z: Z, y: T.height(X, Z), s: .8 + h(5) * .5, rot: h(6) * 6.28 });
  }
  for (let z = -96; z < 96; z += .62) for (let x = -96; x < 96; x += .62) if (T.brush(x, z)) { const k = tall.length; tall.push({ x: x + (hash(k, 3, 1) - .5) * .5, z: z + (hash(k, 3, 2) - .5) * .5, y: T.height(x, z), s: 1.25 + hash(k, 3, 3) * .6, rot: hash(k, 3, 4) * 6.28, ty: hash(k, 3, 5) < .55 ? 0 : 1 }); }
  return { trees, tall, deco };
}
