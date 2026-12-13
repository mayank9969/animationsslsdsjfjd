/**
 * Pose curves: gaze (eyes lead head), expressions, hand keys (free or following prop paths), posture, blinks.
 * All pure functions of time -> seeking to any frame reproduces the right pose.
 */
import { clamp, curve, lerp, lerp3, smooth, wobble, type Key, type V3 } from "../math";
import type { ShapeName } from "../scene/characters";
import { H, HEAD, SEAT, KABIR_WALLET, LEO_GLASS_REST, RIYA_GLASS_REST, LEO_WALLET, CARD_SLOT } from "./layout";
import { folderPos, leoGlass, riyaGlass } from "./propsTrack";

export type CharId = "leo" | "kabir" | "riya";

/* ---------------------------------- gaze ---------------------------------- */
export type GazeId = "leo" | "kabir" | "riya" | "window" | "receipt" | "folder" | "wallet" | "leoGlass" | "riyaGlass" | "card" | "note" | "leoWallet" | "bill" | "lapKabir" | "phone" | "sideDown";
export function gazePos(id: GazeId, t: number): V3 {
  const f = folderPos(t);
  switch (id) {
    case "leo": return HEAD.leo; case "kabir": return HEAD.kabir; case "riya": return HEAD.riya;
    case "window": return [2.4, 1.55, 2.4];
    case "receipt": return [f[0] + 0.105, H + 0.02, f[2] + 0.04];
    case "folder": return [f[0], H + 0.03, f[2]];
    case "bill": return [f[0] + 0.15, H + 0.03, f[2] + 0.06];
    case "wallet": return [KABIR_WALLET[0] + 0.08, H + 0.03, KABIR_WALLET[2] + 0.11];
    case "leoGlass": return [LEO_GLASS_REST[0], H + 0.1, LEO_GLASS_REST[2]];
    case "riyaGlass": return [RIYA_GLASS_REST[0], H + 0.1, RIYA_GLASS_REST[2]];
    case "card": return [0.52, 1.08, -0.2];
    case "note": return [f[0] - 0.11, H + 0.03, f[2] + 0.03];
    case "leoWallet": return [LEO_WALLET[0], H + 0.02, LEO_WALLET[2]];
    case "lapKabir": return [0.1, 0.8, -0.3];
    case "phone": return [0.36, H + 0.02, -0.2];
    case "sideDown": return [-0.3, 0.9, 0.1];
  }
}
const GAZE: Record<CharId, [number, GazeId][]> = {
  leo: [[0, "leoGlass"], [0.55, "receipt"], [3.0, "kabir"], [5.0, "receipt"], [5.85, "kabir"], [13.2, "kabir"], [18.1, "riya"], [18.8, "kabir"], [20.6, "riya"], [23.6, "kabir"], [27.2, "leoWallet"], [28.4, "leoWallet"], [29.3, "leoWallet"], [30.4, "note"], [31.2, "kabir"], [32.2, "folder"], [32.9, "kabir"], [36.7, "riya"], [37.7, "wallet"], [38.9, "kabir"], [44.05, "kabir"], [44.95, "bill"], [45.9, "leoGlass"], [47.4, "kabir"]],
  kabir: [[0, "riya"], [0.45, "leo"], [1.7, "folder"], [2.1, "leo"], [3.3, "riya"], [3.9, "leo"], [5.9, "riya"], [6.9, "leo"], [9.1, "riya"], [10.0, "leo"], [11.0, "folder"], [11.8, "leo"], [14.0, "leo"], [17.6, "riya"], [18.3, "leo"], [20.7, "riya"], [24.3, "riya"], [25.2, "sideDown"], [26.5, "phone"], [27.4, "leo"], [28.6, "leoWallet"], [31.4, "folder"], [33.2, "folder"], [34.6, "leo"], [36.5, "riya"], [37.75, "wallet"], [40.8, "wallet"], [41.9, "card"], [42.8, "riya"], [43.6, "card"], [44.1, "leo"], [44.8, "riya"], [45.15, "bill"], [46.3, "bill"], [46.75, "riya"], [47.4, "leo"]],
  riya: [[0, "window"], [5.7, "leo"], [7.6, "folder"], [9.75, "kabir"], [11.5, "leo"], [13.55, "leo"], [15.9, "kabir"], [18.9, "folder"], [20.0, "folder"], [21.5, "kabir"], [26.4, "folder"], [28.2, "leoWallet"], [29.6, "note"], [31.2, "kabir"], [32.6, "leo"], [34.6, "kabir"], [36.0, "wallet"], [38.4, "kabir"], [41.3, "wallet"], [42.4, "card"], [43.1, "kabir"], [44.55, "leo"], [45.3, "bill"], [46.6, "kabir"], [47.3, "leo"]],
};

