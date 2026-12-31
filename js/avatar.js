// Your ape: a head, a chest, two bendy arms and two hands.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const FUR = '#40294f', SKIN = '#e58f73', UPPER = 0.4, LOWER = 0.42;

// The head, part by part. Sizes are half-widths [across, up, deep] and places are [right, up, back]
// in metres from between the eyes. `pair` makes a mirrored copy on the other side.
export const HEAD_LAYER = 3; // your own camera skips this layer, so you never see the inside of your head
const HEAD_COLORS = { fur: FUR, furDark: '#2f1d3c', skin: SKIN, skinDark: '#b9604f', dark: '#23121f', white: '#fff6e6', iris: '#8a4b1f' };
const HEAD = [
  { part: 'skull', color: 'fur', size: [0.150, 0.150, 0.160], at: [0, 0.035, 0.075] },
  { part: 'crest', color: 'fur', size: [0.112, 0.105, 0.142], at: [0, 0.102, 0.092] },
  { part: 'jaw', color: 'fur', size: [0.142, 0.105, 0.125], at: [0, -0.090, 0.060] },
  { part: 'face', color: 'skin', size: [0.112, 0.088, 0.070], at: [0, -0.005, -0.055] },
  { part: 'brow', color: 'furDark', size: [0.066, 0.027, 0.040], at: [0.050, 0.052, -0.098], tilt: 0.16, pair: true },
  { part: 'muzzle', color: 'skin', size: [0.096, 0.070, 0.085], at: [0, -0.095, -0.090] },
  { part: 'nose', color: 'skinDark', size: [0.046, 0.026, 0.030], at: [0, -0.050, -0.150] },
  { part: 'nostril', color: 'dark', size: [0.012, 0.010, 0.008], at: [0.019, -0.055, -0.170], pair: true },
  { part: 'eye', color: 'white', size: [0.027, 0.025, 0.020], at: [0.047, 0.008, -0.110], pair: true },
  { part: 'iris', color: 'iris', size: [0.016, 0.016, 0.006], at: [0.045, 0.007, -0.1255], pair: true },
  { part: 'pupil', color: 'dark', size: [0.009, 0.009, 0.004], at: [0.044, 0.007, -0.1290], pair: true },
  { part: 'ear', color: 'fur', size: [0.024, 0.046, 0.040], at: [0.152, 0.020, 0.065], pair: true },
  { part: 'inner ear', color: 'skin', size: [0.014, 0.030, 0.026], at: [0.166, 0.020, 0.056], pair: true },
];
const MOUTH = { width: 0.062, height: -0.118, smile: 0.022, thick: 0.0042 };

function buildHead() {
  const head = new THREE.Group(), mats = {};
  const mat = (c) => (mats[c] ??= new THREE.MeshLambertMaterial({ color: HEAD_COLORS[c], flatShading: true }));
  for (const p of HEAD) for (const side of p.pair ? [1, -1] : [1]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, Math.max(...p.size) > 0.06 ? 3 : 2), mat(p.color));
    m.name = p.part; m.scale.set(...p.size); m.position.set(p.at[0] * side, p.at[1], p.at[2]); m.rotation.z = (p.tilt || 0) * side; head.add(m);
  }
  // the mouth is a line drawn over the front of the muzzle
  const z = HEAD.find((p) => p.part === 'muzzle'), line = [];
  for (let i = -6; i <= 6; i++) {
    const x = (i / 6) * MOUTH.width, y = MOUTH.height + MOUTH.smile * (i / 6) ** 2;
    line.push(V(x, y, z.at[2] - z.size[2] * Math.sqrt(Math.max(0, 1 - (x / z.size[0]) ** 2 - ((y - z.at[1]) / z.size[1]) ** 2))));
  }
  head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 24, MOUTH.thick, 5), mat('dark')));
  return head;
}

