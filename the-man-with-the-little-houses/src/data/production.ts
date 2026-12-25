// Production data: shot list, dialogue cue sheets (EN + Hinglish) and separate SFX markers.
// Cue sheets provide character dialogue text/timing for playback scheduling, subtitles and animation sync.

export type Mode = "day" | "clinic" | "home" | "night" | "vale";

export interface ShotInfo {
  n: number;
  start: number;
  end: number;
  scene: number;
  title: string;
  lens: number; // mm (35mm equivalent, portrait)
  cam: string;
  mode: Mode;
}

export const SCENES = [
  "THE GAME RULE",
  "BUNTY'S MEDICINE",
  "SAVINGS AND BANTER",
  "THE MAN WITH THE LITTLE HOUSES",
  "BUNTY'S BAD ROLL",
  "THE GLASS CASE",
  "MOM'S TURN",
  "VALE'S OFFER",
  "LEO'S CHOICE",
  "THE HANDSHAKE",
  "THE FINAL CABINET",
];

const S = (n: number, start: number, end: number, scene: number, title: string, lens: number, cam: string, mode: Mode): ShotInfo => ({
  n, start, end, scene, title, lens, cam, mode,
});

export const SHOTS: ShotInfo[] = [
  S(1, 0, 2, 0, "Die, four tiles, rent 500", 28, "Extreme low tracking → tilt up → insert", "day"),
  S(2, 2, 4, 0, "Brother runs in with the missing note", 40, "Over-the-shoulder from owner", "day"),
  S(3, 4, 6, 0, "Empty pockets, nobody steps forward", 40, "Match cut, slow arc around shoulder", "day"),
  S(4, 6, 8, 0, "Player becomes hand-sized (DING)", 75, "Extreme close-up", "day"),
  S(5, 8, 11, 0, "Handshake releases the mother", 50, "Table-height close-up", "day"),
  S(6, 11, 14, 0, "Embrace → match cut to bandaged ankle", 60, "Hands close-up, slow pull-back", "day"),
  S(7, 14, 17, 1, "Clinic bench: medicine & wallet", 40, "Medium side tracking", "clinic"),
  S(8, 17, 20, 1, "Mom kneels, checks the bandage", 45, "Medium two-shot", "clinic"),
  S(9, 20, 23, 1, "Pay-back promises, meds nudge", 65, "Reverse close-up", "clinic"),
  S(10, 23, 26, 2, "Loose tile and the savings tin", 32, "Low close-up at the family gate", "day"),
  S(11, 26, 29, 2, "Snack share", 45, "Over Leo's shoulder", "day"),
  S(12, 29, 31, 3, "Vale's wooden tray", 75, "Long lens across the square", "day"),
  S(13, 31, 35, 3, "Vale notices Mom", 55, "Locked medium, then push-in", "day"),
  S(14, 35, 37, 3, "The photograph", 50, "Interior, rack focus to Mom", "home"),
  S(15, 37, 39, 3, "The curtain", 60, "Tight close-up, photo foreground", "home"),
  S(16, 39, 42, 4, "Bunty's roll: six", 28, "High-angle night geography → tracking", "night"),
  S(17, 42, 46, 4, "950 — the crowd hesitates", 50, "Hands close-up → crowd", "night"),
  S(18, 46, 49, 4, "Three-shot: Vale's palm", 40, "Three-shot", "night"),
  S(19, 49, 52, 5, "Bunty in the glass case", 75, "Macro close-up", "night"),
  S(20, 52, 55, 5, "Leo reaches, Mom stops him", 45, "Over Leo's shoulder", "night"),
  S(21, 55, 57, 5, "Fingers through the glass", 85, "Extreme close-up through glass", "night"),
  S(22, 57, 60, 6, "Leo's safe roll", 55, "Close-up", "night"),
  S(23, 60, 63, 6, "Mom rolls three", 30, "Low tracking over tiles", "night"),
  S(24, 63, 65, 6, "The triangle", 28, "Wide triangular, slow dolly", "night"),
  S(25, 65, 68, 7, "Vale's offer", 75, "Close-up → inserts", "night"),
  S(26, 68, 71, 7, "Or keep the money", 85, "Close-up through glass", "night"),
  S(27, 71, 74, 7, "Reverse close-ups", 65, "Locked, Leo's eyes", "night"),
  S(28, 74, 77, 8, "He spent his money on me", 70, "Close-up Leo", "night"),
  S(29, 77, 80, 8, "Mom's trembling hand", 70, "Close-up Mom", "night"),
  S(30, 80, 82, 8, "Competing choices", 40, "Composition of two choices", "night"),
  S(31, 82, 84, 8, "Look at me (DING)", 75, "Extreme close-up Mom", "night"),
  S(32, 84, 87, 9, "Shake on it (DING)", 60, "Macro handover", "night"),
  S(33, 87, 90, 9, "Give her back", 45, "Bunty reaches, Vale turns", "night"),
  S(34, 90, 93, 9, "Broken friendship", 60, "Tight two-shot", "night"),
  S(35, 93, 96, 10, "Following Vale", 35, "Side tracking → behind Leo", "night"),
  S(36, 96, 100, 10, "Through the window", 50, "Through-the-window composition", "vale"),
  S(37, 100, 103, 10, "Dad", 85, "Extreme close-up → Leo", "vale"),
  S(38, 103, 105, 10, "Now the family's complete", 60, "Locked close-up, glass door closes", "vale"),
];

