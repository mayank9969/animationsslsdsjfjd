import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import { Engine } from "./film/engine";
import { drawOverlay } from "./film/overlay";
import { Sfx } from "./film/audio";
import { Cue, DEFAULT_CUES, DURATION, FPS, SHOTS, SPEAKER_NAME, Speaker, TOTAL_FRAMES } from "./film/script";
import type { Lang } from "./film/textures";

const STORE = "entry-fee-cues-v1";
const RES = {
  "540 × 960 (preview)": [540, 960],
  "720 × 1280": [720, 1280],
  "1080 × 1920": [1080, 1920],
  "1440 × 2560 (final)": [1440, 2560],
} as const;

function loadCues(): Cue[] {
  try {
    const s = localStorage.getItem(STORE);
    if (s) return JSON.parse(s);
  } catch { /* ignore */ }
  return DEFAULT_CUES.map((c) => ({ ...c }));
}

const fmtTime = (f: number) => {
  const t = f / FPS;
  return `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;
};

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export default function App() {
  const glRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const sfxRef = useRef(new Sfx());
  const frameRef = useRef(0);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [lang, setLang] = useState<Lang>("hi");
  const [subs, setSubs] = useState(true);
  const [hud, setHud] = useState(true);
  const [guides, setGuides] = useState(false);
  const [muted, setMuted] = useState(false);
  const [res, setRes] = useState<keyof typeof RES>("540 × 960 (preview)");
  const [cues, setCues] = useState<Cue[]>(loadCues);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [range, setRange] = useState<[number, number]>([0, 89]);
  const [tab, setTab] = useState<"shots" | "cues" | "export">("shots");
  const [ready, setReady] = useState(false);
  const optsRef = useRef({ subtitles: true, hud: true, safeGuides: false });
  optsRef.current = { subtitles: subs, hud, safeGuides: guides };

  /* ---------- engine boot ---------- */
  useEffect(() => {
    const e = new Engine(glRef.current!);
    engineRef.current = e;
    (window as any).__engine = e;
    setReady(true);
    return () => { e.dispose(); engineRef.current = null; };
  }, []);

  const paint = useCallback((f: number) => {
    const e = engineRef.current;
    if (!e) return;
    e.renderFrame(f);
    const ov = ovRef.current!;
    if (ov.width !== e.width || ov.height !== e.height) { ov.width = e.width; ov.height = e.height; }
    drawOverlay(ov.getContext("2d")!, ov.width, ov.height, f, e.lang, e.cues, optsRef.current);
  }, []);

  const seek = useCallback((f: number) => {
    const ff = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(f)));
    frameRef.current = ff;
    setFrame(ff);
    paint(ff);
  }, [paint]);

  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    e.cues = cues;
    e.lang = lang;
    localStorage.setItem(STORE, JSON.stringify(cues));
    paint(frameRef.current);
  }, [cues, lang, subs, hud, guides, ready, paint]);

  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    const [w, h] = RES[res];
    e.setSize(w, h);
    paint(frameRef.current);
  }, [res, ready, paint]);

  useEffect(() => { sfxRef.current.muted = muted; }, [muted]);

  /* ---------- playback ---------- */
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const start = performance.now();
    const f0 = frameRef.current >= TOTAL_FRAMES - 1 ? 0 : frameRef.current;
    let prevT = f0 / FPS;
    const loop = (now: number) => {
      const f = f0 + Math.floor(((now - start) / 1000) * FPS);
      if (f >= TOTAL_FRAMES - 1) {
        sfxRef.current.tick(prevT, DURATION);
        seek(TOTAL_FRAMES - 1);
        setPlaying(false);
        return;
      }
      if (f !== frameRef.current) {
        const t = f / FPS;
        sfxRef.current.tick(prevT, t);
        prevT = t;
        seek(f);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, seek]);

  /* keyboard */
  useEffect(() => {
    const h = (ev: KeyboardEvent) => {
      if ((ev.target as HTMLElement)?.tagName === "INPUT" || (ev.target as HTMLElement)?.tagName === "TEXTAREA" || (ev.target as HTMLElement)?.tagName === "SELECT") return;
      if (ev.code === "Space") { ev.preventDefault(); setPlaying((p) => !p); }
      if (ev.code === "ArrowRight") seek(frameRef.current + (ev.shiftKey ? 10 : 1));
      if (ev.code === "ArrowLeft") seek(frameRef.current - (ev.shiftKey ? 10 : 1));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [seek]);

  /* initial frame from URL (?f=) for review / screenshots */
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams(location.search);
    if (q.get("f")) seek(parseInt(q.get("f")!, 10));
    else seek(0);
    if (q.get("lang") === "en") setLang("en");
    (window as any).__seek = seek;
  }, [ready, seek]);

  /* ---------- export ---------- */
  const composite = useCallback((w: number, h: number) => {
    const out = document.createElement("canvas");
    out.width = w; out.height = h;
    const c = out.getContext("2d")!;
    c.drawImage(glRef.current!, 0, 0, w, h);
    c.drawImage(ovRef.current!, 0, 0, w, h);
    return out;
  }, []);

  const withSize = useCallback(async (w: number, h: number, fn: () => Promise<void>) => {
    const e = engineRef.current!;
    const [pw, ph] = [e.width, e.height];
    e.setSize(w, h);
    try { await fn(); } finally { e.setSize(pw, ph); paint(frameRef.current); }
  }, [paint]);

  const exportPng = async () => {
    setBusy(true);
    const [w, h] = RES["1440 × 2560 (final)"];
    await withSize(w, h, async () => {
      paint(frameRef.current);
      const out = composite(w, h);
      const blob: Blob = await new Promise((r) => out.toBlob((b) => r(b!), "image/png"));
      download(blob, `entry-fee_${lang}_f${String(frameRef.current).padStart(4, "0")}_1440x2560.png`);
    });
    setBusy(false);
  };

  const exportSequence = async () => {
    setBusy(true);
    const [w, h] = RES[res];
    const [a, b] = [Math.max(0, range[0]), Math.min(TOTAL_FRAMES - 1, range[1])];
    const zip = new JSZip();
    await withSize(w, h, async () => {
      for (let f = a; f <= b; f++) {
        paint(f);
        const out = composite(w, h);
        const blob: Blob = await new Promise((r) => out.toBlob((bb) => r(bb!), "image/png"));
        zip.file(`frame_${String(f).padStart(4, "0")}.png`, blob);
        setStatus(`Rendering frame ${f} (${f - a + 1}/${b - a + 1})`);
        if (f % 4 === 0) await new Promise((r) => setTimeout(r, 0));
      }
    });
    setStatus("Zipping…");
    const z = await zip.generateAsync({ type: "blob", compression: "STORE" });
    download(z, `entry-fee_${lang}_${w}x${h}_f${a}-${b}.zip`);
    setStatus(`Exported frames ${a}–${b}.`);
    setBusy(false);
  };

  const recordWebm = async () => {
    const e = engineRef.current!;
    setBusy(true); setPlaying(false);
    const [w, h] = [e.width, e.height];
    const comp = document.createElement("canvas");
    comp.width = w; comp.height = h;
    const cc = comp.getContext("2d")!;
    const stream = comp.captureStream(FPS);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (ev) => ev.data.size && chunks.push(ev.data);
    const done = new Promise<void>((r) => { rec.onstop = () => r(); });
    rec.start();
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const step = (now: number) => {
        const f = Math.floor(((now - t0) / 1000) * FPS);
        if (f >= TOTAL_FRAMES) return resolve();
        seek(f);
        cc.drawImage(glRef.current!, 0, 0, w, h);
        cc.drawImage(ovRef.current!, 0, 0, w, h);
        setStatus(`Recording… ${(f / FPS).toFixed(1)}s / ${DURATION}s`);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    rec.stop();
    await done;
    download(new Blob(chunks, { type: "video/webm" }), `entry-fee_${lang}_${w}x${h}_preview.webm`);
    setStatus("WebM saved (silent; real-time capture of the preview).");
    setBusy(false);
  };

  const downloadCues = () => {
    const data = {
      fps: FPS, duration: DURATION, note: "Animation pass: timing cues only, no final voices.",
      cues: cues.map((c) => ({ ...c, startFrame: Math.round(c.start * FPS), endFrame: Math.round(c.end * FPS) })),
    };
    download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), "dialogue_cues.json");
  };
  const importCues = async (file: File) => {
    try {
      const j = JSON.parse(await file.text());
      const arr: Cue[] = (j.cues ?? j).map((c: any) => ({ ...c, start: c.startFrame != null ? c.startFrame / FPS : c.start, end: c.endFrame != null ? c.endFrame / FPS : c.end }));
      setCues(arr);
    } catch { setStatus("Could not read cue file."); }
  };

  const shotIdx = useMemo(() => {
    const t = frame / FPS;
    const i = SHOTS.findIndex((s) => t >= s.t0 && t < s.t1);
    return i < 0 ? SHOTS.length - 1 : i;
  }, [frame]);

  const updateCue = (i: number, patch: Partial<Cue>) => setCues((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  /* ---------- UI ---------- */
  return (
    <div className="min-h-screen bg-[#0d0e16] text-slate-100 flex flex-col lg:flex-row gap-5 p-4 lg:p-6" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* Preview */}
      <div className="flex flex-col items-center gap-3 lg:w-[460px] shrink-0">
        <div className="relative w-full max-w-[420px] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/10 bg-black" style={{ aspectRatio: "9 / 16" }}>
          <canvas ref={glRef} className="absolute inset-0 w-full h-full" />
          <canvas ref={ovRef} className="absolute inset-0 w-full h-full pointer-events-none" />
          {!ready && <div className="absolute inset-0 grid place-items-center text-sm text-slate-400">Loading scene…</div>}
        </div>
        <div className="w-full max-w-[420px] space-y-2">
          <input type="range" min={0} max={TOTAL_FRAMES - 1} value={frame} onChange={(e) => { setPlaying(false); seek(+e.target.value); }} className="w-full accent-orange-400" />
          <div className="flex items-center gap-2 text-sm">
            <button onClick={() => setPlaying((p) => !p)} className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 font-bold text-black min-w-[84px]">{playing ? "Pause" : frame >= TOTAL_FRAMES - 1 ? "Replay" : "Play"}</button>
            <button onClick={() => { setPlaying(false); seek(frame - 1); }} className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20">◀ 1f</button>
            <button onClick={() => { setPlaying(false); seek(frame + 1); }} className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20">1f ▶</button>
            <div className="ml-auto text-right tabular-nums text-slate-300">
              <div className="font-semibold">{fmtTime(frame)} <span className="text-slate-500">/ {DURATION}s</span></div>
              <div className="text-xs text-slate-500">frame {frame} / {TOTAL_FRAMES - 1}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300 pt-1">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={subs} onChange={(e) => setSubs(e.target.checked)} />Timing captions</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={hud} onChange={(e) => setHud(e.target.checked)} />Collection HUD</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />Safe-area guide</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={muted} onChange={(e) => setMuted(e.target.checked)} />Mute SFX</label>
          </div>
        </div>
      </div>

      {/* Panel */}
      <div className="flex-1 min-w-0 max-w-3xl">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <div className="text-[11px] tracking-[0.2em] text-orange-400 font-bold">ANIMATION PASS · 9:16 · 30 FPS · {DURATION}s</div>
            <h1 className="text-2xl lg:text-3xl font-black leading-tight">Entry Fee at My Own Door</h1>
            <p className="text-slate-400 text-sm mt-1">Blocky 3D animated comedy short. Silent timing cues only — final voices come after animation review.</p>
          </div>
          <div className="flex rounded-lg overflow-hidden ring-1 ring-white/15 shrink-0">
            {(["hi", "en"] as Lang[]).map((l) => (
              <button key={l} onClick={() => setLang(l)} className={`px-3 py-2 text-sm font-bold ${lang === l ? "bg-orange-500 text-black" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>{l === "hi" ? "Hinglish ₹" : "English $"}</button>
            ))}
          </div>
        </div>

        <div className="flex gap-1 mb-3 border-b border-white/10">
          {(["shots", "cues", "export"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm font-semibold capitalize -mb-px border-b-2 ${tab === t ? "border-orange-400 text-white" : "border-transparent text-slate-400 hover:text-slate-200"}`}>
              {t === "shots" ? "Shot list" : t === "cues" ? "Dialogue cues" : "Export & run"}
            </button>
          ))}
        </div>

        {tab === "shots" && (
          <div className="space-y-2">
            {SHOTS.map((s, i) => (
              <button key={s.name} onClick={() => { setPlaying(false); seek(Math.round(s.t0 * FPS)); }}
                className={`w-full text-left rounded-xl p-3 ring-1 transition ${i === shotIdx ? "bg-orange-500/15 ring-orange-400/60" : "bg-white/[0.03] ring-white/10 hover:bg-white/[0.07]"}`}>
                <div className="flex justify-between gap-3">
                  <div className="font-bold text-sm">{s.name}</div>
                  <div className="text-xs tabular-nums text-slate-400 shrink-0">{s.t0.toFixed(1)}–{s.t1.toFixed(1)}s · f{Math.round(s.t0 * FPS)}–{Math.round(s.t1 * FPS)}</div>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">{s.note}</div>
              </button>
            ))}
          </div>
        )}

        {tab === "cues" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs">
              <button onClick={downloadCues} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20">Download cues.json</button>
              <label className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer">Import cues.json<input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importCues(e.target.files[0])} /></label>
              <button onClick={() => setCues(DEFAULT_CUES.map((c) => ({ ...c })))} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20">Reset to defaults</button>
              <span className="text-slate-500 self-center">Cues drive the silent mouth movement and the captions. Edit text/timing and scrub — lip flap re-times instantly.</span>
            </div>
            {cues.map((c, i) => (
              <div key={c.id} className={`rounded-xl p-3 ring-1 ${frame / FPS >= c.start && frame / FPS <= c.end ? "ring-orange-400/70 bg-orange-500/10" : "ring-white/10 bg-white/[0.03]"}`}>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select value={c.speaker} onChange={(e) => updateCue(i, { speaker: e.target.value as Speaker })} className="bg-slate-800 rounded px-2 py-1">
                    {(Object.keys(SPEAKER_NAME) as Speaker[]).map((s) => <option key={s} value={s}>{SPEAKER_NAME[s]}</option>)}
                  </select>
                  <label className="flex items-center gap-1">start f<input type="number" value={Math.round(c.start * FPS)} onChange={(e) => updateCue(i, { start: +e.target.value / FPS })} className="w-16 bg-slate-800 rounded px-1.5 py-1" /></label>
                  <label className="flex items-center gap-1">end f<input type="number" value={Math.round(c.end * FPS)} onChange={(e) => updateCue(i, { end: +e.target.value / FPS })} className="w-16 bg-slate-800 rounded px-1.5 py-1" /></label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={!!c.vo} onChange={(e) => updateCue(i, { vo: e.target.checked })} />VO (no lip-sync)</label>
                  <button onClick={() => { setPlaying(false); seek(Math.round(c.start * FPS)); }} className="ml-auto px-2 py-1 rounded bg-white/10 hover:bg-white/20">Go to cue</button>
                </div>
                <textarea value={c.hi} onChange={(e) => updateCue(i, { hi: e.target.value })} rows={2} className="mt-2 w-full bg-slate-900/80 rounded-lg p-2 text-sm" />
                <textarea value={c.en} onChange={(e) => updateCue(i, { en: e.target.value })} rows={2} className="mt-1 w-full bg-slate-900/80 rounded-lg p-2 text-sm text-slate-300" />
              </div>
            ))}
          </div>
        )}

        {tab === "export" && (
          <div className="space-y-4 text-sm">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl p-3 bg-white/[0.04] ring-1 ring-white/10 space-y-2">
                <div className="font-bold">Render resolution</div>
                <select value={res} onChange={(e) => setRes(e.target.value as keyof typeof RES)} className="w-full bg-slate-800 rounded px-2 py-2">
                  {Object.keys(RES).map((k) => <option key={k}>{k}</option>)}
                </select>
                <div className="text-xs text-slate-400">Preview defaults to 540×960. Switch to 1440×2560 for the final render size.</div>
              </div>
              <div className="rounded-xl p-3 bg-white/[0.04] ring-1 ring-white/10 space-y-2">
                <div className="font-bold">Current frame → PNG (1440×2560)</div>
                <button disabled={busy} onClick={exportPng} className="px-3 py-2 rounded-lg bg-orange-500 text-black font-bold disabled:opacity-40">Export frame {frame}</button>
              </div>
              <div className="rounded-xl p-3 bg-white/[0.04] ring-1 ring-white/10 space-y-2">
                <div className="font-bold">PNG sequence (ZIP) at selected resolution</div>
                <div className="flex items-center gap-2 text-xs">from<input type="number" value={range[0]} onChange={(e) => setRange([+e.target.value, range[1]])} className="w-20 bg-slate-800 rounded px-2 py-1" />to<input type="number" value={range[1]} onChange={(e) => setRange([range[0], +e.target.value])} className="w-20 bg-slate-800 rounded px-2 py-1" /></div>
                <button disabled={busy} onClick={exportSequence} className="px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 font-bold disabled:opacity-40">Render frames → ZIP</button>
                <div className="text-xs text-slate-400">Export in chunks (e.g. 0–299) at 1440×2560 to keep browser memory low.</div>
              </div>
              <div className="rounded-xl p-3 bg-white/[0.04] ring-1 ring-white/10 space-y-2">
                <div className="font-bold">Real-time WebM preview</div>
                <button disabled={busy} onClick={recordWebm} className="px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 font-bold disabled:opacity-40">Record full {DURATION}s (silent)</button>
                <div className="text-xs text-slate-400">Records at the current resolution, with captions/HUD toggles as shown.</div>
              </div>
            </div>
            {status && <div className="rounded-lg bg-emerald-500/10 ring-1 ring-emerald-400/30 text-emerald-200 px-3 py-2">{status}</div>}
            <div className="rounded-xl p-4 bg-white/[0.04] ring-1 ring-white/10 space-y-2 text-slate-300">
              <div className="font-bold text-white">Run / edit</div>
              <pre className="text-xs bg-black/40 rounded-lg p-3 overflow-x-auto">{`npm install
npm run dev        # live editable preview
npm run build      # → dist/index.html (single file, playable preview)`}</pre>
              <ul className="list-disc ml-5 space-y-1 text-xs">
                <li><code>src/film/script.ts</code> — all timing: dialogue cues, acting keyframes per character, camera shots, door/prop timing, payment &amp; refund moments.</li>
                <li><code>src/film/set.ts</code> / <code>chars.ts</code> — hallway, door &amp; lock, gaming room, props, and the five blocky characters.</li>
                <li><code>src/film/textures.ts</code> — QR sign, payment phone UI, guest phones, lease plaque (all fictional).</li>
                <li>Every frame is deterministic: <code>engine.renderFrame(n)</code> draws frame <i>n</i> (0–{TOTAL_FRAMES - 1}).</li>
              </ul>
              <div className="font-bold text-white pt-2">Stitch to a 1440×2560 MP4</div>
              <pre className="text-xs bg-black/40 rounded-lg p-3 overflow-x-auto">{`ffmpeg -framerate 30 -i frame_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 14 entry_fee.mp4`}</pre>
              <div className="text-xs text-slate-400">Shortcuts: Space play/pause · ←/→ step 1 frame (Shift = 10). Sound: only a synthesized QR ping, lock click and refund chimes in the live preview; no voices or music.</div>
            </div>
          </div>
        )}
        {status && tab !== "export" && <div className="mt-3 text-xs text-slate-400">{status}</div>}
      </div>
    </div>
  );
}
