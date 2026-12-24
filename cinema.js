/* Toonforge cinema: shot language, an auto-director (shot planner), camera moves, depth of field, colour grading, film look.
   Pure helpers: the Stage owns the canvas and calls into this file. The same planner feeds the downloadable video prompt. */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/* ---------- vocabulary ---------- */
export const SIZES = ['establishing', 'wide', 'full', 'two', 'medium', 'mcu', 'close', 'ecu', 'ots'];
export const MOVES = ['static', 'push_in', 'pull_out', 'pan_left', 'pan_right', 'crane_up', 'crane_down', 'track', 'handheld', 'dolly_zoom', 'orbit'];
export const ANGLES = ['eye', 'low', 'high', 'dutch'];
export const FOCUS = ['speaker', 'listener', 'both', 'all'];
export const TRANSITIONS = ['cut', 'wipe', 'fade', 'dissolve', 'iris', 'smash', 'whip', 'rewind'];
const ALIAS = {
  talk: 'mcu', punch: 'close', reaction: 'mcu', over_the_shoulder: 'ots', over_shoulder: 'ots', two_shot: 'two', twoshot: 'two', closeup: 'close', close_up: 'close', cu: 'close', ecu: 'ecu',
  extreme_close: 'ecu', extreme_close_up: 'ecu', medium_close: 'mcu', medium_close_up: 'mcu', mcu: 'mcu', cowboy: 'medium', ms: 'medium', medium_shot: 'medium', ws: 'wide', long: 'wide', master: 'wide', ews: 'establishing', establish: 'establishing',
  full_shot: 'full', fs: 'full', ots: 'ots', pov: 'mcu',
};
const norm = (v) => String(v || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
export const normSize = (v) => { const k = norm(v); return SIZES.includes(k) ? k : ALIAS[k] || null; };
export const normMove = (v) => { const k = norm(v).replace('dolly_in', 'push_in').replace('dolly_out', 'pull_out').replace('zoom_in', 'push_in').replace('zoom_out', 'pull_out').replace('tracking', 'track').replace('pan_l', 'pan_left').replace('pan_r', 'pan_right').replace('vertigo', 'dolly_zoom').replace('crane', 'crane_up').replace('shaky', 'handheld'); return MOVES.includes(k) ? k : null; };
export const normAngle = (v) => { const k = norm(v).replace('low_angle', 'low').replace('high_angle', 'high').replace('dutch_angle', 'dutch').replace('tilt', 'dutch').replace('hero', 'low'); return ANGLES.includes(k) ? k : null; };
export const normFocus = (v) => { const k = norm(v); return FOCUS.includes(k) ? k : null; };
export const normTransition = (v) => { const k = norm(v); return TRANSITIONS.includes(k) ? k : null; };

/* ---------- colour looks ---------- */
export const LOOKS = {
  natural: { label: 'Natural', sat: 1.06, con: 1.04, bri: 1, vig: 0.22, glow: 0.1, grain: 0.035 },
  warm: { label: 'Warm & golden', sat: 1.12, con: 1.05, bri: 1.02, vig: 0.28, glow: 0.2, grain: 0.04, soft: ['#ffa24a', 0.26], mult: ['#ffd9b0', 0.12] },
  teal_orange: { label: 'Teal & orange (blockbuster)', sat: 1.14, con: 1.12, bri: 0.98, vig: 0.34, glow: 0.16, grain: 0.045, soft: ['#ff9a48', 0.2], mult: ['#6fb7c4', 0.2] },
  cool: { label: 'Cool night', sat: 1.0, con: 1.1, bri: 0.95, vig: 0.4, glow: 0.14, grain: 0.05, soft: ['#4c78ff', 0.22], mult: ['#9bb6ff', 0.16] },
  noir: { label: 'Noir (black & white)', sat: 0.08, con: 1.3, bri: 0.94, vig: 0.58, glow: 0.12, grain: 0.09 },
  dream: { label: 'Dreamy glow', sat: 1.1, con: 0.96, bri: 1.05, vig: 0.2, glow: 0.42, grain: 0.02, soft: ['#ffc6ea', 0.26] },
  neon: { label: 'Neon', sat: 1.4, con: 1.16, bri: 0.97, vig: 0.4, glow: 0.34, grain: 0.04, soft: ['#c04dff', 0.2], mult: ['#7fe3ff', 0.1] },
  horror: { label: 'Spooky', sat: 0.55, con: 1.2, bri: 0.88, vig: 0.62, glow: 0.08, grain: 0.07, soft: ['#2f7a55', 0.24], mult: ['#9ab8a2', 0.2] },
  vintage: { label: 'Vintage film', sat: 0.8, con: 1.05, bri: 1.0, vig: 0.4, glow: 0.18, grain: 0.12, soft: ['#d9a866', 0.34] },
};
export const LOOK_IDS = Object.keys(LOOKS);
export const normLook = (v) => { const k = norm(v).replace('teal_and_orange', 'teal_orange').replace('golden', 'warm').replace('night', 'cool').replace('black_and_white', 'noir').replace('spooky', 'horror'); return LOOKS[k] ? k : null; };
const NIGHT = /night|city|space|dark|moon|neon|cyber|galaxy|cave|dungeon/, SUN = /sunset|beach|farm|village|desert|savanna|market|garden|sunrise|summer/, SPOOKY = /haunt|graveyard|spooky|forest_night|swamp|castle|ghost/;
export function lookFor(sc, fallback = 'natural') {
  const k = normLook(sc?.look); if (k) return k;
  const bg = String(sc?.background || '').toLowerCase();
  if (SPOOKY.test(bg)) return 'horror'; if (/neon|cyber|arcade/.test(bg)) return 'neon'; if (NIGHT.test(bg)) return 'teal_orange'; if (SUN.test(bg)) return 'warm'; if (/space|galaxy|aurora/.test(bg)) return 'cool';
  return fallback;
}

/* ---------- framing: size name -> zoom / centre ---------- */
const VIS = { establishing: 3.0, wide: 2.55, full: 1.5, two: 1.2, medium: 0.96, mcu: 0.66, close: 0.44, ecu: 0.22 };          // frame height / character height
const CYF = { establishing: 0.45, wide: 0.45, full: 0.52, two: 0.68, medium: 0.70, mcu: 0.79, close: 0.88, ecu: 0.935 };       // frame centre height above the feet / character height
/** subjects: [{x, hc}] in world px (hc = character height in px).  look: +1 / -1 = which way the main subject looks (for look-room). */
export function framing(size, subjects, W, H, groundY, look = 0) {
  const s0 = subjects[0] || { x: W / 2, hc: 260 }, hc = s0.hc;
  const gy = s0.y ?? groundY;
  let z = clamp(H / ((VIS[size] || 2) * hc), 1, 4.6), cy = gy - (CYF[size] || 0.5) * hc;
  let cx = s0.x;
  if (subjects.length > 1) {
    const xs = subjects.map((s) => s.x), mn = Math.min(...xs), mx = Math.max(...xs); cx = (mn + mx) / 2;
    z = Math.min(z, clamp(W / (mx - mn + hc * 1.15), 1, 4.6));
  } else if (size !== 'wide' && size !== 'establishing') cx += look * 0.15 * (W / z);        // look room: subject sits on the third, space in front of the eyes
  if (size === 'wide' || size === 'establishing') { z = 1; cy = H / 2; if (subjects.length > 1) cx = W / 2; }
  return { z, cx, cy };
}

/* ---------- camera moves: offsets on top of the framed shot ---------- */
export function moveOffsets(mv, now, W, H, z) {
  if (!mv || mv.type === 'static') return { zm: 1, dx: 0, dy: 0, roll: 0, bgz: 1 };
  const p = clamp((now - mv.t0) / mv.dur, 0, 1), e = ease(p), Wv = W / z, Hv = H / z, a = mv.amt ?? 1;
  switch (mv.type) {
    case 'push_in': return { zm: 1 + 0.2 * a * e, dx: 0, dy: 0, roll: 0, bgz: 1 };
    case 'pull_out': return { zm: 1 + 0.2 * a * (1 - e), dx: 0, dy: 0, roll: 0, bgz: 1 };
    case 'pan_left': return { zm: 1, dx: (0.5 - e) * 0.16 * a * Wv, dy: 0, roll: 0, bgz: 1 };
    case 'pan_right': return { zm: 1, dx: (e - 0.5) * 0.16 * a * Wv, dy: 0, roll: 0, bgz: 1 };
    case 'crane_up': return { zm: 1, dx: 0, dy: (0.5 - e) * 0.2 * a * Hv, roll: 0, bgz: 1 };
    case 'crane_down': return { zm: 1, dx: 0, dy: (e - 0.5) * 0.2 * a * Hv, roll: 0, bgz: 1 };
    case 'orbit': return { zm: 1.04, dx: Math.sin(p * Math.PI) * 0.05 * Wv * a * (mv.dir || 1), dy: 0, roll: Math.sin(p * Math.PI * 2) * 0.012 * a, bgz: 1 };
    case 'dolly_zoom': return { zm: 1 + 0.5 * a * e, dx: 0, dy: 0, roll: 0, bgz: 1 / (1 + 0.42 * a * e) };       // the "Vertigo" effect: subject grows, background stretches away
    default: return { zm: 1, dx: 0, dy: 0, roll: 0, bgz: 1 };
  }
}
/** smooth handheld noise (px, rad) */
export function handheld(t, amt) {
  if (!amt) return [0, 0, 0];
  return [(Math.sin(t * 2.3) + Math.sin(t * 4.1 + 1.3) * 0.6) * 2.6 * amt, (Math.sin(t * 1.9 + 0.6) + Math.sin(t * 3.7 + 2.1) * 0.5) * 2.2 * amt, Math.sin(t * 1.3 + 0.4) * 0.0035 * amt];
}

/* ---------- the director: plans every beat of a scene ---------- */
const STRONG_EMO = new Set(['surprised', 'angry', 'sad', 'excited', 'worried', 'scared', 'proud']);
const STRONG_ACT = new Set(['hit', 'fall', 'surprised', 'angry', 'sad', 'laugh', 'cry', 'jump', 'cheer']);
const PUNCH_SFX = new Set(['vineboom', 'scratch', 'wahwah', 'buzzer', 'crickets', 'bruh', 'sting', 'tada', 'drumroll', 'kaching', 'gasp', 'splat', 'bonk', 'boing', 'laugh', 'censor']);
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };

