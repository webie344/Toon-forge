/* Toonforge background music: generated live with WebAudio (no files, no licences).
   It plays through the same audio graph that gets recorded into the video. */
export const MOODS = ['upbeat', 'playful', 'calm', 'dramatic'];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MAJ = [0, 4, 7], MIN = [0, 3, 7];
const SONGS = {
  upbeat:   { bpm: 120, key: 48, prog: [[0, MAJ], [7, MAJ], [9, MIN], [5, MAJ]] },
  playful:  { bpm: 108, key: 55, prog: [[0, MAJ], [5, MAJ], [0, MAJ], [7, MAJ]] },
  calm:     { bpm: 72,  key: 45, prog: [[0, MIN], [8, MAJ], [3, MAJ], [10, MAJ]] },
  dramatic: { bpm: 92,  key: 45, prog: [[0, MIN], [8, MAJ], [5, MIN], [7, MAJ]] },
};

export class Music {
  /** @param ctx AudioContext  @param outs nodes the music should be connected to (speakers + recorder) */
  constructor(ctx, outs) {
    this.ctx = ctx; this.vol = 0.2;
    this.bus = ctx.createGain(); this.bus.gain.value = 0;
    outs.forEach((o) => this.bus.connect(o));
    const n = ctx.sampleRate; this.noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.timer = null; this.mood = null;
  }

