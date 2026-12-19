import { useCallback, useEffect, useRef, useState } from "react";
import { Stage } from "./engine/stage";
import { AudioEngine, ambienceCues, renderSfxWav } from "./engine/audio";
import { DIALOGUE, SFX_BASE, SHOTS, shotAt, type SfxCue } from "./story/story";
import { bakeAnimation, dialogueCsv, dialogueSrt, download, sfxCsv } from "./story/exports";

const DURATION = 75;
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

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const audio = useRef(new AudioEngine());
  const tRef = useRef(0);
  const playRef = useRef(false);
  const lastRef = useRef(0);
  const exportRef = useRef<{ rec: MediaRecorder; chunks: Blob[] } | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [err, setErr] = useState("");
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lang, setLang] = useState<"hinglish" | "english" | "off">("english");
  const [sfx, setSfx] = useState(true);
  const [voice, setVoice] = useState(false);
  const [quality, setQuality] = useState<"cinematic" | "fast">("cinematic");
  const [director, setDirector] = useState(false);
  const [res, setRes] = useState("HD 720×1280");
  const [cues, setCues] = useState<SfxCue[]>([]);
  const [busy, setBusy] = useState("");
  const [exporting, setExporting] = useState(false);
  const [fps, setFps] = useState(0);

  const draw = useCallback((tt: number) => {
    const st = stageRef.current;
    if (!st) return;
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
        tRef.current += dt;
        audio.current.tickVoice(tRef.current);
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
    if (tRef.current >= DURATION - 0.05) tRef.current = 0;
    playRef.current = true;
    setPlaying(true);
    await audio.current.playFrom(tRef.current);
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
    if (playRef.current) audio.current.playFrom(v);
  };

  useEffect(() => {
    audio.current.setSfx(sfx);
  }, [sfx]);
  useEffect(() => {
    audio.current.voiceOn = voice;
    audio.current.lang = lang === "english" ? "english" : "hinglish";
  }, [voice, lang]);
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

  // ---- video export (real-time canvas capture + synthesized SFX track) ----
  const startExport = async () => {
    const st = stageRef.current;
    if (!st || exporting) return;
    pause();
    setDirector(false);
    setExporting(true);
    await audio.current.playFrom(0);
    audio.current.stop();
    const cs = st.canvas.captureStream(30);
    const a = audio.current;
    const mixed = new MediaStream([...cs.getVideoTracks(), ...(a.rec ? a.rec.stream.getAudioTracks() : [])]);
    const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(mixed, { mimeType: mime, videoBitsPerSecond: 24_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    exportRef.current = { rec, chunks };
    rec.start(250);
    tRef.current = 0;
    draw(0);
    await a.playFrom(0);
    playRef.current = true;
    setPlaying(true);
  };
  const finishExport = () => {
    const ex = exportRef.current;
    if (!ex) return;
    exportRef.current = null;
    ex.rec.onstop = () => {
      download("the-only-one-who-moved_preview.webm", new Blob(ex.chunks, { type: "video/webm" }), "video/webm");
      setExporting(false);
    };
    setTimeout(() => ex.rec.stop(), 400);
  };

  const job = async (name: string, fn: () => Promise<void> | void) => {
    setBusy(name);
    await new Promise((r) => setTimeout(r, 30));
    try {
      await fn();
    } finally {
      setBusy("");
    }
  };

  const shot = shotAt(Math.min(t, DURATION - 0.001));
  const cue = lang === "off" ? null : DIALOGUE.find((c) => t >= c.t0 && t < c.t1 + 0.25);
  const [w, h] = RES[res];

  return (
    <div className="min-h-screen bg-[#0b0d10] text-zinc-200 selection:bg-amber-400/30">
      <header className="border-b border-white/10 px-5 py-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-lg font-semibold tracking-wide text-amber-200">THE ONLY ONE WHO MOVED</h1>
        <span className="text-xs text-zinc-400">Full 3D animated short · 75 s · 26 shots · 9:16 · live 3D scene (three.js)</span>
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
                      <span className={`mr-1.5 text-[11px] font-semibold uppercase ${cue.speaker === "LEO" ? "text-sky-300" : "text-emerald-300"}`}>
                        {cue.speaker}
                        {cue.kind === "VO" ? " VO" : cue.kind === "MOUTHED" ? " (silent)" : ""}
                      </span>
                      <span className={cue.kind === "VO" ? "italic" : ""}>{lang === "hinglish" ? cue.hinglish : cue.english}</span>
                    </span>
                  </div>
                )}
                {!playing && !exporting && (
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
              <input type="range" min={0} max={DURATION} step={0.01} value={t} onChange={(e) => seek(parseFloat(e.target.value))} disabled={status !== "ready" || exporting} className="relative z-10 h-2 w-full cursor-pointer appearance-none rounded bg-transparent accent-amber-300" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-white/10">
                {SHOTS.map((s) => (
                  <div key={s.n} className="absolute top-0 h-full border-l border-black/70" style={{ left: `${(s.t0 / DURATION) * 100}%`, width: `${((s.t1 - s.t0) / DURATION) * 100}%`, background: s.scene === "crossing" ? "#d6a516aa" : s.scene === "lunch" ? "#d9683faa" : "#4d8fc9aa" }} />
                ))}
              </div>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <button onClick={playing ? pause : play} disabled={status !== "ready" || exporting} className="rounded-md bg-amber-300 px-4 py-1.5 text-sm font-semibold text-black disabled:opacity-40">{playing ? "Pause" : "Play"}</button>
              <button onClick={() => seek(0)} disabled={status !== "ready" || exporting} className="rounded-md border border-white/15 px-3 py-1.5 text-sm hover:bg-white/5 disabled:opacity-40">⏮ Start</button>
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
                      <button key={l} onClick={() => setLang(l)} className={`px-2.5 py-1 capitalize ${lang === l ? "bg-amber-300 text-black" : "hover:bg-white/5"}`}>{l}</button>
                    ))}
                  </div>
                </div>
                <Toggle label="Sound effects track" v={sfx} set={setSfx} />
                <Toggle label="Scratch voice (browser TTS — off = voices muted)" v={voice} set={setVoice} />
                <Toggle label="Director camera (orbit the live 3D scene)" v={director} set={setDirector} />
                <div className="flex items-center justify-between gap-2">
                  <span>Render quality</span>
                  <select value={quality} onChange={(e) => setQuality(e.target.value as "cinematic" | "fast")} className="rounded-md border border-white/15 bg-zinc-900 px-2 py-1 text-xs">
                    <option value="cinematic">Cinematic (AO + MSAA + grade)</option>
                    <option value="fast">Fast (MSAA + grade)</option>
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Resolution</span>
                  <select value={res} onChange={(e) => setRes(e.target.value)} className="rounded-md border border-white/15 bg-zinc-900 px-2 py-1 text-xs">
                    {Object.keys(RES).map((k) => <option key={k}>{k}</option>)}
                  </select>
                </div>
              </div>
              {director && <p className="mt-3 text-xs text-amber-200/80">Drag to orbit, scroll to zoom, right-drag to pan — the characters, props and sets are real geometry, so you can see every side of them while the animation plays.</p>}
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-zinc-400">Deliverables</h3>
              <div className="grid grid-cols-1 gap-2 text-sm">
                <Btn onClick={startExport} disabled={status !== "ready" || exporting} busy={exporting}>● Export picture + SFX video (WebM, {w}×{h}, real-time)</Btn>
                <Btn onClick={() => job("sfx", async () => download("sfx_track.wav", await renderSfxWav(cues), "audio/wav"))} busy={busy === "sfx"} disabled={status !== "ready"}>Separate SFX track (WAV, 75 s)</Btn>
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
                <button key={s.n} onClick={() => seek(s.t0)} disabled={exporting} className={`flex items-baseline gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition ${shot.n === s.n ? "bg-amber-300/15 text-amber-100 ring-1 ring-amber-300/40" : "hover:bg-white/5"}`}>
                  <span className="w-5 shrink-0 tabular-nums text-zinc-500">{String(s.n).padStart(2, "0")}</span>
                  <span className="flex-1 truncate">{s.title}</span>
                  <span className="tabular-nums text-zinc-500">{s.t0}s</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-relaxed text-zinc-400">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-zinc-400">How it's built</h3>
            <ul className="list-disc space-y-1 pl-4">
              <li>Everything on screen is live 3D geometry in one shared scene graph per location — characters, props, bus, windows and lights are the same objects from every camera. Use the director camera to orbit them.</li>
              <li>Characters are articulated Roblox-style rigs with two-bone IK on arms and legs, a distance-driven gait that keeps feet planted, procedural facial controls, blinking, breathing and eye-leads-head gaze.</li>
              <li>Time-freeze is a clock rule: affected objects (bus, wheel, paper, juice drop, students, program) run on a world clock that stops; Leo and Bunty keep the real clock. Replay shots 19 &amp; 20 evaluate the very same animation functions from new cameras.</li>
              <li>Real planar reflection in the shop window, shadow-mapped sun, GTAO ambient occlusion, 4× MSAA, filmic tone-mapping and a shared grade keep exposure consistent across cuts.</li>
              <li>Limitations: this is a browser-native 3D build (not a .blend/.fbx package); motion blur is not applied; the WebM export is a real-time capture, so choose a resolution your GPU can hold at 30 fps. Voices are intentionally muted — dialogue timing is in the cue sheets.</li>
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}

function Toggle({ label, v, set }: { label: string; v: boolean; set: (b: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      <span>{label}</span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${v ? "bg-amber-300" : "bg-white/15"}`} onClick={() => set(!v)}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${v ? "left-[18px] !bg-black" : "left-0.5"}`} />
      </span>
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
