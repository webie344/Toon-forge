import { MODELS, buildModel } from './models.js';
import { PB } from './puppet3d.js';
/* Toonforge 3D cast renderer: draws every on-stage character with three.js into a transparent canvas
   that the 2D stage then composites. If three.js cannot load, the app says so and makes no video. */
import { createKit } from './puppet3d.js';
import { CAST_BY_ID } from './cast.js';
import { createWorld } from './world3d.js';
import { ROOM_TYPES, FURN } from './house.js';
import { buildSet, SET_NAMES, SKIES } from './set3d.js';

const HAT_DEFAULTS = {
  straw: ['#e0b95e', '#c0392b'], cap: ['#3b82f6', '#1f3f99'], hardhat: ['#ffc933', '#ffc933'], chef: ['#ffffff', '#ffffff'], graduation: ['#2c3347', '#ffc933'], crown: ['#ffc933', '#ffc933'],
  police_cap: ['#1f2d52', '#ffd23f'], cowboy: ['#8a5a33', '#5b3a22'], wizard: ['#3b4a9a', '#ffd84d'], beanie: ['#e5484d', '#ffffff'], fedora: ['#6b5030', '#2a1f12'], helmet: ['#4b5a2e', '#2f3a22'],
  fire_helmet: ['#e5484d', '#ffd23f'], pirate: ['#1b1b1f', '#ffffff'], beret: ['#e5484d', '#e5484d'], boonie: ['#c9b46a', '#8a7a42'], tophat: ['#1b1b1f', '#7a1f3d'],
};
const { PI } = Math;
const PX = 112;              // pixels per metre at stage scale 1 (stage passes its own scale on top)

export async function loadThree() {
  try { return await import('three'); } catch (e) { console.warn('[toonforge] three.js unavailable, ', e); return null; }
}

export class Cast3D {
  constructor(THREE, W, H, renderer = null) {
    this.T = THREE; this.W = W; this.H = H; this.kit = createKit(THREE);
    this.renderer = renderer || new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio?.(1); this.renderer.setSize(W, H, false); this.renderer.setClearColor?.(0x000000, 0);
    this.canvas = this.renderer.domElement;
    this.scene = new THREE.Scene();
    const soft = globalThis.__TF_DETAILED !== false;
    this.scene.add(new THREE.HemisphereLight(soft ? 0xcfd4ff : 0xffffff, soft ? 0xa87450 : 0x9aa0bd, soft ? 1.55 : 1.3));
    const d = new THREE.DirectionalLight(soft ? 0xffe3bd : 0xffffff, soft ? 2.5 : 2.2); d.position.set(-520, 640, 800); this.scene.add(d);
    const r = new THREE.DirectionalLight(soft ? 0xffa24a : 0xbfd6ff, soft ? 1.8 : 0.8); r.position.set(600, 260, -300); this.scene.add(r);
    this.camera = new THREE.OrthographicCamera(0, W, 0, -H, -9000, 9000); this.camera.position.set(0, 0, 1000);
    this.puppets = new Map();
    try { this.world = createWorld(THREE); } catch (e) { console.warn('[toonforge] 3D world kit failed', e); this.world = null; }
    this.wm = new Map(); this.houses = new Map();
  }

