import { buildModel } from './models.js';
/* Toonforge 3D puppets (same idea as the Dead Metro avatars): every character is a handful of merged,
   vertex-coloured meshes on a joint hierarchy, built from a "look" object. No model files.
   Animation reuses the 2D pose solver (rig.getPose) and maps it onto the 3D joints.
   All geometry is generated here in plain JS, so only a few THREE classes are needed. */
import { getPose } from './rig.js';
import { applyMotion } from './choreo.js';
import { buildRigged, surfZ } from './anatomy.js';
import { sculptKit } from './sculpt.js';

const { sin, cos, PI, max, min, abs } = Math;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/* ---------- colour helpers (hex -> linear rgb, so lighting matches the 2D palette) ---------- */
const _lin = new Map();
const hex2lin = (h) => {
  let r = _lin.get(h); if (r) return r;
  let s = String(h).replace('#', ''); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; const n = parseInt(s, 16), f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  r = [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)]; _lin.set(h, r); return r;
};
export const shade = (h, k) => {
  let s = String(h).replace('#', ''); if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2]; const n = parseInt(s, 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
};

/* ---------- primitive generators (radius/height 1, centred) ---------- */
const PR = new Map();
function lathe(profile, seg = 12) {
  const p = [], n = [], idx = [];
  for (let s = 0; s <= seg; s++) {
    const a = (s / seg) * PI * 2, ca = cos(a), sa = sin(a);
    for (let k = 0; k < profile.length; k++) {
      const [r, y] = profile[k], a0 = profile[max(0, k - 1)], a1 = profile[min(profile.length - 1, k + 1)];
      let nr = a1[1] - a0[1], ny = -(a1[0] - a0[0]); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      p.push(r * ca, y, r * sa); n.push(nr * ca, ny, nr * sa);
    }
  }
  const m = profile.length;
  for (let s = 0; s < seg; s++) for (let k = 0; k < m - 1; k++) { const a = s * m + k, b = (s + 1) * m + k; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return { p, n, i: idx };
}
function box(r = 0.2) {
  // rounded cube: every face is an 8x8 grid pulled onto a rounded surface (soft, cartoon-like edges)
  const p = [], n = [], idx = [], K = [-0.5, -0.5 + r * 0.3, -0.5 + r * 0.7, -0.5 + r, 0.5 - r, 0.5 - r * 0.7, 0.5 - r * 0.3, 0.5], m = K.length, lo = -0.5 + r, hi = 0.5 - r;
  const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
  for (const [nn, u, v] of faces) {
    const b = p.length / 3;
    for (let a = 0; a < m; a++) for (let c = 0; c < m; c++) {
      const q = [0, 0, 0]; for (let k = 0; k < 3; k++) q[k] = nn[k] * 0.5 + u[k] * K[a] + v[k] * K[c];
      const inn = q.map((x) => Math.min(hi, Math.max(lo, x))); let d = q.map((x, k) => x - inn[k]); const l = Math.hypot(...d) || 1; d = d.map((x) => x / l);
      p.push(inn[0] + d[0] * r, inn[1] + d[1] * r, inn[2] + d[2] * r); n.push(d[0], d[1], d[2]);
    }
    for (let a = 0; a < m - 1; a++) for (let c = 0; c < m - 1; c++) { const i0 = b + a * m + c, i1 = i0 + 1, i2 = i0 + m, i3 = i2 + 1; idx.push(i0, i2, i1, i1, i2, i3); }
  }
  return { p, n, i: idx };
}
function torus(tube, arc = PI * 2) {
  const p = [], n = [], idx = [], A = 14, B = 6;
  for (let a = 0; a <= A; a++) for (let b = 0; b <= B; b++) {
    const u = (a / A) * arc, v = (b / B) * PI * 2, cx = cos(u), sx = sin(u);
    p.push((1 + tube * cos(v)) * cx, (1 + tube * cos(v)) * sx, tube * sin(v)); n.push(cos(v) * cx, cos(v) * sx, sin(v));
  }
  for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) { const i0 = a * (B + 1) + b, i1 = (a + 1) * (B + 1) + b; idx.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
  return { p, n, i: idx };
}
function prim(kind, a = 0, b = 0) {
  const key = `${kind}|${a}|${b}`; let g = PR.get(key); if (g) return g;
  if (kind === 's') g = lathe(Array.from({ length: 13 }, (_, k) => { const t = -PI / 2 + (k / 12) * PI; return [cos(t), sin(t)]; }), 16);
  else if (kind === 'h') g = lathe(Array.from({ length: 8 }, (_, k) => { const t = a * (1 - k / 7); return [sin(t), cos(t)]; }), 14);   // cap, a = theta length
  else if (kind === 'y') g = lathe([[0, -0.5], [0.94, -0.5], [1, -0.46], [1, 0.46], [0.94, 0.5], [0, 0.5]], 18);
  else if (kind === 'k') g = lathe([[1, -0.5], [0.001, 0.5]], 9);
  else if (kind === 'b') g = box();
  else if (kind === 'r') g = box(a);
  else if (kind === 't') g = torus(a || 0.12, b || PI * 2);
  else {                                                                                        // capsule: radius a, straight length b
    const pts = []; for (let k = 0; k <= 4; k++) { const t = -PI / 2 + (k / 4) * (PI / 2); pts.push([cos(t) * a, sin(t) * a - b / 2]); }
    for (let k = 0; k <= 4; k++) { const t = (k / 4) * (PI / 2); pts.push([cos(t) * a, sin(t) * a + b / 2]); }
    g = lathe(pts, 10);
  }
  // make every triangle wind counter-clockwise outward (the inked outline hull relies on it)
  const I = g.i;
  for (let k = 0; k < I.length; k += 3) {
    const [i0, i1, i2] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], P = g.p, e1 = [P[i1] - P[i0], P[i1 + 1] - P[i0 + 1], P[i1 + 2] - P[i0 + 2]], e2 = [P[i2] - P[i0], P[i2 + 1] - P[i0 + 1], P[i2 + 2] - P[i0 + 2]];
    const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
    const nx = g.n[i0] + g.n[i1] + g.n[i2], ny = g.n[i0 + 1] + g.n[i1 + 1] + g.n[i2 + 1], nz = g.n[i0 + 2] + g.n[i1 + 2] + g.n[i2 + 2];
    if (cx * nx + cy * ny + cz * nz < 0) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
  }
  PR.set(key, g); return g;
}

class PB {
  constructor(THREE) { this.three = THREE; this.p = []; this.n = []; this.c = []; this.i = []; this.v = 0; }
  add(g, col, x, y, z, sx, sy, sz, rot) {
    const [cr, cg, cb] = hex2lin(col), [ra, rb, rc] = rot || [0, 0, 0];
    const ca = cos(ra), sa = sin(ra), cB = cos(rb), sB = sin(rb), cc = cos(rc), sc = sin(rc);
    // R = Rx * Ry * Rz (three.js 'XYZ')
    const m00 = cB * cc, m01 = -cB * sc, m02 = sB, m10 = ca * sc + sa * sB * cc, m11 = ca * cc - sa * sB * sc, m12 = -sa * cB, m20 = sa * sc - ca * sB * cc, m21 = sa * cc + ca * sB * sc, m22 = ca * cB;
    for (let k = 0; k < g.p.length; k += 3) {
      const vx = g.p[k] * sx, vy = g.p[k + 1] * sy, vz = g.p[k + 2] * sz;
      this.p.push(m00 * vx + m01 * vy + m02 * vz + x, m10 * vx + m11 * vy + m12 * vz + y, m20 * vx + m21 * vy + m22 * vz + z);
      const nx = g.n[k] / (sx || 1), ny = g.n[k + 1] / (sy || 1), nz = g.n[k + 2] / (sz || 1);
      let ox = m00 * nx + m01 * ny + m02 * nz, oy = m10 * nx + m11 * ny + m12 * nz, oz = m20 * nx + m21 * ny + m22 * nz; const l = Math.hypot(ox, oy, oz) || 1;
      this.n.push(ox / l, oy / l, oz / l);
      let k2 = 1;
      if (this.soft) { const i = this.p.length - 3, px = this.p[i], py = this.p[i + 1], pz = this.p[i + 2]; k2 = (0.74 + 0.26 * Math.min(1, Math.max(0, g.p[k + 1] + 0.7))) * (1 + 0.09 * sin(px * 0.091 + py * 0.047) * sin(py * 0.083 - pz * 0.071)); }
      this.c.push(cr * k2, cg * k2, cb * k2);
    }
    for (const t of g.i) this.i.push(t + this.v);
    this.v += g.p.length / 3; return this;
  }
  E(col, x, y, z, rx, ry, rz, rot) { return this.add(prim('s'), col, x, y, z, rx, ry, rz, rot); }
  S(col, x, y, z, rx, ry, rz, th, rot) { return this.add(prim('h', th), col, x, y, z, rx, ry, rz, rot); }
  B(col, x, y, z, sx, sy, sz, rot) { return this.add(prim('b'), col, x, y, z, sx, sy, sz, rot); }
  Y(col, x, y, z, rx, h, rz, rot) { return this.add(prim('y'), col, x, y, z, rx, h, rz == null ? rx : rz, rot); }
  K(col, x, y, z, rx, h, rz, rot) { return this.add(prim('k'), col, x, y, z, rx, h, rz == null ? rx : rz, rot); }
  T(col, x, y, z, rx, ry, rz, tube, arc, rot) { return this.add(prim('t', tube, arc), col, x, y, z, rx, ry, rz, rot); }
  C(col, x, y, z, r, len, sx = 1, sz = 1, rot) { return this.add(prim('c', r, len), col, x, y, z, sx, 1, sz, rot); }
  geometry() {
    const T = this.three, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setIndex(new T.Uint32BufferAttribute(this.i, 1)); return g;
  }
}

const LEGK = 0.8;
const HK = 1.8;            // head is drawn bigger than life so faces read at video size
const H0 = 0.99;            // hip height when standing

/* ---------- looks: defaults ---------- */
const DEF = { skin: '#c98f66', hair: 'short', hairC: '#15110e', beard: 'none', hat: 'none', hatC: '#3b4a7a', hat2: '#ffc933', face: [], top: 'tee', topC: '#3f6fb5', top2: '#ffffff', bottom: 'pants', botC: '#2b3038', shoeC: '#2a2420', build: 'normal', extra: [], eyeC: '#2a1a10', animal: null, glove: null };
const BUILD = { normal: { bulk: 1, sc: 1, hk: HK }, slim: { bulk: 0.88, sc: 1.02, hk: HK }, big: { bulk: 1.3, sc: 1.1, hk: HK * 1.02 }, round: { bulk: 1.22, sc: 0.98, hk: HK * 1.05 }, kid: { bulk: 0.86, sc: 0.66, hk: HK * 1.22 }, teen: { bulk: 0.94, sc: 0.88, hk: HK * 1.1 }, elder: { bulk: 0.95, sc: 0.95, hk: HK }, small: { bulk: 0.9, sc: 0.8, hk: HK * 1.12 }, tall: { bulk: 1, sc: 1.18, hk: HK } };

