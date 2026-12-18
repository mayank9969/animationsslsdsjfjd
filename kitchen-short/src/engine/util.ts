import * as THREE from "three";

export type Pose = Record<string, number>;
export type Ease = "s" | "l" | "i" | "o";
/** [time, partial pose, duration of the move that ARRIVES at this key, ease] */
export type KeyDef = [number, Pose, number?, Ease?];

export const D = (deg: number) => (deg * Math.PI) / 180;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (u: number) => u * u * (3 - 2 * u);
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

const easeFn = (e: Ease, u: number) =>
  e === "l" ? u : e === "i" ? u * u : e === "o" ? 1 - (1 - u) * (1 - u) : smooth(u);

interface Chan {
  t0: number[];
  t1: number[];
  v0: number[];
  v1: number[];
  e: Ease[];
}

/**
 * Keyframe track. Every key says "be at these values at time t, having started moving
 * `dur` seconds earlier". Between moves values hold, so poses read as deliberate beats.
 */
export class Track {
  private ch: Record<string, Chan> = {};
  constructor(
    private defaults: Pose,
    keys: KeyDef[]
  ) {
    const sorted = [...keys].sort((a, b) => a[0] - b[0]);
    for (const [t, p, dur = 0.6, e = "s"] of sorted) {
      for (const k in p) {
        const c = (this.ch[k] ||= { t0: [], t1: [], v0: [], v1: [], e: [] });
        const n = c.t1.length;
        const prevT = n ? c.t1[n - 1] : -Infinity;
        const prevV = n ? c.v1[n - 1] : (defaults[k] ?? 0);
        c.t0.push(Math.max(t - dur, prevT));
        c.t1.push(t);
        c.v0.push(prevV);
        c.v1.push(p[k]);
        c.e.push(e);
      }
    }
  }
  eval(t: number): Pose {
    const out: Pose = { ...this.defaults };
    for (const k in this.ch) {
      const c = this.ch[k];
      let v = c.v1[c.v1.length - 1];
      for (let i = 0; i < c.t1.length; i++) {
        if (t < c.t0[i]) {
          v = c.v0[i];
          break;
        }
        if (t < c.t1[i]) {
          const u = (t - c.t0[i]) / (c.t1[i] - c.t0[i]);
          v = lerp(c.v0[i], c.v1[i], easeFn(c.e[i], u));
          break;
        }
      }
      out[k] = v;
    }
    return out;
  }
  /** raw data for JSON export */
  dump() {
    const o: Record<string, { t0: number; t1: number; from: number; to: number }[]> = {};
    for (const k in this.ch) {
      const c = this.ch[k];
      o[k] = c.t1.map((t1, i) => ({
        t0: +c.t0[i].toFixed(3),
        t1: +t1.toFixed(3),
        from: +c.v0[i].toFixed(4),
        to: +c.v1[i].toFixed(4),
      }));
    }
    return o;
  }
}

export function canvasTex(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: { repeat?: [number, number]; nearest?: boolean } = {}
) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  if (opts.nearest) {
    t.magFilter = THREE.NearestFilter;
  }
  return t;
}

export function rrect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// deterministic noise so renders are identical every time
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
