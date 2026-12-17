import type { DialogueCue, SfxCue, SceneSettings, ShotMarker } from '../engine/stage';

/**
 * HINGLISH / TRAIN VERSION — dialogue, sound cues, shot markers, scene settings.
 * All times are in seconds on the 30 fps timeline. Edit freely: the animation reads
 * speaking cues live for mouth movement; acting beats are anchored in engine/hinglishScene.ts.
 */
export const hinglishSettings: SceneSettings = {
  version: 'hinglish',
  title: 'Train Ki Reserved Seat Pe Bola “Beta Adjust Kar Le” 💀',
  language: 'Hinglish (Indian English + Hindi)',
  duration: 48,
  fps: 30,
  bpm: 135,
  location: 'Indian 3AC coach B3, berth 24 (side lower) — Rampur Jn. platform',
  exposure: 1.0,
  ambient: 1.05,
  keyLight: { color: 0xffe2b8, intensity: 95 },
  fillLight: { color: 0xcfe3ff, intensity: 0.65 },
  seatLabel: 'COACH B3 · BERTH 24',
  poll: { title: 'SEAT PE KABZA? FINE!', a: 'A — 100% VALID', b: 'B — BRUTAL', start: 42.4 },
  notes: [
    'Dialogue lengths were read aloud at a natural Hinglish pace (about 4.4 words/s for narration) and the shots were stretched to fit: total 48.0 s.',
    'Fine amount ₹1,000 is fictional story logic, not a verified railway rule.',
    'Police officers stay in the background.',
  ],
};

export const hinglishShots: ShotMarker[] = [
  { shot: 1, title: 'DIRTY SOCK HOOK', start: 0, end: 6.3, note: 'Sock on clean pillow → controlled pull-back → Leo sips, deadpan.' },
  { shot: 2, title: 'THE AUDACITY', start: 6.3, end: 15.9, note: 'Shoulder tap, lazy wave, seat 24, Uncle points to upper berth.' },
  { shot: 3, title: "BUNTY'S ROAST", start: 15.9, end: 27.7, note: 'Samosa plate, knee clutch, flashback, embarrassed Uncle.' },
  { shot: 4, title: 'THE PHONE', start: 27.7, end: 34.7, note: 'Arms crossed, RailMadad complaint, submit, Uncle notices.' },
  { shot: 5, title: 'THE CONSEQUENCE', start: 34.7, end: 42.5, note: 'Train stops, TTE + police, receipt lands, Uncle lifts the suitcase.' },
  { shot: 6, title: 'FINAL PAYOFF', start: 42.5, end: 48, note: 'Ladder struggle, holey socks, Leo relaxed below, poll.' },
];

