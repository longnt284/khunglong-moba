import * as THREE from 'three';
import { LOOK, COATS } from './look.js'; import { GLOW_PARS, glowU } from '../fx/glow.js'; import { adornU } from './adorn.js';

const HEAD_V = /* glsl */`
attribute vec4 aCol; attribute vec2 aUv;
varying vec4 vCol; varying vec2 vMat; varying vec3 vRest; varying vec3 vRestN; varying vec3 vB0; varying vec3 vB1; varying vec3 vB2; varying vec3 vWp;
`;
const HEAD_F = /* glsl */`
varying vec4 vCol; varying vec2 vMat; varying vec3 vRest; varying vec3 vRestN; varying vec3 vB0; varying vec3 vB1; varying vec3 vB2; varying vec3 vWp;
uniform vec3 cEl, cEh, cEd; uniform float uEl, uGhost, uT, uVein, uOwn; uniform vec4 uTint;
${GLOW_PARS}uniform sampler2D tSkin; uniform vec3 cBase, cDark, cBelly, cAccent, cHorn, cEye; uniform float uLen, uPattern, uHurt, uWet, uSeed, uNight, uDetail, uFur, uMine;
float dh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float dn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float df(vec3 p){ return dn(p)*.55 + dn(p*2.1+7.)*.3 + dn(p*4.3+3.)*.15; }
float cells(vec3 p){ vec3 i = floor(p), f = fract(p); float m = 9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 g=vec3(x,y,z); vec3 o=vec3(dh(i+g),dh(i+g+17.),dh(i+g+31.)); m=min(m,length(g+o*.8-f)); } return m; }
vec4 skinTri(float s, vec3 w){ vec3 p = vRest * s; return texture2D(tSkin,p.zy)*w.x + texture2D(tSkin,p.xz)*w.y + texture2D(tSkin,p.xy)*w.z; }
vec3 dnGlobal; float dRough; float dMetal; vec3 dEmit;
`;
const COLOR_F = /* glsl */`
{
  float id = floor(vMat.x * 8. + .5); float ao = vCol.g; vec3 col; dRough = .72; dEmit = vec3(0.);
  vec3 rn = normalize(vRestN); vec3 tw = pow(abs(rn), vec3(4.)); tw /= tw.x + tw.y + tw.z; dnGlobal = rn; float sw = uEl * uOwn; vec3 B = mix(cBase, cEl * .4, sw * .36), A = mix(cAccent, cEl, sw * .8), D = mix(cDark, cEd * .5, sw * .45); float rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.);
  vec3 q = vRest / uLen; q.x = abs(q.x);
  if (id < .5) {
    float n = df(q * 14. + uSeed), n2 = df(q * 46.);
    float back = clamp(vCol.r + (n - .5) * .28, 0., 1.);
    col = mix(cBelly, B, smoothstep(.22, .56, back)); col = mix(col, B * .72, smoothstep(.5, 1., back) * .65);
    float m = 0.;
    if (uPattern > .5 && uPattern < 1.5) { float b = sin((q.z * 15. + (n - .5) * 1.7 + q.y * 1.5) * 6.2831); m = smoothstep(.12, .62, b) * smoothstep(.34, .78, back); }
    else if (uPattern > 1.5 && uPattern < 2.5) { float d = cells(q * 34. + (n - .5) * 1.2); m = smoothstep(.40, .28, d) * smoothstep(.36, .6, back); }
    else if (uPattern > 2.5 && uPattern < 3.5) { m = smoothstep(.52, .64, df(q * 21. + 11. + uSeed)) * smoothstep(.3, .62, back); }
    else if (uPattern > 3.5) { float b = sin((q.z * 21. + sin(q.y * 26.) * .3 + (n - .5) * 2.4) * 6.2831); m = smoothstep(.0, .75, b) * smoothstep(.42, .8, back) * .85; m = max(m, smoothstep(.8, .98, back) * .55); }
    col = mix(col, D, m * .82);
    { float ve = smoothstep(.05, .0, abs(n - .47)) * smoothstep(.28, .7, back); dEmit += mix(cEl, cEh, ve * .4) * ve * uEl * uVein * (.7 + .5 * sin(uT * 2.6 - q.z * 16.)) * 1.5; } dEmit += cEl * vCol.a * uEl * .3 * uOwn;
    float ac = vCol.a; col = mix(col, mix(A, D, smoothstep(.45, .75, df(q * 60.)) * .75), smoothstep(.1, .7, ac + (n2 - .5) * .35) * .92);
    col *= .86 + .28 * n2;
    vec4 s1 = skinTri(uDetail / uLen, tw), s2 = skinTri(uDetail * .23 / uLen, tw); if (uFur > .5) { float fz = dn(vec3(q.x * 260., q.y * 260., q.z * 60.)); s1 = vec4(.5 + (fz - .5) * .25, .5, .45 + fz * .4, 1.); s2 = vec4(.5, .5, .6, 1.); }
    col *= .52 + .62 * s1.b; col *= .9 + .16 * s2.b;
    vec2 t = (s1.xy - .5) * 1.5 + (s2.xy - .5) * .55; vec3 tx = vec3(0., t.y, t.x), ty = vec3(t.x, 0., t.y), tz = vec3(t.x, t.y, 0.);
    dnGlobal = normalize(rn + tx * tw.x + ty * tw.y + tz * tw.z);
    dRough = .82 - s1.b * .24;
    float k = vMat.y; col = mix(col, cHorn * (.7 + .6 * n2), k); dRough = mix(dRough, .45, k); dnGlobal = normalize(mix(dnGlobal, rn, k * .7));
    col = mix(col, vec3(.42, .13, .12) * (.75 + .5 * n2), vCol.b); dRough = mix(dRough, .28, vCol.b);
    dRough = mix(dRough, .3, uWet * .75); col *= 1. - uWet * .28;
  } else if (id < 1.5) { float u = vMat.y; float g = dn(vec3(u * 30., q.x * 160., q.z * 160.)); col = mix(mix(cHorn, B, .35) * .75, cHorn * 1.25, smoothstep(0., .8, u)) * (.72 + .4 * g); col = mix(col, mix(A, D, smoothstep(.25, .95, u) * .75) * (.65 + .6 * df(q * 70.)), vCol.a); dRough = .5; dEmit += mix(cEl, cEh, u) * smoothstep(.45, 1., u) * uEl * .8; }
  else if (id < 2.5) { col = mix(vec3(.42, .33, .2), vec3(.86, .8, .66), smoothstep(0., .45, vMat.y)); dRough = .26; }
  else if (id < 3.5) {
    float r = vMat.y; vec3 e = vRestN; float slit = smoothstep(.09, .05, r); 
    vec3 eyeC = mix(cEye, cEh, uEl * .7); col = mix(eyeC * (.55 + .9 * dn(vec3(r * 12., vRestN.y * 26., vRestN.z * 26.))), vec3(.01), max(slit, smoothstep(.24, .17, length(vec2(vRestN.z * 1.9 - .28, vRestN.y * .62 - .05))))); col = mix(col, vec3(.02, .015, .01), smoothstep(.5, .66, r)); dRough = .04; dEmit = eyeC * (uNight * .55 + uEl * .6) * (1. - smoothstep(.3, .5, r)); ao = 1.; }
  else if (id < 4.5) { col = vec3(.5, .17, .17); dRough = .3; }
  else { float u = vMat.y; col = mix(mix(B, A, vCol.a), D, smoothstep(.45, .8, sin(u * 22.) * .5 + .5) * .7) * (.7 + .5 * dn(vec3(u * 60., q.yz * 300.))); dRough = .8; }
  diffuseColor.rgb = col * mix(.35, 1., ao); dEmit += col * uMine * ao;
  dEmit += cEl * rim * uEl * (.12 + .16 * uOwn); diffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb, uTint.a); dEmit += uTint.rgb * uTint.a * (.12 + rim * .5);
  dEmit += vec3(1., .8, .68) * uHurt * uHurt * (.12 + rim * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75, .05, .03), uHurt * .4);
  if (uGhost > 0.) { float dz = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); if (dz > .5 + rim * .5 - (uGhost - 1.) * .3) discard; if (uGhost < 1.5) { diffuseColor.rgb = cEd * .3; dEmit = mix(cEl, cEh, rim) * (.3 + rim * 1.6); } }
}
`;
let skinTex;
export function skinTexture(loader = new THREE.TextureLoader()) {
  if (!skinTex) { skinTex = loader.load('tex/skin.webp'); skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping; skinTex.anisotropy = 4; }
  return skinTex;
}
export function dinoMaterial(name, coat = 0, length = 5) {
  const l = LOOK[name], [h, s, v] = COATS[coat % COATS.length];
  const col = (x, k = 1) => { const c = new THREE.Color(x), o = {}; c.getHSL(o); return c.setHSL((o.h + h * k + 1) % 1, Math.min(1, o.s * s), Math.min(1, o.l * v)); };
  const own = l.vein === undefined, u = { uVein: { value: own ? 1 : l.vein }, uOwn: { value: own ? 1 : 0 }, tSkin: { value: skinTexture() }, cBase: { value: col(l.base) }, cDark: { value: col(l.dark) }, cBelly: { value: col(l.belly, .5) }, cAccent: { value: col(l.accent) }, cHorn: { value: new THREE.Color(l.horn) }, cEye: { value: new THREE.Color(l.eye) },
    uLen: { value: length }, uPattern: { value: l.pattern }, uHurt: { value: 0 }, uWet: { value: 0 }, uSeed: { value: coat * 3.7 }, uNight: { value: 0 }, uMine: { value: 0 }, uFur: { value: name === 'mammal' ? 1 : 0 }, cEl: { value: new THREE.Color() }, cEh: { value: new THREE.Color() }, cEd: { value: new THREE.Color() }, uEl: { value: 0 }, uGhost: { value: 0 }, uTint: { value: new THREE.Vector4() }, ...adornU, ...glowU, uDetail: { value: 5 + 2.2 * Math.sqrt(length) } };
  const m = new THREE.MeshStandardMaterial({ roughness: .7, side: THREE.FrontSide });
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = HEAD_V + sh.vertexShader.replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
      vCol = aCol; vMat = aUv; vRest = position; vRestN = normal;
      #ifdef USE_SKINNING
      mat3 dB = normalMatrix * mat3(skinMatrix);
      #else
      mat3 dB = normalMatrix;
      #endif
      vB0 = dB[0]; vB1 = dB[1]; vB2 = dB[2];`).replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = HEAD_F + sh.fragmentShader
      .replace('#include <color_fragment>', COLOR_F)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = dRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(mat3(vB0, vB1, vB2) * dnGlobal);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += dEmit + diffuseColor.rgb * glowAt(vWp, inverseTransformDirection(normal, viewMatrix));');
  };
  m.customProgramCacheKey = () => 'dino';
  return m;
}
