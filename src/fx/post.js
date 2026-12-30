// The picture is drawn into a high-range buffer, then bloom, sun shafts and grading are added. Everything but the last pass runs at a quarter of the size or less.
import * as THREE from 'three';
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const mk = (fs, uni) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: uni, depthTest: false, depthWrite: false, toneMapped: false });
export class Post {
  constructor(R) {
    this.R = R; this.q = 1; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad); this.hit = 0; this.speed = 0; this.dark = 0; this.sun = new THREE.Vector3(); this.levels = [];
    const v2 = () => ({ value: new THREE.Vector2() }), t = () => ({ value: null });
    this.bright = mk('varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = 0; i < 4; i++) { vec2 o = vec2(i == 0 || i == 2 ? -1. : 1., i < 2 ? -1. : 1.); vec3 s = min(texture2D(t, u + o * px).rgb, vec3(24.)); float k = 1. / (1. + max(s.r, max(s.g, s.b))); c += s * k; w += k; } c /= w; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.05, 2.4, m), 1.); }', { t: t(), px: v2() });
    this.down = mk('varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, u).rgb * 4.; c += texture2D(t, u + px).rgb + texture2D(t, u - px).rgb + texture2D(t, u + vec2(px.x, -px.y)).rgb + texture2D(t, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }', { t: t(), px: v2() });
    this.up = mk('varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c = (texture2D(t, u + vec2(px.x, 0.) * 2.).rgb + texture2D(t, u - vec2(px.x, 0.) * 2.).rgb + texture2D(t, u + vec2(0., px.y) * 2.).rgb + texture2D(t, u - vec2(0., px.y) * 2.).rgb + (texture2D(t, u + px).rgb + texture2D(t, u - px).rgb + texture2D(t, u + vec2(px.x, -px.y)).rgb + texture2D(t, u + vec2(-px.x, px.y)).rgb) * 2.) / 12.; gl_FragColor = vec4(c * k, 1.); }', { t: t(), px: v2(), k: { value: 1 } }); this.up.blending = THREE.CustomBlending; this.up.blendSrc = this.up.blendDst = THREE.OneFactor; this.up.transparent = true;
    this.shaft = mk('varying vec2 u; uniform sampler2D t; uniform vec3 s; void main(){ vec2 d = (s.xy - u) * .062; vec2 p = u; vec3 c = vec3(0.); float w = 1.; for (int i = 0; i < 12; i++) { p += d; c += min(texture2D(t, p).rgb, vec3(3.)) * w; w *= .88; } gl_FragColor = vec4(c * s.z / 9., 1.); }', { t: t(), s: { value: this.sun } });
    this.final = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { t: t(), b: t(), g: t(), px: v2(), uB: { value: .4 }, uG: { value: 0 }, uHit: { value: 0 }, uSpeed: { value: 0 }, uDark: { value: 0 }, uSharp: { value: .22 } }, fragmentShader: /* glsl */`varying vec2 u; uniform sampler2D t, b, g; uniform vec2 px; uniform float uB, uG, uHit, uSpeed, uDark, uSharp;
      void main(){ vec2 q = u - .5; float r2 = dot(q, q); vec3 c;
        if (uHit + uSpeed > .01) { vec2 o = q * r2 * (uHit * .05 + uSpeed * .03); c = vec3(texture2D(t, u - o).r, texture2D(t, u).g, texture2D(t, u + o).b); } else c = texture2D(t, u).rgb;
        if (uSharp > 0.) { vec3 n = (texture2D(t, u + vec2(px.x, 0.)).rgb + texture2D(t, u - vec2(px.x, 0.)).rgb + texture2D(t, u + vec2(0., px.y)).rgb + texture2D(t, u - vec2(0., px.y)).rgb) * .25; vec3 d = c - n; c = max(vec3(0.), c + clamp(d, -.12 * (c + .05), .12 * (c + .05)) * uSharp * 6.); }
        c += texture2D(b, u).rgb * uB; if (uG > 0.) c += texture2D(g, u).rgb * uG; float l = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(l), c, 1.1)); c *= 1. - r2 * .55; c = mix(c, vec3(l * .5, l * .25, l * .7) * .6, uDark * smoothstep(.02, .3, r2));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, smoothstep(0., 1., gl_FragColor.rgb), .14); }` });
  }
  size(w, h, q) {
    this.q = q; w = Math.max(8, w | 0); h = Math.max(8, h | 0); if (this.w === w && this.h === h && this.sq === q) return; this.w = w; this.h = h; this.sq = q; this.free(); const f = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const small = this.R.getContext().getExtension('EXT_color_buffer_float'); this.main = new THREE.WebGLRenderTarget(w, h, small ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, samples: [2, 4, 4][q] } : { type: THREE.HalfFloatType, samples: [0, 2, 4][q] });
    let a = w >> 2, b = h >> 2; for (let i = 0; i < 5; i++) { this.levels.push(new THREE.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), f)); a >>= 1; b >>= 1; } this.rays = new THREE.WebGLRenderTarget(Math.max(2, w >> 3), Math.max(2, h >> 3), f);
  }
  free() { this.main?.dispose(); this.rays?.dispose(); for (const l of this.levels) l.dispose(); this.levels = []; }
  pass(m, to) { this.quad.material = m; this.R.setRenderTarget(to); this.R.render(this.sc, this.cam); }
  render(scene, cam, sunDir, night, cloud) {
    const R = this.R, L = this.levels; R.setRenderTarget(this.main); R.render(scene, cam); this.calls = { c: R.info.render.calls, t: R.info.render.triangles }; const ac = R.autoClear, sh = R.shadowMap.autoUpdate; R.autoClear = false; R.shadowMap.autoUpdate = false;
    this.bright.uniforms.t.value = this.main.texture; this.bright.uniforms.px.value.set(1 / this.w, 1 / this.h); this.pass(this.bright, L[0]); for (let i = 1; i < L.length; i++) { this.down.uniforms.t.value = L[i - 1].texture; this.down.uniforms.px.value.set(1 / L[i - 1].width, 1 / L[i - 1].height); this.pass(this.down, L[i]); }
    let g = 0; if (this.q > 0 && sunDir.y > -.02 && night < .5) { const v = this.sun.copy(sunDir).multiplyScalar(500).add(cam.position).project(cam); if (v.z < 1) { const o = Math.max(Math.abs(v.x), Math.abs(v.y)); g = Math.max(0, 1.35 - o) * (1 - cloud * .7); if (g > .02) { v.set(v.x * .5 + .5, v.y * .5 + .5, 1); this.shaft.uniforms.t.value = L[0].texture; this.pass(this.shaft, this.rays); } } }
    for (let i = L.length - 1; i > 0; i--) { this.up.uniforms.t.value = L[i].texture; this.up.uniforms.px.value.set(.5 / L[i].width, .5 / L[i].height); this.up.uniforms.k.value = .85; this.pass(this.up, L[i - 1]); }
    const F = this.final.uniforms; F.t.value = this.main.texture; F.b.value = L[0].texture; F.g.value = this.rays.texture; F.uG.value = g * .5; F.px.value.set(1 / this.w, 1 / this.h); F.uHit.value = this.hit; F.uSpeed.value = this.speed; F.uDark.value = this.dark; F.uSharp.value = this.q ? .22 : 0; this.pass(this.final, null); R.autoClear = ac; R.shadowMap.autoUpdate = sh;
  }
}
