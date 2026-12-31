// The station: an arena deck on a giant ring, open to space at the far end.
// `w.box/cone/bridge` make solid things. `strip` and `mark` are only for looks.
import * as THREE from 'three';
import { Builder, surface, panels, card } from './surface.js';
import { Avatar } from './avatar.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CYAN = '#38d6ff', HOT = '#ff5a1c', PINK = '#ff3fa4', WHITE = '#dfeaff';
const MATS = {
  hull: { color: '#9aa3b2', rough: 0.5, metal: 0.35 }, pale: { color: '#dfe4ec', rough: 0.42, metal: 0.1 }, dark: { color: '#2b303d', rough: 0.45, metal: 0.5 }, deck: { color: '#7f8898', rough: 0.3, metal: 0.3 },
  blue: { color: '#123fc4', rough: 0.36, metal: 0.15 }, hot: { color: '#ee4a10', rough: 0.38, metal: 0.12 }, violet: { color: '#5a1fc9', rough: 0.36, metal: 0.15 }, grid: { color: '#eef1f6', rough: 0.5, metal: 0.02 }, pipe: { color: '#c3cad6', rough: 0.25, metal: 0.8 }, glass: { color: '#8fd0ff' },
};

export const station = {
  spawn: { at: V(0, 1.2, 27), yaw: 0 }, floor: -14, layout, scenery,
  menu: (t, wide, cam) => { const a = Math.sin(t * 0.08) * 0.16; cam.position.set((wide ? 2.75 : 3.3) + a, 1.0, wide ? 24.9 : 25.7); cam.lookAt(wide ? 2.45 : 3.45, wide ? 0.84 : 0.66, 22.4); },
};

