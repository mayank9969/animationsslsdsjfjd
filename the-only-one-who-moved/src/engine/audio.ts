import { AMBIENCE, DIALOGUE, dialogueEnd, FROZEN_WINDOWS, SFX_BASE, type SfxCue, type SfxType, type VoiceLanguage } from "../story/story";

const SFX_MIX_GAIN = 0.2;
const VOICE_MIX_GAIN = 1.15;

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuf(ctx: BaseAudioContext) {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 12345;
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const w = (s / 4294967296) * 2 - 1;
      last = last * 0.4 + w * 0.6; // a touch of low-pass => less harsh
      d[i] = last;
    }
    noiseCache.set(ctx, b);
  }
  return b;
}

function noise(ctx: BaseAudioContext, when: number, dur: number, loop = false) {
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf(ctx);
  n.loop = loop;
  n.start(when, Math.random() * 1.5);
  n.stop(when + dur);
  return n;
}
function env(ctx: BaseAudioContext, dest: AudioNode, when: number, a: number, d: number, peak: number) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(peak, when + a);
  g.gain.exponentialRampToValueAtTime(0.0001, when + a + d);
  g.connect(dest);
  return g;
}
function osc(ctx: BaseAudioContext, type: OscillatorType, f0: number, f1: number, when: number, dur: number) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, when);
  o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), when + dur);
  o.start(when);
  o.stop(when + dur + 0.05);
  return o;
}
function filt(ctx: BaseAudioContext, type: BiquadFilterType, f: number, q = 1) {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

/** Synthesise one cue into `dest` at context time `when`. */
export function renderCue(ctx: BaseAudioContext, dest: AudioNode, cue: SfxCue, when: number) {
  const g0 = ctx.createGain();
  g0.gain.value = cue.gain;
  g0.connect(dest);
  const d = g0;
  const { dur } = cue;
  switch (cue.type) {
    case "click": {
      for (const [dt, f] of [[0, 2600], [0.045, 1900]] as [number, number][]) {
        const e = env(ctx, d, when + dt, 0.001, 0.05, 0.8);
        const o = osc(ctx, "square", f, f * 0.6, when + dt, 0.03);
        const bp = filt(ctx, "bandpass", f, 3);
        o.connect(bp).connect(e);
        const n = noise(ctx, when + dt, 0.04);
        n.connect(filt(ctx, "highpass", 3000)).connect(e);
      }
      break;
    }
    case "freeze": {
      // reversed swoosh that slams shut + sub drop + glassy shimmer
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, when);
      e.gain.exponentialRampToValueAtTime(0.9, when + 0.45);
      e.gain.setValueAtTime(0.0001, when + 0.47);
      e.connect(d);
      const n = noise(ctx, when, 0.5);
      const bp = filt(ctx, "bandpass", 200, 2.5);
      bp.frequency.setValueAtTime(200, when);
      bp.frequency.exponentialRampToValueAtTime(5200, when + 0.45);
      n.connect(bp).connect(e);
      const hit = env(ctx, d, when + 0.46, 0.005, 0.9, 1.0);
      const sub = osc(ctx, "sine", 130, 36, when + 0.46, 0.8);
      sub.connect(hit);
      const sh = env(ctx, d, when + 0.46, 0.01, 1.0, 0.25);
      for (const f of [1320, 1980, 2640]) osc(ctx, "sine", f, f * 0.995, when + 0.46, 1.0).connect(sh);
      break;
    }
    case "resume": {
      const hit = env(ctx, d, when, 0.004, 0.5, 1.0);
      osc(ctx, "sine", 70, 160, when, 0.4).connect(hit);
      const e = env(ctx, d, when + 0.05, 0.02, 0.9, 0.8);
      const n = noise(ctx, when + 0.05, 1.0);
      const bp = filt(ctx, "bandpass", 5200, 2.2);
      bp.frequency.setValueAtTime(5200, when + 0.05);
      bp.frequency.exponentialRampToValueAtTime(240, when + 0.9);
      n.connect(bp).connect(e);
      const sh = env(ctx, d, when + 0.02, 0.01, 0.9, 0.2);
      for (const f of [880, 1320]) osc(ctx, "sine", f * 0.7, f * 1.1, when + 0.02, 0.8).connect(sh);
      break;
    }
    case "step": {
      const e = env(ctx, d, when, 0.004, 0.11, 0.7);
      const o = osc(ctx, "sine", 110 + Math.random() * 30, 55, when, 0.1);
      o.connect(e);
      const e2 = env(ctx, d, when, 0.002, 0.06, 0.5);
      noise(ctx, when, 0.07).connect(filt(ctx, "lowpass", 900)).connect(e2);
      break;
    }
    case "thump": {
      const e = env(ctx, d, when, 0.003, 0.22, 0.9);
      osc(ctx, "sine", 95, 42, when, 0.2).connect(e);
      const e2 = env(ctx, d, when, 0.002, 0.12, 0.6);
      noise(ctx, when, 0.12).connect(filt(ctx, "lowpass", 500)).connect(e2);
      break;
    }
    case "paper": {
      const steps = Math.max(3, Math.floor(dur * 14));
      for (let i = 0; i < steps; i++) {
        const t = when + (i / steps) * dur + Math.random() * 0.03;
        const e = env(ctx, d, t, 0.004, 0.03 + Math.random() * 0.04, 0.25 + Math.random() * 0.4);
        noise(ctx, t, 0.08).connect(filt(ctx, "bandpass", 3500 + Math.random() * 3000, 1.2)).connect(e);
      }
      break;
    }
    case "crinkle": {
      for (let i = 0; i < 9; i++) {
        const t = when + i * 0.04 + Math.random() * 0.02;
        const e = env(ctx, d, t, 0.002, 0.03, 0.4);
        noise(ctx, t, 0.05).connect(filt(ctx, "highpass", 2500)).connect(e);
      }
      break;
    }
    case "marker": {
      // felt-tip squeaks: gliding tone + paper-scratch noise, shaped as 3 strokes
      const strokes = 3;
      for (let i = 0; i < strokes; i++) {
        const t0 = when + (i / strokes) * dur;
        const sd = (dur / strokes) * 0.8;
        const e = ctx.createGain();
        e.gain.setValueAtTime(0.0001, t0);
        e.gain.linearRampToValueAtTime(0.5, t0 + sd * 0.2);
        e.gain.linearRampToValueAtTime(0.35, t0 + sd * 0.8);
        e.gain.linearRampToValueAtTime(0.0001, t0 + sd);
        e.connect(d);
        const o = osc(ctx, "triangle", 1500 + i * 120, 2100 - i * 150, t0, sd);
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 23;
        const lg = ctx.createGain();
        lg.gain.value = 40;
        lfo.connect(lg).connect(o.frequency);
        lfo.start(t0);
        lfo.stop(t0 + sd + 0.05);
        o.connect(filt(ctx, "bandpass", 1800, 4)).connect(e);
        const e2 = env(ctx, d, t0, sd * 0.2, sd * 0.8, 0.35);
        noise(ctx, t0, sd + 0.1).connect(filt(ctx, "bandpass", 4200, 1.5)).connect(e2);
      }
      break;
    }
    case "door": {
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, when);
      e.gain.linearRampToValueAtTime(0.35, when + 0.2);
      e.gain.linearRampToValueAtTime(0.0001, when + 0.9);
      e.connect(d);
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(150, when);
      o.frequency.linearRampToValueAtTime(240, when + 0.8);
      o.start(when);
      o.stop(when + 1);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 17;
      const lg = ctx.createGain();
      lg.gain.value = 25;
      lfo.connect(lg).connect(o.frequency);
      lfo.start(when);
      lfo.stop(when + 1);
      o.connect(filt(ctx, "bandpass", 700, 6)).connect(e);
      const hit = env(ctx, d, when, 0.003, 0.3, 0.8);
      osc(ctx, "sine", 120, 50, when, 0.25).connect(hit);
      const hit2 = env(ctx, d, when + 0.85, 0.003, 0.3, 0.6);
      osc(ctx, "sine", 90, 45, when + 0.85, 0.25).connect(hit2);
      break;
    }
    case "bus": {
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, when);
      e.gain.linearRampToValueAtTime(0.9, when + dur * 0.45);
      e.gain.linearRampToValueAtTime(0.0001, when + dur);
      e.connect(d);
      const o = osc(ctx, "sawtooth", 58, 44, when, dur);
      o.connect(filt(ctx, "lowpass", 260)).connect(e);
      const o2 = osc(ctx, "sawtooth", 29, 22, when, dur);
      o2.connect(filt(ctx, "lowpass", 150)).connect(e);
      noise(ctx, when, dur).connect(filt(ctx, "lowpass", 700)).connect(e);
      const e3 = ctx.createGain();
      e3.gain.setValueAtTime(0.0001, when);
      e3.gain.linearRampToValueAtTime(0.35, when + dur * 0.4);
      e3.gain.linearRampToValueAtTime(0.0001, when + dur);
      e3.connect(d);
      noise(ctx, when, dur).connect(filt(ctx, "bandpass", 2200, 0.7)).connect(e3);
      break;
    }
    case "splat": {
      const e = env(ctx, d, when, 0.002, 0.18, 0.8);
      noise(ctx, when, 0.2).connect(filt(ctx, "bandpass", 1400, 1)).connect(e);
      const e2 = env(ctx, d, when, 0.002, 0.1, 0.5);
      osc(ctx, "sine", 900, 300, when, 0.1).connect(e2);
      break;
    }
    case "drip": {
      const e = env(ctx, d, when, 0.002, 0.12, 0.6);
      osc(ctx, "sine", 1300, 700, when, 0.1).connect(e);
      break;
    }
    case "scrape": {
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, when);
      e.gain.linearRampToValueAtTime(0.5, when + dur * 0.3);
      e.gain.linearRampToValueAtTime(0.0001, when + dur);
      e.connect(d);
      noise(ctx, when, dur + 0.05).connect(filt(ctx, "bandpass", 1500, 1.4)).connect(e);
      break;
    }
    case "sleeve": {
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, when);
      e.gain.linearRampToValueAtTime(0.4, when + dur * 0.4);
      e.gain.linearRampToValueAtTime(0.0001, when + dur);
      e.connect(d);
      noise(ctx, when, dur + 0.05).connect(filt(ctx, "bandpass", 2400, 0.8)).connect(e);
      break;
    }
    case "locker": {
      for (let i = 0; i < 6; i++) {
        const t = when + i * 0.07 + Math.random() * 0.02;
        const e = env(ctx, d, t, 0.002, 0.14, 0.5);
        for (const f of [820, 1330]) osc(ctx, "sine", f * (0.95 + Math.random() * 0.1), f * 0.9, t, 0.12).connect(e);
      }
      break;
    }
    case "heart": {
      const beats = Math.floor(dur * 1.4);
      for (let i = 0; i < beats; i++) {
        for (const [dt, a] of [[0, 0.9], [0.16, 0.6]] as [number, number][]) {
          const t = when + i * 0.72 + dt;
          const e = env(ctx, d, t, 0.01, 0.16, a);
          osc(ctx, "sine", 62, 40, t, 0.15).connect(e);
        }
      }
      break;
    }
    default: {
      // ambience beds
      const e = ctx.createGain();
      e.gain.setValueAtTime(0.0001, when);
      e.gain.linearRampToValueAtTime(1, when + 0.3);
      e.gain.setValueAtTime(1, when + Math.max(dur - 0.3, 0.31));
      e.gain.linearRampToValueAtTime(0.0001, when + dur);
      e.connect(d);
      const lp = filt(ctx, "lowpass", cue.type === "amb_street" ? 700 : cue.type === "amb_lunch" ? 2600 : 1400, 0.5);
      lp.connect(e);
      // freeze ducking handled by caller through `duck`
      const n = noise(ctx, when, dur, true);
      const hp = filt(ctx, "highpass", cue.type === "amb_street" ? 60 : 200);
      n.connect(hp).connect(lp);
      if (cue.type === "amb_lunch" || cue.type === "amb_hall" || cue.type === "amb_corridor") {
        // babble: band-passed noise with slow irregular amplitude
        const bp = filt(ctx, "bandpass", 700, 0.9);
        const bg = ctx.createGain();
        bg.gain.value = 0.6;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 3.1;
        const lg = ctx.createGain();
        lg.gain.value = 0.35;
        lfo.connect(lg).connect(bg.gain);
        lfo.start(when);
        lfo.stop(when + dur);
        noise(ctx, when, dur, true).connect(bp).connect(bg).connect(lp);
      }
      if (cue.type === "amb_street") {
        const o = osc(ctx, "sawtooth", 48, 47, when, dur);
        const og = ctx.createGain();
        og.gain.value = 0.12;
        o.connect(filt(ctx, "lowpass", 180)).connect(og).connect(lp);
      }
      break;
    }
  }
}

