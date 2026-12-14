// Синтезированные звуки: без файлов, чтобы прототип запускался сразу.
let ctx;
function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noise(dur, { freq = 2000, q = 1, gain = 0.3, type = 'bandpass' } = {}) {
  const a = ac();
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start();
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slide = 0, delay = 0 } = {}) {
  const a = ac();
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  unlock() { ac(); },
  plug() { noise(0.05, { freq: 3500, q: 3, gain: 0.5 }); tone(180, 0.08, { type: 'square', gain: 0.08 }); },
  bounce() { tone(220, 0.12, { type: 'triangle', gain: 0.25, slide: 0.6 }); },
  radio() { noise(0.08, { freq: 1800, q: 0.8, gain: 0.25 }); },
  pick() { tone(140, 0.1, { type: 'triangle', gain: 0.2, slide: 1.4 }); },
  drop() { noise(0.1, { freq: 300, q: 0.7, gain: 0.5, type: 'lowpass' }); },
  tape() { noise(0.25, { freq: 5000, q: 0.5, gain: 0.15 }); },
  coil() { tone(300, 0.15, { gain: 0.1, slide: 1.5 }); tone(450, 0.15, { gain: 0.1, slide: 1.5, delay: 0.12 }); },
  knot() { tone(120, 0.25, { type: 'sawtooth', gain: 0.12, slide: 0.7 }); },
  check(ok) {
    if (ok) { tone(440, 0.12, { gain: 0.15 }); tone(660, 0.18, { gain: 0.15, delay: 0.14 }); }
    else tone(160, 0.3, { type: 'square', gain: 0.08 });
  },
  howl() { tone(2400, 0.9, { type: 'sine', gain: 0.12, slide: 1.15 }); },
  eat() { noise(0.15, { freq: 800, q: 1, gain: 0.2 }); tone(500, 0.2, { gain: 0.06, delay: 0.1 }); },
  coin() { tone(880, 0.1, { type: 'square', gain: 0.07 }); tone(1320, 0.2, { type: 'square', gain: 0.07, delay: 0.1 }); },
  yank() { noise(0.18, { freq: 900, q: 2, gain: 0.4 }); tone(300, 0.2, { type: 'triangle', gain: 0.2, slide: 0.5 }); },
};

// Короткие ноты, чтобы при снятии питания не оставался зацикленный звук.
export function banquetBeat(step, music, mic) {
  const bass = [110, 110, 146.83, 164.81, 87.31, 87.31, 98, 123.47][step % 8];
  if (music > 0) {
    tone(bass, .23, { gain: .16 * music, type: 'triangle' });
    if (step % 2 === 0) tone(140, .18, { slide: .32, gain: .19 * music });
    else noise(.09, { freq: 4900, gain: .07 * music });
    if (step % 4 === 3) tone(bass * 4, .21, { gain: .045 * music });
  }
  if (mic > 0 && step % 8 < 3) {
    tone([196, 220, 174.61][step % 8], .18, { slide: .82, gain: .055 * mic, type: 'triangle' });
  }
}