export const hinglishDialogue: DialogueCue[] = [
  { id: 'H01', track: 'leo', speaker: 'LEO VO', shot: 1, start: 0.45, end: 6.0, text: 'Do mahine pehle confirmed lower berth book ki thi... par coach mein ghuste hi ek random uncle mere pillow pe gande moze rakh ke so rahe the.', note: 'calm, dry, slightly amused' },
  { id: 'H02', track: 'leo', speaker: 'LEO VO', shot: 2, start: 6.6, end: 9.1, text: 'Maine bola seat meri hai. Uncle ne aankh tak nahi kholi. Bole:' },
  { id: 'H03', track: 'uncle', speaker: 'UNCLE', shot: 2, start: 9.35, end: 11.85, text: 'Beta upper berth pe chadh jao na, thoda adjust karna seekho!', note: 'nasal, dismissive, lying down' },
  { id: 'H04', track: 'leo', speaker: 'LEO VO', shot: 2, start: 12.1, end: 15.7, text: "Khud saste mein Side-Upper book ki thi, aur mere barah sau ke ticket pe 'sanskaar' baant rahe the." },
  { id: 'H05', track: 'leo', speaker: 'LEO VO', shot: 3, start: 16.5, end: 17.3, text: 'Bunty ne bola:' },
  { id: 'H06', track: 'bunty', speaker: 'BUNTY', shot: 3, start: 17.45, end: 19.95, text: 'Ticket ke poore paise bhare hain uncle, charity nahi chal rahi.', note: 'quick deadpan' },
  { id: 'H07', track: 'leo', speaker: 'LEO VO', shot: 3, start: 20.15, end: 23.0, text: 'Uncle gusse mein uthe aur bole unke ghutno mein dard hai. Bunty ne bola:' },
  { id: 'H08', track: 'bunty', speaker: 'BUNTY', shot: 3, start: 23.2, end: 27.0, text: 'Ghutne mein dard hai? Abhi platform pe samose ke liye toh Usain Bolt ban ke bhaag rahe the aap!', note: 'land the roast, brief pause before "Usain Bolt"' },
  { id: 'H09', track: 'leo', speaker: 'LEO VO', shot: 4, start: 28.1, end: 34.5, text: "Uncle ne bola 'main nahi hilunga, jo karna hai kar lo.' Toh maine behes nahi ki. Phone nikaala, RailMadad app kholi, aur bina ticket lower berth squatting ki complaint daal di." },
  { id: 'H10', track: 'leo', speaker: 'LEO VO', shot: 5, start: 35.0, end: 41.0, text: 'Agle station pe TTE do police walo ke sath coach mein ghus gaya. Hazaar rupaye ka fine lagaya aur uncle ko apna pachaas kilo ka bag leke upar chadha diya.' },
  { id: 'H11', track: 'bunty', speaker: 'BUNTY', shot: 6, start: 43.0, end: 44.6, text: 'Ghutne sambhal ke Usain Bolt uncle!', note: 'looking up at Uncle' },
  { id: 'H12', track: 'leo', speaker: 'LEO VO', shot: 6, start: 44.9, end: 47.5, text: 'Seat pe kabza karke baithe uncle ki complaint karna sahi tha ya kuch zyada ho gaya?', note: 'poll question' },
  { id: 'H13', track: 'official', speaker: 'TTE', shot: 5, start: 38.2, end: 39.4, enabled: false, text: 'Coach B3, berth chaubees. Yeh seat inki hai.', note: 'OPTIONAL diegetic line — disabled because it overlaps Leo VO H10' },
];

