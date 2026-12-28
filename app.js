import { MODELS, registerModels, modelKey } from './models.js';
import { createPay } from './pay.js';
import { SAMPLES } from './samples.js';
/* =====================================================================
   Toonforge — idea → script → 2D cartoon (stickmen, boards, icons, your images), recorded in the browser.

   SETUP
   1. Paste your Firebase web config and Cloudinary details into CONFIG below.
   2. Serve this folder over http (e.g. `npx serve` or VS Code Live Server).
      Opening index.html straight from disk blocks the JS modules.
   3. Add your Groq key in the app under Settings.
   Files: index.html, style.css, app.js, rig.js, icons.js, board.js, stage.js, fx.js, music.js, cards.js

   Firestore rules (Firebase console → Firestore → Rules):
     rules_version = '2';
     service cloud.firestore {
       match /databases/{db}/documents {
         match /users/{uid}/projects/{id} {
           allow read, write: if request.auth != null && request.auth.uid == uid;
         }
       }
     }
   ===================================================================== */

import { CHARACTERS, ACTION_INFO, ACTION_NAMES, BACKGROUND_NAMES, HELD_NAMES, HAT_NAMES, EMOTIONS, GRADIENT_BG_NAMES } from './rig.js';
import { normFx } from './fx.js';
import { Music, Sfx, MOODS, SFX_NAMES } from './music.js';
import { ICON_NAMES } from './icons.js';
import { BOARD_TYPES } from './board.js';
import { Stage } from './stage.js';
import { RIDE_IDS } from './vehicles.js';
import { normHouse, isHouseMove, ROOM_WORDS } from './house.js';
import { normSize, normMove, normAngle, normFocus, normTransition, normLook, LOOKS, LOOK_IDS } from './cinema.js';
import { FORMATS } from './formats.js';
import { fixFragmentedMp4 } from './mp4fix.js';
import { buildVideoPrompt } from './videoprompt.js';
import { cacheKey, cacheGet, cachePut, cacheClear, quotaUsed, quotaBump, quotaFull, kokoroSpeak, KOKORO_MAP } from './voices.js';
import { CAST_LIST, CAST_BY_ID, CAST_GROUPS, castId } from './cast.js';
import { OBJECTS, OBJECT_IDS } from './objects.js';
import { HAT3D, HELD3D } from './puppet3d.js';
import { Cast3D, loadThree } from './cast3d.js';
import { fillThumbs } from './thumbs.js';
import { extractScenes, audioToWav16k } from './ref.js';
import { STYLE_NAMES, STYLE_INFO } from './styles.js';
import { cleanMotion, POSE_NAMES, EASE_NAMES } from './choreo.js';
import { registerCharacter, sanitizeSvg, cleanSprites, LOOK_OPTIONS } from './custom.js';


/* ---------------------------------------------------------------------
   CONFIG
   --------------------------------------------------------------------- */
const CONFIG = {
  firebase: {
  apiKey: "AIzaSyC9jF-ocy6HjsVzWVVlAyXW-4aIFgA79-A",
    authDomain: "crypto-6517d.firebaseapp.com",
    projectId: "crypto-6517d",
    storageBucket: "crypto-6517d.firebasestorage.app",
    messagingSenderId: "60263975159",
    appId: "1:60263975159:web:bd53dcaad86d6ed9592bf2"
},
  cloudinary: {
    cloudName: 'ddtdqrh1b',
    uploadPreset: 'profile-pictures', // must be an *unsigned* preset
    folder: 'toonforge',
  },
  groq: {
    chatModel: 'openai/gpt-oss-120b', // llama-3.3-70b-versatile was retired by Groq on 2026-08-16
    ttsModel: 'canopylabs/orpheus-v1-english', // check Groq's current TTS models; change in Settings
  },
};

// your own values live in firebase-config.js, so updating the app never wipes them
if (window.TF_FIREBASE) Object.assign(CONFIG.firebase, window.TF_FIREBASE);
if (window.TF_CLOUDINARY?.cloudName) Object.assign(CONFIG.cloudinary, window.TF_CLOUDINARY);

/* ---------------------------------------------------------------------
   Small helpers
   --------------------------------------------------------------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isPlaceholder = (v) => !v || /^YOUR_/i.test(v);

function toast(msg, kind = 'info', ms = 4500) {
  // users never see technical messages; the chat tells them what they need in plain words
  if (/voices failed/i.test(msg)) state.voiceless = true;
  if (isSimple() && (kind !== 'ok' || state.busy)) {
    console.log('[toonforge]', msg);
    if (kind === 'error' && !state.busy) say('That did not work. Please check it and try again.', 'error');
    return;
  }
  say(msg, kind, ms);
}
function say(msg, kind = 'info', ms = 4500) {
  const t = document.createElement('div');
  t.className = `toast ${kind}`;
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('leave'); setTimeout(() => t.remove(), 300); }, ms);
}

function downloadBlob(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const slug = (s) => (s || 'toon').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'toon';

/* ---------------------------------------------------------------------
   Settings (browser only)
   --------------------------------------------------------------------- */
const SETTINGS_KEY = 'toonforge.settings.v1';
const settingsDefaults = () => ({
  groqKey: '',
  groqBase: '',
  chatModel: CONFIG.groq.chatModel,
  ttsProvider: 'groq', ttsFallback: true, ttsDailyLimit: 100,
  ttsModel: CONFIG.groq.ttsModel,
  elevenKey: '',
  cloudName: isPlaceholder(CONFIG.cloudinary.cloudName) ? '' : CONFIG.cloudinary.cloudName,
  uploadPreset: isPlaceholder(CONFIG.cloudinary.uploadPreset) ? '' : CONFIG.cloudinary.uploadPreset,
});
const RETIRED_MODELS = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen/qwen3-32b', 'meta-llama/llama-4-scout-17b-16e-instruct'];
function loadSettings() {
  try {
    const s = { ...settingsDefaults(), ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') };
    if (RETIRED_MODELS.includes(s.chatModel)) s.chatModel = CONFIG.groq.chatModel; // migrate old saved choice
    return s;
  } catch { return settingsDefaults(); }
}
function saveSettings(s) { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* storage blocked */ } }


/* ---------------------------------------------------------------------
   Domain data: cast, actions, normalisation
   --------------------------------------------------------------------- */
const CAST = CAST_LIST.map((c) => ({ id: c.id, name: c.name, role: c.role, group: c.group, voice: c.voice || 'austin', color: c.color || c.look.topC || '#5b6389', pitch: c.pitch || 1, rate: c.rate || 1 }));
const CAST_MAP = new Map(CAST.map((c) => [c.id, c]));
const castById = (id) => CAST_MAP.get(id);
const MAX_PINNED = 6, MAX_CAST = 30, MAX_SCENE_CAST = 8;
const DEFAULT_PREVIEW = ['tom', 'girl'];

const MOVES = ['house1', 'house2', 'house3', 'house4', 'house5', 'house6', 'far_left', 'left', 'center', 'right', 'far_right', 'toward', 'away'];
const CAMERAS = ['wide', 'medium', 'close'];
const BEAT_CAMERAS = [...CAMERAS, 'talk', 'punch'];  // plus every cinema shot size (see normSize)
const PROP_POS = ['off_left', 'far_left', 'left', 'center', 'right', 'far_right', 'off_right'];
const ACTION_DESC = {
  yawn: 'yawns and stretches', shiver: 'shivers with cold', search: 'looks around for something', peek: 'leans out to sneak a look', fistpump: 'pumps a fist in victory', beg: 'begs with both hands', tantrum: 'stomps and throws a tantrum', victory: 'spins and celebrates', faint: 'faints backwards', doubletake: 'does a comic double take', limp: 'limps, hurt (use with move)', march: 'marches proudly (use with move)', moonwalk: 'glides in a dance step (use with move)',
  nod: 'nods yes', shakehead: 'shakes head no', shrug: 'shrugs', phone: 'talks on a phone', drink: 'raises a hand to drink', leanin: 'leans forward in a discussion', slam: 'slams a hand down angrily', stretch: 'stretches both arms up',
  knock: 'knocks on a door', pickup: 'walks to "object" and picks it up (keeps holding it)', carry: 'walks holding it (add move)', putdown: 'puts down what is held', push: 'pushes "object" along', touch: 'reaches out and touches "object"', stand: 'stands up (planecabin)',
  firebreath: 'breathes a huge jet of real fire (dragons; ice_dragon breathes frost). "target" gets the blast', hover: 'takes off and stays floating in the air', skyfly: 'flies across the sky like a superhero (add move); stays airborne until "land"', land: 'flies down and lands', superspeed: 'super-speed dash with streaks (add move)', smash: 'super-strength ground punch with a shockwave', lift: 'holds something huge over the head; add "object":"car" (or bus, rock, house...)',
  eat: 'eats or drinks the held item', show: 'holds the held item up for everyone to see', give: 'hands the held item to "target"',
  dribble: 'runs with a football at the feet (add move)', shoot: 'shoots the football at goal', header: 'jumps and heads the football', keeper: 'goalkeeper dive and save', celebrate: 'goal celebration', bounce: 'dribbles a basketball (add move)', hoop: 'basketball jump shot', dunk: 'slam dunk', sprint: 'sprints at full speed (add move)',
  stance: 'fighting stance, ready', uppercut: 'rising uppercut (target close)', jumpkick: 'flying jump kick', spinkick: 'spinning kick', slash: 'sword or katana slash', stab: 'spear or sword thrust', throw: 'throws a shuriken', block: 'blocks an attack', dodge: 'leans back to dodge', backflip: 'backflip', powerup: 'shakes while gathering power', charge: 'runs in attacking', knockout: "knocked out cold (that character's last beat)", kneel: 'kneels respectfully', salute: 'salutes', guard: 'stands at attention', 
  sit: 'sits on the floor', game: 'sits playing a video game with a controller (living room!)', sleep: 'sits dozing, eyes closed', cheer: 'jumps with both arms up', scared: 'shakes in fright', fly: 'floats and flaps (dragons, fairies, reindeer)', bow: 'bows politely', think: 'hand on chin', cry: 'sobs into hands', facepalm: 'hand on face', dab: 'victory dab', sneak: 'creeps along quietly',
  idle: 'stand still', walk: 'walk (can travel)', run: 'run (can travel)', wave: 'wave hello/goodbye', talk: 'speak (default for dialogue)',
  point: 'point at the board or at something (use when presenting)', laugh: 'laugh', sad: 'look sad', angry: 'get angry', dance: 'dance / celebrate',
  surprised: 'look shocked', jump: 'jump (excited)', punch: 'throw a punch (target must be close)', kick: 'throw a kick (target must be close)',
  hit: 'flinch from being hit', fall: "fall down and stay down (a character's very last beat only)",
};
const ACTION_ALIASES = {
  walking: 'walk', running: 'run', sprint: 'run', dash: 'run', jog: 'run', grab: 'pickup', hold: 'pickup', takeobject: 'pickup', drop: 'putdown', setdown: 'putdown', shove: 'push', poke: 'touch', pat: 'touch', knockdoor: 'knock', standup: 'stand', sitdown: 'sit', fight: 'punch', punching: 'punch', kicking: 'kick',
  die: 'fall', death: 'fall', dead: 'fall', collapse: 'fall', roll: 'jump', aim: 'point', pointing: 'point', present: 'point', presenting: 'point',
  explain: 'talk', speak: 'talk', talking: 'talk', gesture: 'talk', greet: 'wave', hurt: 'hit', react: 'hit', 
  fire: 'firebreath', breathefire: 'firebreath', breathesfire: 'firebreath', flame: 'firebreath', frostbreath: 'firebreath', takeoff: 'hover', float: 'hover', levitate: 'hover', soar: 'skyfly', flyacross: 'skyfly', superfly: 'skyfly', landing: 'land', speed: 'superspeed', superrun: 'superspeed', zoom: 'superspeed', groundpound: 'smash', superpunch: 'smash', superstrength: 'smash', liftheavy: 'lift', carry: 'lift',
  laughing: 'laugh', shocked: 'surprised', mad: 'angry', dancing: 'dance', celebrate: 'dance', shoot: 'point',
};
const actionKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const resolveAction = (s) => { const k = actionKey(s); return ACTION_INFO[k] ? k : ACTION_ALIASES[k] || null; };
const ATTACKS = ['punch', 'kick'];

const EXAMPLES = [
  'Explain the advantages of exercising every day',
  'Two farmers argue over a stolen goat, then make peace',
  'How compound interest works, step by step',
  'A promo for my new coffee shop, Brew & Co.',
];

const STYLE_NOTES = {
  auto: 'Tell it as a narrated cartoon STORY in scenic backgrounds (layout "scene"), even when the idea is a fact or a lesson. Use the presenter layout only if the user explicitly asks for a presenter or a list of tips.',
  explainer: 'Make an EXPLAINER in the PRESENTER layout: a host looks straight at the viewer and explains, while info cards pop up on the left and right and the host points at each one.',
  story: 'Make a STORY with a clear beginning, problem and ending. Characters talk to each other and act things out in scenic backgrounds (layout "scene"). Use the presenter layout only for a short narrator moment.',
  comedy: 'Make a COMEDY with punchy dialogue, exaggerated reactions, a jump, a fall or a funny slip.',
  promo: 'Make a PROMO (a short advert) in the PRESENTER layout: a hook, benefits on pop-up cards, a call to action, a burst of confetti at the end.',
};

const ENERGY_NOTES = {
  calm: 'Delivery is natural and relaxed.',
  lively: 'Tell it like an excited Roblox story: the narrator sounds amazed, most sentences are short and punchy, with exclamation marks and hooks (BUT THEN! Wait, what?! You will not believe this!) and a new surprise every scene. Use emotion "excited", "surprised" or "dramatic" on narrator beats.',
  hyped: 'Dialogue is HIGH ENERGY: short punchy lines, many exclamation marks, enthusiasm and big reactions.',
};

function refBlock(ref) {
  if (!ref?.scenes?.length) return '';
  const exact = ref.mode !== 'story';
  const rows = ref.scenes.map((s, i) => `Scene ${i + 1} (${s.start}s-${s.end}s, ${(s.end - s.start).toFixed(1)}s): ${s.desc ? 'looks like: ' + s.desc + '. ' : ''}${s.speech ? 'speech: "' + s.speech.slice(0, 260) + '"' : 'no speech'}`).join('\n');
  return `\n\nREFERENCE VIDEO: the user supplied a reference video (${ref.duration}s, ${ref.scenes.length} scenes${ref.words ? ', ' + ref.words + ' words spoken' : ''}). ${exact ? 'RECREATE it as a cartoon: same story beats, same order, same jokes and pacing, but in your own words and with catalogue characters and objects that fit (never copy lines word for word).' : 'REUSE ITS STRUCTURE with a NEW story: keep the same number of scenes, shot types, pacing and mood, but write a new story from the user idea.'}\n${rows}\nRules for the reference: output exactly ${ref.scenes.length} scenes in this order. Spoken dialogue in a scene should take roughly as long as the scene (about 2.5 words per second), so a long scene needs more lines. The user's idea says what to change, add or keep.`;
}

// Groq's free plan allows about 8,000 tokens a minute, counting the question AND the answer, so the built-in
// writer gets a short brief. (The long one is still what "Copy brief for Claude" gives.)
function compactPrompt(pinned, length, images, energy, ref) {
  const scenes = ref?.scenes?.length || (length === 'long' ? 7 : 6);
  const ids = 'tom bean boy girl dad mom granny grandpa student_boy student_girl sky_zuri volt_kid titan_tobi nova_girl giant_bako giant_mimi giant_stone teacher_man teacher_woman scientist farmer village_chief market_woman policeman thief doctor nurse firefighter chef builder pilot astronaut reporter footballer musician king queen princess knight wizard witch pirate ninja cowboy clown bolt alien zombie ghost kit dog bear panda lion monkey cow goat elephant dragon santa elf_girl fairy snowman gingerbread genie ogre president ice_dragon baby_dragon'.split(' ');
  return `You write short, funny cartoon stories that are acted out by 3D puppets. Return ONLY JSON.
STORY: one impossible but simple rule, said in the first line while we see it happen. A narrator in the story tells it ("vo":true). Try three times, each bigger and sillier, then a twist planted in scene 1. The last line leads back to the first. Short spoken lines (4-14 words). No morals. Voice: ${energy === 'calm' ? 'calm' : 'excited'}. If the idea is a fact or lesson, teach it through the story.
EXACTLY ${scenes} scenes, 3 beats each. Every beat has an action and an emotion. At most 4 characters per scene.
characters: ${[...new Set([...pinned, ...ids])].join(' ')}
backgrounds: ${BACKGROUND_NAMES.join(' ')}${images.length ? ' ' + images.map((i) => i.id).join(' ') : ''}
actions: ${ACTION_NAMES.join(' ')}
town: visitor "move":"house2".."house6" walks down the street, scene "homes":{"id":2}; "knock" at doors. planecabin: cast sit in rows, "stand"/"sit". objects: pickup, carry, push, touch (add "object"), putdown. sky_zuri/nova_girl fly (hover, skyfly+move, land); volt_kid superspeed+move; titan_tobi smash, lift (add "object":"car"); dragons firebreath+target; giants are huge. Places: nightclub (dance), town, sea, beach, volcano (erupts), runway and planecabin (scene "flight":"takeoff|fly|land").
emotions: excited cheerful calm sad angry worried surprised smug curious sarcastic deadpan whisper dramatic proud laugh
props: house village_hut school shop castle tree palm_tree bush rock haystack car bus truck motorbike table chair bed sofa tv fridge gift_box cake balloon fireworks trophy_podium market_stall fountain crown potion
held items: ${HELD3D.join(' ')}
sfx (only some beats): fire boom boing bonk vineboom scratch wahwah drumroll tada gasp slide kaching
${pinned.length ? `Include these characters: ${pinned.join(', ')}.\n` : ''}JSON shape (leave out fields you do not need):
{"title":"","narrator":"id","music":"upbeat|playful|calm|dramatic","cast":["id"],"scenes":[{"background":"","cast":["id"],"props":[{"object":"","at":"far_left|left|center|right|far_right"}],"beats":[{"character":"id","action":"","line":"","vo":true,"emotion":"","camera":"wide|medium|close","target":"id","move":"left|center|right|toward|away","prop":"held item","sfx":""}]}]}`;
}

