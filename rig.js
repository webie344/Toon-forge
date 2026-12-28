const WORLD_FLAT = { dancestage: 'market', stadium: 'pitch', court: 'arena', racetrack: 'pitch', runtrack: 'pitch', jungle: 'forest', mountains: 'forest', livingroom: 'studio', bedroom: 'studio', northpole: 'snow', toyshop: 'studio', dragoncave: 'arena', enchanted: 'forest', candyland: 'market', space: 'studio', underwater: 'studio', volcano: 'desert', skyisland: 'farm', throneroom: 'studio', gameworld: 'farm', nightcity: 'city', nightclub: 'studio', town: 'market', sea: 'farm', beach: 'desert', runway: 'farm', planecabin: 'studio', palace: 'farm', palacehall: 'studio', stateoffice: 'office', dojo: 'studio', bamboo: 'forest', battlefield: 'desert' };
import { PLACE_NAMES, drawPlace } from './places.js';
/* Toonforge 2D rig: procedural skeleton animation for stick & cartoon actors.
   One shared skeleton, five looks, 16 actions. No image files needed. */
import { drawIcon } from './icons.js';
const { sin, cos, abs, max, min, PI } = Math;
const L = { thigh: 46, shin: 46, torso: 74, upper: 36, fore: 34, head: 30 };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

import { CHARACTERS } from './cast.js';
export { CHARACTERS };

export const ACTION_INFO = {
  idle: { loop: 1 }, walk: { loop: 1, move: 1, speed: 120 }, run: { loop: 1, move: 1, speed: 330 },
  wave: { loop: 1 }, talk: { loop: 1 }, point: { loop: 1 }, laugh: { loop: 1 }, sad: { loop: 1 }, angry: { loop: 1 }, dance: { loop: 1 },
  surprised: { loop: 1 },
  stance: { loop: 1 }, uppercut: { dur: 0.8 }, jumpkick: { dur: 1.0 }, spinkick: { dur: 0.95 }, slash: { dur: 0.8 }, stab: { dur: 0.7 }, throw: { dur: 0.8 }, block: { loop: 1 }, dodge: { dur: 0.8 }, backflip: { dur: 1.0 }, powerup: { loop: 1 }, charge: { loop: 1, move: 1, speed: 380 }, knockout: { dur: 1.0, hold: 1 }, kneel: { loop: 1 }, salute: { loop: 1 }, guard: { loop: 1 },
  sit: { loop: 1 }, game: { loop: 1 }, sleep: { loop: 1 }, cheer: { loop: 1 }, scared: { loop: 1 }, fly: { loop: 1 }, bow: { loop: 1 }, think: { loop: 1 }, cry: { loop: 1 }, facepalm: { loop: 1 }, dab: { loop: 1 }, sneak: { loop: 1, move: 1, speed: 70 },
  dribble: { loop: 1, move: 1, speed: 220 }, sprint: { loop: 1, move: 1, speed: 520 }, bounce: { loop: 1, move: 1, speed: 200 }, shoot: { dur: 1.2, hold: 1 }, header: { dur: 1.2, hold: 1 }, keeper: { dur: 1.2, hold: 1 }, hoop: { dur: 1.3, hold: 1 }, dunk: { dur: 1.2, hold: 1 }, celebrate: { loop: 1 },
  eat: { loop: 1 }, show: { loop: 1 }, give: { dur: 1.3, hold: 1 },
  firebreath: { dur: 2.4 }, hover: { loop: 1 }, skyfly: { loop: 1, move: 1, speed: 330 }, land: { dur: 1.0 }, superspeed: { loop: 1, move: 1, speed: 1100 }, smash: { dur: 1.5 }, lift: { loop: 1 },
  stand: { loop: 1 }, knock: { dur: 1.3 }, pickup: { dur: 1.0, hold: 1 }, carry: { loop: 1, move: 1, speed: 110 }, putdown: { dur: 0.9 }, push: { loop: 1, move: 1, speed: 90 }, touch: { dur: 1.1 },
  nod: { loop: 1 }, shakehead: { loop: 1 }, shrug: { loop: 1 }, phone: { loop: 1 }, drink: { loop: 1 }, leanin: { loop: 1 }, slam: { dur: 1.1 }, stretch: { loop: 1 },
  yawn: { loop: 1 }, shiver: { loop: 1 }, search: { loop: 1 }, peek: { loop: 1 }, fistpump: { loop: 1 }, beg: { loop: 1 }, tantrum: { loop: 1 }, victory: { loop: 1 }, faint: { dur: 1.3, hold: 1 }, doubletake: { dur: 1.2, hold: 1 }, limp: { loop: 1, move: 1, speed: 65 }, march: { loop: 1, move: 1, speed: 100 }, moonwalk: { loop: 1, move: 1, speed: 80 },
  jump: { dur: 1.0 }, punch: { dur: 0.8 }, kick: { dur: 0.95 }, hit: { dur: 0.55 }, fall: { dur: 1.0, hold: 1 },
};
export const ACTION_NAMES = Object.keys(ACTION_INFO);

function strikeEnv(u, a, b) { if (u < a) return -smooth(u / a); if (u < b) return -1 + 2 * smooth((u - a) / (b - a)); return 1 - smooth((u - b) / (1 - b)); }

function base() {
  return { lean: 0, tilt: 0, lift: 0, dx: 0, hx: 0, rot: 0, sx: 1, sy: 1,
    aL: [0.09, 0.18], aR: [-0.09, 0.18], lL: [0.04, 0.02], lR: [-0.04, 0.02],
    eyes: 'open', mood: 'neutral', mouth: 0, extra: null, speed: 0, brow: 0, bt: 0 };
}

export const EMOTIONS = ['excited', 'cheerful', 'calm', 'sad', 'angry', 'worried', 'surprised', 'smug', 'curious', 'sarcastic', 'deadpan', 'whisper', 'dramatic', 'proud', 'laugh'];
const EMO_ALIAS = { sarcastic: 'smug', proud: 'smug', dramatic: 'surprised', whisper: 'calm', laugh: 'cheerful', calm: 'deadpan' };

