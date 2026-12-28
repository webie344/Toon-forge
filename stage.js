import { MODELS } from './models.js';
/* Toonforge 2D stage: plays a script on a canvas. The same canvas is displayed AND recorded. */
import { FORMATS, drawEndCard, END_DURATION } from './formats.js';
import { SFX_AFTER } from './music.js';
import { CHARACTERS, ACTION_INFO, drawCharacter, drawBackground, GROUND, setGround, GRADIENT_BG_NAMES, setClock, drawExtra, HELD_NAMES } from './rig.js';
import { CAST_BY_ID } from './cast.js';
import { drawObject, OBJECTS, objectInfo } from './objects.js';
import { applyStyle, drawStick, needsWorldCanvas } from './styles.js';
const OBJ_CAT = new Map(OBJECTS.map((o) => [o.id, o.cat]));
import { prepareCards, drawCard } from './cards.js';
import { drawIcon } from './icons.js';
import { Fx } from './fx.js';
import { drawBoard, boardRect, boardItemCount } from './board.js';
import { interactions, OBJECT_ACTIONS } from './interact.js';
import { drawBreath, drawSpeed, drawSmash, drawAura } from './powers.js';
import { RIDES, clipPoints, drawDoor } from './vehicles.js';
import { SKIES } from './set3d.js';
import { SEAT_Z, HALF_LEN, HALF_W } from './world3d.js';
const VEH_YAW = 0.4, VZ = -80;
import { layoutHouse, drawHouse, normHouse } from './house.js';
import { planScene, framing, moveOffsets, handheld, Blur, Post, lookFor, normTransition, ease as cEase } from './cinema.js';

/* The drawings of small things were made about as big as a person. Bring them down to hand-sized next to the actors. */
const PROP_SIZE = { cookie: 0.3, gingerbread_cookie: 0.35, cupcake: 0.3, apple: 0.25, banana: 0.3, donut: 0.3, burger: 0.32, bread: 0.38, ice_cream: 0.38, lollipop: 0.45, juice_bottle: 0.38, popcorn: 0.4, watermelon: 0.38, pizza: 0.45, cake: 0.45,
  cookie_jar: 0.4, candle: 0.4, gem: 0.35, golden_key: 0.3, crown: 0.4, lightbulb: 0.45, camera: 0.4, hammer: 0.4, bone: 0.4, kettle: 0.4, pot: 0.5, frying_pan: 0.45, potion: 0.4, magic_wand: 0.4, crystal_ball: 0.5, magic_lamp: 0.45, spellbook: 0.5, money_bag: 0.5, football: 0.5, teddy_bear: 0.6, dragon_egg: 0.6, pumpkin: 0.6 };
const sizeOfProp = (id) => PROP_SIZE[id] || 1;

const STUNTS = new Set(['kick', 'punch', 'jumpkick', 'spinkick', 'uppercut', 'slash', 'stab', 'throw', 'block', 'dodge', 'backflip', 'charge', 'knockout', 'jump', 'fall', 'run', 'fly', 'dance', 'dribble', 'shoot', 'header', 'keeper', 'hoop', 'dunk', 'celebrate', 'bounce', 'sprint']);
const SPORTS = new Set(['dribble', 'shoot', 'header', 'keeper', 'hoop', 'dunk', 'celebrate', 'bounce', 'sprint']);
for (const a of ['firebreath', 'hover', 'skyfly', 'land', 'superspeed', 'smash', 'lift']) STUNTS.add(a);
const POWER_COLOR = ['#ffd23f', '#35e0ff', '#ff7ac8', '#7cff6b'];
const isStunt = (b) => !!(b.stunt || b.move || b.enter || b.drive || b.exit || STUNTS.has(b.action));

const { abs, min, max } = Math;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const ANIMATED_BG = new Set(['snow', 'arena', ...GRADIENT_BG_NAMES]);
export const CHAR_SCALE = 1.4;
const HAT2D = new Set(['straw', 'cap', 'hardhat', 'chef', 'graduation', 'crown']);
const ramp = (k) => { k = clamp(k, 0, 1); return 0.45 * k + 0.55 * ease(k); };
const NEAR_CATS = new Set(['vehicle', 'indoor', 'fun', 'food', 'magic', 'toy', 'kitchen', 'tools']);
const PROP_X = { off_left: -0.35, far_left: 0.07, left: 0.2, center: 0.5, right: 0.8, far_right: 0.93, off_right: 1.35 };

