# Local audio, render and handoff — The Wi-Fi Bill

## Locked delivery spec

- 9:16 portrait, 1440 × 2560
- 30 fps, frames `0000`–`1409` (1410 frames)
- 47.00 seconds
- Separate Hinglish and English dialogue tracks
- Hinglish retains Leo/Aman/Rohit and INR; English uses Leo/Adam/Ryan and USD, including a $150 adaptation of the ₹15,000 shoe value
- Full shoe-sale refund, no completed tablet sale, tablet returned, and exact Wi-Fi settlements (₹300 = ₹200 + ₹100; $15 = $10 + $5)
- H.264 video, AAC stereo audio, 48 kHz mix

The PNG sequences and MP4s are local generated outputs, stored under ignored `render-frames/` and `public/downloads/` folders. They are not committed to Git or embedded in the browser/source ZIP. The app serves completed MP4s from `/downloads/` for separate Hinglish and English downloads.

## 1. Build dialogue audio

Each line in `src/data/dialogue.json` must have a mono, 16-bit PCM WAV at:

```text
public/audio/dialogue/<language>/<speaker>/<line-id>.wav
```

Set up the audio environment once (system FFmpeg may replace `imageio-ffmpeg`):

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r scripts/requirements.txt
```

Then run:

```bash
npm run audio:build
```

The builder measures actual WAV durations, peak/RMS and active-speech RMS, trims leading/trailing silence while retaining 15 ms of edge padding, then applies the selected 1.08× speech rate and records a per-cue mix gain and 30-fps mouth envelope. It schedules against the JSON targets, allows overlap only on lines marked `allowOverlap`, and holds the final reaction for at least 1.2 seconds. The former 16.00–20.50 second dead-air stretch has been shortened: H07 ends around 17.7s and H08 starts around 19.6s, leaving about 1.95s in Hinglish / 2.43s in English to verify against picture. Target-window overruns are recorded in the manifest and console for editorial review. The output files are:

```text
src/data/audio-cue-manifest.json
public/audio/cue-manifest.json
public/audio/mixes/hinglish.wav
public/audio/mixes/english.wav
```

The mixes are 47-second, 48-kHz, stereo PCM WAVs. Speech clips remain individually replaceable. The source ZIP reads `public/audio/cue-manifest.json`, then packages every referenced mix and line take; it fails rather than silently creating an incomplete archive if a required asset is missing.

## 2. Launch the scene and render both PNG sequences

Install project dependencies and Chromium once:

```bash
npm ci
npx playwright install chromium
```

Start the Vite scene in one terminal:

```bash
npm run dev
```

In a second terminal, run the native-resolution renderer:

```bash
npm run video:render
```

It opens the capture view at `http://127.0.0.1:8000`, keeps one WebGL renderer alive, sets the drawing buffer to 1440 × 2560, seeks deterministically through all 1410 frames, and writes lossless PNGs:

```text
render-frames/hinglish/0000.png … render-frames/hinglish/1409.png
render-frames/english/0000.png … render-frames/english/1409.png
```

Useful overrides:

```bash
RENDER_BASE_URL=http://127.0.0.1:8000
RENDER_DIR=render-frames
RENDER_LANGUAGES=hinglish,english
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium
```

`video:render` validates the stage spec and native canvas dimensions and reports browser errors. Do not substitute the CSS-size preview canvas for the full-resolution drawing buffer.

## 3. Encode and verify H.264/AAC

After both mixes and frame sequences exist, run:

```bash
npm run video:encode
```

The encoder validates PNG signatures and sample-frame dimensions, then creates:

```text
public/downloads/the-300-wifi-bill_hinglish_1440x2560_30fps.mp4
public/downloads/the-300-wifi-bill_english_1440x2560_30fps.mp4
```

It uses H.264 High Profile, `yuv420p`, AAC stereo at 192 kbps, 48 kHz and `+faststart`. Each finished file is decoded again and the script checks for 1410 frames and a 47.00-second timeline before reporting success. The local web app checks for both files and enables the separate Hinglish / English download buttons once they are present. Click **Refresh** after encoding if the app was already open. For static hosting, run `npm run build` after encoding so Vite copies `public/downloads/` into `dist/`.

## 4. Still capture and review

A full-resolution still can be captured from the browser console:

```js
const s = window.__THE_300_WIFI_BILL__;
const dataUrl = s.captureFrame(675, 1440, 2560);
const a = document.createElement('a');
a.href = dataUrl;
a.download = 'wifi_bill_0675.png';
a.click();
```

Capture mode without review chrome uses `?capture=1&lang=hinglish&frame=675` (switch `lang=english` for the English version).

Review key frame boundaries after render, then sample the actual exported MP4s at full playback speed. Check:

- Exact amounts and currency within each language version.
- The entire shoe-sale amount is returned to Rohit/ Ryan; the tablet offer is never completed.
- Tablet contacts its original mat before release; final cash sits beside Aman/ Adam's Wi-Fi phone.
- The two red high-tops remain together in Leo's cubby after the refund.
- Wi-Fi is settled exactly: ₹200 + ₹100 or $10 + $5; both notes and phone remain visible.
- Both faces, payment and phone remain readable during the final reaction hold.
- Spoken lines and mouths follow the generated cue manifest; review the shortened H07→H08 pause (about 1.95s Hinglish / 2.43s English) against picture.
- Both MP4s decode cleanly and retain the full portrait picture without cropping.