export function getPose(action, t, fx = {}) {
  const p = base();
  const blink = (t % 3.4) < 0.11;
  switch (action) {
    case 'walk': {
      const ph = t * 6.2, s = sin(ph), c = cos(ph);
      p.lR = [s * 0.62, max(0, c) * 0.85]; p.lL = [-s * 0.62, max(0, -c) * 0.85];
      p.aR = [-s * 0.55, 0.3 + max(0, s) * 0.3]; p.aL = [s * 0.55, 0.3 + max(0, -s) * 0.3];
      p.lean = 0.06; p.mood = 'smile'; p.speed = 1; break;
    }
    case 'run': {
      const ph = t * 10.5, s = sin(ph), c = cos(ph);
      p.lR = [s * 1.0, 0.35 + max(0, c) * 1.5]; p.lL = [-s * 1.0, 0.35 + max(0, -c) * 1.5];
      p.aR = [-s * 1.0, 1.5]; p.aL = [s * 1.0, 1.5];
      p.lean = 0.3; p.tilt = -0.1; p.lift = abs(c) * 5; p.mood = 'smile'; p.mouth = 0.25; p.speed = 2; break;
    }
    case 'sit': { p.lL = [1.55, 0.12]; p.lR = [1.5, 0.08]; p.aL = [0.35, 0.5]; p.aR = [0.35, 0.5]; p.mood = 'smile'; p.eyes = blink ? 'closed' : 'open'; break; }
    case 'game': { const b = sin(t * 17); p.lL = [1.55, 0.12]; p.lR = [1.5, 0.08]; p.aL = [0.75 + b * 0.04, 1.15]; p.aR = [0.75 - b * 0.04, 1.15]; p.lean = 0.14 + sin(t * 2.3) * 0.07; p.tilt = sin(t * 3.1) * 0.08; p.lift = max(0, sin(t * 1.7)) * 3; p.mood = 'smile'; p.mouth = max(0, sin(t * 2.6)) * 0.3; p.eyes = 'wide'; break; }
    case 'sleep': { const br = sin(t * 1.5); p.lL = [1.55, 0.1]; p.lR = [1.5, 0.08]; p.aL = [0.2, 0.3]; p.aR = [0.2, 0.3]; p.lean = 0.28 + br * 0.03; p.tilt = 0.5 + br * 0.05; p.eyes = 'closed'; p.mouth = max(0, br) * 0.25; break; }
    case 'cheer': { const h = abs(sin(t * 7)); p.aL = [3.9 + sin(t * 14) * 0.2, 0.15]; p.aR = [3.9 - sin(t * 14) * 0.2, 0.15]; p.lift = h * 14; p.lL = [0.1, h * 0.3]; p.lR = [-0.1, h * 0.3]; p.mood = 'smile'; p.mouth = 0.6; p.eyes = 'happy'; break; }
    case 'scared': { const j = sin(t * 34); p.aL = [1.25, 2.0]; p.aR = [1.25, 2.0]; p.lean = -0.2; p.dx = j * 2.4; p.lL = [0.25, 0.5]; p.lR = [-0.1, 0.45]; p.mood = 'o'; p.mouth = 0.35; p.eyes = 'wide'; break; }
    case 'fly': { const f = sin(t * 4); p.lift = 42 + f * 9; p.lean = 0.24; p.aL = [1.7 + f * 0.35, 0.15]; p.aR = [1.7 + f * 0.35, 0.15]; p.lL = [-0.35, 0.5]; p.lR = [-0.15, 0.75]; p.mood = 'smile'; p.eyes = 'happy'; break; }
    case 'firebreath': { const inh = t < 0.45, k = inh ? smooth(t / 0.45) : 1, j = inh ? 0 : sin(t * 40); p.lean = inh ? -0.3 * k : 0.34; p.tilt = inh ? -0.3 * k : 0.06; p.aL = [-0.5, 0.5]; p.aR = [-0.5, 0.5]; p.lL = [0.3, 0.3]; p.lR = [-0.3, 0.2]; p.mood = inh ? 'o' : 'angry'; p.mouth = inh ? 0.2 : 1; p.dx = j * 1.2; p.eyes = inh ? 'closed' : 'wide'; break; }
    case 'hover': { const f = sin(t * 3); p.lift = f * 5; p.aL = [0.5 + f * 0.08, 0.3]; p.aR = [0.5 - f * 0.08, 0.3]; p.lL = [-0.05, 0.25]; p.lR = [0.3, 0.75]; p.mood = 'smile'; break; }
    case 'skyfly': { p.flipA = -1.2; p.aR = [3.05, 0.05]; p.aL = [0.2, 0.15]; p.lL = [-0.05, 0.05]; p.lR = [0.08, 0.2]; p.tilt = 0.6; p.lift = sin(t * 9) * 3; p.mood = 'smile'; p.speed = 2.5; p.eyes = 'happy'; break; }
    case 'land': { const k = t < 0.45 ? 1 : 1 - smooth((t - 0.45) / 0.5); p.lL = [1.1 * k, 1.9 * k]; p.lR = [-0.2 * k, 1.5 * k]; p.lean = 0.4 * k; p.aR = [0.6 * k, 0.3]; p.aL = [1.9 * k, 0.2]; p.mood = 'smile'; break; }
    case 'superspeed': { const ph = t * 26, s = sin(ph), c = cos(ph); p.lR = [s * 1.2, 0.4 + max(0, c) * 1.6]; p.lL = [-s * 1.2, 0.4 + max(0, -c) * 1.6]; p.aR = [-s * 1.3, 1.5]; p.aL = [s * 1.3, 1.5]; p.lean = 0.62; p.tilt = -0.35; p.speed = 3; p.mood = 'smile'; break; }
    case 'smash': { if (t < 0.45) { const k = smooth(t / 0.45); p.aL = [3.6 * k, 0.3]; p.aR = [3.6 * k, 0.3]; p.lift = 60 * sin(k * PI / 2); p.lean = -0.25 * k; p.lL = [0.7 * k, 1.3 * k]; p.lR = [0.1, 1.1 * k]; p.mood = 'angry'; p.mouth = 0.5; } else { const k = t < 1.1 ? 1 : 1 - smooth((t - 1.1) / 0.4); p.aL = [0.9 * k, 0.1]; p.aR = [0.9 * k, 0.1]; p.lean = 0.85 * k; p.lL = [1.15 * k, 1.9 * k]; p.lR = [-0.3 * k, 1.6 * k]; p.mood = 'angry'; p.mouth = 0.7 * k; } p.eyes = 'wide'; break; }
    case 'lift': { const j = sin(t * 22); p.aL = [3.05, 0.12]; p.aR = [3.05, 0.12]; p.lL = [0.25, 0.4]; p.lR = [-0.25, 0.4]; p.dx = j * 0.7; p.mood = 'smile'; p.mouth = 0.3; break; }
    case 'knock': { const k = smooth(min(1, t / 0.2)), tap = abs(sin(t * 11)); p.aR = [1.55 * k, 1.1 * k - tap * 0.55]; p.aL = [0.1, 0.2]; p.lean = 0.06; p.mood = 'smile'; break; }
    case 'pickup': { const k = t < 0.55 ? smooth(t / 0.5) : 1 - smooth((t - 0.55) / 0.45); p.lean = 0.85 * k; p.lL = [0.75 * k, 1.35 * k]; p.lR = [0.55 * k, 1.2 * k]; p.aL = [1.2, 0.35]; p.aR = [1.2, 0.35]; p.mood = 'smile'; break; }
    case 'carry': { const ph = t * 6, s = sin(ph), c = cos(ph); p.lR = [s * 0.55, 0.2 + max(0, c) * 0.9]; p.lL = [-s * 0.55, 0.2 + max(0, -c) * 0.9]; p.aL = [1.25, 0.35]; p.aR = [1.25, 0.35]; p.lean = -0.06; p.lift = abs(c) * 3; p.mood = 'smile'; break; }
    case 'putdown': { const k = t < 0.45 ? smooth(t / 0.4) : 1 - smooth((t - 0.45) / 0.4); p.lean = 0.85 * k; p.lL = [0.75 * k, 1.35 * k]; p.lR = [0.55 * k, 1.2 * k]; p.aL = [1.2, 0.3]; p.aR = [1.2, 0.3]; break; }
    case 'push': { const ph = t * 6.5, s = sin(ph), c = cos(ph); p.lR = [s * 0.6 - 0.2, 0.25 + max(0, c) * 0.9]; p.lL = [-s * 0.6 - 0.2, 0.25 + max(0, -c) * 0.9]; p.aL = [1.55, 0.1]; p.aR = [1.55, 0.1]; p.lean = 0.55; p.tilt = -0.3; p.mood = 'angry'; p.mouth = 0.3; break; }
    case 'touch': { const k = smooth(min(1, t / 0.3)); p.aR = [1.45 * k, 0.12]; p.aL = [0.1, 0.2]; p.lean = 0.22 * k; p.mood = 'o'; p.eyes = 'wide'; break; }
    case 'bow': { const k = smooth(min(1, t / 0.5)); p.lean = 0.95 * k; p.tilt = 0.25 * k; p.aL = [0.5 * k, 0.3]; p.aR = [0.9 * k, 1.5 * k]; p.mood = 'smile'; p.eyes = 'closed'; break; }
    case 'eat': { const u = (t * 1.4) % 1, up = u < 0.55 ? smooth(min(1, u / 0.3)) : 1 - smooth((u - 0.55) / 0.45), munch = abs(sin(t * 13)); p.aR = [0.5 + 0.75 * up, 1.0 + 1.35 * up]; p.aL = [0.45, 1.2]; p.tilt = 0.06 * up + 0.04 * sin(t * 6); p.lift = munch * 2; p.mood = 'smile'; p.mouth = up > 0.85 ? 0.75 : munch * 0.3; p.eyes = up > 0.85 ? 'closed' : 'happy'; break; }
    case 'show': { const k = smooth(min(1, t / 0.25)); p.aR = [1.25 * k, 0.35]; p.aL = [0.6 * k, 1.3 * k]; p.lean = 0.12 * k; p.tilt = -0.05; p.lift = max(0, sin(t * 6)) * 5; p.mood = 'smile'; p.eyes = 'wide'; break; }
    case 'give': { const k = smooth(min(1, t / 0.45)); p.aR = [1.45 * k, 0.1]; p.aL = [1.25 * k, 0.35]; p.lean = 0.28 * k; p.tilt = 0.08; p.mood = 'smile'; break; }
    case 'think': { p.aR = [0.75, 2.15]; p.aL = [0.45, 1.4]; p.tilt = -0.14 + sin(t * 1.3) * 0.06; p.lean = 0.02; p.eyes = blink ? 'closed' : 'open'; break; }
    case 'cry': { const s = sin(t * 15); p.aL = [1.15, 2.2]; p.aR = [1.15, 2.2]; p.lean = 0.24 + s * 0.03; p.tilt = 0.35; p.lift = -2 + s; p.mood = 'sad'; p.eyes = 'closed'; p.extra = 'tear'; p.mouth = 0.35 + s * 0.15; break; }
    case 'facepalm': { p.aR = [1.35, 2.25]; p.aL = [0.1, 0.2]; p.tilt = 0.3 + sin(t * 2) * 0.03; p.lean = 0.1; p.eyes = 'closed'; p.mood = 'sad'; break; }
    case 'dab': { const k = smooth(min(1, t / 0.2)); p.aR = [2.35 * k, 0.05]; p.aL = [1.55 * k, 2.0 * k]; p.tilt = 0.45 * k; p.lean = 0.12 * k; p.lL = [0.25 * k, 0.1]; p.lR = [-0.25 * k, 0.1]; p.mood = 'smile'; p.eyes = 'closed'; break; }
    case 'sneak': { const ph = t * 4, s = sin(ph), c = cos(ph); p.lR = [0.45 + s * 0.45, 0.8 + max(0, c) * 0.5]; p.lL = [0.45 - s * 0.45, 0.8 + max(0, -c) * 0.5]; p.aL = [0.9, 1.7]; p.aR = [0.9, 1.7]; p.lean = 0.38; p.tilt = -0.25; p.eyes = 'wide'; break; }
    case 'stance': { const b = sin(t * 7); p.aR = [1.2 + b * 0.05, 1.7]; p.aL = [1.45 - b * 0.05, 1.3]; p.lL = [0.5, 0.45]; p.lR = [-0.45, 0.35]; p.lean = 0.14; p.lift = abs(b) * 2; p.mood = 'angry'; p.eyes = 'angry'; break; }
    case 'uppercut': { const e = strikeEnv(clamp01(t / 0.8), 0.3, 0.45), w = max(0, -e), s = max(0, e); p.aR = [-0.6 * w + 3.3 * s, 1.6 * w + 0.5 * s]; p.aL = [0.9, 1.9]; p.lean = 0.35 * w - 0.2 * s; p.lift = -5 * w + 22 * s; p.lL = [0.4 * w + 0.2, 0.9 * w]; p.lR = [-0.3, 0.9 * w + 0.3 * s]; p.dx = 46 * s; p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.7 * s; break; }
    case 'jumpkick': { const u = clamp01(t / 1.0), h = sin(PI * u), k = sin(PI * clamp01((u - 0.2) / 0.6)); p.lift = 62 * h; p.lR = [1.6 * k, 0.05]; p.lL = [0.5 * k, 1.9 * k]; p.lean = -0.45 * k; p.aR = [-0.9 * k, 0.3]; p.aL = [1.4 * k, 0.6]; p.dx = 70 * h; p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.7 * k; break; }
    case 'spinkick': { const u = clamp01(t / 0.95), h = sin(PI * u); p.spin = smooth(u) * PI * 2; p.lR = [1.55 * h, 0.05]; p.lL = [0.05, 0.25 * h]; p.lean = -0.3 * h; p.aR = [1.7 * h, 0.2]; p.aL = [1.7 * h, 0.2]; p.lift = 16 * h; p.dx = 36 * h; p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.6 * h; break; }
    case 'slash': { const u = clamp01(t / 0.8), w = max(0, sin(PI * clamp01(u / 0.35))), s = smooth(clamp01((u - 0.3) / 0.2)), back = smooth(clamp01((u - 0.7) / 0.3)); p.aR = [2.9 * w * (1 - s) + 0.45 * s * (1 - back), 0.3]; p.aL = [0.7, 1.4]; p.lean = -0.2 * w + 0.35 * s * (1 - back); p.lL = [0.5 * s + 0.2, 0.35]; p.lR = [-0.45 * s - 0.15, 0.3]; p.dx = 44 * s * (1 - back); p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.6 * s; break; }
    case 'stab': { const e = strikeEnv(clamp01(t / 0.7), 0.3, 0.45), w = max(0, -e), s = max(0, e); p.aR = [-0.5 * w + 1.55 * s + 0.3, 1.7 * w + 0.05]; p.aL = [1.3 * s + 0.4, 0.6]; p.lean = 0.3 * s; p.lL = [0.6 * s + 0.15, 0.4 * s]; p.lR = [-0.5 * s - 0.15, 0.2]; p.dx = 52 * s; p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.5 * s; break; }
    case 'throw': { const e = strikeEnv(clamp01(t / 0.8), 0.35, 0.5), w = max(0, -e), s = max(0, e); p.aR = [2.8 * w + 1.4 * s, 1.4 * w + 0.1]; p.aL = [1.2 * w + 0.3, 0.3]; p.lean = -0.25 * w + 0.3 * s; p.lL = [0.45 * s + 0.2, 0.25]; p.lR = [-0.4 * s - 0.2, 0.3]; p.mood = 'angry'; p.eyes = 'angry'; break; }
    case 'block': { const b = sin(t * 26) * 0.04 * max(0, 1 - t); p.aR = [1.55 + b, 2.0]; p.aL = [1.55 - b, 2.0]; p.lean = -0.08; p.tilt = 0.2; p.lL = [0.4, 0.6]; p.lR = [-0.35, 0.55]; p.dx = -10 * sin(PI * clamp01(t / 0.5)); p.mood = 'angry'; p.eyes = 'angry'; break; }
    case 'dodge': { const k = sin(PI * clamp01(t / 0.8)); p.lean = -0.85 * k; p.tilt = -0.2 * k; p.lL = [0.9 * k, 1.3 * k]; p.lR = [0.2 * k, 1.1 * k]; p.aR = [1.6 * k, 0.3]; p.aL = [2.0 * k, 0.3]; p.dx = -55 * k; p.eyes = 'wide'; p.mood = 'o'; break; }
    case 'dribble': { const ph = t * 9, s = sin(ph), c = cos(ph); p.lR = [s * 0.55, 0.2 + max(0, c) * 0.9]; p.lL = [-s * 0.55, 0.2 + max(0, -c) * 0.9]; p.aR = [-s * 0.6, 0.9]; p.aL = [s * 0.6, 0.9]; p.lean = 0.24; p.tilt = 0.2; p.lift = abs(c) * 3; p.mood = 'smile'; break; }
    case 'sprint': { const ph = t * 14, s = sin(ph), c = cos(ph); p.lR = [s * 1.25, 0.3 + max(0, c) * 1.8]; p.lL = [-s * 1.25, 0.3 + max(0, -c) * 1.8]; p.aR = [-s * 1.3, 1.6]; p.aL = [s * 1.3, 1.6]; p.lean = 0.48; p.tilt = -0.3; p.lift = abs(c) * 8; p.mood = 'angry'; p.mouth = 0.4; p.speed = 2.5; break; }
    case 'bounce': { const ph = t * 7, s = sin(ph); p.aR = [0.75 + s * 0.35, 0.7 - s * 0.3]; p.aL = [0.7, 1.0]; p.lL = [0.35, 0.55]; p.lR = [-0.15, 0.45]; p.lean = 0.2; p.lift = abs(s) * 3; p.mood = 'smile'; break; }
    case 'shoot': { const e = strikeEnv(clamp01(t / 1.2), 0.34, 0.55), w = max(0, -e), s = max(0, e); p.lR = [-1.0 * w + 1.55 * s, 1.5 * w + 0.05]; p.lL = [0.08, 0.12]; p.lean = 0.2 * w - 0.25 * s; p.aR = [-0.9 * s, 0.4]; p.aL = [1.5 * s + 0.5, 0.3]; p.mood = 'angry'; p.mouth = 0.6 * s; p.dx = 14 * s; break; }
    case 'header': { const u = clamp01(t / 1.2), h = sin(PI * clamp01((u - 0.15) / 0.65)), n = sin(PI * clamp01((u - 0.34) / 0.3)); p.lift = 58 * h; p.lean = -0.35 * h + 0.75 * n; p.tilt = 0.45 * n; p.lL = [0.3 * h, 1.2 * h]; p.lR = [-0.2 * h, 1.0 * h]; p.aL = [1.1 * h, 0.8]; p.aR = [1.1 * h, 0.8]; p.mood = 'angry'; break; }
    case 'keeper': { const u = clamp01(t / 1.2), k = smooth(clamp01((u - 0.12) / 0.45)), h = sin(PI * clamp01(u / 0.85)); p.lean = 0.9 * k; p.lift = 55 * h + 18 * k; p.aL = [3.3 * k + 0.6, 0.05]; p.aR = [3.3 * k + 0.6, 0.05]; p.lL = [-0.5 * k, 0.35]; p.lR = [-0.2 * k, 0.7 * k]; p.tilt = -0.5 * k; p.dx = 85 * k; p.mood = 'o'; p.eyes = 'wide'; break; }
    case 'hoop': { const u = clamp01(t / 1.3), h = sin(PI * clamp01((u - 0.12) / 0.6)), up = smooth(clamp01(u / 0.35)); p.lift = 55 * h; p.aL = [0.7 + 2.2 * up, 1.1 - 0.8 * up]; p.aR = [0.8 + 2.3 * up, 1.2 - 1.0 * up]; p.lL = [0.2, 0.7 * (1 - h)]; p.lR = [-0.1, 0.7 * (1 - h)]; p.mood = 'smile'; break; }
    case 'dunk': { const u = clamp01(t / 1.2), h = sin(PI * clamp01(u / 0.85)), slam = smooth(clamp01((u - 0.45) / 0.18)); p.lift = 130 * h; p.aR = [3.5 - 2.3 * slam, 0.15]; p.aL = [1.6, 0.4]; p.lL = [0.7 * h, 1.5 * h]; p.lR = [-0.3 * h, 1.1 * h]; p.lean = 0.25 * slam; p.dx = 80 * smooth(u); p.mood = 'angry'; p.mouth = 0.7; break; }
    case 'celebrate': { const u = clamp01(t / 0.9), h = abs(sin(t * 6)); p.spin = t < 0.9 ? smooth(u) * PI * 2 : 0; p.lift = t < 0.9 ? 75 * sin(PI * u) : h * 12; p.aL = [2.7, 0.1]; p.aR = [2.7, 0.1]; p.lL = [0.35, 0.3]; p.lR = [-0.35, 0.3]; p.mood = 'laugh'; p.mouth = 0.9; p.eyes = 'happy'; break; }
    case 'backflip': { const u = clamp01(t / 1.0), h = sin(PI * u); p.flipA = smooth(clamp01((u - 0.12) / 0.76)) * PI * 2; p.lift = 70 * h; p.lL = [1.5 * h, 2.0 * h]; p.lR = [1.5 * h, 2.0 * h]; p.aL = [1.2 * h, 1.2 * h]; p.aR = [1.2 * h, 1.2 * h]; p.dx = -50 * smooth(u); p.mood = 'smile'; break; }
    case 'powerup': { const j = sin(t * 38); p.aR = [0.55, 1.6]; p.aL = [0.55, 1.6]; p.lL = [0.55, 0.7]; p.lR = [-0.55, 0.7]; p.lean = -0.12; p.tilt = -0.25; p.dx = j * 2.5; p.lift = 3 + abs(j) * 3; p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.85; break; }
    case 'charge': { const ph = t * 12, s = sin(ph), c = cos(ph); p.lR = [s * 1.0, 0.35 + max(0, c) * 1.5]; p.lL = [-s * 1.0, 0.35 + max(0, -c) * 1.5]; p.aR = [2.3, 0.4]; p.aL = [-0.7, 0.9]; p.lean = 0.42; p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.8; p.speed = 2; break; }
    case 'knockout': { const q = getPose('fall', t, fx); Object.assign(p, q); p.eyes = 'closed'; p.mouth = 0.3; break; }
    case 'kneel': { p.lL = [1.45, 1.5]; p.lR = [-0.1, 1.6]; p.aR = [0.45, 0.9]; p.aL = [0.1, 0.2]; p.tilt = 0.35; p.lean = 0.12; p.eyes = 'closed'; break; }
    case 'salute': { p.aR = [2.0, 2.15]; p.aL = [0.02, 0.05]; p.lL = [0, 0]; p.lR = [0, 0]; p.lean = -0.04; p.eyes = blink ? 'closed' : 'open'; break; }
    case 'guard': { p.aR = [0.45, 1.1]; p.aL = [0.02, 0.05]; p.lL = [0, 0]; p.lR = [0, 0]; p.lean = -0.03; p.eyes = blink ? 'closed' : 'open'; break; }
    case 'wave': {
      p.aR = [1.5 + sin(t * 3) * 0.05, 0.95 + sin(t * 9) * 0.42]; p.aL = [0.08, 0.2];
      p.mood = 'smile'; p.eyes = blink ? 'closed' : 'happy'; p.tilt = sin(t * 3) * 0.05; p.lift = abs(sin(t * 4.5)) * 1.5; break;
    }
    case 'nod': { p.tilt = 0.06 + max(0, sin(t * 6)) * 0.22; p.mood = 'smile'; break; }
    case 'shakehead': { p.hy = sin(t * 7) * 0.5; p.mood = 'neutral'; break; }
    case 'shrug': { const k = smooth(min(1, t / 0.3)); p.aL = [0.55 * k, 1.5 * k]; p.aR = [0.55 * k, 1.5 * k]; p.tilt = -0.08 * k; p.hy = sin(t * 3) * 0.12; break; }
    case 'phone': { p.aR = [0.7, 2.45]; p.aL = [0.1, 0.25]; p.tilt = 0.08; p.hy = sin(t * 0.8) * 0.18; p.mouth = max(0, sin(t * 9)) * 0.35; p.mood = 'smile'; break; }
    case 'drink': { const k = smooth(max(0, min(1, sin(t * 1.8) * 1.6))); p.aR = [0.35 + 0.65 * k, 1.1 + 1.2 * k]; p.tilt = -0.2 * k; p.mood = 'smile'; break; }
    case 'leanin': { const k = smooth(min(1, t / 0.4)); p.lean = 0.35 * k; p.tilt = -0.2 * k; p.aL = [0.8 * k, 0.9 * k]; p.aR = [0.8 * k, 0.9 * k]; break; }
    case 'slam': { const up = t < 0.45, k = up ? smooth(t / 0.45) : 1 - smooth(min(1, (t - 0.45) / 0.12)); p.aR = [0.7 + 1.9 * k, 0.5 + 0.6 * k]; p.lean = up ? -0.1 * k : 0.3 * (1 - k); p.mood = 'angry'; p.mouth = up ? 0.2 : 0.5; break; }
    case 'stretch': { const k = smooth(min(1, t / 0.8)), w = sin(t * 1.6); p.aL = [3.1 * k, 0.15]; p.aR = [3.1 * k, 0.15]; p.lean = -0.18 * k + w * 0.03; p.tilt = -0.2 * k; p.eyes = 'closed'; break; }
    case 'yawn': { const k = max(0, sin(t * 1.4)); p.aR = [0.9 * k, 2.2 * k]; p.aL = [2.8 * k, 0.4]; p.tilt = -0.3 * k; p.lean = -0.1 * k; p.mouth = 0.9 * k; p.eyes = k > 0.5 ? 'closed' : 'open'; break; }
    case 'shiver': { p.aL = [0.9, 2.2]; p.aR = [0.9, 2.2]; p.dx = sin(t * 38) * 1.6; p.lean = 0.14; p.lL = [0.12, 0.25]; p.lR = [-0.08, 0.2]; p.mood = 'o'; break; }
    case 'search': { p.aR = [1.5, 1.9]; p.hy = sin(t * 2) * 0.8; p.lean = 0.16 + sin(t * 4) * 0.04; p.mood = 'neutral'; break; }
    case 'peek': { const w = max(0, sin(t * 1.8)); p.lean = 0.45 * w; p.hy = 0.4 * w; p.lL = [0.35, 0.6]; p.lR = [-0.1, 0.35]; p.aL = [0.6, 1.2]; p.aR = [0.6, 1.2]; break; }
    case 'fistpump': { const w = abs(sin(t * 5)); p.aR = [1.0 + w * 0.5, 2.3 - w * 0.9]; p.aL = [0.3, 1.0]; p.lift = w * 5; p.mood = 'smile'; p.mouth = 0.5 * w; break; }
    case 'beg': { const k = smooth(min(1, t / 0.3)); const w = sin(t * 8) * 0.12; p.aL = [1.2 * k + w, 1.2]; p.aR = [1.2 * k - w, 1.2]; p.lean = 0.25 * k; p.lL = [0.4 * k, 0.8 * k]; p.lR = [0.3 * k, 0.7 * k]; p.mood = 'sad'; break; }
    case 'tantrum': { const w = sin(t * 11); p.lL = [max(0, w) * 0.8, max(0, w) * 1.3]; p.lR = [max(0, -w) * 0.8, max(0, -w) * 1.3]; p.aL = [1.4 + w * 1.1, 0.8]; p.aR = [1.4 - w * 1.1, 0.8]; p.hy = sin(t * 7) * 0.3; p.mood = 'angry'; p.mouth = 0.6; break; }
    case 'victory': { const w = abs(sin(t * 4)); p.spin = (t % 2.4) < 0.7 ? smooth((t % 2.4) / 0.7) * PI * 2 : 0; p.aL = [3.0, 0.3 + w * 0.4]; p.aR = [3.0, 0.3 + w * 0.4]; p.lift = w * 10; p.mood = 'smile'; p.mouth = 0.4; break; }
    case 'faint': { const k = smooth(max(0, min(1, (t - 0.35) / 0.7))); p.flipA = 1.45 * k; p.aR = [2.6 * min(1, t / 0.35) * (1 - k * 0.7), 1.2 * (1 - k)]; p.aL = [0.4 * k, 0.2]; p.tilt = -0.3; p.eyes = 'closed'; break; }
    case 'doubletake': { const snap = t > 0.55; p.hy = snap ? 0 : 0.7 * smooth(min(1, t / 0.2)); p.lean = snap ? -0.22 : 0; p.aL = snap ? [1.1, 1.4] : [0.1, 0.2]; p.aR = snap ? [1.1, 1.4] : [0.1, 0.2]; p.mood = snap ? 'o' : 'neutral'; p.mouth = snap ? 0.5 : 0; p.lift = snap ? 14 * max(0, sin((t - 0.55) * 9)) * max(0, 1 - (t - 0.55) * 2) : 0; break; }
    case 'limp': { const s = sin(t * 4.5); p.lR = [s * 0.45, max(0, cos(t * 4.5)) * 0.8]; p.lL = [-s * 0.2, 0.1]; p.lean = 0.2 + max(0, -s) * 0.15; p.aL = [0.6, 1.2]; p.aR = [-s * 0.3, 0.3]; p.mood = 'sad'; break; }
    case 'march': { const s = sin(t * 6); p.lR = [max(0, s) * 1.2, max(0, s) * 1.4]; p.lL = [max(0, -s) * 1.2, max(0, -s) * 1.4]; p.aR = [-s * 1.1, 0.15]; p.aL = [s * 1.1, 0.15]; p.tilt = -0.1; break; }
    case 'moonwalk': { const s = sin(t * 5); p.lR = [s * 0.45, max(0, -s) * 0.7]; p.lL = [-s * 0.45, max(0, s) * 0.7]; p.lean = 0.14; p.aL = [0.3 + s * 0.2, 0.9]; p.aR = [0.3 - s * 0.2, 0.9]; p.mood = 'smile'; break; }
    case 'talk': {
      // a different gesture every ~1.1 s, blended, so talking never looks looped
      const G = [[[0.55, 0.9], [0.2, 0.7]], [[1.7, 0.5], [0.15, 0.35]], [[1.25, 0.55], [1.25, 0.55]], [[0.95, 1.35], [0.4, 0.95]], [[2.1, 0.35], [0.2, 0.4]], [[0.3, 0.4], [1.6, 0.6]]];
      const T = 1.1, i = Math.floor(t / T), k = smooth(((t / T) % 1 - 0.5) / 0.5), en = fx.energy || 0;
      const A = G[(i * 5 + 1) % G.length], B = G[((i + 1) * 5 + 1) % G.length];
      const mix = (a, b) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
      p.aR = mix(A[0], B[0]); p.aL = mix(A[1], B[1]);
      const w = sin(t * 7) * (0.05 + en * 0.12); p.aR[0] += w + en * 0.25; p.aL[0] -= w;
      p.tilt = sin(t * 2.2) * 0.07; p.lean = 0.03 + en * 0.05; p.lift = abs(sin(t * 6)) * 1.2 + en * 2;
      p.mouth = 0.45 + 0.45 * sin(t * 13); p.eyes = blink ? 'closed' : 'open'; break;
    }
    case 'point': {
      p.aR = [1.55 + sin(t * 3) * 0.04 + (fx.aim || 0), 0.02]; p.aL = [0.1, 0.2]; p.lean = 0.1;
      p.mood = 'smile'; p.eyes = blink ? 'closed' : 'open'; break;
    }
    case 'laugh': {
      const sh = sin(t * 22);
      p.tilt = -0.28; p.lean = -0.12 + sh * 0.015; p.lift = abs(sh) * 4;
      p.aR = [0.45, 1.8]; p.aL = [0.35, 1.9]; p.mood = 'laugh'; p.mouth = 0.9; p.eyes = 'happy'; p.sy = 1 + sh * 0.015; break;
    }
    case 'sad': {
      p.lean = 0.2; p.tilt = 0.35 + sin(t * 1.6) * 0.03; p.aR = [0.02, 0.12]; p.aL = [0.05, 0.1];
      p.mood = 'sad'; p.eyes = 'sad'; p.extra = 'tear'; p.lift = -3; p.dx = sin(t * 1.4) * 2; break;
    }
    case 'angry': {
      const sh = sin(t * 34);
      p.aR = [0.5, 1.95]; p.aL = [0.35, 2.0]; p.lean = 0.12; p.tilt = 0.06; p.dx = sh * 1.5; p.lift = 0;
      p.mood = 'angry'; p.eyes = 'angry'; p.extra = 'steam'; p.lL = [0.3, 0.2]; p.lR = [-0.3, 0.2]; break;
    }
    case 'surprised': {
      const k = smooth(t / 0.18);
      p.aR = [2.2 * k, 0.2]; p.aL = [2.0 * k, 0.2]; p.lean = -0.18 * k; p.lift = 6 * k + sin(t * 25) * 0.5;
      p.mood = 'o'; p.mouth = 0; p.eyes = 'wide'; p.lL = [0.3 * k, 0.2]; p.lR = [-0.3 * k, 0.2]; p.extra = 'bang'; break;
    }
    case 'dance': {
      const ph = t * 8, s = sin(ph), c = cos(ph);
      p.lean = s * 0.1; p.tilt = s * 0.15; p.lift = abs(s) * 6;
      p.aR = [1.9 + s * 0.8, 0.5]; p.aL = [1.9 - s * 0.8, 0.5];
      p.lR = [s * 0.35, abs(s) * 0.6]; p.lL = [-s * 0.35, abs(c) * 0.6];
      p.mood = 'laugh'; p.mouth = 0.5; p.eyes = 'happy'; p.dx = c * 6; break;
    }
    case 'jump': {
      const u = clamp01(t / 1.0);
      const air = u > 0.2 && u < 0.85 ? sin(PI * (u - 0.2) / 0.65) : 0;
      const c = u < 0.2 ? sin(PI * u / 0.2) : u > 0.85 ? sin(PI * (u - 0.85) / 0.15) * 0.6 : 0;
      p.lift = air * 80;
      if (air > 0) { p.lR = [0.55, 1.1]; p.lL = [0.2, 0.8]; p.aR = [2.6, 0.2]; p.aL = [2.4, 0.2]; p.sy = 1.08; p.sx = 0.94; }
      else { p.lR = [0.9 * c, 1.8 * c]; p.lL = [0.9 * c, 1.8 * c]; p.aR = [-0.6 * c, 0.4]; p.aL = [-0.5 * c, 0.4]; p.lean = 0.12 * c; p.sy = 1 - 0.14 * c; p.sx = 1 + 0.1 * c; }
      p.mood = 'laugh'; p.mouth = 0.5; p.eyes = 'happy'; break;
    }
    case 'punch': {
      const e = strikeEnv(clamp01(t / 0.8), 0.3, 0.45), w = max(0, -e), s = max(0, e);
      p.aR = [-1.0 * w + 1.5 * s, 1.8 * w + 0.08 * s]; p.aL = [0.8, 1.9];
      p.lean = -0.1 * w + 0.32 * s; p.lL = [0.45 * s + 0.25, 0.25]; p.lR = [-0.5 * s - 0.2, 0.35 * s + 0.1];
      p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.5 * s; p.dx = 14 * s - 5 * w; break;
    }
    case 'kick': {
      const e = strikeEnv(clamp01(t / 0.95), 0.3, 0.5), w = max(0, -e), s = max(0, e);
      p.lR = [-0.7 * w + 1.5 * s, 1.0 * w + 0.05 * s]; p.lL = [0.04, 0.1];
      p.lean = -0.16 * w - 0.34 * s; p.aR = [-0.8 * s - 0.2 * w, 0.3]; p.aL = [0.9 * s + 0.2, 0.3];
      p.mood = 'angry'; p.eyes = 'angry'; p.mouth = 0.55 * s; p.dx = 8 * s; break;
    }
    case 'hit': {
      const u = clamp01(t / 0.55), r = sin(PI * u);
      p.lean = -0.5 * r; p.tilt = -0.25 * r; p.aR = [1.3 * r, 0.4]; p.aL = [1.0 * r, 0.3];
      p.lR = [-0.3 * r, 0.2]; p.lL = [0.25 * r, 0.1]; p.dx = -22 * r; p.lift = 6 * r;
      p.eyes = 'ouch'; p.mood = 'o'; p.extra = 'stars'; break;
    }
    case 'fall': {
      const u = clamp01(t / 0.65), ease = 1 - Math.pow(1 - u, 3);
      p.rot = -(PI / 2) * ease; p.dx = -16 * ease;
      const bounce = t > 0.65 ? sin(clamp01((t - 0.65) / 0.3) * PI) * 4 : 0; p.lift = bounce - 3 * ease;
      p.aR = [1.7, 0.2]; p.aL = [1.3, 0.1]; p.lL = [0.25, 0.1]; p.lR = [-0.2, 0.15];
      p.eyes = 'x'; p.mood = 'o'; p.extra = u >= 1 ? 'dizzy' : 'stars'; break;
    }
    default: { // idle
      const b = sin(t * 2.2);
      p.lift = b * 0.8; p.aR = [-0.1 + b * 0.03, 0.2]; p.aL = [0.1 - b * 0.03, 0.2];
      p.tilt = sin(t * 1.1) * 0.03; p.eyes = blink ? 'closed' : 'open'; p.mood = 'smile';
    }
  }
  applyEmotion(p, action, t, fx);
  return p;
}

