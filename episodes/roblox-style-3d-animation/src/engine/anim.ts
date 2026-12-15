import { POSE_DEFAULT, type CharId, type Pose, type PoseKey } from "./rig";

/* ------------------------------------------------------------------ *
 *  Character acting. Everything is keyframed per named parameter,
 *  so any frame can be evaluated directly (frame-addressable).
 *  Facing: yaw 0 = +Z (towards the apartment door), PI = -Z (back wall).
 *  IK hand targets are root-local: +x = character's left, +z = forward.
 * ------------------------------------------------------------------ */

export type Ease = "io" | "lin" | "out" | "in" | "step";
export interface K { f: number; e?: Ease; v: Partial<Pose> }
export const k = (f: number, v: Partial<Pose>, e: Ease = "io"): K => ({ f, e, v });

const PI = Math.PI;

export function ease(t: number, e: Ease = "io") {
  t = Math.max(0, Math.min(1, t));
  switch (e) {
    case "lin": return t;
    case "out": return 1 - Math.pow(1 - t, 3);
    case "in": return t * t * t;
    case "step": return t >= 1 ? 1 : 0;
    default: return t * t * (3 - 2 * t);
  }
}

export type Track = { f: number; v: number; e: Ease }[];
export type Tracks = Partial<Record<PoseKey, Track>>;

export function buildTracks(keys: K[]): Tracks {
  const out: Tracks = {};
  for (const key of keys) {
    for (const name of Object.keys(key.v) as PoseKey[]) {
      (out[name] ??= []).push({ f: key.f, v: key.v[name] as number, e: key.e ?? "io" });
    }
  }
  for (const n of Object.keys(out) as PoseKey[]) out[n]!.sort((a, b) => a.f - b.f);
  return out;
}

export function sampleTrack(tr: Track | undefined, f: number, def: number) {
  if (!tr || !tr.length) return def;
  if (f <= tr[0].f) return tr[0].v;
  const last = tr[tr.length - 1];
  if (f >= last.f) return last.v;
  let i = 0;
  while (i < tr.length - 1 && tr[i + 1].f <= f) i++;
  const a = tr[i];
  const b = tr[i + 1];
  const t = (f - a.f) / Math.max(1e-6, b.f - a.f);
  return a.v + (b.v - a.v) * ease(t, a.e);
}

export function samplePose(tracks: Tracks, f: number): Pose {
  const p = { ...POSE_DEFAULT } as Pose;
  for (const n of Object.keys(tracks) as PoseKey[]) (p[n] as number) = sampleTrack(tracks[n], f, POSE_DEFAULT[n]);
  return p;
}

/** world point -> root-local point for a character at (px,pz,yaw) */
export function toLocal(px: number, pz: number, yaw: number, wx: number, wy: number, wz: number): [number, number, number] {
  const dx = wx - px;
  const dz = wz - pz;
  return [dx * Math.cos(yaw) - dz * Math.sin(yaw), wy, dx * Math.sin(yaw) + dz * Math.cos(yaw)];
}

/* ----------------------------- expressions --------------------------- */
export const X = {
  smug: { eye: 0.58, brow: 0.22, bt: -0.3, smile: 0.55, smirk: 0.85, mo: 0, mw: 1, pupil: 1 },
  dismissive: { eye: 0.55, brow: -0.1, bt: -0.15, smile: -0.1, smirk: 0.35, mo: 0, mw: 1, pupil: 1 },
  proud: { eye: 0.85, brow: 0.45, bt: -0.1, smile: 0.9, smirk: 0.3, mo: 0.25, mw: 1.15, pupil: 1 },
  realize: { eye: 1.18, brow: 0.95, bt: 0.5, smile: 0, smirk: 0, mo: 0.3, mw: 0.8, pupil: 0.45 },
  panic: { eye: 1.25, brow: 1, bt: 1, smile: -0.55, smirk: 0, mo: 0.85, mw: 0.75, pupil: 0.55 },
  plead: { eye: 1.15, brow: 0.8, bt: 1, smile: -0.85, smirk: 0, mo: 0.25, mw: 1.1, pupil: 1.25 },
  embarrassed: { eye: 0.78, brow: 0.3, bt: 0.85, smile: 0.4, smirk: 0, mo: 0.22, mw: 1.25, pupil: 0.9 },
  playful: { eye: 0.92, brow: 0.35, bt: -0.15, smile: 0.75, smirk: 0.5, mo: 0, mw: 1, pupil: 1 },
  disbelief: { eye: 1.15, brow: 1, bt: 0.3, smile: -0.15, smirk: 0, mo: 0.4, mw: 0.9, pupil: 0.85 },
  annoyed: { eye: 0.72, brow: -0.2, bt: -0.75, smile: -0.4, smirk: 0, mo: 0, mw: 1, pupil: 1 },
  roast: { eye: 0.7, brow: 0.45, bt: -0.3, smile: 0.85, smirk: 1, mo: 0, mw: 1.05, pupil: 1 },
  calm: { eye: 0.86, brow: 0.05, bt: 0.1, smile: 0.12, smirk: 0, mo: 0, mw: 1, pupil: 1 },
  deadpan: { eye: 0.72, brow: 0, bt: 0, smile: 0, smirk: 0, mo: 0, mw: 1, pupil: 1 },
  sweet: { eye: 1, brow: 0.3, bt: 0.1, smile: 0.8, smirk: 0, mo: 0.15, mw: 1.1, pupil: 1 },
  shock: { eye: 1.25, brow: 1, bt: 0.5, smile: -0.2, smirk: 0, mo: 0.7, mw: 0.8, pupil: 0.6 },
  cringe: { eye: 0.7, brow: -0.3, bt: -0.5, smile: -0.6, smirk: 0, mo: 0.15, mw: 1.2, pupil: 0.9 },
} satisfies Record<string, Partial<Pose>>;

