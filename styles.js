/* Art styles for the whole cartoon. The world (backdrop, props, characters) is drawn to an offscreen canvas, restyled here,
   then captions, cards and effects are drawn on top so text stays crisp. 'stickman' replaces the puppets with line figures. */
export const STYLE_INFO = {
  puppet: 'the default look: little 3D puppets in a bright cartoon world',
  stickman: 'black-and-white stick figures on a pale hand-drawn world, like viral stickman animations',
  comic: 'bold comic-book colours with halftone dots',
  sketch: 'pencil sketch on paper',
  noir: 'black-and-white film noir with deep shadows and film grain',
  pixel: 'chunky retro pixel art',
  neon: 'glowing neon colours on a dark, electric world',
  retro: 'old VHS tape: faded colours, scanlines',
  dream: 'soft glowing pastel dream',
  storybook: 'warm watercolour picture-book on textured paper',
};
export const STYLE_NAMES = Object.keys(STYLE_INFO);
export const needsWorldCanvas = (s) => !!s && s !== 'puppet';

const cache = {};
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function noise(w = 256, h = 256) { if (cache.noise) return cache.noise; const c = mk(w, h), g = c.getContext('2d'), d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return (cache.noise = c); }
function dots() { if (cache.dots) return cache.dots; const c = mk(8, 8), g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.arc(4, 4, 1.7, 0, 7); g.fill(); return (cache.dots = c); }
function lines() { if (cache.lines) return cache.lines; const c = mk(4, 4), g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 4, 1.4); return (cache.lines = c); }
const hasFilter = (ctx) => 'filter' in ctx;
function draw(ctx, src, W, H, filter, grayFallback) {
  ctx.save();
  if (filter && hasFilter(ctx)) { ctx.filter = filter; ctx.drawImage(src, 0, 0, W, H); } else {
    ctx.drawImage(src, 0, 0, W, H);
    if (grayFallback) { ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H); }
  }
  ctx.restore();
}
function grain(ctx, W, H, a, t) { ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'overlay'; const n = noise(); ctx.drawImage(n, -((t * 997) % 200), -((t * 613) % 200), W + 256, H + 256); ctx.restore(); }
function vignette(ctx, W, H, a) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function glow(ctx, src, W, H, a, mode = 'screen') { const k = cache.glow || (cache.glow = mk(160, 90)), g = k.getContext('2d'); g.clearRect(0, 0, 160, 90); g.drawImage(src, 0, 0, 160, 90); ctx.save(); ctx.globalCompositeOperation = mode; ctx.globalAlpha = a; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(k, 0, 0, W, H); ctx.restore(); }

