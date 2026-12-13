// Synthesised Web Audio — no files, no network. A soft wind pad under
// short tactical blips: select, step, bowstring, thunder, heal chime.
let ctx = null;
let muted = false;
let padNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    startPad();
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (padNodes) padNodes.gain.gain.value = muted ? 0 : 0.035;
  return muted;
}
export const isMuted = () => muted;

function startPad() {
  const gain = ctx.createGain(); gain.gain.value = muted ? 0 : 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = 110;
  const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 164.8;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 140;
  lfo.connect(lfoGain); lfoGain.connect(filter.frequency);
  o1.connect(filter); o2.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  o1.start(); o2.start(); lfo.start();
  padNodes = { gain };
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(); const g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
function noise(dur, vol = 0.2, freq = 900, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.08, 'sine', 0.1, 880); },
  step() { noise(0.06, 0.05, 500); },
  move() { tone(330, 0.12, 'triangle', 0.08, 440); },
  slash() { noise(0.16, 0.22, 2400); tone(900, 0.14, 'sawtooth', 0.05, 220); },
  bow() { tone(1200, 0.16, 'triangle', 0.1, 500); noise(0.1, 0.08, 3200); },
  thunder() { noise(0.5, 0.32, 300); tone(90, 0.45, 'sine', 0.28, 45); tone(1400, 0.2, 'sawtooth', 0.05, 300); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.12, null, i * 0.09)); },
  hit() { noise(0.12, 0.18, 700); tone(160, 0.14, 'square', 0.08, 90); },
  miss() { noise(0.14, 0.1, 1800); },
  death() { tone(420, 0.5, 'triangle', 0.16, 70); noise(0.4, 0.12, 400); },
  turn() { tone(440, 0.14, 'triangle', 0.12); tone(660, 0.18, 'triangle', 0.12, null, 0.12); },
  enemyTurn() { tone(220, 0.2, 'sawtooth', 0.07, 185); tone(185, 0.26, 'sawtooth', 0.07, 147, 0.16); },
  deny() { tone(180, 0.12, 'square', 0.08, 140); },
  win() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.14)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.14, null, i * 0.17)); },
};