function buildSystemPrompt(pinned, genre, length, images, energy = 'lively', ref = null, opts = {}) {
  if (!opts.custom) return compactPrompt(pinned, length, images, energy, ref);
  const sceneCount = ref?.scenes?.length ? `exactly ${ref.scenes.length}` : { short: '5 or 6', standard: '8 to 10', long: '11 to 14' }[length] || '8 to 10';
  const castList = CAST_GROUPS.map((g) => `${g}: ${CAST.filter((c) => c.group === g).map((c) => `${c.id} (${c.role.split(/ (?:in|with|who|that) /)[0].toLowerCase()})`).join(', ')}`).join('\n');
  const objCats = [...new Set(OBJECTS.map((o) => o.cat))];
  const objList = objCats.map((c) => `${c}: ${OBJECTS.filter((o) => o.cat === c).map((o) => o.id).join(', ')}`).join('\n');
  const pin = pinned.length ? `\nThe user insists on these characters, include them: ${pinned.join(', ')}.\n` : '';
  const actions = ACTION_NAMES.map((k) => `- ${k}: ${ACTION_DESC[k] || ''}`).join('\n');
  const imgList = images.length
    ? `\nUSER IMAGES (use these exact ids):\n${images.map((i) => `- ${i.id}: "${i.label}"`).join('\n')}\nShow an image on the board with {"type":"image","image":"<id>","label":"caption"}, or use its id as a scene "background". Use each image at least once.\n`
    : '';
  const out = `You are the director of a short animated cartoon with little 3D puppet actors. ${STYLE_NOTES[genre] || STYLE_NOTES.auto}
The engine acts out your script, so use ONLY the characters, objects, actions, backgrounds, icons and board types listed here.

CHARACTER CATALOGUE (you are the casting director: pick whoever the story needs, by id; you can use ANY of them):
${castList}
${pin}
CUSTOM CHARACTERS: prefer catalogue characters, but when the story needs a specific person who is not in the catalogue (a bald wizard with a long beard, a girl in a yellow raincoat, a rival with a scar and shades, a person seen in the reference video) INVENT them. Put up to 4 in the top-level "characters" array, then use their id in "cast", scenes and beats like any other character:
{"id":"lowercase_snake_id","name":"Short Name","role":"who they are","voice":"autumn|diana|hannah|austin|daniel|troy","look":{"skin":"#hex","hair":"${LOOK_OPTIONS.hair.join('|')}","hairC":"#hex","beard":"${LOOK_OPTIONS.beard.filter(Boolean).join('|')} or omit","hat":"${LOOK_OPTIONS.hat.join('|')} or omit","hatC":"#hex","hat2":"#hex","top":"${LOOK_OPTIONS.top.join('|')}","topC":"#hex","top2":"#hex","bottom":"${LOOK_OPTIONS.bottom.join('|')}","botC":"#hex","shoeC":"#hex","build":"${LOOK_OPTIONS.build.join('|')}","face":["${LOOK_OPTIONS.face.join('|')}"],"extra":["${LOOK_OPTIONS.extra.join('|')}"]}}
Skin tones range from #f7dccb (pale) through #c98f66 and #a56b45 to #4f2f1f (deep). Use colours that match the description.

OBJECT CATALOGUE (scenery, vehicles and buildings for "props"):
${objList}

CASTING RULES
- In "cast", scenes and every beat's "character"/"target", write the EXACT id (e.g. teacher_man, or the id of your custom character), never a display name. Give every speaker in the story their own character: never let one character voice several roles.
- Cast the story properly: a police chase needs policeman or policewoman + thief + police_car; a school story needs teacher_woman/teacher_man + student_boy/student_girl + school/classroom; a village story needs villager_man, villager_woman, village_chief, farmer, village_hut; a hospital story needs doctor, nurse, ambulance.
- At most ${MAX_CAST} named characters in the whole video and at most ${MAX_SCENE_CAST} per scene (2-4 is usual). Characters who speak need dialogue lines.
- Different scenes may use different characters. List who is on screen in each scene's "cast".
- "extras" are silent background people that fill a place (e.g. 3 student_boy/student_girl in a classroom, villagers at a market, a crowd at a match): up to 14 per scene, only in "scene" layout.
- Props: up to 6 per scene, place buildings and trees far left/far right, vehicles near the middle. A vehicle can DRIVE across: {"object":"police_car","at":"off_left","to":"center"}. Positions: off_left, far_left, left, center, right, far_right, off_right. Optional "scale" 0.6-2 (buildings and mountains look good at 1.2-1.8). Sky objects (sun, moon, cloud, balloon, plane, helicopter) go high automatically.

ACTIONS:
${actions}

BACKGROUNDS: ${BACKGROUND_NAMES.join(', ')}
LIVING PLACES (they move by themselves): nightclub (dance floor, DJ, dancers), town (deep Roblox houses, neighbours outside and in the windows), sea (pier, waves, whale, boat), beach, volcano (really erupts), runway (a big plane behind the actors), planecabin (inside a flying plane). For runway and planecabin set scene "flight":"takeoff", "fly" or "land"; tell a trip in that order.
TOWN STREET (background "town"): houses house1..house6 stand in a row. The visitor walks from house to house with "move":"house2" and so on, then uses "knock", "wave", "talk" with the neighbour. Say who lives where with scene "homes":{"granny":2,"dad":3}.
PLANE (background "planecabin"): everyone starts seated in rows; "stand" gets up, "sit" sits back down.
OBJECTS: "pickup", "push", "touch" need "object" (a prop id such as gift_box, chair, ball); "putdown" sets it down.
SUPER POWERS: heroes sky_zuri and nova_girl use "hover", "skyfly" (add move) and "land"; volt_kid uses "superspeed" (add move); titan_tobi uses "smash" and "lift" (add "object":"car"). Dragons (dragon, baby_dragon, ice_dragon) use "firebreath" with "target". Giants (giant_bako, giant_mimi, giant_stone) are twice as tall: put at most one or two in a scene.
CAMERAS: ${CAMERAS.join(', ')}
VEHICLES (people can really get in): give the scene a prop {"object":"<vehicle>","at":"left|center|right","park":true,"scale":1.3}. Beat "enter":"<vehicle>" (character walks to it, door opens, sits inside), "drive":"off_right" (the vehicle drives/flies/sails away with passengers), "exit":true (gets out). Rideable: ${RIDE_IDS.join(', ')}. Good places: dock, airport, garage, station, highway.
HOUSES: scene "house":{"rooms":["hall","living","kitchen"],"upstairs":["bedroom","bathroom"]} is a real 3D house: solid from outside, and a room only opens up while someone is inside it (add "view":"cutaway" to see every room at once like a dollhouse) (max 4 rooms downstairs; room types: ${ROOM_WORDS.join(', ')}). Beat "move":"kitchen" walks through the open doors to that room; "upstairs"/"downstairs" use the stairs; "outside" leaves via the front door.
MOVES (optional, a character travels while doing walk or run): ${MOVES.join(', ')} ("toward"/"away" go up to or away from "target")
HATS: ${HAT3D.join(', ')}.  HELD ITEMS: ${HELD3D.join(', ')}.
ICONS (for boards and props): ${ICON_NAMES.join(', ')}
${imgList}
Return ONLY a JSON object, no markdown, in exactly this shape:
{
  "title": "catchy title, max 6 words (never shown on screen)",
  "narrator": "cast id of the storyteller",
  "logline": "one sentence summary",
  "master_prompt": "one rich paragraph (80-140 words) describing the whole video visually, usable in any text-to-video tool",
  "music": "upbeat|playful|calm|dramatic|none",
  "style": "one of the art styles",
  "characters": [ optional custom characters, see CUSTOM CHARACTERS ],
  "cast": ["every character id used in the video"],
  "outfits": { "<cast id>": { "hat": "a hat or none (optional: characters already wear fitting outfits)", "held": "a held item or none" } },
  "scenes": [
    {
      "background": "one of the backgrounds${images.length ? ' or a user image id' : ''}",
      "layout": "presenter|scene",
      "camera": "wide|medium|close",
      "style": "optional art style for this scene",
      "look": "optional colour grade: natural|warm|teal_orange|cool|noir|dream|neon|horror|vintage",
      "transition": "optional way INTO this scene: dissolve|fade|wipe|whip|smash|iris|cut|rewind",
      "cast": ["ids on screen in this scene"],
      "extras": [ { "id": "a catalogue character id", "action": "idle|cheer" } ],
      "props": [ { "object": "an object id", "at": "position", "to": "optional position", "scale": 1 } ],
      "cards": [],
      "beats": [
        { "character": "cast id", "action": "an action", "line": "dialogue or narration or empty", "vo": true, "emotion": "an emotion or empty", "move": "a move or null", "target": "cast id or empty", "camera": "optional shot: establishing|wide|full|two|medium|mcu|close|ecu|ots", "angle": "optional: eye|low|high|dutch", "cam_move": "optional: static|push_in|pull_out|pan_left|pan_right|crane_up|track|handheld|dolly_zoom|orbit", "focus": "optional: speaker|listener|both", "pause": 0, "sfx": "optional sound or empty", "card": false, "duration": 1.5, "reaction": null, "fx": null, "motion": null, "prop": "optional held item this character has from now on, or none" }
      ]
    }
  ]
}

PRESENTER LAYOUT (scene "layout":"presenter"): a motion-graphic backdrop, the host in the middle looking at the viewer, and CARDS that pop in on the left and right. When a beat has "card": true the next card pops up (in array order), the host turns to it and points while explaining it, then looks back at the viewer.
Card shape: {"side":"left|right","title":"2-4 words","text":"optional one short line","icon":"icon name","value":"optional big number like 73%","image":"optional user image id"}
- 2 to 4 cards per presenter scene, alternate left and right, at most 3 per side.
- Beat 1 of a scene is a greeting/intro straight to the viewer with NO card; then one card beat per card, in order. Set "card": true on those beats.
- Presenter backdrops: ${GRADIENT_BG_NAMES.join(', ')} (vary them between scenes). Scenic backdrops (farm, market, city...) are for "scene" layout stories.
- Cards hold the key words; the host's lines explain them. Do not repeat the card text word for word.

CHOREOGRAPHY (optional "motion" on a beat, this is how you direct the acting instead of using stiff presets): a list of timed keyframes, t = seconds from the start of the beat (0 to 6, at most 6 keys). The character blends smoothly between them on top of the beat's action, and returns to normal afterwards.
  "motion":[{"t":0.3,"pose":"arms_wide","ease":"overshoot"},{"t":1.1,"pose":"point_forward","ease":"snap","hold":0.4}]
  Named poses: ${POSE_NAMES.join(', ')}.
  Or write your own pose with joint angles: "pose":{"aR":[shoulder,elbow],"aL":[shoulder,elbow],"lR":[thigh,knee],"lL":[thigh,knee],"lean":-0.9..0.9 (forward is +),"tilt":-0.6..0.6 (head),"lift":0..40 (hop, px),"rot":-1.3..1.3 (body roll),"sx":0.7..1.3,"sy":0.7..1.3 (squash and stretch),"mood":"smile|laugh|sad|angry|o","eyes":"open|closed|happy|wide|angry|sad|x"}. Shoulder 0 = arm hanging, 1.5 = straight forward, 2.9 = straight up; elbow 0 = straight, 2 = fully bent; thigh + = forward; knee 0 = straight. Only list the fields you want to change.
  Eases: ${EASE_NAMES.join(', ')} (overshoot = springy, anticipate = wind-up first, snap = fast then settle, bounce). Use "motion":{"keys":[...],"loop":true} for repeating movement. Use anticipation (a small opposite move first) before big moves, overshoot on arrivals, and hold key moments. Give every important beat (reactions, jokes, reveals, fights) its own motion so no two look the same. Beats with no "motion" use the default animation.

ART STYLE: the whole cartoon can be restyled. Set a top-level "style" for the video, and optionally a "style" on a scene to switch look (a dream, a flashback, a news clip). Styles: ${STYLE_NAMES.map((k) => `${k} (${STYLE_INFO[k]})`).join('; ')}. ${STYLE_NAMES.includes(state.look) ? `The user chose "${state.look}" for the whole video: use exactly that and do not set scene styles.` : 'Use "puppet" (the glossy 3D toy look) for the whole video and do not set scene styles, unless the user asks for another look.'}

EMOTIONS (the "emotion" of a beat drives the face AND the voice; vary them, most spoken lines should have one): ${EMOTIONS.join(', ')}
${ENERGY_NOTES[energy] || ENERGY_NOTES.lively}

ON-SCREEN ANIMATION: optional "fx" on a beat (at most one per beat; use 2 to 5 in the video wherever a visual helps). It plays while the character speaks, in the space above the host's head (it plays at the same time as cards):
- {"type":"morph","steps":[["2","+","3"],["5"]]}  symbols, numbers, short words or icon names that transform step by step (~1.3 s each, max 5 steps, 7 tokens each). Use + − × ÷ = ? → %. Examples: 2 + 3 becomes 5; ["lightbulb","+","check"] becomes ["trophy"]; ["cause","→","effect"]
- {"type":"pop","items":["star","star","star"]}  items pop in one by one (icons or short words)
- {"type":"count","from":0,"to":73,"suffix":"%","label":"of people agree"}  a number counting up
- {"type":"bars","title":"Sales","items":[{"label":"2022","value":30},{"label":"2023","value":55}]}  growing bars (2-5)
- {"type":"burst","icon":"star"} celebration · {"type":"rain","icon":"money"} falling icons · {"type":"word","text":"WOW!"} comic word · {"type":"grow","icon":"tree","label":"it grows"}
fx is for ANY topic, not only maths: illustrate whatever is being said. "music" should match the mood.

RULES
- ${sceneCount} scenes, ${ref?.scenes?.length ? '2 to 10' : '1 to 4'} beats each. Omit every optional field you do not need (no empty strings or nulls) to keep the JSON short.
- Every line of dialogue goes on a beat; at most 20 words per line; write in the same language as the idea. Every character should speak.
- TELL IT LIKE A VIRAL TALL TALE (scene layout):
  * COLD OPEN: scene 1 drops the viewer into the most gripping moment, mid-action. No greeting, title, topic statement, introduction or "today we". If that moment comes from later in the story, give scene 2 "transition":"rewind" and start telling how it began. Use rewind at most once.
  * NARRATOR: one excited character tells THEIR OWN story in the first person ("I", "my"), like hot gossip to a best friend; set top-level "narrator" to their id. Narrator lines are beats with "vo": true; "character" is whoever is ON CAMERA and "action" is what they visibly do. Most lines are narration; characters jump in with short shouts of 1-4 words.
  * KEEP THEM WATCHING: the first line is a shocking claim of at most 10 words. Every 2 or 3 lines add a turn ("But that's not the worst part.", "Then I saw it."), a question or a shout. Use exclamation marks and varied emotions. Never use "pause".
  * ONE SENTENCE = ONE PICTURE: each line is 4-14 plain spoken words and the picture changes with it (new action, person, prop, shot or place).
  * STORY SHAPE: one impossible but simple premise with a number or price ("five million straws, one golden needle"); a world obsessed with it; 3 escalating attempts, each sillier and bigger; a named side character who returns; the whole town joins; total failure; then a twist that was PLANTED in scene 1 (a prop or detail visible from the start, never pointed out); finally a short payoff that calls back the running jokes.
  * Be specific and surprising (names, ages, odd objects, exact numbers). Banned: morals, "learned a lesson", "friendship", generic chatter, explaining the joke.
  * Never copy an existing video's characters or plot: invent your own.
  * Crowds: use 8-14 "extras" for town-wide moments.
  * Camera: "establishing" for scale, "close"/"ecu" for reactions and the clue's payoff, "punch" once. Use "move" only when someone really travels.
  * Add "sfx" on the beats that need a sound. Pick from: ${SFX_NAMES.join(', ')}.
    Guide: wahwah/buzzer/crickets = a failed joke or embarrassment; vineboom/scratch = a shock or sudden stop; bruh = disbelief; boing = a jump or bounce; bonk/punch/splat = hits and falls; slide = a fall; kaching = money; drumroll = before a reveal; heartbeat/clock = tension; tada/levelup/cheer = a win; gasp = surprise; censor = something rude. Use 3-6 sound effects in a video, never on every beat. A punchline sound plays right AFTER the line.
  * Give characters strong emotions and big actions (jump, fall, point, laugh, angry) so they are never just standing and talking.
- Explainers and promos: use layout "presenter", camera "medium" (use "close" for emphasis moments), and 2 or 3 scenes with different backdrops. A friendly outfit helps (e.g. hat "cap" or none); no held item needed because the host points with a hand.
- Stories: choose a fitting background (farm, market, classroom, office, kitchen, pitch, city, forest, desert, snow, arena, studio). Fill the scene with catalogue objects (houses, trees, cars, a school, a police station…) so every place looks real. Characters already wear their outfits, so you rarely need "outfits".
- Fights are cartoonish and non-graphic: first a beat with action "run", move "toward", target; then "punch" or "kick" with the victim reacting {"character":"id","action":"hit"}. "fall" only as a character's last beat.
- "duration" (1-4 s) only matters for beats with no dialogue.
- Output valid JSON only.`;
  const builder = !opts.custom ? '' : `

BUILD YOUR OWN 3D THINGS AND MOVES (use this whenever the story needs something that is not in the lists; do not settle for a wrong object):
- Top-level "models": up to 14. {"id":"trumpet","kind":"held|prop|building","parts":[{"shape":"box|ball|cylinder|cone|ring|dome","size":[width,height,depth],"at":[x,y,z],"rot":[x,y,z],"color":"#hex"}]}
- Units: a standing person is about 100 tall. x is right, y is up, z is toward the camera. "at" is the CENTRE of the part, "rot" is in degrees. A cylinder and cone stand upright (height on y); a ring faces the camera.
- "held": 8-50 units, with the hand grip at [0,0,0]. Use its id in a beat's "prop".
- "prop" and "building": the bottom is at y=0. A prop is 20-150 tall, a building 150-320 tall and at most 320 wide. Put its id in a scene's "props" as "object", for example {"object":"candy_tower","at":"far_left","scale":1}.
- Use 8-40 parts so it is recognisable: add the details (windows, doors, roof, buttons, stripes) slightly in front (larger z) of the surface they sit on. At most 70 parts.
- Top-level "actions": up to 12 new moves. {"id":"moonwalk","loop":true,"keys":[{"t":0,"pose":{...}},{"t":0.4,"pose":{...}}]} with 2-8 keys, using the pose fields from CHOREOGRAPHY. Then write "action":"moonwalk" on a beat. Add "move" if the character should travel.`;
  const customArt = !opts.custom ? '' : `

CUSTOM ART (you may draw your own scenery; this is what makes scenes look unique and close to a reference picture):
- scene "art": a full-frame SVG string that REPLACES the backdrop. viewBox="0 0 1280 720", draw with shapes, paths and gradients. The ground line is at about y=570 (characters stand there), so keep the sky/walls above it and the floor/road/grass below it. No <script>, no external images or fonts, no <text>, at most 40 KB.
- scene "sprites": up to 8 extra drawn objects: {"svg":"<svg viewBox=\"0 0 200 100\" ...>...</svg>","x":0.5,"y":0.82,"w":0.2,"to":{"x":0.2,"y":0.82},"dur":4,"delay":0.3,"bob":0,"spin":0,"flip":false,"front":false}. x and y are fractions of the screen and the bottom-centre of the sprite sits there (y 0.8 is the ground), w is its width as a fraction of the screen width, "to" makes it travel (a truck driving across), "bob" wobbles it in px, "spin" rotates it in degrees per second (wheels, fans), "front" draws it in front of the characters. At most 20 KB each.
- Use catalogue "props" for ordinary things and custom art/sprites for anything specific (a particular truck, a logo sign, a unique place). Keep the style flat and bold.`;
  return out + builder + customArt + refBlock(ref);
}

function normCards(arr, imageIds) {
  const list = (Array.isArray(arr) ? arr : []).slice(0, 6).map((c, i) => {
    const icon = String(c?.icon || '').toLowerCase();
    return {
      side: c?.side === 'right' ? 'right' : c?.side === 'left' ? 'left' : i % 2 ? 'right' : 'left',
      title: String(c?.title || c?.text || '').replace(/\s+/g, ' ').trim().slice(0, 40),
      text: c?.title ? String(c?.text || '').replace(/\s+/g, ' ').trim().slice(0, 90) : '',
      icon: ICON_NAMES.includes(icon) ? icon : '',
      value: String(c?.value ?? '').trim().slice(0, 8),
      image: imageIds.includes(c?.image) ? c.image : '',
    };
  }).filter((c) => c.title || c.value || c.image);
  const n = { left: 0, right: 0 };
  return list.filter((c) => ++n[c.side] <= 3);
}

function normBoard(b, imageIds) {
  if (!b || typeof b !== 'object') return null;
  const type = BOARD_TYPES.includes(String(b.type).toLowerCase()) ? String(b.type).toLowerCase() : 'list';
  const items = (arr, n) => (Array.isArray(arr) ? arr : []).slice(0, n)
    .map((it) => (typeof it === 'string' ? { text: it } : { text: String(it?.text || '').trim(), icon: ICON_NAMES.includes(it?.icon) ? it.icon : undefined }))
    .map((it) => ({ ...it, text: it.text.replace(/\s+/g, ' ').slice(0, 90) })).filter((it) => it.text);
  const out = { type, title: String(b.title || '').slice(0, 50), side: b.side === 'left' ? 'left' : 'right' };
  if (type === 'list' || type === 'steps') { out.items = items(b.items, 6); return out.items.length ? out : null; }
  if (type === 'timeline') { out.items = items(b.items, 5); return out.items.length ? out : null; }
  if (type === 'compare') {
    out.left = { title: String(b.left?.title || '').slice(0, 24), items: items(b.left?.items, 4) };
    out.right = { title: String(b.right?.title || '').slice(0, 24), items: items(b.right?.items, 4) };
    return out.left.items.length && out.right.items.length ? out : null;
  }
  if (type === 'stat') {
    out.value = String(b.value ?? '').slice(0, 12); out.label = String(b.label || '').slice(0, 80);
    out.items = items(b.items, 2); return out.value ? out : null;
  }
  if (type === 'quote') {
    out.items = items(b.items?.length ? b.items : [{ text: b.text }], 1); out.label = String(b.label || '').slice(0, 40);
    return out.items.length ? out : null;
  }
  if (type === 'image') {
    if (!imageIds.includes(b.image)) return null;
    out.image = b.image; out.label = String(b.label || '').slice(0, 60); return out;
  }
  return null;
}

function applyForcedStyle(script) { if (STYLE_NAMES.includes(state.look)) { script.style = state.look; script.scenes.forEach((sc) => { sc.style = ''; }); } return script; }

