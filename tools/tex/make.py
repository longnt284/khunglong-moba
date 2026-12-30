"""Tileable detail textures: skin scales and the four ground layers (albedo, normal + height)."""
import numpy as np, os
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/tex'); os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)
def fbm(n, beta=2., lo=2, hi=1e9, seed=0):
    r = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n; k = np.hypot(*np.meshgrid(f, f)); a = np.where((k >= lo) & (k < hi), np.maximum(k, 1.) ** (-beta / 2 - .5), 0)
    x = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * a).real; x -= x.mean(); return x / x.std()
def voronoi(n, count, jitter=.9, seed=0):
    r = np.random.default_rng(seed); g = int(count ** .5); c = (np.stack(np.meshgrid(np.arange(g), np.arange(g)), -1).reshape(-1, 2) + .5 + (r.random((g * g, 2)) - .5) * jitter); c[:, 0] += (c[:, 1] // 1 % 2) * .5; c = c / g * n % n
    p = np.concatenate([c + [i * n, j * n] for i in (-1, 0, 1) for j in (-1, 0, 1)]); idx = np.tile(np.arange(len(c)), 9)
    q = np.stack(np.meshgrid(np.arange(n), np.arange(n)), -1).reshape(-1, 2) + .5; d, i = cKDTree(p).query(q, k=2, workers=-1)
    return d[:, 0].reshape(n, n), d[:, 1].reshape(n, n), idx[i[:, 0]].reshape(n, n)
def nrm(h, s): return np.stack([(np.roll(h, 1, 1) - np.roll(h, -1, 1)) * s, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * s, np.ones_like(h)], -1)
def packn(h, s):
    v = nrm(h, s); v /= np.linalg.norm(v, axis=-1, keepdims=True); hh = (h - np.percentile(h, 1)) / np.ptp(np.percentile(h, [1, 99])); return np.dstack([v[..., 0] * .5 + .5, v[..., 1] * .5 + .5, np.clip(hh, 0, 1)])
def save(a, name, q=88): Image.fromarray((np.clip(a, 0, 1) * 255).astype('u1')).save(f'{OUT}/{name}.webp', quality=q, method=6)
n = 512
# skin: pebbled scales of two sizes in soft folds
d1, d2, i = voronoi(n, 900, .8, 1); e = np.clip((d2 - d1) / 7, 0, 1) ** .6; r = np.random.default_rng(3).random(900)[i % 900]
h = e * (.75 + .5 * r) + .25 * fbm(n, 1.6, 2, 24, 4) + .08 * fbm(n, .6, 40, 200, 5)
save(packn(gaussian_filter(h, .6, mode='wrap'), 1.5), 'skin', 90)
def mix(a, b, t): return np.array(a) / 255 * (1 - t[..., None]) + np.array(b) / 255 * t[..., None]
def stamp(cols, count, size, seed, bg, asp=.32):
    """leaf litter: overlapping leaf blades drawn on a torus, with a height map"""
    r = np.random.default_rng(seed); im = Image.fromarray((np.clip(bg, 0, 1) * 255).astype('u1')); hm = Image.new('L', (n, n), 40); D, Hh = ImageDraw.Draw(im), ImageDraw.Draw(hm)
    for k in range(count):
        x, y, a, s = r.random() * n, r.random() * n, r.random() * 6.283, size * (.5 + r.random()); c = np.array(cols[r.integers(len(cols))]) * (.65 + .5 * r.random())
        t = np.linspace(0, 1, 7); w = np.sin(np.pi * t ** .8) * s * asp * .5; px = np.r_[t * s, t[::-1] * s]; py = np.r_[w, -w[::-1]] + np.sin(np.r_[t, t[::-1]] * 2.5) * s * .08
        X = px * np.cos(a) - py * np.sin(a); Yy = px * np.sin(a) + py * np.cos(a); hv = int(60 + 190 * k / count)
        for ox in (-n, 0, n):
            for oy in (-n, 0, n):
                if -s * 2 < x + ox < n + s * 2 and -s * 2 < y + oy < n + s * 2:
                    P = [(x + ox + u, y + oy + v) for u, v in zip(X, Yy)]; D.polygon(P, fill=tuple(int(min(255, q)) for q in c)); Hh.polygon(P, fill=hv); D.line([P[0], P[6]], fill=tuple(int(min(255, q * 1.25)) for q in c))
    return np.asarray(im) / 255., np.asarray(hm) / 255.
f = fbm(n, 2, 2, 60, 11); g = fbm(n, 1.2, 8, 200, 12)
bg = mix((58, 46, 32), (40, 44, 24), np.clip(f * .4 + .5, 0, 1))
a, h = stamp([(72, 92, 38), (54, 78, 30), (92, 98, 44), (98, 74, 42), (44, 62, 28), (118, 104, 58)], 2600, 34, 13, bg); save(a * (.9 + .08 * g[..., None]), 'moss', 82); save(packn(gaussian_filter(h, .8, mode='wrap') + g * .02, 3.), 'moss_n', 84)
d1, d2, i = voronoi(n, 100, .95, 21); cr = np.clip((d2 - d1) / 4, 0, 1); h = gaussian_filter(cr, 1.2, mode='wrap') * .5 + f * .12 + g * .07
save(mix((74, 54, 38), (112, 86, 60), np.clip(h * .8 + .1 * g + .2, 0, 1)), 'mud', 82); save(packn(h, 2.4), 'mud_n', 84)
h = np.abs(fbm(n, 1.9, 2, 90, 31)); h2 = np.abs(fbm(n, 1.6, 5, 200, 32)); hh = -h * .5 - h2 * .25 + fbm(n, 2.2, 2, 30, 33) * .2
save(mix((62, 58, 54), (134, 124, 112), np.clip(hh * .5 + .85, 0, 1)) * (.93 + .06 * g[..., None]), 'rock', 82); save(packn(gaussian_filter(hh, .7, mode='wrap'), 2.6), 'rock_n', 84)
yy = np.arange(n) / n; rip = np.sin((yy[:, None] * 14 + .35 * fbm(n, 2.6, 1, 8, 41) * .5) * 2 * np.pi); h = rip * .3 + g * .1
save(mix((156, 128, 88), (204, 178, 130), np.clip(h * .5 + .5 + .1 * f, 0, 1)), 'sand', 82); save(packn(h, 1.6), 'sand_n', 84)
# fuzzy tileable noise used by clouds, water and wind: four independent channels
save(np.dstack([np.clip(fbm(256, 2.2, 1, 60, 50 + k) * .18 + .5, 0, 1) for k in range(3)]), 'noise', 92)
wv = np.stack([fbm(n, 2.6, 4, 60, 60), fbm(n, 2.2, 8, 90, 61)]).sum(0); save(packn(wv * .5, 6), 'water_n', 86)

# ---- foliage cards, drawn at 4x and reduced; alpha is dilated colour so mips stay clean
def card(fn, w, h, name, ss=3):
    im = Image.new('RGBA', (w * ss, h * ss), (0, 0, 0, 0)); fn(ImageDraw.Draw(im), w * ss, h * ss, np.random.default_rng(sum(map(ord, name)))); im = im.resize((w, h), Image.LANCZOS)
    a = np.asarray(im).astype(float); al = a[..., 3:] / 255; rgb = a[..., :3] * al; s, sa = rgb, al
    for sg in (2, 6, 20, 60): s = s + np.stack([gaussian_filter(rgb[..., k], sg) for k in range(3)], -1) * 1e-2 ** (sg > 2) ; sa = sa + gaussian_filter(al[..., 0], sg)[..., None] * 1e-2 ** (sg > 2)
    out = np.where(al > .5, a[..., :3], s / np.maximum(sa, 1e-6)); Image.fromarray(np.dstack([np.clip(out, 0, 255), a[..., 3]]).astype('u1')).save(f'{OUT}/{name}.webp', quality=84, method=6, exact=True)
def leaflet(D, x, y, ang, L, W, c, r):
    t = np.linspace(0, 1, 8); w = W * np.sin(np.pi * np.minimum(t * .92 + .08, 1) ** .75); ca, sa = np.cos(ang), np.sin(ang); bend = r.normal(0, .05) * L * t ** 2
    up = [(x + ca * L * q - sa * (v + b), y + sa * L * q + ca * (v + b)) for q, v, b in zip(t, w, bend)]; dn = [(x + ca * L * q - sa * (-v + b), y + sa * L * q + ca * (-v + b)) for q, v, b in zip(t, w, bend)]
    k = .78 + .4 * r.random(); D.polygon(up + dn[::-1], fill=tuple(int(min(255, q * k)) for q in c) + (255,)); D.line([up[0], up[-1]], fill=tuple(int(min(255, q * k * 1.25)) for q in c) + (255,), width=max(1, int(W * .12)))
def frond(c, n_, lw, stiff, taper=.75, spread=.95, stem=(96, 84, 44)):
    def f(D, w, h, r):
        # grows from the bottom edge to the top
        for i in range(n_):
            t = i / n_; y = h * (1 - .04 - .93 * t); L = w * .49 * np.sin(np.pi * min(1, (t * .9 + .13))) ** taper; a = stiff * (1 - t * .55)
            for s in (-1, 1): leaflet(D, w / 2, y, -np.pi / 2 + s * (np.pi / 2 * spread - a), L, lw * w * (.6 + .4 * np.sin(np.pi * t)), c, r)
        D.line([(w / 2, h), (w / 2, h * .04)], fill=stem + (255,), width=int(w * .018))
    return f
card(frond((86, 124, 44), 34, .02, .35), 256, 512, 'fern'); card(frond((70, 104, 52), 44, .0115, .55, .45), 256, 512, 'cycad')
def fern2(D, w, h, r):
    # bipinnate: every leaflet is a small frond itself
    for i in range(24):
        t = i / 24; y = h * (.97 - .92 * t); L = w * .48 * np.sin(np.pi * min(1, t * .88 + .16)) ** .7
        for s in (-1, 1):
            a = -np.pi / 2 + s * (1.22 - t * .5)
            for j in range(13):
                q = (j + 1) / 14; x0, y0 = w / 2 + np.cos(a) * L * q, y + np.sin(a) * L * q
                for s2 in (-1, 1): leaflet(D, x0, y0, a + s2 * 1.05, L * .17 * (1.08 - q), w * .008, (92, 134, 50), r)
            D.line([(w / 2, y), (w / 2 + np.cos(a) * L, y + np.sin(a) * L)], fill=(86, 104, 44, 255), width=int(w * .006))
    D.line([(w / 2, h), (w / 2, h * .04)], fill=(92, 74, 40, 255), width=int(w * .016))
card(fern2, 384, 640, 'treefern')
def conifer(D, w, h, r):
    def br(x, y, a, L, d):
        n_ = int(L / (w * .009)); 
        for i in range(n_):
            t = i / n_; px, py = x + np.cos(a) * L * t, y + np.sin(a) * L * t
            for s in (-1, 1): leaflet(D, px, py, a + s * (.75 - .25 * t) + r.normal(0, .08), w * .052 * (1 - .4 * t), w * .0045, (58, 88, 46), r)
        D.line([(x, y), (x + np.cos(a) * L, y + np.sin(a) * L)], fill=(74, 60, 38, 255), width=int(w * .008))
        if d:
            for i in range(9):
                t = .12 + i * .095
                for s in (-1, 1): br(x + np.cos(a) * L * t, y + np.sin(a) * L * t, a + s * (.95 - .3 * t), L * .46 * (1.08 - t), 0)
    br(w / 2, h * .98, -np.pi / 2, h * .9, 1)
card(conifer, 384, 512, 'conifer')
def ginkgo(D, w, h, r):
    for _ in range(260):
        a, q = r.random() * 6.283, r.random() ** .55 * .43; x, y = w * (.5 + np.cos(a) * q), h * (.5 + np.sin(a) * q); th = r.random() * 6.283; s = w * .062 * (.7 + .6 * r.random()); k = .7 + .5 * r.random(); c = [(136, 148, 52), (112, 136, 48), (164, 158, 60)][r.integers(3)]
        P = [(x, y)] + [(x + np.cos(th + b) * s * (1 - .14 * (abs(b) < .1)), y + np.sin(th + b) * s * (1 - .14 * (abs(b) < .1))) for b in np.linspace(-1.05, 1.05, 11)]; D.polygon(P, fill=tuple(int(min(255, z * k)) for z in c) + (255,))
card(ginkgo, 384, 384, 'ginkgo')
def horsetail(D, w, h, r):
    for i in range(7):
        x = w * (.12 + .76 * i / 6) + r.normal(0, w * .02); H = h * (.6 + .36 * r.random()); lean = r.normal(0, .05); m = 11
        for j in range(m):
            t = j / m; px, py = x + lean * H * t, h - H * t
            for b in np.linspace(-1.35, 1.35, 8): leaflet(D, px, py, -np.pi / 2 + b, w * .1 * (1.05 - t), w * .0045, (84, 132, 66), r)
        D.line([(x, h), (x + lean * H, h - H)], fill=(98, 128, 66, 255), width=int(w * .016))
        for j in range(m): t = j / m; D.ellipse([x + lean * H * t - w * .011, h - H * t - w * .006, x + lean * H * t + w * .011, h - H * t + w * .006], fill=(52, 56, 34, 255))
card(horsetail, 384, 512, 'horsetail')
def bark(): 
    x = np.arange(256); h = np.abs(fbm(256, 1.8, 2, 80, 71)); st = np.sin((x[None] / 256 * 9 + fbm(256, 2.4, 1, 10, 72) * .22) * 2 * np.pi) * .4 - h * .4 + .1 * fbm(256, .8, 10, 100, 73); return st
b = bark(); save(mix((52, 42, 34), (118, 98, 78), np.clip(b * .6 + .6, 0, 1)), 'bark', 82)
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))})
