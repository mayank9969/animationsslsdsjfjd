/* ------------------------------------------------------------------ *
 *  THE SCRIPT: timing, dialogue cues, acting keys, camera coverage.   *
 *  All times are seconds @ 30 fps. Edit here (or in the cue editor).  *
 * ------------------------------------------------------------------ */
import { Ease, Key, Pose } from "./rig";
import type { Econ, Lang } from "./textures";

export const FPS = 30;
export const DURATION = 48;
export const TOTAL_FRAMES = FPS * DURATION;

/* ----------------------------- dialogue ----------------------------- */
export type Speaker = "leo" | "kabir" | "g1" | "bunty" | "g3";

export interface Cue {
  id: string;
  speaker: Speaker;
  start: number;
  end: number;
  hi: string;
  en: string;
  vo?: boolean; // voice-over: no lip movement
  amp?: number; // mouth amplitude (whisper < 1)
}

export const DEFAULT_CUES: Cue[] = [
  { id: "c1", speaker: "leo", start: 0.4, end: 4.5, vo: true,
    hi: "Flat aaya, toh Kabir mere hi darwaaze pe entry fee le raha tha.",
    en: "I got home and found Kabir charging people to enter my apartment." },
  { id: "c2", speaker: "kabir", start: 5.5, end: 9.2,
    hi: "Scan karo bhai. Game night ki entry do sau rupaye.",
    en: "Scan to get in. Game night is ten bucks each." },
  { id: "c3", speaker: "kabir", start: 10.9, end: 14.5, amp: 0.55,
    hi: "Teen se chhe sau aa gaye. Shaant reh, aadha tera.",
    en: "I got thirty bucks from the three of them. Keep quiet—we'll split it." },
  { id: "c4", speaker: "leo", start: 15.4, end: 18.0,
    hi: "Kabir… lease pe naam kiska hai?",
    en: "Kabir… whose name is on the lease?" },
  { id: "c5", speaker: "kabir", start: 19.1, end: 21.0,
    hi: "Tera. Par game night toh meri hai.",
    en: "Yours. But it's my game night." },
  { id: "c6", speaker: "leo", start: 24.9, end: 28.6,
    hi: "Entry free hai. Kabir, sabke paise wapas kar.",
    en: "There's no entry fee. Kabir, refund everyone." },
  { id: "c7", speaker: "kabir", start: 29.5, end: 32.2,
    hi: "Theek hai. Teenon ko refund kar raha hoon.",
    en: "Fine. I'm refunding all three." },
  { id: "c8", speaker: "g1", start: 32.5, end: 33.6,
    hi: "Haan, aa gaya.", en: "Got it." },
  { id: "c9", speaker: "leo", start: 38.7, end: 41.0,
    hi: "Ab game night free. Andar aao.",
    en: "Game night's free now. Come on in." },
  { id: "c10", speaker: "bunty", start: 41.5, end: 43.1,
    hi: "Host bhi tu hi hai, tycoon.",
    en: "You're still the host, tycoon." },
];

export const SPEAKER_NAME: Record<Speaker, string> = { leo: "LEO", kabir: "KABIR", g1: "GUEST 1", bunty: "BUNTY", g3: "GUEST 3" };

/* ------------------------------- sfx ------------------------------- */
export interface Sfx { t: number; type: "pay" | "lock" | "latch" | "refund" }
export const TAPS = [30.85, 33.0, 35.15];
export const CONFIRM = TAPS.map((t) => t + 0.3);
export const PAY_T = 1.25; // guest 1 pays (the other two already paid)
export const LOCK_T = 23.1;
export const SFX: Sfx[] = [
  { t: PAY_T, type: "pay" },
  { t: LOCK_T, type: "lock" },
  { t: 23.75, type: "latch" },
  ...CONFIRM.map((t) => ({ t, type: "refund" as const })),
];

/* --------------------------- economy / UI --------------------------- */
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function econ(t: number, lang: Lang): Econ {
  const paid = 2 + (t >= PAY_T + 0.3 ? 1 : 0);
  const refunded = CONFIRM.filter((c) => t >= c).length;
  let toastIdx = -1, toastA = 0;
  CONFIRM.forEach((c, i) => {
    if (t >= c && t < c + 1.9) {
      toastIdx = i;
      toastA = Math.min(clamp01((t - c) / 0.18), clamp01((c + 1.9 - t) / 0.3));
    }
  });
  const nextTap = TAPS.findIndex((tp) => t < tp + 0.3);
  const activeIdx = t > 28.8 ? (nextTap < 0 ? -1 : nextTap) : -1;
  let pressed = 0;
  TAPS.forEach((tp) => { if (t >= tp - 0.05 && t < tp + 0.3) pressed = Math.max(pressed, clamp01(1 - Math.abs(t - (tp + 0.1)) / 0.2)); });
  const guestState = (["paying", "paid", "paid"] as const).map((s, i) => {
    if (t >= CONFIRM[i] + 0.1) return "refunded";
    if (i === 0 && t < PAY_T + 0.3) return "paying";
    return s === "paying" ? "paid" : s;
  }) as Econ["guestState"];
  return {
    lang, paid, refunded, collected: paid - refunded, activeIdx, pressed, toastIdx, toastA,
    guestState, guestFlash: CONFIRM.map((c) => Math.max(0, t - c - 0.1)),
    freeStamp: clamp01((t - 36.6) / 0.35), t,
  };
}

/* ----------------------- key + helpers for acting ----------------------- */
const k = (t: number, o: Partial<Pose>, e?: Ease): Key => ({ t, e, ...o });