  /** a cached 3D model (vehicle, house piece, prop) */
  model(kind, id) {
    if (!this.world) return null; const key = kind + ':' + id; let m = this.wm.get(key);
    if (m === undefined) { try { m = this.world.build(id); } catch (e) { console.warn('[toonforge] could not build 3D ' + id, e); m = null; } if (m) { m.root.visible = false; this.scene.add(m.root); } this.wm.set(key, m || null); }
    return m;
  }
  /** place one world entity {k:'veh', id, x, y, z, scale, dir, yaw, lift, door, odo, t, moving} */
  place(e) {
    if (e.k === 'house' || e.k === 'set') {
      e.dt = this._dt;
      const key = e.k === 'set' ? 'set:' + e.name + ':' + e.W : e.geo; let m = this.houses.get(key);
      if (!m) { for (const [kk, o] of [...this.houses]) if ((typeof kk === 'string') === (e.k === 'set')) { this.scene.remove(o.root); this.houses.delete(kk); } try { m = e.k === 'set' ? this.world.setPiece(e.name, e.W) : this.world.house(e.geo, ROOM_TYPES, FURN); if (!m) m = { root: new this.T.Group(), doorPivots: [] }; } catch (er) { console.warn('[toonforge] 3D house failed', er); m = { root: new this.T.Group(), doorPivots: [] }; } this.scene.add(m.root); this.houses.set(key, m); }
      m.root.visible = true; this.world.placeHouse(m, e); return;
    }
    if (e.k === 'prop' && MODELS.has(e.id)) { this.placeModel(e); return; }
    const m = this.model(e.k, e.id); if (!m) return;
    const r = m.root, th = e.yaw ?? 0.4; r.visible = true; r.scale.setScalar(e.scale);
    r.rotation.y = e.dir < 0 ? PI + th : -th;
    r.position.set(e.x, -e.y + ((e.lift || 0) - (m.liftBase || 0)) * e.scale, e.z);
    this.world.pose(m, e);
  }

  /** an AI-built thing standing on the ground (2 pixels per unit at scale 1); it is kept behind the actors */
  placeModel(e) {
    const key = 'm:' + e.id + (e.slot || ''); let m = this.wm.get(key);
    if (!m) {
      const pb = new PB(this.T); if (!buildModel(pb, e.id, 2, 'ground')) return;
      const mesh = new this.T.Mesh(pb.geometry(), new this.T.MeshPhongMaterial({ vertexColors: true, shininess: 30, side: this.T.DoubleSide })); mesh.frustumCulled = false;
      m = { root: new this.T.Group() }; m.root.add(mesh); this.scene.add(m.root); this.wm.set(key, m);
    }
    const def = MODELS.get(e.id), r = m.root; r.visible = true; r.scale.setScalar(e.scale); r.rotation.y = e.dir < 0 ? -0.22 : 0.22;
    const half = (def.box.hi[2] - def.box.lo[2] + def.w * 0.22) * e.scale;
    r.position.set(e.x, -e.y + (e.lift || 0) * e.scale, e.front ? 150 + half : -90 - half);
  }

