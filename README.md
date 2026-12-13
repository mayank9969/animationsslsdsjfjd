# The ₹300 Wi-Fi Bill

A deterministic, frame-addressable React + Three.js animated short.
**Silent. 9:16. 30 fps. Frames 0–1409. 47 seconds.**

This repository is the editable animation pass. It is built for playback and
frame inspection in the browser; the final MP4 is encoded locally from the
provided capture entry point (see `EXPORT.md`).

## Launch

```bash
npm install
npm run dev
```

Open the printed local URL. Playback opens directly on the animated scene.

For a production build:

```bash
npm run build
npm run preview
```

## Review controls

All controls sit outside the picture:

- play / pause
- restart
- frame scrub
- current time and frame
- shot selection (13 shots)
- 0.5× / 1× review speed
- download the current still as a PNG
- open a clean capture view with `?capture=1&frame=N`

The picture is always a 9:16 canvas. At any window size the vertical camera
field of view and projection crop stay identical to the 1440 × 2560 target.

## Modules

```
src/lib/timeline.ts        shot timings, FPS, money ledger, blink schedule
src/scene/character.ts     articulated rigs, modeled faces/hair/hands, pose/face solvers
src/scene/room.ts          dorm geography, furniture, set dressing, practicals
src/scene/props.ts         red high-tops, tablet, phones, notes, wallets, mat, box
src/scene/textures.ts      locally generated wood, plaster, screens, stickers, notes
src/scene/animation.ts     per-shot blocking, acting, camera, prop ownership/state
src/scene/stage.ts         renderer, warm/cool lighting, resize and capture API
src/App.tsx                review interface
```

## Frame evaluation

In the browser console:

```js
const short = window.__THE_300_WIFI_BILL__;
short.spec;                       // fps, frame count, shots, export dimensions
short.setFrame(675);              // seek directly; deterministic state
short.renderFrame(675);           // draw that frame in the preview canvas
short.captureFrame(675);          // full 1440 × 2560 PNG data URL
short.continuityAt(675);          // prop / money state at that frame
```

The same evaluator is exported from `src/scene/animation.ts` as
`evaluateFrame(frame)`. It is pure with respect to frame number and contains no
accumulated animation state, so seeking straight to frame N reproduces exactly
the state reached by playing from frame zero.

## Production boundary

No automated full-frame sequence was captured and no video was encoded during
the authoring session. The 1440 × 2560 / 30 fps render and MP4 encode are local
hand-off steps, documented in `EXPORT.md`.

## Repository baseline

See [import review and fix list](docs/IMPORT-REVIEW.md) for the comparison, observed animation issues and planned voice pass. The complete silent brief is in [docs/silent-animation-brief.txt](docs/silent-animation-brief.txt). Generated local previews are kept under ignored exports/.