export interface GazeOut { eye: V3; head: V3 }
export function gazeAt(c: CharId, t: number): GazeOut {
  const keys = GAZE[c]; let i = 0;
  for (let k = 0; k < keys.length; k++) if (keys[k][0] <= t) i = k;
  const cur = keys[i], prev = keys[Math.max(0, i - 1)];
  const pc = gazePos(cur[1], t), pp = gazePos(prev[1], t);
  const eU = smooth((t - cur[0]) / 0.13), hU = smooth((t - cur[0] - 0.1) / 0.5);
  return { eye: lerp3(pp, pc, eU), head: lerp3(pp, pc, hU) };
}

/* ------------------------------- expressions ------------------------------- */
interface Ex { lt: number; lb: number; by: [number, number]; ba: [number, number]; smile: number; smirk: number }
const E = (lt: number, lb: number, by: [number, number], ba: [number, number], smile: number, smirk: number): Ex => ({ lt, lb, by, ba, smile, smirk });
export const EXPR: Record<string, Ex> = {
  flat: E(0.24, 0, [-0.002, -0.002], [0, 0], 0, 0), dry: E(0.28, 0.05, [0, 0.006], [0.03, -0.02], 0.05, 0.35), smirkL: E(0.26, 0.08, [0.002, 0.008], [0.05, -0.03], 0.2, 0.6),
  charm: E(0.1, 0.05, [0.006, 0.006], [0.02, 0.02], 0.8, 0.1), pressure: E(0.14, 0.1, [-0.004, -0.004], [-0.12, -0.12], 0.55, 0), worry: E(0.05, 0, [0.012, 0.012], [0.28, 0.28], 0.28, 0),
  stiff: E(0.12, 0.16, [0.004, 0.002], [0.1, 0.05], 0.32, -0.1), nervous: E(0.04, 0, [0.01, 0.01], [0.3, 0.3], 0.05, 0), embarrassed: E(0.3, 0.06, [0.004, 0.004], [0.4, 0.4], -0.15, 0),
  caught: E(0.18, 0.04, [0.006, 0.006], [0.35, 0.35], -0.1, 0), quiet: E(0.28, 0.02, [0, 0], [0.3, 0.3], -0.12, 0), resigned: E(0.34, 0.04, [-0.004, -0.004], [0.2, 0.2], 0, -0.2),
  sheepish: E(0.32, 0.1, [0, 0], [0.25, 0.25], 0.15, 0.3), relaxed: E(0.18, 0.06, [0.002, 0.002], [0, 0], 0.3, 0), attentive: E(0.06, 0, [0.008, 0.008], [0.05, 0.05], 0.05, 0),
  surprised: E(0, 0, [0.02, 0.02], [0.1, 0.1], 0, 0), skeptical: E(0.2, 0.08, [0.022, -0.004], [-0.04, -0.12], -0.08, -0.1), waiting: E(0.14, 0.02, [0.006, 0.006], [0.02, 0.02], 0, 0),
  browUp: E(0.1, 0.02, [0.032, -0.002], [0, -0.1], 0.1, 0.4), amused: E(0.18, 0.1, [0.012, 0.006], [0, 0], 0.5, 0.6),
};
const EXPR_KEYS: Record<CharId, [number, string][]> = {
  leo: [[0, "flat"], [5.2, "dry"], [9.0, "flat"], [13.3, "dry"], [18.0, "flat"], [27.0, "flat"], [32.4, "dry"], [36.0, "flat"], [44.0, "dry"], [45.8, "smirkL"], [47.4, "smirkL"]],
  kabir: [[0, "charm"], [0.5, "pressure"], [4.9, "charm"], [5.7, "worry"], [8.8, "charm"], [9.5, "pressure"], [11.5, "charm"], [14.5, "stiff"], [18, "stiff"], [20.6, "nervous"], [24.3, "charm"], [25.5, "nervous"], [27.0, "embarrassed"], [32, "embarrassed"], [36.4, "nervous"], [38.4, "caught"], [42.6, "quiet"], [44.4, "resigned"], [46.4, "resigned"], [47.3, "sheepish"]],
  riya: [[0, "relaxed"], [5.6, "attentive"], [13.5, "surprised"], [14.4, "attentive"], [16.5, "skeptical"], [24, "skeptical"], [29, "attentive"], [36, "skeptical"], [39, "waiting"], [44.5, "browUp"], [46.4, "amused"]],
};
export function exprAt(c: CharId, t: number): Ex {
  const k = EXPR_KEYS[c]; let i = 0;
  for (let j = 0; j < k.length; j++) if (k[j][0] <= t) i = j;
  const cur = EXPR[k[i][1]], prev = EXPR[k[Math.max(0, i - 1)][1]]; const u = smooth((t - k[i][0]) / 0.4);
  return { lt: lerp(prev.lt, cur.lt, u), lb: lerp(prev.lb, cur.lb, u), by: [lerp(prev.by[0], cur.by[0], u), lerp(prev.by[1], cur.by[1], u)], ba: [lerp(prev.ba[0], cur.ba[0], u), lerp(prev.ba[1], cur.ba[1], u)], smile: lerp(prev.smile, cur.smile, u), smirk: lerp(prev.smirk, cur.smirk, u) };
}

