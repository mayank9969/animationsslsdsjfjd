/**
 * ONE deterministic timeline. evaluate(frame, lang) is a pure function: poses, faces (driven by the real voice
 * recordings' envelopes), camera, prop ownership and captions for that exact frame. No hidden simulation state.
 */
import * as THREE from "three";
import { FPS } from "../config";
import { LANGUAGES, type Cue } from "../data/languages";
import type { Lang } from "../config";
import { clamp, type V3 } from "../math";
import type { BodyParams, FaceParams } from "../scene/characters";
import { shotAt, type Shot } from "./shots";
import { SEAT, CARD_SLOT, NOTE_SLOT } from "./layout";
import { blinkAt, bodyAt, exprAt, handAt, type CharId, type HandPose } from "./poses";
import { CARD_ON_FOLDER, NOTE_ON_FOLDER, cardOwner, folderPos, leoGlass, leoWallet, noteOwner, receiptPaid, riyaGlass } from "./propsTrack";

export interface Placed { pos: V3; yaw: number; pitch: number; roll: number; visible: boolean }
export interface FilmState {
  frame: number; t: number; lang: Lang; shot: Shot; speaking: CharId | null; caption: string[] | null; activeCue: Cue | null;
  chars: Record<CharId, { body: BodyParams; face: FaceParams; hands: { L: HandPose; R: HandPose } }>;
  props: {
    folder: V3; paid: boolean; leoGlass: { pos: V3; tilt: number }; riyaGlass: V3; leoWallet: { mode: "hidden" | "hand" | "table"; open: number; carry: V3 };
    note: Placed; card: Placed;
  };
}

function cueAt(lang: Lang, t: number, speaker?: CharId): Cue | null {
  for (const c of LANGUAGES[lang].cues) if ((!speaker || c.speaker === speaker) && t >= c.start - 0.05 && t <= c.end + 0.06) return c;
  return null;
}
function mouth(c: Cue | null, t: number) {
  if (!c) return { open: 0, wide: 0 };
  const x = (t - c.start) * c.envHz, i = Math.floor(x), f = x - i;
  const g = (a: number[], k: number) => (k < 0 || k >= a.length ? 0 : a[k]);
  let o = (g(c.open, i) * (1 - f) + g(c.open, i + 1) * f) / 100, w = (g(c.bright, i) * (1 - f) + g(c.bright, i + 1) * f) / 100;
  const gain = c.speaker === "kabir" && (c.id === "01" || c.id === "10") ? 0.6 : c.speaker === "leo" ? 0.85 : 1;
  o = clamp(o * 1.05, 0, 1) * gain; w = clamp(w, 0, 1);
  return { open: o, wide: w };
}

const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new THREE.Vector3();
function heldPlace(h: HandPose, z: number): Placed {
  _e.set(-h.pitch, h.yaw, h.roll, "YXZ"); _q.setFromEuler(_e); _v.set(0, 0, z).applyQuaternion(_q);
  return { pos: [h.contact[0] + _v.x, h.contact[1] + _v.y, h.contact[2] + _v.z], yaw: h.yaw, pitch: h.pitch, roll: h.roll, visible: true };
}

export function evaluate(frame: number, lang: Lang): FilmState {
  const t = frame / FPS;
  const chars = {} as FilmState["chars"];
  const active = cueAt(lang, t);
  (["leo", "kabir", "riya"] as CharId[]).forEach((id) => {
    const b = bodyAt(id, t), ex = exprAt(id, t), bl = blinkAt(id, t), m = mouth(cueAt(lang, t, id), t);
    const lt = clamp(ex.lt + (1 - ex.lt) * bl + Math.max(0, -b.gazeY) * 0.14, 0, 1);
    chars[id] = {
      body: { lean: b.lean, twist: b.twist, sway: b.sway, headPitch: b.headPitch, headYaw: b.headYaw, headRoll: b.headRoll, breath: b.breath, shift: [0, 0, 0] },
      face: {
        lidTop: [lt, lt], lidBot: [ex.lb * (1 - bl), ex.lb * (1 - bl)], browY: ex.by, browAng: ex.ba, gazeX: b.gazeX, gazeY: b.gazeY,
        smile: ex.smile - m.open * 0.25, smirk: ex.smirk, open: m.open, wide: m.wide,
      },
      hands: { L: handAt(id, "L", t), R: handAt(id, "R", t) },
    };
  });
  const f = folderPos(t), w = leoWallet(t);
  const leoL = chars.leo.hands.L, kabL = chars.kabir.hands.L;
  const nOwn = noteOwner(t), cOwn = cardOwner(t);
  const note: Placed = nOwn === "wallet" ? { pos: NOTE_SLOT, yaw: 0, pitch: 0, roll: 0, visible: w.mode === "table" }
    : nOwn === "hand" ? heldPlace(leoL, -0.02)
    : { pos: [f[0] + NOTE_ON_FOLDER.off[0], f[1] + NOTE_ON_FOLDER.off[1], f[2] + NOTE_ON_FOLDER.off[2]], yaw: NOTE_ON_FOLDER.yaw, pitch: 0, roll: 0, visible: true };
  const card: Placed = cOwn === "wallet" ? { pos: CARD_SLOT, yaw: 0, pitch: 0, roll: 0, visible: true }
    : cOwn === "hand" ? heldPlace(kabL, -0.02)
    : { pos: [f[0] + CARD_ON_FOLDER.off[0], f[1] + CARD_ON_FOLDER.off[1], f[2] + CARD_ON_FOLDER.off[2]], yaw: CARD_ON_FOLDER.yaw, pitch: 0, roll: 0, visible: true };
  const cue = LANGUAGES[lang].cues.find((c) => t >= c.start - 0.05 && t <= c.end + 0.18) ?? null;
  return {
    frame, t, lang, shot: shotAt(t), speaking: active?.speaker ?? null, caption: cue ? cue.caption : null, activeCue: active,
    chars,
    props: { folder: f, paid: receiptPaid(t), leoGlass: leoGlass(t), riyaGlass: riyaGlass(t), leoWallet: { ...w, carry: [leoL.contact[0] + 0.075, leoL.contact[1] - 0.012, leoL.contact[2]] }, note, card },
  };
}
export { SEAT };