export const TOTAL = 105;

export interface Cue {
  id: string;
  shot: number;
  start: number;
  end: number;
  who: "LEO" | "BUNTY" | "MOM" | "VALE";
  hi: string;
  en: string;
  vo?: boolean;
}

const C = (shot: number, start: number, end: number, who: Cue["who"], hi: string, en: string, vo = false): Cue => ({
  id: "", shot, start, end, who, hi, en, vo,
});

export const CUES: Cue[] = [
  C(7, 15.3, 16.05, "LEO", "Mummy paise de deti.", "Mom would've paid you back."),
  C(7, 16.1, 17.0, "BUNTY", "Haan, pehle tera bill dekhti, phir tera doosra pair todti.", "Sure. After she broke your other leg."),
  C(8, 17.9, 18.85, "MOM", "Bunty, tere roll ke paise?", "Bunty, your money for the game?"),
  C(8, 18.95, 19.7, "BUNTY", "Kuch toh bach gaye.", "I've still got some."),
  C(9, 20.1, 21.2, "MOM", "Is hafte thoda-thoda karke lauta denge.", "We'll pay you back this week."),
  C(9, 21.25, 21.8, "LEO", "Main dunga.", "I'll pay you back."),
  C(9, 21.9, 22.8, "BUNTY", "Pehle ye toh kha le.", "Take your meds first."),
  C(10, 23.9, 24.95, "MOM", "Abhi itna hi hai. Baaki agle hafte.", "This is all I have right now. The rest next week."),
  C(10, 25.0, 26.0, "BUNTY", "Aunty, rakho. Leo phir kahin se gir gaya toh?", "Keep it. What if Leo falls off something else?"),
  C(11, 26.9, 27.4, "LEO", "Itna?", "That's my share?"),
  C(11, 27.5, 28.3, "BUNTY", "Dawaaiyaan free thi kya?", "Medicine wasn't cheap."),
  C(12, 29.1, 31.0, "LEO", "Square ki aadhi properties Mr. Vale ki thi.", "Mr. Vale owned half the square.", true),
  C(13, 31.8, 33.0, "VALE", "Aaj aankhein band nahi ki?", "Not closing your eyes today?"),
  C(13, 33.5, 34.4, "MOM", "Leo. Idhar aa.", "Leo. Come here."),
  C(14, 35.6, 36.9, "LEO", "Papa bhi unko jaante the?", "Did Dad know him too?"),
  C(15, 37.25, 38.3, "MOM", "Vale se door rehna. Waada kar.", "Stay away from Vale. Promise me."),
  C(15, 38.4, 38.95, "LEO", "Theek hai.", "Okay."),
  C(16, 41.3, 41.95, "BUNTY", "Leo…", "Leo…"),
  C(17, 43.0, 44.7, "MOM", "Koi pachaas de do! Kal lauta dungi!", "Does anyone have fifty? I'll pay you back tomorrow!"),
  C(18, 46.05, 47.55, "LEO", "Mere ilaaj pe kharch nahi karta toh bach jaata.", "If you hadn't paid for me, you'd have enough."),
  C(18, 47.65, 48.5, "BUNTY", "Agli baar khud girna toh mat—", "Next time, try not to—"),
  C(19, 49.1, 50.6, "LEO", "Please, unhe de do. Main agle mahine paise de dunga.", "Please, give him to me. I'll pay you next month."),
  C(19, 50.7, 51.7, "VALE", "Agle mahine tak kaafi waqt hai.", "That's a long time to wait."),
  C(20, 53.0, 54.85, "MOM", "Pehle apne rolls karein. Phir Bunty ko nikaalenge.", "Let's take our turns first. Then we'll get Bunty out."),
  C(22, 57.65, 58.4, "MOM", "Leo, paise pakad.", "Leo, hold the money."),
  C(22, 58.5, 59.15, "LEO", "Mummy, aaram se.", "Mom, take your time."),
  C(22, 59.2, 59.95, "MOM", "Dice hai, interview nahi.", "It's a die, not a job interview."),
  C(23, 62.0, 62.8, "MOM", "Leo. Paise.", "Leo. The money."),
  C(24, 63.8, 64.5, "VALE", "Ek minute.", "One moment."),
  C(25, 65.3, 67.1, "VALE", "Kiraya de do. Tumhari maa bach jaayengi.", "Pay the rent. Your mother goes free."),
  C(26, 68.8, 70.9, "VALE", "Ya paise apne paas rakho. Main Bunty ko tumhe de doonga.", "Or keep the money. I'll give Bunty to you."),
  C(27, 71.1, 72.35, "MOM", "Leo, uski baat mat sun.", "Leo, don't listen to him."),
  C(27, 72.45, 73.1, "BUNTY", "Paise de!", "Pay him!"),
  C(28, 74.2, 75.45, "LEO", "Usne mere liye paise kharch kiye the.", "He spent his money on me."),
  C(28, 75.55, 76.95, "LEO", "Main use wahaan nahi chhod sakta.", "I can't leave him in there."),
  C(29, 77.3, 79.4, "MOM", "Hum dono milke Bunty ko nikaalenge. Mujhe paise de.", "We'll get Bunty out together. Give me the money."),
  C(30, 80.4, 81.4, "BUNTY", "Leo! Unko de!", "Leo! Pay her rent!"),
  C(31, 82.2, 83.4, "MOM", "Leo… meri taraf dekh.", "Leo… look at me."),
  C(32, 84.9, 85.85, "VALE", "Haath toh milao.", "Shake on it."),
  C(33, 87.2, 88.15, "BUNTY", "Aunty ko waapas karo!", "Give her back!"),
  C(33, 88.4, 89.5, "VALE", "Humara ye sauda nahi tha.", "That wasn't our deal."),
  C(34, 90.2, 91.7, "BUNTY", "Maine tujhe paise dene ko bola tha.", "I told you to pay him."),
  C(35, 93.2, 94.6, "LEO", "Mummy! Main kuch karta hoon!", "Mom! I'll get you out!"),
  C(36, 98.3, 98.95, "MOM", "Tum…", "You…"),
  C(37, 101.85, 102.45, "LEO", "Papa?", "Dad?"),
  C(38, 103.3, 104.4, "VALE", "Ab ghar poora hua.", "Now the family's complete."),
].map((c, i) => ({ ...c, id: "D" + String(i + 1).padStart(2, "0") }));

