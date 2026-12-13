/**
 * Prop motion + ownership, as pure functions of time. These are the single source of truth for where props are;
 * hand keys in poses.ts either follow these paths (grips) or are free.
 */
import { curve, curve3, type V3, type Key3 } from "../math";
import { H, LEO_GLASS_REST, RIYA_GLASS_REST, LEO_WALLET, KABIR_WALLET } from "./layout";

export const FOLDER_Y = H;
const FK: Key3[] = [[0, [0.08, H, -0.16]], [0.7, [0.08, H, -0.16]], [1.55, [-0.2, H, -0.16]], [32.5, [-0.2, H, -0.16]], [34.15, [0.02, H, -0.16]]];
export const folderPos = (t: number): V3 => curve3(FK, t);

/** Leo's lime-water glass: rests, is lifted for the final sip, set back down. tilt = rotation about x (negative: rim toward Leo). */
const LG: [number, V3, number][] = [
  [0, LEO_GLASS_REST, 0], [46.45, LEO_GLASS_REST, 0], [47.0, [-0.86, H + 0.36, -0.42], -0.55], [47.2, [-0.86, H + 0.36, -0.42], -0.6], [47.55, LEO_GLASS_REST, 0],
];
export function leoGlass(t: number): { pos: V3; tilt: number } {
  return { pos: curve3(LG.map((k) => [k[0], k[1]] as [number, V3]), t), tilt: curve(LG.map((k) => [k[0], k[2]] as [number, number]), t) };
}
const RG: Key3[] = [[0, RIYA_GLASS_REST], [4.05, RIYA_GLASS_REST], [4.95, [0.92, H + 0.2, -0.1]], [16.3, [0.92, H + 0.2, -0.1]], [17.35, RIYA_GLASS_REST]];
export const riyaGlass = (t: number): V3 => curve3(RG, t);

/** Leo's wallet: hidden inside his jacket until drawn, carried, then open on the table. */
export function leoWallet(t: number): { mode: "hidden" | "hand" | "table"; open: number } {
  if (t < 28.28) return { mode: "hidden", open: 0 };
  if (t < 28.95) return { mode: "hand", open: 0 };
  return { mode: "table", open: curve([[28.95, 0], [29.3, 1]], t) };
}
export const LEO_WALLET_POS = LEO_WALLET;
export const KABIR_WALLET_POS = KABIR_WALLET;

export type Owner = "wallet" | "hand" | "folder";
export const T_NOTE_GRIP = 29.3, T_NOTE_RELEASE = 31.0;
export const noteOwner = (t: number): Owner => (t < T_NOTE_GRIP ? "wallet" : t < T_NOTE_RELEASE ? "hand" : "folder");
export const T_CARD_GRIP = 41.35, T_CARD_RELEASE = 46.12;
export const cardOwner = (t: number): Owner => (t < T_CARD_GRIP ? "wallet" : t < T_CARD_RELEASE ? "hand" : "folder");
/** Receipt shows Leo's ₹100 / $5 as paid once the note is laid on the folder. */
export const receiptPaid = (t: number) => t >= T_NOTE_RELEASE;

/** Resting poses relative to the folder. */
export const NOTE_ON_FOLDER: { off: V3; yaw: number } = { off: [-0.11, 0.0143, 0.03], yaw: 0.06 };
export const CARD_ON_FOLDER: { off: V3; yaw: number } = { off: [0.155, 0.0178, 0.085], yaw: 0.2 };