/** @returns {Array<{size,angle,move,focus,cut,ots,speaker,listener,reaction,why}>} one entry per beat.  The script's own shot choices always win. */
export function planScene(sc, opts = {}) {
  const beats = sc?.beats || [], n = beats.length, plan = [];
  const ids = [...new Set([...(sc?.cast || []), ...beats.map((b) => b.character)])].filter(Boolean);
  const seed = hash(String(sc?.background || '') + n + (beats[0]?.line || ''));
  let last = null, runClose = 0, since = 9, reactions = 0, cyc = Math.floor(seed * 3);
  beats.forEach((b, i) => {
    const speaker = b.character, listener = b.target && b.target !== speaker && ids.includes(b.target) ? b.target : ids.find((x) => x !== speaker) || null;
    const line = b.line || '', talky = !!line, strong = /[!?]\s*$/.test(line) || STRONG_EMO.has(b.emotion) || STRONG_ACT.has(b.action);
    const punch = !!b.sfx && PUNCH_SFX.has(b.sfx), moving = !!(b.move || b.drive || b.enter), big = /^(run|walk|jump|fall|hit|punch|kick|dance|cheer)$/.test(b.action || '');
    const own = { size: normSize(b.camera), angle: normAngle(b.angle), move: normMove(b.cam_move), focus: normFocus(b.focus) };
    let p = { size: 'medium', angle: 'eye', move: 'static', focus: 'speaker', cut: 'hard', ots: false, speaker, listener, reaction: null, why: '' };
    const sameSpeaker = i > 0 && beats[i - 1].character === speaker;
    if (i === 0) { p = { ...p, size: sc?.camera === 'close' ? 'mcu' : 'wide', move: ids.length > 1 ? 'push_in' : 'push_in', focus: 'all', cut: 'glide', why: 'establishing shot: show the place and the people, then drift in' }; }
    else if (moving && !talky) { p = { ...p, size: 'full', move: /run/.test(b.action || '') ? 'handheld' : 'track', focus: 'speaker', cut: 'glide', angle: /run/.test(b.action || '') ? 'low' : 'eye', why: 'tracking shot follows the movement' }; }
    else if (moving && talky) { p = { ...p, size: 'full', move: 'track', focus: 'speaker', cut: 'glide', why: 'walk-and-talk: the camera travels with them' }; }
    else if (/^(hit|fall)$/.test(b.action || '')) { p = { ...p, size: 'close', move: 'handheld', angle: b.action === 'fall' ? 'high' : 'eye', cut: 'hard', why: 'impact: hard cut in close with a shake' }; runClose++; }
    else if (talky && ids.length > 1) {
      if (sameSpeaker && last) { p = { ...p, size: ['close', 'full', 'mcu'].filter((x) => x !== last.size)[i % 2], angle: ['low', 'eye', 'high'][i % 3], move: 'push_in', why: 'same speaker: cut to a new angle' }; }
      else if (strong && runClose < 2) { p = { ...p, size: 'close', move: 'push_in', angle: /angry|proud/.test(b.emotion || '') ? 'low' : /sad|scared|worried/.test(b.emotion || '') ? 'high' : 'eye', why: 'emotional peak: close-up with a slow push-in' }; runClose++; }
      else {
        const kinds = ['ots', 'mcu', 'two', 'ots']; const k = kinds[(cyc++) % kinds.length];
        if (k === 'ots') p = { ...p, size: 'ots', ots: true, focus: 'speaker', move: 'static', why: 'over-the-shoulder: listener soft in the foreground, speaker sharp' };
        else if (k === 'two') p = { ...p, size: 'two', focus: 'both', move: since > 2 ? 'push_in' : 'static', why: 'two-shot: both actors share the frame' };
        else p = { ...p, size: 'mcu', focus: 'speaker', move: 'static', why: 'medium close-up on the speaker, background melts away' };
        runClose = 0;
      }
    } else if (talky) { p = { ...p, size: strong ? 'close' : 'mcu', move: 'push_in', focus: 'speaker', cut: sameSpeaker ? 'glide' : 'hard', why: 'single actor: close and intimate' }; }
    else if (big) { p = { ...p, size: 'full', move: 'static', focus: 'speaker', why: 'action beat: full body so we see the whole gag' }; }
    else { p = { ...p, size: 'medium', focus: 'speaker', why: 'quiet beat' }; }

    if (i === n - 1 && n > 2 && !own.size && !strong) { p = { ...p, size: ids.length > 1 ? 'two' : 'medium', move: 'pull_out', focus: 'all', cut: 'glide', ots: false, why: 'closing shot: pull back and let it breathe' }; }
    // comedy timing: after a punchline hold on the listener's reaction
    if (talky && listener && (punch || (strong && /[!]\s*$/.test(line) && ['surprised', 'angry', 'excited'].includes(b.emotion))) && reactions < 3 && i < n - 1 && since >= 2) { p.reaction = { id: listener, dur: 0.85 }; reactions++; since = 0; }
    since++;
    if (p.move === 'static') p.move = ['push_in', 'pan_left', 'pull_out', 'pan_right'][i % 4];   // the camera always drifts
    // the script's own choices override
    if (own.size) { p.size = own.size; p.ots = own.size === 'ots'; }
    if (own.angle) p.angle = own.angle; if (own.move) p.move = own.move; if (own.focus) p.focus = own.focus;
    if (p.size === 'ots' && !listener) { p.size = 'mcu'; p.ots = false; }
    if (!['close', 'ecu', 'mcu'].includes(p.size)) runClose = 0;
    last = p; plan.push(p);
  });
  return plan;
}

