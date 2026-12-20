import { useCallback, useEffect, useRef, useState } from "react";
import { Stage } from "./engine/stage";
import { AudioEngine, ambienceCues, renderSfxWav } from "./engine/audio";
import { DIALOGUE, dialogueEnd, SFX_BASE, SHOTS, shotAt, type SfxCue, type VoiceLanguage } from "./story/story";
import { bakeAnimation, dialogueCsv, dialogueSrt, download, sfxCsv } from "./story/exports";

const DURATION = 75;
type VideoFormat = "mp4" | "webm";
const VIDEO_MIME_CANDIDATES: Record<VideoFormat, string[]> = {
  mp4: [
    'video/mp4;codecs="avc1.64001F,mp4a.40.2"',
    'video/mp4;codecs="avc1.4D401F,mp4a.40.2"',
    'video/mp4;codecs="avc1.42E01F,mp4a.40.2"',
    "video/mp4",
  ],
  webm: ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"],
};
function supportedVideoMime(format: VideoFormat): string | null {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return null;
  return VIDEO_MIME_CANDIDATES[format].find((mime) => MediaRecorder.isTypeSupported(mime)) ?? (format === "webm" ? "video/webm" : null);
}
async function hasExpectedVideoContainer(blob: Blob, format: VideoFormat): Promise<boolean> {
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  if (format === "mp4") return bytes.length >= 8 && String.fromCharCode(...bytes.subarray(4, 8)) === "ftyp";
  return bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
}
const RES: Record<string, [number, number]> = {
  "Preview 540×960": [540, 960],
  "HD 720×1280": [720, 1280],
  "Full HD 1080×1920": [1080, 1920],
  "Target 1440×2560": [1440, 2560],
};

declare global {
  interface Window {
    __stage?: Stage;
    __render?: (t: number) => void;
  }
}

function fmt(t: number) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}