/* ------------------------------ KABIR -------------------------------- */
function kabirKeys(): K[] {
  const keys: K[] = [];
  // S1 — admiring himself at the mirror, wiping sauce, spraying cologne
  keys.push(k(0, { px: 1.0, pz: -12.0, yaw: PI, lean: -0.04, hy: 0.15, hp: 0.04, ...X.smug, lx: 0.9, ly: 2.5, lz: 0.75, lw: 1, rw: 0, alr: 0.15, ale: 0.35, arr: 0.2, are: 0.4, flush: 0, wet: 0, trem: 0 }));
  for (let i = 0; i < 6; i++) {
    keys.push(k(8 + i * 9, { lx: 0.9, ly: i % 2 ? 2.7 : 2.3, lz: i % 2 ? 0.55 : 0.85 }, "lin"));
  }
  keys.push(k(64, { lx: 0.9, ly: 2.5, lz: 0.75 }, "io"));
  keys.push(k(80, { lx: 0.75, ly: 5.5, lz: 0.4, hr: 0.14, hp: -0.04, smirk: 1 }, "io")); // smooth hair
  keys.push(k(104, { lx: 0.75, ly: 5.6, lz: 0.4, hr: 0.14 }, "io"));
  // turn to Bunty while spraying
  keys.push(k(112, { yaw: PI, lx: 1.6, ly: 3.4, lz: 0.7, hr: 0, eye: 0.85, brow: 0.5, smirk: 0.3, smile: 0.5 }, "io"));
  keys.push(k(146, { yaw: 0.5, rx: -1.0, ry: 4.55, rz: 1.0, rw: 1, lx: 1.7, ly: 3.2, lz: 0.9, ...X.proud, hp: -0.1 }, "io"));
  keys.push(k(186, { rx: -1.0, ry: 4.55, rz: 1.0, rw: 1, hp: -0.12 }, "io"));
  keys.push(k(206, { rx: -1.4, ry: 2.9, rz: 0.5, rw: 0, arr: 0.1, are: 0.5, lx: 1.9, ly: 3.8, lz: 1.5, hp: 0.02, ...X.smug }, "io"));
  keys.push(k(236, { lx: 1.6, ly: 3.0, lz: 0.9 }, "io"));

  // S2 — cut to the two-shot: smug, dismissive, flexes
  keys.push(k(239, { px: 1.0, pz: -12.0 }, "step"));
  keys.push(k(240, { px: -1.0, pz: -7.3, yaw: 1.15, lean: 0, hr: 0, hp: 0, lx: 1.95, ly: 2.6, lz: 0.1, lw: 1, rw: 0, arr: 0.12, are: 0.3, ...X.smug, py: 0 }));
  keys.push(k(310, { hy: 0.1, hr: 0.05, ...X.dismissive }, "io"));
  keys.push(k(322, { lx: 0.2, ly: 4.8, lz: 1.3, lw: 1, ...X.dismissive }, "out"));
  keys.push(k(328, { lx: 1.95, ly: 5.2, lz: 1.0, lw: 1, lean: -0.1, ...X.dismissive, eye: 0.4 }, "out")); // swat
  keys.push(k(346, { lx: 1.95, ly: 2.6, lz: 0.1, lean: 0, hr: 0 }, "io"));
  keys.push(k(364, { lx: 1.95, ly: 5.3, lz: 0.4, lw: 1, hy: 0.55, hp: 0.22, hr: 0.1, ...X.proud, mo: 0.0, lean: -0.08 }, "io")); // admire bicep
  keys.push(k(392, { lx: 1.95, ly: 5.3, lz: 0.4, hy: 0.55, hp: 0.22 }, "io"));
  keys.push(k(430, { hy: 0, hp: 0, lx: 1.95, ly: 5.3, lz: 0.4, rx: -1.95, ry: 5.3, rz: 0.4, rw: 1, ...X.smug }, "io"));
  keys.push(k(470, { lx: 1.4, ly: 4.5, lz: 1.0, rx: -1.4, ry: 4.5, rz: 1.0, ...X.proud }, "io"));
  keys.push(k(528, { lx: 1.4, ly: 4.5, lz: 1.0, rx: -1.4, ry: 4.5, rz: 1.0 }, "io"));

  // S3 — Kabir flexing in front of the mirror, oblivious
  keys.push(k(539, { px: -1.0, pz: -7.3 }, "step"));
  keys.push(k(540, { px: 1.0, pz: -9.6, yaw: PI, lean: 0, lx: 1.95, ly: 5.3, lz: 0.4, lw: 1, rx: -1.95, ry: 5.3, rz: 0.4, rw: 1, ...X.smug, hp: 0, hy: 0.15 }));
  keys.push(k(590, { lx: 2.0, ly: 3.2, lz: 0.2, rx: -2.0, ry: 3.2, rz: 0.2, lean: 0.06, hp: -0.1 }, "io")); // lat spread
  keys.push(k(640, { lx: 1.4, ly: 4.5, lz: 1.2, rx: -1.4, ry: 4.5, rz: 1.2, lean: 0, hy: -0.2 }, "io"));
  keys.push(k(690, { lx: 1.95, ly: 5.3, lz: 0.4, rx: -1.95, ry: 5.3, rz: 0.4, hy: 0.2, hp: -0.05 }, "io"));
  keys.push(k(738, { lx: 1.95, ly: 5.3, lz: 0.4, rx: -1.95, ry: 5.3, rz: 0.4 }, "io"));
  keys.push(k(778, { yaw: 0.3, ...X.smug, hy: 0, lean: -0.05, hp: -0.06 }, "io"));
  keys.push(k(800, { ...X.proud, mo: 0 }, "io"));
  keys.push(k(840, { px: 1.0, pz: -9.0, yaw: 0.28, lx: 1.95, ly: 5.3, lz: 0.4, rx: -1.95, ry: 5.3, rz: 0.4, ...X.smug, lean: -0.04 }, "io"));

  // S4 — the fuse: smug locks, face turns red, cologne drops, panic
  keys.push(k(900, { ...X.smug, flush: 0, wet: 0, trem: 0 }, "io"));
  keys.push(k(912, { ...X.smug, eye: 0.6, flush: 0.0 }, "io")); // locked
  keys.push(k(922, { ...X.smug, eye: 0.52, smirk: 0.6, flush: 0.1 }, "io")); // twitch
  keys.push(k(932, { ...X.realize, flush: 0.7, wet: 0.2, trem: 0.4 }, "out")); // realization
  keys.push(k(944, { ...X.panic, flush: 1, wet: 0.45, trem: 1, lx: 0.45, ly: 4.2, lz: 0.75, rx: -0.45, ry: 4.2, rz: 0.75, lw: 1, rw: 1, hp: -0.15, lean: 0.12 }, "out"));
  keys.push(k(990, { lx: 0.45, ly: 4.2, lz: 0.75, rx: -0.45, ry: 4.2, rz: 0.75, wet: 0.8 }, "io"));
  keys.push(k(1000, { lx: 0.55, ly: 2.9, lz: 0.85, rx: -0.55, ry: 2.9, rz: 0.85, lean: 0.2, hp: -0.05, wet: 1, mo: 0.8 }, "io")); // stomach on fire
  keys.push(k(1026, { lx: 0.55, ly: 2.9, lz: 0.85, rx: -0.55, ry: 2.9, rz: 0.85 }, "io"));
  keys.push(k(1034, { lx: 2.3, ly: 5.4, lz: 0.4, rx: -2.3, ry: 5.4, rz: 0.4, lean: -0.15, hp: -0.2, mo: 0.9 }, "out")); // where's the water?!
  for (let i = 0; i < 8; i++) {
    keys.push(k(1044 + i * 12, {
      px: 1.0 + (i % 2 ? 0.7 : -0.1), pz: -8.6 + (i % 3) * 0.3, yaw: 0.3 + (i % 2 ? 0.7 : -0.4),
      lx: i % 2 ? 2.2 : 1.0, ly: i % 2 ? 5.6 : 3.6, lz: 0.5, rx: i % 2 ? -1.0 : -2.2, ry: i % 2 ? 3.6 : 5.6, rz: 0.5,
      py: i % 2 ? 0.45 : 0, hy: i % 2 ? 0.7 : -0.7, lean: i % 2 ? -0.1 : 0.25, llh: i % 2 ? -0.6 : 0, rlh: i % 2 ? 0 : -0.6, llk: i % 2 ? 0.9 : 0, rlk: i % 2 ? 0 : 0.9, ...X.panic,
    }, "io"));
  }
  keys.push(k(1136, { px: 1.4, pz: -8.3, yaw: 1.57, lw: 0, rw: 0, lean: 0.3, py: 0, hy: 0, llh: 0, rlh: 0, llk: 0, rlk: 0 }, "io"));

  // S5a — the scramble to the fridge
  keys.push(k(1140, { px: 1.4, pz: -8.3, yaw: 1.57, lean: 0.4, lw: 0, rw: 0, alr: 0.8, arr: 0.8, ale: 0.9, are: 0.9, ...X.panic }, "out"));
  keys.push(k(1166, { px: 13.1, pz: -8.1, yaw: 1.57 }, "out"));
  keys.push(k(1172, { px: 13.2, pz: -8.1, yaw: PI, lean: 0.12, alr: 0, arr: 0, rw: 1, rx: -0.75, ry: 4.15, rz: 0.55 }, "io"));
  keys.push(k(1186, { rx: -0.75, ry: 4.15, rz: 0.55, lw: 0 }, "io"));
  keys.push(k(1196, { lw: 1, rw: 1, lx: 1.0, ly: 4.7, lz: 0.55, rx: -1.0, ry: 4.7, rz: 0.55, ...X.shock, lean: 0.25, hp: 0.1 }, "io")); // hands on cheeks
  keys.push(k(1199, { px: 13.2, pz: -8.1 }, "step"));

  // S5b/c/d — slides in on his knees, pleads
  keys.push(k(1200, { px: -4.0, pz: -0.2, yaw: 1.2, lw: 0, rw: 0, lean: 0.3, py: 0, alr: 0.6, arr: 0.6, ale: 0.9, are: 0.9, ...X.plead, hy: 0 }, "lin"));
  keys.push(k(1222, { px: 2.5, pz: -0.3, yaw: PI, lean: 0.15, py: 0, llk: 0, rlk: 0, alr: 0.6, arr: 0.6 }, "out"));
  keys.push(k(1236, { px: 2.6, pz: -0.4, yaw: PI, py: -0.6, llk: 1.55, rlk: 1.55, llh: 0, rlh: 0, lean: -0.1, lw: 1, rw: 1, lx: 0.3, ly: 3.7, lz: 1.0, rx: -0.3, ry: 3.7, rz: 1.0, ...X.plead }, "out"));
  for (let i = 0; i < 6; i++) {
    keys.push(k(1250 + i * 18, { ly: 3.7 + (i % 2) * 0.35, ry: 3.7 + (i % 2) * 0.35, lz: 1.0 + (i % 2) * 0.1, rz: 1.0 + (i % 2) * 0.1, hr: i % 2 ? 0.12 : -0.1 }, "io"));
  }
  keys.push(k(1318, { lean: 0.75, py: -0.65, lx: 0.9, ly: 2.2, lz: 2.0, rx: -0.9, ry: 2.2, rz: 2.0, hp: -0.4 }, "io")); // "pair padta hoon" bow
  keys.push(k(1342, { lean: 0.75, lx: 0.9, ly: 2.2, lz: 2.0, rx: -0.9, ry: 2.2, rz: 2.0 }, "io"));
  keys.push(k(1362, { lean: -0.05, py: -0.6, lx: 0.3, ly: 3.9, lz: 1.0, rx: -0.3, ry: 3.9, rz: 1.0, hp: -0.25, ...X.plead }, "io"));
  keys.push(k(1420, { hp: -0.1, hr: 0.1, ...X.plead, eye: 1.0 }, "io"));
  keys.push(k(1490, { lean: 0.2, hp: 0.2, ...X.embarrassed, brow: 0.5, bt: 1, smile: -0.3 }, "io"));

  // S6 — the date arrives: soaked, red, embarrassed
  keys.push(k(1499, { px: 2.6, pz: -0.4 }, "step"));
  keys.push(k(1500, { px: 1.5, pz: 6.4, yaw: 0.0, py: 0, llk: 0, rlk: 0, lean: 0.05, hp: 0, hr: 0, lx: 0.75, ly: 3.4, lz: 0.85, rx: -0.75, ry: 3.4, rz: 0.85, lw: 1, rw: 1, ...X.shock, flush: 1, wet: 1, trem: 0.4 }));
  keys.push(k(1508, { py: 0.35, ...X.shock }, "out"));
  keys.push(k(1516, { py: 0, ...X.embarrassed, lean: 0.12, lx: 0.5, ly: 3.2, lz: 0.9, rx: -0.5, ry: 3.2, rz: 0.9 }, "io")); // peel shirt off chest
  keys.push(k(1560, { lx: 0.6, ly: 3.5, lz: 0.9, rx: -0.6, ry: 3.3, rz: 0.9, ...X.embarrassed, trem: 0.5 }, "io"));
  keys.push(k(1590, { lx: 0.6, ly: 3.5, lz: 0.9, rx: -1.1, ry: 4.5, rz: 1.1, ...X.embarrassed, mo: 0.3, smile: 0.5, trem: 0.4 }, "io")); // awkward wave
  keys.push(k(1600, { rx: -0.9, ry: 4.5, rz: 1.1 }, "io"));
  keys.push(k(1608, { rx: -1.2, ry: 4.6, rz: 1.1 }, "io"));
  keys.push(k(1616, { rx: -0.9, ry: 4.5, rz: 1.1 }, "io"));
  keys.push(k(1640, { rx: -0.6, ry: 3.4, rz: 0.9, lean: 0.08, hp: 0.04, ...X.embarrassed, brow: 0.4, smile: 0.2, mo: 0.15 }, "io"));
  keys.push(k(1700, { hp: 0.08, hy: 0.2, lean: 0.1, trem: 0.7 }, "io"));
  keys.push(k(1799, { hp: 0.1, hy: -0.12, lean: 0.12, trem: 0.9, brow: 0.6 }, "io"));
  return keys;
}

