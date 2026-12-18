# Kitchen Short

A browser-based 9:16 animated story editor built with React, Three.js, and Vite.

## Clone and run locally

Prerequisites: Git and Node.js 20.19+ (or 22.12+) with npm.

```sh
git clone --branch arena/f7424a2a-animationsslsdsjfjd --single-branch https://github.com/mayank9969/animationsslsdsjfjd.git
cd animationsslsdsjfjd/kitchen-short
npm ci
npm run dev -- --host 0.0.0.0
```

Open the local URL Vite prints (normally `http://localhost:5173/`). Binding to `0.0.0.0` also allows access from other devices on your LAN; use this computer's LAN IP and allow the port through its firewall if needed.

## Production build

```sh
npm run build
```

Vite writes the static build to `kitchen-short/dist/`.

## Export notes

The Export panel has separate English and Hinglish MP4 buttons. MP4 encoding requires a current Chromium-based browser with WebCodecs H.264/Opus support; hardware acceleration is strongly recommended. The cue-timed, dialogue-only WAV stems are under `public/voiceover/cue-timed/`, and `voiceover-wavs.zip` includes both language sets and timing reports.