function storedPercent(key: string, fallback: number, max: number) {
  if (typeof window === "undefined") return fallback;
  try {
    const stored = window.localStorage.getItem(key);
    if (stored === null) return fallback;
    const value = Number(stored);
    return Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const audio = useRef(new AudioEngine());
  const tRef = useRef(0);
  const playRef = useRef(false);
  const audioLoadingRef = useRef(false);
  const exportingRef = useRef(false);
  const batchExportQueueRef = useRef<VoiceLanguage[]>([]);
  const startExportRef = useRef<((lang: VoiceLanguage, format: VideoFormat, batchContinuation?: boolean) => Promise<boolean>) | null>(null);
  const lastRef = useRef(0);
  const exportRef = useRef<{
    rec: MediaRecorder;
    chunks: Blob[];
    videoStream: MediaStream;
    fileName: string;
    mimeType: string;
    format: VideoFormat;
    restoreSize: [number, number];
    restoreVoiceLang: VoiceLanguage;
  } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [err, setErr] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [lang, setLang] = useState<"hinglish" | "english" | "off">("english");
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>("english");
  const [sfx, setSfx] = useState(true);
  const [voice, setVoice] = useState(true);
  const [sfxGainPct, setSfxGainPct] = useState(() => storedPercent("only-one-who-moved.sfxGain", 20, 100));
  const [voiceGainPct, setVoiceGainPct] = useState(() => storedPercent("only-one-who-moved.voiceGain", 115, 150));
  const [quality, setQuality] = useState<"cinematic" | "fast">("cinematic");
  const [director, setDirector] = useState(false);
  const [res, setRes] = useState("HD 720×1280");
  const [cues, setCues] = useState<SfxCue[]>([]);
  const [busy, setBusy] = useState("");
  const [taskError, setTaskError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [batchExporting, setBatchExporting] = useState(false);
  const [batchProgress, setBatchProgress] = useState("");
  const [fps, setFps] = useState(0);
  const mp4Supported = supportedVideoMime("mp4") !== null;
  const webmSupported = supportedVideoMime("webm") !== null;

  const draw = useCallback((tt: number) => {
    const st = stageRef.current;
    if (!st) return;
    st.setDialogueLang(audio.current.lang);
    st.renderAt(Math.min(tt, DURATION - 0.001));
  }, []);

  // ---- boot the 3D stage ----
  useEffect(() => {
    let dead = false;
    const id = setTimeout(() => {
      try {
        const st = new Stage(canvasRef.current!);
        stageRef.current = st;
        window.__stage = st;
        window.__render = (tt: number) => {
          tRef.current = tt;
          draw(tt);
        };
        const steps = st.collectFootsteps();
        const all = [...SFX_BASE, ...steps, ...ambienceCues()];
        audio.current.setCues(all);
        setCues(all);
        draw(0);
        if (!dead) setStatus("ready");
      } catch (e) {
        console.error(e);
        setErr(String(e));
        setStatus("error");
      }
    }, 60);
    return () => {
      dead = true;
      clearTimeout(id);
    };
  }, [draw]);

  // ---- render loop ----
  useEffect(() => {
    if (status !== "ready") return;
    let raf = 0;
    let acc = 0,
      frames = 0,
      lastUi = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - lastRef.current) / 1000, 0.1);
      lastRef.current = now;
      if (playRef.current) {
        const audioTime = audio.current.getTimelineTime();
        tRef.current = audioTime === null ? tRef.current + dt : Math.min(audioTime, DURATION);
        if (tRef.current >= DURATION) {
          tRef.current = DURATION;
          playRef.current = false;
          setPlaying(false);
          audio.current.stop();
          if (exportRef.current) finishExport();
        }
      }
      if (playRef.current || stageRef.current?.director) draw(tRef.current);
      acc += dt;
      frames++;
      if (now - lastUi > 120) {
        setT(tRef.current);
        lastUi = now;
        if (acc > 0.5) {
          setFps(Math.round(frames / acc));
          acc = 0;
          frames = 0;
        }
      }
    };
    raf = requestAnimationFrame((n) => {
      lastRef.current = n;
      loop(n);
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, draw]);

  const play = async () => {
    if (audioLoadingRef.current || exportingRef.current || batchExporting) return;
    if (tRef.current >= DURATION - 0.05) tRef.current = 0;
    audioLoadingRef.current = true;
    setAudioLoading(true);
    try {
      await audio.current.playFrom(tRef.current, voiceLang);
      setVoiceError("");
      playRef.current = true;
      setPlaying(true);
    } catch (error) {
      console.error("Could not load synchronized dialogue voices", error);
      setVoiceError(error instanceof Error ? error.message : "Could not load dialogue voices.");
    } finally {
      audioLoadingRef.current = false;
      setAudioLoading(false);
    }
  };
  const pause = () => {
    playRef.current = false;
    setPlaying(false);
    audio.current.stop();
  };
  const seek = (v: number) => {
    tRef.current = v;
    setT(v);
    draw(v);
    if (playRef.current) {
      void audio.current.playFrom(v, voiceLang).catch((error: unknown) => {
        console.error("Could not seek synchronized dialogue", error);
        setVoiceError(error instanceof Error ? error.message : "Could not load dialogue voices.");
      });
    }
  };

  useEffect(() => {
    audio.current.setSfx(sfx);
  }, [sfx]);
  useEffect(() => {
    audio.current.setSfxGain(sfxGainPct / 100);
    try { window.localStorage.setItem("only-one-who-moved.sfxGain", String(sfxGainPct)); } catch { /* storage may be blocked */ }
  }, [sfxGainPct]);
  useEffect(() => {
    audio.current.setVoiceGain(voiceGainPct / 100);
    try { window.localStorage.setItem("only-one-who-moved.voiceGain", String(voiceGainPct)); } catch { /* storage may be blocked */ }
  }, [voiceGainPct]);
  useEffect(() => {
    const changed = audio.current.lang !== voiceLang || audio.current.voiceOn !== voice;
    audio.current.lang = voiceLang;
    audio.current.setVoice(voice);
    if (!changed) return;
    if (!playRef.current) {
      draw(tRef.current);
      return;
    }
    playRef.current = false;
    setPlaying(false);
    audio.current.stop();
    audioLoadingRef.current = true;
    setAudioLoading(true);
    void audio.current.playFrom(tRef.current, voiceLang).then(() => {
      setVoiceError("");
      playRef.current = true;
      setPlaying(true);
    }).catch((error: unknown) => {
      console.error("Could not switch dialogue voice", error);
      setVoiceError(error instanceof Error ? error.message : "Could not load dialogue voices.");
    }).finally(() => {
      audioLoadingRef.current = false;
      setAudioLoading(false);
    });
  }, [voice, voiceLang, draw]);
  useEffect(() => {
    stageRef.current?.setQuality(quality);
    if (!playRef.current) draw(tRef.current);
  }, [quality, draw, status]);
  useEffect(() => {
    stageRef.current?.setDirector(director);
    if (!playRef.current) draw(tRef.current);
  }, [director, draw, status]);
  useEffect(() => {
    const st = stageRef.current;
    if (!st) return;
    const [w, h] = RES[res];
    st.resize(w, h);
    if (!playRef.current) draw(tRef.current);
  }, [res, status, draw]);

  // ---- video export (HD 720×1280, real-time 30 fps, synchronized dialogue and SFX) ----
  const startExport = async (exportLang: VoiceLanguage, format: VideoFormat = "webm", batchContinuation = false): Promise<boolean> => {
    const st = stageRef.current;
    if (!st || exportingRef.current || audioLoadingRef.current || busy || (batchExporting && !batchContinuation)) return false;
    const mime = supportedVideoMime(format);
    if (!mime) {
      setTaskError(format === "mp4"
        ? "This browser cannot record MP4 directly. Use a browser with MediaRecorder MP4/H.264 support, or choose the WebM export below."
        : "This browser does not support MediaRecorder video export.");
      return false;
    }
    exportingRef.current = true;
    pause();
    setDirector(false);
    st.setDirector(false);
    setTaskError("");
    setExporting(true);
    const a = audio.current;
    const restoreSize = RES[res];
    const restoreVoiceLang = voiceLang;
    let videoStream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    try {
      await a.preloadVoices(exportLang);
      st.resize(...RES["HD 720×1280"]);
      a.lang = exportLang;
      tRef.current = 0;
      draw(0);
      videoStream = st.canvas.captureStream(30);
      const mixed = new MediaStream([...videoStream.getVideoTracks(), ...a.rec.stream.getAudioTracks()]);
      recorder = new MediaRecorder(mixed, { mimeType: mime, videoBitsPerSecond: 24_000_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      exportRef.current = {
        rec: recorder,
        chunks,
        videoStream,
        fileName: `the-only-one-who-moved_${exportLang}_${format}_hd_30fps.${format}`,
        mimeType: recorder.mimeType || mime,
        format,
        restoreSize,
        restoreVoiceLang,
      };
      recorder.start(250);
      await a.playFrom(0, exportLang);
      setVoiceError("");
      playRef.current = true;
      setPlaying(true);
      return true;
    } catch (error) {
      console.error("Could not export synchronized voice track", error);
      exportRef.current = null;
      playRef.current = false;
      setPlaying(false);
      a.stop();
      if (recorder && recorder.state !== "inactive") {
        try { recorder.stop(); } catch { /* recorder already stopped */ }
      }
      videoStream?.getTracks().forEach((track) => track.stop());
      a.lang = restoreVoiceLang;
      st.resize(...restoreSize);
      draw(tRef.current);
      exportingRef.current = false;
      setExporting(false);
      const message = error instanceof Error ? error.message : "Could not prepare voice audio for export.";
      setVoiceError(message);
      setTaskError(message);
      return false;
    }
  };
  startExportRef.current = startExport;

  const finishExport = () => {
    const ex = exportRef.current;
    if (!ex) return;
    exportRef.current = null;
    ex.rec.onstop = () => {
      void (async () => {
        let nextLanguage = batchExportQueueRef.current.shift();
        let outputValid = false;
        const contentType = `video/${ex.format}`;
        try {
          if (!ex.mimeType.toLowerCase().startsWith(contentType)) {
            throw new Error(`The browser reported ${ex.mimeType || "an unknown media type"} instead of ${contentType}; no file was downloaded.`);
          }
          const blob = new Blob(ex.chunks, { type: contentType });
          if (!await hasExpectedVideoContainer(blob, ex.format)) {
            throw new Error(`The browser output was not a valid ${ex.format.toUpperCase()} container, so no mislabeled file was downloaded.`);
          }
          download(ex.fileName, blob, contentType);
          outputValid = true;
        } catch (error) {
          console.error("Could not validate or download rendered video", error);
          setTaskError(error instanceof Error ? error.message : "Could not validate or download rendered video.");
        }
        if (!outputValid) {
          nextLanguage = undefined;
          batchExportQueueRef.current = [];
        }
        ex.videoStream.getTracks().forEach((track) => track.stop());
        const st = stageRef.current;
        if (st) {
          st.resize(...ex.restoreSize);
          audio.current.lang = ex.restoreVoiceLang;
          draw(tRef.current);
        }
        exportingRef.current = false;
        setExporting(false);
        if (nextLanguage) {
          setBatchProgress(`Rendering ${nextLanguage === "english" ? "English" : "Hinglish"} MP4 (2 of 2)…`);
          window.setTimeout(() => {
            const startNext = startExportRef.current;
            if (!startNext) {
              batchExportQueueRef.current = [];
              setBatchExporting(false);
              setBatchProgress("");
              return;
            }
            void startNext(nextLanguage, "mp4", true).then((started) => {
              if (!started) {
                batchExportQueueRef.current = [];
                setBatchExporting(false);
                setBatchProgress("");
              }
            });
          }, 120);
        } else {
          setBatchExporting(false);
          setBatchProgress("");
        }
      })();
    };
    setTimeout(() => {
      if (ex.rec.state !== "inactive") ex.rec.stop();
    }, 400);
  };

  const startBothExports = async () => {
    if (status !== "ready" || exportingRef.current || audioLoadingRef.current || batchExporting || busy) return;
    if (!mp4Supported) {
      setTaskError("MP4 recording is unavailable in this browser. Use the separate WebM export buttons, or open the app in a browser with MediaRecorder MP4/H.264 support.");
      return;
    }
    batchExportQueueRef.current = ["hinglish"];
    setTaskError("");
    setVoiceError("");
    setBatchExporting(true);
    setBatchProgress("Rendering English MP4 (1 of 2)…");
    const started = await startExport("english", "mp4", true);
    if (!started) {
      batchExportQueueRef.current = [];
      setBatchExporting(false);
      setBatchProgress("");
    }
  };

  const job = async (name: string, fn: () => Promise<void> | void) => {
    if (exportingRef.current || batchExporting || busy) return;
    setBusy(name);
    setTaskError("");
    await new Promise((r) => setTimeout(r, 30));
    try {
      await fn();
    } catch (error) {
      console.error(`Export task failed: ${name}`, error);
      setTaskError(error instanceof Error ? error.message : "Export task failed.");
    } finally {
      setBusy("");
    }
  };

  const shot = shotAt(Math.min(t, DURATION - 0.001));
  const activeCue = [...DIALOGUE].reverse().find((c) => t >= c.t0 && t < dialogueEnd(c, voiceLang) + 0.25) ?? null;
  const cue = lang === "off" ? null : activeCue;
  const [w, h] = RES[res];

  return (
    <div className="min-h-screen bg-[#0b0d10] text-zinc-200 selection:bg-amber-400/30">
      <header className="border-b border-white/10 px-5 py-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-lg font-semibold tracking-wide text-amber-200">THE ONLY ONE WHO MOVED</h1>
        <span className="text-xs text-zinc-400">Full 3D animated short · 75 s · 26 shots · 9:16 · live 3D scene (three.js)</span>
        {status === "ready" && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void startExport("english", "mp4")} disabled={!mp4Supported || exporting || batchExporting || audioLoading || Boolean(busy)} title="Render and download only the English HD 720×1280 MP4 at 30 fps" className="rounded-md bg-amber-300 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50">⬇ Download English MP4</button>
            <button type="button" onClick={() => void startExport("hinglish", "mp4")} disabled={!mp4Supported || exporting || batchExporting || audioLoading || Boolean(busy)} title="Render and download only the Hinglish HD 720×1280 MP4 at 30 fps" className="rounded-md bg-amber-300 px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50">⬇ Download Hinglish MP4</button>
            <button type="button" onClick={startBothExports} disabled={!mp4Supported || exporting || batchExporting || audioLoading || Boolean(busy)} title="Render and download separate English and Hinglish HD 720×1280 MP4s at 30 fps" className="rounded-md border border-white/20 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50">
              {batchExporting ? "Rendering both…" : mp4Supported ? "Download both" : "MP4 unavailable"}
            </button>
          </div>
        )}
        {status === "ready" && <span className="ml-auto text-xs text-zinc-500 tabular-nums">{fps ? `${fps} fps` : ""} · {w}×{h}</span>}
      </header>

      <main className="mx-auto grid max-w-[1280px] gap-6 p-4 lg:grid-cols-[minmax(320px,430px)_1fr]">
        {/* ---------------- player ---------------- */}
        <section className="mx-auto w-full max-w-[430px]">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl shadow-black/60" style={{ aspectRatio: "9 / 16" }}>
            <canvas ref={canvasRef} className="h-full w-full" style={{ display: "block" }} />
            {status === "loading" && (
              <div className="absolute inset-0 grid place-items-center bg-black/80 text-center text-sm text-zinc-300">
                <div>
                  <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-amber-300/30 border-t-amber-300" />
                  Building 3D scenes, rigs & footstep map…
                </div>
              </div>
            )}
            {status === "error" && <div className="absolute inset-0 grid place-items-center bg-black p-6 text-center text-sm text-red-300">WebGL could not start: {err}</div>}
            {status === "ready" && (
              <>
                <div className="pointer-events-none absolute left-3 top-3 rounded bg-black/55 px-2 py-1 text-[10px] uppercase tracking-widest text-amber-200/90 backdrop-blur">
                  Shot {String(shot.n).padStart(2, "0")} · {shot.title}
                </div>
                {cue && (
                  <div className="pointer-events-none absolute inset-x-3 bottom-14 text-center">
                    <span className="inline-block rounded-md bg-black/70 px-3 py-1.5 text-[15px] leading-snug text-white shadow backdrop-blur">
                      <span className={`mr-1.5 text-[11px] font-semibold uppercase ${cue.speaker === "NARRATOR" ? "text-amber-200" : cue.speaker === "LEO" ? "text-sky-300" : "text-emerald-300"}`}>
                        {cue.speaker}
                        {cue.kind === "VO" ? " VO" : cue.kind === "MOUTHED" ? " (silent)" : ""}
                      </span>
                      <span className={cue.kind === "VO" ? "italic" : ""}>{lang === "hinglish" ? cue.hinglish : cue.english}</span>
                    </span>
                  </div>
                )}
                {!playing && !exporting && !batchExporting && !audioLoading && (
                  <button onClick={play} className="absolute inset-0 grid place-items-center bg-black/10 transition hover:bg-black/25" aria-label="Play">
                    <span className="grid h-16 w-16 place-items-center rounded-full bg-amber-300/90 text-black shadow-lg">
                      <svg viewBox="0 0 24 24" className="h-7 w-7 translate-x-0.5" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                    </span>
                  </button>
                )}
                {exporting && <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded bg-red-600/90 px-2 py-1 text-[10px] font-semibold uppercase tracking-widest"><span className="h-2 w-2 animate-pulse rounded-full bg-white" />REC</div>}
              </>
            )}
          </div>

          {/* transport */}
          <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="relative">
              <input type="range" min={0} max={DURATION} step={0.01} value={t} onChange={(e) => seek(parseFloat(e.target.value))} disabled={status !== "ready" || exporting || batchExporting || audioLoading} className="relative z-10 h-2 w-full cursor-pointer appearance-none rounded bg-transparent accent-amber-300 disabled:cursor-wait" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-white/10">
                {SHOTS.map((s) => (
                  <div key={s.n} className="absolute top-0 h-full border-l border-black/70" style={{ left: `${(s.t0 / DURATION) * 100}%`, width: `${((s.t1 - s.t0) / DURATION) * 100}%`, background: s.scene === "crossing" ? "#d6a516aa" : s.scene === "lunch" ? "#d9683faa" : "#4d8fc9aa" }} />
                ))}
              </div>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <button onClick={playing ? pause : play} disabled={status !== "ready" || exporting || batchExporting || audioLoading} className="rounded-md bg-amber-300 px-4 py-1.5 text-sm font-semibold text-black disabled:opacity-40">{audioLoading ? "Loading audio…" : playing ? "Pause" : "Play"}</button>
              <button onClick={() => seek(0)} disabled={status !== "ready" || exporting || batchExporting || audioLoading} className="rounded-md border border-white/15 px-3 py-1.5 text-sm hover:bg-white/5 disabled:opacity-40">⏮ Start</button>
              <span className="ml-auto text-sm tabular-nums text-zinc-400">{fmt(t)} / 1:15.0</span>
            </div>
            <div className="mt-2 flex gap-3 text-[10px] uppercase tracking-wider text-zinc-500">
              <span><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: "#d6a516" }} />Crossing</span>
              <span><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: "#d9683f" }} />Childhood lunch</span>
              <span><i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: "#4d8fc9" }} />School</span>
            </div>
          </div>
        </section>

        {/* ---------------- side panel ---------------- */}
        <section className="space-y-4">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-widest text-amber-200">Shot {String(shot.n).padStart(2, "0")} — {shot.title}</h2>
              <span className="text-xs tabular-nums text-zinc-500">{shot.t0}–{shot.t1}s · {shot.scene}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-zinc-300">{shot.desc}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">Playback</h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span>Subtitles</span>
                  <div className="flex overflow-hidden rounded-md border border-white/15 text-xs">
                    {(["english", "hinglish", "off"] as const).map((l) => (
                      <button key={l} onClick={() => setLang(l)} disabled={exporting || batchExporting} className={`px-2.5 py-1 capitalize disabled:cursor-wait disabled:opacity-50 ${lang === l ? "bg-amber-300 text-black" : "hover:bg-white/5"}`}>{l}</button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Dialogue audio</span>
                  <div className="flex overflow-hidden rounded-md border border-white/15 text-xs">
                    {(["english", "hinglish"] as const).map((l) => (
                      <button key={l} onClick={() => setVoiceLang(l)} disabled={exporting || batchExporting || audioLoading} className={`px-2.5 py-1 capitalize disabled:cursor-wait disabled:opacity-50 ${voiceLang === l ? "bg-amber-300 text-black" : "hover:bg-white/5"}`}>{l}</button>
                    ))}
                  </div>
                </div>
                <Toggle label="SFX / ambience" v={sfx} set={setSfx} disabled={exporting || batchExporting || audioLoading} />
                <RangeControl label="Effects level" value={sfxGainPct} max={100} onChange={setSfxGainPct} disabled={exporting || batchExporting || audioLoading} />
                <Toggle label="Dialogue voices" v={voice} set={setVoice} disabled={exporting || batchExporting || audioLoading} />
                <RangeControl label="Dialogue level" value={voiceGainPct} max={150} onChange={setVoiceGainPct} disabled={exporting || batchExporting || audioLoading} />
                <button type="button" onClick={() => { setVoiceGainPct(115); setSfxGainPct(20); }} disabled={exporting || batchExporting || audioLoading} className="text-left text-[11px] text-amber-200/80 underline decoration-white/20 underline-offset-2 hover:text-amber-100 disabled:opacity-40">Reset mix to balanced defaults</button>
                {voiceError && <p role="alert" className="text-xs text-red-300">Dialogue audio: {voiceError}</p>}
                <Toggle label="Director camera (orbit the live 3D scene)" v={director} set={setDirector} disabled={exporting || batchExporting || audioLoading} />
                <div className="flex items-center justify-between gap-2">
                  <span>Render quality</span>
                  <select disabled={exporting || batchExporting || audioLoading} value={quality} onChange={(e) => setQuality(e.target.value as "cinematic" | "fast")} className="rounded-md border border-white/15 bg-zinc-900 px-2 py-1 text-xs disabled:opacity-50">
                    <option value="cinematic">Cinematic (AO + MSAA + grade)</option>
                    <option value="fast">Fast (MSAA + grade)</option>
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Resolution</span>
                  <select disabled={exporting || batchExporting || audioLoading} value={res} onChange={(e) => setRes(e.target.value)} className="rounded-md border border-white/15 bg-zinc-900 px-2 py-1 text-xs disabled:opacity-50">
                    {Object.keys(RES).map((k) => <option key={k}>{k}</option>)}
                  </select>
                </div>
              </div>
              {director && <p className="mt-3 text-xs text-amber-200/80">Drag to orbit, scroll to zoom, right-drag to pan — the characters, props and sets are real geometry, so you can see every side of them while the animation plays.</p>}
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">Deliverables</h3>
              <div className="grid grid-cols-1 gap-2 text-sm">
                <Btn onClick={startBothExports} disabled={!mp4Supported || status !== "ready" || exporting || batchExporting || audioLoading || Boolean(busy)} busy={batchExporting}>
                  {batchExporting ? batchProgress : "Download both latest MP4s separately (English + Hinglish · HD 720×1280 · 30 fps)"}
                </Btn>
                <div className="grid grid-cols-2 gap-2">
                  <Btn onClick={() => startExport("english", "mp4")} disabled={!mp4Supported || status !== "ready" || exporting || batchExporting || audioLoading || Boolean(busy)} busy={exporting && !batchExporting}>⬇ Download English MP4 · HD 30 fps</Btn>
                  <Btn onClick={() => startExport("hinglish", "mp4")} disabled={!mp4Supported || status !== "ready" || exporting || batchExporting || audioLoading || Boolean(busy)} busy={exporting && !batchExporting}>⬇ Download Hinglish MP4 · HD 30 fps</Btn>
                </div>
                <p className="text-[11px] leading-relaxed text-zinc-500">Creates separate 75-second MP4 files at 720×1280/30 fps, using the current dialogue and SFX mix settings. The combined button renders English, then Hinglish; your browser may ask to allow both downloads.</p>
                {!mp4Supported && <p role="status" className="text-xs text-amber-200">This browser does not report native MP4/H.264 recording support. Use the WebM compatibility exports below, or open the app in a browser with MP4 MediaRecorder support.</p>}
                <div className="mt-1 border-t border-white/10 pt-2">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">WebM compatibility exports</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Btn onClick={() => startExport("english", "webm")} disabled={!webmSupported || status !== "ready" || exporting || batchExporting || audioLoading || Boolean(busy)} busy={exporting && !batchExporting}>English WebM · HD 30 fps</Btn>
                    <Btn onClick={() => startExport("hinglish", "webm")} disabled={!webmSupported || status !== "ready" || exporting || batchExporting || audioLoading || Boolean(busy)} busy={exporting && !batchExporting}>Hinglish WebM · HD 30 fps</Btn>
                  </div>
                </div>
                <Btn onClick={() => job("dialogueWav", async () => {
                  const blob = await audio.current.renderDialogueWav(voiceLang, DURATION);
                  download(`the-only-one-who-moved_${voiceLang}_dry_dialogue.wav`, blob, "audio/wav");
                })} busy={busy === "dialogueWav"} disabled={status !== "ready" || exporting || batchExporting || audioLoading}>Dry dialogue mix (WAV, 75 s · {voiceLang})</Btn>
                <Btn onClick={() => job("sfx", async () => download("sfx_track.wav", await renderSfxWav(cues, DURATION, audio.current.sfxOn ? audio.current.sfxGain : 0), "audio/wav"))} busy={busy === "sfx"} disabled={status !== "ready" || exporting || batchExporting || audioLoading}>Separate SFX track (WAV, 75 s)</Btn>
                {taskError && <p role="alert" className="text-xs text-red-300">Export: {taskError}</p>}
                <div className="grid grid-cols-2 gap-2">
                  <Btn onClick={() => { download("dialogue_hinglish.srt", dialogueSrt("hinglish")); download("dialogue_hinglish.csv", dialogueCsv("hinglish"), "text/csv"); }}>Hinglish cue sheet</Btn>
                  <Btn onClick={() => { download("dialogue_english.srt", dialogueSrt("english")); download("dialogue_english.csv", dialogueCsv("english"), "text/csv"); }}>English cue sheet</Btn>
                </div>
                <Btn onClick={() => download("sfx_cue_sheet.csv", sfxCsv(cues), "text/csv")} disabled={status !== "ready"}>SFX cue sheet (CSV)</Btn>
                <Btn onClick={() => job("bake", () => { const d = bakeAnimation(stageRef.current!); download("baked_camera_and_motion_30fps.json", JSON.stringify(d), "application/json"); draw(tRef.current); })} busy={busy === "bake"} disabled={status !== "ready"}>Baked camera + character motion (JSON, 30 fps)</Btn>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">Shot list</h3>
            <div className="grid max-h-[340px] gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
              {SHOTS.map((s) => (
                <button key={s.n} onClick={() => seek(s.t0)} disabled={exporting || batchExporting || audioLoading} className={`flex items-baseline gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition ${shot.n === s.n ? "bg-amber-300/15 text-amber-100 ring-1 ring-amber-300/40" : "hover:bg-white/5"}`}>
                  <span className="w-5 shrink-0 tabular-nums text-zinc-500">{String(s.n).padStart(2, "0")}</span>
                  <span className="flex-1 truncate">{s.title}</span>
                  <span className="tabular-nums text-zinc-500">{s.t0}s</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-zinc-400">Dialogue cue list</h3>
              <span className="text-[10px] text-zinc-500">Click a cue to jump to it</span>
            </div>
            <div className="grid max-h-[300px] gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
              {DIALOGUE.map((c) => {
                const text = lang === "hinglish" || (lang === "off" && voiceLang === "hinglish") ? c.hinglish : c.english;
                const active = activeCue?.id === c.id;
                return (
                  <button key={c.id} type="button" onClick={() => seek(c.t0)} disabled={exporting || batchExporting || audioLoading} className={`rounded-md px-2 py-1.5 text-left transition disabled:opacity-40 ${active ? "bg-amber-300/15 ring-1 ring-amber-300/40" : "hover:bg-white/5"}`}>
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide">
                      <span className="font-semibold text-amber-200">{c.id}</span>
                      <span className="tabular-nums text-zinc-500">{fmt(c.t0)}</span>
                      <span className={c.speaker === "NARRATOR" ? "text-amber-200/80" : c.speaker === "LEO" ? "text-sky-300/80" : "text-emerald-300/80"}>{c.speaker}{c.kind === "VO" ? " · VO" : c.kind === "MOUTHED" ? " · SILENT" : ""}</span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-zinc-300">{text}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-relaxed text-zinc-400">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-400">How it's built</h3>
            <ul className="list-disc space-y-1 pl-4">
              <li>Everything on screen is live 3D geometry in one shared scene graph per location — characters, props, bus, windows and lights are the same objects from every camera. Use the director camera to orbit them.</li>
              <li>Characters are articulated Roblox-style rigs with two-bone IK on arms and legs, a distance-driven gait that keeps feet planted, procedural facial controls, blinking, breathing and eye-leads-head gaze.</li>
              <li>Time-freeze is a clock rule: affected objects (bus, wheel, paper, juice drop, students, program) run on a world clock that stops; Leo and Ben keep the real clock. Replay shots 19 &amp; 20 evaluate the very same animation functions from new cameras.</li>
              <li>Real planar reflection in the shop window, shadow-mapped sun, GTAO ambient occlusion, 4× MSAA, filmic tone-mapping and a shared grade keep exposure consistent across cuts.</li>
              <li>Audio improvements: independent dialogue and effects level controls (saved locally), peak limiting, a dry 48 kHz dialogue WAV export, and a clickable cue list for timing checks.</li>
              <li>Limitations: this is a browser-native 3D build (not a .blend/.fbx package); motion blur is not applied; video exports are real-time captures, so choose a resolution your GPU can hold at 30 fps. MP4 availability depends on the browser's MediaRecorder/H.264 support; WebM compatibility exports are also available. Dialogue follows the selected language track and current mix settings.</li>
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}

function Toggle({ label, v, set, disabled = false }: { label: string; v: boolean; set: (b: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <button type="button" role="switch" aria-label={label} aria-checked={v} disabled={disabled} onClick={() => set(!v)} className={`relative h-5 w-9 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${v ? "bg-amber-300" : "bg-white/15"}`}>
        <span aria-hidden="true" className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${v ? "left-[18px] !bg-black" : "left-0.5"}`} />
      </button>
    </div>
  );
}
function RangeControl({ label, value, max, onChange, disabled = false }: { label: string; value: number; max: number; onChange: (value: number) => void; disabled?: boolean }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between text-xs">
        <span>{label}</span>
        <span className="tabular-nums text-zinc-400">{value}%</span>
      </span>
      <input aria-label={label} type="range" min={0} max={max} step={5} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="h-2 w-full cursor-pointer appearance-none rounded accent-amber-300 disabled:cursor-wait disabled:opacity-40" />
    </label>
  );
}
function Btn({ children, onClick, disabled, busy }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled || busy} className="rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-left text-xs transition hover:bg-white/10 disabled:opacity-40">
      {busy ? "Working… " : ""}
      {children}
    </button>
  );
}
