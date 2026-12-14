import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FilmRenderer } from "../renderer/FilmRenderer";
import { AudioEngine } from "../audio/AudioEngine";
import { DURATION, EXPORT_H, EXPORT_W, FPS, LANGS, PREVIEW_H, PREVIEW_W, TOTAL_FRAMES, type Lang } from "../config";
import { LANGUAGES, checkMoney, type CharacterId } from "../data/languages";
import { SHOTS, shotAt } from "../timeline/shots";

declare global {
  interface Window {
    /** Render an exact frame at an exact resolution into the on-page canvas. */
    renderFrame: (frame: number, width: number, height: number) => void;
    setFilmLanguage: (l: Lang) => void;
    __film?: FilmRenderer; __filmReady?: boolean;
  }
}

const params = new URLSearchParams(typeof location !== "undefined" ? location.search : "");
const CAPTURE = params.get("capture") === "1";
const fmtTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;
const shotNameFor = (name: string, lang: Lang) => lang === "english"
  ? name.replace(/\bKabir\b/g, "Ethan").replace(/\bLeo\b/g, "Luke").replace(/\bRiya\b/g, "Grace")
  : name;
const alignedVideoBase = (audio: AudioEngine, lang: Lang, t0: number) => {
  const requestedAt = performance.now();
  return requestedAt + audio.start(lang, t0) * 1000;
};

