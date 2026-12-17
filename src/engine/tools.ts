import JSZip from 'jszip';
import { BlobSource, BufferTarget, Conversion, Input, MP4, Mp4OutputFormat, Output, Quality, WEBM, canEncodeAudio, canEncodeVideo } from 'mediabunny';
import { DialogueCue, SceneSettings, SfxCue, ShotMarker, Cut } from './stage';
import rawVoiceSync from '../data/voiceSync.json';
import type { CharacterTrack, VoiceSyncManifest, VoiceVersion } from './voiceSync';

const syncedVoiceData = rawVoiceSync as VoiceSyncManifest;

/* ------------------------------------------------------------------ subtitles / cue sheets */
const ts = (t: number, comma: boolean) => {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, r = ms % 1000;
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${p(h)}:${p(m)}:${p(s)}${comma ? ',' : '.'}${p(r, 3)}`;
};
const active = (d: DialogueCue[]) => d.filter((c) => c.enabled !== false).sort((a, b) => a.start - b.start);
export const toSRT = (d: DialogueCue[]) => active(d).map((c, i) => `${i + 1}\n${ts(c.start, true)} --> ${ts(c.end, true)}\n${c.speaker === 'LEO VO' ? '' : c.speaker + ': '}${c.text}\n`).join('\n');
export const toVTT = (d: DialogueCue[]) => 'WEBVTT\n\n' + active(d).map((c) => `${c.id}\n${ts(c.start, false)} --> ${ts(c.end, false)}\n<v ${c.speaker}>${c.text}\n`).join('\n');
export const dialogueCSV = (d: DialogueCue[]) => 'id,track,speaker,shot,start_s,end_s,start_frame,end_frame,enabled,text,note\n' + d.map((c) => [c.id, c.track, c.speaker, c.shot, c.start.toFixed(2), c.end.toFixed(2), Math.round(c.start * 30), Math.round(c.end * 30), c.enabled !== false, JSON.stringify(c.text), JSON.stringify(c.note ?? '')].join(',')).join('\n');
export const sfxCSV = (s: SfxCue[]) => 'id,track,kind,name,start_s,dur_s,start_frame,volume,note\n' + s.map((c) => [c.id, c.track, c.kind, JSON.stringify(c.name), c.t.toFixed(2), c.dur.toFixed(2), Math.round(c.t * 30), c.vol, JSON.stringify(c.note ?? '')].join(',')).join('\n');
export const markersCSV = (shots: ShotMarker[], cuts: Cut[]) =>
  'type,id,shot,label,start_s,end_s,start_frame,end_frame\n' +
  shots.map((s) => ['shot', s.shot, s.shot, JSON.stringify(s.title), s.start, s.end, Math.round(s.start * 30), Math.round(s.end * 30)].join(',')).join('\n') + '\n' +
  cuts.map((c) => ['cut', c.id, c.shot, JSON.stringify(c.label), c.start, c.end, Math.round(c.start * 30), Math.round(c.end * 30)].join(',')).join('\n');

export function download(name: string, data: Blob | string, type = 'text/plain', revokeAfterMs = 4000) {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), revokeAfterMs);
}
export const canvasBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'));

export interface VersionBundle {
  dlg: DialogueCue[];
  sfx: SfxCue[];
  settings: SceneSettings;
  shots: ShotMarker[];
  cuts: Cut[];
}
export function addVersionFiles(zip: JSZip, folder: string, b: VersionBundle) {
  const f = zip.folder(folder)!;
  f.file('subtitles.srt', toSRT(b.dlg));
  f.file('subtitles.vtt', toVTT(b.dlg));
  f.file('dialogue_timing.json', JSON.stringify(b.dlg, null, 2));
  f.file('dialogue_timing.csv', dialogueCSV(b.dlg));
  f.file('sfx_timing.json', JSON.stringify(b.sfx, null, 2));
  f.file('sfx_timing.csv', sfxCSV(b.sfx));
  f.file('scene_settings.json', JSON.stringify(b.settings, null, 2));
  f.file('shot_markers.csv', markersCSV(b.shots, b.cuts));
  f.file('shot_markers.json', JSON.stringify({ shots: b.shots, cuts: b.cuts }, null, 2));
}

/** Add the six clean, pre-synced mono voice WAVs to an audio/source handoff ZIP. */
export async function addSyncedVoiceFiles(zip: JSZip, destination = 'voice-stems') {
  for (const version of ['hinglish', 'english'] as const) {
    for (const [track, asset] of Object.entries(syncedVoiceData.versions[version].tracks)) {
      const url = new URL(`${import.meta.env.BASE_URL}${asset}`, window.location.href);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not add voice stem to ZIP (${response.status}): ${asset}`);
      zip.file(`${destination}/${version}-${track}.wav`, await response.arrayBuffer());
    }
  }
  zip.file(`${destination}/voice_sync.json`, JSON.stringify(syncedVoiceData, null, 2));
}

