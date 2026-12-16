import retimedTimelineJson from "./retimed-timeline.json";

/* ====================================================================
 *  KABIR KA BHOOT JOLOKIA KARMA — source animation + retimed output data
 *  Source poses, camera keys, and event frames remain in the original 60 s
 *  coordinate system. The per-language 30 fps map expands them into the
 *  shared 96 s preview/export timeline without speeding up dialogue.
 * ==================================================================== */

export const FPS = 30;
export const SOURCE_TOTAL_FRAMES = 1800; // original animation: 60.0 s
export const TOTAL_FRAMES = 2880; // retimed language master: 96.0 s
export const OUT_W = 1440;
export const OUT_H = 2560;

export type Lang = "hi" | "en";
export type Speaker = "bunty" | "kabir" | "leo" | "date";

export interface Cue {
  id: string;
  who: Speaker;
  start: number; // source frame for CUES; output speech frame for RetimedCue
  end: number; // source inclusive frame for CUES; output exclusive frame for RetimedCue
  offscreen?: boolean;
  text: Record<Lang, string>;
}

export interface RetimedCue extends Cue {
  audioStartFrame: number;
  audioEndFrame: number;
  filePath: string | null;
  hasAudio: boolean;
  durationIsEstimate: boolean;
  status: string;
  speechDurationSeconds: number;
  paddedDurationSeconds: number;
}

interface RetimeAnchor { outputFrame: number; sourceFrame: number }
interface PlacedCue {
  id: string;
  startFrame: number;
  endFrame: number;
  audioStartFrame: number;
  audioEndFrame: number;
  sourceStartFrame: number;
  sourceEndFrameExclusive: number;
  speechDurationSeconds: number;
  paddedDurationSeconds: number;
  filePath: string | null;
  hasAudio: boolean;
  durationIsEstimate: boolean;
  status: string;
}
interface RetimedLanguageTrack {
  cues: PlacedCue[];
  anchors: RetimeAnchor[];
  silence: { startFrame: number; endFrame: number };
  sfxOverrides: Record<string, number>;
}
interface RetimedTimelineData {
  fps: number;
  sourceTotalFrames: number;
  totalFrames: number;
  durationSeconds: number;
  byLanguage: Record<Lang, RetimedLanguageTrack>;
}
const RETIMED_TIMELINE = retimedTimelineJson as unknown as RetimedTimelineData;

/** Original shared source cue windows. Retimed tracks are language-specific. */
export const CUES: Cue[] = [
  { id: "s1_bunty", who: "bunty", start: 8, end: 108, text: {
    hi: "Abe pura dabba saaf kar diya?! Tu roommate hai ya nagarpalika ka bulldozer?!",
    en: "Bro inhaled the entire box?! Are you a roommate or an industrial garbage disposal?!" } },
  { id: "s1_kabir", who: "kabir", start: 114, end: 236, text: {
    hi: "Pre-date fuel tha, Bunty! Agle pandrah minute mein bandi aa rahi hai, protein window miss thodi karunga!",
    en: "It was pre-date fuel, Ben! My match gets here in fifteen minutes. I’m not missing my metabolic window!" } },
  { id: "s2_bunty", who: "bunty", start: 252, end: 372, text: {
    hi: "Protein window ke chakkar mein tune mera specialty burger udaya hai, bhikhari!",
    en: "Metabolic window?! You straight-up stole my twenty-dollar specialty burger, freeloader!" } },
  { id: "s2_kabir", who: "kabir", start: 388, end: 528, text: {
    hi: "Chillar ke liye mat ro! Ek burger hi toh tha. Thoda dil bada rakh—bhaichara on top!",
    en: "Stop crying over pocket change! Expand your mindset—bro code on top!" } },
  { id: "s3_leo", who: "leo", start: 552, end: 738, text: {
    hi: "Dil ka pata nahi, Kabir… par gala sambhal. Tune normal burger nahi khaya. ‘Ghost Pepper Death Challenge’ tha.",
    en: "Mindset won’t save your throat, Kyle. That wasn’t a normal burger. It was the restaurant’s ‘Reaper Death Challenge’." } },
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
    en: "Ben! Give me the milk, please! Her car just pulled up outside!" } },
  { id: "s5_bunty", who: "bunty", start: 1390, end: 1496, text: {
    hi: "Arey Kabir bhai… ‘bhaichara on top’ na? Milk hum dono akele share kar rahe hain.",
    en: "Hey, man… ‘bro code on top,’ right? We’re sharing the milk… with ourselves." } },
  { id: "s6_date", who: "date", offscreen: true, start: 1508, end: 1548, text: {
    hi: "Kabir? Main aa gayi!",
    en: "Kyle? It’s me!" } },
  { id: "s6_leo", who: "leo", start: 1628, end: 1698, text: {
    hi: "Date aa gayi, Kabir. Jaake ‘bhaichara’ explain kar.",
    en: "Door’s open, Kyle. Go show your date that bro code." } },
  { id: "s6_bunty", who: "bunty", start: 1704, end: 1796, text: {
    hi: "Body spray accha tha, bhai… bas saans se volcano nikal raha hai!",
    en: "Cologne smells great, bro. Too bad your breath is literal lava!" } },
];

