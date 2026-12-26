// 3D things the AI builds out of simple shapes: held props, scenery and buildings. A standing person is about 100 units tall.
export const MODELS = new Map();
export const SHAPES = ['box', 'ball', 'cylinder', 'cone', 'ring', 'dome'];
const num = (v, d, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(+v) && v !== null && v !== '' ? +v : d));
const vec = (v, d, lo, hi) => [0, 1, 2].map((i) => num(Array.isArray(v) ? v[i] : typeof v === 'number' ? v : undefined, d, lo, hi));
export const modelKey = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^m3d_|__[a-z0-9]+$/g, '').slice(0, 24);
const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h.toString(36); };

function cleanPart(p) {
  const shape = SHAPES.includes(p?.shape) ? p.shape : null; if (!shape) return null;
  let color = String(p.color || '').trim(); if (/^#[0-9a-f]{3}$/i.test(color)) color = '#' + [...color.slice(1)].map((c) => c + c).join('');
  return { shape, color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#c9a24a', size: vec(p.size, 10, 0.5, 400), at: vec(p.at, 0, -400, 500), rot: vec(p.rot, 0, -360, 360) };
}
function bounds(parts) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of parts) { const r = p.rot.some((a) => a % 180) ? Math.max(...p.size) / 2 : null; for (let i = 0; i < 3; i++) { const h = r ?? p.size[i] / 2; lo[i] = Math.min(lo[i], p.at[i] - h); hi[i] = Math.max(hi[i], p.at[i] + h); } }
  return { lo, hi };
}
/** validates and registers the script's "models"; returns {list, ids: plainName -> registered id} */
export function registerModels(raw) {
  const list = [], ids = {};
  for (const m of (Array.isArray(raw) ? raw : []).slice(0, 14)) {
    const name = modelKey(m?.id || m?.name), parts = (Array.isArray(m?.parts) ? m.parts : []).slice(0, 70).map(cleanPart).filter(Boolean);
    if (!name || !parts.length) continue;
    const kind = ['held', 'prop', 'building'].includes(m.kind) ? m.kind : 'prop';
    const id = `m3d_${name}__${hash(kind + JSON.stringify(parts))}`, box = bounds(parts);
    MODELS.set(id, { id, kind, parts, box, w: box.hi[0] - box.lo[0] });
    ids[name] = id; list.push({ id, kind, parts });
  }
  return { list, ids };
}
/** adds the model's shapes to a puppet builder. unit = world size of 1 model unit */
export function buildModel(pb, id, unit, mode) {
  const m = MODELS.get(id); if (!m) return false;
  const { lo, hi } = m.box; let off = [0, 0, 0], k = unit;
  if (mode === 'held') {
    k *= Math.min(1, 60 / Math.max(1, ...[0, 1, 2].map((i) => hi[i] - lo[i])));
    if (lo.some((v) => v > 6) || hi.some((v) => v < -6)) off = [0, 1, 2].map((i) => -(lo[i] + hi[i]) / 2);
  } else off = [-(lo[0] + hi[0]) / 2, -lo[1], -(lo[2] + hi[2]) / 2];
  for (const p of m.parts) {
    const [x, y, z] = p.at.map((v, i) => (v + off[i]) * k), [w, h, d] = p.size.map((v) => v * k), rot = p.rot.map((a) => (a * Math.PI) / 180), c = p.color;
    if (p.shape === 'box') pb.B(c, x, y, z, w, h, d, rot);
    else if (p.shape === 'ball') pb.E(c, x, y, z, w / 2, h / 2, d / 2, rot);
    else if (p.shape === 'cylinder') pb.Y(c, x, y, z, w / 2, h, d / 2, rot);
    else if (p.shape === 'cone') pb.K(c, x, y, z, w / 2, h, d / 2, rot);
    else if (p.shape === 'ring') pb.T(c, x, y, z, w / 2, h / 2, w / 2, 0.16, Math.PI * 2, rot);
    else pb.S(c, x, y - h / 2, z, w / 2, h, d / 2, 1.57, rot);
  }
  return true;
}
