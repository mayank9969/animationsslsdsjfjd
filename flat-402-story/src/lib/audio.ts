// Procedural sound: 130 BPM synth beat, SFX, drone and zip. Dialogue is recorded separately.
import { LINES, TREMBLE_STOP, END } from "./script";

const BPM = 130;
const STEP = 60 / BPM / 4;
export const BEAT_START = 4.6;

export const WALKS: [number, number, number][] = [
  [0.9, 2.2, 0.3], [19.2, 21.6, 0.3], [31.6, 36.0, 0.34], [50.9, 52.4, 0.3], [52.6, 54.3, 0.26], [84.2, 89.6, 0.46],
];

export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode; beatBus!: GainNode; sfxBus!: GainNode;
  dest!: MediaStreamAudioDestinationNode;
  nodes: AudioScheduledSourceNode[] = [];
  noiseBuf!: AudioBuffer;
  muted = false;
  base = 0;
  running = false;

  ensure() {
    if (this.ctx) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp);
    comp.connect(ctx.destination);
    this.dest = ctx.createMediaStreamDestination();
    comp.connect(this.dest);
    this.beatBus = ctx.createGain(); this.beatBus.gain.value = 0.55; this.beatBus.connect(this.master);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  private track<T extends AudioScheduledSourceNode>(n: T) { this.nodes.push(n); return n; }

  private env(g: GainNode, t: number, a: number, peak: number, d: number) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  osc(type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, bus: GainNode, filt?: number) {
    const c = this.ctx!;
    const o = this.track(c.createOscillator()); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); this.env(g, t, 0.004, peak, dur);
    let out: AudioNode = o;
    if (filt) { const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = filt; o.connect(f); out = f; }
    out.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noise(t: number, dur: number, peak: number, type: BiquadFilterType, freq: number, q: number, bus: GainNode, freqEnd?: number) {
    const c = this.ctx!;
    const s = this.track(c.createBufferSource()); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur); f.Q.value = q;
    const g = c.createGain(); this.env(g, t, Math.min(0.01, dur / 3), peak, dur);
    s.connect(f); f.connect(g); g.connect(bus);
    s.start(t); s.stop(t + dur + 0.05);
  }

  step(t: number, heavy = 0.6) { this.noise(t, 0.07, heavy * 0.5, "lowpass", 380, 1, this.sfxBus); this.osc("sine", 90, 50, t, 0.08, heavy * 0.5, this.sfxBus); }

  // ----- the master schedule -----
  start(from: number) {
    this.ensure();
    const ctx = this.ctx!;
    if (ctx.state === "suspended") ctx.resume();
    this.stopNodes();
    const base = ctx.currentTime + 0.12 - from;
    this.base = base;
    this.running = true;
    const at = (t: number) => base + t;
    const live = (t: number) => t >= from - 0.001;

    // --- beat (130 BPM) ---
    const beatOn = from < TREMBLE_STOP;
    this.beatBus.gain.cancelScheduledValues(0);
    this.beatBus.gain.setValueAtTime(0.55, ctx.currentTime);
    if (beatOn) {
      const bass = [55, 0, 0, 55, 0, 0, 65.4, 0, 55, 0, 0, 73.4, 0, 0, 65.4, 0];
      const arp = [220, 330, 440, 330, 261.6, 392, 523.3, 392];
      const first = Math.max(0, Math.ceil((Math.max(from, BEAT_START) - BEAT_START) / STEP));
      for (let i = first; ; i++) {
        const t = BEAT_START + i * STEP;
        if (t >= TREMBLE_STOP - 0.001) break;
        const s = i % 16; const tt = at(t);
        const intro = t < BEAT_START + 2 * STEP * 16 * 0.5 ? 0.6 : 1;
        if (s % 4 === 0 || s === 10) { this.osc("sine", 140, 42, tt, 0.17, 0.9 * intro, this.beatBus); this.noise(tt, 0.02, 0.15, "highpass", 2000, 1, this.beatBus); }
        if (s === 4 || s === 12) { this.noise(tt, 0.13, 0.35, "bandpass", 1800, 0.8, this.beatBus); this.osc("triangle", 220, 120, tt, 0.08, 0.25, this.beatBus); }
        if (s % 2 === 0 && s % 4 !== 0) this.noise(tt, 0.04, 0.12, "highpass", 7000, 1, this.beatBus);
        if (bass[s]) this.osc("sawtooth", bass[s], bass[s], tt, STEP * 2.6, 0.32, this.beatBus, 420);
        if (i >= 16 && s % 2 === 0) this.osc("square", arp[(s / 2) % 8] * (Math.floor(i / 32) % 2 ? 1 : 1.122), arp[(s / 2) % 8], tt, STEP * 1.7, 0.07, this.beatBus, 1600 + (i % 64) * 25);
        if (live(t) === false) continue;
      }
      // duck for dialogue (extra deep under Riya's interruption)
      LINES.forEach((l) => {
        if (l.end < from || l.start > TREMBLE_STOP) return;
        const deep = l.id === "riya1" ? 0.14 : 0.3;
        const a = Math.max(l.start - 0.12, from);
        this.beatBus.gain.setTargetAtTime(deep, at(a), 0.05);
        this.beatBus.gain.setTargetAtTime(0.55, at(l.end + 0.05), 0.2);
      });
      // hard cut when Kabir stops trembling
      this.beatBus.gain.setValueAtTime(0.55, at(TREMBLE_STOP - 0.02));
      this.beatBus.gain.setValueAtTime(0, at(TREMBLE_STOP));
    } else this.beatBus.gain.value = 0;

    // --- SFX ---
    const S = (t: number, fn: (tt: number) => void) => { if (live(t)) fn(at(t)); };
    S(0.35, (t) => { this.osc("sine", 95, 40, t, 0.25, 0.9, this.sfxBus); this.noise(t, 0.12, 0.5, "lowpass", 600, 1, this.sfxBus); });
    S(0.9, (t) => this.noise(t, 0.35, 0.18, "bandpass", 3000, 1.2, this.sfxBus));
    [1.2, 1.7, 2.2].forEach((x) => S(x, (t) => this.noise(t, 0.22, 0.14, "bandpass", 2600, 1.5, this.sfxBus)));
    WALKS.forEach(([a, b, gap]) => { for (let t = a; t < b; t += gap) S(t, (tt) => this.step(tt, b > 80 ? 0.8 : 0.55)); });
    S(3.42, (t) => { this.osc("square", 1900, 600, t, 0.08, 0.35, this.sfxBus); this.noise(t, 0.12, 0.4, "highpass", 3000, 1, this.sfxBus); });
    [3.66, 3.82, 3.94, 4.02].forEach((x, i) => S(x, (t) => this.osc("square", 1500 - i * 200, 700 - i * 100, t, 0.05, 0.22 / (i + 1), this.sfxBus)));
    S(4.0, (t) => { this.osc("square", 3200, 2400, t, 0.18, 0.55, this.sfxBus); this.osc("triangle", 1500, 900, t, 0.25, 0.4, this.sfxBus); this.noise(t, 0.06, 0.5, "highpass", 5000, 1, this.sfxBus); });
    S(21.3, (t) => { this.osc("square", 1600, 1500, t, 0.02, 0.4, this.sfxBus); this.noise(t, 0.02, 0.4, "highpass", 3000, 1, this.sfxBus); });
    S(28.4, (t) => { this.osc("square", 1200, 1100, t, 0.02, 0.4, this.sfxBus); });
    [37.3, 38.4, 40.6, 42.5].forEach((x) => S(x, (t) => this.noise(t, 0.3, 0.2, "bandpass", 1200, 0.7, this.sfxBus)));
    S(47.2, (t) => this.noise(t, 0.25, 0.2, "bandpass", 1800, 1, this.sfxBus));
    S(54.2, (t) => { this.osc("square", 600, 300, t, 0.05, 0.4, this.sfxBus); this.osc("sine", 120, 60, t + 0.05, 0.15, 0.7, this.sfxBus); }); // latch
    [54.72, 54.95, 55.2, 55.5].forEach((x, i) => S(x, (t) => { this.noise(t, 0.18 - i * 0.03, 0.4 - i * 0.07, "lowpass", 900, 1, this.sfxBus, 300); this.osc("sine", 110 - i * 15, 60, t, 0.09, 0.45, this.sfxBus); }));
    S(61.2, (t) => this.osc("sine", 1100, 900, t, 0.05, 0.35, this.sfxBus)); // tap
    S(61.5, (t) => this.osc("sine", 1300, 1250, t, 0.06, 0.35, this.sfxBus)); // speaker tap
    [62.0, 62.45].forEach((x) => S(x, (t) => { this.osc("sine", 880, 880, t, 0.22, 0.28, this.sfxBus); this.osc("sine", 1320, 1320, t, 0.22, 0.2, this.sfxBus); }));
    S(62.85, (t) => this.osc("square", 700, 700, t, 0.05, 0.2, this.sfxBus));
    S(69.0, (t) => this.noise(t - 0.05, 0.18, 0.3, "bandpass", 2400, 3, this.sfxBus));
    S(71.0, (t) => this.noise(t, 0.2, 0.3, "bandpass", 2400, 3, this.sfxBus));
    // metallic drone after the beat cut
    if (from < 109.9) {
      const t0 = Math.max(from, 76.4);
      const c = ctx; const dg = c.createGain();
      dg.gain.setValueAtTime(0.0001, at(t0)); dg.gain.exponentialRampToValueAtTime(0.5, at(t0) + (76.4 > from ? 3.2 : 0.6)); dg.gain.setValueAtTime(0.5, at(108.8)); dg.gain.exponentialRampToValueAtTime(0.0001, at(109.7));
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 520; lp.Q.value = 6;
      dg.connect(lp); lp.connect(this.sfxBus);
      [55, 55.6, 82.5, 110.9].forEach((f, i) => { const o = this.track(c.createOscillator()); o.type = i % 2 ? "sawtooth" : "square"; o.frequency.value = f; const og = c.createGain(); og.gain.value = 0.16; o.connect(og); og.connect(dg); o.start(at(t0)); o.stop(at(109.8)); });
      const lfo = this.track(c.createOscillator()); lfo.frequency.value = 0.35; const lg = c.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(lp.frequency); lfo.start(at(t0)); lfo.stop(at(109.8));
      [78, 92.5, 99].forEach((x) => { if (x > from) this.osc("sine", 2200, 2190, at(x), 3.0, 0.03, this.sfxBus); });
    }
    // pour + glass
    S(101.95, (t) => this.osc("sine", 3100, 3000, t, 0.25, 0.25, this.sfxBus));
    S(102.5, (t) => { this.noise(t, 1.9, 0.25, "bandpass", 1400, 2, this.sfxBus, 2600); });
    S(104.5, (t) => this.osc("sine", 2600, 2500, t, 0.35, 0.3, this.sfxBus));
    S(105.0, (t) => this.noise(t, 0.12, 0.2, "lowpass", 500, 1, this.sfxBus));
    // ZZZZIP — last sound before black
    S(108.05, (t) => {
      const n = 46, dur = 1.0;
      for (let i = 0; i < n; i++) { const tt = t + (i / n) * dur; const f = 2400 + i * 70; this.osc("square", f, f * 1.05, tt, 0.012, 0.16, this.sfxBus); }
      this.noise(t, dur, 0.28, "bandpass", 3000, 2, this.sfxBus, 7500);
      this.osc("sawtooth", 800, 2600, t, dur, 0.1, this.sfxBus, 4000);
      this.osc("square", 4200, 3800, t + dur, 0.05, 0.4, this.sfxBus);
    });
    // end card sting
    S(END.card + 0.1, (t) => {
      [220, 261.6, 329.6, 440].forEach((f) => this.osc("sawtooth", f, f, t, 1.2, 0.18, this.sfxBus, 2400));
      this.osc("sine", 60, 40, t, 0.7, 0.8, this.sfxBus);
    });
    S(END.card + 1.7, (t) => { this.osc("triangle", 1318, 1318, t, 0.5, 0.3, this.sfxBus); this.osc("triangle", 1760, 1760, t + 0.12, 0.6, 0.3, this.sfxBus); });
    S(END.card + 3.4, (t) => { this.osc("sine", 880, 880, t, 0.08, 0.3, this.sfxBus); this.osc("sine", 1320, 1320, t + 0.09, 0.2, 0.3, this.sfxBus); });

  }

  stopNodes() {
    this.nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } });
    this.nodes = [];
    this.running = false;
  }


}

export const audio = new AudioEngine();
