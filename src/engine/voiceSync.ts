import rawVoiceSync from '../data/voiceSync.json';
import type { Cut, DialogueCue, SceneSettings, SfxCue, ShotMarker } from './stage';

export type VoiceVersion = 'hinglish' | 'english';
export type CharacterTrack = 'leo' | 'uncle' | 'bunty';

export interface VoiceCueTiming {
  id: string;
  track: CharacterTrack;
  sourceStart: number;
  sourceEnd: number;
  start: number;
  end: number;
  speechDuration: number;
  requestedDuration: number;
  overrun: number;
  startDelay: number;
  sourceAsset: string;
}

export interface VoiceTimeMapPoint {
  source: number;
  playback: number;
}

export interface SyncedVersion {
  sourceDuration: number;
  duration: number;
  tracks: Record<CharacterTrack, string>;
  cues: VoiceCueTiming[];
  timeMap: VoiceTimeMapPoint[];
}

export interface VoiceSyncManifest {
  sampleRate: number;
  channels: number;
  sampleWidthBits: number;
  voiceIds: Record<CharacterTrack, string>;
  versions: Record<VoiceVersion, SyncedVersion>;
}

export interface SceneData {
  dlg: DialogueCue[];
  sfx: SfxCue[];
  settings: SceneSettings;
  shots: ShotMarker[];
}

export const voiceSync = rawVoiceSync as VoiceSyncManifest;

function interpolate(value: number, points: VoiceTimeMapPoint[], input: 'source' | 'playback', output: 'source' | 'playback') {
  const first = points[0];
  const last = points[points.length - 1];
  if (value <= first[input]) return first[output];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (value <= b[input]) {
      const span = b[input] - a[input];
      if (span <= 0) return b[output];
      const progress = (value - a[input]) / span;
      return a[output] + progress * (b[output] - a[output]);
    }
  }
  return last[output];
}

/** Convert authored scene time to the extended, audible playback clock. */
export function sourceToPlayback(version: VoiceVersion, sourceSeconds: number) {
  return interpolate(sourceSeconds, voiceSync.versions[version].timeMap, 'source', 'playback');
}

/** Convert the extended preview/export clock back to the authored animation. */
export function playbackToSource(version: VoiceVersion, playbackSeconds: number) {
  return interpolate(playbackSeconds, voiceSync.versions[version].timeMap, 'playback', 'source');
}

export function mapSfxToPlayback(version: VoiceVersion, cues: SfxCue[]) {
  return cues.map((cue) => {
    const start = sourceToPlayback(version, cue.t);
    const end = sourceToPlayback(version, cue.t + cue.dur);
    return { ...cue, t: start, dur: Math.max(0, end - start) };
  });
}

export function mapSceneToPlayback(version: VoiceVersion, source: SceneData): SceneData {
  return {
    dlg: source.dlg.map((cue) => ({
      ...cue,
      start: sourceToPlayback(version, cue.start),
      end: sourceToPlayback(version, cue.end),
    })),
    sfx: mapSfxToPlayback(version, source.sfx),
    settings: {
      ...source.settings,
      duration: voiceSync.versions[version].duration,
      poll: { ...source.settings.poll, start: sourceToPlayback(version, source.settings.poll.start) },
    },
    shots: source.shots.map((shot) => ({
      ...shot,
      start: sourceToPlayback(version, shot.start),
      end: sourceToPlayback(version, shot.end),
    })),
  };
}

export function mapCutToPlayback(version: VoiceVersion, cut: Cut): Cut {
  return {
    ...cut,
    start: sourceToPlayback(version, cut.start),
    end: sourceToPlayback(version, cut.end),
  };
}
