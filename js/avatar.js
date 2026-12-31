// The robots. Shapes are lists of armour plates, so reshaping one means changing numbers here.
import * as THREE from 'three';
import { Builder, surface, card } from './surface.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

export const HEAD_LAYER = 3; // your own camera skips this layer, so you never see the inside of your head
export const TEAMS = {
  ember: { main: '#f2410c', trim: '#161d4d', pale: '#f3efe8', glow: '#7df3ff' },
  volt: { main: '#9fe01a', trim: '#43128a', pale: '#f3f6e8', glow: '#ff7bf0' },
  royal: { main: '#6a22e0', trim: '#ffb300', pale: '#f1ecff', glow: '#9dffcf', ink: '#1c0b45' },
  frost: { main: '#e6ebf2', trim: '#d0123c', pale: '#2a3140', glow: '#ff9d5c', ink: '#ffffff' },
};
const FINISH = { main: { rough: 0.34, metal: 0.12 }, trim: { rough: 0.38, metal: 0.15 }, pale: { rough: 0.4, metal: 0.05 }, dark: { color: '#1b1e27', rough: 0.5, metal: 0.55 }, steel: { color: '#6b7280', rough: 0.34, metal: 0.85 }, visor: { color: '#05070d', rough: 0.07, metal: 0.3 }, glow: { glow: 1.7 } };
const UPPER = 0.4, LOWER = 0.42, SHOULDER = [0.234, -0.128, 0.004];

