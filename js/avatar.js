// Your robot: a head with a visor, a floating body, two arms and two hands.
// It is all described in the lists below, so reshaping it means changing numbers here.
import * as THREE from 'three';
import { merge } from './world.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

export const HEAD_LAYER = 3; // your own camera skips this layer, so you never see the inside of your head
const PAINT = { shell: '#f1eee8', accent: '#ff6a2b', grey: '#8d94a6', dark: '#2b3040', visor: '#10131f', glow: '#5fe9ff' };
const UPPER = 0.4, LOWER = 0.42, SHOULDER = [0.235, -0.27, 0.08];

// Each part: a shape, a colour, its size and where it goes, as [right, up, back] in metres.
//   panel  rounded box; size = half-widths, round = 2 (egg) up to 6 (nearly square), taper = wider at the top
//   disc   round plate facing sideways; size = [radius, thickness]       ring  size = [radius, thickness]
//   rod    round-ended bar pointing forward; size = [radius, length]
// `tilt` turns it (radians) and `pair` adds a mirrored copy on the other side.

const HEAD = [ // measured from between the eyes
  { shape: 'panel', color: 'shell', size: [0.132, 0.118, 0.150], at: [0, 0.040, 0.070], round: 2.8 },
  { shape: 'panel', color: 'visor', size: [0.121, 0.064, 0.085], at: [0, 0.004, -0.038], round: 3.4 },
  { shape: 'panel', color: 'glow', size: [0.015, 0.025, 0.004], at: [0.043, 0.006, -0.1215], round: 3, tilt: [0, 0, -0.10], pair: true },
  { shape: 'panel', color: 'accent', size: [0.026, 0.020, 0.135], at: [0, 0.150, 0.066], round: 3 },
  { shape: 'panel', color: 'grey', size: [0.092, 0.036, 0.092], at: [0, -0.082, 0.002], round: 3, taper: 0.25 },
  { shape: 'panel', color: 'dark', size: [0.030, 0.004, 0.006], at: [0, -0.074, -0.089], round: 4 },
  { shape: 'panel', color: 'dark', size: [0.022, 0.004, 0.006], at: [0, -0.089, -0.088], round: 4 },
  { shape: 'disc', color: 'dark', size: [0.054, 0.034], at: [0.134, 0.012, 0.066], pair: true },
  { shape: 'ring', color: 'glow', size: [0.036, 0.0045], at: [0.152, 0.012, 0.066], pair: true },
  { shape: 'panel', color: 'accent', size: [0.008, 0.052, 0.020], at: [0.146, 0.086, 0.092], round: 3, tilt: [0.45, 0, -0.10], pair: true },
];
const BODY = [ // measured from the head, turning with it
  { shape: 'panel', color: 'shell', size: [0.178, 0.118, 0.122], at: [0, -0.335, 0.100], round: 3, taper: 0.16 },
  { shape: 'panel', color: 'dark', size: [0.112, 0.030, 0.090], at: [0, -0.222, 0.100], round: 3 },
  { shape: 'panel', color: 'accent', size: [0.011, 0.052, 0.014], at: [0.132, -0.330, 0.000], round: 3, tilt: [0, -0.5, -0.16], pair: true },
  { shape: 'panel', color: 'dark', size: [0.046, 0.046, 0.014], at: [0, -0.345, -0.018], round: 2.2 },
  { shape: 'panel', color: 'glow', size: [0.028, 0.028, 0.012], at: [0, -0.345, -0.026], round: 2 },
  { shape: 'panel', color: 'dark', size: [0.098, 0.080, 0.078], at: [0, -0.480, 0.100], round: 2.6, taper: 0.2 },
  { shape: 'panel', color: 'shell', size: [0.108, 0.036, 0.088], at: [0, -0.532, 0.100], round: 2.8, taper: 0.25 },
  { shape: 'panel', color: 'glow', size: [0.056, 0.012, 0.046], at: [0, -0.568, 0.100], round: 2.4 },
  { shape: 'panel', color: 'grey', size: [0.108, 0.090, 0.048], at: [0, -0.320, 0.226], round: 3.2 },
  { shape: 'panel', color: 'glow', size: [0.060, 0.010, 0.010], at: [0, -0.290, 0.270], round: 3 },
];
const HAND = [ // fingers point forward, palm faces down; the thumb is added below
  { shape: 'panel', color: 'shell', size: [0.052, 0.022, 0.056], at: [0, 0.012, 0], round: 3 },
  { shape: 'panel', color: 'dark', size: [0.048, 0.016, 0.052], at: [0, -0.012, 0], round: 3 },
  { shape: 'panel', color: 'accent', size: [0.030, 0.006, 0.012], at: [0, 0.033, 0.018], round: 3 },
  { shape: 'panel', color: 'glow', size: [0.020, 0.004, 0.020], at: [0, -0.028, 0.002], round: 2 },
  ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => [
    { shape: 'rod', color: 'dark', size: [0.0125, 0.072 - Math.abs(i - 0.3) * 0.009], at: [i * 0.028, -0.004, -0.074], tilt: [0, -i * 0.10, 0] },
    { shape: 'panel', color: 'shell', size: [0.012, 0.008, 0.017], at: [i * 0.029, 0.008, -0.068], round: 3, tilt: [0, -i * 0.10, 0] },
  ]),
];
const THUMB = [{ shape: 'rod', color: 'dark', size: [0.015, 0.060], at: [0.060, -0.006, -0.020], tilt: [0, -0.70, 0] }];
// Arm pieces run along "up" from one joint to the next and are stretched to fit, so their heights are fractions
const UPPER_ARM = [
  { shape: 'panel', color: 'dark', size: [0.034, 0.500, 0.034], at: [0, 0, 0], round: 2.4 },
  { shape: 'panel', color: 'shell', size: [0.052, 0.270, 0.052], at: [0, 0.030, 0], round: 3 },
];
const FOREARM = [
  { shape: 'panel', color: 'dark', size: [0.030, 0.500, 0.030], at: [0, 0, 0], round: 2.4 },
  { shape: 'panel', color: 'shell', size: [0.058, 0.340, 0.058], at: [0, -0.030, 0], round: 3.2, taper: -0.18 },
  { shape: 'panel', color: 'accent', size: [0.056, 0.030, 0.056], at: [0, 0.200, 0], round: 3.2 },
];
const SHOULDER_JOINT = [
  { shape: 'panel', color: 'dark', size: [0.064, 0.064, 0.064], at: [0, 0, 0], round: 2 },
  { shape: 'panel', color: 'shell', size: [0.076, 0.052, 0.082], at: [0.016, 0.034, 0], round: 2.6, tilt: [0, 0, -0.35] },
  { shape: 'panel', color: 'accent', size: [0.012, 0.012, 0.060], at: [0.044, 0.078, 0], round: 3, tilt: [0, 0, -0.35] },
];
const ELBOW = [{ shape: 'panel', color: 'grey', size: [0.041, 0.041, 0.041], at: [0, 0, 0], round: 2 }];
const NECK = [0, 1, 2, 3, 4].map((i) => ({ shape: 'panel', color: i % 2 ? 'grey' : 'dark', size: [0.060 - i * 0.003, 0.130, 0.060 - i * 0.003], at: [0, -0.4 + i * 0.2, 0], round: 2.6 }));

