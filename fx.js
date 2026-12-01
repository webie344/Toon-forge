/* Toonforge on-screen animations: morphing symbols/numbers, counters, bar charts, bursts, rain, comic words. */
import { drawIcon, ICON_NAMES } from './icons.js';

const { sin, cos, PI, abs, max, min } = Math;
const FONT = '"Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sm = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const back = (x) => { x = clamp(x, 0, 1); return 1 + 2.9 * Math.pow(x - 1, 3) + 1.9 * Math.pow(x - 1, 2); };
const lerp = (a, b, k) => a + (b - a) * k;
const OPS = { '+': '#34c759', '−': '#ff5d5d', '×': '#ff9f1a', '÷': '#b07bff', '=': '#27c3b0', '?': '#ffd23f', '%': '#ffd23f', '>': '#27c3b0', '<': '#27c3b0', '→': '#27c3b0' };
const PAL = ['#ff8a3d', '#3de0c2', '#ffd23f', '#ff5d8f', '#6b8cff', '#8be05a'];
export const FX_TYPES = ['morph', 'pop', 'count', 'bars', 'burst', 'rain', 'word', 'grow'];
const isIcon = (t) => ICON_NAMES.includes(String(t).toLowerCase());

export function normTok(t) {
  let s = String(t ?? '').trim();
  if (s === '-') s = '−'; else if (s === '*') s = '×'; else if (s === '/') s = '÷'; else if (s === '->') s = '→';
  return s.slice(0, 8);
}

/* Validates one fx spec coming from the AI. Returns null if unusable. */
export function normFx(f) {
  if (!f || typeof f !== 'object') return null;
  const type = String(f.type || '').toLowerCase();
  if (!FX_TYPES.includes(type)) return null;
  const at = ['left', 'center', 'right', 'top'].includes(f.at) ? f.at : 'center';
  const toks = (a, n) => (Array.isArray(a) ? a : []).slice(0, n).map(normTok).filter(Boolean);
  const icon = isIcon(f.icon) ? String(f.icon).toLowerCase() : '';
  if (type === 'morph') {
    const steps = (Array.isArray(f.steps) ? f.steps : []).slice(0, 5).map((s) => toks(Array.isArray(s) ? s : String(s).split(/\s+/), 7)).filter((s) => s.length);
    return steps.length ? { type, at, steps } : null;
  }
  if (type === 'pop') { const items = toks(f.items, 6); return items.length ? { type, at, items } : null; }
  if (type === 'count') {
    const to = Number(f.to), from = Number(f.from ?? 0);
    if (!isFinite(to) || !isFinite(from)) return null;
    return { type, at, from, to, prefix: String(f.prefix || '').slice(0, 4), suffix: String(f.suffix || '').slice(0, 4), label: String(f.label || '').slice(0, 40) };
  }
  if (type === 'bars') {
    const items = (Array.isArray(f.items) ? f.items : []).slice(0, 5).map((i) => ({ label: String(i?.label ?? '').slice(0, 12), value: Number(i?.value) })).filter((i) => isFinite(i.value) && i.value >= 0);
    return items.length >= 2 ? { type, at, items, title: String(f.title || '').slice(0, 30) } : null;
  }
  if (type === 'burst') return { type, at, icon };
  if (type === 'rain') return { type, at, icon: icon || 'star' };
  if (type === 'word') { const text = String(f.text || '').trim().slice(0, 14).toUpperCase(); return text ? { type, at, text } : null; }
  if (type === 'grow') return icon ? { type, at, icon, label: String(f.label || '').slice(0, 30) } : null;
  return null;
}

