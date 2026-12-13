# Local render & handoff — The ₹300 Wi-Fi Bill

## Deliverable status

- Interactive 9:16 animation: **complete**
- Editable source: **this repository**
- Deterministic frame evaluator: **complete**
- Manual full-resolution still entry point: **complete**
- Full PNG sequence / MP4 encoding: **intentionally not run in the authoring session** (production boundary)

## 1. Render one verification still

Open the app, pause on a frame, and use **Save frame** in the transport bar.
Or use the browser console:

```js
const s = window.__THE_300_WIFI_BILL__;
const dataUrl = s.captureFrame(675, 1440, 2560);
const a = document.createElement('a');
a.href = dataUrl;
a.download = 'wifi_bill_0675.png';
a.click();
```

Capture view without review chrome:

```
http://localhost:5173/?capture=1&frame=675
```

## 2. Render the full sequence locally

The animation is deterministic. A local driver should launch the page once,
call `renderFrame(n)`, read the WebGL canvas, and write numbered PNGs
`frames/0000.png` … `frames/1409.png`. Do not capture the preview at CSS size:
call `captureFrame(n, 1440, 2560)` or a canvas read-back after setting the
renderer to the target size.

A local Playwright/Puppeteer loop is acceptable on the delivery machine; it was
not run here. Keep `preserveDrawingBuffer: true` (already set) for reliable
canvas read-back.

## 3. Encode

```bash
ffmpeg -framerate 30 -i frames/%04d.png \
  -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart \
  the-300-wifi-bill_1440x2560_30fps.mp4
```

Frame 0 must map to `frames/0000.png` and frame 1409 to `frames/1409.png`.
Duration is 47.0 seconds.

## 4. Delivery checks

- Confirm 1440 × 2560, 30 fps, 47.00 s, 1410 frames.
- Spot-check direct seeks to frames 0, 89, 90, 194, 195, 299, 300, 389, 390,
  479, 480, 614, 615, 719, 720, 809, 810, 929, 930, 1049, 1050, 1199, 1200,
  1289, 1290, 1409.
- Check money: ₹1,000 refund (two ₹500 notes), ₹300 final payment
  (one ₹200 + one ₹100), ₹2,000 buyer money never leaves the wallet.
- Check final state: sneakers in Leo's cubby, tablet on its original mat with
  Aman's hand on it, exact ₹300 beside Aman's phone.
- Audio: intentionally absent. No dialogue, narration, subtitles or speech.