const talkMode = () => $('#talkSel')?.value || 'auto';
/** "narrator only": every line is voice-over. "talk": every line is spoken on screen by that character. */
function applyTalk(script) {
  const m = talkMode(); if (m === 'auto' || !script) return script;
  for (const sc of script.scenes) for (const b of sc.beats) if (b.line) {
    if (m === 'narrator') b.vo = true; else { delete b.vo; if (!b.action || b.action === 'idle') b.action = 'talk'; }
  }
  return script;
}
const TALK_NOTE = { narrator: '\nVOICES: NARRATOR ONLY. Every line is narration with "vo": true. No character shouts or dialogue. The characters act out what the narrator says.', talk: '\nVOICES: CONVERSATION. There is NO narrator: never use "vo". Every line is spoken by the on-screen "character" to another one ("target"), like a real cartoon: short back-and-forth replies, questions, comebacks, interruptions and reactions. This overrides the narrator rules below.' };
function normalizeScript(raw, pinnedIds, idea = '', imageIds = []) {
  applyTalk(raw);   // the "Voices" choice
  const made = registerModels(raw?.models), modelId = (v) => made.ids[modelKey(v)] || '';
  const newActions = {};
  (Array.isArray(raw?.actions) ? raw.actions : []).slice(0, 12).forEach((d) => { const k = modelKey(d?.id || d?.name), mo = k && cleanMotion({ keys: d.keys, loop: d.loop !== false }); if (mo) newActions[k] = mo; });
  const idMap = {}, characters = [];
  (Array.isArray(raw?.characters) ? raw.characters : []).slice(0, 6).forEach((d) => {
    const e = registerCharacter(d); if (!e) return;
    const snake = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    [d?.id, d?.name, e.name, e.id].forEach((v) => { if (v) { idMap[String(v).toLowerCase().trim()] = e.id; idMap[snake(v)] = e.id; } });
    if (!CAST_MAP.has(e.id)) CAST.push({ id: e.id, name: e.name, role: e.role, group: 'Custom', voice: e.voice, color: e.color, pitch: e.pitch || 1, rate: 1 });
    CAST_MAP.set(e.id, { id: e.id, name: e.name, role: e.role, group: 'Custom', voice: e.voice, color: e.color, pitch: e.pitch || 1, rate: 1 });
    characters.push({ id: e.id, name: e.name, role: e.role, voice: e.voice, held: e.held, look: e.look });
  });
  if (characters.length) { stage?.c3?.reset?.(); }
  const snk = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  // AI sometimes writes a name ("Mr Brutus", "the teacher") instead of the id: match names, roles and first words before giving up
  const fuzzy = (x) => {
    const k = snk(typeof x === 'object' ? x?.id || x?.name : x); if (!k) return null;
    const pool = [...CAST_MAP.values()];
    const hit = pool.find((c) => snk(c.name) === k || snk(c.id) === k)
      || pool.find((c) => k.length > 2 && (snk(c.name).startsWith(k + '_') || snk(c.name).endsWith('_' + k) || snk(c.id).includes(k)))
      || pool.find((c) => k.length > 3 && snk(c.role).startsWith(k));
    return hit ? hit.id : null;
  };
  const cid = (x) => castId(idMap[String(x || '').toLowerCase().trim()] || idMap[snk(x)] || x) || castId(fuzzy(x));
  const cast = [];
  const addCast = (id) => { const c = cid(typeof id === 'object' ? id?.id : id); if (c && !cast.includes(c) && cast.length < MAX_CAST) { cast.push(c); return c; } return c && cast.includes(c) ? c : null; };
  (pinnedIds || []).forEach(addCast);
  (Array.isArray(raw?.cast) ? raw.cast : []).forEach(addCast);
  const pickChar = (id) => addCast(String(id || '').toLowerCase().trim());
  const sceneIds = (sc) => (Array.isArray(sc?.cast) ? sc.cast : []).map((i) => cid(typeof i === 'object' ? i?.id : i)).filter((i) => i && cast.includes(i) || (i && addCast(i)));
  const rawOut = (id) => { const o = raw?.outfits || {}; if (o[id]) return o[id]; const k = Object.keys(o).find((x) => castId(x) === id); return k ? o[k] : {}; };

  const scenes = (Array.isArray(raw?.scenes) ? raw.scenes : []).slice(0, 12).map((sc) => {
    const sCast = sceneIds(sc);
    let beats = (Array.isArray(sc?.beats) ? sc.beats : []).slice(0, 14).map((b) => {
      const character = pickChar(b?.character) || (b?.character ? pickChar(fuzzy(b.character)) : null) || sCast[0] || cast[0] || addCast('tom');
      const line = String(b?.line || '').replace(/\s+/g, ' ').trim().slice(0, 175);
      let action = resolveAction(b?.action) || (line ? 'talk' : 'idle');
      const hz = normHouse(sc?.house), mvRaw = String(b?.move || '').toLowerCase().replace(/[\s-]+/g, '_');
      let move = MOVES.includes(mvRaw) ? mvRaw : hz && isHouseMove(hz, mvRaw) ? mvRaw : null;
      if (move && ATTACKS.includes(action)) move = null;
      if (move && !ACTION_INFO[action].move) action = 'walk';
      // speaking: stand and talk, never punch/jump/fall while speaking
      if (line && !b?.vo && !move && !ACTION_INFO[action].loop && !['punch', 'kick', 'jumpkick', 'spinkick', 'uppercut', 'slash', 'stab', 'throw', 'dodge', 'backflip', 'charge', 'knockout', 'dribble', 'shoot', 'header', 'keeper', 'hoop', 'dunk', 'celebrate', 'bounce', 'sprint', 'eat', 'show', 'give', 'firebreath', 'smash', 'land', 'knock', 'pickup', 'carry', 'putdown', 'push', 'touch', 'lift', 'stand', 'sit'].includes(action)) action = 'talk';   // narrated beats keep their action
      if (line && !move && ['idle', 'walk', 'run'].includes(action)) action = 'talk';
      const t = pickChar(b?.target);
      const target = t && t !== character ? t : '';
      if ((move === 'toward' || move === 'away') && !target && cast.length < 2) move = null;
      const camRaw = String(b?.camera || '').toLowerCase(), camera = BEAT_CAMERAS.includes(camRaw) ? camRaw : (normSize(camRaw) || '');
      const angle = normAngle(b?.angle) || '', cam_move = normMove(b?.cam_move) || '', focus = normFocus(b?.focus) || '', pause = clamp(Number(b?.pause) || 0, 0, 1.5);
      const enterId = String(b?.enter || '').toLowerCase().replace(/[\s-]+/g, '_'), enter = RIDE_IDS.includes(enterId) ? enterId : '';
      const drive = PROP_POS.includes(String(b?.drive || '')) ? String(b.drive) : '', exitV = !!b?.exit, seatN = Number.isInteger(b?.seat) ? b.seat : undefined;
      if ((action === 'walk' || action === 'run') && !move && !enter && !exitV) { action = line ? 'talk' : 'idle'; }
      const sfx = SFX_NAMES.includes(String(b?.sfx || '').toLowerCase()) ? String(b.sfx).toLowerCase() : '';
      const em = String(b?.emotion || '').toLowerCase(), emotion = EMOTIONS.includes(em) ? em : '';
      const fx = normFx(b?.fx);
      const made_up = newActions[modelKey(b?.action)], motion = cleanMotion(b?.motion) || made_up || null;
      const pr = String(b?.prop || '').toLowerCase(), prop = pr === 'none' || HELD3D.includes(pr) ? pr : modelId(pr);
      if (made_up) action = move ? 'walk' : 'idle';
      let duration = clamp(Number(b?.duration) || 1.6, 0.8, fx ? 6 : 5);
      if (motion && !line) duration = clamp(Math.max(duration, motion.keys.at(-1).t + motion.keys.at(-1).hold + 0.4), 0.8, 8);
      let reaction = null;
      if (b?.reaction && typeof b.reaction === 'object') {
        const rc = pickChar(b.reaction.character), ra = resolveAction(b.reaction.action);
        if (rc && rc !== character && (ra === 'hit' || ra === 'fall' || ra === 'knockout')) reaction = { character: rc, action: ra };
      }
      return { character, action, line, move, target, camera, angle, cam_move, focus, pause, ...(enter ? { enter } : {}), ...(drive ? { drive } : {}), ...(exitV ? { exit: true } : {}), ...(seatN !== undefined ? { seat: seatN } : {}), duration, reaction, emotion, fx, motion, sfx, card: !!b?.card, ...(prop ? { prop } : {}), ...(['lift', 'pickup', 'carry', 'push', 'touch'].includes(action) ? { object: [b?.object, b?.prop].map((v) => String(v || '').toLowerCase().replace(/[\s-]+/g, '_')).find((v) => OBJECT_IDS.includes(v) || modelId(v)) || '' } : {}), ...(made_up || b?.stunt ? { stunt: true } : {}), ...(b?.vo && line ? { vo: true } : {}) };
    });

    // attackers step up to their target first
    const out = [];
    beats.forEach((b, i) => {
      if (ATTACKS.includes(b.action) && cast.length > 1) {
        if (!b.target) b.target = [...sCast, ...cast].find((c) => c !== b.character) || '';
        const prev = out[out.length - 1];
        if (!(prev && prev.character === b.character && prev.move === 'toward')) {
          out.push({ character: b.character, action: 'run', line: '', move: 'toward', target: b.target, camera: '', duration: 1, reaction: null });
        }
      }
      out.push(b);
    });
    beats = out;
    // a fallen character stays down: later beats for them become reactions
    const fallen = new Set();
    beats = beats.filter((b) => {
      if (fallen.has(b.character)) return false;
      if (b.action === 'fall') fallen.add(b.character);
      if (b.reaction?.action === 'fall') fallen.add(b.reaction.character);
      return true;
    });

    // cards: every card needs one beat that reveals it
    let cards = normCards(sc?.cards, imageIds);
    if (cards.length) {
      let need = cards.length - beats.filter((b) => b.card).length;
      for (const pass of [(b, i) => b.line && i > 0, (b, i) => i > 0, () => true]) {
        beats.forEach((b, i) => { if (need > 0 && !b.card && pass(b, i)) { b.card = true; need--; } });
        if (need <= 0) break;
      }
      let seen = 0; beats.forEach((b) => { if (b.card && ++seen > cards.length) b.card = false; });
      cards = cards.slice(0, seen);
    } else beats.forEach((b) => { b.card = false; });

    const bg = String(sc?.background || '').toLowerCase().trim();
    const bgOk = bg === 'village' ? 'farm' : bg === 'ocean' && !cards.length && sc?.layout !== 'presenter' ? 'sea' : BACKGROUND_NAMES.includes(bg) ? bg : imageIds.includes(String(sc?.background || '').trim()) ? String(sc.background).trim() : 'studio';
    const cam = String(sc?.camera || '').toLowerCase();
    const propPos = (v, d) => (PROP_POS.includes(String(v)) ? String(v) : d);
    const props = (Array.isArray(sc?.props) ? sc.props : []).slice(0, 8).map((p) => {
      const obj = String(p?.object || p?.icon || '').toLowerCase().replace(/[\s-]+/g, '_');
      const custom = modelId(obj);
      if (custom || OBJECT_IDS.includes(obj)) {
        const q = { object: custom || obj, at: propPos(p?.at, 'far_right'), scale: clamp(Number(p?.scale) || 1, 0.5, 2.2) };
        if (p?.to && PROP_POS.includes(String(p.to)) && p.to !== q.at) q.to = String(p.to);
        if (p?.park || RIDE_IDS.includes(obj) && p?.park !== false && p?.enter) q.park = true;
        if (p?.flip) q.flip = true;
        if (Number.isFinite(Number(p?.lift))) q.lift = clamp(Number(p.lift), -50, 700);
        if (Number.isFinite(Number(p?.dur))) q.dur = clamp(Number(p.dur), 1, 20);
        return q;
      }
      return ICON_NAMES.includes(obj) ? { icon: obj, at: propPos(p?.at, 'far_right') } : null;
    }).filter(Boolean);
    // whatever gets picked up, pushed or touched must be in the scene
    beats.forEach((b) => {
      if (!('object' in b) || b.action === 'carry') return;
      if (!b.object) b.object = props.find((p) => p.object)?.object || 'rock';
      if (!props.some((p) => p.object === b.object)) props.push({ object: b.object, at: 'center', scale: 1 });
    });
    // town street: who lives in which house (given by the script, or worked out from who the walkers visit)
    let homes;
    if (bgOk === 'town' && beats.some((b) => /^house/.test(b.move || ''))) {
      homes = {};
      for (const [k, v] of Object.entries(sc?.homes || {})) { const id = cid(k), n = Number(String(v).replace(/\D/g, '')); if (id && n >= 1 && n <= 6) homes[id] = n; }
      const walkers = new Set(beats.filter((b) => /^house/.test(b.move || '')).map((b) => b.character));
      if (beats[0]) walkers.add(beats[0].character);
      let cur = 1;
      beats.forEach((b) => { const m = /^house(\d)/.exec(b.move || ''); if (m) cur = +m[1]; for (const c of [b.character, b.target]) if (c && !walkers.has(c)) homes[c] ??= cur; });
    }
    // who is on screen: listed cast + everyone who acts in the scene
    const onScreen = [...sCast];
    const note = (id) => { if (id && cast.includes(id) && !onScreen.includes(id)) onScreen.push(id); };
    beats.forEach((b) => { note(b.character); note(b.target); note(b.reaction?.character); });
    const sceneCastIds = onScreen.slice(0, MAX_SCENE_CAST);
    const extras = (Array.isArray(sc?.extras) ? sc.extras : []).map((e) => ({ id: cid(typeof e === 'string' ? e : e?.id), action: e?.action === 'cheer' ? 'cheer' : 'idle' })).filter((e) => e.id).slice(0, 14);
    return {
      homes, background: bgOk, camera: CAMERAS.includes(cam) ? cam : 'wide', house: normHouse(sc?.house) || undefined, look: normLook(sc?.look) || '', transition: normTransition(sc?.transition) || '', caption: String(sc?.caption || '').slice(0, 48), flight: ['takeoff', 'fly', 'land'].includes(sc?.flight) ? sc.flight : undefined,
      style: STYLE_NAMES.includes(sc?.style) ? sc.style : '', targetDur: clamp(Number(sc?.targetDur) || 0, 0, 40), art: sanitizeSvg(sc?.art, 90000), sprites: cleanSprites(sc?.sprites), props, cast: sceneCastIds, extras, board: normBoard(sc?.board, imageIds), cards, beats,
      layout: cards.length || sc?.layout === 'presenter' || GRADIENT_BG_NAMES.includes(bgOk) ? 'presenter' : 'scene',
    };
  }).filter((s) => s.beats.length);

  if (!scenes.length) throw new Error('The AI returned a script with no scenes. Try again.');
  if (!cast.length) addCast('tom');
  scenes.forEach((sc) => { sc.beats.forEach((b) => { if (!sc.cast.includes(b.character)) sc.cast.push(b.character); }); if (!sc.cast.length) sc.cast = [cast[0]]; });
  const outfits = {};
  cast.forEach((id) => {
    const o = rawOut(id) || {};
    const hat = HAT3D.includes(o.hat) ? o.hat : null, held = HELD3D.includes(o.held) ? o.held : null;
    if (hat || held) outfits[id] = { hat, held };
  });
  return {
    characters, models: made.list, talk: talkMode(), style: STYLE_NAMES.includes(raw?.style) ? raw.style : 'puppet', narrator: cid(raw?.narrator) || cast[0],
    title: String(raw?.title || 'Untitled Toon').slice(0, 80),
    logline: String(raw?.logline || idea).slice(0, 300),
    master_prompt: String(raw?.master_prompt || '').slice(0, 1600),
    cast, outfits, music: MOODS.includes(String(raw?.music).toLowerCase()) ? String(raw.music).toLowerCase() : String(raw?.music).toLowerCase() === 'none' ? 'none' : 'upbeat', scenes,
  };
}

/** A long story (up to ~2,500 words) is first boiled down to a tight brief that keeps every character, event and the ending, so it fits the AI's free-tier limits. */
async function condenseIdea(idea, length) {
  if (idea.length <= 3200) return idea;
  const scenes = { short: 2, standard: 4, long: 6 }[length] || 4;
  setStatus('Reading your long story…');
  const text = await groqChat([
    { role: 'system', content: `You are a story editor. The user wrote a long story or script. Boil it down into a tight production brief of at most 450 words for a ${scenes}-scene cartoon. KEEP: every named character with a one-line description of who they are and how they behave, the setting(s), the key events in order, the funniest/most dramatic moments, any exact lines or catchphrases worth keeping, the tone, and the ending. CUT: repetition and minor detail. Write plain prose, not a summary of "the user's request". Return ONLY JSON: {"brief": "..."}` },
    { role: 'user', content: idea.slice(0, 16000) },
  ]);
  try { const b = parseJsonLoose(text)?.brief; if (b && String(b).length > 80) return String(b).slice(0, 4000); } catch { /* fall through */ }
  return idea.slice(0, 3200);
}

async function generateScript({ idea, genre, length, cast, images, energy, ref = null }) {
  const ids = images.map((i) => i.id);
  if (!hasGroqAccess() && backend.mode === 'firebase') {
    throw new Error('Writing from your own idea is not switched on yet. Tap a free starter story, or use "Copy brief for Claude" and paste the script back.');
  }
  if (!hasGroqAccess()) {
    toast('No Groq key yet, so this is a demo script. Add your key in Settings for real AI scripts.', 'info', 6500);
    return normalizeScript(demoScript(idea, cast.length ? cast : ['teacher_woman', 'farmer'], images), cast, idea, ids);
  }
  const brief = await condenseIdea(idea, length);
  setStatus('Writing the script…');
  const text = await groqChat([
    { role: 'system', content: buildSystemPrompt(cast, genre, length, images, energy, ref) },
    { role: 'user', content: brief.slice(0, 2500) },
  ]);
  const out = normalizeScript(parseJsonLoose(text), cast, idea, ids);
  applyForcedStyle(out);
  if (ref?.scenes?.length === out.scenes.length) out.scenes.forEach((sc, i) => { sc.targetDur = +(ref.scenes[i].end - ref.scenes[i].start).toFixed(1); });
  return out;
}

// Works with no API key so the whole pipeline can be tried immediately.
function demoScript(idea, cast, images) {
  const [a, b] = cast;
  const short = idea.length > 90 ? idea.slice(0, 87) + '…' : idea;
  const beat = (character, action, line = '', extra = {}) => ({ character, action, line, move: null, target: '', camera: '', duration: 1.6, reaction: null, ...extra });
  const scenes = [{
    background: 'aurora', camera: 'medium', layout: 'presenter',
    cards: [
      { side: 'left', title: 'Start with the idea', text: 'Every video begins here', icon: 'lightbulb' },
      { side: 'right', title: 'Make it simple', text: 'One idea at a time', icon: 'star' },
      { side: 'left', title: 'Take the next step', text: 'Action beats waiting', icon: 'check' }],
    beats: [
      beat(a, 'surprised', 'Wait. How did it come to this?', { emotion: 'excited', camera: 'close' }),
      beat(a, 'talk', 'First, start with the idea itself. An idea plus action equals success!', { camera: 'medium', emotion: 'excited', card: true, fx: { type: 'morph', at: 'center', steps: [['lightbulb', '+', 'check'], ['=', '?'], ['trophy']] } }),
      beat(a, 'talk', 'Second, keep it simple.', { card: true }),
      beat(a, 'talk', 'Third, take the next step. Let us go!', { emotion: 'cheerful', card: true, fx: { type: 'burst', icon: 'star' } }),
    ],
  }];
  if (images[0]) scenes.push({ background: 'sunset', camera: 'medium', layout: 'presenter', cards: [{ side: 'right', title: images[0].label, image: images[0].id }],
    beats: [beat(a, 'talk', 'And here is what it looks like.', { emotion: 'cheerful' }), beat(a, 'talk', 'Pretty neat, right?', { card: true })] });
  if (b) scenes.push({
    background: 'farm', camera: 'wide', cast: [a, b], extras: [{ id: 'cow' }, { id: 'goat' }],
    props: [{ object: 'tree', at: 'far_left' }, { object: 'village_hut', at: 'far_right', scale: 1.3 }, { object: 'tractor', at: 'off_left', to: 'left', scale: 1.1 }],
    beats: [
      beat(a, 'talk', 'Did you hear all of that?', { target: b }),
      beat(b, 'surprised', 'Not a word. I was thinking about lunch.', { target: a }),
      beat(a, 'angry', 'Lunch?!', { target: b }),
      beat(a, 'punch', '', { target: b, reaction: { character: b, action: 'hit' } }),
      beat(b, 'laugh', 'Okay, okay. Now I am listening.', { target: a }),
    ],
  });
  return {
    title: 'Demo Toon', logline: short,
    master_prompt: `A short 2D cartoon. ${short} A friendly presenter looks at the viewer and explains the idea while three cards pop up beside them one by one, before a lighthearted scene on a farm with exaggerated reactions and quick comic timing.`,
    music: 'upbeat',
    cast: cast.slice(0, 2), outfits: {},
    scenes,
  };
}


/* ---------------------------------------------------------------------
   App state
   --------------------------------------------------------------------- */