// ---------- building ----------
function panel([w, h, d], n = 3, taper = 0) {
  const g = new THREE.BoxGeometry(2, 2, 2, 8, 8, 8), p = g.attributes.position, N = g.attributes.normal, v = V(), m = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    v.multiplyScalar((Math.abs(v.x) ** n + Math.abs(v.y) ** n + Math.abs(v.z) ** n) ** (-1 / n));
    const f = (a, s) => (Math.sign(a) * Math.abs(a) ** (n - 1)) / s; m.set(f(v.x, w), f(v.y, h), f(v.z, d)).normalize();
    const k = 1 + taper * v.y; p.setXYZ(i, v.x * w * k, v.y * h, v.z * d * k); N.setXYZ(i, m.x, m.y, m.z);
  }
  return g;
}
const SHAPES = {
  panel: (p) => panel(p.size, p.round, p.taper),
  disc: ({ size: [r, t] }) => new THREE.CylinderGeometry(r, r, t, 24).rotateZ(Math.PI / 2),
  ring: ({ size: [r, t] }) => new THREE.TorusGeometry(r, t, 6, 28).rotateY(Math.PI / 2),
  rod: ({ size: [r, l] }) => new THREE.CapsuleGeometry(r, Math.max(0.001, l - r * 2), 4, 10).rotateX(Math.PI / 2),
};
const solid = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: '#4a4a55' }), light = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
// Join a list of parts into two meshes, one lit and one glowing, which keeps headsets fast.
function build(list, side = 1) {
  const group = new THREE.Group(), lit = [], glow = [], c = new THREE.Color();
  for (const p of list) for (const s of p.pair ? [side, -side] : [side]) {
    const [x, y, z] = p.at, [a, b, r] = p.tilt || [0, 0, 0];
    const g = SHAPES[p.shape](p).applyMatrix4(new THREE.Matrix4().compose(V(x * s, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b * s, r * s)), V(1, 1, 1))).toNonIndexed();
    c.set(PAINT[p.color]); const col = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) c.toArray(col, i);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); (p.color === 'glow' ? glow : lit).push(g);
  }
  for (const [geos, mat] of [[lit, solid], [glow, light]]) if (geos.length) { const m = new THREE.Mesh(merge(geos), mat); m.frustumCulled = false; group.add(m); }
  return group;
}