/* ---------------------------------- LEO ---------------------------------- */
export const LEO_KEYS: Key[] = [
  // arrives from the stair landing, juice box in right hand, eyes locked on the sign
  k(0, { x: 1.8, z: -4.6, yaw: 0, Rf: 14, Ro: 8, Re: 78, Lf: 0, Lo: 6, Le: 14, gx: 0, gy: 0.1, hp: 2, smile: 0.28, brow: 0.1 }),
  k(2.2, { x: 1.8, z: -2.4 }, "l"),
  k(3.7, { x: 1.5, z: -1.6 }, "l"),
  k(4.8, { x: 1.3, z: -1.3 }),
  k(1.8, { yaw: 0 }), k(3.0, { yaw: -45 }), k(4.6, { yaw: -88 }),
  k(1.2, { gx: 0 }), k(1.45, { gx: -0.95 }, "q"), k(1.9, { hy: -26, hp: 5 }), k(2.9, { gx: -0.95, hy: -22 }),
  k(3.3, { gx: 0.15, hy: -14, brow: -0.15, smile: 0.08, eye: 0.88 }, "q"),
  k(4.8, { hy: 0, hp: 0 }),
  // OTS listening
  k(5.5, { gx: 0, hr: 0, smile: 0.05, brow: -0.1 }),
  k(7.2, { hr: -3 }), k(7.7, { gx: -0.9, hy: -10 }, "q"), k(8.7, { gx: 0, hy: 0, brow: 0.2, bAsym: 0.6, hr: -4 }),
  k(9.6, { bAsym: 0.2 }),
  // pulled half a step aside
  k(10.0, { x: 1.3, z: -1.3, yaw: -88 }),
  k(11.0, { x: 0.85, z: -1.0, yaw: -92 }),
  k(10.4, { gx: 0.1, hy: 0, hp: 0 }), k(11.4, { hr: -5, gx: -0.3 }),
  // little sip
  k(12.2, { Rf: 14, Re: 78 }),
  k(12.9, { Rf: 62, Re: 112, hp: -6 }, "s"),
  k(13.5, { Rf: 62, Re: 112, hp: -6 }),
  k(14.0, { Rf: 56, Re: 105, hp: -2 }),
  k(14.2, { gx: -0.4, brow: 0.0 }),
  // lowers the juice box, reads the plaque, asks the question
  k(14.9, { Rf: 56, Re: 105 }),
  k(15.5, { Rf: 8, Re: 62, hp: 3, gx: 0, brow: -0.2, smile: 0.0, eye: 0.9 }),
  k(15.5, { hy: 0, hr: 0 }),
  k(16.0, { gx: -1, hy: 0 }, "q"),
  k(16.3, { hy: -34, twist: -10 }),
  k(17.0, { gx: -0.9 }),
  k(17.25, { gx: 0.1, hy: 0, twist: 0 }, "q"),
  k(18.0, { gx: 0.1, brow: -0.25 }),
  // to the door
  k(21.0, { x: 0.85, z: -1.0, yaw: -92 }),
  k(22.0, { x: 1.0, z: -1.42, yaw: -178 }),
  k(21.2, { gx: 0.1, hy: 0, brow: 0 }), k(21.8, { gx: -0.4, hy: -20 }), k(22.6, { gx: 0, hy: 0, hp: 5 }),
  k(21.4, { Lf: 0, Lo: 6, Le: 14 }),
  k(22.0, { Lf: 40, Le: 60 }, "s"),
  k(22.5, { Lf: 78, Lo: 6, Le: 22 }, "s"),
  k(23.3, { Lf: 78, Le: 22 }),
  k(23.7, { Lf: 40, Le: 60 }, "s"),
  k(23.95, { Lf: 70, Lo: 4, Le: 32 }, "s"), // hand to lever
  k(24.2, { Lf: 70, Le: 32 }),
  k(24.7, { Lf: 85, Lo: 4, Le: 10 }, "s"), // push door
  k(25.5, { Lf: 20, Lo: 8, Le: 30 }, "s"),
  k(24.3, { x: 1.0, z: -1.42 }),
  k(25.4, { x: 1.38, z: -1.28 }),
  k(24.2, { yaw: -178 }), k(25.4, { yaw: -80 }, "s"),
  k(24.4, { hy: 0, gx: 0 }), k(25.2, { hy: 18, gx: 0.6 }, "q"), k(25.9, { hy: 0, gx: 0.2 }),
  // "Entry free hai" - open palms, calm; then points to refund
  k(25.6, { Rf: 8, Re: 62 }),
  k(26.1, { Rf: 38, Ro: 36, Re: 52 }, "o"),
  k(26.9, { Rf: 38, Ro: 36, Re: 52 }),
  k(27.5, { Rf: 8, Re: 62 }, "s"),
  k(26.9, { Lf: 52, Lo: 30, Le: 38 }, "o"), k(27.8, { Lf: 30, Lo: 20, Le: 40 }, "s"),
  k(26.0, { smile: 0.5, brow: 0.25, eye: 1 }), k(28.6, { smile: 0.3, brow: 0.05 }),
  k(28.2, { Lf: 12, Lo: 6, Le: 14 }),
  // watches refunds
  k(29.5, { hy: 22, gx: 0.3 }), k(31.0, { gx: 0.5 }), k(34.5, { gx: 0.4 }),
  k(36.3, { hy: 4, gx: 0.2, smile: 0.4 }),
  // invites everyone in with the juice box hand
  k(37.5, { yaw: -80 }),
  k(38.3, { yaw: -100, Rf: 8, Re: 62, smile: 0.5, brow: 0.2 }, "s"),
  k(38.6, { Rf: 34, Ro: 20, Re: 80 }, "o"),
  k(39.4, { Rf: 66, Ro: 38, Re: 18 }, "o"),
  k(40.6, { Rf: 66, Ro: 38, Re: 18 }),
  k(41.4, { Rf: 12, Ro: 8, Re: 70 }, "s"),
  k(38.4, { x: 1.38, z: -1.28 }), k(41.8, { x: 1.38, z: -1.28 }),
  k(38.6, { hy: -20, gx: -0.5 }), k(41.2, { hy: 0, gx: 0 }),
  // follows them in, last
  k(41.8, { yaw: -100 }),
  k(42.4, { yaw: -150 }),
  k(43.4, { x: 0.45, z: -1.75, yaw: -178 }, "l"),
  k(44.0, { x: 0.25, z: -2.6 }, "l"),
  k(44.8, { x: 0.15, z: -3.5, yaw: -178 }, "l"),
  k(45.2, { yaw: -90 }),
  k(46.0, { x: -1.6, z: -3.5, yaw: -90 }, "l"),
  k(46.6, { x: -1.6, z: -3.3, yaw: -180 }, "s"),
  k(47.4, { x: -1.6, z: -2.88, y: 0.05, sit: 0.92 }, "s"),
  k(44.0, { hy: 0, hp: 0, smile: 0.5 }),
  k(46.4, { Rf: 14, Re: 62 }), k(47.4, { Rf: 14, Re: 60, Lf: 10, Le: 50 }),
];

