/* Toonforge 3D worlds: living room, North Pole, dragon cave and more. Drawn with the same blocks as set3d.js. */
export const WORLD_NAMES = ['dancestage', 'stadium', 'court', 'racetrack', 'runtrack', 'jungle', 'mountains', 'livingroom', 'bedroom', 'northpole', 'toyshop', 'dragoncave', 'enchanted', 'candyland', 'space', 'underwater', 'volcano', 'skyisland', 'throneroom', 'gameworld', 'nightcity', 'palace', 'palacehall', 'stateoffice', 'dojo', 'bamboo', 'battlefield'];
export const INDOOR_WORLDS = ['livingroom', 'bedroom', 'toyshop', 'dragoncave', 'space', 'underwater', 'throneroom', 'palacehall', 'stateoffice', 'dojo'];
export const WORLD_SKIES = {
  dancestage: ['#2f7fe0', '#ffe6c2'],
  stadium: ['#1668d6', '#c4e8ff'], court: ['#241a4a', '#6a4a9a'], racetrack: ['#2f86e0', '#d6efff'], runtrack: ['#2f7fe0', '#e0f2ff'], jungle: ['#2f8f9a', '#d6f5dc'], mountains: ['#2a6fd0', '#d8ecff'],
  palace: ['#2f86e0', '#d6efff'], bamboo: ['#7fc8b0', '#e8f8e0'], battlefield: ['#4a1f3a', '#ff9a4a'],
  northpole: ['#0b1b4a', '#4a78b8'], enchanted: ['#1a1450', '#5b3f8f'], candyland: ['#ff9ed2', '#ffe6f4'], volcano: ['#3a0d14', '#ff7a2f'],
  skyisland: ['#2f8fe8', '#d8f1ff'], gameworld: ['#35b6ff', '#d8f6ff'], nightcity: ['#070b24', '#2b3170'], space: ['#03040f', '#1a1240'], underwater: ['#043a63', '#1aa0b8'], dragoncave: ['#120a14', '#3a2030'],
};

