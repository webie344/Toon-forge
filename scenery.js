/* Toonforge living scenery: nightclub, Roblox town, ocean, beach, erupting volcano, airport runway and the inside of a
   flying plane. Everything is real 3D blocks, and the moving parts are separate groups that are updated every frame.
   k.anim(update, opts) gives a new block builder; update(mesh, t, info) moves it (t = seconds since the scene began). */

const { sin, cos, PI, min, max, abs } = Math;
const sm = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
const BRIGHT = ['#e5484d', '#ffd23f', '#35b36b', '#3b82f6', '#b07cff', '#ff7ac8', '#ff8a3d', '#38bdf8'];
const SKIN = ['#f3d2b3', '#c98f66', '#7b4a2d', '#e5b48a', '#a56b45'];
const HAIR = ['#2a1a10', '#15110e', '#c9502a', '#f2c14e', '#6b4022'];

/** a blocky Roblox-style person standing with feet at y; s = size; wave = right arm up; up = both arms up */
export function figure(box, t, x, y, z, s, o = {}) {
  const shirt = o.shirt || '#3b82f6', pants = o.pants || '#2b3038', skin = o.skin || SKIN[1], hair = o.hair || HAIR[0];
  const b = (c, dx, dy, dz, sx, sy, sz, rz) => box(c, x + dx * s, y + dy * s, z + dz * s, sx * s, sy * s, sz * s, rz ? [0, 0, rz] : null, t);
  if (!o.noLegs) { b(pants, -13, 27, 0, 23, 54, 24); b(pants, 13, 27, 0, 23, 54, 24); }
  b(shirt, 0, 82, 0, 56, 58, 30);
  for (const sd of [-1, 1]) {
    const raised = o.up || (o.wave && sd > 0);
    if (raised) { b(shirt, sd * 40, 118, 0, 18, 52, 22, -sd * 0.45); b(skin, sd * 52, 143, 0, 18, 16, 22, -sd * 0.45); }
    else { b(shirt, sd * 39, 85, 0, 19, 50, 22, sd * 0.08); b(skin, sd * 41, 53, 0, 18, 16, 22); }
  }
  b(skin, 0, 135, 0, 46, 44, 40); b(hair, 0, 160, -2, 50, 14, 44); b(hair, 0, 146, -22, 50, 34, 8);
  for (const sd of [-1, 1]) b('#1d1626', sd * 10, 139, 21, 7, 9, 3);
  b('#8a3b30', 0, 123, 21, 18, 4, 3);
}
const look = (R, pick) => ({ shirt: pick(BRIGHT), pants: pick(['#2b3038', '#3a4a66', '#6b4128', '#4a4f5c', '#e9e4da']), skin: pick(SKIN), hair: pick(HAIR) });

/** a deep Roblox house: body with visible sides, sloped roof with overhang, chimney, porch, door and windows.
 *  box(col, x, y, z, w, h, d, rot) builds one block; the house sits on y = 0 and is centred on (x, z), turned by `turn`. */
