// Shared timeline, dialogue and captions for both cuts.
export type Lang = "hi" | "en";
export type Who = "leo" | "bunty" | "kabir" | "riya" | "guard" | "speaker";

export interface Line {
  id: string;
  who: Who;
  start: number;
  end: number;
  hi: string;
  en: string;
  hiCap: string[];
  enCap: string[];
  interrupted?: boolean;
}

export const TITLE = {
  hi: { name: "KyunChitra", title: "Best Friend Ne Dhoka Diya… Par Twist Aakhri Mein Aaya 💀" },
  en: { name: "Curious Chitra / Oopswick", title: "Caught My Best Friend With My GF… But He Was Playing Me 💀" },
};

// Scene boundaries (seconds). Longer than the 58 s guide so nothing is compressed.
export const SCENES = [
  { n: 1, name: "The Discovery", start: 0, end: 19.0, guide: "00:00–00:08" },
  { n: 2, name: "Bunty Confronts Kabir", start: 19.0, end: 36.2, guide: "00:08–00:18" },
  { n: 3, name: "They Try To Get Kabir Out", start: 36.2, end: 60.4, guide: "00:18–00:28" },
  { n: 4, name: "Leo Calls Security", start: 60.4, end: 73.0, guide: "00:28–00:38" },
  { n: 5, name: "Kabir Drops The Act", start: 73.0, end: 86.0, guide: "00:38–00:48" },
  { n: 6, name: "The Reveal And Zipper", start: 86.0, end: 109.8, guide: "00:48–00:58" },
];

export const END = { black: 109.8, card: 110.3, total: 117.0 };
export const TREMBLE_STOP = 75.2; // beat cut + trembling stops

export const LINES: Line[] = [
  {
    id: "leo1", who: "leo", start: 5.4, end: 11.8,
    hi: "Meri jacket, meri girlfriend, aur mera sofa. Kabir, koi aur cheez bachi hai chori karne ke liye?",
    en: "My jacket, my couch, and my girlfriend. Kabir, was there anything left in this apartment to steal?",
    hiCap: ["Meri jacket,", "meri girlfriend,", "aur mera sofa.", "Kabir, koi aur cheez bachi hai", "chori karne ke liye?"],
    enCap: ["My jacket, my couch,", "and my girlfriend.", "Kabir, was there anything left", "in this apartment to steal?"],
  },
  {
    id: "kab1", who: "kabir", start: 12.3, end: 18.4,
    hi: "L-Leo bhai... sun toh le pehle... hum bas college ke notes discuss kar rahe the kasam se!",
    en: "L-Leo, bro... wait... put the food down, we were literally just studying for finals, I swear!",
    hiCap: ["L-Leo bhai...", "sun toh le pehle...", "hum bas college ke notes", "discuss kar rahe the", "kasam se!"],
    enCap: ["L-Leo, bro... wait...", "put the food down,", "we were literally just", "studying for finals,", "I swear!"],
  },
  {
    id: "bun1", who: "bunty", start: 21.8, end: 27.6,
    hi: "Notes?! Andhere kamre mein AC 16 pe karke konsi revision chal rahi thi be rat?!",
    en: "Studying?! With the lights off and the AC on sixty degrees?! What chapter was that, unc?!",
    hiCap: ["Notes?!", "Andhere kamre mein", "AC 16 pe karke", "konsi revision chal rahi thi", "be rat?!"],
    enCap: ["Studying?!", "With the lights off", "and the AC on sixty degrees?!", "What chapter was that, unc?!"],
  },
  {
    id: "riya1", who: "riya", start: 28.0, end: 30.4, interrupted: true,
    hi: "Bunty drama band karo, it's not a big deal—",
    en: "Bunty, shut up, don't make this weird—",
    hiCap: ["Bunty drama band karo,", "it's not a big deal—"],
    enCap: ["Bunty, shut up,", "don't make this weird—"],
  },
  {
    id: "bun2", who: "bunty", start: 30.3, end: 35.6,
    hi: "Tu toh chup hi reh! Tera syllabus hi alag chal raha hai!",
    en: "You don't get to speak! You’re studying an entirely different major right now!",
    hiCap: ["Tu toh chup hi reh!", "Tera syllabus hi", "alag chal raha hai!"],
    enCap: ["You don't get to speak!", "You’re studying an entirely", "different major right now!"],
  },
  {
    id: "kab2", who: "kabir", start: 37.0, end: 43.9,
    hi: "Leo bhai char saal ki dosti hai apni yaar! Police ya society ko mat bol, career khatam ho jayega mera!",
    en: "Leo, please, we’ve been boys for four years! Don't call building management, you'll ruin my college record!",
    hiCap: ["Leo bhai char saal ki", "dosti hai apni yaar!", "Police ya society ko mat bol,", "career khatam ho jayega mera!"],
    enCap: ["Leo, please,", "we’ve been boys for four years!", "Don't call building management,", "you'll ruin my college record!"],
  },
  {
    id: "leo2", who: "leo", start: 44.4, end: 51.8,
    hi: "Dosti? Pichle aath mahine se is flat ka chaalis hazaar rent mere account se jaa raha hai. Bunty, darwaaza khol.",
    en: "Boys? I paid twenty-five hundred dollars in rent out of my checking account every single month. Bunty, open the door.",
    hiCap: ["Dosti?", "Pichle aath mahine se is flat ka", "chaalis hazaar rent mere account se", "jaa raha hai.", "Bunty, darwaaza khol."],
    enCap: ["Boys?", "I paid twenty-five hundred dollars", "in rent out of my checking account", "every single month.", "Bunty, open the door."],
  },
  {
    id: "bun3", who: "bunty", start: 56.2, end: 59.6,
    hi: "Rickshaw stand niche hi hai unc, paidal nikal!",
    en: "Bus stop is across the street, champ. Start walking!",
    hiCap: ["Rickshaw stand niche hi hai unc,", "paidal nikal!"],
    enCap: ["Bus stop is across the street, champ.", "Start walking!"],
  },
  {
    id: "leo3", who: "leo", start: 63.0, end: 68.6,
    hi: "Tower A security? Flat 402 mein ek trespasser hai, immediate escort out—",
    en: "Front desk? Yeah, Flat 402. I have an unauthorized squatter refusing to leave the unit—",
    hiCap: ["Tower A security?", "Flat 402 mein ek trespasser hai,", "immediate escort out—"],
    enCap: ["Front desk? Yeah, Flat 402.", "I have an unauthorized squatter", "refusing to leave the unit—"],
    interrupted: true,
  },
  {
    id: "sec1", who: "speaker", start: 69.0, end: 71.0,
    hi: "Flat 402? Ek minute sir...",
    en: "Flat 402? One moment, sir...",
    hiCap: ["Flat 402?", "Ek minute sir..."],
    enCap: ["Flat 402?", "One moment, sir..."],
  },
  {
    id: "kab3", who: "kabir", start: 77.4, end: 80.6,
    hi: "Speaker pe hi rehne de Leo. Mujhe bhi sunna hai.",
    en: "Keep it on speaker, Leo. I want to hear this too.",
    hiCap: ["Speaker pe hi rehne de Leo.", "Mujhe bhi sunna hai."],
    enCap: ["Keep it on speaker, Leo.", "I want to hear this too."],
  },
  {
    id: "leo4", who: "leo", start: 81.0, end: 82.8,
    hi: "Awaaz kaise badal gayi teri?",
    en: "Where did your stutter go?",
    hiCap: ["Awaaz kaise badal gayi teri?"],
    enCap: ["Where did your stutter go?"],
  },
  {
    id: "kab4", who: "kabir", start: 83.2, end: 85.6,
    hi: "Sun na... guard kya bol raha hai.",
    en: "Listen to the guard, hero.",
    hiCap: ["Sun na...", "guard kya bol raha hai."],
    enCap: ["Listen to the guard,", "hero."],
  },
  {
    id: "guard", who: "guard", start: 90.2, end: 101.0,
    hi: "Mr. Leo? Riya ma'am ne subah aapka guest access remove kar diya tha. Flat ka naya lease Kabir sir ke naam pe transfer ho chuka hai. Please keycard chhod ke vacate kijiye.",
    en: "Mr. Leo? Miss Riya removed your guest extension this morning. The master lease transferred to Mr. Kabir Sharma at noon. Please leave your keycard and vacate the premises.",
    hiCap: ["Mr. Leo?", "Riya ma'am ne subah", "aapka guest access remove kar diya tha.", "Flat ka naya lease", "Kabir sir ke naam pe transfer ho chuka hai.", "Please keycard chhod ke", "vacate kijiye."],
    enCap: ["Mr. Leo?", "Miss Riya removed your", "guest extension this morning.", "The master lease transferred", "to Mr. Kabir Sharma at noon.", "Please leave your keycard", "and vacate the premises."],
  },
  {
    id: "riya2", who: "riya", start: 102.6, end: 105.4,
    hi: "Jacket waise Kabir pe zyada achhi lagti hai.",
    en: "The jacket looks better on him anyway.",
    hiCap: ["Jacket waise Kabir pe", "zyada achhi lagti hai."],
    enCap: ["The jacket looks", "better on him anyway."],
  },
];

