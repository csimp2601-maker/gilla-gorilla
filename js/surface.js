// Shape and surface toolkit shared by the station and the robots.
// Everything is collected into one Builder, so a whole map or limb is drawn in a single call.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// A normal lit material where every vertex also carries its own shininess and its own light.
export function surface(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 bake;attribute vec2 rm;varying vec3 vBake;varying vec2 vRM;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake=bake;vRM=rm;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBake;varying vec2 vRM;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vBake;');
  };
  return m;
}

export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.b = []; this.r = []; this.i = []; this.M = new THREE.Matrix4(); this.N = new THREE.Matrix3(); this.v = V(); this.style({}); }
  at(pos, q = new THREE.Quaternion()) { this.M.compose(pos, q, V(1, 1, 1)); this.N.getNormalMatrix(this.M); return this; }
  style({ color = '#fff', rough = 0.6, metal = 0.1, glow = 0 }) { const c = new THREE.Color(color); this.s = { c, rough, metal, e: c.clone().multiplyScalar(glow), lit: glow === 0 }; return this; }
  vert(x, y, z, nx, ny, nz, u = 0, w = 0, k = 1) {
    const { s, v } = this; v.set(x, y, z).applyMatrix4(this.M); this.p.push(v.x, v.y, v.z);
    v.set(nx, ny, nz).applyMatrix3(this.N).normalize(); this.n.push(v.x, v.y, v.z);
    const g = s.lit ? k : 0.02; this.c.push(s.c.r * g, s.c.g * g, s.c.b * g); this.u.push(u, w); this.b.push(s.e.r, s.e.g, s.e.b); this.r.push(s.rough, s.metal);
    return this.p.length / 3 - 1;
  }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }

  // Box with worn, bevelled edges, cut finely enough to hold baked light. Texture repeats every 4 m.
  box([hx, hy, hz], bevel = 0.04, step = 1) {
    const h = [hx, hy, hz], bv = Math.min(bevel, hx * 0.45, hy * 0.45, hz * 0.45);
    const cuts = h.map((s) => { const inner = s - bv, n = Math.max(1, Math.ceil((2 * inner) / step)), a = [-s]; for (let i = 0; i <= n; i++) a.push(-inner + (2 * inner * i) / n); a.push(s); return a; });
    for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) {
      const ua = (ax + 1) % 3, va = (ax + 2) % 3, U = cuts[ua], W = cuts[va], id = [];
      for (let j = 0; j < W.length; j++) for (let i = 0; i < U.length; i++) {
        const p = [0, 0, 0], n = [0, 0, 0], eu = i === 0 ? -1 : i === U.length - 1 ? 1 : 0, ew = j === 0 ? -1 : j === W.length - 1 ? 1 : 0, edge = eu || ew;
        n[ax] = sg; n[ua] = eu; n[va] = ew; const l = Math.hypot(...n);
        p[ax] = sg * (h[ax] - bv + (edge ? bv / l : bv)); p[ua] = eu ? eu * (h[ua] - bv + bv / l) : U[i]; p[va] = ew ? ew * (h[va] - bv + bv / l) : W[j];
        const [tu, tv] = ax === 1 ? [p[0], p[2]] : ax === 0 ? [p[2], p[1]] : [p[0], p[1]];
        id.push(this.vert(...p, n[0] / l, n[1] / l, n[2] / l, tu / 4, tv / 4, edge ? 1.35 : 1));
      }
      for (let j = 0; j < W.length - 1; j++) for (let i = 0; i < U.length - 1; i++) { const a = j * U.length + i, q = [id[a], id[a + 1], id[a + 1 + U.length], id[a + U.length]]; sg > 0 ? this.quad(...q) : this.quad(...q.reverse()); }
    }
    return this;
  }
  // Spin a [radius, height] outline around the upright axis. Few sides = faceted.
  spin(line, sides = 24, step = 1) {
    const flat = sides <= 10;
    for (let k = 0; k < line.length - 1; k++) {
      const [r0, y0] = line[k], [r1, y1] = line[k + 1], len = Math.hypot(r1 - r0, y1 - y0); if (len < 1e-5) continue;
      const nr = (y1 - y0) / len, ny = -(r1 - r0) / len, cut = Math.max(1, Math.ceil(len / step)), wrap = Math.max(1, Math.round((Math.max(r0, r1) * 6.283) / 4)), cap = Math.abs(nr) < 0.3;
      for (let j = 0; j < sides; j++) {
        const id = [];
        for (let m = 0; m <= cut; m++) for (const e of [0, 1]) {
          const t = m / cut, r = r0 + (r1 - r0) * t, y = y0 + (y1 - y0) * t, off = flat ? 0.5 : 0, a = ((j + e + off) / sides) * Math.PI * 2, na = flat ? ((j + 1) / sides) * Math.PI * 2 : a;
          id.push(this.vert(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(na) * nr, ny, Math.sin(na) * nr, cap ? (Math.cos(a) * r) / 4 : ((j + e) / sides) * wrap, cap ? (Math.sin(a) * r) / 4 : y / 4));
        }
        for (let m = 0; m < cut; m++) this.quad(id[m * 2], id[m * 2 + 2], id[m * 2 + 3], id[m * 2 + 1]);
      }
    }
    return this;
  }
  // Armour plate: a stack of cut-corner rectangles, each [height, half-width, half-depth, corner cut, shift back, front width]
  hull(rows) {
    const ring = ([y, w, d, c = 0.01, z = 0, f = 1]) => { const k = Math.min(c, w * 0.9, d * 0.9), g = w * f; return [[w - k, d], [w, d - k], [g, -d + k], [g - k, -d], [-g + k, -d], [-g, -d + k], [-w, d - k], [-w + k, d]].map(([x, q]) => [x, y, q + z]); };
    const face = (pts) => { const a = V(...pts[0]), n = V(...pts[1]).sub(a).cross(V(...pts[2]).sub(a)); if (n.lengthSq() < 1e-14) n.copy(V(...pts[2]).sub(a).cross(V(...pts[3] || pts[1]).sub(a))); n.normalize(); return pts.map((p) => this.vert(...p, n.x, n.y, n.z)); };
    const R = rows.map(ring);
    for (let k = 0; k < R.length - 1; k++) for (let j = 0; j < 8; j++) { const m = (j + 1) % 8; this.quad(...face([R[k][j], R[k][m], R[k + 1][m], R[k + 1][j]])); }
    for (const [r, up] of [[R[0], false], [R[R.length - 1], true]]) { const id = face(up ? r : [...r].reverse()); for (let j = 1; j < 7; j++) this.i.push(id[0], id[j], id[j + 1]); }
    return this;
  }
  // Darken corners and add spill from nearby lights: [{p, c, r}]
  light(world, lights) {
    const { p, n, c, b } = this, a = V(), q = V(), reach = [0.2, 0.6, 1.5], amt = [0.3, 0.32, 0.3];
    for (let i = 0; i < p.length; i += 3) {
      if (b[i] + b[i + 1] + b[i + 2] > 0) continue;
      a.set(p[i], p[i + 1], p[i + 2]); let ao = 1;
      for (let k = 0; k < 3; k++) { q.set(a.x + n[i] * reach[k], a.y + n[i + 1] * reach[k], a.z + n[i + 2] * reach[k]); ao -= amt[k] * Math.min(1, Math.max(0, 1 - world.nearest(q).d / reach[k])); }
      let R = 0, G = 0, B = 0;
      for (const l of lights) {
        const x = l.p.x - a.x, y = l.p.y - a.y, z = l.p.z - a.z, d2 = x * x + y * y + z * z; if (d2 > l.r * l.r) continue;
        const d = Math.sqrt(d2) + 1e-4, f = Math.max(0, (x * n[i] + y * n[i + 1] + z * n[i + 2]) / d * 0.75 + 0.25) * (1 - d / l.r) ** 2 / (0.35 + d2 * 0.5);
        R += l.c.r * f; G += l.c.g * f; B += l.c.b * f;
      }
      b[i] = R * c[i]; b[i + 1] = G * c[i + 1]; b[i + 2] = B * c[i + 2]; c[i] *= ao; c[i + 1] *= ao; c[i + 2] *= ao;
    }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (name, arr, size) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(arr), size));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('uv', this.u, 2); f('bake', this.b, 3); f('rm', this.r, 2);
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); return g;
  }
}

