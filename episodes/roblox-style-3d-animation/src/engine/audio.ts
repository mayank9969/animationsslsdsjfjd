import {
  FPS, TOTAL_FRAMES, getRetimedCues, getRetimedSfx, getRetimedSilence, outputFrameAtSourceFrame,
  type Lang, type RetimedCue, type SfxCue,
} from "../data/timeline";
import { voiceAssetUrl } from "../data/voiceAssets";

/* ------------------------------------------------------------------ *
 *  One frame-synced dialogue master per language + synthesized phonk bed
 *  and the animation's existing motivated SFX. Dialogue stays at native speed.
 * ------------------------------------------------------------------ */

const BPM = 140;
const STEP = 60 / BPM / 4;
const DIALOGUE_MASTERS: Record<Lang, string> = {
  hi: "voice/masters/dialogue_hi.wav",
  en: "voice/masters/dialogue_en.wav",
};

export class AudioEngine {
  ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private generation = 0;
  private voiceSources: AudioBufferSourceNode[] = [];
  private buffers = new Map<string, Promise<AudioBuffer>>();

  private ensure() {
    if (!this.ctx || this.ctx.state === "closed") {
      this.ctx = new AudioContext();
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    }
    return this.ctx;
  }

  private isRunning(ctx: AudioContext) {
    return ctx.state === "running";
  }

  /** Call from a user's click/key gesture to satisfy autoplay policies and wake cold outputs. */
  async unlock(): Promise<boolean> {
    try {
      const ctx = this.ensure();
      const resume = this.isRunning(ctx) ? null : ctx.resume();

      // Some embedded/mobile outputs resume the context but drop the first
      // scheduled sound until a source has touched the destination. Start this
      // silent sample in the same gesture, before awaiting resume.
      const prime = ctx.createBufferSource();
      prime.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      prime.connect(ctx.destination);
      prime.start(ctx.currentTime);

      if (resume) await resume;
      return this.isRunning(ctx);
    } catch (error) {
      console.warn("AudioContext could not be resumed", error);
      return false;
    }
  }

