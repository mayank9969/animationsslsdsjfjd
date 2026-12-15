/* ====================================================================
 *  KABIR KA BHOOT JOLOKIA KARMA — timing data (single source of truth)
 *  Everything here is replaceable: dialogue text, cue windows, SFX
 *  cues, camera keys and the end card. Frames are 30 fps.
 * ==================================================================== */

export const FPS = 30;
export const TOTAL_FRAMES = 1800; // 60.0 s
export const OUT_W = 1440;
export const OUT_H = 2560;

export type Lang = "hi" | "en";
export type Speaker = "bunty" | "kabir" | "leo" | "date";

export interface Cue {
  id: string;
  who: Speaker;
  start: number; // frame
  end: number; // frame
  offscreen?: boolean;
  text: Record<Lang, string>;
}

/** Shared cue windows. Hinglish + English use identical timing. */
export const CUES: Cue[] = [
  { id: "s1_bunty", who: "bunty", start: 8, end: 108, text: {
    hi: "Abe pura dabba saaf kar diya?! Tu roommate hai ya nagarpalika ka bulldozer?!",
    en: "Bro inhaled the entire box?! Are you a roommate or an industrial garbage disposal?!" } },
  { id: "s1_kabir", who: "kabir", start: 114, end: 236, text: {
    hi: "Pre-date fuel tha, Bunty! Agle pandrah minute mein bandi aa rahi hai, protein window miss thodi karunga!",
    en: "It was pre-date fuel, Bunty! My match gets here in fifteen minutes. I’m not missing my metabolic window!" } },
  { id: "s2_bunty", who: "bunty", start: 252, end: 372, text: {
    hi: "Protein window ke chakkar mein tune mera specialty burger udaya hai, bhikhari!",
    en: "Metabolic window?! You straight-up stole my twenty-dollar specialty burger, freeloader!" } },
  { id: "s2_kabir", who: "kabir", start: 388, end: 528, text: {
    hi: "Chillar ke liye mat ro! Ek burger hi toh tha. Thoda dil bada rakh—bhaichara on top!",
    en: "Stop crying over pocket change! Expand your mindset—bro code on top!" } },
  { id: "s3_leo", who: "leo", start: 552, end: 738, text: {
    hi: "Dil ka pata nahi, Kabir… par gala sambhal. Tune normal burger nahi khaya. ‘Ghost Pepper Death Challenge’ tha.",
    en: "Mindset won’t save your throat, Kabir. That wasn’t a normal burger. It was the restaurant’s ‘Reaper Death Challenge’." } },
  { id: "s3_kabir", who: "kabir", start: 752, end: 834, text: {
    hi: "Abe gym bro hoon main. Thoda sa spicy sab jhel leta—",
    en: "Please. I eat spicy street food for breakfast, bro. A little pepper isn’t gonna—" } },
  { id: "s4_leo", who: "leo", start: 852, end: 900, text: {
    hi: "Do minute poore ho gaye.",
    en: "Your two minutes are up." } },
  { id: "s4_kabir", who: "kabir", start: 945, end: 1044, text: {
    hi: "Abe… gale mein acid kisne daal diya?! Pet mein aag lag gayi! Paani kahan hai?!",
    en: "Bro… my esophagus feels like battery acid! My stomach’s on fire! Where’s the water?!" } },
  { id: "s4_bunty", who: "bunty", start: 1050, end: 1134, text: {
    hi: "Paani mat peena! Capsaicin oil pura fefde mein phail jayega!",
    en: "Don’t drink water! Water just bonds with the pepper oil and pushes it into your chest!" } },
  { id: "s5_kabir", who: "kabir", start: 1268, end: 1362, text: {
    hi: "Bunty! Doodh de de, bhai! Pair padta hoon! Bandi ne abhi text kiya hai—woh lift mein hai!",
    en: "Bunty! Give me the milk, please! Her car just pulled up outside!" } },
  { id: "s5_bunty", who: "bunty", start: 1390, end: 1496, text: {
    hi: "Arey Kabir bhai… ‘bhaichara on top’ na? Milk hum dono akele share kar rahe hain.",
    en: "Hey, man… ‘bro code on top,’ right? We’re sharing the milk… with ourselves." } },
  { id: "s6_date", who: "date", offscreen: true, start: 1508, end: 1548, text: {
    hi: "Kabir? Main aa gayi!",
    en: "Kabir? It’s me!" } },
  { id: "s6_leo", who: "leo", start: 1628, end: 1698, text: {
    hi: "Date aa gayi, Kabir. Jaake ‘bhaichara’ explain kar.",
    en: "Door’s open, Kabir. Go show your date that bro code." } },
  { id: "s6_bunty", who: "bunty", start: 1704, end: 1796, text: {
    hi: "Body spray accha tha, bhai… bas saans se volcano nikal raha hai!",
    en: "Cologne smells great, bro. Too bad your breath is literal lava!" } },
];

