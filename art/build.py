"""Turns parts.py into models/robot.bin (mesh) and three textures. Run: python art/build.py [texture size] [samples across a pixel]
Needs Python 3.13 with: pip install bpy numpy scipy scikit-image xatlas pillow"""
import sys, os, json, time, numpy as np
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import *; from parts import PARTS, PATCHES
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models'); F = np.float32

def solid(name, P, fine, chunk=1 << 16):
    d, m, g = [], [], []
    for i in range(0, len(P), chunk): s = Solid(P[i:i + chunk].astype(F), fine); PARTS[name][0](s); d.append(s.d); m.append(s.m); g.append(s.dirt)
    return np.concatenate(d).astype(F), np.concatenate(m), np.concatenate(g)
def grad(name, P, fine, e=0.0006):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], F); n = sum(o * solid(name, P + o * e, fine)[0][:, None] for o in k); return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

def mesh(name):
    import bpy; from skimage.measure import marching_cubes
    _, lo, hi, h, tris, _ = PARTS[name]; lo, hi = np.array(lo, F), np.array(hi, F); N = 12; n = np.ceil((hi - lo) / (h * N)).astype(int)
    grid = lambda a, b: np.stack(np.meshgrid(*[np.arange(k) for k in a], indexing='ij'), -1).reshape(-1, 3) * b
    blocks = grid(n, 1); c = lo + (blocks + 0.5) * N * h; dc = solid(name, c, False)[0]; vol = np.repeat(np.repeat(np.repeat(dc.reshape(n), N, 0), N, 1), N, 2)
    near = blocks[np.abs(dc) < N * h * 1.25]; off = grid((N, N, N), 1); idx = (near[:, None] * N + off[None]).reshape(-1, 3); vol[tuple(idx.T)] = solid(name, lo + (idx + 0.5) * h, False)[0]
    v, f, *_ = marching_cubes(vol, 0.0); v = lo + (v + 0.5) * h; f = f[:, ::-1]
    if np.einsum('ij,ij->', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])) < 0: f = f[:, ::-1]
    # drop anything sealed inside
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, lab = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (len(v), len(v)))); vol6 = np.einsum('ij,ij->i', v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])); size = np.bincount(lab[f[:, 0]], vol6); f = f[size[lab[f[:, 0]]] > 1e-8]
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f.tolist()); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris / len(f)); md.use_collapse_triangulate = True
    m2 = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.array([w.co[:] for w in m2.vertices], F); m2.calc_loop_triangles(); T = np.array([t.vertices[:] for t in m2.loop_triangles], np.uint32)
    for _ in range(3): V = V - solid(name, V, False)[0][:, None].clip(-0.002, 0.002) * grad(name, V, False) # settle back onto the true surface
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-10]; fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    nn = np.zeros_like(V)
    for k in range(3): np.add.at(nn, T[:, k], fn)
    nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12
    return name, V, T, nn, len(f)

def patch(a):
    key, (part, c, w, h, d) = a; nu, nv = 16, 10; d = np.array(d, F); up = np.array([0, 1, 0], F); r = np.cross(d, up); u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv)); u, v = u.ravel(), v.ravel()
    P = (np.array(c, F) + r * ((u - 0.5) * w)[:, None] + up * ((0.5 - v) * h)[:, None]).astype(F)
    for _ in range(90): P = P + d * (solid(part, P, False)[0] * 0.8)[:, None]
    P = P - d * 0.0011; n = -np.tile(d, (len(P), 1)) if key != 'face' else grad(part, P, False); T = []
    for j in range(nv - 1):
        for i in range(nu - 1): a = j * nu + i; T += [[a, a + nu, a + 1], [a + 1, a + nu, a + nu + 1]]
    T = np.array(T, np.uint32); fn = np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]])
    return key, part, P, n, np.column_stack([u, v]).astype(F), T if fn @ d < 0 else T[:, ::-1]