// Each part is one shape, a finish, and `at` [right, up, back] in metres. `pair` mirrors it.
//   hull  stacked plate, see Builder.hull      bar  small block [half-width, half-height, half-depth]
//   drum  [radius, half-length, sides] lying sideways; `up` stands it upright, `fore` points it forward
const LAY = [Math.PI / 2, 0, 0]; // lays a hull down so it runs front to back; its "depth" becomes height
const HEAD = [ // measured from between the eyes; long and flat, like a camera housing
  { hull: [[-0.104, 0.144, 0.057, 0.016, 0], [-0.070, 0.152, 0.064, 0.020, -0.004], [0.030, 0.150, 0.078, 0.030, -0.018, 0.86], [0.150, 0.144, 0.074, 0.032, -0.016, 0.82], [0.250, 0.112, 0.050, 0.028, -0.008, 0.82], [0.288, 0.078, 0.028, 0.018, 0]], f: 'main', at: [0, 0, 0], tilt: LAY },
  { hull: [[-0.110, 0.126, 0.041, 0.016], [-0.100, 0.130, 0.045, 0.018]], f: 'visor', at: [0, -0.001, 0], tilt: LAY },
  { bar: [0.032, 0.0095, 0.003], f: 'glow', at: [0.064, 0.006, -0.1115], tilt: [0, 0, 0.28], pair: true }, { bar: [0.0095, 0.0095, 0.003], f: 'glow', at: [0.037, -0.011, -0.1117], tilt: [0, 0, 0.28], pair: true },
  { bar: [0.150, 0.004, 0.110], f: 'dark', at: [0, -0.030, 0.090] }, // side seam
  { hull: [[-0.104, 0.060, 0.086, 0.020, 0.012], [-0.056, 0.094, 0.142, 0.030, 0]], f: 'dark', at: [0, 0, 0.082] }, { hull: [[-0.088, 0.046, 0.010, 0.006], [-0.060, 0.062, 0.012, 0.006, -0.010]], f: 'pale', at: [0, 0, -0.054] },
  { hull: [[-0.060, 0.026, 0.012, 0.006, 0.010], [0.120, 0.022, 0.010, 0.006, 0]], f: 'pale', at: [0, 0.100, 0], tilt: LAY }, { hull: [[-0.050, 0.026, 0.012, 0.006, 0.010], [0.110, 0.020, 0.010, 0.006, 0.002]], f: 'trim', at: [0.062, 0.094, 0], tilt: LAY, pair: true },
  { drum: [0.034, 0.008, 6], f: 'dark', at: [0.146, 0.012, 0.100], pair: true }, { drum: [0.020, 0.011, 6], f: 'trim', at: [0.146, 0.012, 0.100], pair: true }, { drum: [0.008, 0.013, 6], f: 'glow', at: [0.146, 0.012, 0.100], pair: true },
  { hull: [[0, 0.012, 0.016, 0.004], [0.026, 0.009, 0.012, 0.004]], f: 'dark', at: [0.096, 0.074, 0.150] }, { hull: [[0.020, 0.0045, 0.0045, 0.0015], [0.120, 0.0035, 0.0035, 0.0012, 0.010]], f: 'steel', at: [0.096, 0.074, 0.150] }, { bar: [0.006, 0.010, 0.006], f: 'glow', at: [0.096, 0.200, 0.161] },
  { bar: [0.044, 0.010, 0.006], f: 'dark', at: [0, 0.002, 0.287] }, { bar: [0.036, 0.004, 0.008], f: 'glow', at: [0, 0.002, 0.288] },
];
const NECK_BASE = [0, -0.205, 0.125], WAIST = [0, -0.385, -0.018];
const BODY = [ // the chest, measured from the base of the neck
  { hull: [[-0.415, 0.062, 0.050, 0.020, -0.040], [-0.322, 0.112, 0.098, 0.034, -0.030], [-0.240, 0.164, 0.150, 0.048, 0, 0.88], [-0.128, 0.176, 0.156, 0.050, 0.002, 0.84], [-0.046, 0.168, 0.128, 0.044, 0.022, 0.80], [0.004, 0.126, 0.080, 0.032, 0.046, 0.80]], f: 'main', at: [0, 0, 0] },
  { hull: [[-0.262, 0.056, 0.014, 0.012, 0.010], [-0.236, 0.074, 0.016, 0.016, 0], [-0.142, 0.074, 0.016, 0.016, -0.003], [-0.114, 0.056, 0.014, 0.012, 0.006]], f: 'dark', at: [0, 0, -0.146] }, // flat chest plate
  { hull: [[-0.246, 0.044, 0.008, 0.010, 0.004], [-0.230, 0.060, 0.008, 0.012, 0], [-0.148, 0.060, 0.008, 0.012, -0.002], [-0.130, 0.044, 0.008, 0.010, 0.002]], f: 'trim', at: [0, 0, -0.162] },
  { hull: [[-0.340, 0.022, 0.008, 0.006, 0.030], [-0.272, 0.052, 0.008, 0.010, -0.018]], f: 'pale', at: [0, 0, -0.128] }, // belly guard
  { bar: [0.006, 0.030, 0.005], f: 'glow', at: [0.102, -0.236, -0.146], tilt: [0, -0.35, -0.32], pair: true },
  { drum: [0.066, 0.012, 8], f: 'dark', at: [0.176, -0.128, 0.004], pair: true }, { drum: [0.054, 0.017, 8], f: 'glow', at: [0.176, -0.128, 0.004], pair: true }, { drum: [0.046, 0.021, 8], f: 'dark', at: [0.176, -0.128, 0.004], pair: true },
  { hull: [[-0.250, 0.070, 0.008, 0.02, -0.004], [-0.222, 0.124, 0.008, 0.024], [-0.090, 0.124, 0.008, 0.024, 0.002], [-0.058, 0.092, 0.008, 0.02, -0.006]], f: 'trim', at: [0, 0, 0.156] }, // number plate
  { hull: [[-0.330, 0.020, 0.026, 0.008, -0.030], [-0.262, 0.030, 0.034, 0.012, 0]], f: 'dark', at: [0, 0, 0.128] }, ...[0, 1, 2].map((i) => ({ bar: [0.004, 0.015, 0.004], f: 'dark', at: [0.066 + i * 0.015, -0.276, 0.118 - i * 0.003], tilt: [0.5, 0, 0], pair: true })), { bar: [0.007, 0.018, 0.005], f: 'glow', at: [0.048, -0.306, 0.088], tilt: [0.7, 0, 0], pair: true },
  { hull: [[-0.030, 0.040, 0.044, 0.014], [0.014, 0.034, 0.036, 0.012, 0.004]], f: 'dark', at: [0, 0, 0] },
];
const TAIL = [ // waist and hips, measured from the waist joint so they can swing
  ...[0, 1, 2, 3, 4].map((i) => ({ hull: [[-0.013, 0.046, 0.042, 0.014], [0, 0.054, 0.050, 0.016], [0.013, 0.046, 0.042, 0.014]], f: i % 2 ? 'steel' : 'dark', at: [0, 0.012 - i * 0.025, 0] })), { bar: [0.012, 0.056, 0.010], f: 'trim', at: [0, -0.040, 0.050] },
  { hull: [[-0.345, 0.050, 0.036, 0.016, 0.010], [-0.330, 0.058, 0.044, 0.018, 0.008], [-0.205, 0.096, 0.080, 0.026, -0.006], [-0.160, 0.106, 0.078, 0.028, -0.006], [-0.078, 0.062, 0.056, 0.022, 0]], f: 'main', at: [0, 0, 0] },
  { hull: [[-0.320, 0.026, 0.006, 0.006, 0.040], [-0.208, 0.044, 0.006, 0.010, 0], [-0.160, 0.046, 0.006, 0.010, 0], [-0.100, 0.026, 0.006, 0.006, 0.018]], f: 'pale', at: [0, 0, -0.086] },
  { hull: [[-0.200, 0.004, 0.018, 0.003, 0.034], [-0.130, 0.006, 0.046, 0.005, 0.016], [0.010, 0.006, 0.058, 0.005, 0], [0.066, 0.004, 0.026, 0.003, -0.010]], f: 'main', at: [0.138, -0.190, 0.004], tilt: [0, 0, 0.20], pair: true }, // hip fins
  { hull: [[-0.120, 0.002, 0.022, 0.001, 0.014], [0.006, 0.002, 0.034, 0.001, 0]], f: 'trim', at: [0.1445, -0.190, 0.004], tilt: [0, 0, 0.20], pair: true }, { drum: [0.018, 0.020, 6], f: 'dark', at: [0.118, -0.190, 0], pair: true },
  { bar: [0.026, 0.004, 0.016], f: 'glow', at: [0, -0.345, 0.010] }, { bar: [0.020, 0.008, 0.005], f: 'glow', at: [0, -0.190, 0.072] },
];
const HAND = [ // fingers point forward, palm faces down; the thumb is added below
  { hull: [[-0.020, 0.040, 0.046, 0.012], [-0.004, 0.047, 0.054, 0.014], [0.012, 0.044, 0.050, 0.014]], f: 'dark', at: [0, 0, 0] },
  { hull: [[0.008, 0.050, 0.044, 0.014], [0.022, 0.046, 0.038, 0.014], [0.030, 0.030, 0.026, 0.012]], f: 'main', at: [0, 0, 0.004] },
  { bar: [0.020, 0.003, 0.007], f: 'glow', at: [0, 0.031, 0.006] }, { drum: [0.020, 0.004, 8], f: 'glow', at: [0, -0.022, 0.002], up: true },
  ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => { const s = 1 - Math.abs(i - 0.3) * 0.1, x = i * 0.0245, t = [0, -i * 0.08, 0]; return [
    { bar: [0.0105, 0.0105, 0.024 * s], f: 'dark', at: [x, 0.002, -0.062], tilt: t }, { bar: [0.0115, 0.005, 0.015 * s], f: 'main', at: [x, 0.012, -0.062], tilt: t },
    { bar: [0.0095, 0.0095, 0.019 * s], f: 'steel', at: [x * 1.05, -0.002, -0.062 - 0.044 * s], tilt: [0.18, t[1], 0] }, { bar: [0.0098, 0.0095, 0.010], f: 'dark', at: [x * 1.08, -0.007, -0.062 - 0.070 * s], tilt: [0.34, t[1], 0] }]; }),
];
const THUMB = [{ bar: [0.012, 0.012, 0.022], f: 'dark', at: [0.054, -0.006, -0.012], tilt: [0, -0.75, 0] }, { bar: [0.0105, 0.0105, 0.017], f: 'steel', at: [0.078, -0.008, -0.036], tilt: [0, -0.55, 0] }];
// Arm pieces run from one joint (-0.5) to the next (+0.5) and are stretched to fit. x is the elbow's hinge.
const UPPER_ARM = [ // shoulder at the bottom, elbow at the top
  { hull: [[-0.5, 0.026, 0.028, 0.010], [-0.36, 0.036, 0.040, 0.012], [0.14, 0.035, 0.038, 0.012], [0.20, 0.024, 0.026, 0.009], [0.5, 0.021, 0.022, 0.008]], f: 'dark', at: [0, 0, 0] },
  { hull: [[-0.30, 0.004, 0.022, 0.003], [0.08, 0.004, 0.020, 0.003]], f: 'steel', at: [0.036, 0, 0], pair: true }, { hull: [[-0.28, 0.020, 0.004, 0.003], [0.04, 0.018, 0.004, 0.003]], f: 'trim', at: [0, 0, 0.040] },
  { hull: [[0.215, 0.027, 0.029, 0.009], [0.245, 0.027, 0.029, 0.009]], f: 'glow', at: [0, 0, 0] },
];
const FOREARM = [ // wrist at the bottom, elbow at the top
  { hull: [[-0.5, 0.021, 0.021, 0.007], [-0.40, 0.024, 0.024, 0.008], [0.5, 0.022, 0.022, 0.008]], f: 'dark', at: [0, 0, 0] },
  { hull: [[-0.42, 0.028, 0.030, 0.010], [-0.36, 0.033, 0.036, 0.011], [0.06, 0.041, 0.049, 0.015, 0.006], [0.26, 0.043, 0.052, 0.016, 0.010], [0.40, 0.034, 0.030, 0.012, 0.030]], f: 'main', at: [0, 0, 0] },
  { hull: [[-0.28, 0.013, 0.010, 0.005, 0.034], [0.14, 0.021, 0.012, 0.007, 0.054], [0.36, 0.015, 0.009, 0.005, 0.054], [0.50, 0.006, 0.006, 0.003, 0.050]], f: 'pale', at: [0, 0, 0] },
  { hull: [[-0.450, 0.027, 0.028, 0.009], [-0.428, 0.027, 0.028, 0.009]], f: 'glow', at: [0, 0, 0] }, { hull: [[-0.16, 0.006, 0.014, 0.003], [0.10, 0.008, 0.020, 0.004]], f: 'dark', at: [0.041, 0, 0.006], pair: true },
  { hull: [[0.16, 0.0445, 0.052, 0.016, 0.009], [0.20, 0.0450, 0.053, 0.016, 0.010]], f: 'trim', at: [0, 0, 0] },
];
const SHOULDER_JOINT = [ // tall caps that hang over the arm
  { drum: [0.044, 0.040, 8], f: 'dark', at: [-0.004, 0, 0] }, { drum: [0.024, 0.046, 8], f: 'steel', at: [0, 0, 0] },
  { hull: [[-0.120, 0.008, 0.044, 0.006, 0], [-0.040, 0.014, 0.070, 0.012, 0], [0.046, 0.018, 0.074, 0.016, 0], [0.078, 0.012, 0.060, 0.010, 0]], f: 'main', at: [0.056, 0, 0], tilt: [0, 0, 0.16] },
  { hull: [[0.050, 0.044, 0.074, 0.016], [0.076, 0.038, 0.062, 0.018, 0]], f: 'main', at: [0.014, 0.004, 0], tilt: [0, 0, -0.10] },
  { hull: [[-0.064, 0.003, 0.060, 0.010], [0.036, 0.003, 0.066, 0.012]], f: 'trim', at: [0.074, 0.002, 0], tilt: [0, 0, 0.16] },
];
const ELBOW = [{ drum: [0.031, 0.036, 8], f: 'dark', at: [0, 0, 0] }, { drum: [0.020, 0.040, 8], f: 'trim', at: [0, 0, 0] }, { drum: [0.008, 0.043, 8], f: 'glow', at: [0, 0, 0] }];
const NECK = [0, 1, 2, 3].map((i) => ({ hull: [[-0.5 + i * 0.25, 0.022, 0.024, 0.008], [-0.38 + i * 0.25, 0.028, 0.030, 0.010], [-0.26 + i * 0.25, 0.022, 0.024, 0.008]], f: i % 2 ? 'steel' : 'dark', at: [0, 0, 0] }));