export interface Sfx {
  t: number;
  tag: string;
  note: string;
}

export const SFX: Sfx[] = [
  { t: 0.12, tag: "DIE_CLACK", note: "die hits pavement (1)" },
  { t: 0.42, tag: "DIE_CLACK", note: "die hits pavement (2)" },
  { t: 0.62, tag: "DIE_SETTLE", note: "die rolls to rest on four" },
  { t: 0.75, tag: "FOOTSTEPS_RUN", note: "woman hurries across four tiles" },
  { t: 1.6, tag: "NOTE_RUSTLE", note: "counting four hundred" },
  { t: 2.45, tag: "FOOTSTEPS_RUN", note: "brother runs in" },
  { t: 3.35, tag: "NOTE_RUSTLE", note: "notes combined, handed over" },
  { t: 6.35, tag: "DING", note: "transformation: player shrinks" },
  { t: 10.15, tag: "DING", note: "transformation: woman restored" },
  { t: 12.8, tag: "BREATH_SETTLE", note: "embrace settles" },
  { t: 15.0, tag: "PAPER_RUSTLE", note: "medicine packet placed in Leo's hand" },
  { t: 15.9, tag: "WALLET_FLAP", note: "wallet opens" },
  { t: 19.45, tag: "WALLET_SNAP", note: "wallet closes" },
  { t: 22.25, tag: "PAPER_SLIDE", note: "packet nudged" },
  { t: 23.45, tag: "TILE_SCRAPE", note: "loose tile lifted" },
  { t: 23.85, tag: "TIN_RATTLE", note: "savings tin opened" },
  { t: 27.45, tag: "SNACK_SNAP", note: "snack corner breaks" },
  { t: 28.05, tag: "SNACK_BITE", note: "large bite" },
  { t: 33.1, tag: "VALE_FINGER_TAP", note: "gloved finger on tray" },
  { t: 36.0, tag: "PHOTO_SLIDE", note: "photograph slips across table" },
  { t: 38.2, tag: "CURTAIN_DRAW", note: "curtain pulled" },
  { t: 39.1, tag: "BELL_RING", note: "game bell — crowd reacts" },
  { t: 39.75, tag: "DIE_CLACK", note: "Bunty's die (1)" },
  { t: 40.05, tag: "DIE_CLACK", note: "Bunty's die (2)" },
  { t: 40.9, tag: "FOOTSTEPS_RUN", note: "six tiles" },
  { t: 48.45, tag: "DING", note: "Bunty shrinks" },
  { t: 51.75, tag: "CASE_CLICK", note: "glass case closes" },
  { t: 57.5, tag: "DIE_CLACK", note: "Leo's die" },
  { t: 60.2, tag: "DIE_CLACK", note: "Mom's die" },
  { t: 61.2, tag: "FOOTSTEPS", note: "three tiles" },
  { t: 63.2, tag: "CASE_PLACE", note: "case set between them" },
  { t: 69.5, tag: "CASE_CLICK", note: "case cracked open, closed" },
  { t: 83.7, tag: "DING", note: "Mom shrinks onto Vale's palm" },
  { t: 86.3, tag: "DING", note: "handshake: Bunty restored" },
  { t: 97.3, tag: "CABINET_CREAK", note: "glass cabinet opens" },
  { t: 104.55, tag: "CABINET_CLICK", note: "cabinet latch — cut to black" },
];

