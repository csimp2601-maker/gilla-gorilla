// Scripted hands against the real island: node's version of putting the headset on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { World } from '../js/world.js';
import { station } from '../js/station.js';
import { Locomotion, sphereCast, TUNE } from '../js/locomotion.js';
const V = (x, y, z) => new Vector3(x, y, z), HEAD = V(0, 1.6, 0), world = new World();
const rest = () => [V(-0.25, 1.3, -0.3), V(0.25, 1.3, -0.3)];
function start(at, hz = 72) {
  const g = new Locomotion(world), hands = rest(); g.place(at, 0, HEAD, hands);
  const run = (sec, f = () => {}) => { let top = -99; for (let t = 0; t < sec; t += 1 / hz) { f(t, hands); g.update(1 / hz, HEAD, hands); top = Math.max(top, g.head.y); } return top; };
  run(1); return { g, hands, run };
}
const OPEN = V(0, 1, 26);

test('rests on the ground without sinking or drifting', () => {
  const { g, run } = start(OPEN); const p = g.head.clone(); run(3);
  assert.ok(Math.abs(g.head.y - 0.6) < 0.01, `head at ${g.head.y}`); assert.ok(g.head.distanceTo(p) < 0.01);
});
test('a sphere cast never passes through a thin plank', () => {
  const c = sphereCast(world, V(-3.1, 12, -4), V(0, -30, 0), 0.06); assert.ok(c.hit); assert.ok(Math.abs(c.pos.y - 9.31) < 0.01, `stopped at ${c.pos.y}`);
});
for (const hz of [60, 72, 90, 120]) test(`jump height feels the same at ${hz} Hz`, () => {
  const { g, run } = start(OPEN, hz);
  const top = run(1.2, (t, h) => h.forEach((v) => { v.y = 1.3 - Math.min(0.75, t * 4.5); }));
  assert.ok(top > 1.4 && top < 2.6, `head peaked at ${top.toFixed(2)}`);
});
test('pushing one hand back moves you forward', () => {
  const { g, run } = start(OPEN); 
  run(0.6, (t, h) => h[0].set(-0.25, 1.3 - Math.min(0.36, t * 1.5), -0.4)); const z = g.head.z;
  run(0.3, (t, h) => h[0].set(-0.25, 0.94, -0.4 + t * 2.5)); assert.ok(z - g.head.z > 0.45, `moved ${z - g.head.z}`);
});
test('squeezing a trunk with both hands holds you up', () => {
  const g = new Locomotion(world), trunk = world.prims.find((p) => p.mat === 'bark' && p.dims[2] > 2.5 && p.dims[0] < 0.6);
  const c = trunk.pos, hands = [V(-0.7, 1.6, -0.62), V(0.7, 1.6, -0.62)]; g.place(V(c.x, c.y, c.z + 0.62), 0, HEAD, hands);
  for (let i = 0; i < 144; i++) { const s = Math.max(0.05, 0.7 - i * 0.05); hands[0].x = -s; hands[1].x = s; g.update(1 / 72, HEAD, hands); }
  assert.ok(g.hands[0].touching && g.hands[1].touching); assert.ok(g.head.y > c.y - 0.5, `slid ${c.y - g.head.y}`);
});
test('launch speed is capped, and wild flailing never gets inside anything', () => {
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  for (const at of [OPEN, V(-16.95, 1, -4), V(2.6, 3, -1), V(-9.4, 1, 12)]) {
    const { g, run } = start(at);
    run(25, (t, h) => { h.forEach((v) => { v.x += r() * 0.35; v.y += r() * 0.35; v.z += r() * 0.35; v.sub(HEAD).clampLength(0, 0.9).add(HEAD); });
      assert.ok(Number.isFinite(g.head.x)); assert.ok(world.nearest(g.head).d > 0, `head inside something at ${g.head.toArray()}`);
      if (g.hands.some((x) => x.touching)) assert.ok(g.vel.length() < TUNE.maxLaunch + 0.5); });
  }
});
test('the station: start is clear, and flailing around it never gets inside anything', () => {
  const deck = new World(station.layout); assert.ok(deck.nearest(station.spawn.at).d > 0.5);
  let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  for (const at of [station.spawn.at, V(-15.7, 1, 13), V(17, 1, 0), V(-6, 1, 14), V(3, 8, -8), V(16.5, 5.5, 15.6)]) {
    const g = new Locomotion(deck), h = rest(); g.place(at, 0, HEAD, h);
    for (let i = 0; i < 1100; i++) { h.forEach((v) => { v.x += r() * 0.35; v.y += r() * 0.35; v.z += r() * 0.35; v.sub(HEAD).clampLength(0, 0.9).add(HEAD); }); g.update(1 / 72, HEAD, h);
      if (g.head.y < station.floor) g.place(at, 0, HEAD, h); assert.ok(deck.nearest(g.head).d > 0, `head inside something at ${g.head.toArray()}`); }
  }
});