/** Original source-timeline coordinates; preview silence is derived per language below. */
export const SILENCE = { start: 900, end: 945 };

export type SfxKind = "rustle" | "spray" | "clatter" | "fridge" | "sip" | "doorbell" | "lock" | "door";
export interface SfxCue { id: string; frame: number; kind: SfxKind; label: string; dur?: number; sourceFrame?: number }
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

export const END_CARD_START = 1680; // source frame 0:56; retimed per language for output
export const END_CARD: Record<Lang, { title: string; a: string; b: string; comment: string; subscribe: string }> = {
  hi: { title: "KABIR KA BHOOT JOLOKIA KARMA", a: "A — 100% DESERVED", b: "B — TOO BRUTAL", comment: "Comment A or B", subscribe: "SUBSCRIBE FOR EPISODE 2" },
  en: { title: "KYLE’S GHOST PEPPER KARMA", a: "A — 100% DESERVED", b: "B — TOO BRUTAL", comment: "Comment A or B", subscribe: "SUBSCRIBE FOR EPISODE 2" },
};

export const SPEAKER_NAME: Record<Lang, Record<Speaker, string>> = {
  hi: { bunty: "BUNTY", kabir: "KABIR", leo: "LEO", date: "DATE (O.S.)" },
  en: { bunty: "BEN", kabir: "KYLE", leo: "LEO", date: "EMMA (O.S.)" },
};
export const SPEAKER_COLOR: Record<Speaker, string> = { bunty: "#f3c21f", kabir: "#ff7a1a", leo: "#35d6cb", date: "#ff7fb6" };

/* ------------------------------ camera ------------------------------ */
export type Vec3 = [number, number, number];
export type FocusTarget = "box" | "wrapper" | "bottle" | "bunty" | "kabir" | "leo" | "date" | "label" | "fridge" | "milk" | "door" | "hands";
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

const cameraKey = (
  f: number,
  pos: Vec3,
  at: CamKey["at"],
  fov: number,
  focus: FocusTarget,
  ease?: CamKey["ease"],
): CamKey => ({ f, pos, at, fov, focus, ...(ease ? { ease } : {}) });

const cameraShot = (
  id: string,
  title: string,
  start: number,
  end: number,
  dof: number,
  shake: number,
  note: string,
  keys: CamKey[],
): Shot => ({ id, title, start, end, dof, shake, note, keys });

