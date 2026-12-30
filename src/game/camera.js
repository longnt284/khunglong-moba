// The camera looks down on the field from the south, always from the same side, like in every game of this kind.
import * as THREE from 'three'; import { clamp } from '../world/terrain.js';
const { min, max, exp, sin, cos, hypot } = Math, LIM = 96, PITCH = .985;
export class Eye {
  constructor(cam, T) { this.cam = cam; this.T = T; this.at = new THREE.Vector3(0, 1, 0); this.zoom = 1; this.z = 1; this.locked = true; this.hold = false; this.shake = 0; this.rect = [-30, 30, -20, 20]; this.v = new THREE.Vector3(); this.ray = new THREE.Vector3(); this.pan = { x: 0, z: 0 }; }
  jump(x, z) { this.at.set(clamp(x, -LIM, LIM), 1, clamp(z, -LIM, LIM)); }
  wheel(d) { this.zoom = clamp(this.zoom * exp(d * .0011), .58, 1.42); }
  /** the four corners of the ground that is in view */
  view() { return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => this.hit(x, y, 1)); }
  /** target: my champion or null; edge: { x, z } push of the pointer at the border of the screen */
  update(dt, target, edge, W, H) {
    const c = this.cam, a = this.at, follow = target && (this.locked || this.hold); this.z += (this.zoom - this.z) * (1 - exp(-10 * dt));
    if (this.look) this.jump(this.look.x, this.look.z); else if (follow) { const k = 1 - exp(-14 * dt); if (hypot(target.x - a.x, target.z - a.z) > 30) this.jump(target.x, target.z); a.x += (target.x - a.x) * k; a.z += (target.z - a.z) * k; } else { a.x += edge.x * 46 * this.z * dt; a.z += edge.z * 46 * this.z * dt; } a.x = clamp(a.x, -LIM, LIM); a.z = clamp(a.z, -LIM, LIM); a.y += (max(.2, this.T.wall(a.x, a.z) > 0 ? this.T.height(a.x, a.z) : 1) - a.y) * min(1, dt * 4);
    const fov = 40, tall = W < H ? 1.35 : 1, D = 29 * this.z * tall; this.shake = max(0, this.shake - dt * 2.8); const s = min(1.2, this.shake) ** 2 * .4, n = performance.now() / 1000; c.position.set(a.x + sin(n * 47) * s, a.y + sin(PITCH) * D + sin(n * 61) * s, a.z + cos(PITCH) * D + (this.low || 0) + sin(n * 53) * s); c.lookAt(a.x + sin(n * 47) * s, a.y, a.z + (this.low || 0)); if (c.fov !== fov) { c.fov = fov; } c.near = 2; c.far = 260; c.aspect = W / H; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const r = this.rect; r[0] = 1e9; r[1] = -1e9; r[2] = 1e9; r[3] = -1e9; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = this.hit(x, y, 0); r[0] = min(r[0], p.x); r[1] = max(r[1], p.x); r[2] = min(r[2], p.z); r[3] = max(r[3], p.z); }
  }
  /** where a ray through the screen point (-1..1) meets the height y */
  hit(x, y, h = 1) { const v = this.ray.set(x, y, .5).unproject(this.cam).sub(this.cam.position).normalize(), p = this.cam.position, t = v.y < -.02 ? (h - p.y) / v.y : 200; return { x: p.x + v.x * t, z: p.z + v.z * t }; }
  /** the ground under a screen point */
  ground(x, y) { let p = this.hit(x, y, 1); for (let i = 0; i < 3; i++) p = this.hit(x, y, clamp(this.T.height(p.x, p.z), -.5, 1.8)); return p; }
  /** world to screen, in CSS pixels; z > 1 is behind the camera */
  screen(p, W, H, out) { const v = this.v.set(p.x, p.y, p.z).project(this.cam); out.x = (v.x * .5 + .5) * W; out.y = (-v.y * .5 + .5) * H; out.z = v.z; return out; }
}
