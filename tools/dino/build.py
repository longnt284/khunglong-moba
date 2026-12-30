"""Builds every animal as a rigged GLB with three levels of detail.
usage: python3 tools/dino/build.py [name ...]"""
import sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sdf import Sculpt, mesh, grad_normals, norm
from scipy.spatial import cKDTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models')
SKIN, HORN, TOOTH, EYE, TONGUE, FEATHER = 0, 1, 2, 3, 4, 5
A = np.array
X, Y, Z = A([1., 0, 0]), A([0., 1, 0]), A([0., 0, 1])

class Beast:
    def __init__(self):
        self.s = Sculpt(); self.bones = []; self.pos = {}; self.parent = {}; self.parts = []; self.heads = None
    def bone(self, n, p, parent=None):
        self.bones.append(n); self.pos[n] = A(p, float); self.parent[n] = parent
    def lr(self, n, p, parent):
        p = A(p, float)
        self.bone(n + 'L', p, parent[0]); self.bone(n + 'R', p * [-1, 1, 1], parent[1])
    # ---- explicit parts -------------------------------------------------
    def part(self, v, n, f, mat, bone, uvy, accent=0, mirror=False, lod=1, ao=1):
        """bone: a name, or a point whose skin weights are copied"""
        v, n, f = A(v, float), A(n, float), A(f, int)
        uvy = np.broadcast_to(uvy, (len(v),)); accent = np.broadcast_to(accent, (len(v),)); ao = np.broadcast_to(ao, (len(v),))
        self.parts.append((v, n, f, mat, bone, uvy, accent, lod, ao))
        if mirror:
            b2 = bone[:-1] + 'R' if isinstance(bone, str) and bone.endswith('L') else (bone if isinstance(bone, str) else bone * [-1, 1, 1])
            self.parts.append((v * [-1, 1, 1], n * [-1, 1, 1], f[:, ::-1], mat, b2, uvy, accent, lod, ao))
    def horn(self, pts, r, mat=HORN, bone='head', mirror=False, sides=8, seg=7, flat=1., up=Y, lod=1, accent=0, curve=.75):
        from scipy.interpolate import CubicSpline
        pts = A(pts, float); u = np.linspace(0, 1, len(pts)); s = np.linspace(0, 1, seg)
        c = CubicSpline(u, pts, bc_type='natural')(s) if len(pts) > 2 else pts[0] + (pts[-1] - pts[0]) * s[:, None]
        T = norm(np.gradient(c, axis=0)); up = A(up, float)
        if abs(norm(up[None])[0] @ T[0]) > .95: up = Z
        U = norm(up - (T @ up)[:, None] * T); S = np.cross(U, T)
        rr = r * (1 - s) ** curve; rr[-1] = r * .02
        a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
        nr = np.cos(a)[None, :, None] * S[:, None] / flat + np.sin(a)[None, :, None] * U[:, None]
        v = c[:, None] + rr[:, None, None] * (np.cos(a)[None, :, None] * S[:, None] * flat + np.sin(a)[None, :, None] * U[:, None])
        n = norm(nr.reshape(-1, 3)); v = v.reshape(-1, 3)
        f = []
        for i in range(seg - 1):
            for j in range(sides):
                p, q = i * sides + j, i * sides + (j + 1) % sides
                f += [[p, q, p + sides], [q, q + sides, p + sides]]
        self.part(v, n, f, mat, bone, np.repeat(s, sides), accent, mirror, lod)
    def plate(self, base, up, fwd, h, w, th, mat=HORN, bone=None, mirror=False, lod=2, accent=1, lean=0., shape='kite'):
        """a flat, lens-shaped plate; used for back plates and feathers"""
        base, up, fwd = A(base, float), norm(A([up], float))[0], norm(A([fwd], float))[0]
        side = np.cross(up, fwd); m = 4 if shape == 'feather' else 7; k = 3 if shape == 'feather' else 5; g = np.linspace(-1, 1, k)
        V, N, Uu = [], [], []
        for sgn in (1, -1):
            for i, t in enumerate(np.linspace(0, 1, m)):
                wd = {'kite': np.interp(t, [0, .15, .42, .75, 1], [.42, .75, 1, .52, .03]), 'feather': np.interp(t, [0, .3, .8, 1], [.25, .8, 1, .25])}[shape]
                for x in g:
                    V.append(base + up * h * t + fwd * (w * .5 * wd * x + lean * h * t * t) + side * sgn * th * (1 - x * x) * (1 - t * .85) * .5)
                    N.append(norm((side * sgn + fwd * x * .35)[None])[0]); Uu.append(t)
        F = []
        for s0 in (0, 1):
            for i in range(m - 1):
                for j in range(k - 1):
                    p = s0 * m * k + i * k + j; q = [[p, p + 1, p + k], [p + 1, p + k + 1, p + k]]
                    F += [a if s0 else a[::-1] for a in q]
        V = A(V)
        fn = np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][0]])
        if fn @ N[F[0][0]] < 0: F = [a[::-1] for a in F]
        self.part(V, N, F, mat, bone if bone is not None else base, Uu, accent, mirror, lod)
    def eye(self, c, r, out, bone='head'):
        out = norm(A([out], float))[0]; a1 = norm(np.cross(out, Y)[None])[0]; a2 = np.cross(out, a1)
        V, U, F = [], [], []; m, k = 7, 12
        for i in range(m):
            th = i / (m - 1) * np.pi * .62
            for j in range(k):
                ph = 2 * np.pi * j / k
                V.append(out * np.cos(th) + (a1 * np.cos(ph) + a2 * np.sin(ph)) * np.sin(th)); U.append(i / (m - 1))
        for i in range(m - 1):
            for j in range(k):
                p, q = i * k + j, i * k + (j + 1) % k; F += [[p, p + k, q], [q, p + k, q + k]]
        V = A(V); F = A(F)
        t = F[k]; 
        if np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]]) @ V[t[0]] < 0: F = F[:, ::-1]
        self.part(A(c) + V * r, V, F, EYE, bone, U, 0, True, 1)

    # ---- head: shared by every species ----------------------------------
    def head(self, o, pitch, hl, sk, jw, eye=(.27, .07, .036), parent='neck3', teeth=None, keratin=2., brow=.03, tongue=True, nostril=True, box=2.5):
        """sk rows: t, half width, top, bottom; jw rows: t, half width, top, bottom, y"""
        F = A([0, np.sin(pitch), np.cos(pitch)]); U = A([0, np.cos(pitch), -np.sin(pitch)]); o = A(o, float)
        H = lambda t, y=0, x=0: o + F * hl * t + U * hl * y + X * hl * x
        self.H, self.hl, self.HF, self.HU = H, hl, F, U
        sk, jw = A(sk, float), A(jw, float)
        self.sk = sk
        self.bone('head', o, parent); self.bone('jaw', H(jw[0, 0] + .04, jw[0, 4] + .02), 'head')
        self.s.add([H(t) for t in sk[:, 0]], sk[:, 1] * hl, sk[:, 2] * hl, sk[:, 3] * hl, chain=[('head', 0)], k=.10 * hl, up=U, tag='skull', box=box)
        self.s.add([H(t, y) for t, y in jw[:, [0, 4]]], jw[:, 1] * hl, jw[:, 2] * hl, jw[:, 3] * hl, chain=[('jaw', 0)], k=.012 * hl, up=U, tag='jaw', box=box)
        et, ey, er = eye; ex = np.interp(et, sk[:, 0], sk[:, 1])
        top = np.interp(et, sk[:, 0], sk[:, 2]); ex = ex * np.sqrt(max(0, 1 - (ey / top) ** 2))
        self.s.bump(H(et, ey, ex), er * hl * 1.25, -er * hl * .45)
        if brow: self.s.bump(H(et + .02, ey + er * 1.5, ex * .92), [er * hl * 1.0, er * hl * .8, er * hl * 2.2], brow * hl)
        self.s.bump(H(et - .06, ey - er * 2.6, ex), [.06 * hl, .05 * hl, .09 * hl], .012 * hl)
        self.eye(H(et, ey, ex - er * .62), er * hl, X * 1. + F * .22 + U * .08)
        tn = .93
        if nostril:
            w = np.interp(tn, sk[:, 0], sk[:, 1]); tp = np.interp(tn, sk[:, 0], sk[:, 2])
            self.s.bump(H(tn, tp * .45, w * .85), [.018 * hl, .013 * hl, .022 * hl], -.022 * hl)
        self.ker = keratin
        if tongue:
            ts = np.linspace(.22, .78, 5)
            self.s2 = [(H(t, np.interp(t, jw[:, 0], jw[:, 4]) + np.interp(t, jw[:, 0], jw[:, 2]) * .55), np.interp(t, jw[:, 0], jw[:, 1]) * hl * .5) for t in ts]
            self.horn([p for p, _ in self.s2], self.s2[1][1], TONGUE, 'jaw', flat=1.0, sides=6, seg=6, curve=.4)
        if teeth:
            n, L, t0, t1 = teeth
            for row, (tab, sg, bn) in enumerate(((sk, -1, 'head'), (jw, 1, 'jaw'))):
                for i in range(n):
                    t = t0 + (t1 - t0) * (i + .5 * row) / (n - 1)
                    if row and t > jw[-1, 0] - .03: continue
                    w = np.interp(t, tab[:, 0], tab[:, 1]); yb = np.interp(t, tab[:, 0], tab[:, 3 if row == 0 else 2]); yc = 0 if row == 0 else np.interp(t, jw[:, 0], jw[:, 4])
                    y = yc + sg * yb * .45; x = w * .86
                    ln = L * (.65 + .5 * np.sin(i * 2.4) ** 2) * (1 if row == 0 else .62) * (1.15 if .3 < i / n < .85 else .8)
                    self.horn([H(t, y, x), H(t - .012, y + sg * ln * .75, x * 1.03), H(t - .03, y + sg * ln * 1.25, x * 1.0)], ln * .24 * hl, TOOTH, bn, True, sides=5, seg=4, curve=.6)

    # ---- spine: tail tip to neck top ------------------------------------
    def spine(self, rows, hip, chest, neck, k=.08, tails=5, necks=3):
        """rows: z, y, rx, ru, rd. hip, chest, neck are row indices"""
        r = A(rows, float); T = self.s.add(np.c_[np.zeros(len(r)), r[:, 1], r[:, 0]], r[:, 2], r[:, 3], r[:, 4], k=k, blend=.02, tag='spine', n=260)
        u = T.u; at = lambda t: A([np.interp(t, T.t, T.c[:, i]) for i in range(3)])
        uh, uc, un = u[hip], u[chest], u[neck]
        self.bone('hips', at(uh), None)
        ch = []
        fr = [.95, .78, .6, .42, .22] if tails == 5 else [.95, .7, .4]
        for i in range(len(fr)): self.bone(f'tail{i+1}', at(uh * fr[i]), 'hips' if i == 0 else f'tail{i}')
        for i in range(len(fr) - 1, -1, -1): ch.append((f'tail{i+1}', 0 if i == len(fr) - 1 else uh * fr[i + 1]))
        ch.append(('hips', uh * fr[0]))
        a, b = uh + (uc - uh) * .38, uh + (uc - uh) * .82
        self.bone('spine', at(a), 'hips'); self.bone('chest', at(b), 'spine'); ch += [('spine', a), ('chest', b)]
        for i in range(necks):
            t = un + (1 - un) * i / necks; self.bone(f'neck{i+1}', at(t), 'chest' if i == 0 else f'neck{i}'); ch.append((f'neck{i+1}', t))
        T.chain = ch; self.T = T; self.neckTop = T.c[-1]; self.at = at; self.uh, self.uc, self.un = uh, uc, un
        self.nk = f'neck{necks}'
    def topline(self, t):
        T = self.T; i = int(np.clip(t, 0, 1) * (len(T.t) - 1)); return T.c[i], T.U[i], T.T[i], T.ru[i], T.rx[i]

    def leg(self, name, parent, J, R, toes=3, toe=(.17, .026), splay=.35, k=.09, claw=.05, pad=0, chainblend=.035, hal=False):
        """J: root, mid upper, joint1, joint2, ball. R: rows of rx, front, back for the 8 stations"""
        top, hip, knee, ank, ball = [A(j, float) for j in J]; R = A(R, float)
        P = [top, (hip + knee) / 2 + (hip - knee) * .08, knee, knee + (ank - knee) * .3, knee + (ank - knee) * .68, ank, (ank + ball) / 2, ball]
        T = self.s.add(P, R[:, 0], R[:, 1], R[:, 2], k=k, up=Z, mirror=True, blend=chainblend, tag=name)
        b = [name + x for x in ('A', 'B', 'C', 'D')]
        for i, (bn, p) in enumerate(zip(b, (hip, knee, ank, ball))):
            pr = (parent, parent) if i == 0 else (b[i - 1] + 'L', b[i - 1] + 'R'); self.lr(bn, p, pr)
        T.chain = [(b[0] + 'L', 0), (b[1] + 'L', T.u[2]), (b[2] + 'L', T.u[5]), (b[3] + 'L', .985)]
        L, r = toe
        for i in range(toes):
            a = (i - (toes - 1) / 2) * splay; d = A([np.sin(a), 0, np.cos(a)]); l = L * (1 if abs(a) < .1 else .86)
            p0 = ball + A([0, -.0, 0]); g = r * .95
            p0 = p0 + d * r * .4
            pts = [p0, A([p0[0] + d[0] * l * .42, max(g * 1.35, p0[1] * .62), p0[2] + d[2] * l * .42]), A([p0[0] + d[0] * l, g, p0[2] + d[2] * l])]
            if L > 0: self.s.add(pts, [r * 1.15, r, r * .8], [r * 1.1, r * 1.0, r * .8], [r * 1.0, r * .95, r * .8], chain=[(b[3] + 'L', 0)], k=r * .9, mirror=True, n=40, tag=name)
            e = pts[-1]
            if claw: self.horn([e - d * r * .2 + Y * r * .15, e + d * claw * .6 + Y * r * .22, e + d * claw * 1.15 - Y * r * .75], r * (.72 if pad == 0 else 1.0), HORN, b[3] + 'L', True, sides=6, seg=5, flat=.8 if pad == 0 else 1.15, lod=1)
        if pad: self.s.add([ball + [0, .09, -.02], ball * [1, 0, 1] + [0, pad * .12, .012]], [pad * .9, pad * 1.1], chain=[(b[3] + 'L', 0)], k=pad * .5, mirror=True, up=Z, n=20)

    def finish(self, name, length, n=(74, 150, 380), tris=(9000, 2600, 750), headfocus=2.6):
        import fast_simplification
        s = self.s; lo = np.min([t.lo for t in s.tubes], 0) - .03; lo[1] = min(max(lo[1], -.03), 0) if name not in ('',) else lo[1]; hi = np.max([t.hi for t in s.tubes], 0) + .03
        hz = self.H(.5)[2]; hy = self.H(.5)[1]; hh = self.hl * .62
        v, f = mesh(s, lo, hi, n, fx=[(0, self.hl * .22, 2.0)], fy=[(hy, self.hl * .3, 2.0), (0.02, .1, 1.7)], fz=[(hz, hh, headfocus), (.1, .25, 1.35)])
        e = (hi[2] - lo[2]) / n[2] * .5
        lods = []
        for li, tr in enumerate(tris):
            r = 1 - tr / len(f)
            vv, ff = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_reduction=max(r, .01), agg=(3, 5, 7)[li])
            vv = vv.astype(float)
            fn = np.cross(vv[ff[:, 1]] - vv[ff[:, 0]], vv[ff[:, 2]] - vv[ff[:, 0]])
            nn = grad_normals(s, vv, e)
            if (np.einsum('ij,ij->i', fn, nn[ff[:, 0]]) > 0).mean() < .5: ff = ff[:, ::-1]
            keep = np.linalg.norm(np.cross(vv[ff[:, 1]] - vv[ff[:, 0]], vv[ff[:, 2]] - vv[ff[:, 0]]), axis=1) > 1e-12
            lods.append(self.attrs(vv, nn, ff[keep], li))
        write_glb(self, name, length, lods)

    def skinw(self, p):
        s = self.s; q = p.copy(); neg = q[:, 0] < 0; q[:, 0] = np.abs(q[:, 0])
        _, info = s.field(q, full=True)
        dm = np.min([i[0] for i in info], 0); W = 0; top = 0; ws = 0; acc = 0
        for tb, (d, t, b) in zip(s.tubes, info):
            w = np.exp(-(d - dm) / (tb.k * .45)); W = W + w[:, None] * tb.weights(t, self.bones)
            top = top + w * np.clip(b, -1, 1) * (1 if tb.up[1] > .5 else 0) + w * (0 if tb.up[1] > .5 else -.1); ws = ws + w; acc = acc + w * tb.accent
        # mirrored vertices use the right-hand bones
        idx = [self.bones.index(b[:-1] + 'R') if b.endswith('L') else (self.bones.index(b[:-1] + 'L') if b.endswith('R') else i) for i, b in enumerate(self.bones)]
        W[neg] = W[neg][:, idx]
        # soften across the midline is not needed: limbs never cross it
        return W / W.sum(1, keepdims=True), top / ws, acc / ws, info

    def attrs(self, v, n, f, li):
        W, top, acc, info = self.skinw(v)
        q = v.copy(); q[:, 0] = np.abs(q[:, 0]); nq = n.copy(); nq[:, 0] *= np.where(v[:, 0] < 0, -1, 1)
        ao = np.ones(len(v))
        for h in (.03, .08, .18):
            p = q + nq * h; p[:, 0] = np.abs(p[:, 0]); ao -= np.clip(h - self.s.field(p), 0, h) / h * .3
        rel = (v - self.H(0)); ht = rel @ self.HF / self.hl; hn = n @ self.HU; hx = np.abs(v[:, 0]) / self.hl
        tags = [t.tag for t in self.s.tubes]; ds = info[tags.index('skull')][0]; dj = info[tags.index('jaw')][0]
        wd = np.interp(ht, self.sk[:, 0], self.sk[:, 1])
        near = np.minimum(ds, dj) < .03 * self.hl
        mouth = near * (ht > .12) * (hx < wd * .84) * (((hn < -.35) & (ds < dj) & (dj < .16 * self.hl)) | ((hn > .35) & (dj < ds)))
        ker = near * np.clip((ht - self.ker) / .05, 0, 1)
        col = np.stack([top * .5 + .5, np.clip(ao, .15, 1), mouth, acc], 1)
        uv = np.stack([np.zeros(len(v)), ker], 1)
        Vs, Ns, Fs, Cs, Us, Ws = [v], [n], [f], [col], [uv], [W]; off = len(v)
        for pv, pn, pf, mat, bn, uy, ac, lod, pao in self.parts:
            if lod < li: continue
            if li == 1 and len(pv) > 200: pass
            if isinstance(bn, str): w = np.zeros((len(pv), len(self.bones))); w[:, self.bones.index(bn)] = 1
            else: w = np.repeat(self.skinw(A([bn], float))[0], len(pv), 0)
            Vs.append(pv); Ns.append(norm(pn)); Fs.append(pf + off); off += len(pv)
            Cs.append(np.stack([np.full(len(pv), .8), np.clip(pao * (.55 + .45 * np.clip(uy * 3, 0, 1)), 0, 1), np.zeros(len(pv)), ac], 1))
            Us.append(np.stack([np.full(len(pv), mat / 8), uy], 1)); Ws.append(w)
        return [np.concatenate(a) for a in (Vs, Ns, Cs, Us, Ws)] + [np.concatenate(Fs)]