/** Purpose-built portrait coverage: motivated inserts, clean reverses, and short moves. */
export const SHOTS: Shot[] = [
  // S1 — discover the empty box, then let the roommates trade the first accusation.
  cameraShot("01-box", "Empty-box smash insert", 0, 18, 1.65, 0.08,
    "Balanced three-quarter insert on the greasy, empty burger box; keep the full warning readable with enough kitchen context to establish the challenge.", [
      cameraKey(0, [6.1, 5.6, 1.4], [4.5, 4.2, -3.5], 60, "box"),
    ]),
  cameraShot("02-bunty-lift", "Bunty finds the wrapper", 18, 68, 0.8, 0.18,
    "Front three-quarter medium shot; keep Bunty's hand and the dangling wrapper in the same portrait frame.", [
      cameraKey(18, [9.10, 6.16, 1.68], [4.3, 3.4, -6.0], 62, "bunty", "io"),
      cameraKey(67, [8.14, 5.34, 2.04], [4.3, 3.3, -6.0], 60, "bunty"),
    ]),
  cameraShot("03-bunty-roast", "Bunty calls him out", 68, 108, 0.55, 0.12,
    "Cut to a tight, eye-level Bunty close-up for the end of the accusation; no roaming camera.", [
      cameraKey(68, [7.54, 4.83, -1.00], "bunty", 58, "bunty"),
    ]),
  cameraShot("04-kabir-mirror", "Kabir preens at the mirror", 108, 146, 0.7, 0.1,
    "Side-profile close medium on Kabir smoothing his hair; the mirror wall stays behind him, not between lens and face.", [
      cameraKey(108, [5.31, 5.07, -13.36], "kabir", 60, "kabir"),
    ]),
  cameraShot("05-kabir-turn", "Kabir turns the boast back", 146, 204, 0.65, 0.12,
    "Cut to the front three-quarter as Kabir turns from the mirror toward Bunty; a restrained push carries his reply.", [
      cameraKey(146, [6.958, 5.355, -6.333], "kabir", 58, "kabir", "io"),
      cameraKey(203, [6.31, 5.032, -5.915], "kabir", 56, "kabir"),
    ]),
  cameraShot("06-bunty-listens", "Bunty clocks the excuse", 204, 240, 0.6, 0.1,
    "Reverse to Bunty holding the look while Kabir finishes off-camera; leave breathing room above the face.", [
      cameraKey(204, [-0.22, 5.07, -0.61], "bunty", 60, "bunty"),
    ]),

  // S2 — establish the distance, then cover the wrapper swat and flex with clean reverses.
  cameraShot("07-roommate-wide", "The confrontation closes in", 240, 282, 0.18, 0.16,
    "Elevated wide master from the open side of the island; show both roommates, then use a restrained push-in without losing either stance.", [
      cameraKey(240, [2.8, 7.0, 3.8], [2.6, 3.8, -7.3], 65, "kabir", "io"),
      cameraKey(281, [2.0, 6.1, 3.2], [0.4, 3.9, -7.3], 58, "kabir"),
    ]),
  cameraShot("08-bunty-approach", "Bunty's pointed accusation", 282, 322, 0.65, 0.18,
    "Low front three-quarter medium on Bunty, with his approach resolving into a direct challenge.", [
      cameraKey(282, [-4.516, 4.888, -3.615], "bunty", 62, "bunty", "io"),
      cameraKey(321, [-3.887, 4.888, -3.099], "bunty", 60, "bunty"),
    ]),
  cameraShot("09-wrapper-swat", "Wrapper swat insert", 322, 330, 0.2, 0.12,
    "Brief high insert on the wrapper and crossing hands; cut exactly through Kabir's swat.", [
      cameraKey(322, [4.1, 5.1, -1.0], [2.5, 3.6, -4.8], 44, "wrapper"),
    ]),
  cameraShot("10-bunty-reaction", "Bunty refuses to be impressed", 330, 372, 0.55, 0.12,
    "Tight reverse on Bunty's unimpressed face as he lands the last beat of his roast.", [
      cameraKey(330, [-1.82, 4.83, -4.54], "bunty", 56, "bunty"),
    ]),
  cameraShot("11-kabir-reaction", "Kabir's offended beat", 372, 388, 0.45, 0.1,
    "A short front three-quarter reaction on Kabir before he answers; hold the cut, not a zoom.", [
      cameraKey(372, [3.3, 4.7, -3.0], "kabir", 56, "kabir"),
    ]),
  cameraShot("12-kabir-bro-code", "Kabir sells the bro code", 388, 430, 0.7, 0.12,
    "Eye-level medium close-up from Kabir's speaking side; let the smug delivery carry the frame.", [
      cameraKey(388, [5.91, 5.40, -13.16], "kabir", 64, "kabir"),
    ]),
  cameraShot("13-kabir-flex", "The flex gets its own angle", 430, 470, 0.55, 0.14,
    "Low front three-quarter from the clear kitchen side; keep both raised arms and Kabir's smug face in frame.", [
      cameraKey(430, [7.0, 3.4, -11.5], "kabir", 64, "kabir"),
    ]),
  cameraShot("14-bunty-deadpan", "Bunty lets the silence answer", 470, 540, 0.6, 0.1,
    "Cut back to Bunty's dry reaction; keep his face steady through Kabir's final flex.", [
      cameraKey(470, [-4.22, 5.07, -4.75], "bunty", 58, "bunty"),
    ]),

  // S3 — Leo's warning: establish the prop, show the peeling label, then return to faces.
  cameraShot("15-leo-reveal", "Leo reveals the challenge burger", 540, 594, 0.45, 0.1,
    "Front three-quarter medium on Leo presenting the box; keep the label legible without losing his expression.", [
      cameraKey(540, [8.8, 5.1, 4.4], [4.5, 3.7, 0.0], 58, "leo"),
    ]),
  cameraShot("16-label-peel", "The warning label peels", 594, 660, 0.8, 0.08,
    "Roomier hand-and-label insert from Leo's front-right; keep the full warning and curling paper readable without crowding the print.", [
      cameraKey(594, [8.85, 4.95, 3.48], [4.1, 3.8, 0.2], 58, "hands", "io"),
      cameraKey(659, [8.31, 4.77, 3.11], [4.1, 3.8, 0.2], 56, "hands"),
    ]),
  cameraShot("17-leo-warning", "Leo explains the warning", 660, 738, 0.55, 0.08,
    "Cut back to Leo's calm medium close-up for the end of the warning; keep the box as a soft lower-frame cue.", [
      cameraKey(660, [9.778, 5.172, 7.121], "leo", 58, "leo", "io"),
      cameraKey(737, [9.228, 5.027, 6.823], "leo", 56, "leo"),
    ]),
  cameraShot("18-kabir-denial", "Kabir doesn't believe him", 738, 752, 0.5, 0.08,
    "Hard cut to Kabir's silent, confident reaction; catch the denial before he speaks.", [
      cameraKey(738, [5.58, 5.07, -3.56], "kabir", 56, "kabir"),
    ]),
  cameraShot("19-kabir-gym-bro", "Kabir doubles down", 752, 798, 0.65, 0.12,
    "Wider front three-quarter on the boast; keep both flexing arms inside the portrait frame without losing Kabir's face.", [
      cameraKey(752, [6.773, 5.086, 0.031], "kabir", 56, "kabir"),
    ]),
  cameraShot("20-leo-deadpan", "Leo waits him out", 798, 840, 0.65, 0.08,
    "Reverse close-up on Leo's unblinking deadpan while Kabir finishes the sentence off-camera.", [
      cameraKey(798, [7.8, 4.8, 3.9], "leo", 58, "leo"),
    ]),

  // S4 — separate the label reveal, delayed realization, bottle hit, and panic.
  cameraShot("21-label-turn", "Label turns toward camera", 840, 852, 0.65, 0.08,
    "Roomier over-the-shoulder insert as Leo turns the warning; keep his reaction and the label together as the turn plays.", [
      cameraKey(840, [8.06, 5.4, -2.18], [4.4, 3.02, 0.17], 60, "label"),
    ]),
  cameraShot("22-leo-two-minutes", "Leo calls time", 852, 900, 0.5, 0.08,
    "A clean, level medium close-up for Leo's deadpan timer line; keep the composition locked.", [
      cameraKey(852, [9.804, 5.452, 7.095], "leo", 60, "leo"),
    ]),
  cameraShot("23-kabir-realizes", "Kabir's smile starts to fail", 900, 926, 0.9, 0.28,
    "A fast, controlled snap push from medium close-up to Kabir's eyes as confidence turns to alarm.", [
      cameraKey(900, [3.5, 5.2, -4.8], "kabir", 44, "kabir", "expo"),
      cameraKey(925, [3.0, 4.9, -6.3], "kabir", 34, "kabir"),
    ]),
  cameraShot("24-bottle-clatter", "Bottle tumbles through frame", 926, 944, 0.35, 0.18,
    "Low trajectory insert on the falling cologne bottle; hold enough vertical room for the drop, impact, and first bounce.", [
      cameraKey(926, [-4.2, 0.9, -2.5], [-0.3, 2.8, -7.6], 56, "bottle"),
    ]),
  cameraShot("25-kabir-panic", "Kabir's throat catches fire", 944, 990, 0.65, 0.3,
    "Return to a front three-quarter medium close-up as Kabir's panic breaks through the silence.", [
      cameraKey(944, [6.489, 5.296, -1.641], "kabir", 58, "kabir"),
    ]),
  cameraShot("26-kabir-flail", "Panic spills into the room", 990, 1044, 0.25, 0.38,
    "Wider low angle from the open side of the kitchen; start roomy, then ease toward Kabir while keeping his full-body flailing clear of the island.", [
      cameraKey(990, [-4.2, 4.4, -1.0], [1.3, 3.4, -8.6], 58, "kabir", "io"),
      cameraKey(1043, [-3.792, 4.326, -1.564], [1.3, 3.4, -8.6], 52, "kabir"),
    ]),
  cameraShot("27-bunty-warning", "Bunty warns him off the water", 1044, 1096, 0.55, 0.14,
    "Cut to a wider front three-quarter on Bunty; keep him readable above the island as the warning lands dry, not as a shaky gag shot.", [
      cameraKey(1044, [4.6, 8, 1], "bunty", 64, "bunty"),
    ]),
  cameraShot("28-warning-two-shot", "Bunty stays calm, Kabir spirals", 1096, 1140, 0.18, 0.24,
    "Wide two-shot from the clear side of the island; preserve screen direction and gently push in without losing either roommate as Kabir searches for water.", [
      cameraKey(1096, [8.4, 6.1, 2.4], [3.0, 4.0, -7.2], 62, "kabir", "io"),
      cameraKey(1139, [8.087, 5.978, 1.843], [3.0, 4.0, -7.2], 56, "kabir"),
    ]),

  // S5 — use a side track for the run, then isolate the empty fridge and milk standoff.
  cameraShot("29-fridge-run", "Front-side track to the fridge", 1140, 1168, 0.18, 0.34,
    "Low front-side follow from the clear floor beside the island; keep Kabir's face readable as he runs right.", [
      cameraKey(1140, [11.792, 3.998, -4.517], "kabir", 68, "kabir", "lin"),
      cameraKey(1150, [15.582, 3.945, -4.556], "kabir", 66, "kabir", "lin"),
      cameraKey(1160, [17.536, 3.926, -4.559], "kabir", 66, "kabir", "lin"),
      cameraKey(1167, [18.889, 3.931, -6.502], "kabir", 72, "kabir"),
    ]),
  cameraShot("30-fridge-handle", "Hand finds the fridge handle", 1168, 1174, 0.5, 0.12,
    "Tight side insert that catches Kabir's reach and the first movement of the fridge door.", [
      cameraKey(1168, [11.6, 4.1, -5.3], [15.8, 4.0, -9.5], 47, "fridge"),
    ]),
  cameraShot("31-empty-fridge", "Nothing on the shelf", 1174, 1186, 0.7, 0.08,
    "Fridge-point-of-view reveal through the open door; hold on the bare shelves for the joke.", [
      cameraKey(1174, [16.0, 4.6, -7.6], [16.0, 4.1, -12.8], 42, "fridge"),
    ]),
  cameraShot("32-kabir-empty-handed", "Kabir finds no water", 1186, 1200, 0.45, 0.1,
    "Front-side close-up through the clear side of the open fridge door; keep Kabir's helpless hands and face unobstructed.", [
      cameraKey(1186, [18.0, 4.9, -8.5], "kabir", 76, "kabir"),
    ]),
  cameraShot("33-kabir-slide", "Kabir slides toward the milk", 1200, 1218, 0.35, 0.28,
    "Low lateral follow from outside the island footprint; track the slide across the open floor, then cut as the sip cue lands.", [
      cameraKey(1200, [1.3, 3.6, -1.4], "kabir", 74, "kabir", "lin"),
      cameraKey(1208, [1.7, 3.6, -4.5], "kabir", 74, "kabir", "lin"),
      cameraKey(1217, [0.0, 3.6, -5.6], "kabir", 74, "kabir"),
    ]),
  cameraShot("34-milk-sip", "Bunty takes his time", 1218, 1268, 0.65, 0.06,
    "Clear close-up from Bunty's front-left; keep his eyes and the slow sip visible, with the table as context rather than a foreground obstruction.", [
      cameraKey(1218, [0.82, 5.14, -1.64], [4.4, 3.8, -5.0], 62, "milk"),
    ]),
  cameraShot("35-kabir-plea", "Kabir's milk plea", 1268, 1318, 0.65, 0.18,
    "Front three-quarter medium on Kabir kneeling; keep both eyes and his pleading hands together in the portrait frame.", [
      cameraKey(1268, [11.577, 5.676, -0.126], "kabir", 60, "kabir"),
    ]),
  cameraShot("36-kabir-bow", "The apology bottoms out", 1318, 1366, 0.4, 0.14,
    "Low side-profile from beyond the island edge; show Kabir's bow and kneeling posture without a frontal crop.", [
      cameraKey(1318, [11.48, 1.48, -0.40], [2.6, 2.8, -0.4], 58, "kabir"),
    ]),
  cameraShot("37-bunty-second-sip", "One more unhurried sip", 1366, 1390, 0.6, 0.06,
    "Reverse close-up from Bunty's front-left; keep the carton visible as the silence stretches.", [
      cameraKey(1366, [0.82, 5.14, -1.64], [4.4, 3.8, -5.0], 54, "milk"),
    ]),
  cameraShot("38-bunty-roast", "Bunty delivers the milk verdict", 1390, 1450, 0.55, 0.12,
    "Eye-level medium close-up on Bunty for the bro-code punchline; no camera shake on the line.", [
      cameraKey(1390, [-1.804, 5.099, 0.741], "bunty", 58, "bunty"),
    ]),
  cameraShot("39-kabir-embarrassed", "Kabir has no comeback", 1450, 1500, 0.55, 0.08,
    "Cut to Kabir's embarrassed reverse; hold the shame before the doorbell breaks it.", [
      cameraKey(1450, [6.496, 4.997, 7.199], "kabir", 58, "kabir"),
    ]),

  // S6 — re-establish the closed door, reveal the date only after Leo opens it, then reverse for the tag.
  cameraShot("40-doorbell-master", "The doorbell breaks the standoff", 1500, 1548, 0.15, 0.12,
    "Room-wide from behind the roommates toward the still-closed door; let the bell turn their attention, then creep toward the doorway through the greeting.", [
      cameraKey(1500, [2.2, 6.0, -2.0], [0.2, 4.1, 13.8], 72, "door", "io"),
      cameraKey(1547, [2.088, 5.893, -1.113], [0.2, 4.1, 13.8], 64, "door"),
    ]),
  cameraShot("41-leo-unlocks", "Leo works the lock", 1548, 1572, 0.45, 0.08,
    "Door-handle insert from inside the apartment; follow Leo's hand to the knob, then cut on the latch.", [
      cameraKey(1548, [4.1, 4.0, 11.1], [1.8, 3.7, 14.0], 42, "door"),
    ]),
  cameraShot("42-date-reveal", "The door opens on the date", 1572, 1590, 0.5, 0.08,
    "Inside-to-hallway reveal; keep the opening door at frame edge and give the date a clear entrance.", [
      cameraKey(1572, [6.34, 6.007, 2.914], "date", 58, "date"),
    ]),
  cameraShot("43-date-reaction", "Her smile disappears", 1590, 1628, 0.55, 0.08,
    "Tight front three-quarter on the date as she recognizes Kabir; let the recoil play in her face and shoulders.", [
      cameraKey(1590, [4.09, 4.82, 10.88], "date", 52, "date"),
    ]),
  cameraShot("44-leo-dry-tag", "Leo points out the open door", 1628, 1700, 0.5, 0.08,
    "Reverse to Leo from inside the room; frame his dry line and door gesture, with the date soft at the edge.", [
      cameraKey(1628, [3.4, 5.0, 7.3], "leo", 70, "leo"),
    ]),
  cameraShot("45-doorway-reverse", "The roommates face the verdict", 1700, 1712, 0.18, 0.1,
    "Reverse from just outside the open doorway, past the date's shoulder to Kabir and Bunty in the apartment.", [
      cameraKey(1700, [2.4, 5.2, 19.2], [2.3, 4.1, 7.0], 60, "kabir"),
    ]),
  cameraShot("46-bunty-final-roast", "Bunty lands the final roast", 1712, 1760, 0.55, 0.1,
    "Front three-quarter medium on Bunty; hold his face clean while the final line does the work.", [
      cameraKey(1712, [-1.1, 5.0, 10.6], "bunty", 64, "bunty"),
    ]),
  cameraShot("47-bunty-cheers", "A tiny toast to the disaster", 1760, 1784, 0.45, 0.1,
    "Low-angle button on Bunty lifting the milk; include the carton and leave the lower third clear for the end card.", [
      cameraKey(1760, [-2.06, 2.74, 10.62], [3.2, 4.2, 6.7], 56, "milk"),
    ]),
  cameraShot("48-kabir-button", "Kabir takes the final hit", 1784, 1800, 0.45, 0.06,
    "Final reaction close-up on Kabir; hold his mortified face above the end-card safe area.", [
      cameraKey(1784, [4.4, 5.1, 10.8], "kabir", 38, "kabir"),
    ]),
];

