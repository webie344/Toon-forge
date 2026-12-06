/* Toonforge output formats + the animated "follow / subscribe" end screen. */

// ground = where the floor sits (fraction of height), cs = character size multiplier, safeB = pixels at the bottom the app's own UI covers
export const FORMATS = {
  youtube:  { id: 'youtube',  label: 'YouTube · 16:9',                     w: 1280, h: 720,  ground: 0.74, cs: 1,    safeB: 0,   platform: 'youtube' },
  shorts:   { id: 'shorts',   label: 'YouTube Shorts · 9:16',              w: 720,  h: 1280, ground: 0.66, cs: 1.22, safeB: 190, platform: 'youtube' },
  tiktok:   { id: 'tiktok',   label: 'TikTok · 9:16',                      w: 720,  h: 1280, ground: 0.64, cs: 1.22, safeB: 250, platform: 'tiktok' },
  reels:    { id: 'reels',    label: 'Instagram Reels / WhatsApp status · 9:16', w: 720, h: 1280, ground: 0.65, cs: 1.22, safeB: 220, platform: 'instagram' },
  facebook: { id: 'facebook', label: 'Facebook feed · 4:5',                w: 720,  h: 900,  ground: 0.7,  cs: 1.1,  safeB: 60,  platform: 'facebook' },
};
export const FORMAT_IDS = Object.keys(FORMATS);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const back = (t) => { t = clamp(t, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

const PLATFORM = {
  youtube:   { btn: 'SUBSCRIBE',  done: 'SUBSCRIBED', col: '#e62117', doneCol: '#3a3d46', extra: 'bell',  line: 'Enjoyed it? Subscribe for more!' },
  tiktok:    { btn: 'Follow',     done: 'Following',  col: '#fe2c55', doneCol: '#3a3d46', extra: 'heart', line: 'Follow for part 2!' },
  instagram: { btn: 'Follow',     done: 'Following',  col: '#0a84ff', doneCol: '#3a3d46', extra: 'heart', line: 'Follow for more cartoons!' },
  facebook:  { btn: 'Follow',     done: 'Following',  col: '#1877f2', doneCol: '#3a3d46', extra: 'like',  line: 'Like & follow for the next episode!' },
};
export const END_DURATION = 4;

function bell(ctx, x, y, s, swing) {
  ctx.save(); ctx.translate(x, y - s * 0.5); ctx.rotate(swing); ctx.translate(0, s * 0.5);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-s * 0.5, s * 0.35); ctx.quadraticCurveTo(-s * 0.42, s * 0.3, -s * 0.38, -s * 0.05); ctx.bezierCurveTo(-s * 0.36, -s * 0.5, s * 0.36, -s * 0.5, s * 0.38, -s * 0.05);
  ctx.quadraticCurveTo(s * 0.42, s * 0.3, s * 0.5, s * 0.35); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.arc(0, s * 0.45, s * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-s * 0.03, -s * 0.58, s * 0.06, s * 0.1); ctx.restore();
}
function heart(ctx, x, y, s, col) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, 0.35); ctx.bezierCurveTo(-1, -0.2, -0.45, -0.95, 0, -0.35); ctx.bezierCurveTo(0.45, -0.95, 1, -0.2, 0, 0.35); ctx.fill(); ctx.restore(); }
function thumb(ctx, x, y, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = col; rr(ctx, -0.6, -0.05, 0.3, 0.62, 0.06); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-0.25, 0); ctx.lineTo(-0.02, -0.55); ctx.quadraticCurveTo(0.2, -0.65, 0.2, -0.3); ctx.lineTo(0.18, -0.1); ctx.lineTo(0.55, -0.1); ctx.quadraticCurveTo(0.7, -0.05, 0.64, 0.12); ctx.lineTo(0.5, 0.5); ctx.quadraticCurveTo(0.45, 0.6, 0.35, 0.6); ctx.lineTo(-0.25, 0.6); ctx.closePath(); ctx.fill(); ctx.restore();
}
function cursor(ctx, x, y, s, press) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * (press ? 0.9 : 1), s * (press ? 0.9 : 1)); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.4 / s;
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 30); ctx.lineTo(8, 23); ctx.lineTo(14, 36); ctx.lineTo(20, 33); ctx.lineTo(14, 21); ctx.lineTo(25, 21); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke(); ctx.restore();
}

