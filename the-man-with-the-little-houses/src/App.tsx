import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import { Stage } from "./engine/stage";
import {
  CUES, SFX, SHOTS, SCENES, TOTAL, subtitles, cueSheetCSV, sfxJSON, shotListJSON, validateCues,
} from "./data/production";

const fmt = (t: number) => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(1).padStart(4, "0")}`;
};
const download = (name: string, data: BlobPart, type = "text/plain") => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
const WHO: Record<string, string> = { LEO: "text-sky-300", BUNTY: "text-amber-300", MOM: "text-rose-300", VALE: "text-zinc-200" };

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const tRef = useRef(0);
  const playRef = useRef(false);
  const exportingRef = useRef(false);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);
  const [lang, setLang] = useState<"en" | "hi" | "both" | "off">("en");
  const [tab, setTab] = useState<"cues" | "sfx" | "export" | "checks">("cues");
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const [exportMsg, setExportMsg] = useState("");
  const checks = useMemo(() => validateCues(), []);

  const shot = SHOTS.findIndex((s) => t >= s.start && t < s.end);
  const si = shot < 0 ? SHOTS.length - 1 : shot;
  const cue = CUES.find((c) => t >= c.start && t <= c.end);
  const sfxNow = SFX.find((s) => Math.abs(t - s.t) < 0.22);

  const draw = useCallback((time: number) => {
    const S = stageRef.current;
    if (!S) return;
    try { S.render(time); } catch (e: any) { console.error(e); setErr(String(e?.stack ?? e)); playRef.current = false; setPlaying(false); }
  }, []);

  const resize = useCallback(() => {
    const S = stageRef.current, w = wrapRef.current;
    if (!S || !w || exportingRef.current) return;
    const r = w.getBoundingClientRect();
    let h = r.height, wd = h * 9 / 16;
    if (wd > r.width) { wd = r.width; h = wd * 16 / 9; }
    S.setSize(Math.floor(wd), Math.floor(h), Math.min(window.devicePixelRatio || 1, 2));
    draw(tRef.current);
  }, [draw]);

  useEffect(() => {
    if (!canvasRef.current) return;
    try {
      stageRef.current = new Stage(canvasRef.current);
      (window as any).__stage = stageRef.current;
      (window as any).__seek = (x: number) => { tRef.current = x; setT(x); draw(x); };
    } catch (e: any) {
      setErr("WebGL could not start: " + (e?.message ?? e));
      return;
    }
    setReady(true);
    resize();
    let last = performance.now(), ui = 0, raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playRef.current && !exportingRef.current) {
        let nt = tRef.current + dt * speedRef.current;
        if (nt >= TOTAL) { if (loopRef.current) nt = 0; else { nt = TOTAL - 0.001; playRef.current = false; setPlaying(false); } }
        tRef.current = nt;
        draw(nt);
        if (now - ui > 60) { ui = now; setT(nt); }
      }
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speedRef = useRef(1), loopRef = useRef(true);
  useEffect(() => { speedRef.current = speed; }, [speed]);
  useEffect(() => { loopRef.current = loop; }, [loop]);
  useEffect(() => { resize(); }, [resize, ready]);

  const seek = useCallback((x: number) => {
    x = Math.max(0, Math.min(TOTAL - 0.001, x));
    tRef.current = x; setT(x); draw(x);
  }, [draw]);
  const toggle = useCallback(() => { playRef.current = !playRef.current; setPlaying(playRef.current); }, []);
  const gotoShot = useCallback((i: number) => seek(SHOTS[Math.max(0, Math.min(SHOTS.length - 1, i))].start + 0.001), [seek]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.code === "Space") { e.preventDefault(); toggle(); }
      if (e.code === "ArrowRight") { e.shiftKey ? gotoShot(si + 1) : seek(tRef.current + 1 / 30); }
      if (e.code === "ArrowLeft") { e.shiftKey ? gotoShot(si - 1) : seek(tRef.current - 1 / 30); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [toggle, seek, gotoShot, si]);

  // ---------------- exports ----------------
  const readme = `THE MAN WITH THE LITTLE HOUSES — Episode 04 (cue pack)
