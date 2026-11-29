/* Toonforge icon library: flat, colourful vector icons drawn on a 100x100 grid. */
const { PI, cos, sin } = Math;
const INK = '#2c3347';

function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
const fin = (c, fill, stroke, lw = 4) => {
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
};
const circ = (c, x, y, r, fill, stroke, lw) => { c.beginPath(); c.arc(x, y, r, 0, PI * 2); fin(c, fill, stroke, lw); };
const rect = (c, x, y, w, h, r, fill, stroke, lw) => { rr(c, x, y, w, h, r); fin(c, fill, stroke, lw); };
const poly = (c, pts, fill, stroke, lw) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); fin(c, fill, stroke, lw); };
const line = (c, pts, w, col) => {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
};
const ell = (c, x, y, rx, ry, rot, fill, stroke, lw) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, PI * 2); fin(c, fill, stroke, lw); };
const txt = (c, s, x, y, size, col) => { c.fillStyle = col; c.font = `800 ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); };

const ICONS = {
  star: (c) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 19 : 46, a = -PI / 2 + i * PI / 5; p.push([50 + cos(a) * r, 54 + sin(a) * r]); } poly(c, p, '#ffc933', '#c98a00'); },
  heart: (c) => { c.beginPath(); c.moveTo(50, 86); c.bezierCurveTo(8, 58, 12, 20, 36, 20); c.bezierCurveTo(46, 20, 50, 28, 50, 33); c.bezierCurveTo(50, 28, 54, 20, 64, 20); c.bezierCurveTo(88, 20, 92, 58, 50, 86); fin(c, '#ef4b5f', '#a92a3b'); },
  check: (c) => { circ(c, 50, 50, 38, '#35b36b', '#1f7f4a'); line(c, [[32, 52], [45, 65], [69, 36]], 9, '#fff'); },
  cross: (c) => { circ(c, 50, 50, 38, '#e5484d', '#a92a30'); line(c, [[34, 34], [66, 66]], 9, '#fff'); line(c, [[66, 34], [34, 66]], 9, '#fff'); },
  lightbulb: (c) => { circ(c, 50, 40, 28, '#ffd84d', '#c99a00'); rect(c, 38, 64, 24, 8, 3, '#9aa3b2', INK, 3); rect(c, 41, 74, 18, 8, 3, '#7b8496', INK, 3); line(c, [[42, 46], [50, 36], [58, 46]], 3.5, '#c99a00'); },
  book: (c) => { rect(c, 12, 24, 38, 56, 5, '#4f7cf0', INK, 3.5); rect(c, 50, 24, 38, 56, 5, '#6b94ff', INK, 3.5); for (const y of [38, 48, 58]) { line(c, [[20, y], [42, y]], 3, '#fff'); line(c, [[58, y], [80, y]], 3, '#fff'); } },
  graduation: (c) => { poly(c, [[28, 52], [50, 63], [72, 52], [72, 72], [50, 83], [28, 72]], '#3b4668', INK, 3); poly(c, [[50, 20], [94, 40], [50, 60], [6, 40]], '#2c3347', INK, 3); line(c, [[86, 43], [86, 66]], 3.5, '#ffc933'); circ(c, 86, 68, 5, '#ffc933'); },
  clock: (c) => { circ(c, 50, 50, 38, '#fff', INK, 5); line(c, [[50, 50], [50, 26]], 5, INK); line(c, [[50, 50], [68, 58]], 5, '#e5484d'); circ(c, 50, 50, 4, INK); },
  house: (c) => { rect(c, 20, 46, 60, 40, 3, '#ffd9a0', INK, 3.5); poly(c, [[8, 50], [50, 14], [92, 50]], '#e5484d', INK, 3.5); rect(c, 42, 58, 16, 28, 3, '#8a5a33', INK, 3); rect(c, 26, 56, 12, 12, 2, '#9fd8ff', INK, 2.5); },
  tree: (c) => { rect(c, 44, 56, 12, 32, 3, '#8a5a33', INK, 3); circ(c, 50, 36, 26, '#3fa04a', '#2a7134', 3.5); circ(c, 30, 54, 18, '#4cb257', '#2a7134', 3.5); circ(c, 70, 54, 18, '#4cb257', '#2a7134', 3.5); },
  sun: (c) => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; line(c, [[50 + cos(a) * 30, 50 + sin(a) * 30], [50 + cos(a) * 44, 50 + sin(a) * 44]], 5, '#ffb000'); } circ(c, 50, 50, 22, '#ffd23f', '#e09a00', 4); },
  moon: (c) => { c.beginPath(); c.moveTo(60, 8); c.bezierCurveTo(20, 14, 6, 62, 38, 86); c.bezierCurveTo(60, 100, 86, 86, 94, 62); c.bezierCurveTo(66, 76, 42, 44, 60, 8); c.closePath(); fin(c, '#ffe08a', '#c99a00', 4); },
  cloud: (c) => { c.beginPath(); c.arc(32, 58, 18, PI * 0.5, PI * 1.5); c.arc(48, 40, 22, PI * 1.1, PI * 1.95); c.arc(70, 52, 18, PI * 1.5, PI * 0.5); c.closePath(); fin(c, '#fff', '#8a96ad'); },
  drop: (c) => { poly(c, [[50, 12], [28, 52], [72, 52]], '#3aa0ff'); circ(c, 50, 62, 24, '#3aa0ff'); c.beginPath(); c.arc(42, 58, 7, PI, PI * 1.6); c.strokeStyle = '#bfe3ff'; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(); },
  fire: (c) => { c.beginPath(); c.moveTo(50, 8); c.quadraticCurveTo(84, 42, 78, 66); c.quadraticCurveTo(72, 92, 50, 92); c.quadraticCurveTo(26, 92, 22, 66); c.quadraticCurveTo(22, 48, 38, 34); c.quadraticCurveTo(42, 52, 50, 56); c.quadraticCurveTo(56, 34, 50, 8); fin(c, '#ff7a1a', '#c04a00', 3.5); c.beginPath(); c.moveTo(50, 50); c.quadraticCurveTo(68, 66, 62, 78); c.quadraticCurveTo(58, 88, 50, 88); c.quadraticCurveTo(40, 88, 38, 76); c.quadraticCurveTo(38, 66, 50, 50); fin(c, '#ffd23f'); },
  money: (c) => { circ(c, 50, 50, 38, '#ffc933', '#c98a00', 5); circ(c, 50, 50, 28, null, '#e0a000', 3); txt(c, '$', 50, 54, 44, '#a86f00'); },
  moneybag: (c) => { c.beginPath(); c.moveTo(36, 24); c.quadraticCurveTo(50, 40, 64, 24); c.lineTo(58, 16); c.lineTo(42, 16); c.closePath(); fin(c, '#b88d49', INK, 3); circ(c, 50, 62, 28, '#c9a15a', INK, 3.5); line(c, [[40, 28], [60, 28]], 4, '#e5484d'); txt(c, '$', 50, 64, 30, '#fff'); },
  phone: (c) => { rect(c, 28, 8, 44, 84, 9, '#2c3347', INK, 3); rect(c, 34, 20, 32, 56, 3, '#7fd0ff'); circ(c, 50, 84, 3.5, '#8a96ad'); },
  laptop: (c) => { rect(c, 16, 22, 68, 46, 5, '#2c3347', INK, 3); rect(c, 22, 28, 56, 34, 2, '#8fd6ff'); poly(c, [[6, 72], [94, 72], [86, 82], [14, 82]], '#9aa3b2', INK, 3); },
  car: (c) => { poly(c, [[24, 48], [34, 28], [66, 28], [78, 48]], '#ff6b5e', INK, 3.5); poly(c, [[31, 46], [38, 33], [48, 33], [48, 46]], '#bfe9ff'); poly(c, [[53, 46], [53, 33], [63, 33], [71, 46]], '#bfe9ff'); rect(c, 8, 46, 84, 26, 9, '#ff6b5e', INK, 3.5); circ(c, 30, 74, 11, '#2c3347'); circ(c, 70, 74, 11, '#2c3347'); circ(c, 30, 74, 4.5, '#cfd5de'); circ(c, 70, 74, 4.5, '#cfd5de'); },
  plane: (c) => { c.save(); c.translate(50, 50); c.rotate(-0.5); ell(c, 0, 0, 44, 9, 0, '#f4f7fb', INK, 3.5); poly(c, [[-6, -2], [8, -34], [18, -34], [12, -2]], '#cfd8e6', INK, 3); poly(c, [[-6, 2], [8, 34], [18, 34], [12, 2]], '#b9c5d8', INK, 3); poly(c, [[-38, -2], [-46, -20], [-36, -20], [-26, -2]], '#cfd8e6', INK, 3); circ(c, 28, -1, 3, '#4f7cf0'); c.restore(); },
  ball: (c) => { circ(c, 50, 50, 38, '#fff', INK, 4.5); poly(c, [[50, 34], [64, 44], [59, 61], [41, 61], [36, 44]], INK); for (const [x1, y1, x2, y2] of [[50, 34, 50, 14], [64, 44, 84, 38], [59, 61, 72, 78], [41, 61, 28, 78], [36, 44, 16, 38]]) line(c, [[x1, y1], [x2, y2]], 3.5, INK); },
  trophy: (c) => { c.beginPath(); c.arc(26, 34, 11, PI * 0.5, PI * 1.5); c.strokeStyle = '#c98a00'; c.lineWidth = 5; c.stroke(); c.beginPath(); c.arc(74, 34, 11, PI * 1.5, PI * 0.5); c.stroke(); poly(c, [[26, 14], [74, 14], [68, 50], [32, 50]], '#ffc933', '#c98a00', 4); poly(c, [[34, 18], [42, 18], [40, 46], [36, 46]], '#fff1b0'); rect(c, 43, 50, 14, 18, 2, '#e0a000', '#c98a00', 3); rect(c, 30, 68, 40, 14, 4, '#8a5a33', INK, 3); },
  medal: (c) => { poly(c, [[30, 8], [46, 8], [56, 44], [40, 44]], '#e5484d', INK, 3); poly(c, [[70, 8], [54, 8], [44, 44], [60, 44]], '#4f7cf0', INK, 3); circ(c, 50, 64, 24, '#ffc933', '#c98a00', 4.5); txt(c, '1', 50, 66, 28, '#a86f00'); },
  key: (c) => { circ(c, 28, 44, 20, '#ffc933', '#c98a00', 4.5); circ(c, 28, 44, 7, '#fff', '#c98a00', 3); rect(c, 44, 40, 46, 9, 3, '#ffc933', '#c98a00', 3.5); rect(c, 72, 49, 8, 12, 2, '#ffc933', '#c98a00', 3); rect(c, 58, 49, 8, 9, 2, '#ffc933', '#c98a00', 3); },
  lock: (c) => { c.beginPath(); c.arc(50, 42, 18, PI, 0); c.lineTo(68, 52); c.moveTo(32, 42); c.lineTo(32, 52); c.strokeStyle = '#8a96ad'; c.lineWidth = 9; c.lineCap = 'round'; c.stroke(); rect(c, 22, 46, 56, 42, 8, '#f2b533', '#b9810d', 4); circ(c, 50, 64, 6, INK); rect(c, 47, 66, 6, 12, 2, INK); },
  shield: (c) => { c.beginPath(); c.moveTo(50, 8); c.lineTo(88, 22); c.quadraticCurveTo(88, 66, 50, 92); c.quadraticCurveTo(12, 66, 12, 22); c.closePath(); fin(c, '#4f7cf0', '#2b4cb0', 4.5); line(c, [[32, 50], [45, 63], [69, 36]], 9, '#fff'); },
  globe: (c) => { circ(c, 50, 50, 38, '#3aa0ff', '#1f6bb5', 4.5); c.save(); c.beginPath(); c.arc(50, 50, 36, 0, PI * 2); c.clip(); ell(c, 36, 40, 14, 18, 0.4, '#4cc06a'); ell(c, 66, 64, 12, 16, -0.3, '#4cc06a'); ell(c, 70, 34, 8, 6, 0, '#4cc06a'); c.restore(); c.beginPath(); c.ellipse(50, 50, 16, 38, 0, 0, PI * 2); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2.5; c.stroke(); },
  flag: (c) => { rect(c, 22, 10, 6, 82, 2, '#8a5a33', INK, 3); c.beginPath(); c.moveTo(28, 14); c.bezierCurveTo(46, 6, 58, 24, 84, 16); c.lineTo(84, 50); c.bezierCurveTo(58, 58, 46, 40, 28, 48); c.closePath(); fin(c, '#e5484d', '#a92a30', 3.5); },
  gift: (c) => { rect(c, 18, 44, 64, 42, 4, '#e5484d', INK, 3.5); rect(c, 12, 32, 76, 16, 4, '#ff6b6b', INK, 3.5); rect(c, 44, 32, 12, 54, 0, '#ffd23f'); ell(c, 38, 26, 12, 8, -0.5, null, '#ffc933', 5); ell(c, 62, 26, 12, 8, 0.5, null, '#ffc933', 5); },
  chat: (c) => { poly(c, [[24, 62], [22, 84], [44, 68]], '#fff', INK, 3.5); rect(c, 10, 14, 80, 56, 16, '#fff', INK, 3.5); poly(c, [[26, 60], [24, 80], [42, 66]], '#fff'); for (const x of [32, 50, 68]) circ(c, x, 42, 5, '#4f7cf0'); },
  chart: (c) => { rect(c, 12, 62, 14, 24, 2, '#8fd6ff', INK, 3); rect(c, 32, 48, 14, 38, 2, '#4cb7ff', INK, 3); rect(c, 52, 34, 14, 52, 2, '#35a0f0', INK, 3); rect(c, 72, 18, 14, 68, 2, '#1f7fd0', INK, 3); line(c, [[14, 46], [38, 32], [56, 38], [84, 8]], 4.5, '#35b36b'); poly(c, [[88, 4], [76, 8], [86, 18]], '#35b36b'); },
  scales: (c) => { rect(c, 46, 20, 8, 62, 2, '#8a96ad', INK, 3); rect(c, 28, 80, 44, 10, 4, '#6b7280', INK, 3); line(c, [[14, 30], [86, 30]], 5, INK); circ(c, 50, 20, 7, '#ffc933', INK, 3); for (const x of [14, 86]) { line(c, [[x, 30], [x - 10, 56]], 3, INK); line(c, [[x, 30], [x + 10, 56]], 3, INK); c.beginPath(); c.arc(x, 56, 15, 0, PI); c.closePath(); fin(c, '#ffc933', '#c98a00', 3.5); } },
  pizza: (c) => { poly(c, [[50, 90], [10, 26], [90, 26]], '#ffcf4a', '#c98a00', 4); rect(c, 8, 16, 84, 14, 7, '#e0953f', '#a8651a', 3.5); circ(c, 42, 44, 7, '#e5484d'); circ(c, 60, 46, 7, '#e5484d'); circ(c, 50, 64, 6, '#e5484d'); },
  coffee: (c) => { c.beginPath(); c.arc(70, 54, 13, -PI * 0.5, PI * 0.5); c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); poly(c, [[16, 34], [70, 34], [64, 78], [22, 78]], '#fff', INK, 4); rect(c, 22, 34, 42, 10, 3, '#8a5a33'); line(c, [[34, 26], [30, 12]], 3.5, '#b8c0d0'); line(c, [[50, 26], [46, 12]], 3.5, '#b8c0d0'); },
  pot: (c) => { rect(c, 18, 40, 64, 40, 12, '#6b7280', INK, 3.5); rect(c, 14, 32, 72, 10, 5, '#9aa3b2', INK, 3.5); circ(c, 8, 52, 5, '#9aa3b2', INK, 3); circ(c, 92, 52, 5, '#9aa3b2', INK, 3); line(c, [[36, 24], [32, 10]], 3.5, '#c4ccd9'); line(c, [[50, 24], [54, 8]], 3.5, '#c4ccd9'); line(c, [[64, 24], [60, 12]], 3.5, '#c4ccd9'); },
  wheat: (c) => { line(c, [[50, 92], [50, 20]], 4, '#a8761c'); for (let i = 0; i < 5; i++) { const y = 26 + i * 13; ell(c, 40, y + 4, 5, 9, 0.6, '#f0b93a', '#a8761c', 2.5); ell(c, 60, y + 4, 5, 9, -0.6, '#f0b93a', '#a8761c', 2.5); } ell(c, 50, 12, 5, 9, 0, '#f0b93a', '#a8761c', 2.5); },
  pill: (c) => { c.save(); c.translate(50, 50); c.rotate(-0.7); rect(c, -38, -16, 76, 32, 16, '#fff', INK, 4); c.save(); c.beginPath(); rr(c, -38, -16, 76, 32, 16); c.clip(); c.fillStyle = '#e5484d'; c.fillRect(-38, -16, 38, 32); c.restore(); rect(c, -38, -16, 76, 32, 16, null, INK, 4); c.restore(); },
  hospital: (c) => { rect(c, 12, 12, 76, 76, 14, '#fff', INK, 4.5); rect(c, 41, 24, 18, 52, 3, '#e5484d'); rect(c, 24, 41, 52, 18, 3, '#e5484d'); },
  camera: (c) => { rect(c, 34, 18, 26, 14, 4, '#2c3347'); rect(c, 8, 28, 84, 54, 10, '#3b4668', INK, 3.5); circ(c, 50, 55, 20, '#9aa3b2', INK, 4); circ(c, 50, 55, 11, '#4f7cf0'); circ(c, 80, 40, 3.5, '#ffc933'); },
  music: (c) => { line(c, [[38, 70], [38, 24], [78, 14], [78, 60]], 6, INK); ell(c, 30, 72, 12, 9, -0.3, INK); ell(c, 70, 62, 12, 9, -0.3, INK); poly(c, [[38, 24], [78, 14], [78, 30], [38, 40]], INK); },
  bag: (c) => { c.beginPath(); c.arc(50, 34, 16, PI, 0); c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); poly(c, [[18, 34], [82, 34], [88, 90], [12, 90]], '#4f7cf0', INK, 4); },
  megaphone: (c) => { poly(c, [[16, 38], [34, 38], [78, 14], [78, 76], [34, 54], [16, 54]], '#ff8a3d', INK, 4); rect(c, 22, 52, 14, 28, 4, '#6b7280', INK, 3.5); line(c, [[86, 28], [96, 22]], 5, '#ffc933'); line(c, [[88, 46], [98, 46]], 5, '#ffc933'); line(c, [[86, 64], [96, 70]], 5, '#ffc933'); },
  people: (c) => { for (const [x, col] of [[30, '#4f7cf0'], [70, '#ff8a3d']]) { circ(c, x, 32, 14, '#ffd9b0', INK, 3.5); c.beginPath(); c.arc(x, 88, 24, PI, 0); c.closePath(); fin(c, col, INK, 3.5); } },
  bolt: (c) => { poly(c, [[58, 6], [24, 54], [46, 54], [38, 94], [76, 42], [54, 42]], '#ffd23f', '#c98a00', 4); },
  leaf: (c) => { c.beginPath(); c.moveTo(14, 86); c.bezierCurveTo(8, 40, 44, 10, 88, 12); c.bezierCurveTo(90, 56, 58, 88, 14, 86); c.closePath(); fin(c, '#4cc06a', '#2a8a46', 4); line(c, [[18, 84], [62, 40]], 3.5, '#2a8a46'); },
  pin: (c) => { c.beginPath(); c.moveTo(50, 94); c.bezierCurveTo(14, 56, 20, 8, 50, 8); c.bezierCurveTo(80, 8, 86, 56, 50, 94); fin(c, '#e5484d', '#a92a30', 4); circ(c, 50, 38, 12, '#fff'); },
  calendar: (c) => { rect(c, 12, 18, 76, 70, 8, '#fff', INK, 4); c.save(); rr(c, 12, 18, 76, 22, 8); c.clip(); c.fillStyle = '#e5484d'; c.fillRect(12, 18, 76, 22); c.restore(); rect(c, 12, 18, 76, 70, 8, null, INK, 4); for (const x of [30, 70]) line(c, [[x, 10], [x, 26]], 6, INK); for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) rect(c, 20 + k * 17, 50 + r * 17, 11, 10, 2, '#9fb8ff'); },
  mail: (c) => { rect(c, 8, 22, 84, 58, 8, '#fff', INK, 4); line(c, [[10, 26], [50, 56], [90, 26]], 4.5, INK); },
  thumbsup: (c) => { rect(c, 10, 44, 20, 42, 4, '#4f7cf0', INK, 3.5); c.beginPath(); c.moveTo(34, 48); c.lineTo(48, 14); c.quadraticCurveTo(62, 14, 58, 36); c.lineTo(84, 36); c.quadraticCurveTo(94, 40, 90, 52); c.lineTo(84, 80); c.quadraticCurveTo(82, 88, 72, 88); c.lineTo(34, 88); c.closePath(); fin(c, '#ffd9a0', INK, 3.5); },
};

export const ICON_NAMES = Object.keys(ICONS);

/* Draw icon `name` centred at (cx, cy) with the given size in pixels. Unknown names draw nothing and return false. */
export function drawIcon(ctx, name, cx, cy, size = 48) {
  const fn = ICONS[name];
  if (!fn) return false;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 100, size / 100);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  fn(ctx);
  ctx.restore();
  return true;
}
