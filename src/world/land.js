import * as THREE from 'three';
import { HALF, STEP, biome, sideOf } from './terrain.js'; import { GLOW_PARS, glowU } from '../fx/glow.js';

export function loadTextures(manager) {
  const L = new THREE.TextureLoader(manager), T = {}; const get = (n, srgb, rep = true) => { const t = L.load(`tex/${n}.webp`); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; T[n] = t; };
  for (const n of ['moss', 'mud', 'rock', 'sand']) { get(n, true); get(n + '_n', false); } get('noise', false); get('water_n', false); get('bark', true); for (const n of ['fern', 'cycad', 'treefern', 'conifer', 'ginkgo', 'horsetail']) get(n, true, false); return T;
}
/** what our side cannot see is drawn darker: a small picture of the field, written by ../game/fog.js */
export const fogU = { tSee: { value: null }, uSee: { value: 1 } };
export const FOG_PARS = `uniform sampler2D tSee; uniform float uSee; float seen(vec2 p){ return mix(1., texture2D(tSee, vec2(p.x + ${HALF}., ${HALF}. - p.y) / ${HALF * 2}.).r, uSee); }\nvec3 dim(vec3 c, float s){ return mix(mix(vec3(dot(c, vec3(.3, .5, .2))), c, .4) * vec3(.42, .5, .6), c, s); }\n`;
export const wind = { uT: { value: 0 }, uWind: { value: .3 }, uWet: { value: 0 }, uFocus: { value: new THREE.Vector4(0, 0, 0, 1) }, uEye: { value: new THREE.Vector4(0, -99, 0, 0) } };