  private loadVoice(projectPath: string): Promise<AudioBuffer> {
    const url = voiceAssetUrl(projectPath);
    if (!url) return Promise.reject(new Error(`No bundled WAV for ${projectPath}`));
    const cached = this.buffers.get(url);
    if (cached) return cached;
    const promise = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`WAV request failed (${response.status}): ${projectPath}`);
        return response.arrayBuffer();
      })
      .then((data) => this.ensure().decodeAudioData(data));
    this.buffers.set(url, promise);
    void promise.catch(() => this.buffers.delete(url));
    return promise;
  }

  /** Load the pre-mixed language track so playback uses one source from frame zero. */
  async preloadTrack(lang: Lang): Promise<boolean> {
    const path = DIALOGUE_MASTERS[lang];
    try {
      await this.loadVoice(path);
      return true;
    } catch (error) {
      console.warn("Dialogue master preload failed", path, error);
      return false;
    }
  }

  /** Render the complete language mix off-line for video export. */
  async renderMix(lang: Lang, opts: { music: boolean; sfx: boolean; dialogue: boolean }): Promise<AudioBuffer> {
    const voice = opts.dialogue ? await this.loadVoice(DIALOGUE_MASTERS[lang]) : null;
    const sampleRate = 48_000;
    const frames = Math.ceil((TOTAL_FRAMES / FPS) * sampleRate);
    const context = new OfflineAudioContext(2, frames, sampleRate);
    const noise = context.createBuffer(1, sampleRate * 2, sampleRate);
    const noiseData = noise.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

    const bus = context.createGain();
    bus.gain.value = 0.9;
    bus.connect(context.destination);
    const cues = getRetimedCues(lang);
    const silence = getRetimedSilence(lang);
    const at = (frame: number) => frame / FPS;

    if (opts.music) this.music(bus, 0, at, opts.dialogue ? cues : [], silence, lang, context, noise);
    if (opts.sfx) {
      for (const event of getRetimedSfx(lang)) this.sfx(bus, event, at(event.frame), context, noise);
    }
    if (voice) {
      const source = context.createBufferSource();
      source.buffer = voice;
      source.connect(bus);
      source.start(0);
    }

    return context.startRendering();
  }

  stop() {
    this.generation++;
    for (const source of this.voiceSources) {
      try { source.stop(); } catch { /* already ended */ }
    }
    this.voiceSources = [];
    if (this.bus) {
      try {
        this.bus.gain.cancelScheduledValues(0);
        this.bus.gain.value = 0;
        this.bus.disconnect();
      } catch { /* ignore */ }
      this.bus = null;
    }
  }

  async play(fromFrame: number, opts: { music: boolean; sfx: boolean; dialogue: boolean; lang: Lang }) {
    this.stop();
    const generation = this.generation;
    if (!(await this.unlock())) return;
    const ctx = this.ensure();
    if (generation !== this.generation) return;

    const cues = getRetimedCues(opts.lang);
    const sfxEvents = getRetimedSfx(opts.lang);
    const silence = getRetimedSilence(opts.lang);
    const bus = ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(ctx.destination);
    this.bus = bus;
    const t0 = ctx.currentTime + 0.06;
    const at = (frame: number) => t0 + (frame - fromFrame) / FPS;
    if (opts.music) this.music(bus, fromFrame, at, opts.dialogue ? cues : [], silence, opts.lang);
    if (opts.sfx) {
      for (const event of sfxEvents) {
        if (event.frame + (event.dur ?? 10) < fromFrame) continue;
        const t = at(event.frame);
        if (t < ctx.currentTime) continue;
        this.sfx(bus, event, t);
      }
    }

    if (opts.dialogue) {
      const path = DIALOGUE_MASTERS[opts.lang];
      void this.loadVoice(path).then((buffer) => {
        if (generation === this.generation) this.scheduleDialogue(bus, buffer, fromFrame, t0);
      }).catch((error: unknown) => {
        console.warn("Dialogue master playback failed", path, error);
      });
    }
  }

  private scheduleDialogue(bus: GainNode, buffer: AudioBuffer, fromFrame: number, t0: number) {
    const ctx = this.ctx!;
    const offset = Math.max(0, fromFrame / FPS);
    if (offset >= buffer.duration) return;

    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 1;
    gain.gain.value = 1;
    source.connect(gain).connect(bus);
    this.voiceSources.push(source);
    source.onended = () => {
      this.voiceSources = this.voiceSources.filter((active) => active !== source);
    };
    // The master is silent only where the approved schedule is silent; starting
    // one continuous source prevents early per-cue sources from being dropped.
    source.start(t0, offset);
  }

  /* ----------------------------- music ------------------------------ */
  private level(frame: number, cues: RetimedCue[], silence: { start: number; end: number }, lang: Lang) {
    if (frame >= silence.start && frame < silence.end) return 0;
    for (const cue of cues) {
      if (frame >= cue.audioStartFrame && frame < cue.audioEndFrame) return 0.1;
    }
    const sourceDucks: [number, number, number][] = [[1200, 1268, 0.14], [1366, 1392, 0.14], [1500, 1580, 0.18]];
    for (const [sourceStart, sourceEnd, level] of sourceDucks) {
      const start = outputFrameAtSourceFrame(sourceStart, lang);
      const end = outputFrameAtSourceFrame(sourceEnd, lang);
      if (frame >= start && frame < end) return level;
    }
    return 0.42;
  }

  private music(
    bus: GainNode,
    fromFrame: number,
    at: (f: number) => number,
    cues: RetimedCue[],
    silence: { start: number; end: number },
    lang: Lang,
    ctx: BaseAudioContext = this.ctx!,
    noise: AudioBuffer = this.noise!,
  ) {
    const mg = ctx.createGain();
    mg.gain.value = 0;
    mg.connect(bus);
    for (let f = fromFrame; f < TOTAL_FRAMES; f += 2) {
      const lv = this.level(f, cues, silence, lang);
      if (lv === 0) mg.gain.setValueAtTime(0, at(f));
      else mg.gain.setTargetAtTime(lv, at(f), 0.04);
    }
    // Schedule the rhythm bed in output time, skipping the dialogue/music drop.
    const startSec = fromFrame / FPS;
    const first = Math.floor(startSec / STEP);
    const lastSec = TOTAL_FRAMES / FPS;
    const bass = [43.65, 43.65, 38.89, 41.2];
    for (let s = first; s * STEP < lastSec; s++) {
      const sec = s * STEP;
      const frame = sec * FPS;
      if (frame >= silence.start && frame < silence.end) continue;
      const t = at(frame);
      if (t < ctx.currentTime) continue;
      const st = s % 16;
      const bar = Math.floor(s / 16) % 4;
      if ([0, 6, 10].includes(st)) this.kick(mg, t, ctx);
      if ([4, 12].includes(st)) this.clap(mg, t, ctx, noise);
      if (st % 2 === 0) this.hat(mg, t, st % 4 === 2 ? 0.1 : 0.05, ctx, noise);
      if ([0, 10].includes(st)) this.bass(mg, t, bass[bar], STEP * (st === 0 ? 9 : 5), ctx);
      if ([0, 3, 6, 8, 11, 14].includes(st)) this.cowbell(mg, t, [587, 698, 587, 523, 698, 784][[0, 3, 6, 8, 11, 14].indexOf(st)], ctx);
    }
  }

  private env(g: GainNode, t: number, peak: number, a: number, d: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  private osc(dst: AudioNode, type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, a = 0.004, ctx: BaseAudioContext = this.ctx!) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    this.env(g, t, peak, a, dur);
    o.connect(g).connect(dst);
    o.start(t);
    o.stop(t + dur + a + 0.05);
  }
  private nz(dst: AudioNode, t: number, dur: number, peak: number, type: BiquadFilterType, freq: number, q = 1, a = 0.003, ctx: BaseAudioContext = this.ctx!, noise: AudioBuffer = this.noise!) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, peak, a, dur);
    s.connect(f).connect(g).connect(dst);
    s.start(t, Math.random());
    s.stop(t + dur + a + 0.05);
  }
  private kick(d: AudioNode, t: number, ctx: BaseAudioContext = this.ctx!) { this.osc(d, "sine", 150, 42, t, 0.22, 0.9, 0.004, ctx); }
  private bass(d: AudioNode, t: number, f: number, dur: number, ctx: BaseAudioContext = this.ctx!) { this.osc(d, "sine", f * 2, f, t, dur, 0.8, 0.01, ctx); this.osc(d, "triangle", f * 2, f, t, dur * 0.6, 0.15, 0.01, ctx); }
  private clap(d: AudioNode, t: number, ctx: BaseAudioContext = this.ctx!, noise: AudioBuffer = this.noise!) { this.nz(d, t, 0.12, 0.5, "bandpass", 1800, 0.8, 0.003, ctx, noise); this.nz(d, t + 0.012, 0.1, 0.35, "bandpass", 2400, 0.8, 0.003, ctx, noise); }
  private hat(d: AudioNode, t: number, dur: number, ctx: BaseAudioContext = this.ctx!, noise: AudioBuffer = this.noise!) { this.nz(d, t, dur, 0.22, "highpass", 7500, 0.7, 0.001, ctx, noise); }
  private cowbell(d: AudioNode, t: number, f: number, ctx: BaseAudioContext = this.ctx!) { this.osc(d, "square", f, f, t, 0.12, 0.12, 0.002, ctx); this.osc(d, "square", f * 1.5, f * 1.5, t, 0.1, 0.08, 0.002, ctx); }

  /* ------------------------------ sfx -------------------------------- */
  private sfx(bus: GainNode, s: SfxCue, t: number, ctx: BaseAudioContext = this.ctx!, noise: AudioBuffer = this.noise!) {
    const dur = (s.dur ?? 20) / FPS;
    const g = ctx.createGain();
    g.gain.value = 1.0;
    g.connect(bus);
    switch (s.kind) {
      case "rustle": {
        const n = Math.max(6, Math.round(dur * 26));
        for (let i = 0; i < n; i++) this.nz(g, t + (i / n) * dur + Math.random() * 0.02, 0.03 + Math.random() * 0.04, 0.16 + Math.random() * 0.14, "bandpass", 2500 + Math.random() * 4500, 0.9, 0.001, ctx, noise);
        break;
      }
      case "spray":
        this.nz(g, t, dur, 0.5, "highpass", 3800, 0.6, 0.05, ctx, noise);
        this.nz(g, t + 0.05, dur * 0.9, 0.2, "bandpass", 7000, 0.7, 0.05, ctx, noise);
        break;
      case "clatter": {
        const hits: [number, number, number][] = [[0, 1500, 0.7], [0.13, 1100, 0.5], [0.24, 1900, 0.4], [0.33, 1300, 0.3], [0.41, 2300, 0.2], [0.47, 1700, 0.12]];
        for (const [dt, f, p] of hits) {
          this.osc(g, "triangle", f, f * 0.8, t + dt, 0.18, p * 0.5, 0.004, ctx);
          this.osc(g, "square", f * 2.1, f * 1.9, t + dt, 0.07, p * 0.12, 0.004, ctx);
          this.nz(g, t + dt, 0.05, p * 0.3, "highpass", 3000, 0.7, 0.001, ctx, noise);
        }
        this.osc(g, "sine", 160, 60, t, 0.14, 0.6, 0.004, ctx);
        break;
      }
      case "fridge":
        this.osc(g, "sine", 120, 50, t, 0.18, 0.7, 0.004, ctx);
        this.nz(g, t + 0.01, 0.25, 0.5, "bandpass", 500, 0.8, 0.01, ctx, noise);
        this.nz(g, t + 0.05, 0.35, 0.18, "lowpass", 600, 0.5, 0.05, ctx, noise);
        break;
      case "sip": {
        const n = 7;
        for (let i = 0; i < n; i++) {
          const tt = t + (i / n) * dur;
          const f = 900 + (i / n) * 1500;
          this.nz(g, tt, (dur / n) * 0.9, 0.4, "bandpass", f, 4, 0.02, ctx, noise);
        }
        this.osc(g, "sine", 300, 180, t + dur * 0.85, 0.1, 0.25, 0.004, ctx);
        break;
      }
      case "doorbell":
        for (const [dt, f] of [[0, 659], [0.42, 523]] as const) {
          this.osc(g, "sine", f, f, t + dt, 0.9, 0.5, 0.004, ctx);
          this.osc(g, "sine", f * 2.76, f * 2.76, t + dt, 0.5, 0.15, 0.004, ctx);
          this.osc(g, "sine", f * 5.4, f * 5.4, t + dt, 0.25, 0.06, 0.004, ctx);
        }
        break;
      case "lock":
        for (const dt of [0, 0.17]) {
          this.nz(g, t + dt, 0.03, 0.7, "highpass", 2500, 0.8, 0.001, ctx, noise);
          this.osc(g, "sine", 220, 110, t + dt, 0.05, 0.5, 0.004, ctx);
        }
        break;
      case "door": {
        const o = ctx.createOscillator();
        const f = ctx.createBiquadFilter();
        const lg = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(110, t);
        o.frequency.linearRampToValueAtTime(190, t + dur * 0.8);
        f.type = "bandpass";
        f.frequency.value = 900;
        f.Q.value = 6;
        this.env(lg, t, 0.18, 0.05, dur * 0.8);
        o.connect(f).connect(lg).connect(g);
        o.start(t);
        o.stop(t + dur + 0.1);
        this.osc(g, "sine", 90, 45, t + dur * 0.85, 0.18, 0.7, 0.004, ctx);
        break;
      }
    }
  }
}