/* ---------- head ---------- */
function hairBack(pb, L) {
  const hs = L.hair, hc = L.hairC;
  if (hs === 'long') { pb.E(hc, 0, -0.07, 0.085, 0.1, 0.19, 0.06); for (const s of [-1, 1]) pb.E(hc, s * 0.098, -0.04, 0.02, 0.028, 0.13, 0.065); }
  if (hs === 'bob') { pb.E(hc, 0, -0.03, 0.06, 0.112, 0.12, 0.085); }
  if (hs === 'pony') { pb.E(hc, 0, 0.08, 0.12, 0.034, 0.034, 0.034); pb.C(hc, 0, 0.0, 0.15, 0.03, 0.14, 1, 1, [0.5, 0, 0]); }
  if (hs === 'braids') for (const s of [-1, 1]) { pb.C(hc, s * 0.085, -0.1, 0.06, 0.026, 0.2); pb.E(hc, s * 0.085, -0.22, 0.06, 0.03, 0.03, 0.03); }
  if (hs === 'bun') pb.E(hc, 0, 0.14, 0.05, 0.055, 0.055, 0.055);
  if (hs === 'locs') for (let i = -3; i <= 3; i++) pb.C(hc, i * 0.03, -0.06, 0.1 - abs(i) * 0.012, 0.016, 0.2);
}
function hairFront(pb, L) {
  const hs = L.hair, hc = L.hairC;
  if (['buzz', 'short', 'bun', 'long', 'bob', 'pony', 'braids', 'spiky', 'curly', 'side', 'locs'].includes(hs)) pb.S(hc, 0, 0.014, 0.006, 0.107, 0.126, 0.114, hs === 'buzz' ? 1.55 : 1.85, [-0.26, 0, 0]);
  if (hs === 'short' || hs === 'side') pb.B(hc, hs === 'side' ? 0.03 : 0, 0.098, -0.078, 0.15, 0.03, 0.05, [0.3, 0, hs === 'side' ? -0.2 : 0]);
  if (hs === 'bob' || hs === 'long') pb.B(hc, 0, 0.1, -0.082, 0.17, 0.034, 0.04, [0.25, 0, 0]);
  if (hs === 'mohawk') for (let i = 0; i < 7; i++) pb.B(hc, 0, 0.125 + (i === 0 || i === 6 ? -0.01 : 0.012), -0.09 + i * 0.03, 0.03, 0.07, 0.04);
  if (hs === 'spiky') for (let i = 0; i < 7; i++) pb.K(hc, cos(i * 0.9) * 0.07, 0.15, sin(i * 0.9) * 0.07 - 0.01, 0.03, 0.09, 0.03, [sin(i) * 0.3, 0, cos(i) * 0.3]);
  if (hs === 'afro') pb.E(hc, 0, 0.065, 0.03, 0.17, 0.165, 0.17);
  if (hs === 'curly') for (let i = 0; i < 9; i++) pb.E(hc, cos(i * 0.7) * 0.085, 0.1 + (i % 3) * 0.02, sin(i * 0.7) * 0.07, 0.045, 0.045, 0.045);
}
function beardOf(pb, L) {
  const st = L.beard, bd = shade(L.hairC, 0.95);
  if (st === 'stubble') pb.E(shade(L.skin, 0.72), 0, -0.07, -0.022, 0.091, 0.07, 0.093);
  if (st === 'full') { pb.E(bd, 0, -0.084, -0.024, 0.096, 0.077, 0.096); pb.B(bd, 0, -0.056, -0.106, 0.075, 0.016, 0.012); }
  if (st === 'goatee') { pb.E(bd, 0, -0.108, -0.05, 0.04, 0.042, 0.036); pb.B(bd, 0, -0.057, -0.106, 0.06, 0.012, 0.01); }
  if (st === 'moustache') { pb.E(bd, -0.026, -0.052, -0.104, 0.034, 0.014, 0.014, [0, 0, -0.2]); pb.E(bd, 0.026, -0.052, -0.104, 0.034, 0.014, 0.014, [0, 0, 0.2]); }
  if (st === 'long') { pb.E(bd, 0, -0.1, -0.03, 0.09, 0.1, 0.085); pb.K(bd, 0, -0.2, -0.06, 0.07, 0.14, 0.04, [PI, 0, 0]); }
}
const HATS = {
  bearskin: (pb, c, d) => { pb.E(c, 0, 0.19, 0.006, 0.128, 0.145, 0.128); pb.Y(c, 0, 0.12, 0.006, 0.124, 0.1, 0.124); pb.Y(d, 0, 0.082, 0.006, 0.127, 0.016, 0.127); },
  samurai: (pb, c, d) => { pb.E(c, 0, 0.105, 0.008, 0.138, 0.085, 0.14); pb.Y(c, 0, 0.082, 0.02, 0.165, 0.02, 0.162); for (const s of [-1, 1]) { pb.K(d, s * 0.075, 0.22, -0.085, 0.018, 0.15, 0.008, [0, 0, -s * 0.55]); pb.B(c, s * 0.128, -0.005, 0.03, 0.03, 0.13, 0.11, [0, 0, s * 0.2]); } pb.E(d, 0, 0.12, -0.132, 0.028, 0.028, 0.012); },
  viking: (pb, c, d) => { pb.E(c, 0, 0.105, 0.005, 0.128, 0.085, 0.128); pb.Y('#6b5030', 0, 0.085, 0.005, 0.131, 0.024, 0.131); for (const s of [-1, 1]) { pb.K(d, s * 0.155, 0.15, 0, 0.032, 0.09, 0.032, [0, 0, -s * 1.3]); pb.K(d, s * 0.19, 0.205, 0, 0.022, 0.095, 0.022, [0, 0, -s * 0.3]); } },
  spartan: (pb, c, d) => { pb.E(c, 0, 0.09, 0.008, 0.132, 0.1, 0.132); for (const s of [-1, 1]) pb.B(c, s * 0.112, -0.025, -0.045, 0.02, 0.13, 0.07); pb.B(c, 0, 0.035, -0.112, 0.022, 0.09, 0.012); for (let k = 0; k < 7; k++) pb.E(d, 0, 0.21 - Math.abs(k - 3) * 0.016, -0.1 + k * 0.037, 0.022, 0.055, 0.026); },
  feathers: (pb, c, d) => { pb.Y(c, 0, 0.082, 0, 0.126, 0.034, 0.122); for (let k = -3; k <= 3; k++) { pb.E(k & 1 ? d : c, k * 0.043, 0.19 - Math.abs(k) * 0.016, 0.01, 0.019, 0.085, 0.01, [0, 0, -k * 0.24]); } },
  santa: (pb, c, d) => { pb.Y(d, 0, 0.098, 0, 0.128, 0.042, 0.122); pb.K(c, 0.012, 0.19, 0.006, 0.112, 0.17, 0.108, [0, 0, -0.28]); pb.E(d, 0.078, 0.268, 0.008, 0.033, 0.033, 0.033); },
  elfhat: (pb, c, d) => { pb.Y(d, 0, 0.1, 0, 0.126, 0.034, 0.12); pb.K(c, 0, 0.215, 0, 0.11, 0.21, 0.105); pb.E('#ffd23f', 0, 0.325, 0, 0.022, 0.022, 0.022); },
  cap: (pb, c, d) => { pb.S(c, 0, 0.03, 0, 0.113, 0.113, 0.12, 1.65, [-0.12, 0, 0]); pb.E(d, 0, 0.045, -0.13, 0.085, 0.011, 0.075, [0.1, 0, 0]); pb.B(d, 0, 0.115, -0.04, 0.02, 0.012, 0.02); },
  beanie: (pb, c, d) => { pb.S(c, 0, 0.025, 0.002, 0.116, 0.13, 0.122, 1.95, [-0.15, 0, 0]); pb.Y(d, 0, 0.05, 0.004, 0.117, 0.045, 0.122); pb.E(d, 0, 0.135, 0.01, 0.025, 0.025, 0.025); },
  helmet: (pb, c, d) => { pb.S(c, 0, 0.03, 0.006, 0.131, 0.138, 0.136, 1.98, [-0.1, 0, 0]); pb.Y(d, 0, 0.052, 0.006, 0.133, 0.016, 0.138); for (const s of [-1, 1]) pb.B(d, s * 0.092, -0.07, -0.03, 0.012, 0.11, 0.012, [0, 0, s * 0.22]); },
  boonie: (pb, c, d) => { pb.Y(c, 0, 0.056, 0, 0.215, 0.012, 0.215); pb.S(c, 0, 0.05, 0, 0.125, 0.115, 0.128, 1.7); pb.Y(d, 0, 0.066, 0, 0.128, 0.02, 0.132); },
  bandana: (pb, c) => { pb.Y(c, 0, 0.07, 0.003, 0.111, 0.045, 0.118); pb.E(c, 0, 0.07, 0.125, 0.035, 0.03, 0.02); pb.B(c, 0.03, 0.03, 0.14, 0.035, 0.07, 0.01, [0, 0, 0.3]); },
  headset: (pb) => { pb.B('#1b1b1d', 0, 0.128, 0, 0.215, 0.013, 0.02); for (const s of [-1, 1]) pb.E('#1b1b1d', s * 0.115, 0, 0, 0.028, 0.045, 0.045); pb.B('#1b1b1d', 0.09, -0.05, -0.07, 0.012, 0.012, 0.075); },
  hood: (pb, c, d) => { pb.S(c, 0, -0.005, 0.02, 0.138, 0.165, 0.14, 2.35, [-0.15, 0, 0]); pb.E(d, 0, -0.07, 0.1, 0.1, 0.13, 0.05); },
  police_cap: (pb, c, d) => { pb.Y(c, 0, 0.082, -0.005, 0.125, 0.07, 0.125, [-0.08, 0, 0]); pb.Y(shade(c, 0.7), 0, 0.052, 0, 0.116, 0.034, 0.12); pb.E('#1b1b1d', 0, 0.044, -0.12, 0.1, 0.012, 0.07, [0.1, 0, 0]); pb.E(d, 0, 0.078, -0.128, 0.02, 0.02, 0.008); pb.Y(shade(c, 0.6), 0, 0.12, -0.005, 0.13, 0.014, 0.13, [-0.08, 0, 0]); },
  fire_helmet: (pb, c, d) => { pb.S(c, 0, 0.03, 0, 0.125, 0.12, 0.13, 1.8, [-0.1, 0, 0]); pb.E(c, 0, 0.02, 0.12, 0.13, 0.014, 0.1, [0.2, 0, 0]); pb.B(d, 0, 0.1, -0.12, 0.07, 0.07, 0.014, [-0.2, 0, 0]); pb.B(shade(c, 0.7), 0, 0.125, 0, 0.02, 0.04, 0.2); },
  hardhat: (pb, c) => { pb.S(c, 0, 0.03, 0, 0.125, 0.118, 0.128, 1.75, [-0.1, 0, 0]); pb.B(shade(c, 0.85), 0, 0.13, 0, 0.034, 0.025, 0.2); pb.E(c, 0, 0.055, -0.04, 0.14, 0.012, 0.14); pb.E(c, 0, 0.052, -0.12, 0.09, 0.012, 0.07); },
  chef: (pb, c) => { pb.Y('#f6f6f2', 0, 0.075, 0, 0.1, 0.07, 0.1); for (const [x, y, z, r] of [[0, 0.17, 0, 0.1], [-0.07, 0.14, -0.02, 0.07], [0.07, 0.14, -0.02, 0.07], [0, 0.14, 0.07, 0.07]]) pb.E('#ffffff', x, y, z, r, r, r); pb.Y('#e6ebf5', 0, 0.05, 0, 0.102, 0.018, 0.102); },
  graduation: (pb, c, d) => { pb.Y(c, 0, 0.07, 0, 0.1, 0.05, 0.1); pb.B(c, 0, 0.105, 0, 0.26, 0.016, 0.26, [0, PI / 4, 0]); pb.Y(d, 0.09, 0.09, 0.09, 0.008, 0.07, 0.008); pb.E(d, 0.09, 0.05, 0.09, 0.016, 0.02, 0.016); },
  crown: (pb, c) => { pb.Y(c, 0, 0.1, 0, 0.1, 0.05, 0.1); for (let i = 0; i < 5; i++) { const a = i * PI * 2 / 5; pb.K(c, cos(a) * 0.095, 0.15, sin(a) * 0.095, 0.03, 0.08, 0.03); pb.E(['#e5484d', '#4f7cf0', '#35b36b'][i % 3], cos(a) * 0.1, 0.19, sin(a) * 0.1, 0.014, 0.014, 0.014); } },
  straw: (pb, c, d) => { pb.Y(c, 0, 0.06, 0, 0.23, 0.012, 0.23); pb.S(c, 0, 0.055, 0, 0.12, 0.1, 0.12, 1.75); pb.Y(d, 0, 0.078, 0, 0.123, 0.025, 0.123); },
  cowboy: (pb, c, d) => { pb.E(c, 0, 0.06, 0, 0.23, 0.014, 0.19); pb.E(c, -0.2, 0.09, 0, 0.05, 0.012, 0.17, [0, 0, 0.5]); pb.E(c, 0.2, 0.09, 0, 0.05, 0.012, 0.17, [0, 0, -0.5]); pb.S(c, 0, 0.06, 0, 0.115, 0.12, 0.12, 1.7); pb.Y(d, 0, 0.09, 0, 0.118, 0.025, 0.122); },
  wizard: (pb, c, d) => { pb.E(c, 0, 0.06, 0, 0.2, 0.012, 0.2); pb.K(c, 0, 0.24, 0, 0.115, 0.38, 0.115, [-0.12, 0, 0.1]); pb.Y(d, 0, 0.08, 0, 0.12, 0.03, 0.12); pb.E('#ffd84d', 0.04, 0.2, -0.1, 0.02, 0.02, 0.01); },
  witch: (pb, c, d) => { pb.E(c, 0, 0.06, 0, 0.22, 0.012, 0.22); pb.K(c, 0, 0.2, 0, 0.11, 0.3, 0.11, [-0.3, 0, 0]); pb.Y(d, 0, 0.082, 0, 0.115, 0.03, 0.115); pb.B('#ffc933', 0, 0.082, -0.118, 0.045, 0.04, 0.012); },
  pirate: (pb, c, d) => { pb.S(c, 0, 0.05, 0, 0.13, 0.1, 0.13, 1.7); pb.E(c, -0.12, 0.07, 0, 0.06, 0.07, 0.15, [0, 0, 0.5]); pb.E(c, 0.12, 0.07, 0, 0.06, 0.07, 0.15, [0, 0, -0.5]); pb.E(c, 0, 0.065, -0.1, 0.13, 0.05, 0.05); pb.E('#f3f1e8', 0, 0.12, -0.13, 0.026, 0.026, 0.01); },
  beret: (pb, c) => { pb.E(c, 0.02, 0.09, 0, 0.14, 0.05, 0.13, [0.1, 0, -0.2]); pb.E(c, 0.02, 0.14, 0, 0.012, 0.025, 0.012); },
  nurse_cap: (pb, c, d) => { pb.B('#ffffff', 0, 0.12, -0.04, 0.19, 0.06, 0.1, [0.1, 0, 0]); pb.B(d, 0, 0.125, -0.092, 0.02, 0.04, 0.008); pb.B(d, 0, 0.125, -0.092, 0.04, 0.016, 0.008); },
  knight_helm: (pb, c, d) => { pb.S(c, 0, 0.0, 0, 0.133, 0.15, 0.135, 2.4); pb.B(shade(c, 0.5), 0, 0.02, -0.12, 0.17, 0.034, 0.02); pb.B(shade(c, 0.5), 0, -0.04, -0.12, 0.1, 0.02, 0.02); pb.K(d, 0, 0.17, 0.02, 0.025, 0.14, 0.05, [0.3, 0, 0]); },
  ninja: (pb, c, d) => { pb.E(c, 0, 0.012, 0.004, 0.108, 0.122, 0.112); pb.E(c, 0, -0.06, -0.02, 0.092, 0.085, 0.094); pb.B(d, 0, 0.05, -0.1, 0.2, 0.026, 0.03); pb.B(d, 0.12, 0.04, 0.12, 0.05, 0.1, 0.012, [0, 0, 0.5]); },
  gele: (pb, c, d) => { for (let i = -2; i <= 2; i++) pb.E(i % 2 ? d : c, i * 0.075, 0.13 + (2 - abs(i)) * 0.03, 0.02, 0.07, 0.11 - abs(i) * 0.012, 0.09, [0, 0, -i * 0.28]); pb.Y(c, 0, 0.07, 0.01, 0.115, 0.05, 0.12); },
  fila: (pb, c, d) => { pb.Y(c, 0, 0.12, 0.01, 0.1, 0.1, 0.1, [0, 0, 0.18]); pb.Y(d, 0, 0.078, 0.005, 0.106, 0.034, 0.106); },
  tophat: (pb, c, d) => { pb.Y(c, 0, 0.06, 0, 0.17, 0.014, 0.17); pb.Y(c, 0, 0.17, 0, 0.1, 0.22, 0.1); pb.Y(d, 0, 0.09, 0, 0.102, 0.04, 0.102); },
  wraps: (pb, c) => { for (let i = 0; i < 5; i++) pb.T(c, 0, 0.09 - i * 0.04, 0, 0.108 + (i === 0 ? -0.02 : 0), 0.108, 0.108, 0.1, PI * 2, [PI / 2, 0, 0]); },
  clown: (pb, c) => { for (const s of [-1, 1]) pb.E(c, s * 0.1, 0.05, 0.02, 0.07, 0.07, 0.07); pb.S(c, 0, 0.03, 0.01, 0.105, 0.12, 0.112, 1.6, [-0.25, 0, 0]); },
  fedora: (pb, c, d) => { pb.E(c, 0, 0.06, 0, 0.2, 0.014, 0.17); pb.S(c, 0, 0.06, 0, 0.115, 0.1, 0.118, 1.7); pb.Y(d, 0, 0.082, 0, 0.12, 0.026, 0.123); pb.B(shade(c, 0.8), 0, 0.15, 0, 0.03, 0.012, 0.18); },
  turban: (pb, c) => { pb.E(c, 0, 0.07, 0.005, 0.125, 0.085, 0.125); pb.E(c, 0, 0.13, 0, 0.09, 0.06, 0.09, [0, 0.4, 0]); },
};
const FACEWEAR = {
  santabeard: (pb) => { pb.E('#ffffff', 0, -0.135, -0.085, 0.108, 0.075, 0.05); for (const s of [-1, 1]) { pb.E('#ffffff', s * 0.085, -0.085, -0.085, 0.045, 0.06, 0.04); pb.E('#ffffff', s * 0.035, -0.052, -0.118, 0.042, 0.018, 0.018, [0, 0, s * 0.3]); } },
  elfears: (pb) => { for (const s of [-1, 1]) pb.K('#e8b88f', s * 0.142, 0.028, 0.0, 0.026, 0.1, 0.016, [0, 0, -s * 1.05]); },
  horns: (pb) => { for (const s of [-1, 1]) pb.K('#f0e6cc', s * 0.075, 0.165, -0.01, 0.028, 0.09, 0.028, [0, 0, -s * 0.45]); },
  glasses: (pb) => { for (const s of [-1, 1]) pb.T('#222', s * 0.045, 0.026, -0.106, 0.036, 0.036, 0.036, 0.1, PI * 2); pb.B('#222', 0, 0.03, -0.108, 0.03, 0.008, 0.008); for (const s of [-1, 1]) pb.B('#222', s * 0.1, 0.03, -0.06, 0.008, 0.008, 0.12); },
  shades: (pb) => { for (const s of [-1, 1]) pb.B('#0e0e10', s * 0.047, 0.026, -0.108, 0.07, 0.04, 0.014); pb.B('#0e0e10', 0, 0.03, -0.108, 0.03, 0.009, 0.012); pb.B('#0e0e10', 0, 0.03, 0, 0.215, 0.008, 0.012); },
  mask: (pb) => { pb.B('#16161a', 0, 0.03, -0.104, 0.2, 0.052, 0.03); },
  goggles: (pb) => { pb.T('#222a30', 0, 0.03, 0, 0.115, 0.115, 0.12, 0.12, PI * 2, [PI / 2, 0, 0]); for (const s of [-1, 1]) pb.B('#ffb43a', s * 0.047, 0.03, -0.11, 0.075, 0.052, 0.016); },
  eyepatch: (pb) => { pb.E('#16161a', -0.042, 0.026, -0.104, 0.04, 0.036, 0.012); pb.B('#16161a', 0, 0.06, 0, 0.215, 0.008, 0.012, [0, 0, -0.3]); },
  clownnose: (pb) => { pb.E('#e5484d', 0, -0.02, -0.122, 0.034, 0.034, 0.034); },
  fangs: (pb) => { for (const s of [-1, 1]) pb.K('#ffffff', s * 0.02, -0.08, -0.1, 0.008, 0.026, 0.008, [PI, 0, 0]); },
  scar: (pb) => { pb.B('#9b4a3d', 0.06, 0.03, -0.103, 0.01, 0.07, 0.01, [0, 0, 0.3]); },
  blush: (pb) => { for (const s of [-1, 1]) pb.E('#ff8fa3', s * 0.065, -0.03, -0.098, 0.022, 0.014, 0.01); },
  stethoscope: () => {},
};
/* animal heads. Fur colour = L.skin, L.fur2 = muzzle/belly, L.fur3 = ears/markings */
function animalHead(pb, L) {
  const sk = L.skin, f2 = L.fur2 || shade(sk, 1.25), f3 = L.fur3 || shade(sk, 0.7), a = L.animal;
  if (a === 'long') toyB(pb, sk, 0, -0.01, 0, 0.21, 0.21, 0.19, 0.28);
  else { pb.E(sk, 0, 0.012, 0.004, 0.1, 0.118, 0.108); pb.E(sk, 0, -0.058, -0.02, 0.088, 0.08, 0.09); }
  const muz = (z = -0.07, w = 0.052, h = 0.04) => pb.E(f2, 0, -0.045, z - 0.03, w, h, 0.05);
  if (a === 'dog') { muz(); pb.E('#222', 0, -0.03, -0.138, 0.016, 0.012, 0.012); for (const s of [-1, 1]) pb.E(f3, s * 0.105, 0.03, 0.01, 0.036, 0.1, 0.05, [0, 0, s * 0.25]); }
  else if (a === 'cat') { muz(-0.08, 0.04, 0.03); pb.K('#ff9fb4', 0, -0.03, -0.128, 0.014, 0.018, 0.012, [PI, 0, 0]); for (const s of [-1, 1]) { pb.K(sk, s * 0.07, 0.14, 0.0, 0.045, 0.12, 0.02, [0, 0, -s * 0.25]); pb.K('#ffb3c4', s * 0.07, 0.135, -0.012, 0.026, 0.08, 0.01, [0, 0, -s * 0.25]); } for (const s of [-1, 1]) for (const dy of [-0.012, 0.008]) pb.B('#eee', s * 0.1, -0.05 + dy, -0.1, 0.1, 0.004, 0.004, [0, 0, s * dy * 6]); }
  else if (a === 'bear') { muz(); pb.E('#222', 0, -0.03, -0.14, 0.02, 0.014, 0.012); for (const s of [-1, 1]) pb.E(f3, s * 0.08, 0.125, 0.0, 0.045, 0.045, 0.03); }
  else if (a === 'panda') { muz(); pb.E('#222', 0, -0.03, -0.14, 0.02, 0.014, 0.012); for (const s of [-1, 1]) { pb.E('#1b1b1f', s * 0.085, 0.125, 0.0, 0.05, 0.05, 0.03); pb.E('#1b1b1f', s * 0.045, 0.024, -0.096, 0.036, 0.046, 0.014, [0, 0, s * 0.5]); } }
  else if (a === 'rabbit') { pb.E(f2, 0, -0.045, -0.095, 0.04, 0.034, 0.04); pb.E('#ff9fb4', 0, -0.03, -0.128, 0.012, 0.01, 0.01); for (const s of [-1, 1]) { pb.E(sk, s * 0.045, 0.27, 0.0, 0.032, 0.13, 0.018, [0, 0, -s * 0.1]); pb.E('#ffb3c4', s * 0.045, 0.27, -0.012, 0.016, 0.1, 0.008, [0, 0, -s * 0.1]); } for (const s of [-1, 1]) pb.B('#fff', s * 0.01, -0.07, -0.128, 0.014, 0.022, 0.006); }
  else if (a === 'pig') { pb.Y('#ff9fb4', 0, -0.03, -0.12, 0.044, 0.04, 0.044, [PI / 2, 0, 0]); for (const s of [-1, 1]) { pb.E('#c9657f', s * 0.016, -0.03, -0.142, 0.007, 0.011, 0.006); pb.K(sk, s * 0.075, 0.12, -0.01, 0.045, 0.08, 0.02, [0, 0, -s * 0.5]); } }
  else if (a === 'lion') { pb.E(f3, 0, 0.0, 0.05, 0.19, 0.19, 0.1); muz(); pb.E('#222', 0, -0.03, -0.14, 0.02, 0.014, 0.012); for (const s of [-1, 1]) pb.E(sk, s * 0.085, 0.12, -0.02, 0.035, 0.035, 0.025); }
  else if (a === 'monkey') { pb.E(f2, 0, -0.025, -0.075, 0.075, 0.075, 0.04); muz(-0.06, 0.05, 0.034); for (const s of [-1, 1]) { pb.E(sk, s * 0.115, 0.0, 0.0, 0.045, 0.05, 0.03); pb.E(f2, s * 0.115, 0.0, -0.01, 0.028, 0.032, 0.02); } }
  else if (a === 'cow') { muz(-0.065, 0.06, 0.04); pb.E('#f3a6b6', 0, -0.05, -0.1, 0.05, 0.034, 0.03); for (const s of [-1, 1]) { pb.E(sk, s * 0.125, 0.04, 0.0, 0.06, 0.028, 0.035, [0, 0, s * 0.3]); pb.K('#f5eedc', s * 0.07, 0.14, 0.0, 0.016, 0.07, 0.016, [0, 0, -s * 0.4]); } pb.E(f3, -0.05, 0.08, -0.06, 0.04, 0.034, 0.02); }
  else if (a === 'goat') { muz(-0.075, 0.04, 0.036); pb.K(f2, 0, -0.14, -0.06, 0.02, 0.07, 0.02, [PI, 0.1, 0]); for (const s of [-1, 1]) { pb.E(sk, s * 0.115, 0.03, 0.0, 0.05, 0.02, 0.03, [0, 0, s * 0.4]); pb.K('#e8dcc0', s * 0.05, 0.16, 0.0, 0.016, 0.1, 0.016, [-0.3, 0, -s * 0.3]); } }
  else if (a === 'dragon') { pb.E(sk, 0, -0.045, -0.1, 0.07, 0.05, 0.085); pb.E(f2, 0, -0.085, -0.085, 0.06, 0.028, 0.07); for (const s of [-1, 1]) { pb.E('#1b1b1f', s * 0.028, -0.02, -0.178, 0.012, 0.012, 0.012); pb.K('#fff1c2', s * 0.06, 0.155, 0.02, 0.026, 0.13, 0.026, [-0.45, 0, -s * 0.3]); pb.K(f3, s * 0.12, 0.02, 0.01, 0.04, 0.1, 0.012, [0, 0, -s * 1.3]); pb.K('#ffffff', s * 0.035, -0.078, -0.155, 0.008, 0.028, 0.008, [PI, 0, 0]); } for (let k = 0; k < 4; k++) pb.K(f3, 0, 0.13 - k * 0.035, 0.03 + k * 0.035, 0.022, 0.055, 0.022, [0.5 + k * 0.3, 0, 0]); }
  else if (a === 'long') {       // Chinese dragon: long square snout, antlers, whiskers, fiery mane
    const gold = '#ffcf3f', mane = L.mane || '#ff7a2f';
    toyB(pb, sk, 0, -0.04, -0.12, 0.13, 0.075, 0.15, 0.25); toyB(pb, f2, 0, -0.112, -0.105, 0.115, 0.038, 0.13, 0.25); toyB(pb, gold, 0, 0.055, -0.092, 0.2, 0.03, 0.035, 0.3);
    for (const s of [-1, 1]) {
      pb.E('#1b1b1f', s * 0.035, -0.005, -0.196, 0.015, 0.013, 0.013); pb.K('#ffffff', s * 0.05, -0.088, -0.178, 0.009, 0.032, 0.009, [PI, 0, 0]);
      pb.Y(gold, s * 0.065, 0.19, 0.03, 0.014, 0.17, 0.014, [-0.35, 0, -s * 0.35]); pb.Y(gold, s * 0.12, 0.22, 0.05, 0.01, 0.09, 0.01, [-0.3, 0, -s * 1.1]); pb.Y(gold, s * 0.085, 0.28, 0.07, 0.01, 0.08, 0.01, [-0.5, 0, s * 0.3]);
      pb.Y(gold, s * 0.13, -0.045, -0.17, 0.007, 0.17, 0.007, [0, 0, s * 1.35]); pb.Y(gold, s * 0.235, -0.085, -0.155, 0.006, 0.12, 0.006, [0, 0, s * 0.45]);
      for (let k = 0; k < 4; k++) pb.K(mane, s * 0.14, 0.085 - k * 0.055, 0.035, 0.04, 0.13, 0.026, [0, 0, -s * (1.0 + k * 0.33)]);
    }
    for (let k = 0; k < 5; k++) pb.K(mane, 0, 0.15 - k * 0.022, -0.045 + k * 0.042, 0.035, 0.09, 0.035, [0.3 + k * 0.28, 0, 0]);
    pb.K(mane, 0, -0.165, -0.055, 0.035, 0.085, 0.03, [PI, 0, 0]);
  }
  else if (a === 'wolf' || a === 'fox' || a === 'tiger') { muz(-0.09, 0.048, 0.038); pb.E('#1b1b1f', 0, -0.028, -0.17, 0.02, 0.015, 0.013); for (const s of [-1, 1]) { pb.K(sk, s * 0.075, 0.14, 0.0, 0.048, a === 'fox' ? 0.15 : 0.11, 0.028, [0, 0, -s * 0.3]); pb.K(f3, s * 0.085, 0.17, -0.01, 0.022, 0.06, 0.014, [0, 0, -s * 0.3]); pb.K(f2, s * 0.115, -0.035, -0.01, 0.038, 0.09, 0.022, [0, 0, -s * 1.9]); pb.K('#ffffff', s * 0.026, -0.082, -0.15, 0.007, 0.024, 0.007, [PI, 0, 0]); } if (a === 'tiger') for (const s of [-1, 1]) { for (const y of [0.045, 0.0]) pb.B(f3, s * 0.093, y, -0.04, 0.02, 0.014, 0.07, [0, 0, s * 0.3]); pb.B(f3, s * 0.03, 0.115, -0.06, 0.016, 0.05, 0.04, [0.3, 0, s * 0.3]); } }
  else if (a === 'bird') { pb.K('#ffc933', 0, -0.03, -0.165, 0.042, 0.13, 0.034, [-PI / 2 - 0.15, 0, 0]); pb.K('#e0a020', 0, -0.068, -0.135, 0.028, 0.07, 0.02, [-PI / 2, 0, 0]); for (let k = -2; k <= 2; k++) pb.K(f2, k * 0.034, 0.17 - Math.abs(k) * 0.012, 0.01, 0.022, 0.12, 0.018, [-0.3, 0, -k * 0.32]); for (const s of [-1, 1]) pb.K(f3, s * 0.11, 0.02, 0.02, 0.032, 0.09, 0.016, [0, 0, -s * 1.7]); }
  else if (a === 'reindeer') { muz(-0.08, 0.05, 0.038); pb.E('#ff2e3e', 0, -0.03, -0.142, 0.024, 0.022, 0.022); for (const s of [-1, 1]) { pb.E(sk, s * 0.115, 0.045, 0.0, 0.05, 0.022, 0.03, [0, 0, s * 0.5]); pb.Y(f3, s * 0.065, 0.19, 0.0, 0.012, 0.15, 0.012, [0, 0, -s * 0.35]); pb.Y(f3, s * 0.12, 0.22, 0.0, 0.009, 0.08, 0.009, [0, 0, -s * 1.1]); pb.Y(f3, s * 0.075, 0.26, 0.0, 0.009, 0.07, 0.009, [0, 0, s * 0.45]); } }
  else if (a === 'unicorn') { muz(-0.085, 0.048, 0.04); pb.K('#ffd23f', 0, 0.2, -0.045, 0.024, 0.17, 0.024, [-0.25, 0, 0]); for (const s of [-1, 1]) pb.K(sk, s * 0.07, 0.135, 0.0, 0.03, 0.08, 0.02, [0, 0, -s * 0.3]); ['#ff5d8f', '#ffb02e', '#ffe14d', '#4fd08a', '#4f9df0', '#b07cff'].forEach((c, k) => pb.E(c, 0, 0.13 - k * 0.04, 0.05 + Math.min(k, 3) * 0.022, 0.05, 0.035, 0.05)); }
  else if (a === 'snowman') { pb.K('#ff8a1f', 0, -0.025, -0.16, 0.026, 0.11, 0.026, [-PI / 2, 0, 0]); pb.Y('#1b1b1f', 0, 0.115, 0, 0.125, 0.018, 0.125); pb.Y('#1b1b1f', 0, 0.175, 0, 0.078, 0.11, 0.078); pb.Y('#d7263d', 0, 0.135, 0, 0.081, 0.025, 0.081); }
  else if (a === 'gingerbread') { pb.T('#ffffff', 0, 0.075, -0.096, 0.07, 0.03, 0.02, 0.12, PI, [0, 0, 0]); for (const s of [-1, 1]) pb.E('#ff5d8f', s * 0.062, -0.035, -0.096, 0.018, 0.018, 0.008); }
  else if (a === 'yeti') { muz(-0.07, 0.062, 0.045); pb.E('#2a3550', 0, -0.028, -0.138, 0.022, 0.015, 0.012); for (const s of [-1, 1]) { pb.K('#f5eedc', s * 0.095, 0.13, 0.0, 0.028, 0.1, 0.028, [0, 0, -s * 0.7]); pb.E(sk, s * 0.1, -0.02, 0.01, 0.045, 0.075, 0.05); } for (let k = -2; k <= 2; k++) pb.K(sk, k * 0.038, 0.135, -0.02, 0.028, 0.075, 0.028, [0, 0, -k * 0.22]); }
  else if (a === 'elephant') { for (const s of [-1, 1]) pb.E(f3, s * 0.15, 0.02, 0.01, 0.01, 0.1, 0.09, [0, s * 0.5, 0]); pb.C(sk, 0, -0.1, -0.13, 0.034, 0.1, 1, 1, [-0.4, 0, 0]); pb.E(sk, 0, -0.185, -0.17, 0.034, 0.034, 0.034); for (const s of [-1, 1]) pb.K('#f5eedc', s * 0.04, -0.09, -0.12, 0.01, 0.06, 0.01, [-1.2, 0, s * 0.2]); }
}
function buildHead(L, O) {
  const pb = new PB(O.T), sk = L.skin, skD = shade(sk, 0.82), skL = shade(sk, 1.08), robot = L.animal === 'robot', alien = L.animal === 'alien';
  hairBack(pb, L);
  if (robot) {
    pb.B(L.skin, 0, 0.01, 0, 0.2, 0.19, 0.18); pb.B(shade(L.skin, 0.75), 0, 0.01, -0.092, 0.17, 0.12, 0.02); pb.Y('#444c63', 0, 0.14, 0, 0.01, 0.07, 0.01); pb.E(L.hat2, 0, 0.18, 0, 0.026, 0.026, 0.026);
    for (const s of [-1, 1]) pb.B('#444c63', s * 0.106, 0.0, 0, 0.026, 0.07, 0.07);
  } else if (L.animal && L.animal !== 'alien') animalHead(pb, L);
  else {
    pb.E(sk, 0, 0.012, 0.004, 0.1, 0.118, 0.108); pb.E(sk, 0, -0.058, -0.02, 0.086, 0.08, 0.088); pb.E(sk, 0, -0.1, -0.05, 0.045, 0.034, 0.04);
    if (alien) { pb.E(sk, 0, 0.06, 0, 0.115, 0.14, 0.115); for (const s of [-1, 1]) { pb.Y(skD, s * 0.05, 0.19, 0, 0.007, 0.1, 0.007, [0, 0, -s * 0.3]); pb.E(L.hat2, s * 0.085, 0.24, 0, 0.022, 0.022, 0.022); } for (const s of [-1, 1]) pb.E(skD, s * 0.105, -0.005, 0, 0.02, 0.05, 0.03); }
    else {
      pb.E(skD, 0, -0.02, -0.098, 0.017, 0.032, 0.026); pb.E(skL, 0, -0.046, -0.114, 0.019, 0.016, 0.018);
      for (const s of [-1, 1]) pb.E(skD, s * 0.104, -0.005, 0.0, 0.016, 0.036, 0.025);
    }
    beardOf(pb, L); hairFront(pb, L);
  }
  const hc = L.hatC, h2 = L.hat2; if (HATS[L.hat]) HATS[L.hat](pb, hc, h2);
  for (const f of L.face || []) if (FACEWEAR[f]) FACEWEAR[f](pb);
  return pb.geometry();
}

