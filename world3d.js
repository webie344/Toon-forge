/* Toonforge 3D world kit: real three.js models for vehicles, houses and props, built from the same cartoon primitives
   as the 3D puppets (vertex-coloured, cel-shaded, inked outline). Everything lives in the same scene as the actors,
   so a rider really sits inside the bike and a door really swings open.
   Units are stage pixels at scale 1.  x = forward, y = up, z = toward the camera. */
import { PB, shade } from './puppet3d.js';
import { robloxHouse } from './scenery.js';
import { drawObject, objectInfo } from './objects.js';

const { PI, sin, cos, min, max, abs } = Math;

/* ---------- raw geometry helpers (same {p,n,i} layout the PB builder eats) ---------- */
function fixWinding(g) {
  const I = g.i, P = g.p, N = g.n;
  for (let k = 0; k < I.length; k += 3) {
    const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3;
    const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
    const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
    if (cx * (N[a] + N[b] + N[c]) + cy * (N[a + 1] + N[b + 1] + N[c + 1]) + cz * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
  }
  return g;
}
/** rounded box with an absolute corner radius */
function rbox(w, h, d, r) {
  r = min(r, w / 2, h / 2, d / 2) * 0.999;
  const hx = w / 2, hy = h / 2, hz = d / 2, H = [hx, hy, hz], p = [], n = [], idx = [];
  const Kf = (hh) => [-hh, -hh + r * 0.3, -hh + r * 0.7, -hh + r, hh - r, hh - r * 0.7, hh - r * 0.3, hh], m = 8;
  const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  for (const [nn, u, v] of faces) {
    const b = p.length / 3;
    for (let a = 0; a < m; a++) for (let c = 0; c < m; c++) {
      const q = [0, 0, 0];
      for (let k = 0; k < 3; k++) q[k] = nn[k] ? nn[k] * H[k] : u[k] ? Kf(H[k])[a] : Kf(H[k])[c];
      const inn = q.map((x, k) => min(H[k] - r, max(-(H[k] - r), x))); let dd = q.map((x, k) => x - inn[k]); const l = Math.hypot(...dd) || 1; dd = dd.map((x) => x / l);
      p.push(inn[0] + dd[0] * r, inn[1] + dd[1] * r, inn[2] + dd[2] * r); n.push(dd[0], dd[1], dd[2]);
    }
    for (let a = 0; a < m - 1; a++) for (let c = 0; c < m - 1; c++) { const i0 = b + a * m + c, i1 = i0 + 1, i2 = i0 + m, i3 = i2 + 1; idx.push(i0, i2, i1, i1, i2, i3); }
  }
  return fixWinding({ p, n, i: idx });
}
const RB = new Map();
const rboxC = (w, h, d, r) => { const k = [w, h, d, r].map((v) => +v.toFixed(2)).join('|'); let g = RB.get(k); if (!g) RB.set(k, g = rbox(w, h, d, r)); return g; };

/** loft: sections along x, each an ellipse (ry, rz) centred at height y; ring angle 0 = toward the camera (+z), growing upward */
function loft(secs, a0 = 0, a1 = PI * 2, N = 16) {
  const p = [], idx = [], S = secs.length;
  for (const s of secs) for (let j = 0; j <= N; j++) { const a = a0 + (a1 - a0) * j / N; p.push(s.x, (s.y || 0) + s.ry * sin(a), s.rz * cos(a)); }
  const R = N + 1;
  for (let s = 0; s < S - 1; s++) for (let j = 0; j < N; j++) { const a = s * R + j, b = (s + 1) * R + j; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const nn = new Float32Array(p.length);
  for (let k = 0; k < idx.length; k += 3) {
    const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
    const e1 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], e2 = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
    const fx = e1[1] * e2[2] - e1[2] * e2[1], fy = e1[2] * e2[0] - e1[0] * e2[2], fz = e1[0] * e2[1] - e1[1] * e2[0];
    for (const q of [a, b, c]) { nn[q] += fx; nn[q + 1] += fy; nn[q + 2] += fz; }
  }
  const n = [];
  for (let k = 0; k < p.length; k += 3) { const l = Math.hypot(nn[k], nn[k + 1], nn[k + 2]) || 1; n.push(nn[k] / l, nn[k + 1] / l, nn[k + 2] / l); }
  // orient outward: compare with the direction away from the section centre
  const g = { p, n, i: idx }; let dot = 0;
  for (let s = 0; s < S; s++) for (let j = 0; j <= N; j++) { const k = (s * R + j) * 3; dot += n[k + 1] * (p[k + 1] - (secs[s].y || 0)) + n[k + 2] * p[k + 2]; }
  if (dot < 0) for (let k = 0; k < n.length; k++) n[k] = -n[k];
  return fixWinding(g);
}
const LF = new Map();
const loftC = (key, make) => { let g = LF.get(key); if (!g) LF.set(key, g = make()); return g; };

export const HALF_W = { bus: 51, school_bus: 51, limo: 45, train: 43, ship: 48, cargo_ship: 47, plane: 30, helicopter: 30, boat: 37, speedboat: 33, submarine: 37, hot_air_balloon: 30, rocket: 40, ufo: 70, truck: 48, fire_truck: 48, ambulance: 48, motorbike: 32, bicycle: 18, tricycle: 43, tractor: 51, horse_cart: 42, pickup: 46, van: 48, car: 42, taxi: 42, police_car: 42, jeep: 44 };
export const HALF_LEN = { race_car: 125, race_car_blue: 125, race_car_yellow: 125, bus: 150, school_bus: 150, limo: 150, train: 185, ship: 215, cargo_ship: 225, plane: 150, helicopter: 90, boat: 100, speedboat: 105, submarine: 150, hot_air_balloon: 60, rocket: 60, ufo: 100, truck: 140, fire_truck: 150, ambulance: 125, motorbike: 70, bicycle: 55, tricycle: 90, tractor: 80, horse_cart: 130, pickup: 116, van: 112 };
export const SEAT_Z = { ship: 34, cargo_ship: 0 };
export function createWorld(THREE) {
  const cache = new Map();
  /* ----- materials ----- */
  let toon, ink, glassM;
  const mats = () => {
    if (toon) return;
    const ramp = new THREE.DataTexture(new Uint8Array([140, 140, 140, 140, 165, 255, 255, 255]), 8, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
    toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: THREE.DoubleSide });   // anime cel shading
    ink = new THREE.MeshBasicMaterial({ color: '#1d1626', side: THREE.BackSide });
    glassM = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  };
  const outlineOf = (geo, w) => {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, acc = new Map(), key = (k) => Math.round(P[k] * 500) + ',' + Math.round(P[k + 1] * 500) + ',' + Math.round(P[k + 2] * 500);
    for (let k = 0; k < P.length; k += 3) { const q = key(k); let a = acc.get(q); if (!a) acc.set(q, a = [0, 0, 0]); a[0] += N[k]; a[1] += N[k + 1]; a[2] += N[k + 2]; }
    const out = new Float32Array(P.length);
    for (let k = 0; k < P.length; k += 3) { const a = acc.get(key(k)), l = Math.hypot(a[0], a[1], a[2]) || 1; out[k] = P[k] + a[0] / l * w; out[k + 1] = P[k + 1] + a[1] / l * w; out[k + 2] = P[k + 2] + a[2] / l * w; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(geo.index); return g;
  };
  /** one inked, cel-shaded mesh from a PB builder */
  const solid = (pb, w = 1.7) => {
    mats(); const g = new THREE.Group(), geo = pb.geometry(), m = new THREE.Mesh(geo, toon); g.add(m);
        return g;
  };
  const glassMesh = (pb) => { mats(); const m = new THREE.Mesh(pb.geometry(), glassM); m.renderOrder = 5; return m; };

  /* ----- a vehicle builder: body (opaque), glass (see-through), and animated parts ----- */
  class VB {
    constructor(spec = {}) {
      this.b = new PB(THREE); this.gl = new PB(THREE); this.root = new THREE.Group(); this.wheels = []; this.spin = []; this.doors = []; this.hw = spec.hw || 40; this.liftBase = 0; this.legs = null; this.extra = [];
    }
    rb(col, x, y, z, w, h, d, r = 3, rot) { this.b.add(rboxC(w, h, d, r), col, x, y, z, 1, 1, 1, rot); return this; }
    E(col, x, y, z, rx, ry, rz, rot) { this.b.E(col, x, y, z, rx, ry, rz, rot); return this; }
    cylY(col, x, y, z, r, h) { this.b.Y(col, x, y, z, r, h, r); return this; }
    cylZ(col, x, y, z, r, len) { this.b.Y(col, x, y, z, r, len, r, [PI / 2, 0, 0]); return this; }
    cylX(col, x, y, z, r, len) { this.b.Y(col, x, y, z, r, len, r, [0, 0, PI / 2]); return this; }
    cone(col, x, y, z, r, h, rot) { this.b.K(col, x, y, z, r, h, r, rot); return this; }
    gbox(x, y, z, w, h, d, col = '#bfe4f7') { this.gl.add(rboxC(w, h, d, 2), col, x, y, z, 1, 1, 1); return this; }
    gE(x, y, z, rx, ry, rz, col = '#bfe4f7') { this.gl.E(col, x, y, z, rx, ry, rz); return this; }
    /** a spinning wheel (tyre, dark rim, light hub with spokes), axle along z */
    wheel(x, y, r, w = 12, z = 0, opts = {}) {
      const p = new PB(THREE);
      p.T(opts.tire || '#2b2f3a', 0, 0, 0, r * 0.86, r * 0.86, w / (2 * 0.3) * 0.5, 0.3, PI * 2);
      p.Y(opts.tire || '#2b2f3a', 0, 0, 0, r * 0.74, w * 0.78, r * 0.74, [PI / 2, 0, 0]);
      p.Y(opts.hub || '#c9d0da', 0, 0, w * 0.4, r * 0.46, w * 0.3, r * 0.46, [PI / 2, 0, 0]); p.Y(opts.hub || '#c9d0da', 0, 0, -w * 0.4, r * 0.46, w * 0.3, r * 0.46, [PI / 2, 0, 0]);
      for (const a of [0, PI / 2]) { p.B('#5b6275', 0, 0, w * 0.5, r * 1.2, r * 0.1, 1.2, [0, 0, a + 0.4]); p.B('#5b6275', 0, 0, -w * 0.5, r * 1.2, r * 0.1, 1.2, [0, 0, a + 0.4]); }
      const g = solid(p, 1.0); g.position.set(x, y, z); this.root.add(g); this.wheels.push({ g, r }); return g;
    }
    wheels2(x, y, r, w, z, opts) { this.wheel(x, y, r, w, z, opts); this.wheel(x, y, r, w, -z, opts); }
    /** door panel hinged at its front edge; spec = RIDES[id].door (drawing space, y negative up) */
    door(spec, z, col, lift = 0) {
      if (!spec) return;
      const { x, y, w, h } = spec, p = new PB(THREE); p.add(rboxC(w, h, 3, 2), col || spec.col || '#ccc', -w / 2, 0, 0, 1, 1, 1);
      const gp = new PB(THREE); gp.add(rboxC(w * 0.72, h * 0.34, 2, 1), '#bfe4f7', -w / 2, h * 0.22, 1.5, 1, 1, 1);
      const piv = new THREE.Group(); piv.position.set(x + w, -(y + h / 2) + lift, z + 1.6); const pm = solid(p, 0.9); piv.add(pm); piv.add(glassMesh(gp));
      this.root.add(piv); this.doors.push(piv);
      const piv2 = new THREE.Group(); piv2.position.set(x + w, -(y + h / 2) + lift, -(z + 1.6)); piv2.rotation.y = 0; const pm2 = solid(p, 0.9); piv2.add(pm2); this.root.add(piv2); this.doors2 = (this.doors2 || []); this.doors2.push(piv2);
      const d = new PB(THREE); d.add(rboxC(w, h, 1, 1), '#241c2e', x + w / 2, -(y + h / 2) + lift, z + 0.2, 1, 1, 1); this.extra.push(d);
    }
    finish(inkW = 1.4) {
      this.root.add(solid(this.b, inkW));
      if (this.extra.length) for (const d of this.extra) this.root.add(solid(d, 0));
      if (this.gl.p.length) this.root.add(glassMesh(this.gl));
      return this;
    }
  }

  /** an open-sided passenger compartment: pillars + see-through glass + roof, so riders inside really show through the windows */
  const shell = (v, o) => {
    const { x0, x1, y0, y1, W, col, panes = [], roof = col, rt = 5 } = o, cx = (x0 + x1) / 2, h = y1 - y0;
    v.gbox(cx, y0 + h / 2, 0, x1 - x0, h, W - 1);
    v.rb(roof, cx, y1 + rt / 2, 0, x1 - x0 + 2, rt, W, 4);
    const edges = [x0, x1]; panes.forEach(([c, w]) => { edges.push(c - w / 2 - 2, c + w / 2 + 2); });
    const xs = [...new Set(edges.map((e) => +e.toFixed(1)))].sort((a, b) => a - b);
    for (const x of xs) for (const z of [-1, 1]) v.rb(col, x, y0 + h / 2, z * (W / 2 - 2), 4, h, 4, 1.5);
    return v;
  };
  /* =============== road vehicles =============== */
  const lights = (v, L, y, W, front = '#fff3a8', rear = '#ff5050') => {
    for (const s of [-1, 1]) { v.E(front, L / 2 - 1, y, s * (W / 2 - 13), 4, 7, 7); v.E(rear, -L / 2 + 1, y, s * (W / 2 - 11), 3, 6, 7); }
  };
  function car(o) {
    const { L = 200, W = 82, col = '#e5484d', roof = col, cab = [-0.28, 0.14], cabH = 36, y0 = 16, bodyH = 36, r = 20, sp, lights: lt = true } = o;
    const v = new VB({ hw: W / 2 }); const top = y0 + bodyH;
    v.rb(col, 0, y0 + bodyH / 2, 0, L, bodyH, W, 10);                                       // lower body
    v.rb(shade(col, -0.18), 0, y0 + 3, 0, L - 6, 6, W - 4, 3);                              // sill
    const c0 = cab[0] * L, c1 = cab[1] * L + L * 0.0, cw = c1 - c0, cx = (c0 + c1) / 2;
    if (!o.open) {
      v.rb(roof, cx, top + cabH, 0, cw + 8, 5, W - 10, 3);                                  // roof
      v.gbox(cx, top + cabH / 2 + 1, 0, cw, cabH - 2, W - 8);                               // windows all round
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.rb(col, cx + sx * (cw / 2 - 1), top + cabH / 2, sz * (W / 2 - 5), 4, cabH, 4, 1.5, [0, 0, -sx * 0.2]);
      v.rb('#5b4a3a', cx + 8, top + 6, 0, cw * 0.28, 10, W - 24, 3); v.rb('#5b4a3a', cx - cw * 0.25, top + 6, 0, cw * 0.28, 10, W - 24, 3);                  // seats
      v.rb('#5b4a3a', cx - cw * 0.46, top + 18, 0, 6, 26, W - 24, 3);
    } else {                                                                                // open top: windscreen frame + roll bar
      v.rb('#3b3f4e', c1 - 2, top + 16, 0, 4, 32, W - 8, 2, [0, 0, -0.3]); v.rb('#3b3f4e', c0 + 6, top + 22, 0, 4, 44, 4, 2);
      v.rb('#3b3f4e', c0 + 6, top + 44, 0, 4, 4, W - 12, 2); v.rb('#5b4a3a', cx, top + 6, 0, cw * 0.9, 10, W - 24, 3); v.rb('#5b4a3a', cx - cw * 0.4, top + 20, 0, 6, 26, W - 24, 3);
    }
    v.rb('#2b2f3a', L / 2 - 1, y0 + 8, 0, 8, 12, W - 8, 3); v.rb('#2b2f3a', -L / 2 + 1, y0 + 8, 0, 8, 12, W - 8, 3);   // bumpers
    v.rb('#2b2f3a', L / 2 - 1.5, y0 + 24, 0, 3, 12, W * 0.4, 2);                              // grille
    if (lt) lights(v, L, y0 + 24, W);
    const wx = L * 0.31; v.wheels2(wx, r, r, 13, W / 2 - 4); v.wheels2(-wx, r, r, 13, W / 2 - 4);
    if (sp) sp(v, { L, W, top, cabH, cx, cw, col });
    return v;
  }
  function bigBox(o) {   // ambulance / fire truck / cargo truck: cab at the front, box behind
    const { L = 260, W = 88, cabCol = '#e5484d', boxCol = '#fff', cabL = 70, boxH = 92 } = o;
    const v = new VB({ hw: W / 2 }), x1 = L / 2, xc = x1 - cabL / 2, xb = -L / 2 + (L - cabL) / 2 - 1;
    v.rb('#3b3f4e', 0, 24, 0, L - 4, 10, W - 14, 3);                                         // chassis
    v.rb(cabCol, xc, 52, 0, cabL, 50, W, 8); v.rb(cabCol, xc + 4, 104, 0, cabL - 14, 54, W - 6, 8);   // cab lower + upper
    v.gbox(xc + 6, 92, 0, cabL - 18, 32, W - 8); v.gbox(xc + 6, 96, 0, cabL - 22, 20, W - 4);
    v.rb(cabCol, xc + 6, 124, 0, cabL - 10, 5, W - 10, 3);
    v.rb('#5b4a3a', xc - 4, 80, 0, 26, 10, W - 24, 3); v.rb('#5b4a3a', xc - 20, 92, 0, 6, 26, W - 24, 3);
    v.rb(boxCol, xb, 24 + boxH / 2 + 8, 0, L - cabL - 4, boxH, W + 2, 6);
    v.rb('#2b2f3a', x1 - 1, 34, 0, 8, 12, W - 8, 3); v.rb('#2b2f3a', -L / 2 + 1, 34, 0, 8, 12, W - 8, 3);
    v.E('#fff3a8', x1 - 1, 56, W / 2 - 12, 4, 8, 8); v.E('#fff3a8', x1 - 1, 56, -W / 2 + 12, 4, 8, 8);
    v.wheels2(x1 - 34, 22, 22, 15, W / 2 - 5); v.wheels2(-L / 2 + 40, 22, 22, 15, W / 2 - 5); v.wheels2(-L / 2 + 80, 22, 22, 15, W / 2 - 5);
    return v;
  }
  function bus(o) {
    const { L = 300, W = 90, col = '#3b82f6', stripe = '#ffffff', n = 5, win = 42, step = 52, x0 = -134, label } = o;
    const v = new VB({ hw: W / 2 }); const wx = [...Array(n)].map((_, k) => [x0 + win / 2 + k * step, win]), door = [123, 34];
    v.rb(col, 0, 56, 0, L, 54, W, 12);                                                        // lower body
    v.rb(stripe, 0, 60, 0, L + 1, 10, W + 1, 2);
    v.rb('#2b2f3a', 0, 30, 0, L - 20, 10, W - 14, 3);
    shell(v, { x0: -L / 2 + 6, x1: L / 2 - 6, y0: 84, y1: 122, W, col, panes: [...wx, door], roof: col });
    v.rb(col, -L / 2 + 3, 104, 0, 6, 38, W - 4, 3);                                          // rear wall
    v.rb('#5b4a3a', 0, 90, 0, L - 30, 8, W - 30, 3);                                         // floor / benches base
    for (let k = 0; k < n + 1; k++) v.rb('#5b4a3a', x0 + 8 + k * step, 104, 0, 7, 30, W - 34, 3);
    v.rb('#2b2f3a', L / 2, 40, 0, 6, 14, W - 8, 3);
    v.E('#fff3a8', L / 2 - 1, 62, W / 2 - 12, 4, 7, 7); v.E('#fff3a8', L / 2 - 1, 62, -W / 2 + 12, 4, 7, 7);
    if (o.red) v.E('#ff3b3b', L / 2 - 6, 130, 0, 5, 5, 10);
    v.wheels2(90, 26, 26, 16, W / 2 - 4); v.wheels2(-90, 26, 26, 16, W / 2 - 4);
    return v;
  }

  /* ---- two wheelers ---- */
  function motorbike() {
    const v = new VB({ hw: 14 });
    v.wheel(54, 26, 26, 11, 0); v.wheel(-50, 26, 26, 12, 0);
    v.rb('#9aa3b2', 49, 58, 5, 5, 66, 4, 2, [0, 0, 0.26]); v.rb('#9aa3b2', 49, 58, -5, 5, 66, 4, 2, [0, 0, 0.26]);           // fork legs
    v.rb('#2b2f3a', -14, 40, 0, 74, 22, 16, 7);                                               // frame / engine casing
    v.rb('#5b6275', 4, 36, 0, 30, 24, 20, 6);                                                 // engine block
    v.rb('#e5484d', 8, 66, 0, 42, 20, 22, 9);                                                 // tank
    v.rb('#2b2f3a', -22, 62, 0, 52, 9, 20, 4);                                                // seat
    v.rb('#e5484d', -50, 60, 0, 22, 10, 18, 4);                                               // tail
    v.cylX('#c3cad6', -34, 30, 8, 5, 70); v.cylX('#8a93a4', -68, 34, 8, 6, 14);                 // exhaust
    v.cylZ('#2b2f3a', 40, 90, 0, 3, 56); v.cylZ('#1d1626', 40, 90, 24, 4.5, 14); v.cylZ('#1d1626', 40, 90, -24, 4.5, 14);   // handlebar + grips
    v.rb('#e5484d', 66, 40, 0, 26, 5, 12, 2, [0, 0, 0.5]);                                     // front fender
    v.E('#fff3a8', 56, 76, 0, 8, 9, 9);                                                       // headlight
    v.rb('#2b2f3a', -2, 25, 11, 36, 3, 4, 1); v.rb('#2b2f3a', -2, 25, -11, 36, 3, 4, 1);       // foot pegs
    v.cylZ('#2b2f3a', 0, 22, 0, 2.5, 30);
    return v;
  }
  function bicycle() {
    const v = new VB({ hw: 10 }); const T = '#3b82f6';
    v.wheel(54, 34, 34, 6, 0, { tire: '#2b2f3a', hub: '#e5e8ee' }); v.wheel(-50, 34, 34, 6, 0, { tire: '#2b2f3a', hub: '#e5e8ee' });
    const bar = (x0, y0, x1, y1, w = 3, col = T) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); v.b.Y(col, (x0 + x1) / 2, (y0 + y1) / 2, 0, w, l, w, [0, 0, -Math.atan2(dx, dy)]); };
    bar(-50, 34, -4, 80); bar(-4, 80, 36, 80); bar(36, 80, 54, 34); bar(-4, 80, 8, 32); bar(8, 32, -50, 34); bar(36, 80, 8, 32); bar(34, 82, 40, 98); bar(32, 98, 46, 98, 3, '#2b2f3a');
    v.cylZ('#2b2f3a', 40, 98, 0, 3, 34); v.rb('#2b2f3a', -12, 88, 0, 26, 6, 11, 3);
    v.cylZ('#c3cad6', 8, 32, 0, 6, 12); v.rb('#2b2f3a', 8, 20, 9, 14, 4, 5, 1.5); v.rb('#2b2f3a', 8, 44, -9, 14, 4, 5, 1.5);
    return v;
  }
  function tricycle() {   // tuk-tuk
    const v = new VB({ hw: 40 });
    v.rb('#ffc933', -4, 64, 0, 142, 42, 80, 14); v.rb('#2b2f3a', -4, 44, 0, 142, 6, 82, 2);
    v.rb('#ffc933', -8, 112, 0, 118, 6, 84, 3); v.gbox(-8, 92, 0, 112, 36, 78);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.rb('#ffc933', -8 + sx * 54, 92, sz * 38, 4, 36, 4, 1.5);
    v.rb('#5b4a3a', -26, 66, 0, 52, 12, 64, 4); v.rb('#5b4a3a', -50, 78, 0, 6, 28, 64, 3); v.rb('#5b4a3a', 32, 66, 0, 26, 12, 40, 4);
    v.rb('#2b2f3a', 66, 70, 0, 22, 58, 46, 8, [0, 0, 0.18]); v.cylZ('#2b2f3a', 70, 98, 0, 3, 40); v.E('#fff3a8', 90, 64, 0, 5, 7, 7);
    v.wheel(88, 18, 18, 10, 0); v.wheel(-48, 22, 22, 12, 34); v.wheel(-48, 22, 22, 12, -34);
    return v;
  }
  function tractor() {
    const v = new VB({ hw: 34 });
    v.rb('#35b36b', 36, 56, 0, 86, 40, 46, 10); v.rb('#2b2f3a', 76, 52, 0, 8, 22, 38, 3);                       // hood + grille
    v.rb('#2e9a5c', -34, 92, 0, 66, 6, 66, 3); for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.rb('#2e9a5c', -34 + sx * 30, 70, sz * 30, 5, 46, 5, 2);
    v.gbox(-34, 72, 0, 62, 42, 62); v.rb('#2e9a5c', -52, 52, 0, 40, 18, 62, 6); v.rb('#5b4a3a', -34, 52, 0, 30, 8, 36, 3); v.rb('#5b4a3a', -50, 66, 0, 6, 26, 36, 3);
    v.cylY('#2b2f3a', 64, 92, 14, 3, 52); v.E('#fff3a8', 78, 56, 14, 4, 6, 6); v.E('#fff3a8', 78, 56, -14, 4, 6, 6);
    v.wheel(-42, 42, 42, 22, 38, { hub: '#e5484d' }); v.wheel(-42, 42, 42, 22, -38, { hub: '#e5484d' }); v.wheel(56, 24, 24, 14, 24); v.wheel(56, 24, 24, 14, -24);
    v.cylZ('#2b2f3a', -42, 42, 0, 5, 60); v.cylZ('#2b2f3a', 56, 24, 0, 4, 40);
    return v;
  }
  function horseCart() {
    const v = new VB({ hw: 34 });
    v.rb('#a56a38', -90, 56, 0, 120, 12, 66, 3); for (const z of [-1, 1]) { v.rb('#a56a38', -90, 74, z * 32, 120, 28, 4, 2); } v.rb('#a56a38', -148, 74, 0, 4, 28, 66, 2);
    v.rb('#5b4a3a', -90, 64, 0, 100, 5, 52, 2);
    v.wheel(-100, 34, 34, 8, 36); v.wheel(-100, 34, 34, 8, -36); v.cylZ('#6b4a2b', -100, 34, 0, 4, 72);
    const hc = '#b5733a';                                                                      // the horse
    v.E(hc, 40, 82, 0, 58, 30, 22); v.E(hc, 112, 126, 0, 18, 30, 12, [0, 0, -0.5]); v.E(hc, 130, 140, 0, 20, 12, 10, [0, 0, -0.5]);
    v.E('#6b4a2b', 100, 138, 0, 7, 18, 5, [0, 0, 0.2]); v.cone('#6b4a2b', 118, 160, 5, 3, 9); v.cone('#6b4a2b', 118, 160, -5, 3, 9);
    v.E('#6b4a2b', -20, 88, 0, 7, 22, 8, [0, 0, -0.5]);
    for (const [x, z] of [[8, 10], [8, -10], [72, 10], [72, -10]]) { v.b.Y('#8a5424', x, 36, z, 6, 62, 6); v.rb('#2b2f3a', x, 4, z, 11, 8, 11, 3); }
    v.rb('#6b4a2b', -4, 76, 0, 48, 4, 4, 1.5, [0, 0, 0.5]); v.rb('#6b4a2b', -4, 76, 0, 4, 4, 30, 1);
    return v;
  }


  /** revolve a [radius, y] profile around the y axis */
  const lathe = (profile, seg = 20) => {
    const p = [], n = [], idx = [], m = profile.length;
    for (let s = 0; s <= seg; s++) { const a = s / seg * PI * 2, ca = cos(a), sa = sin(a);
      for (let k = 0; k < m; k++) { const [r, y] = profile[k], a0 = profile[max(0, k - 1)], a1 = profile[min(m - 1, k + 1)]; let nr = a1[1] - a0[1], ny = -(a1[0] - a0[0]); const l = Math.hypot(nr, ny) || 1; p.push(r * ca, y, r * sa); n.push(nr / l * ca, ny / l, nr / l * sa); } }
    for (let s = 0; s < seg; s++) for (let k = 0; k < m - 1; k++) { const a = s * m + k, b = (s + 1) * m + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    return fixWinding({ p, n, i: idx });
  };
  /** convex polygon (x,y points) extruded along z, thickness d -- sails, gables, fins, roofs */
  const prism = (pts, d) => {
    const p = [], n = [], idx = [], k = pts.length, z = d / 2;
    let cx = 0, cy = 0; pts.forEach(([x, y]) => { cx += x; cy += y; }); cx /= k; cy /= k;
    const base = []; for (const s of [1, -1]) { base.push(p.length / 3); p.push(cx, cy, s * z); n.push(0, 0, s); for (const [x, y] of pts) { p.push(x, y, s * z); n.push(0, 0, s); } }
    for (let j = 0; j < k; j++) { const a = 1 + j, b = 1 + (j + 1) % k; idx.push(base[0], base[0] + a, base[0] + b, base[1], base[1] + b, base[1] + a); }
    for (let j = 0; j < k; j++) {
      const [x0, y0] = pts[j], [x1, y1] = pts[(j + 1) % k], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l, b = p.length / 3;
      p.push(x0, y0, z, x1, y1, z, x1, y1, -z, x0, y0, -z); for (let q = 0; q < 4; q++) n.push(nx, ny, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    return fixWinding({ p, n, i: idx });
  };
  VB.prototype.pr = function (col, pts, d, x = 0, y = 0, z = 0, rot) { this.b.add(prism(pts, d), col, x, y, z, 1, 1, 1, rot); return this; };
  VB.prototype.gpr = function (col, pts, d, x = 0, y = 0, z = 0) { this.gl.add(prism(pts, d), col, x, y, z, 1, 1, 1); return this; };

  /* =============== rail, air, water, space =============== */
  function train() {
    const v = new VB({ hw: 42 }), W = 84;
    v.rb('#3b3f4e', -30, 20, 0, 320, 14, W - 20, 4);
    // carriage (blue)
    v.rb('#3b82f6', -105, 44, 0, 150, 32, W, 8);
    shell(v, { x0: -178, x1: -32, y0: 60, y1: 100, W, col: '#3b82f6', panes: [[-148, 36], [-102, 36], [-56, 36]] });
    v.rb('#3b82f6', -178, 82, 0, 6, 46, W - 4, 3); v.rb('#3b82f6', -33, 82, 0, 6, 46, W - 4, 3); v.rb('#5b4a3a', -105, 62, 0, 140, 6, W - 30, 3);
    for (let i = 0; i < 3; i++) v.rb('#5b4a3a', -150 + i * 46, 78, 0, 7, 24, W - 32, 3);
    // locomotive (red)
    v.rb('#e5484d', 34, 44, 0, 120, 32, W, 8); v.rb('#e5484d', -17, 84, 0, 16, 48, W, 4); v.rb('#e5484d', 65, 84, 0, 60, 48, W, 6);
    v.gbox(14, 80, 0, 44, 40, W - 1); v.rb('#e5484d', 14, 104, 0, 52, 6, W, 4);
    for (const z of [-1, 1]) v.rb('#e5484d', 14, 80, z * (W / 2 - 2), 4, 40, 4, 1.5);
    v.rb('#5b4a3a', 14, 62, 0, 40, 6, W - 30, 3); v.rb('#5b4a3a', 2, 74, 0, 6, 22, W - 36, 3);
    v.rb('#e5484d', 43, 126, 0, 46, 34, W - 14, 6); v.rb('#2b2f3a', 93, 114, 0, 26, 26, 32, 5);          // cab roof bump + stack base
    v.cylY('#2b2f3a', 93, 134, 0, 9, 24); v.cylY('#3b3f4e', 93, 150, 0, 13, 6);
    v.pr('#2b2f3a', [[0, 0], [32, 0], [0, 80]], W - 24, 94, 28, 0);                                         // cow-catcher nose
    v.E('#fff3a8', 124, 70, 0, 6, 8, 8);
    for (const x of [-140, -90, -2, 52, 90]) v.wheels2(x, 17, 17, 10, W / 2 - 14);
    return v;
  }
  function plane() {
    const v = new VB({ hw: 38 }); v.liftBase = 0;
    const secs = [[-146, 3], [-130, 16], [-96, 34], [-40, 42], [40, 42], [96, 38], [126, 26], [146, 5]].map(([x, r]) => ({ x, y: 0, ry: r, rz: r * 0.9 }));
    const solidG = loftC('planeS', () => loft(secs, 0.72, PI * 2 - 0.08, 20)), glassG = loftC('planeG', () => loft(secs, -0.08, 0.72, 6));
    v.b.add(solidG, '#f4f6fa', 0, 0, 0, 1, 1, 1); v.gl.add(glassG, '#8fd0ff', 0, 0, 0, 1, 1, 1);
    v.rb('#e5484d', 0, 4, 0, 230, 4, 74, 1.5);                                                    // livery stripe (sunk into the skin)
    v.rb('#5b4a3a', 0, -6, 0, 250, 4, 52, 2);                                                       // cabin floor
    for (let i = 0; i < 6; i++) { v.rb('#5b4a3a', 34 - i * 22, 4, 0, 8, 14, 26, 3); }               // passenger seat backs
    v.rb('#5b4a3a', 112, 4, 0, 8, 14, 26, 3);
    for (const s of [-1, 1]) { v.rb('#cfd6e2', -6, -8, s * 76, 80, 5, 128, 3, [0, s * 0.5, 0]); v.cylX('#9aa3b2', 24, -18, s * 52, 11, 42); v.cylX('#2b2f3a', 46, -18, s * 52, 8, 4); v.rb('#dfe6f0', -128, 10, s * 24, 38, 4, 46, 2, [0, s * 0.4, 0]); }
    v.pr('#e5484d', [[0, 0], [46, 0], [18, 70], [-12, 70]], 5, -140, 26, 0);                         // tail fin
    const gear = new THREE.Group(); const gp = new PB(THREE);
    for (const [x, z] of [[102, 0], [-6, 30], [-6, -30]]) { gp.Y('#9aa3b2', x, -26, z, 3, 40, 3); }
    v.legs = solid(gp, 0.8); v.root.add(v.legs);
    for (const [x, z] of [[102, 0], [-6, 30], [-6, -30]]) v.wheel(x, -42, 11, 9, z, { hub: '#c9d0da' });
    v.door({ x: 66, y: -26, w: 22, h: 44, col: '#dfe6f0' }, 37, '#dfe6f0');
    return v;
  }
  function helicopter() {
    const v = new VB({ hw: 34 }); v.liftBase = -22;
    v.E('#e5484d', 4, 28, 0, 76, 24, 34); v.gbox(12, 68, 0, 112, 40, 64, '#bfe4f7'); v.rb('#e5484d', 4, 92, 0, 122, 9, 66, 4);
    for (const x of [-48, 66]) for (const z of [-1, 1]) v.rb('#e5484d', x, 68, z * 31, 5, 40, 5, 2);
    v.E('#bfe4f7', 70, 62, 0, 10, 16, 32);
    v.gE(24, 56, 0, 62, 24, 33, '#bfe4f7'); v.rb('#5b4a3a', 0, 42, 0, 100, 5, 50, 2); v.rb('#5b4a3a', 4, 56, 0, 8, 26, 44, 3); v.rb('#5b4a3a', 34, 56, 0, 8, 26, 44, 3);
    v.b.Y('#e5484d', -114, 82, 0, 12, 110, 10, [0, 0, PI / 2]); v.pr('#e5484d', [[0, 0], [26, 0], [8, 36], [-6, 36]], 5, -154, 80, 0);
    v.cylY('#2b2f3a', 0, 106, 0, 4, 26);
    for (const s of [-1, 1]) { v.cylX('#2b2f3a', 0, 4, s * 30, 3, 130); v.cylY('#2b2f3a', -30, 16, s * 28, 2.5, 24); v.cylY('#2b2f3a', 34, 16, s * 28, 2.5, 24); }
    const rotor = new PB(THREE); rotor.rb = null; rotor.B('#2b2f3a', 0, 0, 0, 300, 4, 12); rotor.B('#2b2f3a', 0, 0, 0, 12, 4, 300);
    const rg = solid(rotor, 0.8); rg.position.set(0, 120, 0); v.root.add(rg); v.spin.push({ g: rg, axis: 'y', rate: 22 });
    const tr = new PB(THREE); tr.B('#2b2f3a', 0, 0, 0, 44, 4, 4); tr.B('#2b2f3a', 0, 0, 0, 4, 44, 4); const tg = solid(tr, 0.8); tg.position.set(-154, 90, 8); v.root.add(tg); v.spin.push({ g: tg, axis: 'z', rate: 30 });
    return v;
  }
  function hull(v, col, secs, a0, a1, key) { v.b.add(loftC(key, () => loft(secs, a0, a1, 18)), col, 0, 0, 0, 1, 1, 1); }
  function boat() {
    const v = new VB({ hw: 30 }), secs = [[-100, 12, 10], [-70, 28, 28], [0, 34, 36], [70, 30, 30], [100, 22, 8]].map(([x, ry, rz]) => ({ x, y: 34, ry, rz }));
    hull(v, '#8a5a33', secs, PI, PI * 2, 'boatH'); v.rb('#a06b3c', 0, 33, 0, 186, 3, 56, 1.5); v.rb('#fff', 0, 38, 0, 196, 8, 62, 3);
    v.cylY('#6b4a2b', 0, 110, 0, 3, 150); v.pr('#ffffff', [[6, 186], [6, 64], [86, 64]].map(([x, y]) => [x, y - 20]), 2, 0, 0, 0); v.pr('#e5484d', [[-6, 170], [-6, 64], [-66, 64]].map(([x, y]) => [x, y - 20]), 2, 0, 0, 0);
    v.rb('#6b4a2b', -30, 42, 18, 14, 10, 14, 2);
    return v;
  }
  function speedboat() {
    const v = new VB({ hw: 30 }), secs = [[-100, 14, 10], [-70, 30, 28], [10, 34, 32], [70, 28, 24], [112, 14, 6]].map(([x, ry, rz]) => ({ x, y: 34, ry, rz }));
    hull(v, '#f4f6fa', secs, PI, PI * 2, 'sbH'); v.rb('#3b82f6', -2, 16, 0, 180, 10, 56, 4); v.rb('#e8eef6', 0, 34, 0, 200, 4, 58, 2);
    v.gpr('#bfe4f7', [[0, 0], [26, 38], [46, 38], [58, 0]], 56, 10, 36, 0); v.rb('#2b2f3a', -40, 50, 0, 5, 24, 5, 2);
    v.rb('#5b4a3a', -6, 40, 0, 28, 8, 40, 3); v.rb('#5b4a3a', -44, 40, 0, 28, 8, 40, 3);
    v.E('#2b2f3a', -108, 22, 0, 12, 12, 12);
    return v;
  }
  function ship() {
    const v = new VB({ hw: 44 }), secs = [[-210, 14, 20], [-180, 52, 44], [-60, 56, 46], [90, 56, 46], [170, 54, 30], [216, 16, 8]].map(([x, ry, rz]) => ({ x, y: 56, ry, rz }));
    hull(v, '#e5484d', secs, PI, PI * 2, 'shipH'); v.rb('#e8e8ee', 0, 56, 0, 420, 3, 90, 1.5); v.rb('#ffffff', 0, 50, 0, 424, 9, 92, 3);
    for (let i = 0; i < 14; i++) for (const z of [-1, 1]) v.E('#bfe4f7', -170 + i * 26, 28, z * 45, 6, 6, 2);
    v.rb('#f4f6fa', -10, 78, 0, 336, 44, 62, 4);                                                           // main deck house
    for (let i = 0; i < 12; i++) for (const z of [-1, 1]) v.rb('#6bb8e8', -168 + i * 28, 82, z * 31.5, 18, 20, 1.5, 3);
    v.rb('#e6ebf5', 0, 118, 0, 240, 36, 34, 4); for (let i = 0; i < 8; i++) for (const z of [-1, 1]) v.rb('#6bb8e8', -108 + i * 29, 120, z * 17.5, 20, 20, 1.5, 3);
    v.rb('#3b82f6', 32, 164, 0, 44, 54, 28, 6); v.rb('#e5484d', 32, 190, 0, 46, 12, 30, 4); v.rb('#3b82f6', -38, 146, 0, 44, 40, 28, 6);
    for (const x of [-170, -156, 150, 164]) v.cylY('#c9d0da', x, 112, 34, 1.5, 24);
    v.rb('#c9d0da', 155, 104, 34, 20, 3, 3, 1); return v;
  }
  function cargoShip() {
    const v = new VB({ hw: 44 }), secs = [[-220, 14, 20], [-190, 48, 42], [-60, 50, 44], [100, 50, 44], [190, 46, 30], [226, 14, 8]].map(([x, ry, rz]) => ({ x, y: 50, ry, rz }));
    hull(v, '#2f4a8a', secs, PI, PI * 2, 'cargoH'); v.rb('#e5484d', 0, 52, 0, 446, 6, 92, 2); v.rb('#c9d0da', 0, 54, 0, 440, 3, 86, 1);
    ['#e5484d', '#ffc933', '#35b36b', '#3b82f6', '#a06bff', '#ff8a3d'].forEach((c, i) => { v.rb(c, -186 + i * 50, 74, 0, 48, 40, 60, 2); if (i % 2) v.rb(['#3b82f6', '#e5484d', '#ffc933'][i % 3], -186 + i * 50, 114, 0, 48, 38, 60, 2); });
    v.rb('#f4f6fa', 157, 78, 0, 90, 44, 64, 4);                                                           // stern block
    shell(v, { x0: 120, x1: 194, y0: 112, y1: 148, W: 56, col: '#f4f6fa', panes: [[132, 22], [156, 22]] });
    v.rb('#f4f6fa', 157, 106, 0, 90, 14, 64, 4); v.rb('#e5484d', 155, 172, 0, 30, 34, 30, 4); v.rb('#5b4a3a', 157, 112, 0, 70, 6, 40, 2);
    return v;
  }
  function submarine() {
    const v = new VB({ hw: 36 }); v.liftBase = 0;
    const secs = [[-150, 6], [-134, 22], [-96, 40], [-40, 44], [40, 44], [96, 40], [134, 22], [152, 6]].map(([x, r]) => ({ x, y: 50, ry: r, rz: r * 0.82 }));
    v.b.add(loftC('subS', () => loft(secs, 0.34, PI * 2 - 0.34, 20)), '#ffcf33', 0, 0, 0, 1, 1, 1); v.gl.add(loftC('subG', () => loft(secs, -0.34, 0.34, 4)), '#8fd0ff', 0, 0, 0, 1, 1, 1);
    v.rb('#5b4a3a', 0, 34, 0, 250, 4, 50, 2);
    shell(v, { x0: -14, x1: 24, y0: 92, y1: 124, W: 40, col: '#ffcf33', panes: [[5, 30]] }); v.cylY('#2b2f3a', 4, 150, 0, 3, 40); v.cylX('#2b2f3a', 14, 168, 0, 3, 24);
    v.pr('#e0a800', [[0, 0], [30, 30], [14, 0], [30, -30]], 6, -160, 50, 0); v.rb('#e0a800', -150, 50, 0, 8, 70, 4, 2);
    const pr = new PB(THREE); pr.B('#7a6a2a', 0, 0, 0, 6, 44, 4); pr.B('#7a6a2a', 0, 0, 0, 6, 4, 44); const pg = solid(pr, 0.8); pg.position.set(-166, 50, 0); v.root.add(pg); v.spin.push({ g: pg, axis: 'x', rate: 14 });
    return v;
  }
  function balloon() {
    const v = new VB({ hw: 26 });
    v.E('#ff5d8f', 0, 236, 0, 108, 124, 108); for (const [a, c] of [[0, '#ffd23f'], [0.95, '#3b82f6'], [-0.95, '#35b36b']]) v.E(c, 0, 236, 0, 24, 126, 112, [0, a, 0]);
    v.cone('#ff5d8f', 0, 128, 0, 38, 30, [PI, 0, 0]);
    v.rb('#a06b3c', 0, 66, 0, 66, 46, 52, 6); v.rb('#7a4f2a', 0, 46, 0, 62, 5, 48, 2); v.rb('#8a5a33', 0, 90, 0, 70, 5, 56, 3);                   // wicker basket + rim
    for (const [x, z] of [[-30, 22], [30, 22], [-30, -22], [30, -22]]) v.b.Y('#6b4a2b', x * 0.9, 106, z * 0.9, 1.5, 64, 1.5, [z > 0 ? 0.16 : -0.16, 0, x > 0 ? -0.16 : 0.16]);
    v.E('#ff9a2e', 0, 112, 0, 6, 8, 6); v.cylY('#9aa3b2', 0, 98, 0, 3, 12);
    return v;
  }
  function rocket() {
    const v = new VB({ hw: 32 });
    v.b.add(lathe([[0, 52], [30, 54], [40, 70], [42, 100], [42, 130]]), '#f4f6fa', 0, 0, 0, 1, 1, 1);
    v.b.add(lathe([[42, 172], [41, 186], [30, 214], [14, 242], [0, 254]]), '#e5484d', 0, 0, 0, 1, 1, 1);
    v.cylY('#e5484d', 0, 82, 0, 43, 12); v.cylY('#bfe4f7', 0, 151, 0, 41, 44); v.cylY('#f4f6fa', 0, 130, 0, 41, 6); v.cylY('#f4f6fa', 0, 173, 0, 41, 6);
    for (const s of [-1, 1]) { v.pr('#e5484d', [[0, 0], [28, -26], [28, -52], [0, -84]], 6, s * 42, 120, 0); v.pr('#e5484d', [[0, 0], [28, -26], [28, -52], [0, -84]], 6, 0, 120, s * 42, [0, PI / 2, 0]); }
    v.gE(0, 151, 0, 38, 20, 38); v.rb('#5b4a3a', 0, 132, 0, 36, 4, 36, 2);
    v.cone('#ff9a2e', 0, 40, 0, 20, 54, [PI, 0, 0]);
    return v;
  }
  function ufo() {
    const v = new VB({ hw: 40 }); v.liftBase = 0;
    v.E('#9aa3b2', 0, 0, 0, 100, 18, 100); v.E('#c9d0da', 0, 8, 0, 70, 12, 70); v.gE(0, 16, 0, 36, 30, 36, '#a0e6ff'); v.rb('#5b4a3a', 0, 6, 0, 40, 4, 40, 2);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; v.E(['#ff6b6b', '#ffd23f', '#35e0a1', '#6bc6ff', '#c78bff'][i], cos(a) * 82, 0, sin(a) * 82, 7, 7, 7); }
    v.legs = null; for (const a of [0, 2.1, 4.2]) { v.b.Y('#7a8394', cos(a) * 52, -12, sin(a) * 52, 3, 30, 3); v.E('#5b6275', cos(a) * 52, -28, sin(a) * 52, 9, 4, 9); }
    return v;
  }


  /* =============== furniture + houses =============== */
  const wood = '#a56a38', dark = '#2b2f3a';
  const FURN3 = {
    sofa: (v) => { v.rb('#7b5ea7', 0, 26, -4, 250, 36, 80, 10); v.rb('#6a4d96', 0, 66, -34, 250, 62, 22, 10); for (const s of [-1, 1]) v.rb('#6a4d96', s * 118, 48, -2, 24, 64, 84, 10); for (const s of [-1, 1]) v.rb('#9577c4', s * 52, 50, 4, 96, 14, 66, 6); v.rb(dark, -110, 4, 20, 8, 8, 8, 2); v.rb(dark, 110, 4, 20, 8, 8, 8, 2); },
    tv: (v) => { v.rb(wood, 0, 20, 0, 150, 40, 44, 5); v.rb(dark, 0, 86, -4, 160, 92, 12, 6); v.rb('#7fd0ff', 0, 86, 2.5, 146, 80, 2, 3); v.rb('#c9d0da', 0, 134, -4, 20, 4, 6, 2); v.rb('#9aa3b2', 0, 44, -4, 40, 8, 14, 2); },
    fridge: (v) => { v.rb('#f4f6fa', 0, 85, 0, 90, 170, 70, 10); v.rb('#c9d0da', 0, 112, 35.5, 86, 2, 2, 1); v.rb('#9aa3b2', 30, 130, 37, 5, 30, 4, 2); v.rb('#9aa3b2', 30, 88, 37, 5, 20, 4, 2); v.rb(dark, 0, 2, 20, 80, 4, 40, 1); },
    stove: (v) => { v.rb('#e8eaf0', 0, 42, 0, 100, 84, 60, 6); v.rb(dark, 0, 85, 2, 96, 4, 56, 2); for (const [x, z] of [[-24, 10], [24, 10], [-24, -14], [24, -14]]) v.cylY('#555a66', x, 88, z, 11, 3); v.rb(dark, 0, 38, 30.5, 74, 40, 2, 3); v.gbox(0, 40, 31.5, 66, 32, 1); for (const x of [-30, -10, 10, 30]) v.cylZ('#9aa3b2', x, 76, 31, 3.5, 4); },
    sink: (v) => { v.rb('#e8e0d2', 0, 40, -4, 110, 80, 52, 5); v.rb('#7fb0d4', 0, 82, -2, 80, 5, 36, 3); v.cylY('#c9d0da', 0, 98, -22, 3, 30); v.cylZ('#c9d0da', 0, 112, -12, 2.5, 24); v.rb('#dfe6f0', 0, 132, -28, 90, 70, 4, 5); v.rb('#a8d8ff', 0, 132, -25.5, 80, 60, 1.5, 4); },
    bathtub: (v) => { v.rb('#f4f6fa', 0, 34, 0, 170, 56, 72, 20); v.rb('#a8d8ff', 0, 52, 0, 150, 6, 54, 10); for (const s of [-1, 1]) v.E('#c9d0da', s * 70, 4, 22, 8, 6, 8); v.cylY('#c9d0da', -76, 78, -28, 3, 28); v.cylZ('#c9d0da', -76, 90, -18, 2.5, 20); },
    toilet: (v) => { v.rb('#f4f6fa', 0, 70, -20, 54, 70, 22, 6); v.E('#f4f6fa', 0, 28, 6, 30, 22, 36); v.rb('#dfe6f0', 0, 40, 8, 48, 5, 46, 4); v.cylX('#c9d0da', 20, 100, -20, 3, 14); },
    wardrobe: (v) => { v.rb(wood, 0, 95, 0, 110, 190, 56, 5); for (const s of [-1, 1]) { v.rb('#8a5524', s * 26, 100, 28.5, 48, 170, 2, 3); v.rb('#ffc933', s * 6, 100, 30, 3, 20, 3, 1); } v.rb('#7a4a22', 0, 192, 0, 116, 6, 60, 3); },
    lamp_floor: (v) => { v.cylY('#5b6275', 0, 4, 0, 24, 8); v.cylY('#9aa3b2', 0, 80, 0, 3, 150); v.b.K('#ffd966', 0, 160, 0, 32, 50, 32); v.E('#fff3a8', 0, 156, 0, 10, 10, 10); },
    plant: (v) => { v.cylY('#c0623b', 0, 20, 0, 22, 40); v.cylY('#8a4528', 0, 41, 0, 24, 4); for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; v.E(i % 2 ? '#35a75a' : '#2e9a5c', cos(a) * 14, 68 + (i % 3) * 10, sin(a) * 14, 10, 28, 10, [sin(a) * 0.5, 0, -cos(a) * 0.5]); } v.E('#35a75a', 0, 78, 0, 12, 30, 12); },
    coat_stand: (v) => { v.cylY(wood, 0, 4, 0, 22, 8); v.cylY('#6b4a2b', 0, 76, 0, 3.5, 150); for (const [x, y, c] of [[-14, 130, '#3b82f6'], [14, 124, '#e5484d']]) { v.rb(c, x, y - 22, 0, 22, 56, 12, 6); v.rb('#9aa3b2', x * 0.5, y + 8, 0, 18, 3, 3, 1); } v.E('#e8d8bf', 0, 148, 0, 12, 6, 12); },
    picture_frame: (v) => { v.rb('#6b4a2b', 0, 25, 0, 70, 50, 5, 2); v.rb('#a8d8ff', 0, 28, 2, 58, 38, 2, 2); v.E('#6bbf5e', -8, 16, 3, 22, 8, 1); v.E('#ffd966', 12, 38, 3, 6, 6, 1); },
    rug: (v) => { v.E('#c0463f', 0, 1.5, 0, 90, 2, 40); v.E('#e8c4a0', 0, 2.5, 0, 66, 1.5, 28); },
    football: (v) => { v.E('#f4f6fa', 0, 35, 0, 35, 35, 35); for (const [x, y, z] of [[0, 35, 34], [24, 52, 20], [-24, 22, 24], [0, 70, 6]]) v.E(dark, x, y, z, 9, 9, 3); },
    teddy_bear: (v) => { const c = '#b5733a'; v.E(c, 0, 40, 0, 30, 34, 24); v.E(c, 0, 90, 4, 24, 22, 20); v.E('#e8c4a0', 0, 84, 22, 11, 8, 6); v.E(dark, 0, 88, 27, 4, 3, 3); for (const s of [-1, 1]) { v.E(c, s * 20, 108, 0, 9, 9, 7); v.E(c, s * 34, 46, 8, 10, 22, 10, [0, 0, s * 0.5]); v.E(c, s * 18, 8, 12, 12, 9, 14); v.E(dark, s * 9, 96, 22, 3, 3, 3); } },
    drum: (v) => { v.cylY('#e5484d', 0, 40, 0, 46, 60); v.cylY('#f4f6fa', 0, 72, 0, 47, 5); v.rb('#c9d0da', 0, 56, 0, 96, 3, 3, 1); v.cylX('#e8c4a0', -10, 84, 6, 2, 50); v.cylX('#e8c4a0', 14, 84, -4, 2, 50); },
    wall_clock: (v) => { v.cylZ('#f4f6fa', 0, 68, 0, 52, 6); v.cylZ('#6b4a2b', 0, 68, -2, 56, 4); v.rb(dark, 0, 80, 4, 3, 26, 1.5, 1); v.rb(dark, 10, 68, 4, 22, 3, 1.5, 1, [0, 0, 0.3]); v.cylZ('#e5484d', 0, 68, 4, 3, 2); },
    toolbox: (v) => { v.rb('#e5484d', 0, 26, 0, 130, 50, 50, 6); v.rb('#b8363b', 0, 48, 0, 134, 8, 54, 3); v.rb(dark, 0, 62, 0, 50, 5, 5, 2); v.rb('#ffc933', 0, 30, 26, 16, 12, 2, 2); },
    ladder: (v) => { for (const s of [-1, 1]) v.rb(wood, s * 32, 110, 0, 7, 220, 8, 2, [0, 0, -s * 0.05]); for (let i = 0; i < 9; i++) v.rb('#8a5524', 0, 20 + i * 22, 0, 62 - i * 1.4, 6, 6, 2); },
    table: (v) => { v.rb(wood, 0, 74, 0, 190, 9, 84, 4); for (const [x, z] of [[-84, -34], [84, -34], [-84, 34], [84, 34]]) v.rb('#8a5524', x, 35, z, 9, 70, 9, 2); v.rb('#8a5524', 0, 60, 0, 170, 5, 5, 1); },
    chair: (v) => { v.rb(wood, 0, 62, 0, 52, 8, 50, 3); v.rb('#8a5524', 0, 98, -22, 52, 66, 6, 3); for (const [x, z] of [[-22, -20], [22, -20], [-22, 20], [22, 20]]) v.rb('#8a5524', x, 29, z, 6, 58, 6, 2); },
    bed: (v) => { v.rb('#8a5524', 0, 24, 0, 240, 30, 110, 5); v.rb('#f4f6fa', -6, 46, 0, 220, 18, 100, 7); v.rb('#6b8ee8', 30, 52, 0, 160, 14, 104, 7); v.rb('#8a5524', -116, 62, 0, 10, 110, 112, 3); v.rb('#ffffff', -92, 62, 0, 40, 12, 60, 6); v.rb('#8a5524', 116, 38, 0, 8, 56, 112, 3); },
    desk: (v) => { v.rb(wood, 0, 70, 0, 130, 8, 70, 3); for (const [x, z] of [[-56, -28], [56, -28], [-56, 28], [56, 28]]) v.rb('#8a5524', x, 33, z, 7, 66, 7, 2); v.rb('#9a6430', 30, 40, 0, 56, 30, 56, 3); },
    computer: (v) => { v.rb(dark, 0, 60, -6, 96, 64, 8, 4); v.rb('#7fd0ff', 0, 60, -1, 86, 54, 2, 3); v.rb('#9aa3b2', 0, 22, -6, 20, 16, 8, 2); v.rb('#c9d0da', 0, 6, 10, 70, 5, 26, 2); v.rb('#dfe6f0', 52, 14, -12, 22, 28, 26, 3); },
    bookshelf: (v) => { v.rb('#8a5524', 0, 90, -12, 150, 180, 26, 3); v.rb('#a06b3c', 0, 90, 0, 142, 172, 6, 2); for (let r = 0; r < 4; r++) { v.rb('#6b4a2b', 0, 14 + r * 46, 0, 140, 5, 24, 1); let x = -62; for (let i = 0; i < 8; i++) { const w = 9 + (i * 5) % 8; v.rb(['#e5484d', '#3b82f6', '#35b36b', '#ffc933', '#a06bff', '#ff8a3d'][(i + r) % 6], x + w / 2, 30 + r * 46 - ((i * 3) % 6), 0, w, 28 + (i * 7) % 12, 18, 1.5); x += w + 2; } } },
    window_frame: (v) => { v.rb('#f4f6fa', 0, 95, 0, 130, 190, 6, 3); v.rb('#a8d8ff', 0, 95, 2, 112, 172, 2, 3); v.rb('#f4f6fa', 0, 95, 3, 6, 172, 3, 1); v.rb('#f4f6fa', 0, 95, 3, 112, 6, 3, 1); v.rb('#e8eef6', 0, 4, 8, 144, 8, 18, 2); },
  };
  const furn = (name) => { const f = FURN3[name]; if (!f) return null; const v = new VB(); f(v); v.finish(0.9); return v; };

  /** a cutaway "dolly house" in house-layout pixel coordinates (house.js layoutHouse). Rendered with an oblique shear so walls, floors and doors read as 3D. */
  const HOUSE = { ZB: -132, ZF: 60, ZD0: -62, ZD1: 10, ZR: -32, SX: 0.32, SY: 0.14 };
  function house(geo, ROOM_TYPES, FURN) {
    const { x0, x1, rw, rh, floors, rooms, doors, stairs, n } = geo, { ZB, ZF, ZD0, ZD1 } = HOUSE, T = 10, root = new THREE.Group(), dh = min(140, rh * 0.62);
    const pb = new PB(THREE), glass = new PB(THREE), zc = (ZB + ZF) / 2, dz = ZF - ZB;
    const bx = (col, x, y, z, w, h, d, r = 1.5) => pb.add(rboxC(w, h, d, r), col, x, y, z, 1, 1, 1);
    const sh = (hex, a) => { const nn = parseInt(hex.slice(1), 16), f = (c) => Math.max(0, Math.min(255, Math.round(a < 0 ? c * (1 + a) : c + (255 - c) * a))); return '#' + [nn >> 16, (nn >> 8) & 255, nn & 255].map((c) => f(c).toString(16).padStart(2, '0')).join(''); };
    // foundation + garden
    bx('#5a4a3c', (x0 + x1) / 2, -8, zc, x1 - x0 + 24, 16, dz, 2); bx('#6bbf5e', x0 / 2 - 160, -20, zc + 40, x0 + 320, 40, dz + 200, 4); bx('#c9c4b4', x0 - 40, 2, ZD1 - 20, 80, 6, 90, 2); bx('#b5ae9c', x0 - 22, 5, ZD1 - 20, 40, 5, 70, 2);
    const slab = (f, xa, xb, col) => bx(col, (xa + xb) / 2, f * rh - 7, zc, xb - xa, 14, dz, 2);
    for (const r of rooms) {
      const def = ROOM_TYPES[r.type], fy = r.floor * rh;
      const hole = stairs && r.floor === 1 && r.col === 0 ? [stairs.xb - 34, stairs.xt + 4] : null;
      if (hole) { slab(1, r.x, hole[0], def.floor); slab(1, hole[1], r.x + r.w, def.floor); } else slab(r.floor, r.x, r.x + r.w, def.floor);
      bx(def.wall, r.x + r.w / 2, fy + rh / 2, ZB + 3, r.w, rh, 6, 1);                                  // back wall
      for (let x = r.x + 22; x < r.x + r.w - 8; x += 44) bx(sh(def.wall, -0.06), x, fy + rh / 2 + 6, ZB + 6.6, 16, rh - 24, 1.2, 0.5);  // wallpaper stripes
      bx(sh(def.floor, -0.3), r.x + r.w / 2, fy + 7, ZB + 8, r.w, 12, 3, 1);                              // skirting
    }
    slab(floors, x0 - T, x1 + T, '#6b5a4a'); slab(0, x0 - T, x0, '#6b5a4a');
    // walls: outer left (front door), partitions, outer right
    const tone = (front) => (front ? '#d9c9a8' : '#cdbb99'), pivots = [];
    const wall = (x, f, door, front) => {
      const fy = f * rh;
      if (!door) { bx(tone(front), x, fy + rh / 2, zc, T, rh, dz, 1.5); return; }
      bx(tone(front), x, fy + rh / 2, (ZB + ZD0) / 2, T, rh, ZD0 - ZB, 1.5); bx(tone(front), x, fy + rh / 2, (ZD1 + ZF) / 2, T, rh, ZF - ZD1, 1.5);
      bx('#8a6a3f', x, fy + dh + (rh - dh) / 2, (ZB + ZF) / 2, T, rh - dh, dz, 1.5);
      const dp = new PB(THREE); dp.add(rboxC(T - 3, dh - 2, ZD1 - ZD0 - 2, 2), front ? '#a0522d' : '#a56a38', 0, (dh - 2) / 2, -(ZD1 - ZD0) / 2, 1, 1, 1);
      dp.add(rboxC(4, 5, 5, 1.5), '#ffc933', 0, dh * 0.48, -(ZD1 - ZD0) + 8, 1, 1, 1);
      const g = new THREE.Group(); g.position.set(x, fy, ZD1); g.add(solid(dp, 0.9)); root.add(g); pivots.push(g);
    };
    const doorAt = (x, f) => doors.findIndex((q) => q.x === x && q.floor === f);
    const pv = [];
    for (let f = 0; f < floors; f++) {
      const d0 = doorAt(x0, f); wall(x0, f, d0 >= 0, true); if (d0 >= 0) pv[d0] = pivots[pivots.length - 1];
      for (let i = 1; i < n; i++) { const x = x0 + i * rw; if (!rooms.some((q) => q.floor === f && q.col === i)) continue; const d = doorAt(x, f); wall(x, f, d >= 0, false); if (d >= 0) pv[d] = pivots[pivots.length - 1]; }
      wall(x1, f, false, false);
    }
    // stairs
    if (stairs) {
      const ns = 11, sx = stairs.xb - 34, ex = stairs.xt + 4, dx = (ex - sx) / ns, dy = rh / ns;
      for (let i = 0; i < ns; i++) bx(i % 2 ? '#8d6740' : '#7d5a36', sx + dx * (i + 0.5), dy * (i + 1) / 2, -32, dx, dy * (i + 1), 80, 1);
      const len = Math.hypot(ex - sx, rh - 6), ang = Math.atan2(rh - 6, ex - sx);
      pb.add(rboxC(len, 6, 6, 2), '#c9a070', (sx + ex) / 2 + 2, 66 + (rh - 6) / 2, 10, 1, 1, 1, [0, 0, ang]);
      for (let i = 0; i < 4; i++) { const px = sx + (ex - sx) * (i / 3); bx('#c9a070', px, (i / 3) * (rh - 6) / 2 + 30 + 4, 10, 5, 60 + (i / 3) * (rh - 6) * 0.0, 5, 1); }
    }
    // roof
    const roofCol = geo.style === 'village' ? '#d9a441' : geo.style === 'modern' ? '#5a6275' : '#c0463f', top = floors * rh;
    pb.add(prism([[x0 - 44, 0], [(x0 + x1) / 2, 96], [x1 + 44, 0]], dz + 24), roofCol, 0, top + 7, zc, 1, 1, 1);
    bx('#9b5a3c', x0 + (x1 - x0) * 0.72, top + 62, ZB + 40, 30, 70, 30, 3); bx('#6b3a28', x0 + (x1 - x0) * 0.72, top + 100, ZB + 40, 38, 8, 38, 2);
    root.add(solid(pb, 1.3));
    // furniture
    const flo = (r) => r.floor * rh;
    for (const r of rooms) for (const [obj, fx, s, lift] of FURN[r.type] || []) {
      const wallItem = ['window_frame', 'picture_frame', 'wall_clock'].includes(obj);
      let m = obj === 'car' ? world.build('car') : furn(obj); if (!m) continue;
      const g = m.root; g.scale.setScalar(s); g.position.set(r.x + r.w * fx, flo(r) + lift, wallItem ? ZB + 9 : obj === 'rug' ? -50 : obj === 'car' ? -70 : ['sofa', 'tv', 'fridge', 'stove', 'wardrobe', 'bookshelf', 'bed', 'lamp_floor', 'plant', 'bathtub', 'toilet', 'sink', 'coat_stand', 'desk', 'computer'].includes(obj) ? -86 : -62);
      if (obj === 'computer') g.position.y += 0;
      if (obj === 'car') g.rotation.y = -0.2; root.add(g);
    }
    if (glass.p.length) root.add(glassMesh(glass));
    // real-house view: a solid front wall on every room that lifts away only while someone is inside that room
    const facades = [];
    if (geo.view !== 'cutaway') {
      const ext = geo.style === 'village' ? '#e9cf9a' : geo.style === 'modern' ? '#d7dde6' : '#eed9bd';
      for (const r of rooms) {
        const fp = new PB(THREE), fy = r.floor * rh, zf = ZF + 4;
        fp.add(rboxC(r.w, rh, 6, 1.5), ext, r.x + r.w / 2, fy + rh / 2, zf, 1, 1, 1);
        fp.add(rboxC(r.w, 12, 8, 1), shade(ext, -0.2), r.x + r.w / 2, fy + 6, zf, 1, 1, 1);
        const wx = r.x + r.w / 2, ww = min(110, r.w * 0.42);
        fp.add(rboxC(ww + 12, rh * 0.5 + 12, 8, 2), '#ffffff', wx, fy + rh * 0.58, zf + 1, 1, 1, 1);
        fp.add(rboxC(ww, rh * 0.5, 9, 2), '#a8d8ff', wx, fy + rh * 0.58, zf + 1.5, 1, 1, 1);
        fp.add(rboxC(5, rh * 0.5, 10, 1), '#ffffff', wx, fy + rh * 0.58, zf + 2, 1, 1, 1); fp.add(rboxC(ww, 5, 10, 1), '#ffffff', wx, fy + rh * 0.58, zf + 2, 1, 1, 1);
        fp.add(rboxC(ww + 20, 8, 14, 2), '#8a6a3f', wx, fy + rh * 0.58 - rh * 0.25 - 10, zf + 4, 1, 1, 1);
        const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: false, opacity: 1, side: THREE.DoubleSide }), mesh = new THREE.Mesh(fp.geometry(), mat);
        root.add(mesh); facades.push({ r, mesh, mat, k: 0 });
      }
    }
    root.matrixAutoUpdate = false;
    return { root, doorPivots: pv, geo, liftBase: 0, isHouse: true, facades };
  }
  const world = { build: null };


  /* =============== every other object: the drawing is "inflated" into a real 3D shape ===============
     The object is painted once, its silhouette becomes a rounded solid (thickest in the middle, thin at the edge)
     and every vertex keeps the painted colour, so it has volume, lighting, an inked outline and proper depth. */
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  function inflate(id) {
    const info = objectInfo(id); if (!info || typeof document === 'undefined') return null;
    const nw = info.w || 120, nh = info.h || 120, step = Math.max(1, Math.round(Math.max(nw, nh) / 110));        // painted px per grid cell
    const padX = Math.round(nw * 0.35 + 30), top = Math.round(nh * 0.25 + 40), Wc = Math.ceil((nw + padX * 2)), Hc = Math.ceil(nh + top + 14);
    const cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc; const c = cv.getContext('2d', { willReadFrequently: true });
    drawObject(c, id, Wc / 2, Hc - 8, 1, 0, { _noShadow: true });
    const img = c.getImageData(0, 0, Wc, Hc).data, gw = Math.ceil(Wc / step), gh = Math.ceil(Hc / step), A = new Uint8Array(gw * gh), col = new Float32Array(gw * gh * 3);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const px = min(Wc - 1, x * step + (step >> 1)), py = min(Hc - 1, y * step + (step >> 1)), k = (py * Wc + px) * 4, a = img[k + 3];
      if (a > 90) { A[y * gw + x] = 1; col[(y * gw + x) * 3] = lin(img[k]); col[(y * gw + x) * 3 + 1] = lin(img[k + 1]); col[(y * gw + x) * 3 + 2] = lin(img[k + 2]); }
    }
    // distance to the edge (two-pass chamfer)
    const D = new Float32Array(gw * gh); for (let i = 0; i < D.length; i++) D[i] = A[i] ? 1e4 : 0;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (!A[i]) continue; let d = D[i]; if (x === 0 || y === 0) d = 1; if (x) d = min(d, D[i - 1] + 1); if (y) d = min(d, D[i - gw] + 1); if (x && y) d = min(d, D[i - gw - 1] + 1.41); if (x < gw - 1 && y) d = min(d, D[i - gw + 1] + 1.41); D[i] = d; }
    for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const i = y * gw + x; if (!A[i]) continue; let d = D[i]; if (x === gw - 1 || y === gh - 1) d = min(d, 1); if (x < gw - 1) d = min(d, D[i + 1] + 1); if (y < gh - 1) d = min(d, D[i + gw] + 1); if (x < gw - 1 && y < gh - 1) d = min(d, D[i + gw + 1] + 1.41); if (x && y < gh - 1) d = min(d, D[i + gw - 1] + 1.41); D[i] = d; }
    const R = 2.2, TH = Math.max(7, Math.min(34, Math.min(nw, nh) * 0.2)), zAt = (i) => { const t = Math.min(1, D[i] / R); return TH * (0.55 + 0.45 * t) + 1.2; };
    const idx = new Int32Array(gw * gh).fill(-1), P = [], N = [], C = [], I = [], cx = Wc / 2, by = Hc - 8;
    let v = 0;
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (A[y * gw + x]) idx[y * gw + x] = v++;
    const z = (x, y) => { x = min(gw - 1, max(0, x)); y = min(gh - 1, max(0, y)); const i = y * gw + x; return A[i] ? zAt(i) : 0; };
    for (const side of [1, -1]) {
      const base = P.length / 3;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (idx[i] < 0) continue;
        const zz = zAt(i) * side, dzx = (z(x + 1, y) - z(x - 1, y)) / (2 * step), dzy = (z(x, y + 1) - z(x, y - 1)) / (2 * step);
        let nx = -dzx * side, ny = dzy * side, nz = 1 * side; const l = Math.hypot(nx, ny, nz) || 1;
        P.push((x * step + step / 2 - cx), (by - (y * step + step / 2)), zz); N.push(nx / l, ny / l, nz / l); C.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); }
      for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) { const a = idx[y * gw + x], b = idx[y * gw + x + 1], d = idx[(y + 1) * gw + x], e = idx[(y + 1) * gw + x + 1]; if (a < 0 || b < 0 || d < 0 || e < 0) continue; if (side > 0) I.push(base / 3 * 0 + a, d, b, b, d, e); else I.push(a + v, b + v, d + v, b + v, e + v, d + v); }
    }
    const geo = fixWinding({ p: P, n: N, i: I }); mats();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(new THREE.Uint32BufferAttribute(geo.i, 1));
    const root = new THREE.Group(), m = new THREE.Mesh(g, toon); root.add(m);
    return { root, wheels: [], spin: [], doors: [], liftBase: 0, inflated: true };
  }


  /* =============== places: dock, airport, garage, station, highway as 3D sets =============== */
  function setPiece(name, W) {
    const root = new THREE.Group(), pb = new PB(THREE), gl = new PB(THREE), X0 = -W * 0.4, X1 = W * 1.4, cw = X1 - X0, cx = (X0 + X1) / 2;
    const bx = (col, x, y, z, w, h, d, r = 2) => pb.add(rboxC(w, h, d, r), col, x, y, z, 1, 1, 1);
    const cyl = (col, x, y, z, r, h) => pb.Y(col, x, y, z, r, h, r);
    const dash = (col, y, z, every, len, wd) => { for (let x = X0; x < X1; x += every) bx(col, x + len / 2, y, z, len, 1.5, wd, 0.5); };
    const ground = (col, z0, z1, h = 30) => bx(col, cx, -h / 2, (z0 + z1) / 2, cw, h, z1 - z0, 2);
    if (name === 'highway') {
      ground('#3a3f4e', -150, 90); ground('#6bbf5e', -260, -150); ground('#c9c4b4', 90, 140, 12); dash('#ffd23f', 0.8, -30, 120, 60, 7); dash('#ffffff', 0.8, 40, 140, 70, 5); bx('#ffffff', cx, 0.8, -118, cw, 1.5, 5, 0.5);
      for (let x = X0; x < X1; x += 90) { bx('#9aa3b2', x, 24, -170, 5, 46, 5); bx('#c9d0da', x + 45, 34, -170, 90, 10, 3, 1.5); }
      for (let x = X0 + 200; x < X1; x += 520) { cyl('#6b7384', x, 100, -190, 4, 200); bx('#2b2f3a', x + 18, 196, -190, 40, 8, 8); }
    } else if (name === 'airport') {
      ground('#4a4f5c', -260, 110); ground('#c9c4b4', 110, 150, 12); dash('#ffffff', 0.8, -10, 130, 70, 8); dash('#ffd23f', 0.8, 70, 90, 40, 4); bx('#ffd23f', cx, 0.8, -130, cw, 1.5, 6, 0.5);
      for (let x = X0; x < X1; x += 60) { bx('#ffffff', x, 1, 100, 3, 1.5, 3, 0.5); }
      bx('#dfe6f0', cx * 0.5 + 200, 60, -240, 700, 120, 80, 6); for (let x = 0; x < 11; x++) gl.add(rboxC(44, 60, 2, 3), '#8fd0ff', cx * 0.5 - 90 + x * 60, 64, -199, 1, 1, 1); bx('#e5484d', cx * 0.5 + 200, 126, -240, 706, 10, 86, 2);
      cyl('#c9d0da', X1 - 360, 130, -250, 16, 260); cyl('#9aa3b2', X1 - 360, 270, -250, 36, 40); gl.add(rboxC(76, 30, 76, 6), '#8fd0ff', X1 - 360, 296, -250, 1, 1, 1); bx('#e5484d', X1 - 360, 320, -250, 84, 8, 84, 3);
    } else if (name === 'dock') {
      ground('#8a5a33', -150, 70, 36); for (let x = X0; x < X1; x += 34) bx('#6b4524', x, 1, -40, 1.8, 1.5, 220, 0.5);
      bx('#2f78a8', cx, -60, 190, cw, 40, 220, 2); gl.add(rboxC(cw, 3, 200, 1), '#8fd0ff', cx, -8, 190, 1, 1, 1);
      for (let x = X0 + 40; x < X1; x += 180) { cyl('#2b2f3a', x, 12, 52, 8, 24); cyl('#c9d0da', x, 26, 52, 10, 4); bx('#6b4524', x + 70, -6, 70, 16, 40, 16, 3); }
      bx('#a56a38', X0 + 420, 22, -90, 70, 44, 60, 3); bx('#c08a4a', X0 + 500, 18, -70, 50, 36, 50, 3); bx('#a56a38', X0 + 470, 62, -86, 60, 36, 54, 3);
      bx('#e5484d', X1 - 520, 90, -120, 18, 180, 18, 3); bx('#e5484d', X1 - 440, 180, -120, 190, 14, 14, 3); bx('#ffc933', X1 - 360, 150, -120, 6, 60, 6, 2);
    } else if (name === 'station') {
      ground('#b8bdc8', -230, -20, 40); bx('#ffd23f', cx, 1, -22, cw, 1.5, 10, 0.5); ground('#6b5a4a', -20, 120, 14);
      for (let x = X0; x < X1; x += 30) bx('#4a3a2c', x, 6, 40, 8, 4, 70, 1); for (const z of [14, 66]) bx('#c9d0da', cx, 10, z, cw, 5, 5, 1);
      for (let x = X0 + 100; x < X1; x += 360) { bx('#5b6275', x, 120, -190, 10, 240, 10); }
      bx('#e5484d', cx, 244, -170, cw, 10, 130, 3); bx('#3b82f6', cx, 252, -170, cw, 8, 134, 3);
      for (let x = X0 + 250; x < X1; x += 520) { bx('#3b82f6', x, 150, -228, 90, 40, 6, 4); bx('#f4f6fa', x + 30, 76, -228, 40, 90, 6, 3); }
    } else if (name === 'garage') {
      ground('#8a93a3', -150, 120, 30); bx('#c3c9d3', cx, 170, -150, cw, 340, 8, 2); bx('#aeb5c2', X0 + 20, 170, -20, 10, 340, 270); bx('#aeb5c2', X1 - 20, 170, -20, 10, 340, 270);
      for (let x = X0 + 80; x < X1; x += 120) bx('#e5484d', x, 4, 40, 40, 2, 1, 0.5);
      bx('#2b2f3a', cx, 150, -143, 360, 110, 3, 2); for (let i = 0; i < 9; i++) bx('#9aa3b2', cx - 160 + i * 40, 150, -140, 3, 106, 2, 1);
      bx('#6b4524', X0 + 140, 100, -120, 170, 8, 30, 2); bx('#6b4524', X0 + 140, 50, -120, 170, 8, 30, 2); bx('#e5484d', X0 + 100, 70, -120, 40, 26, 24, 3); bx('#ffc933', X0 + 170, 120, -120, 40, 26, 24, 3);
      for (let i = 0; i < 4; i++) { pb.Y('#2b2f3a', X1 - 140, 12 + i * 24, -110, 26, 18, 26); }
      bx('#e8eef6', cx + 160, 220, -143, 150, 90, 3, 2); gl.add(rboxC(130, 70, 2, 2), '#bfe4f7', cx + 160, 220, -140, 1, 1, 1);
    } else return null;
    root.add(solid(pb, 1.3)); if (gl.p.length) root.add(glassMesh(gl)); root.matrixAutoUpdate = false;
    return { root, doorPivots: [], isSet: true, liftBase: 0 };
  }

  /* =============== catalog =============== */
  const lightbar = (v, y, a, b) => { v.rb('#3a3f4e', 0, y, 0, 40, 10, 22, 4); v.E(a, -10, y + 6, 0, 8, 6, 8); v.E(b, 10, y + 6, 0, 8, 6, 8); };
  function raceCar(col, trim) {
    const v = new VB({ hw: 38 });
    v.rb(col, -8, 30, 0, 150, 24, 56, 10); v.rb(col, 82, 25, 0, 64, 15, 28, 6); v.rb(trim, 116, 18, 0, 20, 6, 92, 3);
    v.rb(col, -34, 46, 0, 54, 18, 34, 8); v.rb(trim, 30, 44, 0, 60, 4, 14, 2);
    for (const z of [-26, 26]) { v.rb('#2b2f3a', -92, 50, z, 6, 40, 4, 1); v.rb(col, -8, 28, z * 1.35, 70, 18, 16, 6); }
    v.rb(trim, -96, 72, 0, 24, 6, 90, 3);
    v.wheels2(70, 20, 20, 18, 40); v.wheels2(-68, 25, 25, 22, 40);
    return v;
  }
  // houses are real boxes with sides, a roof and windows, not an inflated drawing
  const rhouse = (o) => () => { const v = new VB({ hw: 100 }); robloxHouse((c, x, y, z, w, h, d, rot) => v.rb(c, x, y, z - (o.d || o.w * 0.82) / 2, w, h, d, 3, rot || undefined), o); return v; };
  const BUILD = {
    house: rhouse({ w: 230, h: 170, d: 180, people: [null, { shirt: '#3b82f6', skin: '#c98f66', hair: '#2a1a10' }] }),
    bungalow: rhouse({ w: 320, h: 140, d: 190, wall: '#a9cbe8', roof: '#3f5f9a' }),
    race_car: () => raceCar('#e5233d', '#ffffff'), race_car_blue: () => raceCar('#1f6fe0', '#ffd23f'), race_car_yellow: () => raceCar('#ffc81f', '#1b1b1f'),
    car: () => car({ col: '#e5484d' }),
    taxi: () => car({ col: '#ffc933', sp: (v, d) => { v.rb('#fff', d.cx, d.top + d.cabH + 12, 0, 44, 16, 24, 4); for (let i = -2; i <= 2; i++) v.rb('#2b2f3a', -56 + i * 28, 38, 41.4, 14, 6, 1, 1); } }),
    police_car: () => car({ col: '#f4f6fa', roof: '#2f5fd0', sp: (v, d) => { v.rb('#2f5fd0', 0, 40, 0, 196, 14, 82.6, 2); lightbar(v, d.top + d.cabH + 8, '#ff3b3b', '#3b82ff'); } }),
    jeep: () => car({ L: 190, W: 84, col: '#6b8e23', open: true, cab: [-0.3, 0.1], r: 22, sp: (v, d) => { v.E('#2b2f3a', -d.L / 2 - 8, 50, 0, 10, 20, 20); } }),
    limo: () => car({ L: 300, W: 82, col: '#1f232e', cab: [-0.36, 0.2], y0: 16 }),
    pickup: () => {
      const v = car({ L: 232, W: 84, col: '#c0392b', cab: [-0.08, 0.26], cabH: 34, y0: 14, bodyH: 32, r: 22, lights: true });
      v.rb('#8a2a20', -76, 54, 0, 100, 8, 74, 2); for (const z of [-1, 1]) v.rb('#c0392b', -76, 64, z * 38, 100, 24, 4, 2); v.rb('#c0392b', -128, 64, 0, 4, 24, 74, 2); v.rb('#c0392b', -26, 64, 0, 4, 24, 74, 2);
      return v;
    },
    van: () => {
      const L = 224, W = 86, v = new VB({ hw: W / 2 }), col = '#7c5cff';
      v.rb(col, 0, 36, 0, L, 40, W, 12); v.rb('#2b2f3a', 0, 22, 0, L - 12, 8, W - 12, 3); v.rb(shade(col, -0.25), 0, 30, 0, L + 1, 6, W + 1, 2);
      shell(v, { x0: -L / 2 + 4, x1: L / 2 - 6, y0: 56, y1: 100, W, col, panes: [[-67, 42], [-17, 42], [33, 42], [82, 40]] });
      v.rb(col, -L / 2 + 3, 78, 0, 6, 44, W - 4, 3); v.rb('#5b4a3a', 0, 62, 0, L - 20, 8, W - 30, 3);
      for (const x of [-80, -30, 20, 70]) v.rb('#5b4a3a', x, 76, 0, 7, 24, W - 34, 3);
      v.rb('#2b2f3a', L / 2, 26, 0, 8, 12, W - 8, 3); v.E('#fff3a8', L / 2 - 1, 44, W / 2 - 13, 4, 7, 7); v.E('#fff3a8', L / 2 - 1, 44, -W / 2 + 13, 4, 7, 7);
      v.wheels2(66, 22, 22, 14, W / 2 - 4); v.wheels2(-64, 22, 22, 14, W / 2 - 4); return v;
    },
    ambulance: () => { const v = bigBox({ L: 250, cabCol: '#fff', boxCol: '#fff', boxH: 96 }); v.rb('#e5484d', -20, 70, 0, 150, 10, 90.5, 2); v.rb('#e5484d', -48, 96, 0, 24, 70, 90.6, 2); v.rb('#e5484d', -48, 96, 0, 70, 24, 90.6, 2); lightbar(v, 138, '#ff3b3b', '#3b82ff'); return v; },
    fire_truck: () => { const v = bigBox({ L: 300, boxCol: '#e5484d', boxH: 84, cabL: 76 }); v.rb('#fff', -34, 60, 0, 200, 6, 90.4, 1); for (const z of [-10, 10]) { v.rb('#c9d0da', -30, 130, z, 180, 5, 4, 1.5); } for (let i = 0; i < 8; i++) v.rb('#c9d0da', -110 + i * 24, 130, 0, 3, 3, 26, 1); lightbar(v, 138, '#ff3b3b', '#ffd23f'); return v; },
    truck: () => { const v = bigBox({ L: 280, cabCol: '#3b82f6', boxCol: '#f2f4f8', boxH: 110 }); v.rb('#3b82f6', -40, 88, 0, 150, 12, 90, 2); return v; },
    bus: () => bus({}),
    school_bus: () => bus({ col: '#ffc933', stripe: '#2b2f3a', step: 50, win: 40, red: true }),
    tractor, motorbike, bicycle, tricycle, horse_cart: horseCart, train, plane, helicopter, boat, speedboat, ship, cargo_ship: cargoShip, submarine, hot_air_balloon: balloon, rocket, ufo,
  };
  /** pose a built vehicle for this frame */
  const pose = (m, e) => {
    const k = e.door || 0, a = k * 1.25;
    for (const d of m.doors) d.rotation.y = a; for (const d of m.doors2 || []) d.rotation.y = -a;
    for (const w of m.wheels) w.g.rotation.z = -(e.odo || 0) / w.r;
    for (const s of m.spin) s.g.rotation[s.axis] = e.t * s.rate * (e.moving ? 1 : 0.55);
    if (m.legs) m.legs.visible = (e.lift || 0) < 90;
  };
  const build = (id) => { const f = BUILD[id]; if (!f) return null; const v = f(); v.finish(); return v; };
  const buildAny = (id) => build(id) || inflate(id);
  world.build = build;
  const placeHouse = (m, e) => {
    const { SX, SY, ZR } = HOUSE; m.root.matrixAutoUpdate = false;
    m.root.matrix.fromArray([1, 0, 0, 0, 0, 1, 0, 0, SX, SY, 1, 0, -SX * ZR, -e.gy - SY * ZR, 0, 1]); m.root.matrixWorldNeedsUpdate = true;
    m.doorPivots.forEach((g, i) => { if (g) g.rotation.y = (e.doors[i] || 0) * 1.5; });
    for (const f of m.facades || []) {
      const inside = (e.occ || []).some((o) => (o.floors.includes(f.r.floor)) && o.x > f.r.x - 10 && o.x < f.r.x + f.r.w + 10);
      f.k += ((inside ? 1 : 0) - f.k) * Math.min(1, (e.dt || 0.016) * 7); f.mat.opacity = 1 - f.k; f.mesh.visible = f.k < 0.97; f.mat.transparent = f.k > 0.02; f.mat.depthWrite = f.k < 0.4;
    }
  };
  return { build: buildAny, pose, house, setPiece, placeHouse, HOUSE, furn, BUILD, VB, solid, glassMesh, rboxC, loftC, loft, PB, THREE, mats, outlineOf, cache };
}