export function robloxHouse(box, o) {
  const { x = 0, z = 0, w = 300, h = 220, turn = 0, wall = '#f4e3bd', roof = '#c1463f', trim = '#ffffff', people = null, R = () => 0.5, porch = true } = o;
  const d = o.d || w * 0.82, c = cos(turn), sn = sin(turn);
  const at = (col, dx, y, dz, sx, sy, sz, rz = 0, ry = 0) => box(col, x + dx * c + dz * sn, y, z - dx * sn + dz * c, sx, sy, sz, [0, turn + ry, rz]);
  at(wall, 0, h / 2, 0, w, h, d); at('#8b8f9a', 0, 9, 0, w + 14, 18, d + 14);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(trim, sx * w / 2, h / 2, sz * d / 2, 14, h, 14);      // corner posts
  // roof: two thick slopes with an overhang, and stepped gables under them
  const rise = w * 0.3, slope = Math.hypot(w / 2 + 26, rise), ang = Math.atan2(rise, w / 2 + 26);
  for (const s of [-1, 1]) at(roof, s * (w / 4 + 13), h + rise / 2 + 6, 0, slope + 8, 20, d + 56, -s * ang);
  for (let k = 0; k < 5; k++) at(wall, 0, h + k * rise / 5.4 + rise / 11, 0, w * (0.9 - k * 0.19), rise / 5, d - 8);
  at(trim, 0, h + rise + 10, 0, 22, 16, d + 60);
  at('#9b5a3c', w * 0.27, h + rise * 0.75, -d * 0.18, 36, 90, 36); at('#5a3a2a', w * 0.27, h + rise * 0.75 + 50, -d * 0.18, 48, 12, 48);
  const f = d / 2;
  // door with frame, knob, step and porch roof
  const dh = min(h * 0.62, 150);
  at(trim, 0, dh / 2 + 6, f + 3, w * 0.2 + 14, dh + 12, 8); at('#7a4a26', 0, dh / 2 + 4, f + 7, w * 0.2, dh, 8); at('#ffd23f', w * 0.06, dh / 2, f + 13, 9, 9, 7);
  at('#c9c4b4', 0, 6, f + 30, w * 0.34, 12, 56);
  if (porch) { at(roof, 0, dh + 34, f + 34, w * 0.42, 14, 76); for (const s of [-1, 1]) at(trim, s * w * 0.19, (dh + 28) / 2, f + 66, 10, dh + 28, 10); }
  // front windows: a lit room behind each frame, sometimes with someone inside
  const wy = min(h * 0.55, 150), ww = w * 0.22, wh = min(h * 0.4, 90);
  [-1, 1].forEach((s, i) => {
    const wx = s * w * 0.32, inside = people && people[i];
    at(trim, wx, wy, f + 2, ww + 16, wh + 16, 6); at(inside ? '#ffd9a0' : '#8fd0ff', wx, wy, f + 5, ww, wh, 4);
    if (inside) { const p = inside, k = wh / 120; at(p.shirt, wx, wy - wh * 0.33, f + 9, 56 * k, wh * 0.34, 5); at(p.skin, wx, wy + wh * 0.04, f + 10, 40 * k, 38 * k, 5); at(p.hair, wx, wy + wh * 0.04 + 21 * k, f + 12, 46 * k, 13 * k, 5); for (const e of [-1, 1]) at('#1d1626', wx + e * 9 * k, wy + wh * 0.07, f + 13, 6 * k, 8 * k, 2); }
    at(trim, wx, wy, f + 15, 6, wh, 3); at(trim, wx, wy, f + 15, ww, 5, 3); at('#7a4a26', wx, wy - wh / 2 - 12, f + 14, ww + 26, 10, 22);
    if (!inside) for (let q = -1; q <= 1; q++) at(BRIGHT[(q + i + 4) % 6], wx + q * ww * 0.3, wy - wh / 2 - 2, f + 18, 12, 12, 12);
  });
  // side windows, so the house reads as a solid box
  for (const s of [-1, 1]) for (const dz of [-d * 0.22, d * 0.22]) { at(trim, s * (w / 2 + 2), wy, dz, 6, wh + 14, d * 0.24 + 14); at('#8fd0ff', s * (w / 2 + 5), wy, dz, 4, wh, d * 0.24); at(trim, s * (w / 2 + 8), wy, dz, 3, wh, 5); }
}

/** distance between two houses on the town street, and the seats of the plane */
export const STREET = 820;
export const CABIN = { wall: 450, rows: [-20, -330, -660, -990], seats: [-272, -126, 126, 272] };
export const LIVE_WORLDS = ['nightclub', 'town', 'sea', 'beach', 'runway', 'planecabin', 'volcano'];