/* ---------- body ---------- */
function bodyCols(L) { return { skin: L.skin, fur: L.animal && L.animal !== 'alien' && L.animal !== 'robot' }; }
function buildChest(L, O) {
  const pb = new PB(O.T), b = O.bulk, c = L.topC, d = shade(c, 0.66), l = shade(c, 1.18), a2 = L.top2, t = L.top;
  const isDress = t === 'dress', robot = L.animal === 'robot';
  if (robot) {
    pb.B(c, 0, 0.2, 0, 0.4 * b, 0.46, 0.26 * b); pb.B(shade(c, 0.7), 0, 0.2, -0.132 * b, 0.28 * b, 0.26, 0.02); pb.E(L.hat2, 0, 0.26, -0.14 * b, 0.04, 0.04, 0.02); pb.B('#444c63', 0, -0.06, 0, 0.3 * b, 0.12, 0.2 * b); pb.Y('#444c63', 0, 0.44, 0, 0.05, 0.08, 0.05);
    for (const s of [-1, 1]) pb.E('#444c63', s * 0.23 * b, 0.36, 0, 0.08, 0.08, 0.08);
    return pb.geometry();
  }
  pb.E(c, 0, -0.05, 0, 0.168 * b, 0.17, 0.108 * b); pb.E(c, 0, 0.2, -0.005, 0.208 * b, 0.248, 0.134 * b);
  for (const s of [-1, 1]) { pb.E(c, s * 0.225 * b, 0.335, 0, 0.092 * b, 0.092, 0.092 * b); pb.E(c, s * 0.11 * b, 0.4, 0, 0.1 * b, 0.05, 0.085 * b); }
  const neckC = (t === 'tee' || t === 'jersey' || t === 'scrubs' || t === 'overalls' || t === 'dress') ? L.skin : shade(c, 0.85);
  pb.Y(L.skin, 0, 0.445, 0, 0.052, 0.1, 0.052); pb.Y(neckC, 0, 0.405, 0, 0.078, 0.05, 0.08);
  if (t === 'tee' || t === 'jersey' || t === 'scrubs' || t === 'dress') pb.E(L.skin, 0, 0.385, -0.06, 0.07, 0.04, 0.05);
  const stripe = (col, y, h) => pb.Y(col, 0, y, 0, 0.212 * b, h, 0.136 * b);
  if (t === 'shirt' || t === 'suit' || t === 'uniform') {
    pb.B(shade(a2 === '#ffffff' ? '#ffffff' : l, 1.0), -0.04, 0.4, -0.1 * b, 0.05, 0.03, 0.06, [0.2, 0, 0.5]); pb.B(l, 0.04, 0.4, -0.1 * b, 0.05, 0.03, 0.06, [0.2, 0, -0.5]);
  }
  if (t === 'shirt') for (let i = 0; i < 4; i++) pb.E(d, 0, 0.34 - i * 0.08, -0.133 * b, 0.012, 0.012, 0.01);
  if (t === 'suit') { pb.B(a2, 0, 0.26, -0.134 * b, 0.1, 0.36, 0.01); for (const s of [-1, 1]) pb.B(d, s * 0.075, 0.28, -0.14 * b, 0.07, 0.34, 0.012, [0, 0, s * 0.18]); pb.E(d, 0, 0.0, 0, 0.2 * b, 0.12, 0.13 * b); stripe(c, 0.3, 0.3); }
  if (t === 'uniform') {
    for (const s of [-1, 1]) { pb.B(a2, s * 0.2 * b, 0.4, 0, 0.1, 0.018, 0.1); pb.B(d, s * 0.1 * b, 0.26, -0.138 * b, 0.07, 0.07, 0.012); }
    pb.Y('#1b1b1d', 0, 0.03, 0, 0.212 * b, 0.045, 0.138 * b); pb.B('#d8c070', 0, 0.03, -0.14 * b, 0.04, 0.036, 0.01); pb.E(a2, -0.09 * b, 0.27, -0.142 * b, 0.026, 0.03, 0.01);
  }
  if (t === 'coat') { pb.E('#fafafa', 0, 0.1, 0, 0.23 * b, 0.4, 0.15 * b); pb.Y('#f4f4f4', 0, -0.12, 0, 0.215 * b, 0.28, 0.14 * b); pb.B('#d9dde6', 0, 0.2, -0.15 * b, 0.012, 0.5, 0.01); for (const s of [-1, 1]) { pb.B('#e6e9f0', s * 0.07, 0.36, -0.13 * b, 0.07, 0.12, 0.012, [0, 0, s * 0.3]); pb.B('#e6e9f0', s * 0.12 * b, 0.1, -0.14 * b, 0.07, 0.07, 0.01); } pb.B(a2, 0.12 * b, 0.26, -0.14 * b, 0.025, 0.04, 0.01); }
  if (t === 'apron') { pb.B(a2, 0, 0.17, -0.14 * b, 0.26 * b, 0.4, 0.016); pb.B(a2, 0, 0.4, -0.12 * b, 0.1, 0.03, 0.02); pb.B(shade(a2, 0.85), 0, 0.1, -0.15 * b, 0.14, 0.09, 0.012); pb.B(a2, 0, 0.33, 0.05, 0.02, 0.02, 0.28, [0, 0, 0]); }
  if (t === 'vest') { pb.E(a2, 0, 0.205, -0.01, 0.222 * b, 0.262, 0.14 * b); for (const y of [0.1, 0.28]) pb.Y('#f1f3f6', 0, y, 0, 0.226 * b, 0.034, 0.145 * b); for (const s of [-1, 1]) pb.B('#f1f3f6', s * 0.1 * b, 0.25, -0.14 * b, 0.032, 0.3, 0.012); }
  if (t === 'hoodie') { pb.E(d, 0, 0.4, 0.075, 0.115, 0.07, 0.07); pb.B(d, 0, 0.0, -0.11 * b, 0.19 * b, 0.07, 0.04); }
  if (t === 'armor') { pb.B(a2, 0, 0.25, -0.15 * b, 0.34 * b, 0.34, 0.06); pb.B(shade(a2, 0.7), 0, 0.0, -0.13 * b, 0.28 * b, 0.12, 0.05); for (const s of [-1, 1]) pb.E(a2, s * 0.265 * b, 0.36, 0, 0.13 * b, 0.1, 0.13 * b); pb.B(L.hat2, 0, 0.26, -0.185 * b, 0.1, 0.14, 0.012); }
  if (t === 'overalls') { pb.B(a2, 0, 0.13, -0.135 * b, 0.22 * b, 0.28, 0.02); for (const s of [-1, 1]) pb.B(a2, s * 0.09, 0.34, -0.1, 0.04, 0.22, 0.02, [0.3, 0, 0]); pb.B(d, 0, 0.2, -0.148 * b, 0.1, 0.07, 0.01); }
  if (t === 'jersey') { for (const y of [0.15, 0.35]) pb.Y(a2, 0, y, 0, 0.214 * b, 0.05, 0.138 * b); pb.B(a2, 0, 0.26, 0.138 * b, 0.12, 0.14, 0.01); pb.B(a2, 0, 0.26, -0.138 * b, 0.1, 0.12, 0.01); }
  if (t === 'scrubs') { pb.B(shade(c, 0.8), 0, 0.37, -0.11 * b, 0.1, 0.1, 0.012, [0.2, 0, 0.6]); pb.B(shade(c, 0.8), 0, 0.37, -0.11 * b, 0.1, 0.1, 0.012, [0.2, 0, -0.6]); }
  if (t === 'agbada') { pb.E(c, 0, 0.1, 0, 0.3 * b, 0.46, 0.17 * b); pb.Y(c, 0, -0.3, 0, 0.285 * b, 0.7, 0.17 * b); pb.B(a2, 0, 0.22, -0.172 * b, 0.12, 0.7, 0.012); for (const s of [-1, 1]) pb.B(a2, s * 0.17, 0.3, -0.16 * b, 0.02, 0.5, 0.01); pb.Y(shade(c, 0.7), 0, -0.63, 0, 0.29 * b, 0.03, 0.18 * b); }
  if (t === 'robe') { pb.E(c, 0, 0.1, 0, 0.26 * b, 0.4, 0.16 * b); pb.Y(c, 0, -0.34, 0, 0.27 * b, 0.78, 0.17 * b); pb.Y(a2, 0, 0.0, 0, 0.222 * b, 0.05, 0.15 * b); pb.B(a2, 0, 0.2, -0.162 * b, 0.07, 0.46, 0.01); }
  if (t === 'sheet') { pb.E(c, 0, 0.1, 0, 0.27 * b, 0.45, 0.2 * b); pb.Y(c, 0, -0.3, 0, 0.27 * b, 0.45, 0.2 * b); for (let i = 0; i < 5; i++) pb.K(c, -0.2 + i * 0.1, -0.56, 0, 0.055, 0.1, 0.055, [PI, 0, 0]); }
  if (t === 'rags') { for (let i = 0; i < 4; i++) pb.K(c, -0.15 + i * 0.1, -0.1, -0.1 * b, 0.05, 0.14, 0.04, [PI, 0, 0.1 * i]); pb.B(shade(c, 0.6), 0.06, 0.18, -0.135 * b, 0.09, 0.07, 0.01); }
  if (t === 'spacesuit') { pb.E('#f4f6fa', 0, 0.12, 0, 0.26 * b, 0.4, 0.17 * b); pb.Y('#f4f6fa', 0, -0.06, 0, 0.22 * b, 0.16, 0.14 * b); pb.B(a2, 0, 0.26, -0.172 * b, 0.2, 0.16, 0.02); pb.E('#e5484d', -0.05, 0.27, -0.186 * b, 0.02, 0.02, 0.01); pb.E('#35e0a1', 0.05, 0.27, -0.186 * b, 0.02, 0.02, 0.01); pb.B('#9aa3b2', 0, 0.12, -0.17 * b, 0.2, 0.04, 0.02); pb.Y('#c9d0da', 0, 0.42, 0, 0.12, 0.06, 0.12); pb.B('#e5484d', 0.12 * b, 0.34, -0.15 * b, 0.07, 0.05, 0.01); }
  if (t === 'wraps') for (let i = 0; i < 7; i++) pb.Y(i % 2 ? '#e8e2cf' : '#d6cfb6', 0, -0.05 + i * 0.07, 0, 0.215 * b, 0.032, 0.14 * b, [0, 0, 0.1 * (i % 3 - 1)]);
  if (isDress) { pb.Y(c, 0, 0.14, 0, 0.215 * b, 0.12, 0.14 * b); if (a2 !== '#ffffff') pb.Y(a2, 0, 0.1, 0, 0.222 * b, 0.034, 0.145 * b); }
  if (L.extra.includes('tie')) { pb.B('#c9333a', 0, 0.3, -0.14 * b, 0.034, 0.22, 0.012); pb.E('#c9333a', 0, 0.395, -0.12 * b, 0.026, 0.026, 0.02); }
  if (L.extra.includes('bowtie')) { pb.E('#c9333a', -0.03, 0.4, -0.12 * b, 0.03, 0.02, 0.015); pb.E('#c9333a', 0.03, 0.4, -0.12 * b, 0.03, 0.02, 0.015); }
  if (L.extra.includes('scarf')) { pb.Y(L.hat2, 0, 0.4, 0, 0.09, 0.05, 0.09); pb.B(L.hat2, 0.05, 0.28, -0.12 * b, 0.05, 0.22, 0.02); }
  if (L.extra.includes('badge')) pb.K('#ffd23f', -0.1 * b, 0.28, -0.148 * b, 0.034, 0.045, 0.01, [PI / 2, 0, 0]);
  if (L.extra.includes('belt')) { pb.Y('#3a2a1c', 0, 0.02, 0, 0.214 * b, 0.04, 0.14 * b); pb.B('#d8b04a', 0, 0.02, -0.142 * b, 0.04, 0.034, 0.01); }
  if (L.extra.includes('backpack')) { pb.B(L.hat2, 0, 0.2, 0.2 * b, 0.28, 0.36, 0.14); pb.B(shade(L.hat2, 0.75), 0, 0.12, 0.28 * b, 0.2, 0.14, 0.03); for (const s of [-1, 1]) pb.B(shade(L.hat2, 0.6), s * 0.11, 0.3, -0.0, 0.03, 0.04, 0.3); }
  if (L.extra.includes('capeback')) { pb.B(L.hat2, 0, 0.0, 0.14 * b, 0.36 * b, 0.9, 0.025, [-0.08, 0, 0]); pb.B(shade(L.hat2, 0.7), 0, 0.4, 0.12 * b, 0.4 * b, 0.05, 0.05); }
  if (L.extra.includes('sash')) pb.Y(L.hat2, 0, 0.2, 0, 0.215 * b, 0.06, 0.14 * b, [0, 0, 0.9]);
  if (L.extra.includes('stethoscope')) { pb.T('#2b2f3a', 0, 0.36, -0.08, 0.1, 0.1, 0.1, 0.1, PI, [0, 0, PI]); pb.E('#9aa3b2', 0, 0.2, -0.14, 0.025, 0.025, 0.012); }
  if (L.extra.includes('camera')) { pb.B('#2b2f3a', 0.0, 0.22, -0.18 * b, 0.12, 0.08, 0.06); pb.E('#8fd0ff', 0, 0.22, -0.215 * b, 0.03, 0.03, 0.015); }
  if (L.extra.includes('medal')) { pb.B('#e5484d', 0, 0.3, -0.14 * b, 0.04, 0.12, 0.01); pb.E('#ffd23f', 0, 0.22, -0.145 * b, 0.04, 0.04, 0.012); }
  return pb.geometry();
}
function buildHips(L, O) {
  const pb = new PB(O.T), b = O.bulk, t = L.top, bt = L.bottom, pc = L.botC;
  if (L.animal === 'robot') { pb.B(pc, 0, 0, 0, 0.3 * b, 0.14, 0.2 * b); return pb.geometry(); }
  const body = t === 'robe' || t === 'agbada' || t === 'sheet' ? L.topC : pc;
  pb.E(bt === 'skirt' ? L.topC : pc, 0, 0, 0, 0.19 * b, 0.12, 0.13 * b);
  if (bt === 'skirt') pb.Y(pc, 0, -0.1, 0, 0.26 * b, 0.26, 0.2 * b, [0, 0, 0]);
  if (bt === 'skirt' && L.skirtFlare) pb.K(pc, 0, -0.14, 0, 0.34 * b, 0.34, 0.26 * b, [PI, 0, 0]);
  if (bt === 'wrapper') { pb.Y(pc, 0, -0.18, 0, 0.23 * b, 0.46, 0.17 * b); pb.B(L.hat2, 0, -0.1, -0.17 * b, 0.1, 0.24, 0.012); }
  if (bt === 'pants' && L.animal == null || bt === 'shorts') pb.Y('#1c1c1f', 0, 0.075, 0, 0.194 * b, 0.04, 0.132 * b);
  if (L.tail) {
    const tc = L.tailC || L.skin, a = L.animal;
    if (a === 'cat' || a === 'monkey') for (let k = 0; k < 6; k++) pb.E(tc, 0, -0.02 + k * 0.045 + (k > 3 ? 0.02 : 0), 0.14 + sin(k * 0.8) * 0.06, 0.028, 0.04, 0.028);
    else if (a === 'dog' || a === 'lion' || a === 'cow') { pb.C(tc, 0, 0.06, 0.18, 0.026, 0.18, 1, 1, [-0.9, 0, 0]); pb.E(a === 'lion' ? L.fur3 || '#6b3d1a' : tc, 0, 0.18, 0.26, 0.04, 0.05, 0.04); }
    else if (a === 'rabbit') pb.E('#ffffff', 0, 0.02, 0.15, 0.06, 0.06, 0.06);
    else if (a === 'pig') pb.E(tc, 0, 0.0, 0.15, 0.024, 0.024, 0.024);
    else pb.C(tc, 0, 0.0, 0.16, 0.02, 0.14, 1, 1, [-0.7, 0, 0]);
  }
  return pb.geometry();
}
function buildArm(L, O, side) {
  const b = O.bulk, t = L.top, sg = side === 'r' ? 1 : -1, ua = new PB(O.T), fa = new PB(O.T), hand = new PB(O.T);
  const robot = L.animal === 'robot', fur = L.animal && !robot && L.animal !== 'alien';
  const longSleeve = ['spacesuit', 'shirt', 'suit', 'uniform', 'coat', 'hoodie', 'armor', 'robe', 'agbada', 'rags', 'wraps', 'sheet', 'apron', 'vest'].includes(t) && !L.shortSleeve;
  const sc = longSleeve ? L.topC : L.skin, sh = t === 'agbada' ? L.topC : sc, skin = L.skin;
  if (robot) { ua.C('#6b7396', 0, -0.15, 0, 0.05, 0.19); ua.E('#444c63', 0, 0, 0, 0.07, 0.07, 0.07); fa.C('#6b7396', 0, -0.14, 0, 0.045, 0.17); fa.E('#444c63', 0, 0, 0, 0.05, 0.05, 0.05); hand.E(L.hat2, 0, -0.05, 0, 0.055, 0.06, 0.05); return [ua.geometry(), fa.geometry(), hand.geometry()]; }
  if (longSleeve) ua.C(sc, 0, -0.15, 0, 0.062 * b, 0.19); else { ua.C(sc, 0, -0.085, 0, 0.064 * b, 0.07); ua.C(skin, 0, -0.215, 0, 0.05 * b, 0.12); }
  ua.E(sc, 0, 0, 0, 0.088 * b, 0.088, 0.088 * b);
  if (t === 'agbada') { ua.K(L.topC, 0, -0.2, 0, 0.17 * b, 0.4, 0.14 * b); ua.Y(L.top2, 0, -0.395, 0, 0.17 * b, 0.025, 0.14 * b); }
  if (t === 'armor') ua.E(L.top2, 0, 0.01, 0, 0.115 * b, 0.075, 0.105 * b);
  if (t === 'jersey' || t === 'scrubs') { /* short sleeve */ }
  fa.E(longSleeve ? sc : skin, 0, 0, 0, 0.054 * b, 0.054, 0.054 * b); fa.C(longSleeve ? sc : skin, 0, -0.14, 0, 0.049 * b, 0.17);
  if (longSleeve && t !== 'agbada') fa.Y(shade(sc, 0.8), 0, -0.245, 0, 0.05 * b, 0.026, 0.05 * b);
  if (L.extra.includes('watch')) fa.B('#1d1f22', 0, -0.245, 0, 0.056, 0.026, 0.056);
  const hc = L.glove || skin;
  hand.E(hc, 0, -0.05, -0.012, 0.046, 0.066, 0.042); hand.E(hc, -sg * 0.034, -0.042, -0.026, 0.018, 0.034, 0.022);
  for (let i = 0; i < 4; i++) hand.E(hc, (i - 1.5) * 0.019, -0.092, -0.022, 0.0095, 0.03, 0.012);
  if (fur) { fa.C(L.skin, 0, -0.14, 0, 0.05 * b, 0.17); if (!longSleeve) ua.C(L.skin, 0, -0.15, 0, 0.056 * b, 0.19); }
  return [ua.geometry(), fa.geometry(), hand.geometry()];
}
function buildLeg(L, O, side) {
  const b = O.bulk, sg = side === 'r' ? 1 : -1, th = new PB(O.T), sh = new PB(O.T), ft = new PB(O.T), robot = L.animal === 'robot';
  const bt = L.bottom, pc = L.botC, sk = L.skin, fur = L.animal && !robot && L.animal !== 'alien';
  const bare = bt === 'skirt' || bt === 'wrapper' || L.top === 'robe' && bt !== 'pants', shorts = bt === 'shorts', legC = fur ? sk : bare ? sk : pc;
  if (robot) { th.C('#6b7396', 0, -0.225, 0, 0.06, 0.28); th.E('#444c63', 0, 0, 0, 0.08, 0.08, 0.08); sh.C('#6b7396', 0, -0.17, 0, 0.055, 0.24); sh.E('#444c63', 0, 0, 0, 0.065, 0.065, 0.065); ft.B('#2b2f3a', 0, -0.05, -0.05, 0.12, 0.07, 0.24); return [th.geometry(), sh.geometry(), ft.geometry()]; }
  th.E(legC, 0, 0, 0, 0.098 * b, 0.098, 0.098 * b); th.C(legC, 0, -0.225, 0, 0.09 * b, 0.28); th.E(legC, 0, -0.44, 0, 0.076 * b, 0.076, 0.076 * b);
  if (shorts) { th.C(pc, 0, -0.14, 0, 0.1 * b, 0.12); }
  sh.C(shorts || bare || fur ? sk : pc, 0, -0.2, 0, 0.07 * b, 0.28);
  if (!fur && L.socks) sh.Y(L.socks, 0, -0.3, 0, 0.074 * b, 0.12, 0.074 * b);
  if (fur) { ft.E(L.fur3 || shade(sk, 0.8), 0, -0.045, -0.05, 0.07 * b, 0.05, 0.12); }
  else {
    const sc = L.shoeC, boot = L.boots;
    if (boot) sh.C(sc, 0, -0.32, 0, 0.078 * b, 0.16);
    ft.E(sc, 0, -0.045, -0.05, 0.066 * b, 0.054, 0.13); ft.E(shade(sc, 1.2), 0, -0.04, -0.12, 0.05 * b, 0.04, 0.05); ft.B(L.sole || shade(sc, 0.55), 0, -0.082, -0.055, 0.11 * b, 0.02, 0.23);
  }
  return [th.geometry(), sh.geometry(), ft.geometry()];
}


