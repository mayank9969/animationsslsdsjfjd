import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { Player, Version } from './engine/player';
import { drawOverlay } from './engine/overlay';
import { DialogueCue, SceneSettings, SfxCue, ShotMarker } from './engine/stage';
import { hinglishDialogue, hinglishSettings, hinglishSfx, hinglishShots } from './data/hinglish';
import { englishDialogue, englishSettings, englishSfx, englishShots } from './data/english';
import { AudioEngine, TRACKS, VersionBundle, addSyncedVoiceFiles, addVersionFiles, assertMp4ExportSupport, canvasBlob, dialogueCSV, download, recordCanvas, sfxCSV, sourceZip, toSRT, transcodeWebmToMp4, validateMp4Blob, toVTT } from './engine/tools';
import { CharacterTrack, mapCutToPlayback, mapSceneToPlayback, playbackToSource, sourceToPlayback, voiceSync } from './engine/voiceSync';

const FPS = 30;
const EXPORT_FPS_OPTIONS = [30, 60] as const;
const PW = 540, PH = 960;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
interface Data { dlg: DialogueCue[]; sfx: SfxCue[]; settings: SceneSettings; shots: ShotMarker[] }
const initial = (): Record<Version, Data> => ({
  hinglish: clone({ dlg: hinglishDialogue, sfx: hinglishSfx, settings: hinglishSettings, shots: hinglishShots }),
  english: clone({ dlg: englishDialogue, sfx: englishSfx, settings: englishSettings, shots: englishShots }),
});
const TRACK_COLOR: Record<string, string> = { leo: '#5aa2ff', uncle: '#f5b04a', bunty: '#4fd1c5', official: '#9be564', sfx: '#e56b8a', ambience: '#8a8fa3', music: '#b583ff' };
const tc = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}`;

const btn = 'px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-sm border border-zinc-700 disabled:opacity-40';
const btnOn = 'px-3 py-1.5 rounded-md bg-amber-500 text-black text-sm font-semibold';
const inp = 'bg-zinc-900 border border-zinc-700 rounded px-1.5 py-1 text-xs w-full';

export default function App() {
  const glRef = useRef<HTMLCanvasElement>(null);
  const ovRef = useRef<HTMLCanvasElement>(null);
  const player = useRef<Player | null>(null);
  const audio = useRef(new AudioEngine());
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState<Version>('hinglish');
  const [data, setData] = useState(initial);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [poll, setPoll] = useState(true);
  const [sound, setSound] = useState(true);
  const [voiceReadyVersion, setVoiceReadyVersion] = useState<Version | null>(null);
  const [voiceLoadError, setVoiceLoadError] = useState('');
  const [tab, setTab] = useState<'timeline' | 'dialogue' | 'sfx' | 'scene' | 'mixer' | 'export'>('timeline');
  const [size, setSize] = useState('1440x2560');
  const [exportFps, setExportFps] = useState<(typeof EXPORT_FPS_OPTIONS)[number]>(60);
  const [range, setRange] = useState({ a: 0, b: 30, step: 1 });
  const [status, setStatus] = useState('');
  const [renderingVersion, setRenderingVersion] = useState<Version | null>(null);
  const [mix, setMix] = useState(0);

  const d = data[version];
  const timing = voiceSync.versions[version];
  const view = useMemo(() => mapSceneToPlayback(version, d), [version, d]);
  const total = Math.round(timing.duration * FPS);
  const t = frame / FPS;
  const sourceT = playbackToSource(version, t);
  const loadVoiceVersion = useCallback(async (targetVersion: Version) => {
    const tracks = voiceSync.versions[targetVersion].tracks;
    await Promise.all(Object.entries(tracks).map(([track, path]) => {
      const url = new URL(`${import.meta.env.BASE_URL}${path}`, window.location.href).href;
      return audio.current.loadSyncedVoice(targetVersion, track as CharacterTrack, url);
    }));
  }, []);
  const resumeAudio = () => {
    try {
      const context = audio.current.ensure();
      void context.resume().catch((error: unknown) => {
        setVoiceLoadError(error instanceof Error ? error.message : 'The browser blocked audio playback');
      });
    } catch (error) {
      setVoiceLoadError(error instanceof Error ? error.message : 'Audio playback is unavailable in this browser');
    }
  };
  const togglePlay = () => {
    if (renderingVersion) return;
    if (!playing && sound) resumeAudio();
    setPlaying(!playing);
  };

  useEffect(() => {
    if (!glRef.current) return;
    const p = new Player(glRef.current);
    p.size(PW, PH);
    player.current = p;
    (window as any).__player = p;
    (window as any).__render = (v: Version, tt: number) => { const i = initial()[v]; p.render(v, tt, i.dlg, i.settings); };
    (window as any).__ready = true;
    setReady(true);
    return () => { p.renderer.dispose(); };
  }, []);

  useEffect(() => {
    let active = true;
    setVoiceReadyVersion(null);
    setVoiceLoadError('');
    loadVoiceVersion(version).then(() => {
      if (active) setVoiceReadyVersion(version);
    }).catch((error: unknown) => {
      if (active) setVoiceLoadError(error instanceof Error ? error.message : 'Unable to load synced voice tracks');
    });
    return () => { active = false; };
  }, [version, loadVoiceVersion]);

  const sourceCuts = useMemo(() => (ready ? player.current!.prod(version).cuts : []), [ready, version]);
  const cuts = useMemo(() => sourceCuts.map((cut) => mapCutToPlayback(version, cut)), [sourceCuts, version]);
  const curCut = [...sourceCuts].reverse().find((c) => sourceT >= c.start);

  const draw = useCallback(() => {
    const p = player.current;
    if (!p || !ovRef.current) return;
    p.render(version, sourceT, d.dlg, d.settings);
    const cut = [...p.prod(version).cuts].reverse().find((c) => sourceT >= c.start);
    drawOverlay(ovRef.current.getContext('2d')!, PW, PH, sourceT, d.dlg, d.settings, { captions, poll, flashback: cut?.tag === 'flashback' });
  }, [version, sourceT, d, captions, poll]);
  useEffect(() => { if (ready) draw(); }, [ready, draw]);

  // playback clock
  useEffect(() => {
    if (!playing) { if (!renderingVersion) audio.current.stop(); return; }
    const start = performance.now();
    const base = frame >= total - 1 ? 0 : frame;
    if (sound && voiceReadyVersion === version) {
      audio.current.play(base / FPS, timing.duration, d.settings.bpm, view.sfx, d.dlg, version);
    }
    let raf = 0;
    const tick = () => {
      const f = base + Math.floor(((performance.now() - start) / 1000) * FPS);
      if (f >= total) {
        if (loop) { setFrame(0); setPlaying(false); setTimeout(() => setPlaying(true), 30); } else { setFrame(total - 1); setPlaying(false); }
        return;
      }
      setFrame(f);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); audio.current.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, sound, version, voiceReadyVersion, renderingVersion]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA') return;
      if (renderingVersion) return;
      if (e.code === 'Space') { e.preventDefault(); resumeAudio(); setPlaying((p) => !p); }
      if (e.code === 'ArrowRight') { setPlaying(false); setFrame((f) => Math.min(total - 1, f + (e.shiftKey ? 10 : 1))); }
      if (e.code === 'ArrowLeft') { setPlaying(false); setFrame((f) => Math.max(0, f - (e.shiftKey ? 10 : 1))); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [total, renderingVersion]);

  const patch = (fn: (x: Data) => void) => setData((s) => { const n = clone(s); fn(n[version]); return n; });
  const seek = (sec: number) => { setPlaying(false); setFrame(Math.max(0, Math.min(total - 1, Math.round(sec * FPS)))); };
  const bundle = (v: Version): VersionBundle => {
    const mapped = mapSceneToPlayback(v, data[v]);
    const mappedCuts = player.current!.prod(v).cuts.map((cut) => mapCutToPlayback(v, cut));
    return { ...mapped, cuts: mappedCuts };
  };
  const [w, h] = size.split('x').map(Number);
  const ov = { captions, poll, flashback: false };

  const exportFrame = async () => {
    setStatus('Rendering frame…');
    const c = player.current!.composite(version, sourceT, d.dlg, d.settings, w, h, ov);
    download(`${version}_f${String(frame).padStart(4, '0')}_${w}x${h}.png`, await canvasBlob(c));
    setStatus('Saved PNG'); draw();
  };
  const exportSeq = async () => {
    const zip = new JSZip();
    const a = Math.max(0, range.a), b = Math.min(total - 1, range.b);
    for (let f = a; f <= b; f += Math.max(1, range.step)) {
      setStatus(`Rendering frame ${f} (${f - a + 1}/${b - a + 1})…`);
      const c = player.current!.composite(version, playbackToSource(version, f / FPS), d.dlg, d.settings, w, h, ov);
      zip.file(`frame_${String(f).padStart(4, '0')}.png`, await canvasBlob(c));
      await new Promise((r) => setTimeout(r, 0));
    }
    download(`${version}_frames_${a}-${b}_${w}x${h}.zip`, await zip.generateAsync({ type: 'blob', compression: 'STORE' }));
    setStatus('PNG sequence saved. Encode: ffmpeg -framerate 30 -i frame_%04d.png -c:v libx264 -pix_fmt yuv420p out.mp4'); draw();
  };
  const exportVersionVideo = async (
    targetVersion: Version,
    targetFps: (typeof EXPORT_FPS_OPTIONS)[number] = exportFps,
    targetSize: string = size,
  ) => {
    if (renderingVersion) return;
    const [w, h] = targetSize.split('x').map(Number);
    const label = targetVersion === 'hinglish' ? 'Hinglish · Train' : 'English · Airplane';
    const targetData = data[targetVersion];
    const targetTiming = voiceSync.versions[targetVersion];
    const targetScene = mapSceneToPlayback(targetVersion, targetData);
    const frameCount = Math.round(targetTiming.duration * targetFps);
    const pixelRatio = (w * h) / (1440 * 2560);
    const videoBitrate = Math.max(5_000_000, Math.min(48_000_000, Math.round(36_000_000 * pixelRatio * (targetFps / 60))));
    let recorder: ReturnType<typeof recordCanvas> | null = null;
    let preflightRecorder: ReturnType<typeof recordCanvas> | null = null;
    let recordingAudio: { stream: MediaStream; disconnect: () => void } | null = null;
    let renderPlayer: Player | null = null;
    let rafId = 0;
    let preflightRafId = 0;

    setRenderingVersion(targetVersion);
    setPlaying(false);
    audio.current.stop();
    setStatus(`Checking ${label} MP4 export support for ${w}×${h} at ${targetFps} fps…`);

    try {
      const { nativeMimeType } = await assertMp4ExportSupport(w, h, sound, targetFps);
      if (sound) {
        const context = audio.current.ensure();
        if (context.state === 'suspended') await context.resume();
        setStatus(`Loading ${label} voice tracks…`);
        await loadVoiceVersion(targetVersion);
        recordingAudio = audio.current.createRecordingAudio();
      }

      renderPlayer = new Player(document.createElement('canvas'));
      const videoCanvas = document.createElement('canvas');
      const overlayCanvas = document.createElement('canvas');
      videoCanvas.width = overlayCanvas.width = w;
      videoCanvas.height = overlayCanvas.height = h;
      const videoContext = videoCanvas.getContext('2d');
      const overlayContext = overlayCanvas.getContext('2d');
      if (!videoContext || !overlayContext) throw new Error('Could not create the reusable export canvases');
      const exportOverlay = { captions, poll, flashback: false };
      renderPlayer.size(w, h);
      const renderFrame = (frameIndex: number) => {
        const authoredTime = playbackToSource(targetVersion, frameIndex / targetFps);
        renderPlayer!.compositeInto(
          targetVersion, authoredTime, targetData.dlg, targetData.settings, w, h,
          exportOverlay, videoContext, overlayContext,
        );
      };
      renderFrame(0);
      setStatus(`Testing ${label} capture at ${w}×${h} and ${targetFps} fps…`);
      preflightRecorder = recordCanvas(videoCanvas, targetFps, videoBitrate, undefined, nativeMimeType);
      void preflightRecorder.done.catch(() => undefined);
      const preflightDuration = 2;
      const preflightStartedAt = performance.now();
      await new Promise<void>((resolve, reject) => {
        let lastProbeFrame = -1;
        const renderProbeFrame = () => {
          const elapsed = (performance.now() - preflightStartedAt) / 1000;
          if (elapsed >= preflightDuration) { resolve(); return; }
          const frameIndex = Math.min(frameCount - 1, Math.floor(elapsed * targetFps));
          if (frameIndex !== lastProbeFrame) {
            lastProbeFrame = frameIndex;
            try {
              renderFrame(frameIndex);
            } catch (error) {
              reject(error);
              return;
            }
          }
          preflightRafId = requestAnimationFrame(renderProbeFrame);
        };
        renderProbeFrame();
      });
      preflightRecorder.stop();
      const capturedPreflight = await preflightRecorder.done;
      const preflightMp4 = preflightRecorder.mimeType.toLowerCase().startsWith('video/mp4')
        ? capturedPreflight
        : await transcodeWebmToMp4(capturedPreflight, false, targetFps, videoBitrate);
      preflightRecorder = null;
      try {
        await validateMp4Blob(preflightMp4, {
          width: w, height: h, duration: preflightDuration, frameRate: targetFps, includeAudio: false,
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`The 2-second ${targetFps} fps capture test failed (${reason}); the full MP4 render was cancelled. Try 1080 × 1920 or 30 fps, or use a faster GPU`);
      }
      setStatus(`Capture test passed at ${targetFps} fps. Rendering full ${label} MP4…`);
      renderFrame(0);
      recorder = recordCanvas(videoCanvas, targetFps, videoBitrate, recordingAudio?.stream, nativeMimeType);
      void recorder.done.catch(() => undefined);
      const startedAt = performance.now();
      if (sound) audio.current.play(0, targetTiming.duration, targetData.settings.bpm, targetScene.sfx, targetData.dlg, targetVersion);

      await new Promise<void>((resolve, reject) => {
        let lastFrame = -1;
        const renderNextFrame = () => {
          const frameIndex = Math.floor(((performance.now() - startedAt) / 1000) * targetFps);
          if (frameIndex >= frameCount) { resolve(); return; }
          if (frameIndex !== lastFrame) {
            lastFrame = frameIndex;
            try {
              renderFrame(frameIndex);
              if (frameIndex % targetFps === 0) setStatus(`Recording ${label} MP4: ${frameIndex + 1}/${frameCount} frames at ${targetFps} fps…`);
            } catch (error) {
              reject(error);
              return;
            }
          }
          rafId = requestAnimationFrame(renderNextFrame);
        };
        renderNextFrame();
      });

      audio.current.stop();
      recorder.stop();
      const capturedVideo = await recorder.done;
      const mp4 = recorder.mimeType.toLowerCase().startsWith('video/mp4')
        ? capturedVideo
        : await transcodeWebmToMp4(capturedVideo, sound, targetFps, videoBitrate, (progress) => {
          setStatus(`Converting ${label} to ${targetFps} fps MP4: ${Math.round(progress * 100)}%…`);
        });
      setStatus(`Verifying ${label} MP4 size, duration, frame rate and audio…`);
      const verified = await validateMp4Blob(mp4, {
        width: w, height: h, duration: targetTiming.duration, frameRate: targetFps, includeAudio: sound,
      });
      download(`${targetVersion}_${w}x${h}_${targetFps}fps.mp4`, mp4, 'video/mp4', 60_000);
      const frameRateNote = `measured ${verified.frameRate.toFixed(1)} fps (target ${targetFps} fps)`;
      const audioNote = sound
        ? ` Mixer audio track included (${verified.audioDuration?.toFixed(1)}s).`
        : ' Silent export.';
      setStatus(`${label} MP4 downloaded and verified: ${verified.width}×${verified.height}, ${verified.duration.toFixed(1)}s, ${frameRateNote}.${audioNote}`);
    } catch (error) {
      if (rafId) cancelAnimationFrame(rafId);
      if (preflightRafId) cancelAnimationFrame(preflightRafId);
      audio.current.stop();
      preflightRecorder?.stop();
      recorder?.stop();
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`${label} MP4 export failed: ${message}`);
    } finally {
      recordingAudio?.disconnect();
      if (renderPlayer) {
        renderPlayer.prods[targetVersion]?.dispose();
        renderPlayer.renderer.dispose();
        renderPlayer.env.dispose();
      }
      setRenderingVersion(null);
      draw();
    }
  };

  /* ----------------------------------------------------------------- timeline */
  const Timeline = () => {
    const dur = timing.duration;
    const pct = (x: number) => `${(x / dur) * 100}%`;
    const onDown = (e: React.MouseEvent<HTMLDivElement>) => {
      const el = e.currentTarget; const r = el.getBoundingClientRect();
      const mv = (ev: MouseEvent) => seek(((ev.clientX - r.left) / r.width) * dur);
      mv(e.nativeEvent);
      const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); };
      window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    };
    const rows: [string, { id: string; s: number; e: number; c: string; l: string; dim?: boolean }[]][] = [
      ['SHOTS', view.shots.map((s) => ({ id: 's' + s.shot, s: s.start, e: s.end, c: '#3b3f4f', l: `${s.shot} ${s.title}` }))],
      ['CUTS', cuts.map((c) => ({ id: c.id, s: c.start, e: c.end, c: c.tag ? '#b4690e' : '#2a2d38', l: c.id }))],
      ...(['leo', 'uncle', 'bunty', 'official'] as const).map((tr) => [tr.toUpperCase(), view.dlg.filter((x) => x.track === tr).map((x) => ({ id: x.id, s: x.start, e: x.end, c: TRACK_COLOR[tr], l: x.id, dim: x.enabled === false }))] as [string, any]),
      ...(['ambience', 'music', 'sfx'] as const).map((tr) => [tr.toUpperCase(), view.sfx.filter((x) => x.track === tr).map((x) => ({ id: x.id, s: x.t, e: x.t + Math.max(x.dur, 0.25), c: TRACK_COLOR[tr], l: tr === 'sfx' ? '' : x.name.slice(0, 18) }))] as [string, any]),
    ];
    return (
      <div className="select-none">
        <div className="flex">
          <div className="w-20 shrink-0" />
          <div className="relative flex-1 h-5 text-[10px] text-zinc-400">
            {Array.from({ length: Math.floor(dur / 5) + 1 }, (_, i) => <span key={i} className="absolute" style={{ left: pct(i * 5) }}>{i * 5}s</span>)}
          </div>
        </div>
        <div className="relative">
          {rows.map(([name, items]) => (
            <div key={name} className="flex items-center h-6 border-t border-zinc-800">
              <div className="w-20 shrink-0 text-[10px] text-zinc-400 font-mono">{name}</div>
              <div className="relative flex-1 h-5">
                {items.map((it) => (
                  <div key={it.id + it.s} title={`${it.id} ${it.s.toFixed(2)}–${it.e.toFixed(2)}`} className="absolute top-0.5 h-4 rounded-sm text-[9px] leading-4 px-1 overflow-hidden whitespace-nowrap text-black font-semibold border border-black/30"
                    style={{ left: pct(it.s), width: `max(3px, ${((it.e - it.s) / dur) * 100}%)`, background: it.c, opacity: it.dim ? 0.3 : 1, color: name === 'SHOTS' || name === 'CUTS' ? '#ddd' : '#000' }}>{it.l}</div>
                ))}
              </div>
            </div>
          ))}
          <div className="absolute top-0 bottom-0 left-20 right-0 cursor-col-resize" onMouseDown={onDown}>
            <div className="absolute top-0 bottom-0 w-px bg-amber-400" style={{ left: pct(t) }}><div className="w-2 h-2 bg-amber-400 -ml-[3px] rotate-45" /></div>
          </div>
        </div>
      </div>
    );
  };

  const tabs = ['timeline', 'dialogue', 'sfx', 'scene', 'mixer', 'export'] as const;
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      <header className="px-4 py-2 border-b border-zinc-800 flex flex-wrap items-center gap-3">
        <div className="font-bold text-amber-400">🎬 Roblox-style Short Studio</div>
        <div className="text-xs text-zinc-400 hidden md:block">{d.settings.title}</div>
        <div className="ml-auto flex gap-2">
          <button className={version === 'hinglish' ? btnOn : btn} disabled={renderingVersion !== null} onClick={() => { setVersion('hinglish'); setFrame(0); setPlaying(false); }}>🚆 Hinglish · Train</button>
          <button className={version === 'english' ? btnOn : btn} disabled={renderingVersion !== null} onClick={() => { setVersion('english'); setFrame(0); setPlaying(false); }}>✈️ English · Airplane</button>
        </div>
      </header>
      <section aria-label="Separate MP4 downloads" className="border-b border-zinc-800 bg-zinc-900/70 px-4 py-3">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Rendered MP4 downloads</h2>
            <p className="text-xs text-zinc-400">Separate Hinglish and English files · {size === '1440x2560' ? '2K portrait · ' : ''}{w} × {h} · 30/60 fps options · HD 30 fps quick download · {sound ? 'mixer audio on' : 'silent export'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={`${btnOn} px-4 py-2`} aria-label={`Render and download ${size === '1080x1920' ? 'Hinglish HD' : 'Hinglish'} MP4 at ${exportFps} fps`} disabled={!ready || renderingVersion !== null} onClick={() => void exportVersionVideo('hinglish')}>
              {renderingVersion === 'hinglish' ? 'Rendering Hinglish MP4…' : `⬇ Hinglish ${size === '1080x1920' ? 'HD ' : ''}MP4 · ${exportFps} fps`}
            </button>
            <button className={`${btnOn} px-4 py-2`} aria-label={`Render and download ${size === '1080x1920' ? 'English HD' : 'English'} MP4 at ${exportFps} fps`} disabled={!ready || renderingVersion !== null} onClick={() => void exportVersionVideo('english')}>
              {renderingVersion === 'english' ? 'Rendering English MP4…' : `⬇ English ${size === '1080x1920' ? 'HD ' : ''}MP4 · ${exportFps} fps`}
            </button>
            {exportFps !== 30 && size !== '1080x1920' && (
              <>
                <button className={`${btn} px-4 py-2`} aria-label={`Render and download Hinglish MP4 at ${size} and 30 fps`} disabled={!ready || renderingVersion !== null} onClick={() => void exportVersionVideo('hinglish', 30)}>
                  {renderingVersion === 'hinglish' ? 'Rendering Hinglish MP4…' : '⬇ Hinglish MP4 · 30 fps'}
                </button>
                <button className={`${btn} px-4 py-2`} aria-label={`Render and download English MP4 at ${size} and 30 fps`} disabled={!ready || renderingVersion !== null} onClick={() => void exportVersionVideo('english', 30)}>
                  {renderingVersion === 'english' ? 'Rendering English MP4…' : '⬇ English MP4 · 30 fps'}
                </button>
              </>
            )}
            {(size !== '1080x1920' || exportFps !== 30) && (
              <>
                <button className={`${btn} px-4 py-2`} aria-label="Render and download Hinglish HD MP4 at 1080x1920 and 30 fps" disabled={!ready || renderingVersion !== null} onClick={() => void exportVersionVideo('hinglish', 30, '1080x1920')}>
                  {renderingVersion === 'hinglish' ? 'Rendering Hinglish MP4…' : '⬇ Hinglish HD · 30 fps'}
                </button>
                <button className={`${btn} px-4 py-2`} aria-label="Render and download English HD MP4 at 1080x1920 and 30 fps" disabled={!ready || renderingVersion !== null} onClick={() => void exportVersionVideo('english', 30, '1080x1920')}>
                  {renderingVersion === 'english' ? 'Rendering English MP4…' : '⬇ English HD · 30 fps'}
                </button>
              </>
            )}
          </div>
        </div>
      </section>
      <main className="flex-1 flex flex-col lg:flex-row gap-4 p-4 min-h-0">
        <section className="flex flex-col items-center gap-2 lg:w-[400px] shrink-0">
          <div className="relative bg-black rounded-xl overflow-hidden shadow-2xl border border-zinc-800" style={{ height: 'min(72vh, 740px)', aspectRatio: '9/16' }}>
            <canvas ref={glRef} className="absolute inset-0 w-full h-full" />
            <canvas ref={ovRef} width={PW} height={PH} className="absolute inset-0 w-full h-full pointer-events-none" />
            <div className="absolute left-2 bottom-2 text-[10px] font-mono bg-black/60 rounded px-1.5 py-0.5">{curCut ? `${curCut.id} · ${curCut.label}` : ''}</div>
          </div>
          <div className="w-full max-w-[420px] flex items-center gap-2">
            <button className={btn} onClick={() => seek(0)}>⏮</button>
            <button className={btn} onClick={() => { setPlaying(false); setFrame((f) => Math.max(0, f - 1)); }}>◀︎1</button>
            <button className={playing ? btnOn : btn} disabled={renderingVersion !== null || (sound && voiceReadyVersion !== version && !voiceLoadError)} onClick={togglePlay}>{playing ? '❚❚ Pause' : renderingVersion ? `Rendering ${renderingVersion}…` : sound && voiceLoadError ? '▶ Play (audio error)' : sound && voiceReadyVersion !== version ? 'Loading voice…' : '▶ Play'}</button>
            <button className={btn} onClick={() => { setPlaying(false); setFrame((f) => Math.min(total - 1, f + 1)); }}>1▶︎</button>
            <button className={btn} onClick={() => seek(timing.duration)}>⏭</button>
          </div>
          <input type="range" className="w-full max-w-[420px] accent-amber-400" min={0} max={total - 1} value={frame} onChange={(e) => { setPlaying(false); setFrame(+e.target.value); }} />
          <div className="text-xs font-mono text-zinc-300 flex gap-3 items-center">
            <span>{tc(t)}</span><span>frame <input className="w-14 bg-zinc-900 border border-zinc-700 rounded px-1 text-center" type="number" value={frame} min={0} max={total - 1} onChange={(e) => { setPlaying(false); setFrame(Math.max(0, Math.min(total - 1, +e.target.value))); }} /> / {total}</span><span>{FPS} fps</span>
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-zinc-300 justify-center">
            <label><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} /> captions</label>
            <label><input type="checkbox" checked={poll} onChange={(e) => setPoll(e.target.checked)} /> poll</label>
            <label><input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} /> loop</label>
            <label><input type="checkbox" checked={sound} disabled={renderingVersion !== null} onChange={(e) => { const enabled = e.target.checked; if (enabled) resumeAudio(); setSound(enabled); }} /> sound preview</label>
            <span className="text-[10px] text-zinc-500">{voiceLoadError || (voiceReadyVersion === version ? 'synced voice stems ready' : 'loading synced voice stems…')}</span>
          </div>
          <div className="text-[11px] text-zinc-500 text-center">Natural takes are not sped up: this {version} animation is retimed to {timing.duration.toFixed(1)}s to preserve every line and pause.</div>
          <div className="text-[11px] text-zinc-500">Space = play · ←/→ = frame · Shift = 10 frames</div>
        </section>

        <section className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="flex gap-1 flex-wrap">
            {tabs.map((x) => <button key={x} className={tab === x ? btnOn : btn} onClick={() => setTab(x)}>{x}</button>)}
          </div>
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-3 overflow-auto max-h-[78vh]">
            {tab === 'timeline' && (
              <div className="flex flex-col gap-4">
                <Timeline />
                <div className="grid md:grid-cols-2 gap-2">
                  {view.shots.map((s) => (
                    <button key={s.shot} onClick={() => seek(s.start)} className="text-left p-2 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 border border-zinc-700">
                      <div className="text-sm font-semibold">SHOT {String(s.shot).padStart(2, '0')} — {s.title}</div>
                      <div className="text-[11px] text-zinc-400 font-mono">{tc(s.start)} → {tc(s.end)} · frames {Math.round(s.start * FPS)}–{Math.round(s.end * FPS)}</div>
                      <div className="text-xs text-zinc-300 mt-1">{s.note}</div>
                    </button>
                  ))}
                </div>
                <div>
                  <div className="text-sm font-semibold mb-1">Camera cuts</div>
                  <div className="grid sm:grid-cols-2 gap-1">
                    {cuts.map((c) => <button key={c.id} onClick={() => seek(c.start)} className={`text-left text-xs px-2 py-1 rounded border ${curCut?.id === c.id ? 'border-amber-400 bg-zinc-800' : 'border-zinc-800 bg-zinc-900'}`}><b>{c.id}</b> <span className="font-mono text-zinc-400">{c.start.toFixed(1)}–{c.end.toFixed(1)}s</span> {c.label}</button>)}
                  </div>
                </div>
              </div>
            )}
            {tab === 'dialogue' && (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-zinc-400">Times are on the extended playback clock. Captions and mouth motion follow the sync map; the generated clean voice stems retain their baked timing, so rebuild them after changing voice timing.</p>
                {d.dlg.map((c, i) => (
                  <div key={c.id} className={`p-2 rounded-lg border ${t >= view.dlg[i].start && t <= view.dlg[i].end ? 'border-amber-400' : 'border-zinc-800'} bg-zinc-900`} style={{ opacity: c.enabled === false ? 0.55 : 1 }}>
                    <div className="flex items-center gap-2 text-xs">
                      <b style={{ color: TRACK_COLOR[c.track] }}>{c.id}</b><span>{c.speaker}</span><span className="text-zinc-500">shot {c.shot}</span>
                      <label className="ml-auto"><input type="checkbox" checked={c.enabled !== false} onChange={(e) => patch((x) => (x.dlg[i].enabled = e.target.checked))} /> on</label>
                      <button className={btn + ' !py-0.5'} onClick={() => seek(view.dlg[i].start)}>go</button>
                    </div>
                    <textarea className={inp + ' my-1'} rows={2} value={c.text} onChange={(e) => patch((x) => (x.dlg[i].text = e.target.value))} />
                    <div className="flex gap-2 items-center text-[11px]">
                      <label>start<input type="number" step={0.05} className={inp} value={view.dlg[i].start.toFixed(2)} onChange={(e) => patch((x) => (x.dlg[i].start = playbackToSource(version, +e.target.value)))} /></label>
                      <label>end<input type="number" step={0.05} className={inp} value={view.dlg[i].end.toFixed(2)} onChange={(e) => patch((x) => (x.dlg[i].end = playbackToSource(version, +e.target.value)))} /></label>
                      <label className="flex-1">voice take<input type="file" accept="audio/*" className="text-[10px] w-full" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { await audio.current.loadVoice(c.id, f); setMix((m) => m + 1); setStatus(`Loaded take for ${c.id}`); } }} /></label>
                      {audio.current.voices.has(c.id) && <span className="text-green-400">● take</span>}
                    </div>
                    {c.note && <div className="text-[10px] text-zinc-500 mt-1">{c.note}</div>}
                  </div>
                ))}
              </div>
            )}
            {tab === 'sfx' && (
              <div className="flex flex-col gap-1">
                <p className="text-xs text-zinc-400">Sound-effect, ambience and music cues (preview uses a tiny synth as placeholder).</p>
                <div className="grid grid-cols-[44px_1fr_70px_60px_60px_54px] gap-1 text-[10px] text-zinc-500 px-1"><span>id</span><span>name</span><span>track</span><span>start</span><span>dur</span><span>vol</span></div>
                {d.sfx.map((c, i) => (
                  <div key={c.id} className={`grid grid-cols-[44px_1fr_70px_60px_60px_54px] gap-1 items-center ${t >= view.sfx[i].t && t <= view.sfx[i].t + view.sfx[i].dur ? 'bg-amber-400/10' : ''}`}>
                    <button className="text-xs text-left" style={{ color: TRACK_COLOR[c.track] }} onClick={() => seek(view.sfx[i].t)}>{c.id}</button>
                    <input className={inp} value={c.name} onChange={(e) => patch((x) => (x.sfx[i].name = e.target.value))} />
                    <span className="text-[11px] text-zinc-400">{c.track}</span>
                    <input type="number" step={0.05} className={inp} value={view.sfx[i].t.toFixed(2)} onChange={(e) => patch((x) => (x.sfx[i].t = playbackToSource(version, +e.target.value)))} />
                    <input type="number" step={0.05} className={inp} value={view.sfx[i].dur.toFixed(2)} onChange={(e) => patch((x) => { const start = x.sfx[i].t; x.sfx[i].dur = Math.max(0, playbackToSource(version, sourceToPlayback(version, start) + +e.target.value) - start); })} />
                    <input type="number" step={0.05} className={inp} value={c.vol} onChange={(e) => patch((x) => (x.sfx[i].vol = +e.target.value))} />
                  </div>
                ))}
              </div>
            )}
            {tab === 'scene' && (
              <div className="flex flex-col gap-3 text-xs">
                <div className="grid sm:grid-cols-2 gap-2">
                  <label>Title<input className={inp} value={d.settings.title} onChange={(e) => patch((x) => (x.settings.title = e.target.value))} /></label>
                  <label>Location<input className={inp} value={d.settings.location} onChange={(e) => patch((x) => (x.settings.location = e.target.value))} /></label>
                  <label>Exposure<input type="number" step={0.05} className={inp} value={d.settings.exposure} onChange={(e) => patch((x) => (x.settings.exposure = +e.target.value))} /></label>
                  <label>Ambient (hemisphere)<input type="number" step={0.05} className={inp} value={d.settings.ambient} onChange={(e) => patch((x) => (x.settings.ambient = +e.target.value))} /></label>
                  <label>Key light intensity<input type="number" step={5} className={inp} value={d.settings.keyLight.intensity} onChange={(e) => patch((x) => (x.settings.keyLight.intensity = +e.target.value))} /></label>
                  <label>Fill light intensity<input type="number" step={0.05} className={inp} value={d.settings.fillLight.intensity} onChange={(e) => patch((x) => (x.settings.fillLight.intensity = +e.target.value))} /></label>
                  <label>BPM<input type="number" className={inp} value={d.settings.bpm} onChange={(e) => patch((x) => (x.settings.bpm = +e.target.value))} /></label>
                  <label>Poll starts (s)<input type="number" step={0.1} className={inp} value={view.settings.poll.start.toFixed(2)} onChange={(e) => patch((x) => (x.settings.poll.start = playbackToSource(version, +e.target.value)))} /></label>
                  <label>Poll title<input className={inp} value={d.settings.poll.title} onChange={(e) => patch((x) => (x.settings.poll.title = e.target.value))} /></label>
                  <label>Poll A / B<span className="flex gap-1"><input className={inp} value={d.settings.poll.a} onChange={(e) => patch((x) => (x.settings.poll.a = e.target.value))} /><input className={inp} value={d.settings.poll.b} onChange={(e) => patch((x) => (x.settings.poll.b = e.target.value))} /></span></label>
                </div>
                <ul className="list-disc pl-5 text-zinc-400">{d.settings.notes.map((n) => <li key={n}>{n}</li>)}</ul>
                <div className="flex gap-2">
                  <button className={btn} onClick={() => download(`${version}_scene_settings.json`, JSON.stringify(d.settings, null, 2), 'application/json')}>Download scene settings JSON</button>
                  <button className={btn} onClick={() => setData((s) => ({ ...s, [version]: initial()[version] }))}>Reset this version</button>
                </div>
                <pre className="bg-black/40 rounded p-2 text-[10px] text-zinc-400 overflow-auto max-h-48">{JSON.stringify(d.settings, null, 2)}</pre>
              </div>
            )}
            {tab === 'mixer' && (
              <div className="flex flex-col gap-2 text-xs" key={mix}>
                <p className="text-zinc-400">The clean Leo, Uncle/Man and Bunty stems load automatically for this version. They stay separate from the preview’s ambience, SFX and music; use these controls to mute or balance them.</p>
                {TRACKS.map((tr) => (
                  <div key={tr} className="flex items-center gap-3">
                    <span className="w-24 font-mono" style={{ color: TRACK_COLOR[tr] }}>{tr}</span>
                    <input type="range" min={0} max={1.5} step={0.05} defaultValue={audio.current.vol[tr]} disabled={renderingVersion !== null} onChange={(e) => { audio.current.vol[tr] = +e.target.value; audio.current.refresh(); }} className="flex-1 accent-amber-400" />
                    <label><input type="checkbox" defaultChecked={audio.current.mute[tr]} disabled={renderingVersion !== null} onChange={(e) => { audio.current.mute[tr] = e.target.checked; audio.current.refresh(); }} /> mute</label>
                  </div>
                ))}
                <div className="mt-2 text-zinc-400">
                  <b>Voice notes</b> — Leo: calm young adult male, medium-low, relaxed &amp; dry · Uncle: older male, slightly nasal, dismissive and increasingly irritated · Bunty: young male, clear mid-range, quick deadpan · TTE: mature, steady, authoritative without shouting.
                </div>
              </div>
            )}
            {tab === 'export' && (
              <div className="flex flex-col gap-3 text-xs">
                <div className="flex flex-wrap gap-3 items-end">
                  <label>MP4 export size<select className={inp} value={size} disabled={renderingVersion !== null} onChange={(e) => setSize(e.target.value)}>
                    <option value="540x960">540 × 960 (preview)</option><option value="1080x1920">1080 × 1920</option><option value="1440x2560">1440 × 2560 (2K portrait)</option></select></label>
                  <label>MP4 frame rate<select className={inp} value={exportFps} disabled={renderingVersion !== null} onChange={(e) => setExportFps(Number(e.target.value) as (typeof EXPORT_FPS_OPTIONS)[number])}>
                    {EXPORT_FPS_OPTIONS.map((fps) => <option key={fps} value={fps}>{fps} fps</option>)}
                  </select></label>
                  <button className={btn} disabled={renderingVersion !== null} onClick={exportFrame}>Export current frame PNG</button>
                </div>
                <div className="flex flex-wrap gap-2 items-end border-t border-zinc-800 pt-3">
                  <label className="w-20">from frame<input type="number" className={inp} value={range.a} disabled={renderingVersion !== null} onChange={(e) => setRange({ ...range, a: +e.target.value })} /></label>
                  <label className="w-20">to frame<input type="number" className={inp} value={range.b} disabled={renderingVersion !== null} onChange={(e) => setRange({ ...range, b: +e.target.value })} /></label>
                  <label className="w-16">step<input type="number" className={inp} value={range.step} disabled={renderingVersion !== null} onChange={(e) => setRange({ ...range, step: +e.target.value })} /></label>
                  <button className={btn} disabled={renderingVersion !== null} onClick={exportSeq}>Export PNG sequence (ZIP)</button>
                </div>
                <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-zinc-300">
                  The separate MP4 buttons stay visible above the editor. Default is 2K portrait (1440 × 2560) at 60 fps with mixer audio when Sound preview is on. The dedicated HD 30 fps buttons always render at 1080 × 1920, even when the size selector stays on 2K, and preserve the current sound setting. With 60 fps selected, 30 fps buttons are also shown for the selected size; choose 30 fps in the Export tab to make the main buttons 30 fps instead. Reused canvases reduce render overhead. A two-second capture test checks whether this device can sustain the selected frame rate before the full render; the final MP4 is then checked for dimensions, duration, audio and measured fps. Exports below 85% of the fps target are rejected instead of downloaded. If a test fails, try 1080 × 1920 or 30 fps. Unsupported devices report an error rather than downloading WebM.
                </div>
                <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-3">
                  <button className={btn} onClick={() => download(`${version}.srt`, toSRT(view.dlg))}>Subtitles .srt</button>
                  <button className={btn} onClick={() => download(`${version}.vtt`, toVTT(view.dlg), 'text/vtt')}>Subtitles .vtt</button>
                  <button className={btn} onClick={() => download(`${version}_dialogue.csv`, dialogueCSV(view.dlg), 'text/csv')}>Dialogue timing CSV</button>
                  <button className={btn} onClick={() => download(`${version}_dialogue.json`, JSON.stringify(view.dlg, null, 2), 'application/json')}>Dialogue JSON</button>
                  <button className={btn} onClick={() => download(`${version}_sfx.csv`, sfxCSV(view.sfx), 'text/csv')}>SFX timing CSV</button>
                  <button className={btn} onClick={() => download(`${version}_sfx.json`, JSON.stringify(view.sfx, null, 2), 'application/json')}>SFX JSON</button>
                </div>
                <div className="flex flex-wrap gap-2 border-t border-zinc-800 pt-3">
                  <button className={btn} onClick={async () => { const z = new JSZip(); (['hinglish', 'english'] as Version[]).forEach((v) => addVersionFiles(z, v, bundle(v))); await addSyncedVoiceFiles(z); download('audio_handoff.zip', await z.generateAsync({ type: 'blob' })); }}>Audio/subtitle + clean voice WAVs ZIP</button>
                  <button className={btnOn} onClick={async () => { setStatus('Zipping source…'); download('roblox-short-source.zip', await sourceZip({ hinglish: bundle('hinglish'), english: bundle('english') })); setStatus('Source ZIP saved'); }}>⬇ Download source ZIP</button>
                </div>
              </div>
            )}
          </div>
          {status && <div className="text-xs text-amber-300 font-mono">{status}</div>}
        </section>
      </main>
    </div>
  );
}
