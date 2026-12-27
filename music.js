import { CLIPS, LAYERS } from './sfxpack.js';
/* Toonforge background music: generated live with WebAudio (no files, no licences).
   It plays through the same audio graph that gets recorded into the video. */
export const MOODS = ['blocky', 'upbeat', 'playful', 'calm', 'dramatic'];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const MAJ = [0, 4, 7], MIN = [0, 3, 7];
const SONGS = {
  blocky:   { bpm: 132, key: 48, prog: [[0, MAJ], [9, MIN], [5, MAJ], [7, MAJ]] },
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

  /** Loops the user's own track. */
  startTrack(buffer, vol = 0.2) {
    this.stop(0, true);
    const { ctx } = this, s = ctx.createBufferSource();
    this.vol = vol; s.buffer = buffer; s.loop = true; s.connect(this.bus);
    this.bus.gain.cancelScheduledValues(ctx.currentTime);
    this.bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.bus.gain.linearRampToValueAtTime(vol, ctx.currentTime + 0.4);
    s.start(); this.src = s;
  }

  stop(fade = 0.6, instant = false) {
    const { ctx } = this;
    if (this.src) { try { this.src.stop(ctx.currentTime + (instant ? 0 : Math.max(0, fade))); } catch { /* */ } this.src = null; }
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.bus.gain.cancelScheduledValues(ctx.currentTime);
    if (instant || fade <= 0) { this.bus.gain.setValueAtTime(0, ctx.currentTime); return; }
    this.bus.gain.setValueAtTime(this.bus.gain.value, ctx.currentTime);
    this.bus.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
  }

  /** Lowers the music while someone speaks. */
  duck(seconds) {
    if (!this.timer && !this.src) return;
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
      const pv = { blocky: [0.012, 900], upbeat: [0.05, 1400], playful: [0.035, 1100], calm: [0.07, 700], dramatic: [0.07, 520] }[this.mood];
      this.pad(notes.map((n) => mtof(n + (this.mood === 'dramatic' ? 0 : 12))), t, beat * 4, pv[0], pv[1]);
    }
    if (this.mood === 'blocky') {   // bouncy toy-game tune: wooden mallets, hopping bass, claps; the tune changes every 4 bars
      const tune = [[0, -1, 2, -1, 4, -1, 2, 3, -1, 4, -1, 5, 4, -1, 2, -1], [4, -1, -1, 5, -1, 4, 2, -1, 0, -1, 2, -1, 3, 2, 0, -1]][Math.floor(bar / 4) % 2], k = tune[st];
      if (k >= 0) { const n = [...notes, ...notes.map((x) => x + 12)][k] + 24; this.tone(mtof(n), t, 0.17, { type: 'sine', vol: 0.24, a: 0.002 }); this.tone(mtof(n) * 4, t, 0.04, { type: 'sine', vol: 0.06, a: 0.001 }); }
      if (st % 4 === 0) this.tone(mtof(base - 12 + (st % 8 ? 7 : 0)), t, 0.16, { type: 'square', vol: 0.16, lp: 500 });
      if (st % 4 === 2) this.tone(mtof(notes[1] + 12), t, 0.07, { type: 'triangle', vol: 0.1 });
      if (st === 0 || st === 8) this.kick(t, 0.32);
      if (st === 4 || st === 12) { this.noise(t, 0.05, { vol: 0.12, bp: 1500 }); this.noise(t + 0.012, 0.07, { vol: 0.1, bp: 1900 }); }
      if (st % 2) this.noise(t, 0.018, { vol: 0.03, hp: 9000 });
    } else if (this.mood === 'upbeat') {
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
    this.clips = {};
    for (const [name, b64] of Object.entries(CLIPS)) {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      ctx.decodeAudioData(bytes.buffer).then((buf) => { this.clips[name] = buf; }).catch((e) => console.warn(name, e));
    }
    const n = ctx.sampleRate; this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  tone(f0, f1, t, dur, vol, type = 'sine') {
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + dur + 0.03);
  }
  /** filtered noise burst */
  nz(t, dur, f0, f1, vol, type = 'bandpass', q = 0.9) {
    const { ctx } = this, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.bus); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.03);
  }
  /** vowel-ish "voice": sawtooth through two formant filters */
  vox(f0, f1, t, dur, vol, fa, fb) {
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const fq of [fa, fb]) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = 4; o.connect(f); f.connect(g); }
    g.connect(this.bus); o.start(t); o.stop(t + dur + 0.03);
  }
  play(kind) {
    const { ctx } = this, t = ctx.currentTime + 0.01;
    const layers = LAYERS[kind === 'bell' ? 'ding' : kind];
    if (layers && layers.every(([n]) => this.clips[n])) {      // the real clips; the tones below are only a fallback
      for (const [n, delay, gain] of layers) {
        const s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = this.clips[n]; g.gain.value = gain; s.connect(g); g.connect(this.bus); s.start(t + delay);
      }
      return;
    }
    if (kind === 'whoosh') this.nz(t, 0.4, 350, 2800, 0.5);
    else if (kind === 'fire') { this.nz(t, 1.5, 300, 900, 0.75, 'lowpass'); this.nz(t, 1.2, 1400, 700, 0.3); this.tone(90, 55, t, 1.0, 0.25, 'sawtooth'); }
    else if (kind === 'boom') { this.tone(80, 28, t, 1.3, 1.0); this.nz(t, 1.4, 700, 80, 0.85, 'lowpass'); }
    else if (kind === 'jet') { this.nz(t, 2.6, 200, 1600, 0.3); this.tone(70, 150, t, 2.4, 0.16, 'sawtooth'); }
    else if (kind === 'oof') { this.vox(260, 120, t, 0.16, 0.9, 520, 900); this.tone(180, 90, t, 0.12, 0.35, 'triangle'); }        // original toy grunt
    else if (kind === 'click') { this.tone(1300, 700, t, 0.035, 0.35, 'triangle'); this.nz(t, 0.02, 3500, 3500, 0.15, 'highpass'); }
    else if (kind === 'coin') { this.tone(988, 988, t, 0.08, 0.28, 'square'); this.tone(1319, 1319, t + 0.08, 0.3, 0.28, 'square'); }
    else if (kind === 'step') { this.tone(240, 120, t, 0.05, 0.3, 'triangle'); this.nz(t, 0.03, 1200, 700, 0.18); }
    else if (kind === 'pop') this.tone(380, 820, t, 0.1, 0.5);
    else if (kind === 'ding' || kind === 'bell') { this.tone(880, 880, t, 0.7, 0.28); this.tone(1318, 1318, t + 0.02, 0.6, 0.18); }
    else if (kind === 'thud') this.tone(130, 38, t, 0.24, 0.9);
    else if (kind === 'tick') this.tone(1900, 1900, t, 0.03, 0.18, 'square');
    else if (kind === 'sparkle') for (let i = 0; i < 5; i++) this.tone(1400 + Math.random() * 1600, 2600, t + i * 0.05, 0.12, 0.2);
    // ---- comedy / meme sounds
    else if (kind === 'boing') { this.tone(180, 620, t, 0.14, 0.5, 'triangle'); this.tone(620, 220, t + 0.14, 0.32, 0.45, 'triangle'); this.tone(240, 420, t + 0.45, 0.16, 0.3, 'triangle'); }
    else if (kind === 'bonk') { this.tone(520, 160, t, 0.12, 0.7, 'square'); this.tone(900, 300, t, 0.07, 0.4); this.nz(t, 0.08, 2500, 800, 0.3); }
    else if (kind === 'vineboom') { this.tone(95, 34, t, 0.9, 1.0); this.tone(190, 60, t, 0.35, 0.5, 'triangle'); this.nz(t, 0.25, 500, 90, 0.6, 'lowpass'); }
    else if (kind === 'scratch') { this.nz(t, 0.38, 3200, 600, 0.7, 'bandpass', 3); this.tone(1800, 300, t, 0.3, 0.2, 'sawtooth'); }
    else if (kind === 'wahwah') { [[311, 0], [293, 0.42], [277, 0.84]].forEach(([f, d]) => this.tone(f, f * 0.98, t + d, 0.38, 0.4, 'sawtooth')); this.tone(233, 150, t + 1.26, 0.9, 0.42, 'sawtooth'); }
    else if (kind === 'buzzer') { this.tone(125, 120, t, 0.7, 0.55, 'sawtooth'); this.tone(131, 126, t, 0.7, 0.4, 'square'); }
    else if (kind === 'crickets') { for (let i = 0; i < 9; i++) this.tone(4300, 4300, t + i * 0.13, 0.05, 0.09, 'square'); }
    else if (kind === 'drumroll') { for (let i = 0; i < 30; i++) this.nz(t + i * 0.055, 0.05, 220, 220, 0.18 + i * 0.012, 'lowpass', 0.5); }
    else if (kind === 'kaching') { this.nz(t, 0.06, 4000, 4000, 0.4, 'highpass'); this.tone(1568, 1568, t + 0.07, 0.5, 0.3); this.tone(2093, 2093, t + 0.07, 0.6, 0.22); }
    else if (kind === 'levelup') { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, t + i * 0.08, 0.16, 0.32, 'square')); }
    else if (kind === 'heartbeat') { for (let i = 0; i < 4; i++) { this.tone(70, 40, t + i * 0.75, 0.16, 0.8); this.tone(65, 38, t + i * 0.75 + 0.22, 0.16, 0.6); } }
    else if (kind === 'censor') this.tone(1000, 1000, t, 0.9, 0.35, 'sine');
    else if (kind === 'bruh') this.vox(150, 85, t, 0.7, 0.5, 600, 1100);
    else if (kind === 'sting') { [220, 196, 147].forEach((f, i) => { this.tone(f, f * 0.995, t + i * 0.34, 0.5, 0.5, 'sawtooth'); this.tone(f / 2, f / 2, t + i * 0.34, 0.5, 0.6); }); }
    else if (kind === 'tada') { [392, 523, 659, 784].forEach((f, i) => this.tone(f, f, t + i * 0.1, 0.5, 0.25, 'triangle')); this.tone(1047, 1047, t + 0.4, 0.8, 0.3, 'triangle'); }
    else if (kind === 'slide') this.tone(1500, 160, t, 0.9, 0.4, 'sine');
    else if (kind === 'slideup') this.tone(200, 1700, t, 0.5, 0.35, 'sine');
    else if (kind === 'gasp') this.nz(t, 0.4, 600, 2600, 0.5, 'bandpass', 1.2);
    else if (kind === 'punch') { this.tone(160, 50, t, 0.14, 0.9); this.nz(t, 0.1, 1800, 400, 0.6); }
    else if (kind === 'splat') { this.nz(t, 0.25, 900, 150, 0.8, 'lowpass', 0.7); this.tone(200, 80, t, 0.15, 0.5); }
    else if (kind === 'clock') { for (let i = 0; i < 6; i++) this.tone(i % 2 ? 1500 : 1900, i % 2 ? 1500 : 1900, t + i * 0.5, 0.04, 0.25, 'square'); }
    else if (kind === 'laugh') { for (let i = 0; i < 6; i++) this.vox(330 - i * 12, 300 - i * 12, t + i * 0.16, 0.12, 0.35, 700, 1500); }
    else if (kind === 'cheer') { this.nz(t, 1.2, 1200, 2200, 0.5, 'bandpass', 0.6); this.nz(t + 0.1, 1.0, 900, 1800, 0.4, 'bandpass', 0.6); }
  }
}

export const SFX_NAMES = ['boing','bonk','vineboom','scratch','wahwah','buzzer','crickets','drumroll','kaching','levelup','heartbeat','censor','bruh','sting','tada','slide','slideup','gasp','punch','splat','clock','laugh','cheer','whoosh','pop','ding','thud','fire','boom','jet','sparkle','oof','click','coin','step'];
/** which sounds belong AFTER the line (punchline stingers) rather than at its start */
export const SFX_AFTER = new Set(['vineboom','scratch','wahwah','buzzer','crickets','bruh','sting','tada','kaching','levelup','ding','laugh','cheer','censor','heartbeat','drumroll','slide','bonk']);
