import JSZip from 'jszip';
import { DialogueCue, SceneSettings, SfxCue, ShotMarker, Cut } from './stage';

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

export function download(name: string, data: Blob | string, type = 'text/plain') {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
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

/** Zip of the complete editable source + data handoff files */
export async function sourceZip(bundles: Record<string, VersionBundle>) {
  const zip = new JSZip();
  const files = import.meta.glob(['/src/**/*.{ts,tsx,css}', '/index.html', '/package.json', '/vite.config.ts', '/tsconfig.json'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  for (const [path, txt] of Object.entries(files)) zip.file(path.replace(/^\//, ''), txt);
  for (const [k, b] of Object.entries(bundles)) addVersionFiles(zip, `handoff/${k}`, b);
  zip.file('README.md', `# Roblox-style Train/Plane Short — editable source\n\nnpm install && npm run dev\n\n- src/engine: avatar rig, props, environments, choreography (hinglishScene.ts / englishScene.ts)\n- src/data: dialogue, SFX, shot markers and scene settings per version\n- handoff/: subtitles (SRT/VTT), dialogue + SFX timing (CSV/JSON), shot markers\n- Time is deterministic: pose = f(frame / 30). Use the Export tab for stills, PNG sequences and WebM.\n`);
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
  play(t0: number, dur: number, bpm: number, sfx: SfxCue[], dlg: DialogueCue[]) {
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
    for (const d of dlg) {
      const buf = this.voices.get(d.id);
      if (!buf || d.enabled === false || d.start + buf.duration < t0) continue;
      const s = this.n(c.createBufferSource()) as AudioBufferSourceNode;
      s.buffer = buf; s.connect(this.gains[d.track]!);
      const off = Math.max(0, t0 - d.start);
      s.start(at(Math.max(d.start, t0)), off);
    }
  }
}

/* ------------------------------------------------------------------ real-time WebM recording (manual) */
export function recordCanvas(canvas: HTMLCanvasElement, fps = 30, bitrate = 16_000_000) {
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm', videoBitsPerSecond: bitrate });
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((res) => (rec.onstop = () => res(new Blob(chunks, { type: 'video/webm' }))));
  rec.start();
  return { stop: () => rec.stop(), done };
}