/** The deliberate 1.5 s silence (music + SFX bed fully dropped). */
export const SILENCE = { start: 900, end: 945 };

export type SfxKind = "rustle" | "spray" | "clatter" | "fridge" | "sip" | "doorbell" | "lock" | "door";
export interface SfxCue { id: string; frame: number; kind: SfxKind; label: string; dur?: number }
export const SFX: SfxCue[] = [
  { id: "rustle_1", frame: 56, kind: "rustle", label: "wrapper rustle", dur: 40 },
  { id: "spray_1", frame: 150, kind: "spray", label: "cologne spray", dur: 34 },
  { id: "rustle_2", frame: 262, kind: "rustle", label: "wrapper rustle", dur: 30 },
  { id: "rustle_3", frame: 330, kind: "rustle", label: "wrapper swat", dur: 18 },
  { id: "clatter_1", frame: 926, kind: "clatter", label: "bottle clatter", dur: 40 },
  { id: "fridge_1", frame: 1174, kind: "fridge", label: "fridge open", dur: 30 },
  { id: "sip_1", frame: 1218, kind: "sip", label: "straw sip (slow)", dur: 60 },
  { id: "sip_2", frame: 1372, kind: "sip", label: "straw sip", dur: 22 },
  { id: "bell_1", frame: 1500, kind: "doorbell", label: "doorbell", dur: 34 },
  { id: "lock_1", frame: 1562, kind: "lock", label: "door unlock", dur: 14 },
  { id: "door_1", frame: 1574, kind: "door", label: "door opens", dur: 30 },
];

export const LABEL_LINES = {
  header: "WARNING",
  l1: "BHOOT JOLOKIA EXTRACT",
  l2: "2.2 MILLION SCOVILLE",
  l3: "ACTIVATION DELAY: 2 MINUTES",
};

export const END_CARD_START = 1680; // 0:56
export const END_CARD: Record<Lang, { title: string; a: string; b: string; comment: string; subscribe: string }> = {
  hi: { title: "KABIR KA BHOOT JOLOKIA KARMA", a: "A — 100% DESERVED", b: "B — TOO BRUTAL", comment: "Comment A or B", subscribe: "SUBSCRIBE FOR EPISODE 2" },
  en: { title: "KABIR’S GHOST PEPPER KARMA", a: "A — 100% DESERVED", b: "B — TOO BRUTAL", comment: "Comment A or B", subscribe: "SUBSCRIBE FOR EPISODE 2" },
};

export const SPEAKER_NAME: Record<Speaker, string> = { bunty: "BUNTY", kabir: "KABIR", leo: "LEO", date: "DATE (O.S.)" };
export const SPEAKER_COLOR: Record<Speaker, string> = { bunty: "#f3c21f", kabir: "#ff7a1a", leo: "#35d6cb", date: "#ff7fb6" };

/* ------------------------------ camera ------------------------------ */
export type Vec3 = [number, number, number];
export type FocusTarget = "box" | "bunty" | "kabir" | "leo" | "date" | "label" | "fridge" | "milk" | "door" | "hands";
export interface CamKey {
  f: number;
  pos: Vec3;
  at: Vec3 | "bunty" | "kabir" | "leo" | "date";
  fov: number;
  focus: FocusTarget;
  ease?: "io" | "out" | "in" | "lin" | "expo" | "cut"; // easing of the segment that STARTS at this key
  roll?: number;
}
export interface Shot {
  id: string;
  title: string;
  start: number;
  end: number;
  dof: number; // depth-of-field strength (0 = off)
  shake: number; // handheld amount
  note: string;
  keys: CamKey[];
}