export class Avatar {
  constructor(scene) {
    const fur = new THREE.MeshLambertMaterial({ color: FUR, flatShading: true }), skin = new THREE.MeshLambertMaterial({ color: SKIN, flatShading: true });
    this.group = new THREE.Group(); scene.add(this.group);
    const mesh = (geo, mat, parent = this.group) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; parent.add(m); return m; };
    this.chest = mesh(new THREE.IcosahedronGeometry(0.2, 2).scale(1, 1.15, 0.72), fur);
    this.head = buildHead(); this.group.add(this.head);
    this.neck = mesh(new THREE.CylinderGeometry(0.095, 0.135, 1, 10), fur);
    for (const o of [this.neck, ...this.head.children]) { o.layers.set(HEAD_LAYER); o.frustumCulled = false; }
    this.arms = [-1, 1].map((side) => {
      const hand = new THREE.Group(); this.group.add(hand);
      // fingers point to -Z, palm faces -Y, origin is the middle of the palm
      mesh(new THREE.IcosahedronGeometry(0.058, 2).scale(0.92, 0.55, 1.05), fur, hand).position.y = 0.008;
      mesh(new THREE.IcosahedronGeometry(0.05, 2).scale(0.9, 0.4, 1), skin, hand).position.y = -0.012;
      for (let i = 0; i < 4; i++) {
        const f = mesh(new THREE.CapsuleGeometry(0.0145, 0.052 - Math.abs(i - 1.4) * 0.007, 3, 7).rotateX(-Math.PI / 2), skin, hand);
        f.position.set((i - 1.5) * 0.029, -0.006, -0.078); f.rotation.y = -(i - 1.5) * 0.12;
      }
      const th = mesh(new THREE.CapsuleGeometry(0.016, 0.038, 3, 7).rotateX(-Math.PI / 2), skin, hand);
      th.position.set(-side * 0.058, -0.006, -0.022); th.rotation.y = side * 0.75;
      return {
        side, hand, quat: new THREE.Quaternion(),
        upper: mesh(new THREE.CylinderGeometry(0.05, 0.068, 1, 9), fur), lower: mesh(new THREE.CylinderGeometry(0.036, 0.062, 1, 9), fur),
        elbow: mesh(new THREE.IcosahedronGeometry(0.06, 1), fur),
      };
    });
  }
  // head/hand positions and rotations are all in world space
  update(dt, head, yaw, hands, quats, headQuat) {
    const turn = (v) => v.applyAxisAngle(UP, yaw);
    this.chest.position.copy(head).add(turn(V(0, -0.38, 0.1))); this.chest.rotation.y = yaw;
    const bone = (m, p, q) => { const v = q.clone().sub(p), n = v.length(); m.position.copy(p).add(q).multiplyScalar(0.5); m.scale.set(1, n, 1); m.quaternion.setFromUnitVectors(UP, v.divideScalar(n || 1)); };
    this.head.position.copy(head); this.head.quaternion.copy(headQuat);
    bone(this.neck, turn(V(0, -0.33, 0.1)).add(head), V(0, -0.06, 0.08).applyQuaternion(headQuat).add(head));
    this.arms.forEach((a, i) => {
      const h = hands[i], want = quats[i].clone();
      if (h.touching) { // lay the palm flat on the surface
        const n = h.normal, back = V(0, 0, 1).applyQuaternion(want).projectOnPlane(n);
        if (back.lengthSq() < 0.02) back.set(0, -1, 0).applyQuaternion(want).projectOnPlane(n);
        back.normalize(); want.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(n, back), n, back));
      }
      a.quat.slerp(want, 1 - Math.exp(-dt * 28));
      a.hand.quaternion.copy(a.quat);
      a.hand.position.copy(h.last); if (h.touching) a.hand.position.addScaledVector(h.normal, -0.03);
      const wrist = V(0, 0.005, 0.045).applyQuaternion(a.quat).add(a.hand.position), sh = turn(V(a.side * 0.19, -0.24, 0.06)).add(head);
      const d = wrist.clone().sub(sh), L = Math.max(d.length(), 0.05), k = Math.max(1, L / (UPPER + LOWER - 0.01)), u = UPPER * k, l = LOWER * k;
      d.divideScalar(L);
      const along = (u * u - l * l + L * L) / (2 * L), out = Math.sqrt(Math.max(0, u * u - along * along));
      const hint = turn(V(a.side * 0.8, -0.5, 0.45)).projectOnPlane(d).normalize(), el = sh.clone().addScaledVector(d, along).addScaledVector(hint, out);
      bone(a.upper, sh, el); bone(a.lower, el, wrist); a.elbow.position.copy(el);
    });
  }
}