function applyEmotion(p, action, t, fx) {
  let e = fx.emotion; if (!e) return;
  e = EMO_ALIAS[e] || e;
  if (!['idle', 'talk', 'point', 'wave'].includes(action)) return;
  const blink = (t % 3.4) < 0.11, talk = action === 'talk';
  switch (e) {
    case 'excited': {
      const b = abs(sin(t * 9));
      p.mood = 'laugh'; p.eyes = blink ? 'closed' : 'wide'; p.brow = 1; p.lift += b * 5; p.sy *= 1 + b * 0.035; p.sx *= 1 - b * 0.02;
      if (talk) { const s = sin(t * 6); p.aR = [2.0 + s * 0.4, 0.5]; p.aL = [1.8 - s * 0.4, 0.5]; }
      break;
    }
    case 'cheerful': p.mood = 'smile'; p.eyes = blink ? 'closed' : 'happy'; p.brow = 0.5; p.lift += abs(sin(t * 5)) * 2; p.tilt += sin(t * 2.6) * 0.05; break;
    case 'sad': p.mood = 'sad'; p.eyes = 'sad'; p.lean += 0.15; p.tilt += 0.25; p.lift -= 2; p.extra = 'tear'; if (talk) { p.aR = [0.1, 0.2]; p.aL = [0.15, 0.2]; } break;
    case 'angry': { p.mood = 'angry'; p.eyes = 'angry'; p.extra = 'steam'; p.dx += sin(t * 30) * 1.1; if (talk) { p.aR = [0.5, 1.95]; p.aL = [0.35, 2.0]; } break; }
    case 'worried': p.mood = 'sad'; p.eyes = 'sad'; p.brow = 0.6; p.bt = 1; p.dx += sin(t * 26) * 0.9; p.extra = 'sweat'; if (talk) { p.aR = [0.9, 1.6]; p.aL = [0.8, 1.6]; } break;
    case 'surprised': p.mood = 'o'; p.eyes = 'wide'; p.brow = 1; p.lean -= 0.08; p.lift += 3; p.extra = 'bang'; break;
    case 'smug': p.mood = 'smile'; p.eyes = 'happy'; p.tilt -= 0.14; p.lean -= 0.04; p.brow = 0.4; p.bt = -0.3; break;
    case 'curious': p.tilt += 0.16 + sin(t * 1.5) * 0.03; p.brow = 0.8; p.bt = 0.2; p.eyes = blink ? 'closed' : 'open'; break;
    case 'deadpan': p.mood = 'neutral'; p.eyes = 'open'; p.lift *= 0.3; break;
    case 'listen': p.tilt += sin(t * 2.4) * 0.05; p.lean += max(0, sin(t * 1.7)) * 0.04; p.brow = 0.25; break;
    default: break;
  }
}

