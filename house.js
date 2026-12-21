/* Toonforge houses: a cutaway ("dolly house") home with rooms side by side, optional upstairs, stairs and doors that
   swing open when someone walks through. Pure layout + painting; the Stage moves the people. */
const { sin, abs, max, min, PI } = Math;
export const ROOM_TYPES = {
  hall: { wall: '#e8d8bf', floor: '#b98a56', label: 'Hall' }, living: { wall: '#f1c8b4', floor: '#c9915a', label: 'Living room' }, kitchen: { wall: '#bfe0d2', floor: '#d9d3c4', label: 'Kitchen' },
  bedroom: { wall: '#c9c4ee', floor: '#b98a56', label: 'Bedroom' }, bathroom: { wall: '#bfe4f4', floor: '#e8eef3', label: 'Bathroom' }, office: { wall: '#d4dcc0', floor: '#a97c50', label: 'Office' },
  dining: { wall: '#f4dca0', floor: '#c18a52', label: 'Dining room' }, kids: { wall: '#ffd6e5', floor: '#d6a56b', label: "Kids' room" }, garage: { wall: '#c3c9d3', floor: '#8a93a3', label: 'Garage' },
};
export const ROOM_WORDS = Object.keys(ROOM_TYPES);
const ALIAS = { living_room: 'living', lounge: 'living', sitting_room: 'living', parlour: 'living', parlor: 'living', bed: 'bedroom', bath: 'bathroom', toilet: 'bathroom', entrance: 'hall', hallway: 'hall', corridor: 'hall', study: 'office', dining_room: 'dining', kid: 'kids', kids_room: 'kids', nursery: 'kids' };
export const normRoom = (v) => { const k = String(v || '').toLowerCase().trim().replace(/[\s-]+/g, '_'); return ROOM_TYPES[k] ? k : ALIAS[k] || null; };
const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;|]/) : []).map(normRoom).filter(Boolean);
export function normHouse(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rooms = list(raw.rooms).slice(0, 4); if (!rooms.length) return null;
  let up = list(raw.upstairs || raw.upper || raw.floor2).slice(0, rooms.length);
  if (up.length && rooms[0] !== 'hall') rooms.splice(0, 1, 'hall');           // the stairs live in the hall
  return { rooms, upstairs: up, view: raw.view === 'cutaway' ? 'cutaway' : 'real', style: ['cozy', 'modern', 'village'].includes(raw.style) ? raw.style : 'cozy' };
}
export const MOVE_WORDS = ['outside', 'garden', 'door', 'front_door', 'upstairs', 'downstairs', 'ground', 'stairs'];
export const isHouseMove = (house, mv) => { const k = String(mv || '').toLowerCase().replace(/[\s-]+/g, '_'); return !!house && (MOVE_WORDS.includes(k) || !!normRoom(k)); };

export function layoutHouse(h, W, H, gy) {
  const n = h.rooms.length, floors = h.upstairs.length ? 2 : 1;
  const x0 = Math.round(W * (W < 900 ? 0.12 : 0.2)), x1 = Math.round(W * 0.97), rw = (x1 - x0) / n, rh = Math.min(300, (gy - 70) / floors);
  const rooms = [];
  h.rooms.forEach((type, i) => rooms.push({ type, floor: 0, col: i, x: x0 + i * rw, w: rw }));
  h.upstairs.forEach((type, i) => rooms.push({ type, floor: 1, col: i, x: x0 + i * rw, w: rw }));
  const doors = [{ x: x0, floor: 0, k: 0, front: true }];
  for (let f = 0; f < floors; f++) for (let i = 1; i < n; i++) if (rooms.some((r) => r.floor === f && r.col === i) && rooms.some((r) => r.floor === f && r.col === i - 1)) doors.push({ x: x0 + i * rw, floor: f, k: 0 });
  const stairs = floors > 1 ? { xb: x0 + rw * 0.2, xt: x0 + rw * 0.78 } : null;
  const geo = { x0, x1, rw, rh, n, floors, gy, rooms, doors, stairs, style: h.style, view: h.view || 'real', W, H, sf: Math.min(1.1, rw / 360) };
  geo.find = (name) => {
    const k = String(name || '').toLowerCase().replace(/[\s-]+/g, '_');
    if (k === 'outside' || k === 'garden' || k === 'door' || k === 'front_door') return { x: x0 - 80, floor: 0, outside: true };
    if (k === 'upstairs') { const r = rooms.find((q) => q.floor === 1); return r ? { x: r.x + r.w / 2, floor: 1 } : null; }
    if (k === 'downstairs' || k === 'ground') { const r = rooms.find((q) => q.floor === 0); return r ? { x: r.x + r.w / 2, floor: 0 } : null; }
    if (k === 'stairs') return stairs ? { x: stairs.xb, floor: 0 } : null;
    const t = normRoom(k), r = rooms.find((q) => q.type === t); return r ? { x: r.x + r.w / 2, floor: r.floor } : null;
  };
  return geo;
}

