/* Custom art + custom characters that an outside AI (Claude, ChatGPT...) can put into a Toonforge script. Everything is validated. */
import { CAST_BY_ID, CHARACTERS } from './cast.js';
import { HAT3D } from './puppet3d.js';

const HEX = /^#[0-9a-f]{6}$/i;
const L = {
  hair: ['none', 'buzz', 'short', 'side', 'bob', 'long', 'pony', 'braids', 'bun', 'locs', 'mohawk', 'spiky', 'afro', 'curly'],
  beard: ['', 'stubble', 'goatee', 'full', 'moustache', 'long'],
  face: ['glasses', 'shades', 'mask', 'goggles', 'eyepatch', 'clownnose', 'fangs', 'scar', 'blush'],
  top: ['tee', 'shirt', 'suit', 'uniform', 'coat', 'apron', 'vest', 'hoodie', 'armor', 'overalls', 'jersey', 'scrubs', 'agbada', 'robe', 'sheet', 'rags', 'wraps', 'spacesuit', 'dress'],
  bottom: ['pants', 'skirt', 'shorts', 'wrapper'],
  build: ['normal', 'slim', 'big', 'round', 'kid', 'teen', 'elder', 'small', 'tall'],
  extra: ['tie', 'bowtie', 'scarf', 'badge', 'belt', 'backpack', 'capeback', 'sash', 'stethoscope', 'camera', 'medal', 'watch'],
};
export const LOOK_OPTIONS = { ...L, hat: HAT3D };
const VOICES = ['autumn', 'diana', 'hannah', 'austin', 'daniel', 'troy'];