// Paint a tiling hull texture and work out matching bumps from the grooves.
export function panels(kind) {
  const S = 1024, make = () => { const c = Object.assign(document.createElement('canvas'), { width: S, height: S }); return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const [cc, x] = make(), [hc, h] = make(); let seed = kind.length * 97 + 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.fillStyle = '#f0f0f0'; x.fillRect(0, 0, S, S); h.fillStyle = '#fff'; h.fillRect(0, 0, S, S);
  const groove = (a, b, w, d, t = 5) => { for (const [k, s, o] of [[x, '#4b4f58', 1], [h, '#000', 1]]) { k.strokeStyle = s; k.globalAlpha = o; k.lineWidth = t; k.strokeRect(a, b, w, d); k.globalAlpha = 1; } };
  if (kind === 'grid') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `rgb(${[0, 0, 0].map(() => 236 + rnd() * 12 | 0)})`; x.fillRect(i * 256, j * 256, 256, 256); groove(i * 256, j * 256, 256, 256, 7); x.fillStyle = '#5a5e68'; for (const [u, v] of [[128, 128], [40, 40], [216, 216]]) { x.beginPath(); x.arc(i * 256 + u, j * 256 + v, 6, 0, 7); x.fill(); } }
  } else {
    const split = (a, b, w, d, n) => {
      if (n > 0 && (w > 260 || d > 260)) { const f = [0.5, 0.375, 0.625][rnd() * 3 | 0]; if (w > d * (0.7 + rnd() * 0.6)) { split(a, b, w * f, d, n - 1); split(a + w * f, b, w * (1 - f), d, n - 1); } else { split(a, b, w, d * f, n - 1); split(a, b + d * f, w, d * (1 - f), n - 1); } return; }
      const v = 212 + rnd() * 36 | 0; x.fillStyle = `rgb(${v},${v},${v + 3})`; x.fillRect(a, b, w, d); groove(a, b, w, d);
      if (rnd() < 0.45 && w > 150 && d > 150) { const m = 26; x.globalAlpha = 0.6; x.strokeStyle = '#7b808b'; x.lineWidth = 3; x.strokeRect(a + m, b + m, w - 2 * m, d - 2 * m); x.globalAlpha = 1; h.strokeStyle = '#777'; h.lineWidth = 4; h.strokeRect(a + m, b + m, w - 2 * m, d - 2 * m); }
      if (rnd() < 0.3 && w > 150 && d > 110) for (let k = 0; k < 5; k++) { x.fillStyle = '#4d515b'; h.fillStyle = '#222'; for (const g of [x, h]) g.fillRect(a + 44 + k * 17, b + d - 66, 8, 34); }
      x.fillStyle = '#6d717c'; h.fillStyle = '#888'; for (const [u, q] of [[14, 14], [w - 14, 14], [14, d - 14], [w - 14, d - 14]]) for (const g of [x, h]) { g.beginPath(); g.arc(a + u, b + q, 4, 0, 7); g.fill(); }
    };
    split(0, 0, S, S, 5);
    for (let i = 0; i < 260; i++) { x.globalAlpha = 0.05 + rnd() * 0.06; x.fillStyle = rnd() < 0.6 ? '#000' : '#fff'; x.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 90, 1 + rnd() * 3); } x.globalAlpha = 1;
  }
  const src = h.getImageData(0, 0, S, S).data, out = h.createImageData(S, S), H = (i, j) => src[(((j + S) % S) * S + ((i + S) % S)) * 4];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const dx = (H(i - 1, j) - H(i + 1, j)) / 255, dy = (H(i, j + 1) - H(i, j - 1)) / 255, l = Math.hypot(dx, dy, 1), k = (j * S + i) * 4; out.data[k] = (dx / l * 0.5 + 0.5) * 255; out.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[k + 3] = 255; }
  h.putImageData(out, 0, 0);
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: tex(cc, true), normalMap: tex(hc), normalScale: new THREE.Vector2(0.8, 0.8) };
}

// Text or artwork drawn on a flat card
export function card(w, h, px, draw) {
  const c = Object.assign(document.createElement('canvas'), { width: px, height: Math.round((px * h) / w) }); draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