/* ---------- drawing ---------- */
function tokWidth(ctx, tok, size) {
  if (isIcon(tok)) return size * 0.95;
  ctx.font = `800 ${size}px ${FONT}`; return ctx.measureText(tok).width;
}
function layout(ctx, toks, size, cx, cy) {
  const gap = size * 0.2, ws = toks.map((t) => tokWidth(ctx, t, size)), total = ws.reduce((a, b) => a + b, 0) + gap * (toks.length - 1);
  let x = cx - total / 2; const out = [];
  ws.forEach((w) => { out.push({ x: x + w / 2, y: cy }); x += w + gap; });
  return { pts: out, total };
}
function drawTok(ctx, tok, x, y, size, alpha = 1, scale = 1) {
  if (alpha <= 0.01 || scale <= 0.01) return;
  ctx.save(); ctx.globalAlpha *= clamp(alpha, 0, 1);
  if (isIcon(tok)) drawIcon(ctx, tok.toLowerCase(), x, y, size * 0.95 * scale);
  else {
    ctx.font = `800 ${size * scale}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.14 * scale; ctx.strokeStyle = '#1c2133'; ctx.strokeText(tok, x, y + size * 0.04);
    ctx.fillStyle = OPS[tok] || '#ffffff'; ctx.fillText(tok, x, y + size * 0.04);
  }
  ctx.restore();
}
function panel(ctx, cx, cy, w, h, r = 28) {
  ctx.save(); ctx.fillStyle = 'rgba(12,16,32,.55)'; ctx.beginPath();
  const x = cx - w / 2, y = cy - h / 2; ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill(); ctx.restore();
}
const sizeFor = (ctx, toks, base, avail) => { let s = base; while (s > 44 && layout(ctx, toks, s, 0, 0).total > avail) s -= 6; return s; };
function where(spec, W, cx, avail) {
  const off = { left: -avail * 0.28, right: avail * 0.28, center: 0, top: 0 }[spec.at] || 0;
  return { x: cx + off, y: spec.at === 'top' ? 150 : 215 };
}

const DRAW = {
  morph(ctx, it, age, W, H, cx, avail) {
    const s = it.spec, n = s.steps.length, { x, y } = where(s, W, cx, avail);
    const u = clamp(age / (it.dur / n), 0, n), i = min(n - 1, Math.floor(u)), frac = u - i;
    const f = i < n - 1 ? sm((frac - 0.55) / 0.4) : 0;
    const A = s.steps[i], B = s.steps[i + 1] || A;
    const size = sizeFor(ctx, [...A, ...B].length > 7 ? A : A, 118, avail * 0.9);
    const sizeB = sizeFor(ctx, B, 118, avail * 0.9), sz = lerp(size, sizeB, f);
    const LA = layout(ctx, A, size, x, y), LB = layout(ctx, B, sizeB, x, y);
    panel(ctx, x, y, lerp(LA.total, LB.total, f) + 90, sz * 1.5);
    const intro = i === 0 ? back(age / 0.4) : 1, pulse = 1 + 0.1 * sin(PI * f);
    const m = max(A.length, B.length), pa = (j) => LA.pts[min(j, LA.pts.length - 1)], pb = (j) => LB.pts[min(j, LB.pts.length - 1)];
    for (let j = 0; j < m; j++) {
      const a = A[j], b = B[j];
      if (a !== undefined && b !== undefined) {
        const p = { x: lerp(pa(j).x, pb(j).x, f), y: y };
        if (a === b) drawTok(ctx, a, p.x, p.y, sz, 1, intro);
        else { drawTok(ctx, a, p.x, p.y, sz, 1 - f, intro * (1 - 0.3 * f)); drawTok(ctx, b, p.x, p.y, sz, f, (0.7 + 0.3 * back(f)) * pulse); }
      } else if (a !== undefined) {
        const t = LB.pts[LB.pts.length - 1];
        drawTok(ctx, a, lerp(pa(j).x, t.x, f), y, sz, 1 - f, intro * (1 - 0.5 * f));
      } else {
        const fr = LA.pts[LA.pts.length - 1];
        drawTok(ctx, b, lerp(fr.x, pb(j).x, f), y, sz, f, back(f));
      }
    }
  },
  pop(ctx, it, age, W, H, cx, avail) {
    const s = it.spec, { x, y } = where(s, W, cx, avail), size = sizeFor(ctx, s.items, 110, avail * 0.9), L = layout(ctx, s.items, size, x, y);
    panel(ctx, x, y, L.total + 90, size * 1.5);
    s.items.forEach((t, j) => { const k = (age - j * 0.5) / 0.4; if (k > 0) drawTok(ctx, t, L.pts[j].x, y, size, 1, back(k)); });
  },
  count(ctx, it, age, W, H, cx, avail) {
    const s = it.spec, { x, y } = where(s, W, cx, avail), k = 1 - Math.pow(1 - clamp(age / 1.8, 0, 1), 3);
    const v = lerp(s.from, s.to, k), dec = (String(s.from) + String(s.to)).includes('.') ? 1 : 0;
    const text = `${s.prefix}${v.toLocaleString('en', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${s.suffix}`;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; let fs = 150; ctx.font = `800 ${fs}px ${FONT}`;
    while (ctx.measureText(text).width > avail * 0.9 && fs > 60) { fs -= 8; ctx.font = `800 ${fs}px ${FONT}`; }
    const sc = back(age / 0.4), w = max(ctx.measureText(text).width, 240) + 90;
    panel(ctx, x, y + (s.label ? 18 : 0), w, fs * 1.3 + (s.label ? 60 : 0));
    ctx.translate(x, y - (s.label ? 14 : 0)); ctx.scale(sc, sc); ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.1; ctx.strokeStyle = '#1c2133'; ctx.strokeText(text, 0, 0); ctx.fillStyle = '#ffd23f'; ctx.fillText(text, 0, 0);
    if (s.label) { ctx.font = `700 34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(s.label, 0, fs * 0.62); }
    ctx.restore();
  },
  bars(ctx, it, age, W, H, cx, avail) {
    const s = it.spec, { x, y } = where(s, W, cx, avail), n = s.items.length, bw = min(70, (avail * 0.8) / n - 14), gap = 22, total = n * bw + (n - 1) * gap, ch = 190, top = y - 90;
    const mx = max(...s.items.map((i) => i.value)) || 1;
    panel(ctx, x, y + 8, total + 100, ch + 120);
    ctx.save(); ctx.textAlign = 'center';
    if (s.title) { ctx.font = `800 26px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(s.title, x, top - 8); }
    s.items.forEach((it2, j) => {
      const k = back((age - j * 0.45) / 0.8), h = max(0, ch * (it2.value / mx) * clamp(k, 0, 1.08)), bx = x - total / 2 + j * (bw + gap);
      ctx.fillStyle = PAL[j % PAL.length]; ctx.strokeStyle = '#1c2133'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(bx, top + ch - h + 14, bw, h, 8); ctx.fill(); ctx.stroke();
      if (h > 6) { ctx.font = `800 24px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(String(it2.value), bx + bw / 2, top + ch - h + 2); }
      ctx.font = `700 19px ${FONT}`; ctx.fillStyle = '#e6e9f5'; ctx.fillText(it2.label, bx + bw / 2, top + ch + 38);
    });
    ctx.restore();
  },
  burst(ctx, it, age, W, H, cx) {
    const s = it.spec, ox = cx, oy = 250;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * PI * 2 + i * 0.7, sp = 260 + ((i * 37) % 11) * 28, t = age;
      const px = ox + cos(a) * sp * t, py = oy + sin(a) * sp * t * 0.9 + 420 * t * t - 120 * t;
      const al = clamp(1.25 - t, 0, 1); if (al <= 0) continue;
      ctx.save(); ctx.globalAlpha *= al; ctx.translate(px, py); ctx.rotate(t * (i % 2 ? 6 : -6) + i);
      if (s.icon) drawIcon(ctx, s.icon, 0, 0, 46); else { ctx.fillStyle = PAL[i % PAL.length]; ctx.fillRect(-7, -4, 14, 8); }
      ctx.restore();
    }
  },
  rain(ctx, it, age, W, H) {
    const s = it.spec;
    for (let i = 0; i < 20; i++) {
      const x = ((i * 193 + 71) % 1000) / 1000 * W, sp = 190 + ((i * 53) % 9) * 22, y = ((age * sp + i * 97) % (H + 120)) - 60;
      ctx.save(); ctx.translate(x, y); ctx.rotate(sin(age * 2 + i) * 0.5); drawIcon(ctx, s.icon, 0, 0, 52 + (i % 3) * 8); ctx.restore();
    }
  },
  word(ctx, it, age, W, H, cx) {
    const s = it.spec, k = back(age / 0.28), x = cx + (s.at === 'left' ? -240 : s.at === 'right' ? 240 : 0), y = 200;
    let h = 0; for (const c of s.text) h += c.charCodeAt(0);
    const col = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0'][h % 4];
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.12); ctx.scale(k, k); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    let fs = 130; ctx.font = `900 ${fs}px ${FONT}`; while (ctx.measureText(s.text).width > 620 && fs > 50) { fs -= 8; ctx.font = `900 ${fs}px ${FONT}`; }
    ctx.lineWidth = fs * 0.2; ctx.strokeStyle = '#1c2133'; ctx.strokeText(s.text, 0, 0); ctx.lineWidth = fs * 0.07; ctx.strokeStyle = '#fff'; ctx.strokeText(s.text, 0, 0); ctx.fillStyle = col; ctx.fillText(s.text, 0, 0); ctx.restore();
  },
  grow(ctx, it, age, W, H, cx, avail) {
    const s = it.spec, { x, y } = where(s, W, cx, avail), k = back(age / 1.3), sc = 0.3 + 1.3 * clamp(k, 0, 1.1) + sin(age * 3) * 0.02;
    panel(ctx, x, y + 6, 330, 250);
    drawIcon(ctx, s.icon, x, y - (s.label ? 8 : 0), 150 * sc);
    if (s.label) { ctx.save(); ctx.font = `800 34px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(s.label, x, y + 100); ctx.restore(); }
  },
};

export class Fx {
  constructor() { this.items = []; }
  clear() { this.items = []; }
  need(spec) {
    return { morph: spec.steps?.length * 1.3 + 0.3, pop: spec.items?.length * 0.55 + 1, count: 2.4, bars: spec.items?.length * 0.5 + 1.6, rain: 2.6, burst: 1.4, word: 1.2, grow: 1.8 }[spec.type] || 1;
  }
  add(spec, now, dur) {
    const slot = !['burst', 'rain', 'word'].includes(spec.type);
    if (slot) for (const it of this.items) if (it.slot && !it.ending) it.ending = now;
    this.items.push({ spec, t0: now, dur, slot, ending: 0 });
  }
  /** cx = horizontal centre of the free area, avail = its width */
  draw(ctx, W, H, now, cx = W / 2, avail = 1000, lay = null) {
    this.items = this.items.filter((it) => now - it.t0 < it.dur + 0.5 && !(it.ending && now - it.ending > 0.3));
    for (const it of this.items) {
      const age = now - it.t0;
      const out = min(it.dur + 0.5 - age, it.ending ? 0.3 - (now - it.ending) : 9);
      ctx.save(); ctx.globalAlpha = clamp(out / 0.3, 0, 1) * clamp(age / 0.1, 0, 1);
      if (lay) { ctx.translate(cx, lay.y); ctx.scale(lay.k, lay.k); ctx.translate(-cx, -215); }
      DRAW[it.spec.type]?.(ctx, it, age, W, H, cx, lay ? avail / lay.k : avail);
      ctx.restore();
    }
  }
}
