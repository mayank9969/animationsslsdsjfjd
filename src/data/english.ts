import type { DialogueCue, SfxCue, SceneSettings, ShotMarker } from '../engine/stage';

/**
 * ENGLISH / AIRPLANE VERSION — dialogue, sound cues, shot markers, scene settings.
 */
export const englishSettings: SceneSettings = {
  version: 'english',
  title: 'The Window Seat Squatter ✈️💀',
  language: 'English (casual)',
  duration: 47,
  fps: 30,
  bpm: 135,
  location: 'Airplane cabin, row 12 (window seat 12A), rear lavatory visible down the aisle',
  exposure: 1.0,
  ambient: 1.0,
  keyLight: { color: 0xfff0dc, intensity: 70 },
  fillLight: { color: 0xd8e8ff, intensity: 0.7 },
  seatLabel: 'ROW 12 · SEAT A',
  poll: { title: 'SEAT STEALER SENT BACK', a: 'A — VALID', b: 'B — TOO COLD', start: 42.4 },
  notes: [
    'Same Leo and Bunty avatars as the train version; the squatter is a new passenger avatar with a travel neck-pillow and bare feet.',
    'Shots stretched slightly from the 42 s brief so the English lines stay at a natural 3.6–4 words/s: total 47.0 s.',
  ],
};

export const englishShots: ShotMarker[] = [
  { shot: 1, title: 'DIRTY FOOT HOOK', start: 0, end: 7.6, note: 'Bare foot on fresh pillow → pull-back → Leo sips.' },
  { shot: 2, title: 'THE AUDACITY', start: 7.6, end: 17.2, note: 'Tap, dismissive point to the back.' },
  { shot: 3, title: "BUNTY'S ROAST", start: 17.2, end: 24.2, note: 'Iced coffee, back clutch, sciatica roast.' },
  { shot: 4, title: 'THE BOARDING PASS', start: 24.2, end: 31.0, note: 'Arms crossed, Leo shows the boarding pass.' },
  { shot: 5, title: 'THE CONSEQUENCE', start: 31.0, end: 37.2, note: 'Attendant points to the rear seat, man collects belongings.' },
  { shot: 6, title: 'FINAL PAYOFF', start: 37.2, end: 47, note: 'Barefoot walk of shame to the lavatory row, poll.' },
];

export const englishDialogue: DialogueCue[] = [
  { id: 'E01', track: 'leo', speaker: 'LEO VO', shot: 1, start: 0.4, end: 7.2, text: 'I paid extra for a reserved window seat... but when I boarded, some random guy was already passed out with his dirty feet on my pillow.', note: 'calm, dry' },
  { id: 'E02', track: 'uncle', speaker: 'MAN', shot: 2, start: 9.6, end: 13.0, text: 'Take the middle seat in the back, kid. Young guys can be flexible.', note: 'lazy, dismissive, eyes closed' },
  { id: 'E03', track: 'leo', speaker: 'LEO VO', shot: 2, start: 13.3, end: 16.9, text: "I told him he was in my seat. He didn't even open his eyes." },
  { id: 'E04', track: 'bunty', speaker: 'BUNTY', shot: 3, start: 19.1, end: 22.9, text: 'Severe sciatica? You literally sprinted past a family with a stroller just to board first!', note: 'quick deadpan' },
  { id: 'E05', track: 'leo', speaker: 'LEO VO', shot: 4, start: 24.5, end: 30.5, text: "He crossed his arms and told us to go cry about it. So I didn't argue. I showed the flight attendant my boarding pass." },
  { id: 'E06', track: 'leo', speaker: 'LEO VO', shot: 5, start: 31.4, end: 36.2, text: 'The crew gave him a choice. Move to his actual seat near the bathroom or get off the plane.' },
  { id: 'E07', track: 'bunty', speaker: 'BUNTY', shot: 6, start: 40.2, end: 42.6, text: 'Watch that sciatica on the walk back, big guy!' },
  { id: 'E08', track: 'leo', speaker: 'LEO VO', shot: 6, start: 43.0, end: 46.4, text: 'Was sending the seat stealer to the bathroom row valid or too cold?', note: 'poll question' },
  { id: 'E09', track: 'official', speaker: 'FLIGHT ATTENDANT', shot: 5, start: 33.0, end: 34.4, enabled: false, text: 'Sir, this is seat 12A. Your seat is 31E, at the back.', note: 'OPTIONAL diegetic line — disabled (overlaps VO E06)' },
];

export const englishSfx: SfxCue[] = [
  { id: 'X01', track: 'ambience', name: 'Cabin air + engine hum', kind: 'cabinAmb', t: 0, dur: 47, vol: 0.5 },
  { id: 'X02', track: 'music', name: '135 BPM low beat', kind: 'beat', t: 0, dur: 47, vol: 0.16 },
  { id: 'X03', track: 'sfx', name: 'Pillow fabric movement', kind: 'cloth', t: 0.5, dur: 0.5, vol: 0.4 },
  { id: 'X04', track: 'sfx', name: 'Juice-box sip', kind: 'sip', t: 4.6, dur: 0.9, vol: 0.55 },
  { id: 'X05', track: 'sfx', name: 'Shoulder tap', kind: 'tap', t: 8.3, dur: 0.15, vol: 0.5 },
  { id: 'X06', track: 'sfx', name: 'Man grunt (placeholder)', kind: 'grunt', t: 8.9, dur: 0.5, vol: 0.35 },
  { id: 'X07', track: 'sfx', name: 'Cabin ding', kind: 'ding', t: 17.0, dur: 0.6, vol: 0.3 },
  { id: 'X08', track: 'sfx', name: 'Man sits up (fabric + seat creak)', kind: 'cloth', t: 18.2, dur: 0.5, vol: 0.45 },
  { id: 'X09', track: 'sfx', name: 'Comic back-clutch squeak', kind: 'squeak', t: 18.9, dur: 0.3, vol: 0.3 },
  { id: 'X10', track: 'sfx', name: 'Iced-coffee slurp', kind: 'sip', t: 23.4, dur: 0.6, vol: 0.4 },
  { id: 'X11', track: 'sfx', name: 'Arms-cross fabric', kind: 'cloth', t: 24.4, dur: 0.4, vol: 0.4 },
  { id: 'X12', track: 'sfx', name: 'Boarding pass held up', kind: 'paper', t: 27.4, dur: 0.3, vol: 0.4 },
  { id: 'X13', track: 'sfx', name: 'Attendant scanner beep', kind: 'confirm', t: 28.8, dur: 0.4, vol: 0.45 },
  { id: 'X14', track: 'music', name: 'MUSIC DROP — brief silence', kind: 'drop', t: 31.0, dur: 1.0, vol: 0.5 },
  { id: 'X15', track: 'sfx', name: 'Overhead bin latch', kind: 'clank', t: 34.6, dur: 0.3, vol: 0.4 },
  { id: 'X16', track: 'sfx', name: 'Bare footsteps down the aisle', kind: 'steps', t: 37.6, dur: 3.6, vol: 0.3 },
  { id: 'X17', track: 'sfx', name: 'Poll pop-in', kind: 'pop', t: 42.4, dur: 0.2, vol: 0.4 },
  { id: 'X18', track: 'sfx', name: 'Bunty iced-coffee sip', kind: 'sip', t: 38.4, dur: 0.6, vol: 0.4 },
];
