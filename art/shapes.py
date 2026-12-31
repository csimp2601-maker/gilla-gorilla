"""Solid modelling with distance functions: every plate is a formula, so edges, cuts and seams stay exact."""
import numpy as np
from scipy.spatial import ConvexHull

MAIN, TRIM, PALE, DARK, STEEL, RUBBER, GLOW, VISOR = range(8)

def smax(a, b, k):
    if k <= 0: return np.maximum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.maximum(a, b) + h * h * k * 0.25
def smin(a, b, k): return -smax(-a, -b, k)

# ---- flat outlines (negative inside), used to cut, raise or paint areas of a surface
def poly(u, v, pts):
    pts = np.asarray(pts, np.float32); d = np.full(u.shape, 1e9, np.float32); s = np.ones(u.shape, np.float32)
    for i in range(len(pts)):
        a, b = pts[i], pts[i - 1]; e = b - a; wu, wv = u - a[0], v - a[1]
        t = np.clip((wu * e[0] + wv * e[1]) / (e @ e), 0, 1); bu, bv = wu - e[0] * t, wv - e[1] * t
        d = np.minimum(d, bu * bu + bv * bv); c1, c2, c3 = v >= a[1], v < b[1], e[0] * wv > e[1] * wu
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)
def rect(u, v, cu, cv, hu, hv, r=0.0):
    a, b = np.abs(u - cu) - hu + r, np.abs(v - cv) - hv + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
def line(u, v, a, b, r=0.0):
    eu, ev = b[0] - a[0], b[1] - a[1]; t = np.clip(((u - a[0]) * eu + (v - a[1]) * ev) / (eu * eu + ev * ev), 0, 1)
    return np.hypot(u - a[0] - eu * t, v - a[1] - ev * t) - r
def path(u, v, pts, r=0.0):
    d = line(u, v, pts[0], pts[1])
    for a, b in zip(pts[1:], pts[2:]): d = np.minimum(d, line(u, v, a, b))
    return d - r
def octagon(cu, cv, w, h, c): return [(cu + x, cv + y) for x, y in [(-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c)]]

# ---- solids
_hulls = {}
def hull(P, pts, k=0.006):
    """Rounded convex block around a set of corners."""
    key = np.asarray(pts, float).round(5).tobytes()
    if key not in _hulls:
        eq = ConvexHull(np.asarray(pts, float), qhull_options='QJ Pp').equations; keep = []
        for e in eq:
            if not any(e[:3] @ f[:3] > 0.9994 for f in keep): keep.append(e)
        _hulls[key] = np.array(keep, np.float32)
    d = None
    for a, b, c, o in _hulls[key]:
        q = P[:, 0] * a + P[:, 1] * b + P[:, 2] * c + o
        d = q if d is None else smax(d, q, k)
    return d
def rows_y(rows):
    """Corners from slices going up: [y, half-width, front, back, corner cut, front width factor]"""
    out = []
    for y, w, f, b, c, *r in rows:
        g = w * (r[0] if r else 1); c = min(c, w * 0.9, (b - f) * 0.45, g * 0.9)
        for s in (1, -1): out += [(s * (w - c), y, b), (s * w, y, b - c), (s * g, y, f + c), (s * (g - c), y, f)]
    return out
def rows_z(rows):
    """Corners from slices going back: [z, half-width, bottom, top, corner cut, top width factor]"""
    out = []
    for z, w, lo, hi, c, *r in rows:
        g = w * (r[0] if r else 1); c = min(c, w * 0.9, (hi - lo) * 0.45, g * 0.9)
        for s in (1, -1): out += [(s * (w - c), lo, z), (s * w, lo + c, z), (s * g, hi - c, z), (s * (g - c), hi, z)]
    return out
def box(P, at, half, r=0.003, rot=None):
    q = P - np.asarray(at, np.float32)
    if rot is not None: q = q @ np.asarray(rot, np.float32)
    a = np.abs(q) - np.asarray(half, np.float32) + r
    return np.linalg.norm(np.maximum(a, 0), axis=1) + np.minimum(a.max(1), 0) - r
