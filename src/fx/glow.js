// Four moving lights for spells. Real point lights would make every material dearer; these are a few lines in the shaders that matter.
import * as THREE from 'three';
export const glowU = { uLP: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -999, 0, 1)) }, uLC: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) } };
export const GLOW_PARS = 'uniform vec4 uLP[4]; uniform vec3 uLC[4]; vec3 glowAt(vec3 p, vec3 n){ vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec3 d = uLP[i].xyz - p; float q = dot(d, d) / (uLP[i].w * uLP[i].w); if (q < 1.) { float a = 1. - q; s += uLC[i] * a * a * (.35 + .65 * max(0., dot(n, normalize(d)))); } } return s; }\n';
const list = [];
/** col: THREE.Color, r metres, life seconds; tracks o.x/o.y/o.z if given */
export function flash(x, y, z, col, r, life, power = 1, follow = null) { if (list.length > 24) list.shift(); const l = { x, y, z, col, r, life, t: life, power, follow }; list.push(l); return l; }
export function updateGlow(dt, eye) {
  for (let i = list.length - 1; i >= 0; i--) { const l = list[i]; l.t -= dt; if (l.follow) { l.x = l.follow.x; l.y = l.follow.y; l.z = l.follow.z; } if (l.t <= 0) list.splice(i, 1); else { const k = l.t / l.life; l.now = l.power * Math.min(1, k * 1.6) * (.9 + .1 * Math.sin(l.t * 40)); l.w = (l.now * l.r) / (6 + Math.hypot(l.x - eye.x, l.z - eye.z)); } }
  list.sort((a, b) => b.w - a.w); for (let i = 0; i < 4; i++) { const l = list[i], P = glowU.uLP.value[i], C = glowU.uLC.value[i]; if (l) { P.set(l.x, l.y, l.z, l.r); C.set(l.col.r, l.col.g, l.col.b).multiplyScalar(l.now); } else { P.set(0, -999, 0, 1); C.set(0, 0, 0); } }
}
