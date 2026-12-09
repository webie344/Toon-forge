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