const state = {
  settings: loadSettings(),
  user: null, authReady: false, projects: [], projectId: null,
  look: 'auto', ref: null, refMode: 'exact', seriesId: null, part: 1, cast: [], castQuery: '', castGroup: 'All', genre: 'auto', length: 'standard',
  images: [], script: null, scriptKey: '', busy: false, videoBlob: null, videoUrl: null,
  voices: {}, voiceEnergy: 'lively', music: 'none', musicVol: 0.5, format: 'tiktok', endCard: true, endHandle: '', cine: 'on', grade: 'auto', bars: false,
};
const PREFS_KEY = 'toonforge.prefs.v1';
try {
  const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
  if (!saved.musicV2) delete saved.music;   // music now starts switched off
  if (!saved.fmtV2) delete saved.format;   // videos now start in the tall TikTok shape
  Object.assign(state, saved);
} catch { /* */ }
const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify({ voices: state.voices, voiceEnergy: state.voiceEnergy, music: state.music, musicV2: true, fmtV2: true, musicVol: state.musicVol, format: state.format, endCard: state.endCard, endHandle: state.endHandle, cine: state.cine, grade: state.grade, bars: state.bars })); } catch { /* */ } };
const VOICE_LIST = ['autumn', 'diana', 'hannah', 'austin', 'daniel', 'troy'];
const voiceFor = (id) => (VOICE_LIST.includes(state.voices[id]) ? state.voices[id] : castById(id)?.voice || 'austin');
const musicGain = () => 0.08 + state.musicVol * 0.45;
const EMO_TAG = { excited: 'excited', cheerful: 'cheerful', calm: 'warm', sad: 'sad', angry: 'angry', worried: 'nervous', surprised: 'dramatic gasp', smug: 'smug', curious: 'curious', sarcastic: 'sarcastic', deadpan: 'deadpan', whisper: 'whisper', dramatic: 'dramatic', proud: 'confident', laugh: 'giggling' };
/** years are read the way people say them: 1518 = "fifteen eighteen", not "one thousand five hundred and eighteen" */
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const two = (n) => (n < 20 ? ONES[n] : TENS[n / 10 | 0] + (n % 10 ? '-' + ONES[n % 10] : ''));
function sayYear(y) {
  const a = y / 100 | 0, b = y % 100;
  if (y >= 2000 && y <= 2009) return 'two thousand' + (b ? ' and ' + ONES[b] : '');
  return two(a) + ' ' + (b === 0 ? 'hundred' : b < 10 ? 'oh ' + ONES[b] : two(b));
}
const sayYears = (t) => t.replace(/\b(in|since|by|year|of|from|until|till|before|after|to|back in|the summer of|January|February|March|April|May|June|July|August|September|October|November|December)(,?\s+)(1[0-9]{3}|20[0-9]{2})\b(?![,.]\d)/gi, (m, w, gap, y) => w + gap + sayYear(+y));
/** what the voice actually reads. Subtitles keep the original; this removes the things that make voices stall or act strangely. */
function speakable(line) {
  return sayYears(String(line))
    .replace(/[\p{Extended_Pictographic}\uFE0F*_~"“”()\[\]]/gu, '')
    .replace(/\s*(\.{2,}|…)\s*/g, ' ').replace(/\s*(—|–|\s-\s)\s*/g, ', ')                 // "..." and dashes = long, odd pauses
    .replace(/([aeiou])\1{2,}(?=[aeiou])/gi, '$1').replace(/([a-z])\1{2,}/gi, '$1$1')      // GOOOOAL, VROOOOM
    .replace(/\b[A-Z]{2,}(?:'[A-Z]+)?\b/g, (w) => w.toLowerCase())                          // SHOUTED words get spelled out or over-stressed
    .replace(/\s*[!?]*\?[!?]*/g, '?').replace(/!{2,}/g, '!').replace(/\s+/g, ' ').trim()
    .replace(/(^|[.!?]\s+)([a-z])/g, (m, a, c) => a + c.toUpperCase());
}
function ttsText(b) {
  const tag = EMO_TAG[b.emotion] || (state.voiceEnergy === 'calm' ? '' : 'excited');
  const safe = ['excited', 'cheerful', 'sad', 'angry', 'whisper'].includes(tag) ? tag : (state.voiceEnergy === 'calm' || !tag ? '' : 'excited');   // no gasps, smirks etc.
  return ((safe ? `[${safe}] ` : '') + speakable(b.line)).slice(0, 200);
}


/* =====================================================================
   BACKEND — Firebase when configured, local-only demo mode otherwise
   ===================================================================== */
const firebaseReady = !isPlaceholder(CONFIG.firebase.apiKey) && !isPlaceholder(CONFIG.firebase.projectId);

const backend = {
  mode: firebaseReady ? 'firebase' : 'local',
  _authCb: null,
  _projCb: null,
  _unsub: null,
  fb: null,

  async init(onAuth) {
    this._authCb = onAuth;
    if (this.mode === 'firebase') {
      try { await this._initFirebase(); return; }
      catch (e) {
        console.error(e);
        toast('Could not reach Firebase, switching to local demo mode.', 'error', 7000);
        this.mode = 'local';
      }
    }
    // local demo mode
    let u = null;
    try { u = JSON.parse(localStorage.getItem('toonforge.local.user') || 'null'); } catch { /* */ }
    onAuth(u);
  },

  async _initFirebase() {
    const v = '10.12.2';
    const base = `https://www.gstatic.com/firebasejs/${v}`;
    const [app, auth, fs] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-auth.js`),
      import(`${base}/firebase-firestore.js`),
    ]);
    const fbApp = app.initializeApp(CONFIG.firebase);
    this.fb = { auth, fs, a: auth.getAuth(fbApp), db: fs.getFirestore(fbApp) };
    auth.onAuthStateChanged(this.fb.a, (u) => {
      this._authCb(u ? { uid: u.uid, email: u.email, displayName: u.displayName } : null);
    });
  },

  async signIn(email, pass) {
    if (this.mode === 'firebase') return this.fb.auth.signInWithEmailAndPassword(this.fb.a, email, pass);
    return this._localUser({ email });
  },
  async signUp(name, email, pass) {
    if (this.mode === 'firebase') {
      const cred = await this.fb.auth.createUserWithEmailAndPassword(this.fb.a, email, pass);
      if (name) await this.fb.auth.updateProfile(cred.user, { displayName: name });
      this._authCb({ uid: cred.user.uid, email, displayName: name || null });
      return cred;
    }
    return this._localUser({ email, displayName: name });
  },
  async google() {
    if (this.mode !== 'firebase') return this._localUser({ email: 'demo@local', displayName: 'Demo user' });
    return this.fb.auth.signInWithPopup(this.fb.a, new this.fb.auth.GoogleAuthProvider());
  },
  async signOut() {
    this._unsubscribe();
    if (this.mode === 'firebase') return this.fb.auth.signOut(this.fb.a);
    try { localStorage.removeItem('toonforge.local.user'); } catch { /* */ }
    this._authCb(null);
  },
  _localUser({ email, displayName }) {
    const u = { uid: 'local', email: email || 'demo@local', displayName: displayName || (email ? email.split('@')[0] : 'Demo user') };
    try { localStorage.setItem('toonforge.local.user', JSON.stringify(u)); } catch { /* */ }
    this._authCb(u);
  },

  /* ---- projects ---- */
  _unsubscribe() { if (this._unsub) { this._unsub(); this._unsub = null; } },

  subscribeProjects(cb) {
    this._unsubscribe();
    this._projCb = cb;
    if (this.mode === 'firebase') {
      const { fs, db } = this.fb;
      const q = fs.query(fs.collection(db, 'users', state.user.uid, 'projects'), fs.orderBy('createdAt', 'desc'));
      this._unsub = fs.onSnapshot(q,
        (snap) => cb(snap.docs.map((d) => this._unpack({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))),
        (err) => { console.error(err); toast(`Could not load your library: ${err.message}`, 'error', 7000); });
    } else {
      cb(this._localList());
    }
  },
  _localList() {
    try { return JSON.parse(localStorage.getItem('toonforge.local.projects') || '[]').sort((a, b) => b.createdAt - a.createdAt); }
    catch { return []; }
  },
  _localWrite(list) {
    try { localStorage.setItem('toonforge.local.projects', JSON.stringify(list)); } catch { toast('Browser storage is full or blocked.', 'error'); }
    if (this._projCb) this._projCb(this._localList());
  },

  // Firestore refuses undefined values and lists inside lists, so the script is stored as text
  _pack(data) {
    const { script, ...rest } = data, out = JSON.parse(JSON.stringify(rest));
    if (script) out.scriptJson = JSON.stringify(script);
    return out;
  },
  _unpack(p) {
    if (p.scriptJson) { try { p.script = JSON.parse(p.scriptJson); } catch { /* */ } }
    return p;
  },
  async createProject(data) {
    if (this.mode === 'firebase') {
      const { fs, db } = this.fb;
      const ref = await fs.addDoc(fs.collection(db, 'users', state.user.uid, 'projects'), { ...this._pack(data), createdAt: fs.serverTimestamp() });
      return ref.id;
    }
    const id = 'p' + Date.now().toString(36);
    this._localWrite([{ id, ...data, createdAt: Date.now() }, ...this._localList()]);
    return id;
  },
  async updateProject(id, patch) {
    if (this.mode === 'firebase') {
      const { fs, db } = this.fb;
      return fs.updateDoc(fs.doc(db, 'users', state.user.uid, 'projects', id), { ...this._pack(patch), updatedAt: fs.serverTimestamp() });
    }
    this._localWrite(this._localList().map((p) => (p.id === id ? { ...p, ...patch } : p)));
  },
  async deleteProject(id) {
    if (this.mode === 'firebase') {
      const { fs, db } = this.fb;
      return fs.deleteDoc(fs.doc(db, 'users', state.user.uid, 'projects', id));
    }
    this._localWrite(this._localList().filter((p) => p.id !== id));
  },
};

/* =====================================================================
   CLOUDINARY upload (unsigned preset, with progress)
   ===================================================================== */
function uploadToCloudinary(blob, filename, onProgress, kind = 'video') {
  return new Promise((resolve, reject) => {
    const { cloudName, uploadPreset } = cfg();
    if (!cloudName || !uploadPreset) return reject(new Error('Cloudinary is not configured (Settings → Cloudinary).'));
    const fd = new FormData();
    fd.append('file', blob, filename);
    fd.append('upload_preset', uploadPreset);
    if (CONFIG.cloudinary.folder) fd.append('folder', CONFIG.cloudinary.folder);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${kind}/upload`);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    xhr.onload = () => {
      let j = {};
      try { j = JSON.parse(xhr.responseText); } catch { /* */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(j);
      else reject(new Error(j.error?.message || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading.'));
    xhr.send(fd);
  });
}
const cloudThumb = (url) => url.replace('/upload/', '/upload/so_1,w_640,c_fill,ar_16:9/').replace(/\.\w+$/, '.jpg');
const cloudMp4 = (url) => url.replace('/upload/', '/upload/fl_attachment,f_mp4,vc_h264,ac_aac,q_auto/').replace(/\.\w+$/, '.mp4');

/* =====================================================================
   GROQ — script generation + text-to-speech
   ===================================================================== */
const GROQ_DIRECT = 'https://api.groq.com/openai/v1';
const TERMS_URL = 'https://console.groq.com/playground?model=canopylabs%2Forpheus-v1-english';
// With a proxy URL set (see worker.js) the key stays on the server and CORS is handled for you.
const usingProxy = () => !!(cfg().groqBase || pay.aiServer());
const groqBase = () => (cfg().groqBase || pay.aiServer() || GROQ_DIRECT).replace(/\/+$/, '');
const hasGroqAccess = () => !!cfg().groqKey || usingProxy();
function groqHeaders() {
  const h = { 'Content-Type': 'application/json' };
  if (cfg().groqKey) h.Authorization = `Bearer ${cfg().groqKey}`;
  return h;
}

const FALLBACK_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];

// Tries the chosen model, then fallbacks if Groq says it is gone. Also retries without JSON mode if a model rejects it.
async function groqChat(messages, waited = false) {
  const { chatModel } = cfg();
  const models = [chatModel, ...FALLBACK_MODELS.filter((m) => m !== chatModel)];
  let lastErr = '';
  for (const model of models) {
    for (const jsonMode of [true, false]) {
      // the question and the answer together must stay under the free plan's 8,000 tokens a minute
      const room = 7600 - Math.ceil(messages.reduce((n, m) => n + String(m.content).length, 0) / 3.3);
      const body = { model, temperature: 0.85, max_tokens: Math.max(1500, Math.min(5200, room)), messages };
      if (jsonMode) body.response_format = { type: 'json_object' };
      if (/gpt-oss/.test(model)) body.reasoning_effort = 'low';
      let res;
      try {
        res = await fetch(`${groqBase()}/chat/completions`, { method: 'POST', headers: groqHeaders(), body: JSON.stringify(body) });
      } catch {
        throw new Error(networkMessage());
      }
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content;
        if (text && text.trim()) {
          if (model !== chatModel) {
            toast(`"${chatModel}" is not available on Groq, so ${model} was used instead.`, 'info', 7000);
            state.settings.chatModel = model; saveSettings(state.settings);
          }
          return text;
        }
        lastErr = 'The model returned an empty answer.';
        break;
      }
      const msg = await groqError(res, 'Script generation failed');
      if (res.status === 429 && !waited) {
        const s = Number(res.headers.get('retry-after')) || 30;
        if (s <= 90) { setStatus(`Groq is busy. Trying again in ${Math.ceil(s)} seconds…`); await new Promise((r) => setTimeout(r, s * 1000 + 500)); return groqChat(messages, true); }
      }
      if (res.status === 401 || res.status === 429) throw new Error(msg);
      lastErr = msg;
      if (res.status === 400 && jsonMode) continue; // retry this model without JSON mode
      break; // model problem: try the next one
    }
  }
  throw new Error(lastErr || 'Script generation failed.');
}

function parseJsonLoose(text) {
  try { return JSON.parse(text); } catch { /* fall through */ }
  const m = String(text).match(/\{[\s\S]*\}/);
  if (m) { try { return JSON.parse(m[0]); } catch { /* fall through */ } }
  throw new Error('The AI returned something that was not valid JSON. Try again.');
}

const networkMessage = () => (usingProxy()
  ? 'Could not reach your proxy URL. Check the address in Settings.'
  : 'The browser could not reach Groq (network problem or a CORS block). If you are online, set up the proxy from Settings.');

async function groqError(res, prefix) {
  let msg = `${res.status}`;
  try { const j = await res.json(); msg = j.error?.message || j.message || msg; } catch { /* */ }
  if (res.status === 401) msg = 'Groq rejected the API key. Check it in Settings.';
  else if (res.status === 429) msg = 'Groq rate limit reached. Wait a moment and try again.';
  else if (/terms/i.test(msg)) msg += ` Accept the model terms here, then try again: ${TERMS_URL}`;
  const talkNote = TALK_NOTE[talkMode()] || '';
  return talkNote + `${prefix}: ${msg}`;
}


/* ---- Text-to-speech ---- */
async function groqTTS(text, member, tries = 4, gap = { s: 0 }) {
  let res;
  try {
    res = await fetch(`${groqBase()}/audio/speech`, {
      method: 'POST',
      headers: groqHeaders(),
      body: JSON.stringify({ model: cfg().ttsModel, input: text, voice: member.voice, response_format: 'wav' }),
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new Error(networkMessage());
  }
  if (res.status === 429) {
    let msg = ''; try { const j = await res.clone().json(); msg = j.error?.message || ''; } catch { /* */ }
    if (/per day|\bRPD\b|\bTPD\b|daily/i.test(msg)) { quotaFull(Number(cfg().ttsDailyLimit) || 100); throw Object.assign(new Error('Groq\'s daily voice limit is used up (it resets every day).'), { daily: true }); }
    if (tries > 1) { // per-minute limit: wait and slow down for the rest of this video
      const wait = clamp(Number(res.headers.get('retry-after')) || 7, 2, 30);
      gap.s = Math.max(gap.s, 6.3);
      await new Promise((r) => setTimeout(r, wait * 1000));
      return groqTTS(text, member, tries - 1, gap);
    }
  }
  if (!res.ok) throw new Error(await groqError(res, 'Voice generation failed'));
  quotaBump();
  const data = await res.arrayBuffer();
  try { return await audio.decode(data); }
  catch { throw new Error('Groq sent back audio this browser could not decode.'); }
}

// Normal: play 1.1x and let tighten() do the rest without raising the pitch. High-pitched: play 1.3x, so the voice rises with the speed.
const squeaky = () => !!$('#squeakChk')?.checked;
const voiceRate = () => (squeaky() ? 1.3 : 1.1);

/** cut dead air out of a voice clip and speed it up 1.18x without making the voice squeaky (overlap-add on matching waveforms) */
function tighten(buf, speed = 1.18) {
  if (!buf?.getChannelData) return buf;
  const src = buf.getChannelData(0), sr = buf.sampleRate, f = Math.round(sr * 0.01), rms = [];
  let peak = 0;
  for (let i = 0; i < src.length; i += f) { let s = 0; const e = Math.min(src.length, i + f); for (let k = i; k < e; k++) s += src[k] * src[k]; const r = Math.sqrt(s / (e - i)); rms.push(r); peak = Math.max(peak, r); }
  const thr = Math.max(0.006, peak * 0.04), first = rms.findIndex((r) => r > thr);
  if (first < 0) return buf;
  let last = rms.length - 1; while (rms[last] <= thr) last--;
  const keep = []; let quiet = 0;
  for (let i = Math.max(0, first - 2); i <= Math.min(rms.length - 1, last + 6); i++) { quiet = rms[i] > thr ? 0 : quiet + 1; if (quiet <= 12 || i > last) keep.push(i); }
  const cut = new Float32Array(keep.length * f); keep.forEach((i, n) => cut.set(src.subarray(i * f, Math.min(src.length, (i + 1) * f)), n * f));
  const win = Math.round(sr * 0.04), hop = win >> 1, seek = Math.round(sr * 0.008);
  if (cut.length < win * 4) return toBuffer(sr, cut);
  const out = new Float32Array(Math.ceil(cut.length / speed) + win), weight = new Float32Array(out.length);
  let prev = 0, o = 0;
  for (; o + win < out.length; o += hop) {
    const want = Math.round(o * speed); if (want + win + seek >= cut.length) break;
    let best = want;
    if (o) { const tail = prev + hop; let top = -Infinity; for (let d = -seek; d <= seek; d += 4) { const p = want + d; if (p < 0 || tail + hop >= cut.length) continue; let c = 0; for (let k = 0; k < hop; k += 4) c += cut[p + k] * cut[tail + k]; if (c > top) { top = c; best = p; } } }
    for (let k = 0; k < win; k++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (k + 0.5)) / win); out[o + k] += cut[best + k] * w; weight[o + k] += w; }
    prev = best;
  }
  const n = o + hop; for (let k = 0; k < n; k++) if (weight[k] > 0.001) out[k] /= weight[k];
  return toBuffer(sr, out.slice(0, n));
}

/* ---- ElevenLabs (optional, the person's own key) ---- */
let elevenVoices = null;
const ELEVEN_GENDER = { autumn: 'female', diana: 'female', hannah: 'female', austin: 'male', daniel: 'male', troy: 'male' };
async function elevenVoiceFor(voice) {
  const key = cfg().elevenKey;
  if (!elevenVoices || elevenVoices.key !== key) {
    const res = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`ElevenLabs rejected the key (${res.status}).`);
    const list = (await res.json()).voices || [];
    elevenVoices = { key, list: [...list.filter((v) => v.category === 'premade'), ...list.filter((v) => v.category !== 'premade')] };
  }
  const g = ELEVEN_GENDER[voice] || 'male', same = elevenVoices.list.filter((v) => v.labels?.gender === g), pool = same.length ? same : elevenVoices.list;
  if (!pool.length) throw new Error('Your ElevenLabs account has no voices.');
  const mates = Object.keys(ELEVEN_GENDER).filter((k) => ELEVEN_GENDER[k] === g);
  return pool[Math.max(0, mates.indexOf(voice)) % pool.length].voice_id;
}
async function elevenTTS(text, voice) {
  try {
  const id = await elevenVoiceFor(voice);
  const ask = (model, t) => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': cfg().elevenKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: t, model_id: model }), signal: AbortSignal.timeout(45000) });
  let res = await ask('eleven_v3', text);   // v3 acts out tags such as [excited]
  if (!res.ok && res.status !== 401 && res.status !== 429) res = await ask('eleven_multilingual_v2', text.replace(/^\[[^\]]*\]\s*/, ''));
  if (!res.ok) { let m = ''; try { const j = await res.json(); m = j.detail?.message || j.detail?.status || ''; } catch { /* */ } throw new Error(`ElevenLabs: ${m || res.status}`); }
  return await audio.decode(await res.arrayBuffer());
  } catch (e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') throw new Error('ElevenLabs took too long to answer.');
    throw e;
  }
}

/* ---- Audio graph (what we hear AND what gets recorded) ---- */
const audio = {
  ctx: null, out: null, dest: null, analyser: null, music: null, sfx: null, data: null, sources: new Set(),
  ensure() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.out = this.ctx.createGain();
      this.dest = this.ctx.createMediaStreamDestination();
      this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 1024;
      this.data = new Uint8Array(this.analyser.fftSize);
      this.out.connect(this.analyser);
      this.monitor = this.ctx.createGain(); this.monitor.connect(this.ctx.destination);   // what you hear; turned down while a chat video is being made
      this.out.connect(this.monitor);
      this.out.connect(this.dest);
      this.sfx = new Sfx(this.ctx, [this.monitor, this.dest]);
      this.music = new Music(this.ctx, [this.monitor, this.dest]); // music bypasses the analyser so mouths follow voices only
      // a near-silent tone keeps the recorder's audio track alive between lines
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      g.gain.value = 0.0002; o.connect(g); g.connect(this.dest); o.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  decode(buf) { return this.ctx.decodeAudioData(buf); },
  play(buffer) {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer; s.playbackRate.value = voiceRate(); s.connect(this.out); s.start();
    this.music?.duck(buffer.duration / voiceRate());
    this.sources.add(s); s.onended = () => this.sources.delete(s);
    return buffer.duration / voiceRate();
  },
  // 0..1 loudness right now; moves the speaker's mouth
  level() {
    if (!this.analyser || !this.sources.size) return 0;
    this.analyser.getByteTimeDomainData(this.data);
    let s = 0; for (let i = 0; i < this.data.length; i++) { const v = (this.data[i] - 128) / 128; s += v * v; }
    return clamp(Math.sqrt(s / this.data.length) * 5, 0, 1);
  },
  stopAll() { this.music?.stop(0, true); this.sources.forEach((s) => { try { s.stop(); } catch { /* */ } }); this.sources.clear(); try { speechSynthesis.cancel(); } catch { /* */ } },
};

function speakBrowser(text, member) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = Math.min(2, member.pitch * (squeaky() ? 1.5 : 1.15)); u.rate = member.rate * 1.18;
    speechSynthesis.speak(u);
  } catch { /* speech not supported */ }
}
const estimateSpeech = (text) => Math.max(1.3, text.trim().split(/\s+/).length * 0.4);

// Pre-generates every line so playback never stalls waiting on the network.
// Order of attack: 1) lines already made before (free, instant)  2) Groq voices until its daily limit  3) the free built-in voice.
const toBuffer = (sr, data) => { const b = audio.ctx.createBuffer(1, data.length, sr); b.copyToChannel(data, 0); return b; };
async function prepareVoices(script, onProgress, note = () => {}, status = () => {}) {
  const jobs = [];
  script.scenes.forEach((sc, si) => sc.beats.forEach((b, bi) => { if (b.line) jobs.push({ key: `${si}:${bi}`, text: ttsText(b), voice: voiceFor(b.vo ? script.narrator || b.character : b.character) }); }));
  const buffers = new Map(), S = cfg(), provider = S.ttsProvider;
  let failed = 0, done = 0, firstError = '', cached = 0, free = 0;
  const tick = () => onProgress?.(++done / Math.max(1, jobs.length));
  const useGroq = provider === 'groq' && hasGroqAccess();
  let pending = jobs.slice(), elevenError = '', eleven = 0;
  if (provider !== 'browser' && S.elevenKey) {
    const rest = [];
    note('Making ElevenLabs voices…');
    for (const j of pending) {
      const ck = cacheKey('eleven', j.voice, j.text), hit = await cacheGet(ck);
      if (hit) { buffers.set(j.key, toBuffer(hit.sr, hit.data)); cached++; tick(); continue; }
      if (elevenError) { rest.push(j); continue; }
      status(`ElevenLabs, line ${done + 1} of ${jobs.length}…`);
      try { const buf = await elevenTTS(j.text, j.voice); buffers.set(j.key, buf); tick(); cachePut(ck, buf.sampleRate, buf.getChannelData(0)); }
      catch (e) { elevenError = e.message || String(e); rest.push(j); }
    }
    pending = rest; eleven = buffers.size;
    if (elevenError) note(`${elevenError} The other lines use the usual voices.`);
  }
  if (provider !== 'browser') {
    // 1) saved lines
    const rest = [];
    for (const j of pending) {
      const hit = (provider !== 'kokoro' && useGroq && await cacheGet(cacheKey('groq', `${S.ttsModel}|${j.voice}`, j.text))) || (await cacheGet(cacheKey('kokoro', KOKORO_MAP[j.voice] || j.voice, j.text)));
      if (hit) { buffers.set(j.key, toBuffer(hit.sr, hit.data)); cached++; tick(); } else rest.push(j);
    }
    pending = rest;
  }
  const doFree = async (list) => {
    for (const j of list) {
      status(`free built-in voice, line ${done + 1} of ${jobs.length}…`);
      try {
        let lastPct = -1;
        const r = await kokoroSpeak(j.text, j.voice, (p) => { if (p !== lastPct && p % 10 === 0) { lastPct = p; note(`Downloading the free built-in voice (first time only): ${p}%`); status(`downloading the free voice (first time only) ${p}%`); } });
        const buf = r.wav ? await audio.decode(r.wav instanceof Blob ? await r.wav.arrayBuffer() : r.wav) : toBuffer(r.sr, r.data);
        buffers.set(j.key, buf); free++;
        cachePut(cacheKey('kokoro', KOKORO_MAP[j.voice] || j.voice, j.text), buf.sampleRate, buf.getChannelData(0));
      } catch (e) { failed++; firstError ||= `The free built-in voice could not start (${e.message || e}). It needs an internet connection the first time and a recent Chrome, Edge, Firefox or Safari.`; }
      tick();
    }
  };
  let overflow = [];
  if (provider === 'kokoro' || (provider === 'groq' && !hasGroqAccess())) { if (pending.length) note('Making voices on your device…'); await doFree(pending); pending = []; }
  else if (useGroq && pending.length) {
    const limit = Number(S.ttsDailyLimit) || 100, left = Math.max(0, limit - quotaUsed());
    if (pending.length > left) { note(S.ttsFallback !== false ? `Groq has about ${left} voice request${left === 1 ? '' : 's'} left today. The other ${pending.length - left} lines will use the free built-in voice.` : `Groq has about ${left} voice request${left === 1 ? '' : 's'} left today but this video needs ${pending.length}.`); }
    const gap = { s: 0 }; let stop = false;
    for (let i = 0; i < pending.length; i++) {
      const j = pending[i];
      if (stop || (S.ttsFallback !== false && i >= left)) { overflow.push(j); continue; }
      status(`standard voices, line ${done + 1} of ${jobs.length}…`);
      try {
        const buf = await groqTTS(j.text, { voice: j.voice }, 4, gap);
        buffers.set(j.key, buf); tick();
        cachePut(cacheKey('groq', `${S.ttsModel}|${j.voice}`, j.text), buf.sampleRate, buf.getChannelData(0));
        if (gap.s) await new Promise((r) => setTimeout(r, gap.s * 1000));
      } catch (e) {
        if (e.daily) { stop = true; overflow.push(j); note(S.ttsFallback !== false ? 'Groq\'s daily voice limit is used up. Finishing with the free built-in voice…' : 'Groq\'s daily voice limit is used up.'); if (S.ttsFallback === false) firstError ||= e.message; }
        else { failed++; firstError ||= e.message; tick(); if (/rejected the API key/.test(e.message)) stop = true; }
      }
    }
    if (overflow.length) {
      if (S.ttsFallback !== false) await doFree(overflow);
      else { failed += overflow.length; firstError ||= 'Groq\'s daily voice limit is used up. Turn on the free built-in voice in Settings, or try again tomorrow.'; overflow.forEach(tick); }
    }
  } else if (provider !== 'browser' && pending.length) { failed += pending.length; pending.forEach(tick); }
  if (provider === 'browser') failed = jobs.length;
  let reason = firstError;
  if (!reason && failed) reason = provider === 'browser' ? 'Voices are set to browser mode in Settings. Browser voices play live but cannot be recorded into the video.' : 'No Groq key yet (add it in Settings), so there are no recordable voices.';
  for (const [k, b] of buffers) buffers.set(k, tighten(b, squeaky() ? 1 : 1.18));
  return { buffers, failed, reason, total: jobs.length, cached, free, eleven, elevenError };
}
const makeVoice = (prep) => ({
  buffers: prep.buffers, silent: 0,
  play: (buf) => audio.play(buf),
  fallback: (text, id) => { if (!chatJob) speakBrowser(text, castById(id) || { pitch: 1, rate: 1 }); return estimateSpeech(text); },
});

/* =====================================================================
   USER IMAGES (downscaled in the browser, stored on Cloudinary)
   ===================================================================== */
const MAX_IMAGES = 4;
const imageMap = new Map(); // id -> HTMLImageElement, shared with the stage