export const SHOTS: Shot[] = [
  { id: "1a", title: "THE EMPTY BOX — macro push + rack focus", start: 0, end: 240, dof: 5, shake: 0.5, note: "Macro on open black box → focus pulls to Bunty lifting wrapper → slide to reveal Kabir at the hallway mirror.", keys: [
    { f: 0, pos: [5.4, 5.0, -1.6], at: [4.9, 4.2, -3.7], fov: 27, focus: "box" },
    { f: 64, pos: [5.8, 5.7, 0.8], at: [4.9, 4.6, -4.5], fov: 34, focus: "box", ease: "io" },
    { f: 100, pos: [5.9, 5.5, 3.6], at: [4.5, 4.4, -6.0], fov: 40, focus: "bunty", ease: "io" },
    { f: 160, pos: [4.2, 5.3, 3.4], at: [2.8, 4.4, -8.5], fov: 52, focus: "bunty", ease: "io" },
    { f: 205, pos: [3.4, 5.3, 2.4], at: [2.3, 4.4, -9.5], fov: 56, focus: "kabir", ease: "lin" },
    { f: 239, pos: [3.2, 5.3, 2.2], at: [2.2, 4.4, -9.6], fov: 56, focus: "kabir" },
  ] },
  { id: "2a", title: "THE ENTITLED FLEX — moving two-shot", start: 240, end: 540, dof: 1.2, shake: 0.6, note: "Sliding two-shot. Wrapper stays between them.", keys: [
    { f: 240, pos: [5.2, 4.9, 2.6], at: [2.6, 4.1, -7.3], fov: 50, focus: "bunty", ease: "io" },
    { f: 380, pos: [2.0, 4.8, 3.2], at: [0.6, 4.2, -7.3], fov: 48, focus: "bunty", ease: "io" },
    { f: 539, pos: [-1.8, 4.8, 2.6], at: [0.2, 4.2, -7.3], fov: 46, focus: "kabir" },
  ] },
  { id: "3a", title: "THE WARNING LABEL — Leo, push on the hands", start: 540, end: 840, dof: 1.8, shake: 0.4, note: "Leo leaning on the island; Kabir flexing in soft focus; push in on the peeling hands.", keys: [
    { f: 540, pos: [8.2, 5.0, 7.0], at: [4.2, 4.0, 0.3], fov: 48, focus: "leo", ease: "io" },
    { f: 700, pos: [6.8, 4.4, 5.8], at: [4.4, 3.9, 0.2], fov: 42, focus: "hands", ease: "io" },
    { f: 839, pos: [6.2, 4.2, 4.9], at: [4.4, 3.8, 0.5], fov: 40, focus: "hands" },
  ] },
  { id: "4a", title: "THE DELAYED FUSE — low-angle label reveal", start: 840, end: 906, dof: 1.2, shake: 0.5, note: "Low angle: Leo turns the label to camera.", keys: [
    { f: 840, pos: [5.9, 1.5, 6.4], at: [4.4, 3.7, 0.3], fov: 60, focus: "label", ease: "io" },
    { f: 905, pos: [5.1, 1.9, 5.2], at: [4.4, 3.8, 0.3], fov: 56, focus: "label" },
  ] },
  { id: "4b", title: "SNAP-ZOOM — Kabir locks, 1.5 s silence", start: 906, end: 1044, dof: 1.2, shake: 0.7, note: "Snap-zoom to Kabir as smug freezes → red face, sweat burst, bottle clatter.", keys: [
    { f: 906, pos: [2.8, 5.0, 0.5], at: "kabir", fov: 46, focus: "kabir", ease: "expo" },
    { f: 913, pos: [2.4, 4.9, -2.4], at: "kabir", fov: 36, focus: "kabir", ease: "io" },
    { f: 1044, pos: [2.2, 4.9, -3.0], at: "kabir", fov: 32, focus: "kabir" },
  ] },
  { id: "4c", title: "BUNTY WARNS — two-shot, Kabir panics", start: 1044, end: 1140, dof: 1.0, shake: 0.9, note: "Bunty delivers the capsaicin warning while Kabir flails.", keys: [
    { f: 1044, pos: [-1.8, 5.0, 3.0], at: [2.4, 4.3, -7.3], fov: 56, focus: "bunty", ease: "io" },
    { f: 1139, pos: [-0.8, 4.9, 2.4], at: [2.4, 4.2, -7.6], fov: 54, focus: "bunty" },
  ] },
  { id: "5a", title: "THE MILK STANDOFF — low tracking scramble", start: 1140, end: 1200, dof: 0.8, shake: 1.2, note: "Fast low track with Kabir to the fridge; reveal the empty shelf.", keys: [
    { f: 1140, pos: [-2.0, 1.7, -5.9], at: "kabir", fov: 58, focus: "kabir", ease: "lin" },
    { f: 1168, pos: [9.6, 1.9, -5.9], at: "kabir", fov: 56, focus: "kabir", ease: "io" },
    { f: 1199, pos: [15.2, 3.4, -3.0], at: [15.0, 3.8, -11.0], fov: 52, focus: "fridge" },
  ] },
  { id: "5b", title: "SLOW SIP — Bunty leaning, Kabir slides to his knees", start: 1200, end: 1268, dof: 2.0, shake: 0.3, note: "Slow sip. Silence lets it land.", keys: [
    { f: 1200, pos: [4.0, 4.6, 3.6], at: [4.5, 4.3, -6.0], fov: 44, focus: "bunty", ease: "io" },
    { f: 1267, pos: [4.2, 4.5, 1.2], at: [4.5, 4.4, -6.0], fov: 38, focus: "bunty" },
  ] },
  { id: "5c", title: "PLEADING — over Bunty, Kabir on his knees", start: 1268, end: 1366, dof: 1.4, shake: 0.8, note: "Reverse over Bunty’s shoulder: Kabir pleads.", keys: [
    { f: 1268, pos: [6.0, 5.0, -9.6], at: [3.6, 3.8, -0.6], fov: 44, focus: "kabir", ease: "io" },
    { f: 1365, pos: [5.6, 4.9, -8.8], at: [3.6, 3.7, -0.6], fov: 38, focus: "kabir" },
  ] },
  { id: "5d", title: "THE ROAST BEGINS — Bunty, relaxed", start: 1366, end: 1500, dof: 1.8, shake: 0.3, note: "Slow push on Bunty; final sip, then the line.", keys: [
    { f: 1366, pos: [3.2, 4.8, 3.4], at: [4.6, 4.4, -6.0], fov: 42, focus: "bunty", ease: "io" },
    { f: 1499, pos: [3.6, 4.7, 0.6], at: [4.6, 4.5, -6.0], fov: 34, focus: "bunty" },
  ] },
  { id: "6a", title: "THE DATE ARRIVES — over Kabir’s shoulder", start: 1500, end: 1572, dof: 1.2, shake: 0.5, note: "OTS toward the apartment door; doorbell; Leo walks to unlock.", keys: [
    { f: 1500, pos: [0.4, 5.2, 2.2], at: [0.1, 4.5, 14.5], fov: 46, focus: "leo", ease: "io" },
    { f: 1571, pos: [0.5, 5.2, 3.0], at: [0.1, 4.5, 14.5], fov: 42, focus: "door" },
  ] },
  { id: "6b", title: "SILENT REACTION + LEO’S LINE — the date sees Kabir", start: 1572, end: 1700, dof: 1.4, shake: 0.4, note: "Door opens. Date’s silent reaction, then slow reframe to Leo beside the open door (dry, matter-of-fact). End card begins at 0:56.", keys: [
    { f: 1572, pos: [0.7, 5.1, 3.4], at: [0.2, 4.6, 15.6], fov: 38, focus: "date", ease: "lin" },
    { f: 1626, pos: [0.7, 5.1, 3.6], at: [0.2, 4.6, 15.2], fov: 38, focus: "date", ease: "io" },
    { f: 1662, pos: [0.9, 5.0, 3.8], at: [0.0, 4.5, 13.2], fov: 44, focus: "leo", ease: "lin" },
    { f: 1699, pos: [1.0, 5.0, 4.0], at: [0.0, 4.5, 13.0], fov: 44, focus: "leo" },
  ] },
  { id: "6c", title: "LAST ROAST — reverse from the doorway", start: 1700, end: 1800, dof: 1.0, shake: 0.35, note: "Reverse past the date: Kabir’s red face, Bunty with milk. End card from 0:56 stays below faces.", keys: [
    { f: 1700, pos: [2.0, 4.8, 19.0], at: [1.9, 4.5, 7.0], fov: 47, focus: "kabir", ease: "io" },
    { f: 1799, pos: [1.9, 4.7, 16.6], at: [2.0, 4.5, 7.0], fov: 44, focus: "kabir" },
  ] },
];