export function buildWorld(name, k) {
  const { box, ball, dome, cyl, cone, ground, flecks, cloud, pine, house, hills, R, pick, X, half, D, flat } = k;
  const bright = ['#e5484d', '#ffd23f', '#35b36b', '#3b82f6', '#b07cff', '#ff7ac8'];
  const gift = (x, y, z, s) => { const c = pick(bright), r = pick(['#ffffff', '#ffd23f']); box(c, x, y + s / 2, z, s, s, s); box(r, x, y + s / 2, z, s * 0.18, s * 1.04, s * 1.04); box(r, x, y + s / 2, z, s * 1.04, s * 1.04, s * 0.18); ball(r, x, y + s + 6, z, s * 0.14); };
  const xmas = (x, z, s) => { cyl('#6b4022', x, 25 * s, z, 22 * s, 50 * s); for (let i = 0; i < 4; i++) { const rr = (170 - i * 34) * s, y = (105 + i * 85) * s; cone(i % 2 ? '#27804a' : '#1f6b3a', x, y, z, rr, 150 * s); for (let a = 0; a < 7; a++) ball(pick(bright), x + Math.cos(a * 0.9 + i) * rr * 0.62, y - 35 * s, z + Math.abs(Math.sin(a * 0.9 + i)) * rr * 0.62, 13 * s); } ball('#ffe14d', x, 450 * s, z, 30 * s); };
  const candy = (x, z, s) => { for (let i = 0; i < 9; i++) cyl(i % 2 ? '#ffffff' : '#e5233d', x, (20 + i * 38) * s, z, 17 * s, 38 * s); for (let a = 0; a < 6; a++) ball(a % 2 ? '#ffffff' : '#e5233d', x + (38 - Math.cos(a * 0.55) * 38) * s, (360 + Math.sin(a * 0.55) * 42) * s, z, 19 * s); };
  const stars = (n, z) => { for (let i = 0; i < n; i++) ball(pick(['#ffffff', '#ffe9a0', '#bfe0ff']), X(R(-1.5, 1.5), z), R(150, 1900), z - R(0, 300), R(4, 10)); };
  const room = (wall, floorA, floorB) => {
    ground(floorA);
    for (let gx = -12; gx < 12; gx++) box(floorB, gx * 130, 0, 0, 62, 3, 1800, null, flat);
    box(wall, 0, 900, -760, 7000, 1800, 40, null, flat); box('#ffffff', 0, 16, -732, 7000, 32, 16);
  };
  const win = (x, y, sky) => { box('#ffffff', x, y, -736, 260, 280, 12); box(sky, x, y, -728, 228, 248, 10); box('#ffffff', x, y, -720, 12, 248, 8); box('#ffffff', x, y, -720, 228, 12, 8); };
  const shelf = (x, y) => { box('#8a5a33', x, y, -700, 320, 18, 80); for (let i = -3; i <= 3; i++) { if (i % 2) ball(pick(bright), x + i * 42, y + 34, -690, 26); else box(pick(bright), x + i * 42, y + 38, -690, 34, 58, 40); } };

  const column = (x, z, h, c = '#f4efe2') => { box('#d9a62e', x, 18, z, 130, 36, 130); cyl(c, x, h / 2, z, 46, h); box('#d9a62e', x, h, z, 140, 40, 140); };
  const banner = (x, y, z, c) => { box(c, x, y, z, 120, 380, 8); box('#d9a62e', x, y + 195, z, 150, 18, 14); ball('#ffd23f', x, y + 20, z + 12, 30); };
  const crowd = (z0, rows) => { for (let row = 0; row < rows; row++) { const z = z0 - row * 120, y = 70 + row * 85; box(row & 1 ? '#8f99ab' : '#aeb6c4', 0, y - 50, z, 8000, 60, 110); for (let x = -half(z) * 1.3; x < half(z) * 1.3; x += 64) { box(pick(bright), x, y + 12, z + 20, 34, 46, 24); ball(pick(['#f3d2b3', '#c98f66', '#7b4a2d']), x, y + 52, z + 20, 16); } } };
  const lamps = (z) => { for (const f of [-0.92, 0.92]) { const x = X(f, z); cyl('#8b93a3', x, 420, z, 14, 840); box('#3a4050', x, 870, z, 190, 90, 30); for (let i = -2; i <= 2; i++) ball('#fff7c0', x + i * 36, 870, z + 22, 15); } };
  if (name === 'dancestage') {      // a raised wooden stage: actors stand on it, the town watches from below
    const edge = 190, low = -150;
    box('#c9b79a', 0, low - 30, -900, 14000, 60, 4200, null, flat);                                        // the square, below the stage
    for (let x = -1100, i = 0; x < 1100; x += 92, i++) box(i & 1 ? '#c98a4b' : '#b97a3c', x, -14, (edge - 520) / 2, 90, 28, edge + 520);   // planks
    box('#7a4a26', 0, (low - 28) / 2, edge - 8, 2200, -low - 28, 16); box('#e5484d', 0, -34, edge + 4, 2200, 20, 6);
    for (let x = -1050; x <= 1050; x += 150) { box('#5b3a22', x, (low - 28) / 2, edge + 4, 26, -low - 28, 8); ball('#ffd23f', x + 75, -62, edge + 8, 13); }
    for (const f of [-0.88, 0.88]) { const x = X(f, -430); cyl('#7a4a26', x, 320, -430, 17, 640); ball('#ffd23f', x, 660, -430, 28); box('#b3122b', x + (f < 0 ? 48 : -48), 420, -440, 80, 400, 14); }
    box('#b3122b', 0, 640, -430, X(1.76, -430), 90, 14); for (let x = X(-0.84, -430); x <= X(0.84, -430); x += 74) box(pick(['#ffd23f', '#ffffff', '#35b36b']), x, 570, -425, 40, 40, 6, [0, 0, 0.78]);
    for (let x = -half(-1300) * 1.3; x < half(-1300) * 1.3; x += 330) house(x, -1400, 290, R(380, 520), pick(['#f4e3bd', '#e8a087', '#a9cbe8']), pick(['#b9483a', '#4a6fa8']));
    for (const [z, dy] of [[edge + 90, 0], [edge + 190, -18]]) for (let x = -half(z) * 1.25; x < half(z) * 1.25; x += 78) {   // the crowd
      const px = x + R(-16, 16), h = low + 45 + R(0, 26) + dy; box(pick(bright), px, h - 34, z, 54, 74, 34); ball(pick(['#f3d2b3', '#c98f66', '#7b4a2d']), px, h + 28, z, 27); ball(pick(['#2a1a10', '#15110e', '#c9502a']), px, h + 44, z - 4, 24, 14);
    }
  } else if (name === 'stadium') {
    ground('#4cae3f'); for (let k = -10; k < 10; k++) box(k & 1 ? '#57bd48' : '#46a139', k * 170, -27, 0, 170, 60, 2600, null, flat);
    box('#ffffff', 0, 4, -620, 4200, 3, 10, null, flat); box('#ffffff', 0, 4, -200, 10, 3, 840, null, flat);
    for (let a = 0; a < 40; a++) { const q = (a / 40) * Math.PI * 2; box('#ffffff', Math.cos(q) * 250, 4, -200 + Math.sin(q) * 250, 42, 3, 10, [0, -q - Math.PI / 2, 0], flat); }
    for (const s of [-1, 1]) {          // goals face each other from the two sides
      const x = X(s * 0.7, -240);
      for (const dz of [-150, 150]) { cyl('#ffffff', x, 120, -240 + dz, 9, 240); cyl('#ffffff', x + s * 110, 85, -240 + dz, 6, 170); }
      box('#ffffff', x, 240, -240, 18, 18, 318);
      for (let i = 0; i <= 8; i++) box('#e8eef6', x + s * 110, 85, -390 + i * 37.5, 3, 170, 3);
      for (let j = 1; j <= 4; j++) box('#e8eef6', x + s * 110, j * 40, -240, 3, 3, 300);
    }
    const boards = ['#e5484d', '#2f6fd1', '#ffd23f', '#35b36b']; for (let x = -half(-900) * 1.3, i = 0; x < half(-900) * 1.3; x += 260, i++) box(boards[i % 4], x, 45, -900, 250, 90, 20);
    crowd(-1080, 7); lamps(-1000);
  } else if (name === 'court') {
    ground('#c98a4b'); for (let k = -14; k < 14; k++) box(k & 1 ? '#d39655' : '#bd7f42', k * 120, -27, 0, 120, 60, 2400, null, flat);
    box('#ffffff', 0, 4, -620, 3000, 3, 10, null, flat); box('#ffffff', 0, 4, -200, 10, 3, 840, null, flat);
    for (let a = 0; a < 32; a++) { const q = (a / 32) * Math.PI * 2; box('#ffffff', Math.cos(q) * 200, 4, -220 + Math.sin(q) * 200, 42, 3, 10, [0, -q - Math.PI / 2, 0], flat); }
    for (const s of [-1, 1]) {
      const x = X(s * 0.66, -220);
      cyl('#3a4050', x + s * 70, 190, -220, 13, 380); box('#f4f8ff', x + s * 30, 380, -220, 16, 150, 230); box('#e5484d', x + s * 20, 355, -220, 6, 60, 90);
      for (let a = 0; a < 18; a++) { const q = (a / 18) * Math.PI * 2; box('#ff6a1f', x - s * 32 + Math.cos(q) * 46, 320, -220 + Math.sin(q) * 46, 18, 9, 9, [0, -q - Math.PI / 2, 0]); }
      for (let a = 0; a < 8; a++) { const q = (a / 8) * Math.PI * 2; box('#ffffff', x - s * 32 + Math.cos(q) * 36, 285, -220 + Math.sin(q) * 36, 3, 66, 3); }
    }
    crowd(-900, 7); lamps(-850);
  } else if (name === 'racetrack') {
    ground('#5fb844'); box('#4a4f5c', 0, -26, -240, 14000, 60, 700, null, flat);
    for (const z of [110, -590]) for (let x = -3200, i = 0; x < 3200; x += 90, i++) box(i & 1 ? '#ffffff' : '#e5484d', x, 5, z, 90, 6, 40, null, flat);
    for (let x = -3200; x < 3200; x += 190) box('#ffffff', x, 5, -240, 90, 3, 10, null, flat);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 14; j++) box((i + j) & 1 ? '#1b1b1f' : '#ffffff', -90 + i * 34, 6, -570 + j * 49, 34, 3, 49, null, flat);
    for (let x = -half(-700) * 1.3; x < half(-700) * 1.3; x += 75) for (let j = 0; j < 2; j++) cyl('#22252e', x, 16 + j * 30, -700, 36, 28);
    box('#3a4050', -360, 260, -760, 22, 520, 22); box('#3a4050', 360, 260, -760, 22, 520, 22); box('#1b1b1f', 0, 500, -760, 760, 100, 24); for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) box((i + j) & 1 ? '#ffffff' : '#1b1b1f', -352 + i * 47, 478 + j * 45, -746, 47, 45, 4);
    crowd(-1100, 6); hills(['#57a83a', '#74bd45'], -3800, 460);
  } else if (name === 'runtrack') {
    ground('#4cae3f'); box('#c8553d', 0, -26, -200, 14000, 60, 760, null, flat);
    for (let k = 0; k < 7; k++) box('#ffffff', 0, 5, -560 + k * 120, 14000, 3, 8, null, flat);
    for (const x of [-520, 520]) box('#ffffff', x, 6, -200, 16, 3, 720, null, flat);
    box('#3a4050', 520, 170, -610, 16, 340, 16); box('#ffd23f', 520, 360, -610, 190, 70, 14);
    crowd(-900, 7); lamps(-850);
  } else if (name === 'jungle') {
    ground('#3f8a35'); hills(['#1f5f34', '#2b7440'], -3600, 900);
    for (let k = 0; k < 90; k++) { const z = R(-2600, -480), x = X(R(-1.4, 1.4), z), s = R(1, 2.2); cyl('#5b3a22', x, 120 * s, z, 20 * s, 240 * s); for (let l = 0; l < 4; l++) ball(pick(['#1f7a34', '#2a9440', '#3aa84a', '#176129']), x + R(-90, 90) * s, (250 + R(-40, 70)) * s, z + R(-40, 40), R(60, 100) * s, R(40, 70) * s); }
    for (const [f, z] of [[-1.05, -180], [1.08, -200], [-0.8, -420], [0.85, -440]]) { const x = X(f, z); cyl('#5b3a22', x, 300, z, 34, 600); for (let l = 0; l < 6; l++) ball(pick(['#1f7a34', '#2a9440']), x + R(-110, 110), R(520, 700), z, R(80, 130), R(55, 90)); for (let v = 0; v < 3; v++) box('#3aa84a', x + R(-120, 120), 420, z + 20, 7, R(150, 340), 7); }
    for (let k = 0; k < 40; k++) { const z = R(-500, -80), x = X(pick([-1, 1]) * R(0.6, 1.25), z); for (let l = 0; l < 5; l++) box(pick(['#2a9440', '#4cbf52']), x + (l - 2) * 22, 34, z, 16, R(50, 100), 30, [0, 0, (l - 2) * -0.4]); }
    flecks(['#4cbf52', '#2a7a30', '#6fd15f'], 900, 9, 6, 26);
  } else if (name === 'mountains') {
    ground('#6cbc3c');
    for (const [f, z, r, h] of [[-0.8, -4200, 1000, 1700], [0.15, -4800, 1250, 2300], [1.0, -4000, 900, 1500], [-0.25, -3300, 650, 900], [0.7, -3000, 600, 800]]) { const x = X(f, z); cone('#6f7f9e', x, h / 2, z, r, h); cone('#ffffff', x, h * 0.83, z + 14, r * 0.35, h * 0.35); }
    hills(['#3f8f45', '#57a83a'], -2500, 380);
    box('#3fa9f5', 0, -24, -900, 14000, 58, 300, null, flat); for (let k = 0; k < 40; k++) box('#bfe6ff', X(R(-1.3, 1.3), -900), 6, R(-1020, -780), R(50, 130), 3, 9, null, flat);
    for (const z of [-730, -1070]) for (let k = 0; k < 24; k++) ball(pick(['#9aa0ab', '#7d838f']), X(R(-1.3, 1.3), z), 10, z + R(-20, 20), R(25, 55), R(18, 36));
    for (let k = 0; k < 34; k++) { const z = R(-2000, -1150); pine(X(R(-1.3, 1.3), z), z, R(0.8, 1.5)); }
    pine(X(-1.02, -350), -350, 1.5); pine(X(1.05, -420), -420, 1.7);
    for (let k = 0; k < 70; k++) { const z = R(-600, D * 0.4); ball(pick(['#ffffff', '#ffd23f', '#ff7ab0', '#b07cff']), X(R(-1.2, 1.2), z), 9, z, 7); }
    flecks(['#62b447', '#7cc455'], 700, 8, 6, 20);
  } else if (name === 'palace') {
    ground('#7cc455'); box('#e9dfc8', 0, -28, -300, 560, 60, 2200, null, flat);
    const z = -1500; box('#f4ead4', 0, 260, z, 1500, 520, 260); box('#d9a62e', 0, 535, z, 1540, 30, 290);
    for (let i = -6; i <= 6; i++) { if (i) { box('#ffffff', i * 112, 300, z + 134, 70, 150, 8); box('#4a78b8', i * 112, 300, z + 140, 54, 130, 6); } cyl('#ffffff', i * 112 + 56, 250, z + 175, 17, 500); }
    box('#6b3f22', 0, 130, z + 140, 160, 260, 12); dome('#d9a62e', 0, z, 0.1, 0.1); ball('#d9a62e', 0, 560, z, 260, 190); cyl('#d9a62e', 0, 770, z, 14, 130); box('#2e8b57', 66, 800, z, 120, 70, 6);
    for (const s of [-1, 1]) { cyl('#f4ead4', s * 820, 340, z, 130, 680); cone('#c1121f', s * 820, 800, z, 170, 250); }
    for (const f of [-0.85, -0.5, 0.5, 0.85]) { const x = X(f, -520); ball('#2f9a3c', x, 105, -520, 70, 105); cyl('#e9e4da', x, 20, -520, 50, 40); }
    for (const f of [-0.95, 0.95]) { const x = X(f, -380); cyl('#c9ced8', x, 190, -380, 9, 380); box('#2e8b57', x - Math.sign(f) * 65, 340, -380, 120, 80, 6); }
    for (let i = 0; i < 4; i++) cloud(X(R(-1.2, 1.2), -2800), R(900, 1600), -2800, R(80, 120));
  } else if (name === 'palacehall') {
    room('#efe1c2', '#e9e4da', '#c9c2b4'); box('#a3122e', 0, 5, -100, 340, 6, 1500, null, flat);
    for (const f of [-0.95, -0.55, 0.55, 0.95]) column(X(f, -620), -620, 820);
    for (const f of [-0.75, 0.75]) banner(X(f, -730), 500, -728, '#a3122e');
    box('#6b3f22', 0, 250, -732, 320, 500, 16); box('#d9a62e', 0, 512, -722, 360, 26, 14); for (const s of [-1, 1]) ball('#ffd23f', s * 34, 230, -710, 14);
    for (let i = -3; i <= 3; i++) ball('#fff6c4', i * 55, 760 - Math.abs(i) * 14, -520, 22); cyl('#d9a62e', 0, 880, -520, 6, 240);
  } else if (name === 'stateoffice') {
    room('#cfd8e8', '#6b4a32', '#5d3f2a'); box('#1f3a6b', 0, 4, -180, 760, 5, 440, null, flat);
    for (const f of [-0.5, 0.5]) win(X(f, -750), 480, '#8fd3ff');
    box('#f4efe2', 0, 500, -734, 210, 210, 12); ball('#d9a62e', 0, 500, -722, 70, 70); ball('#1f7a4a', 0, 500, -690, 42, 42);
    for (const s of [-1, 1]) { const x = s * 290; cyl('#d9a62e', x, 260, -640, 8, 520); ball('#ffd23f', x, 530, -640, 16); box(s < 0 ? '#2e8b57' : '#c1121f', x + s * 40, 410, -640, 80, 190, 14); }
    box('#5b3420', 0, 110, -520, 520, 200, 140); box('#7a4a2b', 0, 222, -520, 560, 24, 170); box('#c1121f', -170, 250, -480, 70, 34, 60); box('#2b2f3a', 170, 262, -500, 80, 60, 14); box('#22262f', 0, 300, -640, 180, 330, 40);
    shelf(X(-0.95, -700), 300); shelf(X(0.95, -700), 300);
  } else if (name === 'dojo') {
    room('#e8d8b0', '#c9a060', '#b98f50');
    for (let x = -half(-735); x < half(-735); x += 190) { box('#5b3a22', x, 400, -736, 16, 800, 12); box('#f7f1de', x + 95, 420, -738, 160, 520, 8); for (const y of [300, 440, 580]) box('#5b3a22', x + 95, y, -730, 172, 8, 8); }
    box('#8a1c1c', 0, 640, -722, 200, 200, 8); ball('#f7f1de', 0, 640, -712, 55, 55); box('#5b3a22', 0, 780, -700, 1500, 34, 60);
    for (const f of [-0.85, 0.85]) { const x = X(f, -560); box('#5b3a22', x, 110, -560, 220, 20, 60); for (let i = -2; i <= 2; i++) { box('#8a5a33', x + i * 40, 190, -560, 12, 300, 12); ball('#dfe5ee', x + i * 40, 350, -560, 14, 30); } cyl('#a3122e', X(f * 0.62, -640), 330, -640, 40, 90); }
  } else if (name === 'bamboo') {
    ground('#6fae4a'); hills(['#4f8f4a', '#69a85a'], -3600, 700);
    for (let i = 0; i < 70; i++) { const z = R(-1900, -420), x = X(R(-1.35, 1.35), z), h = R(500, 1100), c = pick(['#7fbf3f', '#5fa53a', '#97cf4f']); for (let j = 0; j < h / 110; j++) cyl(j % 2 ? c : '#6c9a34', x, 55 + j * 110, z, 15, 104); for (let k = 0; k < 4; k++) box(c, x + R(-60, 60), h - R(0, 260), z, 90, 12, 24, [0, 0, R(-0.7, 0.7)]); }
    for (const f of [-0.9, 0.9]) { const x = X(f, -350); box('#8a93a3', x, 40, -350, 90, 80, 90); box('#aeb6c4', x, 120, -350, 60, 80, 60); ball('#fff2a8', x, 120, -310, 20); box('#8a93a3', x, 180, -350, 120, 40, 120); }
    flecks(['#97cf4f', '#5fa53a'], 500, 20, 8, 3);
  } else if (name === 'battlefield') {
    ground('#8a6a48'); hills(['#5b3f36', '#6b4a3a'], -3200, 700);
    for (let i = 0; i < 46; i++) { const z = R(-2200, -650), x = X(R(-1.35, 1.35), z); cyl('#4a3320', x, 140, z, 8, 280); box(pick(['#c1121f', '#2456c7', '#d9a62e', '#1b1b22']), x + 48, 245, z, 96, 66, 6); }
    for (let i = 0; i < 26; i++) { const z = R(-900, -160); ball(pick(['#6b5a4a', '#57483c']), X(pick([-1, 1]) * R(0.55, 1.3), z), 16, z, R(30, 90), R(22, 60)); }
    for (const [f, z] of [[-0.75, -750], [0.8, -900]]) { const x = X(f, z); box('#3a2a20', x, 40, z, 120, 40, 40, [0, 0.6, 0]); for (let i = 0; i < 7; i++) cone(pick(['#ff7a2f', '#ffd23f', '#e5484d']), x + R(-45, 45), R(75, 120), z, R(16, 30), R(60, 130)); for (let i = 0; i < 6; i++) ball('#4a3f44', x + R(-40, 40), 200 + i * 75, z - 40, 40 + i * 9); }
  } else if (name === 'livingroom') {
    room('#e9c9a5', '#a86f42', '#97623a');
    box('#8e2f45', 0, 3, -170, 760, 5, 420, null, flat); box('#e8b96a', 0, 6, -170, 640, 4, 320, null, flat); box('#8e2f45', 0, 8, -170, 560, 4, 250, null, flat);
    win(X(-0.55, -750), 470, '#17306b'); stars(0, 0);
    box('#2b2f3a', 0, 70, -600, 520, 140, 110); box('#111318', 0, 290, -620, 500, 290, 24); box('#4fc3ff', 0, 290, -604, 462, 254, 10);
    box('#57c246', 0, 205, -596, 462, 80, 6); box('#ffd23f', -90, 285, -594, 60, 60, 6); box('#e5484d', 110, 270, -594, 46, 92, 6); box('#ffffff', 40, 370, -594, 110, 34, 6);
    box('#22262f', 190, 158, -560, 90, 30, 60);
    const sx = X(0.82, -430); box('#3f6fb5', sx, 75, -430, 420, 100, 170); box('#35609f', sx, 180, -505, 420, 150, 60); for (const s of [-1, 1]) box('#35609f', sx + s * 215, 130, -430, 60, 130, 180); for (const s of [-1, 1]) box('#ffd23f', sx + s * 100, 165, -450, 110, 90, 40, [0, 0, s * 0.2]);
    xmas(X(-0.86, -450), -450, 1.15); for (let i = 0; i < 6; i++) gift(X(-0.86, -360) + R(-150, 160), 0, -360 + R(-40, 60), R(46, 84));
    const fx = X(0.55, -720); box('#b8553a', fx, 160, -715, 340, 320, 70); box('#1b1012', fx, 110, -675, 200, 200, 10); for (let i = 0; i < 9; i++) cone(pick(['#ff7a2f', '#ffd23f', '#e5484d']), fx + R(-70, 70), R(55, 95), -662, R(16, 30), R(60, 130)); box('#8a5a33', fx, 335, -700, 390, 30, 110); for (const s of [-1, 0, 1]) box(s ? '#e5484d' : '#35b36b', fx + s * 95, 270, -672, 48, 90, 12);
    for (let x = -half(-735); x < half(-735); x += 75) ball(pick(bright), x, 720 - Math.abs(Math.sin(x / 190)) * 60, -728, 14);
  } else if (name === 'bedroom') {
    room('#9fb8e8', '#8a5f3f', '#7d5436'); win(0, 450, '#14245a'); ball('#fff6c4', 55, 520, -716, 34);
    const bx = X(0.78, -440); box('#7a4a26', bx, 60, -440, 440, 80, 230); box('#ffffff', bx, 120, -440, 420, 50, 215); box('#e5484d', bx + 60, 150, -440, 300, 30, 225); box('#ffffff', bx - 150, 165, -470, 100, 45, 130); box('#7a4a26', bx - 230, 140, -440, 30, 260, 230);
    shelf(X(-0.7, -700), 360); shelf(X(-0.7, -700), 530);
    const lx = X(-0.9, -420); cyl('#5b3a22', lx, 70, -420, 40, 140); cyl('#ffd23f', lx, 190, -420, 60, 80); ball('#fff6c4', lx, 160, -400, 26);
  } else if (name === 'northpole') {
    ground('#e8f2ff'); stars(110, -2800);
    for (let i = 0; i < 26; i++) { const x = -2400 + i * 190; box(['#35e0a1', '#4fc3ff', '#b07cff'][i % 3], x, 1150 + Math.sin(i * 0.6) * 170, -3000, 120, 420, 10, [0, 0, 0.25], flat); }
    house(X(-0.72, -800), -800, 420, 280, '#c1121f', '#ffffff', 0.4); house(X(0.82, -900), -900, 360, 250, '#1f7a4a', '#ffffff', -0.4);
    xmas(0, -1150, 1.7); for (const f of [-0.95, -0.4, 0.45, 0.98]) candy(X(f, -380), -380, 0.75);
    for (let i = 0; i < 18; i++) { const z = R(-2400, -1300); pine(X(R(-1.4, 1.4), z), z, R(0.9, 1.5), true); }
    for (let i = 0; i < 7; i++) gift(X(pick([-1, 1]) * R(0.6, 0.95), -250), 0, -250 + R(-60, 60), R(44, 78));
    for (let i = 0; i < 90; i++) ball('#ffffff', X(R(-1.3, 1.3), -500), R(40, 900), R(-900, -100), R(4, 8), undefined, flat);
  } else if (name === 'toyshop') {
    room('#2f7a55', '#b9854f', '#a8763f'); for (let x = -half(-735); x < half(-735); x += 110) box('#c1121f', x, 900, -736, 40, 1800, 10);
    for (const f of [-0.62, 0, 0.62]) for (const y of [300, 470, 640]) shelf(X(f, -700), y);
    for (const f of [-0.75, 0.75]) { const x = X(f, -400); box('#c98f4f', x, 110, -400, 320, 26, 150); for (const s of [-1, 1]) box('#7a4a26', x + s * 140, 50, -400, 22, 100, 130); gift(x - 70, 123, -390, 66); gift(x + 70, 123, -400, 50); }
    for (let i = 0; i < 10; i++) gift(X(R(-1, 1), -620), 0, -620, R(50, 110));
  } else if (name === 'dragoncave') {
    ground('#4a3646'); box('#241722', 0, 900, -1300, 7000, 2400, 40, null, flat);
    for (let i = 0; i < 70; i++) { const z = R(-1200, -700); ball(pick(['#3d2a3a', '#4f3848', '#2f2030']), X(R(-1.4, 1.4), z), R(0, 120), z, R(80, 190)); }
    for (let i = 0; i < 26; i++) { const z = R(-1000, -450), h = R(160, 420); cone('#56404f', X(R(-1.3, 1.3), z), 900 - h / 2, z, R(30, 70), -h); }
    for (const f of [-0.6, 0.68]) { const x = X(f, -620); dome('#ffc933', x, -620, 280, 190); for (let i = 0; i < 130; i++) { const a = R(0, 6.28), r = R(0, 290); ball(pick(['#ffd84d', '#f2b134', '#ffe88a']), x + Math.cos(a) * r, Math.max(8, 180 * (1 - r / 290)), -620 + Math.sin(a) * r * 0.6, 17, 8); } for (let i = 0; i < 6; i++) ball(pick(bright), x + R(-170, 170), R(90, 200), -500, 22); }
    for (let i = 0; i < 16; i++) { const z = R(-560, -350); cone(pick(['#4fe0ff', '#b07cff', '#5dffb0']), X(pick([-1, 1]) * R(0.8, 1.2), z), 60, z, R(18, 34), R(90, 190)); }
  } else if (name === 'enchanted') {
    ground('#2f5a4a'); stars(90, -2800);
    for (let i = 0; i < 30; i++) { const z = R(-2200, -750), x = X(R(-1.3, 1.3), z), s = R(0.9, 1.6); cyl('#3a2a4a', x, 150 * s, z, 30 * s, 300 * s); for (const [dx, dy, r] of [[0, 340, 120], [-80, 290, 85], [85, 300, 80]]) ball(pick(['#2fb8a0', '#6a4fd0', '#d0509a']), x + dx * s, dy * s, z, r * s); }
    for (const [f, z, s] of [[-0.85, -420, 1.4], [0.9, -500, 1.8], [-0.45, -850, 1], [0.4, -700, 1.1], [1.1, -250, 0.8]]) { const x = X(f, z), c = pick(['#ff5d8f', '#4fc3ff', '#b07cff']); cyl('#f4ead8', x, 90 * s, z, 34 * s, 180 * s); ball(c, x, 195 * s, z, 140 * s, 75 * s); for (let i = 0; i < 6; i++) ball('#ffffff', x + R(-95, 95) * s, (230 + R(-15, 30)) * s, z + 60 * s, 14 * s); }
    for (let i = 0; i < 60; i++) ball(pick(['#fff6a0', '#a0fff0']), X(R(-1.2, 1.2), -450), R(40, 620), R(-800, -120), 6, undefined, flat);
  } else if (name === 'candyland') {
    ground('#ffc1e0'); box('#ffe9b0', 0, -28, 0, 520, 60, 2400, null, flat);
    for (const [f, z, r] of [[-0.8, -2600, 900], [0.75, -2900, 1100], [0, -3400, 1300]]) { dome('#c98a5a', X(f, z), z, r, r * 0.55, flat); ball('#ffffff', X(f, z), r * 0.54, z, r * 0.22, r * 0.12, flat); ball('#e5233d', X(f, z), r * 0.66, z, r * 0.08, r * 0.08, flat); }
    for (const [f, z, s] of [[-0.9, -450, 1.2], [0.92, -520, 1.4], [-0.5, -1100, 1.1], [0.55, -1300, 1.2]]) { const x = X(f, z); cyl('#ffffff', x, 150 * s, z, 14 * s, 300 * s); ['#e5233d', '#ffffff', '#3b82f6', '#ffd23f'].forEach((c, i) => ball(c, x, 340 * s, z + i * 14, (120 - i * 27) * s, (120 - i * 27) * s)); }
    for (const f of [-0.65, 0.66]) candy(X(f, -300), -300, 0.8);
    for (let i = 0; i < 30; i++) { const z = R(-800, -120); dome(pick(bright), X(pick([-1, 1]) * R(0.5, 1.25), z), z, R(25, 60), R(30, 70)); }
    for (let i = 0; i < 5; i++) cloud(X(R(-1.2, 1.2), -2400), R(800, 1600), -2400, R(80, 120));
  } else if (name === 'space') {
    ground('#5b6078'); stars(200, -2600);
    ball('#ff9a4a', X(-0.6, -2400), 900, -2400, 330, 330, flat); box('#ffe0b0', X(-0.6, -2400), 900, -2100, 920, 30, 20, [0, 0, 0.3], flat); ball('#4fb0ff', X(0.7, -2300), 1350, -2300, 170, 170, flat);
    for (let i = 0; i < 26; i++) { const z = R(-900, -130); dome('#4a4e64', X(R(-1.2, 1.2), z), z, R(40, 120), R(12, 34), flat); }
    const rx = X(0.8, -650); cyl('#eef2fa', rx, 220, -650, 90, 340); cone('#e5484d', rx, 480, -650, 90, 180); ball('#4fc3ff', rx, 260, -560, 34); for (const s of [-1, 1]) box('#e5484d', rx + s * 105, 80, -650, 70, 160, 20, [0, 0, s * 0.35]);
  } else if (name === 'underwater') {
    ground('#d9c48a'); box('#0a5a80', 0, 900, -1500, 8000, 2400, 30, null, flat);
    for (let i = 0; i < 46; i++) { const z = R(-1100, -350), x = X(R(-1.35, 1.35), z), c = pick(['#2f9a5a', '#57c27a', '#ff6f91', '#ffa64d', '#b07cff']), n = 4 + Math.floor(R(0, 6)); for (let j = 0; j < n; j++) ball(c, x + Math.sin(j * 0.9) * 22, 26 + j * 42, z, 26 - j, 30); }
    for (let i = 0; i < 16; i++) { const x = X(R(-1.2, 1.2), -650), y = R(220, 800), c = pick(bright), d = pick([-1, 1]); ball(c, x, y, -650, 44, 26); cone(c, x - d * 58, y, -650, 24, 40); ball('#ffffff', x + d * 26, y + 8, -620, 8); }
    for (let i = 0; i < 40; i++) ball('#cdf3ff', X(R(-1.2, 1.2), -500), R(60, 1000), R(-800, -200), R(5, 16));
  } else if (name === 'volcano') {
    ground('#3b2b2b'); dome('#4a2f2a', 0, -2400, 1150, 1000, flat); ball('#ff7a2f', 0, 1000, -2400, 270, 90, flat); for (let i = 0; i < 9; i++) ball(pick(['#6b5a5a', '#857272']), R(-220, 220), 1150 + i * 90, -2450, 140 + i * 12, 100, flat);
    for (let i = 0; i < 14; i++) box('#ff8a1f', R(-90, 90) + Math.sin(i) * 50, 940 - i * 68, -1300 - i * 3, 70, 90, 20, null, flat);
    for (const f of [-0.85, 0.85]) box('#ff7a2f', X(f, -450), 2, -450, 240, 5, 800, null, flat);
    for (let i = 0; i < 34; i++) { const z = R(-1100, -250); ball(pick(['#2b1f22', '#4a3538']), X(pick([-1, 1]) * R(0.55, 1.3), z), 20, z, R(35, 100), R(30, 90)); }
    for (let i = 0; i < 50; i++) ball(pick(['#ffd23f', '#ff7a2f']), X(R(-1.2, 1.2), -600), R(30, 800), R(-900, -200), R(4, 9), undefined, flat);
  } else if (name === 'skyisland') {
    ground('#62b847', -900);
    for (let i = 0; i < 16; i++) cloud(X(R(-1.4, 1.4), -1800), R(-60, 380), -1800 - R(0, 900), R(110, 190));
    for (const [f, y, z, r] of [[-0.7, 620, -1600, 250], [0.75, 880, -2000, 320], [0.15, 1200, -2600, 220]]) { const x = X(f, z); ball('#62b847', x, y, z, r, r * 0.22, flat); ball('#8a5a33', x, y - r * 0.3, z, r * 0.75, r * 0.4, flat); pine(x, z, 0.1); ball('#3fae3f', x, y + r * 0.45, z, r * 0.3, r * 0.3, flat); }
    for (const f of [-0.95, 0.95]) pine(X(f, -600), -600, 1.2);
    for (let i = 0; i < 70; i++) { const z = R(-700, D * 0.35); ball(pick(['#ffffff', '#ffd23f', '#ff7ab0']), X(R(-1.2, 1.2), z), 9, z, 8); }
  } else if (name === 'throneroom') {
    room('#8b8699', '#6f6a7d', '#646072'); box('#b01e3a', 0, 4, -100, 300, 6, 1500, null, flat);
    box('#d9a62e', 0, 40, -620, 420, 80, 180); box('#d9a62e', 0, 300, -690, 220, 460, 40); box('#b01e3a', 0, 280, -662, 160, 360, 16); for (const s of [-1, 0, 1]) ball('#ffd84d', s * 90, 560, -690, 34);
    for (const f of [-0.9, -0.5, 0.5, 0.9]) { const x = X(f, -640); cyl('#e9e4da', x, 420, -640, 55, 840); box('#b01e3a', x, 520, -575, 90, 300, 10); ball('#ffd23f', x, 540, -565, 22); }
    for (const f of [-0.72, 0.72]) win(X(f, -750), 620, '#4a78d0');
  } else if (name === 'gameworld') {
    ground('#57c23f');
    for (let gx = -12; gx < 12; gx++) for (let gz = -7; gz < 6; gz++) if ((gx + gz) & 1) box('#4bb035', gx * 130, 0, gz * 130, 130, 3, 130, null, flat);
    for (let i = 0; i < 26; i++) { const z = R(-2200, -700), x = X(R(-1.3, 1.3), z), n = 1 + Math.floor(R(0, 4)), c = pick(['#d9822b', '#c9631f']); for (let j = 0; j < n; j++) box(c, x, 70 + j * 140, z, 136, 136, 136); box('#57c23f', x, n * 140 + 12, z, 140, 24, 140); }
    for (const [x, y, c] of [[-270, 470, '#4fc3ff'], [-120, 560, '#ff5db1'], [250, 500, '#b07cff']]) { box(c, x, y, -520, 84, 84, 84, [0.6, 0.6, 0.78]); ball('#ffffff', x, y, -450, 16); }
    for (let i = 0; i < 9; i++) ball('#ffd23f', -320 + i * 80, 300 + Math.sin(i / 2.5) * 90, -700, 22, 30);
    for (const f of [-0.9, 0.9]) { const x = X(f, -420); box('#7a4cff', x, 110, -420, 60, 220, 60); box('#35e0ff', x, 250, -420, 120, 40, 90); ball('#ff5db1', x, 320, -420, 45); }
    for (let i = 0; i < 5; i++) cloud(X(R(-1.2, 1.2), -2500), R(700, 1500), -2500, R(80, 120));
  } else if (name === 'nightcity') {
    ground('#2a2d3d'); stars(100, -2900); ball('#fff6c4', X(0.6, -2800), 1500, -2800, 150, 150, flat);
    for (const [z, hh, step] of [[-1000, 560, 300], [-1800, 1000, 380]]) for (let x = -half(z) * 1.4; x < half(z) * 1.4; x += step) { const h = R(hh * 0.45, hh), w = step * 0.8; box(pick(['#1b2147', '#252b58', '#31245a']), x, h / 2, z, w, h, 200); for (let y = 80; y < h - 40; y += 90) for (const dx of [-0.25, 0.1]) if (R() > 0.45) box(pick(['#ffd98a', '#4fc3ff', '#ff7ac8']), x + dx * w + 20, y, z + 104, w * 0.18, 44, 6); }
    for (const f of [-0.92, 0.92]) { cyl('#3b404c', X(f, -380), 170, -380, 10, 340); ball('#fff2a8', X(f, -380), 355, -380, 34); }
  }
}