/** t = seconds since the end screen started. cfg = { platform, handle, avatarColor } */
export function drawEndCard(ctx, W, H, t, cfg = {}, safeB = 0) {
  const P = PLATFORM[cfg.platform] || PLATFORM.youtube, u = Math.min(W, H * 1.1) / 720 * (H > W ? 1.2 : 1), handle = (cfg.handle || '').trim();
  const dim = easeOut(t / 0.45) * 0.62, out = clamp((t - (END_DURATION - 0.35)) / 0.35, 0, 1);
  ctx.save(); ctx.globalAlpha = 1 - out * 0.0;
  ctx.fillStyle = `rgba(8,10,20,${dim})`; ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = (H - safeB) * 0.46;
  // avatar
  const aT = back((t - 0.2) / 0.5), r = 78 * u * aT;
  if (r > 1) {
    const g = ctx.createLinearGradient(cx - r, cy - 190 * u - r, cx + r, cy - 190 * u + r); g.addColorStop(0, cfg.avatarColor || '#ff8a3d'); g.addColorStop(1, '#7c5cff');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - 190 * u, r, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = 6 * u; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.round(80 * u * aT)}px "Bricolage Grotesque","DM Sans",sans-serif`;
    ctx.fillText((handle.replace(/^@/, '')[0] || '★').toUpperCase(), cx, cy - 188 * u);
  }
  // name + line
  const tT = easeOut((t - 0.45) / 0.4);
  ctx.globalAlpha = tT; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 12;
  if (handle) { ctx.font = `800 ${Math.round(46 * u)}px "Bricolage Grotesque","DM Sans",sans-serif`; ctx.fillText(handle, cx, cy - 78 * u, W - 80); }
  ctx.font = `600 ${Math.round(30 * u)}px "DM Sans",system-ui,sans-serif`; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillText(P.line, cx, cy - (handle ? 28 : 70) * u, W - 60); ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  // button
  const bw = 330 * u, bh = 88 * u, bx = cx - bw / 2 - (P.extra === 'bell' ? 36 * u : 0), by = cy + 40 * u;
  const slide = back((t - 0.8) / 0.55), tapAt = 2.0, done = t >= tapAt + 0.08, press = t > tapAt - 0.1 && t < tapAt + 0.12;
  const sc = slide * (press ? 0.93 : 1) * (done && t < tapAt + 0.5 ? 1 + Math.sin((t - tapAt) * 14) * 0.05 * (1 - (t - tapAt) / 0.5) : 1);
  if (slide > 0.01) {
    ctx.save(); ctx.translate(bx + bw / 2, by + bh / 2 + (1 - clamp(slide, 0, 1)) * 120 * u); ctx.scale(sc, sc);
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 24 * u; ctx.fillStyle = done ? P.doneCol : P.col; rr(ctx, -bw / 2, -bh / 2, bw, bh, P.cfgRound ?? bh / 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.round(38 * u)}px "DM Sans",system-ui,sans-serif`;
    ctx.fillText(done ? P.done + ' ✓' : P.btn, 0, 3 * u, bw - 30 * u); ctx.restore();
    // bell next to the button (ding-ding after subscribing)
    if (P.extra === 'bell') {
      const bxx = bx + bw + 62 * u, byy = by + bh / 2, swing = done ? Math.sin((t - tapAt) * 22) * 0.5 * Math.exp(-(t - tapAt) * 1.3) : 0;
      ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.beginPath(); ctx.arc(bxx, byy, 40 * u, 0, Math.PI * 2); ctx.fill(); bell(ctx, bxx, byy, 40 * u, swing);
      if (done && t < tapAt + 1.2) { ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - (t - tapAt) / 1.2)})`; ctx.lineWidth = 4 * u; ctx.beginPath(); ctx.arc(bxx, byy, 40 * u + (t - tapAt) * 60 * u, 0, Math.PI * 2); ctx.stroke(); }
    }
  }
  // cursor travels in, taps, leaves
  const cT = clamp((t - 1.15) / 0.8, 0, 1), cx0 = cx + 330 * u, cy0 = by + bh + 220 * u, tx = bx + bw * 0.62, ty = by + bh * 0.62;
  if (t > 1.15 && t < tapAt + 0.9) {
    const k = easeOut(cT), lx = t > tapAt + 0.25 ? (t - tapAt - 0.25) * 420 * u : 0;
    ctx.globalAlpha = 1 - clamp((t - tapAt - 0.4) / 0.5, 0, 1); cursor(ctx, cx0 + (tx - cx0) * k + lx, cy0 + (ty - cy0) * k + lx * 0.6, 1.5 * u, press); ctx.globalAlpha = 1;
  }
  // click ripple
  if (t > tapAt && t < tapAt + 0.6) { ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - (t - tapAt) / 0.6)})`; ctx.lineWidth = 5 * u; ctx.beginPath(); ctx.arc(tx, ty, 14 * u + (t - tapAt) * 160 * u, 0, Math.PI * 2); ctx.stroke(); }
  // celebration: rising hearts / thumbs / sparkles
  if (t > tapAt) {
    const q = t - tapAt, n = 16;
    for (let i = 0; i < n; i++) {
      const sd = i * 12.9898, rnd = (k2) => (Math.sin(sd * k2) * 43758.5453) % 1, d = Math.abs(rnd(1)) * 0.8, k = clamp((q - d * 0.5) / 1.5, 0, 1); if (k <= 0 || k >= 1) continue;
      const x = bx + bw / 2 + (rnd(2) * 190 + Math.sin(k * 6 + i) * 18) * u, y = by + bh / 2 - k * (260 + Math.abs(rnd(3)) * 160) * u, s = (16 + Math.abs(rnd(4)) * 14) * u;
      ctx.globalAlpha = (1 - k) * 0.95;
      if (P.extra === 'like') thumb(ctx, x, y, s * 1.3, i % 3 ? '#1877f2' : '#ffd23f'); else if (P.extra === 'heart' || i % 2) heart(ctx, x, y, s * 1.6, ['#ff4d6d', '#ff8fa3', '#ffd23f'][i % 3]);
      else { ctx.fillStyle = ['#ffd23f', '#fff', '#ff8a3d'][i % 3]; ctx.beginPath(); for (let a = 0; a < 8; a++) { const rad = a % 2 ? s * 0.35 : s; ctx.lineTo(x + Math.cos(a * Math.PI / 4 + k * 3) * rad, y + Math.sin(a * Math.PI / 4 + k * 3) * rad); } ctx.closePath(); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
