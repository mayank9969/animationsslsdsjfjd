# The Man With The Little Houses — Episode 04 (real-time 3D animation project)

Full 105 s, 38-shot, 9:16 animation built in React + Three.js. Everything in the picture is live 3D: one shared world
(town square, clinic, home, Vale's house + glass cabinet), five rigged principal characters, extras, crowd and miniatures.
The live preview defaults to **Narrator-first story mix (N03–N11)** in English or Hinglish. Narration has priority; full character takes are added only in narration-free gaps where they fit without overlap. Takes that do not fit remain available in the optional character-dialogue track. The picture runs continuously at 1× for the 105 s animation, with any final narrator tail over the end frame. Seeker intro + original dialogue, Original character dialogue only, and Full narration (N01–N11) remain optional tracks. No voice is slowed or cut. English D02 remains unavailable because its exact line was blocked by speech moderation.
Dialogue WAVs are in `public/voices/{english,hinglish}` with `public/voices/voice_manifest.csv`. Narration WAVs are in `public/voices/narrator/{english,hinglish}` with `public/voices/narrator_manifest.csv`. There are 45 English + 46 Hinglish dialogue takes and 11 narrator cues per language.

## Download and run on your computer
Use the app's **Source ZIP** button (or `public/source_project.zip`) and extract `little-houses-episode04-source.zip`. It includes the animation source, package lockfile, manifests, and English + Hinglish WAV assets; `node_modules` is intentionally omitted. Install Node.js **20.19+** or **22.12+** first.

In a terminal opened in the extracted `the-man-with-the-little-houses` folder:

```sh
npm install
npm run dev
```

Open the local URL Vite prints (usually `http://localhost:5173/`). To make a production build instead, run `npm run build`; output goes to `dist/`.

Preview controls: the default is Narrator-first story mix (N03–N11 plus dialogue in silent gaps); optional tracks are Seeker intro + original dialogue, Original character dialogue only, and Full narration (N01–N11). Choose English/Hinglish · Play voices starts from the current position · Hear first line jumps to the selected track's first cue · Space play/pause · ←/→ frame step · Shift+←/→ previous/next shot · click shots, timeline or cues.
Export tab: separate English and Hinglish H.264/AAC MP4 downloads at 1080x1920, 30 fps. Each uses the narrator-first N03–N11 story mix with eligible character gap-fills; the 105 s picture runs at 1x and holds its final frame through any audio tail. MP4s omit subtitles, UI, music and SFX. Also available: SRT/VTT (English + Hinglish), CSV cue sheet, SFX marker JSON, shot list JSON, cue-pack ZIP, and silent "clean picture" WebM at 1080x1920 or 1440x2560, 30 fps.

## Project map
- `src/data/production.ts` – shot list, EN + Hinglish cue sheets, separate SFX markers, subtitle/CSV exporters, timing validator.
- `src/engine/character.ts` – character rig (articulated shoulders/elbows/wrists/hips/knees, finger grip, 2-bone arm IK with palm
  orientation, procedural walk/run cycle, auto foot-grounding, eye-leads-head gaze, blink/breath, procedural face renderer with
  expression presets, sculpted hair strands, clothing details), transformation scale system, family-photo renderer (same face code as the 3D models).
- `src/engine/world.ts` – environment geometry & materials (square, tiles, signs, clock tower, clinic with glass doors, home with cloth curtain, Vale's house and cabinet).
- `src/engine/props.ts` – die (physical bounce/spin), notes, wallet, packet, tin, snack, glass case, photo, DING FX.
- `src/engine/stage.ts` – renderer, lighting presets (day / clinic / home / night / vale), shadows, crowd, camera helpers, deterministic `render(t)`.
- `src/engine/shots1|2|3.ts` – per-shot choreography: keyframed curves, camera keys (lens in mm), IK targets, prop carries.

Every frame is a pure function of time, so seeking is exact. Edit curves/camera keys in the shot files; shot timing in `production.ts`.

## Known limits (honest notes)
- Rendering is real-time WebGL (PCF soft shadows, PMREM reflections, ACES tone mapping, contact-shadow blobs). There is no
  post-process depth of field, SSAO or motion blur; the glass uses environment reflections rather than ray tracing.
- Characters are original blocky humanoids; the two-bone IK keeps hands on props but fine finger-level contact is approximate.
- Video exports use browser-side WebCodecs; MP4 requires H.264/AAC encoder support and buffers the finished file in memory. The WebM export runs at the speed your GPU can render; on slow machines it takes longer than 105 s.