/** Deterministic blinks (seconds), plus small hand-picked ones at emotional beats. */
const BLINKS: Record<CharId, number[]> = {
  leo: [2.2, 6.9, 12.0, 16.4, 21.3, 26.2, 31.4, 35.2, 40.1, 43.6, 45.6, 47.5],
  kabir: [1.9, 4.3, 8.2, 12.4, 15.7, 19.2, 22.9, 26.3, 26.9, 30.8, 34.1, 38.6, 42.1, 45.2, 47.0],
  riya: [3.1, 8.6, 12.3, 17.9, 22.2, 27.5, 33.3, 38.0, 41.8, 46.0],
};
export function blinkAt(c: CharId, t: number): number {
  let b = 0;
  for (const s of BLINKS[c]) { const x = (t - s) / 0.15; if (x > 0 && x < 1) b = Math.max(b, 1 - Math.abs(x * 2 - 1)); }
  return b;
}

/* --------------------------------- posture --------------------------------- */
const LEAN: Record<CharId, Key[]> = {
  leo: [[0, 0.1], [0.8, 0.19], [2.9, 0.19], [3.3, 0.09], [27.4, 0.09], [28.2, 0.2], [31.2, 0.2], [31.8, 0.1], [32.2, 0.2], [34.3, 0.27], [34.8, 0.09], [45.8, 0.09], [46.5, 0.17], [47.3, 0.17], [47.9, 0.1]],
  kabir: [[0, 0.12], [0.3, 0.22], [1.7, 0.22], [2.4, 0.12], [9.8, 0.12], [10.5, 0.28], [12.8, 0.28], [13.5, 0.12], [24, 0.1], [26, 0.06], [28, 0.06], [38, 0.12], [40.2, 0.26], [42.5, 0.2], [45, 0.2], [45.6, 0.3], [46.3, 0.3], [47.2, 0.14]],
  riya: [[0, 0.05], [3.5, 0.05], [4, 0.13], [5, 0.07], [36.3, 0.07], [37, 0.17], [39.5, 0.17], [40, 0.07]],
};
const TWIST: Record<CharId, Key[]> = {
  leo: [[0, 0]], kabir: [[0, 0], [10.2, 0], [10.7, -0.32], [12.8, -0.32], [13.4, 0], [40, 0], [40.5, 0.12], [43, 0.12], [43.6, 0]], riya: [[0, 0]],
};
const HEADPITCH: Record<CharId, Key[]> = {
  leo: [[0, 0], [45.5, 0]], kabir: [[0, 0], [25.2, 0], [25.6, -0.12], [27.4, -0.14], [28, 0], [45.2, 0], [45.45, -0.18], [46.1, -0.2], [46.7, -0.05], [47.2, -0.12]], riya: [[0, 0]],
};

