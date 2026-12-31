// Mesozoic flora: conifers, tree ferns, cycads, ginkgos, horsetails. There was no grass yet.
import * as THREE from 'three'; import { CLEAR } from './clear.js';
import { TREE, HALF, hash, rng, laneness, biome, FALLS } from './terrain.js';
import { wind, fogU, FOG_PARS } from './land.js'; import { floraMaterial, GLOWS, cover } from './flora.js'; import { GLOW_PARS, glowU } from '../fx/glow.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), { sin, cos, PI, min, max, floor } = Math;

/** a leaf card that bends along its length; aW = how much the wind moves it */
function card(P, N, U, W, I, o, az, el, L, w, bend, seg, sway, roll = 0, bush = 0) {
  const d = V(sin(az), 0, cos(az)), s0 = V(cos(az), 0, -sin(az)), base = P.length / 3; let p = o.clone(), a = el;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, dir = d.clone().multiplyScalar(cos(a)).addScaledVector(V(0, 1, 0), sin(a)), up = V(0, 1, 0).multiplyScalar(cos(a)).addScaledVector(d, -sin(a)), s = s0.clone().multiplyScalar(cos(roll)).addScaledVector(up, sin(roll)), nn = up.clone().multiplyScalar(cos(roll)).addScaledVector(s0, -sin(roll)); if (nn.y < 0) nn.negate(); nn.lerp(V(0, 1, 0), .35).addScaledVector(d, .25 * bush).normalize();
    for (const k of [-1, 1]) { P.push(p.x + s.x * w * .5 * k, p.y + s.y * w * .5 * k, p.z + s.z * w * .5 * k); N.push(nn.x, nn.y, nn.z); U.push(k * .5 + .5, t); W.push(sway * t * t, .45 + .55 * t); } p = p.clone().addScaledVector(dir, L / seg); a -= bend / seg;
  }
  for (let i = 0; i < seg; i++) { const q = base + i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
}
const pack = (f) => { const P = [], N = [], U = [], W = [], I = []; f((...a) => card(P, N, U, W, I, ...a)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I); return g; };
function trunk(rows, sides = 8, lean = 0) { const P = [], N = [], U = [], W = [], I = []; rows.forEach(([y, r], i) => { for (let j = 0; j <= sides; j++) { const a = (j / sides) * 2 * PI, f = i === 0 ? 1 + .22 * sin(a * 5) : 1; P.push(cos(a) * r * f + lean * y * y, y, sin(a) * r * f); N.push(cos(a), .1, sin(a)); U.push((j / sides) * 2, y * .45); W.push(0, i ? 1 : .5); } if (i) for (let j = 0; j < sides; j++) { const p = (i - 1) * (sides + 1) + j, q = p + sides + 1; I.push(p, q, p + 1, p + 1, q, q + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I); return g; }
const bough = (seed, rows) => { const R = rng(seed); return pack((c) => rows(c, R)); };
export const SHAPES = {
  // monkey puzzle: bare trunk under an umbrella of boughs
  [TREE.araucaria]: { tex: 'conifer', h: 19, w: 13, trunk: trunk([[-.6, .72], [.5, .5], [6, .4], [13, .28], [18, .1]], 8), leaf: bough(3, (c, R) => { for (let k = 0; k < 6; k++) for (let i = 0; i < 9; i++) c(V(0, 10.8 + k * 1.2, 0), i * .7 + k * .5 + R() * .3, .5 - k * .02 + R() * .25, 6.2 - k * .62, 4.8 - k * .4, 1.15, 2, .35, (R() - .5) * .8, 1); c(V(0, 16.6, 0), 0, 1.5, 2.6, 2.4, 0, 1, .2); c(V(0, 16.6, 0), 1.6, 1.5, 2.6, 2.4, 0, 1, .2); }), tint: 0xb9c6a0 },
  // tall cone-shaped conifer
  [TREE.redwood]: { tex: 'conifer', h: 24, w: 11, trunk: trunk([[-.8, .95], [.6, .58], [8, .4], [17, .24], [23.5, .06]], 9), leaf: bough(5, (c, R) => { for (let k = 0; k < 15; k++) { const y = 4.2 + k * 1.24, L = (5.9 - k * .34) * (.85 + R() * .3); for (let i = 0; i < 6; i++) c(V(0, y + R() * .7, 0), i * 1.047 + k * .55 + R() * .3, .1 + R() * .15, L, L * .92, .75, 2, .3, (R() - .5) * 1.1, 1); } c(V(0, 21.6, 0), .3, 1.55, 3, 2, 0, 1, .2); c(V(0, 21.6, 0), 1.87, 1.55, 3, 2, 0, 1, .2); }), tint: 0x9fb48c },
  [TREE.treefern]: { tex: 'treefern', h: 7.4, w: 8, trunk: trunk([[-.4, .34], [.4, .24], [3, .2], [5.3, .26]], 7, .012), leaf: bough(7, (c, R) => { for (let i = 0; i < 15; i++) c(V(.33, 5.15, 0), i * 2.4, .85 - (i % 3) * .28 + R() * .15, 4 + R() * .6, 1.75, 1.75 + R() * .3, 4, .55, 0); }), tint: 0xffffff },
  [TREE.cycad]: { tex: 'cycad', h: 2.9, w: 4.2, trunk: trunk([[-.3, .38], [.3, .33], [.95, .29], [1.25, .14]], 7), leaf: bough(9, (c, R) => { for (let i = 0; i < 17; i++) c(V(0, 1.1, 0), i * 2.4, 1.2 - (i / 17) * .95 + R() * .1, 2 + R() * .35, .62, 1.05, 3, .22, 0); }), tint: 0xffffff },
  // giant horsetail: jointed pole with whorls
  [TREE.calamite]: { tex: 'horsetail', h: 12, w: 4.6, trunk: trunk([[-.4, .24], [.3, .2], [5, .15], [11, .03]], 6), leaf: bough(13, (c, R) => { for (let k = 0; k < 12; k++) for (let i = 0; i < 4; i++) c(V(0, 1.2 + k * .85, 0), i * 1.57 + k * .6, .75, 2.2 - k * .11, 1.5 - k * .06, .5, 1, .3, (R() - .5) * .6, 1); }), tint: 0xd8f0b0 },
  // palm-like bennettite
  [TREE.palm]: { tex: 'cycad', h: 8.6, w: 7.6, trunk: trunk([[-.4, .34], [.3, .24], [3, .17], [6.1, .2]], 7, .016), leaf: bough(15, (c, R) => { for (let i = 0; i < 17; i++) c(V(.6, 5.95, 0), i * 2.4, 1.05 - (i / 17) * 1.35 + R() * .1, 3.3 + R() * .5, 1.05, 1.5, 4, .5, 0); }), tint: 0xf2f4c4 },
  // scale tree: tall pole, forked crown
  [TREE.scaletree]: { tex: 'conifer', h: 21, w: 9, trunk: trunk([[-.8, .8], [.5, .52], [8, .4], [15, .32], [17.5, .2]], 9), leaf: bough(17, (c, R) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .4 + (i % 5) * .5; c(V(sin(a) * r * .5, 15.4 + (i % 7) * .6, cos(a) * r * .5), a, .95 - (i % 4) * .4 + R() * .2, 3.6, 2.3, .9, 2, .4, (R() - .5) * 1.4, 1); } }), tint: 0xaccf7c },
  [TREE.ginkgo]: { tex: 'ginkgo', h: 11, w: 8.5, trunk: trunk([[-.5, .5], [.4, .33], [4, .26], [8, .12], [10, .04]], 7), leaf: bough(11, (c, R) => { for (let i = 0; i < 46; i++) { const a = R() * 6.28, y = 3.6 + R() * 6, r = (1 - Math.abs(y - 6) / 5.4) * 3 * R() ** .5; c(V(sin(a) * r, y, cos(a) * r).addScaledVector(V(sin(a), 0, cos(a)), -1), a, .35 + R() * .5, 2.5, 2.5, .4, 1, .4, (R() - .5) * 2.4, 1); } }), tint: 0xffffff },
};
const small = {
  fern: bough(21, (c, R) => { for (let i = 0; i < 7; i++) c(V(0, -.03, 0), i * .9 + R() * .3, 1.02 + R() * .2, 1.05 + R() * .25, .48, 1.35, 3, .28, 0); }), horsetail: bough(23, (c) => { for (let i = 0; i < 2; i++) c(V(0, -.05, 0), i * PI / 2, PI / 2 - .02, 1.5, 1.15, .05, 2, .2); }),
};
const rockGeo = () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = [1.7, 2.9, 5.1].reduce((a, f, q) => a + sin(v.x * f + q * 3) * sin(v.y * f * 1.3 + q) * cos(v.z * f + q * 5) * (.24 / (q + 1)), 1); v.multiplyScalar(k); v.y *= .72; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); g.setAttribute('aW', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2).fill(0).map((_, i) => (i % 2 ? .55 + .45 * min(1, max(0, p.getY(i >> 1) + .6)) : 0)), 2)); return g; };