export const hinglishSfx: SfxCue[] = [
  { id: 'S01', track: 'ambience', name: 'Train interior rumble + rail clack', kind: 'trainAmb', t: 0, dur: 34.8, vol: 0.5 },
  { id: 'S02', track: 'ambience', name: 'Station ambience (announcement murmur)', kind: 'stationAmb', t: 34.4, dur: 13.6, vol: 0.45 },
  { id: 'S03', track: 'music', name: '135 BPM low beat', kind: 'beat', t: 0, dur: 48, vol: 0.16, note: 'duck under dialogue; silent during the consequence drop' },
  { id: 'S04', track: 'sfx', name: 'Pillow fabric movement', kind: 'cloth', t: 0.5, dur: 0.5, vol: 0.4 },
  { id: 'S05', track: 'sfx', name: 'Juice-box sip', kind: 'sip', t: 3.7, dur: 0.9, vol: 0.55 },
  { id: 'S06', track: 'sfx', name: 'Shoulder tap', kind: 'tap', t: 8.1, dur: 0.15, vol: 0.5 },
  { id: 'S07', track: 'sfx', name: 'Uncle grunt-sigh (placeholder)', kind: 'grunt', t: 8.7, dur: 0.5, vol: 0.35 },
  { id: 'S08', track: 'sfx', name: 'Sock slap on cushion', kind: 'cloth', t: 20.35, dur: 0.4, vol: 0.45, note: 'Uncle sits up' },
  { id: 'S09', track: 'sfx', name: 'Comic knee-clutch squeak', kind: 'squeak', t: 21.2, dur: 0.3, vol: 0.3 },
  { id: 'S10', track: 'sfx', name: 'Flashback whoosh in', kind: 'whoosh', t: 24.55, dur: 0.4, vol: 0.4 },
  { id: 'S11', track: 'sfx', name: 'Running footsteps (platform)', kind: 'run', t: 24.9, dur: 1.4, vol: 0.4 },
  { id: 'S12', track: 'sfx', name: 'Flashback whoosh out', kind: 'whoosh', t: 26.3, dur: 0.4, vol: 0.4 },
  { id: 'S13', track: 'sfx', name: 'Arms-cross fabric', kind: 'cloth', t: 27.9, dur: 0.4, vol: 0.4 },
  { id: 'S14', track: 'sfx', name: 'Phone out of pocket', kind: 'cloth', t: 29.0, dur: 0.4, vol: 0.4 },
  { id: 'S15', track: 'sfx', name: 'Phone unlock', kind: 'unlock', t: 30.0, dur: 0.3, vol: 0.45 },
  { id: 'S16', track: 'sfx', name: 'Phone tap (open RailMadad)', kind: 'tap', t: 30.8, dur: 0.12, vol: 0.4 },
  { id: 'S17', track: 'sfx', name: 'Phone tap (form field)', kind: 'tap', t: 31.7, dur: 0.12, vol: 0.35 },
  { id: 'S18', track: 'sfx', name: 'Phone tap (SUBMIT)', kind: 'tap', t: 32.95, dur: 0.12, vol: 0.55 },
  { id: 'S19', track: 'sfx', name: 'Confirmation chime', kind: 'confirm', t: 33.15, dur: 0.6, vol: 0.55 },
  { id: 'S20', track: 'sfx', name: 'Phone vibration buzz', kind: 'buzz', t: 33.15, dur: 0.35, vol: 0.4 },
  { id: 'S21', track: 'sfx', name: 'Train brakes squeal', kind: 'brake', t: 33.9, dur: 1.9, vol: 0.4 },
  { id: 'S22', track: 'sfx', name: 'Air-brake hiss', kind: 'hiss', t: 35.5, dur: 0.9, vol: 0.35 },
  { id: 'S23', track: 'sfx', name: 'Door slide', kind: 'door', t: 36.0, dur: 0.6, vol: 0.4 },
  { id: 'S24', track: 'sfx', name: 'Footsteps — TTE & police', kind: 'steps', t: 36.2, dur: 2.2, vol: 0.4 },
  { id: 'S25', track: 'music', name: 'MUSIC DROP — brief silence', kind: 'drop', t: 38.4, dur: 1.0, vol: 0.5, note: 'cut the beat for ~1 s so the consequence lands' },
  { id: 'S26', track: 'sfx', name: 'Receipt lands on blanket', kind: 'paper', t: 39.1, dur: 0.3, vol: 0.5 },
  { id: 'S27', track: 'sfx', name: 'Suitcase scrape', kind: 'scrape', t: 40.5, dur: 0.8, vol: 0.5 },
  { id: 'S28', track: 'sfx', name: 'Ladder clank 1', kind: 'clank', t: 42.5, dur: 0.3, vol: 0.4 },
  { id: 'S29', track: 'sfx', name: 'Ladder clank 2', kind: 'clank', t: 43.15, dur: 0.3, vol: 0.4 },
  { id: 'S30', track: 'sfx', name: 'Suitcase catches on ladder', kind: 'thud', t: 43.7, dur: 0.4, vol: 0.55 },
  { id: 'S31', track: 'sfx', name: 'Ladder clank 3', kind: 'clank', t: 44.5, dur: 0.3, vol: 0.4 },
  { id: 'S32', track: 'sfx', name: 'Poll pop-in', kind: 'pop', t: 42.5, dur: 0.2, vol: 0.4 },
  { id: 'S33', track: 'sfx', name: 'Second sip (final)', kind: 'sip', t: 45.9, dur: 0.9, vol: 0.5 },
];
