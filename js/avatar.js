// The robot. The shape comes from models/robot.bin, made by art/build.py; this file colours it, poses it and brings it to life.
import * as THREE from 'three';
import { card } from './surface.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), DOWN = V(0, -1, 0), Q = () => new THREE.Quaternion();

export const HEAD_LAYER = 3; // your own camera skips this layer, so you never see the inside of your head
export const TEAMS = { // main paint, second paint, light panels, lights, number
  ember: { main: '#f03a08', trim: '#131a4a', pale: '#efe9df', glow: '#5fe9ff', ink: '#ffffff' },
  volt: { main: '#8fd60f', trim: '#3a0f80', pale: '#eef2e2', glow: '#ff6bee', ink: '#ffffff' },
  royal: { main: '#5a1bd6', trim: '#ffab00', pale: '#e9e3fa', glow: '#7dffc4', ink: '#1c0b45' },
  frost: { main: '#dfe5ee', trim: '#d00c36', pale: '#262c3b', glow: '#ff9340', ink: '#ffffff' },
};
const UPPER = 0.4, LOWER = 0.42, SHOULDER = [0.244, -0.128, 0.004], NECK_LOW = V(0, -0.168, 0.2), NECK_HIGH = V(0, -0.195, 0.115), SKULL = V(0, -0.098, 0.085), RINGS = 4;
const FINGERS = [[-0.0368, 0.95, 0.12], [-0.0123, 1.05, 0.04], [0.0123, 0.99, -0.04], [0.0368, 0.83, -0.12]]; // across the palm, size, splay

// ---------- loading ----------
let model;
export async function loadRobot() {
  if (model) return;
  const at = (f) => new URL('../models/' + f, import.meta.url), loader = new THREE.TextureLoader();
  const tex = async (f) => { const t = await loader.loadAsync(at(f).href); t.flipY = false; t.anisotropy = 4; return t; };
  const get = async () => { const r = await fetch(at('robot.bin')); if (!r.ok) throw new Error('robot.bin ' + r.status); return r.arrayBuffer(); };
  const [buf, normal, mask, surf] = await Promise.all([get(), tex('robot-normal.webp'), tex('robot-mask.webp'), tex('robot-surface.webp')]);
  const n = new Uint32Array(buf, 0, 1)[0], index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n;
  const open = (e) => ({ ...e, pos: new Uint16Array(buf, o + e.p, e.n * 3), nor: new Int8Array(buf, o + e.q, e.n * 3), uv: new Uint16Array(buf, o + e.u, e.n * 2), idx: new Uint16Array(buf, o + e.i, e.t) });
  const each = (list) => Object.fromEntries(Object.entries(list).map(([k, e]) => [k, open(e)]));
  model = { parts: each(index.parts), patches: each(index.patches), normal, mask, surf, geo: {} };
}

