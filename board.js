/* Toonforge explainer board: 7 templates drawn on an easel.
   board = { type, title, items:[{text, icon?}], left:{title,items}, right:{title,items}, value, label, image, side } */
import { drawIcon, ICON_NAMES } from './icons.js';

const { PI } = Math;
const FONT = '"DM Sans", system-ui, sans-serif';
const DISPLAY = '"Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
const INK = '#242a3d';
const TEAL = '#1fb5a3';
const clamp01 = (x) => Math.max(0, Math.min(1, x));

export const BOARD_TYPES = ['list', 'steps', 'compare', 'timeline', 'stat', 'quote', 'image'];

export function boardRect(board, W, H) {
  const wide = board.type === 'compare' || board.type === 'timeline';
  const w = wide ? 620 : 540, h = 360;
  return { w, h, x: board.side === 'left' ? 50 : W - w - 50, y: 80 };
}

/* How many reveal steps the board has (items appear one by one). */
export function boardItemCount(b) {
  if (!b) return 0;
  if (b.type === 'list' || b.type === 'steps' || b.type === 'timeline') return (b.items || []).length;
  if (b.type === 'compare') return (b.left?.items || []).length + (b.right?.items || []).length;
  return 0;
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function wrap(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/).filter(Boolean), lines = []; let cur = '';
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines.length ? lines : [''];
}
function fit(ctx, texts, maxW, availH, { sizes = [26, 23, 20, 18, 16], weight = 600, gap = 0.55 } = {}) {
  let last;
  for (const fs of sizes) {
    ctx.font = `${weight} ${fs}px ${FONT}`;
    const lh = fs * 1.22, blocks = texts.map((t) => wrap(ctx, t, maxW));
    const total = blocks.reduce((n, b) => n + b.length * lh + fs * gap, 0);
    last = { fs, lh, blocks, gapPx: fs * gap };
    if (total <= availH) return last;
  }
  return last;
}
const hasIcon = (n) => !!n && ICON_NAMES.includes(n);

function frame(ctx, x, y, w, h, title, accent) {
  ctx.save();
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (const [a, b] of [[0.2, 0.08], [0.8, 0.92], [0.5, 0.5]]) { ctx.beginPath(); ctx.moveTo(x + w * a, y + h - 4); ctx.lineTo(x + w * b, y + h + 120); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,0,0,.18)'; rrect(ctx, x + 8, y + 10, w, h, 18); ctx.fill();
  ctx.fillStyle = '#fffdf8'; ctx.strokeStyle = '#2c3347'; ctx.lineWidth = 6; rrect(ctx, x, y, w, h, 18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = accent; ctx.beginPath();
  ctx.moveTo(x + 3, y + 70); ctx.lineTo(x + 3, y + 21); ctx.arcTo(x + 3, y + 3, x + 21, y + 3, 16); ctx.lineTo(x + w - 21, y + 3);
  ctx.arcTo(x + w - 3, y + 3, x + w - 3, y + 21, 16); ctx.lineTo(x + w - 3, y + 70); ctx.closePath(); ctx.fill();
  let fs = 32; ctx.font = `800 ${fs}px ${DISPLAY}`;
  while (ctx.measureText(title || '').width > w - 56 && fs > 18) { fs -= 2; ctx.font = `800 ${fs}px ${DISPLAY}`; }
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(title || '', x + 28, y + 38, w - 56);
  ctx.restore();
}

function marker(ctx, it, i, numbered, cx, cy, accent) {
  if (numbered) {
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 18px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), cx, cy + 1);
  } else if (hasIcon(it.icon)) drawIcon(ctx, it.icon, cx, cy, 40);
  else {
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(cx, cy, 11, 0, PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 5, cy); ctx.lineTo(cx - 1, cy + 4); ctx.lineTo(cx + 6, cy - 5); ctx.stroke();
  }
}

