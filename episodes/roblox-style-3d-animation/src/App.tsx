import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Director } from "./engine/director";
import { AudioEngine } from "./engine/audio";
import { buildZip } from "./engine/exporter";
import { renderMp4 } from "./engine/videoExporter";
import {
  END_CARD, FPS, OUT_H, OUT_W, SPEAKER_COLOR, SPEAKER_NAME, TOTAL_FRAMES,
  fmtTime, getRetimedCues, getRetimedEndCardStart, getRetimedSfx, getRetimedShots, getRetimedSilence,
  shotAt, sourceFrameAtOutputFrame, type Lang,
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
  const [overlays, setOverlays] = useState(true);
  const [musicByLang, setMusicByLang] = useState<Record<Lang, boolean>>({ hi: true, en: false });
  const [sfxByLang, setSfxByLang] = useState<Record<Lang, boolean>>({ hi: true, en: false });
  const music = musicByLang[lang];
  const sfxOn = sfxByLang[lang];
  const [dialogueOn, setDialogueOn] = useState(true);
  const [voiceReady, setVoiceReady] = useState(false);
  const [voiceLoadComplete, setVoiceLoadComplete] = useState(false);
  const [audioGate, setAudioGate] = useState<"locked" | "unlocking" | "loading" | "ready" | "blocked">("locked");
  const [dof, setDof] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [quality, setQuality] = useState(540);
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
  const togglePlayback = useCallback(() => {
    if (busy || audioGate === "unlocking" || audioGate === "loading") return;
    if (playing) {
      setPlaying(false);
      return;
    }
    if (speed !== 1 || (!music && !sfxOn && !dialogueOn)) {
      setPlaying(true);
      return;
    }
    setAudioGate("unlocking");
    const unlock = audioRef.current.unlock();
    void unlock.then(async (unlocked) => {
      if (!unlocked) {
        setAudioGate("blocked");
        return;
      }
      if (dialogueOn) {
        setAudioGate("loading");
        await audioRef.current.preloadTrack(lang);
      }
      setAudioGate("ready");
      setPlaying(true);
    }).catch((error: unknown) => {
      console.warn("Could not prepare audio for playback", error);
      setAudioGate("blocked");
    });
  }, [busy, audioGate, playing, speed, music, sfxOn, dialogueOn, lang]);

  // director boot (kept across StrictMode remounts)
  useEffect(() => {
    if (!dirRef.current && canvasRef.current) {
      const d = new Director(canvasRef.current);
      dirRef.current = d;
      (window as unknown as { __dir: Director }).__dir = d;
    }
    setReady(true);
  }, []);

  // Preload the resynced one-source dialogue master before playback.
  useEffect(() => {
    let current = true;
    setVoiceReady(false);
    setVoiceLoadComplete(false);
    void audioRef.current.preloadTrack(lang).then((loaded) => {
      if (!current) return;
      setVoiceReady(loaded);
      setVoiceLoadComplete(true);
    });
    return () => { current = false; };
  }, [lang]);

  // resolution of the on-screen preview
  useEffect(() => {
    dirRef.current?.setSize(quality, Math.round((quality * 16) / 9), Math.min(window.devicePixelRatio || 1, 1.5) > 1.2 && quality < 700 ? 1.25 : 1);
    dirRef.current?.render(frameRef.current, { lang, dof });
  }, [quality, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // draw whenever the addressed frame / options change
  useEffect(() => {
    dirRef.current?.render(frame, { lang, dof });
  }, [frame, lang, dof, ready]);

  // playback clock (+ audio)
  useEffect(() => {
    if (!playing) {
      audioRef.current.stop();
      return;
    }
    const startFrame = frameRef.current >= MAXF ? 0 : frameRef.current;
    if (startFrame !== frameRef.current) setFrame(startFrame);
    const t0 = performance.now() + 60; // match the AudioContext's 60 ms scheduling lead
    if (speed === 1 && (music || sfxOn || dialogueOn)) {
      void audioRef.current.play(startFrame, { music, sfx: sfxOn, dialogue: dialogueOn, lang });
    }
    let raf = 0;
    const tick = () => {
      const f = startFrame + Math.max(0, Math.floor(((performance.now() - t0) / 1000) * FPS * speed));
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
  }, [playing, seekToken, music, sfxOn, dialogueOn, lang, speed, setFrame]);

  // keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (busy) return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" && (e.target as HTMLInputElement).type !== "range") return;
      if (tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlayback();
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
  }, [busy, seek, togglePlayback]);

  const cues = useMemo(() => getRetimedCues(lang), [lang]);
  const shots = useMemo(() => getRetimedShots(lang), [lang]);
  const sfx = useMemo(() => getRetimedSfx(lang), [lang]);
  const silence = useMemo(() => getRetimedSilence(lang), [lang]);
  const endCardStart = useMemo(() => getRetimedEndCardStart(lang), [lang]);
  const shot = shotAt(sourceFrameAtOutputFrame(frame, lang));
  const shotTitle = lang === "en"
    ? shot.title.replace(/\bBunty\b/g, "Ben").replace(/\bKabir\b/g, "Kyle")
    : shot.title;
  const activeSfx = sfx.filter((s) => frame >= s.frame && frame < s.frame + Math.max(14, s.dur ?? 14));
  const inSilence = frame >= silence.start && frame < silence.end;
  const card = END_CARD[lang];
  const cardIn = frame >= endCardStart ? Math.min(1, (frame - endCardStart) / 9) : 0;
  const audioStatus = speed !== 1
    ? "Audio off at slow speed — set 1×"
    : !dialogueOn
      ? "Dialogue WAVs off"
      : audioGate === "blocked"
        ? "Audio blocked — tap Play again"
        : audioGate === "unlocking"
          ? "Enabling audio…"
            : audioGate === "loading"
              ? "Starting dialogue track…"
              : audioGate === "ready"
                ? voiceReady ? "Audio ready · master track playing" : "Audio on · dialogue master unavailable"
                : !voiceReady
                  ? voiceLoadComplete ? "Dialogue master load issue" : "Loading dialogue master…"
                  : "Dialogue master ready · tap Play";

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
      download(blob, `${lang === "hi" ? "kabir" : "kyle"}_ghost_pepper_karma_source.zip`);
    } catch (e) {
      alert("ZIP failed: " + (e as Error).message);
    }
    setBusy("");
  };
  const downloadVideo = async (exportLang: Lang) => {
    const director = dirRef.current;
    if (!director || busy) return;
    setPlaying(false);
    audioRef.current.stop();
    setBusy(`Preparing ${exportLang === "hi" ? "Hinglish" : "English"} MP4…`);
    await new Promise((r) => setTimeout(r, 30));
    try {
      const blob = await renderMp4(director, audioRef.current, {
        lang: exportLang,
        dof,
        music: musicByLang[exportLang],
        sfx: sfxByLang[exportLang],
        restoreFrame: frameRef.current,
        restoreOpts: { lang, dof },
        onProgress: setBusy,
      });
      download(blob, exportLang === "hi"
        ? "kabir_ka_bhoot_jolokia_karma_hinglish.mp4"
        : "kyles_ghost_pepper_karma_english.mp4");
    } catch (e) {
      alert(`${exportLang === "hi" ? "Hinglish" : "English"} MP4 export failed: ${(e as Error).message}`);
    } finally {
      setBusy("");
    }
  };

  const pct = (f: number) => `${(f / MAXF) * 100}%`;

  return (
    <div className="min-h-screen bg-[#0d0f17] text-white" style={{ fontFamily: "'Nunito','Segoe UI',system-ui,sans-serif" }}>
      <header className="flex flex-wrap items-center gap-3 border-b border-white/10 px-5 py-3">
        <div className="text-lg font-black tracking-tight">
          <span className="text-amber-400">{card.title}</span>
          <span className="ml-2 text-xs font-semibold text-white/50">Roblox-style comedy short · frame-synced dialogue · {OUT_W}×{OUT_H} · {FPS} fps · {fmtTime(MAXF)}</span>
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
                    {fmtTime(frame)} · f{frame} · shot {lang === "en" ? shot.id.replace(/bunty/g, "ben").replace(/kabir/g, "kyle") : shot.id}
                  </span>
                  <span className="w-fit max-w-[70cqw] rounded bg-black/45 px-[1.6cqw] py-[0.3cqh] text-[1.35cqh] text-white/80">{shotTitle}</span>
                </div>
                <div className="pointer-events-none absolute right-[3cqw] top-[1.6cqh] flex flex-col items-end gap-[0.6cqh]">
                  {sfxOn && activeSfx.map((s) => (
                    <span key={s.id} className="rounded bg-fuchsia-600/80 px-[1.6cqw] py-[0.3cqh] text-[1.45cqh] font-bold italic">♪ [{s.label}]</span>
                  ))}
                  {inSilence && <span className="rounded bg-black/70 px-[1.6cqw] py-[0.3cqh] text-[1.45cqh] font-bold text-sky-300">— 1.5 s DIALOGUE{music ? " + MUSIC" : ""} DROP —</span>}
                </div>
              </>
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
          <div className="text-xs text-white/50">Live Three.js preview · MP4 target {OUT_W}×{OUT_H} at {FPS} fps</div>
        </section>

        {/* ------------------------------ controls */}
        <section
          className={`flex w-full max-w-[620px] flex-col gap-4 ${busy ? "pointer-events-none opacity-80" : ""}`}
          aria-busy={!!busy}
          inert={!!busy}
        >
          <div className="rounded-2xl bg-white/5 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button className={`${btn} bg-amber-400 px-5 text-black`} onClick={togglePlayback}>
                {playing ? "❚❚ Pause" : audioGate === "unlocking" || audioGate === "loading" ? "Loading voice…" : "▶ Play"}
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
                {shots.map((s) => (
                  <div key={s.id} className="absolute top-0 h-3 border-l border-white/40" style={{ left: pct(s.start) }} title={s.title} />
                ))}
                <div className="absolute top-0 h-3 bg-sky-400/50" style={{ left: pct(silence.start), width: `${((silence.end - silence.start) / MAXF) * 100}%` }} title={music ? "dialogue + music drop" : "dialogue drop"} />
                <div className="absolute top-0 h-3 bg-amber-300/40" style={{ left: pct(endCardStart), width: `${((MAXF - endCardStart) / MAXF) * 100}%` }} title="end card" />
              </div>
              <div className="absolute inset-x-0 top-4 h-4">
                {cues.map((c) => (
                  <div
                    key={c.id}
                    className="absolute h-4 rounded-sm opacity-85"
                    style={{ left: pct(c.start), width: `${((c.end - c.start) / MAXF) * 100}%`, background: SPEAKER_COLOR[c.who] }}
                    title={`${c.who}: ${c.text[lang]}`}
                  />
                ))}
              </div>
              <div className="absolute inset-x-0 top-9 h-2">
                {sfx.map((s) => (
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
            <button className={chip(overlays)} onClick={() => setOverlays(!overlays)}>Editor overlays</button>
            <button className={chip(dof)} onClick={() => setDof(!dof)}>Rack focus (DOF)</button>
            <button className={chip(music)} onClick={() => setMusicByLang((current) => ({ ...current, [lang]: !current[lang] }))}>Phonk bed</button>
            <button className={chip(dialogueOn)} onClick={() => setDialogueOn(!dialogueOn)}>Dialogue WAVs</button>
            <span className={`text-[10px] ${audioGate === "blocked" || (voiceLoadComplete && !voiceReady) ? "text-rose-300" : audioGate === "ready" && voiceReady ? "text-emerald-300" : "text-white/45"}`} aria-live="polite">
              {audioStatus}
            </span>
            <button className={chip(sfxOn)} onClick={() => setSfxByLang((current) => ({ ...current, [lang]: !current[lang] }))}>SFX</button>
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
              Playback uses a single resynced dialogue master per language; the dialogue masters contain voices only. English starts with its separate phonk bed and SFX muted, while Hinglish keeps the previous mix. The toggles apply to the selected language. Dialogue is never time-compressed; slow-motion preview is visual-only. English <code>s2_bunty</code> remains moderation-blocked.
            </div>
          </div>

          <div className="rounded-2xl bg-white/5 p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/50">Shots (click to jump)</div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {shots.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setPlaying(false); seek(s.start + 1); }}
                  className={`rounded-lg px-3 py-1.5 text-left text-xs ${shot.id === s.id ? "bg-amber-400 text-black" : "bg-white/8 hover:bg-white/15"}`}
                >
                  <b>{lang === "en" ? s.id.replace(/bunty/g, "ben").replace(/kabir/g, "kyle") : s.id}</b> · {fmtTime(s.start)}–{fmtTime(s.end)} · {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white/5 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white/50">Synced cue sheet — {lang === "hi" ? "Hinglish" : "English"}</span>
              <span className="text-[11px] text-white/40">speech frames @ {FPS} fps · locked to the WAV schedule</span>
            </div>
            <div className="flex max-h-[360px] flex-col gap-2 overflow-auto pr-1">
              {cues.map((c) => {
                const cps = c.text[lang].length / Math.max(0.1, c.speechDurationSeconds);
                return (
                  <div key={c.id} className="rounded-lg bg-black/30 p-2">
                    <div className="flex items-center gap-2 text-xs">
                      <button className="rounded px-2 py-0.5 font-black text-black" style={{ background: SPEAKER_COLOR[c.who] }} onClick={() => { setPlaying(false); seek(c.start + 2); }}>
                        {SPEAKER_NAME[lang][c.who]}
                      </button>
                      <span className="w-16 rounded bg-black/50 px-1 py-0.5 font-mono" title="speech start frame">{c.start}</span>
                      <span>→</span>
                      <span className="w-16 rounded bg-black/50 px-1 py-0.5 font-mono" title="exclusive speech end frame">{c.end}</span>
                      <span className={`ml-auto font-mono ${cps > 22 ? "text-amber-300" : "text-white/40"}`} title="characters per second based on the natural speech take">
                        {cps.toFixed(0)} cps{cps > 22 ? " ⚠" : ""}
                      </span>
                      <span className={`text-[10px] font-bold ${c.hasAudio ? "text-emerald-300" : "text-rose-300"}`}>
                        {c.hasAudio ? `WAV ${c.paddedDurationSeconds.toFixed(2)}s` : "NO WAV · ESTIMATE"}
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      value={c.text[lang]}
                      readOnly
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
              <button className={`${btn} bg-amber-400 text-black`} disabled={!!busy} onClick={() => { void downloadVideo("hi"); }}>🎬 Download Hinglish MP4</button>
              <button className={`${btn} bg-emerald-300 text-black`} disabled={!!busy} onClick={() => { void downloadVideo("en"); }}>🎬 Download English MP4</button>
              <button className={btnDark} disabled={!!busy} onClick={downloadZip}>⬇ Source ZIP (project + timing)</button>
              <button className={btnDark} disabled={!!busy} onClick={downloadFrame}>🖼 Frame PNG {OUT_W}×{OUT_H}</button>
              <label className="flex items-center gap-1 text-xs text-white/70">
                <input type="checkbox" checked={stills} onChange={(e) => setStills(e.target.checked)} /> include shot stills
              </label>
            </div>
            {busy && <div className="mt-2 text-sm text-amber-200">{busy}</div>}
            <p className="mt-3 text-[11px] leading-relaxed text-white/50">
              Each caption-free MP4 renders the full 96-second timeline at 1440×2560, 30 fps, with its language dialogue master and that language’s current music/SFX settings. High-resolution browser rendering can take several minutes or longer. English s2_bunty remains unavailable in the supplied audio. The Source ZIP still includes editable project files and timing assets; it is not a finished video.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
