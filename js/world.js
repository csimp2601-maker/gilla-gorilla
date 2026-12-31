// The solid world, and the original island map. Every solid thing is a simple shape (box, cone or ball) that is used
// both to draw it and to work out what your hands hit, so the two always match.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const SEA = -3, SHORE = 32;

const COLORS = {
  bark: ['#7d4152', '#8b4a58', '#6d3749'], plank: ['#d98a5b', '#c97a50', '#e39b68'],
  rock: ['#b49bb4', '#a58ba9', '#c3abbd'], cliff: ['#c98f86', '#b97e7c', '#d6a08f'],
  coral: ['#ee5d45', '#e24e3f', '#f57250'], amber: ['#f7a93b', '#ee972f', '#fdbd55'],
  jade: ['#2c9d7c', '#238c70', '#3bb08a'], shelf: ['#ffd9a0', '#ffcb8a', '#ffe3b5'],
};
const SOUND = { bark: 'wood', plank: 'wood', shelf: 'wood', rock: 'rock', cliff: 'rock', coral: 'leaf', amber: 'leaf', jade: 'leaf', ground: 'grass' };

// open the game with #island at the end of the address to play here
export const island = {
  spawn: { at: V(0, 1.2, 22), yaw: 0 }, floor: SEA, layout: (w) => layout(w), scenery: (...a) => buildScenery(...a),
  menu: (t, wide, cam) => { const a = 1.05 + Math.sin(t * 0.07) * 0.3; cam.position.set(Math.cos(a) * 36, 8, Math.sin(a) * 36); cam.lookAt(wide ? -6 : 0, wide ? 7 : 2, 0); },
};

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export class World {
  constructor(build = layout) { this.prims = []; this._l = V(0, 0, 0); this._n = V(0, 0, 0); this._near = { d: 0, prim: null }; build(this); }
  add(type, mat, pos, dims, rot) {
    const q = rot instanceof THREE.Quaternion ? rot : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0])));
    const R = type === 'ball' ? dims[0] : type === 'box' ? Math.hypot(...dims) : Math.hypot(Math.max(dims[0], dims[1]), dims[2]);
    const p = { type, mat, sound: SOUND[mat], pos, dims, q, inv: q.clone().invert(), turned: Math.abs(q.w) < 0.999999, R };
    this.prims.push(p); return p;
  }
  // w,h,d are full sizes; y is the bottom
  box(mat, x, y, z, w, h, d, rot) { return this.add('box', mat, V(x, y + h / 2, z), [w / 2, h / 2, d / 2], rot); }
  // upright cone or cylinder; y is the bottom
  cone(mat, x, y, z, rb, rt, h) { return this.add('cone', mat, V(x, y + h / 2, z), [rb, rt, h / 2]); }
  ball(mat, x, y, z, r) { return this.add('ball', mat, V(x, y, z), [r]); }
  // tapered log from a to b
  log(mat, a, b, ra, rb) {
    const d = b.clone().sub(a), L = d.length();
    return this.add('cone', mat, a.clone().add(b).multiplyScalar(0.5), [ra, rb, L / 2], new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(L)));
  }
  // flat walkway from a to b
  bridge(mat, a, b, w, t) {
    const d = b.clone().sub(a), L = d.length(), flat = Math.hypot(d.x, d.z);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(d.y, flat), Math.atan2(d.x, d.z), 0, 'YXZ'));
    return this.add('box', mat, a.clone().add(b).multiplyScalar(0.5), [w / 2, t / 2, L / 2], q);
  }

  // signed distance from p to one shape
  dist(p, s) {
    const l = this._l.copy(p).sub(s.pos); if (s.turned) l.applyQuaternion(s.inv);
    const [a, b, c] = s.dims;
    if (s.type === 'ball') return l.length() - a;
    if (s.type === 'box') {
      const x = Math.abs(l.x) - a, y = Math.abs(l.y) - b, z = Math.abs(l.z) - c;
      return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0);
    }
    const qx = Math.hypot(l.x, l.z), qy = l.y, kx = b - a, ky = 2 * c;
    const ax = qx - Math.min(qx, qy < 0 ? a : b), ay = Math.abs(qy) - c;
    const t = Math.min(1, Math.max(0, ((b - qx) * kx + (c - qy) * ky) / (kx * kx + ky * ky)));
    const bx = qx - b + kx * t, by = qy - c + ky * t;
    return (bx < 0 && ay < 0 ? -1 : 1) * Math.sqrt(Math.min(ax * ax + ay * ay, bx * bx + by * by));
  }
  nearest(p) {
    let d = Infinity, prim = null;
    for (const s of this.prims) {
      const dx = p.x - s.pos.x, dy = p.y - s.pos.y, dz = p.z - s.pos.z, reach = d + s.R;
      if (reach > 0 && dx * dx + dy * dy + dz * dz > reach * reach) continue;
      const e = this.dist(p, s); if (e < d) { d = e; prim = s; }
    }
    this._near.d = d; this._near.prim = prim; return this._near;
  }
  normal(p, s) {
    const e = 0.001, q = this._n, o = V(0, 0, 0);
    for (const [x, y, z] of [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]]) {
      const d = this.dist(q.set(p.x + x * e, p.y + y * e, p.z + z * e), s);
      o.x += x * d; o.y += y * d; o.z += z * d;
    }
    return o.lengthSq() ? o.normalize() : o.set(0, 1, 0);
  }
}

