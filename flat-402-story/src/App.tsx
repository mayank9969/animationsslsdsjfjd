import { useCallback, useEffect, useRef, useState } from "react";
import { Stage } from "./lib/stage";
import { audio } from "./lib/audio";
import { END, LINES, Lang, NAMES, SCENES, TITLE } from "./lib/script";
import { SHOTS } from "./lib/cameras";
import { buildCSV, buildLuau, download } from "./lib/sheet";

const TOTAL = END.total;

declare global { interface Window { __seek?: (t: number, lang?: Lang) => void; __stage?: Stage } }

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const [lang, setLang] = useState<Lang>("hi");
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [clean, setClean] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recMsg, setRecMsg] = useState("");
  const [ready, setReady] = useState(false);
  const st = useRef({ t: 0, playing: false, last: 0, lang: "hi" as Lang, recording: false, spoken: -1 });

  st.current.lang = lang;

  const draw = useCallback(() => { stageRef.current?.render(st.current.t, st.current.lang); }, []);

  const startAudio = useCallback((from: number) => {
    audio.start(from);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const stage = new Stage(canvas);
    stageRef.current = stage;
    window.__stage = stage;
    window.__seek = (tt: number, lg?: Lang) => { if (lg) { st.current.lang = lg; } st.current.t = tt; stage.render(tt, st.current.lang); };
    const q = new URLSearchParams(location.search);
    if (q.get("lang") === "en") setLang("en");
    if (q.get("t")) { st.current.t = parseFloat(q.get("t")!); setT(st.current.t); }
    if (q.get("lang") === "en") st.current.lang = "en";
    stage.render(st.current.t, st.current.lang);
    setReady(true);
    let raf = 0;
    const loop = (now: number) => {
      const s = st.current;
      if (s.playing) {
        const dt = Math.min(0.1, (now - s.last) / 1000);
        s.t += dt;
        if (s.t >= TOTAL) { s.t = TOTAL; s.playing = false; setPlaying(false); audio.stopNodes(); }
      }
      s.last = now;
      stage.render(s.t, s.lang);
      setT((p) => (Math.abs(p - s.t) > 0.04 ? s.t : p));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => { draw(); if (st.current.playing) startAudio(st.current.t); }, [lang, draw, startAudio]);

  const play = () => {
    const s = st.current;
    if (s.t >= TOTAL - 0.05) s.t = 0;
    s.playing = true; s.last = performance.now(); setPlaying(true);
    startAudio(s.t);
  };
  const pause = () => { st.current.playing = false; setPlaying(false); audio.stopNodes(); };
  const seek = (v: number) => {
    st.current.t = v; setT(v);
    if (st.current.playing) startAudio(v); else draw();
  };

  const exportVideo = async () => {
    const stage = stageRef.current!; const canvas = canvasRef.current!;
    if (recording) return;
    pause();
    setRecording(true); setRecMsg("Recording 1080×1920 — plays in real time, keep this tab visible…");
    const s = st.current; s.recording = true;
    stage.setSize(1080, 1920);
    s.t = 0; stage.render(0, s.lang);
    audio.ensure();
    const vs = (canvas as HTMLCanvasElement & { captureStream: (f: number) => MediaStream }).captureStream(30);
    audio.dest.stream.getAudioTracks().forEach((tr) => vs.addTrack(tr));
    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(vs, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      download(blob, `${lang === "hi" ? "KyunChitra_Hinglish" : "CuriousChitra_English"}_1080x1920_30fps.webm`);
      s.recording = false; stage.setSize(720, 1280); setRecording(false); setRecMsg("Saved. Music and effects only. Add recorded dialogue separately.");
    };
    rec.start(500);
    s.playing = true; s.last = performance.now(); setPlaying(true);
    startAudio(0);
    const check = setInterval(() => {
      if (s.t >= TOTAL - 0.02) { clearInterval(check); setTimeout(() => rec.stop(), 400); }
    }, 200);
  };

  const curScene = SCENES.find((x) => t >= x.start && t < x.end) ?? SCENES[SCENES.length - 1];
  const curShot = SHOTS.find((x) => t >= x.t0 && t < x.t1);
  const fmt = (v: number) => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, "0")}`;

  return (
    <div className="min-h-screen bg-[#0b0d13] text-slate-100">
      <div className={clean ? "fixed inset-0 z-50 bg-black flex items-center justify-center" : "hidden"} />
      <div className={`${clean ? "fixed inset-0 z-[60] flex items-center justify-center bg-black" : "mx-auto flex max-w-6xl flex-col gap-6 p-4 lg:flex-row lg:p-8"}`}>
        <div className={clean ? "h-full" : "mx-auto w-full max-w-[420px] shrink-0 lg:mx-0"}>
          <div className={`relative overflow-hidden bg-black ${clean ? "h-full" : "rounded-3xl ring-1 ring-white/10 shadow-2xl shadow-black/60"}`} style={{ aspectRatio: "9 / 16", maxHeight: clean ? "100vh" : undefined }}>
            <canvas ref={canvasRef} className="block h-full w-full" onClick={() => (playing ? pause() : play())} />
            {!playing && ready && t < 0.1 && !recording && (
              <button onClick={play} className="absolute inset-0 m-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/90 text-black shadow-xl transition hover:scale-105" aria-label="Play">
                <svg width="34" height="34" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z" /></svg>
              </button>
            )}
            {clean && <button onClick={() => setClean(false)} className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs opacity-0 hover:opacity-100">Exit</button>}
          </div>
        </div>

        {!clean && (
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <header>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-400">Roblox story short · Flat 402, Tower A</p>
              <h1 className="mt-1 text-2xl font-black leading-tight sm:text-3xl">{TITLE[lang].title}</h1>
              <p className="mt-1 text-sm text-slate-400">{TITLE[lang].name} · vertical 9:16 · shared set &amp; camera sequence, separate {lang === "hi" ? "Hinglish" : "English"} performance &amp; captions</p>
            </header>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10">
                {(["hi", "en"] as Lang[]).map((l) => (
                  <button key={l} onClick={() => setLang(l)} className={`px-4 py-2 text-sm font-bold transition ${lang === l ? "bg-amber-400 text-black" : "text-slate-300 hover:bg-white/10"}`}>
                    {l === "hi" ? "HINGLISH · KyunChitra" : "ENGLISH · Oopswick"}
                  </button>
                ))}
              </div>
              <button onClick={playing ? pause : play} className="rounded-xl bg-white px-5 py-2 text-sm font-bold text-black hover:bg-amber-200">{playing ? "Pause" : t >= TOTAL - 0.1 ? "Replay" : "Play"}</button>
              <button onClick={() => { pause(); seek(0); }} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">Restart</button>
              <span className="text-sm text-slate-300">Music and effects only</span>
              <button onClick={() => setClean(true)} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">Clean full-frame</button>
            </div>

            <div>
              <input type="range" min={0} max={TOTAL} step={0.05} value={t} onChange={(e) => seek(parseFloat(e.target.value))} className="w-full accent-amber-400" />
              <div className="mt-1 flex justify-between text-xs text-slate-400">
                <span>{fmt(t)} / {fmt(TOTAL)}</span>
                <span>Scene {curScene.n}: {curScene.name} (guide {curScene.guide})</span>
              </div>
              <div className="relative mt-2 flex h-2 overflow-hidden rounded-full bg-white/10">
                {SCENES.map((s) => <div key={s.n} style={{ width: `${((s.end - s.start) / TOTAL) * 100}%` }} className={`h-full border-r border-black ${s.n % 2 ? "bg-slate-600" : "bg-slate-500"}`} />)}
                <div className="h-full bg-amber-400/70" style={{ width: `${((END.total - END.black) / TOTAL) * 100}%` }} />
              </div>
              <p className="mt-2 text-xs text-amber-300/90">Shot: {curShot?.name ?? "End card"}</p>
            </div>

            <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">Deliverables</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={exportVideo} disabled={recording} className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-bold text-white hover:bg-rose-400 disabled:opacity-50">{recording ? "Recording…" : `Export ${lang === "hi" ? "Hinglish" : "English"} cut · 1080×1920 · 30 fps (WebM)`}</button>
                <button onClick={() => download(new Blob([buildCSV(lang)], { type: "text/csv" }), `timing_sheet_${lang}.csv`)} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">Timing sheet (CSV)</button>
                <button onClick={() => download(new Blob([buildLuau()], { type: "text/plain" }), "Flat402_Timeline.lua")} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">Studio timeline module (.lua)</button>
              </div>
              {recMsg && <p className="mt-2 text-xs text-emerald-300">{recMsg}</p>}
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Exports record only the clean 9:16 canvas — no controls, panels or cursor. A native <code>.rbxl</code> Studio place can’t be authored or saved from this environment; the scene here is a faithful block-rig rebuild in WebGL. The Studio module carries the exact camera CFrames, FOV, dialogue and cue timings so the shots can be recreated 1:1 in Studio.
              </p>
            </div>

            <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">Script · {lang === "hi" ? "Hinglish" : "English"}</h2>
              <ol className="mt-3 max-h-72 space-y-1.5 overflow-auto pr-2 text-sm">
                {LINES.map((l) => {
                  const active = t >= l.start && t <= l.end;
                  return (
                    <li key={l.id}>
                      <button onClick={() => seek(Math.max(0, l.start - 1.5))} className={`flex w-full gap-3 rounded-lg px-2 py-1 text-left transition ${active ? "bg-amber-400/20" : "hover:bg-white/5"}`}>
                        <span className="w-16 shrink-0 font-mono text-xs text-slate-500">{l.start.toFixed(1)}s</span>
                        <span className="w-20 shrink-0 text-xs font-bold text-amber-300">{NAMES[l.who]}</span>
                        <span className="text-slate-200">“{lang === "hi" ? l.hi : l.en}”</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
