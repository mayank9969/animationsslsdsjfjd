#!/usr/bin/env node
/**
 * LOCAL frame exporter (not run during authoring). Drives the built preview in capture mode and calls the
 * documented renderFrame(frame, width, height) for every frame, saving lossless PNGs.
 *
 *   npm i -D playwright && npx playwright install chromium     # once, on your machine
 *   npm run build
 *   node tools/export_frames.mjs --lang english --out frames/english
 *   node tools/export_frames.mjs --lang hinglish --out frames/hinglish
 *
 * Options: --width 1440 --height 2560 --start 0 --end 1440 --html dist/index.html
 * Then encode with tools/encode.sh (see README).
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const a = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith("--") ? [...acc, [v.slice(2), arr[i + 1]]] : acc), []));
const lang = a.lang || "english", W = +(a.width || 1440), H = +(a.height || 2560);
const start = +(a.start || 0), end = +(a.end || 1440), out = a.out || `frames/${lang}`;
const html = path.resolve(a.html || "dist/index.html");
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 800 } });
await page.goto(`${pathToFileURL(html)}?capture=1&lang=${lang}&w=${W}&h=${H}`);
await page.waitForFunction(() => window.__filmReady === true, null, { timeout: 180000 });
for (let f = start; f < end; f++) {
  const png = await page.evaluate(([f, W, H]) => { window.renderFrame(f, W, H); return document.querySelector("canvas").toDataURL("image/png"); }, [f, W, H]);
  fs.writeFileSync(path.join(out, `frame_${String(f).padStart(5, "0")}.png`), Buffer.from(png.split(",")[1], "base64"));
  if (f % 30 === 0) console.log(`${lang}: frame ${f}/${end}`);
}
await browser.close();
console.log("done ->", out);
