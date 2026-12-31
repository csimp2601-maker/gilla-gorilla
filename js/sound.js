// All sounds are made on the fly; there are no audio files.
let ctx, noise, wind;
export function startSound() {
  if (ctx) { ctx.resume(); return; }
  const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return;
  ctx = new A(); noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(); wind = ctx.createGain();
  src.buffer = noise; src.loop = true; f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.6; wind.gain.value = 0;
  src.connect(f).connect(wind).connect(ctx.destination); src.start();
}
const KIND = { metal: [3200, 0.07, 240, 1.0], glass: [5200, 0.05, 420, 0.8], grass: [700, 0.09, 85, 0.5], wood: [1500, 0.05, 190, 0.9], rock: [2600, 0.04, 130, 0.6], leaf: [3400, 0.13, 70, 0.2], splash: [1100, 0.6, 60, 0.4] };
export function thump(kind, speed, pan = 0) {
  if (!ctx) return;
  const [cut, len, hz, tone] = KIND[kind] || KIND.grass, t = ctx.currentTime, vol = Math.min(0.5, 0.06 + speed * 0.05), out = ctx.createStereoPanner();
  out.pan.value = pan; out.connect(ctx.destination);
  const env = (g, v, l) => { g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + l); return g; };
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(); n.buffer = noise; f.type = 'lowpass'; f.frequency.value = cut * (0.85 + Math.random() * 0.3);
  n.connect(f).connect(env(ctx.createGain(), vol, len)).connect(out); n.start(t, Math.random()); n.stop(t + len);
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(hz * 1.5, t); o.frequency.exponentialRampToValueAtTime(hz * 0.7, t + 0.1);
  o.connect(env(ctx.createGain(), vol * tone, 0.12)).connect(out); o.start(t); o.stop(t + 0.13);
}
export function rush(speed) { if (ctx) wind.gain.setTargetAtTime(Math.min(0.16, Math.max(0, speed - 2) * 0.02), ctx.currentTime, 0.1); }