function drawList(ctx, b, x, y, w, h, shown, accent, numbered) {
  const items = b.items || [];
  const top = y + 88, avail = h - 88 - 18;
  const f = fit(ctx, items.map((i) => i.text), w - 128, avail);
  ctx.font = `600 ${f.fs}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const pos = []; let yy = top + f.fs;
  items.forEach((it, i) => { pos.push(yy); yy += f.blocks[i].length * f.lh + f.gapPx; });
  if (numbered) for (let i = 0; i < items.length - 1; i++) {
    const a = clamp01(shown - i - 1); if (a <= 0) continue;
    ctx.globalAlpha = a; ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(x + 40, pos[i] - f.fs * 0.35 + 18); ctx.lineTo(x + 40, pos[i + 1] - f.fs * 0.35 - 18); ctx.stroke(); ctx.globalAlpha = 1;
  }
  items.forEach((it, i) => {
    const a = clamp01(shown - i); if (a <= 0) return;
    ctx.globalAlpha = a;
    marker(ctx, it, i, numbered, x + 40, pos[i] - f.fs * 0.35, accent);
    ctx.font = `600 ${f.fs}px ${FONT}`; ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    f.blocks[i].forEach((ln, k) => ctx.fillText(ln, x + 72 + (1 - a) * 20, pos[i] + k * f.lh));
    ctx.globalAlpha = 1;
  });
}

function drawCompare(ctx, b, x, y, w, h, shown, accent) {
  const colW = (w - 60) / 2, cols = [
    { d: b.left || { title: '', items: [] }, x: x + 20, col: accent, base: 0 },
    { d: b.right || { title: '', items: [] }, x: x + 40 + colW, col: TEAL, base: (b.left?.items || []).length },
  ];
  cols.forEach(({ d, x: cx, col, base }) => {
    ctx.fillStyle = col; rrect(ctx, cx, y + 86, colW, 40, 20); ctx.fill();
    let fs = 22; ctx.font = `800 ${fs}px ${DISPLAY}`; while (ctx.measureText(d.title || '').width > colW - 24 && fs > 14) { fs -= 2; ctx.font = `800 ${fs}px ${DISPLAY}`; }
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(d.title || '', cx + colW / 2, y + 107);
    const items = d.items || [], f = fit(ctx, items.map((i) => i.text), colW - 56, h - 86 - 40 - 20, { sizes: [22, 20, 18, 16, 14] });
    let yy = y + 150 + f.fs;
    items.forEach((it, i) => {
      const a = clamp01(shown - (base + i));
      if (a > 0) {
        ctx.globalAlpha = a; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        if (hasIcon(it.icon)) drawIcon(ctx, it.icon, cx + 16, yy - f.fs * 0.35, 28); else { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx + 14, yy - f.fs * 0.35, 8, 0, PI * 2); ctx.fill(); }
        ctx.font = `600 ${f.fs}px ${FONT}`; ctx.fillStyle = INK;
        f.blocks[i].forEach((ln, k) => ctx.fillText(ln, cx + 36 + (1 - a) * 14, yy + k * f.lh)); ctx.globalAlpha = 1;
      }
      yy += f.blocks[i].length * f.lh + f.gapPx;
    });
  });
  ctx.strokeStyle = '#e4dccb'; ctx.lineWidth = 3; ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.moveTo(x + w / 2, y + 90); ctx.lineTo(x + w / 2, y + h - 22); ctx.stroke(); ctx.setLineDash([]);
}

function splitLabel(t) {
  const m = String(t || '').match(/^(.{1,18}?)\s*(?:—|–|:| - )\s+(.+)$/);
  return m ? [m[1], m[2]] : ['', String(t || '')];
}
function drawTimeline(ctx, b, x, y, w, h, shown, accent) {
  const items = b.items || [], n = Math.max(1, items.length), y0 = y + 88 + (h - 88) / 2, seg = (w - 72) / n;
  ctx.strokeStyle = '#cfc6b4'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 30, y0); ctx.lineTo(x + w - 30, y0); ctx.stroke();
  items.forEach((it, i) => {
    const a = clamp01(shown - i); if (a <= 0) return;
    const px = x + 36 + seg * (i + 0.5), up = i % 2 === 0, [label, desc] = splitLabel(it.text);
    ctx.globalAlpha = a;
    if (hasIcon(it.icon)) drawIcon(ctx, it.icon, px, y0, 38); else { ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(px, y0, 12, 0, PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const fs = 19, lh = 23; ctx.font = `500 ${fs}px ${FONT}`;
    const lines = wrap(ctx, desc, Math.min(seg * 1.7, 190)), dir = up ? -1 : 1;
    const labelY = y0 + dir * 44 + (up ? 0 : 8);
    ctx.font = `800 22px ${DISPLAY}`; ctx.fillStyle = accent; if (label) ctx.fillText(label, px, labelY);
    ctx.font = `500 ${fs}px ${FONT}`; ctx.fillStyle = INK;
    const start = up ? labelY - (label ? 30 : 0) - (lines.length - 1) * lh : labelY + (label ? 28 : 0);
    lines.forEach((ln, k) => ctx.fillText(ln, px, start + k * lh));
    ctx.globalAlpha = 1;
  });
}

function drawStat(ctx, b, x, y, w, h, accent) {
  const value = String(b.value || ''); let fs = 128; ctx.font = `800 ${fs}px ${DISPLAY}`;
  while (ctx.measureText(value).width > w - 80 && fs > 40) { fs -= 6; ctx.font = `800 ${fs}px ${DISPLAY}`; }
  ctx.fillStyle = accent; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(value, x + w / 2, y + 88 + 90);
  ctx.fillStyle = '#4a5270'; ctx.textBaseline = 'alphabetic';
  const f = fit(ctx, [b.label || ''], w - 80, 80, { sizes: [28, 25, 22, 19], weight: 600, gap: 0 });
  ctx.font = `600 ${f.fs}px ${FONT}`; f.blocks[0].forEach((ln, k) => ctx.fillText(ln, x + w / 2, y + 88 + 168 + k * f.lh));
  const extra = (b.items || []).slice(0, 2); ctx.font = `500 19px ${FONT}`; ctx.fillStyle = '#6a7390';
  extra.forEach((it, k) => ctx.fillText(it.text, x + w / 2, y + h - 40 + k * 24 - (extra.length - 1) * 12, w - 60));
}

function drawQuote(ctx, b, x, y, w, h, accent) {
  const text = b.items?.[0]?.text || b.text || '';
  ctx.fillStyle = accent; ctx.globalAlpha = 0.28; ctx.font = `800 150px ${DISPLAY}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('“', x + 24, y + 200);
  ctx.globalAlpha = 1; ctx.fillStyle = INK;
  const f = fit(ctx, [text], w - 100, h - 88 - 70, { sizes: [34, 30, 26, 22, 19], weight: 700, gap: 0 });
  ctx.font = `700 ${f.fs}px ${FONT}`;
  const total = f.blocks[0].length * f.lh, startY = y + 88 + (h - 88 - 50 - total) / 2 + f.fs;
  f.blocks[0].forEach((ln, k) => ctx.fillText(ln, x + 52, startY + k * f.lh));
  if (b.label) { ctx.font = `600 22px ${FONT}`; ctx.fillStyle = accent; ctx.fillText(`— ${b.label}`, x + 52, y + h - 28); }
}

