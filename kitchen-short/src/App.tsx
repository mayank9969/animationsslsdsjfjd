import { useCallback, useEffect, useRef, useState } from "react";
import { Director } from "./engine/director";
import { CUES, SCENES, T } from "./engine/story";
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
const TOTAL = T.end + T.card;
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dirRef = useRef<Director | null>(null);
  const tRef = useRef(0);
  const playRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [lang, setLang] = useState<Lang>("hi");
  const [shot, setShot] = useState("");
  const [showCard, setShowCard] = useState(true);
  const [card, setCard] = useState({ line1: "", line2: "Check the wheels before you sign. 🛞", line3: "Follow for the next town story" });
  const [rec, setRec] = useState<{ on: boolean; t: number }>({ on: false, t: 0 });
  const recSignal = useRef({ stop: false });
  const draw = useCallback((time: number) => {
    const d = dirRef.current;
    if (!d) return;
    d.render(Math.min(time, T.end));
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

  // playback loop
  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playRef.current) {
        tRef.current += dt;
        if (tRef.current >= TOTAL) {
          tRef.current = TOTAL;
          playRef.current = false;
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
      tRef.current = Math.max(0, Math.min(TOTAL, time));
      setT(tRef.current);
      draw(tRef.current);
    },
    [draw]
  );
  const toggle = useCallback(() => {
    if (tRef.current >= TOTAL - 0.01) tRef.current = 0;
    playRef.current = !playRef.current;
    setPlaying(playRef.current);
  }, []);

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
    setLang(l);
    dirRef.current?.setLang(l);
    draw(tRef.current);
  };

  const download = (blob: Blob, name: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };

  const recordMaster = async () => {
    const d = dirRef.current;
    if (!d || rec.on) return;
    playRef.current = false;
    setPlaying(false);
    recSignal.current.stop = false;
    setRec({ on: true, t: 0 });
    const blob = await d.record((time) => setRec({ on: true, t: time }), recSignal.current);
    setRec({ on: false, t: 0 });
    download(blob, `kitchen-short-${lang}-1080x1920-silent.webm`);
    seek(0);
  };

  const exportJson = () => {
    const d = dirRef.current;
    if (!d) return;
    const data = {
      title: TITLES[lang],
      format: { width: 1080, height: 1920, fps: 30, audio: "none (silent master)" },
      rig: "R6-style: Torso 2x2x1, Head 1.2, Arms/Legs 1x2x1. Joints: hip(y), torso(lean,twist,roll), head(pitch,yaw,roll), shoulders(fwd,out), hips(fwd,out)",
      note: "Native .rbxl export is not available from a browser build. This file carries the full body-animation, face-animation, camera and dialogue-cue data for rebuilding the scene in Roblox Studio.",
      endCard: { ...card, showAfter: T.end, duration: T.card },
      ...d.story.dump(),
    };
    download(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }), `kitchen-short-${lang}-animation-data.json`);
  };

  const saveFrame = () => {
    canvasRef.current?.toBlob((b) => b && download(b, `frame-${t.toFixed(2)}s.png`));
  };

  const cardOn = showCard && t >= T.end - 0.001;
  const activeScene = SCENES.find((s) => t >= s.t0 && t < s.t1) ?? SCENES[SCENES.length - 1];

  return (
    <div className="min-h-screen bg-[#0d0f14] text-slate-200 flex flex-col">
      <header className="px-5 py-3 border-b border-white/10 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[240px]">
          <div className="text-[11px] uppercase tracking-[0.2em] text-amber-400/80">Roblox Town Story · Short · 9:16 · silent master</div>
          <h1 className="text-lg font-bold text-white">{TITLES[lang]}</h1>
        </div>
        <div className="flex rounded-lg overflow-hidden border border-white/15 text-sm">
          {(["hi", "en"] as Lang[]).map((l) => (
            <button key={l} onClick={() => changeLang(l)} className={`px-4 py-1.5 ${lang === l ? "bg-amber-400 text-black font-semibold" : "bg-white/5 hover:bg-white/10"}`}>
              {l === "hi" ? "Hinglish" : "English"}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row gap-5 p-4 lg:p-5 items-start justify-center">
        {/* stage */}
        <section className="flex flex-col items-center gap-3 w-full lg:w-auto">
          <div className="relative bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10" style={{ height: "min(78vh, 880px)", aspectRatio: "9/16", maxWidth: "100%" }}>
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
            {!playing && ready && t < 0.05 && (
              <button onClick={toggle} className="absolute inset-0 m-auto w-20 h-20 rounded-full bg-white/90 text-black text-3xl grid place-items-center shadow-xl">▶</button>
            )}
          </div>
          {/* transport */}
          <div className="w-full" style={{ maxWidth: "min(78vh * 0.5625, 100%)" }}>
            <div className="flex items-center gap-3">
              <button onClick={toggle} className="w-10 h-10 rounded-full bg-amber-400 text-black font-bold shrink-0">{playing ? "❚❚" : "▶"}</button>
              <div className="flex-1 relative">
                <input type="range" min={0} max={TOTAL} step={1 / 30} value={t} onChange={(e) => seek(parseFloat(e.target.value))} className="w-full accent-amber-400" />
                <div className="absolute -top-0.5 left-0 right-0 h-1 pointer-events-none">
                  {SCENES.slice(1).map((s) => (
                    <div key={s.n} className="absolute top-0 h-2 w-px bg-white/40" style={{ left: `${(s.t0 / TOTAL) * 100}%` }} />
                  ))}
                  <div className="absolute top-0 h-2 w-px bg-amber-300" style={{ left: `${(T.end / TOTAL) * 100}%` }} />
                </div>
              </div>
              <div className="text-xs tabular-nums text-slate-400 w-28 text-right">{fmt(t)} / {fmt(T.end)}</div>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 flex justify-between">
              <span>Scene {activeScene.n} · {activeScene.name}</span>
              <span className="truncate ml-2">{shot}</span>
            </div>
          </div>
        </section>

        {/* side panel */}
        <aside className="w-full lg:w-[440px] flex flex-col gap-4">
          <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4">
            <h2 className="text-sm font-semibold text-white mb-2">Scenes</h2>
            <div className="grid grid-cols-2 gap-2">
              {SCENES.map((s) => (
                <button key={s.n} onClick={() => seek(s.t0)} className={`text-left text-xs rounded-lg px-3 py-2 border ${activeScene.n === s.n ? "border-amber-400 bg-amber-400/10" : "border-white/10 hover:bg-white/5"}`}>
                  <div className="font-semibold text-white">{s.n}. {s.name}</div>
                  <div className="text-slate-400">{fmt(s.t0)} – {fmt(s.t1)}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4">
            <div className="flex items-baseline justify-between mb-2">
              <h2 className="text-sm font-semibold text-white">Dialogue cue sheet</h2>
              <span className="text-[11px] text-slate-500">timing reference only — no audio</span>
            </div>
            <div className="max-h-[300px] overflow-y-auto pr-1 flex flex-col gap-2">
              {CUES.map((c) => {
                const on = t >= c.start && t <= c.end;
                return (
                  <button key={c.id} onClick={() => seek(c.start - 0.2)} className={`text-left rounded-lg p-2 border text-xs ${on ? "border-amber-400 bg-amber-400/10" : "border-white/10 hover:bg-white/5"}`}>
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
                <input type="checkbox" checked={showCard} onChange={(e) => setShowCard(e.target.checked)} className="accent-amber-400" /> show after {fmt(T.end)}
              </label>
            </div>
            {(["line1", "line2", "line3"] as const).map((k) => (
              <input key={k} value={card[k]} onChange={(e) => setCard({ ...card, [k]: e.target.value })} className="w-full mb-1.5 bg-black/40 border border-white/10 rounded px-2 py-1 text-xs text-white" />
            ))}
            <button onClick={() => seek(T.end)} className="text-xs text-amber-300 hover:underline">Jump to last reaction + end card</button>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4">
            <h2 className="text-sm font-semibold text-white mb-2">Export</h2>
            <div className="flex flex-col gap-2 text-xs">
              <button onClick={recordMaster} disabled={rec.on || !ready} className="rounded-lg bg-amber-400 text-black font-semibold py-2 disabled:opacity-60">
                {rec.on ? `Recording… ${rec.t.toFixed(1)}s / ${T.end.toFixed(1)}s` : "Record clean silent master (WebM · 1080×1920 · 30 fps)"}
              </button>
              {rec.on && <button onClick={() => (recSignal.current.stop = true)} className="rounded-lg border border-white/20 py-1.5">Stop</button>}
              <div className="flex gap-2">
                <button onClick={exportJson} className="flex-1 rounded-lg border border-white/20 hover:bg-white/5 py-2">Animation data (JSON)</button>
                <button onClick={saveFrame} className="flex-1 rounded-lg border border-white/20 hover:bg-white/5 py-2">Save frame (PNG)</button>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                The master records only the 3D canvas: no captions, controls or end card. Face tracks (brows, eyes, mouth, teeth) are stored separately from body tracks, and the mouth flap is a placeholder layer driven by the cue windows, so recorded lines can be lip-synced later. A native Roblox Studio file can't be written from a browser; the JSON holds every rig, face, camera and cue track for rebuilding it there.
              </p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}
