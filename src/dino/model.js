import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dinoMaterial } from './material.js'; import { adornment, adornMaterial, bare } from './adorn.js'; import { dressed, outfit, outfitMaterial, wings } from './outfit.js'; import { ELEMENTS } from '../elements.js';
const COL = ELEMENTS.map((e) => [e.main, e.hot, e.deep].map((h) => new THREE.Color(h)));

const cache = new Map(), mats = new Map();
export const loadModel = (name) => {
  if (!cache.has(name)) cache.set(name, new GLTFLoader().loadAsync(`models/${name}.glb`).then((g) => {
    const lods = [], bones = [], meshes = {};
    g.scene.traverse((o) => { if (o.isSkinnedMesh) meshes[o.name] = o; });
    for (let i = 0; i < 3; i++) {
      const geo = meshes['lod' + i].geometry; geo.setAttribute('aCol', geo.attributes.color); geo.deleteAttribute('color'); geo.setAttribute('aUv', geo.attributes.uv); geo.deleteAttribute('uv');
      lods.push(geo);
    }
    const sk = meshes.lod0.skeleton, index = new Map(sk.bones.map((b, i) => [b, i]));
    for (const b of sk.bones) bones.push({ name: b.name, parent: index.has(b.parent) ? index.get(b.parent) : -1, pos: b.position.clone() });
    const info = g.scene.userData, len = info.size[2];
    lods[0].computeBoundingSphere(); const r = lods[0].boundingSphere.radius * 1.25;
    for (const l of lods) l.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, info.size[1] / 2, (info.zmin + info.zmax) / 2), r);
    return { name, lods, bones, inverses: sk.boneInverses, info, len };
  }));
  return cache.get(name);
};
export const material = (name, coat, len) => { const k = name + coat; if (!mats.has(k)) mats.set(k, dinoMaterial(name, coat, len)); return mats.get(k); };
export const allMaterials = () => mats.values();

/** One animal in the scene: three levels of detail over a single skeleton. */
export class DinoModel extends THREE.Group {
  constructor(def, coat = 0) {
    super(); this.def = def; this.name = def.name; this.hurt = 0; this.mine = 0; this.elem = -1; this.ghost = 0; this.tint = new THREE.Vector4(0, 0, 0, 0); this.extra = null;
    this.bone = {}; const list = def.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; o.position.copy(b.pos); this.bone[b.name] = o; return o; });
    def.bones.forEach((b, i) => (b.parent < 0 ? this.add(list[i]) : list[b.parent].add(list[i])));
    this.skeleton = new THREE.Skeleton(list, def.inverses); this.mat = material(def.name, coat, def.len);
    this.meshes = def.lods.map((g, i) => {
      const m = new THREE.SkinnedMesh(g, this.mat); m.bind(this.skeleton, new THREE.Matrix4()); m.castShadow = true; m.receiveShadow = i === 0; m.visible = i === 0; m.boundingSphere = g.boundingSphere; m.computeBoundingSphere = () => {};
      m.onBeforeRender = () => { const u = this.mat.userData.u, t = this.tint, e = this.elem; if (u.uHurt.value !== this.hurt || u.uMine.value !== this.mine || u.uGhost.value !== this.ghost || this.mat.userData.el !== e || !u.uTint.value.equals(t)) { u.uHurt.value = this.hurt; u.uMine.value = this.mine; u.uGhost.value = this.ghost; u.uTint.value.copy(t); this.mat.userData.el = e; if (e >= 0) { u.cEl.value.copy(COL[e][0]); u.cEh.value.copy(COL[e][1]); u.cEd.value.copy(COL[e][2]); } u.uEl.value = e >= 0 ? 1 : 0; this.mat.uniformsNeedUpdate = true; } };
      this.add(m); return m;
    });
    this.lod = 0;
    // world-space rest position of every bone, handy for the gait solver
    this.rest = {}; def.bones.forEach((b) => { this.rest[b.name] = b.pos.clone().add(b.parent < 0 ? new THREE.Vector3() : this.rest[def.bones[b.parent].name]); });
  }
  /** give it an element: glowing veins from the shader, and growths along the back */
  setElement(e) { if (e === this.elem) return; this.elem = e; if (this.extra) { this.remove(this.extra); this.extra = null; } if (e >= 0 && !bare(this.name)) { const m = (this.extra = new THREE.SkinnedMesh(adornment(this.def, e), adornMaterial(e))); m.bind(this.skeleton, new THREE.Matrix4()); m.boundingSphere = this.def.lods[0].boundingSphere; m.computeBoundingSphere = () => {}; m.visible = this.lod < 2; m.renderOrder = m.material.transparent ? 3 : 0; this.add(m); } }
  /** the clothes and tools of a champion */
  dress() { if (this.wear || !dressed(this.name)) return; const m = (this.wear = new THREE.SkinnedMesh(outfit(this.def), outfitMaterial())); m.bind(this.skeleton, new THREE.Matrix4()); m.boundingSphere = this.def.lods[0].boundingSphere; m.computeBoundingSphere = () => {}; m.castShadow = m.receiveShadow = true; m.visible = this.lod < 2; this.add(m); if (this.name === 'bary') { this.wings = wings(this.def); const q = this.rest.chest, s = this.def.info.size; for (const w of this.wings) { w.position.set(w.userData.m * s[0] * .16, s[1] * .1, -this.def.len * .02); this.bone.chest.add(w); } void q; } }
  setLod(i) { if (i === this.lod) return; this.lod = i; this.meshes.forEach((m, j) => { m.visible = j === i; }); if (this.extra) this.extra.visible = i < 2; if (this.wear) this.wear.visible = i < 2; }
  free() { this.skeleton.dispose(); }
}
