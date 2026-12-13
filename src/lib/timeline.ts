/**
 * THE ₹300 WI-FI BILL — single source of truth for the short.
 *
 * Every subsystem (poses, camera, characters, props, final-state readouts)
 * reads this deterministic timeline. Seeking directly to any frame must
 * produce exactly the same state as playing into that frame.
 */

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
    end: 479,
    title: 'Leo Sees the Answer',
    beat: 'Leo’s eyes travel from the sneakers to Aman’s tablet. Head follows; one eyebrow lifts.',
    coverage: 'Tight three-quarter',
    proof: 'Eye lead · realized idea',
  },
  {
    index: 6,
    id: 'pickup',
    start: 480,
    end: 614,
    title: 'Pick-up with Weight',
    beat: 'Two grounded steps to the desk. Fingers find the tablet. The mat stays; the tablet lifts.',
    coverage: 'Unbroken medium profile',
    proof: 'Two foot plants · weighted lift',
  },
  {
    index: 7,
    id: 'counter',
    start: 615,
    end: 719,
    title: 'The Counter-Offer',
    beat: 'Leo types 2000, shows the phone beside the tablet and tips his chin toward Rohit’s wallet.',
    coverage: 'Medium two-shot',
    proof: '2000 display · clean cover frame',
    amount: '₹2,000',
  },
  {
    index: 8,
    id: 'panic',
    start: 720,
    end: 809,
    title: 'Interest Becomes Panic',
    beat: 'Rohit opens his wallet. Aman rises into the aisle; Leo brings the tablet closer to his chest.',
    coverage: 'Close wallet → short pan to Aman',
    proof: 'Extra money stays in wallet',
  },
  {
    index: 9,
    id: 'mirror',
    start: 810,
    end: 929,
    title: 'Mirror the Excuse',
    beat: 'Leo protects the tablet with his chest, then repeats Aman’s shrug. The logic lands.',
    coverage: 'Medium profile / all hands',
    proof: 'Phone → tablet → shoes chain',
  },
  {
    index: 10,
    id: 'refund',
    start: 930,
    end: 1049,
    title: 'Refund the Buyer',
    beat: 'Aman retrieves the same two ₹500 notes, returns them to Rohit, and points at the shoes.',
    coverage: 'Clear two-shot, handoff in view',
    proof: 'Same notes · deliberate release',
    amount: '₹1,000',
  },
  {
    index: 11,
    id: 'return',
    start: 1050,
    end: 1199,
    title: 'Return Both Shoes',
    beat: 'Rohit unseats each red high-top with one hand under the heel. Both reach Leo’s cubby.',
    coverage: 'Low medium → cubby insert',
    proof: 'Two shoes, together · sock exit',
  },
  {
    index: 12,
    id: 'tablet',
    start: 1200,
    end: 1289,
    title: 'Give the Tablet Back',
    beat: 'The tablet meets the mat, then Leo releases. Aman’s hand covers it. Shoes are cased.',
    coverage: 'Established desk-side composition',
    proof: 'Surface contact before release',
  },
  {
    index: 13,
    id: 'settle',
    start: 1290,
    end: 1409,
    title: 'Settle the Actual Debt',
    beat: 'One ₹200 + one ₹100 beside Aman’s phone. Shoes secure, tablet safe. Leo nods.',
    coverage: 'Close insert → widening hold',
    proof: 'Exact ₹300 · final hold',
    amount: '₹300',
  },
];

export const frameToShot = (frame: number): Shot => {
  const f = Math.max(0, Math.min(LAST_FRAME, Math.round(frame)));
  return SHOTS.find((shot) => f >= shot.start && f <= shot.end) ?? SHOTS[SHOTS.length - 1];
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