/* ---------- painting (local helper kit) ---------- */
const rect = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
const shade = (hex, a) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

// what stands in each room: [object, centre as fraction of the room width, scale, lift in px (for wall items)]
export const FURN = {
  hall: [['plant', 0.9, 0.9, 0], ['coat_stand', 0.62, 0.9, 0], ['rug', 0.5, 1, 0], ['wall_clock', 0.42, 0.55, 150]],
  living: [['window_frame', 0.2, 0.6, 40], ['sofa', 0.5, 0.6, 0], ['tv', 0.84, 0.5, 0], ['plant', 0.08, 0.8, 0], ['rug', 0.5, 1, 0]],
  kitchen: [['fridge', 0.1, 0.9, 0], ['stove', 0.3, 0.8, 0], ['sink', 0.5, 0.8, 0], ['window_frame', 0.5, 0.5, 120], ['table', 0.8, 0.55, 0], ['chair', 0.66, 0.55, 0]],
  bedroom: [['window_frame', 0.14, 0.55, 50], ['bed', 0.45, 0.7, 0], ['lamp_floor', 0.74, 0.8, 0], ['wardrobe', 0.9, 0.9, 0], ['rug', 0.5, 0.8, 0]],
  bathroom: [['bathtub', 0.3, 0.8, 0], ['toilet', 0.62, 0.8, 0], ['sink', 0.86, 0.7, 0], ['window_frame', 0.5, 0.45, 150]],
  office: [['bookshelf', 0.12, 0.85, 0], ['desk', 0.5, 0.9, 0], ['computer', 0.5, 0.7, 62], ['chair', 0.72, 0.6, 0], ['picture_frame', 0.8, 0.6, 150]],
  dining: [['picture_frame', 0.5, 0.7, 150], ['table', 0.5, 1, 0], ['chair', 0.25, 0.6, 0], ['chair', 0.75, 0.6, 0], ['plant', 0.92, 0.8, 0]],
  kids: [['bed', 0.28, 0.55, 0], ['teddy_bear', 0.62, 0.55, 0], ['football', 0.8, 0.5, 0], ['drum', 0.92, 0.5, 0], ['window_frame', 0.6, 0.45, 100]],
  garage: [['car', 0.5, 0.62, 0], ['toolbox', 0.9, 0.5, 0], ['ladder', 0.08, 0.7, 0]],
};

