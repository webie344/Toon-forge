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
