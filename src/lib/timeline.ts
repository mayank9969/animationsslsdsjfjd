/**
 * THE ₹300 WI-FI BILL — single source of truth for the short.
 *
 * Every subsystem (poses, camera, characters, props, final-state readouts)
 * reads this deterministic timeline. Seeking directly to any frame must
 * produce exactly the same state as playing into that frame.
 */

import type { Language } from './dialogue';

export const FPS = 30;
export const DURATION_SECONDS = 47;
export const TOTAL_FRAMES = FPS * DURATION_SECONDS; // 1410 frames, 0..1409
export const LAST_FRAME = TOTAL_FRAMES - 1;
export const EXPORT_WIDTH = 1440;
export const EXPORT_HEIGHT = 2560;
export const PREVIEW_ASPECT = 9 / 16;

export type Shot = {
  index: number;
  id: string;
  start: number;
  end: number;
  title: string;
  beat: string;
  coverage: string;
  proof: string;
  amount?: string;
};

export const SHOTS: Shot[] = [
  {
    index: 1,
    id: 'caught',
    start: 0,
    end: 89,
    title: 'Caught in the Act',
    beat: 'Rohit laces Leo’s red high-tops while Aman pockets two ₹500 notes. Leo appears in the doorway.',
    coverage: 'Low three-quarter / past open door',
    proof: 'Shoes + handoff + Leo’s eyeline',
    amount: '₹1,000',
  },
  {
    index: 2,
    id: 'ownership',
    start: 90,
    end: 194,
    title: 'Ownership & Objection',
    beat: 'Leo reads the shoes, the shoe box, the ₹15,000 sticker, then taps his own chest.',
    coverage: 'Medium three-shot from Leo’s side',
    proof: 'Sticker · ownership gesture',
    amount: '₹15,000',
  },
  {
    index: 3,
    id: 'excuse',
    start: 195,
    end: 299,
    title: 'The Excuse',
    beat: 'Aman raises his phone: Wi-Fi pictogram + ₹300. He settles into a shrug and sets the phone down.',
    coverage: 'Medium close / phone & eyeline',
    proof: 'Readable Wi-Fi debt',
    amount: '₹300',
  },
  {
    index: 4,
    id: 'bargain',
    start: 300,
    end: 389,
    title: 'The Buyer Enjoys It',
    beat: 'Rohit plants the heel, tests the toe, resets the tongue and gives Aman a satisfied nod.',
    coverage: 'Low medium on Rohit’s feet',
    proof: 'Grounded sole · approving nod',
  },
  {
    index: 5,
    id: 'answer',
    start: 390,
    end: 434,
    title: 'Leo Sees the Answer',
    beat: 'Leo’s eyes travel from the sneakers to Aman’s tablet. Head follows; one eyebrow lifts.',
    coverage: 'Tight three-quarter',
    proof: 'Eye lead · realized idea',
  },
  {
    index: 6,
    id: 'pickup',
    start: 435,
    end: 479,
    title: 'Quick Tablet Pick-Up',
    beat: 'Leo moves to the desk, grips the tablet and lifts it cleanly from the mat.',
    coverage: 'Fast profile → hand insert → reveal',
    proof: 'Mat stays put · tablet clears before the offer',
  },
  {
    index: 7,
    id: 'counter',
    start: 480,
    end: 584,
    title: 'The Counter-Offer',
    beat: 'Leo types 2000, shows the phone beside the tablet and tips his chin toward Rohit’s wallet.',
    coverage: 'Medium two-shot',
    proof: '2000 display · clean cover frame',
    amount: '₹2,000',
  },
  {
    index: 8,
    id: 'panic',
    start: 585,
    end: 674,
    title: 'Interest Becomes Panic',
    beat: 'Rohit opens his wallet. Aman rises into the aisle; Leo brings the tablet closer to his chest.',
    coverage: 'Close wallet → short pan to Aman',
    proof: 'Extra money stays in wallet',
  },
  {
    index: 9,
    id: 'mirror',
    start: 675,
    end: 794,
    title: 'Mirror the Excuse',
    beat: 'Leo protects the tablet with his chest, then repeats Aman’s shrug. The logic lands.',
    coverage: 'Medium profile / all hands',
    proof: 'Phone → tablet → shoes chain',
  },
  {
    index: 10,
    id: 'refund',
    start: 795,
    end: 914,
    title: 'Refund the Buyer',
    beat: 'Aman retrieves the same two ₹500 notes, returns them to Rohit, and points at the shoes.',
    coverage: 'Clear two-shot, handoff in view',
    proof: 'Same notes · deliberate release',
    amount: '₹1,000',
  },
  {
    index: 11,
    id: 'return',
    start: 915,
    end: 1064,
    title: 'Return Both Shoes',
    beat: 'Rohit unseats each red high-top with one hand under the heel. Both reach Leo’s cubby.',
    coverage: 'Low medium → cubby insert',
    proof: 'Two shoes, together · sock exit',
  },
  {
    index: 12,
    id: 'tablet',
    start: 1065,
    end: 1154,
    title: 'Give the Tablet Back',
    beat: 'The tablet meets the mat, then Leo releases. Aman’s hand covers it. Shoes are cased.',
    coverage: 'Established desk-side composition',
    proof: 'Surface contact before release',
  },
  {
    index: 13,
    id: 'settle',
    start: 1155,
    end: 1409,
    title: 'Settle the Actual Debt',
    beat: 'One ₹200 + one ₹100 beside Aman’s phone. Shoes secure, tablet safe. Leo nods; the closing poll asks if he did the right thing.',
    coverage: 'Close insert → widening hold · audience poll',
    proof: 'Exact ₹300 · yes/no poll · comments CTA',
    amount: '₹300',
  },
];

