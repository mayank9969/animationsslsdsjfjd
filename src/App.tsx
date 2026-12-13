import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StageCanvas from './components/StageCanvas';
import Inspector from './components/Inspector';
import BlockingMap from './components/BlockingMap';
import ProductionNotes from './components/ProductionNotes';
import { Camera, Download, Expand, Film, Next, Pause, Play, Prev, Restart } from './components/Icons';
import { FPS, LAST_FRAME, SHOTS, frameToShot, localizedShot, secondsLabel, timecode } from './lib/timeline';
import { audioFor, dialogueFor, type Language } from './lib/dialogue';
import type { StageApi } from './scene/stage';

const RAW_SOURCE = import.meta.glob('/src/**/*.{ts,tsx,css,json}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const RAW_SUPPORT = import.meta.glob(
  ['/README.md', '/EXPORT.md', '/index.html', '/package.json', '/vite.config.ts', '/tsconfig.json', '/package-lock.json', '/docs/**/*', '/scripts/**/*'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

const QUERY = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
const IS_CAPTURE = QUERY.get('capture') === '1';
const QUERY_FRAME = Math.max(0, Math.min(LAST_FRAME, Math.floor(Number(QUERY.get('frame') || 0) || 0)));
const QUERY_LANGUAGE: Language = QUERY.get('lang') === 'english' ? 'english' : 'hinglish';
const VIDEO_DOWNLOADS: Record<Language, { url: string; filename: string; label: string }> = {
  hinglish: {
    url: '/downloads/the-300-wifi-bill_hinglish_1440x2560_30fps.mp4',
    filename: 'the-300-wifi-bill_hinglish_1440x2560_30fps.mp4',
    label: 'Hinglish MP4',
  },
  english: {
    url: '/downloads/the-300-wifi-bill_english_1440x2560_30fps.mp4',
    filename: 'the-300-wifi-bill_english_1440x2560_30fps.mp4',
    label: 'English MP4',
  },
};

export default function App() {
  const [api, setApi] = useState<StageApi | null>(null);
  const [frame, setFrame] = useState(QUERY_FRAME);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [language, setLanguage] = useState<Language>(QUERY_LANGUAGE);
  const [audioError, setAudioError] = useState(false);
  const [mp4Ready, setMp4Ready] = useState<Record<Language, boolean>>({ hinglish: false, english: false });
  const [mp4Checking, setMp4Checking] = useState(true);
  const [zipBusy, setZipBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const frameRef = useRef<number>(QUERY_FRAME);
  const stageWrapRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const toastTimer = useRef<number | null>(null);
  const shot = frameToShot(frame, language);
  const progress = (frame / LAST_FRAME) * 100;

  const flash = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const refreshMp4Availability = useCallback(async () => {
    setMp4Checking(true);
    const results = await Promise.all((['hinglish', 'english'] as const).map(async (item) => {
      try {
        const response = await fetch(VIDEO_DOWNLOADS[item].url, { method: 'HEAD', cache: 'no-store' });
        const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
        return [item, response.ok && /video\/mp4|application\/mp4|octet-stream/.test(contentType)] as const;
      } catch {
        return [item, false] as const;
      }
    }));
    setMp4Ready(Object.fromEntries(results) as Record<Language, boolean>);
    setMp4Checking(false);
  }, []);

  useEffect(() => {
    if (!IS_CAPTURE) void refreshMp4Availability();
  }, [refreshMp4Availability]);

  const downloadMp4 = useCallback((item: Language) => {
    const file = VIDEO_DOWNLOADS[item];
    const link = document.createElement('a');
    link.href = file.url;
    link.download = file.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, []);

  const handleApi = useCallback((next: StageApi | null) => setApi(next), []);

  useEffect(() => {
    if (!api) return;
    api.setFrame(frameRef.current);
  }, [api]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!api || IS_CAPTURE || !audio) return;
    if (!playing) {
      audio.pause();
      return;
    }

    audio.playbackRate = speed;
    const seekSeconds = frameRef.current / FPS;
    if (Math.abs(audio.currentTime - seekSeconds) > 0.12) {
      try {
        audio.currentTime = seekSeconds;
      } catch {
        // The selected file may still be loading; the next playback tick will resync.
      }
    }

    let raf = 0;
    let uiClock = 0;
    const playRequest = audio.play();
    playRequest.catch(() => {
      setAudioError(true);
      setPlaying(false);
    });

    const tick = () => {
      const next = Math.min(LAST_FRAME, audio.currentTime * FPS);
      frameRef.current = next;
      api.setFrame(Math.floor(next));
      uiClock += 1 / 60;
      if (uiClock >= 0.075) {
        setFrame(Math.floor(next));
        uiClock = 0;
      }
      if (audio.ended || audio.currentTime * FPS >= LAST_FRAME) {
        frameRef.current = LAST_FRAME;
        api.setFrame(LAST_FRAME);
        setFrame(LAST_FRAME);
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [api, playing, speed, language]);

  const jumpTo = useCallback(
    (nextFrame: number, pause = true) => {
      const next = Math.max(0, Math.min(LAST_FRAME, Math.round(nextFrame)));
      frameRef.current = next;
      setFrame(next);
      api?.setFrame(next);
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.currentTime = next / FPS;
        } catch {
          // Ignore a seek issued before metadata is available.
        }
      }
      if (pause) setPlaying(false);
    },
    [api],
  );

  const toggle = useCallback(() => {
    if (playing) {
      audioRef.current?.pause();
      setPlaying(false);
      return;
    }
    if (frameRef.current >= LAST_FRAME) jumpTo(0, false);
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.currentTime = frameRef.current / FPS;
      } catch {
        // The playback effect will set the seek position after metadata loads.
      }
      audio.playbackRate = speed;
      void audio.play().catch(() => setAudioError(true));
    }
    setPlaying(true);
  }, [jumpTo, playing, speed]);

  const restart = useCallback(() => {
    frameRef.current = 0;
    setFrame(0);
    api?.setFrame(0);
    if (audioRef.current) {
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // Ignore before the audio metadata is loaded.
      }
      audioRef.current.playbackRate = speed;
      void audioRef.current.play().catch(() => setAudioError(true));
    }
    setPlaying(true);
  }, [api, speed]);

  const jumpShot = useCallback(
    (dir: -1 | 1) => {
      const index = frameToShot(frameRef.current).index - 1;
      const next = SHOTS[Math.max(0, Math.min(SHOTS.length - 1, index + dir))];
      jumpTo(next.start, true);
    },
    [jumpTo],
  );

  const selectLanguage = useCallback(
    (nextLanguage: Language) => {
      if (nextLanguage === language) return;
      audioRef.current?.pause();
      setPlaying(false);
      setAudioError(false);
      frameRef.current = 0;
      setFrame(0);
      api?.setLanguage(nextLanguage);
      api?.setFrame(0);
      setLanguage(nextLanguage);
    },
    [api, language],
  );

  useEffect(() => {
    document.title = `${dialogueFor(language).title} — Animated Short`;
  }, [language]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (IS_CAPTURE) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName) && event.key !== 'Escape') {
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        toggle();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        jumpTo(frameRef.current + (event.shiftKey ? 30 : 1));
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        jumpTo(frameRef.current - (event.shiftKey ? 30 : 1));
      } else if (event.key === 'Home') {
        jumpTo(0);
      } else if (event.key === 'End') {
        jumpTo(LAST_FRAME);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jumpTo, toggle]);

  const saveFrame = useCallback(() => {
    if (!api) return;
    try {
      const data = api.captureFrame(Math.round(frameRef.current), 1440, 2560);
      const a = document.createElement('a');
      a.href = data;
      a.download = `wifi-bill_${String(Math.round(frameRef.current)).padStart(4, '0')}_1440x2560.png`;
      a.click();
      flash('Full-resolution still saved');
    } catch {
      flash('Still could not be captured in this browser');
    }
  }, [api, flash]);

  const downloadSource = useCallback(async () => {
    if (zipBusy) return;
    setZipBusy(true);
    try {
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const root = zip.folder('the-300-wifi-bill')!;
      Object.entries({ ...RAW_SOURCE, ...RAW_SUPPORT }).forEach(([path, content]) => {
        root.file(path.replace(/^\//, ''), content);
      });
      const manifestResponse = await fetch('/audio/cue-manifest.json');
      if (!manifestResponse.ok) {
        throw new Error('Build the measured audio manifest before creating a complete source archive.');
      }
      const manifest = await manifestResponse.json() as {
        languages?: Record<string, { mix?: string; cues?: Array<{ file?: string }> }>;
      };
      const assets = new Set<string>();
      for (const language of ['hinglish', 'english']) {
        const track = manifest.languages?.[language];
        if (!track?.mix || !track.cues?.length) {
          throw new Error(`The ${language} audio track is missing from the generated manifest.`);
        }
        assets.add(track.mix);
        track.cues.forEach((cue) => cue.file && assets.add(cue.file));
      }
      root.file('public/audio/cue-manifest.json', JSON.stringify(manifest, null, 2));
      for (const asset of assets) {
        if (!asset.startsWith('/audio/') || asset.includes('..')) {
          throw new Error(`Unexpected audio asset path in manifest: ${asset}`);
        }
        const response = await fetch(asset);
        if (!response.ok) throw new Error(`Missing audio asset: ${asset}`);
        root.file(`public${asset}`, await response.arrayBuffer());
      }
      root.file(
        'HANDOFF.txt',
        `THE WI-FI BILL — EDITABLE DIALOGUE EDITION\n\nLaunch: npm ci && npm run dev\nBuild: npm run build\nLanguage selector: Hinglish / English in the preview header\nCapture view: ?capture=1&lang=hinglish&frame=675 (or lang=english)\nFrame API: window.__THE_300_WIFI_BILL__.renderFrame(n)\nVideo target: 1440 × 2560, 30 fps, 47 seconds.\n\nReplaceable speech clips and both dialogue mixes are under public/audio. The cue manifest lists source files, timeline starts and measured clip durations.\nSee EXPORT.md and docs/IMPORT-REVIEW.md for render and verification notes.\n`,
      );
      const blob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'the-wifi-bill_dialogue-source.zip';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      flash('Editable source archive ready');
    } catch {
      flash('Source archive could not be built in this browser');
    } finally {
      setZipBusy(false);
    }
  }, [flash, zipBusy]);

  const fullscreen = useCallback(() => {
    const el = stageWrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    } else {
      el.requestFullscreen?.().catch(() => flash('Fullscreen is not available here'));
    }
  }, [flash]);

  const timeProgress = `${timecode(frame)}`;
  const targetTime = '00:47:00';
  const shotElapsed = frame - shot.start;

  const frameFacts = useMemo(() => {
    if (language === 'english') {
      if (frame < 54) return { label: 'Handoff', value: '$50', note: 'one $50 note' };
      if (frame < 195) return { label: 'Value in frame', value: '$150', note: 'box sticker' };
      if (frame < 615) return { label: 'Outstanding', value: '$15', note: 'Wi-Fi debt' };
      if (frame < 810) return { label: 'Counter-offer', value: '$40', note: 'tablet display' };
      if (frame < 1200) return { label: 'Refund in motion', value: '$50', note: 'same note' };
      return { label: 'Final payment', value: '$15', note: '$10 + $5' };
    }
    if (frame < 54) return { label: 'Handoff', value: '₹1,000', note: 'two ₹500 notes' };
    if (frame < 195) return { label: 'Value in frame', value: '₹15,000', note: 'box sticker' };
    if (frame < 615) return { label: 'Outstanding', value: '₹300', note: 'Wi-Fi debt' };
    if (frame < 810) return { label: 'Counter-offer', value: '₹2,000', note: 'tablet display' };
    if (frame < 1200) return { label: 'Refund in motion', value: '₹1,000', note: 'same notes' };
    return { label: 'Final payment', value: '₹300', note: '₹200 + ₹100' };
  }, [frame, language]);

  if (IS_CAPTURE) {
    return (
      <div className="capture-root">
        <div className="capture-frame">
          <StageCanvas className="h-full w-full" onApi={handleApi} language={language} />
        </div>
      </div>
    );
  }

  return (
    <div className="ambient-page min-h-screen text-stone-200">
      <audio
        key={language}
        ref={audioRef}
        src={audioFor(language).mix}
        preload="auto"
        onCanPlay={() => setAudioError(false)}
        onError={() => setAudioError(true)}
        onEnded={() => {
          frameRef.current = LAST_FRAME;
          api?.setFrame(LAST_FRAME);
          setFrame(LAST_FRAME);
          setPlaying(false);
        }}
        className="hidden"
        aria-hidden="true"
      />
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0c0a08]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[62px] max-w-[1560px] items-center justify-between gap-4 px-4 sm:px-6 2xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-9 w-9 flex-none items-center justify-center rounded-[10px] border border-amber-400/25 bg-gradient-to-br from-amber-400/20 to-amber-700/5">
              <svg viewBox="0 0 32 32" className="h-5 w-5 text-amber-300" fill="none">
                <path d="M4 21c2.5-1 4.5-4 6.2-7.3L13 11l6.5 2.4c2.7 1 5 2.6 7.2 4.9l1.8 2.1v3.1H5.3c-1 0-1.7-.8-1.3-1.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                <path d="M5 23h24M10 15l2.2 2.1M14 13.2l2.4 2.4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-[11px] font-semibold uppercase tracking-[0.19em] text-stone-200">{dialogueFor(language).title}</p>
                <span className="hidden rounded-[4px] border border-amber-400/20 bg-amber-400/[0.07] px-1.5 py-0.5 text-[7.5px] uppercase tracking-[0.13em] text-amber-200/60 sm:block">
                  {language === 'english' ? 'English mix' : 'Hinglish mix'}
                </span>
              </div>
              <p className="mt-0.5 text-[9px] uppercase tracking-[0.15em] text-stone-600">Main Aisle · Dorm 4B · Short 001</p>
            </div>
          </div>

          <div className="hidden items-center gap-4 text-[9px] uppercase tracking-[0.13em] text-stone-600 lg:flex">
            <span className="flex items-center gap-1.5">
              <i className="h-1 w-1 rounded-full bg-amber-500/80" /> 9:16
            </span>
            <span>30 fps</span>
            <span className="tabular">1410 frames</span>
            <span className="h-3 w-px bg-white/10" />
            <span className="flex items-center gap-1.5 text-stone-500">
              <i className={`h-1 w-1 rounded-full ${playing ? 'bg-emerald-400' : 'bg-stone-600'}`} />
              {playing ? 'playing' : 'paused'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div role="group" aria-label="Dialogue language" className="flex rounded-lg border border-white/[0.08] bg-black/20 p-0.5">
              {(['hinglish', 'english'] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => selectLanguage(option)}
                  aria-pressed={language === option}
                  className={`rounded-md px-2 py-1.5 text-[8px] uppercase tracking-[0.1em] transition sm:px-2.5 ${
                    language === option ? 'bg-amber-400/15 text-amber-100' : 'text-stone-500 hover:text-stone-300'
                  }`}
                >
                  {option === 'hinglish' ? 'Hinglish' : 'English'}
                </button>
              ))}
            </div>
            <button onClick={fullscreen} className="icon-btn hidden h-8 w-8 sm:flex" title="Fullscreen preview" aria-label="Fullscreen preview">
              <Expand className="h-3.5 w-3.5" />
            </button>
            <button onClick={saveFrame} className="icon-btn hidden h-8 gap-1.5 px-2.5 text-[9px] uppercase tracking-[0.1em] sm:flex" title="Save current frame">
              <Camera className="h-3.5 w-3.5" /> Still
            </button>
            <button
              onClick={downloadSource}
              disabled={zipBusy}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-400/[0.09] px-3 text-[9px] uppercase tracking-[0.11em] text-amber-100/80 transition hover:border-amber-300/40 hover:bg-amber-400/[0.14] disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              {zipBusy ? 'Packing…' : 'Source .zip'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1560px] px-4 pb-14 pt-5 sm:px-6 sm:pt-7 2xl:px-8">
        <section className="mb-5 flex flex-col justify-between gap-5 border-b border-white/[0.07] pb-5 md:flex-row md:items-end">
          <div className="max-w-[700px]">
            <div className="flex items-center gap-2.5">
              <span className="h-px w-8 bg-amber-500/50" />
              <p className="eyebrow text-amber-200/60">Dialogue pass · original 3D</p>
            </div>
            <h1 className="display-serif mt-2 text-[38px] leading-[0.98] text-[#f3e9d9] sm:text-[48px] lg:text-[54px]">
              {dialogueFor(language).title}
            </h1>
            <p className="mt-3 max-w-[580px] text-[12px] leading-[1.7] text-stone-400 sm:text-[13px]">
              A pair of red high-tops, a borrowed tablet and one unpaid internet bill. Three roommates negotiate
              the difference between what a thing costs and what it is worth.
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
              <span className="chip">{language === 'english' ? 'English dialogue' : 'Hinglish dialogue'}</span>
              <span className="chip">9:16 portrait</span>
              <span className="chip">47 seconds</span>
              <span className="chip hidden sm:inline-flex">One room</span>
              <span className="chip hidden sm:inline-flex">Diegetic numbers only</span>
            </div>
          </div>

          <div className="flex flex-none items-end gap-5 sm:gap-7">
            <div>
              <p className="display-serif text-[40px] leading-none text-amber-100/90">47.0</p>
              <p className="mt-1 text-[8.5px] uppercase tracking-[0.17em] text-stone-600">seconds / 30 fps</p>
            </div>
            <div className="h-11 w-px bg-white/10" />
            <div>
              <p className="tabular text-[22px] leading-none text-stone-200">1410</p>
              <p className="mt-1 text-[8.5px] uppercase tracking-[0.17em] text-stone-600">frames / 9:16</p>
            </div>
            <div className="hidden h-11 w-px bg-white/10 sm:block" />
            <div className="hidden sm:block">
              <p className="tabular text-[22px] leading-none text-stone-200">1440<span className="text-stone-600">×</span>2560</p>
              <p className="mt-1 text-[8.5px] uppercase tracking-[0.17em] text-stone-600">local export target</p>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_354px] xl:grid-cols-[minmax(0,1fr)_382px]">
          <section className="min-w-0 space-y-4">
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(340px,410px)_minmax(260px,1fr)]">
              <div className="min-w-0">
                <div className="mb-2 flex items-center justify-between px-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`h-1.5 w-1.5 rounded-full ${playing ? 'bg-red-400/90 shadow-[0_0_8px_rgba(240,120,90,.55)]' : 'bg-stone-600'}`} />
                    <span className="text-[9px] uppercase tracking-[0.16em] text-stone-500">
                      {playing ? 'Live playback' : 'Paused'}
                    </span>
                    <span className="text-[9px] tracking-[0.14em] text-stone-700">/</span>
                    <span className="text-[9px] uppercase tracking-[0.16em] text-stone-600">{audioError ? 'audio unavailable' : 'voice + lip sync'}</span>
                  </div>
                  <div className="tabular text-[9px] tracking-[0.12em] text-stone-500">
                    SHOT {shot.index.toString().padStart(2, '0')} <span className="text-stone-700">·</span> F{frame.toString().padStart(4, '0')}
                  </div>
                </div>

                <div ref={stageWrapRef} className="stage-shell mx-auto max-w-[400px] xl:max-w-[410px]">
                  <StageCanvas className="absolute inset-0 h-full w-full" onApi={handleApi} language={language} />
                </div>

                <div className="panel mx-auto mt-3 max-w-[410px] overflow-hidden">
                  <div className="flex items-center justify-between gap-2.5 px-3 pb-1.5 pt-3">
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="tabular flex-none text-[10px] text-amber-300/85">{timeProgress}</span>
                      <span className="text-[9px] text-stone-700">/</span>
                      <span className="tabular flex-none text-[9px] text-stone-600">{targetTime}</span>
                    </div>
                    <span className="truncate text-[9px] uppercase tracking-[0.11em] text-stone-600">
                      {shot.title}
                    </span>
                  </div>

                  <div className="px-3">
                    <input
                      aria-label="Scrub timeline"
                      className="scrub block w-full"
                      type="range"
                      min={0}
                      max={LAST_FRAME}
                      step={1}
                      value={Math.round(frame)}
                      onChange={(event) => jumpTo(Number(event.target.value), true)}
                      style={{
                        background: `linear-gradient(to right, #d59a5f 0%, #e8a45d ${progress}%, rgba(238,228,212,.13) ${progress}%, rgba(238,228,212,.13) 100%)`,
                      }}
                    />
                    <div className="mt-1.5 flex h-2.5 items-stretch gap-[2px]">
                      {SHOTS.map((s) => (
                        <button
                          key={s.id}
                          title={`${s.index.toString().padStart(2, '0')} · ${s.title} (${secondsLabel(s.start)})`}
                          aria-label={`Jump to shot ${s.index}: ${s.title}`}
                          onClick={() => jumpTo(s.start, true)}
                          className={`min-w-0 flex-1 rounded-[1px] transition ${
                            s.index === shot.index
                              ? 'bg-amber-400/60'
                              : s.index < shot.index
                                ? 'bg-stone-600/40 hover:bg-amber-400/35'
                                : 'bg-white/[0.075] hover:bg-amber-400/25'
                          }`}
                          style={{ flexGrow: s.end - s.start + 1 }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <div className="flex items-center gap-1">
                      <button onClick={restart} className="icon-btn h-7 w-7" title="Restart (Home)" aria-label="Restart">
                        <Restart className="h-3.5 w-3.5" />
                      </button>
                      <button onClick={() => jumpShot(-1)} className="icon-btn h-7 w-7" title="Previous shot" aria-label="Previous shot">
                        <Prev className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={toggle}
                        className="play-btn ml-1 h-9 w-9"
                        aria-label={playing ? 'Pause' : 'Play'}
                        title={playing ? 'Pause (Space)' : 'Play (Space)'}
                      >
                        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
                      </button>
                      <button onClick={() => jumpShot(1)} className="icon-btn ml-1 h-7 w-7" title="Next shot" aria-label="Next shot">
                        <Next className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setSpeed((s) => (s === 1 ? 0.5 : 1))}
                        className="icon-btn h-7 px-2 text-[8.5px] uppercase tracking-[0.1em] tabular"
                        title="Review speed"
                      >
                        {speed}×
                      </button>
                      <button onClick={saveFrame} className="icon-btn h-7 w-7" title="Save current frame" aria-label="Save current frame">
                        <Camera className="h-3.5 w-3.5" />
                      </button>
                      <span className="tabular ml-1 hidden text-[9px] text-stone-600 sm:block">
                        {Math.round(progress)}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.06] px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="tabular rounded-[4px] border border-amber-500/20 bg-amber-500/[0.06] px-1.5 py-0.5 text-[8px] text-amber-200/75">
                        {shot.index.toString().padStart(2, '0')}
                      </span>
                      <span className="truncate text-[9.5px] text-stone-400">{shot.title}</span>
                    </div>
                    <div className="flex flex-none items-center gap-1.5 text-[8.5px] uppercase tracking-[0.1em] text-stone-600">
                      <Film className="h-3 w-3" />
                      {shotElapsed + 1}/{shot.end - shot.start + 1}f
                    </div>
                  </div>
                </div>

                <section className="panel mx-auto mt-3 max-w-[410px] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Film className="h-3.5 w-3.5 flex-none text-amber-300/70" />
                      <div className="min-w-0">
                        <p className="text-[9px] uppercase tracking-[0.13em] text-stone-300">Download MP4</p>
                        <p className="text-[8px] text-stone-600">47 sec · 1440 × 2560 · 30 fps</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void refreshMp4Availability()}
                      disabled={mp4Checking}
                      className="flex-none text-[8px] uppercase tracking-[0.1em] text-stone-500 transition hover:text-amber-200 disabled:opacity-40"
                    >
                      {mp4Checking ? 'Checking…' : 'Refresh'}
                    </button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(['hinglish', 'english'] as const).map((item) => (
                      <button
                        key={item}
                        type="button"
                        disabled={!mp4Ready[item] || mp4Checking}
                        onClick={() => downloadMp4(item)}
                        aria-label={`Download ${item} MP4`}
                        className={`flex min-w-0 items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[8.5px] uppercase tracking-[0.08em] transition ${
                          mp4Ready[item]
                            ? 'border-amber-400/25 bg-amber-400/[0.08] text-amber-100/85 hover:bg-amber-400/[0.14]'
                            : 'cursor-not-allowed border-white/[0.06] bg-white/[0.02] text-stone-600'
                        }`}
                      >
                        <Download className="h-3 w-3 flex-none" />
                        <span className="truncate">Download {VIDEO_DOWNLOADS[item].label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[8px] leading-relaxed text-stone-600">
                    {mp4Checking
                      ? 'Checking for locally rendered MP4s…'
                      : mp4Ready.hinglish && mp4Ready.english
                        ? 'Both separate MP4 downloads are ready.'
                        : 'Build with npm run video:render, then npm run video:encode. Refresh when finished.'}
                  </p>
                </section>
              </div>

              <div className="space-y-3.5">
                <BlockingMap frame={frame} language={language} />

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="panel p-3.5">
                    <p className="eyebrow text-[8.5px]">{frameFacts.label}</p>
                    <p className="display-serif mt-2 text-[28px] leading-none text-amber-100/90">{frameFacts.value}</p>
                    <p className="mt-1 text-[9px] text-stone-500">{frameFacts.note}</p>
                  </div>
                  <div className="panel p-3.5">
                    <p className="eyebrow text-[8.5px]">Deadline</p>
                    <p className="mt-2 text-[12px] leading-tight text-stone-300">One room.<br />One afternoon.</p>
                    <p className="mt-1 text-[9px] text-stone-500">Dialogue · no score</p>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-white/[0.015] px-4 py-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border border-white/10 text-[8px] text-stone-500">
                      i
                    </span>
                    <p className="text-[10px] leading-relaxed text-stone-500">
                      This is the animated master, not a recorded video. Scrub, seek or open capture view; every
                      object is re-evaluated from the frame number.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">Cut index · 13 shots</p>
                <p className="text-[8.5px] uppercase tracking-[0.13em] text-stone-600">click to set frame · pause on select</p>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-1">
                {SHOTS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => jumpTo(s.start, true)}
                    data-active={shot.index === s.index}
                    className="shot-chip flex items-center gap-2.5 px-2.5 py-2 text-left"
                  >
                    <span className="tabular w-5 flex-none text-[8.5px] text-stone-600">{s.index.toString().padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1 truncate text-[10px] text-stone-400">{s.title}</span>
                    <span className="tabular flex-none text-[8.5px] text-stone-600">{secondsLabel(s.start)}</span>
                    {localizedShot(s, language).amount && <span className="flex-none text-[8.5px] text-amber-200/55">{localizedShot(s, language).amount}</span>}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <aside className="min-w-0 lg:sticky lg:top-[78px]">
            <Inspector frame={frame} onJump={jumpTo} language={language} />
          </aside>
        </div>

        <div className="mt-8">
          <ProductionNotes
            frame={frame}
            onSaveFrame={saveFrame}
            onDownloadSource={downloadSource}
            zipBusy={zipBusy}
            language={language}
          />
        </div>

        <footer className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-white/[0.07] pt-5 text-[9px] uppercase tracking-[0.13em] text-stone-600 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-stone-400">Main Aisle / Short 001</span>
            <span className="h-2.5 w-px bg-white/10" />
            <span>{dialogueFor(language).title}</span>
            <span className="h-2.5 w-px bg-white/10" />
            <span>Original animated production</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5"><i className="h-1 w-1 rounded-full bg-emerald-400/70" /> deterministic scene</span>
            <span className="h-2.5 w-px bg-white/10" />
            <button onClick={fullscreen} className="transition hover:text-stone-300">7 × preview</button>
            <button onClick={downloadSource} className="flex items-center gap-1 transition hover:text-amber-200/80">
              Source .zip <Download className="h-3 w-3" />
            </button>
          </div>
        </footer>
      </main>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-400/25 bg-[#19130f]/95 px-4 py-2 text-[10px] tracking-[0.04em] text-amber-100/85 shadow-2xl backdrop-blur">
          {toast}
        </div>
      )}
    </div>
  );
}