function loadImg(src, cors) {
  return new Promise((res) => {
    const im = new Image();
    if (cors) im.crossOrigin = 'anonymous';
    im.onload = () => res(im); im.onerror = () => res(null);
    im.src = src;
  });
}
async function shrinkImage(file, max = 1280) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that image.'))), 'image/jpeg', 0.86));
}
async function syncImageMap() {
  imageMap.clear();
  await Promise.all(state.images.map(async (im) => {
    const el = await loadImg(im.local || im.url, !im.local);
    if (el) imageMap.set(im.id, el);
  }));
  stage?.setImages(imageMap);
}
function renderImages() {
  $('#imgGrid').innerHTML = state.images.map((im) => `
    <div class="img-card" data-id="${im.id}">
      <img src="${esc(im.local || im.url)}" alt="">
      <span class="id">${im.id}</span>
      <button type="button" class="rm" aria-label="Remove image"><svg><use href="#i-x"/></svg></button>
      ${im.busy ? '<span class="up"><i></i></span>' : ''}
      <input type="text" value="${esc(im.label)}" maxlength="40" placeholder="What is it?" aria-label="Image label">
    </div>`).join('');
  $('#imgInput').disabled = state.images.length >= MAX_IMAGES;
}
async function addImages(files) {
  for (const file of files) {
    if (state.images.length >= MAX_IMAGES) { toast(`Up to ${MAX_IMAGES} images.`); break; }
    if (!file.type.startsWith('image/')) continue;
    const id = ['img1', 'img2', 'img3', 'img4'].find((x) => !state.images.some((i) => i.id === x));
    try {
      const blob = await shrinkImage(file);
      const im = { id, label: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 40) || 'image', local: URL.createObjectURL(blob), url: '', busy: false };
      state.images.push(im); renderImages(); await syncImageMap();
      const { cloudName, uploadPreset } = cfg();
      if (cloudName && uploadPreset) {
        im.busy = true; renderImages();
        im.uploading = uploadToCloudinary(blob, `${id}.jpg`, (f) => {
          const bar = $(`.img-card[data-id="${id}"] .up i`); if (bar) bar.style.width = `${f * 100}%`;
        }, 'image').then((r) => { im.url = r.secure_url; }).catch((e) => { toast(`Image not saved to the cloud: ${e.message}`, 'error', 6000); })
          .finally(() => { im.busy = false; renderImages(); });
      }
    } catch (e) { toast(e.message || 'Could not add that image.', 'error'); }
  }
}


/* =====================================================================
   RECORDING
   ===================================================================== */