/* ---------- TOY BLOCK FIGURES: chunky plastic bodies, rounded-block heads, glossy and outline-free ---------- */
const toyB = (pb, col, x, y, z, sx, sy, sz, r = 0.14, rot) => pb.add(prim('r', r), col, x, y, z, sx, sy, sz, rot);
function toyHead(L, O) {
  if (L.animal) return buildHead(L, O);
  const pb = new PB(O.T);
  hairBack(pb, L);
  toyB(pb, L.skin, 0, -0.005, 0, 0.214, 0.22, 0.2, 0.3);
  beardOf(pb, L);
  if (['mohawk', 'spiky', 'afro', 'curly'].includes(L.hair)) hairFront(pb, L);
  if (!['none', 'afro', 'mohawk'].includes(L.hair)) {   // one chunky moulded hair piece: top, back, sides and a fringe
    const h = L.hairC;
    toyB(pb, h, 0, 0.097, 0.008, 0.234, L.hair === 'buzz' ? 0.045 : 0.07, 0.224, 0.3);
    toyB(pb, h, 0, 0.035, 0.085, 0.228, 0.14, 0.055, 0.2);
    for (const s of [-1, 1]) toyB(pb, h, s * 0.105, 0.055, 0.025, 0.028, 0.09, 0.14, 0.2);
    if (L.hair !== 'buzz') toyB(pb, h, L.hair === 'side' ? 0.035 : 0, 0.09, -0.092, 0.17, 0.036, 0.035, 0.3, [0, 0, L.hair === 'side' ? -0.14 : 0]);
  }
  if (HATS[L.hat]) HATS[L.hat](pb, L.hatC, L.hat2);
  for (const f of L.face || []) if (FACEWEAR[f]) FACEWEAR[f](pb);
  return pb.geometry();
}
function toyChest(L, O) {
  const pb = new PB(O.T), b = O.bulk, c = L.topC, d = shade(c, 0.66), a2 = L.top2, t = L.top, w = 0.4 * b, dp = 0.22 * b, f = -dp / 2 - 0.006;
  const panel = (col, x, y, sx, sy, rot) => toyB(pb, col, x, y, f, sx, sy, 0.016, 0.08, rot);
  toyB(pb, c, 0, 0.15, 0, w, 0.54, dp, 0.08);
  pb.Y(L.skin, 0, 0.44, 0, 0.055, 0.08, 0.055);
  if (['shirt', 'suit', 'uniform', 'coat'].includes(t)) for (const s of [-1, 1]) panel(t === 'shirt' ? shade(c, 1.2) : '#ffffff', s * 0.045, 0.375, 0.085, 0.035, [0, 0, -s * 0.55]);
  if (t === 'shirt') for (let i = 0; i < 4; i++) panel(d, 0, 0.3 - i * 0.085, 0.022, 0.022);
  if (t === 'suit') { panel(a2, 0, 0.22, 0.09, 0.32); for (const s of [-1, 1]) panel(d, s * 0.08 * b, 0.25, 0.05, 0.32, [0, 0, -s * 0.2]); }
  if (t === 'uniform') { for (const s of [-1, 1]) { panel(d, s * 0.1 * b, 0.23, 0.09, 0.08); toyB(pb, a2, s * w * 0.36, 0.425, 0, 0.1, 0.02, dp * 0.7); } panel('#ffd23f', -0.1 * b, 0.3, 0.05, 0.055); }
  if (t === 'coat') { panel('#ffffff', 0, 0.13, w * 0.9, 0.48); panel('#c9d0da', 0, 0.13, 0.012, 0.48); }
  if (t === 'apron') { panel(a2, 0, 0.1, w * 0.7, 0.42); panel(a2, 0, 0.36, 0.11, 0.1); }
  if (t === 'vest') { panel(a2, 0, 0.16, w * 0.96, 0.46); for (const y of [0.08, 0.26]) panel('#f1f3f6', 0, y, w * 0.98, 0.036); }
  if (t === 'hoodie') { toyB(pb, d, 0, 0.4, dp * 0.55, 0.24, 0.13, 0.1, 0.3); panel(d, 0, 0.02, w * 0.6, 0.1); }
  if (t === 'armor') { panel(a2, 0, 0.22, w * 0.9, 0.34); panel(L.hat2, 0, 0.23, 0.09, 0.13); }
  if (t === 'overalls') { panel(a2, 0, 0.07, w * 0.65, 0.34); for (const s of [-1, 1]) panel(a2, s * 0.11 * b, 0.31, 0.045, 0.22); }
  if (t === 'jersey' && L.num == null) for (const y of [0.08, 0.3]) toyB(pb, a2, 0, y, 0, w + 0.008, 0.055, dp + 0.008);
  if (t === 'jersey' && L.num != null) {          // big seven-segment shirt number, front and back
    const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abfgcd'], AT = { a: [0, 0.07, 1], g: [0, 0, 1], d: [0, -0.07, 1], f: [-0.035, 0.035, 0], b: [0.035, 0.035, 0], e: [-0.035, -0.035, 0], c: [0.035, -0.035, 0] };
    const ds = String(L.num), ink = a2.toLowerCase() === c.toLowerCase() ? '#ffffff' : a2;
    for (const side of [-1, 1]) [...ds].forEach((ch, k) => { const cx = (k - (ds.length - 1) / 2) * 0.11; for (const sg of SEG[+ch]) { const [dx, dy, flat] = AT[sg]; toyB(pb, ink, side * (cx + dx), 0.2 + dy, side * (dp / 2 + 0.01), flat ? 0.092 : 0.026, flat ? 0.026 : 0.092, 0.014, 0.2); } });
    toyB(pb, ink, 0, -0.06, 0, w + 0.008, 0.03, dp + 0.008);
  }
  if (t === 'tee') { pb.E(shade(c, 0.78), 0, 0.245, f, 0.092, 0.092, 0.008); pb.E(a2, 0, 0.245, f - 0.008, 0.055, 0.055, 0.006); }
  if (t === 'scrubs') { panel(shade(c, 0.78), 0, 0.33, 0.1, 0.1, [0, 0, PI / 4]); }
  if (t === 'agbada' || t === 'robe' || t === 'sheet') { toyB(pb, c, 0, -0.32, 0, w * 1.22, 0.66, dp * 1.25, 0.08); toyB(pb, a2, 0, 0.0, -dp * 0.63, 0.07, 0.78, 0.016); }
  if (t === 'spacesuit') { panel(a2, 0, 0.24, 0.2, 0.15); pb.E('#e5484d', -0.045, 0.25, f - 0.014, 0.022, 0.022, 0.01); pb.E('#35e0a1', 0.045, 0.25, f - 0.014, 0.022, 0.022, 0.01); }
  if (t === 'rags') panel(d, 0.07, 0.15, 0.1, 0.09, [0, 0, 0.3]);
  if (t === 'wraps') for (let i = 0; i < 5; i++) toyB(pb, i % 2 ? '#e8e2cf' : '#cfc7ac', 0, -0.04 + i * 0.1, 0, w + 0.008, 0.035, dp + 0.008);
  if (t === 'dress' && a2 !== '#ffffff') toyB(pb, a2, 0, 0.02, 0, w + 0.008, 0.045, dp + 0.008);
  const x = L.extra;
  if (x.includes('tie')) panel('#d9343c', 0, 0.26, 0.042, 0.24);
  if (x.includes('bowtie')) for (const s of [-1, 1]) panel('#d9343c', s * 0.032, 0.36, 0.055, 0.04);
  if (x.includes('scarf')) { toyB(pb, L.hat2, 0, 0.415, 0, 0.2, 0.06, 0.2, 0.3); panel(L.hat2, 0.06, 0.28, 0.06, 0.24); }
  if (x.includes('badge')) pb.E('#ffd23f', -0.11 * b, 0.28, f - 0.006, 0.036, 0.04, 0.01);
  if (x.includes('belt')) { toyB(pb, '#3a2a1c', 0, -0.07, 0, w + 0.01, 0.05, dp + 0.01); panel('#e0b84a', 0, -0.07, 0.055, 0.042); }
  if (x.includes('backpack')) toyB(pb, L.hat2, 0, 0.17, dp * 0.95, 0.28, 0.36, 0.15, 0.2);
  if (x.includes('capeback')) toyB(pb, L.hat2, 0, -0.02, dp * 0.68, w * 1.05, 0.88, 0.028, 0.05, [-0.08, 0, 0]);
  if (x.includes('sash')) panel('#d9343c', 0, 0.2, 0.075, 0.55, [0, 0, -0.62]);
  if (x.includes('stethoscope')) { pb.T('#2b2f3a', 0, 0.36, f - 0.01, 0.1, 0.1, 0.1, 0.1, PI, [0, 0, PI]); pb.E('#9aa3b2', 0, 0.21, f - 0.01, 0.03, 0.03, 0.012); }
  if (x.includes('camera')) { panel('#2b2f3a', 0, 0.18, 0.14, 0.095); pb.E('#8fd0ff', 0, 0.18, f - 0.012, 0.03, 0.03, 0.014); }
  if (x.includes('medal')) { panel('#e5484d', 0, 0.3, 0.04, 0.12); pb.E('#ffd23f', 0, 0.22, f - 0.008, 0.045, 0.045, 0.012); }
  return pb.geometry();
}
function toyHips(L, O) {
  const pb = new PB(O.T), b = O.bulk, t = L.top, bt = L.bottom, long = t === 'robe' || t === 'agbada' || t === 'sheet';
  toyB(pb, long ? L.topC : bt === 'skirt' && t === 'dress' ? L.topC : L.botC, 0, -0.01, 0, 0.39 * b, 0.12, 0.215 * b, 0.1);
  if (bt === 'skirt') toyB(pb, L.botC, 0, -0.13, 0, 0.45 * b, 0.25, 0.27 * b, 0.1);
  if (bt === 'wrapper') toyB(pb, L.botC, 0, -0.19, 0, 0.41 * b, 0.42, 0.25 * b, 0.08);
  if (L.tail) pb.C(L.tailC || L.skin, 0, 0.04, 0.17, 0.035, 0.2, 1, 1, [-0.9, 0, 0]);
  return pb.geometry();
}
function toyArm(L, O, side) {
  const b = O.bulk, ua = new PB(O.T), fa = new PB(O.T), hand = new PB(O.T), robot = L.animal === 'robot';
  const long = ['spacesuit', 'shirt', 'suit', 'uniform', 'coat', 'hoodie', 'armor', 'robe', 'agbada', 'rags', 'wraps', 'sheet', 'apron', 'vest'].includes(L.top) && !L.shortSleeve;
  const skin = L.glove || L.skin, sleeve = robot || long ? L.topC : skin, aw = 0.145 * b;
  toyB(ua, long ? sleeve : skin, 0, -0.13, 0, aw, 0.36, 0.165 * b, 0.16);
  if (!long && !robot) toyB(ua, L.topC, 0, -0.035, 0, aw + 0.014, 0.17, 0.165 * b + 0.014, 0.16);
  toyB(fa, sleeve, 0, -0.12, 0, aw * 0.95, 0.27, 0.155 * b, 0.16);
  if (L.extra.includes('watch')) toyB(fa, '#1d1f22', 0, -0.22, 0, aw + 0.004, 0.035, 0.16 * b);
  toyB(hand, skin, 0, -0.025, 0, 0.095, 0.085, 0.11, 0.3);
  return [ua.geometry(), fa.geometry(), hand.geometry()];
}
function toyLeg(L, O) {
  const b = O.bulk, th = new PB(O.T), sh = new PB(O.T), ft = new PB(O.T), bt = L.bottom, robot = L.animal === 'robot';
  const bare = !robot && (bt === 'skirt' || bt === 'wrapper' || bt === 'shorts' || L.animal), leg = bare ? L.skin : L.botC, w = 0.175 * b;
  toyB(th, bt === 'shorts' ? L.botC : leg, 0, -0.22, 0, w, 0.49, 0.19 * b, 0.1);
  toyB(sh, leg, 0, -0.22, 0, w * 0.96, 0.46, 0.182 * b, 0.1);
  toyB(ft, L.animal ? L.fur3 || shade(L.skin, 0.8) : L.shoeC, 0, -0.035, -0.035, w + 0.008, 0.085, 0.255, 0.25);
  if (!L.animal) toyB(ft, '#f4f4f6', 0, -0.07, -0.035, w + 0.016, 0.028, 0.265, 0.2);
  return [th.geometry(), sh.geometry(), ft.geometry()];
}

