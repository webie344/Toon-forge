/* Little portraits for the cast list: each character rendered once by the same 3D puppet the videos use
   (flat 2D drawing if 3D is unavailable). Drawn lazily, only when scrolled into view. */
import { createKit } from './puppet3d.js';
import { loadThree } from './cast3d.js';
import { CAST_BY_ID } from './cast.js';
import { CHARACTERS, drawCharacter } from './rig.js';

const SIZE = 144, cache = new Map(), queue = [];
let studio, busy = false;

async function getStudio() {
  if (studio !== undefined) return studio;
  try {
    const T = await loadThree(); if (!T) return (studio = null);
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(SIZE, SIZE, false); renderer.setClearColor(0x000000, 0);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 50);
    scene.add(new T.HemisphereLight(0xffffff, 0x9aa0bd, 1.3));
    const d = new T.DirectionalLight(0xffffff, 2.2); d.position.set(-3, 5, 7); scene.add(d);
    studio = { T, renderer, scene, cam, kit: createKit(T) };
  } catch (e) { console.warn('[toonforge] no 3D portraits', e); studio = null; }
  return studio;
}

function shoot(s, id) {
  const c = CAST_BY_ID.get(id), L = c.look, p = new s.kit.Puppet({ ...L }, { rig: globalThis.__TF_DETAILED !== false });
  s.scene.add(p.root);
  p.pose('idle', 0.6, {}, { yaw: 0.32 }); p.smooth(0.016, true);
  const whole = L.beast || L.serpent || L.body || L.animal === 'long', k = p.sc || 1;
  if (whole) { s.cam.position.set(L.serpent ? 0.6 : 0, 1.1 * k, 6.2 * k); s.cam.lookAt(L.serpent ? 0.6 : 0, 1.0 * k, 0); }
  else { s.cam.position.set(0, 1.56 * k, 3.0 * k); s.cam.lookAt(0, 1.47 * k, 0); }
  p.root.scale.setScalar(k);
  s.renderer.render(s.scene, s.cam);
  const url = s.renderer.domElement.toDataURL('image/png');
  s.scene.remove(p.root);
  return url;
}

function flat(id) {
  const cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
  const ch = CHARACTERS.find((x) => x.id === id);
  drawCharacter(cv.getContext('2d'), ch, 'idle', 0.6, { x: SIZE / 2, y: SIZE * 1.38, scale: 0.68 });
  return cv.toDataURL('image/png');
}

async function pump() {
  if (busy) return; busy = true;
  const s = await getStudio();
  while (queue.length) {
    const el = queue.shift(); if (!el.isConnected) continue;
    const id = el.dataset.thumb, key = (globalThis.__TF_DETAILED === false ? 'b:' : 'd:') + id;
    try { if (!cache.has(key)) cache.set(key, s ? shoot(s, id) : flat(id)); show(el, cache.get(key)); } catch (e) { console.warn('[toonforge] portrait failed: ' + id, e); }
    await new Promise((r) => setTimeout(r, 0));
  }
  busy = false;
}
function show(el, url) { el.style.backgroundImage = `url(${url})`; el.textContent = ''; }

let io;
export function fillThumbs(root) {
  io?.disconnect();
  io = new IntersectionObserver((seen) => { for (const e of seen) if (e.isIntersecting) { io.unobserve(e.target); queue.push(e.target); } pump(); });
  for (const el of root.querySelectorAll('[data-thumb]')) { const url = cache.get((globalThis.__TF_DETAILED === false ? 'b:' : 'd:') + el.dataset.thumb); if (url) show(el, url); else io.observe(el); }
}
