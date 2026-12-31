// Two ways to play. Both only ever say where the head and hands are;
// js/locomotion.js does the rest, so the physics is the same in and out of VR.
import * as THREE from 'three';
import { sphereCast } from './locomotion.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const pose = () => ({ head: V(0, 1.6, 0), quat: new THREE.Quaternion(), hands: [V(-0.28, 1.2, -0.3), V(0.28, 1.2, -0.3)], quats: [new THREE.Quaternion(), new THREE.Quaternion()], curls: [[0, 0], [0, 0]], back: [false, false], moved: false, turn: 0, reset: false });
const ROLL = [0.6, -0.6].map((r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, r)));

export class VRInput {
  constructor() { this.p = pose(); this.smooth = false; this.armed = true; this.pads = [null, null]; this.start(); }
  start() { this.held = {}; this.seen = [false, false]; this.armed = true; this.moved = false; } // call for every new session
  read(dt, frame, space) {
    const p = this.p, view = frame.getViewerPose(space); p.turn = 0; p.reset = false; p.back = [false, false];
    if (!view) { this.seen = [false, false]; return null; } // headset off or tracking lost
    const at = view.transform.position; p.moved = this.moved || p.head.distanceTo(at) > 0.5; this.moved = false; // recentred, or tracking jumped
    const found = [false, false], live = [false, false];
    p.head.copy(at); p.quat.copy(view.transform.orientation);
    for (const src of frame.session.inputSources) {
      const i = src.handedness === 'left' ? 0 : src.handedness === 'right' ? 1 : -1; if (i < 0 || src.hand) continue;
      const grip = src.gripSpace && frame.getPose(src.gripSpace, space), ray = frame.getPose(src.targetRaySpace, space);
      if (grip && ray) {
        p.quats[i].copy(ray.transform.orientation);
        p.hands[i].copy(grip.transform.position).add(V(0, 0, -0.05).applyQuaternion(p.quats[i])); // palm sits a little ahead of the controller
        p.quats[i].multiply(ROLL[i]); found[i] = true;
      }
      const pad = this.pads[i] = src.gamepad; if (!pad) continue; live[i] = true;
      p.curls[i] = [pad.buttons[0]?.value || 0, pad.buttons[1]?.value || 0]; // trigger and grip close the fingers
      const pressed = (b) => { const k = i + ':' + b, now = !!pad.buttons[b]?.pressed, edge = now && !this.held[k]; this.held[k] = now; return edge; };
      if (pressed(4)) p.reset = true;                              // A or X
      if (pressed(5)) this.smooth = !this.smooth;                  // B or Y
      if (i === 1) {
        const x = pad.axes[2] ?? pad.axes[0] ?? 0;
        if (this.smooth) p.turn = Math.abs(x) > 0.2 ? -x * 2.4 * dt : 0;
        else if (this.armed && Math.abs(x) > 0.7) { p.turn = -Math.sign(x) * Math.PI / 6; this.armed = false; }
        else if (Math.abs(x) < 0.4) this.armed = true;
      }
    }
    for (const i of [0, 1]) {
      p.back[i] = found[i] && !this.seen[i]; this.seen[i] = found[i]; // just came back into view
      if (!found[i]) { p.hands[i].set(i ? 0.25 : -0.25, -0.45, -0.2).applyAxisAngle(UP, Math.atan2(...((f) => [-f.x, -f.z])(V(0, 0, -1).applyQuaternion(p.quat)))).add(p.head); p.back[i] = true; } // rest it by your side
      if (!live[i]) { this.pads[i] = null; p.curls[i] = [0, 0]; for (const b of [4, 5]) this.held[i + ':' + b] = false; }
    }
    return p;
  }
  buzz(i, strength) {
    const pad = this.pads[i], act = pad?.hapticActuators?.[0], k = Math.min(1, 0.25 + strength * 0.12);
    try { (act?.pulse ? act.pulse(k, 35) : pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 35, strongMagnitude: k, weakMagnitude: k }))?.catch?.(() => {}); } catch { /* no rumble on this controller */ }
  }
}

