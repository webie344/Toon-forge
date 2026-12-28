/* Toonforge 3D backgrounds: real geometry seen through a perspective camera (depth, shadows, haze).
   One world unit = one screen pixel at the depth where the actors stand (z = 0, ground at y = 0). */
import { PB, prim } from './puppet3d.js';
import { robloxHouse } from './scenery.js';
import { WORLD_NAMES, WORLD_SKIES, INDOOR_WORLDS, buildWorld } from './worlds.js';

export const SET_NAMES = ['farm', 'city', 'market', 'forest', 'desert', 'snow', 'pitch', 'arena', 'classroom', 'office', 'kitchen', 'studio', ...WORLD_NAMES];
export const SKIES = {
  farm: ['#1668d6', '#bfe6ff'], city: ['#2f7fe0', '#cdeaff'], market: ['#1f74dc', '#d8efff'], forest: ['#3a8fd0', '#d9f2e4'], desert: ['#2f86d8', '#ffe2b0'],
  snow: ['#6b9fd8', '#eef6ff'], pitch: ['#1668d6', '#c4e8ff'], arena: ['#1b1440', '#7a4a9a'], ...WORLD_SKIES,
};

/* a cheap 24-corner block: sets are made of thousands of pieces */
const CUBE = (() => {
  const p = [], n = [], i = [];
  for (const [nn, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
    const b = p.length / 3;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { for (let k = 0; k < 3; k++) p.push((nn[k] + u[k] * a + v[k] * c) / 2); n.push(...nn); }
    i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return { p, n, i };
})();
/** the same block with softly rounded edges, for the detailed look */
const SOFTCUBE = (() => {
  const p = [], n = [], i = [], r = 0.09, K = [-0.5, -0.5 + r, 0.5 - r, 0.5], lo = -0.5 + r, hi = 0.5 - r;
  for (const [nn, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
    const b = p.length / 3;
    for (let a = 0; a < 4; a++) for (let c = 0; c < 4; c++) {
      const q = [0, 1, 2].map((k) => nn[k] * 0.5 + u[k] * K[a] + v[k] * K[c]), inn = q.map((x) => Math.min(hi, Math.max(lo, x))), d = q.map((x, k) => x - inn[k]), l = Math.hypot(...d) || 1;
      p.push(...inn.map((x, k) => x + (d[k] / l) * r)); n.push(...d.map((x) => x / l));
    }
    for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { const i0 = b + a * 4 + c, i1 = i0 + 1, i2 = i0 + 4, i3 = i2 + 1; i.push(i0, i2, i1, i1, i2, i3); }
  }
  return { p, n, i };
})();
/* smooth dome / hill, radius 1, base at y = 0 */
const DOME = (() => {
  const p = [], n = [], i = [], A = 28, B = 9;
  for (let b = 0; b <= B; b++) for (let a = 0; a <= A; a++) {
    const t = (b / B) * Math.PI / 2, u = (a / A) * Math.PI * 2, x = Math.cos(t) * Math.cos(u), y = Math.sin(t), z = Math.cos(t) * Math.sin(u);
    p.push(x, y, z); n.push(x, y, z);
  }
  for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { const k = b * (A + 1) + a, m = k + A + 1; i.push(k, m, k + 1, k + 1, m, m + 1); }
  return { p, n, i };
})();

export function buildSet(name, W, D) {
  const anims = [];
  const anim = (update, o = {}) => { const g = new PB(null); g.soft = globalThis.__TF_DETAILED !== false; anims.push({ pb: g, update, casts: !!o.casts, glow: !!o.glow, opacity: o.opacity }); return g; };
  const pb = new PB(null), flat = new PB(null); pb.soft = globalThis.__TF_DETAILED !== false;           // pb casts shadows, flat (ground, clouds) does not
  let seed = [...name].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 233280;
  const R = (a = 0, b = 1) => { seed = (seed * 9301 + 49297) % 233280; return a + (seed / 233280) * (b - a); };
  const pick = (a) => a[Math.floor(R(0, a.length - 0.001))];
  const half = (z) => (W / 2) * (D - z) / D, X = (f, z) => f * half(z);
  const box = (col, x, y, z, sx, sy, sz, rot, t = pb) => t.add(globalThis.__TF_DETAILED !== false && !globalThis.__TF_LOW ? SOFTCUBE : CUBE, col, x, y, z, sx, sy, sz, rot);
  const ball = (col, x, y, z, r, ry = r, t = pb) => t.add(prim('s'), col, x, y, z, r, ry, r);
  const dome = (col, x, z, r, h, t = pb) => t.add(DOME, col, x, 0, z, r, h, r);
  const cyl = (col, x, y, z, r, h, t = pb) => t.add(prim('y'), col, x, y, z, r, h, r);
  const cone = (col, x, y, z, r, h, t = pb) => t.add(prim('k'), col, x, y, z, r, h, r);
  const ground = (col, z0 = -5200, z1 = D * 0.8) => box(col, 0, -30, (z0 + z1) / 2, 14000, 60, z1 - z0, null, flat);
  const flecks = (cols, count, w, t, h, z0 = -900, z1 = D * 0.45) => { for (let k = 0; k < count * 0.55; k++) { const z = R(z0, z1); box(pick(cols), X(R(-1.3, 1.3), z), h / 2 + 0.5, z, R(w * 0.5, w * 1.5), h, t, [0, R(0, 3.14), 0], flat); } };
  const cloud = (x, y, z, s) => { for (let k = 0; k < 6; k++) ball('#ffffff', x + (k - 2.5) * s * 0.7, y + R(-0.2, 0.5) * s, z + R(-1, 1) * s * 0.3, s * R(0.6, 1.1), s * R(0.45, 0.75), flat); };
  const tree = (x, z, s) => { cyl('#7a4a26', x, 55 * s, z, 22 * s, 110 * s); for (const [dx, dy, r] of [[0, 170, 85], [-55, 130, 62], [55, 135, 60], [0, 230, 55]]) ball(pick(['#3fae3f', '#57c246', '#2f9a3c']), x + dx * s, dy * s, z + R(-20, 20), r * s); };
  const pine = (x, z, s, snow) => { cyl('#6b4022', x, 35 * s, z, 16 * s, 70 * s); for (let k = 0; k < 3; k++) { cone(snow && k === 2 ? '#ffffff' : ['#1f6b3a', '#27804a', '#2f9457'][k], x, (110 + k * 75) * s, z, (100 - k * 22) * s, 130 * s); } };
  const bush = (x, z, s) => { for (const dx of [-30, 0, 30]) ball(pick(['#47b23f', '#36993a']), x + dx * s, 20 * s, z, 34 * s, 30 * s); };
  const house = (x, z, w, h, wall, roof, turn = 0) => robloxHouse(box, { x, z, w, h, wall, roof, turn: turn || (x < 0 ? 0.32 : -0.32), porch: w >= 300 });
  const fence = (z, col = '#f4efe2') => { for (let x = -half(z) * 1.3; x < half(z) * 1.3; x += 70) box(col, x, 45, z, 16, 90, 14); for (const y of [30, 66]) box(col, 0, y, z, half(z) * 2.6, 14, 8); };
  const hills = (cols, z, h) => { for (let k = -2; k <= 2; k++) dome(cols[(k + 2) % cols.length], X(k * 0.75 + R(-0.2, 0.2), z), z + R(-200, 200), R(800, 1200), R(h * 0.6, h), flat); };
  const outdoors = !['classroom', 'office', 'kitchen', 'studio', ...INDOOR_WORLDS].includes(name);
  if (outdoors && name !== 'arena') for (let k = 0; k < 6; k++) cloud(X(R(-1.2, 1.2), -2600), R(750, 1700), -2600 - R(0, 600), R(70, 130));

  if (WORLD_NAMES.includes(name)) buildWorld(name, { box, ball, dome, cyl, cone, ground, flecks, cloud, tree, pine, house, hills, fence, R, pick, X, half, D, W, pb, flat, anim });
  else if (name === 'farm') {
    ground('#6cbc3c'); box('#e3bd62', 0, -28, 0, 1500, 60, 1500, null, flat);
    hills(['#57a83a', '#74bd45'], -3800, 520);
    dome('#e8b53c', X(0.35, -1900), -1900, 620, 820);                                  // the great haystack
    for (let k = 0; k < 700; k++) { const u = R(0.15, 2.99), t = R(0.02, 1.4), r = 622; box(pick(['#f7d469', '#d99a28', '#ffe08a']), X(0.35, -1900) + r * Math.cos(t) * Math.cos(u), 822 * Math.sin(t), -1900 + r * Math.cos(t) * Math.sin(u), R(30, 80), 6, 6, [0, R(0, 3), R(-0.9, 0.9)]); }
    house(X(-0.85, -900), -900, 380, 300, '#d6402f', '#8d2a22', 0.45); house(X(0.95, -650), -650, 260, 200, '#f4e3bd', '#c1583a', -0.45);
    fence(-430); tree(X(-1.05, -500), -500, 1.1); tree(X(1.2, -1100), -1100, 1.4);
    for (let k = 0; k < 5; k++) { const z = R(-340, -150); box('#e8bb45', X(pick([-1, 1]) * R(0.65, 1), z), 40, z, 130, 80, 90, [0, R(-0.6, 0.6), 0]); }
    flecks(['#f9d873', '#c98f22', '#ffe9a0'], 1100, 34, 4, 3);
  } else if (name === 'city') {
    ground('#9aa0ab'); box('#4a4f5c', 0, -28, -620, 14000, 60, 360, null, flat);
    for (let x = -3000; x < 3000; x += 150) box('#ffd84d', x, 3, -620, 80, 3, 12, null, flat);
    box('#d5d8de', 0, 4, -410, 14000, 14, 60);
    for (const [z, hh, step] of [[-1050, 620, 340], [-1900, 1000, 420]]) for (let x = -half(z) * 1.4; x < half(z) * 1.4; x += step) {
      const h = R(hh * 0.5, hh), w = step * 0.82, col = pick(['#e8735a', '#f2c14e', '#6fb3d2', '#b08bd9', '#e9e1d2', '#7fc08a']);
      box(col, x, h / 2, z, w, h, 220); box('#ffffff', x, h + 12, z, w + 24, 24, 244);
      for (let y = 110; y < h - 50; y += 100) for (let dx = -w * 0.3; dx <= w * 0.31; dx += w * 0.3) { box('#ffffff', x + dx, y, z + 112, w * 0.2, 64, 6); box(R() > 0.2 ? '#4d7fb8' : '#ffe79a', x + dx, y, z + 116, w * 0.16, 52, 6); }
      box(pick(['#d6402f', '#2f6fd1', '#2fa25b']), x, 62, z + 130, w * 0.7, 16, 60);
    }
    for (const f of [-0.95, 0.95]) { cyl('#3b404c', X(f, -400), 170, -400, 9, 340); ball('#fff2a8', X(f, -400), 350, -400, 30); }
    tree(X(-0.7, -430), -430, 0.6); tree(X(0.72, -430), -430, 0.6); flecks(['#b7bcc6', '#848a96'], 250, 40, 24, 2, -380);
  } else if (name === 'market') {
    ground('#c9b79a');
    for (let gx = -12; gx < 12; gx++) for (let gz = -9; gz < 6; gz++) box(pick(['#d8c8ab', '#bda988', '#cdbb9c']), gx * 130 + (gz & 1) * 65, 0, gz * 90, 122, 4, 82, null, flat);
    for (const [f, z, col] of [[-0.8, -520, '#e5484d'], [0.8, -520, '#2f8fe0'], [-0.15, -900, '#f2b134']]) {
      const x = X(f, z); box('#9a6434', x, 55, z, 300, 110, 110);
      for (const s of [-1, 1]) box('#7a4a26', x + s * 145, 150, z + 50, 16, 300, 16);
      for (let k = -3; k <= 3; k++) box(k & 1 ? '#ffffff' : col, x + k * 48, 312, z + 20, 48, 20, 190, [0.28, 0, 0]);
      for (let k = 0; k < 24; k++) ball(pick(['#ff7a2f', '#e5484d', '#7ac943', '#ffd23f']), x + R(-130, 130), 122 + R(0, 18), z + R(-30, 45), 19);
    }
    for (let x = -half(-1300) * 1.3; x < half(-1300) * 1.3; x += 330) house(x, -1350, 290, R(240, 360), pick(['#f4e3bd', '#e8a087', '#a9cbe8']), pick(['#b9483a', '#4a6fa8']));
    for (let x = -half(-650); x < half(-650); x += 55) box(pick(['#e5484d', '#ffd23f', '#2fa25b', '#2f8fe0']), x, 470 - Math.cos(x / 260) * 30, -650, 26, 34, 4, [0, 0, 0.78]);
  } else if (name === 'forest') {
    ground('#4f9a3a'); hills(['#2f7d3f', '#3c8f45'], -3600, 700);
    for (let k = 0; k < 46; k++) { const z = R(-2300, -480), x = X(R(-1.3, 1.3), z), s = R(0.9, 1.7); if (R() > 0.5) pine(x, z, s); else tree(x, z, s); }
    tree(X(-1.08, -200), -200, 1.5); tree(X(1.1, -230), -230, 1.4);
    for (let k = 0; k < 14; k++) { const z = R(-420, -120); bush(X(pick([-1, 1]) * R(0.55, 1.2), z), z, R(0.6, 1.2)); }
    for (let k = 0; k < 60; k++) { const z = R(-400, D * 0.4); ball(pick(['#ffffff', '#ffd23f', '#ff7ab0']), X(R(-1.2, 1.2), z), 9, z, 7); }
    flecks(['#62b447', '#3f8430', '#7cc455'], 900, 8, 6, 22);
  } else if (name === 'desert') {
    ground('#e6b866'); hills(['#dca650', '#efc476'], -3400, 420);
    for (const [f, z, r] of [[-0.9, -1600, 620], [0.85, -2100, 800]]) dome('#e9bd6d', X(f, z), z, r, r * 0.3, flat);
    for (const [f, z, s] of [[-0.8, -520, 1], [0.9, -800, 1.3], [0.35, -1500, 1.2]]) { const x = X(f, z); cyl('#3f9a55', x, 130 * s, z, 34 * s, 260 * s); ball('#3f9a55', x, 260 * s, z, 34 * s); for (const d of [-1, 1]) { box('#3f9a55', x + d * 55 * s, 130 * s + d * 20, z, 80 * s, 36 * s, 36 * s); box('#3f9a55', x + d * 90 * s, 175 * s + d * 20, z, 34 * s, 110 * s, 36 * s); } }
    for (let k = 0; k < 20; k++) { const z = R(-700, D * 0.35); ball(pick(['#a9784a', '#8c6038']), X(R(-1.2, 1.2), z), 8, z, R(12, 30), R(8, 18)); }
    flecks(['#f4cc80', '#cf9a48'], 500, 26, 3, 2);
  } else if (name === 'snow') {
    ground('#eef4ff'); hills(['#dfe9fb', '#f7fbff'], -3200, 800);
    for (let k = 0; k < 26; k++) { const z = R(-2100, -520), x = X(R(-1.3, 1.3), z); pine(x, z, R(0.8, 1.5), true); }
    house(X(-0.75, -850), -850, 320, 230, '#a8593c', '#ffffff', 0.4); house(X(0.85, -1200), -1200, 340, 250, '#5b78a8', '#ffffff', -0.4);
    for (let k = 0; k < 16; k++) { const z = R(-500, -100); dome('#ffffff', X(pick([-1, 1]) * R(0.6, 1.2), z), z, R(50, 130), R(20, 55)); }
  } else if (name === 'pitch') {
    ground('#4cae3f');
    for (let k = -8; k < 8; k++) box(k & 1 ? '#55b946' : '#46a139', k * 190, -27, 0, 190, 60, 2400, null, flat);
    box('#ffffff', 0, 4, -500, 3000, 3, 10, null, flat);
    for (const s of [-1, 1]) box('#ffffff', s * 260, 150, -760, 16, 300, 16); box('#ffffff', 0, 300, -760, 536, 16, 16);
    for (let row = 0; row < 6; row++) { const z = -1150 - row * 110, y = 60 + row * 80; box('#aeb6c4', 0, y - 45, z, 6000, 50, 100); for (let x = -half(z) * 1.3; x < half(z) * 1.3; x += 62) { box(pick(['#e5484d', '#2f8fe0', '#ffd23f', '#ffffff', '#8a5cd6']), x + R(-10, 10), y, z, 36, 50, 28); ball(pick(['#f2c9a0', '#a56a42', '#6b4028']), x, y + 40, z, 17); } }
  } else if (name === 'arena') {
    ground('#d9a95c');
    for (let row = 0; row < 7; row++) { const z = -900 - row * 130, y = 70 + row * 95; box(row & 1 ? '#8a5a46' : '#9c6a52', 0, y - 60, z, 8000, 80, 120); for (let x = -half(z) * 1.3; x < half(z) * 1.3; x += 70) ball(pick(['#e5484d', '#2f8fe0', '#ffd23f', '#f2c9a0', '#8a5cd6']), x + R(-12, 12), y, z, 24, 30); }
    for (const f of [-0.9, 0.9]) { cyl('#e9dcc0', X(f, -650), 260, -650, 48, 520); ball('#ffb43a', X(f, -650), 560, -650, 46, 62); }
    flecks(['#e8bd73', '#b98a44'], 500, 26, 5, 3);
  } else {
    const wall = { classroom: '#f3e2b8', office: '#cfe0ee', kitchen: '#f6d9c2', studio: '#4a3f7a' }[name] || '#d8d0e8';
    const floor = { classroom: ['#b9854f', '#a8763f'], office: ['#8d97a8', '#7f8a9b'], kitchen: ['#f1ece2', '#c8553d'], studio: ['#3a3360', '#342d57'] }[name] || ['#999', '#888'];
    ground(floor[0]);
    for (let gx = -12; gx < 12; gx++) for (let gz = -6; gz < 7; gz++) if ((gx + gz) & 1) box(floor[1], gx * 130, 0, gz * 130, 130, 3, 130, null, flat);
    box(wall, 0, 900, -760, 7000, 1800, 40, null, flat); box('#ffffff', 0, 14, -735, 7000, 28, 14);
    const win = (x, y) => { box('#ffffff', x, y, -736, 250, 250, 12); box('#8fd3ff', x, y, -728, 222, 222, 10); box('#ffffff', x, y, -720, 12, 222, 8); box('#ffffff', x, y, -720, 222, 12, 8); };
    const table = (x, z, w, col) => { box(col, x, 120, z, w, 22, 130); for (const a of [-1, 1]) for (const b of [-1, 1]) box('#5b3a22', x + a * (w / 2 - 16), 55, z + b * 48, 16, 110, 16); };
    if (name === 'classroom') { box('#8a5a33', 0, 380, -732, 620, 320, 14); box('#1f5d45', 0, 380, -722, 580, 280, 10); for (let k = 0; k < 4; k++) box('#e8f2ea', R(-120, 120), 450 - k * 50, -714, R(120, 300), 7, 4); win(X(-0.95, -750), 420); win(X(0.95, -750), 420); for (const f of [-0.85, 0.85]) table(X(f, -380), -380, 210, '#c98f4f'); }
    else if (name === 'office') { win(-330, 420); win(330, 420); for (const f of [-0.75, 0.75]) { const x = X(f, -450); table(x, -450, 260, '#e9e4da'); box('#22262f', x, 215, -470, 130, 90, 14); box('#6fd0ff', x, 215, -461, 112, 72, 6); box('#3b404c', x, 145, -470, 18, 40, 14); } cyl('#b8643c', X(1.05, -600), 45, -600, 45, 90); ball('#3fae3f', X(1.05, -600), 150, -600, 75, 90); }
    else if (name === 'kitchen') { for (let x = -half(-660) * 1.2; x < half(-660) * 1.2; x += 180) { box('#4a9ab0', x, 80, -680, 170, 160, 110); box('#e9e4da', x, 168, -680, 182, 18, 122); ball('#ffd23f', x, 110, -620, 9); box('#4a9ab0', x, 480, -720, 170, 150, 60); ball('#ffd23f', x + 50, 440, -686, 9); } win(0, 310); table(X(0.8, -360), -360, 220, '#c98f4f'); }
    else { for (let k = -4; k <= 4; k++) box(k & 1 ? '#5a4d92' : '#6a5ba6', k * 150, 450, -730, 90, 900, 20); for (const f of [-0.85, 0.85]) { cyl('#22262f', X(f, -500), 220, -500, 9, 440); ball('#fff6c4', X(f, -500), 450, -500, 42); } }
  }
  return { cast: pb, flat, anims };
}
