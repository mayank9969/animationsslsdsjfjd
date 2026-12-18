import syncManifest from "../../voice/sync-manifest.json";
import { CUES, SCENES, T } from "./story";

export const SILENCE_SPEED = syncManifest.silenceSpeed;

interface TimeSegment {
  sourceStart: number;
  sourceEnd: number;
  timelineStart: number;
  timelineEnd: number;
  speed: number;
}

const segments: TimeSegment[] = [];
let sourceCursor = 0;
let timelineCursor = 0;

const addSegment = (sourceEnd: number, speed: number) => {
  const sourceStart = sourceCursor;
  if (sourceEnd <= sourceStart) return;
  const sourceDuration = sourceEnd - sourceStart;
  const timelineDuration = sourceDuration / speed;
  segments.push({
    sourceStart,
    sourceEnd,
    timelineStart: timelineCursor,
    timelineEnd: timelineCursor + timelineDuration,
    speed,
  });
  sourceCursor = sourceEnd;
  timelineCursor += timelineDuration;
};

for (const cue of CUES) {
  addSegment(cue.start, SILENCE_SPEED);
  addSegment(cue.end, 1);
}

addSegment(T.end, SILENCE_SPEED);
export const RETIMED_STORY_END = timelineCursor;
addSegment(T.end + T.card, SILENCE_SPEED);
export const RETIMED_TOTAL = timelineCursor;

export function timelineTimeForSource(sourceTime: number): number {
  const source = Math.max(0, Math.min(T.end + T.card, sourceTime));
  const segment = segments.find((part) => source <= part.sourceEnd) ?? segments[segments.length - 1];
  return segment.timelineStart + (source - segment.sourceStart) / segment.speed;
}

export function sourceTimeForTimeline(timelineTime: number): number {
  const timeline = Math.max(0, Math.min(RETIMED_TOTAL, timelineTime));
  const segment = segments.find((part) => timeline <= part.timelineEnd) ?? segments[segments.length - 1];
  return segment.sourceStart + (timeline - segment.timelineStart) * segment.speed;
}

export const RETIMED_CUES = CUES.map((cue) => ({
  ...cue,
  start: timelineTimeForSource(cue.start),
  end: timelineTimeForSource(cue.end),
}));

export const RETIMED_SCENES = SCENES.map((scene) => ({
  ...scene,
  t0: timelineTimeForSource(scene.t0),
  t1: timelineTimeForSource(scene.t1),
}));