  /** draws a real 3D background into this.canvas; false = no set for this name. view = the stage camera {cx, cy, z} */
  renderSet(name, view, groundY, drift = 0, info = {}) {
    drift += info.scroll || 0;
    if (!SET_NAMES.includes(name)) return false;
    const T = this.T, { W, H } = this, D = Math.round(H * 1.55), h = Math.round(H * 0.27);
    try {
      this.sets ||= new Map(); const key = `${name}|${W}x${H}`; let s = this.sets.get(key);
      if (!s) {
        const scene = new T.Scene(), sky = SKIES[name];
        if (sky && T.Fog) scene.fog = new T.Fog(sky[1], D + 1300, D + 7000);
        const soft = globalThis.__TF_DETAILED !== false;
        scene.add(new T.HemisphereLight(soft ? 0xc4ccff : 0xffffff, soft ? 0x9a6c48 : 0x8d8468, soft ? 1.45 : 1.5));
        const sun = new T.DirectionalLight(soft ? 0xffdcae : 0xfff1d6, soft ? 2.2 : 1.9); sun.position.set(soft ? -900 : -700, soft ? 1000 : 1300, 900); scene.add(sun);
        if (soft) { const back = new T.DirectionalLight(0xff9a4a, 0.7); back.position.set(800, 500, -700); scene.add(back); }
        const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), built = buildSet(name, W, D);
        for (const [pb, casts] of [[built.flat, false], [built.cast, true]]) {
          if (!pb.v) continue; pb.three = T; const m = new T.Mesh(pb.geometry(), mat); m.frustumCulled = false; m.castShadow = casts; m.receiveShadow = true; scene.add(m);
        }
        if (globalThis.__TF_SHADOWS && sun.shadow && this.renderer.shadowMap) {
          this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = T.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008;
          const c = sun.shadow.camera; c.left = -1900; c.right = 1900; c.top = 1900; c.bottom = -1900; c.near = 100; c.far = 6000; c.updateProjectionMatrix();
        }
        const cam = new T.PerspectiveCamera((2 * Math.atan(H / 2 / D) * 180) / Math.PI, W / H, 20, 14000);
        const anims = (built.anims || []).filter((a) => a.pb.v).map((a) => {
          a.pb.three = T;
          const am = a.glow ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false, ...(a.opacity != null ? { transparent: true, opacity: a.opacity, depthWrite: false, blending: T.AdditiveBlending } : {}) }) : mat;
          const m = new T.Mesh(a.pb.geometry(), am); m.frustumCulled = false; m.castShadow = a.casts; scene.add(m); return { m, update: a.update };
        });
        s = { scene, cam, anims }; this.sets.set(key, s);
      }
      const z = Math.max(1, view.z || 1), yH = groundY - h, x = Math.min(W - W / z, Math.max(0, view.cx - W / (2 * z))), y = view.cy - H / (2 * z) + (H / 2 - yH);
      s.cam.position.set(drift, h, D); s.cam.setViewOffset(W, H, x, y, W / z, H / z); s.cam.updateProjectionMatrix();
      for (const a of s.anims) a.update(a.m, info.t || 0, info);
      this.renderer.render(s.scene, s.cam); return true;
    } catch (e) { console.warn('[toonforge] 3D background failed, using the painting', e); return false; }
  }

  resize(w, h) { this.W = w; this.H = h; this.renderer.setSize(w, h, false); }

  /** forget cached puppets (after custom characters change) */
  reset() { for (const p of this.puppets.values()) this.scene.remove(p.root); this.puppets.clear(); }
  /** after the character style changes: rebuild actors and places */
  restyle() { this.reset(); this.sets = null; }

  puppetFor(id, hat, slot = '') {
    const key = `${id}|${hat || ''}|${slot}`; let p = this.puppets.get(key); if (p) return p;
    const c = CAST_BY_ID.get(id); if (!c) return null;
    const look = { ...c.look };
    if (hat && hat !== look.hat) { const d = HAT_DEFAULTS[hat] || ['#3b82f6', '#ffc933']; look.hat = hat; look.hatC = d[0]; look.hat2 = d[1]; }
    p = new this.kit.Puppet(look, { rig: globalThis.__TF_DETAILED !== false }); p.root.visible = false; this.scene.add(p.root); this.puppets.set(key, p); return p;
  }

  /** No two bodies may ever share space: whenever two overlap on screen, the nearer one is moved wholly in front of
   *  the other. The camera is orthographic, so depth changes nothing about size or position, only who covers whom. */
  separate(heads, world) {
    const T = this.T;
    // props and vehicles are solid: a body cutting into one is brought wholly in front of it
    const solids = [];
    for (const e of world || []) {
      let m = null;
      if (e.k === 'veh') m = this.wm.get('veh:' + e.id);
      else if (e.k === 'prop' && !e.front && !(e.lift >= 30) && !String(e.slot || '').startsWith('lift')) m = this.wm.get(MODELS.has(e.id) ? 'm:' + e.id + (e.slot || '') : 'prop:' + e.id);
      if (m && m.root.visible) solids.push(new T.Box3().setFromObject(m.root));
    }
    for (const h of heads) {
      if (h.seated) continue;
      const box = new T.Box3().setFromObject(h.p.root), z0 = h.p.root.position.z;
      for (const s of [...solids].sort((a, b) => a.min.z - b.min.z)) {
        const hit = box.min.x < s.max.x && box.max.x > s.min.x && box.min.y < s.max.y && box.max.y > s.min.y && box.min.z < s.max.z + 8;
        if (!hit) continue;
        const d = s.max.z + 8 - box.min.z; h.p.root.position.z += d; box.min.z += d; box.max.z += d;
      }
      if (h.p.root.position.z !== z0) { h.z = h.p.root.position.z; h.p.root.updateMatrixWorld(true); }
    }
    const was = this.front || new Map(), now = new Map(), placed = [];
    const list = heads.filter((h) => !h.seated).map((h, i) => ({ h, i, box: new T.Box3().setFromObject(h.p.root) }));
    // a pair that was already overlapping keeps its order, so nobody pops from behind to in front halfway past
    list.sort((a, b) => { const k = was.get(a.h.key + '>' + b.h.key); if (k) return 1; if (was.get(b.h.key + '>' + a.h.key)) return -1; return a.h.z - b.h.z || a.i - b.i; });
    for (const it of list) {
      let shift = 0; const under = [];
      for (const o of placed) if (it.box.min.x < o.box.max.x && it.box.max.x > o.box.min.x) { under.push(o); shift = Math.max(shift, o.box.max.z + 8 - it.box.min.z); }
      for (const o of under) now.set(it.h.key + '>' + o.h.key, true);
      if (shift > 0) { it.h.p.root.position.z += shift; it.box.min.z += shift; it.box.max.z += shift; it.h.p.root.updateMatrixWorld(true); }
      placed.push(it);
    }
    this.front = now;
  }

  /** items: [{id, x, y, scale, flip, action, t, mouth, emotion, energy, gaze, aim, held, hat, facing, z}] ; cam {cx,cy,z} */
  beginFrame() { this.frame = (this.frame || 0) + 1; }
  /** pass=true: another render in the same frame (depth-of-field layers) - does not advance the frame counter */
  render(items, cam, dt = 0.016, pass = false, world = null) {
    if (!pass) this.frame = (this.frame || 0) + 1;
    const { W, H } = this, z = cam.z, c = this.camera;
    c.left = cam.cx - W / (2 * z); c.right = cam.cx + W / (2 * z); c.top = -(cam.cy - H / (2 * z)); c.bottom = -(cam.cy + H / (2 * z)); c.updateProjectionMatrix?.();
    for (const p of this.puppets.values()) p.root.visible = false;
    for (const m of this.wm.values()) if (m) m.root.visible = false;
    for (const m of this.houses.values()) m.root.visible = false;
    this._dt = dt; if (world) for (const e of world) this.place(e);
    const heads = []; this.measured = this.measured || new Map();
    items.forEach((it, i) => {
      const p = this.puppetFor(it.id, it.hat, it.slot); if (!p) return;
      const k = PX * (it.scale || 1) * p.sc, front = it.facing === 'front', yaw = front ? 0.42 : (it.yaw ?? 0.8);
      const headYaw = front ? (it.flip ? 1 : -1) * yaw * 0.9 : (it.flip ? 1 : -1) * 0.22;
      p.root.visible = true; p.root.scale.setScalar(k);
      const pose = p.pose(it.action, it.t, { emotion: it.emotion, energy: it.energy, aim: it.aim }, { flip: !!it.flip, mouth: it.mouth, yaw, headYaw, gaze: it.gaze, held: it.held, seat: it.seat, seatK: it.seatK, carry: it.carry, front, motion: it.motion, viseme: it.viseme, listen: it.emotion === 'listen' });
      p.root.position.set(it.x + (it.flip ? -1 : 1) * pose.dx * (it.scale || 1), -it.y, (it.z ?? i) * 4);
      p.smooth(dt, p._last !== this.frame - 1); p._last = this.frame;
      heads.push({ id: it.id, slot: it.slot, pose, p, flip: !!it.flip, z: p.root.position.z, seated: !!it.seat, key: it.id + (it.slot || '') });
    });
    this.separate(heads, world);
    this.renderer.render(this.scene, c);
    const JN = ['hips', 'neck', 'head', 'uaL', 'uaR', 'faL', 'faR', 'hL', 'hR', 'thL', 'thR', 'shL', 'shR', 'ftL', 'ftR'];
    return heads.map(({ id, slot, pose, p, flip }) => {
      const e = p.j.head.matrixWorld.elements, joints = {};
      for (const n of JN) { const m = p.j[n]?.matrixWorld?.elements; if (m) joints[n] = [m[12], -m[13]]; }
      return { id, slot, pose, flip, joints, x: e[12], y: -e[13], r: 0.13 * p.O.hk * p.root.scale.x };
    });
  }
}
