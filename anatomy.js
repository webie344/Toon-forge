/* Toonforge anatomy: a real skeleton, face muscles and skin for the 3D puppets.
   - SKELETON: ~95 bones (pelvis, 3-part spine, neck, head, jaw, clavicles, arms, 5 fingers x 3 joints, legs, heel/ball/toe, eyes, lids, brows, cheeks, nose, lips, tongue, ears).
   - SKIN: every body/outfit/hair vertex is bound to the nearest bones with smooth weights and deformed (linear-blend skinning) every frame.
   - FACE MUSCLES: expressions are activations of named muscles (frontalis, corrugator, orbicularis oculi, zygomaticus, depressor anguli, orbicularis oris, mentalis, levator labii, masseter/jaw...).
     Each muscle moves its bones; the skin follows, and lips / lids / teeth / tongue are rebuilt from those bones every frame.
   Pure JS, no model files. Only needs a few THREE classes (Group, Mesh, BufferGeometry, materials). */
const { sin, cos, PI, abs, max, min, sqrt, exp, hypot, pow } = Math;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, k) => a + (b - a) * k;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- 4x4 matrices (column-major, same layout as three.js) ---------- */
function localM(o, m) {
  const { x: a, y: b, z: c } = o.rotation, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  const m00 = cb * cc, m01 = -cb * sc, m02 = sb, m10 = ca * sc + sa * sb * cc, m11 = ca * cc - sa * sb * sc, m12 = -sa * cb, m20 = sa * sc - ca * sb * cc, m21 = sa * cc + ca * sb * sc, m22 = ca * cb;
  const s = o.scale, p = o.position;
  m[0] = m00 * s.x; m[1] = m10 * s.x; m[2] = m20 * s.x; m[3] = 0; m[4] = m01 * s.y; m[5] = m11 * s.y; m[6] = m21 * s.y; m[7] = 0;
  m[8] = m02 * s.z; m[9] = m12 * s.z; m[10] = m22 * s.z; m[11] = 0; m[12] = p.x; m[13] = p.y; m[14] = p.z; m[15] = 1; return m;
}
function mulM(o, a, b) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
function invM(a) {
  const [a00, a10, a20, , a01, a11, a21, , a02, a12, a22, , tx, ty, tz] = a;
  const c00 = a11 * a22 - a12 * a21, c01 = a12 * a20 - a10 * a22, c02 = a10 * a21 - a11 * a20;
  const det = a00 * c00 + a01 * c01 + a02 * c02 || 1, id = 1 / det;
  const i00 = c00 * id, i01 = (a02 * a21 - a01 * a22) * id, i02 = (a01 * a12 - a02 * a11) * id;
  const i10 = c01 * id, i11 = (a00 * a22 - a02 * a20) * id, i12 = (a02 * a10 - a00 * a12) * id;
  const i20 = c02 * id, i21 = (a01 * a20 - a00 * a21) * id, i22 = (a00 * a11 - a01 * a10) * id;
  return [i00, i10, i20, 0, i01, i11, i21, 0, i02, i12, i22, 0, -(i00 * tx + i01 * ty + i02 * tz), -(i10 * tx + i11 * ty + i12 * tz), -(i20 * tx + i21 * ty + i22 * tz), 1];
}

/* ---------- the skeleton ---------- */
export const FINGERS = ['index', 'middle', 'ring', 'pinky'];
/** [name, parent, x, y, z]; positions are local to the parent. bk = body bulk, hk = head scale, kLeg = leg length factor. */
export function skeletonTable(bk, hk, H0, kLeg) {
  const T = [
    ['hips', 'pivot', 0, H0, 0], ['spine', 'hips', 0, 0.06, 0], ['abd', 'spine', 0, 0.05, 0], ['chest', 'abd', 0, 0.05, 0], ['neck', 'chest', 0, 0.44, 0], ['head', 'neck', 0, 0.13, 0], ['headS', 'head', 0, 0, 0],
  ];
  for (const [s, sg] of [['L', -1], ['R', 1]]) {
    T.push(['cl' + s, 'chest', sg * 0.085 * bk, 0.385, 0], ['ua' + s, 'cl' + s, sg * 0.15 * bk, -0.05, 0], ['fa' + s, 'ua' + s, 0, -0.3, 0], ['h' + s, 'fa' + s, 0, -0.28, 0], ['hold' + s, 'h' + s, 0, 0, 0]);
    FINGERS.forEach((f, i) => { const x = (i - 1.5) * 0.019, len = [0.022, 0.025, 0.023, 0.018][i]; T.push([`${f}1${s}`, 'h' + s, x, -0.082, -0.016], [`${f}2${s}`, `${f}1${s}`, 0, -len, 0], [`${f}3${s}`, `${f}2${s}`, 0, -len * 0.78, 0]); });
    T.push([`thumb1${s}`, 'h' + s, -sg * 0.03, -0.03, -0.022], [`thumb2${s}`, `thumb1${s}`, 0, -0.024, 0], [`thumb3${s}`, `thumb2${s}`, 0, -0.02, 0]);
    T.push(['th' + s, 'hips', sg * 0.1, -0.02, 0], ['sh' + s, 'th' + s, 0, -0.46 * kLeg, 0], ['ft' + s, 'sh' + s, 0, -0.44 * kLeg, 0], ['ball' + s, 'ft' + s, 0, -0.068, -0.092], ['toe' + s, 'ball' + s, 0, -0.004, -0.05]);
  }
  return T;
}