export class Avatar {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    const add = (list, side) => { const g = build(list, side); this.group.add(g); return g; };
    this.head = add(HEAD); this.neck = add(NECK); this.body = add(BODY);
    for (const g of [this.head, this.neck]) g.traverse((o) => o.layers.set(HEAD_LAYER));
    this.arms = [-1, 1].map((side) => ({
      side, quat: new THREE.Quaternion(), hand: add([...HAND, ...THUMB.map((p) => ({ ...p, at: [-p.at[0], p.at[1], p.at[2]], tilt: p.tilt.map((v) => -v) }))], side),
      shoulder: add(SHOULDER_JOINT, side), upper: add(UPPER_ARM), elbow: add(ELBOW), lower: add(FOREARM),
    }));
  }
  // head/hand positions and rotations are all in world space
  update(dt, head, yaw, hands, quats, headQuat) {
    const turn = (v) => v.applyAxisAngle(UP, yaw);
    const bone = (m, p, q) => { const v = q.clone().sub(p), n = v.length(); m.position.copy(p).add(q).multiplyScalar(0.5); m.scale.set(1, n, 1); m.quaternion.setFromUnitVectors(UP, v.divideScalar(n || 1)); };
    this.head.position.copy(head); this.head.quaternion.copy(headQuat);
    this.body.position.copy(head); this.body.rotation.y = yaw;
    bone(this.neck, turn(V(0, -0.24, 0.1)).add(head), V(0, -0.06, 0.075).applyQuaternion(headQuat).add(head));
    this.arms.forEach((a, i) => {
      const h = hands[i], want = quats[i].clone();
      if (h.touching) { // lay the palm flat on the surface
        const n = h.normal, back = V(0, 0, 1).applyQuaternion(want).projectOnPlane(n);
        if (back.lengthSq() < 0.02) back.set(0, -1, 0).applyQuaternion(want).projectOnPlane(n);
        back.normalize(); want.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(n, back), n, back));
      }
      a.quat.slerp(want, 1 - Math.exp(-dt * 28));
      a.hand.quaternion.copy(a.quat);
      a.hand.position.copy(h.last); if (h.touching) a.hand.position.addScaledVector(h.normal, -0.028);
      const wrist = V(0, 0.004, 0.05).applyQuaternion(a.quat).add(a.hand.position), sh = turn(V(a.side * SHOULDER[0], SHOULDER[1], SHOULDER[2])).add(head);
      const d = wrist.clone().sub(sh), L = Math.max(d.length(), 0.05), k = Math.max(1, L / (UPPER + LOWER - 0.01)), u = UPPER * k, l = LOWER * k;
      d.divideScalar(L);
      const along = (u * u - l * l + L * L) / (2 * L), out = Math.sqrt(Math.max(0, u * u - along * along));
      const hint = turn(V(a.side * 0.8, -0.5, 0.45)).projectOnPlane(d).normalize(), el = sh.clone().addScaledVector(d, along).addScaledVector(hint, out);
      a.shoulder.position.copy(sh); a.shoulder.rotation.y = yaw; a.elbow.position.copy(el);
      bone(a.upper, sh, el); bone(a.lower, wrist, el);
    });
  }
}
