import { useCallback, useEffect, useRef, useState } from "react";
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeAudio, canEncodeVideo } from "mediabunny";
import { Director, H, W } from "./engine/director";
import { SCENES, T } from "./engine/story";
import { RETIMED_CUES, RETIMED_SCENES, RETIMED_STORY_END, RETIMED_TOTAL, SILENCE_SPEED, sourceTimeForTimeline } from "./engine/retime";
import type { Lang } from "./engine/world";

const TITLES = {
  hi: "Photos Wala Kitchen Kahan Gaya? 💀",
  en: "Where Did The Kitchen Go? 💀",
};
const WHO_LABEL: Record<string, { name: string; color: string }> = {
  leo: { name: "Leo", color: "#86bde8" },
  bunty: { name: "Bunty", color: "#e0a321" },
  gupta: { name: "Gupta Ji / Henderson", color: "#c9b88a" },
  tenant: { name: "New Tenant", color: "#8aa0e0" },
};
const TOTAL = RETIMED_TOTAL;
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const voiceLanguageFolder = (language: Lang) => language === "hi" ? "hinglish" : "english";
const voiceMixUrl = (language: Lang) => `/voiceover/${voiceLanguageFolder(language)}/mix.wav`;
const STEM_FILE: Record<string, string> = { leo: "leo", bunty: "bunty", gupta: "henderson", tenant: "tenant" };
const voiceStemUrl = (language: Lang, who: string) => `/voiceover/cue-timed/${voiceLanguageFolder(language)}/${STEM_FILE[who]}.wav`;
type EndCardCopy = { line1: string; line2: string; line3: string };
type Mp4ExportStatus = { language: Lang; time: number; phase: "preparing" | "rendering" | "finalizing" };

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawEndCard(ctx: CanvasRenderingContext2D, copy: EndCardCopy) {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, "rgba(0,0,0,0.72)");
  gradient.addColorStop(0.5, "rgba(20,17,10,0.88)");
  gradient.addColorStop(1, "rgba(0,0,0,0.82)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.font = '96px system-ui, "Apple Color Emoji", sans-serif';
  ctx.fillText("🏠🛻", W / 2, 650);

  ctx.fillStyle = "#fcd34d";
  ctx.font = "900 72px system-ui, sans-serif";
  const titleLines = wrapCanvasText(ctx, copy.line1, 900).slice(0, 2);
  const titleStart = 820 - (titleLines.length - 1) * 46;
  titleLines.forEach((line, index) => ctx.fillText(line, W / 2, titleStart + index * 92));

  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.font = "400 42px system-ui, sans-serif";
  const subLines = wrapCanvasText(ctx, copy.line2, 850).slice(0, 2);
  subLines.forEach((line, index) => ctx.fillText(line, W / 2, 1060 + index * 58));

  ctx.font = "700 34px system-ui, sans-serif";
  const ctaLines = wrapCanvasText(ctx, copy.line3, 820).slice(0, 2);
  const ctaWidth = Math.max(0, ...ctaLines.map((line) => ctx.measureText(line).width));
  const pillWidth = Math.min(900, ctaWidth + 92);
  const pillHeight = ctaLines.length > 1 ? 104 : 78;
  const pillX = (W - pillWidth) / 2;
  const pillY = ctaLines.length > 1 ? 1227 : 1240;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillWidth, pillHeight, 38);
  ctx.fillStyle = "#fbbf24";
  ctx.fill();
  ctx.fillStyle = "#111111";
  ctaLines.forEach((line, index) => ctx.fillText(line, W / 2, pillY + pillHeight / 2 + (index - (ctaLines.length - 1) / 2) * 40));
}

function createEndCardCanvas(copy: EndCardCopy) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create the end-card overlay canvas.");
  drawEndCard(ctx, copy);
  return canvas;
}