/* ---------- head shape (shared by the skin, the muscles and the lips) ---------- */
const ELL = [[0, 0.012, 0.004, 0.1, 0.118, 0.108], [0, -0.058, -0.02, 0.086, 0.08, 0.088], [0, -0.1, -0.05, 0.045, 0.034, 0.04]];
const ORG = [0, -0.03, -0.01];
function rayR(dx, dy, dz) {
  let best = 0;
  for (const [cx, cy, cz, rx, ry, rz] of ELL) {
    const ax = dx / rx, ay = dy / ry, az = dz / rz, bx = (ORG[0] - cx) / rx, by = (ORG[1] - cy) / ry, bz = (ORG[2] - cz) / rz;
    const A = ax * ax + ay * ay + az * az, B = 2 * (ax * bx + ay * by + az * bz), C = bx * bx + by * by + bz * bz - 1, D = B * B - 4 * A * C;
    if (D >= 0) { const t = (-B + sqrt(D)) / (2 * A); if (t > best) best = t; }
  }
  return best;
}
/** z of the front of the face at (x,y) */
export function surfZ(x, y) {
  let z = 9;
  for (const [cx, cy, cz, rx, ry, rz] of ELL) { const q = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2; if (q >= 0) z = min(z, cz - rz * sqrt(q)); }
  return z === 9 ? 0 : z;
}
function faceBase(col, NA = 56, NP = 40) {
  const p = [], c = [], idx = [];
  for (let r = 0; r <= NP; r++) { const th = (r / NP) * PI; for (let k = 0; k < NA; k++) { const ph = (k / NA) * PI * 2, dx = sin(th) * cos(ph), dy = cos(th), dz = sin(th) * sin(ph), t = rayR(dx, dy, dz); p.push(ORG[0] + dx * t, ORG[1] + dy * t, ORG[2] + dz * t); c.push(col[0], col[1], col[2]); } }
  for (let r = 0; r < NP; r++) for (let k = 0; k < NA; k++) {
    const a = r * NA + k, b = r * NA + (k + 1) % NA, d = (r + 1) * NA + k, e = (r + 1) * NA + (k + 1) % NA;
    for (const tri of [[a, d, b], [b, d, e]]) {
      const [i0, i1, i2] = tri.map((v) => v * 3), e1 = [p[i1] - p[i0], p[i1 + 1] - p[i0 + 1], p[i1 + 2] - p[i0 + 2]], e2 = [p[i2] - p[i0], p[i2 + 1] - p[i0 + 1], p[i2 + 2] - p[i0 + 2]];
      const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], cen = [(p[i0] + p[i1] + p[i2]) / 3 - ORG[0], (p[i0 + 1] + p[i1 + 1] + p[i2 + 1]) / 3 - ORG[1], (p[i0 + 2] + p[i1 + 2] + p[i2 + 2]) / 3 - ORG[2]];
      if (cr[0] * cen[0] + cr[1] * cen[1] + cr[2] * cen[2] < 0) idx.push(tri[0], tri[2], tri[1]); else idx.push(...tri);
    }
  }
  // smooth normals
  const n = new Array(p.length).fill(0);
  for (let t = 0; t < idx.length; t += 3) {
    const i0 = idx[t] * 3, i1 = idx[t + 1] * 3, i2 = idx[t + 2] * 3, e1 = [p[i1] - p[i0], p[i1 + 1] - p[i0 + 1], p[i1 + 2] - p[i0 + 2]], e2 = [p[i2] - p[i0], p[i2 + 1] - p[i0 + 1], p[i2 + 2] - p[i0 + 2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const i of [i0, i1, i2]) { n[i] += cr[0]; n[i + 1] += cr[1]; n[i + 2] += cr[2]; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return { p, n, c, i: idx };
}

/* ---------- face muscles: points that the muscles move (head-local units) ---------- */
const MY = -0.072, CX = 0.04;
const FACE_POINTS = {   // [x, y] anchors; z comes from the face surface
  browIn: [0.022, 0.082], browMid: [0.05, 0.088], browOut: [0.08, 0.078], cheek: [0.07, -0.034], nose: [0, -0.042], corner: [CX, MY], lipU: [0, -0.066], lipL: [0, -0.078], eye: [0.052, 0.02],
};
const JAW_PIV = [0, -0.02, 0.03];
const MOUTH_Z = 0.0045;

/* weights of one rest position q (head-local) onto the face bones */
function faceWeights(q, ids) {
  const [x, y, z] = q, ax = abs(x), side = x < 0 ? 'L' : 'R', out = [];
  const g = (px, py, pz, r) => exp(-(((ax - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2) / (2 * (r / 1.25) ** 2)));
  const sz = (px, py, k = 0) => surfZ(px, py) + k;
  const add = (name, w) => { if (w > 0.01 && ids[name] != null) out.push([ids[name], w]); };
  for (const [nm, a] of [['browIn', FACE_POINTS.browIn], ['browMid', FACE_POINTS.browMid], ['browOut', FACE_POINTS.browOut]]) add(nm + side, 0.9 * g(a[0], a[1], sz(a[0], a[1]), 0.03));
  add('cheek' + side, 0.85 * g(FACE_POINTS.cheek[0], FACE_POINTS.cheek[1], sz(0.07, -0.034), 0.05));
  add('nose', 0.9 * g(0, -0.04, -0.108, 0.026));
  add('corner' + side, 0.95 * g(CX, MY, sz(CX, MY), 0.03));
  add('lipU', 0.9 * g(0, -0.064, sz(0, -0.064), 0.026) + 0.5 * (ax < 0.02 ? 0 : 0));
  add('lipL', 0.9 * g(0, -0.082, sz(0, -0.082), 0.026));
  let others = out.reduce((s, o) => s + o[1], 0);
  if (others > 1) { for (const o of out) o[1] /= others; others = 1; }
  const jw = sstep(-0.045, -0.085, y) * sstep(0.045, -0.005, z) * (1 - 0.55 * sstep(0.07, 0.105, ax)) * (1 - others);
  if (jw > 0.01) out.push([ids.jaw, jw]);
  out.push([ids.head, max(0, 1 - others - jw)]);
  return out;
}

/* ---------- tiny dynamic meshes (lips, brows, mouth interior) ---------- */
function dynTube(THREE, maxPts, sides, mat) {
  const nv = maxPts * sides, idx = [];
  for (let k = 0; k < maxPts - 1; k++) for (let s = 0; s < sides; s++) { const a = k * sides + s, b = k * sides + (s + 1) % sides, c = (k + 1) * sides + s, d = (k + 1) * sides + (s + 1) % sides; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(nv * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(nv * 3), 3)); g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  const P = g.attributes.position.array, N = g.attributes.normal.array;   // three.js copies what it is given: always write into ITS arrays
  const me = new THREE.Mesh(g, mat); me.frustumCulled = false;
  me.userData.set = (pts, r0, r1 = r0, loop = false) => {   // pts: [[x,y,z]...]; radius from r0 to r1 along the tube
    const n = pts.length;
    for (let k = 0; k < maxPts; k++) {
      const q = pts[min(k, n - 1)], pa = pts[max(0, min(k, n - 1) - 1)], pb = pts[min(n - 1, min(k, n - 1) + 1)];
      let tx = pb[0] - pa[0], ty = pb[1] - pa[1], tz = pb[2] - pa[2]; const tl = hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // frame: u = tangent x (0,0,-1) (face normal), v = u x tangent
      let ux = ty * -1 - tz * 0, uy = tz * 0 - tx * -1, uz = 0; let ul = hypot(ux, uy, uz); if (ul < 1e-6) { ux = 1; uy = 0; uz = 0; ul = 1; } ux /= ul; uy /= ul; uz /= ul;
      const vx = uy * tz - uz * ty, vy = uz * tx - ux * tz, vz = ux * ty - uy * tx, r = lerp(r0, r1, n > 1 ? min(k, n - 1) / (n - 1) : 0);
      for (let s = 0; s < sides; s++) { const a = (s / sides) * PI * 2, c = cos(a), sn = sin(a), i = (k * sides + s) * 3; N[i] = ux * c + vx * sn; N[i + 1] = uy * c + vy * sn; N[i + 2] = uz * c + vz * sn; P[i] = q[0] + N[i] * r; P[i + 1] = q[1] + N[i + 1] * r; P[i + 2] = q[2] + N[i + 2] * r; }
    }
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
  };
  return me;
}
function dynPoly(THREE, maxPts, mat) {   // triangle strip between two polylines (a: upper, b: lower) -> filled mouth interior / teeth
  const idx = [];
  for (let k = 0; k < maxPts - 1; k++) { const a = k * 2, b = k * 2 + 1, c = k * 2 + 2, d = k * 2 + 3; idx.push(a, b, c, c, b, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(maxPts * 6), 3)); g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  const P = g.attributes.position.array;
  const me = new THREE.Mesh(g, mat); me.frustumCulled = false;
  me.userData.set = (A, B) => { const n = A.length; for (let k = 0; k < maxPts; k++) { const a = A[min(k, n - 1)], b = B[min(k, n - 1)]; P.set(a, k * 6); P.set(b, k * 6 + 3); } g.attributes.position.needsUpdate = true; };
  return me;
}

/* ---------- skinned mesh ---------- */
class SkinMesh {
  constructor(THREE, acc, wi, ww, mat, inkMat, inkW) {
    this.n = acc.p.length / 3; this.P0 = Float32Array.from(acc.p); this.N0 = Float32Array.from(acc.n); this.wi = wi; this.ww = ww; this.inkW = inkW;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(acc.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(acc.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(acc.c, 3));
    g.setIndex(new THREE.Uint32BufferAttribute(acc.i, 1)); this.geo = g;
    this.P = g.attributes.position.array; this.N = g.attributes.normal.array;       // the arrays three.js really draws from
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false;
    // smoothed normals for the outline (welded by position)
    const Pp = this.P0, Nn = this.N0, hash = new Map(), key = (k) => Math.round(Pp[k] * 2000) + ',' + Math.round(Pp[k + 1] * 2000) + ',' + Math.round(Pp[k + 2] * 2000);
    for (let k = 0; k < Pp.length; k += 3) { const q = key(k); let a = hash.get(q); if (!a) hash.set(q, a = [0, 0, 0]); a[0] += Nn[k]; a[1] += Nn[k + 1]; a[2] += Nn[k + 2]; }
    this.S0 = new Float32Array(Pp.length);
    for (let k = 0; k < Pp.length; k += 3) { const a = hash.get(key(k)), l = hypot(a[0], a[1], a[2]) || 1; this.S0[k] = a[0] / l; this.S0[k + 1] = a[1] / l; this.S0[k + 2] = a[2] / l; }
    const gi = new THREE.BufferGeometry(); gi.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(Pp.length), 3)); gi.setAttribute('normal', g.attributes.normal); gi.setIndex(g.index);
    this.K = gi.attributes.position.array;
    this.ink = new THREE.Mesh(gi, inkMat); this.ink.frustumCulled = false; this.ink.visible = !!inkMat;   this.geoInk = gi;   // no outline material: no outline
  }
  update(SM) {
    const { n, P0, N0, S0, wi, ww, P, N, K, inkW } = this;
    for (let v = 0; v < n; v++) {
      const i = v * 3, x = P0[i], y = P0[i + 1], z = P0[i + 2], ax = N0[i], ay = N0[i + 1], az = N0[i + 2], sx0 = S0[i], sy0 = S0[i + 1], sz0 = S0[i + 2];
      let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0, sx = 0, sy = 0, sz = 0;
      for (let k = 0; k < 4; k++) {
        const w = ww[v * 4 + k]; if (w === 0) continue; const m = SM[wi[v * 4 + k]];
        px += w * (m[0] * x + m[4] * y + m[8] * z + m[12]); py += w * (m[1] * x + m[5] * y + m[9] * z + m[13]); pz += w * (m[2] * x + m[6] * y + m[10] * z + m[14]);
        nx += w * (m[0] * ax + m[4] * ay + m[8] * az); ny += w * (m[1] * ax + m[5] * ay + m[9] * az); nz += w * (m[2] * ax + m[6] * ay + m[10] * az);
        sx += w * (m[0] * sx0 + m[4] * sy0 + m[8] * sz0); sy += w * (m[1] * sx0 + m[5] * sy0 + m[9] * sz0); sz += w * (m[2] * sx0 + m[6] * sy0 + m[10] * sz0);
      }
      const nl = hypot(nx, ny, nz) || 1;
      P[i] = px; P[i + 1] = py; P[i + 2] = pz; N[i] = nx / nl; N[i + 1] = ny / nl; N[i + 2] = nz / nl;
      K[i] = px + sx * inkW; K[i + 1] = py + sy * inkW; K[i + 2] = pz + sz * inkW;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true; this.geoInk.attributes.position.needsUpdate = true;
  }
}

/* ---------- auto-weights: distance to the bones' segments ---------- */
const SIGMA = { hips: 0.11, spine: 0.1, abd: 0.1, chest: 0.13, neck: 0.055, head: 0.08, cl: 0.06, ua: 0.075, fa: 0.062, h: 0.05, th: 0.095, sh: 0.07, ft: 0.055, ball: 0.045, toe: 0.04 };
const sigmaOf = (name) => SIGMA[name.replace(/[LR]$/, '')] || 0.07;
function segDist(px, py, pz, s) {
  const [ax, ay, az, bx, by, bz] = s, vx = bx - ax, vy = by - ay, vz = bz - az, l2 = vx * vx + vy * vy + vz * vz || 1e-9;
  const t = clamp(((px - ax) * vx + (py - ay) * vy + (pz - az) * vz) / l2); const dx = px - (ax + vx * t), dy = py - (ay + vy * t), dz = pz - (az + vz * t); return hypot(dx, dy, dz);
}

/** Builds the skeleton + skin for one puppet. env gives access to the primitive builders of puppet3d.js */
export function buildRigged(env) {
  const { THREE, L, O, pivot, j, toonMat, inkMat, basic, PB, prim, shade, hex2lin, B, H0, LEGK, HK } = env;
  const bk = O.bulk, hk = O.hk;
  /* 1. bones */
  const table = skeletonTable(bk, hk, H0, LEGK), names = [], ids = {}, parentOf = [];
  for (const [nm, par, x, y, z] of table) {
    const g = new THREE.Group(); g.position.set(x, y, z); (par === 'pivot' ? pivot : j[par]).add(g); j[nm] = g; ids[nm] = names.length; names.push(nm); parentOf.push(par === 'pivot' ? -1 : ids[par]);
  }
  j.headS.scale.set(hk, hk, hk); for (const s of ['L', 'R']) { j['h' + s].scale.set(1.3, 1.3, 1.3); j['hold' + s].scale.set(1 / 1.3, 1 / 1.3, 1 / 1.3); }
  // face bones hang off headS (head-local units); eyes get their own groups so the eyeballs can ride on them
  const FB = {};
  const faceBone = (nm, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); j.headS.add(g); j[nm] = g; ids[nm] = names.length; names.push(nm); parentOf.push(ids.headS); FB[nm] = [x, y, z]; return g; };
  const zs = (x, y, k = 0) => surfZ(x, y) + k;
  faceBone('jaw', ...JAW_PIV);
  for (const [s, sg] of [['L', -1], ['R', 1]]) {
    const P = FACE_POINTS;
    faceBone('eye' + s, sg * P.eye[0], P.eye[1], zs(P.eye[0], P.eye[1], 0.002));
    faceBone('browIn' + s, sg * P.browIn[0], P.browIn[1], zs(P.browIn[0], P.browIn[1], -0.003)); faceBone('browMid' + s, sg * P.browMid[0], P.browMid[1], zs(P.browMid[0], P.browMid[1], -0.003)); faceBone('browOut' + s, sg * P.browOut[0], P.browOut[1], zs(P.browOut[0], P.browOut[1], -0.003));
    faceBone('cheek' + s, sg * P.cheek[0], P.cheek[1], zs(P.cheek[0], P.cheek[1], -0.004)); faceBone('corner' + s, sg * P.corner[0], P.corner[1], zs(P.corner[0], P.corner[1], -MOUTH_Z));
    faceBone('lidU' + s, sg * P.eye[0], P.eye[1], 0); faceBone('lidL' + s, sg * P.eye[0], P.eye[1], 0); faceBone('ear' + s, sg * 0.104, -0.005, 0);
  }
  faceBone('nose', 0, -0.042, -0.108); faceBone('lipU', 0, -0.066, zs(0, -0.066, -MOUTH_Z)); faceBone('lipL', 0, -0.078, zs(0, -0.078, -MOUTH_Z)); faceBone('tongue', 0, -0.08, zs(0, -0.08, 0.012));
  // all matrices at rest (every rotation is 0 right now)
  const nb = names.length, Wm = names.map(() => new Float64Array(16)), Lm = new Float64Array(16), rest = names.map((nm) => j[nm]);
  const evalWorld = () => { for (let b = 0; b < nb; b++) { localM(rest[b], Lm); if (parentOf[b] < 0) Wm[b].set(Lm); else mulM(Wm[b], Wm[parentOf[b]], Lm); } };
  evalWorld(); const INV = Wm.map((m) => invM(m)), SM = Wm.map(() => new Float64Array(16));
  const bonePos = (nm) => { const m = Wm[ids[nm]]; return [m[12], m[13], m[14]]; };
  const wpos = (nm, x, y, z) => { const m = Wm[ids[nm]]; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; };

  /* 2. segments of the body bones (rest, pivot space) */
  const seg = {};
  const S = (nm, tail, off) => { const a = bonePos(nm); seg[nm] = [...a, ...(tail ? bonePos(tail) : [a[0] + off[0], a[1] + off[1], a[2] + off[2]])]; };
  S('hips', 'spine'); S('spine', 'abd'); S('abd', 'chest'); S('chest', 'neck'); S('neck', 'head'); S('head', null, [0, 0.12 * hk, 0]);
  for (const s of ['L', 'R']) { S('cl' + s, 'ua' + s); S('ua' + s, 'fa' + s); S('fa' + s, 'h' + s); S('h' + s, null, [0, -0.1 * 1.3, 0]); S('th' + s, 'sh' + s); S('sh' + s, 'ft' + s); S('ft' + s, 'ball' + s); S('ball' + s, 'toe' + s); S('toe' + s, null, [0, 0, -0.05]); }
  const TORSO = ['hips', 'spine', 'abd', 'chest', 'neck', 'head', 'clL', 'clR', 'uaL', 'uaR', 'thL', 'thR', 'shL', 'shR'];
  const CAND = {
    hips: ['hips', 'spine', 'thL', 'thR', 'shL', 'shR'], chest: TORSO,
    uaL: ['chest', 'clL', 'uaL', 'faL'], uaR: ['chest', 'clR', 'uaR', 'faR'], faL: ['uaL', 'faL', 'hL'], faR: ['uaR', 'faR', 'hR'], hL: ['faL', 'hL'], hR: ['faR', 'hR'],
    thL: ['hips', 'thL', 'shL'], thR: ['hips', 'thR', 'shR'], shL: ['thL', 'shL', 'ftL'], shR: ['thR', 'shR', 'ftR'], ftL: ['shL', 'ftL', 'ballL', 'toeL'], ftR: ['shR', 'ftR', 'ballR', 'toeR'],
  };

  /* 3. collect geometry + weights */
  const acc = { p: [], n: [], c: [], i: [] }, WI = [], WW = [];
  const pushWeights = (list) => { const top = list.filter((a) => a[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = top.reduce((q, a) => q + a[1], 0) || 1; for (let k = 0; k < 4; k++) { WI.push(top[k] ? top[k][0] : 0); WW.push(top[k] ? top[k][1] / s : 0); } };
  const addAcc = (g, a) => { const v0 = acc.p.length / 3; for (const x of g.p) acc.p.push(x); for (const x of g.n) acc.n.push(x); for (const x of g.c) acc.c.push(x); for (const t of g.i) acc.i.push(t + v0); return v0; };
  const rigidAll = (bone) => (n) => { for (let v = 0; v < n; v++) pushWeights([[ids[bone], 1]]); };
  /** a baked mesh that was built in joint `owner`'s local frame -> skinned with distance weights */
  const addBaked = (geo, owner, cands, ysc = 1) => {
    const P = geo.attributes.position.array, g = { p: Array.from(P), n: Array.from(geo.attributes.normal.array), c: Array.from(geo.attributes.color.array), i: Array.from(geo.index.array) };
    // geometry is in the owner's local frame -> rest pivot-space positions
    const m = Wm[ids[owner]]; const n = P.length / 3;
    for (let v = 0; v < n; v++) {
      const x = P[v * 3], y = P[v * 3 + 1] * ysc, z = P[v * 3 + 2];
      const wx = m[0] * x + m[4] * y + m[8] * z + m[12], wy = m[1] * x + m[5] * y + m[9] * z + m[13], wz = m[2] * x + m[6] * y + m[10] * z + m[14];
      const list = cands.map((c) => { const d = segDist(wx, wy, wz, seg[c]), sg = sigmaOf(c); return [ids[c], exp(-((d / sg) ** 2)), d]; });
      let tot = list.reduce((s, a) => s + a[1], 0);
      if (tot < 1e-5) { list.sort((a, b) => a[2] - b[2]); pushWeights([[list[0][0], 1]]); } else pushWeights(list.map((a) => [a[0], a[1]]));
      // bake into pivot space so the skin works in one common frame
      g.p[v * 3] = wx; g.p[v * 3 + 1] = wy; g.p[v * 3 + 2] = wz;
      const nx = g.n[v * 3], ny = g.n[v * 3 + 1], nz = g.n[v * 3 + 2]; g.n[v * 3] = m[0] * nx + m[4] * ny + m[8] * nz; g.n[v * 3 + 1] = m[1] * nx + m[5] * ny + m[9] * nz; g.n[v * 3 + 2] = m[2] * nx + m[6] * ny + m[10] * nz;
      const nl = hypot(g.n[v * 3], g.n[v * 3 + 1], g.n[v * 3 + 2]) || 1; g.n[v * 3] /= nl; g.n[v * 3 + 1] /= nl; g.n[v * 3 + 2] /= nl;
    }
    addAcc(g, owner);
  };
  const geoOf = (pb) => pb.geometry();
  addBaked(B.hips, 'hips', CAND.hips); addBaked(B.chest, 'chest', CAND.chest);
  for (const [s, ar] of [['L', B.armL], ['R', B.armR]]) { addBaked(ar[0], 'ua' + s, CAND['ua' + s]); addBaked(ar[1], 'fa' + s, CAND['fa' + s]); }
  for (const [s, lg] of [['L', B.legL], ['R', B.legR]]) { addBaked(lg[0], 'th' + s, CAND['th' + s], LEGK); addBaked(lg[1], 'sh' + s, CAND['sh' + s], LEGK); addBaked(lg[2], 'ft' + s, CAND['ft' + s]); }
  /* hands: palm (skinned to wrist/forearm) + three real joints in every finger */
  const hc = L.glove || L.skin, hcl = hex2lin(hc);
  const bakeTo = (g, bone) => { const m = Wm[ids[bone]], out = { p: [], n: [], c: g.c, i: g.i }; for (let v = 0; v < g.p.length / 3; v++) { const x = g.p[v * 3], y = g.p[v * 3 + 1], z = g.p[v * 3 + 2], nx = g.n[v * 3], ny = g.n[v * 3 + 1], nz = g.n[v * 3 + 2]; out.p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); const ox = m[0] * nx + m[4] * ny + m[8] * nz, oy = m[1] * nx + m[5] * ny + m[9] * nz, oz = m[2] * nx + m[6] * ny + m[10] * nz, l = hypot(ox, oy, oz) || 1; out.n.push(ox / l, oy / l, oz / l); } return out; };
  const LENS = [0.022, 0.025, 0.023, 0.018];
  for (const [s, sg] of [['L', -1], ['R', 1]]) {
    const palm = new PB(THREE); palm.E(hc, 0, -0.045, -0.012, 0.046, 0.06, 0.04); palm.E(hc, 0, -0.012, -0.004, 0.036, 0.03, 0.034);
    addBaked({ attributes: { position: { array: Float32Array.from(palm.p) }, normal: { array: Float32Array.from(palm.n) }, color: { array: Float32Array.from(palm.c) } }, index: { array: palm.i } }, 'h' + s, CAND['h' + s]);
    const chain = (nm, rad, lens) => lens.forEach((len, k) => {
      const f = new PB(THREE), r = rad * (1 - k * 0.1); f.C(hc, 0, 0, 0, r, Math.max(0.002, len - r * 1.2));
      const g = { p: f.p.slice(), n: f.n.slice(), c: f.c, i: f.i }; for (let v = 0; v < g.p.length / 3; v++) g.p[v * 3 + 1] -= len / 2;
      const bone = `${nm}${k + 1}${s}`, bk2 = bakeTo(g, bone); addAcc(bk2); for (let v = 0; v < bk2.p.length / 3; v++) pushWeights([[ids[bone], 1]]);
    });
    FINGERS.forEach((f, i) => chain(f, 0.0092, [LENS[i], LENS[i] * 0.78, LENS[i] * 0.7]));
    chain('thumb', 0.0105, [0.026, 0.022, 0.018]);
  }
  const bodySkin = new SkinMesh(THREE, acc, Uint16Array.from(WI), Float32Array.from(WW), toonMat, inkMat, 0.011);
  pivot.add(bodySkin.mesh); pivot.add(bodySkin.ink);

  /* 4. the head: skin over the skull + jaw, with muscle-driven weights */
  const hacc = { p: [], n: [], c: [], i: [] }, HI = [], HW = [];
  const pushH = (list) => { const top = list.filter((a) => a[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4); const s = top.reduce((q, a) => q + a[1], 0) || 1; for (let k = 0; k < 4; k++) { HI.push(top[k] ? top[k][0] : 0); HW.push(top[k] ? top[k][1] / s : 0); } };
  const addHead = (g, rigid) => {
    const bk2 = bakeTo(g, 'headS'), v0 = hacc.p.length / 3;
    for (let v = 0; v < g.p.length / 3; v++) rigid ? pushH([[ids.head, 1]]) : pushH(faceWeights([g.p[v * 3], g.p[v * 3 + 1], g.p[v * 3 + 2]], ids));
    for (const x of bk2.p) hacc.p.push(x); for (const x of bk2.n) hacc.n.push(x); for (const x of bk2.c) hacc.c.push(x); for (const t of bk2.i) hacc.i.push(t + v0);
  };
  const sk = L.skin, skD = shade(sk, 0.82), skL = shade(sk, 1.08);
  const skull = faceBase(hex2lin(sk)); if (B.head.faceTone) B.head.faceTone(skull, 1);
  addHead(skull, false);
  const ex = new PB(THREE);
  if (B.head.features) B.head.features(ex, L, sk);
  else { ex.E(skD, 0, -0.02, -0.098, 0.017, 0.032, 0.026); ex.E(skL, 0, -0.046, -0.114, 0.019, 0.016, 0.018); for (const s of [-1, 1]) ex.E(skD, s * 0.104, -0.005, 0.0, 0.016, 0.036, 0.025); }
  const hxx = (c) => [1, 3, 5].map((i2) => parseInt(c.slice(i2, i2 + 2), 16)), mixc = (c, d, k) => '#' + hxx(c).map((v, i2) => Math.round(v + (hxx(d)[i2] - v) * k).toString(16).padStart(2, '0')).join('');
  const hexOk = /^#[0-9a-f]{6}$/i.test(sk || '');
  const cheekCol = hexOk ? mixc(sk, '#ff4f78', 0.38) : '#ff8fa3';
  if (!B.head.features && !(L.face || []).includes('blush')) for (const s of [-1, 1]) ex.E(cheekCol, s * 0.074, -0.03, surfZ(0.074, -0.03) - 0.004, 0.027, 0.02, 0.012);
  const exg = { p: ex.p, n: ex.n, c: ex.c, i: ex.i }; addHead(exg, false);
  const bd = new PB(THREE); B.head.beardOf(bd, L); if (bd.p.length) addHead({ p: bd.p, n: bd.n, c: bd.c, i: bd.i }, false);
  const gr = new PB(THREE);
  B.head.hairBack(gr, L); B.head.hairFront(gr, L);
  if (B.head.HATS[L.hat]) B.head.HATS[L.hat](gr, L.hatC, L.hat2);
  for (const f of L.face || []) if (B.head.FACEWEAR[f]) B.head.FACEWEAR[f](gr);
  if (B.head.paint) B.head.paint(gr, 0.1);
  if (gr.p.length) addHead({ p: gr.p, n: gr.n, c: gr.c, i: gr.i }, true);
  const headSkin = new SkinMesh(THREE, hacc, Uint16Array.from(HI), Float32Array.from(HW), toonMat, inkMat, 0.0115);
  pivot.add(headSkin.mesh); pivot.add(headSkin.ink);

  /* 5. eyes, lids, brows, mouth parts (children of headS, head-local units) */
  const { SPH, boxGeo } = env, headS = j.headS;
  const robot = false, eyeC = L.eyeC || '#2a1a10', lidGeo = new PB(THREE).E(shade(sk, 0.97), 0, 0, 0, 1, 1, 1).geometry();
  const E = { L: {}, R: {} };
  for (const [s, sg] of [['L', -1], ['R', 1]]) {
    const eb = j['eye' + s], e = E[s];
    eb.scale.set(1.16, 1.28, 1);
    e.w = new THREE.Mesh(SPH, basic('#fbfaf7')); e.w.scale.set(0.025, 0.022, 0.012); eb.add(e.w);
    const lash = new THREE.Mesh(SPH, basic('#160c0a')); lash.scale.set(1.18, 0.17, 0.7); lash.position.set(sg * 0.1, 0.9, -0.55); e.w.add(lash);
    e.pu = new THREE.Mesh(SPH, basic(eyeC)); e.pu.scale.set(0.0145, 0.016, 0.008); e.pu.position.set(0, 0, -0.012); eb.add(e.pu);
    // iris and pupil inside the dark outer ring
    const iris = new THREE.Mesh(SPH, basic(L.eyeC || '#6b3f22')); iris.scale.setScalar(0.8); iris.position.z = -0.3; e.pu.add(iris);
    const pupil = new THREE.Mesh(SPH, basic('#0d0705')); pupil.scale.setScalar(0.45); pupil.position.z = -0.7; e.pu.add(pupil);
    e.h1 = new THREE.Mesh(SPH, basic('#ffffff')); e.h1.scale.set(0.0045, 0.005, 0.003); eb.add(e.h1);
    e.h2 = new THREE.Mesh(SPH, basic('#ffffff')); e.h2.scale.setScalar(0.002); eb.add(e.h2);
    e.seam = new THREE.Mesh(boxGeo, basic('#2a1a10')); e.seam.scale.set(0.034, 0.005, 0.008); e.seam.position.z = -0.022; e.seam.visible = false; eb.add(e.seam);
    e.up = new THREE.Mesh(lidGeo, toonMat); e.up.scale.set(0.034, 0.022, 0.016); e.up.frustumCulled = false; j['lidU' + s].add(e.up);
    e.lo = new THREE.Mesh(lidGeo, toonMat); e.lo.scale.set(0.034, 0.019, 0.016); e.lo.frustumCulled = false; j['lidL' + s].add(e.lo);
  }
  const browC = shade(L.hairC && L.hair !== 'none' ? L.hairC : '#3a2a20', 1);
  const brows = { L: dynTube(THREE, 9, 5, basic(browC)), R: dynTube(THREE, 9, 5, basic(browC)) }; headS.add(brows.L); headS.add(brows.R);
  const lipCol = mixc(hexOk ? sk : '#c98f66', '#a8404f', 0.5);
  const lipUp = dynTube(THREE, 15, 6, basic(lipCol)), lipLo = dynTube(THREE, 15, 6, basic(lipCol)), seam = dynTube(THREE, 15, 4, basic('#4a1620'));
  const inside = dynPoly(THREE, 15, basic('#4a1620')), teeth = dynPoly(THREE, 15, basic('#ffffff'));
  const tongue = new THREE.Mesh(SPH, basic('#ff7d96')); tongue.frustumCulled = false;
  for (const m of [inside, teeth, tongue, lipUp, lipLo, seam]) headS.add(m);

  /* 6. face muscles -> activations (smoothed) -> bone positions */
  const A = { jaw: 0, smile: 0, frown: 0, pucker: 0, press: 0, upLift: 0, lowTuck: 0, stretch: 0, teeth: 0, browIn: 0, browUp: 0, browTilt: 0, lidU: 0, lidL: 0, slant: 0, wide: 1, squint: 0, sneer: 0, gx: 0, gy: 0 };
  const T = { ...A }, RATE = { jaw: 30, lidU: 38, lidL: 30, teeth: 40 };
  const rig = {
    names, ids, A, T,
    /** map the old 2D mood/eyes/mouth values onto muscle activations */
    face(p, t, gaze, vis, selfT) {
      const mode = p.eyes, md = p.mood, m = p.mouth || 0, X = T;
      for (const k in X) X[k] = 0; X.wide = 1;
      if (md === 'laugh') { X.jaw = 0.5 + m * 0.5; X.smile = 0.9; X.teeth = 1; X.upLift = 0.3; }
      else if (m > 0.08 && vis) {
        const a = 0.3 + m * 0.7;
        if (vis === 'A') { X.jaw = 0.12 + a * 0.62; X.smile = 0.1; X.teeth = a > 0.5 ? 1 : 0.4; }
        else if (vis === 'E') { X.jaw = 0.1 + a * 0.22; X.stretch = 0.8; X.smile = 0.25; X.teeth = 1; }
        else if (vis === 'O') { X.jaw = 0.2 + a * 0.4; X.pucker = 0.75; }
        else if (vis === 'U') { X.jaw = 0.12 + a * 0.25; X.pucker = 1; }
        else if (vis === 'F') { X.lowTuck = 1; X.teeth = 1; X.jaw = 0.05; }
        else X.press = 1;
      } else if (m > 0.08) { X.jaw = 0.1 + m * 0.8; X.smile = 0.15; X.teeth = m > 0.55 ? 1 : 0.3; }
      else if (md === 'o') { X.pucker = 0.6; X.jaw = 0.3; }
      else if (md === 'smile') { X.smile = mode === 'happy' ? 1 : 0.85; X.jaw = 0.12; X.upLift = 0.3; }
      else if (md === 'sad') X.frown = 0.75;
      else if (md === 'angry') { X.press = 0.7; X.frown = 0.25; X.sneer = 0.5; }
      else X.press = 0.35;
      // brows (frontalis lifts, corrugator pulls the inner ends down) + lids (orbicularis oculi / levator palpebrae)
      const tilt = mode === 'angry' ? 1.25 : mode === 'sad' ? -1.15 : p.bt || 0;
      X.browUp = (p.brow || 0) + (mode === 'wide' ? 0.55 : 0) - (mode === 'angry' ? 0.4 : 0); X.browTilt = tilt;
      const blink = (Math.floor(t * 0.7 + selfT) % 5 === 0 && (t * 0.7 + selfT) % 1 < 0.1);
      X.lidU = blink ? 1 : mode === 'closed' || mode === 'x' || mode === 'happy' ? 1 : mode === 'ouch' ? 0.9 : mode === 'angry' ? 0.38 : mode === 'sad' ? 0.3 : 0;
      X.lidL = mode === 'happy' ? 0.5 : mode === 'ouch' ? 0.5 : mode === 'angry' ? 0.12 : 0;
      X.slant = mode === 'angry' ? 1 : mode === 'sad' ? -0.9 : 0; X.wide = mode === 'wide' ? 1.45 : mode === 'angry' ? 0.8 : mode === 'sad' ? 0.9 : mode === 'ouch' ? 1.1 : 1;
      X.squint = Math.max(X.smile * 0.45, mode === 'happy' ? 0.8 : 0, X.sneer * 0.3);
      X.gx = gaze == null ? 0 : typeof gaze === 'number' ? gaze : gaze.x || 0; X.gy = gaze && gaze.y ? gaze.y : 0;
      this.mode = mode;
    },
    /** bones that are not driven by the old pose solver: spine curve, fingers, heel/ball/toe */
    body(p, t, action, e, T0) {
      const sn = Math.sin, s2 = (a) => sn(T0 * a);
      j.abd.rotation.x = 0.3 * (j.spine.rotation.x + j.chest.rotation.x); j.abd.rotation.y = 0.35 * j.chest.rotation.y; j.abd.rotation.z = 0.3 * (j.spine.rotation.z + j.chest.rotation.z);
      const fist = ['punch', 'hit', 'fall'].includes(action) || p.mood === 'angry' && action !== 'talk', point = action === 'point', open = ['wave', 'cheer', 'surprised', 'dance', 'jump', 'laugh', 'clap'].includes(action);
      for (const [s, sg] of [['L', -1], ['R', 1]]) {
        const ph = s === 'L' ? 0 : 1.7;
        FINGERS.forEach((f, i) => {
          let c1 = 0.28 + 0.05 * i + s2(1.3 + i * 0.3 + ph) * 0.07 + e * 0.1 * s2(4 + i), c2 = 0.38 + s2(1.1 + i + ph) * 0.06, c3 = 0.28, spread = 0.03;
          if (fist || (point && i > 0)) { c1 = 1.25; c2 = 1.5; c3 = 1.0; spread = 0; }
          else if (point) { c1 = 0.04; c2 = 0.05; c3 = 0.03; spread = 0; }
          else if (open) { c1 = 0.04 + 0.06 * s2(6 + i); c2 = 0.06; c3 = 0.04; spread = 0.12; }
          j[`${f}1${s}`].rotation.x = c1; j[`${f}2${s}`].rotation.x = c2; j[`${f}3${s}`].rotation.x = c3; j[`${f}1${s}`].rotation.z = (i - 1.5) * spread * (s === 'L' ? 1 : 1);
        });
        const th = fist ? [0.5, 0.5, 0.6, 0.6] : open ? [0.0, 0.0, 0.0, 0.0] : point ? [0.4, 0.3, 0.4, 0.3] : [0.2, 0.15, 0.2, 0.25];
        j['thumb1' + s].rotation.z = sg * (th[0] + 0.1 * s2(1.4 + ph)); j['thumb1' + s].rotation.x = th[1] * 0.6; j['thumb2' + s].rotation.x = th[2]; j['thumb3' + s].rotation.x = th[3];
        const thx = j['th' + s].rotation.x, roll = thx < 0 ? clamp(-thx * 0.9, 0, 0.75) : clamp(thx * 0.25, 0, 0.3);
        j['ball' + s].rotation.x = roll; j['toe' + s].rotation.x = roll * 0.4;
      }
    },
    /** run the muscles, move the face bones, then deform the skin. dt in seconds */
    skin(dt) {
      const k = (r) => 1 - Math.exp(-Math.min(dt || 0.016, 0.1) * r);
      for (const key in A) A[key] += (T[key] - A[key]) * k(RATE[key] || 18);
      const a = A, P = FACE_POINTS, jawA = a.jaw * 0.62, cj = cos(jawA), sj = sin(jawA);
      const jawRot = (x, y, z) => { const ry = y - JAW_PIV[1], rz = z - JAW_PIV[2]; return [x, JAW_PIV[1] + ry * cj + rz * sj, JAW_PIV[2] - ry * sj + rz * cj]; };
      j.jaw.rotation.x = -jawA;
      // brows
      for (const [s, sg] of [['L', -1], ['R', 1]]) {
        const up = a.browUp * 0.04, inD = -a.browTilt * 0.011 - a.browIn * 0.01, outD = a.browTilt * 0.007;
        const pts = [['browIn', inD, -0.004], ['browMid', (inD + outD) * 0.5, 0], ['browOut', outD, 0.003]];
        for (const [nm, dy, dx] of pts) { const q = FACE_POINTS[nm], x = sg * (q[0] + dx * sg * -1), y = q[1] + up + dy; j[nm + s].position.set(x, y, surfZ(abs(x), clamp(y, -0.05, 0.1)) - 0.017); }
        const bi = j['browIn' + s].position, bm = j['browMid' + s].position, bo = j['browOut' + s].position;
        const ctrl = [[bi.x, bi.y, bi.z], [bm.x, bm.y, bm.z], [bo.x, bo.y, bo.z]], tp = [];
        for (let q = 0; q < 9; q++) { const u = q / 8, u2 = u * 2, seg2 = u2 < 1 ? 0 : 1, f = u2 - seg2, A1 = ctrl[seg2], B1 = ctrl[seg2 + 1]; tp.push([lerp(A1[0], B1[0], f), lerp(A1[1], B1[1], f) + (u2 < 1 ? 0 : 0) + sin(u * PI) * 0.003, lerp(A1[2], B1[2], f)]); }
        brows[s].userData.set(tp, 0.0058, 0.0042);
        // cheek + nose muscles
        j['cheek' + s].position.set(sg * (P.cheek[0] - 0.004 * a.smile + 0.004 * a.squint), P.cheek[1] + 0.012 * a.smile + 0.01 * a.squint, surfZ(P.cheek[0], P.cheek[1]) - 0.004 - 0.003 * a.smile);
      }
      j.nose.position.set(0, -0.042 + 0.004 * a.sneer + 0.003 * a.upLift, -0.108);
      // mouth
      const cxw = CX * (1 + 0.35 * a.stretch + 0.3 * a.smile - 0.5 * a.pucker - 0.08 * a.press), cY = MY + 0.024 * a.smile - 0.014 * a.frown + 0.003 * a.stretch;
      const cR = jawRot(cxw, cY, 0), cyJ = lerp(cY, cR[1], 0.35);
      const yU = -0.066 + 0.004 * a.upLift + 0.002 * a.smile - 0.0015 * a.press + 0.0015 * a.stretch, yL0 = -0.078 + 0.0045 * a.lowTuck - 0.001 * a.press;
      const lj = jawRot(0, yL0, surfZ(0, yL0) - MOUTH_Z), yLj = lj[1];
      const zAt = (x, y) => surfZ(x, clamp(y, -0.098, -0.05)) - MOUTH_Z;
      for (const [s, sg] of [['L', -1], ['R', 1]]) j['corner' + s].position.set(sg * cxw, cyJ, zAt(cxw, cY) - 0.008 * a.pucker + (cR[2] - zAt(cxw, cY)) * 0.35);
      const gap = Math.max(0.0015, yU - yLj - 0.0035);
      const yLo = yU - gap - 0.0035 > yLj ? yLj : yU - gap;      // keep a hairline seam when closed
      j.lipU.position.set(0, yU, zAt(0, yU) - 0.01 * a.pucker); j.lipL.position.set(0, yLo, lj[2] - 0.01 * a.pucker);
      const N = 15, upP = [], loP = [], upT = [], loT = [], seamP = [], teethA = [], teethB = [], th = Math.min(gap * 0.8, 0.012) * a.teeth;
      const zRec = lj[2] - zAt(0, yL0);
      for (let q = 0; q < N; q++) {
        const s = -1 + (2 * q) / (N - 1), x = s * cxw, prof = pow(max(0, 1 - s * s), 0.65), yu = cyJ + (yU - cyJ) * prof, yl = cyJ + (yLo - cyJ) * prof;
        const zb = zAt(x, cY) - 0.008 * a.pucker * prof, zl = zb + zRec * prof * 0.9;
        upP.push([x, yu, zb + 0.0016]); loP.push([x, yl, zl + 0.0016]);
        upT.push([x, yu + 0.0026, zb - 0.0015]); loT.push([x, yl - 0.0026, zl - 0.0015]);
        seamP.push([x, (yu + yl) / 2, Math.min(zb, zl) - 0.0052]);
        teethA.push([x * 0.8, yu - 0.0004, zb + 0.0008]); teethB.push([x * 0.8, yu - Math.max(0.0001, th * prof), zb + 0.0008]);
      }
      inside.userData.set(upP, loP);
      lipUp.userData.set(upT, 0.0036, 0.0036); lipLo.userData.set(loT, 0.0036, 0.0036);
      const sr = 0.0022 * (1 - sstep(0.002, 0.006, gap)); seam.visible = sr > 0.0003; if (seam.visible) seam.userData.set(seamP, sr, sr);
      teeth.visible = th > 0.002; if (teeth.visible) teeth.userData.set(teethA, teethB);
      tongue.visible = gap > 0.016; if (tongue.visible) { tongue.position.set(0, yLo + gap * 0.3, zAt(0, yU) + 0.0035 + zRec * 0.6); tongue.scale.set(cxw * 0.34, Math.max(0.003, gap * 0.18), 0.005); }
      lipUp.visible = lipLo.visible = true;
      // eyes + lids
      for (const [s, sg] of [['L', -1], ['R', 1]]) {
        const e = E[s], eb = j['eye' + s], ez = eb.position.z, ey = P.eye[1], exx = sg * P.eye[0];
        const wd = 1 + (a.wide - 1) * 0.6; e.w.scale.set(0.025, 0.022 * wd, 0.012);
        const ps = a.wide > 1.2 ? 0.7 : this.mode === 'angry' ? 0.9 : 1; e.pu.scale.set(0.0145 * ps, 0.016 * ps, 0.008);
        e.pu.position.set(a.gx * 0.012, a.gy * 0.012, -0.012); e.h1.position.set(e.pu.position.x + 0.007, e.pu.position.y + 0.011, -0.0235); e.h2.position.set(e.pu.position.x - 0.007, e.pu.position.y - 0.009, -0.0235);
        const cu = clamp(a.lidU), cl = clamp(Math.max(a.lidL, a.squint * 0.45 + a.lidU * 0.5));
        const up = j['lidU' + s], lo = j['lidL' + s];
        up.position.set(exx, ey + lerp(0.027 + (a.wide - 1) * 0.008, 0.012, cu), ez + lerp(0.13, -0.004, pow(cu, 0.6))); up.rotation.z = sg * a.slant * 0.42;
        lo.position.set(exx, ey + lerp(-0.028, -0.011, cl), ez + lerp(0.12, -0.004, pow(cl, 0.6)));
        e.up.visible = cu > 0.04; e.lo.visible = cl > 0.04; e.seam.visible = cu > 0.85; e.seam.position.y = this.mode === 'happy' ? 0.008 : 0; e.seam.rotation.z = sg * a.slant * 0.3;
        e.w.visible = e.pu.visible = e.h1.visible = e.h2.visible = cu < 0.95 || this.mode === 'happy' ? cu < 0.95 : true;
        if (cu >= 0.95) e.w.visible = e.pu.visible = e.h1.visible = e.h2.visible = false;
      }
      // matrices of every bone, then the skin
      for (let b = 0; b < nb; b++) { localM(rest[b], Lm); if (parentOf[b] < 0) Wm[b].set(Lm); else mulM(Wm[b], Wm[parentOf[b]], Lm); mulM(SM[b], Wm[b], INV[b]); }
      bodySkin.update(SM); headSkin.update(SM);
    },
  };
  // mouth interior/teeth need the restored rest world for lids: evaluate once so meshes exist at a sane pose
  rig.bodySkin = bodySkin; rig.headSkin = headSkin; rig.E = E; rig.dyn = { brows, lipUp, lipLo, seam, inside, teeth, tongue };
  return rig;
}