/* ---------------------------------- hands ---------------------------------- */
export interface Ref { prop: "folder" | "leoGlass" | "riyaGlass"; off: V3 }
export interface HK { t: number; p: V3 | Ref; yaw: number; pitch: number; roll: number; shape: ShapeName }
const K = (t: number, p: V3 | Ref, yaw = 0, pitch = 0, roll = 0, shape: ShapeName = "rest"): HK => ({ t, p, yaw, pitch, roll, shape });
const F = (prop: Ref["prop"], off: V3): Ref => ({ prop, off });
const P = (x: number, y: number, z: number): V3 => [x, y, z];

function resolve(p: V3 | Ref, t: number): V3 {
  if (Array.isArray(p)) return p;
  if (p.prop === "folder") { const f = folderPos(t); return [f[0] + p.off[0], f[1] + p.off[1], f[2] + p.off[2]]; }
  if (p.prop === "leoGlass") {
    const g = leoGlass(t), c = Math.cos(g.tilt), s = Math.sin(g.tilt);
    return [g.pos[0] + p.off[0], g.pos[1] + p.off[1] * c, g.pos[2] + p.off[1] * s];
  }
  const g = riyaGlass(t); return [g[0] + p.off[0], g[1] + p.off[1], g[2] + p.off[2]];
}

// Final card resting place (on the receipt, lower right) -> pinch contact so the card lands exactly there.
const CARD_YAW = 0.2;
const FOLDER_END: V3 = [0.02, H, -0.16];
const CARD_CENTER: V3 = [FOLDER_END[0] + 0.155, FOLDER_END[1] + 0.0178, FOLDER_END[2] + 0.085];
export const CARD_FINAL_CONTACT: V3 = [CARD_CENTER[0] + 0.02 * Math.sin(CARD_YAW), CARD_CENTER[1], CARD_CENTER[2] + 0.02 * Math.cos(CARD_YAW)];
const NOTE_CENTER: V3 = [-0.2 - 0.11, H + 0.0143, -0.16 + 0.03];
const NOTE_CONTACT: V3 = [NOTE_CENTER[0] + 0.02 * Math.sin(0.06), NOTE_CENTER[1], NOTE_CENTER[2] + 0.02 * Math.cos(0.06)];
const REST_KL = P(0.36, H, -0.4), REST_KR = P(-0.06, H, -0.4), REST_LL = P(-0.52, H, -0.33), REST_LR = P(-0.84, H, -0.21), REST_RR = P(0.93, H, -0.34);

