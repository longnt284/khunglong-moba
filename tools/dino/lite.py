"""Two mesh tools that need nothing beyond numpy and a C++ compiler: a surface out of a distance field, and fewer triangles."""
import os, subprocess, ctypes, tempfile, numpy as np

def surface(F):
    """surface nets: one vertex in every cell that the zero level crosses, one quad for every edge that it cuts.
    Returns vertices in index units and triangles that face outwards when F is negative inside."""
    s = F < 0; n = np.array(F.shape)
    c = np.zeros(n - 1, int)
    for i in (0, 1):
        for j in (0, 1):
            for k in (0, 1): c += s[i:n[0] - 1 + i, j:n[1] - 1 + j, k:n[2] - 1 + k]
    act = np.argwhere((c > 0) & (c < 8)); num = -np.ones(n - 1, int); num[tuple(act.T)] = np.arange(len(act))
    acc = np.zeros((len(act), 3)); cnt = np.zeros(len(act))
    for ax in range(3):
        o = [a for a in range(3) if a != ax]
        for i in (0, 1):
            for j in (0, 1):
                p = act.copy(); p[:, o[0]] += i; p[:, o[1]] += j; q = p.copy(); q[:, ax] += 1
                a, b = F[tuple(p.T)], F[tuple(q.T)]; m = (a < 0) != (b < 0); t = np.where(m, a / np.where(a == b, 1, a - b), 0)
                x = p.astype(float); x[:, ax] += t; acc[m] += x[m]; cnt[m] += 1
    v = acc / cnt[:, None]; tris = []
    for ax in range(3):
        u, w = (ax + 1) % 3, (ax + 2) % 3; sl = [slice(1, -1)] * 3; sl[ax] = slice(0, -1); sm = list(sl); sm[ax] = slice(1, None)
        a, b = s[tuple(sl)], s[tuple(sm)]; e = np.argwhere(a != b); inside = a[tuple(e.T)]; e = e + 1; e[:, ax] -= 1
        def cell(i, j): q = e.copy(); q[:, u] -= i; q[:, w] -= j; return num[tuple(q.T)]
        A, B, C, D = cell(1, 1), cell(0, 1), cell(0, 0), cell(1, 0); f = np.concatenate([np.c_[A, B, C], np.c_[A, C, D]]); out = np.r_[inside, inside]
        f[~out] = f[~out][:, ::-1]; tris.append(f)
    return v, np.concatenate(tris)

