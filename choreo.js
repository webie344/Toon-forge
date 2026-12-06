/* AI choreography: named poses + timed keyframes written by the director AI, blended on top of a beat's base action. */
const clampN = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const smooth = (u) => u * u * (3 - 2 * u);
export const EASES = {
  linear: (u) => u, smooth,
  snap: (u) => 1 - (1 - u) ** 4,
  overshoot: (u) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2; },
  anticipate: (u) => { const c1 = 1.5, c3 = c1 + 1; return c3 * u * u * u - c1 * u * u; },
  bounce: (u) => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75; if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375; return n * (u -= 2.625 / d) * u + 0.984375; },
};
export const EASE_NAMES = Object.keys(EASES);
const MOODS = ['neutral', 'smile', 'laugh', 'sad', 'angry', 'o'];
const EYES = ['open', 'closed', 'happy', 'wide', 'angry', 'sad', 'x', 'ouch'];

/** Poses use the engine's own joint fields: aR/aL = [shoulder, elbow] (0 hangs, ~1.5 horizontal, ~2.9 straight up),
    lR/lL = [thigh forward, knee bend], lean/tilt body and head, lift = hop in px, rot = whole-body roll, sx/sy = squash/stretch. */
export const POSES = {
  stand: {},
  arms_up: { aR: [2.9, 0.15], aL: [2.9, 0.15], mood: 'smile' },
  arms_wide: { aR: [1.45, 0.1], aL: [1.45, 0.1], mood: 'smile' },
  point_forward: { aR: [1.5, 0.08], aL: [0.1, 0.2], lean: 0.05 },
  point_up: { aR: [2.9, 0.1], aL: [0.1, 0.2], tilt: -0.1 },
  wave_hi: { aR: [2.4, 0.8], aL: [0.1, 0.2], mood: 'smile', eyes: 'happy' },
  hands_on_hips: { aR: [0.5, 2.0], aL: [0.5, 2.0], lean: -0.05 },
  hands_clasped: { aR: [0.9, 1.9], aL: [0.9, 1.9], tilt: 0.05 },
  shrug: { aR: [0.7, 1.5], aL: [0.7, 1.5], tilt: 0.1, lift: 2, brow: 1 },
  facepalm: { aR: [2.3, 2.3], aL: [0.1, 0.2], tilt: 0.2, lean: 0.1, eyes: 'closed', mood: 'sad' },
  think: { aR: [2.2, 2.4], aL: [0.1, 0.2], tilt: 0.12, brow: 1 },
  phone_call: { aR: [2.3, 2.4], aL: [0.2, 0.4], tilt: -0.1 },
  hug_self: { aR: [1.1, 2.2], aL: [1.1, 2.2], tilt: 0.1, lean: 0.05 },
  fists_up: { aR: [1.9, 2.3], aL: [1.9, 2.3], lean: 0.08, mood: 'angry', eyes: 'angry' },
  punch_forward: { aR: [1.5, 0.05], aL: [0.6, 2.0], lean: 0.35 },
  flex: { aR: [1.5, 2.5], aL: [1.5, 2.5], lean: -0.1, mood: 'smile' },
  salute: { aR: [2.5, 2.3], aL: [0.05, 0.1], tilt: -0.05 },
  bow: { lean: 0.9, tilt: 0.2, aR: [0.2, 0.2], aL: [0.2, 0.2] },
  lean_in: { lean: 0.35, tilt: -0.1 },
  lean_back: { lean: -0.25, tilt: 0.1 },
  crouch: { lR: [0.9, 1.8], lL: [0.9, 1.8], lean: 0.3, aR: [0.5, 0.8], aL: [0.5, 0.8] },
  sneak: { lean: 0.35, lR: [0.3, 0.8], lL: [-0.3, 0.2], aR: [0.3, 0.6], aL: [-0.2, 0.6], lift: -4 },
  jump_up: { lR: [0.3, 0.9], lL: [-0.2, 0.9], aR: [2.6, 0.3], aL: [2.6, 0.3], lift: 30, sy: 1.06, sx: 0.96 },
  cheer: { aR: [2.7, 0.4], aL: [2.7, 0.4], lift: 6, mood: 'smile', eyes: 'happy' },
  dance_pose: { aR: [2.7, 0.5], aL: [0.8, 1.5], lR: [0.5, 0.3], lL: [-0.2, 0.6], tilt: 0.1, lean: 0.1, mood: 'smile' },
  scared: { aR: [1.6, 1.9], aL: [1.6, 1.9], lean: -0.2, eyes: 'wide', mood: 'o', brow: 1, lift: 3 },
  sad_slump: { lean: 0.25, tilt: 0.3, aR: [0.05, 0.1], aL: [0.05, 0.1], mood: 'sad', eyes: 'sad', lift: -3 },
  cry: { aR: [2.1, 2.5], aL: [2.1, 2.5], tilt: 0.25, mood: 'sad', eyes: 'sad' },
  stretch: { aR: [2.9, 0.1], aL: [2.9, 0.1], lean: -0.2, eyes: 'closed' },
  zombie_arms: { aR: [1.5, 0.1], aL: [1.5, 0.1], lean: 0.15, tilt: 0.1 },
  tumble: { rot: 1.1, lift: 14, aR: [2.2, 0.5], aL: [2.2, 0.5], eyes: 'x' },
};
export const POSE_NAMES = Object.keys(POSES);

