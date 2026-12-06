/* Turns the "fragmented" MP4 that Chrome's MediaRecorder produces (no duration, a moof+mdat per chunk) into an ordinary
   MP4 (moov up front with full sample tables). Pure JavaScript, works offline, no re-encoding: seconds, not minutes.
   Returns a Blob, or null if the file is not a fragmented MP4 we understand (the caller then falls back). */

const u32 = (d, o) => d.getUint32(o);
const str4 = (d, o) => String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3));
const CONT = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf']);

function boxes(d, s, e) {
  const out = [];
  while (s + 8 <= e) {
    let size = u32(d, s), hdr = 8; const type = str4(d, s + 4);
    if (size === 1) { size = Number(d.getBigUint64(s + 8)); hdr = 16; } else if (size === 0) size = e - s;
    if (size < hdr || s + size > e) break;
    out.push({ type, start: s, end: s + size, body: s + hdr });
    s += size;
  }
  return out;
}
const kids = (d, b) => boxes(d, b.body, b.end);
const find = (d, b, t) => kids(d, b).find((k) => k.type === t);
const findAll = (d, b, t) => kids(d, b).filter((k) => k.type === t);

function mk(type, ...parts) {
  const len = parts.reduce((n, p) => n + p.length, 0), out = new Uint8Array(8 + len), dv = new DataView(out.buffer);
  dv.setUint32(0, 8 + len); for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  let o = 8; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const full = (ver, flags, n) => { const a = new Uint8Array(n); a[0] = ver; a[1] = (flags >> 16) & 255; a[2] = (flags >> 8) & 255; a[3] = flags & 255; return a; };

export async function fixFragmentedMp4(blob) {
  try {
    const buf = await blob.arrayBuffer(), u8 = new Uint8Array(buf), d = new DataView(buf), top = boxes(d, 0, buf.byteLength);
    const ftyp = top.find((b) => b.type === 'ftyp'), moov = top.find((b) => b.type === 'moov');
    if (!moov || !find(d, moov, 'mvex') || !top.some((b) => b.type === 'moof')) return null;
    // ---- tracks from the init segment
    const tracks = new Map();
    for (const trak of findAll(d, moov, 'trak')) {
      const tkhd = find(d, trak, 'tkhd'), mdia = find(d, trak, 'mdia'), mdhd = find(d, mdia, 'mdhd'), hdlr = find(d, mdia, 'hdlr');
      const tv = d.getUint8(tkhd.body), id = u32(d, tkhd.body + (tv ? 20 : 12)), mv = d.getUint8(mdhd.body), ts = u32(d, mdhd.body + (mv ? 20 : 12));
      tracks.set(id, { id, trak, ts, kind: str4(d, hdlr.body + 8), samples: [], trex: { dur: 0, size: 0, flags: 0 } });
    }
    for (const trex of findAll(d, find(d, moov, 'mvex'), 'trex')) { const t = tracks.get(u32(d, trex.body + 4)); if (t) t.trex = { dur: u32(d, trex.body + 12), size: u32(d, trex.body + 16), flags: u32(d, trex.body + 20) }; }
    // ---- samples from every fragment
    for (const moof of top.filter((b) => b.type === 'moof')) {
      for (const traf of findAll(d, moof, 'traf')) {
        const tfhd = find(d, traf, 'tfhd'), tf = (d.getUint8(tfhd.body + 1) << 16) | (d.getUint8(tfhd.body + 2) << 8) | d.getUint8(tfhd.body + 3);
        const tr = tracks.get(u32(d, tfhd.body + 4)); if (!tr) continue;
        let p = tfhd.body + 8, base = moof.start, dDur = tr.trex.dur, dSize = tr.trex.size, dFlags = tr.trex.flags;
        if (tf & 1) { base = Number(d.getBigUint64(p)); p += 8; }
        if (tf & 2) p += 4;
        if (tf & 8) { dDur = u32(d, p); p += 4; }
        if (tf & 0x10) { dSize = u32(d, p); p += 4; }
        if (tf & 0x20) { dFlags = u32(d, p); p += 4; }
        const tfdt = find(d, traf, 'tfdt'), t0 = tfdt ? (d.getUint8(tfdt.body) ? Number(d.getBigUint64(tfdt.body + 4)) : u32(d, tfdt.body + 4)) : null, g0 = tr.samples.length;
        (tr.groups ||= []).push({ t0, from: g0, to: g0 });
        let cursor = null;
        for (const trun of findAll(d, traf, 'trun')) {
          const ver = d.getUint8(trun.body), fl = (d.getUint8(trun.body + 1) << 16) | (d.getUint8(trun.body + 2) << 8) | d.getUint8(trun.body + 3), n = u32(d, trun.body + 4);
          let q = trun.body + 8, off;
          if (fl & 1) { off = base + d.getInt32(q); q += 4; } else if (cursor != null) off = cursor; else return null;
          let first = null; if (fl & 4) { first = u32(d, q); q += 4; }
          for (let i = 0; i < n; i++) {
            let dur = dDur, size = dSize, flags = i === 0 && first != null ? first : dFlags, cto = 0;
            if (fl & 0x100) { dur = u32(d, q); q += 4; }
            if (fl & 0x200) { size = u32(d, q); q += 4; }
            if (fl & 0x400) { flags = u32(d, q); q += 4; }
            if (fl & 0x800) { cto = ver ? d.getInt32(q) : u32(d, q); q += 4; }
            if (off + size > buf.byteLength) return null;
            tr.samples.push({ off, size, dur, sync: !(flags & 0x10000), cto }); off += size;
          }
          cursor = off;
        }
        tr.groups[tr.groups.length - 1].to = tr.samples.length;
      }
    }
    const list = [...tracks.values()].filter((t) => t.samples.length); if (!list.length) return null;
    for (const t of list) {                                                    // some muxers leave durations empty: derive them from the next fragment's start time
      const G = t.groups || [];
      G.forEach((g, k) => { const n = g.to - g.from, nxt = G[k + 1]; if (n && g.t0 != null && nxt && nxt.t0 != null && t.samples.slice(g.from, g.to).every((x) => !x.dur)) { const each = Math.max(1, Math.round((nxt.t0 - g.t0) / n)); for (let i = g.from; i < g.to; i++) t.samples[i].dur = each; } });
    }
    for (const t of list) { const fb = Math.round(t.ts / 30); t.samples.forEach((s) => { if (!s.dur) s.dur = fb; }); t.total = t.samples.reduce((n, s) => n + s.dur, 0); }
    // ---- sample table boxes
    const all = []; for (const t of list) t.samples.forEach((s, i) => all.push({ t, s, i })); all.sort((a, b) => a.s.off - b.s.off);
    const stblFor = (t, offsets) => {
      const S = t.samples, N = S.length, stsdBox = find(d, find(d, find(d, t.trak, 'mdia'), 'minf'), 'stbl'), stsd = u8.subarray(find(d, stsdBox, 'stsd').start, find(d, stsdBox, 'stsd').end);
      const runs = (vals) => { const r = []; for (const v of vals) { const l = r[r.length - 1]; if (l && l[0] === v) l[1]++; else r.push([v, 1]); } return r; };
      const stts = (() => { const r = runs(S.map((s) => s.dur)), a = full(0, 0, 8 + r.length * 8), v = new DataView(a.buffer); v.setUint32(4, r.length); r.forEach(([x, c], k) => { v.setUint32(8 + k * 8, c); v.setUint32(12 + k * 8, x); }); return mk('stts', a); })();
      const stsc = (() => { const a = full(0, 0, 20), v = new DataView(a.buffer); v.setUint32(4, 1); v.setUint32(8, 1); v.setUint32(12, 1); v.setUint32(16, 1); return mk('stsc', a); })();
      const stsz = (() => { const a = full(0, 0, 12 + N * 4), v = new DataView(a.buffer); v.setUint32(4, 0); v.setUint32(8, N); S.forEach((s, k) => v.setUint32(12 + k * 4, s.size)); return mk('stsz', a); })();
      const stco = (() => { const a = full(0, 0, 8 + N * 4), v = new DataView(a.buffer); v.setUint32(4, N); S.forEach((s, k) => v.setUint32(8 + k * 4, offsets ? offsets.get(s) : 0)); return mk('stco', a); })();
      const parts = [stsd, stts];
      if (S.some((s) => s.cto)) { const r = runs(S.map((s) => s.cto)), a = full(1, 0, 8 + r.length * 8), v = new DataView(a.buffer); v.setUint32(4, r.length); r.forEach(([x, c], k) => { v.setUint32(8 + k * 8, c); v.setInt32(12 + k * 8, x); }); parts.push(mk('ctts', a)); }
      if (t.kind === 'vide' && S.some((s) => !s.sync)) { const idx = []; S.forEach((s, k) => { if (s.sync) idx.push(k + 1); }); const a = full(0, 0, 8 + idx.length * 4), v = new DataView(a.buffer); v.setUint32(4, idx.length); idx.forEach((x, k) => v.setUint32(8 + k * 4, x)); parts.push(mk('stss', a)); }
      parts.push(stsc, stsz, stco);
      return mk('stbl', ...parts);
    };
    const movTs = u32(d, find(d, moov, 'mvhd').body + (d.getUint8(find(d, moov, 'mvhd').body) ? 20 : 12));
    const movDur = Math.max(...list.map((t) => Math.round(t.total * movTs / t.ts)));
    const copyBox = (b, mutate) => {                                            // re-emit a box, patching what we need
      if (b.type === 'mvex') return null;
      if (b.type === 'stbl') return mk('stbl');                               // placeholder, swapped below
      if (CONT.has(b.type)) { const parts = []; let s = b.body; for (const k of kids(d, b)) { const c = copyBox(k, mutate); if (c) parts.push(c); } return mk(b.type, ...parts); }
      const bytes = u8.slice(b.start, b.end), dv = new DataView(bytes.buffer), ver = bytes[8];
      if (b.type === 'mvhd') { if (ver) dv.setBigUint64(8 + 4 + 20, BigInt(movDur)); else dv.setUint32(8 + 4 + 12, movDur); }
      return bytes;
    };
    const build = (offsets) => {
      const parts = [];
      for (const k of kids(d, moov)) {
        if (k.type === 'mvex') continue;
        if (k.type === 'trak') {
          const id = (() => { const tk = find(d, k, 'tkhd'); return u32(d, tk.body + (d.getUint8(tk.body) ? 20 : 12)); })(), t = tracks.get(id);
          if (!t || !t.samples.length) continue;
          const patch = (b) => {
            if (b.type === 'stbl') return stblFor(t, offsets);
            if (CONT.has(b.type)) return mk(b.type, ...kids(d, b).map(patch));
            const bytes = u8.slice(b.start, b.end), dv = new DataView(bytes.buffer), ver = bytes[8];
            if (b.type === 'tkhd') { const dur = Math.round(t.total * movTs / t.ts); if (ver) dv.setBigUint64(8 + 4 + 24, BigInt(dur)); else dv.setUint32(8 + 4 + 16, dur); }
            if (b.type === 'mdhd') { if (ver) dv.setBigUint64(8 + 4 + 20, BigInt(t.total)); else dv.setUint32(8 + 4 + 12, t.total); }
            return bytes;
          };
          parts.push(mk('trak', ...kids(d, k).filter((c) => c.type !== 'edts').map(patch)));
        } else parts.push(copyBox(k));
      }
      return mk('moov', ...parts);
    };
    const head = ftyp ? u8.slice(ftyp.start, ftyp.end) : mk('ftyp', new TextEncoder().encode('isom'), new Uint8Array(4), new TextEncoder().encode('isomiso2avc1mp41'));
    const moov0 = build(null), dataStart = head.length + moov0.length + 8, offsets = new Map(); let pos = dataStart;
    for (const { s } of all) { offsets.set(s, pos); pos += s.size; }
    const moovF = build(offsets);
    if (moovF.length !== moov0.length) return null;
    const mdatHdr = new Uint8Array(8); new DataView(mdatHdr.buffer).setUint32(0, 8 + (pos - dataStart)); mdatHdr.set([109, 100, 97, 116], 4);
    return new Blob([head, moovF, mdatHdr, ...all.map(({ s }) => blob.slice(s.off, s.off + s.size))], { type: 'video/mp4' });
  } catch (e) { console.warn('[toonforge] mp4 remux failed', e); return null; }
}
