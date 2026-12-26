Toonforge 2D
1. Put your Firebase + Cloudinary values in the CONFIG block at the top of app.js (or leave them to try local demo mode).
2. Serve this folder over http (e.g. `npx serve`, or VS Code Live Server). Do not open index.html from disk.
3. In the app, open Settings, paste your Groq key and press "Test voice".
No .glb files are needed any more. Files: index.html style.css app.js rig.js icons.js board.js stage.js fx.js music.js cards.js (worker.js is the optional Groq proxy).


--- v3: CAST OF 70 + 90 OBJECTS, 3D PUPPETS ---
* Characters are now Dead Metro-style procedural 3D puppets (puppet3d.js, cast3d.js, cast.js). three.js loads from
  jsDelivr via the importmap in index.html; if it (or WebGL) is unavailable the stage falls back to flat 2D characters.
* The AI is the casting director: it sees the whole catalogue (cast.js: police, students, teachers, villagers, doctors,
  kings, animals...) and the object catalogue (objects.js: cars, police cars, houses, schools, trees...), picks who each
  scene needs, adds background extras, and can make vehicles drive across (props: {"object":"police_car","at":"off_left","to":"center"}).
* The Cast picker is optional: pin up to 6 favourites; the AI adds everyone else the story needs.
* Add a character: one C(...) line in cast.js. Add an object: a draw function + entry in objects.js.

--- v4: SMOOTHER MOTION, DEPTH, EDITOR, SERIES ---
* Motion: every joint is damped towards its target pose each frame (puppet3d.js smooth()), so actions blend instead of
  snapping; walks start and stop with easing.
* Depth: characters, crowds and objects sit at different depths (scale, height and parallax follow), and the camera
  gently orbits so the scene reads as 3D. Characters turn with the camera.
* Editor (Edit tab under the stage): change title, music, place, camera, layout, caption, characters, crowd, objects,
  cards and every line (speaker, action, emotion, dialogue); reorder/duplicate/delete scenes and lines; preview one
  scene; ask the AI to rewrite a scene. Edits autosave to the project.
* Series ("Make it a series"): Write next part / Write & create video. Each part is saved as its own project in the
  library (Part n), and the AI gets the story so far so the plot and cast carry on. "Make it the finale" ends the story.

--- v5: REFERENCE VIDEO ---
* Studio > "Reference video": choose your own clip. ref.js reads scene cuts and a keyframe per scene in the browser;
  with a Groq key it also transcribes the speech (Whisper) and describes each scene (a Llama vision model).
* "Same story, my cast" recreates the story in your own words; "Same structure, new story" keeps the shots and pacing
  but uses your idea. The script gets exactly one scene per reference scene, and each scene is held to the
  reference scene's length (targetDur).

--- v6: AI-BUILT AVATARS + CUSTOM ART (in progress) ---
* The AI can invent characters: top-level "characters" in the script (look recipe: skin, hair, hat, outfit, colours, build,
  face, extras). custom.js validates and registers them (3D puppet + 2D fallback); they are saved with the project.
* Scenes accept "art" (full-frame SVG backdrop) and "sprites" (SVG objects with motion), sanitised in custom.js.

--- v7: STYLES, AI CHOREOGRAPHY, CLAUDE/CHATGPT BRIDGE (complete) ---
* Art styles (styles.js): puppet, stickman, comic, sketch, noir, pixel, neon, retro, dream, storybook. The AI picks a
  style for the video and can switch per scene; the "Art style" menu in the Studio forces one. Editable in the Edit tab.
* Choreography (choreo.js): beats may carry "motion" keyframes (named poses or joint angles, easing, holds, loops). The
  engine blends them over the base action; everything is clamped. ~30 named poses.
* Custom characters, custom SVG backdrops ("art") and moving SVG "sprites" (custom.js, sanitised).
* Bridge: Studio > "Use Claude or ChatGPT instead": copy/download the full prompt, download the storyboard picture (with a
  reference video), paste the answer (or choose the file) and press "Use this script".

