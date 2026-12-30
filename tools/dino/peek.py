"""A quick look at the models without a browser: python3 tools/dino/peek.py out.png rex trike ..."""
import sys, json, struct, numpy as np, os
from PIL import Image, ImageDraw
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models')
def load(n, lod=0):
    b = open(f'{D}/{n}.glb', 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + jl]); o = 28 + jl
    def acc(i): a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5123: 'u2', 5121: 'u1', 5120: 'i1', 5125: 'u4'}[a['componentType']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; s = v.get('byteStride'); r = b[o + v['byteOffset']:o + v['byteOffset'] + v['byteLength']]; return np.frombuffer(r, 'i1').reshape(-1, s)[:, :c] if s else np.frombuffer(r, '<' + t).reshape(-1, c)
    p = g['meshes'][lod]['primitives'][0]; return acc(p['attributes']['POSITION']), acc(p['indices']).reshape(-1, 3), acc(p['attributes']['COLOR_0']) / 255, acc(p['attributes']['TEXCOORD_0']) / 65535
def draw(n, w, h, az=35, lod=0):
    v, f, c, u = load(n, lod); a = np.radians(az); R = np.array([[np.sin(a), 0, -np.cos(a)], [0, 1, 0], [np.cos(a), 0, np.sin(a)]]); q = (v - (v.max(0) + v.min(0)) / 2) @ R.T; e = np.radians(12); q = q @ np.array([[1, 0, 0], [0, np.cos(e), -np.sin(e)], [0, np.sin(e), np.cos(e)]]).T; s = min(w * .94 / np.ptp(q[:, 0]), h * .9 / np.ptp(q[:, 1])); s2 = 2
    x = (q[:, 0] * s + w / 2) * s2; y = (h / 2 - q[:, 1] * s) * s2; T = q[f]; nn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); L = np.array([.45, .75, .5]); L /= np.linalg.norm(L); lit = np.clip(np.abs(nn @ L), 0, 1) * .75 + .25; ids = np.round(u[f[:, 0], 0] * 8).astype(int); back = c[f].mean(1)
    pal = {0: (150, 128, 92), 1: (90, 80, 68), 2: (240, 235, 215), 3: (255, 190, 30), 4: (190, 80, 80), 5: (70, 110, 150)}; im = Image.new('RGB', (w * s2, h * s2), (52, 60, 66)); d = ImageDraw.Draw(im)
    for i in np.argsort(T[:, :, 2].mean(1)):
        k = lit[i] * (.45 + .55 * back[i, 1]); b = np.array(pal.get(ids[i], (150, 150, 150)), float); 
        if ids[i] == 0: b = b * (1 - .5 * back[i, 3]) + np.array((200, 80, 40)) * .5 * back[i, 3]; b = b * (.75 + .4 * (1 - back[i, 0]))
        d.polygon([(x[j], y[j]) for j in f[i]], fill=tuple(int(min(255, z * k)) for z in b))
    im = im.resize((w, h), Image.LANCZOS); ImageDraw.Draw(im).text((8, 6), f'{n} {len(f)}', fill=(255, 255, 255)); return im
if __name__ == '__main__':
    out, *names = sys.argv[1:]; az, lod = 35, 0; names = [n for n in names if not (n.startswith('az=') and (globals().__setitem__('az', float(n[3:])) or True)) and not (n.startswith('lod=') and (globals().__setitem__('lod', int(n[4:])) or True))]; az = globals().get('az', 35); cols = min(3, len(names)); rows = -(-len(names) // cols); W, H = 520, 340; S = Image.new('RGB', (W * cols, H * rows))
    for i, n in enumerate(names): S.paste(draw(n, W, H, az, lod), ((i % cols) * W, i // cols * H))
    S.save(out)