export class Land {
  constructor(scene, terrain, tex) {
    this.T = terrain; this.group = new THREE.Group(); this.group.name = 'land'; scene.add(this.group); const mat = (this.mat = new THREE.MeshStandardMaterial({ roughness: 1 }));
    const U = { tA: { value: tex.moss }, tB: { value: tex.mud }, tC: { value: tex.rock }, tD: { value: tex.sand }, nA: { value: tex.moss_n }, nB: { value: tex.mud_n }, nC: { value: tex.rock_n }, nD: { value: tex.sand_n }, tNoise: { value: tex.noise }, ...wind, ...glowU, ...fogU };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = 'attribute vec4 aB; attribute float aS; varying float vS; varying vec4 vB; varying vec3 vP; varying vec3 vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = aB; vS = aS; vP = (modelMatrix * vec4(position, 1.)).xyz; vN = normal;');
      s.fragmentShader = /* glsl */`varying float vS; varying vec4 vB; varying vec3 vP; varying vec3 vN; vec3 gE; uniform sampler2D tA, tB, tC, tD, nA, nB, nC, nD, tNoise; uniform float uWet, uT; vec3 gN; float gR;
      ${GLOW_PARS}${FOG_PARS}
      vec2 h2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      /** paving: x = how deep in a joint (0 stone, 1 gap), y = a number of its own for every stone */
      vec2 cobble(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), o = h2(i + g) * .72 + .14, r = g + o - f; float d = max(abs(r.x), abs(r.y)) * .55 + length(r) * .45; if (d < a) { b = a; a = d; id = fract(dot(i + g, vec2(.317, .713))); } else if (d < b) b = d; } return vec2(1. - smoothstep(.03, .16, b - a), id); }
` + s.fragmentShader.replace('#include <color_fragment>', /* glsl */`{
        vec2 p = vP.xz; float dist = length(vP - cameraPosition); vec3 ns = texture2D(tNoise, p * .013).rgb; vec3 nf = texture2D(tNoise, p * .09).rgb; vec3 n = normalize(vN); float far = smoothstep(25., 120., dist);
        vec4 w; w.z = smoothstep(.80, .66, n.y + (nf.r - .5) * .16) + smoothstep(.72, .9, vB.z) + smoothstep(1.55, 2.5, vP.y + (ns.b - .5) * 1.6) * .85; float dry = smoothstep(.35, .65, vB.x + (ns.g - .5) * .5), shore = smoothstep(.75, .1, vP.y + (ns.r - .5) * .7); w.w = max(dry, shore * .9) * (1. - w.z); w.y = (smoothstep(.58, .74, ns.b + vB.y * .22 + (nf.g - .5) * .3) * .85 + smoothstep(.2, .7, vB.z)) * (1. - w.z) * (1. - w.w); w = clamp(w, 0., 1.); w.x = max(0., 1. - w.y - w.z - w.w);
        // each layer: near tiling blended with a rotated far tiling, so no pattern shows
        mat2 R = mat2(.8, -.6, .6, .8); vec2 a = p * .42, b = R * p * .057; float bl = mix(.32, .72, far);
        #define LAY(t) mix(texture2D(t, a), texture2D(t, b), bl)
        vec2 q = abs(n.x) > abs(n.z) ? vP.zy : vP.xy; vec2 ra = mix(p, q, step(n.y, .72)) * .13; 
        vec4 hA = LAY(nA), hB = LAY(nB), hC = mix(texture2D(nC, ra), texture2D(nC, ra * .23), bl), hD = LAY(nD); vec4 hh = vec4(hA.b, hB.b, hC.b, hD.b) * .55 + w * 1.6; hh -= step(w, vec4(.01)) * 9.; float m = max(max(hh.x, hh.y), max(hh.z, hh.w)) - .28; w = max(hh - m, 0.); w /= dot(w, vec4(1.));
        vec3 c = LAY(tA).rgb * w.x + LAY(tB).rgb * w.y + mix(texture2D(tC, ra), texture2D(tC, ra * .23), bl).rgb * w.z + LAY(tD).rgb * w.w; vec2 nn = hA.xy * w.x + hB.xy * w.y + hC.xy * w.z + hD.xy * w.w - .5;
        c = mix(c, c * vec3(1.18, .82, .6), smoothstep(.3, .8, vB.x) * w.z); c *= mix(vec3(1.), vec3(.30, .27, .28), smoothstep(.12, .75, vB.z + (ns.g - .5) * .5)); c *= .74 + .52 * ns.r; c *= mix(1., .82 + .36 * nf.b, .7); c = mix(c, c * vec3(.86, 1.08, .8), vB.w * w.x);
        gE = vec3(0.); c = mix(c, c * mix(vec3(.92, 1.22, .72), vec3(1.16, 1.12, .7), nf.g), w.x * .8);
        // lanes: an old road, half buried. Worn earth, two ruts, kerb stones, and paving that shows through in places
        float B = abs(p.x + p.y) * .7071, A = abs(p.y - p.x) * .7071, sd = abs(max(abs(p.x), abs(p.y)) - 84.), ld = min(B, sd), hb = length(vec2(A - 122., B)), open_ = (1. - w.z) * smoothstep(.1, .5, vP.y); float road = smoothstep(5.4, 3.6, ld + (ns.g - .5) * 2.) * open_, base = smoothstep(29., 26.5, hb + (nf.r - .5) * 2.) * open_;
        c = mix(c, c * mix(vec3(.74, .64, .52), vec3(.94, .88, .78), ns.b), road * .85); float rut = (smoothstep(.42, .12, abs(ld - 1.45 - (ns.r - .5) * .5)) * (1. - base)) * road * smoothstep(.25, .6, nf.r + .2); c *= 1. - rut * .3;
        float kerb = smoothstep(.75, .35, abs(ld - 4.5 - (ns.g - .5) * 1.4)) * step(.34, nf.b + ns.r * .3), pav = max(smoothstep(.54, .62, ns.b * .6 + nf.r * .4 + .06) * smoothstep(3.7, 2.9, ld), kerb) * open_ * (1. - base); float cob = max(pav, base);
        if (cob > .01) { vec2 k = cobble(p * mix(1.15, .62, base)); vec3 st = mix(texture2D(tC, p * .21).rgb, vec3(.5, .49, .45), .45) * (.78 + .5 * k.y) * mix(vec3(1.1, .98, .82), vec3(.86, 1., 1.12), vS); st = mix(st, mix(c * .5, vec3(.13, .15, .11), base * .7), k.x * .85); c = mix(c, st, cob * mix(.8, .92, base)); gR = .8; float rg = smoothstep(.22, .06, abs(hb - 17.)) + smoothstep(.16, .04, abs(hb - 18.)) * .6 + smoothstep(.2, .05, abs(hb - 25.5)) * .8; gE += base * rg * mix(vec3(1., .42, .12), vec3(.15, .5, 1.), vS) * (.7 + .2 * sin(uT * 1.6 + hb)); }
        // the pits: scorched rings and embers under the dragon, black glass with violet veins under the baron
        { float side = sign(-p.x - p.y), pr = length(p + side * vec2(46.67)); if (pr < 19.) { float in_ = smoothstep(17., 11., pr + (ns.g - .5) * 3.); float v1 = abs(texture2D(tNoise, p * .035 + .2).r - .5), v2 = abs(texture2D(tNoise, p * .083).g - .5), vein = smoothstep(.017, .002, min(v1, v2 * 1.5)) * in_ * (1. - w.z) * smoothstep(.25, .6, texture2D(tNoise, p * .021 + .4).b + .12); float beat = .65 + .35 * sin(uT * 1.7 - pr * .55); float ring = smoothstep(.2, .05, abs(pr - 6.4)) + smoothstep(.14, .03, abs(pr - 7.1)) * .7 + smoothstep(.2, .05, abs(pr - 11.6)) * .6; float an = atan(p.x + side * 46.67, p.y + side * 46.67); ring += smoothstep(.12, .05, abs(fract(an * 1.9099) - .5) * pr * .5) * step(6.4, pr) * step(pr, 11.6) * .7; vec3 hot = side > 0. ? vec3(.72, .2, 1.) : vec3(1., .42, .08); c = side > 0. ? mix(c, c * vec3(.62, .5, .85), in_) : mix(c, mix(texture2D(tC, p * .16).rgb * vec3(.95, .62, .48), c * vec3(.62, .44, .36), smoothstep(5., 13., pr + (nf.r - .5) * 5.)) * (.7 + .5 * nf.g), in_ * .94); c = mix(c, c * .35, max(vein, ring * in_ * .6)); gE += hot * (vein * (side > 0. ? .95 : .6) + ring * in_ * .34) * beat; } }
        // shallow ground at the water: pebbles
        { float sh = smoothstep(.75, .3, vP.y) * smoothstep(-.6, -.1, vP.y) * (1. - w.z); if (sh > .01) { vec2 k = cobble(p * 1.9); float on = sh * step(.45, k.y) * (1. - k.x); c = mix(c, vec3(.42, .43, .42) * (.6 + .8 * fract(k.y * 7.)), on * .55); } }
        // cliffs: layers of rock, moss on the ledges
        c *= 1. - w.z * .32 * smoothstep(.35, .75, texture2D(tNoise, vec2(p.x * .01 + p.y * .012, vP.y * .23)).r) * step(.6, vP.y); c = mix(c, c * vec3(.62, .95, .42) * 1.2, w.z * smoothstep(.62, .8, n.y + (nf.g - .5) * .5) * smoothstep(.42, .62, ns.r) * .7); c *= 1. - .42 * smoothstep(1.12, 1.45, vP.y) * smoothstep(2.3, 1.6, vP.y);
        float wetl = smoothstep(.45, -.15, vP.y), pud = smoothstep(.56, .7, texture2D(tNoise, p * .031).g) * uWet * step(.93, n.y) * (w.x * .5 + w.y + w.w * .4); float W = max(max(uWet * .72, wetl), pud); c *= 1. - W * .46; gR = mix(.96 - w.z * .12, .36, W * .75); gR = mix(gR, .06, pud);
        float k = mix(1.5, .5, far) * (1. - pud); gN = normalize(n + vec3(nn.x, 0., nn.y) * k * 1.6); c *= mix(vec3(1.13, .97, .85), vec3(.92, 1.05, 1.04), vS); c *= 1. + smoothstep(2.4, 4., vP.y) * .12; float sv = seen(p); c = dim(c, sv); gE *= mix(.3, 1., sv); diffuseColor.rgb = c; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * glowAt(vP, gN) + gE;');
    };
    this.build();
  }
  build() {
    const T = this.T, C = 8, S = (HALF * 2) / C, n0 = S / STEP; this.chunks = []; const idx = {}; const steps = [1, 2, 4];
    const index = (q) => { const m = n0 / q, a = [], w = m + 1; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const p = j * w + i; a.push(p, p + w, p + 1, p + 1, p + w, p + w + 1); } const base = w * w, ring = []; for (let i = 0; i < m; i++) ring.push([i, i + 1]); let s = base; const skirt = (f, flip) => { for (let i = 0; i < m; i++) { const p = f(i), q2 = f(i + 1), u = s + i, v = s + i + 1; flip ? a.push(p, q2, u, q2, v, u) : a.push(p, u, q2, q2, u, v); } s += w; }; skirt((i) => i, false); skirt((i) => m * w + i, true); skirt((i) => i * w, true); skirt((i) => i * w + m, false); return a; };
    for (const q of steps) idx[q] = new THREE.Uint16BufferAttribute(index(q), 1); const nv = { x: 0, y: 0, z: 0 };
    for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) {
      const x0 = ci * S - HALF, z0 = cj * S - HALF, lods = []; let hi = -99;
      for (const q of steps) { const m = n0 / q, pos = [], nor = [], bio = [], sd = []; const put = (i, j, dy) => { const x = x0 + i * STEP * q, z = z0 + j * STEP * q, y = T.height(x, z); hi = Math.max(hi, y); T.normal(x, z, nv, 1.6 * Math.max(1, q * .7)); const b = biome(x, z); pos.push(x, y - dy, z); nor.push(nv.x, nv.y, nv.z); bio.push(b.dry * 255, b.wet * 255, b.ash * 255, b.forest * 255); sd.push(sideOf(x, z) * 255); };
        for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) put(i, j, 0); const d = q * 1.4; for (let i = 0; i <= m; i++) put(i, 0, d); for (let i = 0; i <= m; i++) put(i, m, d); for (let i = 0; i <= m; i++) put(0, i, d); for (let i = 0; i <= m; i++) put(m, i, d);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aB', new THREE.Uint8BufferAttribute(bio, 4, true)); g.setAttribute('aS', new THREE.Uint8BufferAttribute(sd, 1, true)); g.setIndex(idx[q]); g.computeBoundingSphere(); lods.push(g); }
      if (hi < -7) continue; const m = new THREE.Mesh(lods[2], this.mat); m.receiveShadow = true; m.matrixAutoUpdate = false; this.group.add(m); this.chunks.push({ m, lods, x: x0 + S / 2, z: z0 + S / 2 });
    }
  }
  update(cam) { for (const c of this.chunks) { const d = Math.max(Math.abs(cam.x - c.x), Math.abs(cam.z - c.z)) + cam.y * .35, l = d < 110 * this.q ? 0 : d < 260 * this.q ? 1 : 2; if (c.l !== l) { c.l = l; c.m.geometry = c.lods[l]; } } }
  q = 1;
}

export class Water {
  constructor(scene, terrain, tex, sky) {
    const n = 513, st = (HALF * 2) / (n - 1), d = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = Math.max(0, Math.min(255, (-terrain.height(i * st - HALF, j * st - HALF) + 1) * 36)); const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    const e = sky.env; this.u = { ...fogU, tH: { value: t }, tN: { value: tex.water_n }, tNoise: { value: tex.noise }, uT: wind.uT, uSun: { value: e.light }, uSunC: { value: new THREE.Color() }, uZen: { value: e.zenith }, uHor: { value: e.horizon }, uFogC: { value: e.fog }, uFogD: { value: 0 }, uRain: { value: 0 }, uWind: wind.uWind, uAmb: { value: new THREE.Color() }, uFlash: { value: 0 } }; this.sky = sky;
    const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 1, 1).rotateX(-Math.PI / 2); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }', fragmentShader: /* glsl */`${FOG_PARS}
      varying vec3 vP; uniform sampler2D tH, tN, tNoise; uniform float uT, uFogD, uRain, uWind, uFlash; uniform vec3 uSun, uSunC, uZen, uHor, uFogC, uAmb;
      void main(){ vec2 p = vP.xz; vec2 hu = (p + ${HALF}.) / ${HALF * 2}.; float edge = max(abs(hu.x - .5), abs(hu.y - .5)); if (edge > .499) discard; float depth = texture2D(tH, hu).r * 7.08 - 1.; if (depth < -.35) discard; vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; float sea = smoothstep(4.6, 6., depth); float t = uT;
        vec2 n = texture2D(tN, p * .11 + vec2(t * .022, t * .012)).xy + texture2D(tN, p * .047 - vec2(t * .012, -t * .017)).xy + texture2D(tN, p * .33 + vec2(-t * .05, t * .03)).xy * .5 - 1.25; float amp = (.07 + uWind * .17) * mix(1., .22, smoothstep(10., 200., dist)); 
        if (uRain > .05 && dist < 60.) { vec2 c = p * 2.2; vec2 id = floor(c); vec2 f = fract(c) - .5; float r0 = fract(sin(dot(id, vec2(12.98, 78.2))) * 43758.5); float ph = fract(t * 1.3 + r0); float r = length(f); n += normalize(f + 1e-4) * sin((r - ph * .5) * 42.) * smoothstep(.09, 0., abs(r - ph * .5)) * (1. - ph) * uRain * 1.3; }
        vec3 N = normalize(vec3(n.x * amp, 1., n.y * amp)); float fr = .025 + .97 * pow(1. - max(dot(N, V), 0.), 5.) * .8; vec3 R = reflect(-V, N); R.y = abs(R.y); vec3 refl = mix(uHor, uZen, pow(smoothstep(0., .7, R.y), .6)); refl = mix(refl, refl * .72, texture2D(tNoise, R.xz / (R.y + .25) * .08).r);
        vec3 deep = vec3(.01, .17, .27), shal = vec3(.035, .34, .40); vec3 body = mix(shal, deep, smoothstep(0., .8, depth)) * (uAmb * 1.1 + uSunC * max(uSun.y, 0.) * .32); body += vec3(.02, .1, .08) * uSunC * pow(max(dot(V, -normalize(uSun + N * .6)), 0.), 3.) * .25;
        vec3 H = normalize(uSun + V); float sp = pow(max(dot(N, H), 0.), 420.) * 4. + pow(max(dot(N, H), 0.), 60.) * .12; vec3 col = mix(body, refl, clamp(fr, 0., 1.)) + uSunC * sp + uFlash * .15;
        float fn = texture2D(tNoise, p * .16 + t * .02).r * .6 + texture2D(tNoise, p * .55 - t * .03).g * .4; float foam = smoothstep(.3, .05, depth + sin(t * .9 + fn * 7.) * .12 + (fn - .5) * .9) * smoothstep(.42, .6, fn + .12) * .55; col = mix(col, (uAmb + uSunC * .3) * .75, foam);
        float a = clamp(smoothstep(-.3, .75, depth) * .9 + fr * .5 + foam, 0., .98); float f = 1. - exp(-uFogD * uFogD * dist * dist); col = mix(col, uFogC, f); col = dim(col, seen(p)); a = mix(a, 1., f); gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  update() { const s = this.sky, u = this.u; u.uSunC.value.copy(s.sun.color).multiplyScalar(s.sun.intensity * .5); u.uAmb.value.copy(s.hemi.color).multiplyScalar(s.hemi.intensity * .5); u.uFogD.value = s.scene.fog.density; u.uRain.value = s.env.rain; u.uFlash.value = s.env.flash; }
}