export function drawHouse(c, geo, t, drawObject) {
  const { x0, x1, rw, rh, gy, floors, rooms, doors, stairs } = geo, top = gy - rh * floors, T = 12;
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  // garden ground strip and porch step
  rect(c, 0, gy, x0, 40, '#6bbf5e'); rect(c, x0 - 70, gy, 70, 10, '#c9c4b4'); rect(c, x0 - 52, gy - 8, 52, 8, '#b5ae9c');
  // rooms: wallpaper, floor, skirting, furniture
  for (const r of rooms) {
    const def = ROOM_TYPES[r.type], fy = gy - r.floor * rh, ry = fy - rh;
    rect(c, r.x, ry, r.w, rh, def.wall);
    const g = c.createLinearGradient(0, ry, 0, fy); g.addColorStop(0, 'rgba(0,0,0,.14)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.05)'); c.fillStyle = g; c.fillRect(r.x, ry, r.w, rh);
    c.strokeStyle = 'rgba(0,0,0,.05)'; c.lineWidth = 2; for (let x = r.x + 22; x < r.x + r.w; x += 44) { c.beginPath(); c.moveTo(x, ry + 6); c.lineTo(x, fy - 30); c.stroke(); }
    rect(c, r.x, fy - 24, r.w, 24, def.floor); rect(c, r.x, fy - 26, r.w, 4, shade(def.floor, -0.3));
    c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 1.5; for (let x = r.x; x < r.x + r.w; x += 38) { c.beginPath(); c.moveTo(x, fy - 22); c.lineTo(x, fy); c.stroke(); }
    // furniture sits on the floor line
    for (const [obj, fx, s, lift] of FURN[r.type] || []) { if (obj === 'rug') { c.fillStyle = 'rgba(180,70,70,.55)'; c.beginPath(); c.ellipse(r.x + r.w * fx, fy - 8, r.w * 0.3 * s, 9, 0, 0, PI * 2); c.fill(); continue; } c.save(); c.translate(0, -lift * geo.sf * 1.0); drawObject(c, obj, r.x + r.w * fx, fy - 12, s * geo.sf * 1.0, t, { moving: false, _noShadow: true }); c.restore(); }
  }
  // stairs in the hall, going up to the landing above
  if (stairs) {
    const n = 11, sx = stairs.xb - 34, ex = stairs.xt + 4, dy = (rh - 6) / n, dx = (ex - sx) / n;
    c.fillStyle = '#7d5a36'; c.beginPath(); c.moveTo(sx, gy - 24); for (let i = 0; i < n; i++) { c.lineTo(sx + dx * i, gy - 24 - dy * (i + 1)); c.lineTo(sx + dx * (i + 1), gy - 24 - dy * (i + 1)); } c.lineTo(ex, gy - 24); c.closePath(); c.fill(); c.strokeStyle = '#2c3347'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = '#c9a070'; c.lineWidth = 4; c.beginPath(); c.moveTo(sx, gy - 24 - 64); c.lineTo(ex + 4, gy - 24 - rh + 56); c.stroke();
  }
  // floor slabs and ceiling
  for (let f = 0; f <= floors; f++) { const y = gy - f * rh; if (f === 0) { rect(c, x0 - T, y, x1 - x0 + 2 * T, 18, '#4a3f36'); rect(c, x0 - T, y + 18, x1 - x0 + 2 * T, 26, '#6b5a4a'); } else { const slabX = f === floors ? x0 - T : x0 - T; rect(c, slabX, y - 7, x1 - x0 + 2 * T, 14, '#5a4b3d'); } }
  // outer + inner walls with door openings
  const wallH = rh * floors, doorH = Math.min(158, rh * 0.62), doorW = 54;
  const wallAt = (x, f, front) => {
    const fy = gy - f * rh, ry = fy - rh, d = doors.find((q) => q.x === x && q.floor === f), tone = front ? '#d9c9a8' : '#cdbb99';
    if (!d) { rect(c, x - T / 2, ry, T, rh, tone); c.strokeStyle = '#2c3347'; c.lineWidth = 2.5; c.strokeRect(x - T / 2, ry, T, rh); return; }
    const k = d.k, dx = x - doorW / 2;
    rect(c, x - T / 2, ry, T, fy - doorH - ry, tone); rect(c, x - T / 2, fy - doorH, (T - doorW) / 2 > 0 ? 0 : 0, 0, tone);
    // posts on both sides of the opening
    rect(c, dx - 8, fy - doorH, 8, doorH, tone); rect(c, dx + doorW, fy - doorH, 8, doorH, tone); rect(c, dx - 8, fy - doorH - 10, doorW + 16, 10, '#8a6a3f');
    if (k > 0.05) { c.fillStyle = 'rgba(255,236,190,.92)'; c.fillRect(dx, fy - doorH, doorW, doorH); }
    const pw = doorW * (1 - 0.85 * k);
    c.beginPath(); c.moveTo(dx, fy - doorH); c.lineTo(dx + pw, fy - doorH + 6 * k); c.lineTo(dx + pw, fy - 4 * k); c.lineTo(dx, fy); c.closePath(); c.fillStyle = front ? '#a0522d' : '#a56a38'; c.fill(); c.strokeStyle = '#2c3347'; c.lineWidth = 3; c.stroke();
    if (pw > 12) { c.fillStyle = '#ffc933'; c.beginPath(); c.arc(dx + pw - 8, fy - doorH * 0.5, 4, 0, PI * 2); c.fill(); }
  };
  for (const d of doors) wallAt(d.x, d.floor, d.front);
  for (let f = 0; f < floors; f++) { // closed wall pieces where there is no door (right outer wall, missing neighbours)
    const fy = gy - f * rh; if (!doors.some((q) => q.x === x1 && q.floor === f)) wallAt(x1, f, false);
  }
  for (let i = 1; i < geo.n; i++) for (let f = 0; f < floors; f++) { const x = x0 + i * rw; if (!doors.some((q) => q.x === x && q.floor === f)) wallAt(x, f, false); }
  for (let f = 1; f < floors; f++) if (!rooms.some((q) => q.floor === f && q.col === 0)) wallAt(x0, f, true);
  // roof
  const rt = top;
  c.beginPath(); c.moveTo(x0 - 40, rt - 4); c.lineTo(x0 + (x1 - x0) * 0.5, rt - 92); c.lineTo(x1 + 40, rt - 4); c.closePath(); c.fillStyle = geo.style === 'village' ? '#d9a441' : geo.style === 'modern' ? '#5a6275' : '#c0463f'; c.fill(); c.strokeStyle = '#2c3347'; c.lineWidth = 4; c.stroke();
  rect(c, x0 + (x1 - x0) * 0.72, rt - 108, 30, 70, '#9b5a3c'); c.strokeStyle = '#2c3347'; c.lineWidth = 3; c.strokeRect(x0 + (x1 - x0) * 0.72, rt - 108, 30, 70);
  c.restore();
}