const GRASP_R = -Math.PI / 2;
export const HANDS: Record<CharId, { L: HK[]; R: HK[] }> = {
  kabir: {
    L: [
      K(0, REST_KL, -0.3), K(0.3, REST_KL, -0.3), K(0.55, P(0.4, H + 0.05, -0.12), -1.45, 0, 0, "flat"),
      K(0.78, F("folder", [0.23, 0.013, 0]), -1.45, 0, 0, "flat"), K(1.55, F("folder", [0.23, 0.013, 0]), -1.45, 0, 0, "flat"),
      K(1.95, P(0.45, H + 0.06, -0.2), -1.2, 0, 0, "flat"), K(2.8, REST_KL, -0.3),
      K(38.8, REST_KL, -0.3), K(39.7, P(0.68, H + 0.13, -0.3), 0, 0, 0, "open"), K(40.5, P(0.72, H + 0.085, -0.22), 0, 0, 0, "open"), K(41.12, P(0.722, H + 0.075, -0.19), 0, 0, 0, "open"),
      K(41.35, P(CARD_SLOT[0], CARD_SLOT[1], CARD_SLOT[2] + 0.02), 0, 0, 0, "pinch"),
      K(41.95, P(0.722, H + 0.03, -0.04), 0, 0.1, 0, "pinch"), K(42.7, P(0.52, 1.06, -0.24), 0.25, 1.1, 0, "pinch"), K(45.0, P(0.52, 1.05, -0.24), 0.25, 1.1, 0, "pinch"),
      K(45.62, [CARD_FINAL_CONTACT[0], H + 0.1, CARD_FINAL_CONTACT[2]], CARD_YAW, 0, 0, "pinch"),
      K(46.1, CARD_FINAL_CONTACT, CARD_YAW, 0, 0, "pinch"), K(46.22, [CARD_FINAL_CONTACT[0], H + 0.03, CARD_FINAL_CONTACT[2]], CARD_YAW, 0, 0, "pinch"),
      K(46.55, [CARD_FINAL_CONTACT[0] + 0.02, H + 0.08, CARD_FINAL_CONTACT[2] - 0.12], CARD_YAW, 0, 0, "open"), K(47.2, REST_KL, -0.3),
    ],
    R: [
      K(0, REST_KR, 0.2), K(10.3, REST_KR, 0.2), K(10.95, P(-0.17, H + 0.08, -0.17), 0.1, 0.1, 0, "tap"), K(11.22, P(-0.17, H + 0.016, -0.17), 0.1, 0, 0, "tap"), K(11.4, P(-0.17, H + 0.055, -0.17), 0.1, 0.1, 0, "tap"),
      K(11.9, P(-0.2, H + 0.0155, -0.26), 0.15, 0, 0, "rest"), K(13.6, P(-0.2, H + 0.0155, -0.26), 0.15, 0, 0, "rest"), K(14.4, REST_KR, 0.2),
      K(25.0, REST_KR, 0.2), K(25.7, P(-0.02, 1.0, -0.42), 0.3, 0.35, 2.4, "open"), K(26.3, P(0.0, 1.03, -0.4), 0.3, 0.4, 2.5, "open"), K(26.9, P(-0.02, 0.99, -0.42), 0.3, 0.35, 2.4, "open"), K(27.7, REST_KR, 0.2),
    ],
  },
  leo: {
    L: [
      K(0, REST_LL, 0.35), K(27.3, REST_LL, 0.35), K(27.95, P(-0.6, 0.92, -0.47), 0, 0.9, Math.PI, "open"), K(28.3, P(-0.6, 0.93, -0.46), 0, 0.9, Math.PI, "grasp"),
      K(28.62, P(-0.68, H + 0.1, -0.3), 0, 0, 0, "pinch"), K(28.95, P(LEO_WALLET[0] - 0.075, H + 0.012, LEO_WALLET[2]), 0, 0, 0, "pinch"), K(29.1, P(-0.665, H + 0.05, -0.28), 0, 0, 0, "open"),
      K(29.3, P(-0.665, H + 0.0148, -0.35), 0, 0, 0, "pinch"), K(29.62, P(-0.62, H + 0.02, -0.2), 0.05, 0, 0, "pinch"), K(30.15, P(-0.46, H + 0.08, -0.12), 0.06, 0, 0, "pinch"),
      K(30.78, [NOTE_CONTACT[0], H + 0.045, NOTE_CONTACT[2]], 0.06, 0, 0, "pinch"), K(31.0, NOTE_CONTACT, 0.06, 0, 0, "pinch"), K(31.16, [NOTE_CONTACT[0], H + 0.035, NOTE_CONTACT[2]], 0.06, 0, 0, "open"),
      K(31.7, REST_LL, 0.35), K(32.25, P(-0.47, H + 0.03, -0.18), 1.45, 0, 0, "flat"), K(32.58, F("folder", [-0.23, 0.013, 0]), 1.45, 0, 0, "flat"),
      K(34.15, F("folder", [-0.23, 0.013, 0]), 1.45, 0, 0, "flat"), K(34.55, P(-0.4, H + 0.04, -0.2), 1.2, 0, 0, "flat"), K(35.3, REST_LL, 0.35),
    ],
    R: [
      K(0, REST_LR, 0.2), K(46.0, REST_LR, 0.2), K(46.22, P(-0.95, H + 0.07, -0.2), 0, 0, -1.5, "open"),
      K(46.45, F("leoGlass", [0, 0.065, 0]), 0, 0, GRASP_R, "grasp"), K(47.55, F("leoGlass", [0, 0.065, 0]), 0, 0, GRASP_R, "grasp"),
      K(47.82, P(-0.95, H + 0.07, -0.2), 0, 0, -1.5, "open"),
    ],
  },
  riya: {
    L: [K(0, P(1.0, H, 0.14), -1.0, 0, 0, "rest"), K(21.0, P(1.0, H, 0.14), -1.0, 0, 0, "rest"), K(21.6, P(0.97, H, 0.12), -0.9, 0, 0, "flat")],
    R: [
      K(0, REST_RR, -0.6), K(3.5, REST_RR, -0.6), K(3.85, P(0.9, H + 0.07, -0.27), 0.5, 0, -1.5, "open"),
      K(4.08, F("riyaGlass", [0, 0.065, 0]), 0.5, 0, GRASP_R, "grasp"), K(17.35, F("riyaGlass", [0, 0.065, 0]), 0.5, 0, GRASP_R, "grasp"),
      K(17.72, P(0.9, H + 0.07, -0.27), 0.5, 0, -1.5, "open"), K(18.5, REST_RR, -0.6), K(20.9, REST_RR, -0.6), K(21.5, P(0.9, H, -0.3), -0.4, 0, 0, "rest"),
      K(36.3, P(0.9, H, -0.3), -0.4, 0, 0, "rest"), K(36.95, P(0.75, H + 0.075, -0.12), -0.95, -0.3, 0, "point"), K(39.3, P(0.75, H + 0.075, -0.12), -0.95, -0.3, 0, "point"), K(39.9, REST_RR, -0.6),
    ],
  },
};

