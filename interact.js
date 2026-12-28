/* Toonforge living world: walking from house to house along the town street, sitting in the plane's rows,
   and picking up, carrying, pushing and touching the objects in a scene. These are added to the Stage. */
import { STREET, CABIN } from './scenery.js';
import { ACTION_INFO } from './rig.js';
import { objectInfo } from './objects.js';

const { abs, min, max, sin } = Math;
const ease = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
export const OBJECT_ACTIONS = ['pickup', 'carry', 'putdown', 'push', 'touch', 'lift'];
const CAN_SIT = (a) => !(a.ch?.look?.serpent || a.ch?.look?.beast || (a.ch?.look?.size || 1) > 1.4);

export const interactions = {
  /** called at the end of setupScene */
  setupLiving(sc) {
    this.scroll = 0; this.pan = null; this.street = false; this.cabin = false;
    for (const a of this.actors.values()) { a.home = null; a.seated = false; a.carrying = null; a.seat0 = null; }
    for (const p of this.props || []) p.heldBy = null;
    const handled = new Set((sc.beats || []).filter((b) => OBJECT_ACTIONS.includes(b.action)).map((b) => b.object));
    for (const p of this.props || []) p.handled = handled.has(p.object);
    if (this.presenter || this.houseGeo) return;
    const here = [...this.actors.values()].filter((a) => a.present);
    if (sc.background === 'town') {
      this.street = true;
      const used = {};
      for (const a of here) { const n = sc.homes?.[a.id]; if (n) { a.home = { n, side: used[n] ? 0 : 1 }; used[n] = true; } }
      const walkers = here.filter((a) => !a.home);
      walkers.forEach((a, i) => { a.x = this.W * (walkers.length === 1 ? 0.3 : 0.16 + (0.3 * i) / (walkers.length - 1)); a.flip = false; a.z = a.zb = i % 2 ? -0.15 : 0.1; });
      this.placeNeighbours();
    } else if (sc.background === 'planecabin') {
      this.cabin = true; let n = 0;
      const speakers = new Set((sc.beats || []).map((b) => b.character));
      for (const a of here.sort((p, q) => speakers.has(q.id) - speakers.has(p.id))) {
        if (!CAN_SIT(a)) { a.x = this.W / 2; a.z = a.zb = -0.35; continue; }
        // front row first: the two aisle seats, then the two window seats, then the rows behind
        const row = Math.floor(n / 4), col = (row % 2 ? [0, 3, 1, 2] : [1, 2, 0, 3])[n % 4]; n++;
        a.seat0 = { x: CABIN.seats[col], Z: CABIN.rows[min(row, CABIN.rows.length - 1)] };
        this.sitDown(a);
      }
    }
  },
  sitDown(a) {
    if (!a.seat0) return;
    const D = this.H * 1.55, s = D / (D - a.seat0.Z);
    a.seated = true; a.move = null; a.z = a.zb = (s - 1) / 0.3; a.x = this.W / 2 + a.seat0.x; a.flip = a.seat0.x > 0;
  },
  standUp(a) { if (!a.seated) return; a.seated = false; a.x = this.W / 2 + (a.seat0.x > 0 ? 40 : -40); a.z = a.zb = max(-0.6, a.z); },

  /* ----- the town street ----- */
  placeNeighbours() {
    for (const a of this.actors.values()) {
      if (!a.home) continue;
      a.x = this.W * (a.home.side ? 0.74 : 0.55) + (a.home.n - 1) * STREET - this.scroll; a.z = a.zb = -0.1;
      a.present = a.x > -this.W * 0.3 && a.x < this.W * 1.3; if (!a.move) a.flip = true;
    }
  },
  updateLiving(dt) {
    if (!this.street) return;
    const p = this.pan;
    if (p) {
      p.t += dt; this.scroll = p.from + (p.to - p.from) * ease(p.t / p.dur);
      if ((this.stepT = (this.stepT || 0) - dt) <= 0) { this.sfx('step'); this.stepT = 0.3; }
      if (p.t >= p.dur) { this.scroll = p.to; this.pan = null; }
    }
    this.placeNeighbours();
  },
  /** the walkers stroll along the pavement to house n while the camera goes with them */
  async walkStreet(n) {
    const to = (max(1, min(6, n)) - 1) * STREET; if (abs(to - this.scroll) < 10) return;
    const walkers = [...this.actors.values()].filter((a) => !a.home && a.present), dur = max(1.6, (abs(to - this.scroll) / STREET) * 2.1);
    for (const a of walkers) { a.flip = to < this.scroll; this.setAction(a, a.carrying ? 'carry' : 'walk'); }
    this.follow = null; this.mv = null; this.camT = { z: 1.25, cx: this.W * 0.46, cy: this.groundY - 150 * this.charScale, roll: 0 };
    this.pan = { from: this.scroll, to, t: 0, dur };
    await this.sleep(dur + 0.05);
    for (const a of walkers) { this.setAction(a, a.carrying ? 'carry' : 'idle'); a.flip = false; }
  },

  /** the camera stays with someone who is busy doing something */
  watch(a, zoom = 1.3) {
    this.mv = null; this.fgId = null; this.camRate = 4;
    this.camT = { z: zoom, cx: a.x, cy: this.groundY - 120 * this.charScale, roll: 0 }; this.follow = a.id;
  },
  /** plane shots: close enough to see the face, wide enough to see the rows of seats */
  cabinShot(a) {
    const q = this.proj(a.x, a.z || 0), back = a.seated && a.seat0.Z < -100;
    this.mv = null; this.fgId = null; this.follow = null;
    this.camT = { z: back ? 2.05 : 1.7, cx: q.x, cy: q.y - this.hcOf(a, q) * 0.7, roll: 0 }; this.cam = { ...this.camT };
  },

  /* ----- touching the world ----- */
  findProp(id) { return (this.props || []).find((p) => p.object === id && !p._veh && !p.heldBy) || (this.props || []).find((p) => p.object && !p._veh && !p.heldBy); },
  propScreenX(p) { return this.propState(p).q.x - (this.street ? this.scroll : 0); },
  async walkTo(a, x) {
    const dist = abs(x - a.x); if (dist < 20) return;
    const dur = max(0.35, dist / 260); a.flip = x < a.x; this.setAction(a, 'walk'); a.move = { from: a.x, to: x, t: 0, dur };
    await this.sleep(dur + 0.03); a.move = null;
  },
  /** put a prop down (or push it) at a screen position */
  placeProp(p, x) { const [lo, hi] = this.range; p.at = (x + (this.street ? this.scroll : 0) - lo) / (hi - lo); p.to = null; p._t0 = null; },
  /** walk up to an object and pick it up, push it, touch it or set it down; returns the action to keep playing */
  async useObject(a, action, id) {
    this.standUp(a);
    if (action === 'putdown') {
      const p = (this.props || []).find((q) => q.heldBy === a.id); if (!p) return 'idle';
      this.setAction(a, 'putdown'); await this.sleep(0.45);
      p.heldBy = null; a.carrying = null; this.placeProp(p, a.x + (a.flip ? -110 : 110)); p.handled = true; this.sfx('thud');
      await this.sleep(0.4); return 'idle';
    }
    if (action === 'carry' && a.carrying) return 'carry';
    const p = this.findProp(id); if (!p) return action === 'lift' ? 'lift' : 'idle';
    const px = this.propScreenX(p), side = a.x <= px ? 1 : -1;
    const half = min(70, ((objectInfo(p.object)?.w || 90) * (p.scale || 1)) / 2);
    p.handled = true; this.watch(a);
    await this.walkTo(a, px - side * (action === 'push' ? half + 45 : 85));
    a.flip = side < 0;
    if (action === 'push') {
      this.sfx('slide'); this.watch(a);
      const dur = 1.4, far = side * 190, from = a.x;
      this.setAction(a, 'push'); a.move = { from, to: from + far, t: 0, dur }; a.pushing = { p, off: px - from };
      await this.sleep(dur); a.pushing = null; a.move = null; return 'idle';
    }
    if (action === 'touch') {
      this.setAction(a, 'touch'); await this.sleep(0.35);
      p.wobble = this.time; this.sfx('boing'); await this.sleep(0.7); return 'idle';
    }
    this.setAction(a, 'pickup'); await this.sleep(0.55);
    p.heldBy = a.id; a.carrying = p.object; this.sfx('pop');
    await this.sleep(0.4);
    return action === 'lift' ? 'lift' : 'carry';
  },
  /** where a held or wobbling object is drawn; returns the changes to its 3D entry */
  heldProp(p, e) {
    if (p.heldBy) {
      const a = this.actors.get(p.heldBy); if (!a || !a.present) { p.heldBy = null; return e; }
      const q = this.proj(a.x, a.z || 0), h = this.hcOf(a, q), over = a.action === 'lift', info = objectInfo(p.object);
      const big = max(info?.w || 100, info?.h || 100) * e.scale, k = min(1, (h * (over ? 1.3 : 0.5)) / big);
      return { ...e, scale: e.scale * k, x: q.x + (over ? 0 : (a.flip ? -1 : 1) * h * 0.22), y: q.y - (a.fy || 0) - h * (over ? 1.12 : 0.3), z: (a.z || 0) * 4 + 70, lift: 0, shadow: false, front: true };
    }
    if (p.handled) {
      const info = objectInfo(p.object), h = this.hcOf(this.actors.values().next().value || {}, this.proj(0, this.propDepth(p))), big = max(info?.w || 100, info?.h || 100) * e.scale;
      if (big > h * 0.55) e = { ...e, scale: e.scale * (h * 0.55) / big };
    }
    if (p.wobble != null) { const t = this.time - p.wobble; if (t < 0.8) return { ...e, y: e.y - abs(sin(t * 12)) * 40 * (1 - t / 0.8), shadow: false }; p.wobble = null; }
    return e;
  },
};
for (const a of OBJECT_ACTIONS) ACTION_INFO[a] ||= { loop: 1 };