/* ---------- drawing helpers ---------- */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function line(ctx, pts, w, col, cap = 'round') {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = cap; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.stroke();
}
function dot(ctx, x, y, r, fill, stroke, lw = 0) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function skeleton(p, k = 1) {
  const leg = (l) => ({ k: { x: L.thigh * sin(l[0]), y: L.thigh * cos(l[0]) }, f: { x: L.thigh * sin(l[0]) + L.shin * sin(l[0] - l[1]), y: L.thigh * cos(l[0]) + L.shin * cos(l[0] - l[1]) } });
  const lg = [leg(p.lL), leg(p.lR)];
  const down = max(lg[0].f.y, lg[1].f.y);
  const hip = { x: 0, y: -down - p.lift };
  const abs2 = (q) => ({ x: hip.x + q.x, y: hip.y + q.y });
  const legs = lg.map((l) => ({ k: abs2(l.k), f: abs2(l.f) }));
  const neck = { x: hip.x + L.torso * sin(p.lean), y: hip.y - L.torso * cos(p.lean) };
  const hd = p.lean + p.tilt;
  const head = { x: neck.x + L.head * 0.92 * k * sin(hd), y: neck.y - L.head * 0.92 * k * cos(hd) };
  const sh = { x: neck.x - 2 * sin(p.lean), y: neck.y + 9 * cos(p.lean) };
  const arm = (a) => { const e = { x: sh.x + L.upper * sin(a[0]), y: sh.y + L.upper * cos(a[0]) }; return { e, h: { x: e.x + L.fore * sin(a[0] + a[1]), y: e.y + L.fore * cos(a[0] + a[1]) } }; };
  return { hip, neck, head, sh, hd, legs, arms: [arm(p.aL), arm(p.aR)] };
}

