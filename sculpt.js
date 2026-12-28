/* Toonforge sculpted characters: smooth storybook bodies in place of the blocky ones. Every part is generated here:
   cloth with folds, sashes and beads, wavy locks of hair and beard, soft shading painted into the colours.
   They plug into the skeleton and face muscles of anatomy.js, so they talk, blink, point and walk. */
const { sin, cos, PI, max, min, abs, hypot } = Math;
const clamp = (x, a, b) => max(a, min(b, x));
const noise = (x, y, z) => sin(x * 97 + y * 53) * sin(y * 89 - z * 71) * sin(z * 101 + x * 43);

/** smooth normals for a raw {p, i}, pointing away from centre(k) */
function finish(p, idx, centre) {
  const n = new Array(p.length).fill(0);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
  }
  let dot = 0;
  for (let k = 0; k < p.length; k += 3) { const c = centre(k / 3); dot += n[k] * (p[k] - c[0]) + n[k + 1] * (p[k + 1] - c[1]) + n[k + 2] * (p[k + 2] - c[2]); }
  const s = dot < 0 ? -1 : 1;
  for (let k = 0; k < n.length; k += 3) { const l = (hypot(n[k], n[k + 1], n[k + 2]) || 1) * s; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
  return { p, n, i: idx };
}
/** a body of cloth: rings [rx, rz, y] joined into one surface, rippled into vertical folds */
function drape(rings, folds = 0, amp = 0, seg = 36) {
  const R = [];                                                      // extra rings in between, so light runs smoothly
  for (let r = 0; r < rings.length - 1; r++) for (let q = 0; q < 3; q++) R.push(rings[r].map((v, k) => v + (rings[r + 1][k] - v) * (q / 3)));
  R.push(rings[rings.length - 1]);
  const p = [], idx = [], y0 = R[0][2], y1 = R[R.length - 1][2];
  R.forEach(([rx, rz, y]) => {
    const low = abs((y - (y0 > y1 ? y0 : y1)) / (y0 - y1 || 1));        // folds grow towards the hem
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * PI * 2, f = 1 + amp * (0.35 + 0.65 * low) * (sin(a * folds + sin(a * 3) * 1.6) + 0.35 * sin(a * folds * 2.3 + y * 9));
      p.push(rx * f * cos(a), y, rz * f * sin(a));
    }
  });
  for (let r = 0; r < R.length - 1; r++) for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  return finish(p, idx, (k) => [0, R[min(R.length - 1, (k / seg) | 0)][2], 0]);
}
/** a tapering, wavy strand along a path: hair, beard, moustache, sash */
function strand(path, r0, r1, wave = 0, turns = 2, phase = 0, flat = 1, sides = 7, steps = 14) {
  const pts = [], n = path.length - 1;
  for (let k = 0; k <= steps; k++) {                                // Catmull-Rom through the path
    const u = (k / steps) * n, i = min(n - 1, u | 0), t = u - i, P = (j) => path[clamp(j, 0, n)];
    const at = (d) => { const a = P(i - 1)[d], b = P(i)[d], c = P(i + 1)[d], e = P(i + 2)[d]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t * t * t); };
    const w = wave * sin((k / steps) * turns * PI * 2 + phase) * min(1, k / 3);
    pts.push([at(0) + w, at(1), at(2) + w * 0.35 * cos(phase)]);
  }
  const p = [], idx = [], mid = [];
  for (let k = 0; k <= steps; k++) {
    const a = pts[max(0, k - 1)], b = pts[min(steps, k + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let ux = -tz, uy = 0, uz = tx; if (hypot(ux, uz) < 0.2) { ux = 1; uz = 0; } const ul = hypot(ux, uy, uz); ux /= ul; uz /= ul;
    const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, q = k / steps, r = (r0 + (r1 - r0) * q) * (k === 0 || k === steps ? 0.45 : 1);
    for (let s = 0; s < sides; s++) { const an = (s / sides) * PI * 2, c = cos(an) * r, d = sin(an) * r * flat; p.push(pts[k][0] + ux * c + vx * d, pts[k][1] + uy * c + vy * d, pts[k][2] + uz * c + vz * d); mid.push(pts[k]); }
  }
  for (let k = 0; k < steps; k++) for (let s = 0; s < sides; s++) { const a = k * sides + s, b = k * sides + (s + 1) % sides, c = a + sides, d = b + sides; idx.push(a, c, b, b, c, d); }
  return finish(p, idx, (k) => mid[k]);
}
/** soft shading painted into the colours: darker underneath, with a little grain like cloth, skin or hair */
function paint(pb, grain = 0.07) {
  for (let k = 0; k < pb.p.length; k += 3) {
    const k2 = (0.8 + 0.2 * clamp(pb.n[k + 1] * 0.8 + 0.75, 0, 1)) * (1 + grain * noise(pb.p[k], pb.p[k + 1], pb.p[k + 2]));
    pb.c[k] *= k2; pb.c[k + 1] *= k2; pb.c[k + 2] *= k2;
  }
  return pb;
}
const lower = (L) => ['robe', 'agbada', 'sheet', 'dress'].includes(L.top);

export function sculptKit(PB, shade) {
  const geo = (pb, g) => paint(pb, g).geometry();
  const add = (pb, col, g, x = 0, y = 0, z = 0) => pb.add(g, col, x, y, z, 1, 1, 1);

  function chest(L, O) {
    const pb = new PB(O.T), b = O.bulk, t = L.top, c = L.topC, d = shade(c, 0.68), a2 = L.top2;
    const folds = t === 'robe' || t === 'agbada' || t === 'sheet' || t === 'rags';
    const fem = lower(L) && (t === 'dress');
    add(pb, c, drape([[0.166 * b, 0.116 * b, -0.108], [0.155 * b, 0.105 * b, -0.04], [0.152 * b * (fem ? 0.9 : 1), 0.102 * b, 0.04], [0.184 * b, 0.122 * b, 0.17], [0.212 * b, 0.132 * b, 0.27], [0.232 * b, 0.118 * b, 0.35], [0.205 * b, 0.1 * b, 0.405], [0.11 * b, 0.075 * b, 0.438], [0.056, 0.056, 0.452]], folds ? 15 : 9, folds ? 0.045 : 0.012));
    pb.C(L.skin, 0, 0.44, 0, 0.05, 0.09);
    const front = (x, y, out = 0.006) => { const rx = (y > 0.3 ? 0.228 : y > 0.15 ? 0.195 : 0.165) * b, rz = (y > 0.3 ? 0.122 : y > 0.15 ? 0.128 : 0.108) * b; return -(rz * Math.sqrt(max(0.15, 1 - (x / rx) * (x / rx))) + out); };
    pb.T(shade(c, 0.82), 0, 0.438, -0.004, 0.068, 0.068, 0.04, 0.16, PI * 2, [PI / 2, 0, 0]);
    if (['shirt', 'uniform', 'coat', 'suit', 'vest', 'scrubs'].includes(t)) {
      if (t === 'suit' || t === 'coat') add(pb, a2, strand([[0, 0.43, front(0, 0.41)], [0, 0.3, front(0, 0.3, 0.003)], [0, 0.2, front(0, 0.2, 0.001)]], 0.045, 0.008, 0, 0, 0, 0.18));
      for (const s of [-1, 1]) add(pb, d, strand([[s * 0.04, 0.44, front(0.04, 0.4, 0.014)], [s * 0.085, 0.37, front(0.085, 0.36, 0.012)], [s * 0.012, 0.21, front(0.012, 0.21, 0.012)]], 0.022, 0.01, 0, 0, 0, 0.35));
      for (let k = 0; k < 4; k++) pb.E(shade(c, 0.45), 0, 0.17 - k * 0.062, front(0, 0.17 - k * 0.062, 0.008), 0.011, 0.011, 0.007);
    }
    if (t === 'uniform') { pb.E(a2, -0.085 * b, 0.3, front(0.085, 0.3, 0.012), 0.022, 0.026, 0.008); for (const s of [-1, 1]) pb.E(a2, s * 0.19 * b, 0.41, -0.01, 0.055, 0.018, 0.045); }
    if (t === 'jersey') { add(pb, a2, strand([[-0.05, 0.27, front(0.05, 0.27)], [0.035, 0.27, front(0.035, 0.27)], [-0.02, 0.12, front(0.02, 0.12)]], 0.016, 0.016, 0, 0, 0, 0.4)); for (const s of [-1, 1]) add(pb, a2, strand([[s * 0.1, 0.43, -0.05], [s * 0.19, 0.39, -0.06]], 0.012, 0.012)); }
    if (t === 'overalls' || t === 'apron') { add(pb, a2, drape([[0.165 * b, 0.115 * b, -0.076], [0.168 * b, 0.114 * b, 0.1]], 8, 0.01)); for (const s of [-1, 1]) add(pb, a2, strand([[s * 0.09, 0.1, front(0.09, 0.1, 0.012)], [s * 0.11, 0.3, front(0.11, 0.3, 0.012)], [s * 0.11, 0.43, -0.02]], 0.02, 0.018, 0, 0, 0, 0.3)); }
    if (t === 'hoodie') { pb.T(shade(c, 0.9), 0, 0.42, 0.01, 0.11, 0.11, 0.09, 0.3, PI * 2, [PI / 2.3, 0, 0]); for (const s of [-1, 1]) add(pb, a2, strand([[s * 0.03, 0.4, front(0.03, 0.4, 0.02)], [s * 0.04, 0.26, front(0.04, 0.26, 0.018)]], 0.006, 0.008)); }
    if (t === 'armor') { add(pb, a2, drape([[0.19 * b, 0.13 * b, 0.02], [0.228 * b, 0.146 * b, 0.27], [0.2 * b, 0.12 * b, 0.39]])); for (let k = 0; k < 7; k++) pb.E(shade(a2, 1.25), (k - 3) * 0.052 * b, 0.05, front((k - 3) * 0.052, 0.05, 0.028), 0.012, 0.012, 0.01); }
    const elder = L.extra.includes('beads'), sash = L.extra.includes('sash');
    if (sash) add(pb, L.sashC || '#a82f1c', strand([[-0.19 * b, 0.4, -0.03], [-0.13 * b, 0.31, front(0.13, 0.31, 0.014)], [0, 0.17, front(0, 0.17, 0.016)], [0.13 * b, 0.0, front(0.13, 0.05, 0.02)], [0.17 * b, -0.07, -0.02]], 0.05, 0.042, 0, 0, 0, 0.32, 8, 18));
    if (elder) for (let loop = 0; loop < 2; loop++) { const drop = 0.17 - loop * 0.07; for (let k = 0; k <= 26; k++) { const u = k / 26 * 2 - 1, y = 0.425 - drop * (1 - u * u) - loop * 0.008, x = u * (0.085 - loop * 0.014) * (1.25); pb.E((k + loop) % 3 === 0 ? '#efe6d2' : '#b23a22', x, y, front(x, y, 0.034 - loop * 0.008), 0.0135, 0.0135, 0.0135); } }
    if (t === 'robe' || t === 'agbada') add(pb, a2 || d, strand([[-0.07, 0.43, front(0.07, 0.4, 0.008)], [0, 0.3, front(0, 0.3, 0.008)], [0.07, 0.43, front(0.07, 0.4, 0.008)]], 0.014, 0.014, 0, 0, 0, 0.4));
    if (L.extra.includes('tie') || L.extra.includes('necktie')) add(pb, '#c0392b', strand([[0, 0.42, front(0, 0.4, 0.016)], [0, 0.27, front(0, 0.27, 0.016)], [0, 0.13, front(0, 0.13, 0.016)]], 0.014, 0.03, 0, 0, 0, 0.3));
    if (L.extra.includes('bowtie')) for (const s of [-1, 1]) pb.K('#1b1b1f', s * 0.032, 0.412, front(0.02, 0.4, 0.018), 0.025, 0.055, 0.012, [0, 0, s * PI / 2]);
    if (L.extra.includes('medal')) { pb.E('#ffd23f', 0.08, 0.26, front(0.08, 0.26, 0.012), 0.03, 0.03, 0.01); }
    return geo(pb, folds ? 0.1 : 0.06);
  }

  function hips(L, O) {
    const pb = new PB(O.T), b = O.bulk, t = L.top, bt = L.bottom, pc = L.botC;
    const long = lower(L) || bt === 'wrapper' || bt === 'skirt';
    if (long) {
      const col = lower(L) ? L.topC : pc, hem = bt === 'wrapper' || t === 'robe' || t === 'agbada' || t === 'sheet' ? -0.66 : -0.43;
      add(pb, col, drape([[0.14 * b, 0.092 * b, 0.13], [0.166 * b, 0.114 * b, 0.02], [0.19 * b, 0.135 * b, -0.1], [0.205 * b, 0.15 * b, hem * 0.55], [(hem < -0.5 ? 0.225 : 0.25) * b, (hem < -0.5 ? 0.172 : 0.19) * b, hem]], 16, 0.075, 48));
      add(pb, L.top2 || shade(col, 0.7), drape([[(hem < -0.5 ? 0.232 : 0.257) * b, (hem < -0.5 ? 0.179 : 0.197) * b, hem + 0.035], [(hem < -0.5 ? 0.235 : 0.26) * b, (hem < -0.5 ? 0.182 : 0.2) * b, hem + 0.01]], 16, 0.075, 48));
    } else add(pb, pc, drape([[0.138 * b, 0.09 * b, 0.13], [0.16 * b, 0.11 * b, 0.02], [0.175 * b, 0.12 * b, -0.04], [0.14 * b, 0.1 * b, -0.1], [0.03, 0.03, -0.125]], 0, 0));
    const belt = L.extra.includes('sash') ? L.sashC || '#a82f1c' : shade(long && lower(L) ? L.topC : pc, 0.45);
    add(pb, belt, drape([[0.178 * b, 0.128 * b, 0.095], [0.196 * b, 0.144 * b, 0.02], [0.188 * b, 0.138 * b, -0.05]], 7, L.extra.includes('sash') ? 0.04 : 0));
    if (L.extra.includes('sash')) add(pb, belt, strand([[-0.06, 0.0, -0.13 * b], [-0.07, -0.18, -0.18 * b], [-0.055, -0.36, -0.185 * b], [-0.07, -0.47, -0.19 * b]], 0.042, 0.03, 0.01, 1.5, 0, 0.3));
    else pb.E('#d8b04a', 0, 0.02, -0.146 * b, 0.022, 0.018, 0.008);
    if (L.tail) { const tc = L.tailC || L.skin; add(pb, tc, strand([[0, 0, 0.11], [0, -0.04, 0.22], [0, 0.08, 0.3], [0, 0.2, 0.27]], 0.035, 0.022)); }
    return geo(pb, 0.09);
  }

  function arm(L, O, side) {
    const b = O.bulk, t = L.top, ua = new PB(O.T), fa = new PB(O.T);
    const long = ['spacesuit', 'shirt', 'suit', 'uniform', 'coat', 'hoodie', 'armor', 'robe', 'agbada', 'rags', 'wraps', 'sheet', 'apron', 'vest'].includes(t) && !L.shortSleeve;
    const c = L.topC, skin = L.skin, wide = t === 'agbada' ? 2.1 : t === 'robe' || t === 'sheet' ? 1.25 : 1;
    ua.E(c, 0, -0.005, 0, 0.079 * b, 0.07, 0.076 * b);
    if (long) add(ua, c, drape([[0.074 * b, 0.072 * b, 0.0], [0.066 * b, 0.064 * b, -0.1], [0.056 * b * wide, 0.056 * b * wide, -0.23], [0.052 * b * wide, 0.052 * b * wide, -0.31]], 7, 0.055, 24));
    else {
      add(ua, c, drape([[0.074 * b, 0.072 * b, 0.0], [0.068 * b, 0.066 * b, -0.09], [0.066 * b, 0.064 * b, -0.14]], 6, 0.03, 24));
      add(ua, skin, drape([[0.05 * b, 0.05 * b, -0.11], [0.052 * b, 0.052 * b, -0.18], [0.042 * b, 0.042 * b, -0.305]], 0, 0, 20));
      ua.T(shade(c, 0.75), 0, -0.14, 0, 0.064 * b, 0.064 * b, 0.05, 0.14, PI * 2, [PI / 2, 0, 0]);
    }
    const fc = long ? c : skin;
    fa.E(fc, 0, 0, 0, 0.048 * b, 0.048, 0.048 * b);
    add(fa, fc, drape([[0.048 * b, 0.048 * b, 0.01], [0.052 * b * (long ? wide : 1), 0.052 * b * (long ? wide : 1), -0.07], [0.042 * b * (long ? wide : 1), 0.042 * b * (long ? wide : 1), -0.2], [(long && wide > 1 ? 0.06 : 0.031) * b, (long && wide > 1 ? 0.06 : 0.031) * b, -0.265]], long ? 7 : 0, long ? 0.05 : 0, 24));
    add(fa, L.skin, drape([[0.03, 0.028, -0.24], [0.028, 0.024, -0.29]], 0, 0, 16));
    if (long || L.extra.includes('beads')) fa.T(L.extra.includes('beads') ? '#e0a52c' : shade(c, 0.7), 0, -0.248, 0, 0.038 * b, 0.038 * b, 0.05, 0.3, PI * 2, [PI / 2, 0, 0]);
    if (L.extra.includes('watch')) fa.B('#1d1f22', 0, -0.245, 0, 0.066, 0.026, 0.066);
    return [geo(ua, 0.08), geo(fa, 0.08), geo(new PB(O.T).E(L.glove || skin, 0, -0.05, 0, 0.04, 0.06, 0.04))];
  }

  function leg(L, O, side) {
    const b = O.bulk, th = new PB(O.T), sh = new PB(O.T), ft = new PB(O.T);
    const bt = L.bottom, pc = L.botC, sk = L.skin, bare = bt === 'skirt' || bt === 'wrapper' || (L.top === 'robe' && bt !== 'pants') || L.top === 'dress', shorts = bt === 'shorts';
    th.E(bare ? sk : pc, 0, 0, 0, 0.09 * b, 0.09, 0.09 * b);
    add(th, bare || shorts ? sk : pc, drape([[0.092 * b, 0.092 * b, 0.0], [0.082 * b, 0.082 * b, -0.16], [0.062 * b, 0.062 * b, -0.4], [0.06 * b, 0.06 * b, -0.47]], bare || shorts ? 0 : 6, bare || shorts ? 0 : 0.035, 22));
    if (shorts) add(th, pc, drape([[0.1 * b, 0.1 * b, 0.02], [0.088 * b, 0.088 * b, -0.25]], 6, 0.03, 22));
    add(sh, bare || shorts ? sk : pc, drape([[0.062 * b, 0.062 * b, 0.01], [0.064 * b, 0.068 * b, -0.1], [0.046 * b, 0.046 * b, -0.35], [(bare || shorts ? 0.036 : 0.056) * b, (bare || shorts ? 0.036 : 0.056) * b, -0.44]], bare || shorts ? 0 : 5, bare || shorts ? 0 : 0.045, 22));
    if (L.socks) add(sh, L.socks, drape([[0.05 * b, 0.05 * b, -0.27], [0.045 * b, 0.045 * b, -0.43]], 0, 0, 20));
    const sc = L.shoeC, sandal = (L.top === 'robe' || L.top === 'agbada' || L.top === 'sheet') && !L.boots;
    if (L.boots) add(sh, sc, drape([[0.064 * b, 0.066 * b, -0.25], [0.058 * b, 0.06 * b, -0.44]], 0, 0, 20));
    if (sandal) { ft.E(sk, 0, -0.045, -0.04, 0.048 * b, 0.038, 0.11); for (let k = 0; k < 4; k++) ft.E(sk, (k - 1.5) * 0.024, -0.056, -0.146, 0.012, 0.012, 0.018); ft.E('#4a2b16', 0, -0.074, -0.05, 0.062 * b, 0.016, 0.138); for (const z of [-0.09, -0.02]) ft.T('#5c371d', 0, -0.052, z, 0.048 * b, 0.034, 0.05, 0.2, PI); }
    else { ft.E(sc, 0, -0.04, -0.035, 0.064 * b, 0.056, 0.115); ft.E(sc, 0, -0.052, -0.11, 0.06 * b, 0.04, 0.065); ft.E(L.sole || shade(sc, 0.5), 0, -0.078, -0.055, 0.069 * b, 0.018, 0.142); for (let k = 0; k < 3; k++) ft.E(shade(sc, 1.8), 0, 0.01 - k * 0.012, -0.06 - k * 0.028, 0.026, 0.005, 0.006); }
    return [geo(th, 0.08), geo(sh, 0.08), geo(ft, 0.06)];
  }

  /* ----- head: hair and beard as locks ----- */
  const scalp = (th, ph, out = 1) => [0.104 * out * sin(th) * cos(ph), 0.014 + 0.124 * out * cos(th), 0.006 + 0.112 * out * sin(th) * sin(ph)];
  const hairline = (ph) => { const front = max(0, -sin(ph)), back = max(0, sin(ph)); return 1.5 - 0.68 * front * front + 0.5 * back; };
  function locks(pb, L, count, len, r, wave, out = 1.04) {
    for (let k = 0; k < count; k++) {
      const ph = (k / count) * PI * 2 + 0.07 * sin(k * 7), sw = 0.08 * sin(k * 3.1) + 0.14, end = min(hairline(ph), hairline(ph + sw * 1.1)) * len;
      add(pb, shade(L.hairC, 0.88 + 0.3 * ((k * 5) % 7) / 7), strand([scalp(0.12, ph, out), scalp(end * 0.4, ph + sw * 0.6, out + 0.07), scalp(end * 0.75, ph + sw, out + 0.06), scalp(end, ph + sw * 1.1, out)], r, r * 0.45, wave, 2, k, 0.75, 6, 12));
    }
  }
  function hairBack(pb, L) {
    const h = L.hair, hc = L.hairC;
    const fall = (n, to, r, wave, spread = 1) => { for (let k = 0; k < n; k++) { const ph = PI / 2 + ((k / (n - 1)) - 0.5) * PI * 1.25, a = scalp(1.0, ph, 1.04), b = scalp(1.75, ph, 1.12); add(pb, shade(hc, 0.85 + 0.3 * (k % 4) / 4), strand([a, b, [b[0] * spread, (b[1] + to) / 2, b[2] + 0.012], [b[0] * spread * 0.9, to - 0.012 * (k % 3), b[2] - 0.004]], r, r * 0.45, wave, 2, k, 0.7, 6, 14)); } };
    if (h === 'long') fall(19, -0.25, 0.019, 0.011);
    if (h === 'bob') fall(17, -0.085, 0.022, 0.006, 1.08);
    if (h === 'locs') fall(17, -0.2, 0.014, 0.003, 1.1);
    if (h === 'braids') for (const s of [-1, 1]) { for (let k = 0; k < 9; k++) pb.E(shade(hc, k % 2 ? 1.2 : 0.95), s * (0.096 + 0.004 * k), -0.02 - k * 0.027, 0.04 - k * 0.002, 0.027 - k * 0.0012, 0.022, 0.027 - k * 0.0012); pb.E(L.hat2 || '#e5484d', s * 0.13, -0.26, 0.022, 0.018, 0.012, 0.018); }
    if (h === 'pony') { pb.E(L.hat2 || '#e5484d', 0, 0.08, 0.125, 0.03, 0.022, 0.022); for (let k = 0; k < 7; k++) add(pb, shade(hc, 0.9 + (k % 3) * 0.1), strand([[0, 0.085, 0.12], [(k - 3) * 0.012, 0.04, 0.19], [(k - 3) * 0.016, -0.08, 0.18], [(k - 3) * 0.01, -0.17, 0.15]], 0.018, 0.005, 0.01, 1.5, k)); }
    if (h === 'bun') { pb.E(hc, 0, 0.145, 0.055, 0.052, 0.048, 0.052); for (let k = 0; k < 3; k++) pb.T(shade(hc, 1.25), 0, 0.145, 0.055, 0.053, 0.05, 0.05, 0.14, PI * 2, [k * 1.1, k * 0.7, 0]); }
  }
  function hairFront(pb, L) {
    const h = L.hair, hc = L.hairC;
    if (h === 'none' || h === 'bald') return;
    if (h !== 'afro' && h !== 'mohawk') pb.S(shade(hc, 0.9), 0, 0.014, 0.008, 0.111, 0.134, 0.119, h === 'buzz' ? 1.4 : 1.62, [0.38, 0, 0]);
    if (h === 'short' || h === 'side') { locks(pb, L, 34, 0.96, 0.019, 0.004, 1.07); for (let k = 0; k < 7; k++) add(pb, shade(hc, 0.95 + (k % 3) * 0.12), strand([[-0.055 + k * 0.018, 0.128, -0.035], [-0.05 + k * 0.019 + (h === 'side' ? 0.03 : 0.012), 0.122, -0.092], [-0.045 + k * 0.019 + (h === 'side' ? 0.045 : 0.02), 0.09, -0.108]], 0.016, 0.005)); }
    if (['long', 'bob', 'pony', 'bun', 'braids'].includes(h)) locks(pb, L, 34, 1.0, 0.018, 0.006);
    if (['long', 'bob', 'pony', 'bun', 'braids', 'locs', 'curly'].includes(h)) for (let k = 0; k < 9; k++) add(pb, shade(hc, 0.92 + (k % 3) * 0.12), strand([[-0.05 + k * 0.006, 0.142, -0.04], [-0.02 + k * 0.012, 0.128, -0.098], [0.02 + k * 0.011, 0.098 - k * 0.003, -0.11], [0.07 + k * 0.004, 0.062 - k * 0.005, -0.086]], 0.015, 0.006, 0.002, 1.5, k, 0.7));
    if (h === 'locs') locks(pb, L, 22, 1.05, 0.015, 0.002, 1.06);
    if (h === 'curly') for (let k = 0; k < 90; k++) { const th = 0.05 + 1.25 * ((k * 0.618) % 1), ph = k * 2.399, q = scalp(min(th * 1.2, hairline(ph)), ph, 1.08); pb.T(shade(hc, 0.85 + 0.35 * ((k * 3) % 5) / 5), q[0], q[1], q[2], 0.019, 0.019, 0.019, 0.42, PI * 1.7, [k, k * 2, k * 3]); }
    if (h === 'afro') for (let k = 0; k < 150; k++) { const th = 2.0 * Math.sqrt((k + 0.5) / 150), ph = k * 2.399, lim = hairline(ph) * 1.06; if (th > lim) continue; const q = scalp(th, ph, 1.3); pb.E(shade(hc, 0.85 + 0.35 * ((k * 3) % 5) / 5), q[0], q[1] + 0.014, q[2] + 0.008, 0.038, 0.038, 0.038); }
    if (h === 'mohawk' || h === 'spiky') { pb.S(shade(hc, 0.75), 0, 0.014, 0.006, 0.104, 0.123, 0.112, 1.3, [0.4, 0, 0]); const n = h === 'mohawk' ? 12 : 30; for (let k = 0; k < n; k++) { const ph = h === 'mohawk' ? PI / 2 : k * 2.399, th = h === 'mohawk' ? 0 : 0.15 + 0.8 * ((k * 0.618) % 1); const z = h === 'mohawk' ? -0.085 + k * 0.017 : 0; const q = h === 'mohawk' ? [0, 0.128 - abs(k - 5) * 0.004, z] : scalp(th, ph, 1); add(pb, shade(hc, 0.9 + (k % 3) * 0.14), strand([q, [q[0] * 1.25, q[1] + 0.045, q[2] * 1.2 - 0.008], [q[0] * 1.4, q[1] + (h === 'mohawk' ? 0.085 : 0.062), q[2] * 1.3 - 0.03]], 0.017, 0.002)); } }
  }
  function moustache(pb, col, big) {
    for (const s of [-1, 1]) for (let k = 0; k < (big ? 3 : 2); k++) add(pb, shade(col, 0.92 + k * 0.1), strand([[s * 0.006, -0.055 - k * 0.003, -0.118], [s * 0.032, -0.058 - k * 0.004, -0.116], [s * 0.056, -0.072 - k * 0.006, -0.102], [s * (0.066 + k * 0.006), -0.098 - (big ? 0.022 : 0), -0.088]], big ? 0.011 : 0.008, 0.003, 0.002, 1.5, k));
  }
  function beardLocks(pb, col, len, white = 0) {
    const n = 15;
    for (let row = 0; row < 3; row++) for (let k = 0; k < n; k++) {
      const u = k / (n - 1) * 2 - 1, au = abs(u), y0 = -0.096 - row * 0.012 + 0.09 * au * au * au - (au < 0.5 && row === 0 ? 0.002 : 0), x0 = u * 0.092, z0 = -0.104 + 0.085 * au * au + row * 0.01;
      const drop = len * (1 - au * au * 0.75) * (1 - row * 0.12);
      add(pb, shade(col, 0.9 + 0.2 * ((k + row * 2) % 5) / 5), strand([[x0, y0, z0 + 0.012], [x0 * 1.05, y0 - drop * 0.3, z0 - 0.022 - (au < 0.6 ? len * 0.14 : 0)], [x0 * 0.82, y0 - drop * 0.68, z0 - 0.026 - len * 0.12], [x0 * 0.55, y0 - drop, z0 - 0.012 - len * 0.08]], 0.0135, 0.004, len > 0.08 ? 0.007 : 0.003, len > 0.12 ? 2.5 : 1.5, k * 1.3 + row, 0.75, 6, 12));
    }
    pb.E(shade(col, 0.88), 0, -0.118, -0.062, 0.056, 0.036, 0.042);
  }
  function beardOf(pb, L) {
    const st = L.beard, col = shade(L.hairC, 0.98);
    if (st === 'stubble') { for (let k = 0; k < 130; k++) { const u = (k * 0.618) % 1 * 2 - 1, v = (k * 0.311) % 1; const x = u * 0.072, y = -0.092 - v * 0.038 + 0.04 * u * u; pb.E(shade(L.skin, 0.55), x, y, -0.1 + 0.06 * u * u + 0.03 * v, 0.0045, 0.0045, 0.003); } }
    if (st === 'full') { beardLocks(pb, col, 0.07); moustache(pb, col, false); }
    if (st === 'long') { beardLocks(pb, col, 0.23); moustache(pb, col, true); }
    if (st === 'goatee') { for (let k = -3; k <= 3; k++) add(pb, shade(col, 1 + (k % 2) * 0.1), strand([[k * 0.011, -0.1, -0.1], [k * 0.012, -0.128, -0.096], [k * 0.006, -0.158, -0.078]], 0.011, 0.003)); moustache(pb, col, false); }
    if (st === 'moustache') moustache(pb, col, true);
    if (L.extra.includes('bushybrows')) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) add(pb, shade(col, 0.95 + k * 0.08), strand([[s * 0.014, 0.079 + k * 0.004, surfZ(0.014, 0.08) - 0.008], [s * 0.05, 0.092 + k * 0.003, surfZ(0.05, 0.09) - 0.012], [s * 0.084, 0.078 + k * 0.001, surfZ(0.084, 0.078) - 0.006]], 0.0075, 0.0035, 0.0015, 2, k));
  }
  let surfZ = () => -0.1;

  /** nose, ears and lids, added on top of the skull */
  function features(pb, L, skin) {
    const sk = skin, d = shade(sk, 0.9), r = shade(sk, 0.94);
    const big = L.extra.includes('beads') ? 0.9 : 0.72;
    add(pb, sk, strand([[0, 0.03, surfZ(0, 0.03) + 0.006], [0, 0.0, surfZ(0, 0) - 0.004], [0, -0.032, -0.112]], 0.006, 0.011 * big));
    pb.E(sk, 0, -0.038, -0.108, 0.015 * big, 0.012 * big, 0.013 * big);
    for (const s of [-1, 1]) { pb.E(d, s * 0.014 * big, -0.042, -0.101, 0.01 * big, 0.009, 0.009); pb.E(r, s * 0.103, -0.004, 0.006, 0.017, 0.034, 0.024); pb.T(shade(sk, 0.78), s * 0.114, -0.002, 0.004, 0.012, 0.021, 0.012, 0.24, PI * 1.5, [0, PI / 2, 0]); }
    for (const s of [-1, 1]) {
      pb.E(shade(sk, 0.5), s * 0.008 * big, -0.047, -0.11, 0.0045, 0.003, 0.004);          // nostrils
      pb.E(shade(sk, 0.72), s * 0.11, -0.006, -0.001, 0.006, 0.014, 0.01);                 // inner ear
    }
  }
  /** colour and shape of the skull: brow ridge, warmer cheeks and nose, deeper eye sockets */
  function faceTone(g, warm) {
    for (let k = 0; k < g.p.length; k += 3) {
      const x = g.p[k], y = g.p[k + 1], z = g.p[k + 2]; if (z > -0.02) continue;
      const at = (px, py, r) => Math.exp(-(((abs(x) - px) ** 2 + (y - py) ** 2) / (r * r)));
      g.p[k + 2] -= 0.007 * at(0.045, 0.07, 0.032) + 0.004 * at(0.066, -0.026, 0.026) - 0.004 * at(0.05, 0.022, 0.022);
      const cheek = at(0.068, -0.032, 0.028), socket = at(0.05, 0.028, 0.026) + 0.45 * at(0.052, 0.002, 0.014);
      for (let j = 0; j < 3; j++) g.c[k + j] *= (1 + 0.035 * noise(x, y, z)) * (1 - 0.14 * socket) * (1 + cheek * [0.2, -0.1, -0.06][j] * warm);
    }
    return g;
  }
  return { chest, hips, arm, leg, hairBack, hairFront, beardOf, features, faceTone, beardLocks, moustache, paint, setSurf: (f) => { surfZ = f; } };
}