// ---------- exporters ----------
const tc = (s: number, vtt = false) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000), r = ms % 1000;
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(h)}:${p(m)}:${p(sec)}${vtt ? "." : ","}${p(r, 3)}`;
};

export function subtitles(lang: "en" | "hi", format: "srt" | "vtt") {
  const lines = CUES.map((c, i) => {
    const name = c.vo ? `${c.who} (VO)` : c.who;
    const body = `${name}: ${lang === "en" ? c.en : c.hi}`;
    return `${format === "srt" ? i + 1 + "\n" : ""}${tc(c.start, format === "vtt")} --> ${tc(c.end, format === "vtt")}\n${body}\n`;
  });
  return (format === "vtt" ? "WEBVTT\n\n" : "") + lines.join("\n");
}

export function cueSheetCSV() {
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const head = "id,shot,start,end,speaker,voiceover,hinglish,english\n";
  return head + CUES.map((c) => [c.id, c.shot, c.start.toFixed(2), c.end.toFixed(2), c.who, c.vo ? "yes" : "no", q(c.hi), q(c.en)].join(",")).join("\n");
}

export function sfxJSON() {
  return JSON.stringify({ note: "Optional markers — no audio is generated.", markers: SFX }, null, 2);
}

export function shotListJSON() {
  return JSON.stringify({ fps: 30, size: [1440, 2560], duration: TOTAL, shots: SHOTS, scenes: SCENES, cues: CUES, sfx: SFX }, null, 2);
}

export interface CueCheck {
  id: string;
  ok: boolean;
  cps: number;
  msg: string;
}

/** Validates both timing sheets: inside shot window, no overlap, readable speed. */
export function validateCues(): CueCheck[] {
  const out: CueCheck[] = [];
  CUES.forEach((c, i) => {
    const shot = SHOTS[c.shot - 1];
    const msgs: string[] = [];
    if (c.start < shot.start - 1e-6 || c.end > shot.end + 1e-6) msgs.push("outside shot window");
    if (i > 0 && c.start < CUES[i - 1].end - 1e-6) msgs.push("overlaps previous cue");
    const d = c.end - c.start;
    const cps = Math.max(c.hi.length, c.en.length) / d;
    if (cps > 24) msgs.push(`fast delivery (${cps.toFixed(0)} cps)`);
    out.push({ id: c.id, ok: msgs.length === 0, cps, msg: msgs.join("; ") || "ok" });
  });
  return out;
}