def spin(P, at, axis, outline, r=0.0012):
    """Turned part: outline is [(radius, along)] and is closed along the axis."""
    q = P - np.asarray(at, np.float32); ax = np.asarray(axis, np.float32); ax = ax / np.linalg.norm(ax); h = q @ ax
    rad = np.sqrt(np.maximum((q * q).sum(1) - h * h, 0))
    return poly(rad, h, [(-0.001, outline[0][1])] + list(outline) + [(-0.001, outline[-1][1])]) - r
def disc(P, at, axis, rad, half, c=0.002): return spin(P, at, axis, [(rad - c, -half), (rad, -half + c), (rad, half - c), (rad - c, half)], 0)
def rod(P, a, b, r, r2=None):
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32); e = b - a; q = P - a; t = np.clip(q @ e / (e @ e), 0, 1)
    return np.linalg.norm(q - t[:, None] * e, axis=1) - (r if r2 is None else r + (r2 - r) * t)
def ball(P, at, r): return np.linalg.norm(P - np.asarray(at, np.float32), axis=1) - r
def rx(a): c, s = np.cos(a), np.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]
def ry(a): c, s = np.cos(a), np.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]
def rz(a): c, s = np.cos(a), np.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]

class Solid:
    """A running solid at points p. `fine` adds the small details that only go into the textures."""
    def __init__(self, p, fine):
        self.p, self.fine = p, fine; n = len(p); self.d = np.full(n, 1.0, np.float32); self.m = np.zeros(n, np.uint8); self.dirt = np.zeros(n, np.float32)
        self.x, self.y, self.z = p.T; self.ax = np.abs(self.x); self.q = np.column_stack([self.ax, self.y, self.z]) # q = mirrored left/right
    def add(self, d, mat, k=0.0):
        self.m = np.where(d < self.d, mat, self.m); self.d = smin(self.d, d, k) if k else np.minimum(self.d, d); return self
    def cut(self, d, mat=None, k=0.002):
        if mat is not None: self.m = np.where(-d > self.d - 0.0004, mat, self.m)
        self.d = smax(self.d, -d, k); return self
    def inset(self, area, depth, mat=None, k=0.0015): # press an area in
        if mat is not None: self.m = np.where(area < 0, mat, self.m)
        self.d = smax(self.d, smin(self.d + depth, -area, 0), k); return self
    def raise_(self, area, h, mat=None, k=0.0025): # lift an area out as a plate
        c = smax(self.d - h, area, k)
        if mat is not None: self.m = np.where((c < self.d) & (area < 0.0006), mat, self.m)
        self.d = np.minimum(self.d, c); return self
    def paint(self, area, mat, only=None):
        ok = area < 0
        if only is not None: ok &= self.m == only
        self.m = np.where(ok, mat, self.m); return self
    def seam(self, f, w=0.0011, depth=0.0025): # panel gap
        if self.fine:
            a = np.abs(f) - w; near = np.abs(self.d) < 0.006; self.dirt = np.where(near, np.maximum(self.dirt, np.clip(1 - np.maximum(a, 0) / 0.0016, 0, 1)), self.dirt)
            self.inset(a, depth, k=0.0012)
        return self
    def bolt(self, u, v, at, side, r=0.0042):
        if self.fine:
            c = np.hypot(u - at[0], v - at[1]); a = np.maximum(c - r, side); self.inset(a, 0.0022, STEEL, 0.0008)
            self.inset(np.maximum(rect(u, v, *at, r * 0.62, r * 0.2), side), 0.0036, DARK, 0.0005)
        return self
    def slots(self, u, v, segs, r, side, depth=0.008, mat=DARK):
        for a, b in segs: self.inset(np.maximum(line(u, v, a, b, r), side), depth if self.fine else depth * 0.6, mat, 0.0015)
        return self