/** Zip of the complete editable source + data handoff files */
export async function sourceZip(bundles: Record<string, VersionBundle>) {
  const zip = new JSZip();
  const files = import.meta.glob(['/src/**/*.{ts,tsx,css,json}', '/index.html', '/package.json', '/vite.config.ts', '/tsconfig.json'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  for (const [path, txt] of Object.entries(files)) zip.file(path.replace(/^\//, ''), txt);
  for (const [k, b] of Object.entries(bundles)) addVersionFiles(zip, `handoff/${k}`, b);
  await addSyncedVoiceFiles(zip, 'public/voice-stems');
  zip.file('README.md', `# Roblox-style Train/Plane Short — editable source\n\nnpm install && npm run dev\n\n- src/engine: avatar rig, props, environments, choreography (hinglishScene.ts / englishScene.ts)\n- src/data: dialogue, SFX, shot markers, scene settings and the voice timing map\n- public/voice-stems: six clean 48 kHz mono character WAVs used by the preview\n- handoff/: subtitles (SRT/VTT), dialogue + SFX timing (CSV/JSON), shot markers\n- Dialogue is never time-stretched: the animation follows the piecewise voice sync map.\n- Time is deterministic: pose = f(frame / 30). Use the persistent MP4 download controls for separate language renders, and the Export tab for stills and PNG sequences.\n`);
  return zip.generateAsync({ type: 'blob' });
}

/* ------------------------------------------------------------------ audio preview (synth placeholders + imported voice takes) */
export const TRACKS = ['leo', 'uncle', 'bunty', 'official', 'ambience', 'sfx', 'music'] as const;
export type TrackName = (typeof TRACKS)[number];

export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  gains: Partial<Record<TrackName, GainNode>> = {};
  vol: Record<string, number> = { leo: 1, uncle: 1, bunty: 1, official: 1, ambience: 0.8, sfx: 0.9, music: 0.8 };
  mute: Record<string, boolean> = { ambience: false, sfx: false, music: false, leo: false, uncle: false, bunty: false, official: false };
  voices = new Map<string, AudioBuffer>();
  syncedVoices = new Map<string, AudioBuffer>();
  live: AudioScheduledSourceNode[] = [];
  noise!: AudioBuffer;
  ensure() {
    if (this.ctx) return this.ctx;
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(c.destination);
    for (const t of TRACKS) { const g = c.createGain(); g.connect(this.master); this.gains[t] = g; }
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.refresh();
    return c;
  }
  refresh() { for (const t of TRACKS) if (this.gains[t]) this.gains[t]!.gain.value = this.mute[t] ? 0 : this.vol[t]; }
  async loadVoice(id: string, file: File) {
    const c = this.ensure();
    this.voices.set(id, await c.decodeAudioData(await file.arrayBuffer()));
  }
  async loadSyncedVoice(version: VoiceVersion, track: CharacterTrack, url: string) {
    const key = `${version}:${track}`;
    if (this.syncedVoices.has(key)) return;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load voice stem (${response.status}): ${url}`);
    const c = this.ensure();
    this.syncedVoices.set(key, await c.decodeAudioData(await response.arrayBuffer()));
  }
  createRecordingAudio() {
    const destination = this.ensure().createMediaStreamDestination();
    this.master.connect(destination);
    let connected = true;
    return {
      stream: destination.stream,
      disconnect: () => {
        if (!connected) return;
        connected = false;
        this.master.disconnect(destination);
        destination.stream.getTracks().forEach((track) => track.stop());
      },
    };
  }
  stop() { this.live.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); this.live = []; }
  private n(src: AudioScheduledSourceNode) { this.live.push(src); return src; }
  private env(dest: AudioNode, when: number, dur: number, vol: number, attack = 0.005) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(vol, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(dur, 0.03));
    g.connect(dest);
    return g;
  }
  private noiseBurst(dest: AudioNode, when: number, dur: number, vol: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', loop = false) {
    const c = this.ctx!;
    const s = this.n(c.createBufferSource());
    (s as AudioBufferSourceNode).buffer = this.noise;
    (s as AudioBufferSourceNode).loop = loop;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(this.env(dest, when, dur, vol, Math.min(0.03, dur / 3)));
    (s as AudioBufferSourceNode).start(when, Math.random()); s.stop(when + dur + 0.05);
  }
  private tone(dest: AudioNode, when: number, dur: number, vol: number, f0: number, f1 = f0, type: OscillatorType = 'sine') {
    const o = this.n(this.ctx!.createOscillator()) as OscillatorNode;
    o.type = type; o.frequency.setValueAtTime(f0, when); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), when + dur);
    o.connect(this.env(dest, when, dur, vol)); o.start(when); o.stop(when + dur + 0.05);
  }
  sfx(c: SfxCue, when: number, from = 0) {
    const d = this.gains[c.track]!;
    const v = c.vol;
    const dur = Math.max(0.1, c.dur - from);
    switch (c.kind) {
      case 'cloth': this.noiseBurst(d, when, dur, v * 0.6, 1800, 0.6); break;
      case 'sip': for (let i = 0; i < 3; i++) this.noiseBurst(d, when + i * dur * 0.3, dur * 0.28, v * 0.5, 2600 + i * 400, 3); break;
      case 'tap': this.tone(d, when, 0.07, v, 900, 420, 'triangle'); break;
      case 'grunt': this.tone(d, when, 0.35, v * 0.5, 140, 90, 'sawtooth'); break;
      case 'squeak': this.tone(d, when, 0.2, v * 0.5, 600, 1500, 'square'); break;
      case 'whoosh': this.noiseBurst(d, when, dur, v, 700, 0.7); break;
      case 'run': case 'steps': for (let t = 0; t < dur; t += c.kind === 'run' ? 0.14 : 0.5) this.tone(d, when + t, 0.08, v * 0.8, 110, 60, 'triangle'); break;
      case 'unlock': this.tone(d, when, 0.1, v, 600, 900, 'sine'); this.tone(d, when + 0.1, 0.12, v, 900, 1200, 'sine'); break;
      case 'confirm': this.tone(d, when, 0.2, v, 880, 880, 'sine'); this.tone(d, when + 0.15, 0.4, v, 1320, 1320, 'sine'); break;
      case 'buzz': this.tone(d, when, dur, v * 0.5, 160, 160, 'sawtooth'); break;
      case 'brake': this.noiseBurst(d, when, dur, v * 0.7, 3200, 8); this.tone(d, when, dur, v * 0.15, 1400, 700, 'sawtooth'); break;
      case 'hiss': this.noiseBurst(d, when, dur, v, 6000, 0.5, 'highpass'); break;
      case 'door': this.noiseBurst(d, when, dur, v * 0.8, 400, 0.6); break;
      case 'paper': this.noiseBurst(d, when, 0.2, v * 0.7, 4200, 1); break;
      case 'scrape': this.noiseBurst(d, when, dur, v * 0.8, 900, 4); break;
      case 'clank': this.tone(d, when, 0.25, v * 0.7, 1300, 1100, 'triangle'); this.tone(d, when, 0.2, v * 0.4, 2100, 1900, 'square'); break;
      case 'thud': this.tone(d, when, 0.3, v, 90, 40, 'sine'); break;
      case 'pop': this.tone(d, when, 0.12, v, 400, 900, 'sine'); break;
      case 'ding': this.tone(d, when, 0.7, v, 1175, 1175, 'sine'); break;
      case 'trainAmb': case 'stationAmb': case 'cabinAmb': {
        const f = c.kind === 'cabinAmb' ? 260 : c.kind === 'trainAmb' ? 180 : 900;
        this.noiseBurst(d, when, dur, v * 0.35, f, 0.5, 'lowpass', true);
        if (c.kind === 'trainAmb') for (let t = 0; t < dur; t += 0.46) this.tone(d, when + t, 0.09, v * 0.28, 95, 60, 'triangle');
        break;
      }
      default: break;
    }
  }
  /** start playback from t0 seconds */
  play(t0: number, dur: number, bpm: number, sfx: SfxCue[], dlg: DialogueCue[], syncedVersion?: VoiceVersion) {
    const c = this.ensure();
    if (c.state === 'suspended') c.resume();
    this.stop();
    const now = c.currentTime + 0.05;
    const at = (t: number) => now + (t - t0);
    const drops = sfx.filter((s) => s.kind === 'drop');
    for (const s of sfx) {
      if (s.kind === 'beat' || s.kind === 'drop') continue;
      if (s.t + s.dur < t0) continue;
      const long = s.track === 'ambience';
      const start = Math.max(s.t, t0);
      this.sfx({ ...s, dur: long ? s.t + s.dur - start : s.dur }, at(start), long ? 0 : 0);
    }
    const bt = sfx.find((s) => s.kind === 'beat');
    if (bt) {
      const step = 60 / bpm;
      for (let t = Math.ceil(Math.max(t0, bt.t) / step) * step; t < Math.min(dur, bt.t + bt.dur); t += step) {
        if (drops.some((d) => t >= d.t && t < d.t + d.dur)) continue;
        const g = this.gains.music!;
        this.tone(g, at(t), 0.18, bt.vol, 120, 42, 'sine');
        this.noiseBurst(g, at(t + step / 2), 0.05, bt.vol * 0.25, 7000, 1, 'highpass');
      }
    }
    if (syncedVersion) {
      for (const track of ['leo', 'uncle', 'bunty'] as const) {
        const buf = this.syncedVoices.get(`${syncedVersion}:${track}`);
        const remaining = buf ? Math.min(buf.duration - t0, dur - t0) : 0;
        if (!buf || remaining <= 0) continue;
        const source = this.n(c.createBufferSource()) as AudioBufferSourceNode;
        source.buffer = buf;
        source.connect(this.gains[track]!);
        source.start(at(t0), t0, remaining);
      }
    }
    for (const d of dlg) {
      if (syncedVersion && this.syncedVoices.has(`${syncedVersion}:${d.track}`)) continue;
      const buf = this.voices.get(d.id);
      if (!buf || d.enabled === false || d.start + buf.duration < t0) continue;
      const s = this.n(c.createBufferSource()) as AudioBufferSourceNode;
      s.buffer = buf; s.connect(this.gains[d.track]!);
      const off = Math.max(0, t0 - d.start);
      s.start(at(Math.max(d.start, t0)), off);
    }
  }
}

/* ------------------------------------------------------------------ real-time video recording + MP4 packaging */
const webmMimeTypes = (includeAudio: boolean) => includeAudio
  ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
  : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

export function nativeMp4MimeType(includeAudio: boolean) {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = includeAudio
    ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4']
    : ['video/mp4;codecs=avc1', 'video/mp4'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

export async function assertMp4ExportSupport(width: number, height: number, includeAudio: boolean, frameRate = 30) {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    throw new Error('This browser does not support canvas video recording');
  }
  const nativeMimeType = nativeMp4MimeType(includeAudio);
  if (nativeMimeType) return { nativeMimeType };

  if (!webmMimeTypes(includeAudio).some((type) => MediaRecorder.isTypeSupported(type))) {
    throw new Error('This browser cannot record a temporary video for MP4 export');
  }
  const videoSupported = await canEncodeVideo('avc', { width, height, frameRate, quality: new Quality('high') });
  if (!videoSupported) {
    throw new Error(`This browser/device cannot encode H.264 MP4 at ${width}×${height}. Choose a smaller export size or use a browser with WebCodecs support.`);
  }
  if (includeAudio) {
    const audioSupported = await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48_000, bitrate: 160_000 });
    if (!audioSupported) throw new Error('This browser/device cannot encode AAC audio for MP4. Turn off sound preview for a silent MP4.');
  }
  return { nativeMimeType: null };
}

export function recordCanvas(canvas: HTMLCanvasElement, fps = 30, bitrate = 16_000_000, audioStream?: MediaStream, preferredMimeType?: string | null) {
  if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
    throw new Error('Canvas video recording is not supported in this browser');
  }
  const stream = canvas.captureStream(fps);
  audioStream?.getAudioTracks().forEach((track) => stream.addTrack(track));
  const mimeType = [preferredMimeType, ...webmMimeTypes(!!audioStream)].find((type) => type && MediaRecorder.isTypeSupported(type));
  if (!mimeType) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error('This browser cannot record MP4 or a temporary WebM for MP4 export');
  }
  let rec: MediaRecorder;
  try {
    rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate, ...(audioStream ? { audioBitsPerSecond: 160_000 } : {}) });
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }
  const actualMimeType = rec.mimeType || mimeType;
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((res, rej) => {
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: actualMimeType });
      stream.getTracks().forEach((track) => track.stop());
      res(blob);
    };
    rec.onerror = () => rej(new Error('The browser failed to record the video'));
  });
  rec.start();
  return { mimeType: actualMimeType, stop: () => { if (rec.state !== 'inactive') rec.stop(); }, done };
}

export async function validateMp4Blob(blob: Blob, expected?: { width: number; height: number; duration: number; frameRate?: number; includeAudio: boolean }) {
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const boxType = String.fromCharCode(...header.subarray(4, 8));
  if (!blob.type.toLowerCase().startsWith('video/mp4') || boxType !== 'ftyp') {
    throw new Error('The encoder output did not pass MP4 format verification; no file was downloaded');
  }

  const input = new Input({ source: new BlobSource(blob), formats: [MP4] });
  try {
    const format = await input.getFormat();
    const [videoTracks, audioTracks] = await Promise.all([input.getVideoTracks(), input.getAudioTracks()]);
    const video = videoTracks[0];
    if (format.mimeType !== 'video/mp4' || !video) throw new Error('The MP4 file has no readable video track');
    let measuredFrameRate = 0;
    let width = 0;
    let height = 0;
    let duration = 0;
    let audioDuration: number | undefined;
    if (expected) {
      const [codedWidth, codedHeight, videoDuration, packetStats] = await Promise.all([
        video.getCodedWidth(),
        video.getCodedHeight(),
        video.computeDuration(),
        video.computePacketStats(),
      ]);
      width = codedWidth;
      height = codedHeight;
      duration = videoDuration;
      measuredFrameRate = Number.isFinite(packetStats.averagePacketRate) ? packetStats.averagePacketRate : 0;
      if (width !== expected.width || height !== expected.height) {
        throw new Error(`MP4 size verification failed (${width}×${height}, expected ${expected.width}×${expected.height}); no file was downloaded`);
      }
      if (expected.frameRate && measuredFrameRate < expected.frameRate * 0.85) {
        const minimumFrameRate = (expected.frameRate * 0.85).toFixed(1);
        throw new Error(`MP4 frame-rate verification failed (${measuredFrameRate.toFixed(1)} fps; expected at least ${minimumFrameRate} fps for the ${expected.frameRate} fps target). No file was downloaded. Try a lower resolution or 30 fps, or use a faster GPU`);
      }
      const durationTolerance = Math.max(0.5, expected.duration * 0.08);
      if (duration < expected.duration - durationTolerance) {
        throw new Error(`MP4 duration verification failed (${duration.toFixed(1)}s, expected about ${expected.duration.toFixed(1)}s); no file was downloaded`);
      }
      if (expected.includeAudio) {
        const audio = audioTracks[0];
        if (!audio) throw new Error('The MP4 file has no audio track although mixer audio was enabled; no file was downloaded');
        audioDuration = await audio.computeDuration();
        if (audioDuration < expected.duration * 0.85) {
          throw new Error(`MP4 audio verification failed (${audioDuration.toFixed(1)}s, expected about ${expected.duration.toFixed(1)}s); no file was downloaded`);
        }
      }
    }
    return { width, height, duration, frameRate: measuredFrameRate, audioDuration };
  } finally {
    input.dispose();
  }
}

export async function transcodeWebmToMp4(webm: Blob, includeAudio: boolean, frameRate = 30, videoBitrate = 16_000_000, onProgress?: (progress: number) => void) {
  const input = new Input({ source: new BlobSource(webm), formats: [WEBM] });
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  try {
    const conversion = await Conversion.init({
      input,
      output,
      tracks: 'primary',
      video: { codec: 'avc', frameRate, quality: new Quality({ bitrate: videoBitrate, bitrateMode: 'variable' }), forceTranscode: true },
      audio: includeAudio ? { codec: 'aac', bitrate: 160_000, forceTranscode: true } : { discard: true },
      showWarnings: false,
    });
    if (!conversion.isValid) {
      const reasons = conversion.discardedTracks.map(({ reason }) => reason).join(', ');
      throw new Error(`Could not prepare the MP4 tracks${reasons ? ` (${reasons})` : ''}`);
    }
    conversion.onProgress = (progress) => onProgress?.(progress);
    await conversion.execute();
    if (!target.buffer) throw new Error('The MP4 encoder returned no data');
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally {
    input.dispose();
  }
}
