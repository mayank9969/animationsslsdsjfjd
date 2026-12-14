/**
 * Camera plan: stable, motivated coverage on one side of the booth's 180-degree axis.
 * Eye-level OTS/reverses carry dialogue; low inserts reveal the props; no orbits or whip moves.
 */
import type { V3 } from "../math";

export interface Shot { id: string; name: string; start: number; end: number; pos: V3; target: V3; fov: number }

const THREE_SHOT = { pos: [0.28, 1.34, 4.65] as V3, target: [0.27, 1.14, -0.4] as V3, fov: 52 };
const KABIR_CU = { pos: [0.43, 1.46, 2.45] as V3, target: [0.12, 1.31, -0.62] as V3, fov: 34 };
const LEO_CU = { pos: [-0.92, 1.46, 2.1] as V3, target: [-0.78, 1.31, -0.62] as V3, fov: 33 };
const LEO_OTS = { pos: [-1.18, 1.52, 1.55] as V3, target: [0.12, 1.18, -0.62] as V3, fov: 39 };
const RIYA_CU = { pos: [0.83, 1.46, 1.92] as V3, target: [1.22, 1.31, -0.06] as V3, fov: 32 };
const RIYA_OTS = { pos: [1.55, 1.5, 0.82] as V3, target: [0.12, 1.2, -0.62] as V3, fov: 41 };

const RECEIPT_INSERT = { pos: [-0.09, 1.22, 0.38] as V3, target: [-0.09, 0.77, -0.1] as V3, fov: 34 };
const WALLET_INSERT = { pos: [-0.62, 1.02, 0.55] as V3, target: [-0.62, 0.75, -0.34] as V3, fov: 42 };
const NOTE_INSERT = { pos: [-0.28, 0.98, 0.28] as V3, target: [-0.34, 0.76, -0.12] as V3, fov: 43 };
const CARD_INSERT = { pos: [0.78, 1.03, 0.42] as V3, target: [0.72, 0.77, -0.16] as V3, fov: 40 };

// Dialogue holds are 3–5 s; prop inserts are deliberate 2 s punctuation.
export const SHOTS: Shot[] = [
  { id: "S01", name: "The hidden demand · Riya unaware", start: 0, end: 5, pos: [1.9, 1.42, 2.0], target: [-0.22, 1.1, -0.65], fov: 38 },
  { id: "S02a", name: "Receipt reveal", start: 5, end: 7, ...RECEIPT_INSERT },
  { id: "S02b", name: "Leo's reaction", start: 7, end: 9, ...LEO_CU },
  { id: "S03", name: "Whisper over Leo's shoulder", start: 9, end: 13, ...LEO_OTS },
  { id: "S04a", name: "The skeptical pause · master", start: 13, end: 15.3, ...THREE_SHOT },
  { id: "S04b", name: "Leo's dry Maggi callback", start: 15.3, end: 20, ...LEO_CU },
  { id: "S05", name: "Riya reads the room", start: 20, end: 24, ...RIYA_CU },
  { id: "S06", name: "Kabir's excuse", start: 24, end: 28, ...KABIR_CU },
  { id: "S07a", name: "Wallet opens · insert", start: 28, end: 30, ...WALLET_INSERT },
  { id: "S07b", name: "Leo's note lands", start: 30, end: 32, ...NOTE_INSERT },
  { id: "S08", name: "Responsibility across the table", start: 32, end: 36, ...LEO_OTS },
  { id: "S09a", name: "Riya spots the card", start: 36, end: 39, ...RIYA_CU },
  { id: "S09b", name: "Card reveal · insert", start: 39, end: 41, ...CARD_INSERT },
  { id: "S10", name: "Kabir's last excuse · Riya's side", start: 41, end: 44, ...RIYA_OTS },
  { id: "S11", name: "Dry punchline · reaction master", start: 44, end: 48.01, ...THREE_SHOT },
];

export function shotAt(t: number): Shot {
  for (const s of SHOTS) if (t >= s.start && t < s.end) return s;
  return SHOTS[SHOTS.length - 1];
}