function tree(w, x, z, h, r, leaf, lean = 0) {
  const top = V(x + lean, h, z + lean * 0.4);
  w.log('bark', V(x, -0.3, z), top, r, r * 0.6);
  w.ball(leaf, top.x, h + 0.7, top.z, 1.7);
  w.ball(leaf, top.x + 1.1, h, top.z + 0.5, 1.15);
  w.ball(leaf, top.x - 0.9, h + 0.1, top.z - 0.8, 1.25);
  // two stubby branches to swing from
  [[0.45, x * 3 + z], [0.68, x + z * 2 + 2]].forEach(([f, a]) => {
    const b = V(x, -0.3, z).lerp(top, f);
    w.log('bark', b, b.clone().add(V(Math.cos(a) * 1.5, 0.45, Math.sin(a) * 1.5)), 0.15, 0.09);
  });
}

function layout(w) {
  w.add('cone', 'ground', V(0, -4, 0), [SHORE + 3, SHORE, 4]);

  // The great tree: shelves spiral up to a deck, more shelves up to the crown
  const tx = 0, tz = -4;
  w.cone('bark', tx, -0.5, tz, 2.5, 1.35, 16);
  for (let i = 0; i < 9; i++) {
    const a = 1.6 + i * 0.75, r = 2.75 - i * 0.07;
    w.cone('shelf', tx + Math.cos(a) * r, 0.75 + i * 0.95, tz + Math.sin(a) * r, 0.55, 0.95, 0.28);
  }
  // deck: planks around the trunk with a gap where the shelves come up
  w.box('plank', tx - 3.1, 9, tz, 2.6, 0.25, 8.4); w.box('plank', tx + 3.1, 9, tz - 1.6, 2.6, 0.25, 5.2);
  w.box('plank', tx, 9, tz - 3.1, 3.6, 0.25, 2.6);
  for (let i = 0; i < 4; i++) { const a = 3.4 + i * 1.0; w.cone('shelf', tx + Math.cos(a) * 1.95, 10.3 + i * 1.05, tz + Math.sin(a) * 1.95, 0.45, 0.8, 0.25); }
  w.ball('coral', tx, 17.2, tz, 4); w.ball('coral', tx + 3.6, 16, tz + 1.6, 2.7); w.ball('amber', tx - 3.4, 16.2, tz - 1, 2.9); w.ball('coral', tx + 0.6, 16, tz - 3.6, 2.6);

  // Grove to climb and hop through, both sides of the start
  [[-6, 15, 6.5, 'amber'], [-9.4, 13.4, 7.5, 'coral'], [-7.4, 10, 8, 'jade'], [-11.2, 9.6, 6.6, 'amber'], [-10, 17.4, 5.8, 'jade'], [-13.6, 13.2, 7.4, 'coral'],
   [7, 16.5, 6.2, 'jade'], [10.4, 14.4, 7.6, 'amber'], [8.2, 11.2, 7, 'coral'], [12.4, 18, 6.4, 'coral'],
   [16, -15, 8, 'amber'], [12.6, -17, 7, 'jade'], [-6, -20, 7.2, 'amber'], [-9.6, -21.4, 8.2, 'jade']
  ].forEach(([x, z, h, leaf], i) => tree(w, x, z, h, 0.4 + (i % 3) * 0.05, leaf, ((i * 5) % 7 - 3) * 0.14));

  // Wall-jump canyon
  w.box('cliff', -18.9, -0.3, -4, 1.7, 7.3, 11); w.box('cliff', -15.0, -0.3, -4, 1.7, 7.3, 11);
  w.box('cliff', -21.4, -0.3, -6, 3.6, 4.2, 5, [0, 0.2, 0]); w.box('cliff', -19.6, -0.3, -11, 5, 2.2, 3, [0, -0.3, 0]);
  w.bridge('plank', V(-4.2, 9.0, -4), V(-14.4, 6.93, -4), 1.1, 0.16);

  // Boulder steps up to the stone arch
  [[9, 3, 0.9], [11.6, 1.2, 1.5], [14.6, 2.4, 2.0], [17.6, 0.2, 2.6]].forEach(([x, z, r]) => w.ball('rock', x, r * 0.25, z, r));
  w.box('rock', 21, -0.3, -4.5, 2.2, 4.6, 2.2, [0, 0.3, 0]); w.box('rock', 21.6, -0.3, 3.2, 2.2, 5.6, 2.2, [0, -0.2, 0]);
  w.bridge('rock', V(21, 4.6, -5.6), V(21.6, 5.5, 4.2), 1.8, 0.8);
  w.box('rock', 24.8, -0.3, -1, 1.6, 7.4, 1.6, [0, 0.5, 0]);

  // Fallen logs and low boxes near the start, for first hops
  w.log('bark', V(-4.4, 0.35, 5.6), V(3.8, 0.5, 7.2), 0.5, 0.38);
  w.log('bark', V(3, 0.3, 14), V(4.6, 0.3, 9.6), 0.36, 0.28);
  w.box('rock', -3, -0.2, 10.8, 1.5, 0.9, 1.5, [0, 0.4, 0]); w.box('rock', -1, -0.2, 12.6, 1.2, 0.6, 1.2, [0, 0.9, 0]);

  // Sea stacks off the north shore
  [[0, -34.6, 0.4], [2.6, -38, 1.2], [0.4, -41.6, 2.1], [-3.2, -43.8, 2.9], [-7, -42.6, 3.8]].forEach(([x, z, y], i) =>
    w.cone('rock', x, -6, z, 2, 1.25 + (i % 2) * 0.2, 6 + y));
  w.cone('cliff', -12, -6, -42, 3.4, 2.6, 11); tree(w, -12.6, -42.6, 9.4, 0.4, 'coral');

  // Signs
  w.signs = [
    [-2.5, 17.6, 0.35, 'Run', 'Slap the ground and push back, one hand then the other'],
    [2.5, 17.6, -0.35, 'Jump', 'Push both hands down fast'],
    [-12.4, 4.4, 0.75, 'Wall jump', 'Get between the walls and push off side to side'],
    [4.6, 1.6, 0.0, 'Climb', 'Squeeze a trunk with both hands, or slap up it quickly'],
    [2.8, -28.6, 0.1, 'Sea stacks', 'Fall in and you start again'],
  ].map(([x, z, ry, title, text]) => {
    w.box('plank', x, 0.55, z, 1.9, 1.15, 0.1, [0, ry, 0]);
    w.cone('bark', x - Math.sin(ry) * 0.12, -0.2, z - Math.cos(ry) * 0.12, 0.07, 0.06, 1.7);
    return { x, z, ry, title, text };
  });
}