/* --------------------------------- KABIR --------------------------------- */
export const KABIR_KEYS: Key[] = [
  // blocks the door, sign in right hand, phone in left, selling mode
  k(0, { x: 0.2, z: -1.3, yaw: -10, Rf: 28, Ro: 22, Re: 84, Lf: 38, Lo: 10, Le: 100, hy: -12, hp: 2, gx: -0.55, smile: 0.85, brow: 0.25 }),
  k(1.0, { gx: -0.8, hy: -18 }),
  k(1.2, { hp: 14, gy: -0.8, Lf: 30, Le: 112, smile: 1 }, "o"), // phone buzz
  k(1.9, { hp: 0, gy: 0, hy: -8, Lf: 38, Le: 100 }),
  k(2.8, { gx: 0.4, hy: 6, brow: 0.35 }, "q"),
  k(3.5, { gx: 0.9, hy: 26, brow: 0.2, smile: 0.7 }),
  k(4.2, { yaw: 22, hy: 12, brow: 0.45, smile: 0.95 }),
  k(5.0, { yaw: 14, hy: 14, gx: 0.3 }),
  // taps the sign twice then gestures at the gaming room
  k(5.3, { Lf: 48, Lo: -6, Le: 82 }, "s"),
  k(5.55, { Lf: 60, Lo: -12, Le: 68 }, "i"),
  k(5.65, { Lf: 52, Lo: -8, Le: 78 }, "q"),
  k(5.95, { Lf: 62, Lo: -12, Le: 66 }, "i"),
  k(6.05, { Lf: 50, Lo: -6, Le: 80 }, "q"),
  k(6.5, { Lf: 38, Lo: 10, Le: 100 }, "s"),
  k(7.0, { gx: -0.2, hy: 30, hp: 0 }),
  k(7.3, { Rf: -8, Ro: 62, Re: 28, twist: 14 }, "o"),
  k(8.7, { Rf: 28, Ro: 22, Re: 84, twist: 0 }, "s"),
  k(8.9, { hy: 14, gx: 0.4, smile: 1 }),
  // pulls Leo half a step aside - beckons, steps in
  k(9.8, { x: 0.2, z: -1.3 }),
  k(10.9, { x: 0.1, z: -1.1 }),
  k(9.9, { yaw: 14 }), k(10.9, { yaw: 88 }),
  k(10.2, { Lf: 70, Lo: 30, Le: 60 }),
  k(10.4, { Lf: 62, Lo: 30, Le: 100 }, "s"), k(10.65, { Lf: 70, Lo: 30, Le: 55 }), k(10.9, { Lf: 40, Lo: 10, Le: 100 }, "s"),
  k(10.5, { lean: 4 }), k(11.2, { lean: 14, hr: 8, hy: 12 }, "s"),
  // whisper
  k(8.9, { Rf: 28, Ro: 22, Re: 84 }), k(11.0, { Rf: 8, Ro: 10, Re: 14 }),
  k(11.3, { Lf: 70, Lo: -12, Le: 128 }, "s"), // hand cupped near mouth
  k(11.0, { gx: 0.5, hy: 20 }),
  k(11.9, { gx: -1, hy: -60, hp: 0 }, "q"), // checks the guests over his shoulder
  k(12.6, { gx: 0.5, hy: 14, hp: 0 }, "s"),
  k(13.4, { gx: 0.6, brow: 0.5, smile: 1 }),
  k(14.4, { Lf: 40, Lo: 10, Le: 100, lean: 6 }, "s"),
  k(14.6, { smile: 1 }),
  // lease question: smile freezes, fades; eyes drift away
  k(15.6, { smile: 0.85, brow: 0.3, gx: 0.5, hy: 12 }),
  k(17.0, { smile: 0.6, brow: 0.15, gx: 0.2 }),
  k(17.6, { gx: 0.9, gy: -0.5, smile: 0.4, hp: 8 }, "s"), k(17.4, { yaw: 88 }), k(18.0, { yaw: 72 }, "s"),
  k(18.3, { smile: 0.35, worry: 0.5, brow: 0.35, blush: 0.4, gx: 0.2, gy: -0.2, lean: 2 }),
  k(19.0, { gx: 0.9, gy: -0.45, hp: 6, smile: 0.22 }),
  k(19.6, { gx: 0.0, gy: -0.2, Ro: 30, Lo: 24, Rf: 8, Lf: 24, Re: 14, Le: 70, worry: 0.7 }, "s"),
  k(20.4, { smile: 0.3, hp: 4, gx: 0.5 }),
  k(20.9, { smile: 0.2 }),
  // steps left, lowers the sign as Leo works the lock
  k(21.0, { x: 0.1, z: -1.1, yaw: 72 }),
  k(22.0, { x: -0.45, z: -1.2, yaw: -30 }),
  k(21.1, { hy: 0, lean: 0 }),
  k(21.5, { Lf: 38, Lo: 10, Le: 100, Rf: 28, Ro: 22, Re: 84 }),
  k(22.2, { hy: -40, gx: -0.6, worry: 0.4, blush: 0.25, smile: 0.15 }),
  k(23.0, { hy: -10, gx: 0.5 }), // looks at the lock
  k(23.6, { gx: 0.9, hy: 30, brow: 0.5, worry: 0.5 }),
  k(24.8, { Rf: 18, Re: 52, Ro: 18 }, "s"), // sign lowers
  k(25.2, { hy: -14, gx: -0.6, smile: 0.1 }),
  // lays sign against wall by the door (turns to the wall, then back to the guests)
  k(25.5, { x: -0.4, z: -1.45 }),
  k(26.0, { yaw: -140 }), k(27.5, { yaw: -140 }), k(28.5, { yaw: -30 }),
  k(26.2, { lean: 4, Rf: 14, Re: 40, Ro: 28 }, "s"),
  k(26.7, { lean: 18, Rf: 10, Re: 18, Ro: 32, hy: -20, gx: -0.8 }, "s"),
  k(27.3, { lean: 0, Rf: 6, Ro: 10, Re: 24 }, "s"),
  k(27.6, { hy: 10, gx: 0.5, smile: 0.05, worry: 0.55 }),
  k(28.6, { hy: 20, gx: 0.8, smile: 0.0 }),
  // phone up, refunds
  k(28.6, { x: -0.3, z: -1.0, yaw: -30 }),
  k(28.2, { Lf: 40, Lo: 10, Le: 100 }),
  k(29.3, { Lf: 52, Lo: 6, Le: 100, hp: 22, gy: -0.65, gx: 0 }, "s"),
  k(29.6, { Rf: 22, Ro: 6, Re: 46 }, "s"),
  k(29.5, { yaw: -34 }),
  // tap 1 (30.85)
  k(30.4, { Rf: 30, Ro: 4, Re: 60, lean: 4 }, "s"),
  k(30.85, { Rf: 42, Re: 72 }, "i"),
  k(31.0, { Rf: 28, Re: 56 }, "q"),
  k(31.4, { hy: 24, gx: 0.8, gy: 0, hp: 6, smile: 0.2 }, "s"),
  k(32.0, { hp: 20, gy: -0.6, gx: 0 }),
  // tap 2 (33.0)
  k(32.7, { Rf: 30, Re: 60 }, "s"),
  k(33.0, { Rf: 42, Re: 72 }, "i"),
  k(33.15, { Rf: 28, Re: 56 }, "q"),
  k(33.6, { hy: 24, gx: 0.8, gy: 0, hp: 6 }, "s"),
  k(34.2, { hp: 20, gy: -0.6, gx: 0 }),
  // tap 3 (35.15)
  k(34.85, { Rf: 30, Re: 60 }, "s"),
  k(35.15, { Rf: 42, Re: 72 }, "i"),
  k(35.3, { Rf: 28, Re: 56 }, "q"),
  k(35.9, { hy: 12, hp: 0, gx: 0.6, gy: 0, lean: 0, smile: 0.12 }, "s"),
  k(36.6, { Lf: 20, Le: 70, Rf: 6, Re: 20, hp: 0, hy: 22, gx: 0.8, brow: 0.2, worry: 0.4 }),
  k(36.2, { smile: 0.12, mO: 0 }),
  // beat: reads the empty total on his phone
  k(37.2, { hp: 24, gy: -0.65, gx: 0, Lf: 52, Le: 100, worry: 0.55 }, "s"),
  k(38.3, { hp: 24, gy: -0.65 }),
  k(38.6, { x: -0.3, z: -1.0, yaw: -30 }),
  // watches guests walk in: defeated
  k(39.0, { hp: 6, hy: 28, gx: 0.85, gy: 0, yaw: -30, brow: 0.0, worry: 0.7, smile: 0.0, Lf: 24, Le: 60 }, "s"),
  k(40.1, { x: -0.6, z: -1.5, yaw: -40, hy: -10, gx: -0.4 }),
  // bends and picks up the sign
  k(40.5, { lean: 30, Rf: 14, Re: 8, Ro: 14, sit: 0.35, hp: 8 }, "s"),
  k(41.2, { lean: 30, Rf: 14, Re: 8, Ro: 14, sit: 0.35 }),
  k(42.0, { lean: 0, sit: 0, Rf: 26, Ro: 22, Re: 84, hp: 0, hy: 28, gx: 0.8 }, "s"),
  // "tycoon" lands: smile freezes then sags
  k(42.0, { smile: 0.5, worry: 0.2 }),
  k(42.3, { smile: 0.55, brow: 0.3, hy: 34 }),
  k(42.9, { smile: 0.1, gx: 0.3, hp: 4, worry: 0.6, blush: 0.4 }, "s"),
  // goes in with the crate + sign
  k(43.0, { x: -0.6, z: -1.5, yaw: -40 }),
  k(43.6, { yaw: 131 }),
  k(44.3, { x: 0.15, z: -1.6 }, "l"),
  k(44.8, { x: 0.2, z: -2.5, yaw: 178 }, "l"),
  k(45.4, { x: 0.2, z: -3.2, yaw: 175 }, "l"),
  k(46.6, { x: -0.95, z: -4.5, yaw: 178 }, "s"),
  k(43.4, { Lf: 28, Lo: 12, Le: 78, hy: 0, gx: 0 }),
  k(47.2, { x: -0.95, z: -4.6, yaw: 180 }),
  k(46.0, { hy: 0, gx: 0, hp: 0, smile: 0.1, worry: 0.5 }),
  k(47.0, { smile: 0.45, worry: 0.3, brow: 0.2, hp: 3 }, "s"),
  k(47.8, { smile: 0.55 }),
];