function cleanFields(o) {
  if (!o || typeof o !== 'object') return {};
  const f = {}, pair = (v, a0, a1, b0, b1) => (Array.isArray(v) && v.length >= 2 ? [clampN(v[0], a0, a1, 0), clampN(v[1], b0, b1, 0)] : null);
  for (const k of ['aR', 'aL']) { const v = pair(o[k], -3.2, 3.2, -0.2, 2.7); if (v) f[k] = v; }
  for (const k of ['lR', 'lL']) { const v = pair(o[k], -1.5, 1.5, 0, 2.6); if (v) f[k] = v; }
  const num = { lean: [-0.9, 0.9], tilt: [-0.6, 0.6], lift: [-10, 40], rot: [-1.3, 1.3], sx: [0.7, 1.3], sy: [0.7, 1.3], dx: [-70, 70], brow: [-1, 1] };
  for (const k in num) if (o[k] != null && Number.isFinite(Number(o[k]))) f[k] = clampN(o[k], num[k][0], num[k][1], 0);
  if (MOODS.includes(o.mood)) f.mood = o.mood; if (EYES.includes(o.eyes)) f.eyes = o.eyes;
  return f;
}

/** Validates what the AI wrote. Returns {keys:[{t,f,ease,hold}], loop} or null. */
export function cleanMotion(raw) {
  const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.keys) ? raw.keys : null; if (!arr) return null;
  const keys = arr.slice(0, 8).map((k) => {
    const f = typeof k?.pose === 'string' ? { ...(POSES[k.pose] || {}) } : cleanFields(k?.pose || k);
    const extra = typeof k?.pose === 'string' ? {} : {};
    return { t: clampN(k?.t, 0, 12, 0), f: { ...f, ...extra }, ease: EASES[k?.ease] ? k.ease : 'smooth', hold: clampN(k?.hold, 0, 4, 0), name: typeof k?.pose === 'string' && POSES[k.pose] ? k.pose : '' };
  }).filter((k) => Object.keys(k.f).length || k.name === 'stand').sort((a, b) => a.t - b.t);
  if (!keys.length) return null;
  return { keys, loop: !Array.isArray(raw) && !!raw?.loop };
}

const NUM = ['lean', 'tilt', 'lift', 'rot', 'sx', 'sy', 'dx', 'brow'];
const merged = (base, f) => ({ ...base, ...f });
function lerpPose(a, b, e, out) {
  for (const k of NUM) out[k] = a[k] + (b[k] - a[k]) * e;
  for (const k of ['aR', 'aL', 'lR', 'lL']) out[k] = [a[k][0] + (b[k][0] - a[k][0]) * e, a[k][1] + (b[k][1] - a[k][1]) * e];
  const src = e < 0.5 ? a : b; out.mood = src.mood; out.eyes = src.eyes;
}

/** Writes the choreographed pose over `p` (the base action's pose). t = seconds since the beat started. */
export function applyMotion(p, motion, t) {
  const keys = motion?.keys; if (!keys?.length) return p;
  const total = keys[keys.length - 1].t + keys[keys.length - 1].hold;
  if (motion.loop && total > 0.2) t = t % total;
  const base = { ...p, aR: [...p.aR], aL: [...p.aL], lR: [...p.lR], lL: [...p.lL] };
  let i = keys.findIndex((k) => k.t > t);
  let A, B, e;
  if (i === 0) { A = base; B = merged(base, keys[0].f); e = (EASES[keys[0].ease] || smooth)(Math.min(1, t / Math.max(0.12, keys[0].t))); }
  else if (i === -1) {
    const last = keys[keys.length - 1], since = t - last.t - last.hold, ret = 0.5;
    A = merged(base, last.f); B = base; e = since <= 0 ? 0 : smooth(Math.min(1, since / ret));
    if (motion.loop) { e = 0; }
  } else {
    const k0 = keys[i - 1], k1 = keys[i]; A = merged(base, k0.f); B = merged(base, k1.f);
    const hold = Math.min(k0.hold, k1.t - k0.t), u = Math.max(0, (t - k0.t - hold) / Math.max(0.05, k1.t - k0.t - hold));
    e = (EASES[k1.ease] || smooth)(Math.min(1, u));
  }
  for (const k of ['aR', 'aL', 'lR', 'lL']) { A[k] = A[k] || base[k]; B[k] = B[k] || base[k]; }
  lerpPose(A, B, e, p);
  return p;
}
