import * as THREE from 'three';
import { World, island } from './world.js';
import { station } from './station.js';
import { Locomotion, sphereCast } from './locomotion.js';
import { Avatar, HEAD_LAYER, loadRobot } from './avatar.js';
import { VRInput, ScreenInput } from './input.js';
import { startSound, thump, rush } from './sound.js';

const $ = (id) => document.getElementById(id), canvas = $('view'), robot = loadRobot();
robot.catch(() => { $('note').textContent = 'The robot did not load. Check your connection and refresh the page.'; });
await Promise.race([Promise.all([document.fonts.load('800 40px "Saira Condensed"'), document.fonts.load('600 40px "Saira Condensed"')]).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); await robot;

const map = location.hash === '#island' ? island : station;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(0.8);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, 1, 0.04, 1200), rig = new THREE.Group(); rig.add(camera); scene.add(rig);
const world = new World(map.layout), tick = map.scenery(scene, world, renderer), loco = new Locomotion(world), avatar = new Avatar(scene, { self: true });
const vr = new VRInput(), flat = new ScreenInput(canvas), UP = new THREE.Vector3(0, 1, 0);
let mode = 'menu', fresh = true, last = 0, wasLocked = false, selfie = null; // selfie: the direction the see-yourself camera looks from

function setSelfie(on) { selfie = on ? loco.yaw : null; camera.layers[on ? 'enable' : 'disable'](HEAD_LAYER); }
function respawn(p) { loco.place(map.spawn.at, map.spawn.yaw, p.head, p.hands); }
function setMode(m) {
  if (m !== 'screen') setSelfie(false);
  mode = m; document.body.dataset.mode = m; flat.on = m === 'screen'; if (m !== 'screen') flat.release();
  camera.fov = m === 'menu' ? 52 : 80; resize();
}
function resize() {
  if (renderer.xr.isPresenting) return;
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

function step(time, frame) {
  const t = time / 1000, dt = Math.min(0.05, Math.max(0, t - last)); last = t; tick(t);
  const inVR = mode === 'vr' && frame, p = inVR ? vr.read(dt, frame, renderer.xr.getReferenceSpace()) : mode === 'screen' ? flat.read(dt, loco) : null;
  avatar.group.visible = !!p;
  if (p) {
    if (fresh || p.reset) { respawn(p); fresh = false; }
    if (p.moved) loco.rebase(p.head, p.hands); else { loco.toWorld(p.head, loco.head); p.back?.forEach((b, i) => b && loco.regrip(i, p.hands[i])); }
    if (p.turn) loco.turn(p.turn, p.head);
    loco.update(dt, p.head, p.hands);
    if (loco.head.y < map.floor) { thump('splash', 9); respawn(p); }
    loco.hands.forEach((h, i) => { if (h.impact > 0.3) { thump(h.prim.sound, h.impact, i ? 0.5 : -0.5); if (inVR) vr.buzz(i, h.impact); } h.impact = 0; });
    rush(loco.vel.length());
    rig.position.copy(loco.pos); rig.rotation.y = loco.yaw;
    if (!inVR) { camera.position.copy(p.head); camera.quaternion.copy(p.quat); }
    const turn = new THREE.Quaternion().setFromAxisAngle(UP, loco.yaw), look = new THREE.Vector3(0, 0, -1).applyQuaternion(p.quat);
    if (Math.hypot(look.x, look.z) > 0.25) avatar.yaw = Math.atan2(-look.x, -look.z);
    avatar.update(dt, loco.head, loco.yaw + (avatar.yaw || 0), loco.hands, p.quats.map((q) => turn.clone().multiply(q)), turn.clone().multiply(p.quat),
      loco.head.y - sphereCast(world, loco.head, new THREE.Vector3(0, -1.5, 0), 0.08).pos.y + 0.08, loco.vel, p.curls);
    if (selfie !== null && !inVR) { // stand in front and look back; turning the robot shows its other sides
      camera.position.set(0.35, 0.05, -1.45).applyAxisAngle(UP, selfie - loco.yaw).add(p.head); camera.lookAt(loco.head.x, loco.head.y - 0.15, loco.head.z);
    }
  } else if (mode === 'menu') {
    rig.position.set(0, 0, 0); rig.rotation.y = 0; rig.updateMatrixWorld(); map.menu(t, innerWidth > innerHeight, camera);
  }
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(step);

// ---------- buttons ----------
addEventListener('hashchange', () => location.reload());
$('screen').onclick = () => {
  startSound(); if (mode === 'menu') setMode('screen');
  if (!flat.touch) { wasLocked = false; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* mouse still works without the lock */ } }
};
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) wasLocked = true; else if (wasLocked && mode === 'screen') { setMode('menu'); $('screen').textContent = 'Keep playing'; }
});
addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat && mode === 'screen') setSelfie(selfie === null); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && mode === 'screen') { setMode('menu'); $('screen').textContent = 'Keep playing'; } });

const vrBtn = $('vr'), note = $('note'), inApp = new URLSearchParams(location.search).has('app'); // the installed app opens index.html?app
function noVR(msg) { vrBtn.disabled = true; note.textContent = msg; $('screen').classList.add('main'); }
if (!navigator.xr) noVR('To play in VR, open this page in a headset’s browser, such as Quest Browser.');
else navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
  if (!ok) return noVR('No headset found. Open this page in your headset’s browser to play in VR.');
  vrBtn.disabled = false; note.textContent = 'Clear some space around you. You will be swinging your arms.';
  if (inApp) enterVR(); // opening the app counts as pressing the button
}, () => noVR('VR is blocked on this page. It needs to run from its own web address.'));
async function enterVR() {
  startSound(); if (renderer.xr.isPresenting) return;
  try {
    const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    s.addEventListener('end', () => { setMode('menu'); fresh = true; });
    for (const e of ['selectstart', 'squeezestart']) s.addEventListener(e, startSound); // sound may only begin after a button press
    vr.start(); await renderer.xr.setSession(s); renderer.xr.getReferenceSpace()?.addEventListener('reset', () => { vr.moved = true; });
    fresh = true; setMode('vr');
  } catch (e) { note.textContent = inApp ? 'Press Enter VR to start.' : 'VR did not start: ' + e.message; }
}
vrBtn.onclick = enterVR;

// ---------- touch ----------
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) {
  flat.touch = true; document.body.classList.add('touch'); const ids = new Map();
  canvas.addEventListener('pointerdown', (e) => ids.set(e.pointerId, { x: e.clientX, y: e.clientY, move: e.clientX < innerWidth * 0.42 }));
  addEventListener('pointermove', (e) => {
    const q = ids.get(e.pointerId); if (!q) return;
    if (q.move) flat.stick.set((e.clientX - q.x) / 55, 0, (e.clientY - q.y) / 55).clampLength(0, 1);
    else { flat.aim((e.clientX - q.x) * 0.006, (e.clientY - q.y) * 0.006); q.x = e.clientX; q.y = e.clientY; }
  });
  const up = (e) => { if (ids.get(e.pointerId)?.move) flat.stick.set(0, 0, 0); ids.delete(e.pointerId); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  $('tJump').onpointerdown = () => flat.jump();
  $('tClimb').onpointerdown = () => { flat.grab = [true, true]; };
  $('tClimb').onpointerup = $('tClimb').onpointercancel = $('tClimb').onpointerleave = () => { flat.grab = [false, false]; };
  $('tMenu').onclick = () => { setMode('menu'); $('screen').textContent = 'Keep playing'; };
}
setMode('menu'); document.body.classList.add('ready');
globalThis.game = { loco, world, flat, vr, get mode() { return mode; } }; // handy in the console