/* ---------------------- language retiming helpers ------------------- */
function interpolateAnchor(
  points: RetimeAnchor[],
  value: number,
  xKey: "outputFrame" | "sourceFrame",
  yKey: "outputFrame" | "sourceFrame",
): number {
  if (value <= points[0][xKey]) return points[0][yKey];
  for (let i = 0; i < points.length - 1; i++) {
    const left = points[i];
    const right = points[i + 1];
    if (value <= right[xKey]) {
      const t = (value - left[xKey]) / Math.max(1, right[xKey] - left[xKey]);
      return left[yKey] + (right[yKey] - left[yKey]) * t;
    }
  }
  return points[points.length - 1][yKey];
}

/** Map the shared output frame to the original animation's 60 s source frame. */
export function sourceFrameAtOutputFrame(frame: number, lang: Lang): number {
  const f = Math.max(0, Math.min(TOTAL_FRAMES - 1, frame));
  return interpolateAnchor(RETIMED_TIMELINE.byLanguage[lang].anchors, f, "outputFrame", "sourceFrame");
}

/** Map an original source event/keyframe to its language-specific output frame. */
export function outputFrameAtSourceFrame(frame: number, lang: Lang): number {
  const f = Math.max(0, Math.min(SOURCE_TOTAL_FRAMES - 1, frame));
  return interpolateAnchor(RETIMED_TIMELINE.byLanguage[lang].anchors, f, "sourceFrame", "outputFrame");
}