  start(mood, vol = 0.2) {
    this.stop(0, true);
    if (!SONGS[mood]) return;
    const { ctx } = this;
    this.mood = mood; this.vol = vol; this.song = SONGS[mood];
    this.step = 0; this.next = ctx.currentTime + 0.08; this.stepDur = 60 / this.song.bpm / 4;
    this.bus.gain.cancelScheduledValues(ctx.currentTime);
    this.bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.bus.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.6);
    this.timer = setInterval(() => this.tick(), 30);
  }

  stop(fade = 0.6, instant = false) {
    const { ctx } = this;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.bus.gain.cancelScheduledValues(ctx.currentTime);
    if (instant || fade <= 0) { this.bus.gain.setValueAtTime(0, ctx.currentTime); return; }
    this.bus.gain.setValueAtTime(this.bus.gain.value, ctx.currentTime);
    this.bus.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
  }

  /** Lowers the music while someone speaks. */
  duck(seconds) {
    if (!this.timer) return;
    const { ctx } = this, t = ctx.currentTime;
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(this.vol * 0.38, t, 0.06);
    this.bus.gain.setTargetAtTime(this.vol, t + seconds + 0.1, 0.3);
  }

  tick() {
    while (this.next < this.ctx.currentTime + 0.3) { this.schedule(this.step, this.next); this.next += this.stepDur; this.step++; }
  }

  /* ----- instruments ----- */
  tone(f, t, dur, { type = 'triangle', vol = 0.2, lp = 0, a = 0.005, glide = 0 } = {}) {
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); node = fl; }
    node.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.05);
  }
  pad(freqs, t, dur, vol, lp) {
    const { ctx } = this;
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = (i - 1) * 7; fl.type = 'lowpass'; fl.frequency.value = lp;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.25); g.gain.linearRampToValueAtTime(vol * 0.8, t + dur * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(fl); fl.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.05);
    });
  }
  noise(t, dur, { vol = 0.1, hp = 6000, bp = 0 } = {}) {
    const { ctx } = this, s = ctx.createBufferSource(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    s.buffer = this.noiseBuf; fl.type = bp ? 'bandpass' : 'highpass'; fl.frequency.value = bp || hp;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  kick(t, vol = 0.5) { this.tone(150, t, 0.16, { type: 'sine', vol, glide: 42, a: 0.002 }); }

  /* ----- patterns, one call per 16th note ----- */
  schedule(step, t) {
    const s = this.song, st = step % 16, bar = Math.floor(step / 16), [root, q] = s.prog[bar % s.prog.length];
    const base = s.key + root, notes = q.map((i) => base + i), beat = this.stepDur * 4;
    if (st === 0) {
      const pv = { upbeat: [0.05, 1400], playful: [0.035, 1100], calm: [0.07, 700], dramatic: [0.07, 520] }[this.mood];
      this.pad(notes.map((n) => mtof(n + (this.mood === 'dramatic' ? 0 : 12))), t, beat * 4, pv[0], pv[1]);
    }
    if (this.mood === 'upbeat') {
      if (st % 4 === 0) this.kick(t, 0.45);
      if (st === 4 || st === 12) this.noise(t, 0.12, { vol: 0.18, bp: 1800 });
      if (st % 4 === 2) this.noise(t, 0.05, { vol: 0.07, hp: 7000 });
      if ([0, 6, 8, 14].includes(st)) this.tone(mtof(base - 12), t, 0.28, { type: 'triangle', vol: 0.34, lp: 600 });
      if (st % 2 === 0) { const k = [0, 1, 2, 1][(st / 2) % 4]; this.tone(mtof(notes[k] + 12), t, 0.22, { type: 'triangle', vol: 0.15, lp: 3500 }); }
    } else if (this.mood === 'playful') {
      if (st === 0 || st === 8) this.kick(t, 0.4);
      if (st === 4 || st === 12) this.noise(t, 0.08, { vol: 0.14, bp: 2400 });
      if (st % 2 === 0) this.noise(t, 0.03, { vol: 0.05, hp: 8000 });
      if (st === 0 || st === 8) this.tone(mtof(base - 12 + (st === 8 ? 7 : 0)), t, 0.2, { type: 'sine', vol: 0.4 });
      if ([0, 3, 6, 10, 12, 14].includes(st)) {
        const n = notes[(st * 3 + bar) % 3] + (st > 8 ? 24 : 12);
        this.tone(mtof(n), t, 0.16, { type: 'sine', vol: 0.22 }); this.tone(mtof(n + 12), t, 0.08, { type: 'sine', vol: 0.06 });
      }
    } else if (this.mood === 'calm') {
      if (st === 0) this.tone(mtof(base - 12), t, beat * 3.5, { type: 'sine', vol: 0.25, a: 0.08 });
      if (st % 4 === 0) { const k = [0, 1, 2, 1][(st / 4 + bar) % 4]; this.tone(mtof(notes[k] + 12), t, 1.2, { type: 'sine', vol: 0.13, a: 0.01 }); }
      if (st === 8) this.noise(t, 0.2, { vol: 0.03, hp: 7000 });
    } else if (this.mood === 'dramatic') {
      if (st === 0 || st === 3) this.kick(t, 0.6);
      if (st === 8) this.noise(t, 0.25, { vol: 0.07, bp: 900 });
      if (st === 0) this.tone(mtof(base - 12), t, beat * 3.8, { type: 'sawtooth', vol: 0.14, lp: 260, a: 0.1 });
      if ([0, 6, 10, 13].includes(st)) this.tone(mtof(notes[(st + bar) % 3] + 12 + (bar % 4 === 3 ? 12 : 0)), t, 0.3, { type: 'triangle', vol: 0.14, lp: 2200 });
    }
  }
}

/* Short UI-style sound effects (whoosh, pop, ding...) that make pop-in graphics feel real. Recorded too. */
export class Sfx {
  constructor(ctx, outs) {
    this.ctx = ctx; this.bus = ctx.createGain(); this.bus.gain.value = 0.55;
    outs.forEach((o) => this.bus.connect(o));
    const n = ctx.sampleRate; this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  tone(f0, f1, t, dur, vol, type = 'sine') {
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.03);
  }
  play(kind) {
    const { ctx } = this, t = ctx.currentTime + 0.01;
    if (kind === 'whoosh') {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(2800, t + 0.32);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      s.connect(f); f.connect(g); g.connect(this.bus); s.start(t, Math.random() * 0.4); s.stop(t + 0.42);
    } else if (kind === 'pop') this.tone(380, 820, t, 0.1, 0.5);
    else if (kind === 'ding') { this.tone(880, 880, t, 0.7, 0.28); this.tone(1318, 1318, t + 0.02, 0.6, 0.18); }
    else if (kind === 'thud') { this.tone(130, 38, t, 0.24, 0.9); }
    else if (kind === 'tick') this.tone(1900, 1900, t, 0.03, 0.18, 'square');
    else if (kind === 'sparkle') for (let i = 0; i < 5; i++) this.tone(1400 + Math.random() * 1600, 2600, t + i * 0.05, 0.12, 0.2);
  }
}