/* ---------- faces ---------- */
function drawFace(ctx, ch, p, hr) {
  const ink = ch.ink, st = ch.style;
  const ex = hr * 0.36, ey = -hr * 0.08;
  const look = p.look ?? 2;
  const eyeCol = st === 'robot' ? ch.accent : ink;
  const brow = (x, dir, ang) => { // ang: 1 sad, -1 angry
    const s = x < 0 ? 1 : -1;
    line(ctx, [{ x: x - 6 * s, y: ey - 9 + ang * -3 * -1 * 0 }, { x: x + 6 * s, y: ey - 9 }], 3.2, ink);
  };
  const eye = (x) => {
    const s = x < 0 ? 1 : -1;
    switch (p.eyes) {
      case 'closed': line(ctx, [{ x: x - 5, y: ey + 1 }, { x: x + 5, y: ey + 1 }], 3.2, ink); break;
      case 'happy': ctx.strokeStyle = ink; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, ey + 3, 5.5, PI * 1.1, PI * 1.9); ctx.stroke(); break;
      case 'ouch': { const d = x < 0 ? 1 : -1; line(ctx, [{ x: x - 5 * d, y: ey - 5 }, { x: x + 4 * d, y: ey }, { x: x - 5 * d, y: ey + 5 }], 3.2, ink); break; }
      case 'x': line(ctx, [{ x: x - 5, y: ey - 5 }, { x: x + 5, y: ey + 5 }], 3.4, ink); line(ctx, [{ x: x + 5, y: ey - 5 }, { x: x - 5, y: ey + 5 }], 3.4, ink); break;
      default: {
        const wide = p.eyes === 'wide';
        if (st === 'robot') { ctx.fillStyle = eyeCol; rrect(ctx, x - 6, ey - 6, 12, wide ? 14 : 12, 3); ctx.fill(); }
        else if (st === 'bean' || st === 'hero' || wide) {
          ctx.beginPath(); ctx.ellipse(x, ey, wide ? 8 : 6.5, wide ? 10 : 8, 0, 0, PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = ink; ctx.stroke();
          dot(ctx, x + look, ey + 1, wide ? 2.6 : 3.6, ink);
        } else dot(ctx, x + look, ey, 3.6, ink);
      }
    }
    if (p.eyes === 'angry') line(ctx, [{ x: x - 7 * s, y: ey - 13 }, { x: x + 6 * s, y: ey - 7 }], 3.6, ink);
    if (p.eyes === 'sad') line(ctx, [{ x: x - 7 * s, y: ey - 7 }, { x: x + 6 * s, y: ey - 13 }], 3, ink);
  };
  eye(-ex); eye(ex);
  if ((p.brow || p.bt) && st !== 'robot' && p.eyes !== 'angry' && p.eyes !== 'sad' && p.eyes !== 'closed' && p.eyes !== 'happy') {
    for (const x of [-ex, ex]) { const sd = x < 0 ? 1 : -1, y = ey - 14 - p.brow * 8; line(ctx, [{ x: x - 7 * sd, y: y + p.bt * 4 }, { x: x + 7 * sd, y: y - p.bt * 4 }], 3.2, ink); }
  } else if (p.brow && (p.eyes === 'happy' || p.eyes === 'sad') && st !== 'robot') {
    for (const x of [-ex, ex]) { const sd = x < 0 ? 1 : -1, y = ey - 15 - p.brow * 6; line(ctx, [{ x: x - 7 * sd, y: y + p.bt * 4 }, { x: x + 7 * sd, y: y - p.bt * 4 }], 3, ink); }
  }
  // mouth
  const my = hr * 0.42, w = hr * 0.3, m = p.mouth;
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  const mouthInk = st === 'robot' ? ch.accent : ink;
  ctx.strokeStyle = ctx.fillStyle = mouthInk;
  if (p.mood === 'laugh') { ctx.beginPath(); ctx.moveTo(-w * 1.15, my - 4); ctx.quadraticCurveTo(0, my + 8 + m * 12, w * 1.15, my - 4); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#ff7d96'; ctx.beginPath(); ctx.ellipse(0, my + 4 + m * 3, w * 0.6, 3 + m * 2, 0, 0, PI * 2); ctx.fill(); return; }
  if (m > 0.08) { ctx.beginPath(); ctx.ellipse(0, my + m * 3, w * 0.62, 2 + m * 8, 0, 0, PI * 2); ctx.fill(); return; }
  ctx.beginPath();
  if (p.mood === 'smile') ctx.arc(0, my - 5, w * 1.1, 0.15 * PI, 0.85 * PI);
  else if (p.mood === 'sad') ctx.arc(0, my + 9, w * 0.9, 1.15 * PI, 1.85 * PI);
  else if (p.mood === 'angry') { ctx.moveTo(-w * 0.8, my + 2); ctx.lineTo(w * 0.8, my + 2); }
  else if (p.mood === 'o') { ctx.ellipse(0, my + 2, 4.5, 6.5, 0, 0, PI * 2); ctx.fill(); return; }
  else { ctx.moveTo(-w * 0.55, my); ctx.lineTo(w * 0.55, my); }
  ctx.stroke();
}

export function drawExtra(ctx, p, head, t, hr) {
  if (!p.extra) return;
  if (p.extra === 'tear') { const k = (t * 0.9) % 1; dot(ctx, head.x - hr * 0.36, head.y + 6 + k * 34, 4 * (1 - k * 0.4), 'rgba(90,170,255,.9)'); }
  if (p.extra === 'steam') for (let i = 0; i < 2; i++) { const k = (t * 1.6 + i * 0.5) % 1; dot(ctx, head.x + (i ? 24 : -24), head.y - hr - 4 - k * 26, 6 + k * 8, `rgba(150,156,175,${0.75 - k * 0.75})`); }
  if (p.extra === 'stars' || p.extra === 'dizzy') for (let i = 0; i < 3; i++) {
    const a = t * 6 + i * 2.1; const x = head.x + cos(a) * 30, y = head.y - hr - 8 + sin(a) * 7;
    ctx.fillStyle = '#ffd23f'; ctx.beginPath();
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 3.2 : 7; const an = (k / 10) * PI * 2 - PI / 2; ctx.lineTo(x + cos(an) * r, y + sin(an) * r); }
    ctx.closePath(); ctx.fill();
  }
  if (p.extra === 'sweat') { const k = (t * 1.1) % 1; dot(ctx, head.x + hr * 0.75, head.y - hr * 0.3 + k * 26, 4.5 * (1 - k * 0.3), `rgba(120,190,255,${1 - k * 0.6})`); }
  if (p.extra === 'bang') { ctx.fillStyle = '#e63946'; ctx.font = '800 34px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', head.x + hr + 6, head.y - hr - 4); }
}

/* ---------- character ---------- */
export const HELD_NAMES = ['cutlass', 'hoe', 'pointer', 'book', 'phone', 'mic', 'flag', 'ball'];
export const HAT_NAMES = ['straw', 'cap', 'hardhat', 'chef', 'graduation', 'crown'];

