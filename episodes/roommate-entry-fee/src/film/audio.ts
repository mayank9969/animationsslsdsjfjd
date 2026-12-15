/* Restrained synthesized SFX only (QR payment ping, lock click, latch, refund chime).
   No voices, no music. */
import { SFX } from "./script";

export class Sfx {
  ctx: AudioContext | null = null;
  muted = false;
  master: GainNode | null = null;
  lastT = -1;

  private ensure() {
    if (!this.ctx) {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx!.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx!.destination);
    }
    if (this.ctx!.state === "suspended") this.ctx!.resume();
    return this.ctx;
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(this.master!);
    o.start(start); o.stop(start + dur + 0.05);
  }

  private click(start: number, vol: number, freq: number) {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 4;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master!);
    src.start(start);
  }

  play(type: "pay" | "lock" | "latch" | "refund") {
    if (this.muted) return;
    if (!this.ensure()) return;
    const t = this.ctx!.currentTime + 0.01;
    if (type === "pay") { this.tone(988, t, 0.18, "triangle", 0.5); this.tone(1480, t + 0.09, 0.3, "triangle", 0.45); }
    if (type === "refund") { this.tone(784, t, 0.22, "sine", 0.55); this.tone(1174, t + 0.1, 0.4, "sine", 0.5); this.tone(1568, t + 0.2, 0.45, "sine", 0.2); }
    if (type === "lock") { this.click(t, 2.2, 2400); this.tone(140, t, 0.09, "sine", 0.5); this.click(t + 0.07, 1.2, 1800); }
    if (type === "latch") { this.click(t, 1.1, 1200); this.tone(95, t, 0.07, "sine", 0.35); }
  }

  /** call each tick with [prev, now] playhead seconds */
  tick(prev: number, now: number) {
    if (now < prev) return;
    for (const s of SFX) if (s.t > prev && s.t <= now) this.play(s.type);
  }
}