/** Turns whatever the AI wrote into a safe puppet look, or null. */
export function cleanLook(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const base = { ...(CAST_BY_ID.get('tom')?.look || {}) };
  const col = (v, d) => { let x = String(v || '').trim(); if (/^#[0-9a-f]{3}$/i.test(x)) x = '#' + [...x.slice(1)].map((c) => c + c).join(''); return HEX.test(x) ? x : d; };
  const pick = (v, list, d) => (list.includes(String(v)) ? String(v) : d);
  const look = { ...base };
  look.skin = col(raw.skin, base.skin);
  look.hair = pick(raw.hair, L.hair, 'short'); look.hairC = col(raw.hairC, base.hairC || '#2a1b12');
  look.beard = pick(raw.beard || '', L.beard, '') || undefined;
  look.top = pick(raw.top, L.top, 'tee'); look.topC = col(raw.topC, '#3f6fb5'); look.top2 = col(raw.top2, look.topC);
  look.bottom = pick(raw.bottom, L.bottom, 'pants'); look.botC = col(raw.botC, '#2b3038'); look.shoeC = col(raw.shoeC, '#2a2a30');
  look.build = pick(raw.build, L.build, 'normal');
  const hat = HAT3D.includes(raw.hat) ? raw.hat : null;
  if (hat) { look.hat = hat; look.hatC = col(raw.hatC, '#3b82f6'); look.hat2 = col(raw.hat2, '#ffc933'); } else { delete look.hat; }
  look.face = (Array.isArray(raw.face) ? raw.face : []).filter((f) => L.face.includes(f)).slice(0, 3);
  look.extra = (Array.isArray(raw.extra) ? raw.extra : []).filter((f) => L.extra.includes(f)).slice(0, 4);
  return look;
}

/** Adds an AI-defined character to the catalogue (3D look + 2D fallback). Returns {id,name,color,voice,role} or null. */
export function registerCharacter(def) {
  const id = String(def?.id || def?.name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24);
  const look = cleanLook(def?.look || def);
  if (!id || !look) return null;
  const rid = CAST_BY_ID.has(id) && !CAST_BY_ID.get(id).custom ? `c_${id}` : id;
  const name = String(def?.name || id).slice(0, 24), role = String(def?.role || 'Custom character').slice(0, 60);
  const voice = VOICES.includes(def?.voice) ? def.voice : 'austin';
  const entry = { id: rid, name, group: 'Custom', role, voice, look, pitch: Number(def?.pitch) || 1, rate: 1, held: ['cane', 'cutlass', 'hoe', 'pointer', 'book', 'phone', 'mic', 'flag', 'ball', 'baton', 'briefcase', 'wrench', 'staff', 'torch', 'clipboard', 'ladle', 'umbrella', 'bag'].includes(def?.held) ? def.held : null, color: look.topC, custom: true };
  CAST_BY_ID.set(rid, entry);
  const ch = { id: rid, name, role, group: 'Custom', color: look.topC, fill: look.skin, accent: look.botC, ink: '#2a1408', style: 'bean', hat2d: null, held2d: null, look };
  const at = CHARACTERS.findIndex((c) => c.id === rid); if (at >= 0) CHARACTERS[at] = ch; else CHARACTERS.push(ch);
  return entry;
}

/** Strips anything active from an SVG string. Returns a safe, sized SVG string or ''. */
export function sanitizeSvg(src, maxLen = 60000) {
  let s = String(src || '').trim();
  if (!s || s.length > maxLen) return '';
  const m = s.match(/<svg[\s\S]*<\/svg>/i); if (!m) return '';
  s = m[0]
    .replace(/<\?[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[\s\S]*?>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|audio|video|link|meta)[\s\S]*?(\/>|<\/\1>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(xlink:)?href\s*=\s*("(?!#)[^"]*"|'(?!#)[^']*')/gi, '')
    .replace(/javascript:/gi, '').replace(/@import[^;]*;?/gi, '').replace(/url\(\s*['"]?(?!#)[^)]*\)/gi, 'none');
  const open = s.match(/<svg[^>]*>/i)[0]; let tag = open;
  if (!/xmlns=/.test(tag)) tag = tag.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  const vb = tag.match(/viewBox\s*=\s*["']([^"']+)["']/i)?.[1]?.trim().split(/[\s,]+/).map(Number);
  const w = vb && vb[2] > 0 ? vb[2] : Number((tag.match(/\swidth\s*=\s*["']([\d.]+)/i) || [])[1]) || 0, h = vb && vb[3] > 0 ? vb[3] : Number((tag.match(/\sheight\s*=\s*["']([\d.]+)/i) || [])[1]) || 0;
  if (!w || !h) return '';
  tag = tag.replace(/\s(width|height)\s*=\s*("[^"]*"|'[^']*')/gi, '');
  if (!vb) tag = tag.replace(/<svg/i, `<svg viewBox="0 0 ${w} ${h}"`);
  tag = tag.replace(/<svg/i, `<svg width="${w}" height="${h}"`);
  return s.replace(open, tag);
}

export function cleanSprites(arr) {
  return (Array.isArray(arr) ? arr : []).slice(0, 8).map((p) => {
    const svg = sanitizeSvg(p?.svg, 30000); if (!svg) return null;
    const n = (v, d, a, b) => Math.min(b, Math.max(a, Number.isFinite(Number(v)) ? Number(v) : d));
    const to = p?.to && typeof p.to === 'object' ? { x: n(p.to.x, 0.5, -0.6, 1.6), y: n(p.to.y, 0.8, 0, 1.2) } : null;
    return { svg, x: n(p?.x, 0.5, -0.6, 1.6), y: n(p?.y, 0.8, 0, 1.2), w: n(p?.w, 0.2, 0.03, 1.2), to, dur: n(p?.dur, 4, 0.5, 30), delay: n(p?.delay, 0.3, 0, 20), bob: n(p?.bob, 0, 0, 30), spin: n(p?.spin, 0, -720, 720), flip: !!p?.flip, front: !!p?.front, depth: n(p?.depth, p?.front ? 0.4 : -0.3, -1, 0.6) };
  }).filter(Boolean);
}