export function getRetimedCues(lang: Lang): RetimedCue[] {
  const placed = RETIMED_TIMELINE.byLanguage[lang].cues;
  return CUES.map((cue) => {
    const timing = placed.find((item) => item.id === cue.id);
    if (!timing) throw new Error(`Missing retimed placement for ${cue.id} (${lang})`);
    return {
      ...cue,
      start: timing.startFrame,
      end: timing.endFrame,
      audioStartFrame: timing.audioStartFrame,
      audioEndFrame: timing.audioEndFrame,
      filePath: timing.filePath,
      hasAudio: timing.hasAudio,
      durationIsEstimate: timing.durationIsEstimate,
      status: timing.status,
      speechDurationSeconds: timing.speechDurationSeconds,
      paddedDurationSeconds: timing.paddedDurationSeconds,
    };
  });
}

export function getRetimedSilence(lang: Lang) {
  const silence = RETIMED_TIMELINE.byLanguage[lang].silence;
  return { start: silence.startFrame, end: silence.endFrame };
}

export function getRetimedSfx(lang: Lang): SfxCue[] {
  const track = RETIMED_TIMELINE.byLanguage[lang];
  return SFX.map((event) => ({
    ...event,
    sourceFrame: event.frame,
    frame: track.sfxOverrides[event.id] ?? Math.round(outputFrameAtSourceFrame(event.frame, lang)),
  }));
}

function localizeEnglishShotCopy(text: string): string {
  return text.replace(/\bBunty\b/g, "Ben").replace(/\bKabir\b/g, "Kyle");
}

export function getRetimedShots(lang: Lang): Shot[] {
  return SHOTS.map((shot) => {
    const start = Math.round(outputFrameAtSourceFrame(shot.start, lang));
    const end = shot.end >= SOURCE_TOTAL_FRAMES
      ? TOTAL_FRAMES
      : Math.max(start + 1, Math.round(outputFrameAtSourceFrame(shot.end, lang)));
    return {
      ...shot,
      title: lang === "en" ? localizeEnglishShotCopy(shot.title) : shot.title,
      note: lang === "en" ? localizeEnglishShotCopy(shot.note) : shot.note,
      start,
      end,
      keys: shot.keys.map((key) => ({
        ...key,
        f: Math.round(outputFrameAtSourceFrame(key.f, lang)),
      })),
    };
  });
}

export function getRetimedEndCardStart(lang: Lang): number {
  return Math.round(outputFrameAtSourceFrame(END_CARD_START, lang));
}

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
