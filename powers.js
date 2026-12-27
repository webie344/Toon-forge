/* Toonforge super powers drawn over the 3D actors: dragon fire and frost breath, super-speed streaks,
   the shockwave of a super-strength smash and the glow around a flying hero. */
const { sin, cos, PI, min, max, abs } = Math;
const hash = (n) => { const s = sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

const FIRE = [[255, 255, 225], [255, 226, 90], [255, 140, 30], [225, 55, 15], [90, 40, 35]];
const FROST = [[255, 255, 255], [200, 242, 255], [120, 205, 255], [70, 140, 235], [60, 80, 150]];
const mix = (pal, u) => { const k = min(0.999, max(0, u)) * (pal.length - 1), i = Math.floor(k), f = k - i; return pal[i].map((v, j) => Math.round(v + (pal[i + 1][j] - v) * f)); };

/** a roaring cone of flame from (x, y) towards (tx, ty); t = seconds since the breath began, r = head radius */
export function drawBreath(ctx, x, y, tx, ty, t, r, frost) {
  const grow = min(1, t / 0.25), fade = max(0, min(1, (2.0 - t) / 0.35)); if (fade <= 0) return;
  const dx = tx - x, dy = ty - y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, len = L * grow, pal = frost ? FROST : FIRE;
  ctx.save();
  const glow = ctx.createRadialGradient(x + ux * len * 0.6, y + uy * len * 0.6, 0, x + ux * len * 0.6, y + uy * len * 0.6, len * 0.75);
  glow.addColorStop(0, frost ? `rgba(120,200,255,${0.35 * fade})` : `rgba(255,150,40,${0.4 * fade})`); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = glow; ctx.fillRect(x - len * 1.6, y - len * 1.6, len * 3.2, len * 3.2);
  const N = 150;
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over';
    for (let i = 0; i < N; i++) {
      const u = (t * 1.9 + hash(i)) % 1; if (u * len > t * 1500) continue;
      const side = (hash(i + 7) - 0.5) * 2, wob = sin(t * 14 + i) * 0.12, off = side * u * len * 0.24 + wob * u * r, rise = u * u * r * (frost ? -0.2 : 0.9);
      const px = x + ux * u * len - uy * off, py = y + uy * u * len + ux * off - rise, rad = r * (0.16 + u * 0.62) * (pass ? 0.55 : 1);
      const c = mix(pal, pass ? u * 0.55 : u * 1.05);
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${fade * (pass ? 0.5 : 0.85) * (1 - u * 0.55)})`;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, PI * 2); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 26; i++) { const u = (t * 1.1 + hash(i + 31)) % 1; ctx.fillStyle = frost ? `rgba(230,250,255,${fade * (1 - u)})` : `rgba(255,${180 + (i % 3) * 30},60,${fade * (1 - u)})`; const s = r * 0.09; ctx.fillRect(x + ux * u * len * 1.1 - uy * (hash(i) - 0.5) * u * len * 0.6, y + uy * u * len * 1.1 + ux * (hash(i) - 0.5) * u * len * 0.6 - u * r, s, s); }
  ctx.restore();
}

/** white streaks and dust behind a speedster; dir = +1 running right */
export function drawSpeed(ctx, x, y, h, dir, t, color) {
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const yy = y - h * (0.08 + hash(i) * 0.86), l = h * (0.35 + hash(i + 3) * 0.8), back = h * 0.22 + ((t * 9 + hash(i + 9)) % 1) * h * 0.5, x0 = x - dir * back;
    const g = ctx.createLinearGradient(x0, yy, x0 - dir * l, yy); g.addColorStop(0, i % 3 ? 'rgba(255,255,255,.95)' : color); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 2 + hash(i + 5) * h * 0.022; ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 - dir * l, yy); ctx.stroke();
  }
  for (let i = 0; i < 9; i++) { const u = (t * 2.4 + i / 9) % 1; ctx.fillStyle = `rgba(230,215,190,${0.7 * (1 - u)})`; ctx.beginPath(); ctx.arc(x - dir * (h * 0.15 + u * h * 0.9), y - u * h * 0.14 * (1 + hash(i)), h * (0.04 + u * 0.09), 0, PI * 2); ctx.fill(); }
  ctx.restore();
}

/** the ground bursts where a super punch lands; t = seconds since impact */
export function drawSmash(ctx, x, y, h, t) {
  if (t < 0 || t > 1.1) return;
  ctx.save();
  for (let k = 0; k < 3; k++) { const u = t / 0.8 - k * 0.13; if (u <= 0 || u > 1) continue; ctx.strokeStyle = `rgba(255,${240 - k * 40},${190 - k * 60},${1 - u})`; ctx.lineWidth = h * 0.06 * (1 - u) + 2; ctx.beginPath(); ctx.ellipse(x, y, h * (0.2 + u * 1.7), h * (0.05 + u * 0.36), 0, 0, PI * 2); ctx.stroke(); }
  ctx.strokeStyle = `rgba(30,20,20,${max(0, 1 - t)})`; ctx.lineWidth = 4;
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, rr = h * (0.5 + hash(i) * 0.5); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + cos(a) * rr * 0.5 + h * 0.06, y + sin(a) * rr * 0.12); ctx.lineTo(x + cos(a) * rr, y + sin(a) * rr * 0.22); ctx.stroke(); }
  for (let i = 0; i < 18; i++) { const a = PI * (0.08 + 0.84 * hash(i + 2)), v = h * (1.3 + hash(i + 11) * 1.7), px = x + cos(a) * v * t, py = y - sin(a) * v * t + h * 3.2 * t * t, s = h * (0.035 + hash(i + 4) * 0.06); if (py > y + h * 0.1) continue; ctx.save(); ctx.translate(px, py); ctx.rotate(t * 8 + i); ctx.fillStyle = i % 2 ? '#8a7668' : '#5f5048'; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore(); }
  ctx.restore();
}

/** soft glow and rising sparks under a hero who is off the ground */
export function drawAura(ctx, x, y, h, t, color) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 12; i++) { const u = (t * 1.3 + i / 12) % 1; ctx.globalAlpha = (1 - u) * 0.75; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + (hash(i) - 0.5) * h * 0.36, y + u * h * 0.55, h * 0.026 * (1 - u * 0.5), 0, PI * 2); ctx.fill(); }
  ctx.restore();
}