/* ---------------------------------- guests ---------------------------------- */
export const G1_KEYS: Key[] = [
  k(0, { x: -0.95, z: -0.65, yaw: 38, Rf: 64, Ro: 10, Re: 100, Lf: 4, Le: 14, hy: 18, hp: 14, gx: 0.3, gy: -0.6, smile: 0.2 }),
  k(0.9, { hp: 14 }), k(1.25, { Rf: 62, Re: 96 }, "i"), k(1.4, { Rf: 66, Re: 100 }, "q"),
  k(1.5, { smile: 0.7, hp: 6, gy: 0.1, gx: 0.2 }, "s"),
  k(3.4, { hy: 34, gx: 0.8, gy: 0 }), // spots Leo
  k(4.6, { Rf: 10, Ro: 8, Re: 44, hy: 26, gx: 0.6 }, "s"),
  k(6.4, { hy: 28, gx: 0.4, smile: 0.35 }), k(8.5, { hy: 32, gx: 0.8 }),
  k(10.8, { hy: 40, gx: 0.7, brow: 0.15, hr: 4 }), // eavesdrops
  k(12.2, { gx: 0.9, brow: 0.25 }),
  k(15.5, { hy: 36, gx: 0.8, smile: 0.1 }),
  k(19.5, { hy: 36, gx: 0.7 }),
  k(21.5, { hy: 20, gx: 0.6 }),
  // hears "no entry fee": head tilt, confused
  k(25.6, { hy: 30, gx: 0.8, brow: 0.4, hr: 10, worry: 0.35, smile: 0.0 }, "o"),
  k(26.9, { hy: 10, gx: -0.2, hr: 8, brow: 0.3 }),
  k(27.6, { hy: 30, gx: 0.8 }),
  k(30.0, { hy: 26, gx: 0.7, hr: 2, brow: 0.2, smile: 0.1 }),
  // refund 1 arrives
  k(31.2, { Rf: 66, Ro: 8, Re: 104, hp: 16, hy: 6, gx: 0, gy: -0.7, brow: 0.3, smile: 0.1 }, "o"),
  k(32.3, { hp: -2, gy: 0, gx: 0.4, smile: 0.5, hy: 10 }),
  k(32.7, { hp: 10, smile: 0.7 }, "o"), k(33.1, { hp: -2 }, "q"), // "Got it" nod
  k(33.8, { Rf: 10, Re: 44, hy: 26, gx: 0.7, smile: 0.4 }, "s"),
  k(37.0, { hy: 20, gx: 0.6, smile: 0.7 }),
  // enters first
  k(38.9, { x: -0.95, z: -0.65, yaw: 38, hy: 20 }),
  k(39.7, { x: -0.95, z: -0.65, yaw: 80, hy: 6, gx: 0, smile: 0.8 }),
  k(40.5, { x: -0.15, z: -0.8, yaw: 70 }, "l"),
  k(41.0, { x: 0.2, z: -1.25, yaw: 150 }, "l"),
  k(41.6, { x: 0.2, z: -2.2, yaw: 178 }, "l"),
  k(42.6, { x: 0.15, z: -3.4, yaw: 178 }, "l"),
  k(43.3, { x: 0.02, z: -4.2, yaw: 190 }, "l"),
  k(44.2, { x: 0.0, z: -4.6, y: 0.06, yaw: 200, sit: 0.85 }, "s"),
  k(41.0, { hy: 0 }), k(44.2, { hy: -10, gx: -0.2, smile: 0.9 }),
  k(44.2, { Rf: 14, Re: 50 }),
];