const ENGLISH_SHOT_COPY: Record<string, Partial<Shot>> = {
  caught: {
    beat: 'Ryan laces Leo’s red high-tops while Adam accepts a $50 note. Leo appears in the doorway.',
    amount: '$50',
  },
  ownership: {
    beat: 'Leo reads the shoes, the shoe box, the $150 sticker, then taps his own chest.',
    amount: '$150',
  },
  excuse: {
    beat: 'Adam raises his phone: Wi-Fi pictogram + $15. He settles into a shrug and sets the phone down.',
    proof: 'Readable $15 Wi-Fi debt',
    amount: '$15',
  },
  bargain: {
    beat: 'Ryan plants the heel, tests the toe, resets the tongue and gives Adam a satisfied nod.',
  },
  answer: {
    beat: 'Leo’s eyes travel from the sneakers to Adam’s tablet. His head follows; one eyebrow lifts.',
  },
  pickup: {
    title: 'Quick Tablet Pick-Up',
    beat: 'Leo moves to the desk, grips the tablet and lifts it cleanly from the mat.',
    coverage: 'Fast profile → hand insert → reveal',
    proof: 'Mat stays put · tablet clears before the offer',
  },
  counter: {
    beat: 'Leo enters 40, shows the $40 phone display beside the tablet and tips his chin toward Ryan’s wallet.',
    proof: '$40 display · faces and tablet in frame',
    amount: '$40',
  },
  panic: {
    beat: 'Ryan opens his wallet. Adam rises into the aisle; Leo brings the tablet closer to his chest.',
  },
  mirror: {
    beat: 'Leo protects the tablet with his chest, then repeats Adam’s shrug. The logic lands.',
  },
  refund: {
    beat: 'Adam returns the same $50 note to Ryan, then points at the shoes.',
    amount: '$50',
  },
  return: {
    beat: 'Ryan grips each heel, loosens the shoe, clears each foot and sets both sneakers down.',
  },
  tablet: {
    beat: 'The tablet meets the mat before Leo releases it. Adam’s hand covers it; the shoes return to the cubby.',
  },
  settle: {
    beat: 'One $10 + one $5 beside Adam’s phone. Shoes secure, tablet safe. Leo nods; the closing poll asks if he did the right thing.',
    coverage: 'Close insert → widening hold · audience poll',
    proof: 'Exact $15 · yes/no poll · comments CTA',
    amount: '$15',
  },
};

export function localizedShot(shot: Shot, language: Language): Shot {
  if (language === 'hinglish') return shot;
  return { ...shot, ...ENGLISH_SHOT_COPY[shot.id] };
}

export const frameToShot = (frame: number, language?: Language): Shot => {
  const f = Math.max(0, Math.min(LAST_FRAME, Math.round(frame)));
  const shot = SHOTS.find((item) => f >= item.start && f <= item.end) ?? SHOTS[SHOTS.length - 1];
  return language ? localizedShot(shot, language) : shot;
};