function pickMime() {
  // MP4 (H.264 + AAC) first: it is the only format WhatsApp, TikTok, Instagram and YouTube all accept.
  const list = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
function startRecording(canvas) {
  if (!window.MediaRecorder) throw new Error('This browser cannot record video. Try Chrome, Edge or Firefox.');
  // older phones: encode a 3/4 size copy at 24 frames a second, which is about half the work
  let source = canvas, copy = 0;
  if (stage?.weak) {
    source = document.createElement('canvas'); source.width = Math.round(canvas.width * 0.375) * 2; source.height = Math.round(canvas.height * 0.375) * 2;
    const x = source.getContext('2d', { alpha: false });
    const paint = () => { x.drawImage(canvas, 0, 0, source.width, source.height); };
    paint(); copy = setInterval(paint, 41);
  }
  const stream = new MediaStream([...source.captureStream(stage?.weak ? 24 : 30).getVideoTracks(), ...audio.dest.stream.getAudioTracks()]);
  const mime = pickMime();
  const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: stage?.weak || (navigator.deviceMemory || 8) <= 4 ? 2_500_000 : 5_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.start(250);
  if (stage) stage.hold = (on) => { try { if (on && rec.state === 'recording') rec.pause(); else if (!on && rec.state === 'paused') rec.resume(); } catch { /* */ } };
  return {
    stop: () => new Promise((resolve) => {
      clearInterval(copy); if (stage) stage.hold = null;
      rec.onstop = () => resolve(new Blob(chunks, { type: (mime || 'video/webm').split(';')[0] }));
      if (rec.state !== 'inactive') rec.stop(); else resolve(new Blob(chunks));
    }),
  };
}

/* Browsers that can only record WebM (Firefox, some Chromium builds) get converted to MP4 with ffmpeg.wasm. */
let ffmpegReady = null;
const loadScript = (src) => new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = () => rej(new Error('Could not load the converter. Check your internet connection.')); document.head.append(el); });
async function loadFFmpeg() {
  ffmpegReady ||= (async () => {
    const lib = 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/umd', core = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd';
    await loadScript(`${lib}/ffmpeg.js`);
    const blobUrl = async (url, type) => URL.createObjectURL(new Blob([await (await fetch(url)).arrayBuffer()], { type }));
    const ff = new window.FFmpegWASM.FFmpeg();
    await ff.load({
      coreURL: await blobUrl(`${core}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await blobUrl(`${core}/ffmpeg-core.wasm`, 'application/wasm'),
      classWorkerURL: await blobUrl(`${lib}/814.ffmpeg.js`, 'text/javascript'),
    });
    return ff;
  })().catch((e) => { ffmpegReady = null; throw e; });
  return ffmpegReady;
}
/** Always hands back a normal, seekable MP4 (moov up front, AAC audio). Chrome's own MediaRecorder MP4 is "fragmented"
    and has no duration, which is why WhatsApp & co. only played the first few seconds of it. */
async function toMp4(blob, onProgress) {
  const ff = await loadFFmpeg();
  const handler = ({ progress }) => { if (progress >= 0 && progress <= 1) onProgress?.(progress); };
  ff.on('progress', handler);
  const isMp4 = blob.type.includes('mp4'), inName = isMp4 ? 'in.mp4' : 'in.webm';
  try {
    await ff.writeFile(inName, new Uint8Array(await blob.arrayBuffer()));
    const enc = ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-r', '30'], tail = ['-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-movflags', '+faststart', 'out.mp4'];
    let code = 1;
    if (isMp4) code = await ff.exec(['-fflags', '+genpts', '-i', inName, '-c:v', 'copy', ...tail]);    // fast path: only re-wrap
    if (code !== 0) code = await ff.exec(['-fflags', '+genpts', '-i', inName, ...enc, ...tail]);
    if (code !== 0) throw new Error('The converter failed.');
    const data = await ff.readFile('out.mp4');
    return new Blob([data], { type: 'video/mp4' });
  } finally { ff.off('progress', handler); try { await ff.deleteFile(inName); await ff.deleteFile('out.mp4'); } catch { /* */ } }
}

/* =====================================================================
   UI
   ===================================================================== */
let stage = null;
try { Object.defineProperty(window, '__toonforge', { get: () => ({ stage, state }) }); } catch { /* */ }
let stageReady = false;

/* ---------- Router ---------- */
const VIEWS = ['chat', 'auth', 'studio', 'library', 'settings', 'admin'];
function currentRoute() {
  const r = (location.hash.replace(/^#\//, '') || 'chat').split(/[?/]/)[0];
  return VIEWS.includes(r) ? r : 'chat';
}
function route() {
  if (!state.authReady) return;
  let r = currentRoute();
  if (!state.user && r !== 'auth') { location.hash = '#/auth'; return; }
  if (state.user && r === 'auth') { location.hash = '#/chat'; return; }
  if (r === 'studio') { location.hash = '#/chat'; openSheet('script'); return; }   // the studio now lives inside the chat
  if (r === 'admin' && !pay.isAdmin()) { location.hash = '#/chat'; return; }
  document.body.classList.toggle('simple', isSimple());
  if (r !== 'chat' && $('#sheet')) $('#sheet').hidden = true;
  $$('.view').forEach((v) => { v.hidden = v.dataset.view !== r; });
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === r));
  $('#topbar').hidden = r === 'auth';
  stage?.setActive((r === 'chat' && previewOpen()) || state.busy);
  if (r === 'settings') fillSettings();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

/* ---------- Auth ---------- */
let authMode = 'signin';
function setAuthMode(m) {
  authMode = m;
  $$('.auth-card .tab').forEach((t) => t.classList.toggle('active', t.dataset.mode === m));
  $('#nameField').hidden = m !== 'signup';
  $('#authSubmit').textContent = m === 'signup' ? 'Create account' : 'Sign in';
  $('#authPass').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
  $('#authError').textContent = '';
}
function friendlyAuthError(e) {
  const code = e?.code || '';
  const map = {
    'auth/invalid-credential': 'Wrong email or password.',
    'auth/wrong-password': 'Wrong email or password.',
    'auth/user-not-found': 'No account with that email. Try creating one.',
    'auth/email-already-in-use': 'That email already has an account. Try signing in.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/invalid-email': 'That email address does not look right.',
    'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
    'auth/popup-blocked': 'Your browser blocked the Google sign-in pop-up.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in your Firebase console yet.',
    'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
    'auth/unauthorized-domain': 'This domain is not authorised in Firebase (Authentication → Settings → Authorised domains).',
  };
  return map[code] || e?.message || 'Something went wrong. Try again.';
}
function initAuthUI() {
  $$('.auth-card .tab').forEach((t) => t.addEventListener('click', () => setAuthMode(t.dataset.mode)));
  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#authEmail').value.trim(), pass = $('#authPass').value;
    if (!email || pass.length < 6) { $('#authError').textContent = 'Enter an email and a password of at least 6 characters.'; return; }
    const btn = $('#authSubmit'); btn.disabled = true; $('#authError').textContent = '';
    try {
      if (authMode === 'signup') await backend.signUp($('#authName').value.trim(), email, pass);
      else await backend.signIn(email, pass);
    } catch (err) { $('#authError').textContent = friendlyAuthError(err); }
    finally { btn.disabled = false; }
  });
  $('#googleBtn').addEventListener('click', async () => {
    try { await backend.google(); } catch (err) { $('#authError').textContent = friendlyAuthError(err); }
  });
  $('#demoBtn').addEventListener('click', () => backend.google());
  $('#signOutBtn').addEventListener('click', async () => {
    if (state.busy) return toast('Wait for the current render to finish first.');
    await backend.signOut();
  });
  if (backend.mode === 'local') {
    $('#demoNote').hidden = false;
    $('#authForm').hidden = true;
    $('#demoBtn').hidden = false;
  }
}

function onAuthChange(user) {
  pay.onUser(user);
  state.user = user;
  state.authReady = true;
  $('#splash').classList.add('gone');
  if (user) {
    $('#userName').textContent = user.displayName || user.email || '';
    $('#userAvatar').textContent = (user.displayName || user.email || '?').trim()[0].toUpperCase();
    backend.subscribeProjects((list) => { state.projects = list; renderLibrary(); renderSeries(); });
  } else {
    state.projects = []; state.projectId = null; state.script = null;
    renderLibrary(); renderOutput();
  }
  route();
}

/* ---------- Studio: composer ---------- */
function scriptKeyNow() { return JSON.stringify([talkMode(), $('#idea').value.trim(), state.genre, state.length, state.cast, state.images.map((i) => [i.id, i.label]), state.ref ? [state.ref.name, state.ref.duration, state.refMode] : null, state.look]); }
const castFor = (script) => (script ? script.cast : state.cast.length ? state.cast : DEFAULT_PREVIEW).map((id) => ({ id, ...(script?.outfits?.[id] || {}) }));

function renderCast() {
  const q = state.castQuery.trim().toLowerCase();
  const list = CAST.filter((c) => (state.castGroup === 'All' || c.group === state.castGroup) && (!q || `${c.name} ${c.role} ${c.group} ${c.id}`.toLowerCase().includes(q)));
  $('#castGroups').innerHTML = ['All', ...CAST_GROUPS].map((g) => `<button type="button" class="chip ${g === state.castGroup ? 'on' : ''}" data-g="${esc(g)}">${esc(g)}</button>`).join('');
  $('#castGrid').innerHTML = list.map((c) => {
    const idx = state.cast.indexOf(c.id);
    return `<button type="button" class="cast-card ${idx >= 0 ? 'on' : ''}" data-id="${c.id}" aria-pressed="${idx >= 0}">
      <span class="swatch portrait" data-thumb="${c.id}" style="background-color:${c.color}33">${esc(c.name[0])}</span>
      <span><b>${esc(c.name)}</b><small>${esc(c.role)}</small></span>
      <span class="order">${idx + 1}</span>
    </button>`;
  }).join('') || '<p class="muted" style="grid-column:1/-1;padding:8px">No characters match.</p>';
  const n = state.cast.length;
  fillThumbs($('#castGrid'));
  $('#castHint').textContent = n ? `${n} pinned · AI adds the rest it needs` : `Auto · AI picks from all ${CAST.length} characters`;
  $('#castClear').hidden = !n;
  if ($('#voiceGrid')) renderVoices();
}

function renderVoices() {
  const ids = (state.script?.cast || state.cast).filter(castById);
  $('#voiceGrid').innerHTML = ids.length ? ids.map((id) => `<div class="vrow" data-id="${id}"><b style="color:${castById(id).color}">${esc(castById(id).name)}</b>
    <select aria-label="Voice for ${esc(castById(id).name)}">${VOICE_LIST.map((v) => `<option value="${v}" ${v === voiceFor(id) ? 'selected' : ''}>${v[0].toUpperCase() + v.slice(1)}</option>`).join('')}</select>
    <button type="button" class="btn tiny" data-prev aria-label="Hear voice"><svg><use href="#i-play"/></svg></button></div>`).join('')
    : '<p class="muted" style="margin:0">Each character gets a fitting voice automatically. Create a script to fine-tune them here.</p>';
}
let musicPreview = null;

/* the user's own background track, kept on this device only */
let myTrack = null;
function trackDb(mode, fn) {
  return new Promise((res, rej) => {
    const open = indexedDB.open('toonforge-music', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('t');
    open.onerror = () => rej(open.error);
    open.onsuccess = () => { const tx = open.result.transaction('t', mode), r = fn(tx.objectStore('t')); tx.oncomplete = () => res(r.result); tx.onerror = () => rej(tx.error); };
  });
}
async function loadTrack() {
  if (myTrack) return myTrack;
  try {
    const file = await trackDb('readonly', (s) => s.get('track'));
    if (file) myTrack = await audio.decode(await file.arrayBuffer());
  } catch (e) { console.warn(e); }
  return myTrack;
}
async function pickTrack(file) {
  if (!file) return;
  audio.ensure();
  try { myTrack = await audio.decode(await file.arrayBuffer()); }
  catch { return toast('That file could not be read as sound. Try an MP3 or M4A.', 'error', 7000); }
  try { await trackDb('readwrite', (s) => s.put(file, 'track')); } catch (e) { console.warn(e); }
  state.music = 'mine'; $('#musicSel').value = 'mine'; savePrefs();
  previewMusic();
  toast(`Using "${file.name}" as the background music.`, 'ok', 4000);
}
async function previewMusic() {
  clearTimeout(musicPreview);
  audio.music?.stop(0.2);
  if (state.music === 'mine') { audio.ensure(); if (!(await loadTrack())) return $('#musicFile').click(); audio.music.startTrack(myTrack, musicGain()); }
  else if (MOODS.includes(state.music)) { audio.ensure(); audio.music.start(state.music, musicGain()); }
  else return;
  musicPreview = setTimeout(() => audio.music.stop(0.5), 4000);
}

function initComposer() {
  renderCast();
  $$('.segmented').forEach((seg) => { const v = state[seg.dataset.seg]; if (v) $$('button', seg).forEach((b) => b.classList.toggle('on', b.dataset.value === v)); });
  $('#musicSel').value = state.music; $('#musicVol').value = state.musicVol;
  $('#voiceGrid').addEventListener('change', (e) => { if (e.target.tagName !== 'SELECT') return; state.voices[e.target.closest('.vrow').dataset.id] = e.target.value; savePrefs(); });
  $('#voiceGrid').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-prev]'); if (!btn) return;
    const row = btn.closest('.vrow'), id = row.dataset.id, voice = $('select', row).value;
    if (!hasGroqAccess()) return toast('Add your Groq key in Settings to hear the voices.', 'error');
    try { audio.ensure(); btn.disabled = true; const buf = await groqTTS(`[cheerful] Hi, I am ${castById(id).name}! Let us make something awesome.`, { voice }); audio.play(buf); }
    catch (err) { toast(err.message, 'error', 7000); } finally { btn.disabled = false; }
  });
  $('#musicSel').addEventListener('change', (e) => { state.music = e.target.value; savePrefs(); previewMusic(); });
  $('#musicFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; pickTrack(f); });
  $('#musicVol').addEventListener('input', (e) => { state.musicVol = Number(e.target.value); savePrefs(); if (audio.music?.timer || audio.music?.src) { audio.music.vol = musicGain(); audio.music.bus.gain.setTargetAtTime(audio.music.vol, audio.ctx.currentTime, 0.05); } });
  $('#exampleChips').innerHTML = EXAMPLES.map((e) => `<button type="button" class="chip">${esc(e)}</button>`).join('');
  $('#exampleChips').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip'); if (!chip) return;
    $('#idea').value = chip.textContent; updateCount(); $('#idea').focus();
  });
  $('#castGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.cast-card'); if (!card || state.busy) return;
    const id = card.dataset.id, i = state.cast.indexOf(id);
    if (i >= 0) state.cast.splice(i, 1);
    else { if (state.cast.length >= MAX_PINNED) return toast(`Pin up to ${MAX_PINNED} characters. The AI will add anyone else the story needs.`); state.cast.push(id); }
    renderCast();
    syncCast();
  });
  $('#castSearch').addEventListener('input', (e) => { state.castQuery = e.target.value; renderCast(); });
  $('#castGroups').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b) return; state.castGroup = b.dataset.g; renderCast(); });
  $('#castClear').addEventListener('click', () => { if (state.busy) return; state.cast = []; renderCast(); syncCast(); });
  $$('.segmented').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || state.busy) return;
    $$('button', seg).forEach((x) => x.classList.toggle('on', x === b));
    state[seg.dataset.seg] = b.dataset.value; savePrefs();
  }));
  $('#lookSel').addEventListener('change', (e) => { state.look = e.target.value; });
  try { globalThis.__TF_DETAILED = localStorage.getItem('tf_chars') !== 'blocky'; } catch { /* storage off */ }
  $('#charSel').value = globalThis.__TF_DETAILED === false ? 'blocky' : 'detailed';
  $('#charSel').addEventListener('change', (e) => { if (state.busy) return; globalThis.__TF_DETAILED = e.target.value !== 'blocky'; try { localStorage.setItem('tf_chars', e.target.value); } catch { /* storage off */ } stage?.c3?.restyle?.(); fillThumbs(document); });
  $('#fmtSel').value = FORMATS[state.format] ? state.format : 'youtube'; $('#endCard').checked = !!state.endCard; $('#endHandle').value = state.endHandle || '';
  try { $('#talkSel').value = localStorage.getItem('tf_talk') || 'auto'; } catch { /* storage off */ }
  $('#talkSel').addEventListener('change', (e) => { try { localStorage.setItem('tf_talk', e.target.value); } catch { /* storage off */ } if (state.script) { applyTalk(state.script); toast('Voices updated'); } });
  try { $('#squeakChk').checked = localStorage.getItem('tf_squeak') === '1'; } catch { /* storage off */ }
  $('#squeakChk').addEventListener('change', (e) => { try { localStorage.setItem('tf_squeak', e.target.checked ? '1' : '0'); } catch { /* storage off */ } });
  $('#fmtSel').addEventListener('change', (e) => { if (state.busy) { e.target.value = state.format; return; } state.format = e.target.value; savePrefs(); applyFormat(); });
  $('#cineSel').value = state.cine === 'off' ? 'off' : 'on';
  $('#gradeSel').innerHTML = '<option value="auto">Auto (matches the scene mood)</option>' + LOOK_IDS.map((k) => `<option value="${k}">${LOOKS[k].label}</option>`).join('');
  $('#gradeSel').value = state.grade || 'auto'; $('#barsChk').checked = !!state.bars;
  $('#cineSel').addEventListener('change', (e) => { state.cine = e.target.value; savePrefs(); applyCine(); });
  $('#gradeSel').addEventListener('change', (e) => { state.grade = e.target.value; savePrefs(); applyCine(); });
  $('#barsChk').addEventListener('change', (e) => { state.bars = e.target.checked; savePrefs(); applyCine(); });
  $('#endCard').addEventListener('change', (e) => { state.endCard = e.target.checked; savePrefs(); });
  $('#endHandle').addEventListener('input', (e) => { state.endHandle = e.target.value.slice(0, 40); savePrefs(); });
  $('#btnShareVideo')?.addEventListener('click', async () => {
    if (!state.videoBlob) return;
    try {
      const file = new File([state.videoBlob], $('#btnDownloadVideo').download || 'cartoon.mp4', { type: 'video/mp4' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: state.script?.title || 'My cartoon' });
      else toast('Sharing files is not supported here. Use Download, then send the MP4.', 'info', 6000);
    } catch (e) { if (e.name !== 'AbortError') toast('Could not open the share sheet. Use Download instead.', 'info', 6000); }
  });
  $('#idea').addEventListener('input', updateCount);
  $('#imgInput').addEventListener('change', async (e) => { const f = [...e.target.files]; e.target.value = ''; await addImages(f); });
  $('#imgGrid').addEventListener('click', async (e) => {
    const rm = e.target.closest('.rm'); if (!rm || state.busy) return;
    const id = rm.closest('.img-card').dataset.id;
    state.images = state.images.filter((i) => i.id !== id); renderImages(); await syncImageMap();
  });
  $('#imgGrid').addEventListener('input', (e) => {
    if (e.target.tagName !== 'INPUT') return;
    const im = state.images.find((i) => i.id === e.target.closest('.img-card').dataset.id); if (im) im.label = e.target.value;
  });
  $('#btnPrompt').addEventListener('click', () => handleGenerate());
  $('#btnCreate').addEventListener('click', () => handleCreate());
  $('#btnPlay').addEventListener('click', () => handlePreview());
  $('#btnStop').addEventListener('click', () => { stage?.abort(); });

  // output tabs + actions
  $$('.output .tab').forEach((t) => t.addEventListener('click', () => {
    $$('.output .tab').forEach((x) => x.classList.toggle('active', x === t));
    $$('.output .pane').forEach((p) => p.classList.toggle('active', p.dataset.pane === t.dataset.tab));
  }));
  $('#btnCopy').addEventListener('click', async () => {
    const tab = $('.output .tab.active').dataset.tab;
    const text = tab === 'json' ? JSON.stringify(state.script, null, 2) : promptText();
    try { await navigator.clipboard.writeText(text); toast('Copied.', 'ok', 1800); } catch { toast('Could not copy. Select the text instead.', 'error'); }
  });
  $('#btnDlTxt').addEventListener('click', () => state.script && downloadBlob(`${slug(state.script.title)}-prompt.txt`, promptText(), 'text/plain'));
  $('#btnDlJson').addEventListener('click', () => state.script && downloadBlob(`${slug(state.script.title)}.json`, JSON.stringify(state.script, null, 2), 'application/json'));

  $('#modeHint').textContent = backend.mode === 'local'
    ? 'Local demo mode: projects stay in this browser until Firebase is configured.'
    : 'Tip: "Generate prompt" gives you the script and a downloadable prompt. "Create video" records the full cartoon.';
}
function updateCount() { const v = $('#idea').value, w = (v.trim().match(/\S+/g) || []).length; $('#charCount').textContent = `${w.toLocaleString()} / 2,500 words`; }

function boardSummary(b) {
  if (!b) return '';
  const it = (x) => (x || []).map((i) => i.text).join('; ');
  if (b.type === 'compare') return `${b.title} — ${b.left.title}: ${it(b.left.items)} | ${b.right.title}: ${it(b.right.items)}`;
  if (b.type === 'stat') return `${b.title} — ${b.value} ${b.label}`;
  if (b.type === 'image') return `${b.title} — image "${(state.images.find((i) => i.id === b.image) || {}).label || b.image}"`;
  return `${b.title} — ${it(b.items)}`;
}
function promptText() {
  const s = state.script; if (!s) return '';
  const names = s.cast.map((id) => castById(id)?.name || id).join(', ');
  const idea = $('#idea').value.trim();
  const lines = [
    s.title.toUpperCase(), '='.repeat(Math.max(8, s.title.length)), '',
    'IDEA', idea, '',
    'LOGLINE', s.logline, '',
    '=== READY-TO-PASTE VIDEO PROMPT (Sora, Veo, Kling, Runway, Pika...) ===', '',
    buildVideoPrompt(s, { nameOf: (id) => castById(id)?.name || id, charOf: (id) => castById(id), aspect: { youtube: '16:9 widescreen', facebook: '4:5 portrait' }[state.format] || '9:16 vertical', styleId: s.style, bgName: (b) => String(b).replace(/_/g, ' ') }), '',
    '=== STORYBOARD (what Toonforge acts out) ===', `CAST: ${names}`, `MUSIC: ${s.music || 'upbeat'}`, '',
  ];
  s.scenes.forEach((sc, i) => {
    lines.push(`\nSCENE ${i + 1} — ${sc.background}, ${sc.camera} shot${sc.caption ? ` ("${sc.caption}")` : ''}`);
    if (sc.board) lines.push(`  BOARD (${sc.board.type}): ${boardSummary(sc.board)}`);
    if (sc.cards?.length) lines.push(`  CARDS: ${sc.cards.map((c) => `${c.side}: ${c.value ? c.value + ' ' : ''}${c.title}${c.text ? ' — ' + c.text : ''}`).join(' | ')}`);
    if (sc.props?.length) lines.push(`  PROPS: ${sc.props.map((p) => `${p.object || p.icon} (${p.at}${p.to ? ' → ' + p.to : ''})`).join(', ')}`);
    sc.beats.forEach((b) => {
      const who = castById(b.character)?.name || b.character;
      const mv = b.move ? ` (moves ${b.move}${b.target ? ' ' + (castById(b.target)?.name || b.target) : ''})` : '';
      const fxs = b.fx ? `  ✦ ${b.fx.type}${b.fx.steps ? ': ' + b.fx.steps.map((x) => x.join(' ')).join(' → ') : b.fx.items ? ': ' + b.fx.items.map((x) => x.label || x).join(', ') : b.fx.text ? ': ' + b.fx.text : ''}` : '';
      lines.push(`  ${who} [${b.action}${b.emotion && b.emotion !== b.action ? ', ' + b.emotion : ''}]${b.card ? ' ◀ card pops up' : ''}${mv}${b.line ? ` — "${b.line}"` : ''}${b.reaction ? `  → ${castById(b.reaction.character)?.name}: ${b.reaction.action}` : ''}${fxs}`);
    });
  });
  return lines.join('\n');
}

function renderOutput({ editor = true } = {}) {
  const s = state.script;
  $('#output').hidden = !s;
  $('#stageEmpty').hidden = true;
  renderSeries();
  if (!s) return;
  if (editor) renderEditor();
  const sp = $('#paneScreenplay');
  sp.innerHTML = `
    <div class="sp-title">${esc(s.title)}</div>
    <div class="sp-logline">${esc(s.logline)}</div>
    ${s.scenes.map((sc, i) => `
      <div class="sp-scene">
        <h4>Scene ${i + 1} · ${esc(sc.background)} · ${esc(sc.camera)}${sc.board ? ` · board: ${esc(sc.board.type)}` : ''}${sc.cards?.length ? ` · ${sc.cards.length} cards` : ''}</h4>
        ${sc.cards?.length ? `<div class="sp-line" style="margin-bottom:6px">▦ ${esc(sc.cards.map((c) => (c.value ? c.value + ' ' : '') + c.title).join(' · '))}</div>` : ''}
        ${sc.board ? `<div class="sp-line" style="margin-bottom:6px">▦ ${esc(boardSummary(sc.board))}</div>` : ''}
        ${sc.beats.map((b) => {
          const c = castById(b.character) || {};
          return `<div class="sp-beat">
            <span class="sp-who" style="color:${c.color || 'inherit'}">${esc(c.name || b.character)}</span>
            <span class="sp-clip">${esc(b.action)}${b.emotion ? ' · ' + esc(b.emotion) : ''}</span>
            ${b.fx ? `<span class="sp-move">✦ ${esc(b.fx.type)}</span>` : ''}
            ${b.move ? `<span class="sp-move">↦ ${esc(b.move)}</span>` : ''}
            ${b.line ? `<span class="sp-line">“${esc(b.line)}”</span>` : ''}
          </div>`;
        }).join('')}
      </div>`).join('')}`;
  $('#panePrompt').textContent = promptText();
  $('#paneJson').textContent = JSON.stringify(s, null, 2);
}

/* ---------- Studio: stage loading + voice status ---------- */
function setStageLoading(html, isError = false) {
  const el = $('#stageLoading');
  el.hidden = false;
  el.innerHTML = isError
    ? `<span style="max-width:380px;text-align:center;line-height:1.6">${html}</span>`
    : `<div class="spinner"></div><span>${esc(html)}</span>`;
}
const hideStageLoading = () => { $('#stageLoading').hidden = true; };

function syncCast() {
  if (!stageReady) return;
  stage.setCast(castFor(null));
}

const linkify = (escaped) => escaped.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
function setVoiceStatus(kind, html = '') {
  const el = $('#voiceStatus');
  el.hidden = !html;
  el.className = `voice-status ${kind}`;
  el.innerHTML = html;
}
function reportVoices(prep) {
  if (!prep.total) return setVoiceStatus('');
  if (!prep.failed) return setVoiceStatus('ok', `Voices ready: ${prep.total} line${prep.total > 1 ? 's' : ''} will be recorded into the video.`);
  setVoiceStatus('bad', `<b>${prep.failed} of ${prep.total} voice line${prep.total > 1 ? 's' : ''} failed.</b> ${linkify(esc(prep.reason))} <a href="#/settings">Open Settings</a>`);
}

/* ---------- Studio: busy / status ---------- */
function setBusy(on, { canStop = false } = {}) {
  state.busy = on;
  ['#btnPrompt', '#btnCreate', '#btnPlay'].forEach((s) => { $(s).disabled = on; });
  $('#btnStop').disabled = !(on && canStop);
  $$('.cast-card, .segmented button, .chip').forEach((b) => { b.style.pointerEvents = on ? 'none' : ''; });
  stage?.setActive(on || (currentRoute() === 'chat' && previewOpen()));
}
function setStatus(text, { rec = false } = {}) {
  chatStatus(text);
  const pill = $('#stagePill');
  pill.hidden = !text;
  pill.classList.toggle('rec', rec);
  $('#pillText').textContent = text || '';
}
const setProgress = (f) => {
  $('#progressBar').style.width = `${clamp(f, 0, 1) * 100}%`;
  const bar = chatJob?.querySelector('.magic-bar i'); if (bar) bar.style.width = `${Math.round(clamp(f, 0, 1) * 100)}%`;
};

/* ---------- Studio: actions ---------- */
function readIdea() {
  const idea = $('#idea').value.trim();
  if (idea.length < 8) { toast('Describe your idea in a sentence or two first.', 'error'); $('#idea').focus(); return null; }
  return idea;
}

async function ensureScript({ force = false } = {}) {
  const idea = readIdea(); if (!idea) return null;
  const key = scriptKeyNow();
  if (state.script && state.scriptKey === key && !force) return state.script;
  setStatus('Preparing images…');
  await Promise.allSettled(state.images.map((i) => i.uploading));
  setStatus('Writing the script…');
  const script = await generateScript({ idea, genre: state.genre, length: state.length, cast: state.cast.slice(), images: state.images.map((i) => ({ id: i.id, label: i.label.trim() || i.id })), energy: state.voiceEnergy, ref: state.ref ? { ...state.ref, mode: state.refMode } : null });
  state.scriptKey = key;
  await adoptScript(script, idea);
  state.scriptKey = key;
  return script;
}

async function handleGenerate() {
  if (state.busy) return;
  if (!readIdea()) return;
  setBusy(true);
  try {
    const s = await ensureScript({ force: true });
    if (s) { toast('Prompt ready. Download it from the panel below.', 'ok'); $('#output').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  } catch (e) { toast(e.message, 'error', 7000); }
  finally { setStatus(''); setBusy(false); }
}

async function handlePreview() {
  if (state.busy) return;
  if (!state.script && !readIdea()) return;
  await produce({ record: false });
}
async function handleCreate() {
  if (state.busy) return;
  if (!readIdea()) return;
  await produce({ record: true });
}

function showDownload(blob, script, raw) {
  if (state.videoUrl) { try { URL.revokeObjectURL(state.videoUrl); } catch { /* */ } }
  state.videoBlob = blob; state.videoUrl = URL.createObjectURL(blob);
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm', dl = $('#btnDownloadVideo');
  state.paid = state.paid || pay.free();
  if (state.paid) dl.href = state.videoUrl; else dl.removeAttribute('href');       // no link until it is paid for
  dl.download = `${slug(script.title)}.${ext}`; dl.hidden = false;
  dl.lastChild.textContent = raw ? ' Download video (raw)' : ' Download video';
  dl.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  const sh = $('#btnShareVideo'); if (sh) sh.hidden = !(state.paid && navigator.canShare && ext === 'mp4' && !raw);
}

async function onDownloadClick(e) {
  if (state.paid) return;                                // the normal link does the download
  e.preventDefault();
  const url = state.videoUrl;
  if (state.paying || !url) return;
  state.paying = true;
  try {
    if (!(await pay.unlock()) || state.videoUrl !== url) return;
    state.paid = true;
    const dl = $('#btnDownloadVideo'); dl.href = url; dl.click();
    const j = state.cloudJob;
    if (j) { const sh = $('#btnShareVideo'); if (sh) sh.hidden = !(navigator.canShare && j.ext === 'mp4'); if (!state.busy) await uploadVideo(j.blob, j.script, j.ext); }
  } finally { state.paying = false; }
}

function initSamples() {
  $('#sampleChips').innerHTML = SAMPLES.map((x, i) => `<button type="button" class="chip" data-i="${i}">${esc(x.label)}</button>`).join('');
  $('#sampleChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]'); if (!b || state.busy) return;
    useExternalAnswer(JSON.stringify(SAMPLES[b.dataset.i].script));
  });
  $('#btnDownloadVideo').addEventListener('click', onDownloadClick);
}

/* ---------- chat screen: type an idea, watch it come to life ---------- */
let chatJob = null;                       // the bubble that is being filled
const FRIENDLY = [[/reading|inventing|writing|preparing/i, '✍️ Writing your story…'], [/voices/i, '🎭 Bringing your characters to life…'], [/^recording|preview/i, '✨ Creating the magic…'], [/upload/i, '☁️ Uploading…'], [/finishing|mp4/i, '🎁 Wrapping it up…'], [/busy/i, '✨ Still working on it…']];
function chatStatus(text) {
  const t = chatJob?.querySelector('.magic-text'); if (!t || !text) return;
  t.textContent = FRIENDLY.find((f) => f[0].test(text))?.[1] || '✨ Creating the magic…';
}
function chatBubble(who, html) {
  const d = document.createElement('div'); d.className = `msg ${who}`; d.innerHTML = html;
  $('#chatLog').appendChild(d); d.scrollIntoView({ behavior: 'smooth', block: 'end' }); return d;
}
function chatVoiceStatus(text) {
  const el = chatJob?.querySelector('.voice-line'); if (el) el.textContent = `🎙️ Voices: ${text}`;
}
function chatVoices(prep) {
  const el = chatJob?.querySelector('.voice-line'); if (!el) return;
  if (!prep) { el.textContent = cfg().elevenKey && cfg().ttsProvider !== 'browser' ? '🎙️ Voices: asking ElevenLabs…' : '🎙️ Making the voices…'; return; }
  const rest = prep.total - prep.failed - prep.eleven, parts = [];
  if (prep.eleven) parts.push(`ElevenLabs (${prep.eleven} of ${prep.total} lines)`);
  if (rest > 0) parts.push(`${prep.free ? 'free built-in voice' : 'standard voices'} (${rest} line${rest > 1 ? 's' : ''})`);
  el.textContent = parts.length ? `🎙️ Voices: ${parts.join(' + ')}` : '🔇 No voices this time: captions and music only.';
  if (pay.isAdmin() && !prep.eleven) el.textContent += cfg().elevenKey ? ` · ElevenLabs said: ${prep.elevenError || 'voices are set to browser mode'}` : ' · No ElevenLabs key is saved in Settings.';
}
function renderChatCast() {
  const box = $('#chatCast');
  if (!box.children.length) {
    box.innerHTML = CAST.map((c) => `<button type="button" class="face" data-id="${c.id}" aria-pressed="false"><span class="portrait" data-thumb="${c.id}" style="background-color:${c.color}33">${esc(c.name[0])}</span><small>${esc(c.name)}</small></button>`).join('');
    fillThumbs(box);
  }
  box.querySelectorAll('.face').forEach((b) => b.setAttribute('aria-pressed', String(state.cast.includes(b.dataset.id))));
  $('#chatCastHint').textContent = state.cast.length ? `${state.cast.length} picked for your story` : 'Tap characters to put them in your story (optional)';
}
async function chatMake(label, prepare, { keep = false } = {}) {
  if (state.busy) return;
  chatBubble('me', esc(label));
  $$('#chatLog video').forEach((v) => { v.parentElement.innerHTML = 'An earlier video. Make it again to watch it.'; });
  const bubble = chatBubble('bot', '<div class="magic-text">✨ Creating the magic…</div><div class="magic-bar"><i></i></div><div class="voice-line hint"></div><div class="hint">This takes a few minutes. Keep this screen open.</div>');
  chatJob = bubble; state.voiceless = false; $('#chatSend').disabled = true;
  audio.ensure(); audio.monitor.gain.value = 0;                     // silent until the video is finished
  try {
    clearVideo();
    await prepare();
    if (state.script) await produce({ record: true });
  } catch (e) { console.warn(e); }
  const voices = bubble.querySelector('.voice-line')?.textContent || '';
  chatJob = null; audio.monitor.gain.value = 1; $('#chatSend').disabled = false;
  if (!state.videoBlob) { bubble.innerHTML = 'I couldn’t make that one. Please try again, or tap a starter story.'; return; }
  bubble.innerHTML = `<div>🎉 Your video is ready!</div><div class="hint">${esc(voices)}</div>${state.voiceless ? '<div class="hint">Some voices did not work. You can make it again before downloading.</div>' : ''}
    <video controls playsinline controlslist="nodownload noremoteplayback" disablepictureinpicture></video>
    <button type="button" class="btn primary wide chat-dl">Download video</button>
    <div class="chips"><button type="button" class="chip" data-go="edit">✏️ Edit script</button><button type="button" class="chip" data-go="json">{ } Edit JSON</button></div>`;
  bubble.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => openSheet('script', b.dataset.go)));
  const v = bubble.querySelector('video'); v.src = state.videoUrl; v.addEventListener('contextmenu', (e) => e.preventDefault());
  bubble.querySelector('.chat-dl').addEventListener('click', () => $('#btnDownloadVideo').click());
  bubble.scrollIntoView({ behavior: 'smooth', block: 'end' });
}
/* ---------- the studio tools, inside the chat ---------- */
const previewOpen = () => !$('#sheet')?.hidden && !$('#sheet-preview').hidden;
function openSheet(name, tab) {
  $('#sheet').hidden = false;
  for (const n of ['options', 'script', 'preview']) { $(`#sheet-${n}`).hidden = n !== name; $(`[data-tabsheet="${n}"]`).classList.toggle('on', n === name); }
  $('#sheet').scrollTop = 0;
  if (tab) { $(`#output .tab[data-tab="${tab}"]`)?.click(); $('#output').scrollIntoView({ block: 'start' }); }
  $('#sheetMake').hidden = !state.script;
  stage?.setActive(name === 'preview' || state.busy);
}
function closeSheet() {
  if (!state.busy) { stage?.stop?.(); stage?.setActive(false); }
  $('#sheet').hidden = true;
}
// The panels are moved (not copied), so every button and field keeps working exactly as before.
function buildSheet() {
  const move = (to, els) => els.filter(Boolean).forEach((el) => $(to).appendChild(el));
  const composer = $('.view.studio .composer'), col = $('.view.studio .stagecol');
  move('#sheet-options', [$('#exampleChips'), ...[...composer.children].filter((el) => el.matches('.field-group:not(#aiBridge):not(#samples), .field, details.limits, label.hint, #modeHint'))]);
  move('#sheet-script', [$('#btnPrompt'), $('#aiBridge'), $('#output'), $('#seriesPanel')]);
  move('#sheet-preview', [col.querySelector('.stage-wrap'), col.querySelector('.stage-controls'), $('#btnDownloadVideo'), $('#voiceStatus')]);
  $('#btnPrompt').classList.add('wide');
  $('#btnPrompt').innerHTML = '📝 Write the script from my idea';

  // the JSON tab can be edited
  const json = $('#paneJson'); json.contentEditable = 'plaintext-only'; json.spellcheck = false;
  const apply = document.createElement('button');
  apply.type = 'button'; apply.className = 'btn primary wide'; apply.id = 'jsonApply'; apply.textContent = 'Save my JSON changes';
  json.after(apply);
  apply.addEventListener('click', async () => {
    if (state.busy) return;
    try { JSON.parse(json.textContent); } catch (e) { return say(`The JSON has a mistake: ${e.message}`, 'error', 8000); }
    await useExternalAnswer(json.textContent);
    $('#sheetMake').hidden = !state.script;
  });

  $$('.chip.tool').forEach((b) => b.addEventListener('click', () => openSheet(b.dataset.sheet)));
  $$('[data-tabsheet]').forEach((b) => b.addEventListener('click', () => openSheet(b.dataset.tabsheet)));
  $('#sheetClose').addEventListener('click', closeSheet);
  $('#sheetMake').addEventListener('click', () => { closeSheet(); chatMake('Make my script', async () => { state.scriptKey = scriptKeyNow(); }, { keep: true }); });
  // the chat box and the studio's idea box are the same thing
  $('#chatText').addEventListener('input', () => { $('#idea').value = $('#chatText').value; $('#idea').dispatchEvent(new Event('input')); });
  $('#exampleChips').addEventListener('click', () => setTimeout(() => { $('#chatText').value = $('#idea').value; closeSheet(); }, 0));
  // these start work, so show the preview or the script that they produce
  $('#btnPrompt').addEventListener('click', () => { $('#idea').value ||= $('#chatText').value; });
  for (const id of ['#btnNextVideo']) $(id)?.addEventListener('click', () => openSheet('preview'));
}
function initChat() {
  buildSheet();
  renderChatCast();
  $('#chatCast').addEventListener('click', (e) => {
    const b = e.target.closest('.face'); if (!b || state.busy) return;
    const i = state.cast.indexOf(b.dataset.id);
    if (i >= 0) state.cast.splice(i, 1);
    else if (state.cast.length >= MAX_PINNED) return say(`Pick up to ${MAX_PINNED} characters.`, 'info');
    else state.cast.push(b.dataset.id);
    renderChatCast(); renderCast(); syncCast();
  });
  $('#chatCopy').addEventListener('click', async () => {
    $('#idea').value = $('#chatText').value.trim();
    const text = externalPrompt();
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); }
    if (!ok) { downloadBlob('toonforge-brief.txt', text, 'text/plain'); }
    chatBubble('bot', ok ? '📋 Copied! Paste it into Claude or ChatGPT. Then paste their whole answer here and press Send.' : '📄 Saved as a file. Attach it in Claude or ChatGPT, then paste their answer here and press Send.');
  });
  $('#chatChips').innerHTML = SAMPLES.map((x, i) => `<button type="button" class="chip" data-i="${i}">${esc(x.label)}</button>`).join('');
  $('#chatChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const x = SAMPLES[b.dataset.i];
    chatMake(x.label, async () => { state.script = null; await useExternalAnswer(JSON.stringify(x.script)); });
  });
  $('#chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('#chatText').value.trim();
    if (state.busy) return;
    if (text.length < 8) return say('Tell me a little more about your idea.', 'info');
    if (text.includes('{') && text.includes('"scenes"')) {          // an answer from Claude or ChatGPT
      $('#chatText').value = '';
      return chatMake('My script', async () => { state.script = null; await useExternalAnswer(text); });
    }
    if (!hasGroqAccess() && backend.mode === 'firebase') { chatBubble('me', esc(text)); chatBubble('bot', 'I can’t write new stories just now. Tap a starter story to make a video.'); return; }
    $('#chatText').value = '';
    chatMake(text, async () => { $('#idea').value = text; $('#idea').dispatchEvent(new Event('input')); state.script = null; await ensureScript({ force: true }); });
  });
}

async function produce({ record, override = null }) {
  if (!stageReady) return toast('The 3D characters are not loaded. Check your internet and reload the app.', 'error', 8000);
  stage.failed3D = null;
  audio.ensure();
  setBusy(true);
  setProgress(0);
  if (record) clearVideo();
  setVoiceStatus('');
  let recorder = null;
  try {
    const script = override || await ensureScript();
    registerModels(script?.models);
    if (!script) return;
    applyFormat();
    stage.endCfg = state.endCard ? { platform: FORMATS[state.format]?.platform || 'youtube', handle: state.endHandle } : null;
    stage.setCast(castFor(script));

    // voices
    setStatus('Recording voices…');
    chatVoices(null);
    const prep = await prepareVoices(script, (f) => setProgress(f * 0.25), (m) => toast(m, 'ok', 6000), chatVoiceStatus);
    const voice = makeVoice(prep);
    reportVoices(prep);
    chatVoices(prep);
    if (record && prep.total && prep.failed) {
      toast(`The voices failed, so this video has music and captions only. ${prep.reason}`, 'info', 9000);   // no pop-up: some phone browsers block them and nothing got recorded
    }

    // build every set and puppet once before recording, so scene changes do not freeze the video
    for (const sc of script.scenes) { try { stage.setupScene(sc); stage.frame(0.016); } catch (e) { console.warn(e); } await new Promise((r) => setTimeout(r, 30)); }
    stage.setupScene(script.scenes[0]); stage.frame(0.016);

    // record
    setBusy(true, { canStop: true });
    stage.setLight(record && $('#smoothRec').checked);
    if (record) recorder = startRecording($('#stage'));
    setStatus(record ? 'Recording…' : 'Playing preview…', { rec: record });
    const mood = state.music === 'auto' ? (['dramatic', 'calm', 'none'].includes(script.music) ? script.music : 'blocky') : state.music;
    if (mood === 'mine') { if (await loadTrack()) audio.music.startTrack(myTrack, musicGain()); else toast('No music file chosen yet, so this one has no music.', 'info', 5000); }
    else if (mood !== 'none') audio.music.start(mood, musicGain());
    const ok = await stage.run(script, voice, (f) => setProgress(0.25 + f * 0.75));
    if (ok && mood !== 'none') { audio.music.stop(0.6); await new Promise((r) => setTimeout(r, 650)); }
    audio.stopAll();

    if (!ok) {
      if (recorder) await recorder.stop();
      toast('Stopped.');
      return;
    }
    if (!record) { toast('Preview finished. A preview saves nothing: tap Create video to get the download button.', 'info', 7000); return; }

    setStatus('Finishing video…');
    let blob = await recorder.stop();
    recorder = null;
    if (stage.failed3D) toast('3D drawing failed during this video, so characters may be missing. Close other apps, reload and make it again.', 'error', 12000);
    showDownload(blob, script, true);                                     // raw recording is downloadable straight away, even if the MP4 step is slow or fails
    {
      let note = '';
      try {
        setStatus('Making a shareable MP4…'); setProgress(0.02);
        const fixed = blob.type.includes('mp4') ? await fixFragmentedMp4(blob) : null;          // instant, offline, no re-encode
        if (fixed) blob = fixed;
        else blob = await toMp4(blob, (f) => setProgress(0.02 + f * 0.96));                    // WebM (or odd MP4) -> needs ffmpeg
      } catch (err) {
        console.warn(err); note = err && err.message ? ` (${String(err.message).slice(0, 120)})` : '';
        toast((blob.type.includes('mp4') ? 'Could not repair the MP4, so it may only play a few seconds on WhatsApp.' : 'Could not convert to MP4, so the download is a WebM file that WhatsApp cannot play.') + note, 'info', 12000);
      }
    }
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    showDownload(blob, script, false);
    toast('Your video is ready.', 'ok');
    await uploadVideo(blob, script, ext);
  } catch (e) {
    console.error(e);
    toast(e.message || 'Something went wrong.', 'error', 8000);
    try { const b = await recorder?.stop(); if (b && b.size > 2000 && !state.videoBlob) { showDownload(b, state.script || { title: 'cartoon' }, true); toast('Something went wrong, but what was recorded so far can be downloaded.', 'info', 7000); } } catch { /* */ }
  } finally {
    stage.setLight(false);
    audio.stopAll();
    setStatus(''); setProgress(0); setBusy(false);
  }
}

async function uploadVideo(blob, script, ext) {
  state.cloudJob = { blob, script, ext };
  if (!state.paid || !state.projectId) return;          // the library copy is only made once the video is yours
  const { cloudName, uploadPreset } = cfg();
  if (!cloudName || !uploadPreset) {
    toast('Video not saved to the cloud: add your Cloudinary details in Settings. You can still download it.', 'info', 7000);
    return;
  }
  try {
    setStatus('Uploading to Cloudinary…');
    const res = await uploadToCloudinary(blob, `${slug(script.title)}.${ext}`, (f) => setProgress(f));
    await backend.updateProject(state.projectId, { videoUrl: res.secure_url, videoId: res.public_id, duration: res.duration || null });
    toast('Saved to your library.', 'ok');
  } catch (e) {
    toast(`Upload failed: ${e.message}. Your video is still available to download.`, 'error', 8000);
  }
}

function clearVideo() {
  if (state.videoUrl) URL.revokeObjectURL(state.videoUrl);
  state.videoUrl = null; state.videoBlob = null; state.paid = false; state.cloudJob = null;
  $('#btnDownloadVideo').hidden = true; const sh = $('#btnShareVideo'); if (sh) sh.hidden = true;
}

function applyFormat() {
  if (!stageReady || !stage) return;
  const f = FORMATS[state.format] || FORMATS.youtube; stage.setFormat(f);
  const w = document.querySelector('.stage-wrap'); if (w) w.style.setProperty('--ar', String(f.w / f.h));
  applyCine();
}
function applyCine() {
  if (!stageReady || !stage?.setCinema) return;
  stage.setCinema({ on: state.cine !== 'off', look: state.grade || 'auto', bars: !!state.bars });
}

/* ---------- Library ---------- */
function projectDate(p) {
  const c = p.createdAt;
  const d = c?.toDate ? c.toDate() : c ? new Date(c) : new Date();
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
function renderLibrary() {
  const grid = $('#projectGrid');
  $('#libraryEmpty').hidden = state.projects.length > 0;
  grid.innerHTML = state.projects.map((p) => `
    <article class="card" data-id="${esc(p.id)}">
      <div class="thumb">
        ${p.videoUrl ? `<img src="${esc(cloudThumb(p.videoUrl))}" alt="" loading="lazy" onerror="this.remove()">` : ''}
        <span class="ph">${esc((p.title || '?')[0])}</span>
        <span class="badge ${p.videoUrl ? 'video' : ''}">${p.videoUrl ? 'Video' : 'Script'}</span>
        ${p.videoUrl ? `<button class="play" data-act="play" aria-label="Play video"><svg><use href="#i-play"/></svg></button>` : ''}
      </div>
      <div class="card-body">
        <h3>${esc(p.title || 'Untitled')}</h3>
        <p>${esc(p.logline || p.idea || '')}</p>
        <div class="card-meta">${p.part > 1 || p.seriesId ? `Part ${p.part || 1} · ` : ''}${esc(projectDate(p))} · ${(p.cast || []).map((id) => esc(castById(id)?.name || id)).join(', ')}</div>
      </div>
      <div class="card-actions">
        <button class="btn soft grow" data-act="open">Open</button>
        <button class="btn soft" data-act="json" title="Download script"><svg><use href="#i-download"/></svg></button>
        <button class="btn soft danger" data-act="delete" title="Delete"><svg><use href="#i-trash"/></svg></button>
      </div>
    </article>`).join('');
}

function initLibrary() {
  $('#projectGrid').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const id = btn.closest('.card').dataset.id;
    const p = state.projects.find((x) => x.id === id); if (!p) return;
    const act = btn.dataset.act;
    if (act === 'play') openVideo(p);
    if (act === 'json') downloadBlob(`${slug(p.title)}.json`, JSON.stringify(p.script, null, 2), 'application/json');
    if (act === 'open') openProject(p);
    if (act === 'delete') {
      if (!confirm(`Delete "${p.title || 'this project'}"? The video file stays in your Cloudinary account.`)) return;
      try { await backend.deleteProject(id); if (state.projectId === id) state.projectId = null; toast('Deleted.', 'ok', 2000); }
      catch (err) { toast(`Could not delete: ${err.message}`, 'error'); }
    }
  });
  $('#dialogClose').addEventListener('click', () => $('#videoDialog').close());
  $('#videoDialog').addEventListener('close', () => { const v = $('#dialogVideo'); v.pause(); v.removeAttribute('src'); v.load(); });
  $('#videoDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
}
function openVideo(p) {
  $('#dialogTitle').textContent = p.title || 'Video';
  $('#dialogVideo').src = p.videoUrl;
  $('#dialogDownload').href = cloudMp4(p.videoUrl);
  $('#videoDialog').showModal();
}
function openProject(p) {
  if (state.busy) return toast('Wait for the current render to finish.');
  $('#idea').value = p.idea || '';
  state.cast = (p.pinned || []).map(castId).filter(Boolean).slice(0, MAX_PINNED);
  if (p.voices) state.voices = { ...state.voices, ...p.voices };
  if (p.music) state.music = p.music;
  $('#musicSel').value = state.music; renderVoices();
  state.genre = p.genre || 'auto'; state.length = p.length || 'standard';
  $$('.segmented').forEach((seg) => $$('button', seg).forEach((b) => b.classList.toggle('on', b.dataset.value === state[seg.dataset.seg])));
  renderCast(); updateCount();
  state.images = (p.images || []).slice(0, MAX_IMAGES).map((i) => ({ id: i.id, label: i.label || i.id, url: i.url, local: '' }));
  renderImages(); syncImageMap();
  try { state.script = p.script ? normalizeScript(p.script, p.script.cast || state.cast, p.idea, state.images.map((i) => i.id)) : null; } catch { state.script = null; }
  state.scriptKey = scriptKeyNow();
  state.projectId = p.id; state.seriesId = p.seriesId || null; state.part = p.part || 1;
  clearVideo();
  renderOutput();
  syncCast();
  location.hash = '#/studio';
}


/* ---------------------------------------------------------------------
   Editor: change anything in the script, then re-render
   --------------------------------------------------------------------- */
const opt = (list, cur, label = (v) => v) => list.map((v) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(label(v))}</option>`).join('');
const nameOf = (id) => castById(id)?.name || id;
const prettyId = (v) => v.replace(/_/g, ' ');
let saveTimer = null;
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!state.projectId || !state.script) return;
    backend.updateProject(state.projectId, { script: state.script, title: state.script.title, logline: state.script.logline, cast: state.script.cast }).catch((e) => console.warn('save failed', e));
  }, 900);
}
function commitEdit({ rerender = true } = {}) {
  const s = state.script; if (!s) return;
  try { state.script = normalizeScript(s, s.cast, $('#idea').value, state.images.map((i) => i.id)); } catch (e) { toast(e.message, 'error'); return; }
  renderVoices(); renderOutput({ editor: rerender }); scheduleSave(); clearVideo();
}
function renderEditor() {
  const s = state.script, el = $('#paneEdit'); if (!el) return;
  if (!s) { el.innerHTML = ''; return; }
  const bgs = [...BACKGROUND_NAMES, ...state.images.map((i) => i.id)];
  const addable = (have) => CAST.filter((c) => !have.includes(c.id));
  el.innerHTML = `
    <div class="ed-row"><label class="grow">Title<input data-k="title" value="${esc(s.title)}" maxlength="80"></label>
      <label>Art style<select data-k="style">${opt(STYLE_NAMES, s.style || 'puppet')}</select></label>
      <label>Music<select data-k="music">${opt(['upbeat', 'playful', 'calm', 'dramatic', 'none'], s.music)}</select></label></div>
    ${s.scenes.map((sc, si) => `
    <section class="ed-scene" data-s="${si}">
      <header class="ed-head"><b>Scene ${si + 1}</b>
        <span class="ed-tools">
          <button type="button" class="btn tiny" data-act="playScene" title="Preview this scene">▶ Play</button>
          <button type="button" class="btn tiny" data-act="sceneUp" title="Move up" ${si ? '' : 'disabled'}>↑</button>
          <button type="button" class="btn tiny" data-act="sceneDown" title="Move down" ${si < s.scenes.length - 1 ? '' : 'disabled'}>↓</button>
          <button type="button" class="btn tiny" data-act="sceneDup" title="Duplicate">⧉</button>
          <button type="button" class="btn tiny danger" data-act="sceneDel" title="Delete scene" ${s.scenes.length > 1 ? '' : 'disabled'}>✕</button>
        </span></header>
      <div class="ed-row">
        <label>Place<select data-k="background">${opt(bgs, sc.background, (v) => (BACKGROUND_NAMES.includes(v) ? v : 'your image ' + v))}</select></label>
        <label>Camera<select data-k="camera">${opt(CAMERAS, sc.camera)}</select></label>
        <label>Style<select data-k="style"><option value="">same as video</option>${opt(STYLE_NAMES, sc.style || '')}</select></label>
        <label>Layout<select data-k="layout">${opt(['scene', 'presenter'], sc.layout)}</select></label>
        <label class="grow">Caption<input data-k="caption" value="${esc(sc.caption || '')}" maxlength="48"></label>
      </div>
      <div class="ed-sub"><span>Characters</span>
        ${sc.cast.map((id) => `<span class="ed-chip">${esc(nameOf(id))}${sc.cast.length > 1 ? `<button type="button" data-act="rmChar" data-id="${id}" aria-label="Remove">✕</button>` : ''}</span>`).join('')}
        <select data-act="addChar"><option value="">+ add character</option>${[...CAST_GROUPS, 'Custom'].map((g) => `<optgroup label="${esc(g)}">${addable(sc.cast).filter((c) => c.group === g).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</optgroup>`).join('')}</select>
      </div>
      <div class="ed-sub"><span>Crowd</span>
        ${(sc.extras || []).map((e, ei) => `<span class="ed-chip">${esc(nameOf(e.id))}<button type="button" data-act="rmExtra" data-i="${ei}" aria-label="Remove">✕</button></span>`).join('')}
        <select data-act="addExtra"><option value="">+ add background person</option>${CAST.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      </div>
      <div class="ed-sub col"><span>Objects &amp; scenery</span>
        ${(sc.props || []).map((p, pi) => `<div class="ed-prop" data-p="${pi}">
          ${p.object ? `<select data-k="object">${opt(OBJECT_IDS, p.object, prettyId)}</select>` : `<b>${esc(p.icon)}</b>`}
          <select data-k="at" title="Starts at">${opt(PROP_POS, p.at)}</select>
          <select data-k="to" title="Drives/moves to"><option value="">stays</option>${opt(PROP_POS, p.to || '')}</select>
          <input data-k="scale" type="number" min="0.5" max="2.2" step="0.1" value="${p.scale || 1}" title="Size">
          <button type="button" class="btn tiny danger" data-act="rmProp">✕</button></div>`).join('')}
        <select data-act="addProp"><option value="">+ add object</option>${[...new Set(OBJECTS.map((o) => o.cat))].map((c) => `<optgroup label="${c}">${OBJECTS.filter((o) => o.cat === c).map((o) => `<option value="${o.id}">${esc(o.name || prettyId(o.id))}</option>`).join('')}</optgroup>`).join('')}</select>
      </div>
      ${sc.cards?.length ? `<div class="ed-sub col"><span>Cards</span>${sc.cards.map((c, ci) => `<div class="ed-prop" data-c="${ci}"><select data-k="side">${opt(['left', 'right'], c.side)}</select><input data-k="title" value="${esc(c.title)}" placeholder="Title" maxlength="40"><input data-k="text" value="${esc(c.text || '')}" placeholder="Small text" maxlength="90"></div>`).join('')}</div>` : ''}
      <div class="ed-beats">
        ${sc.beats.map((b, bi) => `<div class="ed-beat" data-b="${bi}">
          <select data-k="character" title="Who">${opt(sc.cast, b.character, nameOf)}</select>
          <select data-k="action" title="Action">${opt(ACTION_NAMES, b.action)}</select>
          <select data-k="emotion" title="Emotion"><option value="">neutral</option>${opt(EMOTIONS, b.emotion)}</select>
          <input class="line" data-k="line" value="${esc(b.line)}" placeholder="(no dialogue)" maxlength="175">
          ${b.motion ? `<span class="ed-chip" title="Choreographed by the AI">motion · ${b.motion.keys.length} keys<button type="button" data-act="clearMotion" aria-label="Remove motion">✕</button></span>` : ''}
          <span class="ed-tools"><button type="button" class="btn tiny" data-act="beatUp" ${bi ? '' : 'disabled'}>↑</button><button type="button" class="btn tiny" data-act="beatDown" ${bi < sc.beats.length - 1 ? '' : 'disabled'}>↓</button><button type="button" class="btn tiny danger" data-act="beatDel" ${sc.beats.length > 1 ? '' : 'disabled'}>✕</button></span>
        </div>`).join('')}
        <button type="button" class="btn tiny" data-act="addBeat">+ Add line</button>
      </div>
      <div class="ed-ai"><input data-k="ai" placeholder="Ask the AI to change this scene… e.g. make it funnier, add a chase, move it to the village" maxlength="200"><button type="button" class="btn soft tiny" data-act="aiScene">✦ Rewrite</button></div>
    </section>`).join('')}
    <button type="button" class="btn soft" data-act="addScene">+ Add scene</button>
    <p class="muted" style="margin:10px 0 0;font-size:12.5px">Edits save automatically. Press Preview or Create video to see the changes.</p>`;
}

function applyField(t) {
  const s = state.script, k = t.dataset.k; if (!k) return;
  const secEl = t.closest('[data-s]'), sc = secEl ? s.scenes[+secEl.dataset.s] : null;
  const val = t.type === 'number' ? clamp(Number(t.value) || 1, 0.5, 2.2) : t.value;
  const bEl = t.closest('[data-b]'), pEl = t.closest('[data-p]'), cEl = t.closest('[data-c]');
  if (bEl) { const b = sc.beats[+bEl.dataset.b]; b[k] = k === 'line' ? val.slice(0, 175) : val; if (k === 'action' && b.line && !ACTION_INFO[val]?.loop && val !== 'talk') b._note = 1; }
  else if (pEl) { const p = sc.props[+pEl.dataset.p]; if (k === 'to' && !val) delete p.to; else p[k] = val; }
  else if (cEl) sc.cards[+cEl.dataset.c][k] = val;
  else if (sc) sc[k] = val;
  else s[k] = val;
}

function editorClick(e) {
  const btn = e.target.closest('[data-act]'); if (!btn || btn.tagName === 'SELECT') return;
  const s = state.script, secEl = btn.closest('[data-s]'), si = secEl ? +secEl.dataset.s : -1, sc = s.scenes[si];
  const bi = +(btn.closest('[data-b]')?.dataset.b ?? -1), pi = +(btn.closest('[data-p]')?.dataset.p ?? -1), act = btn.dataset.act;
  const swap = (arr, i, j) => { if (j >= 0 && j < arr.length) [arr[i], arr[j]] = [arr[j], arr[i]]; };
  if (act === 'playScene') { if (state.busy) return; return void produce({ record: false, override: { ...s, scenes: [sc] } }); }
  if (act === 'sceneUp') swap(s.scenes, si, si - 1);
  else if (act === 'sceneDown') swap(s.scenes, si, si + 1);
  else if (act === 'sceneDup') s.scenes.splice(si + 1, 0, JSON.parse(JSON.stringify(sc)));
  else if (act === 'sceneDel') s.scenes.splice(si, 1);
  else if (act === 'beatUp') swap(sc.beats, bi, bi - 1);
  else if (act === 'beatDown') swap(sc.beats, bi, bi + 1);
  else if (act === 'beatDel') sc.beats.splice(bi, 1);
  else if (act === 'clearMotion') sc.beats[bi].motion = null;
  else if (act === 'addBeat') sc.beats.push({ character: sc.beats.at(-1)?.character || sc.cast[0], action: 'talk', line: '', move: null, target: '', camera: '', duration: 1.6, reaction: null, emotion: '', fx: null, card: false });
  else if (act === 'rmProp') sc.props.splice(pi, 1);
  else if (act === 'rmChar') { sc.cast = sc.cast.filter((c) => c !== btn.dataset.id); sc.beats.forEach((b) => { if (b.character === btn.dataset.id) b.character = sc.cast[0]; if (b.target === btn.dataset.id) b.target = ''; }); }
  else if (act === 'rmExtra') sc.extras.splice(+btn.dataset.i, 1);
  else if (act === 'addScene') { const c0 = s.cast[0]; s.scenes.push({ background: 'studio', camera: 'medium', layout: 'scene', caption: '', props: [], cast: [c0], extras: [], cards: [], beats: [{ character: c0, action: 'talk', line: 'New scene. Write what I say here!', move: null, target: '', camera: '', duration: 1.6, reaction: null, emotion: '', fx: null, card: false }] }); }
  else if (act === 'aiScene') { const inp = $('[data-k=ai]', secEl); return void aiRewriteScene(si, inp.value.trim(), btn); }
  else return;
  commitEdit();
}

function editorChange(e) {
  const t = e.target; if (!state.script) return;
  const secEl = t.closest('[data-s]'), sc = secEl ? state.script.scenes[+secEl.dataset.s] : null;
  if (t.tagName === 'SELECT' && t.dataset.act) {
    if (!t.value) return;
    if (t.dataset.act === 'addChar') { if (!state.script.cast.includes(t.value) && state.script.cast.length >= MAX_CAST) return toast(`Up to ${MAX_CAST} characters per video.`); if (!state.script.cast.includes(t.value)) state.script.cast.push(t.value); sc.cast.push(t.value); if (sc.cast.length > MAX_SCENE_CAST) sc.cast.length = MAX_SCENE_CAST; }
    if (t.dataset.act === 'addExtra') { if (sc.extras.length >= 14) return toast('Up to 14 background people per scene.'); sc.extras.push({ id: t.value, action: 'idle' }); }
    if (t.dataset.act === 'addProp') { if (sc.props.length >= 6) return toast('Up to 6 objects per scene.'); sc.props.push({ object: t.value, at: sc.props.length % 2 ? 'far_right' : 'far_left', scale: 1 }); }
    return commitEdit();
  }
  if (t.tagName !== 'SELECT' && t.type !== 'number') return;
  applyField(t); commitEdit();
}

async function aiRewriteScene(si, instruction, btn) {
  if (!instruction) return toast('Tell the AI what to change in this scene first.', 'error');
  if (!hasGroqAccess()) return toast('Add your Groq key in Settings to use AI edits.', 'error');
  if (state.busy) return;
  const s = state.script, ids = state.images.map((i) => i.id);
  btn.disabled = true; btn.textContent = '…';
  try {
    const images = state.images.map((i) => ({ id: i.id, label: i.label.trim() || i.id }));
    const text = await groqChat([
      { role: 'system', content: buildSystemPrompt(s.cast, state.genre, 'short', images, state.voiceEnergy) + '\n\nEDIT MODE: you receive an existing script that contains ONE scene. Apply the user\'s instruction to that scene and return the whole JSON again in the same shape with exactly ONE scene. Keep everything the user did not ask to change. This overrides the scene-count rule above.' },
      { role: 'user', content: `Instruction: ${instruction}\n\nSCRIPT:\n${JSON.stringify({ title: s.title, cast: s.cast, scenes: [s.scenes[si]] })}` },
    ]);
    const re = normalizeScript(parseJsonLoose(text), s.cast, $('#idea').value, ids);
    s.scenes.splice(si, 1, re.scenes[0]);
    re.cast.forEach((id) => { if (!s.cast.includes(id) && s.cast.length < MAX_CAST) s.cast.push(id); });
    commitEdit(); toast('Scene updated.', 'ok', 2200);
  } catch (e) { toast(e.message || 'The AI edit failed.', 'error', 6000); }
  finally { btn.disabled = false; btn.textContent = '✦ Rewrite'; }
}

/* ---------------------------------------------------------------------
   Series: write the next part, video after video
   --------------------------------------------------------------------- */
function seriesParts() {
  if (!state.seriesId) return [];
  return state.projects.filter((p) => p.seriesId === state.seriesId).sort((a, b) => (a.part || 1) - (b.part || 1));
}
function buildRecap(parts) {
  return parts.map((p, i) => {
    const sc = p.script; if (!sc) return `PART ${p.part || i + 1}: ${p.title || ''}`;
    let out = `PART ${p.part || i + 1}: "${sc.title}" — ${sc.logline}`;
    if (i >= parts.length - 2) {
      const lines = sc.scenes.map((x) => x.beats.filter((b) => b.line).slice(0, 4).map((b) => `${nameOf(b.character)}: ${b.line}`).join(' | ')).filter(Boolean).join('\n  ');
      out += '\n  ' + lines.slice(0, 1400);
    }
    return out;
  }).join('\n');
}
function renderSeries() {
  const box = $('#seriesPanel'); if (!box) return;
  box.hidden = !state.script;
  if (!state.script) return;
  const parts = seriesParts(), part = state.part || 1;
  $('#seriesInfo').textContent = parts.length > 1 ? `Part ${part} of ${parts.length}` : 'Part 1';
  $('#seriesParts').innerHTML = parts.length > 1 ? parts.map((p) => `<button type="button" class="series-part ${p.id === state.projectId ? 'on' : ''}" data-id="${esc(p.id)}"><b>Part ${p.part || 1}</b><span>${esc(p.title || '')}</span>${p.videoUrl ? '<i>video</i>' : ''}</button>`).join('') : '';
}
async function writeNextPart() {
  if (state.busy || !state.script) return false;
  if (!hasGroqAccess()) { toast('Add your Groq key in Settings. Writing new parts needs the AI.', 'error', 6000); return false; }
  const direction = $('#nextIdea').value.trim(), finale = $('#nextFinale').checked;
  setBusy(true); setStatus('Writing the next part…');
  try {
    let sid = state.seriesId;
    if (!sid && state.projectId) { sid = state.projectId; await backend.updateProject(sid, { seriesId: sid, part: 1 }); state.seriesId = sid; state.part = 1; }
    const prev = state.script;
    let parts = seriesParts(); if (!parts.length) parts = [{ part: state.part || 1, title: prev.title, script: prev }];
    parts = parts.map((p) => (p.id === state.projectId ? { ...p, script: prev } : p));
    const n = Math.max(...parts.map((p) => p.part || 1)) + 1;
    const images = state.images.map((i) => ({ id: i.id, label: i.label.trim() || i.id })), ids = images.map((i) => i.id);
    const continuity = `\n\nSERIES MODE: this is PART ${n} of an ongoing serialized cartoon. Continue the story from where the last part ended and never repeat earlier events. Keep the same main characters (${prev.cast.join(', ')}), the same world, tone and humour. New characters and objects are welcome when the story needs them. Start with one very short callback to the last part, move the plot forward, and ${finale ? 'give the whole story a satisfying, emotional ending (this is the FINALE)' : 'end on a hook that makes viewers want the next part'}. Give this part its own fresh title.\nSTORY SO FAR:\n${buildRecap(parts)}`;
    const text = await groqChat([
      { role: 'system', content: buildSystemPrompt(prev.cast, state.genre, state.length, images, state.voiceEnergy) + continuity },
      { role: 'user', content: direction ? `What happens in part ${n}: ${direction}` : `Write part ${n}. Continue the story naturally.` },
    ]);
    const script = applyForcedStyle(normalizeScript(parseJsonLoose(text), prev.cast, $('#idea').value, ids));
    if (!STYLE_NAMES.includes(state.look) && !script.style) script.style = prev.style;
    state.script = script; state.part = n; state.projectId = null; state.scriptKey = scriptKeyNow();
    clearVideo(); renderVoices(); renderOutput(); stage.setCast(castFor(script));
    state.projectId = await backend.createProject({
      idea: $('#idea').value.trim(), genre: state.genre, length: state.length, cast: script.cast, pinned: state.cast.slice(),
      seriesId: sid, part: n, direction, title: script.title, logline: script.logline, script,
      images: state.images.filter((i) => i.url).map((i) => ({ id: i.id, label: i.label, url: i.url })), voices: { ...state.voices }, music: state.music,
    });
    $('#nextIdea').value = ''; $('#nextFinale').checked = false;
    toast(`Part ${n} is written.`, 'ok', 3000);
    return true;
  } catch (e) { console.error(e); toast(e.message || 'Could not write the next part.', 'error', 7000); return false; }
  finally { setStatus(''); setBusy(false); renderSeries(); }
}
function initEditorAndSeries() {
  const ed = $('#paneEdit');
  ed.addEventListener('click', editorClick); ed.addEventListener('change', editorChange);
  ed.addEventListener('input', (e) => { const t = e.target; if ((t.tagName === 'INPUT' && t.type !== 'number' || t.tagName === 'TEXTAREA') && t.dataset.k && t.dataset.k !== 'ai' && state.script) { applyField(t); scheduleSave(); } });
  $('#btnNextPart').addEventListener('click', () => writeNextPart());
  $('#btnNextVideo').addEventListener('click', async () => { if (await writeNextPart()) await handleCreate(); });
  $('#seriesParts').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (!b || b.dataset.id === state.projectId) return; const p = state.projects.find((x) => x.id === b.dataset.id); if (p) openProject(p); });
}


/* ---------------------------------------------------------------------
   Reference video: the user's own clip becomes the template
   --------------------------------------------------------------------- */
const VISION_MODELS = ['meta-llama/llama-4-scout-17b-16e-instruct', 'meta-llama/llama-4-maverick-17b-128e-instruct'];
async function groqTranscribe(wav) {
  const fd = new FormData(); fd.append('file', wav, 'audio.wav'); fd.append('model', 'whisper-large-v3-turbo'); fd.append('response_format', 'verbose_json');
  const h = groqHeaders(); delete h['Content-Type'];
  const res = await fetch(`${groqBase()}/audio/transcriptions`, { method: 'POST', headers: h, body: fd });
  if (!res.ok) throw new Error(await groqError(res, 'Could not transcribe the reference'));
  return res.json();
}
async function describeScenes(scenes) {
  for (let i = 0; i < scenes.length; i += 4) {
    const batch = scenes.slice(i, i + 4);
    const content = [{ type: 'text', text: `These ${batch.length} images are keyframes from consecutive scenes of a video. For each image, in order, write at most 20 words: the setting, who is shown (age, clothes, kind of character), what they are doing and the mood. Reply as JSON: {"d":["...","..."]} with exactly ${batch.length} strings.` },
      ...batch.map((s) => ({ type: 'image_url', image_url: { url: s.frame } }))];
    let ok = false;
    for (const model of VISION_MODELS) {
      try {
        const res = await fetch(`${groqBase()}/chat/completions`, { method: 'POST', headers: groqHeaders(), body: JSON.stringify({ model, temperature: 0.2, max_tokens: 700, response_format: { type: 'json_object' }, messages: [{ role: 'user', content }] }) });
        if (!res.ok) continue;
        const data = parseJsonLoose((await res.json()).choices?.[0]?.message?.content || '');
        (data?.d || []).forEach((d, k) => { if (batch[k]) batch[k].desc = String(d).slice(0, 160); }); ok = true; break;
      } catch { /* try next model */ }
    }
    if (!ok) return false;
  }
  return true;
}
function renderRef() {
  const r = state.ref;
  $('#refInfo').hidden = !r; $('#refPick').hidden = !!r; $('#brSheet').hidden = !r;
  if (!r) return;
  $('#refStrip').innerHTML = r.scenes.map((s, i) => `<figure title="${esc(s.desc || '')}"><img src="${s.thumb}" alt="Scene ${i + 1}"><figcaption>${i + 1} · ${s.start}s</figcaption></figure>`).join('');
  $('#refSummary').textContent = `${esc0(r.name)} · ${r.duration}s · ${r.scenes.length} scenes${r.words ? ` · ${r.words} words heard` : ''}${r.note ? ` · ${r.note}` : ''}`;
  $$('#refGroup .segmented button').forEach((b) => b.classList.toggle('on', b.dataset.value === state.refMode));
}
const esc0 = (t) => String(t).replace(/[<>&]/g, '');
async function handleRefFile(file) {
  if (!file) return;
  if (!/^video\//.test(file.type) && !/\.(mp4|mov|webm|m4v)$/i.test(file.name)) return toast('Choose a video file (MP4, MOV or WebM).', 'error');
  const hint = $('#refHint'), setHint = (t) => { hint.textContent = t; };
  $('#refPick').style.pointerEvents = 'none';
  try {
    setHint('Reading scenes…');
    const r = await extractScenes(file, (f) => setHint(`Reading scenes… ${Math.round(f * 100)}%`));
    const notes = [];
    if (hasGroqAccess()) {
      setHint('Listening to the speech…');
      const wav = await audioToWav16k(file);
      if (wav) {
        try {
          const t = await groqTranscribe(wav);
          (t.segments || []).forEach((sg) => { const m = (sg.start + sg.end) / 2, sc = r.scenes.find((s) => m >= s.start && m < s.end) || r.scenes.at(-1); sc.speech = `${sc.speech} ${String(sg.text).trim()}`.trim(); });
          r.words = String(t.text || '').trim().split(/\s+/).filter(Boolean).length;
          if (!r.words) notes.push('no speech found');
        } catch (e) { notes.push('speech not read'); console.warn(e); }
      } else notes.push('audio not readable here');
      setHint('Looking at the scenes…');
      if (!(await describeScenes(r.scenes))) notes.push('visuals not described');
    } else notes.push('add a Groq key to also read speech and visuals');
    state.ref = { name: file.name, duration: r.duration, aspect: r.aspect, scenes: r.scenes, words: r.words || 0, note: notes.join(', ') };
    renderRef(); setHint('');
    toast(`Reference ready: ${r.scenes.length} scenes.`, 'ok', 3000);
  } catch (e) { console.error(e); toast(e.message || 'Could not read that video.', 'error', 7000); setHint(''); }
  finally { $('#refPick').style.pointerEvents = ''; $('#refInput').value = ''; }
}
function initRef() {
  $('#refInput').addEventListener('change', (e) => handleRefFile(e.target.files[0]));
  $('#refClear').addEventListener('click', () => { state.ref = null; renderRef(); });
  $('#refGroup .segmented').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; state.refMode = b.dataset.value; renderRef(); });
}


/* ---------------------------------------------------------------------
   Bridge: send the job to Claude / ChatGPT, bring the answer back
   --------------------------------------------------------------------- */
// Ingredients mixed into every brief, so two people with the same idea do not get the same video.
const MIX = {
  opening: ['mid-disaster, someone already running', 'a close-up of an object that should not exist', 'a character shouting a rule at the whole town', 'the ending first, then "transition":"rewind"', 'a calm everyday moment broken in the first second'],
  twist: ['the villain was following the rule to protect someone', 'the narrator caused the whole problem', 'the rule was a misunderstanding that began with one small object', 'the smallest side character was in charge all along', 'winning turns out to be the worst punishment', 'the planted prop solves everything, then creates a new problem'],
  runner: ['a side character who keeps eating at the worst moment', 'someone who is always asleep until the very end', 'an object that keeps coming back', 'a person who repeats one short phrase', 'someone who copies everything the hero does'],
  place: ['market', 'farm', 'city', 'forest', 'mountains', 'jungle', 'desert', 'snow', 'palace', 'classroom', 'kitchen', 'dancestage'],
};
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

function externalPrompt() {
  const idea = $('#idea').value.trim() || '(nothing typed: invent a fun, original story)';
  const touch = ($('#brTouch')?.value || '').trim().slice(0, 200);
  const images = state.images.map((i) => ({ id: i.id, label: i.label.trim() || i.id }));
  const ref = state.ref ? { ...state.ref, mode: state.refMode } : null;
  const sys = buildSystemPrompt(state.cast, state.genre, state.length, images, state.voiceEnergy, ref, { custom: true }) + (TALK_NOTE[talkMode()] || '');
  const explain = state.genre === 'explainer' || state.genre === 'promo';
  const recipe = explain || ref ? '' : `
STORY RECIPE (the user gives only a small idea; you turn it into a full story like this):
1. Turn the idea into ONE impossible but simple rule ("In this town, ..."). Say it in the first line, at most 10 words, while we SEE it happen.
2. A narrator who is in the story tells it in the first person ("vo": true). Other characters only shout 1-6 words.
3. Escalate three times, each attempt bigger and sillier. Then everyone gets involved and it fails.
4. Plant one prop or detail in scene 1 that solves the ending. The last line must lead back into the first line so a replay feels natural.
5. 28 to 40 beats. Every line is 4-14 plain spoken words. No morals.

ACTING AND PROPS (this is what stops it looking stiff):
- EVERY beat has a visible action and an "emotion". Never two "talk" or "idle" beats in a row. Use at least 12 different actions.
- Put props in hands with the beat field "prop", then use them: "show", "eat" (also drinking), "give" (needs "target"), "throw". "prop":"none" empties the hand. At least one prop in every scene.
- After each surprise, give the next beat to a different character reacting ("surprised", "facepalm", "laugh", "scared", "cry") with "camera":"close".
- "walk", "run", "sneak", "dribble", "sprint" and "bounce" need "move". "fall" and "knockout" only as that character's last beat in the scene.
- At most 5 named characters on screen in one scene; extras make the crowd.

FRESHNESS (use these unless they clash with the idea):
- Open with: ${pickOne(MIX.opening)}.
- Twist: ${pickOne(MIX.twist)}.
- Running joke: ${pickOne(MIX.runner)}.
- One of the places: ${pickOne(MIX.place)}.
${touch ? `- Personal touch from the user, make it matter in the story: ${touch}\n` : ''}`;
  const craft = `YOU ARE THE SCREENWRITER AND DIRECTOR. Toonforge is only the animator: it plays exactly what you write, so the quality is up to you.
- Specific, funny, human dialogue. Characters have different attitudes. Never explain the joke.
- Cast with purpose from the catalogue, and give each person a clear want.
- Use ids from the lists below for cast, backgrounds, actions, held items and objects. When something is missing, BUILD it with "models" or "actions" (see BUILD YOUR OWN). Any other unknown id is thrown away.
- Put the whole script in ONE code block so the user can copy it with one tap. No text before or after it.
${recipe}
`;
  return `${craft}${sys}

---
THE USER'S IDEA:
${idea}

${ref ? 'A storyboard image is attached: every numbered panel is a keyframe of the reference video, in order (left to right, top to bottom), with its timing and speech under it. Study it: the layout, the people, the colours, the place. Recreate each scene, use custom "art" and "sprites" wherever that makes it look closer to the picture, and invent custom "characters" that look like the people shown.\n\n' : ''}HOW TO ANSWER: reply with ONE JSON object in exactly the format above, inside a single \`\`\`json code block, and nothing else (no explanation). If you can create files, save it as toonforge-script.json instead. The JSON must be valid: no comments, no trailing commas, SVG as a single-line string with single quotes inside.`;
}
async function makeStoryboard() {
  const r = state.ref; if (!r) return null;
  const n = r.scenes.length, cols = n <= 4 ? n : n <= 6 ? 3 : 4, rows = Math.ceil(n / cols), cw = 400, ch = Math.round(cw / (r.aspect || 16 / 9)), lab = 62, pad = 10;
  const c = document.createElement('canvas'); c.width = cols * (cw + pad) + pad; c.height = rows * (ch + lab + pad) + pad;
  const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'top';
  const wrap = (t, x, y, w, lines) => { const words = String(t).split(/\s+/); let line = '', yy = y, k = 0; for (const wd of words) { const test = line ? `${line} ${wd}` : wd; if (g.measureText(test).width > w && line) { g.fillText(line, x, yy); yy += 14; line = wd; if (++k >= lines) return; } else line = test; } if (line && k < lines) g.fillText(line, x, yy); };
  for (let i = 0; i < n; i++) {
    const s = r.scenes[i], x = pad + (i % cols) * (cw + pad), y = pad + Math.floor(i / cols) * (ch + lab + pad);
    try { g.drawImage(await loadImg(s.frame), x, y, cw, ch); } catch { /* skip */ }
    g.fillStyle = '#111'; g.fillRect(x, y, 78, 22); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.fillText(`SCENE ${i + 1}`, x + 8, y + 4);
    g.fillStyle = '#111'; g.font = 'bold 12px sans-serif'; g.fillText(`${s.start}s - ${s.end}s`, x + 2, y + ch + 4);
    g.font = '12px sans-serif'; g.fillStyle = '#333'; wrap(s.speech ? `"${s.speech}"` : s.desc || '', x + 2, y + ch + 20, cw - 4, 3);
  }
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.88));
}
const saveBlob = (blob, name) => downloadBlob(name, blob);
function extractJson(text) {
  const t = String(text || ''), blocks = [...t.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1]);
  for (const c of [...blocks, t]) {
    const x = c.trim(); try { return JSON.parse(x); } catch { /* next */ }
    const m = x.match(/\{[\s\S]*\}/); if (m) { try { return JSON.parse(m[0]); } catch { /* next */ } }
  }
  return null;
}
async function adoptScript(script, idea) {
  registerModels(script.models); state.script = script; state.scriptKey = scriptKeyNow(); state.projectId = null; state.seriesId = null; state.part = 1;
  renderVoices(); renderOutput(); stage?.setCast?.(castFor(script));
  try {
    state.projectId = await backend.createProject({
      idea, genre: state.genre, length: state.length, cast: script.cast, pinned: state.cast.slice(),
      title: script.title, logline: script.logline, script,
      images: state.images.filter((i) => i.url).map((i) => ({ id: i.id, label: i.label, url: i.url })),
      voices: { ...state.voices }, music: state.music,
    });
  } catch (e) { console.error(e); toast(`Script loaded but could not be saved: ${e.message}`, 'error', 7000); }
}
async function useExternalAnswer(text) {
  const raw = extractJson(text);
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.scenes)) return toast('I could not find a Toonforge script in that. Paste the whole reply, including the { } JSON.', 'error', 7000);
  try {
    const ids = state.images.map((i) => i.id);
    if (!$('#idea').value.trim()) { $('#idea').value = String(raw.logline || raw.title || 'My cartoon').slice(0, 16000); updateCount(); }
    const idea = $('#idea').value.trim();
    const script = applyForcedStyle(normalizeScript(raw, state.cast, idea, ids));
    if (state.ref?.scenes?.length === script.scenes.length) script.scenes.forEach((sc, i) => { sc.targetDur = +(state.ref.scenes[i].end - state.ref.scenes[i].start).toFixed(1); });
    await adoptScript(script, idea);
    const art = script.scenes.filter((x) => x.art).length, ch = script.characters.length;
    toast(`Script loaded: ${script.scenes.length} scenes${ch ? `, ${ch} custom character${ch > 1 ? 's' : ''}` : ''}${art ? `, ${art} drawn backdrop${art > 1 ? 's' : ''}` : ''}. Now tap Create video.`, 'ok', 5000);
    $('#brPaste').value = '';
  } catch (e) { console.error(e); toast(e.message || 'That script could not be used.', 'error', 7000); }
}
function initBridge() {
  const copy = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } };
  $('#brCopy').addEventListener('click', async () => { toast((await copy(externalPrompt())) ? 'Prompt copied. Paste it into Claude or ChatGPT.' : 'Could not copy. Use "Download prompt" instead.', 'ok', 4000); });
  $('#brTxt').addEventListener('click', () => saveBlob(new Blob([externalPrompt()], { type: 'text/plain' }), 'toonforge-prompt.txt'));
  $('#brSheet').addEventListener('click', async () => { const b = await makeStoryboard(); if (b) saveBlob(b, 'toonforge-storyboard.jpg'); });
  $('#brFile').addEventListener('change', async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) $('#brPaste').value = await f.text(); });
  $('#brUse').addEventListener('click', () => useExternalAnswer($('#brPaste').value));
}
/* ---------- Settings ---------- */
function readSettingsForm() {
  return {
    groqKey: $('#setGroqKey').value.trim(),
    groqBase: $('#setGroqBase').value.trim().replace(/\/+$/, ''),
    chatModel: $('#setChatModel').value.trim() || CONFIG.groq.chatModel,
    ttsProvider: $('#setTtsProvider').value, ttsFallback: $('#setTtsFallback').checked, ttsDailyLimit: Math.max(1, Number($('#setTtsLimit').value) || 100),
    ttsModel: $('#setTtsModel').value.trim() || CONFIG.groq.ttsModel,
    elevenKey: $('#setElevenKey').value.trim(),
    cloudName: $('#setCloudName').value.trim(),
    uploadPreset: $('#setUploadPreset').value.trim(),
  };
}
function fillSettings() {
  const s = state.settings;
  $('#setGroqKey').value = s.groqKey; $('#setGroqBase').value = s.groqBase || '';
  $('#setChatModel').value = s.chatModel;
  $('#setTtsProvider').value = s.ttsProvider; $('#setTtsModel').value = s.ttsModel; $('#setTtsFallback').checked = s.ttsFallback !== false; $('#setTtsLimit').value = s.ttsDailyLimit || 100; $('#ttsUsed').textContent = String(quotaUsed());
  $('#setCloudName').value = s.cloudName; $('#setUploadPreset').value = s.uploadPreset; $('#setElevenKey').value = s.elevenKey || '';
}
// Runs `fn` with the (unsaved) values currently typed into the form.
async function withFormSettings(fn) {
  const prev = state.settings;
  state.settings = { ...prev, ...readSettingsForm() };
  try { return await fn(); } finally { state.settings = prev; }
}
// The key fields exist only for the owner account (saved by the one-time owner setup).
function showKeys(open) { $$('[data-key]').forEach((el) => { el.style.display = open ? '' : 'none'; }); }
let wasAdmin = false;
const pay = createPay({ backend, toast: say, esc, ownerSettings: () => state.settings, adoptSettings: (s) => { state.settings = { ...state.settings, ...s }; saveSettings(state.settings); fillSettings(); }, onAdmin: (on) => { showKeys(on); document.body.classList.toggle('simple', isSimple()); if (on !== wasAdmin) { wasAdmin = on; route(); } } });
// "simple" = a signed-in user who is not the owner
const isSimple = () => backend.mode === 'firebase' && !!state.user && !pay.isAdmin();
const cfg = () => (pay.isAdmin() ? state.settings : { ...state.settings, ...pay.shared() });
function initSettings() {
  pay.init();
  $('#btnClearVoices')?.addEventListener('click', async () => { await cacheClear(); toast('Saved voices cleared.', 'ok', 2500); });
  $('#settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.settings = readSettingsForm();
    saveSettings(state.settings);
    pay.shareKeys(state.settings, false);
    toast('Settings saved.', 'ok', 2500);
  });
  $('#btnTestGroq').addEventListener('click', () => withFormSettings(async () => {
    if (!hasGroqAccess()) return toast('Paste your Groq key (or a proxy URL) first.', 'error');
    try {
      let r;
      try { r = await fetch(`${groqBase()}/models`, { headers: groqHeaders() }); } catch { throw new Error(networkMessage()); }
      if (!r.ok) throw new Error(await groqError(r, 'Key check failed'));
      toast('Groq connection works.', 'ok');
    } catch (e) { toast(e.message, 'error', 7000); }
  }));
  $('#btnTestVoice').addEventListener('click', () => withFormSettings(async () => {
    const out = $('#voiceTestResult');
    out.className = 'hint'; out.textContent = 'Testing…';
    try {
      if (!hasGroqAccess()) throw new Error('Add your Groq key (or a proxy URL) first.');
      if (state.settings.ttsProvider !== 'groq') throw new Error('Voices are set to browser mode. Switch to Groq text-to-speech to test the recordable voice.');
      audio.ensure();
      const buf = await groqTTS('Hello! This is a voice test from Toonforge.', castById('tom'));
      audio.play(buf);
      out.className = 'hint ok';
      out.textContent = `Voice works (${buf.duration.toFixed(1)} s of audio). You should have just heard it, and videos will include voices.`;
    } catch (e) {
      out.className = 'hint bad';
      out.innerHTML = linkify(esc(e.message));
    }
  }));
}

