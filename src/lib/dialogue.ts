import dialogueData from '../data/dialogue.json';
import audioManifest from '../data/audio-cue-manifest.json';

export type Language = 'hinglish' | 'english';
export type Speaker = 'leo' | 'aman' | 'rohit';
export type Currency = 'INR' | 'USD';

export type DialogueLine = {
  id: string;
  speaker: Speaker;
  text: string;
  allowOverlap?: boolean;
  targetSeconds: number;
  windowStartSeconds: number;
  windowEndSeconds: number;
};

export type AudioCue = DialogueLine & {
  file: string;
  startSeconds: number;
  startFrame: number;
  actualDurationSeconds: number;
  endSeconds: number;
  endFrame: number;
  envelope: number[];
};

export const LANGUAGES: Language[] = ['hinglish', 'english'];

const CHARACTER_NAMES: Record<Language, Record<Speaker, string>> = {
  hinglish: { leo: 'Leo', aman: 'Aman', rohit: 'Rohit' },
  english: { leo: 'Leo', aman: 'Adam', rohit: 'Ryan' },
};

export function characterName(speaker: Speaker, language: Language): string {
  return CHARACTER_NAMES[language][speaker];
}
export const DIALOGUE = dialogueData as {
  version: number;
  fps: number;
  durationSeconds: number;
  languages: Record<Language, {
    label: string;
    locale: string;
    currency: Currency;
    title: string;
    lines: DialogueLine[];
  }>;
};

export const AUDIO_MANIFEST = audioManifest as {
  version: number;
  fps: number;
  durationSeconds: number;
  languages: Record<Language, { mix: string; cues: AudioCue[] }>;
};

export const dialogueFor = (language: Language) => DIALOGUE.languages[language];
export const audioFor = (language: Language) => AUDIO_MANIFEST.languages[language];

export function cuesAtFrame(frame: number, language: Language): AudioCue[] {
  const time = frame / AUDIO_MANIFEST.fps;
  return audioFor(language).cues.filter(
    (cue) => time >= cue.startSeconds && time < cue.endSeconds,
  );
}

export function cueAtFrame(frame: number, language: Language): AudioCue | undefined {
  return cuesAtFrame(frame, language)[0];
}
