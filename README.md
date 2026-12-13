# The ₹300 Wi-Fi Bill

A frame-addressable React + Three.js animated short with separate Hinglish and English dialogue. **9:16 · 30 fps · frames 0–1409 · 47 seconds.** The editable scene, dialogue scripts, replaceable voice takes and local export tools live in this repository.

The Hinglish version retains Leo, Aman and Rohit with rupee values; the English version uses Leo, Adam and Ryan, with the ₹15,000 shoe value localized to **$150**. Both versions refund the full shoe sale, leave the tablet offer uncompleted, return the tablet safely and settle the Wi-Fi debt exactly (₹300 as ₹200 + ₹100; $15 as $10 + $5).

## Launch and review

```bash
npm ci
npm run dev
```

Use the preview header to switch between Hinglish and English. Transport, frame scrubbing and shot navigation stay outside the 9:16 picture. Playback follows the selected language mix once the measured audio manifest has been built.

For a production web build:

```bash
npm run build
npm run preview
```

## Dialogue audio

The source script is `src/data/dialogue.json` (14 lines per language). Replaceable mono PCM WAV takes belong at:

```text
public/audio/dialogue/<language>/<speaker>/<line-id>.wav
```

After every take listed in the JSON is present, build the measured cue manifest, stereo dialogue mixes and WAV-driven mouth envelopes with:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r scripts/requirements.txt
npm run audio:build
```

System FFmpeg can be used instead of `imageio-ffmpeg`; the runner automatically prefers the repository's `.venv` Python when available. `audio:build` trims leading/trailing take silence while retaining 15 ms of edge padding, applies the selected 1.08× speech rate, records measured durations and 30-fps RMS envelopes, allows only explicitly marked cross-speaker overlaps, and keeps a 1.2 second final reaction hold. The former 16.00–20.50 second dead-air stretch has been shortened; H07 now ends around 17.7s and H08 starts around 19.6s, leaving about 1.95s in Hinglish / 2.43s in English to review against picture. It writes `src/data/audio-cue-manifest.json`, `public/audio/cue-manifest.json` and `public/audio/mixes/{language}.wav`.

## Full-resolution video export

Start `npm run dev` in one terminal, then install Playwright Chromium once and run:

```bash
npx playwright install chromium
npm run video:render
npm run video:encode
```

`video:render` writes both native 1440×2560 PNG sequences to ignored `render-frames/{hinglish,english}/0000.png … 1409.png`. `video:encode` creates and decodes/verifies separate H.264/AAC MP4s in ignored `public/downloads/`; the app's Hinglish and English download buttons become active after those files exist. The render script defaults to the Vite server at `http://127.0.0.1:8000`; override it with `RENDER_BASE_URL`. If Chromium is installed at a nonstandard path, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

See [`EXPORT.md`](EXPORT.md) for detailed setup, frame checks and output specs. The sequence and MP4s are generated locally and are not committed into Git or bundled into the source ZIP.

## Frame evaluation

In the browser console:

```js
const short = window.__THE_300_WIFI_BILL__;
short.spec;                         // fps, frame count, shots and export dimensions
short.setFrame(675);                // deterministic direct seek
short.renderFrame(675);             // draw at the current canvas size
short.captureFrame(675, 1440, 2560); // full-resolution PNG data URL
short.continuityAt(675);            // prop / money state at that frame
```

The same evaluator is exported from `src/scene/animation.ts` as `evaluateFrame(frame)`. Seeking directly to frame N reproduces the same state as playing from frame zero.

## Modules

```text
src/lib/timeline.ts        shot timings, FPS, money ledger, blink schedule
src/lib/dialogue.ts        dialogue/audio types, language helpers and active cues
src/scene/character.ts     articulated rigs, modeled faces/hair/hands, pose/face solvers
src/scene/room.ts          dorm geography, furniture, set dressing, practicals
src/scene/props.ts         red high-tops, tablet, phones, notes, wallets, mat, box
src/scene/textures.ts      locally generated wood, plaster, screens, stickers and notes
src/scene/animation.ts     per-shot blocking, acting, camera and prop state
src/scene/stage.ts         renderer, lighting, resize and capture API
src/App.tsx                review interface, playback and manifest-based source ZIP
scripts/                   WAV measurement/mix builder and native-resolution video tools
```

Generated previews and encoded movies live under ignored `render-frames/` and `public/downloads/`; replaceable speech sources and built dialogue mixes remain under `public/audio/`.