/* ------------------------------- LEO --------------------------------- */
function leoKeys(): K[] {
  const keys: K[] = [];
  const hold = { lx: 1.6, ly: 3.25, lz: 1.4, lw: 1, rx: -1.6, ry: 3.25, rz: 1.4, rw: 1 };
  keys.push(k(0, { px: 8.5, pz: -0.8, yaw: -0.5, ...X.calm }));
  keys.push(k(539, { px: 8.5, pz: -0.8 }, "step"));
  keys.push(k(540, { px: 4.4, pz: -1.15, yaw: 0.4, lean: -0.1, ...hold, ...X.calm, hp: 0.05, llh: 0.05, rlh: -0.1 }));
  keys.push(k(740, { yaw: 0.12 }, "io"));
  keys.push(k(790, { yaw: 0.0, lean: -0.08 }, "io"));
  keys.push(k(840, { yaw: 0.0, lean: -0.05, ...X.calm }, "io"));
  keys.push(k(880, { yaw: 0.05, ...X.deadpan, eye: 0.8 }, "io"));
  keys.push(k(945, { yaw: 0.05, ...X.deadpan }, "io"));
  // offscreen walk across the room, then the door
  keys.push(k(1139, { px: 4.4, pz: -1.15 }, "step"));
  keys.push(k(1140, { px: -1.8, pz: 6.0, yaw: 0, lean: 0, lw: 0, rw: 0, ...X.calm, py: 0, llh: 0, rlh: 0 }));
  keys.push(k(1499, { px: -1.8, pz: 6.0 }, "lin"));
  keys.push(k(1500, { px: -1.8, pz: 6.0, yaw: 0.0 }, "lin"));
  keys.push(k(1550, { px: 0.6, pz: 12.5, yaw: 0.0 }, "io"));
  keys.push(k(1556, { px: 0.6, pz: 12.6, yaw: 0, rw: 0 }, "io"));
  keys.push(k(1562, { rw: 1, rx: -0.9, ry: 4.2, rz: 1.5 }, "io")); // reaches the lock
  keys.push(k(1568, { rx: -0.9, ry: 4.2, rz: 1.5 }, "io"));
  keys.push(k(1572, { px: 0.6, pz: 12.6 }, "io"));
  keys.push(k(1604, { px: -1.1, pz: 11.6, yaw: 0.8, lean: 0.0 }, "io"));
  keys.push(k(1604, { rw: 0 }, "io"));
  keys.push(k(1630, { px: -1.1, pz: 11.6, yaw: 2.7, ...X.deadpan }, "io"));
  keys.push(k(1650, { rw: 1, rx: -1.2, ry: 4.0, rz: 1.5 }, "io")); // gesture toward the door
  keys.push(k(1676, { rw: 1, rx: -1.5, ry: 3.8, rz: 1.3 }, "io"));
  keys.push(k(1700, { rw: 0, ...X.calm }, "io"));
  keys.push(k(1799, { yaw: 2.7 }, "io"));
  return keys;
}