function drawImageBoard(ctx, b, x, y, w, h, images, accent) {
  const img = images?.get(b.image), ax = x + 22, ay = y + 88, aw = w - 44, ah = h - 88 - (b.label ? 56 : 24);
  ctx.save(); rrect(ctx, ax, ay, aw, ah, 10); ctx.clip(); ctx.fillStyle = '#f0ebe0'; ctx.fillRect(ax, ay, aw, ah);
  if (img && img.complete && img.naturalWidth) {
    const r = Math.min(aw / img.naturalWidth, ah / img.naturalHeight), iw = img.naturalWidth * r, ih = img.naturalHeight * r;
    ctx.drawImage(img, ax + (aw - iw) / 2, ay + (ah - ih) / 2, iw, ih);
  } else { ctx.fillStyle = '#9aa3b2'; ctx.font = `600 20px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('image unavailable', ax + aw / 2, ay + ah / 2); }
  ctx.restore();
  if (b.label) { ctx.fillStyle = '#4a5270'; ctx.font = `600 21px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(b.label, x + w / 2, y + h - 22, w - 50); }
}

export function drawBoard(ctx, b, x, y, w, h, shown = 99, images = null, accent = '#ff8a3d') {
  frame(ctx, x, y, w, h, b.title, accent);
  ctx.save();
  switch (b.type) {
    case 'steps': drawList(ctx, b, x, y, w, h, shown, accent, true); break;
    case 'compare': drawCompare(ctx, b, x, y, w, h, shown, accent); break;
    case 'timeline': drawTimeline(ctx, b, x, y, w, h, shown, accent); break;
    case 'stat': drawStat(ctx, b, x, y, w, h, accent); break;
    case 'quote': drawQuote(ctx, b, x, y, w, h, accent); break;
    case 'image': drawImageBoard(ctx, b, x, y, w, h, images, accent); break;
    default: drawList(ctx, b, x, y, w, h, shown, accent, false);
  }
  ctx.restore();
}