export const BUNTY_KEYS: Key[] = [
  // arms crossed, dry, watching the whole thing
  k(0, { x: -1.45, z: -0.3, yaw: 32, Rf: 38, Ro: -18, Re: 128, Lf: 40, Lo: -14, Le: 126, hy: 22, hp: 2, gx: 0.3, smile: 0.1, bAsym: 0.4, brow: 0.05 }),
  k(1.3, { hy: 10, gx: -0.2 }), k(3.0, { hy: 22, gx: 0.8 }),
  k(3.6, { hy: 34, gx: 0.9, bAsym: 0.8, brow: 0.2 }, "q"), // spots Leo
  k(5.0, { hy: 28, gx: 0.5, bAsym: 0.2, brow: 0.0 }),
  k(7.4, { hy: 26, gx: 0.6, bAsym: 0.7, smirk: 0.5 }),
  k(9.5, { hy: 30, bAsym: 0.2, smirk: 0.2 }),
  k(10.9, { hy: 44, gx: 0.9, bAsym: 0.7, smirk: 0.7, hr: -6, brow: 0.2 }, "q"), // eavesdrop
  k(13.0, { hy: 40 }),
  k(15.4, { hy: 42, gx: 0.8, bAsym: 0.3, smirk: 0.5, brow: 0.3 }),
  k(18.0, { hy: 36, gx: 0.3, smirk: 0.8, bAsym: 0.8 }),
  k(19.2, { hy: 40, gx: 0.8, smirk: 0.9 }), // enjoys Kabir squirm
  k(21.6, { hy: 28, gx: 0.5, bAsym: 0.4 }),
  k(25.4, { hy: 30, gx: 0.8, bAsym: 0.9, brow: 0.35, smirk: 0.2, hr: -7 }, "o"),
  k(27.0, { hy: 20, gx: 0.2 }),
  k(29.0, { hy: 32, gx: 0.7, smirk: 0.6 }),
  k(33.0, { Rf: 38, Ro: -18, Re: 128 }),
  // refund 2 arrives
  k(33.4, { Rf: 12, Ro: -4, Re: 40, Lf: 40, Lo: 6, Le: 100, hy: 10, hp: 16, gx: 0, gy: -0.7 }, "o"),
  k(34.3, { hp: 0, gy: 0, smirk: 0.8, hy: 24, gx: 0.6, bAsym: 0.7 }),
  k(34.7, { Rf: 38, Ro: -18, Re: 128, Lf: 40, Lo: -14, Le: 126 }, "s"),
  k(37.5, { hy: 32, gx: 0.8, smirk: 0.8 }),
  // enters second
  k(39.0, { x: -1.45, z: -0.3, yaw: 32 }),
  k(40.5, { x: -1.45, z: -0.3, yaw: 70, hy: 10, gx: 0.2 }),
  k(41.0, { x: -1.2, z: -0.55, yaw: 76 }, "l"),
  k(41.6, { x: -0.45, z: -0.85, yaw: 70, hy: -28, gx: -0.7 }, "l"), // passes Kabir, delivers the line
  k(42.2, { x: 0.05, z: -1.2, yaw: 120, hy: -50, gx: -0.8, smirk: 0.9, bAsym: 0.8 }, "l"),
  k(42.9, { x: 0.2, z: -1.9, yaw: 178, hy: -20 }, "l"),
  k(43.5, { x: 0.15, z: -3.2, yaw: 178, hy: 0, gx: 0 }, "l"),
  k(44.1, { x: 0.05, z: -3.5, yaw: 178 }, "l"),
  k(44.5, { yaw: 270 }),
  k(45.5, { x: -2.5, z: -3.5, yaw: 270 }, "l"),
  k(46.3, { x: -2.55, z: -3.3, yaw: 180 }, "s"),
  k(47.1, { x: -2.55, z: -2.88, y: 0.05, sit: 0.92 }, "s"),
  k(41.9, { Rf: 38, Ro: -18, Re: 128 }), k(43.2, { Rf: 12, Ro: 8, Re: 40, Lf: 12, Lo: 8, Le: 40 }),
  k(45.0, { smirk: 0.5, bAsym: 0.3, hy: 0 }),
];

