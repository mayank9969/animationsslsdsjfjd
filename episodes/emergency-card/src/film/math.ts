export type V3 = [number, number, number];
export type Key = [number, number];
export type Key3 = [number, V3];

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const smoother = (x: number) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
export const seg = (t: number, t0: number, t1: number) => clamp((t - t0) / (t1 - t0));
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Piece-wise eased scalar curve through [time, value] keys (zero velocity at keys). */
export function curve(keys: Key[], t: number, ease: (x: number) => number = smooth): number {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t >= a[0] && t <= b[0]) return lerp(a[1], b[1], ease((t - a[0]) / (b[0] - a[0] || 1)));
  }
  return last[1];
}
export function curve3(keys: Key3[], t: number, ease: (x: number) => number = smooth): V3 {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t >= a[0] && t <= b[0]) return lerp3(a[1], b[1], ease((t - a[0]) / (b[0] - a[0] || 1)));
  }
  return last[1];
}

/** Deterministic smooth pseudo-noise in [-1,1]. */
export function wobble(t: number, seed = 0): number {
  return (Math.sin(t * 1.31 + seed * 12.9) * 0.5 + Math.sin(t * 2.37 + seed * 4.1) * 0.3 + Math.sin(t * 0.71 + seed * 7.7) * 0.2);
}
/** Deterministic 0..1 hash. */
export function hash(n: number): number { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
