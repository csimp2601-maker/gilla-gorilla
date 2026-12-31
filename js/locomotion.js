// Arm-powered movement. There is no walk button: a hand that hits something stays
// planted there, and the body moves by however far the real hand kept going.
// All tuning lives in TUNE, so change the feel of the game here.
import { Vector3 } from 'three';

export const TUNE = {
  gravity: 9.81,
  handRadius: 0.06,
  armReach: 1.25,       // furthest a hand can get from the head, metres
  jumpBoost: 1.12,      // launch speed = recent body speed x this
  maxLaunch: 6.8,       // top launch speed, m/s (about a 2.3 m high jump)
  minLaunch: 0.4,       // slower than this and letting go does not launch you
  memory: 0.1,          // seconds of movement averaged to get the launch speed
  slip: 0.03,           // how much a planted hand slides along a surface
  unstick: 1.0,         // a planted hand this far from the real one lets go
  bodyFriction: 0.7,
};
// The body is three spheres hanging below the head: [drop below head, radius]
const BODY = [[0, 0.16], [0.24, 0.17], [0.43, 0.17]];
const EPS = 0.001, UP = new Vector3(0, 1, 0);

// Slide a sphere from `from` along `delta`. Returns {hit, pos, normal, prim}.
export function sphereCast(world, from, delta, r) {
  const len = delta.length(), pos = from.clone(), res = { hit: false, pos, normal: null, prim: null };
  if (len < 1e-7) return res;
  const dir = delta.clone().divideScalar(len);
  let t = 0;
  for (let i = 0; i < 64 && t < len; i++) {
    pos.copy(from).addScaledVector(dir, t);
    const near = world.nearest(pos), d = near.d - r;
    if (d < EPS) {
      const n = world.normal(pos, near.prim);
      if (dir.dot(n) < -1e-3) {
        pos.addScaledVector(n, EPS - d);
        return { hit: true, pos, normal: n, prim: near.prim };
      }
      t += 0.005;
    } else t += Math.max(d, 0.0005);
  }
  pos.copy(from).add(delta);
  return res;
}

export class Locomotion {
  constructor(world) {
    this.world = world;
    this.pos = new Vector3();   // where the play space's origin sits in the world
    this.yaw = 0;
    this.vel = new Vector3();
    this.grounded = false;
    this.head = new Vector3();  // head, in the world
    this.hands = [0, 1].map(() => ({ last: new Vector3(), touching: false, was: false, normal: new Vector3(0, 1, 0), prim: null, impact: 0, ghost: false }));
    this.trail = [];
  }
  toWorld(local, out = new Vector3()) { return out.copy(local).applyAxisAngle(UP, this.yaw).add(this.pos); }

  // Put the head at `at`, facing `yaw`.
  place(at, yaw, headLocal, handLocals) {
    this.yaw = yaw; this.vel.set(0, 0, 0); this.trail = [];
    this.pos.copy(at).sub(headLocal.clone().applyAxisAngle(UP, yaw));
    this.toWorld(headLocal, this.head);
    this.hands.forEach((h, i) => { this.toWorld(handLocals[i], h.last); h.touching = h.was = h.ghost = false; });
  }
  // The play space shifted under the player (recentred, or tracking jumped): stay put in the world.
  rebase(headLocal, handLocals) {
    this.pos.copy(this.head).sub(headLocal.clone().applyAxisAngle(UP, this.yaw)); this.vel.set(0, 0, 0); this.trail = [];
    this.hands.forEach((h, i) => this.regrip(i, handLocals[i]));
  }
  // A hand that was out of sight is somewhere new. Until it is in the open it passes through things, so it cannot shove you.
  regrip(i, local) { const h = this.hands[i]; h.last.copy(this.handTarget(local)); h.touching = h.was = false; h.ghost = true; }
  passing(h, target) {
    if (!h.ghost) return false;
    if (this.world.nearest(target).d > TUNE.handRadius && !sphereCast(this.world, this.head, target.clone().sub(this.head), TUNE.handRadius).hit) h.ghost = false;
    h.last.copy(target); h.touching = false; return true;
  }
  // Turn on the spot, around the head.
  turn(angle, headLocal) {
    const c = this.toWorld(headLocal);
    this.yaw += angle;
    this.pos.sub(c).applyAxisAngle(UP, angle).add(c);
    for (const h of this.hands) h.last.sub(c).applyAxisAngle(UP, angle).add(c);
    this.vel.applyAxisAngle(UP, angle);
    this.trail = [];
  }
  handTarget(local) {
    const p = this.toWorld(local).sub(this.head);
    if (p.length() > TUNE.armReach) p.setLength(TUNE.armReach);
    return p.add(this.head);
  }
  sweepHand(h, target, drop) {
    const delta = target.clone().sub(h.last); delta.y -= drop;
    const c = sphereCast(this.world, h.last, delta, TUNE.handRadius);
    if (!c.hit) return c;
    // let the hand creep along the surface a little
    const rest = h.last.clone().add(delta).sub(c.pos).projectOnPlane(c.normal).multiplyScalar(TUNE.slip);
    c.pos = sphereCast(this.world, c.pos, rest, TUNE.handRadius).pos;
    return c;
  }
  // Move the body, pushing it out of anything solid. With `vel`, also cancel speed into surfaces.
  moveBody(delta, headLocal, vel) {
    const steps = Math.max(1, Math.ceil(delta.length() / 0.08)), p = new Vector3();
    for (let s = 0; s < steps; s++) {
      this.pos.addScaledVector(delta, 1 / steps);
      for (let k = 0; k < 4; k++) {
        let moved = false;
        for (const [drop, r] of BODY) {
          this.toWorld(headLocal, p); p.y -= drop;
          const near = this.world.nearest(p), depth = r - near.d;
          if (depth <= 0) continue;
          const n = this.world.normal(p, near.prim);
          this.pos.addScaledVector(n, depth); moved = true;
          if (vel) {
            const into = vel.dot(n);
            if (into < 0) vel.addScaledVector(n, -into);
            if (n.y > 0.5) this.grounded = true;
          }
        }
        if (!moved) break;
      }
    }
    this.toWorld(headLocal, this.head);
  }