export const G3_KEYS: Key[] = [
  k(0, { x: -1.95, z: 0.05, yaw: 30, Rf: 62, Ro: 8, Re: 106, Lf: 4, Le: 14, hy: 20, hp: 18, gy: -0.7, gx: 0, smile: 0.1 }),
  k(2.4, { hp: 16 }), k(3.7, { hp: 0, hy: 32, gx: 0.8, gy: 0, brow: 0.3 }, "q"), // looks up, notices Leo
  k(4.8, { Rf: 10, Ro: 8, Re: 44, hy: 30, gx: 0.6 }, "s"),
  k(6.6, { hy: 28, gx: 0.5, smile: 0.5, brow: 0.2 }),
  k(7.6, { hr: 5 }), k(8.8, { hr: 0, smile: 0.7 }),
  k(10.8, { hy: 36, gx: 0.8, hr: 6 }),
  k(12.0, { hy: -10, gx: -0.2, brow: 0.2, smile: 0.25 }), // glances at Bunty
  k(12.8, { hy: 34, gx: 0.7 }),
  k(15.5, { hy: 36, gx: 0.8, smile: 0.1, worry: 0.15 }),
  k(19.5, { hy: 36, gx: 0.8, worry: 0.3 }),
  k(24.8, { hy: 36, gx: 0.8, brow: 0.2 }),
  // blinks twice, confused → looks at friends
  k(26.0, { hy: 26, gx: 0.5, brow: 0.5, worry: 0.5, eye: 0.7 }, "o"),
  k(26.35, { eye: 1 }),
  k(27.4, { hy: -8, gx: -0.5, brow: 0.4, worry: 0.4 }), // checks with friends
  k(28.4, { hy: 34, gx: 0.8, brow: 0.25 }),
  k(30.0, { hy: 30, gx: 0.7, worry: 0.2 }),
  // refund 3 arrives
  k(35.4, { Rf: 66, Ro: 8, Re: 104, hp: 16, hy: 4, gx: 0, gy: -0.7, brow: 0.2, worry: 0 }, "o"),
  k(36.3, { hp: -3, gy: 0, gx: 0.6, hy: 18, smile: 0.95, brow: 0.35 }),
  k(36.9, { Rf: 60, Ro: 14, Re: 60 }, "o"), // thumbs-up-ish small wave
  k(37.8, { Rf: 10, Ro: 8, Re: 44, smile: 0.7 }, "s"),
  // enters third
  k(39.4, { x: -1.95, z: 0.05, yaw: 30, hy: 30 }),
  k(40.9, { x: -1.95, z: 0.05, yaw: 60, hy: 6, gx: 0, smile: 0.9 }),
  k(41.6, { x: -1.6, z: -0.35, yaw: 72 }, "l"),
  k(42.2, { x: -0.5, z: -0.8, yaw: 75 }, "l"),
  k(42.7, { x: 0.15, z: -1.3, yaw: 150 }, "l"),
  k(43.3, { x: 0.2, z: -2.25, yaw: 178 }, "l"),
  k(44.4, { x: -0.05, z: -3.55, yaw: 270 }, "l"),
  k(45.6, { x: -2.2, z: -3.9, yaw: 270 }, "l"),
  k(46.4, { x: -3.2, z: -4.0, yaw: 185 }, "s"),
  k(47.2, { x: -3.2, z: -4.4, y: 0.06, yaw: 185, sit: 0.85 }, "s"),
  k(46.0, { hy: 0, gx: 0, smile: 0.9 }),
];