/* ---------- held items (grip at origin, blade toward +Y) ---------- */
function buildHeld(THREE, name) {
  const pb = new PB(THREE);
  switch (name) {
    case 'cutlass': pb.B('#7a4a24', 0, 0.0, 0, 0.04, 0.16, 0.04); pb.B('#d8b04a', 0, 0.09, 0, 0.14, 0.025, 0.05); pb.B('#cfd5de', 0, 0.35, 0, 0.05, 0.5, 0.012, [0, 0, -0.06]); break;
    case 'hoe': pb.C('#7a4a24', 0, 0.1, 0, 0.022, 0.9); pb.B('#9aa3b2', 0.07, 0.62, 0, 0.18, 0.06, 0.02, [0, 0, 0.5]); break;
    case 'cane': pb.C('#6b4a2b', 0, 0.3, 0, 0.018, 0.62); pb.E('#d8b04a', 0, 0.64, 0, 0.04, 0.04, 0.04); break;
    case 'pointer': pb.C('#c0392b', 0, 0.28, 0, 0.012, 0.6); break;
    case 'book': pb.B('#4f7cf0', 0, 0.12, 0, 0.17, 0.23, 0.04); pb.B('#fff', 0.01, 0.12, 0, 0.15, 0.21, 0.044); break;
    case 'phone': pb.B('#2c3347', 0, 0.07, 0, 0.07, 0.14, 0.012); pb.B('#8fd6ff', 0, 0.07, -0.008, 0.058, 0.12, 0.004); break;
    case 'mic': pb.C('#2c3347', 0, 0.08, 0, 0.018, 0.2); pb.E('#9aa3b2', 0, 0.22, 0, 0.05, 0.055, 0.05); break;
    case 'flag': pb.C('#8a5a33', 0, 0.45, 0, 0.012, 1.1); pb.B('#e63946', 0.14, 0.88, 0, 0.28, 0.2, 0.01); break;
    case 'ball': pb.E('#ffffff', 0, 0.1, 0, 0.11, 0.11, 0.11); pb.E('#2c3347', 0, 0.1, -0.1, 0.04, 0.04, 0.02); pb.E('#2c3347', 0.08, 0.14, 0.06, 0.035, 0.035, 0.02); break;
    case 'baton': pb.C('#1b1b1d', 0, 0.2, 0, 0.022, 0.45); break;
    case 'briefcase': pb.B('#5b3a22', 0, -0.08, 0, 0.34, 0.24, 0.1); pb.B('#d8b04a', 0, 0.06, 0, 0.1, 0.03, 0.03); break;
    case 'wrench': pb.C('#9aa3b2', 0, 0.2, 0, 0.022, 0.42); pb.T('#9aa3b2', 0, 0.46, 0, 0.05, 0.05, 0.05, 0.3, PI * 1.6, [PI / 2, 0, 0]); break;
    case 'staff': pb.C('#6b4a2b', 0, 0.5, 0, 0.02, 1.4); pb.E('#6bf0ff', 0, 1.25, 0, 0.07, 0.07, 0.07); break;
    case 'torch': pb.C('#6b4a2b', 0, 0.12, 0, 0.022, 0.3); pb.K('#ff9a2e', 0, 0.36, 0, 0.07, 0.18, 0.07); pb.K('#ffe27a', 0, 0.35, 0, 0.04, 0.12, 0.04); break;
    case 'clipboard': pb.B('#a56a38', 0, 0.12, 0, 0.2, 0.28, 0.02); pb.B('#fff', 0, 0.12, -0.012, 0.17, 0.24, 0.006); break;
    case 'ladle': pb.C('#9aa3b2', 0, 0.16, 0, 0.012, 0.36); pb.E('#9aa3b2', 0, 0.38, 0, 0.055, 0.04, 0.055); break;
    case 'umbrella': pb.C('#2b2f3a', 0, 0.3, 0, 0.012, 0.8); pb.S('#e5484d', 0, 0.7, 0, 0.3, 0.2, 0.3, 1.6); break;
    case 'bag': pb.B('#c9333a', 0, -0.06, 0, 0.26, 0.28, 0.1); pb.T('#7a2020', 0, 0.1, 0, 0.1, 0.1, 0.1, 0.12, PI, [0, 0, 0]); break;
    case 'sword': pb.B('#4a3320', 0, -0.02, 0, 0.04, 0.16, 0.04); pb.B('#d8b04a', 0, 0.07, 0, 0.2, 0.035, 0.06); pb.B('#dfe5ee', 0, 0.45, 0, 0.065, 0.72, 0.016); pb.K('#dfe5ee', 0, 0.86, 0, 0.033, 0.1, 0.008); break;
    case 'katana': pb.B('#1b1b1f', 0, -0.04, 0, 0.036, 0.22, 0.036); pb.Y('#d8b04a', 0, 0.075, 0, 0.055, 0.016, 0.055); pb.B('#eef2f8', 0, 0.45, 0, 0.038, 0.74, 0.012, [0, 0, -0.045]); break;
    case 'spear': pb.C('#8a5a33', 0, 0.35, 0, 0.018, 1.45); pb.K('#dfe5ee', 0, 1.19, 0, 0.055, 0.2, 0.018); pb.E('#c1121f', 0, 1.06, 0, 0.045, 0.035, 0.045); break;
    case 'axe': pb.C('#6b4a2b', 0, 0.28, 0, 0.024, 0.75); for (const s of [-1, 1]) { pb.B('#aeb6c4', s * 0.09, 0.57, 0, 0.13, 0.17, 0.025); pb.B('#dfe5ee', s * 0.165, 0.57, 0, 0.035, 0.23, 0.016); } break;
    case 'longbow': pb.T('#8a5a33', -0.18, 0.12, 0, 0.45, 0.45, 0.45, 0.045, PI * 0.72, [0, 0, -PI * 0.36]); pb.B('#eeeeee', 0.0, 0.12, 0, 0.006, 0.8, 0.006); pb.C('#c9a24a', 0.02, 0.12, -0.12, 0.009, 0.5, 1, 1, [PI / 2, 0, 0]); break;
    case 'shuriken': for (let k = 0; k < 4; k++) pb.K('#cfd5de', Math.sin(k * PI / 2) * 0.07, 0.06 + Math.cos(k * PI / 2) * 0.07, 0, 0.032, 0.12, 0.008, [0, 0, -k * PI / 2]); pb.E('#2b2f3a', 0, 0.06, 0, 0.028, 0.028, 0.014); break;
    case 'microscope': pb.B('#2b2f3a', 0, 0.1, 0, 0.1, 0.2, 0.06); break;
    case 'cookie': pb.E('#d99a4e', 0, 0.1, 0, 0.13, 0.13, 0.04); for (const [x, y] of [[-0.05, 0.13], [0.05, 0.11], [0, 0.04], [0.02, 0.17], [-0.06, 0.07]]) pb.E('#4a2a12', x, y, -0.036, 0.022, 0.022, 0.015); break;
    case 'cake': pb.Y('#f7b7c9', 0, 0.08, 0, 0.16, 0.12, 0.16); pb.Y('#fff4e8', 0, 0.16, 0, 0.165, 0.035, 0.165); pb.E('#e63946', 0, 0.21, 0, 0.04, 0.04, 0.04); break;
    case 'gift': pb.B('#e63946', 0, 0.1, 0, 0.24, 0.2, 0.2); pb.B('#ffd23f', 0, 0.1, 0, 0.05, 0.215, 0.215); pb.B('#ffd23f', 0, 0.1, 0, 0.255, 0.05, 0.215); pb.E('#ffd23f', -0.05, 0.23, 0, 0.05, 0.035, 0.03); pb.E('#ffd23f', 0.05, 0.23, 0, 0.05, 0.035, 0.03); break;
    case 'cup': pb.C('#4aa3ff', 0, 0.08, 0, 0.07, 0.17); pb.C('#ffffff', 0.02, 0.22, 0, 0.009, 0.16); break;
    case 'balloon': pb.C('#dddddd', 0, 0.3, 0, 0.004, 0.62); pb.E('#ff4d6d', 0, 0.82, 0, 0.19, 0.23, 0.19); break;
    case 'money': pb.B('#3fae5a', 0, 0.1, 0, 0.26, 0.14, 0.04); pb.B('#d9f5df', 0, 0.1, -0.024, 0.09, 0.09, 0.006); break;
    case 'key': pb.T('#ffc933', 0, 0.22, 0, 0.07, 0.07, 0.07, 0.3); pb.B('#ffc933', 0, 0.07, 0, 0.028, 0.2, 0.02); pb.B('#ffc933', 0.04, 0.0, 0, 0.07, 0.03, 0.02); break;
    case 'lantern': pb.B('#2b2f3a', 0, 0.2, 0, 0.14, 0.03, 0.14); pb.K('#ffd866', 0, 0.1, 0, 0.075, 0.11, 0.075); pb.B('#2b2f3a', 0, 0.0, 0, 0.14, 0.03, 0.14); break;
    default: if (!buildModel(pb, name, 0.019, 'held')) return null;
  }
  return pb.geometry();
}
export const HELD3D = ['cookie', 'cake', 'gift', 'cup', 'balloon', 'money', 'key', 'lantern', 'cane', 'cutlass', 'hoe', 'pointer', 'book', 'phone', 'mic', 'flag', 'ball', 'baton', 'briefcase', 'wrench', 'staff', 'torch', 'clipboard', 'ladle', 'umbrella', 'sword', 'katana', 'spear', 'axe', 'longbow', 'shuriken'];
export const HAT3D = Object.keys(HATS);

