/* Toonforge info cards: the "grids" that pop in on the left and right of the presenter. */
import { drawIcon } from './icons.js';

const FONT = '"DM Sans", system-ui, sans-serif', HEAD = '"Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
const COLORS = ['#7c5cff', '#ff8a3d', '#12b886', '#ff5d8f', '#3b82f6', '#f59f00'];
export const CARD_W = 330;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const back = (x) => { x = clamp(x, 0, 1); return 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2); };

function wrap(ctx, text, maxW, maxLines) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/[\s,.;:]*\S*$/, '') + '…'; }
  return lines;
}

/** Measures every card and assigns screen rectangles (left column / right column). */
export function prepareCards(ctx, cards, W, H) {
  cards.forEach((c, i) => {
    c.col = COLORS[i % COLORS.length];
    const inner = c.image ? CARD_W - 40 : c.icon ? CARD_W - 118 : CARD_W - 48;
    ctx.font = `800 ${c.value ? 26 : 29}px ${HEAD}`;
    c.tl = wrap(ctx, c.title, inner, 2);
    ctx.font = `500 21px ${FONT}`;
    c.xl = wrap(ctx, c.text, inner, c.image ? 1 : 3);
    const textH = c.tl.length * 33 + (c.xl.length ? 8 + c.xl.length * 27 : 0);
    c.h = c.image ? 150 + 26 + textH : c.value ? 24 + 62 + textH + 20 : Math.max(112, textH + 44);
  });
  for (const side of ['left', 'right']) {
    const list = cards.filter((c) => c.side === side), gap = 20, total = list.reduce((s, c) => s + c.h, 0) + gap * Math.max(0, list.length - 1);
    let y = clamp(300 - total / 2, 66, 300);
    list.forEach((c) => { c.r = { x: side === 'left' ? 44 : W - 44 - CARD_W, y, w: CARD_W, h: c.h }; y += c.h + gap; });
  }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/** k = entrance progress (0..1), out = exit progress (0..1), focus = 0..1 spotlight on the newest card */
export function drawCard(ctx, c, k, out, focus, t, images) {
  const { x, y, w, h } = c.r, dir = c.side === 'left' ? -1 : 1, b = back(k), eo = out * out;
  const alpha = clamp(k * 2.2, 0, 1) * (1 - out);
  if (alpha <= 0.01) return;
  const sc = (0.8 + 0.2 * b) * (1 - 0.14 * eo) * (1 + 0.035 * focus) * (1 - 0.02 * (1 - focus));
  const cx = x + w / 2 + (1 - b) * dir * 250 + dir * eo * 170, cy = y + h / 2 + Math.sin(t * 1.5 + x) * 3;
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(12,14,50,.38)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#ffffff'; rr(ctx, 0, 0, w, h, 26); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  if (focus > 0.02) { ctx.globalAlpha = alpha * focus; ctx.lineWidth = 5; ctx.strokeStyle = c.col; rr(ctx, 0, 0, w, h, 26); ctx.stroke(); ctx.globalAlpha = alpha; }
  ctx.fillStyle = c.col; ctx.beginPath(); ctx.roundRect(0, 26, 7, h - 52, 4); ctx.fill();

  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  if (c.image) {
    const im = images?.get(c.image);
    ctx.save(); rr(ctx, 14, 14, w - 28, 150, 16); ctx.clip();
    if (im && im.naturalWidth) { const r = Math.max((w - 28) / im.naturalWidth, 150 / im.naturalHeight); ctx.drawImage(im, 14 + (w - 28 - im.naturalWidth * r) / 2, 14 + (150 - im.naturalHeight * r) / 2, im.naturalWidth * r, im.naturalHeight * r); }
    else { ctx.fillStyle = '#e9ecf8'; ctx.fillRect(14, 14, w - 28, 150); }
    ctx.restore();
    let ty = 14 + 150 + 32;
    ctx.fillStyle = '#1b2140'; ctx.font = `800 29px ${HEAD}`; c.tl.forEach((l) => { ctx.fillText(l, 22, ty); ty += 33; });
    ctx.fillStyle = '#5a6385'; ctx.font = `500 21px ${FONT}`; c.xl.forEach((l) => { ctx.fillText(l, 22, ty - 4); ty += 27; });
  } else if (c.value) {
    ctx.fillStyle = c.col; ctx.font = `800 60px ${HEAD}`; ctx.fillText(c.value, 26, 76, w - 100);
    if (c.icon) drawIcon(ctx, c.icon, w - 52, 52, 54);
    let ty = 76 + 36;
    ctx.fillStyle = '#1b2140'; ctx.font = `800 26px ${HEAD}`; c.tl.forEach((l) => { ctx.fillText(l, 26, ty); ty += 33; });
    ctx.fillStyle = '#5a6385'; ctx.font = `500 21px ${FONT}`; c.xl.forEach((l) => { ctx.fillText(l, 26, ty - 2); ty += 27; });
  } else {
    const tx = c.icon ? 100 : 28, textH = c.tl.length * 33 + (c.xl.length ? 8 + c.xl.length * 27 : 0);
    if (c.icon) {
      ctx.fillStyle = c.col + '26'; ctx.beginPath(); ctx.arc(54, h / 2, 34, 0, Math.PI * 2); ctx.fill();
      drawIcon(ctx, c.icon, 54, h / 2, 46 + Math.sin(t * 3 + y) * 1.5);
    }
    let ty = (h - textH) / 2 + 25;
    ctx.fillStyle = '#1b2140'; ctx.font = `800 29px ${HEAD}`; c.tl.forEach((l) => { ctx.fillText(l, tx, ty); ty += 33; });
    ctx.fillStyle = '#5a6385'; ctx.font = `500 21px ${FONT}`; c.xl.forEach((l, i) => { ctx.fillText(l, tx, ty - 4 + (i ? 0 : 6)); ty += 27; });
  }
  ctx.restore();
}
