// Shared camera sequence (same for both language cuts).
export interface Shot {
  t0: number; t1: number;
  p0: number[]; p1: number[]; l0: number[]; l1: number[];
  f0: number; f1: number;
  name: string;
  roll?: number;
  follow?: string; // offsets are relative to this prop's world position
}
const S = (name: string, t0: number, t1: number, p0: number[], p1: number[], l0: number[], l1: number[], f0: number, f1 = f0): Shot => ({ name, t0, t1, p0, p1, l0, l1, f0, f1 });

const fovFor = (p: number[], l: number[], h: number) => {
  const d = Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]);
  return (2 * Math.atan(h / 2 / d) * 180) / Math.PI;
};
// H: frame by visible height (studs) at the subject — keeps scale predictable.
const H = (name: string, t0: number, t1: number, p0: number[], p1: number[], l0: number[], l1: number[], h0: number, h1 = h0): Shot =>
  ({ name, t0, t1, p0, p1, l0, l1, f0: fovFor(p0, l0, h0), f1: fovFor(p1, l1, h1) });

export const SHOTS: Shot[] = [
  // SCENE 1
  S("1A Behind Leo & Bunty — discovery wide", 0, 5.4, [0.3, 7.6, 28.6], [0.3, 6.8, 25.6], [1.0, 3.6, -3], [1.0, 3.9, -3], 38, 34),
  H("1B Leo face at the doorway", 5.4, 8.7, [1.8, 5.5, 13.4], [1.3, 5.4, 14.6], [-0.7, 4.6, 19.6], [-0.7, 4.6, 19.6], 4.2, 3.6),
  S("1C Sofa: arm, Riya, jacket", 8.7, 12.2, [-1.2, 5.7, 14.0], [-0.9, 5.5, 12.0], [0.5, 4.2, -4.3], [0.5, 4.2, -4.3], 30),
  S("1D Kabir stammers", 12.2, 19.0, [2.0, 5.5, 3.6], [1.2, 5.3, 3.0], [-0.2, 4.4, -4.8], [-0.2, 4.4, -4.8], 32, 29),
  // SCENE 2
  S("2A Bunty drops the bags, strides in", 19.0, 20.5, [2.4, 5.8, 11.8], [2.8, 5.8, 11.4], [0.8, 4.4, 16.6], [0.5, 4.3, 14.0], 40, 42),
  S("2A' Bunty crosses the room", 20.5, 21.7, [5.2, 5.8, 6.5], [5.4, 5.8, 6.0], [-0.2, 4.3, 5.0], [-0.8, 4.3, -0.5], 46),
  S("2B Two-shot: flashlight", 21.7, 23.8, [3.6, 6.0, 5.4], [3.2, 5.8, 4.8], [-0.2, 4.2, -2.8], [-0.2, 4.2, -2.9], 50, 46),
  H("2C AC display insert", 23.8, 24.9, [-0.8, 8.2, -1.2], [-1.2, 8.3, -1.8], [-2.2, 8.6, -8.7], [-2.2, 8.6, -8.7], 5.2, 4.6),
  S("2D Two-shot continues", 24.9, 28.0, [3.2, 5.9, 4.8], [3.6, 5.8, 4.4], [-0.2, 4.2, -2.9], [0.1, 4.2, -2.9], 46, 43),
  H("2E Riya interrupts", 28.0, 30.4, [4.6, 5.4, 2.4], [4.2, 5.4, 2.0], [1.9, 4.7, -3.6], [1.9, 4.7, -3.6], 4.4, 3.9),
  H("2F Bunty final line", 30.4, 36.2, [3.6, 5.4, -0.6], [3.3, 5.4, -0.8], [-0.9, 4.6, -1.6], [-0.9, 4.6, -1.6], 4.4, 3.9),
  // SCENE 3
  H("3A Leo over Kabir", 36.2, 44.3, [1.0, 6.3, 3.8], [0.6, 6.1, 3.4], [-1.3, 4.0, -3.5], [-1.3, 4.0, -3.5], 7.4, 6.6),
  H("3B Leo opens intercom", 44.3, 50.2, [-3.3, 4.8, -5.0], [-3.0, 4.8, -4.6], [-2.0, 4.4, -2.0], [-2.0, 4.4, -2.0], 3.8, 3.4),
  S("3C Widen: Bunty moves", 50.2, 52.4, [2.4, 7.0, 6.4], [1.2, 6.8, 6.4], [-1.2, 3.5, -2.0], [-1.2, 3.5, -1.0], 48),
  S("3D Bunty runs to door", 52.4, 54.6, [6.0, 6.2, 3.0], [7.0, 6.4, 5.0], [-2.0, 3.5, -1.0], [0.4, 3.5, 16.0], 50),
  S("3E Shoes slide over threshold", 54.6, 56.1, [-1.2, 1.3, 14.5], [-1.0, 1.1, 15.5], [0.0, 0.7, 21.5], [-0.6, 0.5, 22.8], 44),
  H("3F Bunty holds door, points", 56.1, 60.4, [4.5, 5.4, 23.5], [4.0, 5.3, 22.6], [0.7, 4.4, 18.6], [0.7, 4.4, 18.6], 4.8, 4.2),
  // SCENE 4
  { ...H("4A Over Leo's shoulder: phone", 60.4, 64.0, [-1.1, 0.9, 3.4], [-1.2, 0.8, 3.2], [0, -0.45, 0], [0, -0.45, 0], 3.9, 3.5), follow: "phoneLeo" },
  H("4B Leo looks down at Kabir", 64.0, 68.9, [-3.3, 3.7, -5.0], [-3.1, 3.9, -4.7], [-2.1, 4.8, -2.0], [-2.1, 4.8, -2.0], 3.4, 3.1),
  H("4C Kabir, still nervous", 68.9, 71.4, [-0.9, 5.2, -1.2], [-1.0, 5.1, -1.4], [-0.4, 4.3, -5.1], [-0.4, 4.3, -5.1], 4.8, 4.4),
  S("4D Wide: Bunty at open door", 71.4, 73.0, [3.8, 6.8, 5.5], [3.6, 6.7, 5.0], [0.0, 4.0, 3.0], [0.0, 4.0, 4.0], 54),
  // SCENE 5
  H("5A Kabir tight medium", 73.0, 81.0, [-0.9, 5.1, -1.0], [-1.0, 4.9, -1.6], [-0.4, 3.8, -5.1], [-0.4, 3.8, -5.1], 6.0, 4.8),
  H("5B Leo reaction", 81.0, 83.1, [-4.4, 5.4, -4.8], [-4.2, 5.4, -4.6], [-2.2, 4.7, -2.0], [-2.2, 4.7, -2.0], 4.2, 3.7),
  H("5C Kabir leaning back", 83.1, 86.0, [-0.9, 5.0, -1.3], [-1.0, 5.0, -1.5], [-0.4, 4.1, -5.1], [-0.4, 4.1, -5.1], 4.8, 4.4),
  // SCENE 6
  S("6A Guards come through the door", 86.0, 88.3, [-5.0, 6.3, 8.5], [-4.2, 6.2, 7.0], [0.2, 4.0, 18.5], [0.0, 4.0, 11.0], 52),
  S("6B Over the sofa: guards approach Kabir", 88.3, 90.1, [-0.4, 7.6, -8.2], [-0.4, 7.2, -7.4], [0.2, 3.0, 10], [0.3, 3.4, 2], 52, 46),
  H("6C Guard addresses Leo", 90.1, 94.0, [-5.4, 5.4, 1.6], [-5.0, 5.4, 1.2], [-1.6, 4.6, -1.4], [-1.6, 4.6, -1.4], 6.2, 5.6),
  { ...H("6D Lease portal on Kabir's phone", 94.0, 99.2, [0.1, 0.2, 3.2], [0.1, 0.2, 3.1], [0, 0, 0], [0, 0, 0], 2.9), follow: "phoneKabir" },
  H("6E Leo frozen (guard line ends)", 99.2, 101.9, [-0.9, 5.0, -3.4], [-1.0, 5.0, -3.4], [-3.4, 4.7, -2.3], [-3.4, 4.7, -2.3], 4.2, 3.8),
  H("6F Riya pours", 101.9, 105.6, [-7.0, 5.0, -0.4], [-6.6, 4.9, -0.6], [-2.9, 3.9, 0.0], [-2.9, 3.9, 0.0], 5.2, 4.6),
  H("6G Leo holds, frozen", 105.6, 107.4, [-0.9, 5.0, -3.4], [-1.0, 4.9, -3.4], [-3.4, 4.6, -2.3], [-3.4, 4.6, -2.3], 3.8, 3.3),
  H("6H Zipper extreme close-up", 107.4, 109.8, [0.1, 3.9, -2.7], [0.1, 4.0, -2.8], [-0.55, 3.45, -4.6], [-0.55, 3.75, -4.6], 2.5, 2.2),
];

export function shotAt(t: number): Shot {
  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return s;
  return t < SHOTS[0].t0 ? SHOTS[0] : SHOTS[SHOTS.length - 1];
}