function inFrozen(t: number) {
  return FROZEN_WINDOWS.some(([a, b]) => t >= a && t < b);
}

/** Ambience beds are split at freeze boundaries and ducked inside freezes. */
export function ambienceCues(): SfxCue[] {
  const out: SfxCue[] = [];
  for (const a of AMBIENCE) {
    const cuts = new Set<number>([a.t0, a.t1]);
    for (const [s, e] of FROZEN_WINDOWS) {
      if (s > a.t0 && s < a.t1) cuts.add(s);
      if (e > a.t0 && e < a.t1) cuts.add(e);
    }
    const ts = [...cuts].sort((x, y) => x - y);
    for (let i = 0; i < ts.length - 1; i++) {
      const mid = (ts[i] + ts[i + 1]) / 2;
      out.push({ t: ts[i], dur: ts[i + 1] - ts[i], type: a.type, gain: a.gain * (inFrozen(mid) ? 0.08 : 1) * 0.55, note: "Ambience" + (inFrozen(mid) ? " (frozen hush)" : "") });
    }
  }
  return out;
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  limiter!: DynamicsCompressorNode;
  sfxBus!: GainNode;
  voiceBus!: GainNode;
  rec!: MediaStreamAudioDestinationNode;
  cues: SfxCue[] = [];
  sfxOn = true;
  voiceOn = true;
  sfxGain = SFX_MIX_GAIN;
  voiceGain = VOICE_MIX_GAIN;
  lang: VoiceLanguage = "english";
  voiceBuffers = new Map<string, AudioBuffer>();
  private voiceLoads: Partial<Record<VoiceLanguage, Promise<void>>> = {};
  private voiceNodes: AudioBufferSourceNode[] = [];
  private live: GainNode | null = null;
  private timelineAnchor: { audioTime: number; mediaTime: number } | null = null;

  /** Current animation time derived from the same clock that schedules audio. */
  getTimelineTime(): number | null {
    if (!this.ctx || !this.timelineAnchor) return null;
    return this.timelineAnchor.mediaTime + Math.max(0, this.ctx.currentTime - this.timelineAnchor.audioTime);
  }

  setCues(c: SfxCue[]) {
    this.cues = [...c].sort((a, b) => a.t - b.t);
  }

  async preloadVoices(lang: VoiceLanguage): Promise<void> {
    this.ensure();
    if (this.ctx!.state === "suspended") await this.ctx!.resume();
    const pending = this.voiceLoads[lang];
    if (pending) return pending;
    const cues = DIALOGUE.filter((cue) => cue.kind !== "MOUTHED");
    if (cues.every((cue) => this.voiceBuffers.has(`${lang}:${cue.id}`))) return;
    const ctx = this.ctx!;
    const load = Promise.all(cues.map(async (cue) => {
      const key = `${lang}:${cue.id}`;
      if (this.voiceBuffers.has(key)) return;
      const file = `${lang}_${cue.id.toLowerCase()}_${cue.speaker.toLowerCase()}.wav`;
      const url = new URL(`voices/${lang}/${file}`, document.baseURI).toString();
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Voice audio request failed (${response.status}) for ${file}`);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      this.voiceBuffers.set(key, buffer);
    })).then(() => undefined);
    this.voiceLoads[lang] = load;
    load.catch(() => { if (this.voiceLoads[lang] === load) delete this.voiceLoads[lang]; });
    return load;
  }

  private ensure() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.08;
    this.master.connect(this.limiter);
    this.limiter.connect(this.ctx.destination);
    this.rec = this.ctx.createMediaStreamDestination();
    this.limiter.connect(this.rec);
    this.voiceBus = this.ctx.createGain();
    this.voiceBus.gain.value = this.voiceOn ? this.voiceGain : 0;
    this.voiceBus.connect(this.master);
  }

  async playFrom(t: number, lang: VoiceLanguage = this.lang) {
    this.ensure();
    const ctx = this.ctx!;
    this.lang = lang;
    if (ctx.state === "suspended") await ctx.resume();
    if (this.voiceOn) await this.preloadVoices(lang);
    this.stop();
    const bus = ctx.createGain();
    bus.gain.value = this.sfxOn ? this.sfxGain : 0;
    bus.connect(this.master);
    this.live = bus;
    const now = ctx.currentTime + 0.05;
    this.timelineAnchor = { audioTime: now, mediaTime: t };
    for (const c of this.cues) {
      const end = c.t + c.dur;
      if (end < t) continue;
      if (c.t >= t) renderCue(ctx, bus, c, now + (c.t - t));
      else if (c.type.startsWith("amb_") || c.dur > 1.5) {
        // already running: start now with the remaining time
        renderCue(ctx, bus, { ...c, dur: end - t }, now);
      }
    }
    if (this.voiceOn) {
      for (const cue of DIALOGUE) {
        if (cue.kind === "MOUTHED") continue;
        const buffer = this.voiceBuffers.get(`${lang}:${cue.id}`);
        if (!buffer) continue;
        const startAt = Math.max(t, cue.t0);
        const endAt = dialogueEnd(cue, lang);
        const offset = startAt - cue.t0;
        const duration = Math.min(buffer.duration - offset, endAt - startAt);
        if (duration <= 0) continue;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.voiceBus);
        source.start(now + (startAt - t), offset, duration);
        this.voiceNodes.push(source);
      }
    }
  }

  async renderDialogueWav(lang: VoiceLanguage, duration = 75): Promise<Blob> {
    await this.preloadVoices(lang);
    const sampleRate = 48000;
    const frameCount = Math.floor(sampleRate * duration);
    const offline = new OfflineAudioContext(1, frameCount, sampleRate);
    const level = offline.createGain();
    level.gain.value = this.voiceGain * 0.9;
    const limiter = offline.createDynamicsCompressor();
    limiter.threshold.value = -1;
    limiter.knee.value = 1;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.08;
    level.connect(limiter).connect(offline.destination);

    for (const cue of DIALOGUE) {
      if (cue.kind === "MOUTHED") continue;
      const buffer = this.voiceBuffers.get(`${lang}:${cue.id}`);
      if (!buffer) continue;
      const clipDuration = Math.min(buffer.duration, dialogueEnd(cue, lang) - cue.t0);
      if (clipDuration <= 0 || cue.t0 >= duration) continue;
      const source = offline.createBufferSource();
      source.buffer = buffer;
      source.connect(level);
      source.start(cue.t0, 0, Math.min(clipDuration, duration - cue.t0));
    }

    const rendered = await offline.startRendering();
    const samples = rendered.getChannelData(0);
    const out = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const writeText = (offset: number, value: string) => [...value].forEach((char, index) => out.setUint8(offset + index, char.charCodeAt(0)));
    writeText(0, "RIFF");
    out.setUint32(4, 36 + samples.length * 2, true);
    writeText(8, "WAVEfmt ");
    out.setUint32(16, 16, true);
    out.setUint16(20, 1, true);
    out.setUint16(22, 1, true);
    out.setUint32(24, sampleRate, true);
    out.setUint32(28, sampleRate * 2, true);
    out.setUint16(32, 2, true);
    out.setUint16(34, 16, true);
    writeText(36, "data");
    out.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) {
      const sample = Math.max(-1, Math.min(1, samples[i]));
      out.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }
    return new Blob([out], { type: "audio/wav" });
  }

  stop() {
    this.timelineAnchor = null;
    if (this.live && this.ctx) {
      const l = this.live;
      l.gain.cancelScheduledValues(0);
      l.gain.setValueAtTime(l.gain.value, this.ctx.currentTime);
      l.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.03);
      setTimeout(() => l.disconnect(), 80);
      this.live = null;
    }
    for (const source of this.voiceNodes) {
      try { source.stop(); } catch { /* already ended */ }
    }
    this.voiceNodes = [];
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    if (this.live && this.ctx) this.live.gain.setTargetAtTime(on ? this.sfxGain : 0, this.ctx.currentTime, 0.02);
  }

  setVoice(on: boolean) {
    this.voiceOn = on;
    if (this.ctx) this.voiceBus.gain.setTargetAtTime(on ? this.voiceGain : 0, this.ctx.currentTime, 0.02);
  }

  setSfxGain(gain: number) {
    this.sfxGain = Math.max(0, Math.min(1, gain));
    if (this.live && this.ctx) this.live.gain.setTargetAtTime(this.sfxOn ? this.sfxGain : 0, this.ctx.currentTime, 0.03);
  }

  setVoiceGain(gain: number) {
    this.voiceGain = Math.max(0, Math.min(1.5, gain));
    if (this.ctx) this.voiceBus.gain.setTargetAtTime(this.voiceOn ? this.voiceGain : 0, this.ctx.currentTime, 0.03);
  }
}

export async function renderSfxWav(cues: SfxCue[], duration = 75, mixGain = SFX_MIX_GAIN): Promise<Blob> {
  const sr = 44100;
  const ctx = new OfflineAudioContext(2, sr * duration, sr);
  const master = ctx.createGain();
  master.gain.value = 0.9 * Math.max(0, Math.min(1, mixGain));
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.08;
  master.connect(limiter).connect(ctx.destination);
  for (const c of cues) renderCue(ctx, master, c, c.t);
  const buf = await ctx.startRendering();
  // encode 16-bit PCM wav
  const ch = buf.numberOfChannels;
  const len = buf.length;
  const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  out.setUint32(4, 36 + len * ch * 2, true);
  w(8, "WAVEfmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, sr, true);
  out.setUint32(28, sr * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  w(36, "data");
  out.setUint32(40, len * ch * 2, true);
  const chans = [...Array(ch).keys()].map((i) => buf.getChannelData(i));
  let o = 44;
  for (let i = 0; i < len; i++)
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i]));
      out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  return new Blob([out], { type: "audio/wav" });
}

export const SFX_ALL_BASE: SfxType[] = SFX_BASE.map((c) => c.type);