export function applyStyle(ctx, src, W, H, style, t) {
  switch (style) {
    case 'stickman': draw(ctx, src, W, H, 'grayscale(1) brightness(1.3) contrast(.7)', true); break;
    case 'comic': {
      draw(ctx, src, W, H, 'contrast(1.28) saturate(1.7)');
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = ctx.createPattern(dots(), 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore(); break;
    }
    case 'sketch': {
      draw(ctx, src, W, H, 'grayscale(1) contrast(1.7) brightness(1.1)', true);
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#f1e8d2'; ctx.fillRect(0, 0, W, H); ctx.restore(); grain(ctx, W, H, 0.22, 0); break;
    }
    case 'noir': { draw(ctx, src, W, H, 'grayscale(1) contrast(1.6) brightness(.8)', true); vignette(ctx, W, H, 0.7); grain(ctx, W, H, 0.3, t); break; }
    case 'pixel': {
      const k = cache.pix || (cache.pix = mk(W / 5 | 0, H / 5 | 0)), g = k.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(src, 0, 0, k.width, k.height);
      ctx.save(); ctx.imageSmoothingEnabled = false; if (hasFilter(ctx)) ctx.filter = 'contrast(1.2) saturate(1.35)'; ctx.drawImage(k, 0, 0, W, H); ctx.restore(); break;
    }
    case 'neon': { draw(ctx, src, W, H, 'saturate(1.9) contrast(1.4) brightness(.72)'); glow(ctx, src, W, H, 0.7, 'lighter'); ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(70,40,140,.45)'; ctx.fillRect(0, 0, W, H); ctx.restore(); vignette(ctx, W, H, 0.55); break; }
    case 'retro': {
      draw(ctx, src, W, H, 'sepia(.5) saturate(1.3) contrast(1.1) brightness(.95)');
      ctx.save(); ctx.fillStyle = ctx.createPattern(lines(), 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore();
      ctx.save(); ctx.globalAlpha = 0.16; ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(src, 4 + Math.sin(t * 7) * 2, 0, W, H); ctx.restore(); vignette(ctx, W, H, 0.4); grain(ctx, W, H, 0.18, t); break;
    }
    case 'dream': { draw(ctx, src, W, H, 'saturate(1.2) brightness(1.06)'); glow(ctx, src, W, H, 0.75, 'screen'); ctx.save(); ctx.globalCompositeOperation = 'soft-light'; const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,170,220,.55)'); g.addColorStop(1, 'rgba(150,190,255,.55)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); break; }
    case 'storybook': { draw(ctx, src, W, H, 'saturate(.88) brightness(1.06) contrast(.95)'); ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(244,232,205,.55)'; ctx.fillRect(0, 0, W, H); ctx.restore(); grain(ctx, W, H, 0.2, 0); vignette(ctx, W, H, 0.22); break; }
    default: ctx.drawImage(src, 0, 0, W, H);
  }
}

/** Draws one character as a stick figure from the 3D skeleton's joint positions (world px). */
export function drawStick(ctx, h) {
  const J = h.joints; if (!J) return;
  const r = h.r, lw = Math.max(3, r * 0.42), ink = '#14141a', seg = (...pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); };
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink; ctx.lineWidth = lw;
  const neck = J.neck, hips = J.hips, hd = J.head;
  const ux = hd[0] - neck[0], uy = hd[1] - neck[1], ul = Math.hypot(ux, uy) || 1, hc = [neck[0] + ux / ul * r * 1.05, neck[1] + uy / ul * r * 1.05];
  seg(neck, hips);
  for (const s of ['L', 'R']) {
    seg(J['ua' + s], J['fa' + s], J['h' + s]);
    const f = J['ft' + s], k = J['sh' + s]; seg(J['th' + s], k, f);
    const dir = Math.sign(f[0] - k[0]) || 1; seg(f, [f[0] + (h.flip ? -1 : 1) * r * 0.7, f[1] + 1]);
  }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hc[0], hc[1], r, 0, 7); ctx.fill(); ctx.stroke();
  // face
  const p = h.pose || {}, sgn = h.flip ? -1 : 1, ex = r * 0.38 * sgn, ey = hc[1] - r * 0.12;
  ctx.fillStyle = ink; ctx.lineWidth = Math.max(2, lw * 0.5);
  if (p.eyes === 'closed' || p.eyes === 'happy') { for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(hc[0] + sgn * r * 0.08 + d * r * 0.34, ey + r * 0.04, r * 0.14, Math.PI, 0); ctx.stroke(); } }
  else if (p.eyes === 'x') { for (const d of [-1, 1]) { const x = hc[0] + sgn * r * 0.08 + d * r * 0.34; seg([x - 4, ey - 4], [x + 4, ey + 4]); seg([x + 4, ey - 4], [x - 4, ey + 4]); } }
  else for (const d of [-1, 1]) { ctx.beginPath(); ctx.arc(hc[0] + sgn * r * 0.08 + d * r * 0.34, ey, r * (p.eyes === 'wide' ? 0.17 : 0.12), 0, 7); ctx.fill(); }
  const my = hc[1] + r * 0.4, mx = hc[0] + sgn * r * 0.08, m = p.mouth || 0;
  if (m > 0.12 || p.mood === 'laugh' || p.mood === 'o') { ctx.beginPath(); ctx.ellipse(mx, my, r * 0.18, r * (0.07 + Math.max(m, p.mood === 'laugh' ? 0.4 : 0.1) * 0.3), 0, 0, 7); ctx.fill(); }
  else if (p.mood === 'sad') { ctx.beginPath(); ctx.arc(mx, my + r * 0.2, r * 0.22, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  else if (p.mood === 'smile') { ctx.beginPath(); ctx.arc(mx, my - r * 0.08, r * 0.24, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
  else seg([mx - r * 0.15, my], [mx + r * 0.15, my]);
  ctx.restore();
}
