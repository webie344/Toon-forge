import { planScene, lookFor, LOOKS } from './cinema.js';
/* Builds a ready-to-paste text-to-video prompt (Sora / Veo / Kling / Runway...) straight from the script,
   so it never depends on the chat AI's mood: exact looks of every character, then shot-by-shot directions. */
import { STYLE_INFO } from './styles.js';

const PAL = { black: '#15151a', 'dark grey': '#4a4d55', grey: '#9a9ca4', white: '#f5f5f5', cream: '#f3e6c8', beige: '#d9c3a0', brown: '#6b4428', 'light brown': '#a9774a', tan: '#c98f66', red: '#d62d2d', 'dark red': '#8a1c26', maroon: '#6e1f3a', orange: '#f08a24', gold: '#e8b923', yellow: '#f6dc3d', 'lime green': '#8ccb3f', green: '#2fa25b', 'dark green': '#1f5d3b', olive: '#5d6a3a', teal: '#1f9a97', 'sky blue': '#6cc4ef', 'light blue': '#b9d9f2', blue: '#2f6fd1', navy: '#25346b', purple: '#7a4fc9', pink: '#ef7fb0', 'hot pink': '#e0367f' };
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function colorName(c) {
  if (!/^#[0-9a-f]{6}$/i.test(c || '')) return '';
  const [r, g, b] = hex(c); let best = '', bd = 1e9;
  for (const [n, h] of Object.entries(PAL)) { const [R, G, B] = hex(h), d = (r - R) ** 2 + (g - G) ** 2 + (b - B) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}
function skinName(c) {
  if (!/^#[0-9a-f]{6}$/i.test(c || '')) return 'warm skin';
  const [r, g, b] = hex(c), l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
  return l > 0.78 ? 'light skin' : l > 0.62 ? 'tan skin' : l > 0.45 ? 'brown skin' : l > 0.3 ? 'dark brown skin' : 'deep dark brown skin';
}
const HAIR = { none: 'bald', short: 'short', buzz: 'buzz-cut', long: 'long', afro: 'afro', braids: 'braided', bun: 'bun', pony: 'ponytail', curly: 'curly', spiky: 'spiky', mohawk: 'mohawk', bob: 'bob-cut', dreads: 'dreadlocks', cap: 'short' };
const TOPS = { shirt: 'shirt', tee: 't-shirt', hoodie: 'hoodie', jacket: 'jacket', dress: 'dress', suit: 'suit', vest: 'vest', agbada: 'flowing agbada robe', robe: 'long robe', uniform: 'uniform', apron: 'apron', coat: 'coat', jersey: 'jersey' };

export function describeLook(ch) {
  if (!ch) return '';
  const L = ch.look || {}, bits = [];
  if (L.animal) bits.push(`a cartoon ${L.animal}`);
  else {
    bits.push(skinName(L.skin));
    if (L.hair && L.hair !== 'none') bits.push(`${colorName(L.hairC) ? colorName(L.hairC) + ' ' : ''}${HAIR[L.hair] || L.hair} hair`); else if (L.hair === 'none') bits.push('bald');
    if (L.beard && L.beard !== 'none') bits.push(`${L.beard}`);
    if (L.face?.includes('glasses')) bits.push('glasses');
    const top = TOPS[L.top] || (L.top ? L.top : 'top'); bits.push(`${colorName(L.topC) ? colorName(L.topC) + ' ' : ''}${top}${L.extra?.includes('tie') ? ' with a tie' : ''}`);
    if (L.bottom) bits.push(`${colorName(L.botC) ? colorName(L.botC) + ' ' : ''}${L.bottom}`); else if (L.botC) bits.push(`${colorName(L.botC)} trousers`);
    if (L.hat && L.hat !== 'none') bits.push(`${colorName(L.hatC) ? colorName(L.hatC) + ' ' : ''}${L.hat}`);
    if (L.extra?.includes('backpack')) bits.push('backpack');
  }
  if (ch.held) bits.push(`holding a ${String(ch.held).replace(/_/g, ' ')}`);
  return bits.join(', ');
}

const SIZE_TXT = { establishing: 'Extreme wide establishing shot (24mm lens), tiny figures in a rich environment', wide: 'Wide shot (28mm), full environment visible', full: 'Full-body shot (35mm)', two: 'Two-shot, both characters framed together (40mm)', medium: 'Medium shot, waist up (50mm)', mcu: 'Medium close-up, chest up (65mm)', close: 'Close-up on the face (85mm), shallow depth of field', ecu: 'Extreme close-up on the eyes (100mm macro feel)', ots: 'Over-the-shoulder shot, listener\'s shoulder soft in the foreground (65mm)' };
const MOVE_TXT = { static: 'locked-off camera', push_in: 'slow push-in', pull_out: 'slow pull-back', pan_left: 'gentle pan left', pan_right: 'gentle pan right', crane_up: 'crane up revealing the scene', crane_down: 'crane down', track: 'tracking shot following the movement', handheld: 'energetic handheld camera', dolly_zoom: 'dolly-zoom (vertigo effect)', orbit: 'slow orbit around the characters' };
const ANGLE_TXT = { low: 'low angle (hero framing)', high: 'high angle (makes them feel small)', dutch: 'tilted dutch angle', eye: '' };
const LOOK_TXT = { natural: 'natural colour', warm: 'warm golden-hour light', teal_orange: 'teal-and-orange blockbuster grade', cool: 'cool moonlit palette', noir: 'high-contrast noir, deep shadows', dream: 'soft dreamy glow, pastel haze', neon: 'neon-lit saturated colours', horror: 'desaturated eerie green shadows', vintage: 'faded vintage film stock' };
const CAM = { wide: 'Wide establishing shot', medium: 'Medium shot', close: 'Close-up on the face', talk: 'Medium over-the-shoulder shot', punch: 'Sudden crash-zoom on the face' };
const ACT = {
  idle: 'stands still, breathing', talk: 'talks animatedly with big hand gestures', walk: 'walks', run: 'runs', wave: 'waves', point: 'points', laugh: 'bursts out laughing, doubled over', sad: 'slumps, eyes watering', angry: 'fumes, fists clenched, brows lowered', dance: 'dances wildly', surprised: 'freezes, jaw dropped, eyes huge', jump: 'jumps into the air', punch: 'throws a punch', kick: 'throws a kick', hit: 'gets hit and reels back', fall: 'falls flat on the ground', cheer: 'cheers with both arms raised', clap: 'claps', think: 'rubs chin, thinking', shrug: 'shrugs', sleep: 'dozes off', cry: 'cries loudly',
};
const EMO = { cheerful: 'cheerfully', excited: 'excitedly', angry: 'angrily', sad: 'sadly', worried: 'nervously', surprised: 'in shock', proud: 'proudly', scared: 'terrified', laugh: 'laughing', curious: 'curiously', sly: 'slyly', listen: 'listening closely' };
const SFX = { boing: 'cartoon boing', bonk: 'bonk', vineboom: 'deep boom hit', scratch: 'record-scratch', wahwah: 'sad trombone wah-wah', buzzer: 'game-show buzzer', crickets: 'crickets', drumroll: 'drum roll', kaching: 'cash-register ka-ching', levelup: 'level-up jingle', heartbeat: 'heartbeat', censor: 'censor beep', bruh: 'low "bruh" sound', sting: 'dramatic sting', tada: 'ta-da fanfare', slide: 'slide-whistle fall', slideup: 'slide-whistle rise', gasp: 'gasp', punch: 'punch thud', splat: 'splat', clock: 'ticking clock', laugh: 'audience laughter', cheer: 'crowd cheer' };

export function buildVideoPrompt(s, { nameOf, charOf, aspect = '16:9 widescreen', styleId = 'puppet', bgName = (x) => x } = {}) {
  const out = [];
  const styleLine = styleId && styleId !== 'puppet' && STYLE_INFO[styleId] ? STYLE_INFO[styleId] : 'polished 3D cartoon animation, cel-shaded with thick dark outlines, rounded chunky shapes, big glossy expressive eyes, exaggerated squash-and-stretch acting, bright saturated colours, soft studio lighting';
  out.push('GLOBAL STYLE (put this at the start of every shot you generate)', `${styleLine}. Aspect ratio ${aspect}. Cinematic feature-animation look: motivated camera moves, shallow depth of field with soft bokeh backgrounds, rim lighting, rich colour grade, subtle film grain. Characters stay planted while talking and only move when they travel with purpose; acting is subtle and specific (eye darts, brow, breath) with big moments reserved for punchlines. Smooth 24-30 fps motion, clean readable silhouettes, funny exaggerated body language. No watermarks, no on-screen text except captions.`, '');
  out.push('CHARACTER SHEET (paste the matching line into every shot so each character always looks the same)');
  for (const id of s.cast) { const ch = charOf(id); out.push(`- ${nameOf(id)}${ch?.role ? ` (${ch.role.toLowerCase()})` : ''}: ${describeLook(ch)}. Oversized round head, big expressive eyes.`); }
  out.push('');
  let n = 0;
  s.scenes.forEach((sc, si) => {
    const place = bgName(sc.background);
    out.push(`SCENE ${si + 1}${sc.caption ? ` — "${sc.caption}"` : ''}: ${place}${sc.props?.length ? `; props: ${sc.props.map((p) => String(p.object || p.icon).replace(/_/g, ' ')).join(', ')}` : ''}`);
    // one generated clip per 1-2 beats keeps each clip short and controllable
    let plan = []; try { plan = planScene(sc); } catch { plan = []; }
    const look = LOOK_TXT[lookFor(sc, 'natural')] || '';
    if (sc.transition && sc.transition !== 'cut') out.push(`  Transition into this scene: ${sc.transition}.`);
    for (let i = 0; i < sc.beats.length; i += 2) {
      const grp = sc.beats.slice(i, i + 2), first = grp[0], pl = plan[i];
      const cam = pl ? [SIZE_TXT[pl.size], MOVE_TXT[pl.move] !== 'locked-off camera' && pl.move ? MOVE_TXT[pl.move] : '', ANGLE_TXT[pl.angle] || '', pl.focus && pl.focus !== 'all' ? `rack focus: ${pl.focus === 'listener' ? 'sharp on the listener' : pl.focus === 'both' ? 'both characters sharp' : 'sharp on the speaker'}, background softly blurred (bokeh)` : 'background softly blurred (bokeh)'].filter(Boolean).join(', ') : (CAM[first.camera || (i === 0 ? sc.camera : 'talk')] || CAM.medium);
      n++;
      const acts = grp.map((b) => {
        const who = nameOf(b.character), act = ACT[b.action] || b.action, emo = b.emotion && EMO[b.emotion] && b.emotion !== b.action ? ` ${EMO[b.emotion]}` : '';
        const mv = b.move ? `, ${b.move.includes('toward') && b.target ? `moving toward ${nameOf(b.target)}` : `moving ${b.move.replace(/_/g, ' ')}`}` : '';
        const line = b.line ? ` Says${emo ? emo : ''}: "${b.line}"` : '';
        const rx = b.reaction ? ` ${nameOf(b.reaction.character)} reacts: ${ACT[b.reaction.action] || b.reaction.action}.` : '';
        return `${who} ${act}${b.line ? '' : emo}${mv}.${line}${rx}`;
      }).join(' ');
      const sfx = grp.map((b) => b.sfx && SFX[b.sfx]).filter(Boolean);
      const hold = grp.some((b) => b.pause > 0.2) || (pl && pl.reaction) ? ' Hold a beat of silence before the line; the listener reacts with a visible expression.' : '';
      out.push(`  SHOT ${n} (4-6 s) — ${cam}. ${acts}${hold}${sfx.length ? ` Sound: ${sfx.join(', ')}.` : ''}${look ? ` Grade: ${look}.` : ''}`);
    }
    out.push('');
  });
  out.push(`MUSIC: ${s.music && s.music !== 'none' ? s.music + ' background music, comedic timing' : 'none'}. Voices: each character speaks the quoted lines in a voice that fits them.`, '',
    'HOW TO USE: generate one SHOT at a time (4-6 seconds each). For every shot paste GLOBAL STYLE + the CHARACTER SHEET lines of the characters in it + the SHOT text. Re-use the same seed or reference image if the tool allows it, then join the clips in any editor.');
  return out.join('\n');
}
