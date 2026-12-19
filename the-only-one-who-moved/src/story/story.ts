import * as THREE from "three";
import type { CrossingScene } from "../world/crossing";
import type { LunchScene } from "../world/lunch";
import type { SchoolScene } from "../world/school";
import { lerp, seg, smooth } from "../engine/math";

export interface Scenes {
  crossing: CrossingScene;
  lunch: LunchScene;
  school: SchoolScene;
}
export interface CamSpec {
  p: THREE.Vector3;
  l: THREE.Vector3;
  fov: number;
  roll?: number;
  shake?: number;
}
export type SceneId = "crossing" | "lunch" | "school";
export interface Shot {
  n: number;
  t0: number;
  t1: number;
  scene: SceneId;
  title: string;
  desc: string;
  cam: (t: number, S: Scenes) => CamSpec;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mix = (a: THREE.Vector3, b: THREE.Vector3, u: number) => new THREE.Vector3().lerpVectors(a, b, u);
const sm = (t: number, a: number, b: number) => smooth(seg(t, a, b));
const C = (p: THREE.Vector3, l: THREE.Vector3, fov: number, shake = 0.3, roll = 0): CamSpec => ({ p, l, fov, shake, roll });

export const SHOTS: Shot[] = [
  {
    n: 1,
    t0: 0,
    t1: 2,
    scene: "crossing",
    title: "Wheel / Watch",
    desc: "Low camera beside the rolling bus wheel, Leo on the curb. Cut to the watch press; wheel and paper freeze.",
    cam: (t, S) => {
      if (t < 1.1) {
        const cx = -5.2 + 3.4 * t;
        return C(V(cx, 0.3, 2.62), V(cx + 5, 0.62, 2.7), 62, 0.15);
      }
      const W = S.crossing.leo.char.watchPos(new THREE.Vector3());
      const u = sm(t, 1.1, 2.0);
      return C(V(W.x - 1.05 + u * 0.15, W.y + 0.4 - u * 0.05, W.z + 0.55 - u * 0.05), V(W.x + 0.25, W.y - 0.12, W.z - 0.35), 40, 0.1);
    },
  },
  {
    n: 2,
    t0: 2,
    t1: 4,
    scene: "crossing",
    title: "Reflection",
    desc: "Side medium close-up. Leo jerks, shifts weight; a green sleeve in the window reflection. He turns to the glass.",
    cam: (t) => {
      const u = seg(t, 2, 4);
      return C(mix(V(-3.4, 1.45, 3.2), V(-2.7, 1.45, 3.2), u), mix(V(2.4, 1.38, 3.9), V(2.7, 1.42, 3.95), u), lerp(54, 49, u), 0.25);
    },
  },
  {
    n: 3,
    t0: 4,
    t1: 7,
    scene: "lunch",
    title: "Match cut — childhood",
    desc: "Match cut from adult Leo's watch to young Leo's watch. Bunty freezes with a tilted carton and a hanging drop.",
    cam: (t, S) => {
      const W = S.lunch.leo.char.watchPos(new THREE.Vector3());
      const H = S.lunch.bunty.char.headPos(new THREE.Vector3());
      const u = sm(t, 4.9, 6.8);
      const a = V(W.x + 0.3, W.y + 0.2, W.z - 0.4);
      const b = V(0.95, 1.3, -1.25);
      const look = mix(W, V(H.x, 0.9, H.z), u);
      return C(mix(a, b, u), look, lerp(34, 46, u), 0.1);
    },
  },
  {
    n: 4,
    t0: 7,
    t1: 10,
    scene: "lunch",
    title: "Over Bunty's shoulder",
    desc: "Leo reaches for the marker; camera slides sideways revealing his hand passing the suspended drop.",
    cam: (t, S) => {
      const u = seg(t, 7, 10);
      const mk = S.lunch.marker.position;
      const H = S.lunch.bunty.char.headPos(new THREE.Vector3());
      const look = new THREE.Vector3().copy(mk).add(V(0, 0.12, 0)).lerp(V(H.x, 0.95, H.z), 0.32);
      return C(mix(V(1.35, 1.34, 1.5), V(0.9, 1.3, 1.38), smooth(u)), look, 42, 0.2);
    },
  },
  {
    n: 5,
    t0: 10,
    t1: 12,
    scene: "lunch",
    title: "Marker contact",
    desc: "Extreme close-up: the marker tip draws the moustache; Leo's sleeve hides Bunty's far hand.",
    cam: (t, S) => {
      const u = seg(t, 10, 12);
      const F = S.lunch.bunty.char.facePoint(128, 172, new THREE.Vector3());
      return C(mix(V(0.5, 1.07, -0.13), V(0.46, 1.06, -0.18), u), F.add(V(0, 0.0, 0)), 30, 0.05);
    },
  },
  {
    n: 6,
    t0: 12,
    t1: 15,
    scene: "lunch",
    title: "Front two-shot",
    desc: "Leo restores time, the drop falls. Bunty touches his lip, smiles, slides a spare carton; Leo catches it.",
    cam: (t) => {
      const u = seg(t, 12, 15);
      return C(mix(V(-1.55, 1.38, -0.55), V(-1.35, 1.32, -0.45), u), V(0.02, 0.92, 0.0), 47, 0.2);
    },
  },
  {
    n: 7,
    t0: 15,
    t1: 18,
    scene: "crossing",
    title: "Leo's POV",
    desc: "The shop window is empty. Leo leans sideways to check the reflection. Bus and paper stay frozen.",
    cam: (t, S) => {
      const E = S.crossing.leo.char.eyePos(new THREE.Vector3());
      const lean = Math.sin(smooth(seg(t, 16.0, 17.4)) * Math.PI * 2) * 0.28;
      return C(V(E.x + lean, E.y, E.z + 0.1), V(2.2 + lean * 0.4, 1.45, 5.0), 54, 0.5, -lean * 0.05);
    },
  },
  {
    n: 8,
    t0: 18,
    t1: 21,
    scene: "crossing",
    title: "Back to the pavement",
    desc: "Side profile. Leo steps onto the pavement, restores time. Bus moves, paper drifts. Shaking hand.",
    cam: (t) => {
      const u = seg(t, 18, 21);
      return C(mix(V(-1.4, 1.3, 3.3), V(-0.6, 1.3, 3.3), u), V(2.0, 1.2, 3.25), 42, 0.25);
    },
  },
  {
    n: 9,
    t0: 21,
    t1: 24,
    scene: "school",
    title: "Locker tracking",
    desc: "Match cut on the shaking hand. Camera tracks beside the lockers as Bunty offers a juice carton.",
    cam: (t) => {
      const u = seg(t, 21, 24);
      return C(mix(V(-0.7, 1.7, 12.6), V(-2.2, 1.55, 11.3), smooth(u)), mix(V(-1.3, 1.66, 14.2), V(-2.1, 1.45, 14.0), smooth(u)), lerp(36, 56, smooth(u)), 0.3);
    },
  },
  {
    n: 10,
    t0: 24,
    t1: 27,
    scene: "school",
    title: "Leo close-up",
    desc: "Close-up on Leo; Bunty visible over his shoulder. Leo looks up from the carton.",
    cam: (t) => {
      const u = seg(t, 24, 27);
      return C(mix(V(-0.4, 1.55, 11.8), V(-0.6, 1.55, 12.0), u), V(-2.05, 1.5, 13.8), 42, 0.2);
    },
  },
  {
    n: 11,
    t0: 27,
    t1: 30,
    scene: "school",
    title: "Assembly doors",
    desc: "Three-quarter angle. Bunty opens the door and glances back; Leo follows the eyeline into the hall.",
    cam: (t) => {
      const u = seg(t, 27, 30);
      return C(mix(V(2.9, 1.65, 14.4), V(2.2, 1.65, 14.3), u), V(-0.2, 1.3, 11.4), 62, 0.25);
    },
  },
  {
    n: 12,
    t0: 30,
    t1: 33,
    scene: "school",
    title: "Auditorium wide",
    desc: "High wide angle of the auditorium: centre aisle, students both sides. Leo enters, Bunty stops on the right.",
    cam: (t) => {
      const u = seg(t, 30, 33);
      return C(mix(V(0.4, 6.6, -9.7), V(-0.2, 5.7, -8.0), u), mix(V(0, 0.3, 5.6), V(0, 0.3, 5.2), u), 58, 0.1);
    },
  },
  {
    n: 13,
    t0: 33,
    t1: 36,
    scene: "school",
    title: "Watch insert / frozen hall",
    desc: "Tight watch insert, then a low tracking camera between the seats. Student, program and Bunty are still; Leo walks on.",
    cam: (t, S) => {
      if (t < 34.25) {
        const W = S.school.leo.char.watchPos(new THREE.Vector3());
        return C(V(W.x - 0.12, W.y + 0.24, W.z - 0.5), V(W.x, W.y, W.z), 34, 0.12);
      }
      const u = seg(t, 34.25, 36);
      return C(mix(V(0.05, 0.5, 2.4), V(0.2, 0.55, 1.5), u), mix(V(0.0, 1.15, 6.0), V(0.3, 1.2, 4.7), u), 62, 0.2);
    },
  },
  {
    n: 14,
    t0: 36,
    t1: 39,
    scene: "school",
    title: "Over-the-shoulder",
    desc: "Leo leans into the frozen student's eyeline: “I saw you in the window yesterday.”",
    cam: (t, S) => {
      const u = seg(t, 36, 39);
      const Lh = S.school.leo.char.headPos(new THREE.Vector3());
      const A = S.school.stuA.char.headPos(new THREE.Vector3());
      return C(V(Lh.x - 2.2 + u * 0.25, 1.66, Lh.z - 0.25), V(A.x, A.y - 0.02, A.z), 50, 0.2);
    },
  },
  {
    n: 15,
    t0: 39,
    t1: 42,
    scene: "school",
    title: "Reverse across the aisle",
    desc: "Leo silently mouths the bluff to another student. No response. Bunty visible behind. Leo turns towards him.",
    cam: (t) => {
      const u = seg(t, 39, 42);
      return C(mix(V(-4.6, 2.5, 1.9), V(-4.3, 2.4, 2.5), u), mix(V(-1.2, 1.3, 4.2), V(-0.5, 1.35, 4.9), u), 52, 0.2);
    },
  },
  {
    n: 16,
    t0: 42,
    t1: 46,
    scene: "school",
    title: "Over Leo's shoulder",
    desc: "Moving closer to Bunty with a frozen student in frame: “Come on, Bunty…”",
    cam: (t, S) => {
      const u = seg(t, 42, 46);
      const L = S.school.leo.pose.pos;
      return C(mix(V(L.x - 0.7, 1.7, L.z - 1.6), V(-0.1, 1.64, 4.6), smooth(u) * 0.8 + 0.0), V(1.45, 1.42, 7.3), lerp(44, 38, u), 0.2);
    },
  },
  {
    n: 17,
    t0: 46,
    t1: 48,
    scene: "school",
    title: "Bunty turns",
    desc: "Tight close-up: his eyes find Leo, his head turns, and he realises he has given himself away.",
    cam: (t) => {
      const u = seg(t, 46, 48);
      return C(mix(V(1.1, 1.52, 5.6), V(1.25, 1.52, 5.85), u), V(1.55, 1.46, 7.4), 34, 0.1);
    },
  },
  {
    n: 18,
    t0: 48,
    t1: 51,
    scene: "school",
    title: "Leo realises",
    desc: "Reverse close-up. Uncertainty becomes realisation; his eyes drop to Bunty's wrist.",
    cam: (t) => {
      const u = seg(t, 48, 51);
      return C(mix(V(1.85, 1.6, 7.6), V(1.6, 1.6, 7.35), u), V(0.2, 1.52, 5.7), 25, 0.12);
    },
  },
  {
    n: 19,
    t0: 51,
    t1: 54,
    scene: "lunch",
    title: "Replay — the other side",
    desc: "Same marker animation as shot 05 from Bunty's other side: his eyes follow the marker; hidden fingers move.",
    cam: (t) => {
      const u = seg(t, 51, 54);
      return C(mix(V(-1.15, 1.2, 0.6), V(-1.0, 1.15, 0.5), u), V(0.0, 0.95, 0.2), 44, 0.1);
    },
  },
  {
    n: 20,
    t0: 54,
    t1: 57,
    scene: "crossing",
    title: "Replay — the push",
    desc: "Original crossing animation from behind Leo: Bunty's green sleeve, the deliberate push, Leo catches his balance.",
    cam: (t) => {
      const u = seg(t, 54, 57);
      return C(mix(V(3.9, 1.75, 4.7), V(2.7, 1.62, 4.75), smooth(u)), mix(V(2.0, 1.3, 3.6), V(2.1, 1.2, 3.2), u), 50, 0.2);
    },
  },
  {
    n: 21,
    t0: 57,
    t1: 60,
    scene: "school",
    title: "Distance",
    desc: "Assembly two-shot. Leo steps backward. Bunty starts to follow, then stops.",
    cam: (t) => {
      const u = seg(t, 57, 60);
      return C(mix(V(-3.0, 1.5, 4.6), V(-2.7, 1.5, 4.9), u), V(0.9, 1.35, 6.2), 46, 0.2);
    },
  },
  {
    n: 22,
    t0: 60,
    t1: 63,
    scene: "school",
    title: "The sleeve",
    desc: "Bunty pulls back his sleeve and reveals the dark watch; his eyes flick to Leo's silver one.",
    cam: (t) => {
      const u = seg(t, 60, 63);
      return C(mix(V(2.9, 1.6, 4.5), V(2.6, 1.55, 4.7), u), V(1.45, 1.25, 6.95), 44, 0.15);
    },
  },
  {
    n: 23,
    t0: 63,
    t1: 66,
    scene: "school",
    title: "Time resumes",
    desc: "Locked wide. Leo restores time; students finish their movements; the program drops into a lap.",
    cam: () => C(V(-4.4, 3.6, 0.4), V(0.7, 1.0, 5.6), 54, 0.0),
  },
  {
    n: 24,
    t0: 66,
    t1: 69,
    scene: "school",
    title: "Bunty's watch",
    desc: "Close-up of Bunty's watch. His finger presses it; same activation effect; students freeze.",
    cam: (t, S) => {
      if (t < 67.75) {
        const W = S.school.bunty.char.watchPos(new THREE.Vector3());
        const u = seg(t, 66, 67.75);
        return C(V(W.x + 0.22, W.y + 0.38 - u * 0.04, W.z - 0.85 + u * 0.05), V(W.x, W.y - 0.03, W.z), 34, 0.08);
      }
      const u = seg(t, 67.75, 69);
      return C(mix(V(1.95, 1.55, 5.7), V(1.85, 1.55, 5.9), u), V(1.55, 1.5, 7.1), 30, 0.1);
    },
  },
  {
    n: 25,
    t0: 69,
    t1: 72,
    scene: "school",
    title: "Leo takes a step",
    desc: "Side two-shot with a frozen student's raised heel in frame. Leo takes one clear step; Bunty recoils.",
    cam: (t, S) => {
      const u = seg(t, 69, 72);
      const f = S.school.leo.char.footWorld(0, new THREE.Vector3());
      const look = mix(V(0.8, 1.05, 6.3), V(f.x + 0.2, 0.55, f.z), sm(t, 70.2, 71.6) * 0.8);
      return C(mix(V(-3.1, 0.5, 6.4), V(-2.0, 0.45, 5.7), smooth(u)), look, 48, 0.12);
    },
  },
  {
    n: 26,
    t0: 72,
    t1: 75,
    scene: "school",
    title: "Both afraid",
    desc: "Eye-level two-shot. Bunty's expression softens into fear; Leo lowers his watch. Hold, cut to black.",
    cam: (t) => {
      const u = seg(t, 72, 75);
      return C(mix(V(7.6, 2.5, 6.4), V(7.3, 2.4, 6.5), u), V(0.9, 1.3, 6.9), 54, 0.05);
    },
  },
];

export function shotAt(t: number): Shot {
  for (const s of SHOTS) if (t >= s.t0 && t < s.t1) return s;
  return SHOTS[SHOTS.length - 1];
}

// ------------------------------------------------------------------ dialogue
export type Speaker = "LEO" | "BUNTY";
export interface Cue {
  id: string;
  shot: number;
  t0: number;
  t1: number;
  speaker: Speaker;
  kind: "VO" | "LINE" | "MOUTHED";
  hinglish: string;
  english: string;
  note?: string;
}
export const DIALOGUE: Cue[] = [
  { id: "D01", shot: 3, t0: 4.4, t1: 6.2, speaker: "LEO", kind: "VO", hinglish: "Meri ghadi time rok deti thi.", english: "My watch could stop time." },
  { id: "D02", shot: 4, t0: 7.2, t1: 9.9, speaker: "LEO", kind: "VO", hinglish: "Mere alawa sirf ek insaan hil sakta tha. Jo mujhe ek din maarega.", english: "Only one other person could move. The person who'd kill me someday." },
  { id: "D03", shot: 6, t0: 13.1, t1: 14.6, speaker: "BUNTY", kind: "LINE", hinglish: "Phir se moochh bana di?", english: "You gave me a mustache again?" },
  { id: "D04", shot: 9, t0: 22.3, t1: 23.9, speaker: "BUNTY", kind: "LINE", hinglish: "Kya hua? Kal se chup hai.", english: "What's up? You've been quiet since yesterday." },
  { id: "D05", shot: 10, t0: 24.4, t1: 26.7, speaker: "LEO", kind: "LINE", hinglish: "Kal time roka tha. Mere peeche koi hila.", english: "I stopped time yesterday. Somebody moved behind me." },
  { id: "D06", shot: 11, t0: 27.4, t1: 29.7, speaker: "BUNTY", kind: "LINE", hinglish: "Assembly mein try kar. Poora school wahin hai.", english: "Try it at assembly. The whole school's in there." },
  { id: "D07", shot: 14, t0: 36.5, t1: 38.6, speaker: "LEO", kind: "LINE", hinglish: "Kal sheeshe mein dekha tha tujhe.", english: "I saw you in the window yesterday." },
  { id: "D08", shot: 15, t0: 40.3, t1: 41.6, speaker: "LEO", kind: "MOUTHED", hinglish: "(silent) Kal sheeshe mein dekha tha tujhe.", english: "(silent) I saw you in the window yesterday.", note: "Mouthed only — no audio, no response." },
  { id: "D09", shot: 16, t0: 42.5, t1: 45.5, speaker: "LEO", kind: "LINE", hinglish: "Bunty, bas kar. Maine tujhe kal sheeshe mein dekh liya tha.", english: "Come on, Bunty. I saw you in the window yesterday." },
  { id: "D10", shot: 17, t0: 46.4, t1: 47.5, speaker: "BUNTY", kind: "LINE", hinglish: "Kaunse sheeshe mein?", english: "Which window?", note: "Mouth stops halfway through the head turn." },
  { id: "D11", shot: 18, t0: 48.4, t1: 50.9, speaker: "LEO", kind: "LINE", hinglish: "Pata nahi. Tu pehla hai jisne jawaab diya.", english: "I made it up. You're the first one who answered." },
  { id: "D12", shot: 21, t0: 57.5, t1: 59.8, speaker: "LEO", kind: "LINE", hinglish: "Tu mujhe maarna kyun chahta hai?", english: "Why are you trying to kill me?" },
  { id: "D13", shot: 22, t0: 60.6, t1: 63.0, speaker: "BUNTY", kind: "LINE", hinglish: "Tujhe lagta hai maine kabhi apni ghadi nahi chalayi?", english: "You think I've never used mine?" },
];

/** lip-sync amplitude for a speaker at story time t (VO cues do not move the mouth) */
export function talkAmp(speaker: Speaker, t: number): number {
  for (const c of DIALOGUE) if (c.speaker === speaker && c.kind !== "VO" && t >= c.t0 && t < c.t1) return 0.85;
  return 0;
}

// ------------------------------------------------------------------ SFX
export type SfxType =
  | "click" | "freeze" | "resume" | "step" | "paper" | "marker" | "door" | "bus" | "drip" | "splat" | "thump" | "scrape"
  | "sleeve" | "locker" | "crinkle" | "amb_street" | "amb_lunch" | "amb_hall" | "amb_corridor" | "heart";
export interface SfxCue {
  t: number;
  dur: number;
  type: SfxType;
  gain: number;
  note: string;
}
const fx = (t: number, type: SfxType, note: string, dur = 0.5, gain = 1): SfxCue => ({ t, dur, type, gain, note });
export const SFX_BASE: SfxCue[] = [
  fx(0, "bus", "School bus passes (engine + tyre roll)", 2.2, 0.9),
  fx(0.9, "paper", "Flying paper flutters in the bus wake", 1.0, 0.5),
  fx(1.05, "thump", "Bunty's shove", 0.25, 0.5),
  fx(1.42, "click", "Leo presses the watch", 0.1, 0.9),
  fx(1.5, "freeze", "TIME FREEZE transition", 1.2, 1),
  fx(3.0, "sleeve", "Green sleeve brushes past in reflection", 0.5, 0.35),
  fx(4.8, "click", "Young Leo presses the watch (match cut)", 0.1, 0.9),
  fx(5.0, "freeze", "TIME FREEZE transition", 1.2, 1),
  fx(7.4, "scrape", "Marker lifted from the table", 0.2, 0.4),
  fx(10.1, "marker", "Marker tip on Bunty's face (stroke)", 1.5, 0.8),
  fx(12.02, "click", "Leo restores time", 0.1, 0.9),
  fx(12.1, "resume", "TIME RESUME transition", 1.2, 1),
  fx(12.3, "splat", "Juice drop lands", 0.3, 0.7),
  fx(14.3, "scrape", "Spare carton slides across the table", 0.5, 0.6),
  fx(14.85, "thump", "Leo catches the carton", 0.2, 0.5),
  fx(18.92, "click", "Leo presses the watch to resume", 0.1, 0.9),
  fx(19.0, "resume", "TIME RESUME transition", 1.2, 1),
  fx(19.05, "bus", "Bus resumes and passes", 2.0, 1),
  fx(19.2, "paper", "Paper drifts away", 1.2, 0.5),
  fx(21.1, "locker", "Hand rattles locker door", 0.5, 0.6),
  fx(23.2, "crinkle", "Juice carton handed over", 0.4, 0.5),
  fx(28.55, "door", "Bunty pushes the assembly door", 1.2, 0.8),
  fx(33.42, "click", "Leo presses the watch", 0.1, 0.9),
  fx(34.0, "freeze", "TIME FREEZE transition", 1.2, 1),
  fx(54.55, "thump", "Shove (replay)", 0.25, 0.6),
  fx(51.6, "marker", "Marker stroke (replay, slowed)", 1.9, 0.6),
  fx(54.4, "bus", "Bus (replay)", 1.2, 0.8),
  fx(55.1, "freeze", "TIME FREEZE (replay)", 1.2, 0.9),
  fx(60.4, "sleeve", "Bunty pulls back his sleeve", 0.6, 0.6),
  fx(63.12, "click", "Leo presses the watch", 0.1, 0.9),
  fx(63.2, "resume", "TIME RESUME transition", 1.2, 1),
  fx(63.3, "paper", "Program falls into a lap", 0.6, 0.6),
  fx(67.2, "click", "Bunty presses his watch", 0.1, 0.9),
  fx(67.22, "freeze", "TIME FREEZE (Bunty) — same effect", 1.2, 1),
  fx(70.5, "thump", "Leo's planted foot", 0.2, 0.6),
  fx(71.0, "sleeve", "Bunty recoils", 0.4, 0.4),
  fx(72.0, "heart", "Heartbeat under the final two-shot", 3.0, 0.5),
];
/** ambience beds (gain is ducked inside freeze windows) */
export const AMBIENCE: { t0: number; t1: number; type: SfxType; gain: number }[] = [
  { t0: 0, t1: 4, type: "amb_street", gain: 0.5 },
  { t0: 4, t1: 15, type: "amb_lunch", gain: 0.5 },
  { t0: 15, t1: 21, type: "amb_street", gain: 0.5 },
  { t0: 21, t1: 30, type: "amb_corridor", gain: 0.5 },
  { t0: 30, t1: 51, type: "amb_hall", gain: 0.5 },
  { t0: 51, t1: 54, type: "amb_lunch", gain: 0.5 },
  { t0: 54, t1: 57, type: "amb_street", gain: 0.5 },
  { t0: 57, t1: 75, type: "amb_hall", gain: 0.5 },
];
/** story time windows where the (affected) world is frozen: ambience collapses to a muffled hush */
export const FROZEN_WINDOWS: [number, number][] = [
  [1.5, 4],
  [5.0, 12.1],
  [15, 19],
  [34, 63.2],
  [55.1, 57],
  [51, 54],
  [67.2, 75],
];