  update(dt, headLocal, handLocals) {
    if (dt <= 0) return;
    const { hands, vel } = this;
    this.toWorld(headLocal, this.head);

    // 1. Which hands hit something, and how far should each push the body?
    const drop = 2 * TUNE.gravity * dt * dt, push = [null, null];
    hands.forEach((h, i) => {
      const target = this.handTarget(handLocals[i]), speed = target.distanceTo(h.last) / dt;
      if (this.passing(h, target)) return;
      const c = this.sweepHand(h, target, drop);
      h.touching = c.hit;
      if (!c.hit) return;
      h.normal.copy(c.normal); h.prim = c.prim;
      h.impact = h.was ? 0 : speed;
      push[i] = (h.was ? h.last : c.pos).clone().sub(target);
    });

    // 2. Move the body. Two planted hands share the work.
    const move = new Vector3();
    for (const p of push) if (p) move.add(p);
    if (push[0] && push[1]) move.multiplyScalar(0.5);
    if (push[0] || push[1]) vel.set(0, 0, 0);
    this.moveBody(move, headLocal, null);

    // 3. Settle the hands where they really ended up.
    hands.forEach((h, i) => {
      const target = this.handTarget(handLocals[i]); if (h.ghost) { h.last.copy(target); return; }
      const c = this.sweepHand(h, target, 0);
      if (c.hit) { h.last.copy(c.pos); h.normal.copy(c.normal); h.prim = c.prim; h.touching = true; }
      else h.last.copy(target);
      if (h.touching && h.last.distanceTo(target) > TUNE.unstick) {
        const clear = !sphereCast(this.world, this.head, target.clone().sub(this.head), TUNE.handRadius).hit;
        if (clear) { h.last.copy(target); h.touching = false; }
      }
    });

    // 4. Remember how fast the body has been moving, and launch with it.
    this.trail.push({ dt, p: this.pos.clone() });
    let span = 0, i = this.trail.length - 1;
    while (i > 0 && span < TUNE.memory) span += this.trail[i--].dt;
    if (i > 0) this.trail.splice(0, i);
    if ((hands[0].touching || hands[1].touching) && span > 0) {
      const v = this.pos.clone().sub(this.trail[0].p).divideScalar(Math.max(span, TUNE.memory));
      if (v.length() > TUNE.minLaunch) vel.copy(v.multiplyScalar(TUNE.jumpBoost)).clampLength(0, TUNE.maxLaunch);
    }
    for (const h of hands) h.was = h.touching;

    // 5. Falling and sliding.
    this.grounded = false;
    vel.y -= TUNE.gravity * dt;
    this.moveBody(vel.clone().multiplyScalar(dt), headLocal, vel);
    if (this.grounded) {
      const flat = Math.hypot(vel.x, vel.z), k = Math.max(0, flat - TUNE.bodyFriction * TUNE.gravity * dt) / (flat || 1);
      vel.x *= k; vel.z *= k;
    }
  }
}
