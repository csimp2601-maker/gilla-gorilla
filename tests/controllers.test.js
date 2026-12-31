// Pretend controllers: every button, plus the awkward moments (tracking lost, recentred, unplugged).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';
import { World } from '../js/world.js';
import { station } from '../js/station.js';
import { Locomotion } from '../js/locomotion.js';
import { VRInput } from '../js/input.js';
const V = (x, y, z) => new Vector3(x, y, z), world = new World(station.layout);
const pad = () => ({ buttons: Array.from({ length: 6 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0], hapticActuators: [{ log: [], pulse(...a) { this.log.push(a); return Promise.resolve(true); } }] });
function headset() {
  const h = { head: V(0, 1.6, 0), on: true, src: ['left', 'right'].map((handedness, i) => ({ handedness, gripSpace: 'g' + i, targetRaySpace: 'r' + i, gamepad: pad(), at: V(i ? 0.25 : -0.25, 1.2, -0.3), ok: true })) };
  const pose = (p) => ({ transform: { position: p.clone(), orientation: new Quaternion() } });
  h.frame = { session: { get inputSources() { return h.src; } }, getViewerPose: () => h.on ? pose(h.head) : null, getPose: (s) => { const c = h.src.find((x) => x.gripSpace === s || x.targetRaySpace === s); return c.ok ? pose(c.at) : null; } };
  h.vr = new VRInput(); h.loco = new Locomotion(world); h.p = h.vr.read(1 / 72, h.frame, 0); h.loco.place(station.spawn.at, station.spawn.yaw, h.p.head, h.p.hands);
  h.step = (n = 1) => { let p; for (let i = 0; i < n; i++) { p = h.vr.read(1 / 72, h.frame, 0); if (!p) continue; if (p.moved) h.loco.rebase(p.head, p.hands); else { h.loco.toWorld(p.head, h.loco.head); p.back.forEach((b, k) => b && h.loco.regrip(k, p.hands[k])); } if (p.turn) h.loco.turn(p.turn, p.head); h.loco.update(1 / 72, p.head, p.hands); } return p; };
  h.step(72); return h;
}
test('each controller drives its own hand', () => {
  const h = headset(), a = h.step().hands.map((v) => v.clone()); h.src[1].at.y += 0.2; const b = h.step().hands;
  assert.ok(Math.abs(b[1].y - a[1].y - 0.2) < 1e-6); assert.ok(b[0].distanceTo(a[0]) < 1e-6);
});
test('A and X go back to the start, once per press', () => {
  for (const i of [0, 1]) { const h = headset(); h.src[i].gamepad.buttons[4].pressed = true; assert.equal(h.step().reset, true); assert.equal(h.step().reset, false); h.src[i].gamepad.buttons[4].pressed = false; h.step(); h.src[i].gamepad.buttons[4].pressed = true; assert.equal(h.step().reset, true); }
});
test('the right stick snaps once, and B or Y switches to smooth turning', () => {
  const h = headset(), g = h.src[1].gamepad; g.axes[2] = 1; assert.ok(Math.abs(h.step().turn + Math.PI / 6) < 1e-9); assert.equal(h.step().turn, 0); g.axes[2] = 0; h.step(); g.axes[2] = -1; assert.ok(h.step().turn > 0.5);
  h.src[0].gamepad.buttons[5].pressed = true; h.step(); const a = h.step().turn; assert.ok(a > 0 && a < 0.05); assert.ok(h.step().turn > 0);
});
test('trigger and grip close the fingers', () => {
  const h = headset(); h.src[0].gamepad.buttons[0].value = 0.5; h.src[0].gamepad.buttons[1].value = 1; assert.deepEqual(h.step().curls, [[0.5, 1], [0, 0]]);
});
test('a hit buzzes the hand that made it, and a missing controller does not crash', () => {
  const h = headset(); h.vr.buzz(1, 2); assert.equal(h.src[1].gamepad.hapticActuators[0].log.length, 1); assert.equal(h.src[0].gamepad.hapticActuators[0].log.length, 0); h.src = []; h.step(); h.vr.buzz(0, 2); h.vr.buzz(1, 2);
});
test('losing a controller and finding it again never throws you', () => {
  for (const gone of [(h) => { h.src[1].ok = false; }, (h) => { h.kept = h.src; h.src = []; }]) {
    const h = headset(), at = h.loco.head.clone(); gone(h); h.step(40); assert.ok(h.loco.head.distanceTo(at) < 0.05, 'moved while it was gone');
    if (h.kept) h.src = h.kept; h.src[1].ok = true; h.src[1].at.set(0.3, 0.2, -0.3); h.step(20); assert.ok(h.loco.head.distanceTo(at) < 0.05, `thrown to ${h.loco.head.toArray()}`); // it comes back below the floor
    h.src[1].at.set(0.25, 1.2, -0.3); h.step(20); assert.ok(h.loco.head.distanceTo(at) < 0.05);
    const y = h.loco.head.y; for (let t = 0; t < 14; t++) { h.src.forEach((c) => { c.at.y -= 0.05; }); h.step(); } assert.ok(h.loco.head.y > y + 0.15, 'both hands still push you up afterwards');
  }
});
test('recentring, or taking the headset off, leaves you where you were', () => {
  const h = headset(), at = h.loco.head.clone(); h.head.set(2.5, 1.4, -3); h.src.forEach((c) => c.at.add(V(2.5, -0.2, -3))); h.step(30); assert.ok(h.loco.head.distanceTo(at) < 0.1, `now at ${h.loco.head.toArray()}`);
  h.on = false; h.step(50); h.on = true; h.step(30); assert.ok(h.loco.head.distanceTo(at) < 0.1);
});