/* ------------------------------ BUNTY -------------------------------- */
function buntyKeys(): K[] {
  const keys: K[] = [];
  // S1 — wrapper lift, disbelief
  keys.push(k(0, { px: 4.3, pz: -6.0, yaw: 0.05, lean: 0.35, rx: -0.5, ry: 4.35, rz: 1.65, rw: 1, lx: 0.9, ly: 3.4, lz: 0.9, lw: 1, ...X.disbelief, hp: 0.15 }));
  keys.push(k(36, { rx: -0.5, ry: 4.35, rz: 1.65, lean: 0.35 }, "io"));
  keys.push(k(70, { rx: -1.5, ry: 5.3, rz: 1.2, lean: 0.05, lx: 1.0, ly: 5.9, lz: 0.35, hp: -0.05, ...X.disbelief, mo: 0 }, "out"));
  keys.push(k(112, { rx: -1.6, ry: 5.5, rz: 1.1, lx: 1.5, ly: 3.5, lz: 0.8, lean: 0.0, ...X.annoyed }, "io"));
  keys.push(k(170, { rx: -0.7, ry: 5.4, rz: 1.5, lx: 1.9, ly: 3.0, lz: 0.3, ...X.annoyed }, "io"));
  keys.push(k(236, { rx: -0.6, ry: 5.0, rz: 1.6, lx: 1.9, ly: 3.0, lz: 0.3, ...X.annoyed }, "io"));

  // S2 — strides in, wrapper thrust, roast
  keys.push(k(239, { px: 4.3, pz: -6.0 }, "step"));
  keys.push(k(240, { px: 6.5, pz: -7.3, yaw: -1.3, lean: 0.1, hp: 0, rx: -0.9, ry: 5.1, rz: 1.6, rw: 1, lw: 0, ...X.annoyed }));
  keys.push(k(282, { px: 1.9, pz: -7.3, yaw: -1.15, lean: 0.1 }, "out"));
  keys.push(k(300, { rx: -0.4, ry: 5.1, rz: 1.9, lean: 0.12, lw: 1, lx: 1.9, ly: 3.0, lz: 0.3 }, "io"));
  keys.push(k(324, { rx: -0.2, ry: 5.0, rz: 2.0, lean: 0.15 }, "io"));
  keys.push(k(330, { rx: -1.4, ry: 5.0, rz: 1.4, lean: 0.0, ...X.disbelief }, "out")); // swatted
  keys.push(k(346, { rx: -1.0, ry: 4.3, rz: 1.3, ...X.annoyed }, "io"));
  keys.push(k(372, { rx: -1.7, ry: 4.4, rz: 1.2, lx: 1.7, ly: 4.4, lz: 1.2, ...X.annoyed, mo: 0.0 }, "io")); // open palms
  keys.push(k(392, { rx: -1.6, ry: 3.0, rz: 0.5, lx: 1.9, ly: 2.7, lz: 0.2, ...X.annoyed, eye: 0.6 }, "io")); // hand on hip
  keys.push(k(528, { rx: -1.6, ry: 3.0, rz: 0.5, lx: 1.9, ly: 2.7, lz: 0.2 }, "io"));

  // S3 — arms crossed behind the island
  keys.push(k(539, { px: 1.9, pz: -7.3 }, "step"));
  keys.push(k(540, { px: 6.8, pz: -6.0, yaw: 0.1, lean: -0.05, lx: -0.2, ly: 3.4, lz: 0.8, lw: 1, rx: 0.2, ry: 3.2, rz: 0.9, rw: 1, ...X.playful, hp: 0 }));
  keys.push(k(700, { hy: 0, lean: -0.08, ...X.playful }, "io"));
  keys.push(k(839, { ...X.playful, smirk: 0.8 }, "io"));

  // S4 — warns about water
  keys.push(k(900, { px: 6.8, pz: -6.0 }, "io"));
  keys.push(k(1038, { px: 4.6, pz: -6.1, yaw: 0.0, lx: -0.2, ly: 3.4, lz: 0.8, rx: 0.2, ry: 3.2, rz: 0.9, ...X.playful }, "io"));
  keys.push(k(1052, { rx: -1.0, ry: 5.3, rz: 1.5, lx: 1.5, ly: 3.2, lz: 0.6, lw: 1, ...X.disbelief, mo: 0 }, "out")); // stop-hand
  keys.push(k(1096, { rx: -1.0, ry: 5.0, rz: 1.5 }, "io"));
  keys.push(k(1136, { rx: -0.2, ry: 3.5, rz: 1.3, ...X.playful, smirk: 1 }, "io"));

  // S5 — leaning, slow sip, patient
  keys.push(k(1139, { px: 4.6, pz: -6.1 }, "step"));
  keys.push(k(1140, { px: -6.0, pz: -8.0, yaw: 1.0 }, "step"));
  keys.push(k(1199, { px: -6.0, pz: -8.0 }, "step"));
  keys.push(k(1200, { px: 4.3, pz: -6.2, yaw: 0.0, lean: 0.22, lx: 0.9, ly: 3.15, lz: 1.0, lw: 1, rx: -0.5, ry: 3.3, rz: 0.9, rw: 1, sip: 0, ...X.roast, smile: 0.35, smirk: 0.55, eye: 0.7 }));
  keys.push(k(1214, { sip: 0, lean: 0.25 }, "io"));
  keys.push(k(1236, { sip: 1, lean: 0.3, hp: 0.12, eye: 0.62 }, "io")); // slow sip begins
  keys.push(k(1256, { sip: 1, eye: 0.55 }, "io"));
  keys.push(k(1274, { sip: 0, lean: 0.2, hp: 0, eye: 0.8 }, "io"));
  keys.push(k(1340, { sip: 0, ...X.roast, lean: 0.2 }, "io"));
  keys.push(k(1366, { sip: 0, lean: 0.2 }, "io"));
  keys.push(k(1376, { sip: 1, lean: 0.3, hp: 0.1, eye: 0.6 }, "io")); // second sip, the silence lands
  keys.push(k(1388, { sip: 1 }, "io"));
  keys.push(k(1398, { sip: 0, lean: 0.12, hp: 0, ...X.roast }, "io"));
  keys.push(k(1498, { sip: 0, lean: 0.12, ...X.roast }, "io"));

  // S6 — beside Kabir, milk in hand, final roast
  keys.push(k(1499, { px: 4.3, pz: -6.2 }, "step"));
  keys.push(k(1500, { px: 3.2, pz: 6.7, yaw: -1.6, lean: 0.0, lx: 1.9, ly: 3.0, lz: 0.3, lw: 1, rx: -0.7, ry: 3.4, rz: 0.8, rw: 1, sip: 0, ...X.playful }));
  keys.push(k(1560, { yaw: -1.6 }, "io"));
  keys.push(k(1620, { yaw: -1.4, ...X.playful }, "io"));
  keys.push(k(1640, { yaw: -1.4, sip: 0, ...X.roast }, "io"));
  keys.push(k(1700, { yaw: -1.4, rx: -0.7, ry: 3.4, rz: 0.9 }, "io"));
  keys.push(k(1712, { rx: -1.0, ry: 4.3, rz: 1.2, lx: 1.9, ly: 3.2, lz: 0.4, ...X.roast, mo: 0 }, "io"));
  keys.push(k(1760, { rx: -1.3, ry: 5.0, rz: 1.2, ...X.roast }, "io")); // cheers
  keys.push(k(1799, { rx: -1.3, ry: 5.0, rz: 1.2 }, "io"));
  return keys;
}