export class Stage {
  /** @param {HTMLCanvasElement} canvas  @param {{getLevel?:()=>number}} hooks */
  constructor(canvas, hooks = {}) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.light = /Android|iPhone|iPad/i.test(navigator.userAgent);
    // an older phone: few processor cores or little memory
    this.weak = this.light && ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4);
    globalThis.__TF_LOW = this.weak;
    this.W = canvas.width; this.H = canvas.height;
    this.getLevel = hooks.getLevel || (() => 0);
    this.c3 = hooks.cast3d || null; this.style = 'puppet'; this.scriptStyle = 'puppet'; this.orbit = 0; this._dt = 0.016; this.extras = []; this._shk = [0, 0]; this._cam = { cx: this.W / 2, cy: this.H / 2, z: 1 };
    this.sfx = hooks.sfx || (() => {});
    this.presenter = false; this.cards = []; this.cardsShown = 0; this.charScale = CHAR_SCALE; this.beatSeq = 0;
    this.fmt = FORMATS.youtube; this.endCfg = null;
    this.groundY = this.H * GROUND + 36;
    this.actors = new Map();
    this.images = new Map();
    this.bgCache = new Map();
    this.scene = null; this.board = null; this.boardRect = null;
    this.shown = 0; this.shownTarget = 0; this.boardIn = 0;
    this.range = [140, this.W - 140];
    this.cam = { z: 1, cx: this.W / 2, cy: this.H / 2, roll: 0 }; this.camT = { ...this.cam };
    this.overlay = { line: null, title: '', titleT: 0, titleDur: 2.2, caption: '', captionT: 0, fade: 0, fadeTarget: 0, wipe: null };
    this.level = 0; this.time = 0; this.last = 0; this.shake = 0;
    this.fx = new Fx();
    this.rides = new Map(); this.props = []; this.houseGeo = null;
    this.cine = { on: true, look: 'auto', bars: false, amt: 1 }; this.blurTool = new Blur(); this.postTool = new Post(); this.plan = null; this.shot = null; this.mv = null; this.lookId = 'natural'; this.fgId = null; this.follow = null;
    this.dof = 0; this.dofT = 0; this.hand = 0; this.handT = 0; this.camRate = 3; this.view = { ...this.cam }; this.barPx = 0; this._layers = {};
    this.active = false; this.aborted = false; this._cancels = new Set();
    this.loop = this.loop.bind(this);
    this.scene = { background: 'aurora', layout: 'presenter', camera: 'wide', beats: [], cards: [] };
    this.frame(0);
  }

  /* ----- output format (YouTube 16:9, TikTok / Shorts / Reels 9:16, Facebook 4:5) ----- */
  setFormat(fmt) {
    fmt = fmt || FORMATS.youtube;
    if (this.fmt === fmt && this.canvas.width === fmt.w && this.canvas.height === fmt.h) return;
    this.fmt = fmt; this.canvas.width = fmt.w; this.canvas.height = fmt.h; this.W = fmt.w; this.H = fmt.h;
    setGround(fmt.ground); this.groundY = this.H * fmt.ground + 36; this.bgCache.clear(); this.wc = null; this._svg = null;
    this.cam = { z: 1, cx: this.W / 2, cy: this.H / 2, roll: 0 }; this.camT = { ...this.cam }; this.c3?.resize?.(fmt.w, fmt.h);
    this.range = [this.W < 900 ? 120 : 140, this.W - (this.W < 900 ? 120 : 140)];
    for (const a of this.actors.values()) a.y = this.groundY;
    this.setupScene(this.scene);
  }

  /** lighter drawing while recording, so a phone does not drop frames into the video */
  setLight(on) {
    this.light = !!on || /Android|iPhone|iPad/i.test(navigator.userAgent);
    const r = this.c3?.renderer;
    this.ratio = this.weak ? 0.6 : on ? 0.75 : 1; this.slow = 0; this.avg = 33;
    if (r?.setPixelRatio) { r.setPixelRatio(this.ratio); this.c3.resize(this.W, this.H); }
  }

  /* ----- setup ----- */
  setImages(map) { this.images = map; }
  set3D(c3) { this.c3 = c3; }
  here() { return [...this.actors.values()].filter((a) => a.present); }

  /** cast: [{id, hat?, held?}] */
  setCast(cast) {
    this.actors.clear();
    cast.forEach((c) => {
      const ch = CHARACTERS.find((k) => k.id === c.id); if (!ch) return;
      this.actors.set(c.id, { id: c.id, ch, present: true, x: 0, y: this.groundY, flip: false, action: 'idle', t0: 0, hat: c.hat || null, held: c.held || null, held0: c.held || null, move: null, speaking: false, emotion: null });
    });
    this.setupScene(this.scene);
  }

  setupScene(sc) {
    this._beatNo = 0; this._closeRun = 0;
    const W = this.W;
    this.scene = sc; this.board = sc.board || null; this.sceneT0 = this.time || 0;
    this.presenter = sc.layout === 'presenter';
    this.cards = (sc.cards || []).map((c) => ({ ...c, shownAt: null, clearAt: null, focus: 0 })); this.cardsShown = 0;
    if (this.presenter) prepareCards(this.ctx, this.cards, W, this.H);
    this.shown = 0; this.shownTarget = 0; this.boardIn = 0;
    let lo = W < 900 ? 125 : 150, hi = W - lo;
    if (this.board) {
      const r = boardRect(this.board, W, this.H); this.boardRect = r;
      if (r.x > W / 2) { hi = r.x - 90; lo = 110; } else { lo = r.x + r.w + 90; hi = W - 110; }
    } else this.boardRect = null;
    const want = Array.isArray(sc.cast) ? sc.cast.filter((id) => this.actors.has(id)) : [];
    for (const a of this.actors.values()) a.present = !want.length || want.includes(a.id);
    const list = this.here(), n = list.length;
    const cs = this.fmt.cs; this.charScale = CHAR_SCALE * cs;
    if (this.presenter) {
      const sides = new Set(this.cards.map((c) => c.side)), cx = sides.size === 1 ? (sides.has('left') ? W * 0.58 : W * 0.42) : W / 2;
      this.charScale = (n === 1 ? 1.9 : n === 2 ? 1.75 : n === 3 ? 1.45 : 1.25) * cs;
      const half = n === 1 ? 0 : n === 2 ? 150 : 215; lo = cx - half; hi = cx + half;
    }
    this.range = [lo, hi];
    const boardLeft = this.boardRect && this.boardRect.x < W / 2;
    const fr = this.presenter ? (n === 1 ? [0.5] : Array.from({ length: n }, (_, i) => i / (n - 1))) : n === 1 ? [this.board ? (boardLeft ? 0.22 : 0.78) : 0.5] : n === 2 ? (this.board ? [0.04, 0.96] : [0.25, 0.75]) : Array.from({ length: n }, (_, i) => 0.1 + (0.8 * i) / (n - 1));
    const DZ = [0, -0.2, 0.12, -0.32, 0.22, -0.1, 0.05, -0.25];
    list.forEach((a, i) => { a.z = a.zb = this.presenter || n < 3 ? 0 : DZ[i % DZ.length]; a.x = lo + (hi - lo) * (fr[i] ?? 0.5); a.y = this.groundY; a.move = null; a.speaking = false; a.held = a.held0; this.setAction(a, sc.background === 'nightclub' ? 'dance' : 'idle'); });
    this.houseGeo = null; this._lf = null; this._focusIds = null; this._zs = new Map();
    for (const a of this.actors.values()) { a.floor = 0; a.fy = 0; a.stair = null; a.air = false; a.smashed = null; }
    const hz = !this.presenter && !this.board ? normHouse(sc.house) : null;
    if (hz) {
      const geo = this.houseGeo = layoutHouse(hz, W, this.H, this.groundY);
      this.range = [W * 0.06, geo.x1 - 40];
      list.forEach((a, i) => { a.z = a.zb = 0; a.x = geo.x0 + 70 + (geo.x1 - geo.x0 - 140) * (fr[i] ?? 0.5); a.y = this.groundY; });
    }
    this.overlay.wipe = this.overlay.wipe && this.overlay.wipe.t < this.overlay.wipe.dur ? this.overlay.wipe : null;
    list.forEach((a) => { const o = this.nearestOther(a); a.flip = this.presenter ? false : o ? o.x < a.x : !!boardLeft; a.gaze = this.presenter ? 0 : null; a.aim = 0; });
    this.style = sc.style || this.scriptStyle || 'puppet';
    this.setupRides(sc);
    this.setupLiving(sc);
    this.extras = [];
    if (!this.presenter && Array.isArray(sc.extras)) {
      const ex = sc.extras.filter((e) => CHARACTERS.some((k) => k.id === e.id)).slice(0, 14);
      ex.forEach((e, i) => {
        const side = i % 2 ? 1 : -1, row = Math.floor(i / 6), fx2 = clamp(0.5 + side * (0.14 + (Math.floor(i / 2) % 3) * 0.13 + row * 0.055 + 0.04 * ((i * 7) % 3)), 0.04, 0.96);
        this.extras.push({ id: e.id, ch: CHARACTERS.find((k) => k.id === e.id), x: W * fx2, y: this.groundY - 18 - row * 8, z: -0.55 - 0.12 * (i % 3) - row * 0.4, flip: fx2 > 0.5 ? true : false, action: sc.background === 'nightclub' ? 'dance' : e.action === 'cheer' ? 'cheer' : 'idle', t0: -i * 0.37, slot: 'x' + i });
      });
    }
    this.overlay.line = null; this.fx.clear();
    this.plan = this.cine.on && !this.presenter && !this.board ? planScene(sc) : null;
    this.lookId = this.cine.look && this.cine.look !== 'auto' ? this.cine.look : lookFor(sc, 'natural');
    this.mv = null; this.fgId = null; this.follow = null; this.dofT = this.dof = 0; this.handT = this.hand = 0; this.camRate = 3;
    for (const a of this.actors.values()) { a.focus = a.focusT = 1; }
    this.setShot('wide', null, true);
  }

  /** letterbox + film look settings from the UI: {on, look, bars, amt} */
  setCinema(o = {}) {
    Object.assign(this.cine, o);
    this.barPx = this.cine.on && this.cine.bars && this.W > this.H * 1.2 ? Math.round((this.H - this.W / 2.39) / 2) : 0;
    this.lookId = this.cine.look && this.cine.look !== 'auto' ? this.cine.look : lookFor(this.scene, 'natural');
    if (this.scene) this.plan = this.cine.on && !this.presenter && !this.board ? planScene(this.scene) : null;
  }

  heldOf(a) { return a.held === 'none' ? null : a.held || CAST_BY_ID.get(a.id)?.held || null; }
  setAction(a, action) { a.action = action; a.t0 = this.time; a.motion = null; }
  nearestOther(a) {
    let best = null, d = Infinity;
    for (const o of this.here()) { if (o === a) continue; const dd = abs(o.x - a.x); if (dd < d) { d = dd; best = o; } }
    return best;
  }

  /* ----- camera ----- */
  setShot(kind, a, snap = false) {
    const { W, H } = this, xs = this.here().map((x) => x.x);
    let z = 1, cx = W / 2, cy = H / 2;
    if (this.presenter) {
      const px = xs.length ? xs.reduce((s2, v) => s2 + v, 0) / xs.length : W / 2;
      if (kind === 'medium') { z = 1.14; cx = px; cy = H * 0.53; } else if (kind === 'close' && a) { z = 1.4; cx = a.x; cy = this.groundY - 215; }
    } else if (kind === 'medium') { z = 1.3; cx = this.board || !xs.length ? W / 2 : xs.reduce((s, v) => s + v, 0) / xs.length; }
    else if (kind === 'close' && a) { z = 1.75; cx = a.x; cy = this.groundY - 112 * this.charScale; }
    else if (kind === 'talk' && a) { z = 1.45; cx = xs.length > 1 ? (xs.reduce((s, v) => s + v, 0) / xs.length) * 0.42 + a.x * 0.58 : a.x; cy = this.groundY - 98 * this.charScale; }
    else if (kind === 'punch' && a) { z = 2.15; cx = a.x; cy = this.groundY - 150 * this.charScale; }
    this.camT = { z, cx, cy };
    if (snap) this.cam = { ...this.camT };
    if (kind === 'punch') { this.cam = { z: z * 1.22, cx, cy }; this.shake = 1; }                // crash zoom: slam in, settle back
  }

  /** one character's height on screen (px) */
  hcOf(a, q) { return (a.hc || 1.96 * 112 * this.charScale * 0.95) * (q ? q.s : 1); }
  estimate(beat) { const w = (beat.line || '').split(/\s+/).filter(Boolean).length; return Math.max(1.6, w * 0.36 + 0.7); }

  /** turn a planned shot (size / angle / move / focus) into camera targets, focus targets and depth of field */
  applyPlan(p, beat, a) {
    const { W, H } = this, here = this.here(), spk = this.actors.get(p.speaker) || a, lis = p.listener ? this.actors.get(p.listener) : null; this._focusIds = [spk?.id, lis?.id];
    const pos = (x) => { const q = this.proj(x.x, x.z || 0); return { x: q.x, y: q.y - (x.fy || 0), hc: this.hcOf(x, q) * (CAST_BY_ID.get(x.id)?.look?.beast ? 0.78 : 1) }; };   // animals carry their heads lower
    let size = p.size, subj = [pos(spk)], look = spk.flip ? -1 : 1, fr;
    if ((CAST_BY_ID.get(spk.id)?.look.size || 1) > 1.6 && ['close', 'ecu', 'mcu', 'medium', 'ots'].includes(size)) size = 'full';
    if (size === 'ots' && lis && lis !== spk) {
      fr = framing('mcu', subj, W, H, this.groundY, 0); fr.z *= 0.88;
      const side = lis.x < spk.x ? -1 : 1; fr.cx = subj[0].x + side * 0.2 * (W / fr.z); this.otsSide = side; this.fgId = lis.id;
    } else {
      this.fgId = null;
      if ((size === 'two' || (size === 'full' && p.focus !== 'speaker')) && lis && lis !== spk) subj = [pos(spk), pos(lis)];
      else if (size === 'wide' || size === 'establishing') subj = here.map(pos);
      fr = framing(size === 'ots' ? 'mcu' : size, subj, W, H, this.groundY, look);
    }
    const Hv = H / fr.z; let roll = 0;
    if (p.angle === 'low') { fr.cy += 0.05 * Hv; fr.z *= 1.04; } else if (p.angle === 'high') { fr.cy -= 0.05 * Hv; fr.z *= 0.97; } else if (p.angle === 'dutch') roll = (spk.flip ? -1 : 1) * 0.085;
    if (p.move === 'handheld' && roll === 0) roll = 0;
    const snap = p.cut === 'hard';
    this.camT = { z: fr.z, cx: fr.cx, cy: fr.cy, roll };
    this.camRate = snap ? 6 : p.move === 'track' ? 2.4 : 1.7;
    if (snap) { this.cam = { ...this.camT }; }
    // movement on top of the framing
    const dur = Math.max(2.2, beat.line ? this.estimate(beat) + 0.6 : 2.6);
    const mt = p.move === 'track' || p.move === 'handheld' ? 'static' : p.move;
    this.mv = mt && mt !== 'static' ? { type: mt, t0: this.time, dur, amt: size === 'wide' || size === 'establishing' ? 1.15 : 1, dir: spk.flip ? -1 : 1 } : null;
    this.follow = p.move === 'track' ? spk.id : null; this.handT = p.move === 'handheld' ? 1 : 0;
    // who is in focus
    const set = new Set(p.focus === 'all' ? here.map((x) => x.id) : p.focus === 'both' ? [spk.id, lis && lis.id] : p.focus === 'listener' && lis ? [lis.id] : [spk.id]);
    for (const x of here) { x.focusT = set.has(x.id) ? 1 : (size === 'ots' && x === lis ? 0 : 0.18); if (snap) x.focus = x.focusT; }
    // background blur follows the lens: tight shots have a shallow depth of field
    const dofBy = { establishing: 0, wide: 0, full: 1.2, two: 3, medium: 4.5, mcu: 7, close: 9, ecu: 11, ots: 8 };
    this.dofT = (dofBy[size] ?? 0) * (this.fmt.w / 1280) * (p.dof ?? 1); if (snap) this.dof = this.dofT;
    this.shot = { ...p, size };
  }

  /** the director: picks a camera shot for the beat when the script didn't ask for one (hard cuts to close-ups on shouts, reactions and questions) */
  directShot(beat, a, bi = -1) {
    const p = this.plan && bi >= 0 ? this.plan[bi] : null;
    if (p) {
      this._beatNo = (this._beatNo || 0) + 1;
      if (!beat.camera && isStunt(beat)) {   // something is happening: stand back far enough to see it
        this._hook = false;
        const big = (beat.move || beat.enter || beat.drive || beat.exit) || SPORTS.has(beat.action);
        this.applyPlan({ ...p, size: big ? 'wide' : 'full', angle: 'eye', move: 'push_in', focus: big ? 'all' : 'both', cut: 'hard', ots: false }, beat, a); return;
      }
      if (this._hook) { this._hook = false; this.applyPlan({ ...p, size: 'close', angle: 'low', move: 'push_in', focus: 'speaker', speaker: a.id, cut: 'hard', ots: false }, beat, a); this.later(1.0, () => this.recut(a, 3)); }   // open on a face, then show the world
      else this.applyPlan(p, beat, a);
      return;
    }
    let kind = beat.camera, snap = kind === 'close' || kind === 'punch';
    if (!kind) {
      const solo = this.presenter || this.board;
      if (solo) kind = this.scene.camera;
      else {
        const first = (this._beatNo || 0) === 0, txt = beat.line || '';
        const strong = /[!?]\s*$/.test(txt) || ['surprised', 'angry', 'sad', 'excited', 'worried'].includes(beat.emotion) || ['hit', 'fall', 'surprised', 'angry', 'sad', 'laugh'].includes(beat.action);
        if (first) kind = this.scene.camera || 'wide';
        else if (strong && (this._closeRun || 0) < 2) { kind = 'close'; snap = true; }
        else kind = txt ? 'talk' : (this.scene.camera || 'wide');
      }
    }
    this._closeRun = kind === 'close' || kind === 'punch' ? (this._closeRun || 0) + 1 : 0; this._beatNo = (this._beatNo || 0) + 1;
    this.setShot(kind, a, snap);
  }

  /** a fresh angle on the same actor, so the picture never sits still for more than a few seconds */
  recut(a, pick) {
    if (this.aborted || this.presenter || this.board || !a.present) return;
    const looks = [{ size: 'close', angle: 'low', move: 'push_in' }, { size: 'full', angle: 'high', move: 'pan_left' }, { size: 'medium', angle: 'eye', move: 'push_in' }, { size: 'wide', angle: 'high', move: 'crane_down' }, { size: 'mcu', angle: 'dutch', move: 'pull_out' }, { size: 'full', angle: 'low', move: 'pan_right' }];
    let i = pick ?? (this._cut = (this._cut || 0) + 1) % looks.length;
    if (looks[i].size === this.shot?.size) i = (i + 1) % looks.length;
    this.applyPlan({ ...looks[i], speaker: a.id, listener: null, focus: looks[i].size === 'wide' ? 'all' : 'speaker', cut: 'hard', ots: false }, { line: '' }, a);
  }

  /** sound effects for a beat: the script's own "sfx" (punchlines land after the line) plus small automatic ones for jumps, hits and falls */
  beatSfx(beat, a, speech) {
    if (beat.reaction) this.later(0.36, () => this.sfx('oof'));
    if (beat.action === 'fall' || beat.action === 'hit') this.later(0.2, () => this.sfx('oof'));
    if (a.move) for (let s = 0.15; s < a.move.dur; s += 0.28) this.later(s, () => this.sfx('step'));
    if (beat.sfx) this.later(beat.line && SFX_AFTER.has(beat.sfx) ? speech + 0.14 : 0.08, () => this.sfx(beat.sfx));
    else if (beat.action === 'jump') this.later(0.12, () => this.sfx('boing'));
    else if (['punch', 'uppercut', 'spinkick', 'kick'].includes(beat.action)) { this.later(0.12, () => this.sfx('whoosh')); this.later(0.36, () => this.sfx('punch')); }
    else if (beat.action === 'jumpkick') { this.sfx('boing'); this.later(0.5, () => this.sfx('punch')); }
    else if (['slash', 'stab', 'throw', 'dodge', 'backflip'].includes(beat.action)) this.later(0.22, () => this.sfx('whoosh'));
    else if (beat.action === 'block') this.later(0.1, () => this.sfx('thud'));
    else if (beat.action === 'powerup') this.later(0.05, () => this.sfx('drumroll'));
    else if (beat.action === 'knockout') this.later(0.25, () => this.sfx('thud'));
    else if (beat.action === 'fall') this.later(0.1, () => this.sfx('slide'));
    else if (beat.action === 'hit') this.later(0.1, () => this.sfx('bonk'));
  }

  /* ----- frame loop ----- */
  setActive(on) {
    if (on && !this.active) { this.active = true; this.last = performance.now(); requestAnimationFrame(this.loop); }
    else if (!on) this.active = false;
  }
  /** if frames keep arriving late, draw the 3D a little softer until the phone keeps up */
  govern(gap) {
    if (!this.light || gap > 1000) return;
    this.avg = (this.avg ?? 33) * 0.9 + gap * 0.1; this.slow = this.avg > 52 ? (this.slow || 0) + 1 : 0;
    const r = this.c3?.renderer;
    if (this.slow > 12 && r?.setPixelRatio && (this.ratio || 1) > 0.45) { this.ratio = Math.max(0.45, (this.ratio || 0.75) - 0.12); r.setPixelRatio(this.ratio); this.c3.resize(this.W, this.H); this.slow = 0; }
  }
  /** change scene while the recorder waits, so building the new picture is not seen as a freeze */
  swap(sc) {
    if (!this.hold) return this.setupScene(sc);
    this.hold(true);
    try { this.setupScene(sc); this.frame(0.016); } finally { this.hold(false); }
  }
  loop(now) {
    if (!this.active) return;
    requestAnimationFrame(this.loop);
    if (this.light && now - this.last < 30) return;          // recording on a phone: a steady 30 frames a second
    const gap = now - this.last, dt = Math.min(gap / 1000, 0.25); this.last = now;   // a slow phone skips ahead, so the picture stays with the voice
    this.frame(dt);
    this.govern(gap);
  }
  frame(dt) {
    try { this.update(dt); } catch (e) { this.frameError(e); }
    try { this.draw(); } catch (e) { this.frameError(e); this.ctx = this.canvas.getContext('2d'); this.ctx.reset?.(); }   // draw() may have left ctx on an off-screen canvas
  }
  frameError(e) { if (this.lastFrameError !== e.message) { this.lastFrameError = e.message; console.error('Toonforge frame error:', e); } }

  update(dt) {
    this.time += dt; this._dt = dt; setClock(this.time * 1000);
    this.orbit = this.presenter ? 0 : Math.sin(this.time * 0.33) * 0.85;
    this.updateRides(dt);
    this.updateHouse(dt);
    for (const a of this.actors.values()) {
      if (a.move) {
        a.move.t += dt; const k = clamp(a.move.t / a.move.dur, 0, 1);
        a.x = a.move.from + (a.move.to - a.move.from) * ramp(k); if (k >= 1) { a.move = null; if (ACTION_INFO[a.action]?.move) this.setAction(a, a.speaking ? 'talk' : 'idle'); }
      }
      const info = ACTION_INFO[a.action] || {};
      if (info.dur && !info.hold && this.time - a.t0 > info.dur + 0.05) this.setAction(a, 'idle');
    }
    this.avoidOverlap(dt);
    this.updatePowers(dt);
    this.updateLiving(dt);
    for (const a of this.actors.values()) if (a.pushing) this.placeProp(a.pushing.p, a.x + a.pushing.off);
    if (this.speaker && !this.presenter) for (const o of this.actors.values()) if (o.present && o !== this.speaker && !o.move && (o.action === 'idle' || o.emotion === 'listen')) { const dxs = this.speaker.x - o.x; if (Math.abs(dxs) > 28) o.flip = dxs < 0; }
    this.level += (this.getLevel() - this.level) * 0.55;
    this.shake = max(0, this.shake - dt * 2.6);
    this.shown += clamp(this.shownTarget - this.shown, -dt * 3, dt * 3);
    if (this.board) this.boardIn = min(1, this.boardIn + dt * 2.2);
    if (this.cards.length) { let last = -1; this.cards.forEach((c, i) => { if (c.shownAt != null && c.clearAt == null) last = i; }); this.cards.forEach((c, i) => { c.focus += ((i === last ? 1 : 0) - c.focus) * Math.min(1, dt * 6); }); }
    if (this.overlay.trans) { this.overlay.trans.t += dt; if (this.overlay.trans.t > this.overlay.trans.dur) this.overlay.trans = null; }
    if (this.overlay.wipe) { this.overlay.wipe.t += dt; if (this.overlay.wipe.t > this.overlay.wipe.dur) this.overlay.wipe = null; }
    // follow a walker with a little lead room
    if (this.follow) { const f = this.actors.get(this.follow); if (f && f.present) { const q = this.proj(f.x, f.z || 0), Wv = this.W / this.camT.z; this.camT.cx = q.x + (f.flip ? -1 : 1) * 0.12 * Wv * (f.move ? 1 : 0.4); } }
    const k = 1 - Math.exp(-dt * this.camRate), c = this.cam, t = this.camT;
    c.z += (t.z - c.z) * k; c.cx += (t.cx - c.cx) * k; c.cy += (t.cy - c.cy) * k; c.roll += ((t.roll || 0) - (c.roll || 0)) * k;
    this.hand += (this.handT - this.hand) * Math.min(1, dt * 3); this.dof += (this.dofT - this.dof) * Math.min(1, dt * 3.2);
    const mo = moveOffsets(this.mv, this.time, this.W, this.H, c.z), hh = handheld(this.time, this.cine.on ? this.hand + 0.1 : 0);
    this.view = { z: c.z * mo.zm, cx: c.cx + mo.dx + hh[0], cy: c.cy + mo.dy + hh[1], roll: (c.roll || 0) + mo.roll + hh[2], bgz: mo.bgz };
    for (const a of this.actors.values()) if (a.focusT != null) a.focus += (a.focusT - (a.focus ?? 1)) * Math.min(1, dt * 7);
    const o = this.overlay;
    o.titleT = max(0, o.titleT - dt); o.captionT = max(0, o.captionT - dt);
    o.fade += clamp(o.fadeTarget - o.fade, -dt * 3.5, dt * 3.5);
  }

  /** flying heroes rise and settle, smashes hit the ground, and big places rumble */
  updatePowers(dt) {
    for (const a of this.actors.values()) {
      if (!a.ride && !a.stair && !this.houseGeo) {
        const want = a.air ? (this.H > this.W ? 0.2 : 0.3) * this.H * (a.action === 'skyfly' ? 1.1 : 1) : 0;
        a.fy = (a.fy || 0) + (want - (a.fy || 0)) * Math.min(1, dt * 3.4); if (a.fy < 1) a.fy = 0;
      }
      if (a.action === 'smash' && a.smashed !== a.t0 && this.time - a.t0 >= 0.45) { a.smashed = a.t0; a.smashAt = this.time; this.shake = 1.6; this.sfx('boom'); }
    }
    const bg = this.scene?.background, t = this.time - (this.sceneT0 || 0);
    if ((bg === 'planecabin' || bg === 'runway') && this.active && t > 0.15 && this.jetFor !== this.scene) { this.jetFor = this.scene; this.sfx('jet'); }
    if (bg === 'volcano') { const u = (t + 1.2) % 7; if (u < dt * 1.5) this.sfx('boom'); if (u < 3) this.shake = Math.max(this.shake, 0.32 * (1 - u / 3)); }
    else if (bg === 'planecabin' || bg === 'runway') { const f = this.scene.flight; if (f === 'takeoff' && t < 3.2) this.shake = Math.max(this.shake, 0.16); if (f === 'land' && t > 4 && t < 4.4 && bg === 'planecabin') this.shake = Math.max(this.shake, 0.7); }
  }

  /** flames, speed streaks, shockwaves and flying glow, drawn where the 3D heads ended up */
  drawPowers(ctx, heads, P) {
    for (const a of this.actors.values()) {
      if (!a.present || a.ride) continue;
      const q = P(a), h = this.hcOf(a, q), dir = a.flip ? -1 : 1, col = POWER_COLOR[a.id.length % 4], t = this.time - a.t0;
      if (a.air && (a.fy || 0) > 20) drawAura(ctx, q.x, q.y - h * 0.1, h, this.time, col);
      if (a.move && (a.action === 'superspeed' || a.action === 'skyfly')) drawSpeed(ctx, q.x, q.y, h, a.move.to > a.move.from ? 1 : -1, this.time, col);
      if (a.smashAt != null) drawSmash(ctx, q.x + dir * h * 0.25, q.y + 4, h, this.time - a.smashAt);
      if (a.action === 'firebreath' && t > 0.45) {
        const hd = heads.find((k) => k.id === a.id && !k.slot); if (!hd) continue;
        const tg = a.aimAt && this.actors.get(a.aimAt), r = hd.r || h * 0.13, mx = hd.x + dir * r * 1.05, my = hd.y + r * 0.35;
        let tx = mx + dir * Math.max(h * 1.5, this.W * 0.36), ty = my + r * 0.6;
        if (tg && tg.present && (tg.x - a.x) * dir > 0) { const tq = P(tg); tx = tq.x - dir * r; ty = tq.y - this.hcOf(tg, tq) * 0.55; }
        drawBreath(ctx, mx, my, tx, ty, t - 0.45, r, /ice|frost/.test(a.id));
      }
    }
  }

  /* ----- drawing ----- */
  rollTf(ctx, v = this.view) {
    const r = v.roll || 0; if (!r) return;
    const k = 1 + Math.abs(Math.sin(r)) * (this.W / this.H + this.H / this.W) + Math.abs(r) * 0.04;
    ctx.translate(this.W / 2, this.H / 2); ctx.rotate(r); ctx.scale(k, k); ctx.translate(-this.W / 2, -this.H / 2);
  }
  camTf(ctx, v, shk = true) {
    const { W, H } = this, z = v.z;
    const cx = clamp(v.cx, W / (2 * z), W - W / (2 * z)), cy = clamp(v.cy, H / (2 * z), H - H / (2 * z));
    ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy);
    if (shk) ctx.translate(this._shk[0], this._shk[1]);
    return { cx, cy, z };
  }

  draw() {
    const main = this.ctx, filt = needsWorldCanvas(this.style);
    if (filt) { this.wc ||= document.createElement('canvas'); this.wc.width = this.W; this.wc.height = this.H; this.ctx = this.wc.getContext('2d'); }
    const { ctx, W, H } = this, v = this.view || { ...this.cam, bgz: 1 };
    this._shk = [0, 0];
    if (this.shake > 0.01) this._shk = [(Math.random() - 0.5) * this.shake * 16, (Math.random() - 0.5) * this.shake * 12];
    ctx.save(); this.rollTf(ctx, v);
    this.drawWorld(v);
    ctx.restore();
    if (filt) { this.ctx = main; main.clearRect(0, 0, W, H); applyStyle(main, this.wc, W, H, this.style, this.time); }
    if (this.cine.on && !this.presenter && !this.light) this.postTool.apply(main, W, H, this.lookId, this.time, this.cine.amt, this.barPx);
    const free = this.boardRect ? (this.boardRect.x > W / 2 ? [0, this.boardRect.x - 30] : [this.boardRect.x + this.boardRect.w + 30, W]) : [0, W];
    if (this.presenter) {
      this.cards.forEach((c) => {
        if (c.shownAt == null) return;
        const out = c.clearAt != null ? clamp((this.time - c.clearAt) / 0.35, 0, 1) : 0;
        if (this.time < (c.clearAt ?? 1e9) || out < 1) drawCard(main, c, (this.time - c.shownAt) / 0.6, out, c.focus, this.time, this.images);
      });
      this.fx.draw(main, W, H, this.time, this.range ? (this.range[0] + this.range[1]) / 2 : W / 2, 540, { y: 98, k: 0.75 });
    } else this.fx.draw(main, W, H, this.time, (free[0] + free[1]) / 2, free[1] - free[0] - 40);
    this.remember();
    this.drawMotes();
    this.drawOverlay();
  }

  /** small copies of recent frames, so a rewind really plays the video backwards */
  remember() {
    if (!this.keepHistory || this.time - (this._kept || 0) < 0.14) return; this._kept = this.time;
    const c = document.createElement('canvas'); c.width = this.W >> 1; c.height = this.H >> 1; c.getContext('2d').drawImage(this.ctx.canvas, 0, 0, c.width, c.height);
    this.history.push(c); if (this.history.length > 90) this.history.shift();
  }
  /** bright flecks drifting through the air */
  drawMotes() {
    if (this.presenter || this.weak) return; const { ctx, W, H } = this, t = this.time;
    ctx.save(); ctx.fillStyle = '#fff3b0';
    for (let i = 0; i < 46; i++) {
      const x = (((i * 0.618 + Math.sin(t * 0.3 + i) * 0.02 + t * 0.012) % 1) * W), y = (((i * 0.377 + t * (0.025 + (i % 5) * 0.008)) % 1) * H), r = 1.5 + (i % 4);
      ctx.globalAlpha = 0.25 + 0.3 * Math.abs(Math.sin(t * 2 + i)); ctx.save(); ctx.translate(x, y); ctx.rotate(t + i); ctx.fillRect(-r * 2.2, -r / 3, r * 4.4, r * 0.7); ctx.restore();
    }
    ctx.restore();
  }

  background(name) {
    if (ANIMATED_BG.has(name)) { drawBackground(this.ctx, name, this.W, this.H, this.time); return; }
    let c = this.bgCache.get(name);
    if (!c) { c = document.createElement('canvas'); c.width = this.W; c.height = this.H; drawBackground(c.getContext('2d'), name, this.W, this.H, 0); this.bgCache.set(name, c); }
    this.ctx.drawImage(c, 0, 0);
  }

  svgImg(svg) {
    this._svg ||= new Map(); let e = this._svg.get(svg);
    if (!e) { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); e = { im }; this._svg.set(svg, e); if (this._svg.size > 40) this._svg.delete(this._svg.keys().next().value); }
    return e.im.complete && e.im.naturalWidth ? e.im : null;
  }

  drawSprite(p) {
    const { ctx, W, H } = this, im = this.svgImg(p.svg); if (!im) return;
    if (p._t0 == null || p._scene !== this.scene) { p._t0 = this.time; p._scene = this.scene; }
    const k = p.to ? ramp((this.time - p._t0 - p.delay) / p.dur) : 1, fx = p.x + ((p.to?.x ?? p.x) - p.x) * k, fy = p.y + ((p.to?.y ?? p.y) - p.y) * k;
    const w = p.w * W, h = w * im.naturalHeight / im.naturalWidth, q = this.proj(fx * W, p.depth), bob = p.bob ? Math.sin(this.time * 7 + p.x * 9) * p.bob : 0;
    ctx.save(); ctx.translate(q.x, fy * H + bob); if (p.spin) ctx.rotate((this.time - p._t0) * p.spin * Math.PI / 180); if (p.flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, p.spin ? -h / 2 : -h, w, h); ctx.restore();
  }

  layer(name) {
    const L = this._layers; let c = L[name];
    if (!c || c.width !== this.W || c.height !== this.H) { c = document.createElement('canvas'); c.width = this.W; c.height = this.H; L[name] = c; }
    const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.W, this.H); return c;
  }

  sky(name) {
    const { ctx, W, H } = this, c = SKIES[name] || ['#2b2540', '#5a5078'], g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  drawBackdrop(v) {
    const { ctx, W, H } = this, sc = this.scene, bg = sc?.background || 'studio';
    const img = this.images.get(bg);
    if (this.c3?.renderSet && !this.presenter && !sc?.art && !img && this.style === 'puppet') {
      // the ground must use exactly the same camera as the people and props standing on it (same zoom, limits and shake),
      // otherwise it slides underneath them and they seem to fall from the sky
      const z = v.z, sk = this._shk || [0, 0];
      const cx = clamp(v.cx, W / (2 * z), W - W / (2 * z)) - sk[0], cy = clamp(v.cy, H / (2 * z), H - H / (2 * z)) - sk[1];
      ctx.save(); this.sky(bg);
      const ok = this.c3.renderSet(bg, { cx, cy, z }, this.groundY, this.orbit * 40, { t: this.time - (this.sceneT0 || 0), flight: sc?.flight || 'fly', scroll: this.scroll || 0 });
      if (ok) {
        ctx.drawImage(this.c3.canvas, 0, 0, W, H);
        const wash = ctx.createLinearGradient(0, 0, 0, H);
        wash.addColorStop(0, '#3d5a9e'); wash.addColorStop(0.62, '#ffb27a'); wash.addColorStop(1, '#4a3a66');
        ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.55; ctx.fillStyle = wash; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      }
      ctx.restore(); if (ok) return;
    }
    ctx.save();
    // the backdrop is far away: it moves and grows less than the characters (parallax)
    const par = this.presenter ? 1 : 0.8, zb = 1 + (v.z * (v.bgz || 1) - 1) * par + (this.presenter ? 0 : 0), kx = this.presenter ? 1 : 0.85;
    const cxb0 = W / 2 + (v.cx - W / 2) * kx, cyb0 = H / 2 + (v.cy - H / 2) * kx;
    const cxb = clamp(cxb0, W / (2 * zb), W - W / (2 * zb)), cyb = clamp(cyb0, H / (2 * zb), H - H / (2 * zb));
    ctx.translate(W / 2, H / 2); ctx.scale(zb, zb); ctx.translate(-cxb, -cyb);
    if (this._shk) ctx.translate(this._shk[0] * 0.5, this._shk[1] * 0.5);
    ctx.save(); if (!this.presenter) { ctx.translate(W / 2, H / 2); ctx.scale(1.09, 1.09); ctx.translate(-W / 2 + this.orbit * 46, -H / 2); }
    const art = !this.presenter && sc?.art ? this.svgImg(sc.art) : null;
    if (art) { const rr2 = max(W / 1280, H / 720), iw = 1280 * rr2, ih = 720 * rr2; ctx.drawImage(art, (W - iw) / 2, (H - ih) / 2, iw, ih); }
    else if (img && img.complete && img.naturalWidth) {
      const r = max(W / img.naturalWidth, H / img.naturalHeight), iw = img.naturalWidth * r, ih = img.naturalHeight * r;
      ctx.drawImage(img, (W - iw) / 2, (H - ih) / 2, iw, ih);
      const g = ctx.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else this.background(bg);
    ctx.restore(); ctx.restore();
  }

  drawWorld(v) {
    const main = this.ctx, { W, H } = this, sc = this.scene, fmtK = W / 1280;
    const dofPx = this.cine.on && !this.presenter && !this.light ? this.dof : 0;     // background blur in pixels
    const props = this.presenter ? [] : this.props || [];
    const sprites = this.presenter ? [] : sc?.sprites || [];

    // ---- 1) backdrop + props that stand behind the cast (blurred when the lens is focused on the actors)
    const bgOut = dofPx > 0.8 ? this.layer('bg') : null;
    if (bgOut) this.ctx = bgOut.getContext('2d');
    const use3 = !!(this.c3 && this.c3.world && !this.noW3 && this.style !== 'stickman'); this._use3 = use3;
    this.drawBackdrop(v);
    this.ctx.save(); this.camTf(this.ctx, v);
    if (this.houseGeo && !use3) drawHouse(this.ctx, this.houseGeo, this.time, drawObject);
    props.forEach((p) => { if (!this.propFront(p)) this.drawProp(p); });
    sprites.forEach((p) => { if (!p.front) this.drawSprite(p); });
    if (this.board && this.boardIn > 0) {
      const r = this.boardRect, e = ease(this.boardIn), slide = (1 - e) * (r.x > W / 2 ? 180 : -180), ctx = this.ctx;
      ctx.save(); ctx.globalAlpha = e; ctx.translate(slide, 0);
      drawBoard(ctx, this.board, r.x, r.y, r.w, r.h, this.shown, this.images);
      ctx.restore();
    }
    this.ctx.restore();
    if (bgOut) { this.ctx = main; this.blurTool.blit(main, bgOut, W, H, dofPx); }

    // ---- 2) the cast
    const cam = this.camTf(main.save() || main, v), here = this.here(), g = this.c3, yawO = 0.8 + this.orbit * 0.4;
    this._cam = { ...cam, z: v.z }; this._cam.cx = cam.cx; this._cam.cy = cam.cy;
    this._camLayer = cam;
    const ctx = main, P = (o) => { const q = this.proj(o.x, o.z || 0); return o.fy ? { ...q, y: q.y - o.fy } : q; };
    const focusPx = (f) => dofPx * 0.85 * (1 - clamp(f ?? 1, 0, 1));
    g?.beginFrame?.();
    const w3 = use3;
    let ents3 = [], riders3 = [];
    if (w3) { try { const r3 = this.rides3D(); ents3 = r3.ents; riders3 = r3.riders; ents3.push(...this.props3()); ents3.push(...this.liftProps()); { const bg = this.scene?.background; if (['dock', 'airport', 'garage', 'station', 'highway'].includes(bg)) ents3.push({ k: 'set', name: bg, W: this.W, gy: this.groundY, doors: [] }); } if (this.houseGeo) ents3.push({ k: 'house', geo: this.houseGeo, gy: this.houseGeo.gy, doors: this.houseGeo.doors.map((d) => d.k), half: 0, occ: this.openRooms().map((a) => ({ x: a.x, floors: a.stair ? [0, 1] : [a.floor || 0] })) }); } catch (e) { console.warn('[toonforge] 3D vehicles failed, using drawings', e); this.noW3 = true; } }
    else { try { this.drawRides(v, g); } catch (e) { console.warn('[toonforge] vehicle draw failed', e); } }
    if (g) {
      try {
        const exP = this.extras.map((e) => ({ e, q: P(e) }));
        exP.forEach(({ q }) => this.softShadow(q.x, q.y, 42 * q.s, 0.16));
        ents3.forEach((e) => { if (e.k === 'veh' || (e.k === 'prop' && e.shadow)) this.softShadow(e.x, e.y, e.half * e.scale * 0.95, 0.2); });
        const hP = here.filter((a) => !(a.ride && a.ride.state === 'in')).map((a) => ({ a, q: P(a) }));
        hP.forEach(({ a, q }) => { if (a.id !== this.fgId && !a.ride) this.softShadow(q.x, q.y + (a.air || a.fy < 40 ? a.fy || 0 : 0), 58 * this.charScale * q.s * (a.air ? 0.75 : 1), CAST_BY_ID.get(a.id)?.look.float || a.air ? 0.1 : 0.22); });
        const mk = (a, q, i) => this.itemFor(a, q, i, yawO);
        const ex = this.extras.map((e, i) => { const q = P(e); return { id: e.id, slot: e.slot, x: q.x, y: q.y, scale: this.charScale * 0.78 * q.s, flip: e.flip, action: e.action, t: this.time - e.t0, yaw: yawO, z: (e.z || 0) * 25 }; });
        const soft = [], sharp = [], fgItems = [];
        hP.forEach(({ a, q }, i) => {
          const it = mk(a, q, i); if (a.ride) Object.assign(it, this.rideItem(a, it));
          if (this.cine.on && a.id === this.fgId && !this.presenter) {
            // over-the-shoulder: the listener's back/shoulder frames the shot, big and soft in the foreground
            const side = this.otsSide || 1, sx = W / 2 + side * W * 0.40, wx = v.cx + (sx - W / 2) / v.z;
            it.x = wx; it.scale = this.charScale * 1.5; it.y = this.groundY + H * 0.34 / v.z * 1.0; it.flip = side > 0; it.yaw = Math.PI - 0.5; it.facing = null; it.z = 40; it.mouth = 0; it.gaze = null;
            fgItems.push(it);
          } else if (this.cine.on && (a.focus ?? 1) < 0.55 && dofPx > 0.8) soft.push({ it, px: focusPx(a.focus) });
          else sharp.push(it);
        });
        const out = (items, px, world = null) => {
          if (!items.length && !(world && world.length)) return [];
          const heads = g.render(items, this._cam, this._dt, true, world);
          if (this.style === 'stickman') { heads.forEach((h) => drawStick(ctx, h)); return heads; }
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); this.rollTf(ctx, v);
          if (px > 0.8) this.blurTool.blit(ctx, g.canvas, W, H, px); else { ctx.translate(this._shk[0] * v.z, this._shk[1] * v.z); ctx.drawImage(g.canvas, 0, 0, W, H); }
          ctx.restore(); return heads;
        };
        let heads = out(ex, dofPx > 0.8 ? dofPx * 0.9 : 0);
        for (const s2 of soft) heads = heads.concat(out([s2.it], s2.px));
        sharp.push(...riders3);
        heads = heads.concat(out(sharp, 0, ents3));
        // measure real body height from the head joint so framing is exact
        heads.forEach((h) => { const a = this.actors.get(h.id); if (a && !h.slot && !a.ride && h.y != null && v.z) { const q = P(a); const hc = (q.y - h.y) / 0.88; if (hc > 20 && hc < 900) a.hc = hc / (q.s || 1); } });
        this._fgOut = () => out(fgItems, Math.max(dofPx * 1.3, fgItems.length ? 5 * fmtK : 0));
        heads.forEach((h) => !h.slot && drawExtra(ctx, h.pose, { x: h.x, y: h.y }, this.time, h.r));
        this.drawPowers(ctx, heads, P);
      } catch (e) { console.error('[toonforge] 3D render failed', e); this.failed3D = e.message || '3D drawing failed'; this._fgOut = null; }
    }
    props.forEach((p) => { if (this.propFront(p)) this.drawProp(p); });
    sprites.forEach((p) => { if (p.front) this.drawSprite(p); });
    main.restore();
    // foreground over-the-shoulder layer sits in front of everything
    if (this._fgOut) { const f = this._fgOut; this._fgOut = null; f(); }
  }

  /** whose room opens up: the speaker and anyone walking through (like opening one room of a real house to look in); everyone if nobody is the focus yet */
  openRooms() {
    const hs = [...this.actors.values()].filter((a) => a.present && !a.ride);
    if (this.speaker?.present) this._lf = this.speaker.id;
    const fid = this._focusIds || [];
    let foc = hs.filter((a) => a === this.speaker || fid.includes(a.id) || a.move || a.stair || ACTION_INFO[a.action]?.move);
    if (!foc.length && this._lf) { const l = this.actors.get(this._lf); if (l && l.present && !l.ride) foc = [l]; }
    return foc.length ? foc : hs;
  }
  /** world z of the nearest vehicle surface facing the camera at screen x (or -1e9 when nothing solid is there) */
  frontZ(x) {
    let best = -1e9; this.layoutLanes();
    for (const veh of this.rides.values()) {
      if ((veh.lift || 0) > (veh.spec.land || 0) + 30 || veh.spec.air !== undefined && veh.moving) continue;
      const vp = this.vehPos(veh), hl = (HALF_LEN[veh.obj] || 100) * vp.sc2, hw = (HALF_W[veh.obj] || 45) * vp.sc2, th = VEH_YAW, c = Math.cos(th), sn = Math.sin(th);
      const pt = (lx, lz) => { lz *= veh.dir < 0 ? -1 : 1; return veh.dir > 0 ? { X: vp.ox + lx * c - lz * sn, Z: VZ + (veh.lz || 0) + lx * sn + lz * c } : { X: vp.ox - lx * c - lz * sn, Z: VZ + (veh.lz || 0) + lx * sn - lz * c }; };
      const P = [pt(-hl, -hw), pt(hl, -hw), pt(hl, hw), pt(-hl, hw)];
      for (const xx of [x - 14, x, x + 14]) for (let k = 0; k < 4; k++) {
        const A = P[k], B = P[(k + 1) % 4]; if ((xx < A.X) === (xx < B.X)) continue;
        const z = A.Z + (B.Z - A.Z) * (xx - A.X) / (B.X - A.X); if (z + 18 > best) best = z + 18;
      }
    }
    return best;
  }
  /** keeps people from standing inside cars and house walls: they stand in front of solids, and only go into a house through its span */
  zFor(a, base) {
    if (a.ride) return base;
    let target = base;
    const g = this.houseGeo, inside = !!g && a.x > g.x0 + 6 && a.x < g.x1 - 6;
    if (g) { if (inside) target = base - 8; else if (a.x > g.x0 - 36 && a.x < g.x1 + 36) target = Math.max(base, 20); }
    if (!inside) { const f = this.frontZ(a.x); if (f > -1e8) target = Math.max(target, f / 4); }
    const m = this._zs || (this._zs = new Map()); let st = m.get(a.id);
    if (!st) { st = { v: target, t: this.time }; m.set(a.id, st); }
    else if (st.t !== this.time) { st.v += (target - st.v) * Math.min(1, clamp(this.time - st.t, 0.001, 0.1) * 9); st.t = this.time; }
    return st.v;
  }

  itemFor(a, q, i, yawO) {
    return { seat: a.seated ? 'sit' : undefined, seatK: a.seated ? 1 : undefined, facing: a.seated ? 'front' : undefined, carry: !!a.carrying, id: a.id, x: q.x, y: q.y, scale: this.charScale * q.s, flip: a.flip, action: a.action, t: this.time - a.t0, motion: a.motion ? { keys: a.motion.keys, loop: a.motion.loop, t: this.time - a.motion.t0 } : null, mouth: this.mouthOf(a), emotion: a.emotion, energy: a.speaking ? this.level : 0, gaze: this.gazeOf(a), viseme: this.visemeOf(a), aim: a.aim, held: this.heldOf(a), hat: a.hat && a.hat !== 'none' ? a.hat : null, facing: this.presenter ? 'front' : null, yaw: yawO ?? 0.8, z: this.zFor(a, (a.z || 0) * 25 + i * 0.1) };
  }

  /* ================= vehicles people can get into ================= */
  propX(key, dflt = 0.5) { const [lo, hi] = this.range, f = typeof key === 'number' ? key : PROP_X[key]; return lo + (hi - lo) * (f ?? dflt); }
  setupRides(sc) {
    this.rides = new Map();
    this.props = this.presenter ? [] : (sc.props || []).map((p) => ({ ...p, _veh: null }));
    for (const a of this.actors.values()) { a.ride = null; a.fy = 0; }
    if (this.presenter) return;
    const wanted = new Set(); (sc.beats || []).forEach((b) => { if (b.enter && RIDES[b.enter]) wanted.add(b.enter); });
    for (const id of wanted) if (!this.props.some((p) => p.object === id)) this.props.push({ object: id, at: id === 'train' || id === 'plane' ? 'center' : 'right', park: true, _veh: null });
    for (const p of this.props) {
      const spec = p.object && RIDES[p.object]; if (!spec || (!p.park && !wanted.has(p.object))) continue;
      if (this.rides.has(p.object)) continue;
      const x = this.propX(p.at, 0.5);
      const veh = { p, obj: p.object, spec, x, dir: p.flip ? -1 : x > this.W / 2 ? -1 : 1, door: 0, doorT: 0, lift: spec.land ?? undefined, moving: false, drive: null, occ: [] };
      p._veh = veh; this.rides.set(p.object, veh);
    }
  }
  vehPos(veh) {
    const p = veh.p, q = this.proj(veh.x, this.propDepth(p)), sc2 = 1.5 * (p.scale || 1) * q.s;
    return { q, sc2, ox: q.x, oy: q.y + 4, dir: veh.dir };
  }
  l2w(vp, veh, lx, ly) { return { x: vp.ox + vp.dir * lx * vp.sc2, y: vp.oy + (ly - (veh.lift || 0)) * vp.sc2 }; }
  /** drawing-space point on a vehicle (ly negative up, lat toward the camera) -> screen x/y and 3D depth z */
  l2w3(veh, vp, lx, ly, lat = 0) {
    const th = VEH_YAW, c = Math.cos(th), sn = Math.sin(th), lz = lat * (veh.dir < 0 ? -1 : 1);
    const xp = veh.dir > 0 ? lx * c - lz * sn : -lx * c - lz * sn, zp = veh.dir > 0 ? lx * sn + lz * c : lx * sn - lz * c;
    return { x: vp.ox + xp * vp.sc2, y: vp.oy + (ly - (veh.lift || 0)) * vp.sc2, z: VZ + (veh.lz || 0) + zp * vp.sc2 };
  }
  seat3(a, veh, vp, s) {
    const ref = a.hc || 1.96 * 112 * 0.95 * this.charScale, HEAD = 0.22, lat = s.z ?? SEAT_Z[veh.obj] ?? 0;
    let H, head, feet;
    if (s.d) { H = s.d * vp.sc2 / HEAD; head = this.l2w3(veh, vp, s.x, s.y, lat); feet = head.y + (0.88 - 0.2) * H; }
    else { H = s.h * vp.sc2; const f = this.l2w3(veh, vp, s.x, s.feet, lat); head = { x: f.x, y: f.y - 0.88 * H, z: f.z }; feet = f.y; }
    return { x: head.x, feet, z: head.z, scale: this.charScale * (H / ref) };
  }
  /** 3D vehicles + the people sitting in them, for the shared 3D pass */
  /** parked vehicles that overlap side by side get their own depth lane so they never sink into each other */
  layoutLanes() {
    const vs = [...this.rides.values()].sort((a, b) => a.x - b.x), c = Math.cos(VEH_YAW), sn = Math.sin(VEH_YAW), I = vs.map((v) => { const vp = this.vehPos(v), hl = (HALF_LEN[v.obj] || 100) * vp.sc2, hw = (HALF_W[v.obj] || 45) * vp.sc2; return { v, x: vp.ox, hl, hw, hx: hl * c + hw * sn, ground: !((v.lift || 0) > (v.spec.land || 0) + 30) }; });
    I.forEach((a, i) => { let lz = 0; if (a.ground) for (let j = 0; j < i; j++) { const b = I[j]; if (!b.ground || Math.abs(a.x - b.x) >= a.hx + b.hx) continue; lz = Math.min(lz, (b.v.lz || 0) - (a.hw + b.hw + 0.6 * Math.min(a.hl, b.hl) * sn)); } a.v.lz = Math.max(-260, lz); });
  }
  rides3D() {
    this.layoutLanes();
    const ents = [], riders = [];
    for (const veh of this.rides.values()) {
      const vp = this.vehPos(veh);
      ents.push({ k: 'veh', id: veh.obj, x: vp.ox, y: vp.oy, z: VZ + (veh.lz || 0), scale: vp.sc2, dir: veh.dir, yaw: VEH_YAW, lift: veh.lift || 0, door: veh.door, odo: (veh.odoW || 0) / vp.sc2, t: this.time, moving: veh.moving, half: HALF_LEN[veh.obj] || 100 });
      veh.occ.filter((r) => r.state === 'in').forEach((r, i) => {
        const a = r.a, s = this.seat3(a, veh, vp, r.seat), it = this.itemFor(a, { x: s.x, y: s.feet, s: 1 }, i, Math.PI / 2 - VEH_YAW);
        it.scale = s.scale; it.flip = veh.dir < 0; it.seat = this.seatPose(veh, r.seat); it.seatK = 1; it.held = null; it.z = s.z / 4 + i * 0.1; it.facing = null; it.gaze = null; if (ACTION_INFO[a.action]?.move) it.action = 'idle';
        riders.push(it);
      });
    }
    return { ents, riders };
  }
  doorX(veh) { const s = veh.spec, lx = s.door ? s.door.x + s.door.w / 2 : s.seats[0].x; return veh.x + veh.dir * lx * 1.5 * (veh.p.scale || 1); }
  vehFor(obj) { return this.rides.get(obj) || null; }

  updateRides(dt) {
    for (const veh of this.rides.values()) {
      veh.door += (veh.doorT - veh.door) * Math.min(1, dt * 9);
      const d = veh.drive;
      if (d) {
        d.t += dt; const k = clamp(d.t / d.dur, 0, 1);
        const ox = veh.x; veh.x = d.from + (d.to - d.from) * ramp(k); veh.moving = true; veh.odoW = (veh.odoW || 0) + Math.abs(veh.x - ox) * 1.5 * (veh.p.scale || 1);
        if (veh.spec.air !== undefined) veh.lift = veh.spec.land + (veh.spec.air - veh.spec.land) * Math.pow(Math.sin(Math.PI * k), 0.55);
        if (k >= 1) { veh.drive = null; veh.moving = false; if (veh.spec.air !== undefined) veh.lift = veh.spec.land; }
      }
    }
    for (const a of this.actors.values()) {
      const r = a.ride; if (!r) continue;
      const veh = r.veh;
      if (r.state === 'in') { a.x = veh.x + veh.dir * r.seat.x * 1.5 * (veh.p.scale || 1); a.flip = veh.dir < 0; a.move = null; }
      else { r.t += dt / 0.85; if (r.t >= 1) {
        if (r.state === 'entering') { r.state = 'in'; r.t = 1; }
        else { a.x = this.doorX(veh); a.ride = null; veh.occ = veh.occ.filter((o) => o !== r); a.y = this.groundY; }
      } }
    }
  }
  /** an actor part-way into / out of a vehicle door: slide and shrink between the ground and the seat */
  rideItem(a, it) {
    const r = a.ride, veh = r.veh, vp = this.vehPos(veh), s = r.seat, kk = ease(clamp(r.t, 0, 1)), k = r.state === 'entering' ? kk : 1 - kk;
    const seat = this.seat3(a, veh, vp, s);
    const hop = Math.sin(Math.PI * k) * 22 * this.charScale;
    return { x: it.x + (seat.x - it.x) * k, y: it.y + (seat.feet - it.y) * k - hop, scale: it.scale + (seat.scale - it.scale) * k, flip: veh.dir < 0, seat: this.seatPose(veh, s), held: null, seatK: clamp((k - 0.25) / 0.6, 0, 1), z: it.z + (seat.z / 4 - it.z) * k, yaw: 0.8 + (Math.PI / 2 - VEH_YAW - 0.8) * k };
  }
  seatPose(veh, s) { return s.d ? 'sit' : veh.p.object === 'motorbike' || veh.p.object === 'bicycle' ? (s === veh.spec.seats[0] ? 'ride' : 'pillion') : 'sit'; }
  seatXY(a, veh, vp, s) {
    const ref = a.hc || 1.96 * 112 * 0.95 * this.charScale;
    const HEAD = 0.22;                      // head height as a fraction of body height
    let H, head, feet;
    if (s.d) { H = s.d * vp.sc2 / HEAD; head = this.l2w(vp, veh, s.x, s.y); feet = head.y + (0.88 - 0.2) * H; }
    else { H = s.h * vp.sc2; const f = this.l2w(vp, veh, s.x, s.feet); head = { x: f.x, y: f.y - 0.88 * H }; feet = f.y; }
    return { x: head.x, feet, scale: this.charScale * (H / ref) };
  }
  clipWorld(veh, vp) { return veh.spec.clip.map((sh) => clipPoints(sh).map(([x, y]) => this.l2w(vp, veh, x, y))); }
  drawRides(v, g) {
    for (const veh of this.rides.values()) this.drawRide(veh, v, g);
  }
  drawRide(veh, v, g) {
    const { ctx } = this, p = veh.p, vp = this.vehPos(veh);
    drawObject(ctx, p.object, vp.ox, vp.oy, vp.sc2, this.time, { moving: veh.moving, flip: veh.dir < 0, lift: veh.lift });
    if (veh.spec.door && veh.door > 0.03) { ctx.save(); ctx.translate(vp.ox, vp.oy); ctx.scale(vp.dir * vp.sc2, vp.sc2); drawDoor(ctx, { ...veh.spec.door, y: veh.spec.door.y - (veh.lift || 0) }, veh.door); ctx.restore(); }
    const inside = veh.occ.filter((r) => r.state === 'in'); if (!inside.length) return;
    const polys = this.clipWorld(veh, vp);
    const items = inside.map((r, i) => { const a = r.a, s = this.seatXY(a, veh, vp, r.seat), it = this.itemFor(a, { x: s.x, y: s.feet, s: 1 }, i, 0.5); it.scale = s.scale; it.flip = veh.dir < 0; it.seat = this.seatPose(veh, r.seat); it.seatK = 1; it.held = null; it.z = 30 + i; it.facing = null; it.gaze = null; if (ACTION_INFO[a.action]?.move) it.action = 'idle'; return it; });
    if (g && this.style !== 'stickman') {
      const heads = g.render(items, this._cam, this._dt, true), cam = this._cam, W = this.W, H = this.H;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); this.rollTf(ctx, v); ctx.translate(this._shk[0] * v.z, this._shk[1] * v.z);
      ctx.beginPath();
      for (const poly of polys) { poly.forEach((pt, i) => { const sx = (pt.x - cam.cx) * v.z + W / 2, sy = (pt.y - cam.cy) * v.z + H / 2; i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); }); ctx.closePath(); }
      ctx.clip(); ctx.drawImage(g.canvas, 0, 0, W, H); ctx.restore();
    } else {
      ctx.save(); ctx.beginPath(); for (const poly of polys) { poly.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y))); ctx.closePath(); } ctx.clip();
      items.forEach((it, i) => { const a = inside[i].a; this.draw2D(a, it.scale * 1, it.x, it.y); });
      ctx.restore();
    }
    // glass sheen over the people so they sit behind the window
    ctx.save(); ctx.globalAlpha = 0.16; ctx.fillStyle = '#fff';
    for (const poly of polys) { ctx.beginPath(); poly.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y))); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  async boardVeh(a, veh, beat) {
    const dx = this.doorX(veh), dist = Math.abs(dx - a.x);
    if (dist > 24) {
      const act = /run/.test(beat.action || '') ? 'run' : 'walk', dur = Math.max(0.7, dist / ACTION_INFO[act].speed);
      a.flip = dx < a.x; this.setAction(a, act); a.move = { from: a.x, to: dx, t: 0, dur };
      await this.sleep(dur);
    }
    if (this.aborted) return;
    const free = veh.spec.seats.map((s, i) => i).filter((i) => !veh.occ.some((o) => o.si === i));
    const si = free.includes(beat.seat) ? beat.seat : free[0]; if (si === undefined) return;
    a.move = null; this.setAction(a, 'idle'); a.flip = veh.dir < 0;
    veh.doorT = 1; this.sfx('thud'); await this.sleep(0.15);
    const r = { a, veh, si, seat: veh.spec.seats[si], state: 'entering', t: 0 }; a.ride = r; veh.occ.push(r);
    await this.sleep(0.85); veh.doorT = 0; this.sfx('pop');
  }
  async alight(a) {
    const r = a.ride; if (!r) return; const veh = r.veh;
    if (veh.drive) await this.sleep(Math.max(0, veh.drive.dur - veh.drive.t));
    veh.doorT = 1; r.state = 'exiting'; r.t = 0; this.sfx('thud');
    await this.sleep(0.9); veh.doorT = 0;
  }
  driveVeh(veh, dest) {
    const to = this.propX(dest, 0.5), dist = Math.abs(to - veh.x);
    if (dist < 8) return 0;
    const dur = Math.max(1.2, dist / veh.spec.speed);
    veh.dir = to < veh.x ? -1 : 1; veh.drive = { from: veh.x, to, t: 0, dur };
    this.sfx(veh.spec.air !== undefined ? 'whoosh' : 'slideup');
    return dur;
  }

  updateHouse(dt) {
    const g = this.houseGeo; if (!g) return;
    for (const d of g.doors) {
      const near = [...this.actors.values()].some((a) => a.present && !a.ride && (a.floor || 0) === d.floor && Math.abs(a.x - d.x) < (d.front ? 70 : 62));
      d.k += ((near ? 1 : 0) - d.k) * Math.min(1, dt * 8);
    }
    for (const a of this.actors.values()) {
      const s = a.stair; if (!s) continue;
      s.t += dt; const k = clamp(s.t / s.dur, 0, 1), e = k;
      a.x = s.up ? g.stairs.xb + (g.stairs.xt - g.stairs.xb) * e : g.stairs.xt + (g.stairs.xb - g.stairs.xt) * e;
      a.fy = (s.up ? e : 1 - e) * g.rh; a.flip = !s.up ? true : false;
      if (this.camT.z > 1.12) this.camT.cy = this.groundY - a.fy - 120 * this.charScale;
      if (k >= 1) { a.stair = null; a.floor = s.up ? 1 : 0; a.fy = a.floor * g.rh; if (ACTION_INFO[a.action]?.move) this.setAction(a, a.speaking ? 'talk' : 'idle'); }
    }
  }
  /** walk to the foot of the stairs, climb, and arrive on the other floor */
  async climbStairs(a, floor) {
    const g = this.houseGeo; if (!g || !g.stairs || (a.floor || 0) === floor) return;
    const up = floor > (a.floor || 0), from = up ? g.stairs.xb : g.stairs.xt, dist = Math.abs(from - a.x);
    if (dist > 20) { a.flip = from < a.x; this.setAction(a, 'walk'); a.move = { from: a.x, to: from, t: 0, dur: Math.max(0.5, dist / ACTION_INFO.walk.speed) }; await this.sleep(a.move.dur); }
    if (this.aborted) return;
    a.move = null; this.setAction(a, 'walk'); a.stair = { t: 0, dur: 1.5, up }; this.sfx('thud');
    await this.sleep(1.55);
  }

  /** pseudo-3D: depth z (-1 far .. +0.6 near) -> screen x, y, scale, with orbit parallax */
  proj(x, z = 0) {
    const hy = this.groundY - 330, s = 1 + z * 0.3, W = this.W;
    return { x: W / 2 + (x - W / 2) * s - this.orbit * z * 70, y: hy + (this.groundY - hy) * s, s };
  }

  softShadow(x, y, rx, al) { const { ctx } = this; ctx.save(); ctx.fillStyle = `rgba(0,0,0,${al})`; ctx.beginPath(); ctx.ellipse(x, y + 6, rx, rx * 0.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }

  draw2D(a, scale, x, y, action = a.action, t = this.time - a.t0) {
    drawCharacter(this.ctx, a.ch, action, t, {
      x, y, scale, flip: a.flip, held: HELD_NAMES.includes(a.held) ? a.held : a.ch.held2d, hat: HAT2D.has(a.hat) ? a.hat : a.ch.hat2d, gaze: typeof this.gazeOf(a) === 'number' ? this.gazeOf(a) : (this.gazeOf(a)?.x > 0 ? 1 : this.gazeOf(a)?.x < 0 ? -1 : 0), aim: a.aim,
      mouth: this.mouthOf(a), emotion: a.emotion, energy: a.speaking ? this.level : 0,
    });
  }

  propDepth(p) { if (p.depth != null) return p.depth; const cat = OBJ_CAT.get(p.object); return !p.object ? 0 : cat === 'sky' ? -1 : NEAR_CATS.has(cat) ? 0.12 : -0.5; }
  propFront(p) { return !!p.front || this.propDepth(p) > 0.3; }

  /** where a prop is right now (it can slide across the scene) */
  propState(p) {
    const [lo, hi] = this.range, fr = (k, d) => (typeof k === 'number' ? k : PROP_X[k] ?? d);
    const f0 = fr(p.at, 0.5), f1 = p.to != null ? fr(p.to, f0) : f0;
    if (p._t0 == null || p._scene !== this.scene) { p._t0 = this.time; p._scene = this.scene; }
    const dur = p.dur || 4.2, k = f1 === f0 ? 1 : ease((this.time - p._t0 - (p.delay || 0.4)) / dur), f = f0 + (f1 - f0) * k;
    return { q: this.proj(lo + (hi - lo) * f, this.propDepth(p)), moving: f1 !== f0 && k > 0 && k < 1, dir: p.flip ? -1 : f1 < f0 ? -1 : 1 };
  }
  isSkyProp(p) { return OBJ_CAT.get(p.object) === 'sky'; }
  /** every ordinary object in the scene as a real 3D shape */
  props3() {
    const out = [];
    for (const p of this.props || []) {
      if (!p.object || p._veh || this.isSkyProp(p)) continue;
      const st = this.propState(p), { moving, dir } = st, q = this.street ? { ...st.q, x: st.q.x - this.scroll * st.q.s } : st.q, lift = p.lift || 0, front = this.propFront(p);
      const md = MODELS.get(p.object);
      out.push(this.heldProp(p, { slot: String(out.length), front, k: 'prop', id: p.object, x: q.x, y: q.y + 4, z: this.propDepth(p) * 100 - 50 + (front ? 90 : 0), scale: 1.5 * (p.scale || 1) * q.s * sizeOfProp(p.object), dir, yaw: 0.3, lift, t: this.time, moving, half: md ? md.w : (objectInfo(p.object)?.w || 100) / 2, shadow: lift < 30 }));
    }
    return out;
  }
  /** whatever a super-strong character is holding over their head */
  liftProps() {
    const out = [];
    for (const a of this.actors.values()) {
      if (!a.present || a.ride || a.action !== 'lift' || a.carrying) continue;
      const q = this.proj(a.x, a.z || 0), h = this.hcOf(a, q), id = a.liftObj || 'rock', sc2 = 1.5 * q.s * sizeOfProp(id) * 1.2, k = Math.min(1, (this.time - a.t0) / 0.45);
      out.push({ slot: 'lift' + a.id, k: 'prop', id, x: q.x, y: q.y - (a.fy || 0) - h * (0.45 + 0.67 * k), z: 0, scale: sc2, dir: a.flip ? -1 : 1, yaw: 0.3, lift: 0, t: this.time, moving: false, half: 60, shadow: false });
    }
    return out;
  }
  drawProp(p) {
    if (p._veh || (p.object && MODELS.has(p.object))) return;
    if (this._use3 && p.object && !this.isSkyProp(p)) return;   // vehicles people can sit in are drawn by drawRides()
    const { ctx, W } = this, [lo, hi] = this.range;
    const fr = (k, d) => (typeof k === 'number' ? k : PROP_X[k] ?? d);
    const f0 = fr(p.at, 0.5), f1 = p.to != null ? fr(p.to, f0) : f0;
    if (p._t0 == null || p._scene !== this.scene) { p._t0 = this.time; p._scene = this.scene; }
    const dur = p.dur || 4.2, k = f1 === f0 ? 1 : ease((this.time - p._t0 - (p.delay || 0.4)) / dur), f = f0 + (f1 - f0) * k;
    const q = this.proj(lo + (hi - lo) * f, this.propDepth(p)), x = q.x, moving = f1 !== f0 && k > 0 && k < 1;
    if (p.object) {
      const sc2 = 1.5 * (p.scale || 1) * q.s;
      drawObject(ctx, p.object, x, q.y + 4, sc2 * sizeOfProp(p.object), this.time, { moving, dir: f1 < f0 ? -1 : 1, flip: p.flip, lift: p.lift });
    } else if (p.icon) {
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, this.groundY + 6, 54, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      drawIcon(ctx, p.icon, x, this.groundY - 54, 120);
    }
  }

  /** one big word at a time, popping in as it is spoken */
  drawWord(line) {
    const { ctx, W, H } = this, words = line.text.split(/\s+/).filter(Boolean); if (!words.length) return;
    const weight = words.map((w) => w.length + 2), total = weight.reduce((a, b) => a + b, 0), el = performance.now() / 1000 - line.t0 + 0.08, dur = Math.max(0.3, line.dur);
    if (el > dur + 0.35) return;
    let at = 0, i = 0; while (i < words.length - 1 && el >= ((at + weight[i]) / total) * dur) at += weight[i++];
    const age = el - (at / total) * dur, pop = 0.72 + 0.28 * Math.min(1, age / 0.09), size = Math.round(Math.min(W, H) * 0.105);
    ctx.save(); ctx.translate(W / 2, H * (W < H ? 0.66 : 0.76)); ctx.scale(pop, pop);
    ctx.font = `800 ${size}px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#111'; ctx.strokeText(words[i], 0, 0, W - 80); ctx.fillStyle = '#f4ff3a'; ctx.fillText(words[i], 0, 0, W - 80); ctx.restore();
  }

  drawOverlay() {
    const { ctx, W, H, overlay: o } = this;

    if (o.captionT > 0 && o.caption) {
      const a = clamp(min(o.captionT, 0.5) * 2 * min(1, (this.overlay.captionDur - o.captionT) * 3 + 0.01), 0, 1);
      ctx.save(); ctx.globalAlpha = clamp(a, 0, 1); ctx.font = '700 30px "DM Sans", system-ui, sans-serif';
      const tw = ctx.measureText(o.caption).width, w = tw + 100, x = (W - w) / 2, y = 38 + this.barPx;
      ctx.fillStyle = 'rgba(8,10,16,.8)'; this.roundRect(x, y, w, 62, 31); ctx.fill();
      drawIcon(ctx, 'pin', x + 38, y + 31, 34);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(o.caption, x + 66, y + 33); ctx.restore();
    }

    if (o.titleT > 0 && o.title) {
      const a = clamp(min(o.titleT, o.titleDur - o.titleT) * 2.2, 0, 1);
      ctx.save(); ctx.globalAlpha = a;
      const g = ctx.createLinearGradient(0, H * 0.28, 0, H * 0.72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, H * 0.28, W, H * 0.44);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `800 ${W < 900 ? 58 : 74}px "Bricolage Grotesque", "DM Sans", sans-serif`; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 18;
      ctx.fillText(o.title, W / 2, H / 2, W - 90); ctx.restore();
    }

    if (o.line) this.drawWord(o.line);
    if (o.rewind) {
      const r = o.rewind, p = clamp((this.time - r.t0) / r.dur, 0, 1), n = r.frames.length;
      ctx.save(); ctx.drawImage(r.frames[Math.max(0, Math.round((1 - p) * (n - 1)))], 0, 0, W, H);
      ctx.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < H; y += 8) ctx.fillRect(0, y, W, 3);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, ((this.time * 900) % H), W, 14);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 6;
      for (const dx of [0, 62]) { ctx.beginPath(); ctx.moveTo(60 + dx, 110); ctx.lineTo(118 + dx, 76); ctx.lineTo(118 + dx, 144); ctx.closePath(); ctx.stroke(); ctx.fill(); }
      ctx.restore();
    }

    if (o.trans) {
      const tr = o.trans, p = clamp(tr.t / tr.dur, 0, 1), tri = 1 - Math.abs(p * 2 - 1), k = tr.kind;
      ctx.save();
      if (k === 'dissolve' && tr.snap) { ctx.globalAlpha = 1 - ease(p); ctx.drawImage(tr.snap, 0, 0, W, H); ctx.globalAlpha = 1; }
      else if (k === 'fade') { ctx.fillStyle = `rgba(0,0,0,${clamp(tri * 1.6, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
      else if (k === 'smash') { ctx.fillStyle = `rgba(255,255,255,${Math.pow(tri, 2.2)})`; ctx.fillRect(0, 0, W, H); }
      else if (k === 'whip') {
        const g = ctx.createLinearGradient(0, 0, W, 0), c = Math.pow(tri, 1.4);
        g.addColorStop(0, `rgba(255,255,255,${0.15 * c})`); g.addColorStop(0.5, `rgba(255,255,255,${0.75 * c})`); g.addColorStop(1, `rgba(255,255,255,${0.15 * c})`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = `rgba(20,24,40,${0.5 * c})`; for (let i = 0; i < 7; i++) { const y = ((i * 0.37 + 0.1) % 1) * H; ctx.fillRect(0, y, W, 5 + (i % 3) * 7); }
      } else if (k === 'iris') {
        const r = Math.hypot(W, H) / 2 * (1 - clamp(tri * 1.15, 0, 1)); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, Math.max(0, r), 0, Math.PI * 2, true); ctx.fill('evenodd');
      }
      ctx.restore();
    }
    if (this.barPx > 0 && !this.presenter) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, this.barPx); ctx.fillRect(0, H - this.barPx, W, this.barPx); }
    if (o.wipe) {
      const w = o.wipe, p = clamp(w.t / w.dur, 0, 1), sl = 220;
      const layer = (q0, col) => {
        const q = ease(p < 0.5 ? clamp(q0 * 2, 0, 1) : clamp(q0 * 2 - 1, 0, 1)), e = -sl + q * (W + 2 * sl);
        ctx.fillStyle = col; ctx.beginPath();
        if (p < 0.5) { ctx.moveTo(0, 0); ctx.lineTo(e, 0); ctx.lineTo(e - sl, H); ctx.lineTo(0, H); } else { ctx.moveTo(e, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(e - sl, H); }
        ctx.closePath(); ctx.fill();
      };
      layer(p, w.color || '#7c5cff'); layer(Math.max(0, p - 0.07), '#ffffff'); layer(Math.max(0, p - 0.14), '#161a33');
    }
    if (o.end) drawEndCard(ctx, W, H, this.time - o.end.t0, o.end.cfg, this.fmt.safeB || 0);
    if (o.fade > 0.003) { ctx.fillStyle = `rgba(0,0,0,${o.fade})`; ctx.fillRect(0, 0, W, H); }
  }
  wrap(text, maxW) {
    const words = text.split(' '), lines = []; let cur = '';
    for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (this.ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); return lines;
  }
  roundRect(x, y, w, h, r) {
    const c = this.ctx; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  /* ----- playback ----- */
  sleep(sec) {
    return new Promise((res) => {
      const self = this; let t;
      function done() { clearTimeout(t); self._cancels.delete(done); res(); }
      t = setTimeout(done, sec * 1000); this._cancels.add(done);
    });
  }
  abort() { this.aborted = true; [...this._cancels].forEach((c) => c()); }

  /** characters never walk through each other: when two get closer than a body-width the one that is moving
      (or the later one) steps into a free depth lane (nearer / farther) and comes back once the way is clear. */
  avoidOverlap(dt) {
    const here = this.here ? this.here() : [...this.actors.values()].filter((a) => a.present);
    const k = 1 - Math.exp(-dt * 4.5), gap = 70 * this.charScale, touch = 34 * this.charScale;
    for (const a of here) {
      if (a.seated || a.home) continue;
      if (a.zb == null) a.zb = a.z || 0;
      let zt = a.zb;
      if (!this.presenter) for (const o of here) {
        if (o === a) continue; if (o.zb == null) o.zb = o.z || 0;
        const dx = Math.abs(a.x - o.x);
        const aMoves = !!a.move, oMoves = !!o.move;
        // two characters standing and talking never shuffle: only a walker steps round someone, or two that are literally on top of each other
        if (dx >= (aMoves || oMoves ? gap : touch) || Math.abs((o.z || 0) - zt) > 0.34) continue;
        if (aMoves === oMoves && a.id > o.id) continue;                    // only one of a pair gives way
        if (!aMoves && oMoves) continue;                                    // the walker steps round the stander
        const side = (o.z || 0) >= 0.2 ? -1 : (o.z || 0) <= -0.3 ? 1 : (a.x >= o.x ? 1 : -1);
        zt = Math.max(-0.8, Math.min(0.9, (o.z || 0) + side * 0.62));
      }
      a.z = (a.z || 0) + (zt - (a.z || 0)) * k;
    }
    this.keepApart(here, dt);
  }

  /** people standing still never end up inside each other: they ease apart to at least shoulder width */
  keepApart(here, dt) {
    if (this.presenter || !this.range) return;
    const [lo, hi] = this.range, still = here.filter((a) => !a.move && !a.ride && !a.stair && !a.seated && !a.home).sort((a, b) => a.x - b.x || (a.id > b.id ? 1 : -1));
    if (still.length < 2) return;
    const gap = Math.min(105 * this.charScale, (hi - lo + 80) / (still.length - 1)), want = still.map((a) => a.x);
    for (let pass = 0; pass < 4; pass++) for (let i = 1; i < want.length; i++) {
      const d = want[i] - want[i - 1]; if (d >= gap || (still[i].floor || 0) !== (still[i - 1].floor || 0)) continue;
      want[i - 1] = Math.max(lo - 40, want[i - 1] - (gap - d) / 2); want[i] = Math.min(hi + 40, want[i - 1] + gap);
    }
    const k = 1 - Math.exp(-dt * 6);
    still.forEach((a, i) => { a.x += (want[i] - a.x) * k; });
  }

  mouthOf(a) { if (!a.speaking) return null; return a.fakeMouth ? 0.28 + 0.55 * Math.abs(Math.sin(this.time * 11 + (a.id.length || 0))) : this.level; }

  /** where the eyes should look: the active speaker, else the nearest other character */
  gazeOf(a) {
    if (a.gaze) return a.gaze;
    if (this.presenter || a.gaze === 0 && a.action !== 'idle') return a.gaze;
    const o = this.speaker && this.speaker !== a && this.speaker.present ? this.speaker : a.speaking ? this.nearestOther(a) : null;
    if (!o) return a.gaze;
    return { x: Math.max(-1, Math.min(1, (o.x - a.x) / 200)) * (a.flip ? -1 : 1), y: 0.15 };
  }

  /** mouth shape for the syllable being spoken right now (A E O U M F), timed over the length of the line */
  visemeOf(a) {
    const L = a.line; if (!a.speaking || !L) return null;
    const p = Math.max(0, Math.min(0.999, (this.time - L.t0) / Math.max(0.3, L.dur))), txt = L.text, n = txt.length; if (!n) return null;
    let i = Math.floor(p * n); const at = (j) => (txt[j] || ' ').toLowerCase();
    for (let g = 0; g < 5 && i < n; g++, i++) {
      const c = at(i);
      if ('a'.includes(c)) return 'A'; if ('ei'.includes(c)) return 'E'; if ('o'.includes(c)) return 'O'; if ('uw'.includes(c)) return 'U';
      if ('mbp'.includes(c)) return 'M'; if ('fv'.includes(c)) return 'F';
    }
    return 'A';
  }

  destFor(a, move, target) {
    const [lo, hi] = this.range;
    const f = { far_left: 0, left: 0.12, center: 0.5, right: 0.88, far_right: 1 }[move];
    if (f !== undefined) return lo + (hi - lo) * f;
    if (!target) return (lo + hi) / 2;
    const dir = a.x >= target.x ? 1 : -1;
    if (move === 'toward') return clamp(target.x + dir * 150, lo - 40, hi + 40);
    return clamp(a.x + dir * 320, lo, hi);
  }

  later(sec, fn) { return this.sleep(sec).then(() => { if (!this.aborted) fn(); }); }

  revealNext() {
    const c = this.cards[this.cardsShown]; if (!c) return;
    c.shownAt = this.time; this.cardsShown++;
    this.sfx('whoosh'); this.later(0.28, () => this.sfx('pop'));
  }

  fxSounds(sp, dur) {
    if (sp.type === 'morph') { const n = sp.steps.length, sd = dur / n; for (let i = 0; i < n; i++) { this.later(i * sd + 0.05, () => this.sfx('pop')); if (i < n - 1) this.later((i + 0.66) * sd, () => this.sfx('pop')); } }
    else if (sp.type === 'pop') sp.items.forEach((_, j) => this.later(j * 0.5 + 0.05, () => this.sfx('pop')));
    else if (sp.type === 'bars') sp.items.forEach((_, j) => this.later(j * 0.45 + 0.1, () => this.sfx('pop')));
    else if (sp.type === 'count') { this.sfx('whoosh'); this.later(1.9, () => this.sfx('ding')); }
    else if (sp.type === 'grow') { this.sfx('pop'); this.later(1.1, () => this.sfx('ding')); }
    else if (sp.type === 'burst' || sp.type === 'rain') this.sfx('sparkle');
    else if (sp.type === 'word') this.sfx('thud');
  }

  /** voice: { buffers:Map, play(buffer)->sec, fallback(text,charId)->sec, silent:number } */
  async runBeat(beat, key, voice) {
    const a = this.actors.get(beat.character); if (!a) return;
    if (!a.present) { a.present = true; a.x = this.range[this.here().length % 2 ? 1 : 0]; a.y = this.groundY; a.flip = a.x > this.W / 2; this.setAction(a, 'idle'); }
    let action = beat.action;
    if (beat.line && !beat.vo && action === 'idle') action = 'talk';
    if (beat.vo && action === 'talk') action = 'idle';
    const tg = this.actors.get(beat.target), target = tg && tg.present ? tg : this.nearestOther(a);
    // props: a beat can put something in the actor's hand, and "give" passes it across
    if (beat.prop) a.held = beat.prop;
    if (action === 'give' && target) this.later(0.75, () => { const it = this.heldOf(a); if (it) { target.held = it; a.held = 'none'; this.sfx('pop'); } });
    if (action === 'throw' && this.heldOf(a)) this.later(1.0, () => { a.held = 'none'; });
    const bi = +String(key).split(':')[1]; const bp = this.plan && this.plan[bi];
    this.directShot(beat, a, Number.isFinite(bi) ? bi : -1);
    // ---- vehicles: get in, ride, get out
    let veh = a.ride ? a.ride.veh : null, driveTime = 0;
    if (beat.enter && !a.ride) { const v2 = this.vehFor(beat.enter); if (v2) { await this.boardVeh(a, v2, beat); veh = a.ride ? a.ride.veh : null; } }
    if (a.ride) { beat = { ...beat, move: null }; if (ACTION_INFO[action]?.move) action = beat.line ? 'talk' : 'idle'; if (['punch', 'kick', 'hit', 'fall', 'jump', 'dance'].includes(action) && !beat.exit) action = beat.line ? 'talk' : 'idle'; }
    if (beat.drive && veh) driveTime = this.driveVeh(veh, beat.drive);
    if (beat.exit && a.ride) { await this.alight(a); veh = null; if (!beat.line && !beat.move && ACTION_INFO[action]?.move) action = 'idle'; }
    // super powers
    if (action === 'hover' || action === 'skyfly') a.air = true;
    else if (['land', 'walk', 'run', 'superspeed', 'smash', 'lift', 'fall', 'knockout', 'sit', 'sleep', 'game'].includes(action)) a.air = false;
    if (action === 'lift') a.liftObj = beat.object || 'rock';
    if (action === 'firebreath') { a.aimAt = target ? target.id : null; this.later(0.45, () => this.sfx('fire')); }
    if ((action === 'skyfly' || action === 'superspeed') && !beat.move) beat = { ...beat, move: a.x < this.W / 2 ? 'far_right' : 'far_left' };
    // the town street, the plane seats and handling objects
    if (this.street) {
      const hm = /^house([1-6])$/.exec(beat.move || '');
      if (hm) { if (!a.home) { await this.walkStreet(+hm[1]); this.directShot(beat, a, Number.isFinite(bi) ? bi : -1); } beat = { ...beat, move: null }; if (action === 'walk' || action === 'run') action = beat.line ? 'talk' : 'idle'; }
    }
    if (this.cabin) {
      if (['stand', 'walk', 'run'].includes(action) || beat.move) { this.standUp(a); if (action === 'stand') action = beat.line ? 'talk' : 'idle'; }
      else if (action === 'sit') { this.sitDown(a); action = beat.line ? 'talk' : 'idle'; }
    }
    if (this.cabin) this.cabinShot(a);
    if (OBJECT_ACTIONS.includes(action) && !a.ride) {
      action = await this.useObject(a, action, beat.object);
      beat = { ...beat, move: null };
      this.watch(a, 1.4);
      if (action === 'idle' && beat.line) action = 'talk';
    } else if (a.carrying) {
      if (action === 'walk' || action === 'run') action = 'carry';
    }
    if (action === 'knock') [0.25, 0.55, 0.85].forEach((d) => this.later(d, () => this.sfx('thud')));
    // stand still to talk/explain: a walk/run with nowhere to go becomes talk/idle
    if (ACTION_INFO[action]?.move && !beat.move && !['dribble', 'bounce', 'sprint', 'carry'].includes(action)) action = beat.line ? 'talk' : 'idle';

    let moveTime = 0;
    const faceBoard = !!this.boardRect && action === 'point';
    let houseDest = null;
    if (beat.move && this.houseGeo && !a.ride) { const hm = this.houseGeo.find(beat.move); if (hm) { if (hm.floor !== (a.floor || 0)) await this.climbStairs(a, hm.floor); houseDest = hm.x; } }
    if (beat.move) {
      const dest = houseDest ?? this.destFor(a, beat.move, target), dist = abs(dest - a.x);
      if (dist > 24) {
        const act = ACTION_INFO[action]?.move ? action : 'walk';
        moveTime = max(0.7, dist / ACTION_INFO[act].speed);
        a.move = { from: a.x, to: dest, t: 0, dur: moveTime }; action = act; a.flip = dest < a.x;
      } else { if (target) a.flip = target.x < a.x; if (ACTION_INFO[action]?.move) action = beat.line ? 'talk' : 'idle'; }
    } else if (faceBoard) a.flip = this.boardRect.x < this.W / 2;
    else if (target) a.flip = target.x < a.x;
    else if (this.boardRect) a.flip = this.boardRect.x < this.W / 2;
    // presenter layout: look at the camera, turn and point when a card pops up
    const seq = ++this.beatSeq; a.seq = seq;
    let pointing = false;
    if (this.presenter) {
      if (!beat.move) {
        a.flip = false; a.gaze = 0; a.aim = 0;
        const o = beat.target && this.actors.get(beat.target);
        if (o) { a.flip = o.x < a.x; a.gaze = o.x < a.x ? -1 : 1; }
      } else a.gaze = 0;
      const rc = beat.card && this.cards[this.cardsShown];
      if (rc) {
        const side = rc.side === 'left' ? -1 : 1;
        a.flip = side < 0; a.gaze = side; pointing = true;
        a.aim = clamp(((this.groundY - 175 * this.charScale) - (rc.r.y + rc.r.h / 2)) / 380, -0.45, 0.8);
        if (action === 'talk' || action === 'idle') action = 'point';
      }
    }
    if (beat.vo && action === 'idle') action = { excited: 'cheer', surprised: 'surprised', angry: 'angry', sad: 'cry', worried: 'scared', scared: 'scared', proud: 'cheer', curious: 'think' }[beat.emotion] || action;
    this.setAction(a, action);
    if (beat.motion) a.motion = { keys: beat.motion.keys, loop: beat.motion.loop, t0: this.time };
    if (this.presenter && beat.card && this.cards[this.cardsShown]) this.later(0.18, () => this.revealNext());
    if (pointing) this.later(1.6, () => { if (a.seq === seq) { a.gaze = 0; a.aim = 0; a.flip = false; if (a.action === 'point') this.setAction(a, 'talk'); } });

    const emo = beat.emotion || (beat.line ? (/!\s*$/.test(beat.line) ? 'excited' : /\?\s*$/.test(beat.line) ? 'curious' : null) : null);
    a.emotion = emo;
    const listeners = [];
    if (beat.line && !beat.vo) for (const o of this.here()) if (o !== a && o.action === 'idle' && !o.emotion) { o.emotion = 'listen'; listeners.push(o); }

    let speech = 0;
    const pz = beat.pause != null ? +beat.pause : (this.cine.on && beat.line && (/^\s*(hmm|well|um|uh|but|so)\b|\.\.\.|…/i.test(beat.line) || ['sad', 'worried', 'curious', 'sly', 'scared', 'nervous'].includes(emo)) ? 0.1 : 0);
    if (pz > 0 && !moveTime) await this.sleep(Math.min(pz, 0.35));
    if (beat.line) {
      this.overlay.line = { text: beat.line, t0: performance.now() / 1000, dur: estimate(beat.line) };
      const buf = voice.buffers.get(key);
      if (buf) { speech = voice.play(buf); a.speaking = true; const [from, to] = spoken(buf, speech); this.overlay.line.t0 = performance.now() / 1000 + from; this.overlay.line.dur = to - from; this.overlay.line.timed = true; }
      else { speech = voice.fallback(beat.line, a.id); voice.silent++; a.speaking = false; }
      if (!this.overlay.line.timed) this.overlay.line.dur = speech || 1.5;
      if (beat.vo) { a.speaking = false; a.line = null; }
      else { a.line = { text: beat.line, t0: this.time, dur: speech || 1.5 }; this.speaker = a; a.fakeMouth = !buf; if (!buf) a.speaking = true; }
    }

    this.beatSfx(beat, a, speech);
    if (beat.line && this.cine.on && !this.presenter && !this.cabin && !OBJECT_ACTIONS.includes(beat.action) && !beat.camera && !isStunt(beat) && speech > 1.7) this.later(speech * 0.52, () => { if (a.seq === seq) this.recut(a); });
    if (beat.line && /!\s*$/.test(beat.line) && !beat.reaction) {
      this.shake = 0.55;
      const l = listeners[0];
      if (l) this.later(speech * 0.6, () => { if (!this.aborted && l.present && !l.move) { this.setAction(l, 'surprised'); this.later(0.8, () => { if (l.action === 'surprised') this.setAction(l, 'idle'); }); } });
    }
    if (beat.reaction) {
      this.sleep(0.34).then(() => {
        if (this.aborted) return;
        const r = this.actors.get(beat.reaction.character); if (!r) return;
        r.flip = a.x < r.x; this.setAction(r, beat.reaction.action);
        this.shake = 1; this.sfx('thud');
        if (['hit', 'knockout'].includes(beat.reaction.action) && !beat.fx) this.fx.add({ type: 'word', text: ['POW!', 'BAM!', 'WHACK!', 'BOOM!'][Math.floor(Math.random() * 4)], at: 'center' }, this.time, 1);
      });
    }

    if (this.board) {
      const total = boardItemCount(this.board);
      if (beat.reveal != null) this.shownTarget = min(total, beat.reveal);
      else if (beat.line) this.shownTarget = min(total, this.shownTarget + 1);
    }

    const info = ACTION_INFO[action] || {};
    let dur;
    if (beat.line) dur = max(speech + 0.06, moveTime, driveTime);
    else if (moveTime || driveTime) dur = max(moveTime, driveTime + 0.2);
    else if (info.loop) dur = Math.min(beat.duration, 1.2);
    else dur = (info.dur || 0.8) + (info.hold ? 0.9 : 0.15);
    if (beat.reaction) dur = max(dur, 1.05);
    if (beat.fx) { dur = max(dur, this.fx.need(beat.fx)); this.fx.add(beat.fx, this.time, dur); this.fxSounds(beat.fx, dur); }

    await this.sleep(dur);
    if (bp && bp.reaction && !this.aborted && this.cine.on) {
      const l = bp.listener && this.actors.get(bp.listener) || target;
      if (l && l !== a && l.present && !ACTION_INFO[l.action]?.move) {
        const rid = bp.reaction.id === 'laugh' ? 'laugh' : 'surprised';
        l.flip = a.x < l.x; this.setAction(l, rid); await this.sleep(0.4);
        if (!this.aborted && l.action === rid) this.setAction(l, 'idle');
      }
    }
    this.overlay.line = null; a.speaking = false; a.line = null; if (this.speaker === a) this.speaker = null; a.emotion = null; if (this.presenter && a.seq === seq) { a.gaze = 0; a.aim = 0; } listeners.forEach((o) => { if (o.emotion === 'listen') o.emotion = null; });
    if (!this.aborted && info.move) this.setAction(a, a.air ? 'hover' : a.carrying ? 'carry' : 'idle');
  }

  async run(script, voice, onProgress) {
    this.aborted = false;
    const total = script.scenes.reduce((n, s) => n + s.beats.length, 0) + 1; let done = 0;
    this.overlay.fade = 0; this.overlay.fadeTarget = 0; this.overlay.end = null; this.history = []; this.overlay.rewind = null;
    this.keepHistory = script.scenes.some((s) => s.transition === 'rewind');
    this.scriptStyle = script.style || 'puppet'; this._hook = true;
    this.setupScene(script.scenes[0]);
    this.overlay.title = ''; this.overlay.caption = ''; onProgress?.(++done / total);

    for (let si = 0; si < script.scenes.length; si++) {
      if (this.aborted) return false;
      const sc = script.scenes[si];
      if (si > 0) {
        this.cards.forEach((c, i) => { if (c.shownAt != null) c.clearAt = this.time + i * 0.06; });
        this.fx.items.forEach((it) => { it.ending ||= this.time; });
        if (this.cards.length) await this.sleep(0.45);
        const cols = ['#7c5cff', '#ff8a3d', '#12b886', '#ff5d8f', '#3b82f6'];
        const kind = sc.transition === 'rewind' && this.history.length > 3 ? 'rewind' : this.cine.on && !this.presenter ? (normTransition(sc.transition) === 'smash' ? 'smash' : 'cut') : 'wipe';   // hard cuts: no black gaps or ghost stripes
        if (kind === 'rewind') {
          this.sfx('scratch'); this.overlay.line = null;
          this.overlay.rewind = { t0: this.time, dur: 1.5, frames: this.history }; this.keepHistory = false; await this.sleep(1.5); this.overlay.rewind = null; this.history = []; this.swap(sc);
        } else if (kind === 'wipe') { this.sfx('whoosh'); this.overlay.wipe = { t: 0, dur: 0.9, color: cols[si % cols.length] }; await this.sleep(0.45); this.swap(sc); await this.sleep(0.45); }
        else if (kind === 'cut') { this.sfx('whoosh'); this.swap(sc); }
        else {
          let snap = null;
          if (kind === 'dissolve') { try { snap = document.createElement('canvas'); snap.width = this.W; snap.height = this.H; snap.getContext('2d').drawImage(this.ctx.canvas, 0, 0); } catch { snap = null; } }
          const dur = kind === 'smash' ? 0.24 : kind === 'dissolve' ? 0.9 : 1.0;
          if (kind === 'whip' || kind === 'smash') this.sfx('whoosh'); else if (kind === 'dissolve') this.sfx('whoosh');
          this.overlay.trans = { kind: snap || kind !== 'dissolve' ? kind : 'fade', t: 0, dur, snap };
          await this.sleep(kind === 'dissolve' ? 0.02 : dur / 2); this.swap(sc); await this.sleep(kind === 'dissolve' ? dur : dur / 2);
        }
      }
      if (si) this.sfx('pop');
      await this.sleep(0.02);
      const sceneT0 = this.time;
      for (let bi = 0; bi < sc.beats.length; bi++) {
        if (this.aborted) return false;
        await this.runBeat(sc.beats[bi], `${si}:${bi}`, voice);
        onProgress?.(++done / total);
      }
      if (sc.targetDur) { const rest = sc.targetDur - (this.time - sceneT0); if (rest > 0.3) await this.sleep(Math.min(rest, 8)); }
      await this.sleep(0.05);
    }
    if (this.endCfg && !this.aborted) {
      this.overlay.line = null; this.cards.forEach((c) => { if (c.shownAt != null) c.clearAt = this.time; });
      this.overlay.end = { t0: this.time, cfg: this.endCfg }; this.sfx('whoosh');
      this.later(1.0, () => this.sfx('pop')); this.later(2.0, () => { this.sfx('pop'); this.sfx('ding'); this.sfx('sparkle'); });
      await this.sleep(END_DURATION); this.overlay.end = null;
    }
    this.overlay.fadeTarget = 1; await this.sleep(0.6); this.overlay.fadeTarget = 0;
    return !this.aborted;
  }
}

function estimate(text) { return Math.max(0.9, text.trim().split(/\s+/).length * 0.3); }
/** where the speech starts and ends inside a voice clip (voice files often begin and end with silence) */
function spoken(buf, played) {
  if (!buf.getChannelData) return [0, played];
  const d = buf.getChannelData(0), n = d.length; let a = 0, b = n - 1;
  while (a < n - 1 && Math.abs(d[a]) < 0.02) a += 16; while (b > a && Math.abs(d[b]) < 0.02) b -= 16;
  const k = played / n; return b > a ? [a * k, b * k] : [0, played];
}

Object.assign(Stage.prototype, interactions);