v8 - Cartoon look + expressiveness
  * 3D puppets are now cel-shaded: rounded (not boxy) bodies, flat 3-band toon shading, thick black outlines
    (inverted-hull), bigger chibi heads and large glossy eyes with two highlights.
  * Faces: 6 mouth shapes (A E O U M F) timed over each spoken line, teeth + tongue, stronger angry/sad/wide
    eyes and brows, pupils that follow the person speaking.
  * Motion: automatic squash & stretch (stretch while rising/falling, springy squash on landing) and a small
    overshoot "pop" whenever a character changes action.
  * Characters no longer walk through each other: the one who is moving steps into a nearer/farther depth lane
    while passing and returns afterwards; idle characters turn to face whoever is talking.
  * NOTE: tested with a software stand-in for three.js (real WebGL toon/outline materials are not tested here).
    If outlines look too thick/thin, change the widths in puppet3d.js (add(..., ow = 0.011) and inked()).

v9 - Post-for formats, end screen, shareable MP4
  * "Post it on" picker: YouTube 16:9 (1280x720), YouTube Shorts / TikTok / Reels / WhatsApp status 9:16 (720x1280),
    Facebook feed 4:5 (720x900). Each sets frame size, floor height, character size and a bottom "safe area" so
    captions stay clear of the app's own buttons.
  * Optional end screen (tick box + channel name): an avatar, name and a Subscribe (YouTube) / Follow (TikTok,
    Instagram, Facebook) button; a cursor taps it, it flips to Subscribed/Following, bell rings, hearts/thumbs burst.
  * Why shared videos only played ~4 seconds: Chrome's MediaRecorder MP4 is "fragmented" (no duration). Every video is
    now re-wrapped into a normal MP4 (faststart, AAC audio) with ffmpeg.wasm. This needs internet once to load
    ffmpeg; if it can't load you get a warning and the raw file. A Share... button opens the phone share sheet.
  * Presenter/board (explainer) layouts were laid out for 16:9; check them in 9:16 before relying on them.

v9.1 - the "only 4 seconds on WhatsApp" fix no longer depends on the internet
  * mp4fix.js rebuilds Chrome's fragmented MediaRecorder MP4 into a normal MP4 (moov + sample tables) in pure JS,
    instantly, offline, without re-encoding. Tested against ffmpeg-made fragmented files (frame/audio data identical,
    full duration, decodes cleanly). ffmpeg.wasm is now only the fallback for WebM recordings (Firefox/older browsers).
  * If something still fails, the toast now shows the real reason.

v10 - livelier, funnier avatars + director
  * Independent body motion: head, neck, chest, hips, shoulders, elbows, wrists and feet each move on their own rhythm
    (breathing, weight shift, torso twist, head tilts/nods, talking gestures per arm, wrist flicks, foot taps), with
    anticipation (small wind-up) and overshoot when an action changes, and head/hands that lag the body (follow-through).
  * Cuter proportions: bigger head, shorter legs, bigger hands, rosy cheeks.
  * Auto-director: first beat establishes, then hard cuts to close-ups on shouts/questions/reactions, "talk" shots
    for dialogue, "punch" = crash zoom + shake. The AI can request camera "talk"/"punch".
  * 25 synthesised comedy sounds (boing, bonk, vine boom, record scratch, wah-wah, buzzer, crickets, drum roll,
    ka-ching, level-up, heartbeat, bruh...). The AI picks them per beat ("sfx"); punchline sounds play after the line.
    Jumps, hits, punches and falls get automatic sounds.
  * Prompt: skit structure (hook in 2s, escalate, twist, punchline), short lines, something visible every beat.
  * Characters are larger in frame (wide shot scale up ~35%).

v11
- Idea box now takes long stories (about 2,500 words). Very long ideas are condensed by the AI first so nothing is cut off.
- Downloadable prompt rewritten: a ready-to-paste video prompt with global style, a character sheet (skin, hair, clothes, colours), then shot-by-shot camera, action, lines and sound. Matches the chosen format (16:9, 9:16, 4:5). No internal ids.
- Characters standing and talking to each other no longer shuffle or drift; idle sway reduced.
- Fixed: AI writing character names instead of ids made every line use one character; names now match properly.

v12 - real skeleton, face muscles and skin (anatomy.js)
- Human characters now have an 80-bone skeleton: pelvis, 3-part spine, neck, head, jaw, collar bones (shoulders shrug), upper arm, forearm, wrist,
  every finger with 3 joints (thumb too), thigh, knee, ankle, ball of foot and toe (foot rolls when walking), plus eyes, eyelids, brows, cheeks, nose, lips, tongue.