/* ------------------------------- DATE -------------------------------- */
function dateKeys(): K[] {
  const keys: K[] = [];
  keys.push(k(0, { px: 0.3, pz: 16.4, yaw: PI, ...X.sweet, rx: -0.9, ry: 4.0, rz: 0.9, rw: 1, lx: 1.4, ly: 3.2, lz: 0.4, lw: 1 }));
  keys.push(k(1500, { hp: 0.1, ...X.sweet }, "io"));
  keys.push(k(1548, { hp: 0.0, ...X.sweet, mo: 0 }, "io"));
  keys.push(k(1574, { ...X.sweet, brow: 0.4 }, "io"));
  keys.push(k(1590, { ...X.sweet, smile: 0.2, brow: 0.7, eye: 1.05 }, "io")); // sees him
  keys.push(k(1602, { ...X.shock, pz: 16.4, lean: 0 }, "out"));
  keys.push(k(1616, { pz: 16.9, lean: -0.15, rx: -0.9, ry: 4.35, rz: 0.55, ...X.shock }, "out")); // recoil, hand to mouth
  keys.push(k(1640, { ...X.cringe, pz: 16.9, lean: -0.12 }, "io"));
  keys.push(k(1720, { ...X.cringe, eye: 0.8 }, "io"));
  keys.push(k(1799, { ...X.cringe, eye: 0.7, hy: 0.15 }, "io"));
  return keys;
}

