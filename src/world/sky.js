// Light over the field: a fixed late morning sun, so every match is equally easy to read.
import * as THREE from 'three';
const C = (h) => new THREE.Color(h);
export class Sky {
  constructor(scene) {
    this.scene = scene; scene.fog = new THREE.FogExp2(0xa9c4c4, .0016); scene.background = C(0x10181a);
    this.env = { light: new THREE.Vector3(-.52, .74, .3).normalize(), zenith: C(0x2f78c4), horizon: C(0xb8d4de), fog: C(0xa9c4c4), sunCol: C(0xffeccb), wind: .35, wet: 0, night: 0, rain: 0, flash: 0 };
    this.hemi = new THREE.HemisphereLight(0xc4dcf2, 0x6c6446, 1.55); this.sun = new THREE.DirectionalLight(0xffeccb, 3.7); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -.0004; s.camera.near = 1; s.camera.far = 160; this.setShadow(34); scene.add(this.hemi, this.sun, this.sun.target);
  }
  setShadow(r) { this.sr = r; const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); this.sun.shadow.normalBias = .03; }
  /** the shadow map follows the middle of the picture, in whole texels so that shadows stay calm */
  update(focus) { const L = this.sun, t = (this.sr * 8) / L.shadow.mapSize.x; L.target.position.set(Math.round(focus.x / t) * t, 0, Math.round(focus.z / t) * t); L.position.copy(L.target.position).addScaledVector(this.env.light, 80); }
}