export interface HandPose { contact: V3; yaw: number; pitch: number; roll: number; shapeA: ShapeName; shapeB: ShapeName; u: number }
export function handAt(c: CharId, side: "L" | "R", t: number): HandPose {
  const ks = HANDS[c][side];
  if (t <= ks[0].t) return { contact: resolve(ks[0].p, t), yaw: ks[0].yaw, pitch: ks[0].pitch, roll: ks[0].roll, shapeA: ks[0].shape, shapeB: ks[0].shape, u: 0 };
  const last = ks[ks.length - 1];
  if (t >= last.t) return { contact: resolve(last.p, t), yaw: last.yaw, pitch: last.pitch, roll: last.roll, shapeA: last.shape, shapeB: last.shape, u: 0 };
  let i = 0; while (i < ks.length - 2 && ks[i + 1].t <= t) i++;
  const a = ks[i], b = ks[i + 1]; const u = smooth((t - a.t) / (b.t - a.t));
  return { contact: lerp3(resolve(a.p, t), resolve(b.p, t), u), yaw: lerp(a.yaw, b.yaw, u), pitch: lerp(a.pitch, b.pitch, u), roll: lerp(a.roll, b.roll, u), shapeA: a.shape, shapeB: b.shape, u };
}

/* --------------------------- body assembly helpers --------------------------- */
export interface BodyOut { lean: number; twist: number; headPitch: number; headYaw: number; headRoll: number; breath: number; sway: number; gazeX: number; gazeY: number }
export function bodyAt(c: CharId, t: number): BodyOut {
  const seat = SEAT[c], g = gazeAt(c, t);
  const origin: V3 = [HEAD[c][0], HEAD[c][1], HEAD[c][2]];
  const toLocal = (p: V3) => {
    const dx = p[0] - origin[0], dy = p[1] - origin[1], dz = p[2] - origin[2], cy = Math.cos(seat.yaw), sy = Math.sin(seat.yaw);
    const lx = dx * cy - dz * sy, lz = dx * sy + dz * cy; return { yaw: Math.atan2(lx, lz), pitch: Math.atan2(dy, Math.hypot(lx, lz)) };
  };
  const eh = toLocal(g.head), ee = toLocal(g.eye);
  const lean = curve(LEAN[c], t) + wobble(t * 0.6, c.length) * 0.012;
  const twist = clamp((c === "riya" ? 0.4 : 0.22) * eh.yaw, -0.6, 0.6) + curve(TWIST[c], t);
  const headYawT = clamp(0.78 * eh.yaw, -1.0, 1.0);
  const headPitchT = clamp(0.55 * eh.pitch, -0.45, 0.4) + curve(HEADPITCH[c], t);
  const phase = c === "leo" ? 0 : c === "kabir" ? 1.7 : 3.1;
  const breath = 0.006 * Math.sin((t / 3.8) * Math.PI * 2 + phase) + (c === "kabir" ? -0.014 * Math.exp(-Math.pow((t - 45.7) / 0.28, 2)) : 0);
  return {
    lean, twist, headYaw: headYawT - twist, headPitch: headPitchT + lean * 0.95, headRoll: wobble(t * 0.5, phase) * 0.015 - clamp(eh.yaw, -1, 1) * 0.03, breath,
    sway: wobble(t * 0.4, phase + 2) * 0.01, gazeX: clamp((ee.yaw - headYawT) / 0.5, -1, 1), gazeY: clamp((ee.pitch - headPitchT) / 0.35, -1, 1),
  };
}
