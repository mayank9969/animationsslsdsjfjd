import type { Lang } from "../config";
import hinglishCues from "./cues.hinglish.json";
import englishCues from "./cues.english.json";

/** One spoken clip with its REAL measured duration and 60 Hz mouth envelopes (see tools/generate_voices.py). */
export type CharacterId = "leo" | "kabir" | "riya";
export type CharacterNames = Record<CharacterId, string>;

export interface Cue {
  id: string; speaker: CharacterId; file: string;
  start: number; duration: number; end: number; text: string; caption: string[];
  envHz: number; open: number[]; bright: number[];
}

export interface ReceiptLine { name: string; qty?: string; amount: number; leo?: boolean }
export interface LangData {
  id: Lang; label: string; locale: string; characters: CharacterNames; cues: Cue[];
  money: {
    symbol: string; total: number; drink: number; paid: number; remaining: number; debt: number;
    noteKind: "inr100" | "usd5"; fmt: (n: number) => string;
  };
  receipt: { restaurant: string; sub: string; lines: ReceiptLine[]; service: number; serviceLabel: string; table: string };
}

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const usd = (n: number) => "$" + n.toLocaleString("en-US");

/** Edit amounts here — the receipt texture, banknote and arithmetic checks all derive from this. */
export const LANGUAGES: Record<Lang, LangData> = {
  hinglish: {
    id: "hinglish", label: "Hinglish", locale: "hi-IN",
    characters: { kabir: "Kabir", leo: "Leo", riya: "Riya" },
    cues: hinglishCues as unknown as Cue[],
    money: { symbol: "₹", total: 14800, drink: 100, paid: 100, remaining: 14700, debt: 40, noteKind: "inr100", fmt: inr },
    receipt: {
      restaurant: "AURUM & ASH", sub: "Fine dining · Mumbai", table: "TABLE 7",
      lines: [
        { name: "Chef's Tasting Menu", qty: "x2", amount: 9000 },
        { name: "Wagyu Tenderloin", qty: "x1", amount: 2600 },
        { name: "Mocktail Flight", qty: "x2", amount: 1200 },
        { name: "Lime Water", qty: "x1", amount: 100, leo: true },
        { name: "Dessert Platter", qty: "x1", amount: 900 },
      ],
      service: 1000, serviceLabel: "Service & GST",
    },
  },
  english: {
    id: "english", label: "English", locale: "en-US",
    characters: { kabir: "Ethan", leo: "Luke", riya: "Grace" },
    cues: englishCues as unknown as Cue[],
    money: { symbol: "$", total: 185, drink: 5, paid: 5, remaining: 180, debt: 3, noteKind: "usd5", fmt: usd },
    receipt: {
      restaurant: "AURUM & ASH", sub: "Fine dining · Downtown", table: "TABLE 7",
      lines: [
        { name: "Chef's Tasting Menu", qty: "x2", amount: 100 },
        { name: "Wagyu Tenderloin", qty: "x1", amount: 35 },
        { name: "Mocktail Flight", qty: "x2", amount: 18 },
        { name: "Lime Water", qty: "x1", amount: 5, leo: true },
        { name: "Dessert Platter", qty: "x1", amount: 14 },
      ],
      service: 13, serviceLabel: "Service & Tax",
    },
  },
};

/** Arithmetic self-check used by the preview HUD and the QA script. */
export function checkMoney(l: LangData) {
  const sub = l.receipt.lines.reduce((s, x) => s + x.amount, 0);
  const drink = l.receipt.lines.find((x) => x.leo)?.amount ?? 0;
  return {
    itemsPlusService: sub + l.receipt.service, total: l.money.total,
    totalOk: sub + l.receipt.service === l.money.total,
    drinkOk: drink === l.money.drink && l.money.paid === l.money.drink,
    remainingOk: l.money.total - l.money.paid === l.money.remaining,
  };
}
