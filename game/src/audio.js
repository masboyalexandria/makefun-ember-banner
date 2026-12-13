// Synthesized sound: no audio files, just WebAudio oscillators and noise.
// The context is created lazily on the first user gesture, as browsers require.

let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1400;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  unlock() {
    const ac = ensure();
    if (ac && ac.state === 'suspended') ac.resume();
  },
  toggleMute() {
    muted = !muted;
    return muted;
  },
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { tone(220, 0.12, 'sine', 0.05, 330); },
  sword() { noise(0.14, 0.14); tone(880, 0.1, 'square', 0.03, 440); },
  bow() { tone(1200, 0.16, 'sawtooth', 0.04, 300); },
  fire() { noise(0.35, 0.16); tone(140, 0.35, 'sawtooth', 0.08, 60); },
  heal() { tone(523, 0.18, 'sine', 0.09); tone(659, 0.22, 'sine', 0.09, null, 0.09); tone(784, 0.3, 'sine', 0.09, null, 0.18); },
  hurt() { tone(180, 0.16, 'square', 0.08, 90); },
  miss() { tone(900, 0.12, 'sine', 0.05, 1400); },
  death() { tone(392, 0.4, 'triangle', 0.11, 98); noise(0.3, 0.08, 0.05); },
  phase(enemy) {
    if (enemy) { tone(196, 0.25, 'sawtooth', 0.07); tone(147, 0.35, 'sawtooth', 0.07, null, 0.16); }
    else { tone(392, 0.18, 'triangle', 0.09); tone(523, 0.26, 'triangle', 0.09, null, 0.13); }
  },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.16)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.11, null, i * 0.2)); },
};
