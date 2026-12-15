# Entry Fee at My Own Door — animation pass (9:16, 30 fps, 48 s = 1440 frames)

Deterministic three.js scene: `engine.renderFrame(n)` draws frame n (0–1439).

- `npm install && npm run dev` — editable live preview (scrub, step frames, shot list, cue editor, language toggle).
- `npm run build` — single-file playable preview in `dist/index.html`.
- Edit timing/acting/camera in `src/film/script.ts`; set & props in `src/film/set.ts`; characters in `src/film/chars.ts`; fictional UI textures in `src/film/textures.ts`.
- Export tab: PNG frame at 1440×2560, PNG-sequence ZIP at any resolution/range, real-time silent WebM.
  Stitch: `ffmpeg -framerate 30 -i frame_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 14 entry_fee.mp4`
- Dialogue is silent timing cues only (editable, exportable as `dialogue_cues.json`) for later dubbing. SFX are synthesized: QR ping, lock click, latch, refund chimes. No music, no voices.