function layout(w) {
  const strips = w.strips = [], marks = w.marks = [];
  const strip = (x0, y0, z0, x1, y1, z1, color, size = 0.05, power = 1) => strips.push({ a: V(x0, y0, z0), b: V(x1, y1, z1), color, size, power });
  const mark = (x, z, sx, sz, color, ry = 0, y = 0.004) => marks.push({ x, y, z, sx, sz, color, ry });
  const block = (mat, x, y, z, a, h, d, rot) => Object.assign(w.box(mat, x, y, z, a, h, d, rot), { sound: mat === 'glass' ? 'glass' : 'metal' });
  const drum = (mat, x, y, z, r0, r1, h, sides = 28) => Object.assign(w.cone(mat, x, y, z, r0, r1, h), { sound: 'metal', sides });
  const ramp = (mat, a, b, wide, thick) => Object.assign(w.bridge(mat, a, b, wide, thick), { sound: 'metal' });

  // deck, side walls with windows, end wall
  block('deck', 0, -1, 0, 41, 1, 64);
  for (const s of [-1, 1]) {
    block('hull', s * 20.6, -1, 0, 1.2, 5, 64); block('hull', s * 20.6, 10, 0, 1.4, 1.2, 64); block('glass', s * 20.7, 4, 0, 0.2, 6, 64);
    block('blue', s * 19.92, 0, 0, 0.18, 1.1, 64);
    for (let i = 0; i < 7; i++) { const z = -31 + i * 10.33; block('pale', s * 20.2, 0, z, 1.5, 11.2, 1.1); strip(s * 19.42, 1.6, z, s * 19.42, 9.6, z, CYAN, 0.045); }
    strip(s * 19.95, 3.9, -31, s * 19.95, 3.9, 31, WHITE, 0.06, 0.8);
    // roof arches
    for (let i = 0; i < 5; i++) { const z = -31 + i * 15.5; ramp('hull', V(s * 20.4, 10.9, z), V(s * 10, 16.6, z), 1.1, 0.9); strip(s * 19.6, 10.75, z, s * 10.2, 15.95, z, s < 0 ? CYAN : PINK, 0.05); }
    block('dark', s * 10, 16, 0, 0.7, 0.7, 64);
  }
  for (let i = 0; i < 5; i++) { const z = -31 + i * 15.5; block('hull', 0, 16.2, z, 20.4, 0.9, 1.1); strip(-9, 16.17, z, 9, 16.17, z, WHITE, 0.07, 1.6); }
  block('hull', 0, -1, 32.6, 42, 13, 1.2); block('violet', 0, 0, 31.9, 15, 7.4, 0.3); block('dark', 0, 0, 31.7, 5, 4.4, 0.3);
  for (const s of [-1, 1]) { block('pale', s * 8.4, 0, 31.6, 1.4, 8.6, 0.9); block('blue', s * 14, 0, 31.9, 8, 5, 0.3); strip(s * 2.62, 0.1, 31.5, s * 2.62, 4.4, 31.5, HOT); }
  strip(-2.62, 4.45, 31.5, 2.62, 4.45, 31.5, HOT); strip(-7.4, 7.55, 31.7, 7.4, 7.55, 31.7, PINK, 0.06, 1.4);

  // reactor tower with steps, a ring deck and a crown
  const tx = 0, tz = -4;
  drum('dark', tx, 0, tz, 4.4, 4.0, 0.45, 8); drum('hull', tx, 0, tz, 2.0, 1.7, 13, 32); drum('pale', tx, 0.4, tz, 2.5, 2.2, 0.7, 32); drum('pale', tx, 12.2, tz, 2.0, 3.6, 1.2, 32);
  w.bands = [1.7, 2.6, 5.6, 8.6, 9.4, 11.6].map((y, i) => ({ x: tx, z: tz, y, r: 2.0 - y * 0.023, color: i % 2 ? HOT : CYAN }));
  for (let i = 0; i < 7; i++) { const a = 1.25 + i * 0.7, r = 2.65; drum(i % 2 ? 'blue' : 'pale', tx + Math.cos(a) * r, 1.0 + i * 0.86, tz + Math.sin(a) * r, 0.7, 0.92, 0.24, 8); }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4; if (i === 7) continue; // the gap where the steps come up
    const x = tx + Math.cos(a) * 5, z = tz + Math.sin(a) * 5; block(i % 2 ? 'hull' : 'pale', x, 6.75, z, 2.7, 0.3, 5.0, [0, -a, 0]);
    const o = 6.37, t = 2.45; strip(tx + Math.cos(a) * o - Math.sin(a) * t, 6.9, tz + Math.sin(a) * o + Math.cos(a) * t, tx + Math.cos(a) * o + Math.sin(a) * t, 6.9, tz + Math.sin(a) * o - Math.cos(a) * t, HOT, 0.045);
  }
  for (let i = 0; i < 5; i++) { const a = 2.4 + i * 0.95; drum(i % 2 ? 'hot' : 'pale', tx + Math.cos(a) * 2.4, 8.0 + i * 0.95, tz + Math.sin(a) * 2.4, 0.55, 0.78, 0.22, 8); }

  // left balcony, bridge and wall-jump shaft
  block('pale', -17, 6.5, -3, 6, 0.5, 22); block('blue', -14.05, 6.2, -3, 0.16, 0.62, 22); strip(-13.94, 6.42, -14, -13.94, 6.42, 8, CYAN);
  for (const z of [-12, -3, 6]) block('dark', -14.6, 0, z, 0.8, 6.5, 0.8);
  block('hull', -10.2, 6.78, -4, 7.8, 0.22, 1.7); strip(-14, 6.86, -3.12, -6.4, 6.86, -3.12, CYAN, 0.035); strip(-14, 6.86, -4.88, -6.4, 6.86, -4.88, CYAN, 0.035);
  block('violet', -17.5, 0, 13, 1.4, 7.6, 7); block('violet', -13.9, 0, 13, 1.4, 7.6, 7);
  for (const x of [-17.5, -13.9]) for (const y of [2, 4, 6]) strip(x + 0.72 * (x < -15 ? 1 : -1), y, 9.7, x + 0.72 * (x < -15 ? 1 : -1), y, 16.3, PINK, 0.05);
  ramp('hull', V(-17, -0.2, -29.5), V(-17, 6.78, -13.6), 4.6, 0.4); strip(-14.7, 0.05, -29.2, -14.7, 6.98, -13.8, HOT); strip(-19.3, 0.05, -29.2, -19.3, 6.98, -13.8, HOT);

  // right balcony with a covered run underneath, climbing wall, ramp and sloping bridge
  block('pale', 17, 4.5, -5, 6, 0.5, 30); block('hot', 14.05, 4.2, -5, 0.16, 0.62, 30); strip(13.94, 4.42, -20, 13.94, 4.42, 10, PINK);
  for (const [z, d] of [[-17, 6], [-6.5, 5], [3, 5]]) block('hull', 14.3, 0, z, 0.6, 4.5, d);
  for (const [x, z] of [[17, -12], [18.2, -2], [16, 5]]) block('violet', x, 0, z, 1.5, 1.5, 1.5, [0, x, 0]);
  strip(19.8, 3.2, -19, 19.8, 3.2, 9, PINK, 0.06, 1.2);
  ramp('hull', V(17, -0.2, -31.4), V(17, 4.78, -19.6), 4.6, 0.4); ramp('hull', V(6.2, 6.8, -4), V(14.2, 4.82, -4), 1.7, 0.22);
  const wall = ramp('grid', V(14.4, -0.2, 15.6), V(19.4, 7.8, 15.6), 9.6, 0.5), out = V(0, 1, 0).applyQuaternion(wall.q); if (out.y < 0) out.negate();
  for (let i = 0; i < 18; i++) { const u = ((i * 7) % 9 - 4) * 1.02, v = -4 + (i % 6) * 1.5 + (i % 2) * 0.3, p = V(u, 0, v).applyQuaternion(wall.q).add(wall.pos).addScaledVector(out, 0.32); w.add('box', ['hot', 'blue', 'violet'][i % 3], p, [0.26, 0.13, 0.15], wall.q.clone()).sound = 'metal'; }

  // pipes to squeeze and hop between
  [[-5, 17.5, 3.4], [-8.2, 15.6, 4.4], [-5.6, 12.8, 5.2], [-9.2, 11.4, 5.8], [-6.4, 8.6, 6.4], [-10.4, 18.6, 3.8]].forEach(([x, z, h], i) => {
    drum('pipe', x, 0, z, 0.32, 0.32, h, 20); drum('dark', x, 0, z, 0.7, 0.55, 0.3, 8); drum(i % 2 ? 'hot' : 'blue', x, h, z, 0.72, 0.95, 0.28, 8);
  });
  // stepping blocks
  [['blue', 5.2, 18, 2, 0.7, 2], ['pale', 7.8, 16, 2, 1.4, 2], ['hot', 10.4, 14, 2.2, 2.2, 2.2], ['blue', 8.2, 11.2, 2.2, 3, 2.2], ['pale', 5, 9.4, 1.8, 3.8, 1.8]].forEach(([m, x, z, a, h, d]) => { block(m, x, 0, z, a, h, d, [0, 0.12 * x, 0]); });
  // cover on the back half
  [['violet', -7, -17, 4.4, 1.3, 1, 0.5], ['blue', 7.5, -16, 4.4, 1.3, 1, -0.5], ['hot', 0, -20, 3, 2, 1.2, 0], ['pale', -9, -25, 2, 2, 2, 0.4], ['pale', 9.6, -25, 1.6, 1.6, 1.6, 0.8], ['dark', 9.6, -23.2, 1.2, 1.2, 1.2, 0.2]].forEach(([m, x, z, a, h, d, r]) => block(m, x, 0, z, a, h, d, [0, r, 0]));

  // pads out over open space
  [[0, 0.2, -36, 2], [4.2, 1.0, -40, 1.6], [1, 1.8, -44.4, 1.7], [-4, 2.6, -47.4, 1.6], [-8.4, 3.4, -45.2, 1.5], [-13.4, 3.2, -50.5, 4]].forEach(([x, y, z, r], i) => { drum(i % 2 ? 'blue' : 'pale', x, y - 0.6, z, r * 0.75, r, 0.6, 8); w.bands.push({ x, z, y: y - 0.34, r: r * 0.86, color: i % 2 ? CYAN : HOT, sides: 8 }); });
  drum('dark', -13.4, 3.2, -50.5, 0.5, 0.35, 5, 8); w.bands.push({ x: -13.4, z: -50.5, y: 7.6, r: 0.4, color: PINK, sides: 8 });
  strip(-20, 0.02, -31.95, 20, 0.02, -31.95, HOT, 0.07, 1.4);

  // paint on the deck
  for (const s of [-1, 1]) { mark(s * 10.6, 0, 2.6, 62, '#123fc4'); mark(s * 8.9, 0, 0.18, 62, '#eef1f6'); }
  mark(0, 24, 5, 0.25, '#ee4a10'); mark(0, 15, 0.2, 17, '#eef1f6'); mark(0, -30.6, 38, 0.8, '#ee4a10'); for (let i = 0; i < 5; i++) mark(0, 19 - i * 3, 1.6, 0.35, '#ee4a10');

  w.stands = [[-3.5, 22.4, 0.5, 'volt', '23'], [3.5, 22.4, -0.5, 'royal', '88'], [6.6, 24.2, -0.9, 'frost', '41']];
  for (const [x, z] of w.stands) { drum('dark', x, 0, z, 0.95, 0.8, 0.3, 8); w.bands.push({ x, z, y: 0.24, r: 0.84, color: CYAN, sides: 8 }); }
  w.signs = [[-6.8, 24.6, 0.75, 'Run', 'Slap the deck and push back, one hand then the other', HOT], [2.2, 14.8, -0.3, 'Jump', 'Push both hands down fast', CYAN], [-11.6, 18.2, 0.4, 'Wall jump', 'Get between the walls and push off side to side', PINK],
    [-3.2, 11, 0.3, 'Climb', 'Squeeze a pipe with both hands, or slap up it quickly', HOT], [12.4, 21.4, -0.6, 'Climbing wall', 'Push off each hold to go higher', CYAN], [3.4, -29.6, 0, 'Open space', 'Miss a pad and you start again', PINK]]
    .map(([x, z, ry, title, text, color]) => { block('dark', x, 0.75, z, 1.9, 1.15, 0.08, [0, ry, 0]); drum('dark', x - Math.sin(ry) * 0.1, 0, z - Math.cos(ry) * 0.1, 0.09, 0.06, 1.5, 8); return { x, z, ry, title, text, color }; });
}