function foliage(tex, tint, { leaf = true, trans = .5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex, color: tint, roughness: leaf ? .78 : .95, side: leaf ? THREE.DoubleSide : THREE.FrontSide, alphaTest: leaf ? .42 : 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wind, glowU, fogU); s.vertexShader = 'attribute vec2 aW; varying float vAO; varying vec3 vTint; uniform float uT, uWind; uniform vec4 uFocus; varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      vAO = aW.y; vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); float isc = length(instanceMatrix[1].xyz); float ph = uT * (1.1 + uWind) + ip.x * .13 + ip.z * .11; vec2 g = vec2(sin(ph) + .5 * sin(ph * 2.3 + position.y), cos(ph * .83) + .4 * sin(ph * 2.9 + position.x)) * aW.x * (.35 + uWind * 1.15); 
      vec3 off = vec3(g.x, -abs(g.x) * .3, g.y); ${leaf ? 'vec2 dv = ip.xz - uFocus.xy; float dl = length(dv); float ps = smoothstep(uFocus.w, uFocus.w * .25, dl) * step(isc * 1.2, uFocus.z); off += vec3(dv.x / (dl + .01), -1.1, dv.y / (dl + .01)) * ps * aW.x * 2.4;' : ''} transformed += (transpose(mat3(instanceMatrix)) * off) / (isc * isc); vWP = (instanceMatrix * vec4(transformed, 1.)).xyz; vTint = vec3(1.) + (vec3(fract(ip.x * 7.13), fract(ip.z * 5.77), fract(ip.x * 3.1 + ip.z)) - .5) * vec3(.42, .26, .22); vTint *= 1.25;`);
    s.fragmentShader = 'varying float vAO; varying vec3 vTint, vWP; uniform float uWet; uniform vec4 uEye;\n' + GLOW_PARS + FOG_PARS + s.fragmentShader.replace('#include <clipping_planes_fragment>', CLEAR).replace('#include <map_fragment>', `#include <map_fragment>\n diffuseColor.rgb *= vTint * ${leaf ? 'mix(.22, .88, vAO * vAO)' : 'mix(.42, 1., vAO)'} * (1. - uWet * .2); { float sv = seen(vWP.xz); diffuseColor.rgb = dim(diffuseColor.rgb, sv); }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * (1. - uWet * .42);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * glowAt(vWP, vec3(0., 1., 0.));').replace('#include <normal_fragment_begin>', leaf ? 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>')
      .replace('#include <lights_fragment_end>', leaf ? `#include <lights_fragment_end>\n #if NUM_DIR_LIGHTS > 0\n { float bk = max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * (pow(bk, 3.) * .55 + .10) * ${trans.toFixed(2)} * vAO; }\n #endif` : '#include <lights_fragment_end>');
  }; m.customProgramCacheKey = () => 'fol' + leaf + trans; if (leaf) { m.shadowSide = THREE.DoubleSide; } return m;
}
/** one kind of plant, all over the field. Its places are sorted by square once, and only the squares in view are handed to the graphics card */
const C = 8, M = (HALF * 2) / C;
class Bed {
  constructor(scene, parts, items, shadow, far = 0) {
    const cell = (p) => max(0, min(M - 1, floor((p.x + HALF) / C))) + max(0, min(M - 1, floor((p.z + HALF) / C))) * M, l = items.map((p) => [cell(p), p]).sort((a, b) => a[0] - b[0]), n = l.length; this.far = far; this.at = new Uint32Array(M * M + 1); this.m = new Float32Array(n * 16);
    l.forEach(([k, p], i) => { this.at[k + 1]++; const o = i * 16, s = p.s, c = cos(p.rot) * s, d = sin(p.rot) * s, a = this.m; a[o] = c; a[o + 2] = -d; a[o + 5] = p.sy ?? s; a[o + 8] = d; a[o + 10] = c; a[o + 12] = p.x; a[o + 13] = p.y; a[o + 14] = p.z; a[o + 15] = 1; }); for (let i = 0; i < M * M; i++) this.at[i + 1] += this.at[i];
    this.cap = max(1, n); this.meshes = parts.map(([g, mt]) => { const x = new THREE.InstancedMesh(g, mt, this.cap); x.frustumCulled = false; x.castShadow = shadow; x.receiveShadow = true; x.count = 0; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(x); return x; }); for (let i = 1; i < this.meshes.length; i++) this.meshes[i].instanceMatrix = this.meshes[0].instanceMatrix;
  }
  show(x0, x1, z0, z1, part = 1) {
    const im = this.meshes[0].instanceMatrix, a = im.array; let n = 0; const f = this.far, i0 = max(0, floor((x0 + HALF - f) / C)), i1 = min(M - 1, floor((x1 + HALF + f) / C)), j0 = max(0, floor((z0 + HALF - f) / C)), j1 = min(M - 1, floor((z1 + HALF + f) / C));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const p = this.at[j * M + i], q = p + Math.ceil((this.at[j * M + i + 1] - p) * part); if (q > p) { a.set(this.m.subarray(p * 16, q * 16), n * 16); n += q - p; } }
    for (const m of this.meshes) { m.count = n; m.visible = n > 0; } im.clearUpdateRanges(); im.addUpdateRange(0, n * 16); im.needsUpdate = n > 0;
  }
}
/** small plants on the open ground: thin on the lanes, thick at the foot of the cliffs */
function undergrowth(T) {
  const o = { fern: [], broad: [], bloom: [], reed: [] }, st = 1.18; for (let j = -80; j < 80; j++) for (let i = -80; i < 80; i++) {
    const x = (i + hash(i, j, 12)) * st, z = (j + hash(i, j, 13)) * st; if (Math.abs(x) > 93 || Math.abs(z) > 93) continue; const d = T.wall(x, z); if (d < -3 || T.brush(x, z) || FALLS.some((f) => Math.hypot(x - f.x, z - f.z) < 3.6)) continue; const y = T.height(x, z), s = hash(i, j, 14), h = hash(i, j, 11), rot = h * 60, wet = T.wet(x, z);
    if (wet) { if (d < 2.2 && h < .5) o.reed.push({ x, y: y - .05, z, s: .6 + s * .5, rot }); continue; } const b = biome(x, z), near = d < 1.6 ? 1 : d < 4 ? .55 : .26; if (h > near * b.forest * .8) continue; const q = hash(i, j, 15), k = .5 + s * .55; (q < .5 ? o.fern : q < .74 ? o.broad : o.bloom).push({ x, y, z, s: k * (d < 1.6 ? 1.25 : .9), rot });
  } return o;
}
export class Plants {
  constructor(scene, T, P, tex) {
    this.beds = []; this.k = ''; this.density = 1; const bark = foliage(tex.bark, 0xffffff, { leaf: false }), add = (parts, items, shadow, far) => { if (items.length) this.beds.push(new Bed(scene, parts, items, shadow, far)); return this.beds.at(-1); };
    for (const [k, s] of Object.entries(SHAPES)) add([[s.trunk, bark], [s.leaf, foliage(tex[s.tex], s.tint)]], P.trees.filter((t) => t.ty === +k), true, 4);
    const rock = foliage(tex.rock, 0xffffff, { leaf: false }), rg = rockGeo(); { const p = rg.attributes.position, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { u[i * 2] = (p.getX(i) + p.getZ(i) * .6) * .5; u[i * 2 + 1] = (p.getY(i) + p.getZ(i) * .4) * .5; } rg.setAttribute('uv', new THREE.BufferAttribute(u, 2)); } add([[rg, rock]], P.trees.filter((t) => t.ty === TREE.rock), true);
    const fl = (this.fl = floraMaterial()), fern = foliage(tex.fern, 0xe6ffb0), low = undergrowth(T); add([[small.fern, fern]], P.tall.filter((t) => !t.ty), false); add([[cover.broad(), fl]], P.tall.filter((t) => t.ty), false);
    this.low = [add([[small.fern, foliage(tex.fern, 0xffffff)]], low.fern, false), add([[cover.broad(), fl]], low.broad, false), add([[cover.bloom(), fl]], low.bloom, false), add([[cover.reed(), fl]], low.reed, false)]; GLOWS.forEach((f, i) => add([[f(), fl]], P.deco.filter((d) => d.i === i), false));
  }
  /** x0..z1: the ground that the camera sees */
  update(x0, x1, z0, z1) { const q = [x0, x1, z0, z1].map((v) => floor(v / 4)).join() + this.density; if (q === this.k) return; this.k = q; for (const b of this.beds) b.show(x0, x1, z0, z1, this.low.includes(b) ? this.density : 1); }
}