/* --------------------------------- cameras --------------------------------- */
export interface CamKey {
  t: number; e?: Ease;
  px?: number; py?: number; pz?: number;
  lx?: number; ly?: number; lz?: number;
  fov?: number;
  fx?: number; fy?: number; fz?: number; // focus point
  ap?: number; // aperture (blur strength)
  roll?: number;
}
export interface Shot {
  name: string; t0: number; t1: number; keys: CamKey[]; dynamic?: "phone";
  note: string;
}
const c = (t: number, o: Omit<CamKey, "t">, e?: Ease): CamKey => ({ t, e, ...o });

export const SHOTS: Shot[] = [
  {
    name: "01 Hallway master — dolly in, rack to Leo", t0: 0, t1: 5, note: "35mm vertical master at eye level, dolly 7.2→5.4m. Focus: sign → Leo.",
    keys: [
      c(0, { px: -0.3, py: 1.45, pz: 6.3, lx: -0.3, ly: 1.2, lz: -1.2, fov: 52, fx: -0.2, fy: 1.2, fz: -1.0, ap: 0.0065 }),
      c(5, { px: -0.15, py: 1.45, pz: 4.9, lx: -0.2, ly: 1.2, lz: -1.2, fov: 47 }, "s"),
      c(2.5, { fx: -0.2, fy: 1.2, fz: -1.0 }),
      c(3.5, { fx: 1.45, fy: 1.45, fz: -1.7 }, "s"),
      c(5, { fx: 1.3, fy: 1.5, fz: -1.3 }),
    ],
  },
  {
    name: "02 Over Leo's shoulder → Kabir + sign", t0: 5, t1: 10, note: "OTS Leo, QR sign in frame, guests soft behind Kabir.",
    keys: [
      c(5, { px: 3.0, py: 1.62, pz: 1.5, lx: 0.0, ly: 1.4, lz: -1.2, fov: 50, fx: 0.0, fy: 1.35, fz: -1.2, ap: 0.0075 }),
      c(10, { px: 2.8, py: 1.6, pz: 1.3, lx: 0.0, ly: 1.4, lz: -1.2, fov: 48 }, "s"),
    ],
  },
  {
    name: "03 Tight two-shot — the split", t0: 10, t1: 15, note: "Same screen direction (Kabir left, Leo right). Guests soft in background.",
    keys: [
      c(10, { px: 0.85, py: 1.5, pz: 2.7, lx: 0.0, ly: 1.5, lz: -1.05, fov: 54, fx: 0.1, fy: 1.55, fz: -1.1, ap: 0.0085 }),
      c(15, { px: 0.7, py: 1.5, pz: 2.5, lx: 0.0, ly: 1.5, lz: -1.05, fov: 50 }, "s"),
      c(12.1, { fx: 0.1, fy: 1.55, fz: -1.1 }), c(12.6, { fx: 0.85, fy: 1.55, fz: -1.0 }, "s"), c(14.4, { fx: 0.85, fy: 1.5, fz: -1.0 }),
    ],
  },
  {
    name: "04a CU Leo — lowers juice, glances at plaque", t0: 15, t1: 16.4, note: "Eye-level CU, eyes lead the head.",
    keys: [
      c(15, { px: -0.35, py: 1.6, pz: 0.25, lx: 0.85, ly: 1.52, lz: -1.0, fov: 52, fx: 0.85, fy: 1.6, fz: -1.0, ap: 0.012 }),
      c(16.4, { px: -0.35, py: 1.6, pz: 0.22, lx: 0.85, ly: 1.52, lz: -1.0, fov: 52 }),
    ],
  },
  {
    name: "04b Insert — lease plaque", t0: 16.4, t1: 17.1, note: "Establishes why Leo has authority: LEASE HOLDER LEO.",
    keys: [
      c(16.4, { px: 2.15, py: 1.55, pz: -0.8, lx: 1.03, ly: 1.55, lz: -1.97, fov: 31, fx: 1.03, fy: 1.55, fz: -1.97, ap: 0.01 }),
      c(17.1, { px: 1.95, py: 1.55, pz: -0.95, lx: 1.03, ly: 1.55, lz: -1.97, fov: 28 }),
    ],
  },
  {
    name: "04c CU Leo — the question", t0: 17.1, t1: 18.0, note: "Back to Leo; he turns the question on Kabir.",
    keys: [
      c(17.1, { px: -0.35, py: 1.6, pz: 0.22, lx: 0.85, ly: 1.52, lz: -1.0, fov: 52, fx: 0.85, fy: 1.6, fz: -1.0, ap: 0.012 }),
      c(18, { px: -0.3, py: 1.6, pz: 0.2, lx: 0.85, ly: 1.52, lz: -1.0, fov: 52 }),
    ],
  },
  {
    name: "05 Reverse CU Kabir — the freeze", t0: 18, t1: 21, note: "Clean reverse; his smile fades, eyes drift away.",
    keys: [
      c(18, { px: 1.2, py: 1.62, pz: 0.95, lx: 0.1, ly: 1.52, lz: -1.1, fov: 44, fx: 0.1, fy: 1.6, fz: -1.1, ap: 0.012 }),
      c(21, { px: 1.1, py: 1.62, pz: 0.85, lx: 0.1, ly: 1.52, lz: -1.1, fov: 42 }),
    ],
  },
  {
    name: "06 Slider — unlock & open", t0: 21, t1: 25.6, note: "Eye-level slider from Leo's left (key hand) side; Kabir stays screen-left. Reveals the lit gaming room as the door opens.",
    keys: [
      c(21, { px: -0.9, py: 1.5, pz: 1.2, lx: 0.45, ly: 1.2, lz: -1.7, fov: 50, fx: 0.7, fy: 1.2, fz: -1.7, ap: 0.0085 }),
      c(23.3, { px: -0.7, py: 1.45, pz: 0.8, lx: 0.5, ly: 1.2, lz: -1.8, fov: 44, fx: 0.6, fy: 1.2, fz: -1.9 }, "s"),
      c(25.6, { px: -0.4, py: 1.5, pz: 1.0, lx: 0.4, ly: 1.3, lz: -2.4, fov: 50, fx: 0.3, fy: 1.2, fz: -3.5 }, "s"),
    ],
  },
  {
    name: "07 Master re-establish — Leo to the guests", t0: 25.6, t1: 29.2, note: "Hallway master again: no entry fee, refund everyone.",
    keys: [
      c(25.6, { px: -0.2, py: 1.55, pz: 6.4, lx: -0.2, ly: 1.25, lz: -1.2, fov: 52, fx: 0.6, fy: 1.4, fz: -1.3, ap: 0.0055 }),
      c(29.2, { px: -0.2, py: 1.52, pz: 6.0, lx: -0.2, ly: 1.25, lz: -1.2, fov: 50 }, "s"),
      c(27.0, { fx: -1.3, fy: 1.4, fz: -0.4 }, "s"),
    ],
  },
  {
    name: "08 Insert — Kabir's phone", t0: 29.2, t1: 32.0, dynamic: "phone", note: "Close insert over his shoulder: first refund & confirmation.",
    keys: [c(29.2, { fov: 34, ap: 0.008 })],
  },
  {
    name: "09 OTS Kabir — refunds, guests visible", t0: 32.0, t1: 38.0, note: "Continuous over-the-shoulder; all three guests in frame.",
    keys: [
      c(32, { px: 0.6, py: 1.7, pz: -0.7, lx: -1.4, ly: 1.35, lz: -0.1, fov: 58, fx: -1.5, fy: 1.4, fz: -0.25, ap: 0.0075 }),
      c(38, { px: 0.5, py: 1.7, pz: -0.65, lx: -1.4, ly: 1.35, lz: -0.1, fov: 56 }, "s"),
      c(34.0, { fx: -1.8, fy: 1.4, fz: -0.2 }), c(35.6, { fx: -2.2, fy: 1.45, fz: 0.15 }, "s"), c(37, { fx: -0.35, fy: 1.5, fz: -0.95 }, "s"),
    ],
  },
  {
    name: "10 Hallway master wide — free game night", t0: 38, t1: 44, note: "Slightly wider master; guests enter one at a time after the invite.",
    keys: [
      c(38, { px: -0.3, py: 1.6, pz: 6.9, lx: -0.2, ly: 1.2, lz: -1.4, fov: 56, fx: -0.2, fy: 1.3, fz: -1.2, ap: 0.0055 }),
      c(44, { px: -0.25, py: 1.6, pz: 6.5, lx: -0.1, ly: 1.2, lz: -1.4, fov: 54 }, "s"),
    ],
  },
  {
    name: "11 Locked — inside the apartment, looking to the open door", t0: 44, t1: 48, note: "Locked medium-wide. Kabir hosts with crate; poll appears.",
    keys: [
      c(44, { px: -1.1, py: 1.55, pz: -9.0, lx: -1.3, ly: 0.95, lz: -2.5, fov: 62, fx: -1.2, fy: 1.2, fz: -3.0, ap: 0.0045 }),
      c(48, { px: -1.1, py: 1.55, pz: -9.0, lx: -1.3, ly: 0.95, lz: -2.5, fov: 62 }),
    ],
  },
];