/* ---------- depth of field (cheap: shrink -> small blur -> grow) ---------- */
export class Blur {
  constructor() { this.a = null; this.b = null; this.ok = null; }
  _c(name, w, h) { let c = this[name]; if (!c || c.width !== w || c.height !== h) { c = document.createElement('canvas'); c.width = w; c.height = h; this[name] = c; } return c; }
  /** draw src (a W x H canvas) onto dst softened by `px` pixels (in output pixels) */
  blit(dst, src, W, H, px) {
    if (px < 0.8) { dst.drawImage(src, 0, 0, W, H); return; }
    const ds = px > 7 ? 4 : px > 3 ? 3 : 2, sw = Math.ceil(W / ds), sh = Math.ceil(H / ds), pad = Math.ceil(px / ds * 2.2) + 2;
    const a = this._c('a', sw + pad * 2, sh + pad * 2), ac = a.getContext('2d');
    ac.setTransform(1, 0, 0, 1, 0, 0); ac.clearRect(0, 0, a.width, a.height); ac.imageSmoothingEnabled = true; ac.imageSmoothingQuality = 'high';
    ac.drawImage(src, 0, 0, src.width || W, src.height || H, pad, pad, sw, sh);
    // replicate the edge pixels into the padding so the blur does not darken the borders
    ac.drawImage(a, pad, pad, 1, sh, 0, pad, pad, sh); ac.drawImage(a, pad + sw - 1, pad, 1, sh, pad + sw, pad, pad, sh);
    ac.drawImage(a, 0, pad, a.width, 1, 0, 0, a.width, pad); ac.drawImage(a, 0, pad + sh - 1, a.width, 1, 0, pad + sh, a.width, pad);
    let out = a;
    if (this.ok === null) { try { this.ok = 'filter' in ac; } catch { this.ok = false; } }
    if (this.ok) { const b = this._c('b', a.width, a.height), bc = b.getContext('2d'); bc.setTransform(1, 0, 0, 1, 0, 0); bc.clearRect(0, 0, b.width, b.height); bc.filter = `blur(${(px / ds).toFixed(2)}px)`; bc.drawImage(a, 0, 0); bc.filter = 'none'; out = b; }
    dst.save(); dst.imageSmoothingEnabled = true; dst.imageSmoothingQuality = 'high'; dst.drawImage(out, pad, pad, sw, sh, 0, 0, W, H); dst.restore();
  }
}

