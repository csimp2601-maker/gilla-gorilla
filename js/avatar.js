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
const UPPER = 0.4, LOWER = 0.42, SHOULDER = [0.248, -0.268, 0.1];

// Each part is one shape, a finish, and `at` [right, up, back] in metres. `pair` mirrors it.
//   hull  stacked plate, see Builder.hull      bar  small block [half-width, half-height, half-depth]
//   drum  [radius, half-length, sides] lying sideways; `up` stands it upright, `fore` points it forward
const HEAD = [ // measured from between the eyes
  { hull: [[-0.118, 0.052, 0.052, 0.018, 0.005], [-0.098, 0.074, 0.078, 0.022, -0.004], [-0.052, 0.100, 0.100, 0.026, 0.006]], f: 'dark', at: [0, 0, 0] },
  { hull: [[-0.112, 0.036, 0.014, 0.008], [-0.072, 0.056, 0.014, 0.008, -0.012]], f: 'main', at: [0, 0, -0.076] },
  { hull: [[-0.066, 0.112, 0.105, 0.034, 0.05], [-0.030, 0.146, 0.132, 0.040, 0.044], [0.052, 0.156, 0.142, 0.044, 0.048], [0.100, 0.134, 0.126, 0.044, 0.056], [0.128, 0.088, 0.092, 0.034, 0.066]], f: 'main', at: [0, 0, 0] },
  { hull: [[-0.056, 0.104, 0.030, 0.02, 0.004], [-0.020, 0.138, 0.036, 0.022, 0], [0.046, 0.146, 0.034, 0.022, 0.004]], f: 'visor', at: [0, 0, -0.090] },
  { hull: [[0.040, 0.152, 0.052, 0.026, 0], [0.058, 0.156, 0.056, 0.028, -0.002], [0.080, 0.132, 0.044, 0.026, 0.014]], f: 'main', at: [0, 0, -0.082] },
  { hull: [[0.070, 0.044, 0.110, 0.012, 0], [0.142, 0.036, 0.094, 0.014, 0.02]], f: 'pale', at: [0, 0, 0.040] },
  { bar: [0.010, 0.006, 0.090], f: 'dark', at: [0, 0.143, 0.060] },
  { hull: [[0.076, 0.022, 0.080, 0.008], [0.122, 0.016, 0.070, 0.008, 0.01]], f: 'trim', at: [0.082, 0, 0.044], pair: true },
  { bar: [0.034, 0.0105, 0.003], f: 'glow', at: [0.062, 0.004, -0.1265], tilt: [0, 0, 0.30], pair: true },
  { bar: [0.0105, 0.010, 0.003], f: 'glow', at: [0.034, -0.014, -0.1268], tilt: [0, 0, 0.30], pair: true },
  { drum: [0.052, 0.018, 8], f: 'dark', at: [0.158, 0.000, 0.070], pair: true },
  { drum: [0.036, 0.022, 8], f: 'trim', at: [0.162, 0.000, 0.070], pair: true },
  { drum: [0.014, 0.025, 8], f: 'glow', at: [0.162, 0.000, 0.070], pair: true },
  { hull: [[0, 0.009, 0.034, 0.006], [0.060, 0.008, 0.024, 0.006, 0.034], [0.112, 0.005, 0.010, 0.004, 0.074]], f: 'pale', at: [0.166, 0.030, 0.078], pair: true },
  { bar: [0.052, 0.024, 0.006], f: 'dark', at: [0, 0.010, 0.190] }, { bar: [0.044, 0.004, 0.008], f: 'glow', at: [0, 0.010, 0.191] },
];
const BODY = [ // measured from the head, turning with it
  { hull: [[-0.484, 0.082, 0.074, 0.026, 0.002], [-0.452, 0.110, 0.098, 0.036, 0], [-0.340, 0.190, 0.136, 0.052, 0, 0.94], [-0.276, 0.200, 0.132, 0.052, 0.004, 0.90], [-0.226, 0.148, 0.104, 0.044, 0.010, 0.86], [-0.204, 0.100, 0.078, 0.034, 0.012]], f: 'main', at: [0, 0, 0.10] },
  { hull: [[-0.430, 0.060, 0.012, 0.010, 0.022], [-0.352, 0.118, 0.012, 0.012, -0.004], [-0.276, 0.118, 0.012, 0.012, 0], [-0.232, 0.080, 0.012, 0.012, 0.026]], f: 'pale', at: [0, 0, -0.030] }, // breastplate
  { hull: [[-0.408, 0.030, 0.014, 0.014, 0.012], [-0.372, 0.052, 0.014, 0.018, 0], [-0.316, 0.052, 0.014, 0.018, -0.002], [-0.284, 0.030, 0.014, 0.014, 0]], f: 'dark', at: [0, 0, -0.040] }, // reactor housing
  { drum: [0.027, 0.008, 6], f: 'glow', at: [0, -0.344, -0.052], fore: true }, { drum: [0.034, 0.005, 6], f: 'trim', at: [0, -0.344, -0.050], fore: true },
  { bar: [0.036, 0.005, 0.005], f: 'glow', at: [0.128, -0.292, -0.022], tilt: [0, -0.25, 0.5], pair: true },
  { hull: [[-0.236, 0.060, 0.060, 0.02], [-0.196, 0.076, 0.070, 0.024], [-0.180, 0.064, 0.060, 0.02]], f: 'dark', at: [0, 0, 0.10] },
  { hull: [[-0.408, 0.092, 0.010, 0.03], [-0.372, 0.134, 0.010, 0.03], [-0.286, 0.134, 0.010, 0.03], [-0.252, 0.098, 0.010, 0.03, -0.012]], f: 'trim', at: [0, 0, 0.234] }, // number plate
  { bar: [0.004, 0.018, 0.004], f: 'dark', at: [0.150, -0.390, -0.012], tilt: [0, -0.6, 0.4], pair: true }, { bar: [0.004, 0.018, 0.004], f: 'dark', at: [0.138, -0.396, -0.014], tilt: [0, -0.6, 0.4], pair: true },
  { hull: [[-0.450, 0.024, 0.030, 0.010], [-0.398, 0.030, 0.034, 0.012, 0.008]], f: 'dark', at: [0.056, 0, 0.196], pair: true }, { bar: [0.014, 0.004, 0.018], f: 'glow', at: [0.056, -0.452, 0.198], pair: true }, // back thrusters
  ...[0, 1, 2, 3].map((i) => ({ hull: [[-0.012, 0.050 - i * 0.004, 0.046 - i * 0.004, 0.014], [0, 0.060 - i * 0.004, 0.055 - i * 0.004, 0.016], [0.012, 0.050 - i * 0.004, 0.046 - i * 0.004, 0.014]], f: i % 2 ? 'steel' : 'dark', at: [0, -0.488 - i * 0.017, 0.104] })), // spine
  { hull: [[-0.602, 0.026, 0.026, 0.008, 0.012], [-0.578, 0.070, 0.058, 0.020, 0.006], [-0.546, 0.084, 0.070, 0.024], [-0.532, 0.068, 0.058, 0.02]], f: 'main', at: [0, 0, 0.104] },
  { hull: [[-0.592, 0.012, 0.006, 0.004, 0.028], [-0.546, 0.030, 0.006, 0.006, 0]], f: 'pale', at: [0, 0, 0.032] }, { bar: [0.020, 0.004, 0.020], f: 'glow', at: [0, -0.601, 0.114] },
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
  { hull: [[-0.5, 0.030, 0.032, 0.012], [-0.28, 0.040, 0.044, 0.014], [0.22, 0.036, 0.038, 0.014], [0.42, 0.026, 0.028, 0.010]], f: 'dark', at: [0, 0, 0] },
  { hull: [[-0.20, 0.006, 0.022, 0.004], [0.24, 0.005, 0.018, 0.004]], f: 'steel', at: [0.040, 0, 0], pair: true }, { bar: [0.030, 0.012, 0.004], f: 'glow', at: [0, 0.27, 0.036] },
  { hull: [[-0.16, 0.020, 0.006, 0.006], [0.16, 0.018, 0.006, 0.006, -0.003]], f: 'trim', at: [0, 0, 0.044] },
];
const FOREARM = [ // wrist at the bottom, elbow at the top
  { hull: [[-0.5, 0.024, 0.024, 0.008], [-0.38, 0.026, 0.026, 0.008], [0.5, 0.026, 0.026, 0.008]], f: 'dark', at: [0, 0, 0] },
  { hull: [[-0.40, 0.034, 0.034, 0.012], [-0.34, 0.043, 0.043, 0.014], [0.12, 0.057, 0.062, 0.020, 0.006], [0.30, 0.058, 0.066, 0.020, 0.010], [0.34, 0.050, 0.058, 0.018, 0.012]], f: 'main', at: [0, 0, 0] },
  { hull: [[-0.26, 0.016, 0.012, 0.006, 0.044], [0.16, 0.026, 0.014, 0.008, 0.066], [0.24, 0.018, 0.010, 0.006, 0.068]], f: 'pale', at: [0, 0, 0] },
  { hull: [[0.335, 0.042, 0.048, 0.014, 0.012], [0.365, 0.040, 0.046, 0.014, 0.012]], f: 'trim', at: [0, 0, 0] }, { hull: [[-0.432, 0.031, 0.031, 0.010], [-0.408, 0.031, 0.031, 0.010]], f: 'glow', at: [0, 0, 0] },
  { hull: [[-0.20, 0.010, 0.016, 0.005], [0.06, 0.012, 0.022, 0.006]], f: 'dark', at: [0.056, 0, 0.004], pair: true }, // wrist boosters
];
const SHOULDER_JOINT = [
  { drum: [0.058, 0.040, 8], f: 'dark', at: [-0.018, 0, 0] }, { drum: [0.066, 0.006, 8], f: 'glow', at: [-0.046, 0, 0] }, { drum: [0.040, 0.050, 8], f: 'steel', at: [0, 0, 0] },
  { hull: [[-0.062, 0.018, 0.058, 0.014, 0], [-0.010, 0.026, 0.078, 0.018, 0], [0.046, 0.026, 0.078, 0.018, 0], [0.074, 0.016, 0.056, 0.014, 0]], f: 'main', at: [0.062, 0.012, 0], tilt: [0, 0, 0.22] },
  { hull: [[0, 0.050, 0.070, 0.018], [0.022, 0.034, 0.052, 0.016]], f: 'main', at: [0.016, 0.066, 0], tilt: [0, 0, -0.18] }, { hull: [[-0.044, 0.004, 0.050, 0.014], [0.034, 0.004, 0.060, 0.014]], f: 'trim', at: [0.089, 0.010, 0], tilt: [0, 0, 0.22] },
];
const ELBOW = [{ drum: [0.040, 0.046, 8], f: 'dark', at: [0, 0, 0] }, { drum: [0.026, 0.051, 8], f: 'trim', at: [0, 0, 0] }, { drum: [0.010, 0.054, 8], f: 'glow', at: [0, 0, 0] }];
const NECK = [0, 1, 2, 3].map((i) => ({ hull: [[-0.5 + i * 0.25, 0.036, 0.036, 0.012], [-0.39 + i * 0.25, 0.045, 0.045, 0.014], [-0.26 + i * 0.25, 0.036, 0.036, 0.012]], f: i % 2 ? 'steel' : 'dark', at: [0, 0, 0] }));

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
    this.head = add(HEAD); this.neck = add(NECK); this.body = add(BODY); this.body.add(number(no, ink, 0.2, [0, -0.33, 0.2455], 0));
    if (self) for (const g of [this.head, this.neck]) g.traverse((o) => o.layers.set(HEAD_LAYER));
    this.arms = [-1, 1].map((side) => {
      const thumb = THUMB.map((p) => ({ ...p, at: [-p.at[0], p.at[1], p.at[2]], tilt: p.tilt.map((v) => -v) }));
      const a = { side, quat: new THREE.Quaternion(), hand: add([...HAND, ...thumb], side), shoulder: add(SHOULDER_JOINT, side), upper: add(UPPER_ARM), elbow: add(ELBOW), lower: add(FOREARM) };
      a.shoulder.add(number(no, ink, 0.078, [side * 0.0945, 0.010, 0], side * Math.PI / 2, side * 0.22)); return a;
    });
  }
  // head/hand positions and rotations are all in world space
  update(dt, head, yaw, hands, quats, headQuat) {
    const turn = (v) => v.applyAxisAngle(UP, yaw), basis = new THREE.Matrix4();
    // stretch a piece from p to q, keeping its x axis along the hinge
    const bone = (m, p, q, hinge) => { const y = q.clone().sub(p), n = y.length() || 1; y.divideScalar(n); const z = V().crossVectors(hinge, y).normalize(), x = V().crossVectors(y, z); m.position.copy(p).add(q).multiplyScalar(0.5); m.scale.set(1, n, 1); m.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z)); };
    this.head.position.copy(head); this.head.quaternion.copy(headQuat);
    this.body.position.copy(head); this.body.rotation.y = yaw;
    bone(this.neck, turn(V(0, -0.21, 0.1)).add(head), V(0, -0.09, 0.03).applyQuaternion(headQuat).add(head), turn(V(1, 0, 0)));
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
      const wrist = V(0, 0.002, 0.052).applyQuaternion(a.quat).add(a.hand.position), sh = turn(V(a.side * SHOULDER[0], SHOULDER[1], SHOULDER[2])).add(head);
      const d = wrist.clone().sub(sh), L = Math.max(d.length(), 0.05), k = Math.max(1, L / (UPPER + LOWER - 0.01)), u = UPPER * k, l = LOWER * k;
      d.divideScalar(L);
      const along = (u * u - l * l + L * L) / (2 * L), out = Math.sqrt(Math.max(0, u * u - along * along));
      const hint = turn(V(a.side * 0.8, -0.35, 0.55)).projectOnPlane(d).normalize(), el = sh.clone().addScaledVector(d, along).addScaledVector(hint, out), hinge = V().crossVectors(d, hint).normalize();
      a.shoulder.position.copy(sh); a.shoulder.rotation.y = yaw; bone(a.upper, sh, el, hinge); bone(a.lower, wrist, el, hinge);
      a.elbow.position.copy(el); a.elbow.quaternion.copy(a.lower.quaternion);
    });
  }
}