function renderOutputFrame(d: Director, time: number, showCard: boolean, endCardCanvas?: HTMLCanvasElement) {
  const overlay = showCard && time >= RETIMED_STORY_END ? endCardCanvas : undefined;
  d.render(Math.min(sourceTimeForTimeline(time), T.end), overlay);
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const voiceAudioRef = useRef<HTMLAudioElement>(null);
  const dirRef = useRef<Director | null>(null);
  const tRef = useRef(0);
  const playRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [voiceLoaded, setVoiceLoaded] = useState(false);
  const [voiceError, setVoiceError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [lang, setLang] = useState<Lang>("hi");
  const [shot, setShot] = useState("");
  const [showCard, setShowCard] = useState(true);
  const [card, setCard] = useState({ line1: "", line2: "Check the wheels before you sign. 🛞", line3: "Follow for the next town story" });
  const [rec, setRec] = useState<{ on: boolean; t: number }>({ on: false, t: 0 });
  const recSignal = useRef({ stop: false });
  const [mp4Export, setMp4Export] = useState<Mp4ExportStatus | null>(null);
  const [exportError, setExportError] = useState("");
  const mp4Signal = useRef({ stop: false });
  const draw = useCallback((time: number) => {
    const d = dirRef.current;
    if (!d) return;
    d.render(Math.min(sourceTimeForTimeline(time), T.end));
    setShot(d.shotName);
  }, []);

  useEffect(() => {
    if (dirRef.current || !canvasRef.current) return;
    const id = setTimeout(() => {
      const d = new Director(canvasRef.current!);
      dirRef.current = d;
      (window as unknown as Record<string, unknown>).__render = (time: number) => {
        d.render(time);
        return d.canvas.toDataURL("image/jpeg", 0.85);
      };
      (window as unknown as Record<string, unknown>).__setLang = (l: Lang) => d.setLang(l);
      (window as unknown as Record<string, unknown>).__dir = d;
      (window as unknown as Record<string, unknown>).__ready = true;
      d.render(0);
      setShot(d.shotName);
      setReady(true);
    }, 60);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    setCard((c) => ({ ...c, line1: TITLES[lang] }));
  }, [lang]);

  useEffect(() => {
    const audio = voiceAudioRef.current;
    if (!audio) return;
    setVoiceLoaded(false);
    setVoiceError(false);
    let initialized = false;
    const onCanPlay = () => {
      if (initialized) return;
      initialized = true;
      const duration = Number.isFinite(audio.duration) ? audio.duration : TOTAL;
      try {
        audio.currentTime = Math.min(tRef.current, duration);
      } catch {
        // The browser may not expose a seek target until its first audio frame is ready.
      }
      setVoiceLoaded(true);
      if (playRef.current) void audio.play().catch(() => setVoiceError(true));
    };
    const onError = () => {
      setVoiceLoaded(false);
      setVoiceError(true);
    };
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("error", onError);
    audio.preload = "auto";
    audio.src = `/voiceover/${lang === "hi" ? "hinglish" : "english"}/mix.wav`;
    audio.load();
    return () => {
      audio.pause();
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("error", onError);
    };
  }, [lang]);

  // playback loop
  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playRef.current) {
        const audio = voiceAudioRef.current;
        if (audio && !audio.paused && Number.isFinite(audio.currentTime)) tRef.current = audio.currentTime;
        else tRef.current += dt;
        if (tRef.current >= TOTAL || audio?.ended) {
          tRef.current = TOTAL;
          playRef.current = false;
          audio?.pause();
          setPlaying(false);
        }
        draw(tRef.current);
        setT(tRef.current);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ready, draw]);

  const seek = useCallback(
    (time: number) => {
      if (mp4Export) return;
      tRef.current = Math.max(0, Math.min(TOTAL, time));
      const audio = voiceAudioRef.current;
      if (audio && Number.isFinite(audio.duration)) {
        try {
          audio.currentTime = Math.min(tRef.current, audio.duration);
        } catch {
          // Keep the visual seek responsive if audio metadata is still loading.
        }
      }
      setT(tRef.current);
      draw(tRef.current);
    },
    [draw, mp4Export]
  );
  const toggle = useCallback(() => {
    if (mp4Export) return;
    const audio = voiceAudioRef.current;
    if (playRef.current) {
      playRef.current = false;
      audio?.pause();
      setPlaying(false);
      return;
    }
    if (!ready) return;
    if (tRef.current >= TOTAL - 0.01) {
      tRef.current = 0;
      setT(0);
    }
    playRef.current = true;
    setPlaying(true);
    if (audio && voiceLoaded && !voiceError) {
      try {
        audio.currentTime = Math.min(tRef.current, audio.duration || TOTAL);
      } catch {
        // canplay normally guarantees a seekable stream; play can still start at its current point.
      }
      void audio.play().catch(() => setVoiceError(true));
    }
  }, [ready, voiceLoaded, voiceError, mp4Export]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT" && (e.target as HTMLInputElement).type !== "range") return;
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      }
      if (e.code === "ArrowRight") seek(tRef.current + 1 / 30);
      if (e.code === "ArrowLeft") seek(tRef.current - 1 / 30);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [toggle, seek]);

  const changeLang = (l: Lang) => {
    if (l === lang || mp4Export) return;
    playRef.current = false;
    voiceAudioRef.current?.pause();
    setPlaying(false);
    setLang(l);
    dirRef.current?.setLang(l);
    draw(tRef.current);
  };

  const download = (blob: Blob, name: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    const revokeAfter = blob.type.startsWith("video/mp4") ? 60_000 : 4000;
    setTimeout(() => URL.revokeObjectURL(a.href), revokeAfter);
  };

  const recordMaster = async () => {
    const d = dirRef.current;
    if (!d || rec.on || mp4Export) return;
    playRef.current = false;
    voiceAudioRef.current?.pause();
    setPlaying(false);
    recSignal.current.stop = false;
    setRec({ on: true, t: 0 });
    const recordDuration = RETIMED_STORY_END + 0.4;
    const blob = await d.record((time) => setRec({ on: true, t: time }), recSignal.current, {
      duration: recordDuration,
      mapTime: sourceTimeForTimeline,
    });
    setRec({ on: false, t: 0 });
    download(blob, `kitchen-short-${lang}-1080x1920-silent.webm`);
    seek(0);
  };

  const exportMp4 = async (exportLanguage: Lang) => {
    const d = dirRef.current;
    if (!d || rec.on || mp4Export) return;
    if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined") {
      setExportError("This browser does not support WebCodecs H.264/Opus export. Try a current version of Chrome or Edge.");
      return;
    }

    const previewTime = tRef.current;
    const previewWasPlaying = playRef.current;
    const previewAudio = voiceAudioRef.current;
    const previewLanguage = lang;
    const exportCard = { ...card, line1: !card.line1 || card.line1 === TITLES[previewLanguage] ? TITLES[exportLanguage] : card.line1 };
    let decodeContext: AudioContext | null = null;
    let output: Output | null = null;
    let outputStarted = false;
    let outputFinalized = false;
    let canceled = false;
    const exportShadow = d.world.sun.shadow;
    const previewShadowMapSize = exportShadow.mapSize.clone();

    const setShadowMapSize = (width: number, height = width) => {
      exportShadow.map?.dispose();
      exportShadow.map = null;
      exportShadow.mapSize.set(width, height);
      d.renderer.shadowMap.needsUpdate = true;
    };

    playRef.current = false;
    previewAudio?.pause();
    setPlaying(false);
    mp4Signal.current.stop = false;
    setExportError("");
    setMp4Export({ language: exportLanguage, time: 0, phase: "preparing" });

    try {
      d.setLang(exportLanguage);
      // The preview uses a 4096² shadow map; a 1024² export map keeps dynamic shadows
      // while avoiding excessive per-frame cost and GPU memory during the full render.
      setShadowMapSize(1024);
      decodeContext = new AudioContext({ sampleRate: 24_000 });
      const response = await fetch(voiceMixUrl(exportLanguage));
      if (!response.ok) throw new Error("The selected language voice mix could not be loaded.");
      const audioBuffer = await decodeContext.decodeAudioData(await response.arrayBuffer());
      if (audioBuffer.duration < TOTAL - 0.2) {
        throw new Error(`The ${exportLanguage === "hi" ? "Hinglish" : "English"} mix is shorter than the ${TOTAL.toFixed(1)}s video timeline.`);
      }
      if (mp4Signal.current.stop) {
        canceled = true;
        setExportError("MP4 export cancelled.");
        return;
      }

      const [canEncodeH264, canEncodeOpus] = await Promise.all([
        canEncodeVideo("avc", { width: W, height: H, frameRate: 30, bitrate: 8_000_000, latencyMode: "realtime" }),
        canEncodeAudio("opus", { sampleRate: audioBuffer.sampleRate, numberOfChannels: audioBuffer.numberOfChannels, bitrate: 128_000 }),
      ]);
      if (!canEncodeH264 || !canEncodeOpus) {
        throw new Error("This browser cannot encode 1080×1920 H.264 video and Opus audio to MP4. Try a current version of Chrome or Edge.");
      }

      const target = new BufferTarget();
      output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
      const endCardCanvas = showCard ? createEndCardCanvas(exportCard) : undefined;
      const videoSource = new CanvasSource(d.renderer.domElement, {
        codec: "avc",
        bitrate: 8_000_000,
        latencyMode: "realtime",
        transform: { frameRate: 30 },
      });
      const audioSource = new AudioBufferSource({ codec: "opus", bitrate: 128_000 });
      output.addVideoTrack(videoSource, { frameRate: 30 });
      output.addAudioTrack(audioSource);
      await output.start();
      outputStarted = true;
      await audioSource.add(audioBuffer);

      const frameCount = Math.ceil(TOTAL * 30);
      for (let frame = 0; frame < frameCount; frame++) {
        if (mp4Signal.current.stop) {
          canceled = true;
          break;
        }
        const time = frame / 30;
        renderOutputFrame(d, time, showCard, endCardCanvas);
        await videoSource.add(time, Math.min(1 / 30, TOTAL - time));
        if (frame % 5 === 0) setMp4Export({ language: exportLanguage, time, phase: "rendering" });
      }

      if (canceled) {
        await output.cancel();
        outputStarted = false;
        setExportError("MP4 export cancelled.");
        return;
      }

      setMp4Export({ language: exportLanguage, time: TOTAL, phase: "finalizing" });
      await output.finalize();
      outputFinalized = true;
      const buffer = target.buffer;
      if (!buffer) throw new Error("The MP4 encoder returned an empty file.");
      const mimeType = await output.getMimeType();
      download(new Blob([buffer], { type: mimeType || "video/mp4" }), `kitchen-short-${exportLanguage === "hi" ? "hinglish" : "english"}-1080x1920-30fps.mp4`);
    } catch (error) {
      if (output && outputStarted && !outputFinalized) await output.cancel().catch(() => undefined);
      setExportError(error instanceof Error ? error.message : "The MP4 export failed.");
    } finally {
      if (decodeContext && decodeContext.state !== "closed") await decodeContext.close().catch(() => undefined);
      setShadowMapSize(previewShadowMapSize.x, previewShadowMapSize.y);
      d.setLang(previewLanguage);
      draw(previewTime);
      if (previewAudio && Number.isFinite(previewAudio.duration)) {
        try {
          previewAudio.currentTime = Math.min(previewTime, previewAudio.duration);
        } catch {
          // The preview remains paused if its track cannot be repositioned yet.
        }
      }
      if (previewWasPlaying && previewAudio && voiceLoaded && !voiceError) {
        playRef.current = true;
        setPlaying(true);
        void previewAudio.play().catch(() => setVoiceError(true));
      }
      setMp4Export(null);
    }
  };

  const exportJson = () => {
    const d = dirRef.current;
    if (!d) return;
    const data = {
      title: TITLES[lang],
      format: { width: 1080, height: 1920, fps: 30, durationSeconds: RETIMED_STORY_END, audio: "none (silent master; separate voice mix available)" },
      rig: "R6-style: Torso 2x2x1, Head 1.2, Arms/Legs 1x2x1. Joints: hip(y), torso(lean,twist,roll), head(pitch,yaw,roll), shoulders(fwd,out), hips(fwd,out)",
      note: "Native .rbxl export is not available from a browser build. Body and face animation, cameras and dialogue cues use source-story time; playback timing remaps dialogue-free spans to the faster final timeline.",
      playbackTimeRemap: { silenceSpeed: SILENCE_SPEED, sourceDurationSeconds: T.end + T.card, outputDurationSeconds: RETIMED_TOTAL, outputCues: RETIMED_CUES.map(({ id, start, end, who }) => ({ id, who, start, end })) },
      endCard: { ...card, showAfter: RETIMED_STORY_END, duration: RETIMED_TOTAL - RETIMED_STORY_END },
      ...d.story.dump(),
    };
    download(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }), `kitchen-short-${lang}-animation-data.json`);
  };

  const saveFrame = () => {
    canvasRef.current?.toBlob((b) => b && download(b, `frame-${t.toFixed(2)}s.png`));
  };

  const cardOn = showCard && t >= RETIMED_STORY_END - 0.001;
  const sourceT = sourceTimeForTimeline(t);
  const activeScene = SCENES.find((s) => sourceT >= s.t0 && sourceT < s.t1) ?? SCENES[SCENES.length - 1];

  return (
    <div className="min-h-screen bg-[#0d0f14] text-slate-200 flex flex-col">
      <audio ref={voiceAudioRef} preload="none" className="hidden" aria-hidden="true" />
      <header className="px-5 py-3 border-b border-white/10 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[240px]">
          <div className="text-[11px] uppercase tracking-[0.2em] text-amber-400/80">Roblox Town Story · Short · 9:16 · voice-synced preview</div>
          <h1 className="text-lg font-bold text-white">{TITLES[lang]}</h1>
        </div>
        <div className="flex rounded-lg overflow-hidden border border-white/15 text-sm">
          {(["hi", "en"] as Lang[]).map((l) => (
            <button key={l} onClick={() => changeLang(l)} disabled={!!mp4Export} className={`px-4 py-1.5 disabled:opacity-60 ${lang === l ? "bg-amber-400 text-black font-semibold" : "bg-white/5 hover:bg-white/10"}`}>
              {l === "hi" ? "Hinglish" : "English"}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-5 p-4 lg:p-5 items-start justify-center">
        {/* stage */}
        <section className="flex flex-col items-center gap-3 w-full lg:w-auto">
          <div className="relative bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10" style={{ width: "min(calc(78vh * 0.5625), 495px, 100%)", aspectRatio: "9/16", maxWidth: "100%" }}>
            <canvas ref={canvasRef} width={1080} height={1920} className="w-full h-full block" />
            {!ready && <div className="absolute inset-0 grid place-items-center text-sm text-slate-300 bg-[#0d0f14]">Building the town…</div>}
            {cardOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 bg-gradient-to-b from-black/70 via-[#14110a]/85 to-black/80 backdrop-blur-[2px]" data-overlay="end-card">
                <div className="text-4xl mb-2">🏠🛻</div>
                <div className="text-2xl sm:text-3xl font-black text-amber-300 leading-tight drop-shadow">{card.line1}</div>
                <div className="mt-4 text-base text-white/90">{card.line2}</div>
                <div className="mt-8 px-4 py-2 rounded-full bg-amber-400 text-black font-bold text-sm">{card.line3}</div>
              </div>
            )}
            {!playing && ready && t < 0.05 && !mp4Export && (
              <button onClick={toggle} disabled={!ready} className="absolute inset-0 m-auto w-20 h-20 rounded-full bg-white/90 text-black text-3xl grid place-items-center shadow-xl disabled:opacity-50" title={voiceError ? "Voice tracks unavailable; play the silent visual preview" : voiceLoaded ? "Play animation with synced voice" : "Voice tracks are loading; visual preview will play silently"}>▶</button>
            )}
          </div>
          {/* transport */}
          <div className="w-full" style={{ maxWidth: "min(78vh * 0.5625, 100%)" }}>
            <div className="flex items-center gap-3">
              <button onClick={toggle} disabled={!ready || !!mp4Export} title={voiceError ? "Voice tracks unavailable; visual preview is silent" : voiceLoaded ? "Play synced animation and voice" : "Voice tracks are loading; visual preview will play silently"} className="w-10 h-10 rounded-full bg-amber-400 text-black font-bold shrink-0 disabled:opacity-50">{playing ? "❚❚" : "▶"}</button>
              <div className="flex-1 relative">
                <input type="range" min={0} max={TOTAL} step={1 / 30} value={t} disabled={!!mp4Export} onChange={(e) => seek(parseFloat(e.target.value))} className="w-full accent-amber-400 disabled:opacity-50" />
                <div className="absolute -top-0.5 left-0 right-0 h-1 pointer-events-none">
                  {RETIMED_SCENES.slice(1).map((s) => (
                    <div key={s.n} className="absolute top-0 h-2 w-px bg-white/40" style={{ left: `${(s.t0 / TOTAL) * 100}%` }} />
                  ))}
                  <div className="absolute top-0 h-2 w-px bg-amber-300" style={{ left: `${(RETIMED_STORY_END / TOTAL) * 100}%` }} />
                </div>
              </div>
              <div className="text-xs tabular-nums text-slate-400 w-28 text-right">{fmt(t)} / {fmt(TOTAL)}</div>
            </div>
            <div className="mt-1 text-[11px] flex justify-between">
              <span className={voiceError ? "text-rose-300" : "text-amber-300/80"}>{voiceError ? "Synced voice tracks unavailable" : voiceLoaded ? "Voice audio synced to cue timing" : "Loading synced voice…"}</span>
              <span className="text-slate-500 truncate ml-2">{shot}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">Scene {activeScene.n} · {activeScene.name}</div>
          </div>
        </section>

        {/* side panel */}
        <aside className="w-full lg:w-[440px] flex flex-col gap-4">
          <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4">
            <h2 className="text-sm font-semibold text-white mb-2">Scenes</h2>
            <div className="grid grid-cols-2 gap-2">
              {RETIMED_SCENES.map((s) => (
                <button key={s.n} onClick={() => seek(s.t0)} disabled={!!mp4Export} className={`text-left text-xs rounded-lg px-3 py-2 border disabled:opacity-50 ${activeScene.n === s.n ? "border-amber-400 bg-amber-400/10" : "border-white/10 hover:bg-white/5"}`}>
                  <div className="font-semibold text-white">{s.n}. {s.name}</div>
                  <div className="text-slate-400">{fmt(s.t0)} – {fmt(s.t1)}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4">
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-sm font-semibold text-white">Dialogue cue sheet</h2>
              <span className="text-[11px] text-slate-500">voice cues aligned to animation</span>
            </div>
            <div className="max-h-[300px] overflow-y-auto pr-1 flex flex-col gap-2">
              {RETIMED_CUES.map((c) => {
                const on = t >= c.start && t <= c.end;
                return (
                  <button key={c.id} onClick={() => seek(c.start - 0.2)} disabled={!!mp4Export} className={`text-left rounded-lg p-2 border text-xs disabled:opacity-50 ${on ? "border-amber-400 bg-amber-400/10" : "border-white/10 hover:bg-white/5"}`}>
                    <div className="flex justify-between text-[11px] mb-0.5">
                      <span style={{ color: WHO_LABEL[c.who].color }} className="font-semibold">{WHO_LABEL[c.who].name}{c.who === "gupta" && ` (${lang === "hi" ? "Gupta Ji" : "Henderson"})`}</span>
                      <span className="text-slate-500 tabular-nums">{fmt(c.start)} → {fmt(c.end)} · {(c.end - c.start).toFixed(1)}s</span>
                    </div>
                    <div className="text-slate-200 leading-snug">{lang === "hi" ? c.hi : c.en}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-white">End card (separate overlay)</h2>
              <label className="text-xs flex items-center gap-1.5 text-slate-300">
                <input type="checkbox" checked={showCard} disabled={!!mp4Export} onChange={(e) => setShowCard(e.target.checked)} className="accent-amber-400 disabled:opacity-50" /> show after {fmt(RETIMED_STORY_END)}
              </label>
            </div>
            {(["line1", "line2", "line3"] as const).map((k) => (
              <input key={k} value={card[k]} disabled={!!mp4Export} onChange={(e) => setCard({ ...card, [k]: e.target.value })} className="w-full mb-1.5 bg-black/40 border border-white/10 rounded px-2 py-1 text-xs text-white disabled:opacity-50" />
            ))}
            <button onClick={() => seek(RETIMED_STORY_END)} disabled={!!mp4Export} className="text-xs text-amber-300 hover:underline disabled:opacity-50">Jump to last reaction + end card</button>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4">
            <h2 className="text-sm font-semibold text-white mb-2">Export</h2>
            <div className="flex flex-col gap-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => void exportMp4("en")} disabled={!ready || rec.on || !!mp4Export} className="rounded-lg bg-amber-400 text-black font-semibold py-2 disabled:opacity-50">
                  {mp4Export?.language === "en" ? "Exporting English…" : "Download English MP4"}
                </button>
                <button onClick={() => void exportMp4("hi")} disabled={!ready || rec.on || !!mp4Export} className="rounded-lg bg-amber-400 text-black font-semibold py-2 disabled:opacity-50">
                  {mp4Export?.language === "hi" ? "Exporting Hinglish…" : "Download Hinglish MP4"}
                </button>
              </div>
              <p className="text-center text-[11px] text-slate-400">Full animation + matching dialogue · portrait HD 1080×1920 · 30 fps · MP4</p>
              {mp4Export && (
                <div className="rounded-lg border border-amber-400/30 bg-amber-400/5 px-3 py-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-amber-100">
                      {mp4Export.phase === "preparing" ? "Preparing MP4…" : mp4Export.phase === "finalizing" ? "Finalizing MP4…" : `Rendering ${mp4Export.language === "hi" ? "Hinglish" : "English"} · ${fmt(mp4Export.time)} / ${fmt(TOTAL)}`}
                    </span>
                    <button onClick={() => (mp4Signal.current.stop = true)} disabled={mp4Export.phase === "finalizing"} className="shrink-0 rounded border border-white/20 px-2 py-1 text-slate-200 hover:bg-white/10 disabled:opacity-50">Cancel</button>
                  </div>
                  {mp4Export.phase === "rendering" && <div className="mt-2 h-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-amber-400 transition-[width]" style={{ width: `${Math.min(100, (mp4Export.time / TOTAL) * 100)}%` }} /></div>}
                </div>
              )}
              {exportError && <p role="alert" className="rounded-lg border border-rose-400/30 bg-rose-400/5 px-3 py-2 text-rose-200">{exportError}</p>}
              <a href={voiceMixUrl(lang)} download={`kitchen-short-${lang}-voice-mix.wav`} className="rounded-lg border border-amber-400/60 text-amber-200 hover:bg-amber-400/10 text-center py-2">Download synced dialogue mix (WAV)</a>
              <details className="rounded-lg border border-white/10 px-3 py-2">
                <summary className="cursor-pointer text-slate-200">Cue-timed character WAVs (source timeline)</summary>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {Object.entries(WHO_LABEL).map(([who, character]) => (
                    <a key={who} href={voiceStemUrl(lang, who)} download={`kitchen-short-${voiceLanguageFolder(lang)}-${STEM_FILE[who]}-cue-timed.wav`} className="rounded border border-white/10 px-2 py-1.5 text-slate-300 hover:bg-white/5">{character.name}</a>
                  ))}
                </div>
                <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Each 109.4s WAV contains dialogue only—no music or SFX—and preserves source cue starts, internal pauses, and silence. Takes are not time-compressed to fit cue-window ends; check the timing report before layering across speakers.</p>
              </details>
              <button onClick={recordMaster} disabled={rec.on || !ready || !!mp4Export} className="rounded-lg border border-white/20 py-2 text-slate-200 disabled:opacity-50">
                {rec.on ? `Recording… ${rec.t.toFixed(1)}s / ${RETIMED_STORY_END.toFixed(1)}s` : "Record silent master (WebM)"}
              </button>
              {rec.on && <button onClick={() => (recSignal.current.stop = true)} className="rounded-lg border border-white/20 py-1.5">Stop</button>}
              <div className="flex gap-2">
                <button onClick={exportJson} disabled={!!mp4Export} className="flex-1 rounded-lg border border-white/20 hover:bg-white/5 py-2 disabled:opacity-50">Animation data (JSON)</button>
                <button onClick={saveFrame} disabled={!!mp4Export} className="flex-1 rounded-lg border border-white/20 hover:bg-white/5 py-2 disabled:opacity-50">Save frame (PNG)</button>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Each MP4 export renders every frame at 1080×1920 and 30 fps with the matching English or Hinglish mix and current end-card setting. Hardware acceleration is strongly recommended; full-resolution processing may take several minutes on slower devices and much longer with software rendering. Keep this tab open until the download begins. The synced mix follows the retimed preview; the separate dialogue-only character WAVs keep their original cue starts on the 109.4s source timeline. Face mouth flaps use the animation cue windows. A native Roblox Studio file cannot be written from a browser; the JSON holds the rig, face, camera and cue data for rebuilding it there.
              </p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
