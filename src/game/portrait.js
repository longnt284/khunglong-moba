// Little pictures of the animals for the menu and the evolve cards, drawn by the game itself so they carry your element.
import * as THREE from 'three'; import { DinoModel } from '../dino/model.js'; import { Gait } from '../dino/gait.js';
const W = 340, H = 180, cache = new Map(); let S = null;
function setup() {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x000000, .00001); const sun = new THREE.DirectionalLight(0xfff0d8, 4.2); sun.position.set(5, 9, 7); sun.castShadow = true; sun.shadow.mapSize.set(256, 256); scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe4ff, 0x5a5040, 2.1)); // the same kinds of lights as the island, so no new shader is built
  S = { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200), rt: new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }), buf: new Uint16Array(W * H * 4) };
}
/** returns an image address for a species wearing an element */
export function portrait(R, def, el, coat = 0) {
  const key = def.name + '|' + el + '|' + coat; if (cache.has(key)) return cache.get(key); const { rt, buf } = draw(R, def, el, coat); R.readRenderTargetPixels(rt, 0, 0, W, H, buf); return paint(key, buf);
}
/** the same, ahead of time and without making the game wait for the graphics card */
export async function prepare(R, def, el, coat = 0) { const key = def.name + '|' + el + '|' + coat; if (cache.has(key)) return; const { rt } = draw(R, def, el, coat), b = new Uint16Array(W * H * 4); try { await R.readRenderTargetPixelsAsync(rt, 0, 0, W, H, b); if (!cache.has(key)) paint(key, b); } catch {} }
function draw(R, def, el, coat) {
  if (!S) setup(); const { scene, cam, rt } = S, o = new DinoModel(def, coat); o.setLod(0); o.setElement(el); o.dress(); const g = new Gait(o); for (let i = 0; i < 18; i++) g.update(.04, { speed: def.len * .45 }); o.rotation.y = -.95; scene.add(o); o.updateMatrixWorld(true);
  const box = new THREE.Box3(), v = new THREE.Vector3(); for (const b of o.skeleton.bones) box.expandByPoint(b.getWorldPosition(v)); const L = def.len, c = box.getCenter(v), sx = (box.max.x - box.min.x) * .5 + L * .1, sy = (box.max.y - box.min.y) * .5 + L * .1, s = Math.max(sx, (sy * W) / H); cam.left = -s; cam.right = s; cam.top = (s * H) / W; cam.bottom = (-s * H) / W; cam.far = L * 8; cam.updateProjectionMatrix(); cam.position.set(c.x, c.y + L * .35, c.z + L * 3); cam.lookAt(c.x, c.y, c.z);
  const q = R.shadowMap.autoUpdate, col = new THREE.Color(), al = R.getClearAlpha(); R.getClearColor(col); R.setClearColor(0, 0); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.setRenderTarget(null); R.setClearColor(col, al); R.shadowMap.autoUpdate = q; scene.remove(o); o.free(); return S;
}
function paint(key, buf) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H), d = im.data, f = THREE.DataUtils.fromHalfFloat, tone = (a) => { a *= 1.05; a = (a * (2.51 * a + .03)) / (a * (2.43 * a + .59) + .14); return 255 * Math.pow(Math.max(0, Math.min(1, a)), 1 / 2.2); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const p = ((H - 1 - j) * W + i) * 4, t = (j * W + i) * 4, a = Math.min(1, f(buf[p + 3])), k = a > .01 ? 1 / a : 0; for (let n = 0; n < 3; n++) d[t + n] = tone(f(buf[p + n]) * k); d[t + 3] = a * 255; }
  x.putImageData(im, 0, 0); const url = cv.toDataURL('image/webp', .9); cache.set(key, url); return url;
}