/* ---------- the puppet ---------- */
export function createKit(THREE) {
  const matCache = {};
  const mat = (key, make) => matCache[key] || (matCache[key] = make());
  const puppetMat = () => mat('p', () => new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 48, specular: 0x2a2a2a, side: THREE.DoubleSide }));
  const inked = (geo, w, host) => { const none = new THREE.Group(); host.add(none); return none; };   // toy look: no outlines
  const basic = (col) => mat('b' + col, () => new THREE.MeshBasicMaterial({ color: col }));
  const sphere = () => { const g = new PB(THREE).E('#ffffff', 0, 0, 0, 1, 1, 1).geometry(); return g; };
  const SPH = sphere();
  const boxGeo = new PB(THREE).B('#ffffff', 0, 0, 0, 1, 1, 1).geometry();
  const arcGeo = new PB(THREE).T('#ffffff', 0, 0, 0, 1, 1, 1, 0.16, PI).geometry();

  const celMat = () => {
    const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 120, 120, 135, 255, 255, 255]), 8, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
    return new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: THREE.DoubleSide });
  };
  const softMat = () => mat('soft', () => (THREE.MeshToonMaterial && THREE.DataTexture ? celMat() : THREE.MeshStandardMaterial ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0, side: THREE.DoubleSide }) : puppetMat()));
  const sculpt = sculptKit(PB, shade); sculpt.setSurf(surfZ);
  const FW = { ...FACEWEAR, santabeard: (pb) => { sculpt.beardLocks(pb, '#f6f4ee', 0.17); sculpt.moustache(pb, '#f6f4ee', true); } };

  class Puppet {
    constructor(look, opt = {}) {
      const L = this.look = { ...DEF, ...look }; L.extra = L.extra || []; L.face = L.face || [];
      const B = BUILD[L.build] || BUILD.normal, toyHK = B.hk * 0.98;
      const O = this.O = { T: THREE, bulk: B.bulk * (L.bulk || 1), hk: toyHK };
      this.sc = B.sc * (L.size || 1) * (opt.scale || 1);
      this.root = new THREE.Group(); this.roll = new THREE.Group(); this.yaw = new THREE.Group(); this.pivot = new THREE.Group();
      this.root.add(this.roll); this.roll.add(this.yaw); this.yaw.add(this.pivot);
      const j = this.j = {}, mk = (n, parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); j[n] = g; return g; };
      const bk = O.bulk;
      const soft = opt.rig === true && !L.animal && !L.beast && !L.body;
      const m = soft ? softMat() : puppetMat(); let head = null, rigged = false;
      if (soft) {
        O.hk *= 0.86;                                                   // storybook proportions: less bobble-head than the toy blocks
        try {
          const armL = sculpt.arm(L, O, 'l'), armR = sculpt.arm(L, O, 'r'), legL = sculpt.leg(L, O, 'l'), legR = sculpt.leg(L, O, 'r');
          this.rig = buildRigged({ THREE, L, O, pivot: this.pivot, j, toonMat: m, basic, PB, prim, shade, hex2lin, SPH, boxGeo, H0, LEGK, HK,
            B: { hips: sculpt.hips(L, O), chest: sculpt.chest(L, O), armL, armR, legL, legR, head: { hairBack: sculpt.hairBack, hairFront: sculpt.hairFront, beardOf: sculpt.beardOf, features: sculpt.features, faceTone: sculpt.faceTone, paint: sculpt.paint, HATS, FACEWEAR: FW } } });
          rigged = true; head = j.headS;
        } catch (err) { console.warn('[toonforge] skeleton build failed, using the simple puppet', err); this.rig = null; for (const k of Object.keys(j)) delete j[k]; while (this.pivot.children.length) this.pivot.remove(this.pivot.children[0]); }
      }
      if (!rigged) {
      mk('hips', this.pivot, 0, H0, 0); mk('spine', j.hips, 0, 0.06, 0); mk('chest', j.spine, 0, 0.1, 0); mk('neck', j.chest, 0, 0.44, 0); mk('head', j.neck, 0, 0.15, 0);
      mk('uaL', j.chest, -0.28 * bk, 0.335, 0); mk('uaR', j.chest, 0.28 * bk, 0.335, 0); mk('faL', j.uaL, 0, -0.3, 0); mk('faR', j.uaR, 0, -0.3, 0); mk('hL', j.faL, 0, -0.28, 0); mk('hR', j.faR, 0, -0.28, 0);
      mk('thL', j.hips, -0.1, -0.02, 0); mk('thR', j.hips, 0.1, -0.02, 0); mk('shL', j.thL, 0, -0.46 * LEGK, 0); mk('shR', j.thR, 0, -0.46 * LEGK, 0); mk('ftL', j.shL, 0, -0.44 * LEGK, 0); mk('ftR', j.shR, 0, -0.44 * LEGK, 0);
      this.parts = {};
      const add = (n, geo, ow = 0.011) => { const me = new THREE.Mesh(geo, m); me.frustumCulled = false; j[n].add(me); this.parts[n] = me; me.userData.ink = inked(geo, ow, j[n]); return me; };
      add('hips', toyHips(L, O)); add('chest', toyChest(L, O));
      head = add('head', toyHead(L, O)); head.scale.setScalar(O.hk);
      const aR = toyArm(L, O, 'r'), aL = toyArm(L, O, 'l'); add('uaR', aR[0]); add('faR', aR[1]); add('hR', aR[2]); add('uaL', aL[0]); add('faL', aL[1]); add('hL', aL[2]);
      const lR = toyLeg(L, O), lL = toyLeg(L, O); add('thR', lR[0]); add('shR', lR[1]); add('ftR', lR[2]); add('thL', lL[0]); add('shL', lL[1]); add('ftL', lL[2]);
      for (const n of ['thL', 'thR', 'shL', 'shR']) { this.parts[n].scale.y = LEGK; }
      }
      if (L.cape) { const cg = new PB(THREE).B(L.cape, 0, -0.38, 0, 0.42 * bk, 0.84, 0.03).B(shade(L.cape, 0.7), 0, 0.0, 0.0, 0.46 * bk, 0.05, 0.06); this.cape = new THREE.Mesh(cg.geometry(), m); this.cape.position.set(0, 0.42, 0.16 * bk); this.cape.frustumCulled = false; j.chest.add(this.cape); }
      if (L.wings) {
        const wg = new PB(THREE), w = L.wings;
        for (const s of [-1, 1]) { wg.E(w, s * 0.34, 0.14, 0.02, 0.27, 0.11, 0.016, [0, 0, s * 0.62]); wg.E(w, s * 0.27, -0.06, 0.02, 0.19, 0.08, 0.015, [0, 0, -s * 0.5]); wg.E(shade(w, 0.7), s * 0.3, 0.14, 0.0, 0.22, 0.016, 0.014, [0, 0, s * 0.62]); }
        this.wings = new THREE.Mesh(wg.geometry(), m); this.wings.position.set(0, 0.27, 0.16 * bk); this.wings.frustumCulled = false; j.chest.add(this.wings);
      }
      if (L.serpent) {
        for (const n of Object.keys(this.parts || {})) if (n !== 'head') this.parts[n].visible = false;
        head.scale.setScalar(O.hk * 1.6);
        const N = 30, seg = [], sk = L.skin, belly = L.fur2, fin = L.mane || '#ff7a2f';
        const piece = (pb) => { const me = new THREE.Mesh(pb.geometry(), m); me.frustumCulled = false; this.pivot.add(me); return me; };
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1), r = 0.3 * (1 - u * 0.62), pb = new PB(THREE);
          toyB(pb, i % 2 ? sk : shade(sk, 0.86), 0, 0, 0, 0.14, r, r, 0.3);
          toyB(pb, belly, 0, -r * 0.4, -r * 0.08, 0.142, r * 0.3, r * 0.9, 0.3);
          if (i % 2 === 0) pb.K(fin, 0, r * 0.66, 0, 0.045, r * 0.55, 0.02);
          if (i === 6 || i === 19) for (const s of [-1, 1]) { toyB(pb, shade(sk, 0.75), s * 0.02, -r * 0.72, -r * 0.5, 0.07, r * 0.8, 0.07, 0.3, [0, 0, s * 0.35]); for (const c of [-1, 0, 1]) pb.K('#ffcf3f', s * 0.02 - s * r * 0.14 + c * 0.03, -r * 1.2, -r * 0.5, 0.014, 0.06, 0.014, [PI, 0, 0]); }
          if (i === N - 1) for (const k of [-1, 0, 1]) pb.K(fin, 0.14, k * 0.085, 0, 0.05, 0.24, 0.025, [0, 0, -PI / 2 + k * 0.55]);
          seg.push(piece(pb));
        }
        this.serpent = seg;
      }
      if (L.beast) this.buildBeast(THREE, m, head);
      else if (L.body) this.buildBody(THREE, m, L.body);
      if (L.glass) { const gm = new THREE.Mesh(SPH, mat('glass', () => new THREE.MeshBasicMaterial({ color: '#bfeaff', transparent: true, opacity: 0.28, depthWrite: false }))); gm.scale.setScalar(0.155); gm.position.set(0, 0.0, 0); head.add(gm); this.glass = gm; const ring = new THREE.Mesh(new PB(THREE).Y('#e9edf3', 0, -0.13, 0, 0.1, 0.04, 0.1).geometry(), m); head.add(ring); }
      if (!rigged) this.buildFace(head); else this.F = null;
      this.rig = this.rig || null; this.held = null; this.heldName = null; this.hat3 = null;
      this.t = Math.random() * 10;
      this.pivot.scale.set(1, 1, 1);
    }
    /** true animal bodies: four-legged beasts and birds. Only the head (and its face) stays on the humanoid skeleton. */
    buildBeast(T3, m, head) {
      const L = this.look, j = this.j, bird = L.beast === 'bird', fur = L.topC, dark = shade(fur, 0.8), belly = L.belly || L.fur2, f3 = L.fur3 || dark;
      for (const n of Object.keys(this.parts)) if (n !== 'head') this.parts[n].visible = false;
      const mesh = (parent, pb, x = 0, y = 0, z = 0) => { const me = new T3.Mesh(pb.geometry(), m); me.frustumCulled = false; me.position.set(x, y, z); parent.add(me); return me; };
      const grp = (parent, x, y, z) => { const g = new T3.Group(); g.position.set(x, y, z); parent.add(g); return g; };
      const B = this.beast = { bird, legs: [], tails: [], wings: [] }, root = B.root = grp(this.pivot, 0, 0, 0), body = new PB(T3);
      head.scale.setScalar(this.O.hk * (bird ? 1.1 : 1.15));
      if (bird) {
        body.E(fur, 0, 0.9, 0.06, 0.25, 0.34, 0.27, [0.35, 0, 0]).E(belly, 0, 0.86, -0.07, 0.18, 0.27, 0.18, [0.35, 0, 0]).E(fur, 0, 1.18, 0.0, 0.13, 0.22, 0.13);
      } else {
        toyB(body, fur, 0, 0.8, 0.4, 0.46, 0.42, 0.9, 0.42); toyB(body, fur, 0, 0.86, 0.06, 0.5, 0.48, 0.34, 0.45); toyB(body, belly, 0, 0.66, 0.36, 0.34, 0.18, 0.72, 0.45);
        body.E(belly, 0, 0.84, -0.09, 0.17, 0.2, 0.1); body.C(fur, 0, 1.07, 0.02, 0.14, 0.3, 1, 1, [-0.12, 0, 0]);
        if (L.stripes) for (const z of [0.12, 0.34, 0.56, 0.76]) { toyB(body, f3, 0, 1.012, z, 0.34, 0.025, 0.07, 0.4); for (const sx of [-1, 1]) toyB(body, f3, sx * 0.232, 0.9, z, 0.012, 0.18, 0.055, 0.3, [0.2, 0, 0]); }
        if (L.mane) for (let k = 0; k < 6; k++) body.E(L.mane, 0, 1.36 - k * 0.065, 0.13 + k * 0.045, 0.05, 0.07, 0.09);
      }
      mesh(root, body);
      const foot = L.foot || 'paw';
      const leg = (x, y, z, front) => {
        const g = grp(root, x, y, z), low = grp(g, 0, -0.34, 0), up = new PB(T3), dn = new PB(T3), thin = bird ? 0.05 : 0.15;
        const uc = bird ? L.shoeC : fur, talon = foot === 'talon' && (front || bird), lc = talon ? L.shoeC : uc;
        if (bird) { up.E(fur, 0, -0.02, 0, 0.1, 0.13, 0.1); up.C(uc, 0, -0.2, 0, 0.035, 0.24); dn.C(uc, 0, -0.14, 0, 0.028, 0.26); }
        else { toyB(up, fur, 0, -0.14, front ? 0 : 0.015, thin + 0.02, 0.4, thin + (front ? 0.03 : 0.07), 0.45); toyB(dn, lc, 0, -0.13, 0, talon ? 0.09 : thin - 0.03, 0.3, talon ? 0.09 : thin - 0.02, 0.4); }
        const fy = y - 0.34 - 0.045;
        if (talon) for (const k of [-1, 0, 1]) { dn.C(L.shoeC, k * 0.05, -fy + 0.0, -0.06, 0.024, 0.11, 1, 1, [PI / 2, k * 0.35, 0]); dn.K('#f5eedc', k * 0.08, -fy - 0.01, -0.15, 0.022, 0.08, 0.022, [-PI / 2 - 0.2, 0, 0]); }
        else if (foot === 'hoof') dn.Y(L.hoofC || '#3a2a22', 0, -fy, -0.01, 0.075, 0.09, 0.08);
        else { toyB(dn, L.pawC || f3, 0, -fy, -0.035, thin, 0.09, 0.2, 0.45); for (const k of [-1, 0, 1]) dn.E(L.pawC || f3, k * 0.045, -fy - 0.01, -0.13, 0.028, 0.035, 0.035); }
        mesh(g, up); mesh(low, dn); B.legs.push({ g, low, front, x });
      };
      if (bird) for (const sx of [-1, 1]) leg(sx * 0.11, 0.64, 0.08, true);
      else for (const sx of [-1, 1]) { leg(sx * 0.17, 0.72, 0.03, true); leg(sx * 0.18, 0.72, 0.74, false); }
      // tail(s)
      const tc = L.tailC || fur;
      if (bird) for (let k = -2; k <= 2; k++) { const g = grp(root, k * 0.05, 0.74, 0.26), t = new PB(T3), c = k % 2 ? L.fur2 : L.tailC || fur; for (let i = 0; i < 7; i++) t.E(i > 4 ? f3 : c, 0, -i * 0.045 + i * i * 0.004, i * 0.11, 0.045 - i * 0.004, 0.02, 0.09); t.E('#ffd23f', 0, -0.07, 0.75, 0.05, 0.022, 0.07); mesh(g, t); B.tails.push({ g, y: k * 0.2, x: 0 }); }
      else {
        const n = L.tails || 1;
        for (let k = 0; k < n; k++) {
          const u = n === 1 ? 0 : k / (n - 1) - 0.5, g = grp(root, u * 0.12, 0.92, 0.82), t = new PB(T3), brush = L.brush || n > 1;
          for (let i = 0; i < 8; i++) {
            const r = brush ? 0.045 + sin((i / 7) * PI * 0.85) * (n > 1 ? 0.035 : 0.065) : 0.04 - i * 0.002, tip = brush && i > 5;
            const col = tip ? '#ffffff' : L.stripes && i % 2 ? f3 : brush && n > 1 ? fur : tc;
            t.E(col, 0, sin(i / 7 * PI * 0.62) * (L.tailUp ?? 0.42) - (L.droop ? i * 0.07 : 0), i * 0.082, r, r, r + 0.075);
          }
          if (L.tuft) t.E(L.tuft, 0, 0.36, 0.62, 0.06, 0.08, 0.07);
          mesh(g, t); B.tails.push({ g, y: u * 2.1, x: n > 1 ? -0.55 + abs(u) * 0.8 : 0 });
        }
      }
      if (L.wings) {
        if (this.wings) { this.wings.visible = false; this.wings = null; }
        const w = L.wings, w2 = shade(w, 0.82), tip = L.wingTip || shade(w, 0.66);
        for (const sx of [-1, 1]) {
          const g = grp(root, sx * 0.17, bird ? 1.05 : 1.0, bird ? 0.1 : 0.24), pb = new PB(T3);
          pb.C(w2, sx * 0.3, 0.06, 0, 0.045, 0.52, 1, 1, [0, 0, -sx * 1.37]);
          for (let i = 0; i < 7; i++) { const u = i / 6, x = sx * (0.1 + u * 0.55), len = 0.19 + u * 0.19; pb.E(i % 2 ? w : w2, x, 0.02 + u * 0.1 - len * 0.62, 0.012 * (i % 2), 0.065, len * 0.72, 0.02, [0, 0, sx * (0.12 + u * 0.55)]); }
          for (let i = 0; i < 3; i++) pb.E(tip, sx * (0.66 + i * 0.07), 0.08 - i * 0.07, 0, 0.17, 0.038, 0.016, [0, 0, -sx * (0.1 + i * 0.3)]);
          mesh(g, pb); B.wings.push({ g, sx });
        }
      }
    }
    animateBeast(p, t, action) {
      const B = this.beast, j = this.j, T = this.t + t, bird = B.bird;
      const go = ['walk', 'run', 'charge', 'sneak', 'dance'].includes(action), sp = action === 'run' || action === 'charge' ? 14 : action === 'sneak' ? 4 : 8;
      const strike = ['punch', 'kick', 'jumpkick', 'spinkick', 'uppercut', 'slash', 'stab', 'throw', 'powerup', 'cheer', 'scared', 'backflip', 'jump'].includes(action);
      const sit = !bird && ['sit', 'game', 'think', 'cry', 'kneel'].includes(action), lie = action === 'sleep', fly = action === 'fly' || (bird && action === 'jump');
      const hit = strike ? Math.min(1, t / 0.22) * (0.75 + 0.25 * sin(t * 7)) : 0;
      const tip = bird ? hit * 0.25 : hit * 0.55 + (sit ? 0.42 : 0);                 // rear up to strike, or sit back
      const lift = (p.lift || 0) * 0.01 + (bird ? 0.2 + sin(T * 2.4) * 0.05 + (fly ? 0.25 : 0) : 0) + (go ? abs(sin(t * sp)) * 0.035 : 0) - (lie ? 0.42 : 0) - (action === 'sneak' ? 0.1 : 0);
      B.root.rotation.x = tip; B.root.position.set(0, lift - (sit ? 0.1 : 0) + sin(tip) * 0.3, -0.38 + (strike ? -hit * 0.12 : 0));
      // the head rides on the body wherever the body goes
      const hy = 1.4, hz = 0.0, c = cos(tip), s = sin(tip);
      j.hips.position.set(0, 0.99 + lift - (sit ? 0.1 : 0) + sin(tip) * 0.3 + (hy * c - hz * s) - hy, -0.38 + (strike ? -hit * 0.12 : 0) + hy * s + hz * c);
      j.hips.rotation.set(0, 0, 0); j.spine.rotation.set(0, 0, 0); j.chest.rotation.set(0, 0, 0); j.neck.position.set(0, -0.11, 0);
      B.legs.forEach((l, i) => {
        let a = 0, b = 0;
        if (go) { const ph = sin(t * sp + ((l.front ? 0 : PI) + (l.x > 0 ? PI : 0))); a = ph * (sp > 10 ? 0.65 : 0.4); b = -max(0, -ph) * 0.7; }
        if (strike) { if (bird) { a = hit * 0.8; b = -hit * 0.4; } else if (l.front) { a = hit * (0.7 + 0.35 * sin(t * 11 + (l.x > 0 ? 1.6 : 0))); b = -hit * 0.9; } else { a = -tip * 0.9; } }
        if (sit) { if (l.front) a = -tip; else { a = 1.15 - tip; b = -1.9; } }
        if (lie) { if (l.front) { a = 1.45; b = 0.1; } else { a = 1.4; b = -2.6; } }
        if (fly) { a = bird ? -0.6 : l.front ? 0.8 : -0.8; b = bird ? 0.2 : l.front ? -1.0 : -0.3; }
        l.g.rotation.x = a; l.low.rotation.x = b;
      });
      B.tails.forEach((q, i) => { q.g.rotation.y = q.y + sin(T * (go || strike ? 7 : 2.2) + i * 0.7) * 0.2; q.g.rotation.x = q.x - (strike ? 0.25 : 0) - (sit && !bird ? tip : 0) + sin(T * 1.7 + i) * 0.06; });
      const fast = fly || strike, flap = sin(T * (fast ? 12 : 3)) * (fast ? 0.55 : 0.12);
      B.wings.forEach((w) => { w.g.rotation.z = w.sx * ((bird || fast ? 0.12 : -0.12) + flap); w.g.rotation.y = w.sx * (bird ? -0.15 : -0.5); });
    }
    /** creatures that stand on two legs but must not look like people: rock giant, skeleton, wolf-man, bull-man */
    buildBody(T3, m, kind) {
      const L = this.look, j = this.j, bk = this.O.bulk;
      const add = (n, pb) => { const me = new T3.Mesh(pb.geometry(), m); me.frustumCulled = false; j[n].add(me); return me; };
      const hide = () => { for (const n of Object.keys(this.parts)) if (n !== 'head') this.parts[n].visible = false; };
      const each = (fn) => { for (const [side, s] of [['L', -1], ['R', 1]]) fn(side, s); };
      const pb = () => new PB(T3);
      if (kind === 'rock') {
        hide();
        const c = L.topC, d = shade(c, 0.8), l = shade(c, 1.18), moss = '#5f8f3e';
        const rock = (b, col, x, y, z, sx, sy, sz, rx = 0.2, ry = 0.3, rz = 0.15) => toyB(b, col, x, y, z, sx, sy, sz, 0.22, [rx, ry, rz]);
        let b = pb(); rock(b, c, 0, 0.24, 0, 0.62, 0.4, 0.4, 0.05, 0.08, -0.04); rock(b, l, -0.14, 0.34, -0.12, 0.28, 0.2, 0.2); rock(b, d, 0.15, 0.14, -0.13, 0.24, 0.2, 0.18, -0.2, -0.3, 0.2); rock(b, d, 0, -0.02, 0, 0.36, 0.22, 0.28);
        b.E('#4ff0e0', 0, 0.27, -0.215, 0.06, 0.06, 0.02); b.E(moss, 0.18, 0.45, 0.0, 0.14, 0.04, 0.13); b.E(moss, -0.24, 0.42, 0.04, 0.09, 0.035, 0.09); add('chest', b);
        b = pb(); rock(b, d, 0, -0.02, 0, 0.4, 0.2, 0.3); add('hips', b);
        each((n, s) => {
          let a = pb(); rock(a, l, s * 0.04, 0.0, 0, 0.3, 0.24, 0.28, 0.3, 0.4, s * 0.3); rock(a, c, 0, -0.19, 0, 0.17, 0.22, 0.18); if (s > 0) a.E(moss, 0.06, 0.12, 0, 0.11, 0.035, 0.1); add('ua' + n, a);
          a = pb(); rock(a, d, 0, -0.13, 0, 0.23, 0.3, 0.23, 0.15, -0.3, 0.1); add('fa' + n, a);
          a = pb(); rock(a, c, 0, -0.07, 0, 0.26, 0.22, 0.25, 0.4, 0.3, 0.2); add('h' + n, a);
          a = pb(); rock(a, c, 0, -0.17, 0, 0.21, 0.34, 0.22); add('th' + n, a); a = pb(); rock(a, l, 0, -0.17, 0, 0.23, 0.32, 0.24, -0.1, -0.2, 0.08); add('sh' + n, a); a = pb(); rock(a, d, 0, -0.03, -0.04, 0.27, 0.12, 0.34, 0, 0.2, 0); add('ft' + n, a);
        });
      } else if (kind === 'bones') {
        hide();
        const c = L.skin, d = shade(c, 0.82), bone = (b, x, y, len, r = 0.028) => { b.C(c, x, y, 0, r, len); for (const e of [-1, 1]) for (const k of [-1, 1]) b.E(c, x + k * 0.022, y + e * (len / 2), 0, r * 1.15, r * 1.1, r * 1.15); };
        let b = pb(); b.C(d, 0, 0.14, 0.05, 0.028, 0.42); for (let i = 0; i < 4; i++) { const w = 0.17 - i * 0.012; b.T(c, 0, 0.34 - i * 0.075, 0, w, 0.11, 0.11, 0.13, PI * 2, [PI / 2, 0, 0]); } b.C(c, 0, 0.22, -0.11, 0.022, 0.24); b.C(c, 0, 0.39, 0, 0.025, 0.34, 1, 1, [0, 0, PI / 2]); add('chest', b);
        b = pb(); b.C(d, 0, 0.08, 0.03, 0.028, 0.14); b.T(c, 0, -0.02, 0, 0.12, 0.08, 0.09, 0.28, PI * 2, [PI / 2, 0, 0]); add('hips', b);
        each((n) => {
          let a = pb(); a.E(c, 0, 0, 0, 0.055, 0.055, 0.055); bone(a, 0, -0.15, 0.24); add('ua' + n, a); a = pb(); bone(a, -0.018, -0.14, 0.22, 0.017); bone(a, 0.018, -0.14, 0.22, 0.017); add('fa' + n, a);
          a = pb(); a.E(c, 0, -0.03, 0, 0.045, 0.045, 0.028); for (let k = -1; k <= 1; k++) a.C(c, k * 0.03, -0.1, 0, 0.012, 0.07, 1, 1, [0, 0, k * 0.25]); add('h' + n, a);
          a = pb(); bone(a, 0, -0.18, 0.3, 0.036); add('th' + n, a); a = pb(); bone(a, 0, -0.17, 0.28, 0.028); add('sh' + n, a); a = pb(); for (let k = -1; k <= 1; k++) a.C(c, k * 0.035, -0.045, -0.07, 0.018, 0.14, 1, 1, [PI / 2, k * 0.2, 0]); a.E(c, 0, -0.03, 0, 0.05, 0.035, 0.05); add('ft' + n, a);
        });
      } else {                                                                              // 'wolfman' or 'bull': hulking, furry, hunched, clawed
        const c = L.topC, f2 = L.fur2, f3 = L.fur3, wolf = kind === 'wolfman';
        let b = pb(); b.E(L.skin, 0, 0.36, 0.05, 0.36 * bk, 0.19, 0.2 * bk); b.E(f2, 0, 0.25, -0.12 * bk, 0.17, 0.2, 0.05);
        if (wolf) for (let k = -3; k <= 3; k++) b.K(f3, k * 0.075, 0.47 - abs(k) * 0.012, 0.09, 0.05, 0.19 - abs(k) * 0.012, 0.05, [0.6, 0, -k * 0.2]);
        else b.T('#ffcf3f', 0, 0.45, -0.16 * bk, 0.05, 0.05, 0.05, 0.22);
        add('chest', b);
        each((n, s) => {
          let a = pb(); a.E(L.skin, s * 0.01, -0.03, 0, 0.12 * bk, 0.14, 0.12 * bk); if (wolf) a.K(f3, s * 0.11, 0.05, 0, 0.05, 0.16, 0.04, [0, 0, -s * 1.0]); add('ua' + n, a);
          a = pb(); a.E(L.skin, 0, -0.17, 0, 0.11 * bk, 0.15, 0.11 * bk); add('fa' + n, a);
          a = pb(); a.E(L.skin, 0, -0.07, 0, 0.09 * bk, 0.085, 0.09 * bk); for (let k = -1; k <= 1; k++) a.K('#fff1d0', k * 0.055, -0.17, -0.04, 0.022, wolf ? 0.13 : 0.06, 0.022, [PI, 0, 0]); add('h' + n, a);
          a = pb(); if (wolf) { toyB(a, L.skin, 0, -0.02, -0.04, 0.2, 0.11, 0.36, 0.45); for (let k = -1; k <= 1; k++) a.K('#fff1d0', k * 0.055, -0.045, -0.25, 0.022, 0.09, 0.022, [-PI / 2, 0, 0]); } else { a.Y('#2a1a14', 0, -0.02, -0.02, 0.13, 0.15, 0.14); a.E(L.fur2, 0, 0.065, -0.02, 0.12, 0.035, 0.13); } const me = add('ft' + n, a); this.parts['ft' + n].visible = false; me.userData.foot = true;
          this.parts['h' + n].visible = false;
        });
        if (!wolf) { const h = pb(); for (const s of [-1, 1]) { h.K('#f5eedc', s * 0.19, 0.06, 0, 0.035, 0.16, 0.035, [0, 0, -s * 1.45]); h.K('#f5eedc', s * 0.25, 0.14, 0, 0.026, 0.13, 0.026, [0, 0, -s * 0.2]); } h.T('#ffcf3f', 0, -0.078, -0.135, 0.024, 0.024, 0.024, 0.2); add('head', h).scale.setScalar(this.O.hk); }
        this.hunch = wolf ? 0.3 : 0.2;
      }
    }
    buildFace(head) {
      const L = this.look, F = this.F = {};
      const robot = L.animal === 'robot', ez = robot ? -0.103 : -0.098, ex = 0.052, ey = 0.02, mz = L.mouthZ ?? (L.animal && L.animal !== 'alien' && L.animal !== 'robot' && !['rabbit'].includes(L.animal) ? -0.128 : -0.099), my = L.mouthY ?? -0.072;
      const eyeW = robot ? L.hat2 : L.animal === 'alien' ? '#10141a' : '#fbfaf7', pupC = robot ? '#10141a' : L.animal === 'alien' ? '#6dffb0' : L.eyeC;
      const sx = L.animal === 'alien' ? 1.5 : 1;
      F.eyes = []; F.pupils = []; F.lids = []; F.brows = [];
      for (const s of [-1, 1]) {
        const g = new THREE.Group(); g.position.set(s * ex * (L.animal === 'alien' ? 1.15 : 1), ey, ez); head.add(g);
        const w = new THREE.Mesh(robot ? boxGeo : SPH, basic(eyeW)); w.scale.set(0.04 * sx, 0.05 * sx, 0.02); g.add(w);
        const pu = new THREE.Mesh(SPH, basic(pupC)); pu.scale.set(0.024 * sx, 0.032 * sx, 0.012); pu.position.set(0, 0, -0.012); g.add(pu);
        const lid = new THREE.Mesh(boxGeo, basic('#2a1a10')); lid.scale.set(0.06, 0.009, 0.014); lid.position.set(0, 0, -0.01); lid.visible = false; g.add(lid);
        const hl = new THREE.Mesh(SPH, basic('#ffffff')); hl.scale.set(0.0085, 0.0095, 0.004); hl.position.set(0.007, 0.011, -0.0235); g.add(hl); pu.userData.hl = hl;
        const h2 = new THREE.Mesh(SPH, basic('#ffffff')); h2.scale.setScalar(0.0038); h2.position.set(-0.007, -0.009, -0.0235); g.add(h2); pu.userData.h2 = h2;
        g.scale.setScalar(0.78); F.eyes.push(g); F.pupils.push(pu); F.lids.push(lid); g.userData = { w, s, pu, lid };
        const br = new THREE.Mesh(boxGeo, basic(L.animal === 'alien' || robot ? '#00000000' : shade(L.hairC && L.hair !== 'none' ? L.hairC : '#3a2a20', 1)));
        br.scale.set(0.062, 0.014, 0.014); br.position.set(s * ex, ey + 0.066, ez - 0.006); br.visible = !(robot || L.animal === 'alien'); head.add(br); F.brows.push(br);
      }
      // rosy cheeks on everyone + a glossy shine on the forehead: friendlier, toy-like appeal
      if (!robot && !L.animal) {
        const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), mixc = (c, d, k) => '#' + hx(c).map((v, i) => Math.round(v + (hx(d)[i] - v) * k).toString(16).padStart(2, '0')).join('');
        const cheek = /^#[0-9a-f]{6}$/i.test(L.skin || '') ? mixc(L.skin, '#ff4f78', 0.38) : '#ff8fa3';
        if (!(L.face || []).includes('blush')) for (const s2 of [-1, 1]) { const ch = new THREE.Mesh(SPH, basic(cheek)); ch.scale.set(0.026, 0.016, 0.006); ch.position.set(s2 * 0.078, -0.022, ez + 0.002); head.add(ch); }
      }
      const mg = new THREE.Group(); mg.position.set(0, my, mz); head.add(mg); F.mouth = mg;
      const ink = robot ? L.hat2 : '#5a1f26';
      F.line = new THREE.Mesh(boxGeo, basic(ink)); F.line.scale.set(0.05, 0.008, 0.01); mg.add(F.line);
      F.smile = new THREE.Mesh(arcGeo, basic(ink)); F.smile.scale.set(0.034, 0.034, 0.012); F.smile.rotation.z = PI; F.smile.position.y = 0.016; mg.add(F.smile);
      F.frown = new THREE.Mesh(arcGeo, basic(ink)); F.frown.scale.set(0.03, 0.03, 0.012); F.frown.position.y = -0.016; mg.add(F.frown);
      F.open = new THREE.Mesh(SPH, basic('#4a1620')); F.open.scale.set(0.03, 0.02, 0.012); mg.add(F.open);
      F.teeth = new THREE.Mesh(boxGeo, basic('#ffffff')); F.teeth.scale.set(0.03, 0.007, 0.004); F.teeth.visible = false; mg.add(F.teeth);
      F.tongue = new THREE.Mesh(SPH, basic('#ff7d96')); F.tongue.scale.set(0.02, 0.008, 0.006); F.tongue.position.set(0, -0.006, -0.008); mg.add(F.tongue);
    }
    setHeld(name) {
      if (name === this.heldName) return; this.heldName = name;
      if (this.flying) { this.yaw.remove(this.flying); this.flying = null; }
      if (this.held) { this.held.parent && this.held.parent.remove(this.held); this.held = null; }
      const g = name && buildHeld(THREE, name); if (!g) return;
      const me = new THREE.Mesh(g, puppetMat()); me.frustumCulled = false; this.held = new THREE.Group(); this.held.add(me); inked(g, 0.008, this.held); this.held.userData.mesh = me;
    }
    /* maps the 2D pose solver output onto 3D joints. near = which side is the camera-side arm/leg. */
    pose(action, t, fx, opt = {}) {
      const { flip = false, mouth = null, yaw = 0.5, headYaw = 0, gaze = null, held = null } = opt;
      const emo = opt.emotion || '';
      if (emo !== this._emo) { this._emo = emo; if (['surprised', 'angry', 'excited', 'worried', 'laugh', 'dramatic'].includes(emo)) this._pop = 1; }
      this._pop = Math.max(0, (this._pop || 0) - 0.09);
      const p = getPose(action, t, fx), j = this.j, L = this.look, nearR = !flip;
      if (opt.motion) applyMotion(p, opt.motion, opt.motion.t);
      if (opt.seat) {   // sitting / crouched riding: legs bent, body leaned, hands on the handlebars; blended in and out by seatK
        const k = opt.seatK ?? 1, ride = opt.seat === 'ride' || opt.seat === 'pillion', pil = opt.seat === 'pillion', mix = (a, b) => a + (b - a) * k, mix2 = (a, b) => [mix(a[0], b[0]), mix(a[1], b[1])];
        p.lL = mix2(p.lL, ride ? [1.3, 1.6] : [1.5, 1.5]); p.lR = mix2(p.lR, ride ? [0.95, 1.75] : [1.5, 1.5]);
        p.lean = mix(p.lean, pil ? 0.3 : ride ? 0.55 : 0.05); p.tilt = mix(p.tilt, ride ? -0.4 : 0);
        if (pil) { p.aL = mix2(p.aL, [1.0, 0.5]); p.aR = mix2(p.aR, [1.0, 0.5]); } else if (ride) { p.aL = mix2(p.aL, [1.8, 0.1]); p.aR = mix2(p.aR, [1.8, 0.1]); }
        else { p.aL = mix2(p.aL, [0.35, 0.5]); p.aR = mix2(p.aR, [0.35, 0.5]); }
        p.lift = mix(p.lift, 0);
      }
      if (opt.carry && !['carry', 'lift', 'pickup', 'putdown', 'walk'].includes(action)) { p.aL = [1.25, 0.35]; p.aR = [1.25, 0.35]; }
      if (opt.carry && action === 'walk') { p.aL = [1.25, 0.35]; p.aR = [1.25, 0.35]; }
      if (mouth !== null && mouth !== undefined) { p.mouth = clamp01(mouth); if (p.mood === 'neutral') p.mood = 'smile'; p.lift += mouth * 2.4; p.tilt += sin(t * 9) * mouth * 0.03; }
      const leg = (l) => LEGK * (0.46 * cos(l[0]) + 0.44 * cos(l[0] - l[1]));
      const down = max(leg(p.lL), leg(p.lR)) + 0.085;
      j.hips.position.y = down + p.lift * 0.01 + (L.float ? 0.16 + sin(this.t + t * 2) * 0.04 : 0);
      this.roll.rotation.z = -p.rot; this.yaw.rotation.y = PI + (flip ? -yaw : yaw);
      this.pivot.scale.set(p.sx, p.sy, p.sx);
      j.head.scale.setScalar(1 + 0.17 * sin(PI * this._pop));
      j.spine.rotation.x = -p.lean; j.head.rotation.x = -p.tilt * 1.1; j.head.rotation.y = headYaw; j.neck.rotation.x = 0;
      const far = { ua: nearR ? 'L' : 'R', th: nearR ? 'L' : 'R' }, near = { ua: nearR ? 'R' : 'L' };
      const front = opt.front, arm = (side, a) => { const sg = side === 'R' ? 1 : -1, up = Math.max(0, a[0]); j['ua' + side].rotation.x = a[0] * (front ? 0.68 : 1); j['fa' + side].rotation.x = a[1] * (front ? 0.8 : 1); j['ua' + side].rotation.z = sg * (0.07 + up * (front ? 0.5 : 0.1)); };
      arm(far.ua, p.aL); arm(near.ua, p.aR);
      const lg = (side, l) => { j['th' + side].rotation.x = l[0]; j['sh' + side].rotation.x = -l[1]; j['ft' + side].rotation.x = -(l[0] - l[1]); };
      lg(far.th, p.lL); lg(nearR ? 'R' : 'L', p.lR);
      if (L.float) { for (const s of ['L', 'R']) { j['th' + s].rotation.x = 0.1 * (s === 'L' ? 1 : -1); j['sh' + s].rotation.x = -0.2; j['ft' + s].rotation.x = 0.4; } }
      if (this.hunch) { j.spine.rotation.x -= this.hunch; j.head.rotation.x += this.hunch * 0.9; j.uaL.rotation.z -= 0.16; j.uaR.rotation.z += 0.16; }
      if (this.cape) this.cape.rotation.x = 0.15 + max(0, p.speed) * 0.5 + sin(this.t * 3 + t * 5) * 0.05;
      // held item in the near hand
      this.setHeld(this.beast ? null : held);
      if (this.held) { const hb = j[(this.rig ? 'hold' : 'h') + (nearR ? 'R' : 'L')]; if (this.held.parent !== hb) hb.add(this.held); this.held.rotation.set(action === 'slash' ? -2.2 + Math.min(1, t / 0.45) * 1.5 : action === 'stab' ? -1.6 : ['longbow', 'spear', 'shuriken'].includes(held) ? -0.15 : -1.15, 0, 0); this.held.position.set(0, -0.06, -0.03); this.held.scale.setScalar(['cookie', 'cake', 'gift', 'cup', 'money', 'key', 'lantern', 'book', 'phone', 'ball'].includes(held) ? 1.55 : 1); this.held.visible = true; }
      if (this.flying) this.flying.visible = false;
      if (this.held && action === 'throw' && t > 0.36) {
        if (!this.flying) { this.flying = new THREE.Mesh(this.held.userData.mesh.geometry, puppetMat()); this.flying.frustumCulled = false; this.yaw.add(this.flying); }
        const u = t - 0.36; this.held.visible = false; this.flying.visible = u < 1.1; this.flying.scale.setScalar(1.6); this.flying.position.set(0.25, 1.35 + u * 1.6 - u * u * 2.2, -0.45 - u * 3.4); this.flying.rotation.set(u * 9, 0, u * 5);
      }
      this.life(p, t, action, opt);
      this.sportBall(action, t, flip);
      if (this.beast) {          // four-legged and winged bodies read best side-on, with the face turned back to the camera
        const turn = max(yaw, this.beast.bird ? 0.6 : 1.05), sg = flip ? -1 : 1;
        this.yaw.rotation.y = PI + sg * turn; j.head.rotation.y -= sg * (turn - 0.3);
        this.animateBeast(p, t, action);
      }
      if (p.spin) this.yaw.rotation.y += p.spin;
      const fa = p.flipA || 0; this.roll.rotation.x = fa; this.roll.position.y = 0.8 * (1 - cos(fa)); this.roll.position.z = -0.8 * sin(fa);      // somersault around the middle of the body
      if (this.serpent) {       // the body hangs from the head and ripples away to one side
        const N = this.serpent.length, T = this.t + t, speed = ['fly', 'walk', 'run', 'dance', 'cheer'].includes(action) ? 6 : 2.6, top = j.hips.position.y + 0.66;
        const at = (u) => [u * 2.3, top + (0.52 - top) * Math.min(1, u * 1.7) + sin(u * 10 - T * speed) * 0.27 * Math.min(1, u * 2.6) + (action === 'fly' ? p.lift * 0.004 : 0), 0.1 + sin(u * 6 - T * speed * 0.6) * 0.1];
        for (let i = 0; i < N; i++) { const u = i / (N - 1), a = at(u), b = at(u + 0.02), me = this.serpent[i]; me.position.set(a[0], a[1], a[2]); me.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); }
      }
      if (this.wings) { const flap = sin((this.t + t) * (action === 'fly' ? 13 : 4)) * (action === 'fly' ? 0.3 : 0.08); this.wings.scale.set(1 + flap * 0.4, 1 + flap, 1); }
      if (action === 'game' && !this.pad && !this.beast) {       // a game controller held in front of the body
        const g = new PB(THREE).B('#2b2f3a', 0, 0, 0, 0.24, 0.1, 0.07).E('#2b2f3a', -0.12, -0.02, 0, 0.06, 0.07, 0.045).E('#2b2f3a', 0.12, -0.02, 0, 0.06, 0.07, 0.045).E('#e5484d', 0.07, 0.02, -0.045, 0.022, 0.022, 0.014).E('#35e0a1', 0.1, -0.012, -0.045, 0.022, 0.022, 0.014).E('#4f9df0', -0.08, 0.005, -0.045, 0.03, 0.03, 0.014);
        this.pad = new THREE.Mesh(g.geometry(), puppetMat()); this.pad.frustumCulled = false; this.pad.position.set(0, 0.04, -0.4); j.chest.add(this.pad);
      }
      if (this.pad) this.pad.visible = action === 'game';
      // face
      if (this.rig) { this.rig.face(p, t, gaze, opt.viseme, this.t); this.rig.body(p, t, action, Math.min(1, (this._talk || 0) * 1.6) * (['walk', 'run', 'dance', 'jump', 'punch', 'kick', 'hit', 'fall'].includes(action) ? 0.35 : 1), t + this.t); }
      else this.applyFace(p, t, gaze, opt.viseme);
      if (this._act !== action) { if (this._act !== undefined) { this._age = 0; this._popA = 1; } this._act = action; }
      return p;
    }
    /** every body part moves on its own rhythm (different speeds and phases), so nothing ever freezes and parts overlap like a real animator's work */
    life(p, t, action, opt) {
      const j = this.j, T = t + this.t, big = ['walk', 'run', 'dance', 'jump', 'punch', 'kick', 'hit', 'fall'].includes(action), calm = big ? 0.3 : 0.5, sn = Math.sin;
      const talk = this._talk = (this._talk || 0) + ((p.mouth || 0) - (this._talk || 0)) * 0.18, e = Math.min(1, talk * 1.6) * (big ? 0.35 : 1);
      const listening = opt.listen ? 1 : 0, ex = this._exag = 1.0;
      // anticipation + overshoot whenever the action changes (small wind-up, then springy settle)
      const age = this._age ?? 9, ant = age < 0.14 ? -(age / 0.14) * 0.16 : 0.16 * Math.exp(-(age - 0.14) * 7) * sn((age - 0.14) * 17) * (big ? 0.5 : 1);
      // breathing + weight shift (hips and chest swing against each other)
      const br = sn(T * 2.3), ws = sn(T * 0.55 + 1.3) * calm;
      j.spine.rotation.x += br * 0.014 * calm + ant;
      j.spine.rotation.z = -ws * 0.04 + sn(T * 1.4) * 0.012 * calm;
      j.hips.rotation.z = ws * 0.05; j.hips.rotation.y = sn(T * 0.8 + 2) * 0.05 * calm + e * sn(T * 2.9) * 0.05; j.hips.position.x = ws * 0.006;
      // chest twists on its own (a bit after the hips), more when speaking
      j.chest.rotation.y = sn(T * 0.9 - 0.6) * 0.07 * calm + e * sn(T * 3.1 - 0.5) * 0.12 + listening * 0.05; j.chest.rotation.x = br * 0.012 * calm; j.chest.rotation.z = sn(T * 1.1) * 0.02 * calm;
      // head: looks around, tilts, nods on stressed syllables - slightly out of step with the body
      j.head.rotation.y += sn(T * 0.7 + 0.8) * 0.12 * calm + e * sn(T * 2.2) * 0.09;
      j.head.rotation.z = sn(T * 0.9 + 0.3) * 0.045 * calm + e * sn(T * 3.7 + 1) * 0.08 + (p.mood === 'sad' ? 0.08 : 0);
      j.head.rotation.x += e * (sn(T * 5.3) * 0.05 + 0.03) + sn(T * 1.3) * 0.015 * calm;
      j.neck.rotation.x += sn(T * 1.7 + 0.4) * 0.025 * calm; j.neck.rotation.y = sn(T * 0.6 + 1) * 0.04 * calm;
      j.head.rotation.y += p.hy || 0;
      if (listening && !big) {   // listeners nod now and then and shift their attention
        const beat = (T * 0.45) % 1; if (beat < 0.22) j.head.rotation.x += sn(beat / 0.22 * PI * 2) ** 2 * 0.11;
        j.head.rotation.z += sn(T * 0.37 + 2) * 0.05; j.spine.rotation.x += max(0, sn(T * 0.31)) * 0.04;
      }
      // shoulders shrug / breathe
      const sh = 0.335 + br * 0.006 * calm + e * Math.max(0, sn(T * 2.6)) * 0.02 + (p.mood === 'sad' ? -0.015 : 0);
      if (this.rig) { const kk = (sh - 0.335) * 5; j.clL.rotation.z = -kk; j.clR.rotation.z = kk + sn(T * 0.9 + 1) * 0.02 * calm; }
      else { j.uaL.position.y = sh; j.uaR.position.y = sh + sn(T * 0.9 + 1) * 0.004 * calm; }
      // arms: sway sideways and across the body; when talking, big gestures that differ per arm
      const g1 = sn(T * 2.7), g2 = sn(T * 3.9 + 1), g3 = sn(T * 2.1 + 2);
      j.uaR.rotation.x += -e * (0.45 + 0.35 * g1) + sn(T * 1.3) * 0.04 * calm;
      j.faR.rotation.x += -e * (0.55 + 0.45 * g2);
      j.uaR.rotation.z += e * 0.28 * g3 + sn(T * 0.9) * 0.03 * calm;
      j.uaL.rotation.x += -e * (0.28 + 0.25 * sn(T * 2.4 + 2)) + sn(T * 1.1 + 1) * 0.04 * calm;
      j.faL.rotation.x += -e * (0.35 + 0.3 * sn(T * 3.3 + 3));
      j.uaL.rotation.z += -e * 0.22 * sn(T * 1.9) - sn(T * 0.8) * 0.03 * calm;
      // wrists flick, thumbs wiggle
      j.hR.rotation.x = sn(T * 6 + 1) * 0.3 * e + sn(T * 1.6) * 0.08 * calm; j.hR.rotation.z = sn(T * 4.3) * 0.25 * e;
      j.hL.rotation.x = sn(T * 5.2 + 2) * 0.22 * e + sn(T * 1.4 + 1) * 0.08 * calm; j.hL.rotation.z = -sn(T * 3.6) * 0.2 * e;
      if (j.thL && !big) { /* legs: relaxed stance shifts with the weight, one foot taps now and then */
        const tap = sn(T * 0.45) > 0.75 ? Math.max(0, sn(T * 9)) * 0.22 : 0;
        j.thL.rotation.z = -0.04 - Math.max(0, ws) * 0.05; j.thR.rotation.z = 0.04 + Math.max(0, -ws) * 0.05;
        j.ftR.rotation.x += tap; j.shL.rotation.x += Math.max(0, ws) * 0.04;
      }
    }
    applyFace(p, t, gaze, vis) {
      const emo = this._emo, F = this.F;
      let mode = p.eyes;
      if (mode === 'open' || mode == null) mode = emo === 'surprised' || emo === 'worried' ? 'wide' : emo === 'angry' ? 'angry' : emo === 'sad' ? 'sad' : mode;
      const alien = this.look.animal === 'alien' ? 1.5 : 1;
      const blink = (Math.floor(t * 0.7 + this.t) % 5 === 0 && (t * 0.7 + this.t) % 1 < 0.1) ? 0.1 : 1;
      const es = mode === 'wide' ? 1.75 : mode === 'angry' ? 0.62 : mode === 'sad' ? 0.9 : mode === 'ouch' ? 1.1 : 1;
      const lid = mode === 'closed' || mode === 'happy' || mode === 'x' || mode === 'ouch';
      const gx = gaze == null ? 0 : (typeof gaze === 'number' ? gaze : gaze.x || 0), gy = gaze && gaze.y ? gaze.y : 0;
      for (let i = 0; i < 2; i++) {
        const g = F.eyes[i], u = g.userData; u.w.visible = !lid; u.pu.visible = !lid; u.lid.visible = lid; u.pu.userData.hl.visible = u.pu.userData.h2.visible = !lid;
        u.w.scale.y = 0.05 * es * blink * alien; u.w.scale.x = 0.04 * alien * (mode === 'angry' ? 1.05 : 1);
        const ps = mode === 'wide' ? 0.7 : mode === 'angry' ? 0.9 : 1; u.pu.scale.set(0.024 * alien * ps, 0.032 * alien * ps, 0.012);
        u.pu.position.x = gx * 0.012; u.pu.position.y = gy * 0.012; u.pu.userData.hl.position.x = u.pu.position.x + 0.007; u.pu.userData.hl.position.y = u.pu.position.y + 0.011; u.pu.userData.h2.position.x = u.pu.position.x - 0.007; u.pu.userData.h2.position.y = u.pu.position.y - 0.009;
        u.lid.position.y = mode === 'happy' ? 0.008 : 0; u.lid.scale.y = mode === 'happy' ? 0.016 : 0.009;
        u.lid.rotation.z = mode === 'happy' ? (u.s * 0.0) : 0;
      }
      const tilt = (mode === 'angry' ? 1.5 : mode === 'sad' || emo === 'worried' ? -1.35 : p.bt || 0), raise = (p.brow || 0) + (emo === 'surprised' || emo === 'excited' ? 0.45 : emo === 'curious' || emo === 'smug' ? 0.2 : 0);
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? -1 : 1, b = F.brows[i];
        b.position.y = 0.02 + 0.066 + raise * 0.04 + (mode === 'angry' ? -0.016 : 0) + (mode === 'sad' ? 0.004 : 0) + (mode === 'wide' ? 0.022 : 0);
        b.rotation.z = -s * tilt * 0.5; if ((emo === 'curious' || emo === 'sarcastic' || emo === 'smug') && i === 1) b.position.y += 0.022;
      }
      // mouth: visemes (A E O U M F) while speaking, emotion shapes otherwise
      const m = p.mouth, md = p.mood;
      F.line.visible = F.smile.visible = F.frown.visible = F.open.visible = F.tongue.visible = F.teeth.visible = false; F.line.rotation.z = 0; F.line.scale.set(0.05, 0.008, 0.01);
      if (!F.fx && this.look.animal !== 'robot') {
        const head = F.mouth.parent, z = F.mouth.position.z - 0.02, mk = (geo, col, sx, sy, sz) => { const o = new THREE.Mesh(geo, basic(col)); o.scale.set(sx, sy, sz); o.visible = false; head.add(o); return o; };
        F.fx = { tears: [-1, 1].map((s) => mk(SPH, '#59c8ff', 0.014, 0.024, 0.008)), sweat: mk(SPH, '#8fdcff', 0.022, 0.033, 0.012), vein: [mk(boxGeo, '#ff2b3d', 0.05, 0.012, 0.008), mk(boxGeo, '#ff2b3d', 0.012, 0.05, 0.008)], z };
      }
      if (F.fx) {
        const T = this.t + t, z = F.fx.z, cry = emo === 'sad' || p.extra === 'tear';
        F.fx.tears.forEach((o, i) => { o.visible = cry; const u = (T * 1.3 + i * 0.5) % 1; o.position.set((i ? 1 : -1) * 0.062, 0.0 - u * 0.11, z); });
        F.fx.sweat.visible = emo === 'worried'; F.fx.sweat.position.set(0.125, 0.085 - ((T * 0.8) % 1) * 0.05, z + 0.02);
        F.fx.vein.forEach((o) => { o.visible = emo === 'angry'; o.position.set(0.092, 0.118, z); const k = 1 + 0.25 * sin(T * 9); o.scale.x = (o === F.fx.vein[0] ? 0.05 : 0.012) * k; o.scale.y = (o === F.fx.vein[0] ? 0.012 : 0.05) * k; });
      }
      if (md === 'smile' && (emo === 'excited' || emo === 'cheerful')) p.mouth = Math.max(p.mouth || 0, 0.02);
      const open = (w, h, y = 0, tongue = true, teeth = false) => { w *= 1.3; h *= 1.35; F.open.visible = true; F.open.position.y = y; F.open.scale.set(w, h, 0.012); if (tongue) { F.tongue.visible = true; F.tongue.position.y = y - h * 0.55; F.tongue.scale.set(w * 0.62, Math.max(0.004, h * 0.34), 0.006); } if (teeth) { F.teeth.visible = true; F.teeth.position.y = y + h * 0.78; F.teeth.scale.set(w * 0.8, 0.007, 0.004); } };
      if (md === 'laugh') open(0.05, 0.026 + m * 0.034, -0.01, true, true);
      else if (m > 0.08 && vis) {
        const a = 0.3 + m * 0.7;
        if (vis === 'A') open(0.032, 0.012 + a * 0.044, 0, true, a > 0.5);
        else if (vis === 'E') open(0.048, 0.01 + a * 0.016, 0, false, true);
        else if (vis === 'O') open(0.02, 0.016 + a * 0.028, 0, false);
        else if (vis === 'U') open(0.014, 0.012 + a * 0.016, 0, false);
        else if (vis === 'F') { F.line.visible = true; F.line.scale.set(0.044, 0.01, 0.01); F.teeth.visible = true; F.teeth.position.y = 0.004; F.teeth.scale.set(0.032, 0.008, 0.004); }
        else { F.line.visible = true; F.line.scale.set(0.044, 0.007, 0.01); }                        // M / B / P: lips closed
      }
      else if (m > 0.08) open(0.026 + m * 0.012, 0.008 + m * 0.04, 0, m > 0.4, m > 0.55);
      else if (md === 'o') open(0.016, 0.022, 0, false);
      else if (md === 'smile') F.smile.visible = true;
      else if (md === 'sad') F.frown.visible = true;
      else if (md === 'angry') { F.line.visible = true; }
      else F.line.visible = true;
      if (md === 'smile' && mode === 'happy') { F.smile.scale.set(0.044, 0.044, 0.012); } else F.smile.scale.set(0.034, 0.034, 0.012);
    }
    /** Critically-damped smoothing of every joint towards the pose just applied, so actions blend instead of snapping. */
    /** the ball that footballers and basketball players actually play with; flies forward (local -z) on shots */
    sportBall(action, t, flip) {
      const foot = ['dribble', 'shoot', 'header', 'keeper'].includes(action), hoops = ['bounce', 'hoop', 'dunk'].includes(action);
      for (const k of ['fball', 'bball']) if (this[k]) this[k].visible = false;
      if (!(foot || hoops) || this.beast) return;
      const key = foot ? 'fball' : 'bball';
      if (!this[key]) {
        const b = new PB(THREE);
        if (foot) { b.E('#ffffff', 0, 0, 0, 0.14, 0.14, 0.14); for (const [x, y, z] of [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) b.E('#20242f', x * 0.115, y * 0.115, z * 0.115, 0.05, 0.05, 0.05); }
        else { b.E('#f07b22', 0, 0, 0, 0.17, 0.17, 0.17); b.T('#2b1a10', 0, 0, 0, 0.171, 0.171, 0.171, 0.035); b.T('#2b1a10', 0, 0, 0, 0.171, 0.171, 0.171, 0.035, PI * 2, [PI / 2, 0, 0]); }
        this[key] = new THREE.Mesh(b.geometry(), puppetMat()); this[key].frustumCulled = false; this.yaw.add(this[key]);
      }
      const ball = this[key], sg = flip ? -1 : 1, mix = (a, b, k) => a + (b - a) * k, c01 = (v) => max(0, Math.min(1, v));
      let x = 0, y = 0.14, z = -0.45;
      if (action === 'dribble') { z = -0.45 - abs(sin(t * 4.5)) * 0.35; y = 0.14 + abs(sin(t * 9)) * 0.06; }
      else if (action === 'shoot') { const u = c01((t - 0.45) / 0.75); z = mix(-0.5, -5.2, u); y = 0.14 + u * 1.5 - u * u * 0.5; }
      else if (action === 'header') { const a = c01(t / 0.6), u = c01((t - 0.6) / 0.6); if (u <= 0) { z = mix(-2.6, -0.28, a); y = mix(3.1, 2.15, a); } else { z = mix(-0.28, -4.6, u); y = 2.15 - u * u * 1.2; } }
      else if (action === 'keeper') { const u = c01(t / 0.7); z = mix(-4.5, -0.85, u); y = mix(1.0, 1.9, u) + sin(PI * u) * 0.5; x = 0.05; }
      else if (action === 'bounce') { z = -0.5; x = -0.25; y = 0.17 + abs(sin(t * 7 * 0.5 + 0.8)) * 0.85; }
      else if (action === 'hoop') { const u = c01((t - 0.55) / 0.7); if (u <= 0) { z = -0.42; y = mix(1.2, 2.3, c01(t / 0.55)); } else { z = mix(-0.42, -4.2, u); y = mix(2.3, 2.2, u) + sin(PI * u) * 1.5; } }
      else if (action === 'dunk') { const u = c01((t - 0.62) / 0.4), h = sin(PI * c01(t / 1.02)); z = -0.45; y = u <= 0 ? 1.7 + h * 1.5 : mix(2.6, 0.17, u); }
      ball.position.set(x, y, z); ball.rotation.x = -(this.t + t) * 8; ball.visible = true;
      this.yaw.rotation.y = PI + sg * 1.32; this.j.head.rotation.y = -sg * 0.75;          // side-on so the ball travels across the screen
    }
    smooth(dt, fresh) {
      if (!this._sm) { this._sm = [this.roll, this.yaw, this.pivot, ...Object.values(this.j)]; this._st = new Map(); }
      const dts = Math.min(dt || 0.016, 0.1), kBase = fresh ? 1 : 1 - Math.exp(-dts * 20), kLag = fresh ? 1 : 1 - Math.exp(-dts * 11), kHand = fresh ? 1 : 1 - Math.exp(-dts * 14), J = this.j;
      for (const o of this._sm) {
        const k = o === J.head || o === J.neck ? kLag : (o === J.hL || o === J.hR || o === J.faL || o === J.faR) ? kHand : kBase;
        const r = o.rotation, s = o.scale, hip = o === this.j.hips;
        let st = this._st.get(o); if (!st) { st = { x: r.x, y: r.y, z: r.z, sx: s.x, sy: s.y, sz: s.z, py: o.position.y }; this._st.set(o, st); }
        st.x += (r.x - st.x) * k; st.y += (r.y - st.y) * k; st.z += (r.z - st.z) * k;
        r.x = st.x; r.y = st.y; r.z = st.z;
        if (o === this.pivot) { st.sx += (s.x - st.sx) * k; st.sy += (s.y - st.sy) * k; st.sz += (s.z - st.sz) * k; s.x = st.sx; s.y = st.sy; s.z = st.sz; }
        if (hip) { st.py += (o.position.y - st.py) * k; o.position.y = st.py; }   // beasts also move the hips in z, applied directly
      }
      this.squash(dt || 0.016, fresh);
      if (this.rig) this.rig.skin(dt || 0.016);
    }
    /** automatic squash & stretch: stretch while rising/falling fast, squash on landing, springy pop whenever the action changes */
    squash(dt, fresh) {
      dt = Math.min(Math.max(dt, 0.004), 0.06);
      const y = this.j.hips.position.y, vy = fresh || this._py === undefined ? 0 : (y - this._py) / dt, acc = fresh ? 0 : (vy - (this._vy || 0)) / dt;
      this._py = y; this._vy = vy;
      this._sq = this._sq || 0; this._sqv = this._sqv || 0;
      if (acc > 14 && (this._vy < 0.5)) this._sqv += Math.min(acc, 90) * 0.012;                       // landing / sudden stop -> squash
      this._sqv += (-260 * this._sq - 17 * this._sqv) * dt; this._sq += this._sqv * dt;
      this._sq = Math.max(-0.2, Math.min(0.3, this._sq));
      this._age = (this._age ?? 9) + dt; const pop = this._popA ? Math.exp(-this._age * 6) * Math.sin(this._age * 22) * 0.1 : 0;
      const str = Math.max(-0.1, Math.min(0.14, Math.abs(vy) * 0.045)), sy = 1 + str + pop - this._sq, sxz = 1 / Math.sqrt(Math.max(0.6, sy));
      this.pivot.scale.x *= sxz; this.pivot.scale.z *= sxz; this.pivot.scale.y *= sy;
    }
    update() { }
  }
  return { Puppet };
}
export { PB, prim };
