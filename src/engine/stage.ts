import * as THREE from 'three';
import { Avatar } from './avatar';
import { Ease, PoseKey, Track, Pose, clamp, ease, hash, lerp } from './anim';

/* ------------------------------------------------------------------ data model */
export type VoiceTrack = 'leo' | 'uncle' | 'bunty' | 'official';
export interface DialogueCue {
  id: string;
  track: VoiceTrack;
  speaker: string;
  text: string;
  start: number;
  end: number;
  shot: number;
  note?: string;
  enabled?: boolean;
}
export interface SfxCue {
  id: string;
  track: 'sfx' | 'ambience' | 'music';
  name: string;
  kind: string; // key into the preview synth
  t: number;
  dur: number;
  vol: number;
  note?: string;
}
export interface CamPose {
  p: [number, number, number];
  l: [number, number, number];
  fov: number;
}
export interface Cut {
  id: string;
  shot: number;
  label: string;
  start: number;
  end: number;
  from: CamPose;
  to?: CamPose;
  ease?: Ease;
  tag?: string;
  /** seconds the move starts after the cut begins / ends before the cut ends */
  moveStart?: number;
  moveEnd?: number;
}
export interface ShotMarker {
  shot: number;
  title: string;
  start: number;
  end: number;
  note: string;
}
export interface SceneSettings {
  version: 'hinglish' | 'english';
  title: string;
  language: string;
  duration: number;
  fps: number;
  bpm: number;
  location: string;
  exposure: number;
  ambient: number;
  keyLight: { color: number; intensity: number };
  fillLight: { color: number; intensity: number };
  seatLabel: string;
  poll: { title: string; a: string; b: string; start: number };
  notes: string[];
}
export interface Production {
  id: 'hinglish' | 'english';
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  duration: number;
  cuts: Cut[];
  update(t: number, dialogue: DialogueCue[]): void;
  applySettings(s: SceneSettings): void;
  dispose(): void;
}

/* ------------------------------------------------------------------ talk animation */
export function talkAmount(t: number, cues: DialogueCue[], track: VoiceTrack, speaker?: string) {
  for (const c of cues) {
    if (c.enabled === false || c.track !== track) continue;
    if (speaker && c.speaker !== speaker) continue;
    if (t >= c.start && t <= c.end) {
      const f = Math.min(1, (t - c.start) / 0.08, (c.end - t) / 0.12);
      const syl = Math.abs(Math.sin(t * 17.3 + Math.sin(t * 2.3) * 2));
      const word = 0.55 + 0.45 * Math.abs(Math.sin(t * 5.1));
      const pause = hash(Math.floor(t * 3.2)) > 0.9 ? 0.15 : 1;
      return clamp(syl * word * pause * 1.05) * f;
    }
  }
  return 0;
}

/* ------------------------------------------------------------------ actor */
export class Actor {
  track: Track;
  p!: Pose;
  talks: { track: VoiceTrack; speaker?: string } | null = null;
  constructor(public av: Avatar, keys: PoseKey[], duration: number, talk?: { track: VoiceTrack; speaker?: string }) {
    this.track = new Track(keys, duration);
    this.talks = talk ?? null;
  }
  /** evaluate and return pose BEFORE avatar is applied (so scripts can add overlays / IK targets) */
  sample(t: number, dlg: DialogueCue[]) {
    const p = this.track.pose(t);
    if (this.talks) p.mouth = Math.max(p.mouth, talkAmount(t, dlg, this.talks.track, this.talks.speaker));
    this.p = p;
    return p;
  }
  apply(t: number) {
    this.av.apply(this.p, t, this.track.walk(t));
  }
}

/* ------------------------------------------------------------------ camera */
/**
 * Reframe the authored cuts for a more spacious portrait composition.
 * The camera stays on the same sightline; it pulls back and uses a wider lens,
 * while individual cuts can still add motivated push-ins for reactions/details.
 */
export function widenCameraCuts(cuts: Cut[], distanceScale = 1.12, fovIncrease = 10): Cut[] {
  const widenPose = (pose: CamPose): CamPose => {
    const look = new THREE.Vector3(...pose.l);
    const position = new THREE.Vector3(...pose.p).sub(look).multiplyScalar(distanceScale).add(look);
    return {
      ...pose,
      p: [position.x, position.y, position.z],
      fov: Math.min(64, pose.fov + fovIncrease),
    };
  };
  return cuts.map((cut) => ({
    ...cut,
    from: widenPose(cut.from),
    to: cut.to ? widenPose(cut.to) : undefined,
  }));
}

/** Give selected story beats a visible, quick dolly-in that settles before the cut. */
export function punchInCameraCuts(cuts: Cut[], ids: string[], distanceScale = 0.78, fovReduction = 8, duration = 0.55): Cut[] {
  const selected = new Set(ids);
  return cuts.map((cut) => {
    if (!selected.has(cut.id)) return cut;
    const look = new THREE.Vector3(...cut.from.l);
    const position = new THREE.Vector3(...cut.from.p).sub(look).multiplyScalar(distanceScale).add(look);
    const total = cut.end - cut.start;
    const moveStart = Math.min(0.04, total * 0.05);
    const moveDuration = Math.min(duration, Math.max(0.12, total - moveStart));
    return {
      ...cut,
      to: {
        ...cut.from,
        p: [position.x, position.y, position.z],
        fov: Math.max(30, cut.from.fov - fovReduction),
      },
      moveStart,
      moveEnd: Math.max(0, total - moveStart - moveDuration),
      ease: 'out',
    };
  });
}

export function evalCamera(cuts: Cut[], t: number, cam: THREE.PerspectiveCamera) {
  let cut = cuts[0];
  for (const c of cuts) if (t >= c.start) cut = c;
  const to = cut.to ?? cut.from;
  const a = cut.moveStart ?? 0;
  const b = cut.end - cut.start - (cut.moveEnd ?? 0);
  // Slightly snappier camera transitions, with a clean settle before the shot ends.
  const k = cut.to ? ease(cut.ease ?? 'io', ((t - cut.start - a) / Math.max(0.001, b - a)) * 1.2) : 0;
  const m = (i: number, key: 'p' | 'l') => lerp(cut.from[key][i], to[key][i], k);
  cam.position.set(m(0, 'p'), m(1, 'p'), m(2, 'p'));
  cam.up.set(0, 1, 0);
  cam.lookAt(m(0, 'l'), m(1, 'l'), m(2, 'l'));
  cam.fov = lerp(cut.from.fov, to.fov, k);
  cam.updateProjectionMatrix();
  return cut;
}

export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** quaternion from a basis given as three world axes */
export function basisQ(x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) {
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
