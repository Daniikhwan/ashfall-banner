// Synthesized WebAudio sound: no audio files, everything is oscillators.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.1, delay = 0, low = 800) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = low;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  unlock() { ensure(); },
  toggleMute() { muted = !muted; return muted; },
  isMuted: () => muted,
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { noise(0.12, 0.04, 0, 500); tone(220, 0.1, 'triangle', 0.04, 180); },
  slash() { noise(0.14, 0.12, 0, 2600); tone(900, 0.12, 'sawtooth', 0.04, 240); },
  shot() { tone(1400, 0.16, 'sine', 0.07, 500); noise(0.08, 0.05, 0, 3000); },
  hit() { noise(0.16, 0.14, 0, 700); tone(140, 0.16, 'square', 0.07, 70); },
  crit() { tone(1180, 0.2, 'square', 0.08, 1900); noise(0.2, 0.14, 0, 1800); },
  miss() { noise(0.18, 0.06, 0, 2400); },
  fire() { noise(0.45, 0.16, 0, 900); tone(90, 0.45, 'sawtooth', 0.08, 45); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.07, null, i * 0.08)); },
  shield() { tone(392, 0.25, 'triangle', 0.09, 587); },
  blink() { tone(300, 0.25, 'sine', 0.09, 1500); },
  stun() { tone(220, 0.2, 'square', 0.07, 110); tone(220, 0.2, 'square', 0.07, 110, 0.18); },
  death() { tone(320, 0.5, 'triangle', 0.1, 60); noise(0.3, 0.08, 0.05, 600); },
  turn() { tone(440, 0.12, 'triangle', 0.07); tone(587, 0.16, 'triangle', 0.07, null, 0.1); },
  enemyTurn() { tone(196, 0.2, 'sawtooth', 0.06); tone(147, 0.28, 'sawtooth', 0.06, null, 0.14); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)); },
  perk() { [659, 880, 1109].forEach((f, i) => tone(f, 0.25, 'sine', 0.08, null, i * 0.09)); },
};