export const CHAR_IDS: CharId[] = ["kabir", "leo", "bunty", "date"];

export const TRACKS: Record<CharId, Tracks> = {
  kabir: buildTracks(kabirKeys()),
  leo: buildTracks(leoKeys()),
  bunty: buildTracks(buntyKeys()),
  date: buildTracks(dateKeys()),
};

/* ------------------------------ GAZE --------------------------------- */
export type GazeTarget = "bunty" | "kabir" | "leo" | "date" | "cam" | "mirror" | "box" | "label" | "fridge" | "milk" | "door" | "floor" | "none";
export const GAZE: Record<CharId, [number, GazeTarget][]> = {
  kabir: [
    [0, "mirror"], [96, "mirror"], [108, "bunty"], [200, "bunty"], [239, "bunty"],
    [240, "bunty"], [318, "box"], [326, "bunty"], [346, "none"], [430, "mirror"], [470, "bunty"],
    [540, "mirror"], [740, "leo"], [800, "cam"], [840, "leo"], [906, "cam"], [945, "leo"], [990, "floor"], [1020, "bunty"],
    [1040, "door"], [1070, "floor"], [1100, "door"], [1132, "fridge"],
    [1166, "fridge"], [1200, "bunty"], [1500, "date"], [1580, "date"], [1640, "bunty"], [1706, "floor"],
  ],
  leo: [
    [0, "box"], [540, "kabir"], [596, "box"], [700, "box"], [706, "kabir"], [740, "kabir"], [840, "cam"], [880, "kabir"], [1140, "kabir"],
    [1500, "door"], [1580, "date"], [1620, "kabir"], [1700, "kabir"],
  ],
  bunty: [
    [0, "box"], [64, "label"], [74, "kabir"], [108, "kabir"], [150, "box"], [190, "kabir"],
    [240, "kabir"], [372, "kabir"], [392, "cam"], [440, "kabir"],
    [540, "kabir"], [740, "leo"], [800, "kabir"], [840, "leo"], [1040, "kabir"],
    [1200, "kabir"], [1236, "milk"], [1262, "kabir"], [1366, "kabir"], [1374, "milk"], [1396, "kabir"],
    [1500, "kabir"], [1580, "door"], [1640, "kabir"], [1666, "milk"], [1690, "kabir"],
  ],
  date: [
    [0, "kabir"], [1500, "door"], [1574, "kabir"], [1612, "bunty"], [1640, "milk"], [1668, "kabir"],
  ],
};