let paint;
function build(list, team, side = 1) {
  const b = new Builder(), lie = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2), fore = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
  for (const p of list) for (const s of p.pair ? [side, -side] : [side]) {
    const [x, y, z] = p.at, [a, c, r] = p.tilt || [0, 0, 0], q = new THREE.Quaternion().setFromEuler(new THREE.Euler(a, c * s, r * s));
    b.style({ color: TEAMS[team][p.f], ...FINISH[p.f] });
    if (p.drum) { const [R, h, n] = p.drum, e = Math.min(0.004, h * 0.4); b.at(V(x * s, y, z), p.up ? q : q.multiply(p.fore ? fore : lie)).spin([[0, -h], [R - e, -h], [R, -h + e], [R, h - e], [R - e, h], [0, h]], n, 9); }
    else if (p.bar) { const [w, h, d] = p.bar, e = Math.min(w, h, d) * 0.45; b.at(V(x * s, y, z), q).hull([[-h, w - e, d - e, e], [-h + e, w, d, e], [h - e, w, d, e], [h, w - e, d - e, e]]); }
    else b.at(V(x * s, y, z), q).hull(p.hull);
  }
  paint ??= surface({ envMapIntensity: 1.25 });
  const g = new THREE.Group(), m = new THREE.Mesh(b.geometry(), paint); m.frustumCulled = false; g.add(m); return g;
}
const numbers = {};
function number(text, color, w, at, turnY, tiltZ = 0) {
  const mat = numbers[text + color] ??= new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, map: card(1, 0.8, 256, (x, W, H) => {
    x.fillStyle = color; x.font = `800 ${H * 1.05}px "Saira Condensed", Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H * 0.54); }) });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.8), mat); m.position.set(...at); m.rotation.set(0, turnY, tiltZ, 'ZYX'); m.frustumCulled = false; return m;
}

export class Avatar {
  constructor(scene, { team = 'ember', no = '07', self = false } = {}) {
    this.group = new THREE.Group(); scene.add(this.group);
    const add = (list, side) => { const g = build(list, team, side); this.group.add(g); return g; }, ink = TEAMS[team].ink || TEAMS[team].pale;
    this.head = add(HEAD); this.neck = add(NECK); this.body = add(BODY); this.tail = build(TAIL, team); this.tail.position.set(...WAIST); this.body.add(this.tail);
    this.body.add(number(no, ink, 0.17, [0, -0.156, 0.1665], 0), number(no, ink, 0.085, [0, -0.188, -0.1725], Math.PI)); this.stand = 0; this.sway = V();
    if (self) for (const g of [this.head, this.neck]) g.traverse((o) => o.layers.set(HEAD_LAYER));
    this.arms = [-1, 1].map((side) => {
      const thumb = THUMB.map((p) => ({ ...p, at: [-p.at[0], p.at[1], p.at[2]], tilt: p.tilt.map((v) => -v) }));
      const a = { side, quat: new THREE.Quaternion(), hand: add([...HAND, ...thumb], side), shoulder: add(SHOULDER_JOINT, side), upper: add(UPPER_ARM), elbow: add(ELBOW), lower: add(FOREARM) };
      a.shoulder.add(number(no, ink, 0.078, [side * 0.0795, -0.012, 0], side * Math.PI / 2, side * 0.16)); return a;
    });
  }
  // head/hand positions and rotations are all in world space
  // `clear` is how far the floor is below the head: near it the robot hunches, high up it hangs straight
  update(dt, head, yaw, hands, quats, headQuat, clear = 0.7, vel = V()) {
    const turn = (v) => v.applyAxisAngle(UP, yaw), basis = new THREE.Matrix4();
    // stretch a piece from p to q, keeping its x axis along the hinge
    const bone = (m, p, q, hinge) => { const y = q.clone().sub(p), n = y.length() || 1; y.divideScalar(n); const z = V().crossVectors(hinge, y).normalize(), x = V().crossVectors(y, z); m.position.copy(p).add(q).multiplyScalar(0.5); m.scale.set(1, n, 1); m.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z)); };
    this.head.position.copy(head); this.head.quaternion.copy(headQuat);
    const ease = 1 - Math.exp(-dt * 9), room = Math.min(1, Math.max(0, (clear - 0.62) / 0.5)), hunch = 1 - (this.stand += (room - this.stand) * ease);
    this.sway.lerp(vel.clone().applyAxisAngle(UP, -yaw).multiplyScalar(0.07 * this.stand).clampLength(0, 0.45), ease);
    this.body.position.copy(turn(V(...NECK_BASE))).add(head); this.body.rotation.set(-(0.14 + hunch * 0.66) + this.sway.z * 0.5, yaw, 0, 'YXZ');
    this.tail.rotation.set(-(hunch * 0.72) + this.sway.z, 0, -this.sway.x); this.body.updateMatrixWorld(true);
    bone(this.neck, this.body.position, V(0, -0.085, 0.085).applyQuaternion(headQuat).add(head), turn(V(1, 0, 0)));
    this.arms.forEach((a, i) => {
      const h = hands[i], want = quats[i].clone();
      if (h.touching) { // lay the palm flat on the surface
        const n = h.normal, back = V(0, 0, 1).applyQuaternion(want).projectOnPlane(n);
        if (back.lengthSq() < 0.02) back.set(0, -1, 0).applyQuaternion(want).projectOnPlane(n);
        back.normalize(); want.setFromRotationMatrix(basis.makeBasis(V().crossVectors(n, back), n, back));
      }
      a.quat.slerp(want, 1 - Math.exp(-dt * 28));
      a.hand.quaternion.copy(a.quat);
      a.hand.position.copy(h.last); if (h.touching) a.hand.position.addScaledVector(h.normal, -0.034);
      const wrist = V(0, 0.002, 0.052).applyQuaternion(a.quat).add(a.hand.position), sh = this.body.localToWorld(V(a.side * SHOULDER[0], SHOULDER[1], SHOULDER[2]));
      const d = wrist.clone().sub(sh), L = Math.max(d.length(), 0.05), k = Math.max(1, L / (UPPER + LOWER - 0.01)), u = UPPER * k, l = LOWER * k;
      d.divideScalar(L);
      const along = (u * u - l * l + L * L) / (2 * L), out = Math.sqrt(Math.max(0, u * u - along * along));
      const hint = turn(V(a.side * 0.8, -0.35, 0.55)).projectOnPlane(d).normalize(), el = sh.clone().addScaledVector(d, along).addScaledVector(hint, out), hinge = V().crossVectors(d, hint).normalize();
      a.shoulder.position.copy(sh); a.shoulder.quaternion.copy(this.body.quaternion); bone(a.upper, sh, el, hinge); bone(a.lower, wrist, el, hinge);
      a.elbow.position.copy(el); a.elbow.quaternion.copy(a.lower.quaternion);
    });
  }
}