- Skin: all body, clothes, hair and hats are bound to the nearest bones with smooth weights and bent every frame (so elbows, knees, waist and neck curve instead of sliding rigid blocks).
- Face muscles drive expressions: jaw, smile (zygomaticus), frown, pucker, lip press, upper-lip lift, lower-lip tuck, brow raise and inner-brow pull, lid close and squint, sneer, cheek lift.
  Lips, teeth, tongue and the mouth opening are rebuilt from those muscles every frame.
- Animals, robots and aliens still use the older simple puppet. To force the old puppet everywhere: set globalThis.__TF_NORIG = true before the page loads.
- Also in v11.x: name matching for AI-written characters (stops "one actor plays every role"), ready-to-paste video prompt, 2,500-word idea box.
- v12.1: fixed skin not moving in real three.js (it copies the arrays it is given; the skin now writes into the arrays it really draws from).


v13 - CINEMA (director mode)
- Characters now STAND STILL to talk. Walking/running only happens when a character really travels somewhere, and they stop and talk the moment they arrive.
- Auto-director (cinema.js): picks a shot for every line - establishing/wide, two-shot, over-the-shoulder, medium close-up, close-up, extreme close-up - with slow push-ins on emotion, pull-outs at the end, tracking shots for movement, handheld shake for chases/hits, low/high/dutch angles.
- Depth of field: the background blurs (bokeh) when the camera is close; rack focus between speaker and listener; the listener's shoulder is soft in the foreground on over-the-shoulder shots. Backdrop moves less than the characters (parallax).
- Film look: colour grades (Natural, Warm, Teal&orange, Cool night, Noir, Dreamy, Neon, Spooky, Vintage; Auto picks from the scene), glow, vignette, grain, optional widescreen cinema bars.
- Acting: silent beats before hard lines, listener reaction shots after punchlines, scene transitions (dissolve, fade, wipe, whip-pan, smash cut, iris).
- The AI script now also writes director notes (shot, angle, camera move, focus, pause, look, transition). The downloadable video prompt uses real lens/camera/bokeh/grade language that matches what you see on screen.
- Studio > Direction: Cinematic / Simple, colour grade, cinema bars.
- Not tested in a real browser with real WebGL: only a mock 3D renderer in headless Chromium.

v13.1 - Claude writes the story
- The "Best stories: let Claude write it" panel now sits right under the idea box. Copy the brief, send it to Claude, paste the answer back, press "Use this script".
- The brief now starts with screenwriter/director instructions (real story, twist, subtext, casting with purpose, stillness while talking).
- Pasted scripts are cleaned up: unknown characters are dropped, walk/run with no destination becomes talking.

v14 - more objects + voices that don't run out
- 61 new objects: food (cookie, cookie jar, cake, cupcake, pizza, burger, ice cream, donut, apple, banana, watermelon, bread, lollipop, juice, popcorn), magic (wand, crystal ball, potion, spell book, magic lamp, cauldron, portal, magic mirror, crown, golden key, dragon egg, gold coins, gem, shooting star), toys & fun (football, teddy bear, drum, guitar, skateboard, umbrella, fireworks, light bulb, candle, lantern, bone, money bag, sword, shield), everyday (clock, suitcase, backpack, camera, globe, microscope, frying pan, pot, kettle, hammer, toolbox, ladder, fire hydrant, satellite dish, scarecrow, pumpkin, mushroom, snow pile). They show up automatically in the AI prompt and in the editor's "+ add object" list.
- Voices: every line is saved on the device (IndexedDB) after it is made once, so Preview / re-record never spends Groq requests again. Groq's free plan allows only 100 voice requests per day (and 10 per minute): the app now counts them, slows down for the per-minute limit, stops the moment the daily limit is hit, and finishes the remaining lines with a free built-in voice (Kokoro, runs on the device, ~90 MB first download, no key, no limit). Settings > Voices.
- Not tested: the real Kokoro download/generation (needs internet and a real browser).

v15 - vehicles you can enter + houses you can enter
- 28 rideable vehicles (cars, trucks, bus, train, plane, helicopter, ships, boats, submarine, balloon, rocket...). In a script: prop with park:true, then beat enter / drive / exit.
- New places: dock, airport, garage, station, highway.
- Enterable houses: scene "house" with rooms, upstairs, doors that open, stairs, furniture. Beat move = room name, upstairs, downstairs, outside.
- Not tested in a real browser with WebGL; cutaway drawings are 2D approximations.

v15.1 - riders crouch on bikes (hands on handlebars) and sit in other vehicles; boarding is slower with a little hop and the pose blends in smoothly.