// ---------- skeleton: every piece is stiff and hangs off one bone ----------
const BONES = ['head', 'neck', 'body', ...Array.from({ length: RINGS }, (_, i) => 'ring' + i), 'hips'];
for (const s of ['L', 'R']) { BONES.push('shoulder' + s, 'upper' + s, 'elbow' + s, 'lower' + s, 'hand' + s); for (let f = 0; f < 4; f++) for (let k = 0; k < 3; k++) BONES.push(`f${f}${k}${s}`); BONES.push('t0' + s, 't1' + s); }
const pieces = { head: [['head', 'head'], ['neck', 'neck']], rest: [['body', 'body'], ['hips', 'hips', 1, V(0, 0.096, 0)]] };
for (let i = 0; i < RINGS; i++) pieces.rest.push(['waist', 'ring' + i, 1 - i * 0.03]);
for (const s of ['L', 'R']) {
  for (const [p, b] of [['shoulder', 'shoulder'], ['upper', 'upper'], ['elbow', 'elbow'], ['fore', 'lower'], ['palm', 'hand']]) pieces.rest.push([p, b + s]);
  FINGERS.forEach(([, size], f) => { for (let k = 0; k < 3; k++) pieces.rest.push(['finger' + (k + 1), `f${f}${k}${s}`, size]); });
  pieces.rest.push(['finger1', 't0' + s, 1.12], ['finger3', 't1' + s, 1.2]);
}
const marks = { face: [['face', 'head']], no: [['chest', 'body'], ['back', 'body'], ['arm', 'shoulderR'], ['arm', 'shoulderL']] };
function shape(name) { // one mesh from many pieces, shared by every robot
  if (model.geo[name]) return model.geo[name];
  const list = pieces[name] || marks[name], src = pieces[name] ? model.parts : model.patches, P = [], N = [], U = [], B = [], I = [];
  for (const [part, bone, size = 1, move = V()] of list) {
    const e = src[part], b = BONES.indexOf(bone), flip = bone.endsWith('L') ? -1 : 1, base = P.length / 3, keep = name === 'no' && flip < 0; // keep: numbers must not read backwards
    for (let i = 0; i < e.n; i++) {
      const [x, y, z] = [0, 1, 2].map((k) => (e.lo[k] + e.pos[i * 3 + k] / 65535 * e.span) * size + move.getComponent(k));
      P.push(x * flip, y, z); N.push(e.nor[i * 3] / 127 * flip, e.nor[i * 3 + 1] / 127, e.nor[i * 3 + 2] / 127); const u = e.uv[i * 2] / 65535; U.push(keep ? 1 - u : u, e.uv[i * 2 + 1] / 65535); B.push(b, 0, 0, 0);
    }
    for (let i = 0; i < e.t; i += 3) I.push(base + e.idx[i], base + e.idx[i + (flip < 0 ? 2 : 1)], base + e.idx[i + (flip < 0 ? 1 : 2)]);
  }
  const g = new THREE.BufferGeometry(), n = P.length / 3, W = new Float32Array(n * 4); for (let i = 0; i < n; i++) W[i * 4] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(B, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.setIndex(I); return (model.geo[name] = g);
}

// ---------- paint ----------
// mask: which paint goes where (all three at once means a light); surface: brightness, roughness, metal; normal: bumps, plus contact shadow in blue
function coat(team) {
  const m = new THREE.MeshStandardMaterial({ normalMap: model.normal, envMapIntensity: 1.35 }), c = TEAMS[team];
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uMask: { value: model.mask }, uSurf: { value: model.surf }, uMain: { value: new THREE.Color(c.main) }, uTrim: { value: new THREE.Color(c.trim) }, uPale: { value: new THREE.Color(c.pale) }, uGlow: { value: new THREE.Color(c.glow) } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMask,uSurf;uniform vec3 uMain,uTrim,uPale,uGlow;')
      .replace('#include <map_fragment>', `vec3 pk=texture2D(uMask,vNormalMapUv).rgb,sf=texture2D(uSurf,vNormalMapUv).rgb,nm=texture2D(normalMap,vNormalMapUv).rgb;
        float lit=smoothstep(.3,.95,min(pk.r,min(pk.g,pk.b)));pk*=1.-lit;float bare=max(0.,1.-pk.r-pk.g-pk.b-lit),shade=nm.b;
        diffuseColor.rgb=(uMain*pk.r+uTrim*pk.g+uPale*pk.b+vec3(.92,.97,1.1)*bare)*sf.r*sf.r*1.3;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sf.g;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=sf.b;')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN=vec3(nm.xy*2.-1.,0.);mapN.z=sqrt(max(.01,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=uGlow*lit*2.1;')
      .replace('#include <aomap_fragment>', `float spec=clamp(pow(saturate(dot(geometryNormal,geometryViewDir))+shade,exp2(-16.*roughnessFactor-1.))-1.+shade,0.,1.);
        reflectedLight.indirectDiffuse*=shade;reflectedLight.indirectSpecular*=spec;reflectedLight.directDiffuse*=mix(shade,1.,.45);reflectedLight.directSpecular*=mix(shade,1.,.3);
        float rim=pow(1.-saturate(dot(geometryNormal,geometryViewDir)),4.);reflectedLight.indirectDiffuse+=rim*shade*(diffuseColor.rgb*.5+vec3(.05,.07,.12))*(.6+.4*normal.y);`);
  };
  return m;
}
const FACES = 4; // open, half shut, shut, smiling
function face(color) {
  const t = card(1, 0.33 * FACES, 512, (x, W, H) => {
    const h = H / FACES; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.lineCap = 'round'; x.lineJoin = 'round';
    for (let f = 0; f < FACES; f++) for (const s of [-1, 1]) {
      x.save(); x.beginPath(); x.rect(0, f * h, W, h); x.clip(); x.translate(W / 2 + s * W * 0.225, (f + 0.5) * h); x.scale(s, 1); x.shadowColor = color; x.fillStyle = x.strokeStyle = color; x.beginPath();
      if (f === 3) { x.lineWidth = h * 0.13; x.moveTo(-W * 0.085, h * 0.12); x.quadraticCurveTo(0, -h * 0.34, W * 0.085, h * 0.12); }
      else { const k = [1, 0.45, 0.06][f], pts = [[-0.105, 0.20], [-0.105, -0.02], [0.095, -0.27], [0.105, 0.04], [0.045, 0.20]]; pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * W, (b * k + 0.05 * (1 - k)) * h)); x.closePath(); x.lineWidth = h * 0.05; }
      for (const blur of [h * 0.22, h * 0.07]) { x.shadowBlur = blur; if (f < 3) x.fill(); x.stroke(); }
      x.shadowBlur = 0; x.strokeStyle = x.fillStyle = '#ffffff'; x.globalAlpha = 0.6; x.lineWidth *= f === 3 ? 0.45 : 0.1; if (f < 3) x.fill(); x.stroke(); x.restore();
    }
    x.fillStyle = '#0007'; for (let y = 0; y < H; y += 5) x.fillRect(0, y, W, 1.6);
  });
  t.flipY = false; t.repeat.set(1, 1 / FACES); return new THREE.MeshBasicMaterial({ map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
}
const number = (text, ink) => { const t = card(1, 0.8, 256, (x, W, H) => { x.fillStyle = ink; x.font = `800 ${H * 1.05}px "Saira Condensed", Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H * 0.54); }); t.flipY = false; return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.42, polygonOffset: true, polygonOffsetFactor: -2 }); };

