# The Emergency Card — Roblox-style 3D short (React + Three.js)

48 s · 30 fps (1440 frames) · 9:16 · Hinglish and English versions share ONE visual timeline.
Live preview 540×960; final local export 1440×2560.

## Launch the preview
```bash
npm install
npm run dev          # or: npm run build && npm run preview   (dist/index.html is a single self-contained file)
```
It opens straight into the film (autoplay, silent until you press **Enable sound** — browsers require a click).
Controls are outside the picture: play/pause, restart, scrub, time/frame, shot list, language, captions toggle, sound.
The **Download English video** and **Download Hinglish video** buttons capture the selected 48 s render at 1440×2560 with its synced voice track; the browser downloads MP4 when supported and otherwise WebM. Keep the tab open while the real-time render completes.
Keys: Space, ←/→ (frame), Shift+←/→ (1 s). Add `?lang=english`, `?captions=1`, `?frame=900`, `?autoplay=0` to the URL.

## Documented frame entry point
```ts
window.renderFrame(frame: number, width: number, height: number): void   // 0 … 1439
window.setFilmLanguage("english" | "hinglish")
```
Capture mode `?capture=1&lang=english&w=1440&h=2560` hides all UI (canvas only, `preserveDrawingBuffer`, 4096 shadow maps).
`renderFrame` recomputes every pose, face, camera and prop owner from the frame number (`src/film/timeline/timeline.ts → evaluate`),
so seeking to any frame in any order reproduces the same state (nothing is simulated incrementally).

## Exact local export (nothing here was run during authoring)
```bash
npm i -D playwright && npx playwright install chromium          # once
npm run build
node tools/export_frames.mjs --lang english  --out frames/english     # 1440 PNGs at 1440x2560
node tools/export_frames.mjs --lang hinglish --out frames/hinglish
python3 tools/mix_audio.py                                       # -> exports/audio/emergency-card-<lang>.wav (+ .mp3)
bash tools/encode.sh english && bash tools/encode.sh hinglish    # -> exports/the-emergency-card-<lang>-1440x2560.mp4
```
Needs: Node 20+, ffmpeg on PATH, Python 3 with `numpy imageio-ffmpeg` (for the audio mix). Use a machine with a real GPU;
`--start/--end` let you export in chunks. The mixed WAVs for both languages are already in `exports/audio/` (48 kHz stereo, 48.0 s).

## Project map (all separately editable)
| Area | File |
|---|---|
| Scene / room / table / booth | `src/film/scene/environment.ts` |
| Lights (amber practicals, cool fill, rim, candle) | `src/film/scene/lights.ts` |
| Characters (rig, faces, hair, clothes, IK hands) | `src/film/scene/characters.ts` |
| Props (folder, wallets, phone, card, note, glass…) | `src/film/scene/props.ts` |
| Currency / receipt / card textures | `src/film/textures/currency.ts` |
| Language data, amounts, receipt lines | `src/film/data/languages.ts` |
| Cue manifest (real clip durations + mouth envelopes) | `src/film/data/cues.<lang>.json` |
| Foley cue list + mix levels | `src/film/data/sfx.json` |
| Cameras / cuts | `src/film/timeline/shots.ts` |
| Set layout | `src/film/timeline/layout.ts` |
| Prop paths + ownership (folder, glasses, wallet, note, card) | `src/film/timeline/propsTrack.ts` |
| Pose curves (gaze, expressions, hand keys, posture, blinks) | `src/film/timeline/poses.ts` |
| Deterministic evaluate(frame) | `src/film/timeline/timeline.ts` |
| Renderer + `renderFrame` | `src/film/renderer/FilmRenderer.ts` |
| Preview UI / browser audio | `src/film/ui/Player.tsx`, `src/film/audio/AudioEngine.ts` |

## Voices, scripts, timing, subtitles
* Dialogue takes live at `assets/voice/<language>/<speaker>/<id>_<speaker>.mp3`; Hinglish and English are separate takes. Hinglish keeps Kabir/Leo/Riya; English uses Ethan/Luke/Grace (Kabir/Leo/Riya internally remain stable speaker IDs for the rigs and audio routes). English dialogue uses American-accented voices. Leo's Hinglish delivery is deeper and more energetic than Luke's English delivery. The takes contain dialogue only.
* The fitting/analysis tools need `numpy`, `imageio-ffmpeg`, and `edge-tts` (`python3 -m pip install numpy imageio-ffmpeg edge-tts`). Fit replacement takes to the supplied line out-points with `python3 tools/fit_voice_clips.py`, then run `python3 tools/analyze_clips.py` to refresh actual durations, 60 Hz lip-sync envelopes, cue manifests, and SRT/VTT subtitles. The fitter trims excess model padding while retaining a short clean head and tail, and uses pitch-preserving tempo adjustment only when needed.
* `python3 tools/generate_voices.py` is the legacy Edge-TTS generator and will overwrite the current selected-voice takes. Use it only if you intentionally want to restore those legacy voices. Foley/ambience/music can be rebuilt separately with `python3 tools/make_sfx.py`.
* Hinglish lines are synthesised from Devanagari text for pronunciation; captions show the Roman Hinglish script. English names are localized in dialogue, script labels, the receipt/card art, and preview labels; Hinglish names remain unchanged.
* Scripts: `script/hinglish.txt`, `script/english.txt`, `script/lines.master.json`. Timing: `timing/<lang>.cues.json` (actual durations), `timing/<lang>.srt`, `timing/<lang>.vtt`.
* Lines 04 and 06 are split into two clips so the "Kal?/Tomorrow?" pause and Kabir's hesitation are real silence. Cue starts are shared by both languages;
  the mouth follows each recording's own envelope.

## Money (single source: `languages.ts`)
Hinglish: total ₹14,800 = 9,000 + 2,600 + 1,200 + **100 (Leo's lime water)** + 900 + 1,000 service/GST; Leo lays one ₹100 note on the folder; the receipt then shows PAID −₹100, BALANCE ₹14,700; Maggi debt ₹40.
English: $185 = 100 + 35 + 18 + **5 (Luke's lime water)** + 14 + 13 tax; one $5 note; BALANCE $180; Maggi debt $3. Grace is never assigned the bill.
Banknote/card art is original stylised artwork.

## Known limits (honest)
* Depth of field is simulated (out-of-focus bokeh window, fog, dark depth) rather than a true post-process blur.
* Voices are TTS, not human voice actors; please audition the final takes in the preview for creative approval.
* Shots S04/S11 are wide three-shots because a portrait frame cannot hold three seated characters closer.
