"""Small sculpting kit: swept tubes with elliptic sections, smooth unions, bumps, skin weights."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.interpolate import PchipInterpolator, CubicSpline

UP = np.array([0., 1., 0.])

def norm(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

class Tube:
    """pts: (n,3); rx side radius, ru radius towards `up`, rd radius away from it.
    chain: [(bone, t_start), ...] in t order 0..1 (t is arc length)."""
    def __init__(self, pts, rx, ru=None, rd=None, chain=(), k=0.05, up=UP, mirror=False, n=160, blend=0.05, accent=0.0, tag='', box=2.0):
        pts = np.asarray(pts, float)
        seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        u = seg / seg[-1]
        s = np.linspace(0, 1, n)
        self.c = CubicSpline(u, pts, bc_type='natural')(s) if len(pts) > 2 else pts[0] + (pts[1] - pts[0]) * s[:, None]
        f = lambda r: np.maximum(PchipInterpolator(u, np.asarray(r, float))(s), 1e-4)
        self.rx = f(rx); self.ru = f(ru if ru is not None else rx); self.rd = f(rd if rd is not None else (ru if ru is not None else rx))
        T = norm(np.gradient(self.c, axis=0))
        up = np.asarray(up, float)
        U = norm(up - (T @ up)[:, None] * T)
        self.T, self.U, self.S = T, U, np.cross(U, T)
        self.t = s; self.u = u; self.k = k; self.mirror = mirror; self.chain = list(chain); self.blend = blend; self.accent = accent; self.tag = tag; self.up = up; self.box = box
        self.tree = cKDTree(self.c)
        r = np.maximum(np.maximum(self.rx, self.ru), self.rd)
        self.lo = (self.c - r[:, None]).min(0); self.hi = (self.c + r[:, None]).max(0)

    def dist(self, p):
        """signed distance (approx), t, up coordinate -1..1"""
        _, i = self.tree.query(p, workers=1)
        q = p - self.c[i]
        al = np.einsum('ij,ij->i', q, self.T[i]); a = np.einsum('ij,ij->i', q, self.S[i]); b = np.einsum('ij,ij->i', q, self.U[i])
        ry = np.where(b > 0, self.ru[i], self.rd[i]); rx = self.rx[i]
        end = ((i == 0) & (al < 0)) | ((i == len(self.c) - 1) & (al > 0))
        re = np.minimum(rx, ry)
        e = np.where(end, al / re, 0)
        k = np.sqrt(((np.abs(a) / rx) ** self.box + (np.abs(b) / ry) ** self.box) ** (2 / self.box) + e ** 2) + 1e-9
        L = np.sqrt(a * a + b * b + np.where(end, al * al, 0)) + 1e-9
        d = np.where(k < 0.3, -re * (1 - k), L * (1 - 1 / k))
        return d, self.t[i], b / ry

    def weights(self, t, bones):
        W = np.zeros((len(t), len(bones)))
        ch = self.chain
        for j, (b, t0) in enumerate(ch):
            t1 = ch[j + 1][1] if j + 1 < len(ch) else 9
            w = np.ones_like(t); bl = self.blend
            if j > 0: w *= np.clip((t - t0) / (2 * bl) + .5, 0, 1)
            if t1 < 9: w *= 1 - np.clip((t - t1) / (2 * bl) + .5, 0, 1)
            W[:, bones.index(b)] += w
        return W

def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25

class Sculpt:
    def __init__(self): self.tubes = []; self.bumps = []
    def add(self, *a, **k):
        t = Tube(*a, **k); self.tubes.append(t); return t
    def bump(self, c, r, amp):
        """gaussian displacement, amp > 0 pushes the surface out"""
        self.bumps.append((np.asarray(c, float), np.broadcast_to(np.asarray(r, float), (3,)), amp))
    def field(self, p, margin=None, full=False):
        """p has x >= 0; everything is symmetric over x = 0"""
        d = np.full(len(p), 9.0)
        info = []
        for tb in self.tubes:
            m = margin if margin is not None else 1e9
            sel = np.all((p > tb.lo - m) & (p < tb.hi + m), axis=1) if margin is not None else np.ones(len(p), bool)
            dd = np.full(len(p), 9.0); tt = np.zeros(len(p)); bb = np.zeros(len(p))
            if sel.any(): dd[sel], tt[sel], bb[sel] = tb.dist(p[sel])
            d = smin(d, dd, tb.k)
            if full: info.append((dd, tt, bb))
        for c, r, a in self.bumps:
            d = d - a * np.exp(-(((p - c) / r) ** 2).sum(1))
        d = np.maximum(d, -p[:, 1])  # flat soles
        return (d, info) if full else d

def axis_grid(lo, hi, n, focus=()):
    """n samples between lo and hi, denser inside focus = [(centre, halfwidth, factor)]"""
    z = np.linspace(lo, hi, 4000); w = np.ones_like(z)
    for c, h, f in focus: w += (f - 1) * np.exp(-((z - c) / h) ** 4)
    cum = np.r_[0, np.cumsum((w[1:] + w[:-1]) / 2)]; cum /= cum[-1]
    return np.interp(np.linspace(0, 1, n), cum, z)

def mesh(sc, lo, hi, n, fx=(), fy=(), fz=()):
    from lite import surface
    gx = axis_grid(0, hi[0], n[0], fx); gx = np.r_[-gx[1], gx]
    gy = axis_grid(lo[1], hi[1], n[1], fy); gz = axis_grid(lo[2], hi[2], n[2], fz)
    X, Y, Z = np.meshgrid(gx, gy, gz, indexing='ij')
    P = np.stack([np.abs(X).ravel(), Y.ravel(), Z.ravel()], 1)
    F = sc.field(P, margin=max(t.k for t in sc.tubes) * 1.2 + (hi[2] - lo[2]) / n[2] * 3).reshape(X.shape)
    # full symmetric volume
    F2 = np.concatenate([F[:1:-1], F[1:]], 0); gx2 = np.r_[-gx[:1:-1], gx[1:]]
    v, f = surface(F2)
    v = np.stack([np.interp(v[:, 0], np.arange(len(gx2)), gx2), np.interp(v[:, 1], np.arange(len(gy)), gy), np.interp(v[:, 2], np.arange(len(gz)), gz)], 1)
    # slide every point onto the true surface
    e = (hi[2] - lo[2]) / n[2] * .5
    for _ in range(2):
        q = np.abs(v * [1, 0, 0]) + v * [0, 1, 1]; d = sc.field(q, margin=.5); v = v - grad_normals(sc, v, e) * np.clip(d, -e, e)[:, None]
    return v, f

def grad_normals(sc, v, e):
    s = np.sign(v[:, 0]); s[s == 0] = 1
    p = v.copy(); p[:, 0] = np.abs(p[:, 0])
    g = np.zeros_like(p)
    for a in range(3):
        o = np.zeros(3); o[a] = e
        q = p + o; r = p - o
        q[:, 0] = np.abs(q[:, 0]); r[:, 0] = np.abs(r[:, 0])
        g[:, a] = sc.field(q, margin=.5) - sc.field(r, margin=.5)
    g = norm(g); g[:, 0] *= s
    return g
