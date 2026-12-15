import { CUES, FPS, SFX, SILENCE, TOTAL_FRAMES, type SfxCue } from "../data/timeline";

/* ------------------------------------------------------------------ *
 *  Placeholder sound: synthesized phonk rhythm bed + the eight motivated
 *  SFX. No voice-over is generated — dialogue audio is meant to be
 *  dropped in later against the same cue windows.
 * ------------------------------------------------------------------ */

const BPM = 140;
const STEP = 60 / BPM / 4;

export class AudioEngine {
  ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
    }
    return this.ctx;
  }

  stop() {
    if (this.bus) {
      try {
        this.bus.gain.cancelScheduledValues(0);
        this.bus.gain.value = 0;
        this.bus.disconnect();
      } catch { /* ignore */ }
      this.bus = null;
    }
  }

  async play(fromFrame: number, opts: { music: boolean; sfx: boolean }) {
    const ctx = this.ensure();
    if (ctx.state === "suspended") await ctx.resume();
    this.stop();
    const bus = ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(ctx.destination);
    this.bus = bus;
    const t0 = ctx.currentTime + 0.06;
    const at = (frame: number) => t0 + (frame - fromFrame) / FPS;
    if (opts.music) this.music(bus, fromFrame, at);
    if (opts.sfx) {
      for (const s of SFX) {
        if (s.frame + (s.dur ?? 10) < fromFrame) continue;
        const t = at(s.frame);
        if (t < ctx.currentTime) continue;
        this.sfx(bus, s, t);
      }
    }
  }

  /* ----------------------------- music ------------------------------ */
  private level(frame: number) {
    if (frame >= SILENCE.start - 2 && frame < SILENCE.end) return 0;
    for (const c of CUES) if (frame >= c.start - 3 && frame <= c.end + 4) return 0.1;
    if ((frame >= 1200 && frame < 1268) || (frame >= 1366 && frame < 1392)) return 0.14;
    if (frame >= 1500 && frame < 1580) return 0.18;
    return 0.42;
  }

  private music(bus: GainNode, fromFrame: number, at: (f: number) => number) {
    const ctx = this.ctx!;
    const mg = ctx.createGain();
    mg.gain.value = 0;
    mg.connect(bus);
    for (let f = fromFrame; f < TOTAL_FRAMES; f += 2) {
      const lv = this.level(f);
      if (lv === 0) mg.gain.setValueAtTime(0, at(f));
      else mg.gain.setTargetAtTime(lv, at(f), 0.04);
    }
    // schedule the rhythm bed (skipping the silent window entirely)
    const startSec = fromFrame / FPS;
    const first = Math.floor(startSec / STEP);
    const lastSec = TOTAL_FRAMES / FPS;
    const bass = [43.65, 43.65, 38.89, 41.2];
    for (let s = first; s * STEP < lastSec; s++) {
      const sec = s * STEP;
      const frame = sec * FPS;
      if (frame >= SILENCE.start - 2 && frame < SILENCE.end) continue;
      const t = at(frame);
      if (t < ctx.currentTime) continue;
      const st = s % 16;
      const bar = Math.floor(s / 16) % 4;
      if ([0, 6, 10].includes(st)) this.kick(mg, t);
      if ([4, 12].includes(st)) this.clap(mg, t);
      if (st % 2 === 0) this.hat(mg, t, st % 4 === 2 ? 0.1 : 0.05);
      if ([0, 10].includes(st)) this.bass(mg, t, bass[bar], STEP * (st === 0 ? 9 : 5));
      if ([0, 3, 6, 8, 11, 14].includes(st)) this.cowbell(mg, t, [587, 698, 587, 523, 698, 784][[0, 3, 6, 8, 11, 14].indexOf(st)]);
    }
  }

  private env(g: GainNode, t: number, peak: number, a: number, d: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  private osc(dst: AudioNode, type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, a = 0.004) {
    const ctx = this.ctx!;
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
  private nz(dst: AudioNode, t: number, dur: number, peak: number, type: BiquadFilterType, freq: number, q = 1, a = 0.003) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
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
  private kick(d: AudioNode, t: number) { this.osc(d, "sine", 150, 42, t, 0.22, 0.9); }
  private bass(d: AudioNode, t: number, f: number, dur: number) { this.osc(d, "sine", f * 2, f, t, dur, 0.8, 0.01); this.osc(d, "triangle", f * 2, f, t, dur * 0.6, 0.15, 0.01); }
  private clap(d: AudioNode, t: number) { this.nz(d, t, 0.12, 0.5, "bandpass", 1800, 0.8); this.nz(d, t + 0.012, 0.1, 0.35, "bandpass", 2400, 0.8); }
  private hat(d: AudioNode, t: number, dur: number) { this.nz(d, t, dur, 0.22, "highpass", 7500, 0.7, 0.001); }
  private cowbell(d: AudioNode, t: number, f: number) { this.osc(d, "square", f, f, t, 0.12, 0.12, 0.002); this.osc(d, "square", f * 1.5, f * 1.5, t, 0.1, 0.08, 0.002); }

  /* ------------------------------ sfx -------------------------------- */
  private sfx(bus: GainNode, s: SfxCue, t: number) {
    const dur = (s.dur ?? 20) / FPS;
    const g = this.ctx!.createGain();
    g.gain.value = 1.0;
    g.connect(bus);
    switch (s.kind) {
      case "rustle": {
        const n = Math.max(6, Math.round(dur * 26));
        for (let i = 0; i < n; i++) this.nz(g, t + (i / n) * dur + Math.random() * 0.02, 0.03 + Math.random() * 0.04, 0.16 + Math.random() * 0.14, "bandpass", 2500 + Math.random() * 4500, 0.9, 0.001);
        break;
      }
      case "spray":
        this.nz(g, t, dur, 0.5, "highpass", 3800, 0.6, 0.05);
        this.nz(g, t + 0.05, dur * 0.9, 0.2, "bandpass", 7000, 0.7, 0.05);
        break;
      case "clatter": {
        const hits: [number, number, number][] = [[0, 1500, 0.7], [0.13, 1100, 0.5], [0.24, 1900, 0.4], [0.33, 1300, 0.3], [0.41, 2300, 0.2], [0.47, 1700, 0.12]];
        for (const [dt, f, p] of hits) {
          this.osc(g, "triangle", f, f * 0.8, t + dt, 0.18, p * 0.5);
          this.osc(g, "square", f * 2.1, f * 1.9, t + dt, 0.07, p * 0.12);
          this.nz(g, t + dt, 0.05, p * 0.3, "highpass", 3000, 0.7, 0.001);
        }
        this.osc(g, "sine", 160, 60, t, 0.14, 0.6);
        break;
      }
      case "fridge":
        this.osc(g, "sine", 120, 50, t, 0.18, 0.7);
        this.nz(g, t + 0.01, 0.25, 0.5, "bandpass", 500, 0.8, 0.01);
        this.nz(g, t + 0.05, 0.35, 0.18, "lowpass", 600, 0.5, 0.05);
        break;
      case "sip": {
        const n = 7;
        for (let i = 0; i < n; i++) {
          const tt = t + (i / n) * dur;
          const f = 900 + (i / n) * 1500;
          this.nz(g, tt, (dur / n) * 0.9, 0.4, "bandpass", f, 4, 0.02);
        }
        this.osc(g, "sine", 300, 180, t + dur * 0.85, 0.1, 0.25);
        break;
      }
      case "doorbell":
        for (const [dt, f] of [[0, 659], [0.42, 523]] as const) {
          this.osc(g, "sine", f, f, t + dt, 0.9, 0.5, 0.004);
          this.osc(g, "sine", f * 2.76, f * 2.76, t + dt, 0.5, 0.15, 0.004);
          this.osc(g, "sine", f * 5.4, f * 5.4, t + dt, 0.25, 0.06, 0.004);
        }
        break;
      case "lock":
        for (const dt of [0, 0.17]) {
          this.nz(g, t + dt, 0.03, 0.7, "highpass", 2500, 0.8, 0.001);
          this.osc(g, "sine", 220, 110, t + dt, 0.05, 0.5);
        }
        break;
      case "door": {
        const ctx = this.ctx!;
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
        this.osc(g, "sine", 90, 45, t + dur * 0.85, 0.18, 0.7);
        break;
      }
    }
  }
}
