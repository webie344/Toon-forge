/* Toonforge rideable vehicles: where people sit, which window they show in, where the door is, and how fast it goes.
   Coordinates are the object's own drawing space (base centre at 0,0, y up is negative), facing right.
   Seat kinds:  {x,y,d}      head centre + head size: the person shows through the window (clip)
                {x,feet,h}   open vehicle: a standing person of height h whose feet are at `feet` (clip cuts everything below). */
const rect = (x, y, w, h) => ({ r: [x, y, w, h] });
const ell = (cx, cy, rx, ry) => ({ e: [cx, cy, rx, ry] });
const above = (y) => ({ r: [-400, -700, 800, 700 + y] });          // everything above the line y
const carWin = (len) => { const h = len / 2; return [{ p: [[-0.28 * h, -88], [-0.5 * h, -58], [0.02 * h, -58], [0.02 * h, -88]] }, { p: [[0.08 * h, -88], [0.08 * h, -58], [0.56 * h, -58], [0.3 * h, -88]] }]; };
const carRide = (len, door = '#e5484d', seats = 2) => { const h = len / 2, all = [{ x: 0.32 * h, y: -74, d: 27 }, { x: -0.14 * h, y: -74, d: 27 }, { x: -0.34 * h, y: -74, d: 25 }]; return { seats: all.slice(0, seats), clip: carWin(len), door: { x: -0.4 * h, y: -58, w: 0.5 * h, h: 34, col: door }, speed: 330 }; };
const busSeats = (x0, step, n, y) => Array.from({ length: n }, (_, i) => ({ x: x0 - i * step, y, d: 26 }));

export const RIDES = {
  race_car: { seats: [{ x: 0, y: -66, d: 26 }], clip: [rect(-24, -96, 50, 46)], door: null, speed: 620 },
  race_car_blue: { seats: [{ x: 0, y: -66, d: 26 }], clip: [rect(-24, -96, 50, 46)], door: null, speed: 620 },
  race_car_yellow: { seats: [{ x: 0, y: -66, d: 26 }], clip: [rect(-24, -96, 50, 46)], door: null, speed: 620 },
  car: carRide(200), taxi: carRide(200, '#ffc933'), police_car: carRide(200, '#f4f6fa'), jeep: { ...carRide(190, '#6b8e23'), speed: 300 }, limo: { ...carRide(300, '#1f232e', 3), speed: 300 },
  pickup: { seats: [{ x: 42, y: -78, d: 26 }, { x: 16, y: -78, d: 24 }], clip: [{ p: [[0, -92], [0, -66], [66, -66], [46, -92]] }], door: { x: 0, y: -66, w: 62, h: 30, col: '#c0392b' }, speed: 320 },
  van: { seats: [{ x: 82, y: -90, d: 26 }, { x: 30, y: -90, d: 26 }, { x: -20, y: -90, d: 26 }, { x: -70, y: -90, d: 26 }], clip: [{ p: [[62, -108], [62, -72], [106, -72], [98, -108]] }, rect(-92, -104, 42, 32), rect(-42, -104, 42, 32), rect(8, -104, 42, 32)], door: { x: 10, y: -104, w: 46, h: 70, col: '#6a4be0' }, speed: 300 },
  ambulance: { seats: [{ x: 90, y: -90, d: 22 }, { x: 68, y: -90, d: 22 }], clip: [{ p: [[55, -106], [55, -74], [111, -74], [91, -106]] }], door: { x: 52, y: -74, w: 60, h: 34, col: '#ffffff' }, speed: 340 },
  fire_truck: { seats: [{ x: 112, y: -90, d: 24 }, { x: 84, y: -90, d: 24 }], clip: [{ p: [[64, -106], [64, -74], [136, -74], [116, -106]] }], door: { x: 62, y: -74, w: 76, h: 34, col: '#e5484d' }, speed: 300 },
  truck: { seats: [{ x: 104, y: -90, d: 24 }, { x: 78, y: -90, d: 24 }], clip: [{ p: [[62, -106], [62, -74], [126, -74], [106, -106]] }], door: { x: 60, y: -74, w: 70, h: 34, col: '#3b82f6' }, speed: 260 },
  bus: { seats: [{ x: 125, y: -108, d: 28 }, ...busSeats(95, 52, 5, -109)], clip: [rect(106, -126, 34, 34), ...[0, 1, 2, 3, 4].map((i) => rect(-134 + i * 52, -126, 42, 34))], door: { x: 106, y: -126, w: 34, h: 84, col: '#2f68c8' }, speed: 260 },
  school_bus: { seats: [{ x: 125, y: -110, d: 28 }, ...busSeats(86, 50, 5, -111)], clip: [rect(106, -126, 34, 34), ...[0, 1, 2, 3, 4].map((i) => rect(-134 + i * 50, -126, 40, 30))], door: { x: 106, y: -126, w: 34, h: 80, col: '#e0a800' }, speed: 240 },
  tractor: { seats: [{ x: -34, y: -100, d: 28 }], clip: [rect(-64, -120, 58, 38)], door: null, speed: 150 },
  motorbike: { seats: [{ x: -30, feet: -50, h: 94 }, { x: -60, feet: -46, h: 88 }], clip: [above(-58)], door: null, speed: 380 },
  bicycle: { seats: [{ x: -14, feet: -76, h: 108 }], clip: [above(-90)], door: null, speed: 160 },
  tricycle: { seats: [{ x: 44, y: -96, d: 26 }, { x: -14, y: -94, d: 26 }, { x: -40, y: -94, d: 26 }], clip: [rect(22, -112, 44, 36), rect(-54, -112, 70, 36)], door: { x: -54, y: -76, w: 76, h: 32, col: '#e0a800' }, speed: 240 },
  horse_cart: { seats: [{ x: -52, feet: -78, h: 104 }, { x: -96, feet: -78, h: 100 }, { x: -128, feet: -78, h: 100 }], clip: [above(-74)], door: null, speed: 180 },
  plane: { seats: [{ x: 116, y: -12, d: 18 }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ x: 38 - i * 22, y: -11, d: 15 }))], clip: [rect(100, -22, 38, 22), ...[0, 1, 2, 3, 4, 5].map((i) => rect(30 - i * 22, -22, 16, 20))], door: { x: 66, y: -26, w: 22, h: 44, col: '#dfe6f0' }, speed: 700, land: 52, air: 250 },
  helicopter: { seats: [{ x: 46, y: -82, d: 22 }, { x: 14, y: -82, d: 22 }], clip: [ell(28, -80, 38, 26)], door: null, speed: 420, land: -22, air: 110 },
  boat: { seats: [{ x: -30, feet: -36, h: 100 }, { x: 14, feet: -36, h: 100 }, { x: 56, feet: -36, h: 100 }], clip: [above(-34)], door: null, speed: 130 },
  speedboat: { seats: [{ x: 28, feet: -44, h: 100 }, { x: -6, feet: -34, h: 100 }, { x: -44, feet: -34, h: 100 }], clip: [above(-30)], door: null, speed: 400 },
  ship: { seats: [{ x: 140, feet: -100, h: 100 }, { x: 108, feet: -100, h: 100 }, { x: -150, feet: -100, h: 100 }, { x: -124, feet: -100, h: 100 }], clip: [above(-98)], door: null, speed: 110 },
  cargo_ship: { seats: [{ x: 156, y: -130, d: 22 }, { x: 132, y: -130, d: 22 }, { x: -150, feet: -56, h: 90 }], clip: [rect(120, -142, 74, 26), above(-54)], door: null, speed: 100 },
  submarine: { seats: [{ x: 5, y: -98, d: 24 }, { x: -92, y: -50, d: 22 }, { x: -56, y: -50, d: 22 }, { x: 56, y: -50, d: 22 }], clip: [rect(-14, -116, 36, 30), ell(-92, -50, 12, 12), ell(-56, -50, 12, 12), ell(56, -50, 12, 12)], door: null, speed: 120 },
  hot_air_balloon: { seats: [{ x: -16, feet: -50, h: 96 }, { x: 16, feet: -50, h: 96 }], clip: [above(-48)], door: null, speed: 70, land: 0, air: 180 },
  rocket: { seats: [{ x: 0, y: -150, d: 22 }], clip: [ell(0, -150, 14, 14)], door: { x: -16, y: -92, w: 32, h: 52, col: '#dfe6f0' }, speed: 600, land: 0, air: 360 },
  ufo: { seats: [{ x: 0, y: -36, d: 28 }], clip: [ell(0, -24, 30, 26)], door: null, speed: 500, land: 26, air: 280 },
  train: { seats: [{ x: 14, y: -80, d: 26 }, ...[0, 1, 2].map((i) => ({ x: -148 + i * 46, y: -81, d: 24 }))], clip: [rect(-6, -98, 40, 36), ...[0, 1, 2].map((i) => rect(-166 + i * 46, -96, 36, 30))], door: { x: -180, y: -104, w: 18, h: 76, col: '#2f68c8' }, speed: 520 },
};
export const RIDE_IDS = Object.keys(RIDES);

