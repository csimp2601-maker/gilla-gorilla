// Your ape: two hands, two bendy arms and a chest you can see when you look down.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const FUR = '#40294f', SKIN = '#e58f73', UPPER = 0.4, LOWER = 0.42;

export class Avatar {
  constructor(scene) {
    const fur = new THREE.MeshLambertMaterial({ color: FUR, flatShading: true }), skin = new THREE.MeshLambertMaterial({ color: SKIN, flatShading: true });
    this.group = new THREE.Group(); scene.add(this.group);
    const mesh = (geo, mat, parent = this.group) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; parent.add(m); return m; };
    this.chest = mesh(new THREE.IcosahedronGeometry(0.2, 2).scale(1, 1.15, 0.72), fur);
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
  update(dt, head, yaw, hands, quats) {
    const turn = (v) => v.applyAxisAngle(UP, yaw);
    this.chest.position.copy(head).add(turn(V(0, -0.38, 0.1))); this.chest.rotation.y = yaw;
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
      const bone = (m, p, q) => { const v = q.clone().sub(p), n = v.length(); m.position.copy(p).add(q).multiplyScalar(0.5); m.scale.set(1, n, 1); m.quaternion.setFromUnitVectors(UP, v.divideScalar(n || 1)); };
      bone(a.upper, sh, el); bone(a.lower, el, wrist); a.elbow.position.copy(el);
    });
  }
}