export function timecode(frame: number): string {
  const f = Math.max(0, Math.min(LAST_FRAME, Math.round(frame)));
  const seconds = Math.floor(f / FPS);
  const mm = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const ss = (seconds % 60).toString().padStart(2, '0');
  const ff = (f % FPS).toString().padStart(2, '0');
  return `${mm}:${ss}:${ff}`;
}

export function secondsLabel(frame: number): string {
  return `${(frame / FPS).toFixed(2)}s`;
}

/**
 * Money / prop ledger. This is both the animation contract and the on-page
 * continuity inspector. The renderer is the authority for the actual state.
 */
export const PROP_LEDGER = [
  {
    id: 'shoe-sale',
    label: 'Shoe sale',
    amount: '₹1,000',
    origin: 'Rohit’s wallet',
    handoff: 'Shots 1–10 · two ₹500 notes → Aman’s pocket',
    final: 'Same notes returned to Rohit',
  },
  {
    id: 'shoe-price',
    label: 'Sneaker value',
    amount: '₹15,000',
    origin: 'Sticker, Leo’s cubby',
    handoff: 'Shot 2 · readable for 1s+',
    final: 'Red high-tops back in cubby',
  },
  {
    id: 'wifi-debt',
    label: 'Wi-Fi debt',
    amount: '₹300',
    origin: 'Aman’s phone screen',
    handoff: 'Shot 3 · 1s steady hold',
    final: 'Paid: one ₹200 + one ₹100',
  },
  {
    id: 'counter',
    label: 'Tablet counter-offer',
    amount: '₹2,000',
    origin: 'Leo’s phone keypad',
    handoff: 'Shot 7 · display beside tablet',
    final: 'Never completed; tablet returned',
  },
  {
    id: 'buyer-money',
    label: 'Buyer’s extra money',
    amount: '₹2,000',
    origin: 'Rohit’s wallet',
    handoff: 'Shot 8 · wallet opened only',
    final: 'Stays inside wallet',
  },
] as const;

type LedgerEntry = { id: string; label: string; amount: string; origin: string; handoff: string; final: string };

export function ledgerFor(language: Language) {
  if (language === 'hinglish') return PROP_LEDGER;
  const english: Record<string, Partial<LedgerEntry>> = {
    'shoe-sale': { amount: '$50', handoff: 'Shots 1–10 · one $50 note → Adam’s pocket', final: 'Same $50 note returned to Ryan' },
    'shoe-price': { amount: '$150', handoff: 'Shot 2 · readable for 1s+', final: 'Red high-tops back in cubby' },
    'wifi-debt': { amount: '$15', origin: 'Adam’s phone screen', handoff: 'Shot 3 · 1s steady hold', final: 'Paid: one $10 + one $5' },
    counter: { amount: '$40', origin: 'Leo’s phone keypad', handoff: 'Shot 7 · display beside tablet', final: 'Never completed; tablet returned' },
    'buyer-money': { amount: '$40', origin: 'Ryan’s wallet', handoff: 'Shot 8 · wallet opened only', final: 'Stays inside Ryan’s wallet' },
  };
  return PROP_LEDGER.map((entry) => ({ ...entry, ...english[entry.id] }));
}

export const CAMERA_SPEC = {
  aspect: '9:16',
  targetWidth: EXPORT_WIDTH,
  targetHeight: EXPORT_HEIGHT,
  fps: FPS,
  frames: `0–${LAST_FRAME}`,
  startingVerticalFov: '35–45°',
  colorPipeline: 'ACES Filmic · sRGB · restrained exposure',
  shadows: 'Directional key, PCFSoft 2048 map, cool window fill',
} as const;

/** Easing / interval helpers shared by all scene modules. */
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number) => clamp((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t: number) => t * t * t;
export const window01 = (frame: number, start: number, end: number) => smooth(clamp((frame - start) / Math.max(1, end - start)));
export const deg = (n: number) => (n * Math.PI) / 180;

export const blinkAt = (frame: number, offset = 0): number => {
  const marks = [18, 73, 148, 243, 329, 424, 558, 678, 773, 892, 1000, 1116, 1249, 1364];
  let lid = 0;
  for (const mark of marks) {
    const local = frame - (mark + offset);
    if (local >= 0 && local < 5) {
      lid = Math.max(lid, Math.sin((local / 5) * Math.PI));
    }
  }
  return lid;
};

export const CAPTURE_PARAMS = new URLSearchParams(
  typeof window !== 'undefined' ? window.location.search : '',
);
export const IS_CAPTURE = CAPTURE_PARAMS.get('capture') === '1';