export const NAMES: Record<Who, string> = {
  leo: "LEO", bunty: "BUNTY", kabir: "KABIR", riya: "RIYA", guard: "SECURITY", speaker: "FRONT DESK",
};
export const TAG_COLORS: Record<Who, string> = {
  leo: "#5aa2ff", bunty: "#ffc933", kabir: "#ff8a4c", riya: "#5fd38a", guard: "#cfd8e8", speaker: "#9fb0c8",
};

export function captionAt(t: number, lang: Lang): { text: string; who: Who } | null {
  for (const l of LINES) {
    if (t >= l.start && t <= l.end + 0.25) {
      const chunks = lang === "hi" ? l.hiCap : l.enCap;
      const total = chunks.reduce((a, c) => a + c.length + 6, 0);
      let acc = l.start;
      const dur = l.end - l.start;
      for (let i = 0; i < chunks.length; i++) {
        const d = ((chunks[i].length + 6) / total) * dur;
        if (t < acc + d || i === chunks.length - 1) return { text: chunks[i], who: l.who };
        acc += d;
      }
    }
  }
  return null;
}

export const PHONE = {
  hi: {
    ac: "16°C",
    caller: "BUILDING SECURITY",
    callerSub: "Tower A · Front Desk",
    lease: ["FLAT 402 · LEASE TRANSFER APPROVED", "KABIR SHARMA & RIYA VERMA", "LEO · GUEST ACCESS REMOVED"],
  },
  en: {
    ac: "60°F",
    caller: "FRONT DESK",
    callerSub: "Building Security",
    lease: ["UNIT 402 · LEASE TRANSFER APPROVED", "PRIMARY OCCUPANT · KABIR SHARMA", "LEO · GUEST ACCESS REMOVED"],
  },
};

export const ENDCARD = {
  hi: ["KABIR KA FAKE ACTING TRAP", "PURE DEVIL  vs  LEO'S FAULT", "SUBSCRIBE FOR PART 2"],
  en: ["KABIR'S FAKE PANIC TRAP", "DIABOLICAL  vs  LEO'S FAULT", "SUBSCRIBE FOR PART 2"],
};
