// Procedural animation: feet are planted by a small leg solver, so they do not slide at any speed.
const { sin, cos, atan2, acos, sqrt, min, max, abs, PI, exp } = Math;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt)), smooth = (t) => t * t * (3 - 2 * t);

export class Gait {
  constructor(model) {
    this.m = model; const r = model.rest, B = model.bone; this.t = Math.random() * 20; this.phase = Math.random(); this.legs = [];
    for (const [n, off] of [['leg', 0], ['fore', .25]]) for (const s of ['L', 'R']) {
      const b = ['A', 'B', 'C', 'D'].map((x) => B[n + x + s]); if (!b[3]) continue;
      const p = ['A', 'B', 'C', 'D'].map((x) => r[n + x + s]);
      const seg = (i) => { const y = p[i + 1].y - p[i].y, z = p[i + 1].z - p[i].z; return { l: sqrt(y * y + z * z), a: atan2(z, -y) }; };
      const S = [seg(0), seg(1), seg(2)], ax = atan2(p[2].z - p[0].z, -(p[2].y - p[0].y));
      this.legs.push({ b, p, S, bend: S[0].a > ax ? 1 : -1, off: off + (s === 'R' ? .5 : 0), fore: n === 'fore', side: s === 'L' ? 1 : -1 });
    }
    this.quad = this.legs.length > 2 && model.name !== 'lizard'; this.H = r.legAL.y; this.legLen = this.legs[0].S.reduce((a, s) => a + s.l, 0);
    this.tail = [1, 2, 3, 4, 5].map((i) => B['tail' + i]).filter(Boolean); this.neck = [1, 2, 3, 4, 5].map((i) => B['neck' + i]).filter(Boolean);
    this.y0 = B.hips.position.y; this.sway = 0; this.v = 0; this.look = 0; this.pitch = 0; this.jaw = 0; this.lean = 0; this.dead = 0; this.crouch = 0; this.act = null; this.step = 0;
    this.closed = -.085;
  }
  /** kind: bite | swipe | slam | roar | hurt | eat | leap | headbutt | tail */
  play(kind, dur) { this.act = { kind, t: 0, d: dur || { bite: .42, swipe: .5, slam: .8, roar: 1.7, hurt: .3, eat: .7, leap: .7, headbutt: .55, tail: .7, spit: .5, breath: 1.9 }[kind] || .5 }; }
  update(dt, o) {
    const B = this.m.bone, H = this.H; this.t += dt; const t = this.t;
    this.v = damp(this.v, o.speed || 0, 9, dt); const v = abs(this.v), fr = v / sqrt(9.8 * H), run = clamp((fr - .55) / 1.3, 0, 1), go = clamp(fr / .12, 0, 1);
    const stride = H * (1.15 + 1.9 * clamp(fr, 0, 1.6)), duty = .66 - .3 * run; this.phase = (this.phase + this.v * dt / stride) % 1; if (this.phase < 0) this.phase += 1;
    const swim = o.swim || 0, air = o.air || 0;
    if (swim) this.phase = (this.phase + dt * .55) % 1;
    this.sway = damp(this.sway, clamp((o.turn || 0) * .5, -.7, .7), 4, dt); this.look = damp(this.look, clamp(o.look || 0, -.9, .9), 6, dt); this.pitch = damp(this.pitch, clamp(o.pitch || 0, -.5, .5), 6, dt);
    this.crouch = damp(this.crouch, o.crouch ? 1 : 0, 8, dt); this.dead = o.dead ? min(1, this.dead + dt * 1.6) : max(0, this.dead - dt * 3);
    const P = this.phase * 2 * PI, bob = go * H * (.022 + .05 * run) * cos(P * 2 + .6), breathe = sin(t * 1.5) * .012;
    // actions
    let aP = 0, aN = 0, aJ = 0, aY = 0, aT = 0, aZ = 0, aRoll = 0, aUp = 0, aHY = 0;
    if (this.act) {
      const a = this.act; a.t += dt; const k = a.t / a.d; if (k >= 1) this.act = null; else {
        const wind = smooth(clamp(k / .35, 0, 1)) * (1 - smooth(clamp((k - .35) / .2, 0, 1))), hit = smooth(clamp((k - .28) / .2, 0, 1)) * (1 - smooth(clamp((k - .55) / .45, 0, 1))), hump = sin(PI * k);
        switch (a.kind) {
          case 'bite': aJ = wind * .62 + hit * .02; aN = -wind * .3 + hit * .42; aZ = hit * .12; aP = hit * .07; aHY = wind * .15 - hit * .12; break;
          case 'eat': aJ = max(0, sin(k * PI * 5)) * .3 * hump; aN = hump * .75; aP = hump * .22; break;
          case 'swipe': aHY = -wind * .5 + hit * .7; aY = -wind * .2 + hit * .3; aJ = hump * .4; aT = wind * .4 - hit * .6; break;
          case 'tail': aT = -wind * 1.0 + hit * 1.7; aY = wind * .5 - hit * .9; break;
          case 'headbutt': aN = wind * .1 + hit * .55; aP = wind * .1 + hit * .2; aZ = hit * .2; break;
          case 'slam': aUp = wind * .28 - hit * .06; aP = -wind * .38 + hit * .1; aN = -wind * .2; aJ = hump * .2; break;
          case 'roar': aJ = smooth(clamp(k * 5, 0, 1)) * smooth(clamp((1 - k) * 4, 0, 1)) * (.62 + .05 * sin(t * 40)); aN = -.16 * hump; aP = -.05 * hump; aHY = sin(k * 9) * .22 * hump; break;
          case 'hurt': aHY = hump * .3; aRoll = hump * .08; aJ = hump * .35; break;
          case 'breath': { const o = smooth(clamp(k * 6, 0, 1)) * smooth(clamp((1 - k) * 5, 0, 1)); aJ = o * (.6 + .03 * sin(t * 50)); aN = -o * .12 + sin(k * 7) * .05; aHY = sin(k * 7.5) * .24 * o; aP = -o * .05; break; }
          case 'spit': aJ = hump * .45; aN = -wind * .5 + hit * .4; break;
          case 'leap': aP = -hump * .2; aJ = hump * .5; break;
        }
      }
    }
    const D = smooth(this.dead), idle = (1 - go) * (1 - D), hipP = aP + run * .05 + (o.slope || 0), hips = B.hips;
    hips.position.y = this.y0 + (bob + aUp * H - this.crouch * H * .16) * (1 - D) - D * (this.y0 - H * .28) + (swim ? sin(t * 1.7) * H * .03 : 0); hips.position.z = this.m.rest.hips.z + aZ * H;
    hips.rotation.set(hipP * (1 - D), sin(P) * .05 * go + aY, sin(P) * .035 * go * (this.quad ? 1.2 : 1) + aRoll + clamp(this.sway * -.12 * run, -.15, .15) + D * 1.42);
    const lat = sin(P + .7) * .05 * go;
    B.spine.rotation.set(breathe - .02 * run, -lat + this.sway * .14, 0); B.chest.rotation.set(-breathe - hipP * .3, -lat + this.sway * .16, -sin(P) * .03 * go);
    const nn = this.neck.length, headDown = o.graze ? .95 : 0; this.gz = damp(this.gz || 0, headDown, 3, dt); const long = nn > 3;
    this.neck.forEach((b, i) => { const f = 1 / nn; b.rotation.set((aN * (long ? .5 : .75) + this.pitch * .5 + this.gz * (long ? 1.2 : .85) - this.crouch * .1 + run * (this.quad ? 0 : .22) + sin(P * 2 + i * .5) * .05 * go + sin(t * .8 + i) * .03 * idle + D * .1) * f - (i === nn - 1 ? hipP * .3 : 0), (this.look * .8 + this.sway * .5 + sin(t * .37) * .28 * idle * (1 - this.gz)) * f - lat * .4 + D * .1, D * .12); });
    B.head.rotation.set(aN * .25 + this.pitch * .5 - this.gz * .35 - run * (this.quad ? 0 : .2) - sin(P * 2 + 1.2) * .04 * go + sin(t * .9 + 1) * .035 * idle, this.look * .4 + aHY + sin(t * .37 + .6) * .16 * idle, sin(t * .53) * .05 * idle);
    const chew = this.gz > .3 ? max(0, sin(t * 7)) * .12 : 0, pant = run * .05 + (o.tired ? .16 + sin(t * 9) * .05 : 0);
    this.jaw = damp(this.jaw, aJ + chew + pant + D * .3 + (o.mouth || 0), 26, dt); B.jaw.rotation.x = this.closed + this.jaw;
    this.tail.forEach((b, i) => { const f = (i + 1) / this.tail.length; b.rotation.set(-hipP * (i ? 0 : .8) + sin(t * 1.1 - i * .6) * .02 - run * .015 + sin(P * 2 - i * .8) * .02 * go - D * .04, -this.sway * .22 - sin(P - i * .75 + .5) * (.045 + .035 * f) * go * (swim ? 2.4 : 1) + sin(t * .7 - i * .7) * .07 * f * idle + aT * (.26 + .1 * i) * (1 / (1 + i * .1)) * .75, 0); });
    // arms
    for (const s of ['L', 'R']) if (B['armA' + s]) { const q = s === 'L' ? 1 : -1; B['armA' + s].rotation.set(-.12 - sin(P) * q * .12 * go - aJ * .35 + sin(t * 1.3) * .03, 0, q * .04); B['armB' + s].rotation.x = -.1 - run * .25 - aJ * .2 + sin(P + 1) * .06 * go; B['armC' + s].rotation.x = .1 + run * .2 + sin(t * 2.1 + q) * .05; }
    // legs
    let fell = 0;
    for (const L of this.legs) {
      const { b, p, S } = L, ph = (this.phase + L.off * (L.fore && run > .5 ? .7 : 1)) % 1; let z, y = 0, roll = 0;
      const reach = stride * duty * .5;
      if (swim || air) { const w = ph * 2 * PI; z = sin(w) * H * .22 + (air ? H * (L.fore ? .25 : -.12) : 0); y = H * (.2 + .1 * cos(w)); roll = .7; }
      else if (ph < duty) { const k = ph / duty; z = reach * (1 - 2 * k); roll = clamp((k - .7) / .3, 0, 1) * (.4 + .5 * run); if (L.was) { fell = L.fore ? .7 : 1; L.was = false; } }
      else { const k = (ph - duty) / (1 - duty), e = smooth(k); z = reach * (-1 + 2 * e); y = sin(PI * k) * H * (.1 + .16 * run); roll = (1 - k) * (.7 + .5 * run) - sin(PI * k) * .15; L.was = true; }
      z *= go || (swim || air ? 1 : 0); y *= swim || air ? 1 : go; roll *= swim || air ? 1 : go; if (aUp > 0 && L.fore) { y += aUp * H * 1.1; z += aUp * H * .5; }
      if (D) { z = z * (1 - D) + D * H * (L.fore ? .25 : .1); y = y * (1 - D) + D * H * (L.side > 0 ? .35 : .12); roll = roll * (1 - D) + D * .6; }
      // position of the hip joint after the body moved (sagittal plane only)
      const dy = hips.position.y - this.y0, cp = cos(hipP), sp = sin(hipP), hy = this.m.rest.hips.y, hz = this.m.rest.hips.z; const ry = p[0].y - hy, rz = p[0].z - hz;
      const jy = D ? p[0].y * (1 - D) + D * H * .3 : hy + dy + ry * cp - rz * sp * (L.fore ? 1 : 1), jz = hz + aZ * H + rz * cp + ry * sp;
      const mA = S[2].a - roll * (L.fore ? .75 : .9), fy = p[3].y + y + sin(clamp(roll, 0, 1.2)) * .06 * H, fz = p[3].z + z;
      const ky = fy + cos(mA) * S[2].l, kz = fz - sin(mA) * S[2].l; // ankle
      let ey = ky - jy, ez = kz - jz, d = sqrt(ey * ey + ez * ez), mx = (S[0].l + S[1].l) * .995, mn = abs(S[0].l - S[1].l) * 1.05; const dd = clamp(d, mn, mx);
      const base = atan2(ez, -ey), aH = acos(clamp((S[0].l ** 2 + dd * dd - S[1].l ** 2) / (2 * S[0].l * dd), -1, 1)), a1 = base + aH * L.bend;
      const qy = -cos(a1) * S[0].l, qz = sin(a1) * S[0].l; const uy = (dd / d) * ey, uz = (dd / d) * ez, a2 = atan2(uz - qz, -(uy - qy));
      const pr = L.fore ? hipP + B.spine.rotation.x + B.chest.rotation.x : hipP;
      // a positive turn about x moves "down" towards -z, hence the sign
      const w1 = S[0].a - a1, w2 = S[1].a - a2, w3 = S[2].a - mA; b[0].rotation.x = w1 - pr; b[1].rotation.x = w2 - w1; b[2].rotation.x = w3 - w2; b[3].rotation.x = -w3 * (y > 0 ? .3 : 1) + (y > 0 ? .25 * go : 0);
      b[0].rotation.y = -hips.rotation.y * .6; b[0].rotation.z = -hips.rotation.z * (1 - D) + D * L.side * -.12;
    }
    this.step = fell && go > .3 && !swim ? fell * clamp(v / 4, .4, 1) : 0;
  }
}