// Mouse, keyboard or touch: swings pretend arms so the same physics can be tried without a headset.
export class ScreenInput {
  constructor(canvas) {
    this.p = pose(); this.pitch = -0.08; this.look = 0; this.keys = new Set(); this.grab = [false, false]; this.stick = V();
    this.phase = 0; this.jumpT = -1; this.on = false; this.reset = false;
    this.arm = [0, 1].map(() => ({ off: V(), t: -1, stage: 0, from: V(), dir: V() }));
    addEventListener('keydown', (e) => { if (!this.on) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat && e.code === 'Space') this.jump(); if (e.code === 'KeyR') this.reset = true; this.keys.add(e.code); });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    addEventListener('mousemove', (e) => { if (this.on && !this.touch) this.aim(e.movementX * 0.0023, e.movementY * 0.0023); });
    canvas.addEventListener('mousedown', (e) => { if (this.on && !this.touch) this.grab[e.button === 2 ? 1 : 0] = true; });
    addEventListener('mouseup', (e) => { if (!this.touch) this.grab[e.button === 2 ? 1 : 0] = false; });
    addEventListener('contextmenu', (e) => { if (this.on) e.preventDefault(); });
  }
  release() { this.keys.clear(); this.grab = [false, false]; this.stick.set(0, 0, 0); }
  aim(x, y) { this.look -= x; this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch - y)); }
  jump() { if (this.jumpT < 0) this.jumpT = 0; }
  read(dt, loco) {
    const p = this.p, k = (...c) => c.some((x) => this.keys.has(x)) ? 1 : 0;
    const wish = V(k('KeyD') - k('KeyA'), 0, k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp')).add(this.stick).clampLength(0, 1), go = wish.length();
    p.turn = this.look + (k('ArrowLeft', 'KeyQ') - k('ArrowRight', 'KeyE')) * 2.2 * dt; this.look = 0; p.reset = this.reset; this.reset = false;
    p.quat.setFromEuler(new THREE.Euler(this.pitch, 0, 0));
    const fwd = V(0, 0, -1).applyQuaternion(p.quat), flat = V(0, 0, -1);
    const planted = loco.grounded || loco.hands[0].touching || loco.hands[1].touching;
    // a little steering in the air, to make up for not having real arms
    if (go && !loco.grounded) { const a = wish.clone().applyAxisAngle(UP, loco.yaw), v = loco.vel; if (V(v.x, 0, v.z).dot(a) < 3.2) v.addScaledVector(a, 6 * dt); }
    this.phase = go ? (this.phase + dt * (k('ShiftLeft', 'ShiftRight') || this.touch ? 2.5 : 1.9)) % 1 : 0.55;
    if (this.jumpT >= 0 && (this.jumpT += dt) > 0.32) this.jumpT = -1;

    // what is in front of us? keep resting hands off a close wall, and only climb when something is in reach
    const probe = (d) => sphereCast(loco.world, loco.head, d.clone().applyAxisAngle(UP, loco.yaw), 0.06);
    const ahead = probe(V(0, 0, -0.55)), room = ahead.hit ? ahead.pos.distanceTo(loco.head) : 0.55, restZ = -Math.max(0, Math.min(0.36, room - 0.08));
    const seen = this.grab[0] || this.grab[1] ? probe(fwd.clone().multiplyScalar(0.9)) : null, wall = seen?.hit && seen.normal.y < 0.6;

    this.arm.forEach((a, i) => {
      const side = i ? 1 : -1, want = V(side * 0.27, -0.36, restZ); let quick = 14;
      const busy = (this.grab[i] && seen?.hit) || (a.t >= 0);
      if (this.jumpT >= 0) { // crouch the hands, then shove down and away from where we want to go
        const t = this.jumpT; quick = 0;
        want.set(side * 0.24, -0.5, 0).addScaledVector(wish, 0.2);
        if (t > 0.05) { const s = Math.min(1, (t - 0.05) / 0.13); want.y -= 0.62 * s; want.addScaledVector(wish, -0.5 * s); }
        if (t > 0.2) { want.set(side * 0.27, -0.36, restZ); quick = 14; }
        a.t = -1;
      } else if (busy) { // reach where we look; once something is touched, haul past it
        if (a.t < 0) { a.t = this.grab[1 - i] && this.arm[1 - i].t >= 0 && this.arm[1 - i].t < 0.2 ? -1 : 0; a.stage = 0; if (a.t < 0) { a.off.lerp(want, 1 - Math.exp(-dt * 14)); p.hands[i].copy(p.head).add(a.off); return; } }
        a.t += dt; quick = 0;
        const h = loco.hands[i];
        if (a.stage === 0) {
          want.copy(fwd).multiplyScalar(0.95); want.x += side * 0.13;
          if (wall) { want.y = Math.min(0.7, want.y + 0.35); if (a.t < 0.09) want.z = Math.max(want.z, restZ); } // lift the hand first, then slap
          want.lerpVectors(a.off, want, Math.min(1, dt * 24));
          if (h.touching) {
            const n = h.normal.clone().applyAxisAngle(UP, -loco.yaw);
            a.dir.copy(n.y > 0.6 ? V(0, -0.72, 0).addScaledVector(flat, -0.7) : V(0, -1, 0)).addScaledVector(n, -0.12).normalize(); a.stage = 1; a.t = 0; want.copy(a.off);
          } else if (a.t > 0.24) { a.stage = 2; a.t = 0; }
        } else if (a.stage === 1) { want.copy(a.off).addScaledVector(a.dir, 4.3 * dt); if (a.t > 0.23) { a.stage = 2; a.t = 0; } }
        else { quick = 22; if (a.t > 0.1) a.t = -1; }
      } else if (go && planted) { // knuckle-run: one hand pushes back while the other swings forward
        quick = 0; const f = (this.phase + i * 0.5) % 1, push = f < 0.52, s = push ? f / 0.52 : (f - 0.52) / 0.48;
        want.set(side * 0.24, push ? -0.74 : -0.74 + Math.sin(s * Math.PI) * 0.3, -0.06).addScaledVector(wish, push ? 0.46 - 0.92 * s : -0.46 + 0.92 * s);
        want.lerpVectors(a.off, want, Math.min(1, dt * 45));
      }
      if (quick) a.off.lerp(want, 1 - Math.exp(-dt * quick)); else a.off.copy(want);
      p.hands[i].copy(p.head).add(a.off);
      p.quats[i].setFromEuler(new THREE.Euler(this.pitch * 0.5 + 0.15, 0, 0)).multiply(ROLL[i]);
    });
    return p;
  }
}
