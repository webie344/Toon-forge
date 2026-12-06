/* Reference video reader: finds scene cuts, grabs a keyframe per scene and extracts 16 kHz audio, all on the device. */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function seek(v, t) {
  return new Promise((res) => {
    let done = false; const fin = () => { if (!done) { done = true; v.removeEventListener('seeked', fin); res(); } };
    v.addEventListener('seeked', fin); v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.05));
    setTimeout(fin, 4000);
  });
}

export async function extractScenes(file, onProgress = () => {}) {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('This browser cannot read that video. Try an MP4.')); setTimeout(() => rej(new Error('The video took too long to open.')), 20000); });
    const d = v.duration; if (!isFinite(d) || d < 1) throw new Error('Could not read the length of that video.');
    const N = Math.min(150, Math.max(10, Math.ceil(d / 0.5))), cv = document.createElement('canvas'); cv.width = 48; cv.height = 27;
    const g = cv.getContext('2d', { willReadFrequently: true });
    let prev = null; const diffs = [], times = [];
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) * d / N; await seek(v, t);
      g.drawImage(v, 0, 0, 48, 27); const px = g.getImageData(0, 0, 48, 27).data;
      let df = 0; if (prev) { for (let k = 0; k < px.length; k += 4) df += Math.abs(px[k] - prev[k]) + Math.abs(px[k + 1] - prev[k + 1]) + Math.abs(px[k + 2] - prev[k + 2]); df /= (px.length / 4) * 3; }
      diffs.push(df); times.push(t); prev = px; onProgress((i + 1) / N * 0.8);
    }
    const body = diffs.slice(1), mean = body.reduce((a, b) => a + b, 0) / Math.max(1, body.length), sd = Math.sqrt(body.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, body.length));
    const thr = Math.max(14, mean + 2.2 * sd);
    let cuts = []; let last = 0;
    for (let i = 1; i < N; i++) if (diffs[i] > thr) { const t = (times[i - 1] + times[i]) / 2; if (t - last >= 1.0 && d - t >= 0.8) { cuts.push({ t, s: diffs[i] }); last = t; } }
    if (cuts.length > 11) cuts = cuts.sort((a, b) => b.s - a.s).slice(0, 11).sort((a, b) => a.t - b.t);
    let bounds = [0, ...cuts.map((c) => c.t), d];
    if (bounds.length === 2 && d > 12) { const parts = Math.min(6, Math.ceil(d / 10)); bounds = Array.from({ length: parts + 1 }, (_, i) => (d * i) / parts); }
    const ar = v.videoHeight && v.videoWidth ? v.videoWidth / v.videoHeight : 16 / 9;
    const shot = async (t, w, q) => { await seek(v, t); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w / ar); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
    const scenes = [];
    for (let i = 0; i < bounds.length - 1; i++) {
      const start = bounds[i], end = bounds[i + 1], mid = (start + end) / 2;
      scenes.push({ start: +start.toFixed(1), end: +end.toFixed(1), thumb: await shot(mid, 160, 0.6), frame: await shot(mid, 448, 0.6), desc: '', speech: '' });
      onProgress(0.8 + 0.2 * (i + 1) / (bounds.length - 1));
    }
    return { duration: +d.toFixed(1), aspect: ar, scenes };
  } finally { URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); }
}

/** Decodes a video's audio track to a 16 kHz mono WAV (first 13 minutes) for speech-to-text. Returns null when the browser cannot. */
export async function audioToWav16k(file) {
  try {
    if (file.size > 150 * 1024 * 1024) return null;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ctx = new AC(); const buf = await ctx.decodeAudioData(await file.arrayBuffer()); ctx.close?.();
    const len = Math.min(buf.length, Math.floor(buf.sampleRate * 780)), rate = 16000;
    const off = new OfflineAudioContext(1, Math.ceil(len * rate / buf.sampleRate), rate), src = off.createBufferSource();
    src.buffer = buf; src.connect(off.destination); src.start(0);
    const pcm = (await off.startRendering()).getChannelData(0);
    const out = new DataView(new ArrayBuffer(44 + pcm.length * 2)), w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
    return new Blob([out], { type: 'audio/wav' });
  } catch (e) { console.warn('[toonforge] no audio from reference', e); return null; }
}