export function buildLive(name, k) {
  const few = (n) => (globalThis.__TF_LOW ? Math.ceil(n / 2) : n);
  const { box, ball, dome, cyl, cone, ground, cloud, tree, pine, fence, R, pick, X, half, D, anim, flat } = k;
  const person = (t, x, y, z, s, o) => figure(box, t, x, y, z, s, { ...look(R, pick), ...o });
  const palm = (x, z, s) => { for (let i = 0; i < 6; i++) cyl(i % 2 ? '#8a5a33' : '#9c6a3c', x + i * i * 1.4 * s, (25 + i * 50) * s, z, (22 - i) * s, 52 * s); const tx = x + 36 * s, ty = 310 * s; for (let a = 0; a < 7; a++) { const u = a * 0.9; box('#2f9a3c', tx + cos(u) * 75 * s, ty - 14 * s, z + sin(u) * 75 * s, 160 * s, 10 * s, 40 * s, [0, -u, -0.28]); } ball('#8a5a33', tx, ty - 24 * s, z, 20 * s); };

  if (name === 'town') {
    const S = STREET, end = S * 5, mid = end / 2;                              // houses 1..6 stand STREET apart; the camera walks along them
    box('#62b847', mid, -30, -1900, 14000, 60, 4600, null, flat);
    box('#4fa83e', mid, -28, 900, 14000, 60, 950, null, flat);
    box('#d5d8de', mid, -25, 10, 14000, 60, 320, null, flat); box('#4a4f5c', mid, -24, 300, 14000, 60, 260, null, flat);
    for (let x = -1800; x < end + 1800; x += 150) box('#ffd84d', x, 7, 300, 76, 3, 14, null, flat);
    for (let x = -1800; x < end + 1800; x += 128) box('#c3c7cf', x, 6, 10, 5, 2, 320, null, flat);
    const cols = [['#f4e3bd', '#c1463f'], ['#a9cbe8', '#3f5f9a'], ['#f2a48c', '#7a3f2a'], ['#c8e6a0', '#5a6275'], ['#e9d8ff', '#8a4fc0'], ['#ffd97a', '#b9483a']];
    const who = () => (R() > 0.4 ? look(R, pick) : null);
    for (let n = -1; n <= 6; n++) {
      const x = n * S + (n < 0 || n > 5 ? 0 : 0), [wall, roof] = cols[(n + 6) % 6];
      robloxHouse(box, { x, z: -520, w: 430, h: 280, d: 300, turn: 0.1 * (n % 2 ? -1 : 1), wall, roof, people: [who(), who()] });
      box('#c9c4b4', x, 1, -240, 130, 5, 260, null, flat);                     // garden path from the door to the pavement
      for (let q = -4; q <= 4; q++) if (abs(q) > 1) box('#ffffff', x + q * 48, 36, -205, 16, 72, 12);
      for (const sd of [-1, 1]) box('#ffffff', x + sd * 144, 50, -205, 196, 11, 8);
      cyl('#5b6275', x + 120, 38, -190, 6, 76); box(pick(BRIGHT), x + 120, 86, -190, 46, 30, 30);       // mailbox
      tree(x + S / 2, -470, 0.95);
      for (const sd of [-1, 1]) ball(pick(['#47b23f', '#36993a']), x + sd * 185, 24, -320, 40, 34);
      for (let f = 0; f < 6; f++) ball(pick(['#ffffff', '#ffd23f', '#ff7ab0', '#ff5a5a']), x + (f < 3 ? -170 : 120) + (f % 3) * 24, 14, -255, 9);
    }
    for (let n = -2; n <= 13; n++) { const [wall, roof] = cols[(n + 9) % 6]; robloxHouse(box, { x: n * 420, z: -1500, w: 340, h: R(260, 420), turn: 0.2 * (n % 3 - 1), wall, roof, people: [who(), who()], porch: false }); }
    for (let n = -4; n <= 22; n++) { const [wall, roof] = cols[(n + 8) % 6]; robloxHouse(box, { x: n * 300, z: -2500, w: 320, h: R(280, 500), wall, roof, porch: false }); }
    // neighbours at home, walkers on the pavement behind and a car going past
    for (let i = 0; i < few(6); i++) { const g = anim((m, t) => { m.position.x = ((t * (60 + i * 9) + i * 900) % (end + 1400)) - 700; m.position.y = abs(sin(t * 8 + i)) * 5; }); person(g, 0, 0, -880 - (i % 3) * 70, 0.85, {}); }
    const car = anim((m, t) => { m.position.x = end + 900 - ((t * 260) % (end + 1800)); }, { casts: true });
    box('#e5484d', 0, 48, -1050, 220, 56, 100, null, car); box('#e5484d', -10, 98, -1050, 120, 52, 96, null, car); box('#bfe4f7', -10, 102, -998, 100, 34, 6, null, car); for (const sd of [-1, 1]) ball('#22262f', sd * 74, 24, -994, 28, 28, car);
  } else if (name === 'nightclub') {
    ground('#17122b'); box('#24173f', 0, 900, -860, 7000, 1800, 40, null, flat);
    for (let x = -1400; x <= 1400; x += 200) box('#33205a', x, 500, -838, 60, 1000, 8, null, flat);
    const tiles = [0, 1, 2, 3].map((i) => anim((m, t) => { m.visible = (Math.floor(t * 2.6) + i) % 4 < 2; }, { glow: true }));
    for (let gx = -9; gx < 9; gx++) for (let gz = -6; gz < 7; gz++) { const x = gx * 120 + 60, z = gz * 115; box((gx + gz) & 1 ? '#2b2150' : '#3a2d68', x, 1, z, 112, 4, 107, null, flat); box(pick(BRIGHT), x, 4, z, 96, 3, 92, null, tiles[abs(gx * 3 + gz) % 4]); }
    // neon signs and rings on the back wall
    const neon = [0, 1].map((i) => anim((m, t) => { m.visible = Math.floor(t * 3 + i) % 5 !== 0; }, { glow: true }));
    for (let a = 0; a < 28; a++) { const u = a / 28 * PI * 2; ball('#35e0ff', cos(u) * 190, 560 + sin(u) * 190, -830, 14, 14, neon[0]); ball('#ff3da6', cos(u) * 130, 560 + sin(u) * 130, -830, 12, 12, neon[1]); }
    for (const s of [-1, 1]) { box('#ffd23f', X(s * 0.72, -830), 700, -830, 130, 16, 8, [0, 0, s * 0.7], neon[s < 0 ? 0 : 1]); box('#b07cff', X(s * 0.72, -830), 640, -830, 130, 16, 8, [0, 0, -s * 0.7], neon[s < 0 ? 1 : 0]); }
    // DJ booth, DJ and thumping speakers
    box('#3b2d6e', 0, 80, -700, 420, 160, 110); box('#14101f', 0, 168, -690, 380, 14, 100);
    for (const s of [-1, 1]) { ball('#c9d0da', s * 100, 178, -672, 52, 7); ball('#1d1626', s * 100, 186, -672, 14, 6); }
    const dj = anim((m, t) => { m.position.y = abs(sin(t * 8.4)) * 10; }); person(dj, 0, 130, -760, 1.05, { shirt: '#14101f', wave: true }); box('#e5484d', 0, 304, -738, 76, 12, 20, null, dj);
    for (const s of [-1, 1]) { const x = X(s * 0.8, -660), sp = anim((m, t) => { const q = 1 + 0.05 * max(0, sin(t * 13)); m.scale.set(q, q, 1); m.position.set(x * (1 - q), 170 * (1 - q), 0); }, { casts: true }); box('#14101f', x, 170, -660, 170, 340, 100, null, sp); for (const [y, r] of [[90, 62], [245, 44]]) { ball('#3a3450', x, y, -606, r, r, sp); ball('#8a82b0', x, y, -590, r * 0.35, r * 0.35, sp); } }
    // disco ball and sweeping lights
    const dy = 830, ballG = anim((m, t) => { m.rotation.y = t * 0.9; m.position.set(0, dy, -520); }, { glow: true });
    ball('#6f7690', 0, 0, 0, 70, 70, ballG); for (let a = 0; a < 90; a++) { const u = a * 2.4, v = Math.acos(1 - 2 * (a + 0.5) / 90); box(pick(['#ffffff', '#cfe8ff', '#ffd9f4', '#d7fff1']), sin(v) * cos(u) * 72, cos(v) * 72, sin(v) * sin(u) * 72, 17, 17, 17, [v, u, 0], ballG); }
    [['#ff3da6', -0.8], ['#35e0ff', -0.3], ['#ffd23f', 0.3], ['#7cff6b', 0.8]].forEach(([col, f], i) => {
      const x = X(f, -620), beam = anim((m, t) => { m.position.set(x, 1100, -620); m.rotation.z = sin(t * 1.7 + i * 1.6) * 0.55; }, { glow: true, opacity: 0.11 });
      for (let j = 0; j < 8; j++) box(col, 0, -70 - j * 125, 0, 26 + j * 24, 126, 8, null, beam);
    });
    // the dance crowd
    for (let i = 0; i < few(12); i++) { const side = i % 2 ? 1 : -1, z = -300 - (i % 3) * 120, x = X(side * (0.2 + (i % 6) * 0.14), z), g = anim((m, t) => { const b = t * 8.4 + i * 1.3; m.position.y = abs(sin(b)) * 22; m.position.x = sin(b / 2) * 16; }, { casts: true }); person(g, x, 0, z, 0.85, { up: i % 3 === 0, wave: i % 3 === 1 }); }
  } else if (name === 'sea' || name === 'beach') {
    const beach = name === 'beach', shore = beach ? -430 : -280;
    if (beach) {
      box('#efd398', 0, -30, (shore + D * 0.8) / 2, 14000, 60, D * 0.8 - shore, null, flat);
      for (let i = 0; i < 160; i++) box(pick(['#f8e2ae', '#d9b878']), X(R(-1.3, 1.3), 0), 1, R(shore, D * 0.45), R(8, 24), 2, 6, [0, R(0, 3), 0], flat);
    } else {                                                                  // a wooden pier that the actors stand on
      for (let x = -1300, i = 0; x < 1300; x += 90, i++) box(i & 1 ? '#c98a4b' : '#b5763a', x, -14, (shore + D * 0.8) / 2, 88, 28, D * 0.8 - shore, null, flat);
      box('#7a4a26', 0, -20, shore - 8, 2600, 44, 16);
      for (let x = -900; x <= 900; x += 300) { cyl('#6b4022', x, 20, shore - 6, 19, 130); ball('#ffd23f', x, 92, shore - 6, 17); }
      for (let x = -900; x < 900; x += 300) box('#e9e4da', x + 150, 62, shore - 6, 300, 8, 8);
    }
    box('#0b6fae', 0, -62, (shore - 5200) / 2, 14000, 60, shore + 5200, null, flat);
    const blues = ['#2596d8', '#1684c6', '#3aa9e6', '#1c8fd2'];
    for (let row = 0; row < few(16); row++) {
      const z = shore - 70 - row * row * 11 - row * 60, g = anim((m, t) => { m.position.y = -18 + sin(t * 2.1 + row * 1.3) * 9; m.position.x = sin(t * 0.8 + row) * 60; });
      for (let x = -half(z) * 1.6; x < half(z) * 1.6; x += 230) { const xx = x + R(-60, 60); ball(blues[(row + Math.floor(R(0, 3))) % 4], xx, 0, z, R(110, 170), R(18, 28), g); if (R() > 0.5) box('#eaf8ff', xx, R(20, 28), z + 20, R(46, 100), 7, 12, null, g); }
    }
    if (beach) for (let i = 0; i < 3; i++) {                                   // waves rolling up the sand
      const g = anim((m, t) => { const u = (t * 0.24 + i / 3) % 1; m.position.z = -190 + u * 250; m.scale.y = max(0.05, sin(u * PI)); });
      for (let x = -900; x < 900; x += 75) { ball('#ffffff', x + R(-14, 14), 2, shore + R(-8, 8), R(36, 60), R(7, 13), g); box('#59bdea', x, 4, shore - 30, 80, 6, 50, null, g); }
    }
    // sailing boat
    const bz = -1500, boat = anim((m, t) => { m.position.x = sin(t * 0.14) * 200 + X(-0.35, bz); m.position.y = sin(t * 1.6) * 10; m.rotation.z = sin(t * 1.2) * 0.04; }, { casts: true });
    box('#c1463f', 0, 30, bz, 320, 80, 100, null, boat); box('#ffffff', 0, 76, bz, 340, 14, 110, null, boat); box('#7a4a26', 0, 300, bz, 14, 440, 14, null, boat);
    for (let i = 0; i < 7; i++) box('#fff6e0', 20 + (6 - i) * 13, 150 + i * 52, bz, (7 - i) * 36, 53, 8, null, boat); box('#e5484d', -40, 510, bz, 80, 40, 8, null, boat);
    // a whale that surfaces and spouts, dolphins that leap
    const wz = -900, whale = anim((m, t) => { const u = (t % 9) / 9; m.position.set(X(0.55, wz), -220 + sm(sin(u * PI) * 1.6) * 210, wz); });
    ball('#35506e', 0, 30, 0, 170, 80, whale); ball('#dbe9f4', 0, 0, 30, 140, 50, whale); box('#35506e', 190, 70, 0, 90, 18, 90, [0, 0, 0.6], whale); ball('#ffffff', -100, 55, 72, 14, 14, whale); ball('#111111', -103, 55, 84, 7, 7, whale);
    const spout = anim((m, t) => { const u = (t % 9) / 9, on = u > 0.3 && u < 0.62; m.visible = on; m.position.set(X(0.55, wz) - 70, 60, wz); m.scale.y = 0.5 + abs(sin(t * 7)) * 0.6; });
    for (let i = 0; i < 9; i++) ball('#e6f7ff', R(-30, 30) * (i / 6), 40 + i * 24, 0, 13 + i * 2, 16, spout);
    for (let i = 0; i < 2; i++) { const z = -620 - i * 260, g = anim((m, t) => { const u = ((t + i * 2.3) % 4.6) / 1.5; m.visible = u < 1; m.position.set((i ? 1 : -1) * half(z) * (0.9 - u * 0.8), sin(u * PI) * 210 - 40, z); m.rotation.z = (i ? -1 : 1) * cos(u * PI) * 0.8; }); ball('#8fa6bd', 0, 0, 0, 80, 28, g); box('#8fa6bd', 0, 30, 0, 26, 30, 10, [0, 0, 0.5], g); box('#8fa6bd', (i ? 1 : -1) * 82, 0, 0, 26, 50, 14, null, g); ball('#111111', (i ? -1 : 1) * 52, 6, 24, 5, 5, g); }
    // island and gulls
    const iz = -2900, ix = X(0.45, iz); dome('#e9c983', ix, iz, 420, 80, flat); dome('#3fae3f', ix + 40, iz, 240, 190, flat); palm(ix - 220, iz + 60, 1.1);
    for (let i = 0; i < 5; i++) { const g = anim((m, t) => { const u = (t * 0.05 + i / 5) % 1; m.position.set((u - 0.5) * half(-1400) * 3, 640 + i * 70 + sin(t * 2 + i) * 20, -1400); m.scale.y = sin(t * 7 + i * 2); }); box('#ffffff', -22, 0, 0, 48, 8, 10, [0, 0, -0.45], g); box('#ffffff', 22, 0, 0, 48, 8, 10, [0, 0, 0.45], g); }
    if (beach) {
      for (const [f, z, col] of [[-0.82, -250, '#e5484d'], [0.82, -330, '#3b82f6']]) { const x = X(f, z); cyl('#d9d3c4', x, 130, z, 7, 260); for (let i = -3; i <= 3; i++) box(i & 1 ? '#ffffff' : col, x + i * 40, 262 - abs(i) * 11, z, 44, 14, 150, [0, 0, -i * 0.2]); box(col, x, 6, z + 70, 130, 8, 90); }
      palm(X(-1.02, -390), -390, 1.15); palm(X(1.05, -410), -410, 1.0);
      for (const [f, z] of [[-0.45, -380], [0.5, -400]]) person(undefined, X(f, z), 0, z, 0.8, { pants: '#e5484d' });
    }
  } else if (name === 'volcano') {
    ground('#3b2b2b');
    const vz = -2000, H0 = 800, R0 = 640;
    for (let i = 0; i < 15; i++) { const u = i / 15, r = R0 * (1 - u * 0.78); cyl(i % 2 ? '#4a2f2a' : '#553631', 0, (i + 0.5) * H0 / 15, vz, r, H0 / 15 + 2); for (let a = 0; a < 7; a++) { const q = R(0.25, 2.9); box(pick(['#3a2420', '#63403a']), cos(q) * r, (i + 0.6) * H0 / 15, vz + sin(q) * r, R(40, 110), R(30, 60), R(30, 60), [R(-0.3, 0.3), R(0, 3), R(-0.3, 0.3)]); } }
    const rTop = R0 * (1 - 14 / 15 * 0.78), period = 7;
    const burst = (t) => { const u = (t + 1.2) % period; return u < 4 ? min(1, u * 2) * (u > 3 ? 4 - u : 1) : 0; };
    const crater = anim((m, t) => { m.scale.set(1, 1 + burst(t) * 0.7 + sin(t * 9) * 0.08, 1); m.position.y = -H0 * (burst(t) * 0.7 + sin(t * 9) * 0.08); }, { glow: true });
    ball('#ff6a1f', 0, H0, vz, rTop * 0.95, 55, crater); ball('#ffd23f', 0, H0 + 20, vz, rTop * 0.55, 45, crater);
    // lava rivers that pulse as they run down
    const rivers = [0, 1, 2].map((i) => anim((m, t) => { m.visible = sin(t * 5 - i * 2.1) > -0.55; }, { glow: true }));
    for (let i = 0; i < 15; i++) { const u = i / 15, r = R0 * (1 - u * 0.78) + 16; for (const [a0, w] of [[1.75, 70], [1.05, 46], [2.4, 40]]) { const a = a0 + sin(i * 0.9 + a0 * 5) * 0.1; box(pick(['#ff8a1f', '#ff5a1f', '#ffb02e']), cos(a) * r, (i + 0.5) * H0 / 15, vz + sin(a) * r, w, H0 / 15 + 8, 26, [0, PI / 2 - a, 0], rivers[(14 - i) % 3]); box('#c9360f', cos(a) * (r - 12), (i + 0.5) * H0 / 15, vz + sin(a) * (r - 12), w * 1.25, H0 / 15 + 8, 14, [0, PI / 2 - a, 0]); } }
    // fountain of lava
    for (let i = 0; i < few(46); i++) {
      const ph = R(0, 1), vx = R(-190, 190), up = R(260, 620), g = anim((m, t) => { const b = burst(t), u = (t * 0.85 + ph) % 1; m.visible = b > 0.06; m.position.set(vx * u * b, H0 + up * b * 4 * u * (1 - u * 0.8), vz + 60); }, { glow: true });
      ball(pick(['#ffd23f', '#ff8a1f', '#ff4a1a']), 0, 0, 0, R(18, 34), undefined, g);
    }
    // glowing rocks thrown far out, falling toward the viewer
    for (let i = 0; i < few(18); i++) {
      const ph = i / 18, side = i % 2 ? 1 : -1, reach = R(0.35, 1.15), zend = R(-900, -380), g = anim((m, t) => { const u = ((t + 1.2) / 2.6 + ph) % 1, b = burst(t - u * 2.6); m.visible = b > 0.1; m.position.set(side * half(zend) * reach * u, H0 * (1 - u) + 30 + sin(u * PI) * 620, vz + (zend - vz) * u); m.rotation.set(t * 4, t * 3, 0); }, { casts: true });
      box('#3a1f18', 0, 0, 0, 46, 46, 46, null, g); box('#ff8a1f', 4, 4, 14, 36, 36, 30, [0.5, 0.5, 0.5], g);
    }
    // ash clouds
    for (let i = 0; i < few(16); i++) { const ph = i / few(16), g = anim((m, t) => { const u = (t * 0.16 + ph) % 1, s = 0.35 + u * 1.7; m.position.set(sin(i * 2.3) * 120 + u * 260, H0 + 60 + u * 900, vz - 40); m.scale.set(s, s, s); m.visible = u > 0.02; }); ball(pick(['#5a4a4d', '#6f5c5c', '#453739']), 0, 0, 0, 130, 100, g); ball('#7d6765', 70, 40, 20, 80, 66, g); }
    // lava pools and rocks near the actors
    const pool = anim((m, t) => { m.position.y = sin(t * 3) * 3; }, { glow: true });
    for (const s of [-1, 1]) { const x = X(s * 0.86, -450); box('#ff6a1f', x, 3, -420, 250, 6, 620, null, pool); for (let i = 0; i < 9; i++) ball(pick(['#ffd23f', '#ff9a1f']), x + R(-100, 100), 6, R(-700, -150), R(14, 34), R(8, 18), pool); }
    for (let i = 0; i < 34; i++) { const z = R(-1100, -250); ball(pick(['#2b1f22', '#4a3538']), X(pick([-1, 1]) * R(0.55, 1.3), z), 20, z, R(35, 100), R(30, 90)); }
    for (let i = 0; i < few(26); i++) { const ph = R(0, 1), x = X(R(-1.2, 1.2), -500), z = R(-800, -150), g = anim((m, t) => { const u = (t * 0.22 + ph) % 1; m.position.set(x + sin(t * 2 + ph * 9) * 30, u * 800, z); }, { glow: true }); ball(pick(['#ffd23f', '#ff7a2f']), 0, 0, 0, R(4, 8), undefined, g); }
  } else if (name === 'runway') {
    ground('#62b847'); box('#4a4f5c', 0, -28, -820, 14000, 60, 620, null, flat);
    for (let x = -3000; x < 3000; x += 170) box('#ffffff', x, 4, -620, 90, 3, 16, null, flat);
    for (let x = -1600; x < 1600; x += 130) { ball('#ffd23f', x, 10, -400, 9); ball('#ffd23f', x, 10, -845, 9); }
    box('#e9e4da', X(-0.55, -1500), 110, -1500, 520, 220, 200); box('#3b82f6', X(-0.55, -1500), 232, -1500, 540, 28, 220); for (let i = -3; i <= 3; i++) box('#8fd0ff', X(-0.55, -1500) + i * 68, 110, -1394, 52, 100, 10);
    const tx = X(0.72, -1400); box('#c9d0da', tx, 230, -1400, 90, 460, 90); box('#8fd0ff', tx, 500, -1400, 200, 90, 160); box('#e5484d', tx, 556, -1400, 220, 26, 180); cyl('#8b93a3', tx, 610, -1400, 6, 90);
    for (const f of [-1.1, -0.25, 0.3, 1.15]) tree(X(f, -1150), -1150, 1.0);
    const plane = anim((m, t, info) => {
      const hw = half(-900), mode = info.flight;
      let x = 0, y = 0, tilt = 0;
      if (mode === 'land') { const u = min(1, t / 4.5); x = -hw * 1.3 + hw * 1.55 * sm(u * 0.9 + 0.1 * u * u); y = 760 * (1 - sm(u / 0.85)); tilt = u < 0.9 ? -0.1 * sin(u * PI) : 0; }
      else if (mode === 'fly') { const u = (t / 6 + 0.3) % 1; x = -(hw + 320) + (hw * 2 + 640) * u; y = 700 + sin(t * 1.4) * 14; }
      else { x = -hw * 0.75 + t * t * 26 + t * 40; const c = max(0, t - 1.3); y = min(1100, c * c * 80); tilt = min(0.24, c * 0.14); }
      m.position.set(x, y, -900); m.rotation.z = tilt;
    }, { casts: true });
    const pb = (c, x, y, z, sx, sy, sz, rot) => box(c, x, y, z, sx, sy, sz, rot || null, plane);
    pb('#f4f6fa', 0, 130, 0, 470, 108, 110); pb('#f4f6fa', 260, 122, 0, 70, 86, 92); pb('#f4f6fa', 308, 112, 0, 40, 54, 66); pb('#f4f6fa', -268, 142, 0, 90, 78, 82);
    pb('#e5484d', 0, 108, 57, 470, 18, 6); pb('#1d3a5f', 250, 148, 48, 52, 30, 6); for (let i = 0; i < 10; i++) pb('#4a78c9', 180 - i * 40, 146, 57, 22, 28, 5);
    pb('#e5484d', -275, 240, 0, 76, 150, 16, [0, 0, 0.34]); pb('#e5484d', -268, 160, 0, 90, 14, 230);
    pb('#cfd6e2', -10, 100, 120, 130, 18, 220, [0.04, 0.35, 0]); pb('#cfd6e2', -10, 100, -120, 130, 18, 220, [-0.04, -0.35, 0]);
    for (const s of [-1, 1]) { pb('#8b93a3', 20, 62, s * 125, 96, 52, 52); pb('#2b2f3a', 72, 62, s * 125, 12, 40, 40); }
    for (const [x, z] of [[190, 0], [-60, 70], [-60, -70]]) { pb('#8b93a3', x, 52, z, 12, 56, 12); ball('#22262f', x, 24, z, 24, 24, plane); }
  } else if (name === 'planecabin') {
    const zEnd = -2700, zFront = D * 0.7, W2 = CABIN.wall, len = zFront - zEnd, zm = (zFront + zEnd) / 2;
    box('#4a5578', 0, -30, zm, W2 * 2, 60, len, null, flat); box('#b0303f', 0, 2, zm, 150, 4, len, null, flat);
    for (let z = zEnd + 60; z < 500; z += 110) for (const sd of [-1, 1]) ball('#ffe9a0', sd * 84, 5, z, 6, 4);
    // side walls with real window holes, so the sky outside is really outside
    const lo = 150, hi = 330, step = 220;
    for (const sd of [-1, 1]) {
      const x = sd * W2;
      box('#e8ecf4', x, lo / 2, zm, 26, lo, len, null, flat); box('#dfe4ef', x, hi + 120, zm, 26, 240, len, null, flat);
      for (let z = zEnd; z <= zFront; z += step) {
        box('#e8ecf4', x, (lo + hi) / 2, z, 26, hi - lo, 90, null, flat);
        for (const e of [-1, 1]) box('#aab3c8', x - sd * 15, (lo + hi) / 2, z + e * 48, 6, hi - lo - 30, 8, null, flat);
        box('#aab3c8', x - sd * 15, lo - 5, z + step / 2, 6, 9, step - 130, null, flat); box('#aab3c8', x - sd * 15, hi + 5, z + step / 2, 6, 9, step - 130, null, flat);
      }
      // overhead bins running the length of the cabin
      box('#cfd6e6', sd * (W2 - 85), 540, zm, 180, 110, len, null, flat);
      for (let z = zEnd; z < 400; z += 260) { box('#8b93ab', sd * (W2 - 178), 540, z, 6, 100, 6); box('#5f6885', sd * (W2 - 178), 505, z + 130, 8, 14, 70); box('#fff3c4', sd * (W2 - 150), 482, z + 130, 26, 6, 40); }
    }
    // curved ceiling and its ribs
    const arc = [[-W2 * 0.78, 640, 0.5], [-W2 * 0.45, 716, 0.3], [-W2 * 0.15, 752, 0.09], [W2 * 0.15, 752, -0.09], [W2 * 0.45, 716, -0.3], [W2 * 0.78, 640, -0.5]];
    for (const [x, y, rz] of arc) box('#f4f6fb', x, y, zm, W2 * 0.37, 22, len, [0, 0, rz], flat);
    for (let z = zEnd; z < 300; z += 440) for (const [x, y, rz] of arc) box('#bcc4d8', x, y - 14, z, W2 * 0.37, 10, 26, [0, 0, rz]);
    box('#9fd4ff', 0, 748, zm, 50, 8, len, null, flat);
    // the far end: door, curtain and exit sign
    box('#d5dbe8', 0, 380, zEnd, W2 * 2, 800, 30, null, flat); box('#8b93ab', 0, 230, zEnd + 20, 220, 460, 8); box('#3f5f9a', -76, 230, zEnd + 30, 70, 450, 10); box('#3f5f9a', 76, 230, zEnd + 30, 70, 450, 10); box('#35b36b', 0, 500, zEnd + 30, 150, 50, 10);
    // rows of seats: two each side of the aisle, with passengers behind the first rows
    CABIN.rows.concat([-1320, -1650, -1980, -2310]).forEach((rz, row) => {
      for (const sx of CABIN.seats) {
        box('#2f5fb0', sx, 140, rz - 62, 128, 190, 34); box('#3a70c8', sx, 240, rz - 58, 92, 46, 30); box('#ffffff', sx, 232, rz - 41, 70, 30, 4);
        box('#3a70c8', sx, 62, rz - 8, 128, 30, 100); box('#22262f', sx, 24, rz - 20, 60, 48, 50);
        for (const e of [-1, 1]) box('#8b93a3', sx + e * 68, 92, rz - 12, 13, 18, 96);
        if (row >= CABIN.rows.length && R() > 0.2) person(undefined, sx, 36, rz - 14, 0.9, { noLegs: true });
      }
    });
    // what the windows show: clouds streaming back past both sides, and the ground during take-off and landing
    for (let i = 0; i < few(34); i++) {
      const sd = i % 2 ? 1 : -1, x = sd * R(W2 + 160, W2 + 900), y = R(-80, 520), ph = R(0, 1), sp = R(500, 900), sz = R(50, 110);
      const g = anim((m, t, info) => { const go = info.flight === 'fly' ? 1 : info.flight === 'land' ? max(0.15, 1 - t / 7) : min(1, 0.2 + t / 4); m.position.z = -2800 + ((ph * 3600 + t * sp * go) % 3600); });
      for (let q = 0; q < 3; q++) ball('#ffffff', x, y + R(-0.2, 0.4) * sz, (q - 1) * sz * 0.9, sz * R(0.6, 0.9), sz * R(0.4, 0.65), g);
    }
    const land = anim((m, t, info) => {
      const up = info.flight === 'fly' ? 1 : info.flight === 'land' ? 1 - sm((t - 0.8) / 5) : sm((t - 2.6) / 4);
      m.position.y = -up * 2200;
      const roll = info.flight === 'land' ? max(0, t - 4) * 500 - max(0, t - 6) * 380 : t * t * 110; m.position.z = roll % 500;
    });
    for (const sd of [-1, 1]) {
      box('#62b847', sd * (W2 + 1500), -40, zm, 2900, 60, len + 1200, null, land); box('#4a4f5c', sd * (W2 + 260), -8, zm, 320, 4, len + 1200, null, land);
      for (let z = zEnd - 500; z < 600; z += 500) { box('#ffffff', sd * (W2 + 260), -4, z, 16, 4, 180, null, land); box('#e9e4da', sd * (W2 + 620), 60, z + 250, 150, 130, 170, null, land); box('#e5484d', sd * (W2 + 620), 134, z + 250, 170, 22, 190, null, land); ball('#2f9a3c', sd * (W2 + 480), 50, z, 55, 55, land); }
    }
  }
}