Duration ${TOTAL}s · 30 fps · 1440x2560 portrait. Voices are MUTED: cues drive mouth-flap placeholders, subtitles and future lip-sync.
Files: subtitles_en/hinglish (.srt/.vtt), cue_sheet.csv (EN + Hinglish), sfx_markers.json (optional, separate), shot_list.json.
`;
  const makeZip = async () => {
    const z = new JSZip();
    z.file("README.txt", readme);
    z.file("subtitles_en.srt", subtitles("en", "srt")); z.file("subtitles_en.vtt", subtitles("en", "vtt"));
    z.file("subtitles_hinglish.srt", subtitles("hi", "srt")); z.file("subtitles_hinglish.vtt", subtitles("hi", "vtt"));
    z.file("cue_sheet.csv", cueSheetCSV()); z.file("sfx_markers.json", sfxJSON()); z.file("shot_list.json", shotListJSON());
    download("episode04_cue_pack.zip", await z.generateAsync({ type: "blob" }), "application/zip");
  };
  const recordWebM = async (w: number, h: number) => {
    const S = stageRef.current, cv = canvasRef.current;
    if (!S || !cv || exportingRef.current) return;
    if (typeof MediaRecorder === "undefined") { setExportMsg("MediaRecorder is not available in this browser."); return; }
    exportingRef.current = true; playRef.current = false; setPlaying(false);
    const css = { w: cv.style.width, h: cv.style.height };
    try {
      S.setSize(w, h, 1, false);
      cv.style.width = css.w; cv.style.height = css.h;
      const stream = (cv as any).captureStream(0) as MediaStream;
      const track = stream.getVideoTracks()[0] as any;
      const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm", videoBitsPerSecond: 28_000_000 });
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise<void>((r) => (rec.onstop = () => r()));
      rec.start();
      const frames = TOTAL * 30;
      let next = performance.now();
      for (let f = 0; f < frames; f++) {
        S.render(f / 30);
        track.requestFrame?.();
        next += 1000 / 30;
        const wait = next - performance.now();
        if (wait > 0) await new Promise((r) => setTimeout(r, wait)); else if (f % 8 === 0) await new Promise((r) => setTimeout(r, 0));
        if (f % 15 === 0) setExportMsg(`Rendering clean picture… ${Math.round((f / frames) * 100)}%`);
      }
      rec.stop(); await done;
      download(`episode04_clean_picture_${w}x${h}.webm`, new Blob(chunks, { type: "video/webm" }), "video/webm");
      setExportMsg("Done — clean picture saved (no voices, no music).");
    } catch (e: any) { setExportMsg("Export failed: " + (e?.message ?? e)); }
    exportingRef.current = false;
    resize();
  };

  const subLines = useMemo(() => {
    if (!cue || lang === "off") return null;
    return { en: cue.en, hi: cue.hi };
  }, [cue, lang]);

  const sceneOf = SHOTS[si].scene;

  return (
    <div className="min-h-screen bg-[#08090d] text-zinc-200 flex flex-col" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <header className="px-4 py-3 border-b border-white/10 flex items-center gap-3 flex-wrap">
        <div className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_12px_#fbbf24]" />
        <h1 className="text-sm sm:text-base font-semibold tracking-[0.18em] uppercase">The Man With The Little Houses</h1>
        <span className="text-xs text-zinc-500">Episode 04 · real-time 3D animation preview · voices muted</span>
        <span className="ml-auto text-[11px] text-zinc-500 hidden md:block">Space play/pause · ←/→ frame · Shift+←/→ shot</span>
      </header>

      <div className="flex-1 grid gap-3 p-3 lg:grid-cols-[250px_minmax(0,1fr)_340px] grid-cols-1" style={{ minHeight: 0 }}>
        {/* Shots */}
        <aside className="order-2 lg:order-1 rounded-xl border border-white/10 bg-white/[0.025] overflow-hidden flex flex-col max-h-[70vh] lg:max-h-[calc(100vh-90px)]">
          <div className="px-3 py-2 text-[11px] uppercase tracking-widest text-zinc-500 border-b border-white/10">Shots · 38</div>
          <div className="overflow-y-auto flex-1">
            {SCENES.map((name, sc) => (
              <div key={sc}>
                <div className="px-3 pt-3 pb-1 text-[10px] tracking-widest text-amber-300/80">SCENE {String(sc + 1).padStart(2, "0")} · {name}</div>
                {SHOTS.filter((s) => s.scene === sc).map((s) => (
                  <button key={s.n} onClick={() => gotoShot(s.n - 1)} className={`w-full text-left px-3 py-1.5 text-xs flex gap-2 items-baseline hover:bg-white/5 ${si === s.n - 1 ? "bg-amber-400/10 text-amber-200" : "text-zinc-400"}`}>
                    <span className="font-mono text-[10px] text-zinc-500 w-5">{String(s.n).padStart(2, "0")}</span>
                    <span className="flex-1 leading-tight">{s.title}</span>
                    <span className="font-mono text-[10px] text-zinc-600">{s.lens}mm</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </aside>

        {/* Stage */}
        <main className="order-1 lg:order-2 flex flex-col gap-3 min-w-0">
          <div ref={wrapRef} className="relative flex-1 flex items-center justify-center rounded-xl bg-black border border-white/10 overflow-hidden" style={{ minHeight: "min(72vh, 640px)", height: "calc(100vh - 190px)", maxHeight: 920 }}>
            <canvas ref={canvasRef} className="block bg-black" />
            {ready && (
              <>
                <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 62%, rgba(0,0,0,0.38) 100%)" }} />
                <div className="absolute top-2 left-3 text-[10px] tracking-widest text-white/70 font-mono bg-black/40 px-2 py-1 rounded">
                  SHOT {String(si + 1).padStart(2, "0")} · {SHOTS[si].lens}mm · {SHOTS[si].cam}
                </div>
                {sfxNow && <div className="absolute top-2 right-3 text-[10px] font-mono px-2 py-1 rounded bg-amber-300 text-black animate-pulse">♪ {sfxNow.tag}</div>}
              </>
            )}
            {subLines && (
              <div className="pointer-events-none absolute left-0 right-0 bottom-[7%] px-6 text-center" style={{ textShadow: "0 2px 6px #000" }}>
                <div className={`text-[11px] font-bold tracking-widest ${WHO[cue!.who]}`}>{cue!.who}{cue!.vo ? " (VO)" : ""}</div>
                {(lang === "en" || lang === "both") && <div className="text-white text-base sm:text-lg font-medium leading-snug">{subLines.en}</div>}
                {(lang === "hi" || lang === "both") && <div className={`${lang === "both" ? "text-amber-200 text-sm" : "text-white text-base sm:text-lg font-medium"} leading-snug`}>{subLines.hi}</div>}
              </div>
            )}
            {err && <div className="absolute inset-4 overflow-auto bg-red-950/90 text-red-200 text-xs p-4 rounded font-mono whitespace-pre-wrap">{err}</div>}
            {!ready && !err && <div className="absolute text-zinc-500 text-sm">Building the 3D world…</div>}
          </div>

          {/* Transport */}
          <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={() => gotoShot(si - 1)} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-xs">⏮</button>
              <button onClick={toggle} className="px-4 py-1 rounded bg-amber-400 text-black font-semibold text-sm hover:bg-amber-300 w-20">{playing ? "Pause" : "Play"}</button>
              <button onClick={() => gotoShot(si + 1)} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-xs">⏭</button>
              <span className="font-mono text-xs text-zinc-300 ml-1">{fmt(t)} / {fmt(TOTAL)}</span>
              <span className="text-[11px] text-zinc-500 hidden sm:inline">f {Math.round(t * 30)}</span>
              <div className="ml-auto flex items-center gap-2 text-xs">
                <select value={speed} onChange={(e) => setSpeed(+e.target.value)} className="bg-zinc-900 border border-white/10 rounded px-1.5 py-1">
                  {[0.25, 0.5, 1, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
                </select>
                <select value={lang} onChange={(e) => setLang(e.target.value as any)} className="bg-zinc-900 border border-white/10 rounded px-1.5 py-1">
                  <option value="en">Subs: English</option><option value="hi">Subs: Hinglish</option><option value="both">Subs: Both</option><option value="off">Subs: Off</option>
                </select>
                <label className="flex items-center gap-1 text-zinc-400"><input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />loop</label>
              </div>
            </div>
            <div className="relative mt-3 h-9 select-none">
              <div className="absolute inset-x-0 top-3 h-3 rounded bg-white/5 overflow-hidden flex">
                {SHOTS.map((s) => (
                  <div key={s.n} title={`Shot ${s.n}: ${s.title}`} onClick={() => gotoShot(s.n - 1)} className="h-full border-r border-black/70 cursor-pointer hover:brightness-150" style={{ width: `${((s.end - s.start) / TOTAL) * 100}%`, background: `hsl(${s.scene * 31 + 20} 40% ${si === s.n - 1 ? 52 : 30}%)` }} />
                ))}
              </div>
              {CUES.map((c) => <div key={c.id} className="absolute top-0 w-[3px] h-2.5 rounded-sm" style={{ left: `${(c.start / TOTAL) * 100}%`, background: c.who === "LEO" ? "#7dd3fc" : c.who === "BUNTY" ? "#fcd34d" : c.who === "MOM" ? "#fda4af" : "#e4e4e7" }} />)}
              {SFX.map((s, i) => <div key={i} className="absolute top-[26px] w-[3px] h-2 rounded-sm bg-emerald-400/70" style={{ left: `${(s.t / TOTAL) * 100}%` }} />)}
              <input type="range" min={0} max={TOTAL} step={1 / 30} value={t} onChange={(e) => seek(+e.target.value)} className="absolute inset-x-0 top-1.5 w-full opacity-0 h-6 cursor-pointer" aria-label="timeline" />
              <div className="absolute top-1 w-0.5 h-8 bg-white pointer-events-none" style={{ left: `${(t / TOTAL) * 100}%` }} />
            </div>
            <div className="text-[11px] text-zinc-500 mt-1">Scene {sceneOf + 1}: {SCENES[sceneOf]} · <span className="text-zinc-400">{SHOTS[si].title}</span> · markers: dialogue (colour) above, SFX (green) below</div>
          </div>
        </main>

        {/* Right panel */}
        <aside className="order-3 rounded-xl border border-white/10 bg-white/[0.025] overflow-hidden flex flex-col max-h-[70vh] lg:max-h-[calc(100vh-90px)]">
          <div className="flex text-[11px] uppercase tracking-widest border-b border-white/10">
            {(["cues", "sfx", "checks", "export"] as const).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={`flex-1 py-2.5 ${tab === k ? "text-amber-300 bg-white/5" : "text-zinc-500 hover:text-zinc-300"}`}>{k}</button>
            ))}
          </div>
          <div className="overflow-y-auto flex-1 p-2 text-xs">
            {tab === "cues" && CUES.map((c) => (
              <button key={c.id} onClick={() => seek(c.start)} className={`w-full text-left rounded p-2 mb-1 border ${cue?.id === c.id ? "border-amber-400/60 bg-amber-400/10" : "border-transparent hover:bg-white/5"}`}>
                <div className="flex gap-2 items-center font-mono text-[10px] text-zinc-500"><span>{c.id}</span><span>shot {c.shot}</span><span>{c.start.toFixed(2)}–{c.end.toFixed(2)}</span><span className={`ml-auto font-bold ${WHO[c.who]}`}>{c.who}{c.vo ? " VO" : ""}</span></div>
                <div className="text-zinc-100 mt-0.5">{c.en}</div>
                <div className="text-amber-200/80">{c.hi}</div>
              </button>
            ))}
            {tab === "sfx" && (
              <div>
                <p className="text-zinc-500 p-1 mb-1">Optional markers — no audio is generated. Click to jump.</p>
                {SFX.map((s, i) => (
                  <button key={i} onClick={() => seek(Math.max(0, s.t - 0.3))} className="w-full flex gap-2 text-left px-2 py-1.5 rounded hover:bg-white/5">
                    <span className="font-mono text-zinc-500 w-12">{s.t.toFixed(2)}</span><span className="font-mono text-emerald-300 w-32 shrink-0">{s.tag}</span><span className="text-zinc-400">{s.note}</span>
                  </button>
                ))}
              </div>
            )}
            {tab === "checks" && (
              <div>
                <p className="text-zinc-400 p-1">Dialogue timing sheets (English + Hinglish share the same cue windows). {checks.filter((c) => !c.ok).length === 0 ? "All cues pass: inside their shot, no overlaps, deliverable speed." : `${checks.filter((c) => !c.ok).length} cue(s) flagged.`}</p>
                {checks.map((c) => (
                  <div key={c.id} className="flex gap-2 px-2 py-1 font-mono text-[11px]"><span className="text-zinc-500">{c.id}</span><span className={c.ok ? "text-emerald-400" : "text-amber-300"}>{c.ok ? "OK" : "!!"}</span><span className="text-zinc-500">{c.cps.toFixed(0)} cps</span><span className="text-zinc-400">{c.msg}</span></div>
                ))}
              </div>
            )}
            {tab === "export" && (
              <div className="p-1 space-y-3">
                <p className="text-zinc-400">Deliverables generated from the live project. Voices and music are never generated.</p>
                <div className="grid grid-cols-2 gap-2">
                  {[["EN .srt", () => download("subtitles_en.srt", subtitles("en", "srt"))], ["EN .vtt", () => download("subtitles_en.vtt", subtitles("en", "vtt"), "text/vtt")], ["Hinglish .srt", () => download("subtitles_hinglish.srt", subtitles("hi", "srt"))], ["Hinglish .vtt", () => download("subtitles_hinglish.vtt", subtitles("hi", "vtt"), "text/vtt")], ["Cue sheet .csv", () => download("cue_sheet.csv", cueSheetCSV(), "text/csv")], ["SFX markers .json", () => download("sfx_markers.json", sfxJSON(), "application/json")], ["Shot list .json", () => download("shot_list.json", shotListJSON(), "application/json")], ["Cue pack .zip", makeZip]].map(([l, f]: any) => (
                    <button key={l} onClick={f} className="px-2 py-2 rounded bg-white/5 hover:bg-white/10 border border-white/10">{l}</button>
                  ))}
                </div>
                <div className="border-t border-white/10 pt-3">
                  <div className="text-zinc-300 font-semibold mb-1">Clean picture export</div>
                  <p className="text-zinc-500 mb-2">Frame-steps the animation at 30 fps and records the canvas to WebM (no subtitles, no UI, no audio). Rendering takes ~105 s or longer on slower GPUs.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => recordWebM(1080, 1920)} className="px-2 py-2 rounded bg-amber-400 text-black font-semibold">Record 1080×1920</button>
                    <button onClick={() => recordWebM(1440, 2560)} className="px-2 py-2 rounded bg-amber-300/90 text-black font-semibold">Record 1440×2560</button>
                  </div>
                  {exportMsg && <div className="mt-2 text-amber-200">{exportMsg}</div>}
                </div>
                <div className="border-t border-white/10 pt-3">
                  <a className="underline text-amber-300" href="./source_project.zip" download>Download complete source project (ZIP)</a>
                  <p className="text-zinc-500 mt-1">Run locally: <span className="font-mono">npm install &amp;&amp; npm run dev</span>. Animation lives in <span className="font-mono">src/engine/shots*.ts</span> (keyframe curves &amp; camera keys), rigs in <span className="font-mono">character.ts</span>, sets in <span className="font-mono">world.ts</span>.</p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