export class Avatar {
  constructor(scene, { team = 'ember', no = '07', self = false } = {}) {
    this.group = new THREE.Group(); scene.add(this.group); const b = this.b = {}, bones = BONES.map((n) => { b[n] = new THREE.Bone(); b[n].rotation.order = 'YXZ'; return b[n]; });
    const hang = (kid, on, x = 0, y = 0, z = 0) => { b[on].add(b[kid]); b[kid].position.set(x, y, z); };
    for (const n of ['head', 'neck', 'body']) this.group.add(b[n]);
    for (let i = 0; i < RINGS; i++) hang('ring' + i, i ? 'ring' + (i - 1) : 'body', 0, i ? -0.027 : -0.452, i ? 0 : -0.014);
    hang('hips', 'ring' + (RINGS - 1), 0, -0.026, 0);
    this.arms = ['L', 'R'].map((s, i) => {
      const side = i ? 1 : -1; for (const n of ['shoulder', 'upper', 'elbow', 'lower', 'hand']) this.group.add(b[n + s]);
      FINGERS.forEach(([x, size, splay], f) => { hang(`f${f}0${s}`, 'hand' + s, x * side, 0, -0.052); b[`f${f}0${s}`].rotation.y = splay * side; hang(`f${f}1${s}`, `f${f}0${s}`, 0, 0, -0.043 * size); hang(`f${f}2${s}`, `f${f}1${s}`, 0, 0, -0.031 * size); });
      hang('t0' + s, 'hand' + s, -0.047 * side, -0.006, -0.004); hang('t1' + s, 't0' + s, 0, 0, -0.048);
      return { s, side, quat: Q(), curl: [0.4, 0.4], shoulder: b['shoulder' + s], upper: b['upper' + s], elbow: b['elbow' + s], lower: b['lower' + s], hand: b['hand' + s] };
    });
    const skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), paint = coat(team), c = TEAMS[team]; this.eyes = face(c.glow);
    const add = (name, mat, order = 0) => { const m = new THREE.SkinnedMesh(shape(name), mat); m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; };
    const mine = [add('head', paint), add('face', this.eyes, 2)]; add('rest', paint); add('no', number(no, c.ink), 1);
    if (self) for (const m of mine) m.layers.set(HEAD_LAYER);
    this.stand = 0; this.sway = V(); this.t = Math.random() * 9; this.blink = 2; this.mood = 0;
  }
  // head/hand positions and rotations are all in world space
  // `clear` is how far the floor is below the head: near it the robot crouches on all fours, high up it hangs straight
  // `curls` is how hard each hand squeezes: [first finger, the rest]
  update(dt, head, yaw, hands, quats, headQuat, clear = 0.7, vel = V(), curls = [[0, 0], [0, 0]]) {
    const { b } = this, turn = (v) => v.applyAxisAngle(UP, yaw), basis = new THREE.Matrix4(); this.t += dt; this.blink -= dt;
    if (this.blink < -0.16) this.blink = 1.5 + Math.random() * 4; const f = this.blink > 0 ? (this.mood ? 3 : 0) : Math.abs(this.blink + 0.08) < 0.04 ? 2 : 1; this.eyes.map.offset.y = f / FACES;
    // lay a piece of length `len` from p to q, keeping its x axis along the hinge
    const bone = (m, p, q, hinge, len) => { const y = q.clone().sub(p), n = y.length() || 1; y.divideScalar(n); const z = V().crossVectors(hinge, y).normalize(), x = V().crossVectors(y, z); m.position.copy(p).add(q).multiplyScalar(0.5); m.scale.set(1, n / len, 1); m.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z)); };
    b.head.position.copy(head); b.head.quaternion.copy(headQuat);
    const ease = 1 - Math.exp(-dt * 9), room = Math.min(1, Math.max(0, (clear - 0.66) / 0.6)), low = 1 - (this.stand += (room - this.stand) * ease), idle = Math.sin(this.t * 1.7);
    this.sway.lerp(vel.clone().applyAxisAngle(UP, -yaw).multiplyScalar(0.07 * this.stand).clampLength(0, 0.45), ease);
    b.body.position.copy(turn(NECK_HIGH.clone().lerp(NECK_LOW, low))).add(head); b.body.rotation.set(-(0.10 + low * 0.92) + this.sway.z * 0.5 + idle * 0.008, yaw, 0);
    const bend = (low * 0.42 - this.sway.z - 0.04 - idle * 0.02) / (RINGS + 1); for (let i = 0; i <= RINGS; i++) b[i < RINGS ? 'ring' + i : 'hips'].rotation.set(-bend, 0, -this.sway.x / (RINGS + 1));
    b.body.updateMatrixWorld(true);
    bone(b.neck, b.body.position, SKULL.clone().applyQuaternion(headQuat).add(head), turn(V(1, 0, 0)), 0.122);
    this.arms.forEach((a, i) => {
      const h = hands[i], want = quats[i].clone(), k6 = 1 - Math.exp(-dt * 16);
      if (h.touching) { // lay the palm flat on the surface
        const n = h.normal, back = V(0, 0, 1).applyQuaternion(want).projectOnPlane(n);
        if (back.lengthSq() < 0.02) back.set(0, -1, 0).applyQuaternion(want).projectOnPlane(n);
        back.normalize(); want.setFromRotationMatrix(basis.makeBasis(V().crossVectors(n, back), n, back));
      }
      a.quat.slerp(want, 1 - Math.exp(-dt * 28)); a.hand.quaternion.copy(a.quat);
      a.hand.position.copy(h.last); if (h.touching) a.hand.position.addScaledVector(h.normal, -0.028);
      a.curl = a.curl.map((c, j) => c + ((h.touching ? 0.04 : 0.3) + curls[i][j] * 1.05 - c) * k6);
      for (let n = 0; n < 4; n++) { const c = a.curl[n ? 1 : 0] * (1 + n * 0.06); b[`f${n}0${a.s}`].rotation.x = -c * 0.8 + (h.touching ? 0.05 : 0); b[`f${n}1${a.s}`].rotation.x = -c * 1.1; b[`f${n}2${a.s}`].rotation.x = -c * 0.75; }
      b['t0' + a.s].rotation.set(-0.12 - a.curl[1] * 0.35, (0.85 - a.curl[1] * 0.35) * a.side, 0); b['t1' + a.s].rotation.set(0, -(0.25 + a.curl[1] * 0.5) * a.side, 0);
      const wrist = V(0, 0.002, 0.052).applyQuaternion(a.quat).add(a.hand.position), sh = b.body.localToWorld(V(a.side * SHOULDER[0], SHOULDER[1], SHOULDER[2]));
      const d = wrist.clone().sub(sh), L = Math.max(d.length(), 0.05), k = Math.max(1, L / (UPPER + LOWER - 0.01)), u = UPPER * k, l = LOWER * k;
      d.divideScalar(L);
      const along = (u * u - l * l + L * L) / (2 * L), out = Math.sqrt(Math.max(0, u * u - along * along));
      const hint = turn(V(a.side * 0.8, -0.35, 0.55)).projectOnPlane(d).normalize(), el = sh.clone().addScaledVector(d, along).addScaledVector(hint, out), hinge = V().crossVectors(d, hint).normalize();
      bone(a.upper, sh, el, hinge, UPPER); a.elbow.position.copy(el); a.elbow.quaternion.copy(a.upper.quaternion); bone(a.lower, wrist, el, hinge.negate(), LOWER);
      // the shoulder armour follows the arm part of the way
      const arm = el.clone().sub(sh).normalize().applyQuaternion(b.body.quaternion.clone().invert()), lean = Q().setFromUnitVectors(V(a.side * 0.25, -0.97, 0).normalize(), arm); a.shoulder.position.copy(sh); a.shoulder.quaternion.copy(b.body.quaternion).multiply(Q().slerp(lean, 0.8));
    });
  }
}