/* local rectangle/ellipse/polygon -> list of [x,y] points */
export function clipPoints(shape) {
  if (shape.p) return shape.p;
  if (shape.r) { const [x, y, w, h] = shape.r; return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; }
  const [cx, cy, rx, ry] = shape.e; return Array.from({ length: 18 }, (_, i) => [cx + Math.cos(i * Math.PI / 9) * rx, cy + Math.sin(i * Math.PI / 9) * ry]);
}

/* an opening door drawn over the vehicle (local coordinates, k = 0 closed .. 1 wide open) */
export function drawDoor(c, door, k) {
  if (!door || k < 0.03) return;
  const { x, y, w, h, col } = door, ink = '#2c3347';
  c.save(); c.lineJoin = 'round';
  c.fillStyle = 'rgba(25,20,35,.92)'; c.fillRect(x, y, w, h);
  const fw = w * (1 - 0.62 * k), hx = x + w;                       // hinged at the front (right) edge, swings out and shrinks
  c.beginPath(); c.moveTo(hx, y); c.lineTo(hx - fw, y - 8 * k); c.lineTo(hx - fw, y + h - 2 * k); c.lineTo(hx, y + h); c.closePath();
  c.fillStyle = col || '#ccc'; c.fill(); c.strokeStyle = ink; c.lineWidth = 3; c.stroke();
  c.fillStyle = 'rgba(190,225,245,.75)'; c.beginPath(); c.moveTo(hx - 3, y + 4); c.lineTo(hx - fw + 3, y + 1); c.lineTo(hx - fw + 3, y + h * 0.4); c.lineTo(hx - 3, y + h * 0.42); c.closePath(); c.fill();
  c.restore();
}