const SKY = `varying vec3 d;uniform vec3 sun;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 v=normalize(d);vec3 q=v*2.1+vec3(3.1,1.7,.4);vec3 w=vec3(fbm(q),fbm(q+4.2),fbm(q+9.1));float a=fbm(q+w*2.2),b=fbm(q*1.7-w*1.6+3.);
 float band=smoothstep(.95,.0,abs(dot(v,normalize(vec3(.35,.72,-.35)))-.12));
 vec3 c=vec3(.004,.007,.026);c+=band*pow(smoothstep(.34,.8,a),1.7)*vec3(1.2,.12,.5)*1.25;c+=band*pow(smoothstep(.38,.85,b),1.6)*vec3(.08,.34,1.3)*1.15;c+=band*pow(max(a*b*2.4-.42,0.),2.)*vec3(1.7,.8,.4)*2.4;c*=1.-.8*smoothstep(.46,.68,fbm(q*2.3+w*3.));
 vec3 g=v*190.;float s=h(floor(g));float r=length(fract(g)-.5);c+=step(.9965,s)*smoothstep(.42,.0,r)*(1.+3.*fract(s*913.))*vec3(.85,.92,1.);
 vec3 pc=normalize(vec3(-.42,.10,-.9));float pr=.36;float cosA=dot(v,pc);float ang=acos(clamp(cosA,-1.,1.));
 if(ang<pr){float k=sin(ang)/sin(pr);vec3 t=normalize(v-pc*cosA);vec3 N=normalize(t*k-pc*sqrt(max(0.,1.-k*k)));float L=max(dot(N,sun),0.);
  float bands=fbm(vec3(N.x*1.2,N.y*7.+fbm(N*3.)*1.6,N.z*1.2));vec3 p=mix(vec3(.05,.22,.42),vec3(.55,.85,.88),smoothstep(.3,.7,bands));p=mix(p,vec3(1.,.72,.5),smoothstep(.62,.78,fbm(N*5.+2.))*.5);
  c=p*(L*1.5+.015)+vec3(.2,.7,1.)*pow(k,7.)*(L*1.3+.05);}
 else c+=vec3(.15,.55,1.)*exp(-(ang-pr)*32.)*.7*smoothstep(-.5,.6,dot(normalize(v-pc*cosA),sun));
 float S=max(dot(v,sun),0.);c+=vec3(1.,.86,.68)*(pow(S,2200.)*40.+pow(S,60.)*.35+pow(S,8.)*.07);gl_FragColor=vec4(c,1.);}`;