// ---------- drawing ----------
const col = new THREE.Color();
function paint(geo, shade) { // flat-shaded, one colour per triangle
  const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals();
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    shade(col, x, y, z, g.attributes.normal.getY(i));
    for (let k = 0; k < 3; k++) col.toArray(c, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function merge(list) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const total = list.reduce((n, g) => n + g.attributes[name].array.length, 0), a = new Float32Array(total); let o = 0;
    for (const g of list) { a.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, 3));
  }
  return out;
}

function buildScenery(scene, world, renderer) {
  const parts = [], M = new THREE.Matrix4(), one = V(1, 1, 1);
  for (const s of world.prims) {
    const [a, b, c] = s.dims; let g;
    if (s.mat === 'ground') {
      const side = new THREE.CylinderGeometry(b, a, 2 * c, 160, 5, true); side.translate(0, s.pos.y, 0);
      parts.push(paint(side, (k, x, y) => k.set(y > -1.2 ? '#e9b98d' : '#c98f86').offsetHSL(0, 0, (rnd() - 0.5) * 0.05)));
      const top = new THREE.RingGeometry(0.01, b, 160, 72); top.rotateX(-Math.PI / 2);
      parts.push(paint(top, (k, x, y, z) => {
        const r = Math.hypot(x, z) + Math.sin(Math.atan2(z, x) * 7) * 0.9, path = Math.abs(x + Math.sin(z * 0.35) * 1.1) < 1.3 && z > 0;
        k.set(r > 28.5 ? '#f8dcaa' : path ? '#dcc077' : '#86b84c').offsetHSL(Math.sin(x * 0.3 + z * 0.2) * 0.012, 0, (rnd() - 0.5) * 0.045);
      }));
      continue;
    }
    if (s.type === 'ball') g = new THREE.IcosahedronGeometry(a, a > 2 ? 5 : 4);
    else if (s.type === 'box') g = new THREE.BoxGeometry(2 * a, 2 * b, 2 * c, Math.ceil(a * 1.6), Math.ceil(b * 1.6), Math.ceil(c * 1.6));
    else g = new THREE.CylinderGeometry(b, a, 2 * c, Math.max(12, Math.min(32, Math.round(a * 13))), Math.max(1, Math.round(c * 1.5)));
    g.applyMatrix4(M.compose(s.pos, s.q, one));
    const set = COLORS[s.mat], leaf = s.sound === 'leaf';
    parts.push(paint(g, (k, x, y) => {
      k.set(set[Math.floor(rnd() * 3)]);
      if (leaf) k.offsetHSL(0, 0, ((y - s.pos.y) / a) * 0.06); else k.offsetHSL(0, 0, -0.03 * Math.max(0, 1 - y / 1.4) + Math.min(y, 14) * 0.004);
    }));
  }
  const solid = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
  solid.castShadow = solid.receiveShadow = true; scene.add(solid);

  // grass tufts, only for looks
  const blade = new THREE.ConeGeometry(0.05, 0.32, 3); blade.translate(0, 0.14, 0);
  const tufts = new THREE.InstancedMesh(blade, new THREE.MeshLambertMaterial(), 1500), d = new THREE.Object3D(); let n = 0;
  for (let t = 0; n < 1500 && t < 9000; t++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 28, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 2.2 && z > 0) continue;
    if (Math.sin(x * 0.7) + Math.cos(z * 0.6) < 0.2 || world.prims.some((s) => s.mat !== 'ground' && world.dist(V(x, 0.15, z), s) < 0.15)) continue;
    d.position.set(x, 0, z); d.rotation.set((rnd() - 0.5) * 0.7, rnd() * 6, (rnd() - 0.5) * 0.7); d.scale.setScalar(0.6 + rnd()); d.updateMatrix();
    tufts.setMatrixAt(n, d.matrix); tufts.setColorAt(n++, col.set(['#5f9e3f', '#a5cc58', '#74ad45'][n % 3]));
  }
  tufts.count = n; tufts.receiveShadow = true; scene.add(tufts);

  // light
  const sunDir = V(-0.55, 0.62, 0.5).normalize(), sun = new THREE.DirectionalLight('#ffe0b8', 2.9);
  sun.position.copy(sunDir).multiplyScalar(70); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 150 });
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004;
  scene.add(sun, new THREE.HemisphereLight('#b8c8ff', '#b98a72', 1.7));
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; // nothing solid moves, so draw shadows once

  // sky
  scene.fog = new THREE.Fog('#f7b996', 45, 230);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: sunDir } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 sun;void main(){vec3 v=normalize(d);float h=max(v.y,0.);
      vec3 c=mix(vec3(.93,.48,.30),vec3(.55,.36,.55),smoothstep(0.,.28,h));c=mix(c,vec3(.075,.13,.46),smoothstep(.16,.85,h));
      float s=max(dot(v,sun),0.);c+=vec3(1.,.6,.3)*(pow(s,10.)*.25+smoothstep(.9975,.998,s));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  }));
  scene.add(sky);

  // sea, with foam at the shoreline
  const sea = new THREE.Mesh(new THREE.CircleGeometry(400, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 p;uniform float t;void main(){float r=length(p);
      float w=sin(p.x*.9+t+sin(p.y*.5))*sin(p.y*.8-t*.7+sin(p.x*.4));
      vec3 c=mix(vec3(.02,.42,.45),vec3(.02,.17,.36),smoothstep(34.,75.,r));c+=.05*smoothstep(.55,.6,w)*(1.-smoothstep(40.,140.,r));
      float f=r-34.4-sin(t*.8+atan(p.y,p.x)*9.)*.3;c=mix(c,vec3(.95,.9,.85),(1.-smoothstep(.5,.6,f))*.85);
      c=mix(c,vec3(.93,.48,.30),smoothstep(45.,300.,r)*.9);gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  }));
  sea.position.y = SEA; scene.add(sea);

  // far islands and clouds
  const far = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.3, r = 130 + (i % 3) * 25, h = 14 + rnd() * 26;
    far.push(paint(new THREE.ConeGeometry(16 + rnd() * 18, h, 7, 2).translate(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r), (k) => k.set('#8d5a86').offsetHSL(0, 0, (rnd() - 0.5) * 0.05)));
  }
  scene.add(new THREE.Mesh(merge(far), new THREE.MeshLambertMaterial({ vertexColors: true })));
  const puffs = [];
  for (let i = 0; i < 11; i++) for (let k = 0; k < 4; k++) {
    const a = i * 0.571, r = 125 + (i % 4) * 18, s = 5 + rnd() * 6;
    puffs.push(paint(new THREE.IcosahedronGeometry(s, 1).scale(1.7, 0.6, 1).translate(Math.cos(a) * r - Math.sin(a) * k * 8, 42 + (i % 3) * 11, Math.sin(a) * r + Math.cos(a) * k * 8), (c, x, y, z, ny) => c.set(ny < 0 ? '#e79a94' : '#ffe6d0')));
  }
  const clouds = new THREE.Mesh(merge(puffs), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); scene.add(clouds);

  for (const s of world.signs) {
    const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 600 }), x = c.getContext('2d');
    x.fillStyle = '#fff1d8'; x.fillRect(0, 0, 1024, 600); x.fillStyle = '#4a1f3a'; x.textAlign = 'center';
    x.font = '700 170px "Bowlby One", Impact, sans-serif'; x.fillText(s.title, 512, 215, 940);
    x.font = '700 66px Nunito, system-ui, sans-serif'; let line = '', y = 340;
    for (const word of s.text.split(' ')) { if (x.measureText(line + word).width > 880) { x.fillText(line, 512, y); y += 84; line = ''; } line += word + ' '; }
    x.fillText(line, 512, y);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 1.03), new THREE.MeshLambertMaterial({ map: tex }));
    m.position.set(s.x + Math.sin(s.ry) * 0.056, 1.125, s.z + Math.cos(s.ry) * 0.056); m.rotation.y = s.ry; scene.add(m);
  }
  return (t) => { sea.material.uniforms.t.value = t; clouds.rotation.y = t * 0.002; };
}