SRC = r'''
#include <vector>
#include <queue>
#include <cmath>
#include <algorithm>
using namespace std; typedef double D; struct V3 { D x, y, z; };
static V3 sub(V3 a, V3 b) { return {a.x-b.x, a.y-b.y, a.z-b.z}; } static V3 cross(V3 a, V3 b) { return {a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x}; } static D dot(V3 a, V3 b) { return a.x*b.x+a.y*b.y+a.z*b.z; }
struct Q { D m[10] = {0}; void add(const Q& o) { for (int i = 0; i < 10; i++) m[i] += o.m[i]; } D at(V3 v) const { return m[0]*v.x*v.x+2*m[1]*v.x*v.y+2*m[2]*v.x*v.z+2*m[3]*v.x+m[4]*v.y*v.y+2*m[5]*v.y*v.z+2*m[6]*v.y+m[7]*v.z*v.z+2*m[8]*v.z+m[9]; } };
struct E { D c; int a, b, sa, sb; V3 p; bool operator<(const E& o) const { return c > o.c; } };
extern "C" int simplify(double* v, int nv, int* f, int nf, int want) {
  vector<V3> P(nv); vector<Q> q(nv); vector<vector<int>> T(nv); vector<int> st(nv, 0); vector<char> dead(nf, 0), gone(nv, 0); for (int i = 0; i < nv; i++) P[i] = {v[3*i], v[3*i+1], v[3*i+2]};
  auto nrm = [&](int t) { return cross(sub(P[f[3*t+1]], P[f[3*t]]), sub(P[f[3*t+2]], P[f[3*t]])); };
  for (int t = 0; t < nf; t++) { V3 n = nrm(t); D l = sqrt(dot(n, n)); for (int k = 0; k < 3; k++) T[f[3*t+k]].push_back(t); if (l < 1e-18) continue; n = {n.x/l, n.y/l, n.z/l}; D d = -dot(n, P[f[3*t]]); Q k; D w = l; D a[10] = {n.x*n.x, n.x*n.y, n.x*n.z, n.x*d, n.y*n.y, n.y*n.z, n.y*d, n.z*n.z, n.z*d, d*d}; for (int i = 0; i < 10; i++) k.m[i] = a[i]*w; for (int i = 0; i < 3; i++) q[f[3*t+i]].add(k); }
  priority_queue<E> h; auto push = [&](int a, int b) { Q s = q[a]; s.add(q[b]); D* m = s.m; V3 best = {(P[a].x+P[b].x)/2, (P[a].y+P[b].y)/2, (P[a].z+P[b].z)/2}; D c = s.at(best);
    D det = m[0]*(m[4]*m[7]-m[5]*m[5]) - m[1]*(m[1]*m[7]-m[5]*m[2]) + m[2]*(m[1]*m[5]-m[4]*m[2]); V3 e = sub(P[a], P[b]); D L = dot(e, e);
    if (fabs(det) > 1e-22) { V3 r; D A = -m[3], B = -m[6], C = -m[8]; r.x = (A*(m[4]*m[7]-m[5]*m[5]) - m[1]*(B*m[7]-m[5]*C) + m[2]*(B*m[5]-m[4]*C))/det; r.y = (m[0]*(B*m[7]-C*m[5]) - A*(m[1]*m[7]-m[5]*m[2]) + m[2]*(m[1]*C-B*m[2]))/det; r.z = (m[0]*(m[4]*C-B*m[5]) - m[1]*(m[1]*C-B*m[2]) + A*(m[1]*m[5]-m[4]*m[2]))/det; V3 g = sub(r, best); if (dot(g, g) < L * 1.0) { D k = s.at(r); if (k < c) { c = k; best = r; } } }
    for (int k : {a, b}) { D w = s.at(P[k]); if (w < c) { c = w; best = P[k]; } } h.push({max(c, 0.) + L * 1e-9, a, b, st[a], st[b], best}); };
  for (int t = 0; t < nf; t++) for (int k = 0; k < 3; k++) { int a = f[3*t+k], b = f[3*t+(k+1)%3]; if (a < b) push(a, b); }
  int left = nf; while (left > want && !h.empty()) { E e = h.top(); h.pop(); int a = e.a, b = e.b; if (gone[a] || gone[b] || st[a] != e.sa || st[b] != e.sb) continue;
    // more than two common neighbours would pinch the surface
    vector<int> na, nb; for (int t : T[a]) if (!dead[t]) for (int k = 0; k < 3; k++) na.push_back(f[3*t+k]); for (int t : T[b]) if (!dead[t]) for (int k = 0; k < 3; k++) nb.push_back(f[3*t+k]); sort(na.begin(), na.end()); na.erase(unique(na.begin(), na.end()), na.end()); sort(nb.begin(), nb.end()); nb.erase(unique(nb.begin(), nb.end()), nb.end()); vector<int> co; set_intersection(na.begin(), na.end(), nb.begin(), nb.end(), back_inserter(co)); if (co.size() > 4) continue;
    bool bad = false; for (int s : {a, b}) for (int t : T[s]) { if (dead[t] || bad) continue; int o = 0; for (int k = 0; k < 3; k++) if (f[3*t+k] == a || f[3*t+k] == b) o++; if (o > 1) continue; V3 n0 = nrm(t), old = P[s]; P[s] = e.p; V3 n1 = nrm(t); P[s] = old; D l0 = sqrt(dot(n0, n0)), l1 = sqrt(dot(n1, n1)); if (dot(n0, n1) < .2 * l0 * l1) bad = true; } if (bad) continue;
    P[a] = e.p; q[a].add(q[b]); gone[b] = 1; st[a]++; for (int t : T[b]) { if (dead[t]) continue; int o = 0; for (int k = 0; k < 3; k++) if (f[3*t+k] == a) o = 1; if (o) { dead[t] = 1; left--; } else { for (int k = 0; k < 3; k++) if (f[3*t+k] == b) f[3*t+k] = a; T[a].push_back(t); } }
    vector<int> l; for (int t : T[a]) if (!dead[t]) l.push_back(t); T[a] = l; vector<int> nn; for (int t : l) for (int k = 0; k < 3; k++) if (f[3*t+k] != a) nn.push_back(f[3*t+k]); sort(nn.begin(), nn.end()); nn.erase(unique(nn.begin(), nn.end()), nn.end()); for (int k : nn) push(min(a, k), max(a, k)); }
  int m = 0; for (int t = 0; t < nf; t++) if (!dead[t]) { for (int k = 0; k < 3; k++) f[3*m+k] = f[3*t+k]; m++; } for (int i = 0; i < nv; i++) { v[3*i] = P[i].x; v[3*i+1] = P[i].y; v[3*i+2] = P[i].z; } return m; }
'''
_lib = None
def _load():
    global _lib
    if _lib is None:
        d = os.path.join(tempfile.gettempdir(), 'dino-lite-%d' % os.getuid()); os.makedirs(d, exist_ok=True); so = os.path.join(d, 'simplify-%d.so' % os.getpid())
        with open(so + '.cpp', 'w') as fh: fh.write(SRC)
        subprocess.run([os.environ.get('CXX', 'g++'), '-O2', '-shared', '-fPIC', '-o', so, so + '.cpp'], check=True); _lib = ctypes.CDLL(so); os.unlink(so); os.unlink(so + '.cpp')
    return _lib
def simplify(v, f, want):
    v = np.ascontiguousarray(v, np.float64).copy(); f = np.ascontiguousarray(f, np.int32).copy()
    m = _load().simplify(v.ctypes.data_as(ctypes.POINTER(ctypes.c_double)), len(v), f.ctypes.data_as(ctypes.POINTER(ctypes.c_int)), len(f), int(want)); f = f[:m]
    used = np.unique(f); back = np.zeros(len(v), int); back[used] = np.arange(len(used)); return v[used], back[f]
