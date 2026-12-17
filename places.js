/* Toonforge places: dock, airport, garage, train station and highway backdrops (painted with Canvas2D). */
export const PLACE_NAMES = ['dock', 'airport', 'garage', 'station', 'highway'];
const { sin, cos, PI } = Math;
const lg = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
const rect = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
const dot = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill(); };
const poly = (c, pts, f) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = f; c.fill(); };
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

export function drawPlace(c, name, W, H, gy, t = 0) {
  const r = rng(name.length * 977 + 13);
  if (name === 'dock') {
    rect(c, 0, 0, W, H, lg(c, 0, 0, 0, gy, [[0, '#6fb8ee'], [0.7, '#bfe4f7'], [1, '#fff1d6']]));
    dot(c, W * 0.8, gy - 250, 54, '#fff4c2');
    rect(c, 0, gy - 120, W, 120, lg(c, 0, gy - 120, 0, gy, [[0, '#4aa8e8'], [1, '#2f86c8']]));       // sea
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 3; for (let i = 0; i < 26; i++) { const x = r() * W, y = gy - 110 + r() * 100; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 5, x + 28, y); c.stroke(); }
    // far ships and cranes
    poly(c, [[W * 0.12, gy - 120], [W * 0.3, gy - 120], [W * 0.28, gy - 96], [W * 0.14, gy - 96]], '#53607a'); rect(c, W * 0.16, gy - 150, 90, 30, '#e5e9f2'); rect(c, W * 0.2, gy - 176, 20, 26, '#e5484d');
    for (const x of [W * 0.42, W * 0.58]) { rect(c, x, gy - 250, 12, 130, '#e5a52e'); rect(c, x - 90, gy - 256, 220, 12, '#e5a52e'); c.strokeStyle = '#2c3347'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 70, gy - 244); c.lineTo(x + 70, gy - 150); c.stroke(); rect(c, x + 56, gy - 152, 28, 22, '#e5484d'); }
    // stacked containers
    ['#e5484d', '#3b82f6', '#35b36b', '#ffc933', '#a06bff'].forEach((col, i) => { rect(c, W * 0.68 + i * 54, gy - 56, 52, 36, col); rect(c, W * 0.68 + i * 54 + 6, gy - 92 + (i % 2) * 0, 40, 36, ['#3b82f6', '#e5484d', '#ffc933', '#a06bff', '#35b36b'][i]); });
    // pier
    rect(c, 0, gy, W, H - gy, '#a0764a'); rect(c, 0, gy, W, 14, '#7d5a36'); c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 3; for (let x = 0; x < W; x += 90) { c.beginPath(); c.moveTo(x, gy + 14); c.lineTo(x - 60, H); c.stroke(); } for (let y = gy + 40; y < H; y += 38) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (const x of [W * 0.08, W * 0.5, W * 0.92]) { rect(c, x - 9, gy - 22, 18, 30, '#2c3347'); dot(c, x, gy - 22, 11, '#3b4258'); }
  } else if (name === 'airport') {
    rect(c, 0, 0, W, H, lg(c, 0, 0, 0, gy, [[0, '#5fb3f0'], [1, '#e6f6ff']]));
    for (const [x, y, s] of [[0.15, 0.2, 1], [0.6, 0.12, 0.8], [0.85, 0.28, 1.2]]) { dot(c, W * x, H * y, 30 * s, '#fff'); dot(c, W * x + 34 * s, H * y + 6, 24 * s, '#fff'); dot(c, W * x - 32 * s, H * y + 8, 22 * s, '#fff'); }
    // terminal
    rect(c, W * 0.05, gy - 150, W * 0.5, 120, '#dfe6f0'); rect(c, W * 0.05, gy - 150, W * 0.5, 16, '#3b82f6'); for (let i = 0; i < 11; i++) rect(c, W * 0.07 + i * (W * 0.45 / 11), gy - 120, W * 0.4 / 11, 62, 'rgba(120,190,235,.85)');
    // control tower
    rect(c, W * 0.7, gy - 270, 30, 240, '#c9d0da'); poly(c, [[W * 0.7 - 30, gy - 270], [W * 0.7 + 60, gy - 270], [W * 0.7 + 48, gy - 318], [W * 0.7 - 18, gy - 318]], '#8fd0ff'); rect(c, W * 0.7 - 36, gy - 276, 102, 10, '#e5484d');
    // far plane
    poly(c, [[W * 0.82, gy - 40], [W * 0.95, gy - 40], [W * 0.98, gy - 56], [W * 0.9, gy - 56]], '#f4f6fa'); poly(c, [[W * 0.82, gy - 40], [W * 0.82, gy - 72], [W * 0.84, gy - 72], [W * 0.86, gy - 50]], '#e5484d');
    // apron + runway
    rect(c, 0, gy - 30, W, 30, '#7e8798'); rect(c, 0, gy, W, H - gy, '#4a5062'); c.fillStyle = '#f2c94c'; for (let x = 20; x < W; x += 140) c.fillRect(x, gy + (H - gy) * 0.5, 80, 8); rect(c, 0, gy + 4, W, 5, '#fff');
    for (let x = 30; x < W; x += 110) rect(c, x, gy - 6, 14, 6, '#ffd23f');
  } else if (name === 'garage') {
    rect(c, 0, 0, W, H, lg(c, 0, 0, 0, gy, [[0, '#9aa3b2'], [1, '#c9d0da']]));
    c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 2; for (let x = 0; x < W; x += 80) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, gy); c.stroke(); }
    // shutter doors
    for (const x of [W * 0.1, W * 0.58]) { rect(c, x, gy - 250, W * 0.3, 250, '#aab3c2'); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 3; for (let y = gy - 240; y < gy; y += 24) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + W * 0.3, y); c.stroke(); } c.strokeStyle = '#4b5263'; c.lineWidth = 6; c.strokeRect(x, gy - 250, W * 0.3, 250); }
    // pegboard + tools
    rect(c, W * 0.44, gy - 230, W * 0.12, 150, '#b98a56'); for (let i = 0; i < 6; i++) { c.strokeStyle = ['#e5484d', '#3b82f6', '#2c3347'][i % 3]; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(W * 0.45 + i * 16, gy - 210); c.lineTo(W * 0.45 + i * 16, gy - 160 - (i % 2) * 22); c.stroke(); }
    // lights + oil stains
    for (const x of [W * 0.25, W * 0.5, W * 0.75]) { rect(c, x - 70, 40, 140, 12, '#fff8d6'); c.fillStyle = 'rgba(255,248,214,.16)'; poly(c, [[x - 70, 52], [x + 70, 52], [x + 170, gy], [x - 170, gy]], 'rgba(255,248,214,.1)'); }
    rect(c, 0, gy, W, H - gy, '#6b7280'); rect(c, 0, gy, W, 10, '#4b5263'); dot(c, W * 0.3, gy + 60, 26, 'rgba(20,20,30,.25)'); dot(c, W * 0.7, gy + 90, 20, 'rgba(20,20,30,.25)');
    c.fillStyle = '#f2c94c'; for (let x = 0; x < W; x += 60) c.fillRect(x, gy + 12, 30, 5);
  } else if (name === 'station') {
    rect(c, 0, 0, W, H, lg(c, 0, 0, 0, gy, [[0, '#7fcdf5'], [1, '#effbff']]));
    for (const [col, base] of [['#9bd68f', 120], ['#74bd68', 60]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= W; x += 20) c.lineTo(x, gy - base - sin(x * 0.006 + base) * 28); c.lineTo(W, gy); c.fill(); }
    // station building + clock
    rect(c, W * 0.1, gy - 220, W * 0.4, 200, '#d8a46a'); poly(c, [[W * 0.08, gy - 220], [W * 0.3, gy - 290], [W * 0.52, gy - 220]], '#8a3f2a'); dot(c, W * 0.3, gy - 240, 26, '#fff'); c.strokeStyle = '#2c3347'; c.lineWidth = 3; c.beginPath(); c.moveTo(W * 0.3, gy - 240); c.lineTo(W * 0.3 + cos(t * 0.1) * 16, gy - 240 + sin(t * 0.1) * 16); c.moveTo(W * 0.3, gy - 240); c.lineTo(W * 0.3, gy - 262); c.stroke();
    for (let i = 0; i < 5; i++) rect(c, W * 0.13 + i * (W * 0.07), gy - 160, 36, 70, '#ffe08a');
    // canopy
    rect(c, W * 0.5, gy - 180, W * 0.5, 14, '#3b5bb8'); for (const x of [W * 0.54, W * 0.74, W * 0.94]) rect(c, x, gy - 168, 10, 150, '#7d8aa8');
    // tracks in the far lane, platform in front
    rect(c, 0, gy - 24, W, 24, '#6b4a2b'); c.fillStyle = '#9aa3b2'; c.fillRect(0, gy - 18, W, 5); c.fillRect(0, gy - 8, W, 5); for (let x = 0; x < W; x += 36) rect(c, x, gy - 22, 10, 22, '#4a3320');
    rect(c, 0, gy, W, H - gy, '#bfc6d4'); rect(c, 0, gy, W, 12, '#f2c94c'); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 2; for (let x = 0; x < W; x += 110) { c.beginPath(); c.moveTo(x, gy + 12); c.lineTo(x - 40, H); c.stroke(); }
  } else if (name === 'highway') {
    rect(c, 0, 0, W, H, lg(c, 0, 0, 0, gy, [[0, '#5fb3f0'], [1, '#ffe9c4']]));
    dot(c, W * 0.2, gy - 220, 50, '#fff1b8');
    for (const [col, base, a] of [['#8dbb7a', 130, 50], ['#6fa862', 70, 36]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= W; x += 16) c.lineTo(x, gy - base - sin(x * 0.004 + base) * a); c.lineTo(W, gy); c.fill(); }
    for (let i = 0; i < 9; i++) { const x = r() * W, s = 0.7 + r() * 0.6; rect(c, x - 5 * s, gy - 60 * s - 24, 10 * s, 60 * s, '#7a5230'); dot(c, x, gy - 84 * s - 10, 30 * s, '#3fa04a'); }
    // sign
    rect(c, W * 0.7, gy - 190, 8, 170, '#8a96ad'); rect(c, W * 0.64, gy - 230, 190, 70, '#1f7a4c'); c.fillStyle = '#fff'; c.font = '800 26px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('LAGOS  40 km', W * 0.64 + 95, gy - 188);
    // road
    rect(c, 0, gy - 10, W, 12, '#9aa3b2'); rect(c, 0, gy, W, H - gy, '#3a3e4c'); rect(c, 0, gy, W, 8, '#fff'); c.fillStyle = '#f2c94c'; for (let x = 10; x < W; x += 120) c.fillRect(x, gy + (H - gy) * 0.5, 64, 9); rect(c, 0, H - 14, W, 14, '#fff');
    c.strokeStyle = '#c9d0da'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, gy - 16); c.lineTo(W, gy - 16); c.stroke(); for (let x = 20; x < W; x += 70) rect(c, x, gy - 30, 6, 18, '#9aa3b2');
  }
}
