/**
 * Browser playback of the same mix that tools/mix_audio.py renders for export:
 * voices (cue manifest start times), Foley (data/sfx.json), ambience, quiet music bed.
 * start(lang, t) can begin at any time, so scrubbing / shot jumping stays in sync.
 */
import { LANGUAGES } from "../data/languages";
import type { Lang } from "../config";
import sfx from "../data/sfx.json";

const urls = import.meta.glob("/assets/**/*.mp3", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const PANS = { leo: -0.35, kabir: 0.05, riya: 0.4 } as const;

export class AudioEngine {
  ctx?: AudioContext; private buffers = new Map<string, AudioBuffer>(); private nodes: AudioScheduledSourceNode[] = [];
  private master?: GainNode; private recordingDestination?: MediaStreamAudioDestinationNode;
  muted = false; ready = false;

  private async buf(path: string) {
    if (this.buffers.has(path)) return this.buffers.get(path)!;
    const url = urls["/assets/" + path]; if (!url) throw new Error("missing audio " + path);
    const ab = await (await fetch(url)).arrayBuffer(); const b = await this.ctx!.decodeAudioData(ab); this.buffers.set(path, b); return b;
  }
  /** Must be called from a user gesture the first time. */
  async enable() {
    if (!this.ctx) { this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); }
    await this.ctx.resume();
    const need = ["music/ambience.mp3", "music/bed.mp3", ...new Set(sfx.events.map((e) => `sfx/${e.id}.mp3`)),
      ...(["hinglish", "english"] as Lang[]).flatMap((l) => LANGUAGES[l].cues.map((c) => "voice/" + c.file))];
    await Promise.all(need.map((p) => this.buf(p))); this.ready = true;
  }
  setMuted(m: boolean) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 1; }
  stop() { this.nodes.forEach((n) => { try { n.stop(); } catch { /* already ended */ } }); this.nodes = []; }

  /** Route the mix to a MediaStream for an in-browser video download, without playing it through speakers. */
  connectRecordingOutput(): MediaStream {
    if (!this.ctx || !this.master) throw new Error("Enable audio before recording.");
    if (this.recordingDestination) throw new Error("A video recording is already active.");
    this.recordingDestination = this.ctx.createMediaStreamDestination();
    this.master.disconnect();
    this.master.connect(this.recordingDestination);
    return this.recordingDestination.stream;
  }

  restorePlaybackOutput() {
    if (!this.ctx || !this.master || !this.recordingDestination) return;
    this.master.disconnect();
    this.master.connect(this.ctx.destination);
    this.recordingDestination.stream.getTracks().forEach((track) => track.stop());
    this.recordingDestination = undefined;
  }

  start(lang: Lang, t0: number): number {
    this.stop(); if (!this.ctx || !this.ready) return 0;
    const ctx = this.ctx;
    // Give Web Audio a stable scheduling lead, then hold picture for the device's output latency.
    // Player uses the returned delay as the video-clock start so picture and audible output share an anchor.
    const scheduleLead = 0.08;
    const outputLatency = Math.max(0, (ctx as AudioContext & { outputLatency?: number }).outputLatency ?? ctx.baseLatency);
    const now = ctx.currentTime + scheduleLead;
    const play = (path: string, at: number, gain: number, pan: number) => {
      const b = this.buffers.get(path); if (!b) return;
      const end = at + b.duration; if (end <= t0) return;
      const src = ctx.createBufferSource(); src.buffer = b; const g = ctx.createGain(); g.gain.value = gain;
      const p = ctx.createStereoPanner(); p.pan.value = pan; src.connect(g).connect(p).connect(this.master!);
      const off = Math.max(0, t0 - at); src.start(now + Math.max(0, at - t0), off); this.nodes.push(src);
    };
    const m = sfx.mix;
    play("music/ambience.mp3", 0, m.ambience, 0); play("music/bed.mp3", 0, m.music, 0);
    sfx.events.forEach((e) => play(`sfx/${e.id}.mp3`, e.t, e.gain * m.sfx, e.pan));
    LANGUAGES[lang].cues.forEach((c) => play("voice/" + c.file, c.start, m.voice, PANS[c.speaker]));
    return scheduleLead + outputLatency;
  }
}