def bake(a):
    name, P, N, Tn, Bn = a; P0 = P + N * 0.0035; t = np.zeros(len(P), F)
    for _ in range(14): t = np.minimum(t + solid(name, P0 - N * t[:, None], True)[0] * 0.85, 0.012)
    Q = P0 - N * t[:, None]; d, m, dirt = solid(name, Q, True); n = grad(name, Q, True, 0.00045); bad = (np.abs(d) > 0.002) | ((n * N).sum(1) < -0.2); n[bad] = N[bad]
    # soft contact shadows from the shape itself
    up = np.where(np.abs(n[:, 1:2]) < 0.9, np.array([[0, 1, 0]], F), np.array([[1, 0, 0]], F)); a1 = np.cross(up, n); a1 /= np.linalg.norm(a1, axis=1, keepdims=True); a2 = np.cross(n, a1); ao = np.zeros(len(Q), F); W = 0
    for dist, w in ((0.005, 0.8), (0.014, 1.0), (0.036, 1.1), (0.08, 0.8)):
        for j in range(5):
            dr = n if j == 0 else n * 0.62 + 0.78 * (a1 * np.cos(j * np.pi / 2 + dist * 40) + a2 * np.sin(j * np.pi / 2 + dist * 40)); e = dist * (1 if j == 0 else 0.62)
            ao += w * np.clip(1 - solid(name, Q + n * 0.0006 + dr * dist, False if dist > 0.02 else True)[0] / e, 0, 1); W += w
    ao = np.clip(1 - 1.25 * ao / W, 0.04, 1)
    cv = 0; r = 0.0032
    for j in range(4): cv = cv + solid(name, Q + (a1 * np.cos(j * np.pi / 2 + 0.4) + a2 * np.sin(j * np.pi / 2 + 0.4)) * r, True)[0]
    cv = cv / 4 / r
    tn = np.stack([Tn, Bn, N], 2); s = np.linalg.solve(tn + np.eye(3, dtype=F) * 1e-6, n[:, :, None])[:, :, 0]; s /= np.linalg.norm(s, axis=1, keepdims=True); s[:, 2] = np.maximum(s[:, 2], 0.12)
    return s.astype(F), m, dirt, ao, cv.astype(F), Q

def noise(P, f, seed=0):
    def h(i): v = np.sin(i @ np.array([127.1, 311.7, 74.7]) + seed) * 43758.5453; return v - np.floor(v)
    q = P.astype(np.float64) * f; i = np.floor(q); u = q - i; u = u * u * (3 - 2 * u); o = 0
    for a in range(8): c = np.array([a & 1, a >> 1 & 1, a >> 2]); o = o + h(i + c) * np.prod(np.where(c, u, 1 - u), axis=1)
    return o.astype(F)