function drawHeld(ctx, prop, h, fa) {
  const th = fa + 0.9;
  ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(-th); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const INK = '#2c3347';
  if (prop === 'cutlass') {
    ctx.fillStyle = '#cfd5de'; ctx.strokeStyle = '#59606e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-4, 14); ctx.lineTo(5, 14); ctx.lineTo(10, 52); ctx.lineTo(17, 82); ctx.lineTo(2, 92); ctx.lineTo(-4, 62); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a4a24'; rrect(ctx, -5.5, -16, 11, 34, 4); ctx.fill(); ctx.strokeStyle = '#3d2410'; ctx.stroke();
  } else if (prop === 'hoe') {
    line(ctx, [{ x: 0, y: -34 }, { x: 0, y: 84 }], 6, '#7a4a24');
    ctx.fillStyle = '#9aa3b2'; ctx.strokeStyle = '#59606e'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(-3, 78); ctx.lineTo(-30, 96); ctx.lineTo(-30, 106); ctx.lineTo(5, 90); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (prop === 'pointer') {
    line(ctx, [{ x: 0, y: -20 }, { x: 0, y: 96 }], 4.5, '#c0392b');
  } else if (prop === 'book') {
    ctx.fillStyle = '#4f7cf0'; ctx.strokeStyle = INK; ctx.lineWidth = 3; rrect(ctx, -17, 4, 34, 46, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(-11, 12, 22, 4); ctx.fillRect(-11, 21, 22, 4);
  } else if (prop === 'phone') {
    ctx.fillStyle = '#2c3347'; ctx.strokeStyle = INK; ctx.lineWidth = 3; rrect(ctx, -9, 2, 18, 32, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8fd6ff'; ctx.fillRect(-6, 7, 12, 20);
  } else if (prop === 'mic') {
    line(ctx, [{ x: 0, y: -8 }, { x: 0, y: 34 }], 6, '#2c3347');
    ctx.fillStyle = '#9aa3b2'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 42, 11, 0, PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(44,51,71,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, 42); ctx.lineTo(8, 42); ctx.moveTo(0, 33); ctx.lineTo(0, 51); ctx.stroke();
  } else if (prop === 'flag') {
    line(ctx, [{ x: 0, y: -26 }, { x: 0, y: 112 }], 5, '#8a5a33');
    const wv = Math.sin(performance_now() * 0.008) * 4;
    ctx.fillStyle = '#e63946'; ctx.strokeStyle = '#8f1d28'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(2, 70); ctx.bezierCurveTo(22, 62 + wv, 34, 80 - wv, 58, 72); ctx.lineTo(58, 104); ctx.bezierCurveTo(34, 112 - wv, 22, 94 + wv, 2, 102); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (prop === 'ball') {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 22, 19, 0, PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.beginPath(); for (let k = 0; k < 5; k++) { const a = -PI / 2 + k * 2 * PI / 5; ctx.lineTo(Math.cos(a) * 7, 22 + Math.sin(a) * 7); } ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawHat(ctx, hat) {
  ctx.lineJoin = 'round'; ctx.lineWidth = 3;
  if (hat === 'straw') {
    ctx.strokeStyle = '#9a741f'; ctx.fillStyle = '#ebc65e';
    ctx.beginPath(); ctx.ellipse(0, -19, 44, 9.5, 0, 0, PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -21, 24, 19, 0, PI, PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-23.5, -26, 47, 6);
  } else if (hat === 'cap') {
    ctx.strokeStyle = '#1f3f99'; ctx.fillStyle = '#3b82f6';
    ctx.beginPath(); ctx.ellipse(0, -19, 28, 22, 0, PI, PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2f6bd6'; ctx.beginPath(); ctx.ellipse(22, -18, 26, 6.5, 0, 0, PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f3f99'; ctx.beginPath(); ctx.arc(0, -41, 3.5, 0, PI * 2); ctx.fill();
  } else if (hat === 'hardhat') {
    ctx.strokeStyle = '#b8860b'; ctx.fillStyle = '#ffc933';
    ctx.beginPath(); ctx.ellipse(0, -21, 30, 26, 0, PI, PI * 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    rrect(ctx, -6, -48, 12, 26, 4); ctx.fill(); ctx.stroke();
    rrect(ctx, -37, -24, 74, 9, 4); ctx.fill(); ctx.stroke();
  } else if (hat === 'chef') {
    ctx.strokeStyle = '#a9b1c2'; ctx.fillStyle = '#fff';
    for (const [x, y, r] of [[-15, -50, 14], [15, -50, 14], [0, -58, 16]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fill(); ctx.stroke(); }
    rrect(ctx, -24, -46, 48, 28, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6ebf5'; ctx.fillRect(-23, -26, 46, 8);
  } else if (hat === 'graduation') {
    ctx.strokeStyle = '#111827'; ctx.fillStyle = '#2c3347';
    rrect(ctx, -22, -28, 44, 14, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(48, -33); ctx.lineTo(0, -16); ctx.lineTo(-48, -33); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffc933'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(40, -34); ctx.lineTo(40, -10); ctx.stroke();
    ctx.fillStyle = '#ffc933'; ctx.beginPath(); ctx.arc(40, -8, 4.5, 0, PI * 2); ctx.fill();
  } else if (hat === 'crown') {
    ctx.strokeStyle = '#b8860b'; ctx.fillStyle = '#ffc933';
    ctx.beginPath(); ctx.moveTo(-25, -22); ctx.lineTo(-27, -50); ctx.lineTo(-13, -37); ctx.lineTo(0, -56); ctx.lineTo(13, -37); ctx.lineTo(27, -50); ctx.lineTo(25, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const [x, c] of [[-14, '#e5484d'], [0, '#4f7cf0'], [14, '#35b36b']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, -29, 3.6, 0, PI * 2); ctx.fill(); }
  }
}
const HEAD_K = { stick: 1.22, bean: 1.1, robot: 1.08, hero: 1.22, cat: 1.2 };
function drawShadow(ctx, p, x, y, scale, flip) {
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -scale : scale, scale * 0.22);
  const r = 46 - min(18, p.lift / 4); ctx.fillStyle = `rgba(0,0,0,${0.28 - min(0.18, p.lift / 300)})`;
  ctx.beginPath(); ctx.ellipse(p.dx * 0.5, 0, r, r, 0, 0, PI * 2); ctx.fill(); ctx.restore();
}
function drawRaw(ctx, ch, action, t, { x = 0, y = 0, scale = 1, flip = false, mouth = null, held = null, hat = null, emotion = null, energy = 0, gaze = null, aim = 0 } = {}) {
  const p = getPose(action, t, { emotion, energy, aim });
  p.look = gaze == null ? 2 : (flip ? -gaze : gaze) * 3.6;
  if (mouth !== null && mouth !== undefined) { p.mouth = clamp01(mouth); if (p.mood === 'neutral') p.mood = 'smile'; p.lift += mouth * 2.4; p.tilt += sin(t * 9) * mouth * 0.03; }
  const kH = HEAD_K[ch.style] || 1;
  const S = skeleton(p, kH);
  const st = ch.style, hr = st === 'bean' ? 32 : st === 'robot' ? 28 : 28;
  const limbW = { stick: 7, bean: 12, robot: 10, hero: 7, cat: 7 }[st];
  const limbCol = (far) => (st === 'robot' ? (far ? shade('#6b7396', -0.2) : '#6b7396') : far ? shade(ch.color, -0.28) : ch.color);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -scale : scale, scale);

  ctx.translate(p.dx, 0);
  if (p.rot) ctx.rotate(p.rot);
  ctx.scale(p.sx, p.sy);

  // cape (behind everything)
  if (st === 'hero') {
    const back = 16 + max(0, p.lean) * 120 + p.speed * 10, wv = sin(performance_now() * 0.012) * 6 * (1 + p.speed);
    ctx.fillStyle = ch.accent; ctx.beginPath();
    ctx.moveTo(S.sh.x - 4, S.sh.y - 2); ctx.lineTo(S.sh.x + 6, S.sh.y + 2);
    ctx.quadraticCurveTo(S.sh.x - back * 0.3, S.sh.y + 40, S.sh.x - back - 8 + wv, S.sh.y + 84);
    ctx.lineTo(S.sh.x - back * 0.55 + 4 - wv * 0.6, S.sh.y + 92);
    ctx.quadraticCurveTo(S.sh.x - 8, S.sh.y + 50, S.sh.x - 4, S.sh.y - 2); ctx.fill();
    ctx.fillStyle = shade(ch.accent, -0.3); ctx.beginPath(); ctx.moveTo(S.sh.x - 4, S.sh.y - 2); ctx.lineTo(S.sh.x - back * 0.5 + wv * 0.4, S.sh.y + 50); ctx.lineTo(S.sh.x - 8, S.sh.y + 40); ctx.fill();
  }
  // cat tail
  if (st === 'cat') {
    const tw = sin(performance_now() * 0.006) * 14;
    ctx.strokeStyle = ch.color; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath();
    ctx.moveTo(S.hip.x, S.hip.y); ctx.bezierCurveTo(S.hip.x - 34, S.hip.y + 4, S.hip.x - 46 + tw, S.hip.y - 30, S.hip.x - 30 + tw, S.hip.y - 56); ctx.stroke();
  }

  const limb = (pts, far, kind) => {
    const c = limbCol(far);
    if (st === 'bean') line(ctx, pts, limbW + 6, far ? shade(ch.accent, -0.3) : ch.accent);
    line(ctx, pts, limbW, c);
    const end = pts[pts.length - 1];
    if (kind === 'hand') {
      if (st === 'bean') dot(ctx, end.x, end.y, 9, far ? shade(ch.fill, -0.2) : ch.fill, ch.accent, 3);
      else if (st === 'robot') dot(ctx, end.x, end.y, 8, ch.accent, ch.ink, 2.5);
      else if (st === 'hero') dot(ctx, end.x, end.y, 7, ch.accent);
      else if (st === 'cat') dot(ctx, end.x, end.y, 7, ch.fill, ch.color, 3);
      else dot(ctx, end.x, end.y, 4.5, c);
    } else { // foot
      const fx = end.x, fy = end.y;
      if (st === 'bean') { ctx.fillStyle = far ? shade(ch.accent, -0.2) : ch.accent; ctx.beginPath(); ctx.ellipse(fx + 8, fy + 2, 15, 8, 0, 0, PI * 2); ctx.fill(); }
      else if (st === 'robot') { ctx.fillStyle = ch.ink; rrect(ctx, fx - 6, fy - 4, 26, 11, 4); ctx.fill(); }
      else line(ctx, [end, { x: fx + 15, y: fy }], limbW, c);
    }
    if (st === 'robot' && pts.length === 3) dot(ctx, pts[1].x, pts[1].y, 6.5, ch.ink);
  };

  const drawArm = (i) => limb([S.sh, S.arms[i].e, S.arms[i].h], i === 0, 'hand');
  const drawLeg = (i) => limb([S.hip, S.legs[i].k, S.legs[i].f], i === 0, 'foot');

  drawArm(0); drawLeg(0);

  // torso
  if (st === 'bean') {
    line(ctx, [S.hip, S.neck], 52, ch.accent); line(ctx, [S.hip, S.neck], 44, ch.color);
    ctx.beginPath(); ctx.ellipse((S.hip.x + S.neck.x) / 2 + 5, (S.hip.y + S.neck.y) / 2 + 4, 13, 22, p.lean, 0, PI * 2); ctx.fillStyle = ch.fill; ctx.fill();
  } else if (st === 'robot') {
    ctx.save(); ctx.translate(S.hip.x, S.hip.y); ctx.rotate(p.lean);
    rrect(ctx, -23, -L.torso - 6, 46, L.torso + 10, 10); ctx.fillStyle = ch.color; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = ch.ink; ctx.stroke();
    dot(ctx, 4, -L.torso * 0.62, 7, ch.accent, ch.ink, 2.5);
    ctx.fillStyle = ch.ink; ctx.fillRect(-14, -26, 28, 5); ctx.restore();
  } else {
    line(ctx, [S.hip, S.neck], 7, ch.color);
    if (st === 'hero') { ctx.save(); ctx.translate(S.hip.x, S.hip.y); ctx.rotate(p.lean); ctx.fillStyle = ch.accent; rrect(ctx, -9, -12, 18, 9, 3); ctx.fill(); ctx.restore(); }
  }

  drawLeg(1); drawArm(1);

  // head
  ctx.save(); ctx.translate(S.head.x, S.head.y); ctx.rotate(S.hd); ctx.scale(kH, kH);
  if (st === 'robot') {
    line(ctx, [{ x: 0, y: -22 }, { x: 0, y: -37 }], 3.5, ch.ink); dot(ctx, 0, -40 + sin(performance_now() * 0.01) * 1.5, 5, ch.accent, ch.ink, 2);
    rrect(ctx, -31, -26, 62, 52, 14); ctx.fillStyle = ch.fill; ctx.fill(); ctx.lineWidth = 4.5; ctx.strokeStyle = ch.ink; ctx.stroke();
    ctx.fillStyle = ch.ink; rrect(ctx, -24, -14, 48, 22, 8); ctx.fill();
  } else if (st === 'cat') {
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 25, -9); ctx.lineTo(s * 21, -37); ctx.lineTo(s * 4, -24); ctx.closePath();
      ctx.fillStyle = ch.fill; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = ch.color; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 20, -16); ctx.lineTo(s * 18, -29); ctx.lineTo(s * 9, -22); ctx.closePath(); ctx.fillStyle = ch.color; ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;
    }
    dot(ctx, 0, 0, hr, ch.fill, ch.color, 5.5);
  } else if (st === 'bean') {
    dot(ctx, 0, 0, hr, ch.color, ch.accent, 4.5);
    ctx.beginPath(); ctx.ellipse(0, 8, hr * 0.7, hr * 0.55, 0, 0, PI * 2); ctx.fillStyle = ch.fill; ctx.fill();
  } else {
    dot(ctx, 0, 0, hr, st === 'hero' ? ch.fill : ch.fill, ch.color, 5.5);
    if (st === 'hero') { ctx.fillStyle = ch.accent; rrect(ctx, -hr - 1, -13, hr * 2 + 2, 17, 8); ctx.fill(); }
  }
  drawFace(ctx, ch, p, hr);
  if (st === 'cat') { // nose + whiskers
    ctx.fillStyle = ch.accent; ctx.beginPath(); ctx.moveTo(-3.5, 6); ctx.lineTo(3.5, 6); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
    for (const s of [-1, 1]) for (const dy of [-1, 4]) line(ctx, [{ x: s * 16, y: 9 + dy }, { x: s * 33, y: 7 + dy * 1.8 }], 2, ch.ink);
  }
  if (hat) drawHat(ctx, hat);
  ctx.restore();
  if (held) drawHeld(ctx, held, S.arms[1].h, p.aR[0] + p.aR[1]);

  drawExtra(ctx, p, S.head, performance_now() / 1000, hr * kH);
  ctx.restore();
  return p;
}
const OW = 1000, OH = 700, OX = 500, OY = 580;
let _off = null, _sil = null;
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* Draws one actor. Dark-outline characters get a white sticker outline so they read on any background. */
export function drawCharacter(ctx, ch, action, t, opts = {}) {
  const { x = 0, y = 0, scale = 1, flip = false } = opts;
  const pose = getPose(action, t, opts);
  drawShadow(ctx, pose, x, y, scale, flip);
  if (!(ch.style === 'stick' || ch.style === 'hero')) return drawRaw(ctx, ch, action, t, opts);
  if (!_off) { _off = mkCanvas(OW, OH); _sil = mkCanvas(OW, OH); }
  const c1 = _off.getContext('2d'), c2 = _sil.getContext('2d');
  c1.clearRect(0, 0, OW, OH); c2.clearRect(0, 0, OW, OH);
  drawRaw(c1, ch, action, t, { ...opts, x: OX, y: OY });
  c2.drawImage(_off, 0, 0); c2.globalCompositeOperation = 'source-in'; c2.fillStyle = 'rgba(255,255,255,.96)'; c2.fillRect(0, 0, OW, OH); c2.globalCompositeOperation = 'source-over';
  const dx = x - OX, dy = y - OY, r = Math.max(2.5, 3.6 * scale);
  for (let a = 0; a < 12; a++) ctx.drawImage(_sil, dx + cos(a * PI / 6) * r, dy + sin(a * PI / 6) * r);
  ctx.drawImage(_off, dx, dy);
  return pose;
}
let _now = 0; export function setClock(ms) { _now = ms; }
function performance_now() { return _now || (typeof performance !== 'undefined' ? performance.now() : 0); }

/* ---------- backgrounds ---------- */
export let GROUND = 0.74;
export function setGround(v) { GROUND = v; }
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function grad(ctx, W, H, stops) { const g = ctx.createLinearGradient(0, 0, 0, H * GROUND); stops.forEach(([o, c]) => g.addColorStop(o, c)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
/* Motion-graphic "presenter" backdrops: gradients, drifting glows, floating shapes, soft floor light. Animated. */
const GRADS = {
  aurora: { a: '#2a1b6e', b: '#4f6df5', c: '#a06bff', glow: '#7ee0ff', shape: '#ffffff' },
  sunset: { a: '#ff5f6d', b: '#ff9a56', c: '#ffc371', glow: '#fff0b8', shape: '#ffffff' },
  ocean:  { a: '#06283d', b: '#1363df', c: '#00c2c7', glow: '#8ff0ff', shape: '#ffffff' },
  mint:   { a: '#0b8f6a', b: '#2fbf8f', c: '#a8e063', glow: '#eaffd2', shape: '#ffffff' },
  night:  { a: '#0f0c29', b: '#2b2766', c: '#c2368b', glow: '#6df0ff', shape: '#ffffff' },
  paper:  { a: '#fff6e6', b: '#ffe3c6', c: '#ffc9da', glow: '#ffffff', shape: '#ff8a3d' },
};
export const GRADIENT_BG_NAMES = Object.keys(GRADS);
const SHAPES = (() => { const r = rng(11); return Array.from({ length: 18 }, () => ({ x: r(), y: r(), s: 10 + r() * 34, type: Math.floor(r() * 5), sp: 4 + r() * 10, ph: r() * 6.28, a: 0.12 + r() * 0.16 })); })();
let _dots = null;
function drawGradientBg(ctx, name, W, H, t) {
  const g = GRADS[name], gy = H * GROUND + 36;
  const gr = ctx.createLinearGradient(0, 0, W, H); gr.addColorStop(0, g.a); gr.addColorStop(0.6, g.b); gr.addColorStop(1, g.c); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) {
    const x = W * (0.12 + 0.76 * ((i * 0.37) % 1)) + sin(t * 0.25 + i * 2) * 70, y = H * (0.18 + 0.5 * ((i * 0.61) % 1)) + cos(t * 0.2 + i) * 40, rr = 230 + (i % 3) * 70;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, rr); rg.addColorStop(0, g.glow + '59'); rg.addColorStop(1, g.glow + '00'); ctx.fillStyle = rg; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  if (!_dots) { const c = document.createElement('canvas'); c.width = c.height = 36; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(18, 18, 2.2, 0, PI * 2); x.fill(); _dots = ctx.createPattern(c, 'repeat'); }
  ctx.save(); ctx.globalAlpha = name === 'paper' ? 0.18 : 0.09; ctx.fillStyle = _dots; ctx.fillRect(0, 0, W, H); ctx.restore();
  ctx.save(); ctx.strokeStyle = ctx.fillStyle = g.shape; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const s of SHAPES) {
    const x = ((s.x * W + t * s.sp * 5) % (W + 160)) - 80, y = s.y * H * 0.85 + sin(t * 0.5 + s.ph) * 20;
    ctx.save(); ctx.globalAlpha = s.a; ctx.translate(x, y); ctx.rotate(t * 0.25 * (s.type % 2 ? 1 : -1) + s.ph);
    if (s.type === 0) { ctx.beginPath(); ctx.arc(0, 0, s.s, 0, PI * 2); ctx.stroke(); }
    else if (s.type === 1) { ctx.beginPath(); ctx.moveTo(-s.s, 0); ctx.lineTo(s.s, 0); ctx.moveTo(0, -s.s); ctx.lineTo(0, s.s); ctx.stroke(); }
    else if (s.type === 2) { ctx.beginPath(); ctx.arc(0, 0, s.s * 0.5, 0, PI * 2); ctx.fill(); }
    else if (s.type === 3) { ctx.beginPath(); ctx.moveTo(0, -s.s); ctx.lineTo(s.s, s.s * 0.8); ctx.lineTo(-s.s, s.s * 0.8); ctx.closePath(); ctx.stroke(); }
    else { rrect(ctx, -s.s * 0.7, -s.s * 0.7, s.s * 1.4, s.s * 1.4, 8); ctx.stroke(); }
    ctx.restore();
  }
  ctx.restore();
  // soft floor light so the presenter feels grounded
  const fl = ctx.createRadialGradient(W / 2, gy + 6, 10, W / 2, gy + 6, W * 0.46);
  fl.addColorStop(0, name === 'paper' ? 'rgba(255,138,61,.28)' : 'rgba(255,255,255,.30)'); fl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); ctx.translate(0, gy + 6); ctx.scale(1, 0.12); ctx.translate(0, -(gy + 6)); ctx.fillStyle = fl; ctx.fillRect(0, gy - W, W, W * 2); ctx.restore();
  const vg = ctx.createLinearGradient(0, gy + 30, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.16)'); ctx.fillStyle = vg; ctx.fillRect(0, gy + 30, W, H);
}

export const BACKGROUND_NAMES = ['city', 'forest', 'desert', 'snow', 'arena', 'farm', 'studio', 'market', 'classroom', 'office', 'kitchen', 'pitch', ...Object.keys(WORLD_FLAT), ...PLACE_NAMES, ...GRADIENT_BG_NAMES];

export function drawBackground(ctx, name, W, H, t = 0) {
  name = WORLD_FLAT[name] || name;     // flat stand-in used only when 3D is unavailable
  if (GRADS[name]) return drawGradientBg(ctx, name, W, H, t);
  if (PLACE_NAMES.includes(name)) return drawPlace(ctx, name, W, H, H * GROUND, t);
  const gy = H * GROUND, r = rng(name.length * 77 + name.charCodeAt(1));
  if (name === 'city') {
    grad(ctx, W, H, [[0, '#1b2147'], [0.6, '#6d4a86'], [1, '#f4a35f']]);
    dot(ctx, W * 0.78, gy - 150, 46, '#ffe3b0');
    for (const [col, minH, maxH, wy] of [['#2a2d57', 120, 280, 0.0], ['#181b38', 150, 360, 1]]) {
      let x = -20; while (x < W) { const w = 70 + r() * 80, h = minH + r() * (maxH - minH); ctx.fillStyle = col; ctx.fillRect(x, gy - h, w, h);
        if (wy) for (let yy = gy - h + 18; yy < gy - 20; yy += 26) for (let xx = x + 10; xx < x + w - 14; xx += 22) if (r() < 0.45) { ctx.fillStyle = '#ffd98a'; ctx.fillRect(xx, yy, 9, 13); }
        x += w + 4 + r() * 10; }
    }
    ctx.fillStyle = '#2c2f40'; ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = '#3a3e54'; ctx.fillRect(0, gy, W, 10);
    ctx.fillStyle = '#f2c94c'; for (let x = 20; x < W; x += 130) ctx.fillRect(x, gy + (H - gy) * 0.55, 70, 8);
  } else if (name === 'forest') {
    grad(ctx, W, H, [[0, '#7fcdf5'], [1, '#e6f7ff']]);
    dot(ctx, W * 0.2, 110, 52, '#fff6c2');
    for (const [col, k, base] of [['#8fd18a', 0.55, 90], ['#62b862', 0.7, 40]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, gy); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, gy - base - sin(x * 0.006 * (1 + k) + k * 5) * 55); ctx.lineTo(W, gy); ctx.fill(); }
    for (let i = 0; i < 14; i++) { const x = r() * W, s = 0.8 + r() * 0.8, y = gy - 4;
      ctx.fillStyle = '#7a5230'; ctx.fillRect(x - 7 * s, y - 70 * s, 14 * s, 70 * s);
      for (const [dy, rr, c] of [[-100, 46, '#2f8a3c'], [-75, 38, '#3fa04a']]) dot(ctx, x, y + dy * s, rr * s, c); }
    ctx.fillStyle = '#4c9a46'; ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = '#3f8a3b'; ctx.fillRect(0, gy, W, 12);
  } else if (name === 'desert') {
    grad(ctx, W, H, [[0, '#ff9a62'], [0.7, '#ffd09a'], [1, '#ffe9bf']]);
    dot(ctx, W * 0.72, gy - 170, 80, '#fff1c9');
    for (const [col, base, amp] of [['#e7b068', 70, 40], ['#d8964e', 30, 28]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, gy); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, gy - base - sin(x * 0.005 + base) * amp); ctx.lineTo(W, gy); ctx.fill(); }
    for (let i = 0; i < 4; i++) { const x = 120 + r() * (W - 240), h = 70 + r() * 50; ctx.strokeStyle = '#3f8c4c'; ctx.lineWidth = 16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, gy - 4); ctx.lineTo(x, gy - h); ctx.moveTo(x, gy - h * 0.5); ctx.lineTo(x - 26, gy - h * 0.5); ctx.lineTo(x - 26, gy - h * 0.8); ctx.moveTo(x, gy - h * 0.62); ctx.lineTo(x + 24, gy - h * 0.62); ctx.lineTo(x + 24, gy - h * 0.9); ctx.stroke(); }
    ctx.fillStyle = '#e2ab62'; ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = '#cf9548'; ctx.fillRect(0, gy, W, 10);
  } else if (name === 'snow') {
    grad(ctx, W, H, [[0, '#bcd9f2'], [1, '#f2f9ff']]);
    for (const [col, base, amp] of [['#e6f0fa', 100, 50], ['#ffffff', 40, 30]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, gy); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, gy - base - sin(x * 0.006 + base) * amp); ctx.lineTo(W, gy); ctx.fill(); }
    for (let i = 0; i < 12; i++) { const x = r() * W, s = 0.8 + r() * 0.7, y = gy - 2;
      for (let k = 0; k < 3; k++) { ctx.fillStyle = '#2f6b57'; ctx.beginPath(); ctx.moveTo(x - (60 - k * 14) * s, y - 40 * s - k * 46 * s); ctx.lineTo(x + (60 - k * 14) * s, y - 40 * s - k * 46 * s); ctx.lineTo(x, y - 100 * s - k * 46 * s); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x - 20 * s, y - 84 * s - k * 46 * s); ctx.lineTo(x + 20 * s, y - 84 * s - k * 46 * s); ctx.lineTo(x, y - 100 * s - k * 46 * s); ctx.fill(); } }
    ctx.fillStyle = '#f6fafe'; ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = '#dbe8f4'; ctx.fillRect(0, gy, W, 8);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 70; i++) { const x = (r() * W + t * 20 * (0.5 + r())) % W, y = (r() * H + t * 60 * (0.4 + r())) % H; ctx.beginPath(); ctx.arc(x, y, 2 + r() * 2.5, 0, PI * 2); ctx.fill(); }
  } else if (name === 'farm') {
    grad(ctx, W, H, [[0, '#7fcdf5'], [1, '#effbff']]);
    dot(ctx, W * 0.84, 100, 48, '#fff4b8');
    for (const [col, base, amp] of [['#9bd68f', 80, 40], ['#74bd68', 36, 26]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, gy); for (let x = 0; x <= W; x += 16) ctx.lineTo(x, gy - base - sin(x * 0.005 + base) * amp); ctx.lineTo(W, gy); ctx.fill(); }
    // barn
    const bx = W * 0.64, bw = 230, bh = 150, by = gy - bh;
    ctx.fillStyle = '#b8352c'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#7d2019'; ctx.beginPath(); ctx.moveTo(bx - 16, by + 4); ctx.lineTo(bx + bw / 2, by - 78); ctx.lineTo(bx + bw + 16, by + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6efe6'; ctx.fillRect(bx + bw / 2 - 40, by + 52, 80, 98);
    ctx.strokeStyle = '#b8352c'; ctx.lineWidth = 6; ctx.strokeRect(bx + bw / 2 - 40, by + 52, 80, 98);
    ctx.beginPath(); ctx.moveTo(bx + bw / 2 - 40, by + 52); ctx.lineTo(bx + bw / 2 + 40, by + 150); ctx.moveTo(bx + bw / 2 + 40, by + 52); ctx.lineTo(bx + bw / 2 - 40, by + 150); ctx.stroke();
    // fence
    ctx.fillStyle = '#8a6a43'; for (let x = 10; x < W; x += 74) ctx.fillRect(x, gy - 62, 12, 64);
    ctx.fillRect(0, gy - 50, W, 8); ctx.fillRect(0, gy - 26, W, 8);
    // field with yam mounds
    ctx.fillStyle = '#7a5a36'; ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = '#6b4c2b'; ctx.fillRect(0, gy, W, 10);
    for (let row = 0; row < 4; row++) for (let x = 20 + (row % 2) * 45; x < W; x += 90) {
      const y = gy + 40 + row * 44; ctx.fillStyle = '#5c4024'; ctx.beginPath(); ctx.ellipse(x, y, 34, 10, 0, 0, PI * 2); ctx.fill();
      ctx.strokeStyle = '#3f9b43'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.quadraticCurveTo(x - 8, y - 22, x - 16, y - 24); ctx.moveTo(x, y - 2); ctx.quadraticCurveTo(x + 6, y - 26, x + 16, y - 26); ctx.stroke();
    }
  } else if (name === 'studio') {
    const g = ctx.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, '#f8f1e7'); g.addColorStop(1, '#e8dccb'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(120,170,220,.35)'; for (const x of [90, 330]) { rrect(ctx, x, 70, 190, 230, 10); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke(); }
    ctx.fillStyle = '#cdb99c'; ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = '#b9a383'; ctx.fillRect(0, gy, W, 10);
  } else if (name === 'market') {
    grad(ctx, W, H, [[0, '#8fd3ff'], [1, '#fdf6e8']]);
    let bx = -10; while (bx < W) { const w = 90 + r() * 90, h = 90 + r() * 90; ctx.fillStyle = ['#f3c9a0', '#e9a8a0', '#bcd6a8', '#a9c7e8'][Math.floor(r() * 4)]; ctx.fillRect(bx, gy - h - 50, w, h + 50); bx += w + 6; }
    ctx.fillStyle = '#d9b98a'; ctx.fillRect(0, gy - 20, W, H - gy + 20); ctx.fillStyle = '#c9a672'; ctx.fillRect(0, gy - 20, W, 10);
    for (const [sx, c1, c2] of [[W * 0.04, '#e5484d', '#fff'], [W * 0.37, '#35b36b', '#fff'], [W * 0.7, '#f2a13a', '#fff']]) {
      const w = 260; ctx.fillStyle = '#8a5a33'; ctx.fillRect(sx + 6, gy - 210, 8, 190); ctx.fillRect(sx + w - 14, gy - 210, 8, 190);
      for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? c2 : c1; ctx.beginPath(); ctx.moveTo(sx + i * w / 8, gy - 214); ctx.lineTo(sx + (i + 1) * w / 8, gy - 214); ctx.lineTo(sx + (i + 1) * w / 8 + 5, gy - 168); ctx.lineTo(sx + i * w / 8 + 5, gy - 168); ctx.fill(); }
      ctx.fillStyle = '#a56a38'; ctx.fillRect(sx, gy - 78, w, 26); ctx.fillStyle = '#8a5a33'; ctx.fillRect(sx + 10, gy - 52, w - 20, 40);
      for (let k = 0; k < 9; k++) { ctx.fillStyle = [c1, '#ffb347', '#6cc24a'][k % 3]; ctx.beginPath(); ctx.arc(sx + 24 + k * 26, gy - 90, 12, 0, PI * 2); ctx.fill(); }
    }
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 40); ctx.quadraticCurveTo(W / 2, 110, W, 40); ctx.stroke();
    for (let i = 0; i < 16; i++) { const t2 = i / 15, fx = t2 * W, fy = 40 + (1 - Math.pow(2 * t2 - 1, 2)) * 35; ctx.fillStyle = ['#e5484d', '#ffc933', '#35b36b', '#4f7cf0'][i % 4]; ctx.beginPath(); ctx.moveTo(fx - 12, fy); ctx.lineTo(fx + 12, fy); ctx.lineTo(fx, fy + 28); ctx.fill(); }
  } else if (name === 'classroom') {
    const g = ctx.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, '#eef3dc'); g.addColorStop(1, '#d9e4c4'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const cx = W * 0.27, cw = W * 0.46; ctx.fillStyle = '#8a5a33'; ctx.fillRect(cx - 14, 56, cw + 28, 270); ctx.fillStyle = '#2f5d4a'; ctx.fillRect(cx, 70, cw, 242);
    ctx.fillStyle = '#b8c9bf'; ctx.fillRect(cx - 14, 326, cw + 28, 10);
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '700 46px system-ui'; ctx.textAlign = 'left'; ctx.fillText('A  B  C   1 + 1 = 2', cx + 40, 150);
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + 40, 200); ctx.quadraticCurveTo(cx + 140, 170, cx + 240, 210); ctx.stroke();
    ctx.fillStyle = 'rgba(130,180,230,.5)'; for (const x of [50, W - 190]) { ctx.fillRect(x, 80, 140, 170); ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.strokeRect(x, 80, 140, 170); ctx.beginPath(); ctx.moveTo(x + 70, 80); ctx.lineTo(x + 70, 250); ctx.moveTo(x, 165); ctx.lineTo(x + 140, 165); ctx.stroke(); }
    ctx.fillStyle = '#c9a070'; ctx.fillRect(0, gy, W, H - gy); ctx.strokeStyle = '#b48a58'; ctx.lineWidth = 3; for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x - 60, H); ctx.stroke(); }
    ctx.fillStyle = '#a56a38'; ctx.fillRect(0, gy - 6, W, 10);
  } else if (name === 'office') {
    ctx.fillStyle = '#e8edf4'; ctx.fillRect(0, 0, W, H);
    const wx = W * 0.3, ww = W * 0.4; const sg = ctx.createLinearGradient(0, 70, 0, 330); sg.addColorStop(0, '#8fd0ff'); sg.addColorStop(1, '#e3f4ff'); ctx.fillStyle = sg; ctx.fillRect(wx, 70, ww, 260);
    ctx.fillStyle = '#7d8fb0'; for (let i = 0; i < 9; i++) { const bw = 30 + r() * 30, bh = 60 + r() * 130; ctx.fillRect(wx + i * (ww / 9), 330 - bh, bw, bh); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.strokeRect(wx, 70, ww, 260); ctx.beginPath(); ctx.moveTo(wx + ww / 2, 70); ctx.lineTo(wx + ww / 2, 330); ctx.stroke();
    ctx.fillStyle = '#9aa6b8'; ctx.fillRect(0, gy, W, H - gy); ctx.fillStyle = '#7f8ca3'; ctx.fillRect(0, gy, W, 10);
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(W - 300, gy - 92, 250, 16); ctx.fillRect(W - 290, gy - 76, 12, 76); ctx.fillRect(W - 78, gy - 76, 12, 76);
    ctx.fillStyle = '#2c3347'; ctx.fillRect(W - 220, gy - 190, 110, 76); ctx.fillStyle = '#8fd6ff'; ctx.fillRect(W - 212, gy - 182, 94, 60); ctx.fillStyle = '#2c3347'; ctx.fillRect(W - 170, gy - 114, 10, 22);
    ctx.fillStyle = '#b86a3a'; ctx.fillRect(70, gy - 70, 52, 70); for (const [x, y, rr2] of [[96, gy - 100, 30], [70, gy - 80, 24], [122, gy - 82, 24], [96, gy - 130, 22]]) { ctx.fillStyle = '#3fa04a'; ctx.beginPath(); ctx.arc(x, y, rr2, 0, PI * 2); ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2c3347'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(W * 0.14, 130, 34, 0, PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(W * 0.14, 130); ctx.lineTo(W * 0.14, 108); ctx.moveTo(W * 0.14, 130); ctx.lineTo(W * 0.14 + 16, 136); ctx.stroke();
  } else if (name === 'kitchen') {
    ctx.fillStyle = '#cfe8f2'; ctx.fillRect(0, 0, W, gy); ctx.strokeStyle = '#b2d3e1'; ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, gy); ctx.stroke(); } for (let y = 0; y < gy; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (let i = 0; i < 4; i++) { const x = 40 + i * 300; ctx.fillStyle = '#c9915a'; ctx.fillRect(x, 50, 270, 150); ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 4; ctx.strokeRect(x, 50, 270, 150); ctx.beginPath(); ctx.moveTo(x + 135, 50); ctx.lineTo(x + 135, 200); ctx.stroke(); ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x + 118, 110, 8, 30); ctx.fillRect(x + 144, 110, 8, 30); }
    ctx.fillStyle = '#b07a45'; ctx.fillRect(0, gy - 112, W, 112); ctx.fillStyle = '#7a5230'; ctx.fillRect(0, gy - 126, W, 16);
    ctx.fillStyle = '#8a96ad'; ctx.fillRect(W * 0.52, gy - 168, 220, 44); for (const k of [0, 1]) { ctx.fillStyle = '#2c3347'; ctx.beginPath(); ctx.ellipse(W * 0.52 + 55 + k * 110, gy - 164, 34, 8, 0, 0, PI * 2); ctx.fill(); }
    drawIcon(ctx, 'pot', W * 0.52 + 55, gy - 196, 88);
    for (let x = 0; x < W; x += 80) for (let y = gy; y < H; y += 80) { ctx.fillStyle = ((x + y) / 80) % 2 ? '#efe7d8' : '#d3c9b6'; ctx.fillRect(x, y, 80, 80); }
  } else if (name === 'pitch') {
    grad(ctx, W, H, [[0, '#8fd3ff'], [1, '#f1fbff']]);
    ctx.fillStyle = '#2b3347'; ctx.fillRect(0, gy - 260, W, 190);
    for (let row = 0; row < 6; row++) for (let x = 6 + (row % 2) * 9; x < W; x += 18) { ctx.fillStyle = ['#ffc933', '#e5484d', '#4f7cf0', '#fff', '#35b36b', '#ff8a3d'][Math.floor(r() * 6)]; ctx.beginPath(); ctx.arc(x, gy - 246 + row * 28, 6.5, 0, PI * 2); ctx.fill(); }
    ctx.fillStyle = '#3fa14a'; ctx.fillRect(0, gy - 70, W, H - gy + 70);
    for (let x = 0; x < W; x += 180) { ctx.fillStyle = '#46ab50'; ctx.fillRect(x, gy - 70, 90, H - gy + 70); }
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, gy - 70); ctx.lineTo(W, gy - 70); ctx.stroke(); ctx.beginPath(); ctx.arc(W * 0.35, gy + 100, 70, 0, PI * 2); ctx.stroke();
    const gx = W - 190, gw = 150, gh = 150; ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.strokeRect(gx, gy - 70 - gh, gw, gh);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; for (let x = gx + 15; x < gx + gw; x += 15) { ctx.beginPath(); ctx.moveTo(x, gy - 70 - gh); ctx.lineTo(x, gy - 70); ctx.stroke(); } for (let y = gy - 70 - gh + 15; y < gy - 70; y += 15) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke(); }
  } else { // arena
    grad(ctx, W, H, [[0, '#120a24'], [1, '#41166e']]);
    for (let i = 0; i < 4; i++) { const cx = W * (0.15 + i * 0.23), sw = sin(t * 1.3 + i) * 90; const g = ctx.createLinearGradient(cx, 0, cx + sw, gy); g.addColorStop(0, i % 2 ? 'rgba(255,92,200,.45)' : 'rgba(87,215,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - 10, 0); ctx.lineTo(cx + 10, 0); ctx.lineTo(cx + sw + 120, gy); ctx.lineTo(cx + sw - 120, gy); ctx.fill(); }
    ctx.fillStyle = '#0c0618'; ctx.beginPath(); ctx.moveTo(0, gy - 20); for (let x = 0; x <= W; x += 22) ctx.lineTo(x, gy - 50 - abs(sin(x * 0.07 + t * 2)) * 16 - r() * 12); ctx.lineTo(W, gy - 20); ctx.fill();
    ctx.fillStyle = '#2b1a4a'; ctx.fillRect(0, gy - 20, W, H - gy + 20);
    ctx.strokeStyle = '#ff5cc8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    ctx.strokeStyle = '#57d7ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, gy + 40); ctx.lineTo(W, gy + 40); ctx.stroke();
  }
}
