/** Set geography (world metres). +x = screen-right, +z = toward the main camera. Table top is TABLE_Y. */
import { TABLE_Y } from "../config";
import type { V3 } from "../math";

export const H = TABLE_Y;
export const SEAT = {
  leo: { pos: [-0.8, 0, -0.72] as V3, yaw: 0.14 },
  kabir: { pos: [0.12, 0, -0.72] as V3, yaw: -0.1 },
  riya: { pos: [1.32, 0, -0.1] as V3, yaw: -0.92 },
};
export const KABIR_WALLET: V3 = [0.64, H, -0.26];
export const PHONE: V3 = [0.36, H, -0.2];
export const LEO_GLASS_REST: V3 = [-1.0, H, -0.2];
export const RIYA_GLASS_REST: V3 = [0.93, H, -0.14];
export const LEO_WALLET: V3 = [-0.62, H, -0.34];
export const CUP_POS: V3 = [-0.45, H, 0.3];
export const CANDLE_POS: V3 = [0.3, H, 0.33];
/** Kabir's bank card, resting in the right slot of his open wallet; its coloured front edge protrudes ~3 cm. */
export const CARD_SLOT: V3 = [KABIR_WALLET[0] + 0.082, H + 0.0135, KABIR_WALLET[2] + 0.092];
/** Where the note lies in Leo's open wallet. */
export const NOTE_SLOT: V3 = [LEO_WALLET[0] - 0.045, H + 0.0148, LEO_WALLET[2] - 0.03];
/** Head (eye-level) points used as gaze targets. */
export const HEAD = { leo: [-0.78, 1.38, -0.62] as V3, kabir: [0.12, 1.38, -0.62] as V3, riya: [1.22, 1.38, -0.06] as V3 };