if __name__ == '__main__':
    import xatlas; from PIL import Image; from scipy.ndimage import distance_transform_edt
    size = int(sys.argv[1]) if len(sys.argv) > 1 else 2048; SS = int(sys.argv[2]) if len(sys.argv) > 2 else 2; R = size * SS; t0 = time.time(); os.makedirs(OUT, exist_ok=True); say = lambda *a: print(f'{time.time() - t0:5.1f}s', *a, flush=True)
    with Pool(4) as pool:
        ms = {m[0]: m for m in pool.imap_unordered(mesh, sorted(PARTS, key=lambda k: -PARTS[k][4]))}; pats = pool.map(patch, list(PATCHES.items())); say('meshes', {k: f'{len(ms[k][2])}/{ms[k][4]}' for k in PARTS})
        at = xatlas.Atlas()
        for k in PARTS: _, V, T, nn, _ = ms[k]; at.add_mesh(V * PARTS[k][5], T, nn)
        co = xatlas.ChartOptions(); co.max_cost = 3.0; co.normal_deviation_weight = 1.6; po = xatlas.PackOptions(); po.resolution = size; po.padding = 4; po.bruteForce = False; po.create_image = False
        at.generate(co, po); AW, AH = at.width, at.height; sc = 1.0 / max(AW, AH); say('atlas', AW, AH, 'pages', at.atlas_count, 'used', round(float(at.utilization), 2) if at.atlas_count else 0)
        geo = {}; jobs = []; tex = []
        for i, k in enumerate(PARTS):
            vm, T, uv = at[i]; _, V, _, nn, _ = ms[k]; P, N = V[vm], nn[vm]; UV = (uv * sc).astype(F) if uv.max() > 1.001 else (uv * np.array([AW, AH]) * sc).astype(F); geo[k] = (P, N, UV, T.astype(np.uint32)); px = UV * R
            I, Ps, Ns, Ts, Bs = [], [], [], [], []
            for t in T:
                a, b, c = px[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - 0.5).astype(int).clip(0); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + 0.5).astype(int).clip(0, R - 1)
                X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); X, Y = X.ravel(), Y.ravel(); den = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
                if abs(den) < 1e-6: continue
                u = ((X + 0.5 - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y + 0.5 - a[1])) / den; w = ((b[0] - a[0]) * (Y + 0.5 - a[1]) - (X + 0.5 - a[0]) * (b[1] - a[1])) / den; e = 0.02; ok = (u >= -e) & (w >= -e) & (u + w <= 1 + e)
                if not ok.any(): continue
                u, w = u[ok], w[ok]; B = np.column_stack([1 - u - w, u, w]).astype(F); n = B @ N[t]; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; q0, q1 = P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]; s0, s1 = UV[t[1]] - UV[t[0]], UV[t[2]] - UV[t[0]]; c1, c0 = np.cross(q1, n), np.cross(n, q0); Tt, Bt = c1 * s0[0] + c0 * s1[0], c1 * s0[1] + c0 * s1[1]; l = np.sqrt(np.maximum((Tt ** 2).sum(1), (Bt ** 2).sum(1)))[:, None] + 1e-20
                I.append(Y[ok] * R + X[ok]); Ps.append(B @ P[t]); Ns.append(n); Ts.append(Tt / l); Bs.append(Bt / l)
            I = np.concatenate(I); I, first = np.unique(I, return_index=True); arr = [np.concatenate(q)[first].astype(F) for q in (Ps, Ns, Ts, Bs)]
            for j in range(0, len(I), 60000): jobs.append((k, *[q[j:j + 60000] for q in arr])); tex.append(I[j:j + 60000])
        say('texels', sum(map(len, tex)), 'jobs', len(jobs)); res = pool.map(bake, jobs, chunksize=1); say('baked')
    I = np.concatenate(tex); nrm, m, dirt, ao, cv, Q = [np.concatenate([r[i] for r in res]) for i in range(6)]
    g1, g2, g3 = noise(Q, 26), noise(Q, 95, 3), noise(Q, 420, 9); glow, vis = m == GLOW, m == VISOR; paint = m <= PALE
    # paint worn through on sharp edges, grime in the corners, faint cloudy fading
    edge = np.clip((cv - 0.13) * 4, 0, 1); chip = np.clip((edge * (0.30 + 0.75 * g2) + 0.30 * g3 - 0.86) * 5, 0, 1) * paint * np.clip((g1 - 0.52) * 9, 0, 1)
    dirty = np.clip((1 - ao) * 0.85 * (0.6 + 0.7 * g1), 0, 1); lum = np.ones(len(I), F); rough = np.zeros(len(I), F); metal = np.zeros(len(I), F)
    for k, (l, r, mt) in {MAIN: (1, .30, .10), TRIM: (1, .34, .10), PALE: (1, .36, .04), DARK: (.050, .42, .60), STEEL: (.36, .30, .90), RUBBER: (.022, .72, .0), GLOW: (1, .4, 0), VISOR: (.006, .05, .2)}.items(): q = m == k; lum[q], rough[q], metal[q] = l, r, mt
    lum = np.where(vis | glow, lum, lum * (0.93 + 0.14 * g1) * (1 + 0.12 * edge * (1 - chip)) * (1 - 0.35 * dirty) * (1 - 0.72 * dirt)); lum = np.where(chip > 0, lum * (1 - chip) + chip * 0.30, lum)
    rough = np.where(vis | glow, rough, np.clip(rough + 0.16 * (g2 - 0.45) + 0.05 * (g3 - 0.5) + 0.28 * dirty + 0.3 * dirt - 0.05 * edge, 0.12, 0.95)); metal = metal * (1 - chip) + 0.75 * chip
    mask = np.zeros((len(I), 3), F)
    for k in (MAIN, TRIM, PALE): mask[m == k, k] = 1
    mask *= (1 - chip)[:, None]; mask[glow] = 1; ao = np.clip(ao * (1 - 0.6 * dirt), 0, 1); ao[glow] = 1
    maps = {'normal': np.column_stack([nrm[:, 0] * 0.5 + 0.5, nrm[:, 1] * 0.5 + 0.5, ao]), 'mask': mask, 'surface': np.column_stack([np.sqrt(np.clip(lum / 1.3, 0, 1)), rough, metal])}
    full = np.zeros(R * R, bool); full[I] = True; near = distance_transform_edt(~full.reshape(R, R), return_distances=False, return_indices=True); rng = np.random.default_rng(1)
    for k, v in maps.items():
        im = np.zeros((R * R, 3), F); im[I] = v; im = im.reshape(R, R, 3)[near[0], near[1]]
        if SS > 1: im = im.reshape(size, SS, size, SS, 3).mean((1, 3))
        Image.fromarray((im * 255 + 0.5).clip(0, 255).astype(np.uint8)).save(f'{OUT}/robot-{k}.webp', lossless=k != 'surface', quality=93 if k == 'surface' else 80, method=4)
    # one file: a small index, then packed numbers
    head_, blob = {}, b''
    def put(a):
        global blob; a = np.ascontiguousarray(a); blob += b'\0' * (-len(blob) % 4); o = len(blob); blob += a.tobytes(); return o
    def store(P, N, UV, T): lo, hi = P.min(0), P.max(0); span = float((hi - lo).max()); return {'n': len(P), 't': T.size, 'lo': lo.tolist(), 'span': span, 'p': put(((P - lo) / span * 65535).round().astype(np.uint16)), 'q': put((N * 127).round().astype(np.int8)), 'u': put((UV * 65535).round().clip(0, 65535).astype(np.uint16)), 'i': put(T.astype(np.uint16).ravel())}
    head_ = {'parts': {k: store(*g) for k, g in geo.items()}, 'patches': {k: {'on': part, **store(P, n, uv, T)} for k, part, P, n, uv, T in pats}}
    j = json.dumps(head_).encode(); j += b' ' * (-len(j) % 4); open(f'{OUT}/robot.bin', 'wb').write(np.uint32(len(j)).tobytes() + j + blob); say('saved', {f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in sorted(os.listdir(OUT))}, 'KB')
