/* Toonforge voices: a saved-voice cache (so a line is only ever generated once), a daily request counter for Groq,
   and a free built-in voice (Kokoro, runs on the device through WebAssembly, no limits, no key). */

/* ---------- cache of generated lines (IndexedDB) ---------- */
const DB = 'toonforge-voices', ST = 'lines';
let _db = null;
const openDb = () => _db || (_db = new Promise((res) => {
  try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); } catch { res(null); }
}));
export const cacheKey = (provider, voice, text) => `${provider}|${voice}|${text}`;
export async function cacheGet(key) {
  const d = await openDb(); if (!d) return null;
  return new Promise((res) => { try { const q = d.transaction(ST).objectStore(ST).get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch { res(null); } });
}
export async function cachePut(key, sr, data) {
  const d = await openDb(); if (!d) return;
  try {
    const tx = d.transaction(ST, 'readwrite'), st = tx.objectStore(ST);
    st.put({ sr, data: Float32Array.from(data), ts: Date.now() }, key);
    const cnt = st.count(); cnt.onsuccess = () => { // keep it from growing forever: drop the oldest when over 600 lines
      if (cnt.result <= 600) return;
      let n = cnt.result - 500; const cur = st.openCursor(); cur.onsuccess = () => { const c = cur.result; if (c && n-- > 0) { c.delete(); c.continue(); } };
    };
  } catch { /* storage full or blocked: just do without the cache */ }
}
export async function cacheClear() { const d = await openDb(); if (!d) return; try { d.transaction(ST, 'readwrite').objectStore(ST).clear(); } catch { /* */ } }

/* ---------- Groq daily request counter (Groq's free plan allows about 100 voice requests per UTC day) ---------- */
const QK = 'toonforge.ttsQuota.v1';
const today = () => new Date().toISOString().slice(0, 10);
export function quotaUsed() { try { const q = JSON.parse(localStorage.getItem(QK) || '{}'); return q.day === today() ? q.n || 0 : 0; } catch { return 0; } }
export function quotaBump() { try { localStorage.setItem(QK, JSON.stringify({ day: today(), n: quotaUsed() + 1 })); } catch { /* */ } }
export function quotaFull(limit) { try { localStorage.setItem(QK, JSON.stringify({ day: today(), n: Math.max(quotaUsed(), limit) })); } catch { /* */ } }

/* ---------- free built-in voice: Kokoro (82M model, about 90 MB, downloaded once and kept by the browser) ---------- */
export const KOKORO_URL = 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm';
export const KOKORO_MAP = { autumn: 'af_bella', diana: 'bf_emma', hannah: 'af_heart', austin: 'am_michael', daniel: 'bm_george', troy: 'am_adam' };
let tts = null, loading = null;
export async function loadKokoro(onProgress) {
  if (tts) return tts;
  if (loading) return loading;
  loading = (async () => {
    const { KokoroTTS } = await import(/* @vite-ignore */ KOKORO_URL);
    tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p) => { if (p && p.status === 'progress' && typeof p.progress === 'number') onProgress?.(Math.round(p.progress)); },
    });
    return tts;
  })().catch((e) => { loading = null; throw e; });
  return loading;
}
/** @returns {{sr:number, data:Float32Array}} mono samples */
export async function kokoroSpeak(text, groqVoice, onProgress) {
  const k = await loadKokoro(onProgress);
  const clean = String(text).replace(/^\s*\[[^\]]+\]\s*/, '').trim() || '...';
  const out = await k.generate(clean, { voice: KOKORO_MAP[groqVoice] || 'af_heart', speed: 1.08 });
  if (out && out.audio && out.sampling_rate) return { sr: out.sampling_rate, data: Float32Array.from(out.audio) };
  if (out && typeof out.toWav === 'function') return { wav: await out.toWav() };
  throw new Error('The built-in voice returned nothing.');
}