def write_glb(b, name, length, lods):
    allv = lods[0][0]; S = length / (allv[:, 2].max() - allv[:, 2].min()); g = allv[:, 1].min()
    buf = bytearray(); views = []; acc = []
    def put(a, ct, ty, target=None, nm=False, mm=False):
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': a.nbytes, **({'target': target} if target else {})})
        buf.extend(a.tobytes())
        d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': len(a), 'type': ty}
        if nm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        acc.append(d); return len(acc) - 1
    meshes = []; nodes = []; nb = len(b.bones)
    for li, (v, n, c, u, W, f) in enumerate(lods):
        v = ((v - [0, g, 0]) * S).astype('<f4')
        i4 = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, i4, 1); w4 /= w4.sum(1, keepdims=True)
        w8 = np.round(w4 * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
        n8 = np.zeros((len(n), 4), 'i1'); n8[:, :3] = np.round(n * 127)
        at = {'POSITION': put(v, 5126, 'VEC3', 34962, mm=True)}
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': n8.nbytes, 'byteStride': 4, 'target': 34962}); buf.extend(n8.tobytes())
        acc.append({'bufferView': len(views) - 1, 'componentType': 5120, 'normalized': True, 'count': len(n8), 'type': 'VEC3'}); at['NORMAL'] = len(acc) - 1
        at['COLOR_0'] = put(np.round(np.clip(c, 0, 1) * 255).astype('u1'), 5121, 'VEC4', 34962, True)
        uu = np.round(np.clip(u, 0, 1) * 65535).astype('<u2'); at['TEXCOORD_0'] = put(uu, 5123, 'VEC2', 34962, True)
        at['JOINTS_0'] = put(i4.astype('u1'), 5121, 'VEC4', 34962); at['WEIGHTS_0'] = put(w8.astype('u1'), 5121, 'VEC4', 34962, True)
        ix = put(f.astype('<u2' if len(v) < 65535 else '<u4').ravel(), 5123 if len(v) < 65535 else 5125, 'SCALAR', 34963)
        meshes.append({'name': f'lod{li}', 'primitives': [{'attributes': at, 'indices': ix, 'material': 0}]})
        nodes.append({'name': f'lod{li}', 'mesh': li, 'skin': 0})
    J0 = len(nodes); P = {k: (p - [0, g, 0]) * S for k, p in b.pos.items()}; ibm = []
    for i, k in enumerate(b.bones):
        pr = b.parent[k]; t = P[k] - (P[pr] if pr else 0)
        nodes.append({'name': k, 'translation': [round(float(x), 5) for x in t]})
        kids = [J0 + j for j, q in enumerate(b.bones) if b.parent[q] == k]
        if kids: nodes[-1]['children'] = kids
        m = np.eye(4, dtype='<f4'); m[3, :3] = -P[k]; ibm.append(m)
    ib = put(np.stack(ibm).reshape(-1, 16).astype('<f4'), 5126, 'MAT4')
    v = (lods[0][0] - [0, g, 0]) * S; mouth = (b.H(.85, -.02) - [0, g, 0]) * S
    extras = {'size': [float(np.ptp(v[:, 0])), float(v[:, 1].max()), float(np.ptp(v[:, 2]))], 'zmin': float(v[:, 2].min()), 'zmax': float(v[:, 2].max()), 'mouth': mouth.tolist(), 'head': b.hl * S}
    g_ = {'asset': {'version': '2.0', 'generator': 'gamevipro dino builder'}, 'scene': 0, 'scenes': [{'nodes': [*range(J0), J0 + 0], 'extras': extras}],
          'nodes': nodes, 'meshes': meshes, 'materials': [{'name': 'skin'}], 'skins': [{'joints': [J0 + i for i in range(nb)], 'inverseBindMatrices': ib, 'skeleton': J0}], 'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    js = json.dumps(g_, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); buf += b'\0' * (-len(buf) % 4)
    os.makedirs(OUT, exist_ok=True)
    with open(f'{OUT}/{name}.glb', 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(buf)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(buf), 0x004E4942) + buf)
    print(name, [len(l[5]) for l in lods], 'size', [round(x, 2) for x in extras['size']], f'{os.path.getsize(f"{OUT}/{name}.glb")/1024:.0f}KB', flush=True)

if __name__ == '__main__':
    import species
    names = sys.argv[1:] or list(species.ALL)
    if len(names) > 1:
        from multiprocessing import Pool
        with Pool(4) as p: p.map(species.make, names, 1)
    else: species.make(names[0])