/* -------- anchors: which prop point each hand is welded to ------------ */
export type Anchor = "boxL" | "boxR" | "labelEnd" | "labelL" | "labelR" | "fridgeHandle" | "knob" | "thumb" | "none";
type AL = [number, Anchor][];
const NONE: AL = [[0, "none"]];
export const ANCHORS: Record<CharId, { L: AL; R: AL }> = {
  leo: {
    L: [[0, "none"], [540, "boxL"], [780, "labelL"], [1140, "none"]],
    R: [[0, "none"], [540, "boxR"], [594, "labelEnd"], [738, "labelR"], [1140, "none"], [1560, "thumb"], [1568, "knob"], [1604, "none"]],
  },
  kabir: { L: NONE, R: [[0, "none"], [1168, "fridgeHandle"], [1184, "none"]] },
  bunty: { L: NONE, R: NONE },
  date: { L: NONE, R: NONE },
};

export function stepAt<T>(list: [number, T][], f: number): T {
  let v = list[0][1];
  for (const [ff, val] of list) if (f >= ff) v = val;
  return v;
}

/* ------------------------- particle intensity ------------------------- */
export const sweatAmount = (f: number) => (f < 928 ? 0 : f < 1140 ? 1 : f < 1500 ? 0.8 : 0.6);
export const steamEars = (f: number) => (f >= 942 && f < 1140 ? 1 : 0);
export const steamMouth = (f: number) => (f >= 1690 ? 1 : 0);
