import { registerAacEncoder } from "@mediabunny/aac-encoder";
import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  canEncodeAudio,
  canEncodeVideo,
} from "mediabunny";
import { END_CARD, FPS, OUT_H, OUT_W, TOTAL_FRAMES, getRetimedEndCardStart, type Lang } from "../data/timeline";
import type { AudioEngine } from "./audio";
import type { Director, RenderOpts } from "./director";

export interface Mp4ExportOptions {
  lang: Lang;
  dof: boolean;
  music: boolean;
  sfx: boolean;
  restoreFrame: number;
  restoreOpts: RenderOpts;
  onProgress: (message: string) => void;
}

const VIDEO_QUALITY = new Quality({ bitrate: 8_000_000 });
const AUDIO_QUALITY = new Quality({ bitrate: 192_000 });

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, size: number, weight: number) {
  let fitted = size;
  ctx.font = `${weight} ${fitted}px Nunito, "Segoe UI", system-ui, sans-serif`;
  while (fitted > 20 && ctx.measureText(text).width > maxWidth) {
    fitted -= 2;
    ctx.font = `${weight} ${fitted}px Nunito, "Segoe UI", system-ui, sans-serif`;
  }
  return fitted;
}

/** Recreate the preview's end card in the video canvas; subtitle/editor DOM stays out of the render. */
function drawEndCard(ctx: CanvasRenderingContext2D, frame: number, lang: Lang) {
  const start = getRetimedEndCardStart(lang);
  if (frame < start) return;

  const amount = Math.min(1, (frame - start) / 9);
  const unit = OUT_H / 100;
  const card = END_CARD[lang];
  const x = OUT_W * 0.04;
  const width = OUT_W * 0.92;
  const height = unit * 17.5;
  const y = OUT_H - unit * 2 - height + (1 - amount) * unit * 6;
  const radius = unit * 2;
  const border = unit * 0.4;
  const insetX = OUT_W * 0.03;
  const innerX = x + insetX;
  const innerWidth = width - insetX * 2;
  const padY = unit * 1.4;
  const gap = unit;
  const titleSize = unit * 2.7;
  const barSize = unit * 1.9;
  const barHeight = unit * 3.5;
  const commentSize = unit * 1.7;
  const subscribeSize = unit * 1.8;
  const subscribeHeight = unit * 3;
  const titleY = y + border + padY + titleSize * 0.8;
  const barsY = y + border + padY + titleSize + gap;
  const commentY = barsY + barHeight + gap + commentSize * 0.8;
  const subscribeY = commentY + commentSize * 0.2 + gap;

  ctx.save();
  ctx.globalAlpha = amount;
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  gradient.addColorStop(0, "rgba(27, 16, 48, 0.92)");
  gradient.addColorStop(1, "rgba(13, 7, 32, 0.95)");
  roundedRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.lineWidth = border;
  ctx.strokeStyle = "rgba(252, 211, 77, 0.85)";
  ctx.stroke();

  const titleFont = fitFont(ctx, card.title, innerWidth, titleSize, 900);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fcd34d";
  ctx.shadowColor = "#7a1d00";
  ctx.shadowBlur = 2;
  ctx.shadowOffsetY = unit * 0.3;
  ctx.font = `900 ${titleFont}px Nunito, "Segoe UI", system-ui, sans-serif`;
  ctx.fillText(card.title, OUT_W / 2, titleY, innerWidth);
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const barGap = OUT_W * 0.02;
  const barWidth = (innerWidth - barGap) / 2;
  const bars = [
    { text: card.a, x: innerX, color: "#22c55e", textColor: "#050505" },
    { text: card.b, x: innerX + barWidth + barGap, color: "#f43f5e", textColor: "#ffffff" },
  ];
  for (const bar of bars) {
    roundedRect(ctx, bar.x, barsY, barWidth, barHeight, unit * 1.2);
    ctx.fillStyle = bar.color;
    ctx.fill();
    const size = fitFont(ctx, bar.text, barWidth - unit * 2, barSize, 900);
    ctx.font = `900 ${size}px Nunito, "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = bar.textColor;
    ctx.textBaseline = "middle";
    ctx.fillText(bar.text, bar.x + barWidth / 2, barsY + barHeight / 2, barWidth - unit * 2);
  }

  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${commentSize}px Nunito, "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  ctx.fillText(card.comment, OUT_W / 2, commentY);

  ctx.font = `900 ${subscribeSize}px Nunito, "Segoe UI", system-ui, sans-serif`;
  const subscribeWidth = Math.min(innerWidth, ctx.measureText(card.subscribe).width + OUT_W * 0.08);
  const subscribeX = (OUT_W - subscribeWidth) / 2;
  roundedRect(ctx, subscribeX, subscribeY, subscribeWidth, subscribeHeight, subscribeHeight / 2);
  ctx.fillStyle = "#dc2626";
  ctx.fill();
  const ctaSize = fitFont(ctx, card.subscribe, subscribeWidth - unit * 2, subscribeSize, 900);
  ctx.font = `900 ${ctaSize}px Nunito, "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.fillText(card.subscribe, OUT_W / 2, subscribeY + subscribeHeight / 2, subscribeWidth - unit * 2);
  ctx.restore();
}

export async function renderMp4(director: Director, audio: AudioEngine, options: Mp4ExportOptions): Promise<Blob> {
  const canvas = director.renderer.domElement;
  const previousPixelRatio = director.renderer.getPixelRatio();
  const previousWidth = Math.max(1, Math.round(canvas.width / previousPixelRatio));
  const previousHeight = Math.max(1, Math.round(canvas.height / previousPixelRatio));
  const composite = document.createElement("canvas");
  composite.width = OUT_W;
  composite.height = OUT_H;
  const context = composite.getContext("2d", { alpha: false });
  if (!context) throw new Error("This browser could not create the MP4 frame canvas.");

  let output: Output | null = null;
  let videoSource: CanvasSource | null = null;
  let audioSource: AudioBufferSource | null = null;
  try {
    if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined") {
      throw new Error("MP4 export requires a browser with WebCodecs support. Try an up-to-date Chrome, Edge, or Safari.");
    }
    options.onProgress("Checking MP4 encoder support…");
    const videoSupported = await canEncodeVideo("avc", { width: OUT_W, height: OUT_H, quality: VIDEO_QUALITY });
    if (!videoSupported) throw new Error("This browser cannot encode H.264 video at 1440×2560.");
    if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48_000, quality: AUDIO_QUALITY }))) {
      registerAacEncoder();
    }
    if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48_000, quality: AUDIO_QUALITY }))) {
      throw new Error("AAC audio encoding is unavailable, so a broadly compatible MP4 cannot be created in this browser.");
    }

    options.onProgress(`Mixing ${options.lang === "hi" ? "Hinglish" : "English"} audio…`);
    const mix = await audio.renderMix(options.lang, { dialogue: true, music: options.music, sfx: options.sfx });

    director.setSize(OUT_W, OUT_H, 1);
    videoSource = new CanvasSource(composite, {
      codec: "avc",
      quality: VIDEO_QUALITY,
      keyFrameInterval: 2,
      transform: { alpha: "discard" },
    });
    audioSource = new AudioBufferSource({ codec: "aac", quality: AUDIO_QUALITY });
    const target = new BufferTarget();
    output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    output.addVideoTrack(videoSource, { frameRate: FPS });
    output.addAudioTrack(audioSource);
    output.setMetadataTags({ title: `${options.lang === "hi" ? "Hinglish" : "English"} — Ghost Pepper Karma` });
    await output.start();

    options.onProgress("Encoding AAC audio…");
    await audioSource.add(mix);
    audioSource.close();

    let lastProgress = performance.now();
    for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
      director.render(frame, { lang: options.lang, dof: options.dof });
      context.drawImage(canvas, 0, 0, OUT_W, OUT_H);
      drawEndCard(context, frame, options.lang);
      await videoSource.add(frame / FPS, 1 / FPS);
      const now = performance.now();
      if (now - lastProgress >= 500 || frame === TOTAL_FRAMES - 1) {
        const percent = Math.floor(((frame + 1) / TOTAL_FRAMES) * 100);
        options.onProgress(`Rendering ${options.lang === "hi" ? "Hinglish" : "English"} MP4 · ${percent}% (${frame + 1}/${TOTAL_FRAMES} frames)`);
        lastProgress = now;
      }
    }

    videoSource.close();
    options.onProgress("Finalizing MP4…");
    await output.finalize();
    if (!target.buffer) throw new Error("MP4 encoding finished without producing a file.");
    return new Blob([target.buffer], { type: await output.getMimeType() });
  } finally {
    videoSource?.close();
    audioSource?.close();
    if (output && output.state !== "finalized" && output.state !== "canceled") {
      await output.cancel().catch(() => undefined);
    }
    director.setSize(previousWidth, previousHeight, previousPixelRatio);
    director.render(options.restoreFrame, options.restoreOpts);
    composite.width = 1;
    composite.height = 1;
  }
}
