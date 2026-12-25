import type { NarrationCue } from "../data/narration";
import type { Cue } from "../data/production";

export type VoiceLanguage = "english" | "hinglish";
export type VoiceTrack = "opening" | "dialogue" | "narrator" | "script";

type TimedCue = Pick<Cue, "id" | "start" | "end">;

export interface VoiceManifestRow {
  id: string;
  character: string;
  language: "English" | "Hinglish";
  filename: string;
  cue_start_s: number;
  cue_end_s: number;
  cue_window_s: number;
  audio_duration_s: number | null;
  status: string;
  track?: VoiceTrack;
}

export interface TimelineSegment {
  presentationStart: number;
  presentationEnd: number;
  contentStart: number;
  contentEnd: number;
  cueId?: string;
}

export interface VoiceTimeline {
  total: number;
  segments: TimelineSegment[];
  cueSegments: Map<string, TimelineSegment>;
}

function normalizeVoiceFilename(filename: string): string {
  const clean = filename.trim().replace(/\\/g, "/").replace(/^\/+/, "").replace(/^public\//, "");
  return clean.startsWith("voices/") ? clean : `voices/${clean}`;
}

function voiceBufferCacheKey(language: VoiceLanguage, track: VoiceTrack): string {
  // The script selection now mixes narrator priority with only scheduled dialogue-gap fills.
  return track === "script" ? `${language}:${track}:narrator-priority-v3` : `${language}:${track}`;
}

async function parseManifest(path: string, defaultTrack: VoiceTrack): Promise<VoiceManifestRow[]> {
  const response = await fetch(new URL(path, document.baseURI), { cache: "no-store" });
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status}).`);
  const lines = (await response.text()).trim().split(/\r?\n/);
  const headers = lines.shift()?.split(",") ?? [];
  const col = (key: string) => headers.indexOf(key);
  const get = (cells: string[], key: string) => cells[col(key)] ?? "";
  return lines.filter(Boolean).map((line) => {
    const cells = line.split(",");
    return {
      id: get(cells, "id"),
      character: get(cells, "character"),
      language: get(cells, "language") as VoiceManifestRow["language"],
      filename: normalizeVoiceFilename(get(cells, "filename")),
      cue_start_s: Number(get(cells, "cue_start_s")),
      cue_end_s: Number(get(cells, "cue_end_s")),
      cue_window_s: Number(get(cells, "cue_window_s")),
      audio_duration_s: get(cells, "audio_duration_s") ? Number(get(cells, "audio_duration_s")) : null,
      status: get(cells, "status"),
      track: (get(cells, "track") || defaultTrack) as VoiceTrack,
    };
  });
}

export async function fetchVoiceManifest(): Promise<VoiceManifestRow[]> {
  const [dialogue, narrator] = await Promise.all([
    parseManifest("voices/voice_manifest.csv", "dialogue"),
    parseManifest("voices/narrator_manifest.csv", "narrator"),
  ]);
  return [...dialogue, ...narrator];
}

/** Keep authored picture windows at 1x, then hold at a cue boundary if a full voice take overruns. */
export function buildVoiceTimeline(cues: TimedCue[], total: number, manifest: VoiceManifestRow[]): VoiceTimeline {
  const longestTake = new Map<string, number>();
  for (const row of manifest) {
    if (row.status !== "generated" || row.audio_duration_s === null) continue;
    longestTake.set(row.id, Math.max(longestTake.get(row.id) ?? 0, row.audio_duration_s));
  }

  const segments: TimelineSegment[] = [];
  const cueSegments = new Map<string, TimelineSegment>();
  let presentation = 0;
  let content = 0;
  for (const cue of cues) {
    if (cue.start > content) {
      const gap = cue.start - content;
      segments.push({ presentationStart: presentation, presentationEnd: presentation + gap, contentStart: content, contentEnd: cue.start });
      presentation += gap;
    }
    const window = cue.end - cue.start;
    const duration = Math.max(window, longestTake.get(cue.id) ?? window);
    const audioSegment: TimelineSegment = {
      presentationStart: presentation,
      presentationEnd: presentation + duration,
      contentStart: cue.start,
      contentEnd: cue.end,
      cueId: cue.id,
    };
    cueSegments.set(cue.id, audioSegment);

    // Keep picture motion at its authored 1x pace, then hold the beat while any
    // remaining spoken take finishes. Never stretch animation to fit dialogue.
    if (window > 0) {
      segments.push({
        presentationStart: presentation,
        presentationEnd: presentation + window,
        contentStart: cue.start,
        contentEnd: cue.end,
        cueId: cue.id,
      });
    }
    if (duration > window) {
      segments.push({
        presentationStart: presentation + window,
        presentationEnd: presentation + duration,
        contentStart: cue.end,
        contentEnd: cue.end,
        cueId: window > 0 ? undefined : cue.id,
      });
    }
    presentation += duration;
    content = cue.end;
  }
  if (content < total) {
    const gap = total - content;
    segments.push({ presentationStart: presentation, presentationEnd: presentation + gap, contentStart: content, contentEnd: total });
    presentation += gap;
  }
  return { total: presentation, segments, cueSegments };
}

/** Run the picture continuously at 1x; if audio runs longer than the picture, hold only the final frame. */
function continuousPictureTimeline(audioTimeline: VoiceTimeline, pictureTotal: number): VoiceTimeline {
  const total = Math.max(audioTimeline.total, pictureTotal);
  const movingEnd = Math.min(pictureTotal, total);
  const segments: TimelineSegment[] = [];
  if (movingEnd > 0) {
    segments.push({ presentationStart: 0, presentationEnd: movingEnd, contentStart: 0, contentEnd: movingEnd });
  }
  if (total > movingEnd) {
    const contentStart = Math.min(movingEnd, pictureTotal);
    const contentEnd = Math.min(total, pictureTotal);
    segments.push({
      presentationStart: movingEnd,
      presentationEnd: total,
      contentStart,
      contentEnd: contentEnd > contentStart ? contentEnd : contentStart,
    });
  }
  return { total, segments, cueSegments: audioTimeline.cueSegments };
}

/** Play the Seeker prologue, then the story narration with a continuous picture clock. */
export function buildNarratorTimeline(cues: NarrationCue[], total: number, manifest: VoiceManifestRow[]): VoiceTimeline {
  const narratorRows = manifest.filter((row) => (row.track ?? "dialogue") === "narrator");
  const longestTake = new Map<string, number>();
  for (const row of narratorRows) {
    if (row.status !== "generated" || row.audio_duration_s === null) continue;
    longestTake.set(row.id, Math.max(longestTake.get(row.id) ?? 0, row.audio_duration_s));
  }

  const segments: TimelineSegment[] = [];
  const cueSegments = new Map<string, TimelineSegment>();
  let preRoll = 0;
  for (const cue of cues.filter((item) => item.prologue)) {
    const window = cue.end - cue.start;
    const duration = Math.max(window, longestTake.get(cue.id) ?? window);
    const segment: TimelineSegment = {
      presentationStart: preRoll,
      presentationEnd: preRoll + duration,
      contentStart: 0,
      contentEnd: 0,
      cueId: cue.id,
    };
    segments.push(segment);
    cueSegments.set(cue.id, segment);
    preRoll += duration;
  }

  const story = buildVoiceTimeline(cues.filter((item) => !item.prologue), total, narratorRows);
  for (const segment of story.segments) {
    segments.push({
      ...segment,
      presentationStart: segment.presentationStart + preRoll,
      presentationEnd: segment.presentationEnd + preRoll,
    });
  }
  for (const [id, segment] of story.cueSegments) {
    cueSegments.set(id, {
      ...segment,
      presentationStart: segment.presentationStart + preRoll,
      presentationEnd: segment.presentationEnd + preRoll,
    });
  }
  return continuousPictureTimeline({ total: preRoll + story.total, segments, cueSegments }, total);
}

/** Schedule N03–N11 first, then place full character takes into narration-free gaps where they fit. */
export function buildScriptTimeline(narrationCues: NarrationCue[], dialogueCues: Cue[], total: number, manifest: VoiceManifestRow[]): VoiceTimeline {
  const narratorRows = manifest.filter((row) => (row.track ?? "dialogue") === "narrator" && row.id !== "N01" && row.id !== "N02");
  const dialogueRows = manifest.filter((row) => (row.track ?? "dialogue") === "dialogue");
  const narratorDurations = new Map<string, number>();
  const dialogueDurations = new Map<string, number>();
  for (const row of narratorRows) {
    if (row.status === "generated" && row.audio_duration_s !== null) {
      narratorDurations.set(row.id, Math.max(narratorDurations.get(row.id) ?? 0, row.audio_duration_s));
    }
  }
  for (const row of dialogueRows) {
    if (row.status === "generated" && row.audio_duration_s !== null) {
      dialogueDurations.set(row.id, Math.max(dialogueDurations.get(row.id) ?? 0, row.audio_duration_s));
    }
  }

  const cueSegments = new Map<string, TimelineSegment>();
  let nextAvailable = 0;
  for (const cue of narrationCues.filter((item) => !item.prologue)) {
    const duration = narratorDurations.get(cue.id) ?? cue.end - cue.start;
    const presentationStart = Math.max(nextAvailable, cue.start);
    cueSegments.set(cue.id, {
      presentationStart,
      presentationEnd: presentationStart + duration,
      contentStart: cue.start,
      contentEnd: cue.end,
      cueId: cue.id,
    });
    nextAvailable = presentationStart + duration;
  }

  const narrationSegments = [...cueSegments.values()].sort((a, b) => a.presentationStart - b.presentationStart);
  const quietWindows: Array<{ start: number; end: number }> = [];
  let quietStart = 0;
  for (const segment of narrationSegments) {
    const start = Math.max(0, Math.min(total, segment.presentationStart));
    const end = Math.max(0, Math.min(total, segment.presentationEnd));
    if (start > quietStart) quietWindows.push({ start: quietStart, end: start });
    quietStart = Math.max(quietStart, end);
    if (quietStart >= total) break;
  }
  if (quietStart < total) quietWindows.push({ start: quietStart, end: total });

  const scheduledDialogue = new Set<string>();
  for (const window of quietWindows) {
    let nextDialogue = window.start;
    for (const cue of dialogueCues) {
      if (scheduledDialogue.has(cue.id) || cue.end <= window.start || cue.start >= window.end) continue;
      const duration = dialogueDurations.get(cue.id);
      if (duration === undefined) continue;
      const presentationStart = Math.max(window.start, cue.start, nextDialogue);
      if (presentationStart > cue.end + 1e-6 || presentationStart + duration > window.end + 1e-6) continue;
      cueSegments.set(cue.id, {
        presentationStart,
        presentationEnd: presentationStart + duration,
        contentStart: cue.start,
        contentEnd: cue.end,
        cueId: cue.id,
      });
      scheduledDialogue.add(cue.id);
      nextDialogue = presentationStart + duration;
    }
  }

  const orderedCueSegments = new Map([...cueSegments.entries()].sort((a, b) => a[1].presentationStart - b[1].presentationStart));
  return continuousPictureTimeline({ total: Math.max(total, nextAvailable), segments: [], cueSegments: orderedCueSegments }, total);
}

/** Narrate the silent opening, then hand off to the character dialogue at its original cue. */
export function buildOpeningTimeline(narrationCues: NarrationCue[], dialogueCues: Cue[], total: number, manifest: VoiceManifestRow[]): VoiceTimeline {
  return buildVoiceTimeline([...narrationCues.filter((cue) => cue.prologue), ...dialogueCues], total, manifest);
}

export function presentationToContent(time: number, timeline: VoiceTimeline): number {
  const p = Math.max(0, Math.min(timeline.total, time));
  const segment = timeline.segments.find((s) => p <= s.presentationEnd + 1e-6) ?? timeline.segments[timeline.segments.length - 1];
  if (!segment) return p;
  const span = segment.presentationEnd - segment.presentationStart;
  const u = span <= 0 ? 0 : Math.max(0, Math.min(1, (p - segment.presentationStart) / span));
  return segment.contentStart + (segment.contentEnd - segment.contentStart) * u;
}

export function contentToPresentation(time: number, timeline: VoiceTimeline): number {
  const finalSegment = timeline.segments[timeline.segments.length - 1];
  const c = Math.max(0, Math.min(finalSegment?.contentEnd ?? time, time));
  const matches = timeline.segments.filter((s) => c <= s.contentEnd + 1e-6 && c >= s.contentStart - 1e-6);
  const forward = matches.find((s) => Math.abs(s.contentStart - c) <= 1e-6 && s.contentEnd - s.contentStart > 1e-9);
  const segment = forward ?? matches.find((s) => s.contentEnd - s.contentStart > 1e-9) ?? matches[0] ?? finalSegment;
  if (!segment) return c;
  const span = segment.contentEnd - segment.contentStart;
  const u = span <= 0 ? 0 : Math.max(0, Math.min(1, (c - segment.contentStart) / span));
  return segment.presentationStart + (segment.presentationEnd - segment.presentationStart) * u;
}

function decodePcm16Wav(context: AudioContext, bytes: ArrayBuffer, filename: string): AudioBuffer {
  const view = new DataView(bytes);
  const tag = (offset: number) => String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3));
  if (bytes.byteLength < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") {
    throw new Error(`${filename} did not return a valid RIFF/WAVE file.`);
  }
  let format = 0, channels = 0, sampleRate = 0, bitsPerSample = 0, blockAlign = 0;
  let dataOffset = -1, dataSize = 0;
  for (let offset = 12; offset + 8 <= bytes.byteLength;) {
    const chunk = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + size > bytes.byteLength) throw new Error(`${filename} has a truncated WAV chunk.`);
    if (chunk === "fmt ") {
      if (size < 16) throw new Error(`${filename} has an invalid WAV format chunk.`);
      format = view.getUint16(start, true);
      channels = view.getUint16(start + 2, true);
      sampleRate = view.getUint32(start + 4, true);
      blockAlign = view.getUint16(start + 12, true);
      bitsPerSample = view.getUint16(start + 14, true);
    } else if (chunk === "data") {
      dataOffset = start;
      dataSize = size;
    }
    offset = start + size + (size & 1);
  }
  if (format !== 1 || bitsPerSample !== 16 || channels < 1 || channels > 2 || sampleRate < 1 || dataOffset < 0 || blockAlign !== channels * 2 || dataSize % blockAlign !== 0) {
    throw new Error(`${filename} is not a supported 16-bit PCM WAV.`);
  }
  const frames = dataSize / blockAlign;
  const audio = context.createBuffer(channels, frames, sampleRate);
  for (let channel = 0; channel < channels; channel++) {
    const output = audio.getChannelData(channel);
    let offset = dataOffset + channel * 2;
    for (let frame = 0; frame < frames; frame++, offset += blockAlign) {
      output[frame] = view.getInt16(offset, true) / 32768;
    }
  }
  return audio;
}

export class SyncedVoicePlayer {
  private context: AudioContext | null = null;
  private buffers = new Map<string, Map<string, AudioBuffer>>();
  private sources: AudioBufferSourceNode[] = [];
  private anchorPresentation = 0;
  private anchorAudio = 0;
  private speed = 1;
  private running = false;

  private getContext(): AudioContext {
    if (this.context) return this.context;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error("This browser does not support Web Audio playback.");
    this.context = new Ctor();
    return this.context;
  }

  private async resumeContext(context: AudioContext) {
    if (context.state !== "running") await context.resume();
    if (context.state !== "running") {
      throw new Error(`Browser audio is ${context.state}; click Play again to enable voice playback.`);
    }
  }

  async load(language: VoiceLanguage, manifest: VoiceManifestRow[], track: VoiceTrack = "dialogue", cueIds?: Iterable<string>): Promise<number> {
    const context = this.getContext();
    await this.resumeContext(context);
    const cacheKey = voiceBufferCacheKey(language, track);
    const scheduledCueIds = new Set(cueIds ?? []);
    let buffers = this.buffers.get(cacheKey);
    if (buffers) return buffers.size;

    const languageLabel = language === "english" ? "English" : "Hinglish";
    const rows = manifest.filter((row) => {
      const rowTrack = row.track ?? "dialogue";
      const belongsToTrack = track === "opening"
        ? rowTrack === "dialogue" || (rowTrack === "narrator" && (row.id === "N01" || row.id === "N02"))
        : track === "script"
          ? (rowTrack === "narrator" && row.id !== "N01" && row.id !== "N02") || (rowTrack === "dialogue" && scheduledCueIds.has(row.id))
          : rowTrack === track;
      return row.language === languageLabel && row.status === "generated" && belongsToTrack;
    });
    const decoded = await Promise.all(rows.map(async (row) => {
      const filename = normalizeVoiceFilename(row.filename);
      const response = await fetch(new URL(filename, document.baseURI), { cache: "no-store" });
      if (!response.ok) throw new Error(`Could not load ${filename} (${response.status}).`);
      const contentType = response.headers.get("content-type") ?? "";
      if (/text\/html/i.test(contentType)) throw new Error(`${filename} resolved to HTML instead of WAV audio.`);
      const buffer = decodePcm16Wav(context, await response.arrayBuffer(), filename);
      return [row.id, buffer] as const;
    }));
    buffers = new Map(decoded);
    this.buffers.set(cacheKey, buffers);
    // Some browsers suspend Web Audio while a track's buffers are fetched/decoded.
    // Re-resume after the async work so scheduled sources actually reach the output.
    await this.resumeContext(context);
    return buffers.size;
  }

  async renderMixBuffer(language: VoiceLanguage, timeline: VoiceTimeline, track: VoiceTrack = "script"): Promise<AudioBuffer> {
    const buffers = this.buffers.get(voiceBufferCacheKey(language, track));
    if (!buffers) throw new Error(`${language} ${track} voice files have not been loaded yet.`);
    const OfflineContext = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    if (!OfflineContext) throw new Error("This browser does not support offline audio rendering for MP4 export.");
    const sampleRate = 44_100;
    const frameCount = Math.max(1, Math.ceil(timeline.total * sampleRate));
    const offline = new OfflineContext(2, frameCount, sampleRate);
    for (const segment of timeline.cueSegments.values()) {
      if (!segment.cueId || segment.presentationStart >= timeline.total) continue;
      const buffer = buffers.get(segment.cueId);
      if (!buffer) throw new Error(`Missing loaded audio for ${segment.cueId}.`);
      const source = offline.createBufferSource();
      source.buffer = buffer;
      source.connect(offline.destination);
      source.start(Math.max(0, segment.presentationStart));
    }
    return offline.startRendering();
  }

  start(presentationTime: number, timeline: VoiceTimeline, language: VoiceLanguage, speed = 1, track: VoiceTrack = "dialogue") {
    const context = this.getContext();
    if (context.state !== "running") {
      throw new Error(`Browser audio is ${context.state}; press Play again to resume voice playback.`);
    }
    const buffers = this.buffers.get(voiceBufferCacheKey(language, track));
    if (!buffers) throw new Error(`${language} ${track} voice files have not been loaded yet.`);
    this.stopSources();
    this.anchorPresentation = presentationTime;
    this.anchorAudio = context.currentTime;
    this.speed = Math.max(0.05, speed);
    this.running = true;

    for (const segment of timeline.cueSegments.values()) {
      if (!segment.cueId) continue;
      const buffer = buffers.get(segment.cueId);
      if (!buffer) continue;
      const offset = Math.max(0, presentationTime - segment.presentationStart);
      if (offset >= buffer.duration) continue;
      const when = context.currentTime + Math.max(0, (segment.presentationStart - presentationTime) / this.speed);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = this.speed;
      source.connect(context.destination);
      source.start(when, offset);
      this.sources.push(source);
    }
  }

  time(): number {
    if (!this.running || !this.context) return this.anchorPresentation;
    return this.anchorPresentation + (this.context.currentTime - this.anchorAudio) * this.speed;
  }

  pause(): number {
    const time = this.time();
    this.running = false;
    this.anchorPresentation = time;
    this.stopSources();
    return time;
  }

  private stopSources() {
    for (const source of this.sources) {
      try { source.stop(); } catch { /* already ended */ }
      try { source.disconnect(); } catch { /* already disconnected */ }
    }
    this.sources = [];
  }
}
