import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const width = Number(process.env.RENDER_WIDTH || 1440);
const height = Number(process.env.RENDER_HEIGHT || 2560);
const fps = 30;
const frames = 47 * fps;
const languages = (process.env.RENDER_LANGUAGES || 'hinglish,english')
  .split(',')
  .map((language) => language.trim())
  .filter(Boolean);
const outputRoot = path.resolve(process.env.RENDER_DIR || 'render-frames');
const baseUrl = process.env.RENDER_BASE_URL || 'http://127.0.0.1:8000';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;

if (width !== 1440 || height !== 2560) {
  throw new Error(`Delivery frames are locked to 1440×2560; got ${width}×${height}`);
}
if (frames !== 1410 || fps !== 30) {
  throw new Error('The short is locked to 47 seconds at 30 fps (1410 frames).');
}
if (languages.length === 0 || languages.some((language) => !['hinglish', 'english'].includes(language))) {
  throw new Error(`Unsupported render languages: ${languages.join(', ')}`);
}

const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader'],
});
const page = await browser.newPage({
  viewport: { width: 540, height: 960 },
  deviceScaleFactor: 1,
});
const browserErrors = [];
page.on('pageerror', (error) => {
  browserErrors.push(error.message);
  console.error('Browser page error:', error.message);
});
page.on('console', (message) => {
  if (message.type() === 'error') {
    browserErrors.push(message.text());
    console.error('Browser console error:', message.text());
  }
});

try {
  await page.goto(`${baseUrl}/?capture=1&lang=${languages[0]}&frame=0`, {
    waitUntil: 'networkidle',
    timeout: 120_000,
  });
  await page.waitForFunction(() => Boolean(window.__THE_300_WIFI_BILL__), null, {
    timeout: 60_000,
  });
  const stage = await page.evaluate(({ renderWidth, renderHeight, expectedFrames, expectedFps }) => {
    const short = window.__THE_300_WIFI_BILL__;
    const { renderer, scene, camera } = short.debug;
    if (short.spec.totalFrames !== expectedFrames || short.spec.fps !== expectedFps) {
      return { error: `Unexpected scene spec: ${JSON.stringify(short.spec)}` };
    }
    renderer.setPixelRatio(1);
    renderer.setSize(renderWidth, renderHeight, false);
    camera.aspect = renderWidth / renderHeight;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const canvas = document.querySelector('canvas');
    return {
      spec: short.spec,
      canvas: canvas ? [canvas.width, canvas.height] : null,
    };
  }, { renderWidth: width, renderHeight: height, expectedFrames: frames, expectedFps: fps });
  if (stage.error) throw new Error(stage.error);
  if (!stage.canvas || stage.canvas[0] !== width || stage.canvas[1] !== height) {
    throw new Error(`Unexpected WebGL canvas size: ${JSON.stringify(stage.canvas)}`);
  }
  console.log(`Native render ready: ${width}×${height}, ${fps} fps, ${frames} frames`);

  for (const language of languages) {
    const languageDir = path.join(outputRoot, language);
    fs.mkdirSync(languageDir, { recursive: true });
    await page.evaluate((selected) => {
      window.__THE_300_WIFI_BILL__.setLanguage(selected);
    }, language);
    const started = Date.now();

    for (let frame = 0; frame < frames; frame += 1) {
      const dataUrl = await page.evaluate((index) => {
        const short = window.__THE_300_WIFI_BILL__;
        short.renderFrame(index);
        const canvas = document.querySelector('canvas');
        if (!canvas || canvas.width !== 1440 || canvas.height !== 2560) {
          throw new Error('The full-resolution WebGL canvas changed size during the render.');
        }
        return canvas.toDataURL('image/png');
      }, frame);
      const comma = dataUrl.indexOf(',');
      if (comma < 0) throw new Error(`Frame ${frame} did not return a data URL.`);
      const bytes = Buffer.from(dataUrl.slice(comma + 1), 'base64');
      const filename = path.join(languageDir, `${String(frame).padStart(4, '0')}.png`);
      fs.writeFileSync(filename, bytes);

      if (frame === 0 || (frame + 1) % 100 === 0 || frame === frames - 1) {
        const seconds = (Date.now() - started) / 1000;
        const rate = (frame + 1) / Math.max(seconds, 0.001);
        const remaining = (frames - frame - 1) / Math.max(rate, 0.001);
        console.log(
          `${language}: ${String(frame + 1).padStart(4, '0')}/${frames} ` +
          `(${rate.toFixed(2)} fps render rate, ETA ${Math.ceil(remaining / 60)} min)`,
        );
      }
    }
  }

  if (browserErrors.length > 0) {
    throw new Error(`Render finished with ${browserErrors.length} browser error(s).`);
  }
} finally {
  await browser.close();
}