v16 - the world is 3D now
- world3d.js: real three.js models for all 28 vehicles (wheels spin, doors swing, rotors turn), built from cartoon shapes with inked outlines.
- People sit INSIDE the 3D vehicles (same scene, real depth): bikers crouch on the bike, car/bus/train passengers show through the glass.
- Houses are 3D cutaway dollhouses: real walls, floors, stairs, hinged doors that swing open, 3D furniture, gable roof.
- Dock, airport, garage, station and highway are 3D sets (ground, buildings, rails, water, crates).
- Every other object is "inflated" from its drawing into a rounded 3D solid (volume, lighting, depth).
- If 3D cannot start in a browser, everything falls back to the old flat drawings automatically.
- Not tested in a real browser with real WebGL (only with a software stand-in).

v16.1 - houses are solid like real houses: the front wall of a room lifts away only while someone is inside. Add "view":"cutaway" in the script for the see-all-rooms dollhouse.

v16.2 - Download button
- The video download button now appears the moment recording stops (labelled "Video (raw)"), BEFORE the MP4 conversion runs. When conversion finishes it switches to the final file. If anything fails later, the recorded video is still offered for download.
- The button only appears after "Create video" (not after a plain Preview).

v16.3 - Solid world fixes
- Riders: seated further back on the seat and leaning less, so head and chest no longer sink into the handlebars / tank.
- People can no longer stand inside cars, buses, ships, trains etc.: they stand in front of them (footprint-aware). Parked vehicles that overlap are given separate depth lanes so they don't sink into each other.
- Houses: the front wall is a true opaque wall (it only becomes see-through while fading away). A room now opens only for the speaker / listener / anyone walking through it, not for everybody in the house. People outside the house stay in front of its walls and are only "inside" within its span.

v17 - toy-block look and narrated tall tales
- 3D cast: chunky glossy block figures, no outlines. Props and vehicles have the same glossy plastic finish.
- No title or caption text: videos open straight on the first scene. "transition":"rewind" plays the opening backwards.
- One big word at a time captions, narrator lines (beat "vo": true), drifting flecks, up to 14 background people.
- Groq writes in two steps (story plan, then script) with a cold open, escalation and a planted twist.
- Not tested with real WebGL, a real Groq key or real voices.

v18 - real 3D backgrounds (set3d.js) for farm, city, market, forest, desert, snow, pitch, arena, classroom, office, kitchen, studio: perspective depth, haze, soft shadows. Not tested with real WebGL.

v19 - captions follow the voice; full-width Download video button; game-style sounds and "blocky" music; lighter 3D backgrounds (no shadows).

v20: Cloud save fixed (script stored as text, so Firestore no longer rejects it). Music is off by default;
you can choose your own music file (kept on this device). Messages now point to "Create video".

v21: Sound effects are now clips from SFX Kit by Wyzowl (CC0), packed in sfxpack.js. No click on every line.

v22: The page refreshes itself after an update. For each new release, change the number in version.txt, in the
auto-update script in index.html, and in the "Version N" text.
Also v22: "Smooth recording" draws 30 frames a second with a lighter 3D picture and no blur/grade while recording.

v23: 20 magic and Christmas characters, 14 new 3D worlds (worlds.js), 12 new poses, more excited voices.

v24: The three dragons are now long, snake-like Chinese dragons.

v25: Palace and government characters, warriors, mythical creatures, 6 new worlds, 16 new moves, weapons.

v26 (Version 12): creatures now have real animal/monster bodies (four-legged beasts, bird, rock giant, skeleton, wolf-man, bull-man).

v27 (Version 13): TikTok format by default; faster voice with pauses cut; a new camera shot every couple of seconds; hard cuts; first-person storyteller prompt; optional ElevenLabs key.
v28 (Version 14): food and small objects are now drawn at a sensible size next to the actors; new gingerbread cookie prop.
v29 (Version 15): the camera stays back during riding, walking, jumping and fighting so the action can be seen.

v30 (Version 16): sports pack (footballers, basketball players, runners, racing drivers, ball actions, stadium, court, tracks, jungle, mountains, race cars), cast portraits, Voices choice.
v31 (Version 17): cleaner text sent to the voice (no odd pauses/expressions), optional high-pitched storyteller voice.
v32 (Version 18): up to 30 characters in one video.
v33 (Version 19): years are spoken properly (fifteen eighteen); new dancestage background.