function scenery(scene, world, renderer) {
  const sunDir = V(0.62, 0.62, 0.36).normalize();
  // paint the sky once onto a cube, so it costs nothing while playing
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { sun: { value: sunDir } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY }));
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType }), tmp = new THREE.Scene(); tmp.add(sky); new THREE.CubeCamera(1, 200, cube).update(renderer, tmp); scene.background = cube.texture;
  // reflections: the sky plus the station's own ceiling lights
  const lamp = (x, y, z, a, b, c, color, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })); m.position.set(x, y, z); tmp.add(m); };
  for (let i = 0; i < 4; i++) lamp(0, 14, -21 + i * 14, 18, 0.3, 2, '#eaf2ff', 9);
  lamp(-24, 4, 0, 0.3, 5, 50, '#3f9dff', 1.6); lamp(24, 4, 0, 0.3, 5, 50, '#ff5fae', 1.3); lamp(0, 5, 30, 40, 14, 0.3, '#8b94a8', 0.5); lamp(0, -6, 0, 60, 0.3, 80, '#565f70', 0.6);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(tmp, 0.02, 0.1, 200).texture; scene.environmentIntensity = 0.62; pm.dispose();
  const sun = new THREE.DirectionalLight('#ffe6c9', 2.6); sun.position.copy(sunDir).multiplyScalar(80); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 170 }); sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0003; scene.add(sun);
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;

  // solid things
  const hull = new Builder(), grid = new Builder(), glass = new Builder(), lights = [], plain = new Builder();
  for (const s of world.prims) {
    const b = s.mat === 'glass' ? glass : s.mat === 'grid' ? grid : hull; b.style(MATS[s.mat]).at(s.pos, s.q); const [p, q, r] = s.dims;
    if (s.type === 'box') b.box(s.dims, Math.min(0.06, Math.min(p, q, r) * 0.3), s.mat === 'glass' ? 99 : Math.max(p, r) > 25 ? 1.15 : 0.75);
    else { const e = 0.045; b.spin([[0, -r], [p - e, -r], [p, -r + e], [q, r - e], [q - e, r], [0, r]], s.sides, 0.8); }
  }
  for (const m of world.marks) hull.style({ color: m.color, rough: 0.35, metal: 0.05 }).at(V(m.x, m.y, m.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), m.ry)).box([m.sx / 2, 0.004, m.sz / 2], 0, 1.4);
  // glowing things, which also light what is near them
  for (const s of world.strips) {
    const d = s.b.clone().sub(s.a), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.divideScalar(L)), c = new THREE.Color(s.color);
    plain.style({ color: s.color, glow: 2.1 * s.power }).at(s.a.clone().add(s.b).multiplyScalar(0.5), q).box([s.size, s.size, L / 2], 0, 99);
    const n = Math.max(1, Math.round(L / 1.6)); for (let i = 0; i < n; i++) lights.push({ p: s.a.clone().lerp(s.b, (i + 0.5) / n), c: c.clone().multiplyScalar(1.5 * s.power), r: 5.5 });
  }
  for (const b of world.bands) { plain.style({ color: b.color, glow: 2.1 }).at(V(b.x, b.y, b.z)).spin([[b.r, -0.05], [b.r + 0.045, -0.035], [b.r + 0.045, 0.035], [b.r, 0.05]], b.sides || 32, 9); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; lights.push({ p: V(b.x + Math.cos(a) * (b.r + 0.3), b.y, b.z + Math.sin(a) * (b.r + 0.3)), c: new THREE.Color(b.color).multiplyScalar(1.1), r: 4 }); } }
  const show = (b, mat, shadow = true) => { const m = new THREE.Mesh(b.geometry(), mat); m.castShadow = m.receiveShadow = shadow; scene.add(m); return m; };
  show(hull.light(world, lights), surface(panels('hull'))); show(grid.light(world, lights), surface(panels('grid'))); const lamps = surface(); show(plain, lamps, false);
  const pane = new THREE.MeshStandardMaterial({ color: '#7fc4ff', transparent: true, opacity: 0.1, roughness: 0.04, metalness: 0.4, envMapIntensity: 2, depthWrite: false }); show(glass, pane, false);

  // the rest of the ring, curving up and over
  const ring = new Builder(), R = 300; let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2; if (a < 0.5 || a > 6.283 - 0.3) continue; // we are standing at the bottom
    const q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a), at = V(0, R - Math.cos(a) * R - 8, -Math.sin(a) * R), put = (x, y, z) => V(x, y, z).applyQuaternion(q).add(at), big = i % 4 === 0;
    ring.style({ color: big ? '#c3c9d6' : '#747d90', rough: 0.55, metal: 0.3 }).at(at, q).box([big ? 27 : 20, big ? 7 : 4, big ? 11 : 16.4], 1.2, 99);
    if (i % 3 === 0) ring.style({ color: ['#123fc4', '#ee4a10', '#5a1fc9'][(i / 3) % 3], rough: 0.5 }).at(put(0, big ? 7.6 : 4.6, 0), q).box([11, 1.2, 7], 0.4, 99);
    for (const s of [-1, 1]) { ring.style({ color: s < 0 ? CYAN : PINK, glow: 1.5 }).at(put(s * (big ? 27.3 : 20.3), 1, 0), q).box([0.3, 0.5, big ? 10 : 16], 0, 99); }
    for (let k = 0; k < 9; k++) ring.style({ color: rnd() < 0.7 ? '#ffe2b0' : '#a8e6ff', glow: 0.6 + rnd() * 1.4 }).at(put((rnd() - 0.5) * 36, big ? 7.2 : 4.2, (rnd() - 0.5) * (big ? 18 : 30)), q).box([0.6 + rnd() * 3, 0.15, 0.4], 0, 99);
  }
  // hub and spokes in the middle of the ring
  const hub = V(0, R - 8, 0); ring.style({ color: '#aeb6c6', rough: 0.5, metal: 0.3 }).at(hub, new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2)).spin([[0, -44], [16, -44], [22, -34], [22, 34], [16, 44], [0, 44]], 16, 99);
  for (let i = 0; i < 6; i++) { const a = 0.55 + i * Math.PI / 3; ring.style({ color: '#69728a', rough: 0.55, metal: 0.4 }).at(V(0, R - 8 - Math.cos(a) * R * 0.53, -Math.sin(a) * R * 0.53), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a)).box([3, R * 0.46, 3], 0.6, 99); }
  const far = show(ring, surface(), false); far.frustumCulled = false;

  for (const s of world.signs) sign(scene, V(s.x + Math.sin(s.ry) * 0.046, 1.325, s.z + Math.cos(s.ry) * 0.046), s.ry, 1.8, 1.05, s.title, s.text, s.color);
  sign(scene, V(0, 5.9, 31.72), Math.PI, 12, 2.6, 'Gilla Gorilla', 'Deck 07', HOT);
  // robots on show, in other team colours: one waves, one hangs in the air, one is down on all fours
  const show3 = world.stands.map(([x, z, face, team, no], n) => {
    const r = new Avatar(scene, { team, no }), ry = face + Math.PI, up = team === 'volt' ? 0.92 : 1.62, axis = V(0, 1, 0), spin = new THREE.Quaternion().setFromAxisAngle(axis, ry); r.mood = team === 'royal' ? 1 : 0;
    const q = (a, b, c) => new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b, c)).premultiply(spin);
    return (t, dt) => {
      const s = Math.sin(t * 1.7 + n * 2), head = V(x, up + (up > 1 ? s * 0.025 : 0), z), at = (v) => ({ last: v.applyAxisAngle(axis, ry).add(head) }), k = Math.sin(t * 5.5) * Math.max(0, Math.sin(t * 0.7));
      if (team === 'volt') { const down = (v) => ({ ...at(v), touching: true, normal: V(0, 1, 0) }); const l = down(V(-0.40, 0, -0.20)), g = down(V(0.42, 0, -0.10)); l.last.y = g.last.y = 0.35; r.update(dt, head, ry, [l, g], [q(0, 0.2, 0), q(0, -0.2, 0)], q(0.05 + s * 0.03, Math.sin(t * 0.5) * 0.35, 0.05), 0.62); }
      else if (team === 'royal') r.update(dt, head, ry, [at(V(-0.40, -0.80, -0.10)), at(V(0.52 + k * 0.05, 0.16, -0.22))], [q(-1.1, 0.2, 0.3), q(1.45, 0, -k * 0.35)], q(0.02, -0.15, -0.06 + k * 0.03), 1.3, undefined, [[0.25, 0.35], [-0.25, -0.25]]);
      else r.update(dt, head, ry, [at(V(-0.42, -0.82, -0.12)), at(V(0.42, -0.80, -0.16))], [q(-1.2, 0.3, 0.5), q(-1.2, -0.3, -0.5)], q(-0.04, Math.sin(t * 0.4) * 0.3, 0), 1.3, undefined, [[0.5, 0.7], [0.5, 0.7]]);
    };
  });
  let was = 0; show3.forEach((f) => f(0, 9)); return (t) => { const dt = Math.min(0.05, Math.max(0, t - was)); was = t; show3.forEach((f) => f(t, dt)); };
}

function sign(scene, at, ry, w, h, title, text, color) {
  const map = card(w, h, 1024, (x, W, H) => {
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0b1230'); g.addColorStop(1, '#1a1140'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = '#ffffff0d'; x.lineWidth = 2; for (let i = 0; i < W; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i - H * 0.5, H); x.stroke(); }
    x.fillStyle = color; x.fillRect(0, 0, W, H * 0.035); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; const F = '"Saira Condensed", Impact, sans-serif', wide = W > H * 3;
    x.font = `800 ${H * (wide ? 0.6 : 0.33)}px ${F}`; x.fillText(title, W * 0.06, H * (wide ? 0.66 : 0.4), W * 0.88); x.fillStyle = color; x.font = `600 ${H * (wide ? 0.17 : 0.135)}px ${F}`;
    let line = '', y = H * (wide ? 0.88 : 0.6); for (const k of text.split(' ')) { if (x.measureText(line + k).width > W * 0.86) { x.fillText(line, W * 0.06, y); y += H * 0.16; line = ''; } line += k + ' '; } x.fillText(line, W * 0.06, y);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false })); m.position.copy(at); m.rotation.y = ry; scene.add(m);
}
