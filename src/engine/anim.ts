// Deterministic animation core: pose channels, keyframe tracks, easing.
// Everything is a pure function of time `t` (seconds) so the preview is frame-addressable.

export const FPS = 30;
/** step length of the procedural walk cycle (metres of root travel per half cycle) */
export const STRIDE = 0.46;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ss = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
/** normalised progress of t inside [a,b] */
export const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const fract = (x: number) => x - Math.floor(x);

export type Ease = 'lin' | 'io' | 'in' | 'out' | 'back' | 'hold' | 'snap';
export function ease(e: Ease, x: number): number {
  x = clamp(x);
  switch (e) {
    case 'lin':
      return x;
    case 'in':
      return x * x;
    case 'out':
      return 1 - (1 - x) * (1 - x);
    case 'back': {
      // ease-out with a small overshoot = follow-through
      const c1 = 1.9;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case 'hold':
      return x >= 1 ? 1 : 0;
    case 'snap':
      return 1 - Math.pow(1 - x, 4);
    default:
      return ss(x);
  }
}

/** Every animatable channel of an avatar. Angles in radians, distances in metres. */
export const POSE0 = {
  // root (feet / floor level) and body pivot
  x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0, hip: -0.02,
  // spine
  lean: 0, twist: 0, side: 0,
  // head: hp = nod down (+), hyaw = turn to character's left (+), hr = tilt
  hp: 0, hyaw: 0, hr: 0,
  // arms: x = swing forward (+), z = abduct outward (+), y = twist, e = elbow flex (+)
  aLx: 0, aLz: 0.07, aLy: 0, aLe: 0.12,
  aRx: 0, aRz: 0.07, aRy: 0, aRe: 0.12,
  // legs: x = lift forward (+), z = abduct, k = knee flex (+)
  lLx: 0, lLz: 0, lLk: 0,
  lRx: 0, lRz: 0, lRk: 0,
  // IK weights (targets are provided by the choreography scripts)
  kLA: 0, kRA: 0, kLL: 0, kRL: 0,
  auto: 1, // procedural stand/walk feet
  swL: 1, swR: 1, // walk arm-swing multipliers
  idle: 1, // breathing + blinking amount
  vis: 1,
  // face
  bL: 0, bR: 0, bA: 0, lidL: 0, lidR: 0, eX: 0, eY: 0, smile: 0.25, mouth: 0,
};
export type Pose = typeof POSE0;
export type PoseKey = Partial<Pose> & { t: number; e?: Ease };

interface Key {
  t: number;
  v: number;
  e: Ease;
}
export type Tracks = Record<string, Key[]>;

export function buildTracks(keys: PoseKey[]): Tracks {
  const out: Tracks = {};
  const sorted = [...keys].sort((a, b) => a.t - b.t);
  for (const k of sorted) {
    for (const ch of Object.keys(k)) {
      if (ch === 't' || ch === 'e') continue;
      (out[ch] ||= []).push({ t: k.t, v: (k as any)[ch], e: k.e ?? 'io' });
    }
  }
  return out;
}

function sampleChannel(ks: Key[], t: number): number {
  if (t <= ks[0].t) return ks[0].v;
  const last = ks[ks.length - 1];
  if (t >= last.t) return last.v;
  let lo = 0,
    hi = ks.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (ks[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = ks[lo],
    b = ks[hi];
  return lerp(a.v, b.v, ease(b.e, (t - a.t) / (b.t - a.t)));
}

export function samplePose(tracks: Tracks, t: number, into: Pose): Pose {
  Object.assign(into, POSE0);
  for (const ch in tracks) (into as any)[ch] = sampleChannel(tracks[ch], t);
  return into;
}

/** Wraps a set of pose keys; also pre-computes travelled distance for walk cycles. */
export class Track {
  tracks: Tracks;
  dist: Float32Array;
  private tmp: Pose = { ...POSE0 };
  constructor(keys: PoseKey[], duration: number) {
    this.tracks = buildTracks(keys);
    const n = Math.ceil(duration * FPS) + 8;
    this.dist = new Float32Array(n);
    let px = 0,
      pz = 0;
    for (let i = 0; i < n; i++) {
      const t = i / FPS;
      const x = this.tracks.x ? sampleChannel(this.tracks.x, t) : 0;
      const z = this.tracks.z ? sampleChannel(this.tracks.z, t) : 0;
      if (i > 0) this.dist[i] = this.dist[i - 1] + Math.hypot(x - px, z - pz);
      px = x;
      pz = z;
    }
  }
  pose(t: number): Pose {
    return samplePose(this.tracks, t, this.tmp);
  }
  distAt(t: number) {
    const f = clamp(t * FPS, 0, this.dist.length - 2);
    const i = Math.floor(f);
    return lerp(this.dist[i], this.dist[i + 1], f - i);
  }
  /** walk phase and amount from root speed */
  walk(t: number) {
    const speed = (this.distAt(t + 0.05) - this.distAt(t - 0.05)) / 0.1;
    return { phase: this.distAt(t) / (STRIDE * 2), amt: ss(speed / 0.55) };
  }
}

/** Tiny deterministic hash noise 0..1 */
export const hash = (n: number) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