export default function Player() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const film = useRef<FilmRenderer | null>(null);
  const audio = useRef(new AudioEngine());
  const [lang, setLang] = useState<Lang>((params.get("lang") as Lang) || "hinglish");
  const [frame, setFrame] = useState(Number(params.get("frame") || 0));
  const [playing, setPlaying] = useState(!CAPTURE && params.get("autoplay") !== "0");
  const [captions, setCaptions] = useState(params.get("captions") === "1");
  const [sound, setSound] = useState(false);
  const [exporting, setExporting] = useState<Lang | null>(null);
  const [exportProgress, setExportProgress] = useState(0);
  const [readyDownload, setReadyDownload] = useState<{ lang: Lang; url: string; filename: string; extension: string } | null>(null);
  const exportingRef = useRef(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState({ stretch: 0, speaking: "" });
  const clock = useRef({ base: performance.now(), t0: 0, playing: !CAPTURE && params.get("autoplay") !== "0" });
  const frameRef = useRef(frame); const langRef = useRef(lang);
  const dims = useRef({ w: CAPTURE ? Number(params.get("w") || EXPORT_W) : PREVIEW_W, h: CAPTURE ? Number(params.get("h") || EXPORT_H) : PREVIEW_H });

  useEffect(() => () => { if (readyDownload) URL.revokeObjectURL(readyDownload.url); }, [readyDownload]);

  const draw = useCallback((f: number) => {
    const fr = film.current; if (!fr) return;
    const s = fr.renderFrame(f, dims.current.w, dims.current.h);
    setInfo({ stretch: fr.maxStretch, speaking: s.speaking ?? "" });
  }, []);

  // ---- boot renderer ----
  useEffect(() => {
    if (!canvas.current) return;
    try {
      const fr = new FilmRenderer(canvas.current, { quality: CAPTURE ? "export" : "preview", preserveDrawingBuffer: CAPTURE });
      film.current = fr; fr.setLanguage(langRef.current);
      window.__film = fr;
      window.renderFrame = (f, w, h) => { dims.current = { w, h }; fr.renderFrame(f, w, h); };
      window.setFilmLanguage = (l) => { fr.setLanguage(l); langRef.current = l; setLang(l); };
      window.__filmReady = true; draw(frameRef.current);
    } catch (e) { setErr(String(e)); }
    return () => { film.current?.dispose(); film.current = null; window.__filmReady = false; };
  }, [draw]);

  // ---- playback loop (deterministic frame from clock; audio is scheduled from the same clock) ----
  useEffect(() => {
    if (CAPTURE) return;
    let raf = 0, last = -1;
    const tick = () => {
      if (exportingRef.current) { raf = requestAnimationFrame(tick); return; }
      const c = clock.current;
      if (c.playing) {
        let t = c.t0 + Math.max(0, (performance.now() - c.base) / 1000);
        if (t >= DURATION) { t = DURATION - 1 / FPS; c.playing = false; setPlaying(false); audio.current.stop(); }
        const f = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.floor(t * FPS)));
        frameRef.current = f;
      }
      if (frameRef.current !== last || film.current?.lang !== langRef.current) {
        last = frameRef.current; draw(last); setFrame(last);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [draw]);

  const seek = useCallback((f: number) => {
    if (exportingRef.current) return;
    const fr = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(f)));
    const t0 = fr / FPS;
    clock.current.t0 = t0; frameRef.current = fr;
    if (clock.current.playing && sound) clock.current.base = alignedVideoBase(audio.current, langRef.current, t0);
    else { clock.current.base = performance.now(); audio.current.stop(); }
    draw(fr); setFrame(fr);
  }, [draw, sound]);

  const setPlay = (p: boolean) => {
    if (exportingRef.current) return;
    const f = frameRef.current;
    if (p && f >= TOTAL_FRAMES - 1) { clock.current.t0 = 0; frameRef.current = 0; }
    clock.current.t0 = frameRef.current / FPS; clock.current.playing = p; setPlaying(p);
    if (p && sound) clock.current.base = alignedVideoBase(audio.current, langRef.current, clock.current.t0);
    else { clock.current.base = performance.now(); audio.current.stop(); }
  };
  const enableSound = async () => {
    try { await audio.current.enable(); audio.current.setMuted(false); setSound(true);
      if (clock.current.playing) { clock.current.t0 = frameRef.current / FPS; clock.current.base = alignedVideoBase(audio.current, langRef.current, clock.current.t0); }
    } catch (e) { setErr("Audio: " + e); }
  };
  const toggleSound = () => {
    if (exportingRef.current) return;
    if (!sound) return enableSound();
    const muted = !audio.current.muted; audio.current.setMuted(muted); setSound(!muted);
    if (muted) audio.current.stop();
    else if (clock.current.playing) {
      clock.current.t0 = frameRef.current / FPS;
      clock.current.base = alignedVideoBase(audio.current, langRef.current, clock.current.t0);
    }
  };
  const changeLang = (l: Lang) => {
    if (exportingRef.current) return;
    langRef.current = l; setLang(l); film.current?.setLanguage(l);
    if (clock.current.playing && sound) {
      clock.current.t0 = frameRef.current / FPS;
      clock.current.base = alignedVideoBase(audio.current, l, clock.current.t0);
    }
    draw(frameRef.current);
  };

  const exportVideo = async (targetLang: Lang) => {
    if (exportingRef.current) return;
    const fr = film.current, view = canvas.current;
    if (!fr || !view) { setErr("Video export: the renderer is not ready yet."); return; }
    if (typeof MediaRecorder === "undefined" || typeof view.captureStream !== "function") {
      setErr("Video export requires a browser with MediaRecorder and canvas capture support."); return;
    }
    const prior = {
      lang: langRef.current, frame: frameRef.current, playing: clock.current.playing,
      sound, muted: audio.current.muted, dims: { ...dims.current },
    };
    let videoStream: MediaStream | undefined;
    let audioStream: MediaStream | undefined;
    let recorder: MediaRecorder | undefined;
    let raf = 0;
    let failRender: ((error: Error) => void) | null = null;

    exportingRef.current = true;
    setExporting(targetLang); setExportProgress(0); setReadyDownload(null); setErr("");
    clock.current.playing = false; setPlaying(false); audio.current.stop();
    try {
      await audio.current.enable();
      audio.current.setMuted(false);
      langRef.current = targetLang; setLang(targetLang); fr.setLanguage(targetLang);
      frameRef.current = 0; setFrame(0); dims.current = { w: EXPORT_W, h: EXPORT_H };
      fr.renderFrame(0, EXPORT_W, EXPORT_H);
      videoStream = view.captureStream(FPS);
      audioStream = audio.current.connectRecordingOutput();
      const stream = new MediaStream([...videoStream.getVideoTracks(), ...audioStream.getAudioTracks()]);
      const formats = [
        "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ];
      const mimeType = formats.find((format) => MediaRecorder.isTypeSupported(format));
      if (!mimeType) throw new Error("This browser does not support MP4 or WebM recording.");
      recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 192_000 });
      const recordedBlob = new Promise<Blob>((resolve) => {
        const chunks: BlobPart[] = [];
        recorder!.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        recorder!.onerror = () => failRender?.(new Error("The browser video recorder failed."));
        recorder!.onstop = () => resolve(new Blob(chunks, { type: recorder!.mimeType || mimeType }));
      });

      const lead = audio.current.start(targetLang, 0);
      await new Promise((resolve) => window.setTimeout(resolve, lead * 1000));
      fr.renderFrame(0, EXPORT_W, EXPORT_H);
      recorder.start(1000);
      const startedAt = performance.now();
      await new Promise<void>((resolve, reject) => {
        failRender = (error) => reject(error);
        let lastFrame = -1;
        const render = () => {
          try {
            const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
            const next = Math.min(TOTAL_FRAMES - 1, Math.floor(elapsed * FPS));
            if (next !== lastFrame) {
              fr.renderFrame(next, EXPORT_W, EXPORT_H); lastFrame = next;
              if (next % FPS === 0 || next === TOTAL_FRAMES - 1) {
                frameRef.current = next; setFrame(next);
                setExportProgress(Math.min(100, Math.round(((next + 1) / TOTAL_FRAMES) * 100)));
              }
            }
            if (elapsed >= DURATION) {
              setExportProgress(100); recorder!.stop(); resolve(); return;
            }
            raf = requestAnimationFrame(render);
          } catch (error) {
            if (recorder?.state !== "inactive") recorder?.stop();
            reject(error);
          }
        };
        raf = requestAnimationFrame(render);
      });
      const blob = await recordedBlob;
      if (!blob.size) throw new Error("The browser produced an empty video file.");
      const extension = mimeType.startsWith("video/mp4") ? "mp4" : "webm";
      const url = URL.createObjectURL(blob);
      const filename = `the-emergency-card-${targetLang}.${extension}`;
      setReadyDownload({ lang: targetLang, url, filename, extension });
      const link = document.createElement("a");
      link.href = url; link.download = filename;
      document.body.append(link); link.click(); link.remove();
    } catch (error) {
      setErr(`Video export: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      if (raf) cancelAnimationFrame(raf);
      audio.current.stop();
      if (recorder && recorder.state !== "inactive") { try { recorder.stop(); } catch { /* already stopped */ } }
      audio.current.restorePlaybackOutput();
      videoStream?.getTracks().forEach((track) => track.stop());
      audioStream?.getTracks().forEach((track) => track.stop());
      audio.current.setMuted(prior.muted);
      fr.setLanguage(prior.lang); langRef.current = prior.lang; setLang(prior.lang);
      dims.current = prior.dims; frameRef.current = prior.frame; setFrame(prior.frame);
      try { fr.renderFrame(prior.frame, prior.dims.w, prior.dims.h); }
      catch (error) { setErr(`Preview restore: ${error instanceof Error ? error.message : String(error)}`); }
      clock.current.t0 = prior.frame / FPS; clock.current.playing = prior.playing; setPlaying(prior.playing);
      if (prior.playing && prior.sound && !prior.muted) clock.current.base = alignedVideoBase(audio.current, prior.lang, prior.frame / FPS);
      else clock.current.base = performance.now();
      failRender = null; exportingRef.current = false; setExporting(null);
    }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (exportingRef.current) return;
      if (e.code === "Space") { e.preventDefault(); setPlay(!clock.current.playing); }
      if (e.code === "ArrowRight") seek(frameRef.current + (e.shiftKey ? 30 : 1));
      if (e.code === "ArrowLeft") seek(frameRef.current - (e.shiftKey ? 30 : 1));
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  const t = frame / FPS; const shot = shotAt(t); const data = LANGUAGES[lang]; const chk = useMemo(() => checkMoney(data), [data]);
  const cap = useMemo(() => { const c = data.cues.find((c) => t >= c.start - 0.05 && t <= c.end + 0.18); return c ? c.caption : null; }, [data, t]);

  if (CAPTURE) return <canvas ref={canvas} style={{ display: "block", width: dims.current.w, height: dims.current.h }} />;

  const btn = "rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm font-medium text-white/90 hover:bg-white/15 active:scale-95 transition disabled:cursor-not-allowed disabled:opacity-40";
  const on = "bg-amber-500/90 !text-black border-amber-400";
  return (
    <div className="min-h-screen bg-[#0b0708] text-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-5 lg:flex-row lg:items-start lg:justify-center">
        {/* ---------------- picture ---------------- */}
        <div className="flex flex-col items-center gap-2">
          <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-black shadow-[0_20px_80px_rgba(255,140,40,0.12)]" style={{ height: "min(86vh, 900px)", aspectRatio: "9/16" }}>
            <canvas ref={canvas} width={PREVIEW_W} height={PREVIEW_H} className="h-full w-full" onClick={() => setPlay(!playing)} />
            {captions && cap && (
              <div className="pointer-events-none absolute inset-x-0 flex justify-center px-[9%]" style={{ bottom: "13%" }}>
                <div className="rounded-md bg-black/62 px-3 py-1.5 text-center text-[clamp(13px,2.3vh,21px)] font-semibold leading-snug text-white [text-shadow:0_1px_2px_#000]">
                  {cap.map((l, i) => <div key={i}>{l}</div>)}
                </div>
              </div>
            )}
          </div>
          <div className="text-xs text-white/50">9:16 · {PREVIEW_W}×{PREVIEW_H} live preview · export {EXPORT_W}×{EXPORT_H} @ {FPS} fps</div>
        </div>

        {/* ---------------- controls (outside the picture, hidden in capture mode) ---------------- */}
        <div className="w-full max-w-md space-y-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-amber-100">The Emergency Card</h1>
            <p className="text-sm text-white/55">Roblox-style 3D short · 48 s · deterministic timeline · Hinglish + English</p>
          </div>
          {err && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-200">{err}</div>}

          <div className="flex flex-wrap gap-2">
            <button className={btn} disabled={!!exporting} onClick={() => setPlay(!playing)}>{playing ? "⏸ Pause" : "▶ Play"}</button>
            <button className={btn} disabled={!!exporting} onClick={() => { seek(0); setPlay(true); }}>↺ Restart</button>
            <button className={`${btn} ${sound ? on : ""}`} disabled={!!exporting} onClick={toggleSound}>{sound && !audio.current.muted ? "🔊 Sound on" : "🔇 Enable sound"}</button>
            <button className={`${btn} ${captions ? on : ""}`} disabled={!!exporting} onClick={() => setCaptions(!captions)}>CC Captions</button>
          </div>
          <div className="flex gap-2">
            {LANGS.map((l) => <button key={l} disabled={!!exporting} className={`${btn} ${lang === l ? on : ""}`} onClick={() => changeLang(l)}>{LANGUAGES[l].label} · {LANGUAGES[l].money.symbol}</button>)}
          </div>

          <div>
            <input type="range" disabled={!!exporting} min={0} max={TOTAL_FRAMES - 1} value={frame} onChange={(e) => seek(Number(e.target.value))} className="w-full accent-amber-500 disabled:opacity-40" />
            <div className="flex justify-between font-mono text-xs text-white/60"><span>{fmtTime(t)} / 0:48.00</span><span>frame {frame} / {TOTAL_FRAMES - 1}</span><span>{shot.id}</span></div>
          </div>

          <div>
            <div className="mb-1 text-xs uppercase tracking-widest text-white/40">Shots</div>
            <div className="grid grid-cols-2 gap-1.5">
              {SHOTS.map((s) => (
                <button key={s.id} disabled={!!exporting} onClick={() => seek(Math.round(s.start * FPS))} className={`rounded-md border px-2 py-1 text-left text-xs transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 ${shot.id === s.id ? "border-amber-400 bg-amber-500/15 text-amber-100" : "border-white/10 text-white/70"}`}>
                  <span className="font-mono text-white/45">{s.id} · {s.start.toFixed(0)}s</span><br />{shotNameFor(s.name, lang)}
                </button>
              ))}
            </div>
          </div>

          <details className="rounded-lg border border-white/10 bg-white/[0.03] p-3 text-xs text-white/70" open>
            <summary className="cursor-pointer font-semibold text-white/85">Currency &amp; sync checks (live)</summary>
            <ul className="mt-2 space-y-1 font-mono">
              <li>{chk.totalOk ? "✓" : "✗"} items + service = {data.money.fmt(chk.itemsPlusService)} (total {data.money.fmt(data.money.total)})</li>
              <li>{chk.drinkOk ? "✓" : "✗"} lime water {data.money.fmt(data.money.drink)} itemised; {data.characters.leo} pays one {data.money.fmt(data.money.paid)} note (not a tip)</li>
              <li>{chk.remainingOk ? "✓" : "✗"} remaining bill {data.money.fmt(data.money.remaining)}; Maggi debt {data.money.fmt(data.money.debt)}</li>
              <li>{info.stretch < 0.02 ? "✓" : "!"} arm IK max stretch this session: {(info.stretch * 100).toFixed(1)} cm</li>
              <li>speaking: {info.speaking ? data.characters[info.speaking as CharacterId] : "—"}</li>
            </ul>
            <table className="mt-3 w-full text-left font-mono text-[11px]">
              <thead className="text-white/40"><tr><th>cue</th><th>who</th><th>start</th><th>dur</th><th>end</th></tr></thead>
              <tbody>{data.cues.map((c) => <tr key={c.id} className={t >= c.start && t <= c.end ? "text-amber-300" : ""}><td>{c.id}</td><td>{data.characters[c.speaker]}</td><td>{c.start.toFixed(2)}</td><td>{c.duration.toFixed(2)}</td><td>{c.end.toFixed(2)}</td></tr>)}</tbody>
            </table>
          </details>

          <section className="space-y-2 rounded-lg border border-amber-400/25 bg-amber-500/[0.06] p-3">
            <div>
              <h2 className="text-sm font-semibold text-amber-100">Download rendered video</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-white/50">
                Creates a 48-second 1440×2560 video in this tab. Keep the page open while it renders; MP4 is used when supported, otherwise WebM.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {LANGS.map((l) => (
                <button key={l} className={btn} disabled={!!exporting} onClick={() => void exportVideo(l)}>
                  {exporting === l ? `Rendering ${LANGUAGES[l].label}… ${exportProgress}%` : `Download ${LANGUAGES[l].label} video`}
                </button>
              ))}
            </div>
            {readyDownload && !exporting && (
              <div className="space-y-1">
                <p className="text-[11px] text-emerald-200/80">Video ready. If the automatic download was blocked, use this link:</p>
                <a className="inline-block text-sm font-semibold text-amber-200 underline" href={readyDownload.url} download={readyDownload.filename}>
                  Save {LANGUAGES[readyDownload.lang].label} video ({readyDownload.extension.toUpperCase()})
                </a>
              </div>
            )}
            {exporting && (
              <div role="status" aria-live="polite" className="space-y-1">
                <div className="h-1.5 overflow-hidden rounded bg-white/10">
                  <div className="h-full rounded bg-amber-400 transition-[width]" style={{ width: `${exportProgress}%` }} />
                </div>
                <p className="text-[11px] text-white/55">Rendering {LANGUAGES[exporting].label} · {exportProgress}% — keep this tab open.</p>
              </div>
            )}
          </section>

          <p className="text-[11px] leading-relaxed text-white/40">
            Space = play/pause · ←/→ = frame step (Shift = 1 s). Capture mode: <code>?capture=1&amp;lang=english&amp;w=1440&amp;h=2560</code> then call <code>window.renderFrame(frame, w, h)</code>. See README.md for the exact local export steps.
          </p>
          <a className="inline-block text-xs text-amber-300 underline" href="./emergency-card-source.zip" download>Download editable source ZIP</a>
        </div>
      </div>
    </div>
  );
}