/* ---------- film look: grade, glow, vignette, grain, letterbox ---------- */
let GRAIN = null;
function grainPattern(ctx) {
  if (!GRAIN) { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), d = g.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (Math.random() - 0.5) * 190; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); GRAIN = c; }
  return ctx.createPattern(GRAIN, 'repeat');
}
export class Post {
  constructor() { this.s = null; this.g = null; this.f = null; this.canFilter = null; }
  _c(name, w, h) { let c = this[name]; if (!c || c.width !== w || c.height !== h) { c = document.createElement('canvas'); c.width = w; c.height = h; this[name] = c; } return c; }
  /** grade the picture already drawn on ctx.  amt: 0..1 strength of the look. bars: letterbox height in px. */
  apply(ctx, W, H, lookId, t, amt = 1, bars = 0) {
    const L = LOOKS[lookId] || LOOKS.natural; amt = clamp(amt, 0, 1);
    if (this.canFilter === null) { try { this.canFilter = 'filter' in ctx; } catch { this.canFilter = false; } }
    // 1) colour: saturation / contrast / brightness
    const sat = lerp(1, L.sat, amt), con = lerp(1, L.con, amt), bri = lerp(1, L.bri, amt);
    if (this.canFilter && (Math.abs(sat - 1) > 0.02 || Math.abs(con - 1) > 0.02 || Math.abs(bri - 1) > 0.02)) {
      const s = this._c('s', W, H), sc = s.getContext('2d'); sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, W, H); sc.drawImage(ctx.canvas, 0, 0);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.filter = `saturate(${sat.toFixed(3)}) contrast(${con.toFixed(3)}) brightness(${bri.toFixed(3)})`; ctx.drawImage(s, 0, 0); ctx.filter = 'none'; ctx.restore();
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 2) glow (bloom): blurred bright copy added back
    const glow = L.glow * amt;
    if (glow > 0.02) {
      const gw = Math.ceil(W / 6), gh = Math.ceil(H / 6), g = this._c('g', gw, gh), gc = g.getContext('2d'); gc.setTransform(1, 0, 0, 1, 0, 0); gc.clearRect(0, 0, gw, gh);
      gc.imageSmoothingEnabled = true; gc.imageSmoothingQuality = 'high'; gc.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, gw, gh);
      if (this.canFilter) { const f = this._c('f', gw, gh), fc = f.getContext('2d'); fc.clearRect(0, 0, gw, gh); fc.filter = 'blur(3px) brightness(1.25) contrast(1.1)'; fc.drawImage(g, 0, 0); fc.filter = 'none'; ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = glow; ctx.imageSmoothingEnabled = true; ctx.drawImage(f, 0, 0, gw, gh, 0, 0, W, H); }
      else { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = glow * 0.6; ctx.drawImage(g, 0, 0, gw, gh, 0, 0, W, H); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // 3) tints
    if (L.mult) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = L.mult[1] * amt; ctx.fillStyle = L.mult[0]; ctx.fillRect(0, 0, W, H); }
    if (L.soft) { ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = L.soft[1] * amt * 1.6; ctx.fillStyle = L.soft[0]; ctx.fillRect(0, 0, W, H); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    // 4) vignette
    const v = L.vig * amt;
    if (v > 0.01) { const r = Math.hypot(W, H) / 2, g = ctx.createRadialGradient(W / 2, H / 2, r * 0.42, W / 2, H / 2, r * 1.02); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${v.toFixed(3)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    // 5) film grain
    const gr = L.grain * amt;
    if (gr > 0.005) { ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = Math.min(0.35, gr * 3.2); ctx.fillStyle = grainPattern(ctx); ctx.translate((Math.floor(t * 24) * 37) % 160, (Math.floor(t * 24) * 91) % 160); ctx.fillRect(-160, -160, W + 320, H + 320); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    // 6) letterbox
    if (bars > 0.5) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bars); ctx.fillRect(0, H - bars, W, bars); }
    ctx.restore();
  }
}
