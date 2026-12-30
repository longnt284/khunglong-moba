// What our side can see, as a small picture of the field. The ground, plants and buildings read it to darken what is hidden.
import * as THREE from 'three'; import { HALF } from '../world/terrain.js'; import { fogU } from '../world/land.js'; import { SIGHT } from '../sim/sim.js';
const N = 256, K = N / (HALF * 2), RAYS = 44, { sin, cos, PI, min } = Math, DIR = Array.from({ length: RAYS }, (_, i) => [sin((i / RAYS) * 2 * PI), cos((i / RAYS) * 2 * PI)]);
export class Fog {
  constructor(T) { this.T = T; const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }; this.now = mk(); this.c = mk(); this.x = this.now.getContext('2d'); this.q = this.c.getContext('2d'); this.t = 0; const t = (this.tex = new THREE.CanvasTexture(this.c)); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; fogU.tSee.value = t; this.reset(); }
  reset() { this.q.globalAlpha = 1; this.q.fillStyle = '#000'; this.q.fillRect(0, 0, N, N); this.tex.needsUpdate = true; }
  /** eyes: [{ x, z, kind }] of our side; slowly fades from the last picture to the new one */
  update(dt, eyes) {
    if ((this.t -= dt) > 0) return; this.t = .12; const c = this.x, T = this.T; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.globalCompositeOperation = 'lighten';
    for (const e of eyes()) {
      const R = SIGHT[e.kind] || 11, X = (e.x + HALF) * K, Y = (e.z + HALF) * K, g = c.createRadialGradient(X, Y, R * K * .55, X, Y, R * K); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.beginPath();
      for (let i = 0; i < RAYS; i++) { const [s, k] = DIR[i]; let d = 1.5; for (; d < R; d += 1.3) if (T.w[T.cell(e.x + s * d, e.z + k * d)] < -.9) { d += 4.5; break; } d = min(d, R); c.lineTo(X + s * d * K, Y + k * d * K); } c.fill();
    }
    this.q.globalAlpha = .4; this.q.drawImage(this.now, 0, 0); this.q.globalAlpha = 1; this.tex.needsUpdate = true;
  }
}
