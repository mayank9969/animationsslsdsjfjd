import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Director } from "./engine/director";
import { AudioEngine } from "./engine/audio";
import { buildZip } from "./engine/exporter";
import {
  CUES, END_CARD, END_CARD_START, FPS, OUT_H, OUT_W, SFX, SHOTS, SILENCE, SPEAKER_COLOR, SPEAKER_NAME, TOTAL_FRAMES,
  fmtTime, shotAt, type Lang,
} from "./data/timeline";

const MAXF = TOTAL_FRAMES - 1;
const clampF = (f: number) => Math.max(0, Math.min(MAXF, Math.round(f)));

function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const btn = "rounded-lg px-3 py-1.5 text-sm font-semibold transition active:scale-95 disabled:opacity-40";
const btnDark = `${btn} bg-white/10 hover:bg-white/20 text-white`;
const chip = (on: boolean) => `${btn} ${on ? "bg-amber-400 text-black" : "bg-white/10 text-white/70 hover:bg-white/20"}`;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dirRef = useRef<Director | null>(null);
  const audioRef = useRef<AudioEngine>(new AudioEngine());
  const frameRef = useRef(0);

  const [ready, setReady] = useState(false);
  const [frame, setFrameState] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [seekToken, setSeekToken] = useState(0);
  const [lang, setLang] = useState<Lang>("hi");
  const [subs, setSubs] = useState(true);
  const [overlays, setOverlays] = useState(true);
  const [music, setMusic] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const [dof, setDof] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [quality, setQuality] = useState(540);
  const [version, setVersion] = useState(0);
  const [stills, setStills] = useState(true);
  const [busy, setBusy] = useState("");

  const setFrame = useCallback((f: number) => {
    frameRef.current = f;
    setFrameState(f);
  }, []);
  const seek = useCallback((f: number) => {
    setFrame(clampF(f));
    setSeekToken((t) => t + 1);
  }, [setFrame]);

  // director boot (kept across StrictMode remounts)
  useEffect(() => {
    if (!dirRef.current && canvasRef.current) {
      const d = new Director(canvasRef.current);
      dirRef.current = d;
      (window as unknown as { __dir: Director }).__dir = d;
    }
    setReady(true);
  }, []);

  // resolution of the on-screen preview
  useEffect(() => {
    dirRef.current?.setSize(quality, Math.round((quality * 16) / 9), Math.min(window.devicePixelRatio || 1, 1.5) > 1.2 && quality < 700 ? 1.25 : 1);
    dirRef.current?.render(frameRef.current, { lang, dof });
  }, [quality, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // draw whenever the addressed frame / options change
  useEffect(() => {
    dirRef.current?.render(frame, { lang, dof });
  }, [frame, lang, dof, version, ready]);

  // playback clock (+ audio)
  useEffect(() => {
    if (!playing) {
      audioRef.current.stop();
      return;
    }
    const startFrame = frameRef.current >= MAXF ? 0 : frameRef.current;
    if (startFrame !== frameRef.current) setFrame(startFrame);
    const t0 = performance.now();
    if (speed === 1 && (music || sfxOn)) audioRef.current.play(startFrame, { music, sfx: sfxOn });
    let raf = 0;
    const tick = () => {
      const f = startFrame + Math.floor(((performance.now() - t0) / 1000) * FPS * speed);
      if (f >= MAXF) {
        setFrame(MAXF);
        setPlaying(false);
        return;
      }
      if (f !== frameRef.current) setFrame(f);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      audioRef.current.stop();
    };
  }, [playing, seekToken, music, sfxOn, speed, setFrame]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" && (e.target as HTMLInputElement).type !== "range") return;
      if (tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        setPlaying(false);
        seek(frameRef.current + (e.shiftKey ? 10 : 1));
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        setPlaying(false);
        seek(frameRef.current - (e.shiftKey ? 10 : 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [seek]);

  const shot = shotAt(frame);
  const activeCue = useMemo(() => CUES.find((c) => frame >= c.start && frame <= c.end), [frame, version]);
  const activeSfx = SFX.filter((s) => frame >= s.frame && frame < s.frame + Math.max(14, s.dur ?? 14));
  const inSilence = frame >= SILENCE.start && frame < SILENCE.end;
  const card = END_CARD[lang];
  const cardIn = frame >= END_CARD_START ? Math.min(1, (frame - END_CARD_START) / 9) : 0;

  const downloadFrame = async () => {
    if (!dirRef.current) return;
    setBusy(`Rendering frame ${frame} at ${OUT_W}×${OUT_H}…`);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const blob = await dirRef.current.snapshot(frame, OUT_W, OUT_H, { lang, dof });
      download(blob, `frame_${String(frame).padStart(4, "0")}_${OUT_W}x${OUT_H}.png`);
    } catch (e) {
      alert("Frame render failed: " + (e as Error).message);
    }
    setBusy("");
  };
  const downloadZip = async () => {
    setBusy("Building ZIP…");
    await new Promise((r) => setTimeout(r, 30));
    try {
      const blob = await buildZip({ lang, director: dirRef.current, stills, onProgress: setBusy });
      download(blob, "kabir_bhoot_jolokia_karma_source.zip");
    } catch (e) {
      alert("ZIP failed: " + (e as Error).message);
    }
    setBusy("");
  };

  const pct = (f: number) => `${(f / MAXF) * 100}%`;

  return (
    <div className="min-h-screen bg-[#0d0f17] text-white" style={{ fontFamily: "'Nunito','Segoe UI',system-ui,sans-serif" }}>
      <header className="flex flex-wrap items-center gap-3 border-b border-white/10 px-5 py-3">
        <div className="text-lg font-black tracking-tight">
          <span className="text-amber-400">KABIR KA BHOOT JOLOKIA KARMA</span>
          <span className="ml-2 text-xs font-semibold text-white/50">Roblox-style comedy short · animation-first preview · {OUT_W}×{OUT_H} · {FPS} fps · 1:00</span>
        </div>
        <div className="ml-auto text-xs text-white/50">Space = play/pause · ←/→ = frame · Shift = ±10</div>
      </header>

      <main className="flex flex-wrap items-start justify-center gap-6 p-5">
        {/* ------------------------------ phone preview */}
        <section className="flex flex-col items-center gap-3">
          <div
            className="relative overflow-hidden rounded-[28px] border-[6px] border-[#262a3a] bg-black shadow-2xl"
            style={{ aspectRatio: "9 / 16", height: "min(84vh, 880px)", containerType: "size" }}
          >
            <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
            {!ready && <div className="absolute inset-0 grid place-items-center text-white/60">Loading scene…</div>}

            {overlays && (
              <>
                <div className="pointer-events-none absolute left-[3cqw] top-[1.6cqh] flex flex-col gap-[0.6cqh]">
                  <span className="w-fit rounded bg-black/55 px-[1.6cqw] py-[0.3cqh] font-mono text-[1.5cqh] text-emerald-300">
                    {fmtTime(frame)} · f{frame} · shot {shot.id}
                  </span>
                  <span className="w-fit max-w-[70cqw] rounded bg-black/45 px-[1.6cqw] py-[0.3cqh] text-[1.35cqh] text-white/80">{shot.title}</span>
                </div>
                <div className="pointer-events-none absolute right-[3cqw] top-[1.6cqh] flex flex-col items-end gap-[0.6cqh]">
                  {activeSfx.map((s) => (
                    <span key={s.id} className="rounded bg-fuchsia-600/80 px-[1.6cqw] py-[0.3cqh] text-[1.45cqh] font-bold italic">♪ [{s.label}]</span>
                  ))}
                  {inSilence && <span className="rounded bg-black/70 px-[1.6cqw] py-[0.3cqh] text-[1.45cqh] font-bold text-sky-300">— 1.5 s SILENCE —</span>}
                </div>
              </>
            )}

            {subs && activeCue && !(frame >= END_CARD_START && activeCue.who === "date") && (
              <div
                className="pointer-events-none absolute left-0 right-0 flex justify-center px-[5cqw]"
                style={{ bottom: frame >= END_CARD_START ? "25cqh" : "17cqh" }}
              >
                <div className="max-w-full rounded-[1.4cqh] bg-black/62 px-[3.5cqw] py-[1.1cqh] text-center" style={{ backdropFilter: "blur(2px)" }}>
                  <div className="text-[1.5cqh] font-black tracking-wider" style={{ color: SPEAKER_COLOR[activeCue.who] }}>
                    {SPEAKER_NAME[activeCue.who]}
                  </div>
                  <div className="text-[2.45cqh] font-extrabold leading-tight text-white" style={{ textShadow: "0 2px 0 #000" }}>
                    {activeCue.text[lang]}
                  </div>
                </div>
              </div>
            )}

            {cardIn > 0 && (
              <div
                className="pointer-events-none absolute bottom-[2cqh] left-[4cqw] right-[4cqw] flex flex-col items-center gap-[1cqh] rounded-[2cqh] border-[0.4cqh] border-amber-300/80 bg-gradient-to-b from-[#1b1030]/92 to-[#0d0720]/95 px-[3cqw] py-[1.4cqh]"
                style={{ opacity: cardIn, transform: `translateY(${(1 - cardIn) * 6}cqh)` }}
              >
                <div className="text-center text-[2.7cqh] font-black leading-none tracking-tight text-amber-300" style={{ textShadow: "0 0.3cqh 0 #7a1d00" }}>
                  {card.title}
                </div>
                <div className="flex w-full gap-[2cqw]">
                  <div className="flex-1 rounded-[1.2cqh] bg-emerald-500 py-[0.8cqh] text-center text-[1.9cqh] font-black text-black">{card.a}</div>
                  <div className="flex-1 rounded-[1.2cqh] bg-rose-500 py-[0.8cqh] text-center text-[1.9cqh] font-black text-white">{card.b}</div>
                </div>
                <div className="text-[1.7cqh] font-bold text-white/90">{card.comment}</div>
                <div className="rounded-full bg-red-600 px-[4cqw] py-[0.6cqh] text-[1.8cqh] font-black tracking-wide">{card.subscribe}</div>
              </div>
            )}
          </div>
          <div className="text-xs text-white/50">Live Three.js preview · target export {OUT_W}×{OUT_H} (manual)</div>
        </section>

        {/* ------------------------------ controls */}
        <section className="flex w-full max-w-[620px] flex-col gap-4">
          <div className="rounded-2xl bg-white/5 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button className={`${btn} bg-amber-400 px-5 text-black`} onClick={() => setPlaying((p) => !p)}>
                {playing ? "❚❚ Pause" : "▶ Play"}
              </button>
              <button className={btnDark} onClick={() => { setPlaying(false); seek(0); }}>⏮ Start</button>
              <button className={btnDark} onClick={() => { setPlaying(false); seek(frame - 30); }}>−1s</button>
              <button className={btnDark} onClick={() => { setPlaying(false); seek(frame - 1); }}>◀ 1f</button>
              <button className={btnDark} onClick={() => { setPlaying(false); seek(frame + 1); }}>1f ▶</button>
              <button className={btnDark} onClick={() => { setPlaying(false); seek(frame + 30); }}>+1s</button>
              <label className="ml-auto flex items-center gap-2 text-sm text-white/70">
                frame
                <input
                  type="number"
                  min={0}
                  max={MAXF}
                  value={frame}
                  onChange={(e) => { setPlaying(false); seek(Number(e.target.value) || 0); }}
                  className="w-20 rounded bg-black/50 px-2 py-1 font-mono text-white"
                />
                <span className="font-mono text-emerald-300">{fmtTime(frame)}</span>
              </label>
            </div>

            {/* timeline */}
            <div className="relative mt-4 h-16">
              <div className="absolute inset-x-0 top-0 h-3 rounded bg-black/40">
                {SHOTS.map((s) => (
                  <div key={s.id} className="absolute top-0 h-3 border-l border-white/40" style={{ left: pct(s.start) }} title={s.title} />
                ))}
                <div className="absolute top-0 h-3 bg-sky-400/50" style={{ left: pct(SILENCE.start), width: `${((SILENCE.end - SILENCE.start) / MAXF) * 100}%` }} title="silence" />
                <div className="absolute top-0 h-3 bg-amber-300/40" style={{ left: pct(END_CARD_START), width: `${((MAXF - END_CARD_START) / MAXF) * 100}%` }} title="end card" />
              </div>
              <div className="absolute inset-x-0 top-4 h-4">
                {CUES.map((c) => (
                  <div
                    key={c.id}
                    className="absolute h-4 rounded-sm opacity-85"
                    style={{ left: pct(c.start), width: `${((c.end - c.start) / MAXF) * 100}%`, background: SPEAKER_COLOR[c.who] }}
                    title={`${c.who}: ${c.text[lang]}`}
                  />
                ))}
              </div>
              <div className="absolute inset-x-0 top-9 h-2">
                {SFX.map((s) => (
                  <div key={s.id} className="absolute h-2 w-[3px] bg-fuchsia-400" style={{ left: pct(s.frame) }} title={s.label} />
                ))}
              </div>
              <input
                type="range"
                min={0}
                max={MAXF}
                value={frame}
                onChange={(e) => seek(Number(e.target.value))}
                className="absolute inset-x-0 top-11 w-full accent-amber-400"
              />
            </div>
            <div className="mt-1 flex gap-3 text-[11px] text-white/50">
              <span><i className="mr-1 inline-block h-2 w-2 bg-amber-300" />dialogue cues</span>
              <span><i className="mr-1 inline-block h-2 w-2 bg-fuchsia-400" />SFX</span>
              <span><i className="mr-1 inline-block h-2 w-2 bg-sky-400" />silence</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/5 p-4">
            <span className="mr-1 text-xs font-bold uppercase tracking-wider text-white/50">Dialogue track</span>
            <button className={chip(lang === "hi")} onClick={() => setLang("hi")}>Hinglish</button>
            <button className={chip(lang === "en")} onClick={() => setLang("en")}>English</button>
            <span className="mx-2 h-5 w-px bg-white/15" />
            <button className={chip(subs)} onClick={() => setSubs(!subs)}>Subtitles</button>
            <button className={chip(overlays)} onClick={() => setOverlays(!overlays)}>Editor overlays</button>
            <button className={chip(dof)} onClick={() => setDof(!dof)}>Rack focus (DOF)</button>
            <button className={chip(music)} onClick={() => setMusic(!music)}>Phonk bed</button>
            <button className={chip(sfxOn)} onClick={() => setSfxOn(!sfxOn)}>SFX</button>
            <label className="ml-auto flex items-center gap-2 text-sm text-white/70">
              speed
              <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="rounded bg-black/50 px-2 py-1">
                <option value={0.25}>0.25×</option>
                <option value={0.5}>0.5×</option>
                <option value={1}>1×</option>
              </select>
              preview
              <select value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="rounded bg-black/50 px-2 py-1">
                <option value={405}>405p</option>
                <option value={540}>540p</option>
                <option value={720}>720p</option>
              </select>
            </label>
            <div className="w-full text-[11px] text-white/45">
              No voice-over is generated — mouths are driven by replaceable cue windows (<code>mouthAt()</code>). Audio plays at 1× only; music is cut for the 1.5 s silence and ducked under dialogue.
            </div>
          </div>

          <div className="rounded-2xl bg-white/5 p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/50">Shots (click to jump)</div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {SHOTS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setPlaying(false); seek(s.start + 1); }}
                  className={`rounded-lg px-3 py-1.5 text-left text-xs ${shot.id === s.id ? "bg-amber-400 text-black" : "bg-white/8 hover:bg-white/15"}`}
                >
                  <b>{s.id}</b> · {fmtTime(s.start)}–{fmtTime(s.end)} · {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white/5 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white/50">Cue editor — timing &amp; subtitles ({lang === "hi" ? "Hinglish" : "English"})</span>
              <span className="text-[11px] text-white/40">frames @ {FPS} fps · edits feed export</span>
            </div>
            <div className="flex max-h-[360px] flex-col gap-2 overflow-auto pr-1">
              {CUES.map((c) => {
                const cps = c.text[lang].length / Math.max(0.1, (c.end - c.start) / FPS);
                return (
                  <div key={c.id} className="rounded-lg bg-black/30 p-2">
                    <div className="flex items-center gap-2 text-xs">
                      <button className="rounded px-2 py-0.5 font-black text-black" style={{ background: SPEAKER_COLOR[c.who] }} onClick={() => { setPlaying(false); seek(c.start + 2); }}>
                        {SPEAKER_NAME[c.who]}
                      </button>
                      <input type="number" value={c.start} className="w-16 rounded bg-black/50 px-1 py-0.5 font-mono" onChange={(e) => { c.start = clampF(Number(e.target.value)); setVersion((v) => v + 1); }} />
                      <span>→</span>
                      <input type="number" value={c.end} className="w-16 rounded bg-black/50 px-1 py-0.5 font-mono" onChange={(e) => { c.end = clampF(Number(e.target.value)); setVersion((v) => v + 1); }} />
                      <span className={`ml-auto font-mono ${cps > 22 ? "text-amber-300" : "text-white/40"}`} title="characters per second — high values mean a very fast read">
                        {cps.toFixed(0)} cps{cps > 22 ? " ⚠" : ""}
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      value={c.text[lang]}
                      onChange={(e) => { c.text[lang] = e.target.value; setVersion((v) => v + 1); }}
                      className="mt-1 w-full resize-none rounded bg-black/50 px-2 py-1 text-sm"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">Manual export</div>
            <div className="flex flex-wrap items-center gap-2">
              <button className={`${btn} bg-amber-400 text-black`} disabled={!!busy} onClick={downloadZip}>⬇ Source ZIP (project + timing)</button>
              <button className={btnDark} disabled={!!busy} onClick={downloadFrame}>🖼 Frame PNG {OUT_W}×{OUT_H}</button>
              <label className="flex items-center gap-1 text-xs text-white/70">
                <input type="checkbox" checked={stills} onChange={(e) => setStills(e.target.checked)} /> include shot stills
              </label>
            </div>
            {busy && <div className="mt-2 text-sm text-amber-200">{busy}</div>}
            <p className="mt-3 text-[11px] leading-relaxed text-white/50">
              The ZIP holds the full React + Three.js source, timing.json, SRT/VTT (Hinglish + English), cue/SFX/shot CSVs, texture PNGs, and a Roblox Studio camera/subtitle scaffold. Nothing here renders or encodes the final video — step through frames and export on your own machine.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
