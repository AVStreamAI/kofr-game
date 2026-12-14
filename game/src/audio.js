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
  dial() {
    tone(425, .85, { gain: .068 });
    tone(425, .36, { gain: .055, delay: 1.4 });
  },
  paper() {
    noise(.36, { freq: 2100, gain: .19 });
    noise(.56, { freq: 1050, gain: .16 });
  },
  ring() {
    for (const delay of [0, .16, .32, .95, 1.11, 1.27]) {
      tone(810, .16, { gain: .05, delay });
      tone(1080, .17, { gain: .034, delay });
    }
  },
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
export function banquetBeat(step, music) {
  const bass = [110, 110, 146.83, 164.81, 87.31, 87.31, 98, 123.47][step % 8];
  if (music > 0) {
    tone(bass, .23, { gain: .16 * music, type: 'triangle' });
    if (step % 2 === 0) tone(140, .18, { slide: .32, gain: .19 * music });
    else noise(.09, { freq: 4900, gain: .07 * music });
    if (step % 4 === 3) tone(bass * 4, .21, { gain: .045 * music });
  }
}

// Голос тоста: импульсы голосовых связок и три подвижных резонанса.
// Слоги идут в собственном ритме, независимо от музыки.
const vowels = [
  [680, 1180, 2450], [430, 850, 2300], [340, 760, 2150],
  [510, 1550, 2510], [370, 1870, 2480], [540, 1100, 2260],
];
const nasal = [265, 980, 2050];
const rate = 22050;
const random = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const blend = (a, b, t) => a + (b - a) * t;

export function mumble(pitch, size) {
  const count = pick([4, 5, 6, 8, 9]);
  const samples = new Float32Array(rate * 4);
  const filters = [90, 135, 195].map((width, i) => {
    const r = Math.exp(-Math.PI * width / rate);
    return { r, weight: [1, .52, .16][i] * (1 - r), a: 0, b: 0, coeff: 0 };
  });
  let pos = 0, phase = 0, drift = 0, peak = .001;
  let previous = nasal, lastPitch = pitch;
  const question = Math.random() < .24;
  for (let j = 0; j < count; j++) {
    const last = j === count - 1;
    const vowel = pick(vowels);
    const consonant = pick(['m', 'm', 'b', 'l', 'd', 'sh', 'v']);
    const start = consonant === 'l' ? [370, 1420, 2600] : nasal;
    const n = Math.round(rate * (last ? random(.24, .39) : random(.115, .24)));
    const attack = random(.13, .33);
    const stress = random(.6, 1);
    const target = pitch * (last ? (question ? 1.28 : .76) : random(.9, 1.2) + .1 * Math.sin(Math.PI * j / count));
    for (let i = 0; i < n; i++, pos++) {
      const t = i / n;
      const open = Math.min(1, Math.max(0, (t - attack) * 5));
      const close = Math.min(1, t * 9);
      const f0 = blend(lastPitch, target, t) + 6 * Math.sin(Math.PI * t) + drift;
      phase += f0 / rate;
      if (phase >= 1) { phase -= 1; drift = random(-2, 2); }
      const air = Math.random() * 2 - 1;
      const hiss = consonant === 'sh' || consonant === 'v';
      const plosive = consonant === 'b' || consonant === 'd';
      const voiced = blend(plosive ? .025 : hiss ? .11 : .48, 1, open);
      const source = voiced * (2 * phase - 1 + .045 * air)
        + air * (hiss ? .55 * (1 - open) : plosive && t > attack && open < .19 ? .5 : 0);
      let value = 0;
      for (let k = 0; k < filters.length; k++) {
        const f = filters[k];
        if (i % 16 === 0) {
          const hz = blend(blend(previous[k], start[k], close), vowel[k], open) * size;
          const angle = 2 * Math.PI * hz / rate;
          f.coeff = 2 * f.r * Math.cos(angle);
          f.scale = f.weight * Math.sin(angle);
        }
        const y = f.coeff * f.a - f.r * f.r * f.b + f.scale * source;
        f.b = f.a;
        f.a = y;
        value += y;
      }
      const envelope = Math.min(1, i / 140, (n - i) / (last ? 1800 : 360));
      samples[pos] = value * stress * envelope;
      peak = Math.max(peak, Math.abs(samples[pos]));
    }
    previous = vowel;
    lastPitch = target;
    if (!last && Math.random() < .18) pos += Math.floor(rate * random(.04, .13));
  }
  for (let i = 0; i < pos; i++) samples[i] = Math.tanh(2 * samples[i] / peak);
  return samples.subarray(0, pos);
}

export class ToastVoice {
  stop() {
    if (!this.source) return;
    const now = ac().currentTime;
    this.gain.gain.setTargetAtTime(0, now, .006);
    this.source.stop(now + .04);
    this.source = null;
  }

  update(command, volume) {
    if (!command || !volume) { this.stop(); return 0; }
    const a = ac();
    if (this.command !== command) {
      this.stop();
      this.command = command;
      this.pitch = random(102, 144);
      this.size = random(.92, 1.08);
    }
    if (!this.source || a.currentTime >= this.next) {
      this.data = mumble(this.pitch, this.size);
      const buffer = a.createBuffer(1, this.data.length, rate);
      buffer.copyToChannel(this.data, 0);
      this.source = a.createBufferSource();
      this.source.buffer = buffer;
      this.gain = a.createGain();
      this.gain.gain.value = 0;
      this.source.connect(this.gain).connect(a.destination);
      this.start = a.currentTime;
      this.source.start(this.start);
      this.next = this.start + buffer.duration + random(.14, .52);
    }
    if (this.volume !== volume || this.current !== this.source) {
      this.current = this.source;
      this.volume = volume;
      this.gain.gain.setTargetAtTime(.38 * volume, a.currentTime, .012);
    }
    const offset = Math.floor((a.currentTime - this.start) * rate);
    let peak = 0;
    for (let i = offset; i < Math.min(offset + 512, this.data.length); i++) {
      peak = Math.max(peak, Math.abs(this.data[i]));
    }
    return peak;
  }
}