/* ---------- Boot ---------- */
async function boot() {
  initAuthUI(); initComposer(); initEditorAndSeries(); initRef(); initBridge(); initLibrary(); initSettings(); initSamples(); initChat();
  updateCount();
  try {
    await Promise.race([
      Promise.all([document.fonts.load('800 40px "Bricolage Grotesque"'), document.fonts.load('600 30px "DM Sans"')]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch { /* fonts are optional */ }
  try {
    let cast3d = null;
    try {
      const THREE = await Promise.race([loadThree(), new Promise((r) => setTimeout(() => r(null), 30000))]);
      if (THREE) cast3d = new Cast3D(THREE, 1280, 720);
    } catch (e) { console.error('[toonforge] 3D unavailable', e); cast3d = null; }
    if (!cast3d) throw new Error('The 3D characters could not load. Check your internet, then reload.');
    stage = new Stage($('#stage'), { getLevel: () => audio.level(), sfx: (k) => audio.sfx?.play(k), cast3d });
    stage.setCast(castFor(null));
    stage.setActive(true);
    stageReady = true;
    applyFormat();
    hideStageLoading();
    renderOutput();
  } catch (e) {
    console.error(e);
    setStageLoading(`<b>Could not start the stage.</b><br>${esc(e.message)}`, true);
  }
  await backend.init(onAuthChange);
  if (!location.hash) location.hash = '#/chat';
  route();
}
boot();
