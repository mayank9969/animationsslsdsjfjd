import * as THREE from "three";

export type V3 = [number, number, number];
export type Key = number[]; // [time, ...values]

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
export const smoother = (t: number) => {
  t = clamp(t);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t: number) => Math.pow(clamp(t), 2.2);
/** 0..1 progress of t between a and b */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const lerp3 = (a: V3, b: V3, t: number): V3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

/**
 * Editable animation curve sampler.
 * keys: [time, v0, v1, ...]. Between keys values are eased (smoothstep) by default,
 * which gives natural holds at poses. mode "lin" gives linear motion.
 */
export function sampleKeys(keys: Key[] | undefined, t: number, out: number[], mode: "ease" | "lin" = "ease"): number[] {
  if (!keys || keys.length === 0) return out;
  const n = keys[0].length - 1;
  while (out.length < n) out.push(0);
  if (t <= keys[0][0]) {
    for (let i = 0; i < n; i++) out[i] = keys[0][i + 1];
    return out;
  }
  const last = keys[keys.length - 1];
  if (t >= last[0]) {
    for (let i = 0; i < n; i++) out[i] = last[i + 1];
    return out;
  }
  let k = 0;
  while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
  const a = keys[k];
  const b = keys[k + 1];
  let u = (t - a[0]) / (b[0] - a[0]);
  if (mode === "ease") u = u * u * (3 - 2 * u);
  for (let i = 0; i < n; i++) out[i] = a[i + 1] + (b[i + 1] - a[i + 1]) * u;
  return out;
}

const _tmp: number[] = [];
export function s1(keys: Key[] | undefined, t: number, def = 0, mode: "ease" | "lin" = "ease"): number {
  if (!keys) return def;
  return sampleKeys(keys, t, _tmp, mode)[0];
}

export function rand(seed: number) {
  // mulberry32
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const v3 = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
export const deg = (d: number) => (d * Math.PI) / 180;

/** Piecewise time warp: freeze windows. Returns world time for real time t. */
export function worldTime(t: number, freezes: [number, number][]): number {
  let frozen = 0;
  for (const [a, b] of freezes) {
    if (t >= b) frozen += b - a;
    else if (t > a) {
      frozen += t - a;
      break;
    }
  }
  return t - frozen;
}
