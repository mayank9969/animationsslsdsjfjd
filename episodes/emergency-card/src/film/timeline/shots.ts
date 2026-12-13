/** Camera plan. Stable eye-level mediums + motivated inserts. No orbits, no zooms: each shot is a fixed lens. Edit freely. */
import type { V3 } from "../math";

export interface Shot { id: string; name: string; start: number; end: number; pos: V3; target: V3; fov: number }

const THREE_SHOT = { pos: [0.28, 1.3, 4.6] as V3, target: [0.27, 1.12, -0.4] as V3, fov: 52 };
const KABIR_WALLET = { pos: [0.3, 1.4, 2.9] as V3, target: [0.36, 1.1, -0.5] as V3, fov: 34 };
const RIYA_MED = { pos: [-0.5, 1.4, 2.5] as V3, target: [1.15, 1.22, -0.1] as V3, fov: 34 };

export const SHOTS: Shot[] = [
  { id: "S01", name: "Hidden demand", start: 0, end: 5, pos: [1.9, 1.42, 2.0], target: [-0.22, 1.1, -0.65], fov: 38 },
  { id: "S02a", name: "Receipt insert", start: 5, end: 6.4, pos: [-0.09, 1.22, 0.38], target: [-0.09, 0.77, -0.1], fov: 34 },
  { id: "S02b", name: "Leo speaks", start: 6.4, end: 9, pos: [-0.35, 1.4, 2.3], target: [-0.85, 1.12, -0.55], fov: 32 },
  { id: "S03", name: "The promise (Kabir + wallet)", start: 9, end: 13, ...KABIR_WALLET },
  { id: "S04", name: "Maggi callback (wide hold)", start: 13, end: 20, ...THREE_SHOT },
  { id: "S05", name: "Riya realises", start: 20, end: 24, ...RIYA_MED },
  { id: "S06", name: "The excuse", start: 24, end: 28, ...KABIR_WALLET },
  { id: "S07", name: "Leo pays", start: 28, end: 32, pos: [-0.5, 1.34, 1.75], target: [-0.45, 1.05, -0.4], fov: 38 },
  { id: "S08", name: "Responsibility returns", start: 32, end: 36, pos: [-0.3, 1.4, 3.1], target: [-0.3, 1.1, -0.5], fov: 40 },
  { id: "S09a", name: "Riya's eyeline", start: 36, end: 37, pos: [0.3, 1.35, 2.25], target: [1.2, 1.25, -0.1], fov: 30 },
  { id: "S09b", name: "Wallet insert", start: 37, end: 38.6, pos: [0.74, 1.1, 1.0], target: [0.74, 0.78, -0.27], fov: 42 },
  { id: "S10", name: "One last excuse", start: 38.6, end: 44, pos: [0.7, 1.4, 3.1], target: [0.7, 1.15, -0.45], fov: 44 },
  { id: "S11", name: "The payoff", start: 44, end: 48.01, ...THREE_SHOT },
];

export function shotAt(t: number): Shot {
  for (const s of SHOTS) if (t >= s.start && t < s.end) return s;
  return SHOTS[SHOTS.length - 1];
}