/* --------------------- replaceable lip-sync track ------------------- */
/**
 * Mouth shapes are derived from the cue text (vowel groups spread across the cue
 * window). Replace this function with a phoneme/viseme track from your real audio
 * and nothing else in the project needs to change.
 */
export function mouthAt(cue: Cue, lang: Lang, frame: number): { mo: number; mw: number } {
  const text = cue.text[lang].toLowerCase();
  const syl = text.match(/[aeiouy]+/g) ?? ["a"];
  const t = (frame - cue.start) / Math.max(1, cue.end - cue.start);
  if (t < 0 || t > 1) return { mo: 0, mw: 1 };
  const n = syl.length;
  const idx = Math.min(n - 1, Math.floor(t * n));
  const p = t * n - idx;
  const v = syl[idx][0];
  const shape: Record<string, [number, number]> = { a: [0.9, 1.05], e: [0.5, 1.25], i: [0.35, 1.3], o: [0.75, 0.62], u: [0.55, 0.55], y: [0.4, 1.2] };
  const [mo, mw] = shape[v] ?? [0.6, 1];
  const env = Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.05)), 0.8);
  return { mo: 0.06 + mo * env, mw: 1 + (mw - 1) * env };
}

export function cueAt(frame: number, who?: Speaker): Cue | undefined {
  return CUES.find((c) => frame >= c.start && frame <= c.end && (!who || c.who === who));
}

export function shotAt(frame: number): Shot {
  return SHOTS.find((s) => frame >= s.start && frame < s.end) ?? SHOTS[SHOTS.length - 1];
}

export const fmtTime = (f: number) => {
  const s = f / FPS;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, "0")}`;
};
