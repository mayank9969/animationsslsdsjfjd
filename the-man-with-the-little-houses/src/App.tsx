import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeAudio, canEncodeVideo } from "mediabunny";
import { Stage } from "./engine/stage";
import {
  CUES, SFX, SHOTS, SCENES, TOTAL, subtitles, cueSheetCSV, sfxJSON, shotListJSON, validateCues,
} from "./data/production";
import { NARRATION_CUES } from "./data/narration";
import {
  buildNarratorTimeline, buildOpeningTimeline, buildScriptTimeline, buildVoiceTimeline, contentToPresentation, fetchVoiceManifest, presentationToContent, SyncedVoicePlayer,
  type VoiceLanguage, type VoiceManifestRow, type VoiceTimeline, type VoiceTrack,
} from "./lib/voiceSync";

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
  const presentationRef = useRef(0);
  const playRef = useRef(false);
  const exportingRef = useRef(false);
  const voiceLoadingRef = useRef(false);
  const voicePlayerRef = useRef(new SyncedVoicePlayer());
  const timelineRef = useRef<VoiceTimeline | null>(null);
  const manifestRef = useRef<VoiceManifestRow[]>([]);
  const presentationTotalRef = useRef(TOTAL);
  const voiceLangRef = useRef<VoiceLanguage>("english");
  const voiceTrackRef = useRef<VoiceTrack>("script");
  const voiceSelectionRef = useRef<VoiceTrack | null>(null);
  const speedRef = useRef(1), loopRef = useRef(true);
  const [t, setT] = useState(0);
  const [presentationTime, setPresentationTime] = useState(0);
  const [presentationTotal, setPresentationTotal] = useState(TOTAL);
  const [activeTimeline, setActiveTimeline] = useState<VoiceTimeline | null>(null);
  const [playing, setPlaying] = useState(false);
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);
  const [voiceManifestReady, setVoiceManifestReady] = useState(false);
  const [voiceManifest, setVoiceManifest] = useState<VoiceManifestRow[]>([]);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>("english");
  const [voiceTrack, setVoiceTrack] = useState<VoiceTrack>("script");
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [lang, setLang] = useState<"en" | "hi" | "both" | "off">("en");
  const [tab, setTab] = useState<"cues" | "sfx" | "export" | "checks">("cues");
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(true);
  const [exportMsg, setExportMsg] = useState("");
  const [mp4ExportMsg, setMp4ExportMsg] = useState("");
  const [exportBusy, setExportBusy] = useState(false);
  const [mp4ExportBusy, setMp4ExportBusy] = useState(false);
  const checks = useMemo(() => validateCues(), []);
  const activeVoiceRows = voiceManifest.filter((row) => {
    const rowTrack = row.track ?? "dialogue";
    return voiceTrack === "opening"
      ? rowTrack === "dialogue" || (rowTrack === "narrator" && (row.id === "N01" || row.id === "N02"))
      : voiceTrack === "script"
        ? (rowTrack === "narrator" && row.id !== "N01" && row.id !== "N02") || (rowTrack === "dialogue" && Boolean(activeTimeline?.cueSegments.has(row.id)))
        : rowTrack === voiceTrack;
  });
  const selectedLanguageLabel = voiceLang === "english" ? "English" : "Hinglish";
  const selectedVoiceRows = activeVoiceRows.filter((row) => row.language === selectedLanguageLabel);
  const generatedVoiceCount = selectedVoiceRows.filter((row) => row.status === "generated").length;
  const expectedVoiceCount = selectedVoiceRows.length;
  const overWindowVoiceCount = selectedVoiceRows.filter((row) => row.status === "generated" && row.audio_duration_s !== null && row.audio_duration_s > row.cue_window_s).length;
  const englishD02Unavailable = (voiceTrack === "opening" || voiceTrack === "dialogue") && voiceManifestReady && !voiceManifest.some((row) => row.id === "D02" && row.language === "English" && row.status === "generated");

  const shot = SHOTS.findIndex((s) => t >= s.start && t < s.end);
  const si = shot < 0 ? SHOTS.length - 1 : shot;
  const cue = CUES.find((c) => t >= c.start && t <= c.end);
  const activeNarratorTimeline = voiceTrack === "dialogue" ? null : activeTimeline;
  const narrationCue = voiceTrack !== "dialogue" ? NARRATION_CUES.find((c) => {
    if (voiceTrack === "opening" && !c.prologue) return false;
    if (voiceTrack === "script" && c.prologue) return false;
    const segment = activeNarratorTimeline?.cueSegments.get(c.id);
    const audioRow = selectedVoiceRows.find((row) => row.id === c.id && row.status === "generated");
    const audioEnd = segment ? segment.presentationStart + (audioRow?.audio_duration_s ?? segment.presentationEnd - segment.presentationStart) : 0;
    return Boolean(segment && presentationTime >= segment.presentationStart && presentationTime < audioEnd);
  }) : null;
  const scheduledScriptDialogueCues = voiceTrack === "script" ? CUES.filter((c) => activeTimeline?.cueSegments.has(c.id)) : [];
  const scriptDialogueCue = scheduledScriptDialogueCues.find((c) => {
    const segment = activeTimeline?.cueSegments.get(c.id);
    const audioRow = selectedVoiceRows.find((row) => row.id === c.id && row.status === "generated");
    const audioEnd = segment ? segment.presentationStart + (audioRow?.audio_duration_s ?? segment.presentationEnd - segment.presentationStart) : 0;
    return Boolean(segment && presentationTime >= segment.presentationStart && presentationTime < audioEnd);
  }) ?? null;
  const displayedCharacterCue = voiceTrack === "script" ? scriptDialogueCue : cue;
  const displayingNarrator = voiceTrack === "narrator" || narrationCue !== null;
  const sfxNow = SFX.find((s) => Math.abs(t - s.t) < 0.22);

  const draw = useCallback((time: number) => {
    const S = stageRef.current;
    if (!S) return;
    try { S.render(time); } catch (e: any) { console.error(e); setErr(String(e?.stack ?? e)); playRef.current = false; setPlaying(false); voicePlayerRef.current.pause(); }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchVoiceManifest().then((rows) => {
      if (!active) return;
      manifestRef.current = rows;
      setVoiceManifest(rows);
      setVoiceManifestReady(true);
    }).catch((error: unknown) => {
      if (!active) return;
      setVoiceError(error instanceof Error ? error.message : "Could not read voice timing manifest.");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    voiceTrackRef.current = voiceTrack;
    voiceLangRef.current = voiceLang;
    if (!voiceManifestReady) return;
    if (playRef.current) {
      voicePlayerRef.current.pause();
      playRef.current = false;
      setPlaying(false);
    }
    const languageLabel = voiceLang === "english" ? "English" : "Hinglish";
    const languageRows = manifestRef.current.filter((row) => row.language === languageLabel);
    const dialogueRows = languageRows.filter((row) => (row.track ?? "dialogue") === "dialogue");
    const dialogueTimeline = buildVoiceTimeline(CUES, TOTAL, dialogueRows);
    const openingTimeline = buildOpeningTimeline(NARRATION_CUES, CUES, TOTAL, languageRows);
    const narratorTimeline = buildNarratorTimeline(NARRATION_CUES, TOTAL, languageRows);
    const scriptTimeline = buildScriptTimeline(NARRATION_CUES, CUES, TOTAL, languageRows);
    const timeline = voiceTrack === "opening" ? openingTimeline : voiceTrack === "narrator" ? narratorTimeline : voiceTrack === "script" ? scriptTimeline : dialogueTimeline;
    const previousTrack = voiceSelectionRef.current;
    const preserveContentPosition = voiceTrack === "dialogue" || previousTrack === voiceTrack;
    voiceSelectionRef.current = voiceTrack;
    timelineRef.current = timeline;
    setActiveTimeline(timeline);
    presentationTotalRef.current = timeline.total;
    const p = preserveContentPosition ? contentToPresentation(tRef.current, timeline) : 0;
    presentationRef.current = p;
    setPresentationTotal(timeline.total);
    setPresentationTime(p);
    const content = presentationToContent(p, timeline);
    tRef.current = content;
    setT(content);
    draw(content);
  }, [voiceTrack, voiceLang, voiceManifestReady, draw]);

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
      (window as any).__seek = (x: number) => {
        const timeline = timelineRef.current;
        const p = timeline ? contentToPresentation(x, timeline) : x;
        presentationRef.current = p; setPresentationTime(p);
        tRef.current = x; setT(x); draw(x);
      };
    } catch (e: any) {
      setErr("WebGL could not start: " + (e?.message ?? e));
      return;
    }
    setReady(true);
    resize();
    let ui = 0, raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (playRef.current && !exportingRef.current) {
        const timeline = timelineRef.current;
        if (!timeline) return;
        let np = voicePlayerRef.current.time();
        if (np >= presentationTotalRef.current) {
          if (loopRef.current) {
            np = 0;
            voicePlayerRef.current.start(0, timeline, voiceLangRef.current, speedRef.current, voiceTrackRef.current);
          } else {
            np = presentationTotalRef.current - 0.001;
            voicePlayerRef.current.pause();
            playRef.current = false;
            setPlaying(false);
          }
        }
        presentationRef.current = np;
        const nt = presentationToContent(np, timeline);
        tRef.current = nt;
        draw(nt);
        if (now - ui > 60) { ui = now; setT(nt); setPresentationTime(np); }
      }
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); voicePlayerRef.current.pause(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    speedRef.current = speed;
    if (!playRef.current || !timelineRef.current) return;
    const p = voicePlayerRef.current.pause();
    presentationRef.current = p;
    voicePlayerRef.current.start(p, timelineRef.current, voiceLangRef.current, speed, voiceTrackRef.current);
  }, [speed]);
  useEffect(() => { loopRef.current = loop; }, [loop]);
  useEffect(() => { resize(); }, [resize, ready]);

  const seekPresentation = useCallback((value: number) => {
    const timeline = timelineRef.current;
    if (exportingRef.current || !timeline) return;
    const p = Math.max(0, Math.min(timeline.total - 0.001, value));
    const wasPlaying = playRef.current;
    if (wasPlaying) voicePlayerRef.current.pause();
    presentationRef.current = p;
    setPresentationTime(p);
    const content = presentationToContent(p, timeline);
    tRef.current = content;
    setT(content);
    draw(content);
    if (wasPlaying) {
      try { voicePlayerRef.current.start(p, timeline, voiceLangRef.current, speedRef.current, voiceTrackRef.current); }
      catch (error) { setVoiceError(error instanceof Error ? error.message : "Could not resync voices after seeking."); playRef.current = false; setPlaying(false); }
    }
  }, [draw]);
  const seekContent = useCallback((content: number) => {
    const timeline = timelineRef.current;
    seekPresentation(timeline ? contentToPresentation(content, timeline) : content);
  }, [seekPresentation]);
  const toggle = useCallback(async () => {
    if (exportingRef.current) return;
    if (playRef.current) {
      const p = Math.max(0, Math.min(presentationTotalRef.current - 0.001, voicePlayerRef.current.pause()));
      presentationRef.current = p;
      setPresentationTime(p);
      const content = timelineRef.current ? presentationToContent(p, timelineRef.current) : p;
      tRef.current = content;
      setT(content);
      draw(content);
      playRef.current = false;
      setPlaying(false);
      return;
    }
    if (voiceLoadingRef.current) return;
    const timeline = timelineRef.current;
    if (!timeline || !voiceManifestReady) { setVoiceError("Voice timing manifest is not ready yet."); return; }
    voiceLoadingRef.current = true;
    setVoiceLoading(true);
    setVoiceError("");
    try {
      await voicePlayerRef.current.load(voiceLang, manifestRef.current, voiceTrack, timeline.cueSegments.keys());
      const p = presentationRef.current >= timeline.total - 0.05 ? 0 : presentationRef.current;
      presentationRef.current = p;
      setPresentationTime(p);
      const content = presentationToContent(p, timeline);
      tRef.current = content;
      setT(content);
      draw(content);
      voicePlayerRef.current.start(p, timeline, voiceLang, speedRef.current, voiceTrack);
      playRef.current = true;
      setPlaying(true);
    } catch (error) {
      console.error("Could not load synced dialogue", error);
      setVoiceError(error instanceof Error ? error.message : "Could not load voice audio.");
    } finally {
      voiceLoadingRef.current = false;
      setVoiceLoading(false);
    }
  }, [draw, voiceLang, voiceTrack, voiceManifestReady]);
  const startAtFirstDialogue = useCallback(() => {
    if (playRef.current) {
      voicePlayerRef.current.pause();
      playRef.current = false;
      setPlaying(false);
    }
    if (voiceTrack !== "dialogue") seekPresentation(0);
    else seekContent(CUES[0].start);
    void toggle();
  }, [voiceTrack, seekPresentation, seekContent, toggle]);
  const gotoShot = useCallback((i: number) => seekContent(SHOTS[Math.max(0, Math.min(SHOTS.length - 1, i))].start + 0.001), [seekContent]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.code === "Space") { e.preventDefault(); toggle(); }
      if (e.code === "ArrowRight") { e.shiftKey ? gotoShot(si + 1) : seekContent(tRef.current + 1 / 30); }
      if (e.code === "ArrowLeft") { e.shiftKey ? gotoShot(si - 1) : seekContent(tRef.current - 1 / 30); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [toggle, seekContent, gotoShot, si]);

  // ---------------- exports ----------------
  const readme = `THE MAN WITH THE LITTLE HOUSES — Episode 04 (cue pack)
Picture timeline: ${TOTAL}s · selected audio track: ${voiceTrack} · preview timeline: ${presentationTotal.toFixed(2)}s · 30 fps · 1440x2560 portrait.
The live preview defaults to a narrator-first story mix: N03–N11 narration has priority, and full character takes fill only narration-free gaps where they fit. No speech is cut, and the picture runs continuously at authored 1× for 105 s; any final narrator tail continues over the end frame. Optional tracks are Seeker intro + original dialogue, Original character dialogue only, and Full narration (N01–N11). English D02 remains unavailable in character-dialogue tracks because its exact line was blocked by speech moderation.
Dialogue files/manifest: public/voices/{english,hinglish} and public/voices/voice_manifest.csv. Narration files/manifest: public/voices/narrator/{english,hinglish} and public/voices/narrator_manifest.csv.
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
  const exportStoryMp4 = async (language: VoiceLanguage) => {
    const S = stageRef.current, cv = canvasRef.current;
    if (!S || !cv || exportingRef.current) return;
    if (!voiceManifestReady) { setMp4ExportMsg("Voice timing manifest is not ready yet."); return; }
    if (voiceLoadingRef.current) { setMp4ExportMsg("Wait for voice audio to finish loading before exporting."); return; }

    const languageLabel = language === "english" ? "English" : "Hinglish";
    const languageRows = manifestRef.current.filter((row) => row.language === languageLabel);
    const timeline = buildScriptTimeline(NARRATION_CUES, CUES, TOTAL, languageRows);
    if (!timeline.cueSegments.size) { setMp4ExportMsg(`No scheduled ${languageLabel} story-mix audio was found.`); return; }

    exportingRef.current = true;
    setExportBusy(true);
    setMp4ExportBusy(true);
    const stoppedAt = playRef.current ? voicePlayerRef.current.pause() : presentationRef.current;
    playRef.current = false; setPlaying(false);
    presentationRef.current = stoppedAt; setPresentationTime(stoppedAt);
    const contentAtStop = timelineRef.current ? presentationToContent(stoppedAt, timelineRef.current) : tRef.current;
    tRef.current = contentAtStop; setT(contentAtStop);
    const css = { w: cv.style.width, h: cv.style.height };
    let output: Output | null = null;

    try {
      const fps = 30, width = 1080, height = 1920;
      const videoQuality = new Quality({ bitrate: 10_000_000 });
      const audioQuality = new Quality({ bitrate: 192_000 });
      setMp4ExportMsg(`Checking H.264/AAC support for ${languageLabel}…`);
      const [canEncodeVideoTrack, canEncodeAudioTrack] = await Promise.all([
        canEncodeVideo("avc", { width, height, quality: videoQuality, frameRate: fps }),
        canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 44_100, quality: audioQuality }),
      ]);
      if (!canEncodeVideoTrack || !canEncodeAudioTrack) {
        throw new Error("This browser cannot encode H.264 video and AAC audio through WebCodecs. Try a current Chrome, Edge, or Safari browser.");
      }

      setMp4ExportMsg(`Loading ${languageLabel} narrator-first voices…`);
      await voicePlayerRef.current.load(language, manifestRef.current, "script", timeline.cueSegments.keys());
      setMp4ExportMsg(`Mixing synchronized ${languageLabel} speech audio…`);
      const audioBuffer = await voicePlayerRef.current.renderMixBuffer(language, timeline, "script");

      S.setSize(width, height, 1, false);
      cv.style.width = css.w; cv.style.height = css.h;
      const target = new BufferTarget();
      const mp4Output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target });
      output = mp4Output;
      const videoSource = new CanvasSource(cv, {
        codec: "avc",
        quality: videoQuality,
        keyFrameInterval: 2,
        latencyMode: "quality",
      });
      const audioSource = new AudioBufferSource({ codec: "aac", quality: audioQuality });
      mp4Output.addVideoTrack(videoSource, { name: "Animation", frameRate: fps });
      mp4Output.addAudioTrack(audioSource, { name: `${languageLabel} story mix`, languageCode: language === "english" ? "eng" : "hin" });
      await mp4Output.start();

      setMp4ExportMsg(`Encoding ${languageLabel} synchronized audio…`);
      await audioSource.add(audioBuffer);
      audioSource.close();
      const frameCount = Math.ceil(timeline.total * fps);
      for (let frame = 0; frame < frameCount; frame++) {
        const timestamp = frame / fps;
        S.render(Math.min(timestamp, TOTAL - 1e-4));
        await videoSource.add(timestamp, 1 / fps);
        if (frame % 60 === 0) {
          setMp4ExportMsg(`Rendering ${languageLabel} HD MP4… ${Math.min(100, Math.round(((frame + 1) / frameCount) * 100))}%`);
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
      }
      videoSource.close();
      setMp4ExportMsg(`Finalizing ${languageLabel} MP4…`);
      await mp4Output.finalize();
      if (!target.buffer) throw new Error("MP4 encoding finished without producing a downloadable file.");
      const sizeMb = (target.buffer.byteLength / (1024 * 1024)).toFixed(1);
      download(`episode04_${language}_story_mix_1080x1920_30fps.mp4`, target.buffer, "video/mp4");
      setMp4ExportMsg(`Done — ${languageLabel} HD MP4 downloaded (${sizeMb} MB). It includes synchronized narrator-first speech; the 105-second 1× picture holds on its final frame for the audio tail.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setMp4ExportMsg(`MP4 export failed: ${message}`);
    } finally {
      if (output && output.state !== "finalized" && output.state !== "canceled") {
        try { await output.cancel(); } catch { /* best-effort encoder cleanup */ }
      }
      cv.style.width = css.w; cv.style.height = css.h;
      exportingRef.current = false;
      setExportBusy(false);
      setMp4ExportBusy(false);
      resize();
    }
  };

  const recordWebM = async (w: number, h: number) => {
    const S = stageRef.current, cv = canvasRef.current;
    if (!S || !cv || exportingRef.current) return;
    if (typeof MediaRecorder === "undefined") { setExportMsg("MediaRecorder is not available in this browser."); return; }
    exportingRef.current = true;
    setExportBusy(true);
    const stoppedAt = playRef.current ? voicePlayerRef.current.pause() : presentationRef.current;
    playRef.current = false; setPlaying(false);
    presentationRef.current = stoppedAt; setPresentationTime(stoppedAt);
    const contentAtStop = timelineRef.current ? presentationToContent(stoppedAt, timelineRef.current) : tRef.current;
    tRef.current = contentAtStop; setT(contentAtStop);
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
    setExportBusy(false);
    resize();
  };

  const subLines = useMemo(() => {
    const activeCue = displayingNarrator ? narrationCue : displayedCharacterCue;
    if (!activeCue || lang === "off") return null;
    return { en: activeCue.en, hi: activeCue.hi };
  }, [narrationCue, displayingNarrator, displayedCharacterCue, voiceTrack, lang]);

  const sceneOf = SHOTS[si].scene;
  const toPresentation = (contentTime: number) => timelineRef.current ? contentToPresentation(contentTime, timelineRef.current) : contentTime;

  return (
    <div className="min-h-screen bg-[#08090d] text-zinc-200 flex flex-col" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <header className="px-4 py-3 border-b border-white/10 flex items-center gap-3 flex-wrap">
        <div className="w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_12px_#fbbf24]" />
        <h1 className="text-sm sm:text-base font-semibold tracking-[0.18em] uppercase">The Man With The Little Houses</h1>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={() => void exportStoryMp4("english")} disabled={!ready || !voiceManifestReady || exportBusy} title="Render and download the English HD story-mix MP4" aria-label="Download English MP4" className="px-2.5 py-1.5 rounded bg-amber-400 text-black text-[11px] font-semibold hover:bg-amber-300 disabled:opacity-50">{mp4ExportBusy ? "Building…" : "Download EN MP4"}</button>
          <button onClick={() => void exportStoryMp4("hinglish")} disabled={!ready || !voiceManifestReady || exportBusy} title="Render and download the Hinglish HD story-mix MP4" aria-label="Download Hinglish MP4" className="px-2.5 py-1.5 rounded bg-amber-300/90 text-black text-[11px] font-semibold hover:bg-amber-200 disabled:opacity-50">{mp4ExportBusy ? "Building…" : "Download Hinglish MP4"}</button>
          <a href="./source_project.zip" download="little-houses-episode04-source.zip" title="Download the complete source code and voice assets" className="px-2.5 py-1.5 rounded border border-sky-300/50 text-sky-200 text-[11px] font-semibold hover:bg-sky-300/10">Source ZIP</a>
        </div>
        <span className="text-xs text-zinc-500">Episode 04 · voice-synced 3D preview · {voiceManifestReady ? `${presentationTotal.toFixed(1)}s audio · ${voiceTrack === "script" || voiceTrack === "narrator" ? "picture 1×, final-frame tail" : "picture 1× with cue holds"}` : "loading voice timings"}</span>
        <span className="ml-auto text-[11px] text-zinc-500 hidden md:block">Space play/pause · ←/→ frame · Shift+←/→ shot</span>
        {mp4ExportBusy && <span role="status" className="w-full text-[11px] text-amber-300">{mp4ExportMsg}</span>}
        {!mp4ExportBusy && mp4ExportMsg.startsWith("MP4 export failed:") && <span role="alert" className="w-full text-[11px] text-red-300">{mp4ExportMsg}</span>}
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
                <div className={`text-[11px] font-bold tracking-widest ${displayingNarrator ? "text-violet-200" : WHO[displayedCharacterCue!.who]}`}>{displayingNarrator ? "NARRATOR" : `${displayedCharacterCue!.who}${displayedCharacterCue!.vo ? " (VO)" : ""}`}</div>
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
              <button onClick={() => gotoShot(si - 1)} disabled={exportBusy} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-xs disabled:opacity-50">⏮</button>
              <button onClick={() => void toggle()} disabled={!voiceManifestReady || voiceLoading || exportBusy} className="px-4 py-1 rounded bg-amber-400 text-black font-semibold text-sm hover:bg-amber-300 disabled:opacity-50 w-24">{voiceLoading ? "Loading…" : playing ? "Pause" : "Play voices"}</button>
              <button onClick={startAtFirstDialogue} disabled={!voiceManifestReady || voiceLoading || exportBusy} className="px-2.5 py-1 rounded bg-sky-300 text-slate-950 font-semibold text-xs hover:bg-sky-200 disabled:opacity-50">Hear first line</button>
              <button onClick={() => gotoShot(si + 1)} disabled={exportBusy} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-xs disabled:opacity-50">⏭</button>
              <span className="font-mono text-xs text-zinc-300 ml-1">{fmt(presentationTime)} / {fmt(presentationTotal)}</span>
              <span className="text-[10px] text-zinc-500 hidden sm:inline">picture {fmt(t)} · f {Math.round(t * 30)}</span>
              <div className="ml-auto flex items-center gap-2 text-xs">
                <select aria-label="Voice track" value={voiceTrack} disabled={playing || voiceLoading || exportBusy || !voiceManifestReady} onChange={(e) => setVoiceTrack(e.target.value as VoiceTrack)} className="bg-zinc-900 border border-white/10 rounded px-1.5 py-1 disabled:opacity-50">
                  <option value="script">Track: Narrator-first story mix (default)</option><option value="opening">Track: Seeker intro + original dialogue</option><option value="dialogue">Track: Original character dialogue</option><option value="narrator">Track: Full narration (Seeker + story)</option>
                </select>
                <select aria-label="Voice language" value={voiceLang} disabled={playing || voiceLoading || exportBusy || !voiceManifestReady} onChange={(e) => setVoiceLang(e.target.value as VoiceLanguage)} className="bg-zinc-900 border border-white/10 rounded px-1.5 py-1 disabled:opacity-50">
                  <option value="english">Voice: English</option><option value="hinglish">Voice: Hinglish</option>
                </select>
                <select aria-label="Playback speed" value={speed} disabled={exportBusy} onChange={(e) => setSpeed(+e.target.value)} className="bg-zinc-900 border border-white/10 rounded px-1.5 py-1 disabled:opacity-50">
                  {[0.25, 0.5, 1, 2].map((s) => <option key={s} value={s}>{s}×</option>)}
                </select>
                <select aria-label="Subtitle language" value={lang} onChange={(e) => setLang(e.target.value as any)} className="bg-zinc-900 border border-white/10 rounded px-1.5 py-1">
                  <option value="en">Subs: English</option><option value="hi">Subs: Hinglish</option><option value="both">Subs: Both</option><option value="off">Subs: Off</option>
                </select>
                <label className="flex items-center gap-1 text-zinc-400"><input type="checkbox" checked={loop} disabled={exportBusy} onChange={(e) => setLoop(e.target.checked)} />loop</label>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] leading-relaxed">
              {!voiceManifestReady && !voiceError && <span className="text-zinc-500">Loading voice timing manifest…</span>}
              {voiceManifestReady && <span className="text-zinc-400">{generatedVoiceCount}/{expectedVoiceCount} {selectedLanguageLabel} {voiceTrack === "script" ? "story-mix clips" : voiceTrack === "narrator" ? "narrator clips" : voiceTrack === "opening" ? "opening + dialogue clips" : "character takes"} ready · {voiceTrack === "script" ? "narrator-first mix; dialogue fills narration-free gaps; picture 1×" : voiceTrack === "narrator" ? "full narrator-only mix" : voiceTrack === "opening" ? "opening narration hands off to original character dialogue" : "original character-dialogue mix"} · timeline {presentationTotal.toFixed(1)}s.</span>}
              {voiceManifestReady && voiceTrack === "script" && <span className="text-violet-200">N03–N11 narration takes have priority. Full character takes play only in narration-free gaps where they fit; no clip is cut, and the picture stays at 1× through 105 s.</span>}
              {voiceManifestReady && voiceTrack === "opening" && <span className="text-violet-200">Seeker narration plays over the moving opening picture, then the original character track begins at D01.</span>}
              {voiceManifestReady && voiceTrack === "narrator" && <span className="text-violet-200">Full narration starts at N01, followed by all nine supplied story passages.</span>}
              {voiceManifestReady && voiceTrack === "dialogue" && <span className="text-sky-200">Original character dialogue starts at {fmt(CUES[0].start)}. Use “Hear first line” to jump directly to D01.</span>}
              {voiceManifestReady && overWindowVoiceCount > 0 && <span className="text-amber-200">{overWindowVoiceCount} takes exceed their authored/scene windows; {voiceTrack === "script" || voiceTrack === "narrator" ? "picture remains continuous at 1×; any final audio tail plays over the end frame." : "picture holds at each cue boundary until the full take ends."} No speech is cut.</span>}
              {englishD02Unavailable && voiceLang === "english" && <span className="text-red-300">English D02 is unavailable; that cue is silent in this track.</span>}
              {voiceError && <span role="alert" className="text-red-300">{voiceError}</span>}
            </div>
            <div className="relative mt-3 h-9 select-none">
              <div className="absolute inset-x-0 top-3 h-3 rounded bg-white/5 overflow-hidden flex">
                {SHOTS.map((s) => (
                  <div key={s.n} title={`Shot ${s.n}: ${s.title}`} onClick={() => gotoShot(s.n - 1)} className="h-full border-r border-black/70 cursor-pointer hover:brightness-150" style={{ width: `${((toPresentation(s.end) - toPresentation(s.start)) / presentationTotal) * 100}%`, background: `hsl(${s.scene * 31 + 20} 40% ${si === s.n - 1 ? 52 : 30}%)` }} />
                ))}
              </div>
              {voiceTrack !== "dialogue" && NARRATION_CUES.filter((c) => voiceTrack === "narrator" || (voiceTrack === "script" ? !c.prologue : c.prologue)).map((c) => {
                const segment = activeNarratorTimeline?.cueSegments.get(c.id);
                return segment && <div key={c.id} title={`${c.id} · Narrator`} className="absolute top-0 w-[3px] h-2.5 rounded-sm bg-violet-300" style={{ left: `${(segment.presentationStart / presentationTotal) * 100}%` }} />;
              })}
              {voiceTrack === "script" && scheduledScriptDialogueCues.map((c) => {
                const segment = activeTimeline?.cueSegments.get(c.id);
                return segment && <div key={c.id} title={`${c.id} · ${c.who} · narration gap`} className="absolute top-0 w-[3px] h-2.5 rounded-sm" style={{ left: `${(segment.presentationStart / presentationTotal) * 100}%`, background: c.who === "LEO" ? "#7dd3fc" : c.who === "BUNTY" ? "#fcd34d" : c.who === "MOM" ? "#fda4af" : "#e4e4e7" }} />;
              })}
              {(voiceTrack === "opening" || voiceTrack === "dialogue") && CUES.map((c) => <div key={c.id} title={`${c.id} · ${c.who}`} className="absolute top-0 w-[3px] h-2.5 rounded-sm" style={{ left: `${(toPresentation(c.start) / presentationTotal) * 100}%`, background: c.who === "LEO" ? "#7dd3fc" : c.who === "BUNTY" ? "#fcd34d" : c.who === "MOM" ? "#fda4af" : "#e4e4e7" }} />)}
              {SFX.map((s, i) => <div key={i} title={s.tag} className="absolute top-[26px] w-[3px] h-2 rounded-sm bg-emerald-400/70" style={{ left: `${(toPresentation(s.t) / presentationTotal) * 100}%` }} />)}
              <input type="range" min={0} max={presentationTotal} step={1 / 30} value={presentationTime} onChange={(e) => seekPresentation(+e.target.value)} className="absolute inset-x-0 top-1.5 w-full opacity-0 h-6 cursor-pointer" aria-label="voice-synced timeline" />
              <div className="absolute top-1 w-0.5 h-8 bg-white pointer-events-none" style={{ left: `${(presentationTime / presentationTotal) * 100}%` }} />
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
            {tab === "cues" && voiceTrack !== "dialogue" && NARRATION_CUES.filter((c) => voiceTrack === "narrator" || (voiceTrack === "script" ? !c.prologue : c.prologue)).map((c) => {
              const segment = activeNarratorTimeline?.cueSegments.get(c.id);
              if (!segment) return null;
              const displayStart = voiceTrack === "script" ? segment.contentStart : c.start;
              const displayEnd = voiceTrack === "script" ? segment.contentEnd : c.end;
              return <button key={c.id} onClick={() => seekPresentation(segment.presentationStart)} className={`w-full text-left rounded p-2 mb-1 border ${narrationCue?.id === c.id ? "border-violet-400/60 bg-violet-400/10" : "border-transparent hover:bg-white/5"}`}>
                <div className="flex gap-2 items-center font-mono text-[10px] text-zinc-500"><span>{c.id}</span><span>{c.prologue ? "prologue" : "story beat"}</span><span>{displayStart.toFixed(2)}–{displayEnd.toFixed(2)}</span><span className="ml-auto font-bold text-violet-200">NARRATOR</span></div>
                <div className="text-zinc-100 mt-0.5">{c.en}</div>
                <div className="text-amber-200/80">{c.hi}</div>
              </button>;
            })}
            {tab === "cues" && voiceTrack === "script" && scheduledScriptDialogueCues.map((c) => {
              const segment = activeTimeline?.cueSegments.get(c.id);
              if (!segment) return null;
              return <button key={c.id} onClick={() => seekPresentation(segment.presentationStart)} className={`w-full text-left rounded p-2 mb-1 border ${scriptDialogueCue?.id === c.id ? "border-amber-400/60 bg-amber-400/10" : "border-transparent hover:bg-white/5"}`}>
                <div className="flex gap-2 items-center font-mono text-[10px] text-zinc-500"><span>{c.id}</span><span>shot {c.shot}</span><span>{segment.presentationStart.toFixed(2)}–{segment.presentationEnd.toFixed(2)} · gap fill</span><span className={`ml-auto font-bold ${WHO[c.who]}`}>{c.who}{c.vo ? " VO" : ""}</span></div>
                <div className="text-zinc-100 mt-0.5">{c.en}</div>
                <div className="text-amber-200/80">{c.hi}</div>
              </button>;
            })}
            {tab === "cues" && (voiceTrack === "opening" || voiceTrack === "dialogue") && CUES.map((c) => (
              <button key={c.id} onClick={() => seekContent(c.start)} className={`w-full text-left rounded p-2 mb-1 border ${cue?.id === c.id ? "border-amber-400/60 bg-amber-400/10" : "border-transparent hover:bg-white/5"}`}>
                <div className="flex gap-2 items-center font-mono text-[10px] text-zinc-500"><span>{c.id}</span><span>shot {c.shot}</span><span>{c.start.toFixed(2)}–{c.end.toFixed(2)}</span><span className={`ml-auto font-bold ${WHO[c.who]}`}>{c.who}{c.vo ? " VO" : ""}</span></div>
                <div className="text-zinc-100 mt-0.5">{c.en}</div>
                <div className="text-amber-200/80">{c.hi}</div>
              </button>
            ))}
            {tab === "sfx" && (
              <div>
                <p className="text-zinc-500 p-1 mb-1">Optional markers — no audio is generated. Click to jump.</p>
                {SFX.map((s, i) => (
                  <button key={i} onClick={() => seekContent(Math.max(0, s.t - 0.3))} className="w-full flex gap-2 text-left px-2 py-1.5 rounded hover:bg-white/5">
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
                <p className="text-zinc-400">The default track prioritizes the supplied N03–N11 narrator passages and adds full character takes only in narration-free gaps where they fit. The picture runs continuously at 1× for 105 s; no spoken take is cut. Clean-picture export below remains silent; WAVs and timing manifests are in public/voices.</p>
                <div className="grid grid-cols-2 gap-2">
                  {[["EN .srt", () => download("subtitles_en.srt", subtitles("en", "srt"))], ["EN .vtt", () => download("subtitles_en.vtt", subtitles("en", "vtt"), "text/vtt")], ["Hinglish .srt", () => download("subtitles_hinglish.srt", subtitles("hi", "srt"))], ["Hinglish .vtt", () => download("subtitles_hinglish.vtt", subtitles("hi", "vtt"), "text/vtt")], ["Cue sheet .csv", () => download("cue_sheet.csv", cueSheetCSV(), "text/csv")], ["SFX markers .json", () => download("sfx_markers.json", sfxJSON(), "application/json")], ["Shot list .json", () => download("shot_list.json", shotListJSON(), "application/json")], ["Cue pack .zip", makeZip]].map(([l, f]: any) => (
                    <button key={l} onClick={f} className="px-2 py-2 rounded bg-white/5 hover:bg-white/10 border border-white/10">{l}</button>
                  ))}
                </div>
                <div className="border-t border-white/10 pt-3">
                  <div className="text-zinc-300 font-semibold mb-1">Narrator-first story MP4 · HD portrait · 30 fps</div>
                  <p className="text-zinc-500 mb-2">Each H.264/AAC export includes its matching synchronized N03–N11 narrator mix plus eligible character gap-fills. The picture runs continuously at 1× for 105 seconds, then holds its final frame through the audio tail. No subtitles, UI, music, or SFX are baked in.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => void exportStoryMp4("english")} disabled={!ready || !voiceManifestReady || exportBusy} className="px-2 py-2 rounded bg-amber-400 text-black font-semibold disabled:opacity-50">{mp4ExportBusy ? "Building MP4…" : "Download English MP4"}</button>
                    <button onClick={() => void exportStoryMp4("hinglish")} disabled={!ready || !voiceManifestReady || exportBusy} className="px-2 py-2 rounded bg-amber-300/90 text-black font-semibold disabled:opacity-50">{mp4ExportBusy ? "Building MP4…" : "Download Hinglish MP4"}</button>
                  </div>
                  <p className="text-zinc-600 mt-2">1080×1920 output · AAC stereo speech · browser H.264/AAC encoding required.</p>
                  {mp4ExportMsg && <div className="mt-2 text-amber-200 break-words">{mp4ExportMsg}</div>}
                </div>
                <div className="border-t border-white/10 pt-3">
                  <div className="text-zinc-300 font-semibold mb-1">Clean picture export</div>
                  <p className="text-zinc-500 mb-2">Frame-steps the animation at 30 fps and records the canvas to WebM (no subtitles, no UI, no audio). Rendering takes ~105 s or longer on slower GPUs.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => recordWebM(1080, 1920)} disabled={exportBusy} className="px-2 py-2 rounded bg-amber-400 text-black font-semibold disabled:opacity-50">Record 1080×1920</button>
                    <button onClick={() => recordWebM(1440, 2560)} disabled={exportBusy} className="px-2 py-2 rounded bg-amber-300/90 text-black font-semibold disabled:opacity-50">Record 1440×2560</button>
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