/* ------------------------------ door / props ------------------------------ */
export function doorAngle(t: number): number {
  const a = Math.min(1, Math.max(0, (t - 24.1) / 1.2));
  const s = a * a * (3 - 2 * a);
  const over = a >= 1 ? Math.max(0, 1 - (t - 25.3) / 0.5) * 0.0 : 0;
  return (96 + over) * s;
}
export const leverAngle = (t: number) => {
  const dn = Math.min(1, Math.max(0, (t - 23.85) / 0.15));
  const up = Math.min(1, Math.max(0, (t - 24.5) / 0.25));
  return 28 * (dn - up);
};
export const boltOut = (t: number) => (t < LOCK_T ? 1 : t < LOCK_T + 0.08 ? 1 - (t - LOCK_T) / 0.08 : 0);
export const keyTurn = (t: number) => -Math.PI / 2 * Math.min(1, Math.max(0, (t - 22.75) / 0.33));

/** weight 1 = in Kabir's right hand, 0 = leaning on the wall */
export function signHold(t: number): number {
  if (t < 26.3) return 1;
  if (t < 27.1) { const x = (t - 26.3) / 0.8; return 1 - x * x * (3 - 2 * x); }
  if (t < 40.9) return 0;
  if (t < 41.9) { const x = (t - 40.9) / 1.0; return x * x * (3 - 2 * x); }
  return 1;
}
/** crate in Kabir's left hand */
export function crateHold(t: number): number {
  if (t < 41.3) return 0;
  if (t < 42.3) { const x = (t - 41.3) / 1.0; return x * x * (3 - 2 * x); }
  if (t < 46.3) return 1;
  if (t < 47.0) { return 1; }
  return 1;
}
export const keyVisible = (t: number) => t > 21.7 && t < 23.7;
