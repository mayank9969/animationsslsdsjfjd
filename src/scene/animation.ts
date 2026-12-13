import * as THREE from 'three';
import type { CastId, CharacterPose, FacePose } from './character';
import type { PropSet } from './props';
import type { Room } from './room';
import {
  clamp,
  deg,
  frameToShot,
  lerp,
  smooth,
  window01,
  blinkAt,
  type Shot,
} from '../lib/timeline';

export type ActorFrame = {
  visible: boolean;
  position: [number, number, number];
  yaw: number;
  pose: CharacterPose;
  face: FacePose;
};

export type CameraFrame = {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
};

export type FrameDirection = {
  frame: number;
  shot: Shot;
  camera: CameraFrame;
  actors: Record<CastId, ActorFrame>;
  focus: string;
};

export type PropState = {
  prop: string;
  visible: boolean;
  owner: string;
  amounts: string[];
  notes: string[];
};

const rad = deg;
export const TABLET_HOME = new THREE.Vector3(1.22, 0.817, -0.26);
export const MAT_HOME = new THREE.Vector3(1.22, 0.798, -0.26);
export const AMAN_PHONE_HOME = new THREE.Vector3(1.4, 0.797, -0.1);
export const SHOE_CUBBY_SPOT = new THREE.Vector3(-1.42, 0.865, -1.61);
export const SHOE_FLOOR_SPOT_A = new THREE.Vector3(-1.38, 0.025, -1.2);
export const SHOE_FLOOR_SPOT_B = new THREE.Vector3(-1.14, 0.025, -1.24);
export const ROHIT_SEAT: [number, number, number] = [0.0, 0, -0.86];

const standing: CharacterPose = {
  shoulderLx: -0.035,
  shoulderLy: 0.03,
  shoulderLz: -0.105,
  shoulderRx: 0.02,
  shoulderRy: -0.03,
  shoulderRz: 0.105,
  elbowLx: -0.1,
  elbowRx: -0.08,
  hipLx: 0.0,
  hipRx: 0.0,
  kneeLx: 0.02,
  kneeRx: 0.02,
};

const seated: CharacterPose = {
  ...standing,
  rootY: -0.315,
  hipLx: rad(-83),
  hipRx: rad(-81),
  hipLz: rad(-3),
  hipRz: rad(3),
  kneeLx: rad(77),
  kneeRx: rad(74),
  ankleLx: rad(-3),
  ankleRx: rad(-4),
  shoulderLx: -0.38,
  shoulderLz: -0.17,
  elbowLx: -0.68,
  shoulderRx: -0.33,
  shoulderRz: 0.17,
  elbowRx: -0.62,
};

const armsCradle: Partial<CharacterPose> = {
  shoulderLx: -0.96,
  shoulderLz: 0.24,
  elbowLx: -1.58,
  wristLx: 0.18,
  gripL: 0.6,
  shoulderRx: -0.72,
  shoulderRz: -0.22,
  elbowRx: -1.42,
  wristRx: -0.06,
  gripR: 0.45,
};

function mixPose(a: CharacterPose, b: CharacterPose, t: number): CharacterPose {
  if (t <= 0) return { ...a };
  if (t >= 1) return { ...b };
  const out: Record<string, number> = { ...a } as Record<string, number>;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  keys.forEach((key) => {
    const av = (a as Record<string, number>)[key] ?? 0;
    const bv = (b as Record<string, number>)[key] ?? 0;
    out[key] = av + (bv - av) * t;
  });
  return out as CharacterPose;
}

const neutralFace = (): FacePose => ({
  blink: 0,
  pupilX: 0,
  pupilY: 0,
  browLY: 0,
  browRY: 0,
  browLR: -0.06,
  browRR: 0.045,
  mouthOpen: 0.1,
  mouthSmile: 0,
  mouthShift: 0,
  mouthTension: 0.1,
});

const leoFace = (over: FacePose = {}): FacePose => ({
  ...neutralFace(),
  browLY: -0.04,
  browRY: -0.03,
  mouthOpen: 0.06,
  mouthTension: 0.16,
  ...over,
});
const amanFace = (over: FacePose = {}): FacePose => ({
  ...neutralFace(),
  browLY: 0.16,
  browRY: 0.2,
  browLR: 0.05,
  browRR: -0.08,
  mouthOpen: 0.12,
  mouthSmile: 0.48,
  mouthShift: 0.1,
  mouthTension: 0.03,
  ...over,
});
const rohitFace = (over: FacePose = {}): FacePose => ({
  ...neutralFace(),
  browLY: 0.14,
  browRY: 0.11,
  browLR: 0.04,
  browRR: -0.02,
  mouthOpen: 0.13,
  mouthSmile: 0.22,
  ...over,
});

function buildFace(id: CastId, over: FacePose = {}, blinkOffset = 0, frame = 0): FacePose {
  const base = id === 'leo' ? leoFace() : id === 'aman' ? amanFace() : rohitFace();
  const blink = blinkAt(frame, blinkOffset);
  return { ...base, ...over, blink: Math.max(over.blink ?? 0, blink) };
}

function actor(
  id: CastId,
  position: [number, number, number],
  yaw: number,
  pose: CharacterPose,
  face: FacePose,
  visible = true,
): ActorFrame {
  return { id, visible, position, yaw, pose, face } as ActorFrame;
}

function breathe(pose: CharacterPose, frame: number, seed: number, strength = 1): CharacterPose {
  const b = Math.sin(frame * 0.085 + seed) * 0.006 * strength;
  return {
    ...pose,
    torsoX: (pose.torsoX ?? 0) + b,
    bodyY: (pose.bodyY ?? 0) + Math.sin(frame * 0.085 + seed + 1) * 0.0025 * strength,
  };
}

function walk(
  base: CharacterPose,
  phase: number,
  stride = 0.46,
  armSwing = 0.3,
): CharacterPose {
  const s = Math.sin(phase * Math.PI * 2);
  return {
    ...base,
    bodyY: 0.012 + Math.abs(s) * 0.018,
    hipLx: s * stride,
    hipRx: -s * stride,
    kneeLx: Math.max(0, -s) * 0.72 + 0.02,
    kneeRx: Math.max(0, s) * 0.72 + 0.02,
    ankleLx: -s * 0.08,
    ankleRx: s * 0.08,
    shoulderLx: -s * armSwing,
    shoulderRx: s * armSwing,
    shoulderLz: -0.1,
    shoulderRz: 0.1,
    elbowLx: -0.18 - Math.max(0, s) * 0.2,
    elbowRx: -0.16 - Math.max(0, -s) * 0.2,
    torsoY: -s * 0.055,
    headY: s * 0.02,
  };
}

function cam(
  p: [number, number, number],
  t: [number, number, number],
  fov = 40,
): CameraFrame {
  return { position: p, target: t, fov };
}

function mixCam(a: CameraFrame, b: CameraFrame, t: number): CameraFrame {
  return {
    position: [lerp(a.position[0], b.position[0], t), lerp(a.position[1], b.position[1], t), lerp(a.position[2], b.position[2], t)],
    target: [lerp(a.target[0], b.target[0], t), lerp(a.target[1], b.target[1], t), lerp(a.target[2], b.target[2], t)],
    fov: lerp(a.fov, b.fov, t),
  };
}

function gaze(x: number, y: number): Pick<FacePose, 'pupilX' | 'pupilY'> {
  return { pupilX: clamp(x, -1, 1), pupilY: clamp(y, -1, 1) };
}

function rohitSeated(over: Partial<CharacterPose> = {}) {
  return { ...seated, ...over };
}

function phoneHoldPose(strong = 1): Partial<CharacterPose> {
  return {
    shoulderRx: lerp(-0.2, -0.72, strong),
    shoulderRz: lerp(0.13, 0.33, strong),
    elbowRx: lerp(-0.4, -1.22, strong),
    wristRx: lerp(0, -0.18, strong),
    gripR: lerp(0.1, 0.9, strong),
  };
}

/* ------------------------------------------------------------------ */
/* SHOTS                                                               */
/* ------------------------------------------------------------------ */

function shot01(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const open = smooth(clamp((frame - 8) / 44));
  const foot = Math.min(1, open * 2);
  const lacingPause = smooth(clamp((frame - 34) / 24));
  const amanPleased = smooth(clamp((frame - 0) / 15));
  const amanNotice = smooth(clamp((frame - 50) / 22));
  const leoWalk = smooth(clamp((frame - 8) / 48));
  const leo = walk(standing, leoWalk * 1.25, 0.36, 0.22);
  const leoX = lerp(-0.9, -0.3, leoWalk);
  const leoZ = lerp(0.62, 0.35, leoWalk);
  const rohitPose = mixPose(
    rohitSeated({
      torsoX: rad(20),
      torsoZ: rad(2),
      headX: rad(15),
      headZ: rad(-6),
      shoulderLx: -0.88,
      shoulderRx: -0.78,
      shoulderLz: -0.22,
      shoulderRz: 0.25,
      elbowLx: -1.3,
      elbowRx: -1.18,
      wristLx: 0.15,
      wristRx: -0.1,
      gripL: 0.75,
      gripR: 0.8,
      hipLz: rad(-6),
      hipRz: rad(5),
    }),
    rohitSeated({
      torsoX: rad(9),
      torsoZ: rad(-1),
      headX: rad(4),
      headY: rad(-10),
      headZ: rad(-2),
      shoulderLx: -0.52,
      shoulderRx: -0.45,
      elbowLx: -0.9,
      elbowRx: -0.85,
      gripL: 0.15,
      gripR: 0.1,
    }),
    lacingPause,
  );
  const amanPose = mixPose(
    {
      ...standing,
      torsoX: -0.02,
      torsoY: rad(8),
      headX: rad(2),
      headY: rad(-28),
      shoulderRx: -0.98,
      shoulderRz: 0.3,
      elbowRx: -0.42,
      wristRx: 0.06,
      gripR: 0.8,
    },
    {
      ...standing,
      torsoY: rad(3),
      headY: rad(-10),
      shoulderRx: -0.18,
      elbowRx: -0.3,
      shoulderLz: -0.1,
      headZ: rad(2),
    },
    amanNotice * 0.6,
  );
  return {
    camera: mixCam(
      cam([0.5, 1.62, 2.75], [-0.08, 1.32, -0.5], 54),
      cam([0.42, 1.61, 2.7], [-0.1, 1.32, -0.5], 53),
      smooth(clamp(frame / 89)),
    ),
    actors: {
      leo: actor(
        'leo',
        [leoX, 0, leoZ],
        rad(34) - leoWalk * 0.14,
        leo,
        buildFace(
          'leo',
          {
            ...gaze(0.65, -0.75 + smooth(clamp((frame - 28) / 28)) * 0.42),
            browLY: -0.06,
            mouthOpen: 0.05,
            mouthTension: 0.22,
          },
          0,
          frame,
        ),
        frame > 10,
      ),
      aman: actor(
        'aman',
        [0.55, 0, -0.06],
        rad(9),
        breathe(amanPose, frame, 2),
        buildFace(
          'aman',
          {
            ...gaze(-0.55, -0.1),
            mouthSmile: lerp(0.55, -0.1, amanNotice),
            browLY: lerp(0.16, 0.34, amanNotice),
            browRY: lerp(0.2, 0.37, amanNotice),
            mouthOpen: lerp(0.12, 0.24, amanNotice),
            mouthShift: 0.12 + amanPleased * 0.04,
          },
          7,
          frame,
        ),
      ),
      rohit: actor(
        'rohit',
        ROHIT_SEAT,
        rad(5),
        breathe(rohitPose, frame, 4),
        buildFace(
          'rohit',
          {
            ...gaze(foot > 0.7 ? 0.1 : -0.2, -0.55 + foot * 0.25),
            browLY: lerp(-0.3, 0.1, foot),
            mouthOpen: lerp(0.08, 0.12, foot),
            mouthSmile: lerp(0.05, 0.2, foot),
          },
          13,
          frame,
        ),
      ),
    },
    focus: 'Hands + shoes lower foreground · Aman’s face above · door line clears for Leo',
  };
}

function shot02(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const insert = frame < 128;
  const read = clamp((frame - 92) / 28);
  const point = smooth(clamp((frame - 132) / 20));
  const chest = smooth(clamp((frame - 158) / 16));
  const rohitLookUp = smooth(clamp((frame - 146) / 18));
  const pocket = smooth(clamp((frame - 122) / 22));
  const leoArm = mixPose(
    { ...standing, shoulderRx: -0.12, elbowRx: -0.12 },
    {
      ...standing,
      shoulderRx: -0.78,
      shoulderRz: 0.26,
      elbowRx: -0.16,
      wristRx: 0.6,
      gripR: 0.1,
      torsoX: rad(5),
      headX: rad(9),
      headY: rad(-16),
    },
    point,
  );
  const leoPose = mixPose(
    leoArm,
    {
      ...standing,
      shoulderRx: 0.1,
      shoulderRz: 0.3,
      elbowRx: -1.8,
      wristRx: -0.2,
      gripR: 0.6,
      torsoX: rad(-1),
      headY: rad(-18),
    },
    chest,
  );
  const amanPocket = {
    ...standing,
    shoulderRx: 0.12,
    elbowRx: -0.52,
    shoulderRz: 0.08,
    torsoY: rad(-10),
    headY: rad(22),
  } as CharacterPose;
  const amanCurrent = mixPose(
    {
      ...standing,
      torsoY: rad(-24),
      headY: rad(8),
      shoulderRx: -0.2,
      elbowRx: -0.4,
    },
    amanPocket,
    pocket,
  );
  const camera = insert
    ? cam([-0.28, 0.98, -0.28], [-1.16, 0.3, -1.36], 40)
    : mixCam(
        cam([0.33, 1.56, 2.55], [0.06, 1.13, -0.5], 46),
        cam([0.36, 1.55, 2.5], [0.08, 1.13, -0.5], 45),
        smooth(clamp((frame - 128) / 66)),
      );
  return {
    camera,
    actors: {
      leo: actor(
        'leo',
        insert ? [-1.0, 0, 0.62] : [-0.4, 0, 0.22],
        insert ? rad(35) : rad(-8),
        insert
          ? {
              ...standing,
              torsoX: rad(12),
              headX: rad(22),
              headY: rad(-30),
              shoulderRx: -0.3,
              elbowRx: -0.45,
            }
          : breathe(leoPose, frame, 1),
        buildFace(
          'leo',
          {
            ...gaze(read < 0.6 ? -0.1 : chest > 0.4 ? -0.75 : -0.2, read < 0.6 ? -0.8 : 0.22),
            browLY: insert ? -0.08 : lerp(-0.04, 0.1, chest),
            mouthOpen: 0.06,
            mouthTension: 0.22,
          },
          2,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [0.55, 0, -0.08],
        rad(-12),
        breathe(amanCurrent, frame, 6),
        buildFace(
          'aman',
          {
            ...gaze(-0.25, -0.15),
            mouthSmile: lerp(0.42, 0.08, chest),
            browLY: lerp(0.14, 0.28, point),
            browRY: lerp(0.18, 0.22, point),
            mouthOpen: lerp(0.1, 0.2, point),
          },
          9,
          frame,
        ),
      ),
      rohit: actor(
        'rohit',
        ROHIT_SEAT,
        rad(6),
        breathe(
          rohitSeated({
            torsoX: rad(22 - rohitLookUp * 18),
            headX: rad(16 - rohitLookUp * 22),
            headY: rad(-11),
            shoulderLx: -0.84,
            shoulderRx: -0.74,
            shoulderLz: -0.2,
            shoulderRz: 0.26,
            elbowLx: -1.24,
            elbowRx: -1.16,
            wristLx: 0.2,
            wristRx: -0.14,
            gripL: 0.7,
            gripR: 0.72,
          }),
          frame,
          8,
        ),
        buildFace(
          'rohit',
          {
            ...gaze(0.35, 0.2 - (1 - rohitLookUp) * 0.5),
            browLY: lerp(-0.25, 0.25, rohitLookUp),
            browRY: lerp(-0.2, 0.22, rohitLookUp),
            mouthOpen: lerp(0.08, 0.16, rohitLookUp),
            mouthSmile: 0.12,
          },
          17,
          frame,
        ),
      ),
    },
    focus: insert ? 'Shoe-box sticker: red sneaker pictogram + ₹15,000' : 'Leo points to shoes, taps chest · Rohit looks up · Aman pockets',
  };
}

function shot03(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const raise = smooth(clamp((frame - 196) / 15));
  const press = smooth(clamp((frame - 224) / 20));
  const openPalm = smooth(clamp((frame - 250) / 19));
  const setDown = smooth(clamp((frame - 272) / 18));
  const amanPose = mixPose(
    {
      ...standing,
      torsoY: rad(10),
      headY: rad(-25),
      ...phoneHoldPose(raise * 0.82),
    },
    {
      ...standing,
      torsoY: rad(2),
      headX: rad(-6),
      headY: rad(-8),
      shoulderRx: lerp(-0.72, -0.28, setDown),
      shoulderRz: lerp(0.42, 0.2, setDown),
      elbowRx: lerp(-1.22, -0.58, openPalm * (1 - setDown)),
      shoulderLx: lerp(-0.2, -0.52, openPalm),
      shoulderLz: lerp(-0.1, -0.5, openPalm),
      elbowLx: lerp(-0.2, -0.6, openPalm),
      gripR: 0.9 - setDown * 0.8,
      gripL: 0,
    },
    Math.max(openPalm * 0.55, setDown),
  );
  return {
    camera: mixCam(
      cam([0.3, 1.66, 1.86], [0.56, 1.54, -0.06], 40),
      cam([0.33, 1.66, 1.8], [0.58, 1.53, -0.08], 39),
      smooth(clamp((frame - 195) / 104)),
    ),
    actors: {
      aman: actor(
        'aman',
        [0.62, 0, -0.06],
        rad(-10),
        breathe(amanPose, frame, 2),
        buildFace(
          'aman',
          {
            ...gaze(-0.4, 0.05),
            browLY: 0.28 - openPalm * 0.1,
            browRY: 0.34 - openPalm * 0.1,
            browLR: 0.06,
            browRR: -0.1,
            mouthOpen: lerp(0.13, 0.24, press),
            mouthSmile: lerp(0.5, 0.32, openPalm),
            mouthShift: 0.13,
            mouthTension: 0.02,
          },
          6,
          frame,
        ),
      ),
      leo: actor(
        'leo',
        [-0.12, 0, 0.68],
        rad(58),
        breathe(
          {
            ...standing,
            shoulderLx: -0.15,
            elbowLx: -1.15,
            wristLx: 0.12,
            gripL: 0.7,
          },
          frame,
          9,
        ),
        buildFace(
          'leo',
          {
            ...gaze(0.8, -0.15),
            browLY: -0.04,
            mouthOpen: 0.03,
            mouthTension: 0.28,
            squint: 0.22,
          },
          1,
          frame,
        ),
      ),
      rohit: actor(
        'rohit',
        ROHIT_SEAT,
        rad(6),
        rohitSeated({ torsoX: rad(4), headY: rad(-20), shoulderLx: -0.2, elbowLx: -0.4, shoulderRx: -0.15, elbowRx: -0.3 }),
        buildFace('rohit', { ...gaze(0.2, 0.1), mouthSmile: 0.28 }, 16, frame),
      ),
    },
    focus: raise > 0.7 ? 'PHONE INSERT · Wi-Fi glyph + ₹300 held steady' : 'Aman points from phone to Leo, then open-palm toward sold shoes',
  };
}

function shot04(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const toe = smooth(clamp((frame - 312) / 22)) * (1 - smooth(clamp((frame - 342) / 18)));
  const tongue = smooth(clamp((frame - 346) / 16)) * (1 - smooth(clamp((frame - 362) / 9)));
  const admire = smooth(clamp((frame - 350) / 18));
  const nod = Math.sin(clamp((frame - 366) / 20) * Math.PI) * 0.18;
  const leoHand = smooth(clamp((frame - 352) / 14)) * (1 - smooth(clamp((frame - 376) / 14)));
  return {
    camera: mixCam(
      cam([0.48, 1.4, 2.26], [0.16, 1.08, -0.72], 48),
      cam([0.42, 1.42, 2.2], [0.15, 1.08, -0.72], 47),
      smooth(clamp((frame - 300) / 89)),
    ),
    actors: {
      rohit: actor(
        'rohit',
        ROHIT_SEAT,
        rad(8),
        breathe(
          rohitSeated({
            torsoX: rad(20 - admire * 14),
            headX: rad(18 - admire * 10),
            headZ: rad(tongue * 5 + nod),
            headY: rad(-11 + admire * 12),
            shoulderLx: -0.7,
            shoulderRx: -0.6,
            elbowLx: -1.16,
            elbowRx: -1.0,
            ankleLx: rad(-toe * 26),
            ankleRx: rad(toe * 3),
            gripL: 0.35 + tongue * 0.4,
            gripR: 0.3,
          }),
          frame,
          3,
        ),
        buildFace(
          'rohit',
          {
            ...gaze(-0.2, -toe > 0 ? -0.35 : 0),
            browLY: 0.1 + admire * 0.15,
            browRY: 0.08 + admire * 0.13,
            mouthSmile: lerp(0.15, 0.55, admire),
            mouthOpen: 0.1 + admire * 0.08,
            chin: 0,
          } as FacePose,
          11,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [0.7, 0, -0.2],
        rad(-2),
        breathe(
          {
            ...standing,
            shoulderRx: 0.06,
            elbowRx: -0.28,
            shoulderLx: 0.12,
            elbowLx: -0.32,
            headY: rad(12),
            torsoY: rad(-2),
          },
          frame,
          4,
        ),
        buildFace('aman', { ...gaze(-0.1, 0.05), mouthSmile: 0.42, browLY: 0.2, browRY: 0.23 }, 4, frame),
      ),
      leo: actor(
        'leo',
        [-0.5, 0, 0.3],
        rad(24),
        breathe(
          {
            ...standing,
            shoulderRx: -0.92,
            shoulderRz: 0.54,
            elbowRx: -0.46,
            wristRx: 0.2,
            gripR: 0.05,
            torsoX: rad(-1.5),
            headX: rad(5),
            headY: rad(-20),
          },
          frame,
          7,
        ),
        buildFace(
          'leo',
          {
            ...gaze(0.55, -0.35),
            browLY: 0.08,
            browRY: -0.08,
            mouthOpen: 0.08,
            mouthTension: 0.3,
          },
          3,
          frame,
        ),
        leoHand > 0.02,
      ),
    },
    focus: toe > 0.3 ? 'Sole stays planted · toe lift + reset' : 'Rohit resets tongue, admires the high-top, nods to Aman',
  };
}

function shot05(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const eyesLead = smooth(clamp((frame - 433) / 13));
  const head = smooth(clamp((frame - 439) / 16));
  const brow = smooth(clamp((frame - 421) / 8)) * (1 - smooth(clamp((frame - 445) / 20)));
  const turn = smooth(clamp((frame - 456) / 22));
  const bag = smooth(clamp((frame - 451) / 18));
  const camera = mixCam(
    cam([0.3, 1.66, 2.03], [-0.3, 1.5, 0.2], 40),
    cam([0.55, 1.55, 2.12], [-0.02, 1.4, 0.02], 44),
    turn,
  );
  return {
    camera,
    actors: {
      leo: actor(
        'leo',
        [-0.27, 0, 0.24],
        rad(26 + turn * 30),
        breathe(
          {
            ...standing,
            torsoX: rad(-2),
            torsoY: rad(-turn * 11),
            headX: rad(-4 - head * 2),
            headY: rad(-eyesLead * 18 + turn * 30),
            headZ: rad(-head * 3),
            shoulderRx: bag * -0.65,
            elbowRx: bag * -0.8,
            shoulderLx: bag * -0.8,
            elbowLx: bag * -1.05,
            gripL: bag * 0.45,
            gripR: bag * 0.45,
          },
          frame,
          2,
        ),
        buildFace(
          'leo',
          {
            ...gaze(lerp(0.8, -0.6, eyesLead), lerp(-0.8, -0.2, eyesLead)),
            browLY: lerp(-0.05, 0.52, brow),
            browRY: -0.04 + brow * 0.04,
            browLR: -0.12,
            mouthOpen: 0.04,
            mouthTension: 0.2,
          },
          7,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [0.84, 0, -0.22],
        rad(-31),
        breathe(standing, frame, 4),
        buildFace('aman', { ...gaze(-0.3, -0.05), mouthSmile: 0.3 }, 12, frame),
      ),
      rohit: actor(
        'rohit',
        ROHIT_SEAT,
        rad(5),
        rohitSeated({
          headX: rad(5),
          headY: rad(-7),
          shoulderLx: -0.52,
          shoulderRx: -0.48,
          elbowLx: -0.9,
          elbowRx: -0.86,
        }),
        buildFace('rohit', { ...gaze(0.3, 0.1), mouthSmile: 0.32 }, 18, frame),
      ),
    },
    focus: eyesLead < 1 ? 'Eye move leads head · thinking beat' : 'One eyebrow lift · hips turn toward tablet · bag is set down',
  };
}

function shot06(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const approach = smooth(clamp((frame - 484) / 66));
  const reach = smooth(clamp((frame - 548) / 17));
  const grip = smooth(clamp((frame - 565) / 11));
  const lift = smooth(clamp((frame - 577) / 30));
  const x = lerp(0.06, 0.68, approach);
  const z = lerp(0.52, -0.02, approach);
  const walkPose = walk(standing, (frame - 484) / 36, 0.4, 0.25);
  const base = approach < 0.98 ? walkPose : standing;
  const tabletPose = {
    ...standing,
    torsoX: rad(5 + lift * 3),
    torsoY: rad(-5),
    headX: rad(8),
    headY: rad(-18),
    shoulderLx: lerp(-0.65, -0.94, lift),
    shoulderLz: -0.25,
    elbowLx: lerp(-0.5, -1.5, lift),
    wristLx: 0.2,
    gripL: grip,
    shoulderRx: lerp(-0.4, -0.6, lift),
    shoulderRz: 0.25,
    elbowRx: lerp(-0.3, -1.36, lift),
    gripR: grip * 0.7,
  } as CharacterPose;
  const body = reach > 0.05 ? mixPose(base, tabletPose, reach) : base;
  return {
    camera: mixCam(
      cam([0.42, 1.62, 2.62], [0.82, 1.12, -0.18], 54),
      cam([0.5, 1.6, 2.52], [0.86, 1.1, -0.18], 53),
      smooth(clamp((frame - 480) / 135)),
    ),
    actors: {
      leo: actor(
        'leo',
        [x, 0, z],
        rad(84) + lift * rad(-10),
        breathe(body, frame, 1, 0.7),
        buildFace(
          'leo',
          {
            ...gaze(lerp(0.1, 0.75, reach), lerp(-0.15, -0.7, reach)),
            browLY: -0.02 + lift * 0.06,
            mouthOpen: 0.05,
            mouthTension: 0.18 + grip * 0.15,
            squint: 0.1,
          },
          4,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [-0.5, 0, -0.7],
        rad(-4),
        breathe(
          {
            ...standing,
            torsoX: rad(3),
            headY: rad(-22),
            headX: rad(4),
          },
          frame,
          3,
        ),
        buildFace(
          'aman',
          {
            ...gaze(0.85, 0.05),
            browLY: lerp(-0.02, 0.3, lift),
            browRY: lerp(0.02, 0.25, lift),
            mouthSmile: lerp(0.25, -0.1, lift),
            mouthOpen: lerp(0.08, 0.2, lift),
          },
          8,
          frame,
        ),
      ),
      rohit: actor(
        'rohit',
        ROHIT_SEAT,
        rad(5),
        rohitSeated({ headY: rad(8), headX: rad(-2), shoulderLx: -0.5, elbowLx: -0.8, shoulderRx: -0.45, elbowRx: -0.78 }),
        buildFace('rohit', { ...gaze(0.8, 0.05), mouthSmile: 0.2 }, 15, frame),
      ),
    },
    focus: reach < 0.4 ? 'Grounded steps · weight over planted foot' : 'Hand under lower edge, second at side · fingers close before lift',
  };
}

function shot07(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const type = smooth(clamp((frame - 627) / 21));
  const show = smooth(clamp((frame - 655) / 12));
  const lean = smooth(clamp((frame - 657) / 19));
  const grin = smooth(clamp((frame - 673) / 15));
  const panic = smooth(clamp((frame - 681) / 17));
  const camera = mixCam(
    cam([0.94, 1.66, 2.82], [-0.36, 1.26, -0.42], 52),
    cam([0.86, 1.64, 2.7], [-0.28, 1.24, -0.44], 50),
    smooth(clamp((frame - 615) / 104)),
  );
  const leoPose = {
    ...standing,
    ...armsCradle,
    torsoX: rad(-1),
    torsoY: rad(-2 - show * 3),
    headX: rad(-3),
    headY: rad(16 + type * 6 - show * 10),
    shoulderRx: lerp(-0.64, -0.92, type - show * 0.2),
    gripR: lerp(0.45, 0.9, type),
  } as CharacterPose;
  const amanPose = mixPose(
    {
      ...standing,
      torsoY: rad(-12),
      headY: rad(25),
      shoulderLx: -0.2,
      elbowLx: -0.35,
    },
    {
      ...standing,
      bodyY: 0.035,
      torsoY: rad(-20),
      torsoX: rad(-4),
      headX: rad(-4),
      headY: rad(18),
      shoulderLx: -0.82,
      shoulderLz: -0.35,
      elbowLx: -0.62,
      shoulderRx: -0.95,
      shoulderRz: 0.4,
      elbowRx: -0.45,
      gripR: 0.25,
    },
    panic,
  );
  return {
    camera,
    actors: {
      leo: actor(
        'leo',
        [-0.52, 0, -0.02],
        rad(28),
        breathe(leoPose, frame, 2),
        buildFace(
          'leo',
          {
            ...gaze(lerp(0.35, -0.35, show), lerp(-0.15, -0.55, type * 0.6)),
            browLY: 0.04,
            browRY: -0.05,
            browLR: -0.08,
            mouthOpen: 0.06,
            mouthTension: 0.12,
            mouthShift: 0.04,
          },
          1,
          frame,
        ),
      ),
      rohit: actor(
        'rohit',
        [0.08, 0, -0.86],
        rad(5 - lean * 18),
        breathe(
          rohitSeated({
            torsoX: rad(10 + lean * 19),
            headX: rad(6 - lean * 2),
            headY: rad(-13 + lean * 4),
            headZ: rad(lean * 4),
            shoulderLx: -0.62,
            elbowLx: -0.96,
            shoulderRx: -0.56,
            elbowRx: -0.9,
            ankleLx: rad(-2),
            kneeLx: rad(73),
          }),
          frame,
          4,
        ),
        buildFace(
          'rohit',
          {
            ...gaze(lerp(0.25, 0.72, lean), lerp(0.15, -0.5, lean)),
            browLY: lerp(0.1, 0.44, lean),
            browRY: lerp(0.08, 0.38, lean),
            mouthOpen: lerp(0.12, 0.3, grin),
            mouthSmile: lerp(0.18, 0.9, grin),
            mouthShift: grin * 0.1,
          },
          9,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [-1.12, 0, 0.02],
        rad(46),
        breathe(amanPose, frame, 7),
        buildFace(
          'aman',
          {
            ...gaze(0.2, -0.1),
            browLY: lerp(0.18, 0.68, panic),
            browRY: lerp(0.2, 0.72, panic),
            browLR: 0.08,
            browRR: -0.12,
            mouthOpen: lerp(0.12, 0.68, panic),
            mouthSmile: lerp(0.4, -0.25, panic),
            squint: panic * 0.15,
          },
          14,
          frame,
        ),
      ),
    },
    focus: show > 0.3 ? 'COVER FRAME · tablet + ₹2,000 foreground · Leo calm · Aman’s panic begins' : '2000 typed with right thumb · tablet → price → buyer',
  };
}

function shot08(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const wallet = smooth(clamp((frame - 730) / 14));
  const pan = smooth(clamp((frame - 760) / 34));
  const step = smooth(clamp((frame - 752) / 30));
  const reach = smooth(clamp((frame - 776) / 22));
  const phoneAway = smooth(clamp((frame - 758) / 12));
  const camera = mixCam(
    cam([0.3, 1.48, 1.42], [0.05, 1.24, -0.68], 42),
    cam([0.22, 1.6, 2.5], [0.32, 1.24, -0.36], 47),
    pan,
  );
  const amanPose = {
    ...standing,
    bodyY: 0.025,
    torsoX: rad(-4),
    torsoY: rad(-24),
    headX: rad(-7),
    headY: rad(12),
    shoulderLx: -0.55,
    shoulderRz: 0.3 + reach * 0.25,
    shoulderRx: lerp(-0.2, -1.12, reach),
    elbowRx: lerp(-0.4, -0.2, reach),
    wristRx: 0.1,
    gripL: 0.2,
    gripR: 0.08,
  } as CharacterPose;
  return {
    camera,
    actors: {
      rohit: actor(
        'rohit',
        [0.05, 0, -0.86],
        rad(2),
        breathe(
          rohitSeated({
            torsoX: rad(17),
            headX: rad(17),
            headY: rad(-15),
            shoulderLx: -1.0,
            shoulderRx: -0.96,
            elbowLx: -1.5,
            elbowRx: -1.42,
            wristLx: 0.2,
            wristRx: 0.18,
            gripL: 0.5 + wallet * 0.2,
            gripR: 0.5,
          }),
          frame,
          3,
        ),
        buildFace(
          'rohit',
          {
            ...gaze(lerp(-0.1, 0.22, wallet), -0.32),
            browLY: 0.24,
            browRY: 0.22,
            mouthOpen: 0.16,
            mouthSmile: 0.55,
          },
          5,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [lerp(0.98, 0.52, step), 0, -0.05],
        rad(-26),
        breathe(amanPose, frame, 9),
        buildFace(
          'aman',
          {
            ...gaze(-0.4, 0.05),
            browLY: 0.7,
            browRY: 0.74,
            browLR: 0.08,
            browRR: -0.1,
            mouthOpen: 0.56,
            mouthSmile: -0.1,
            mouthTension: 0.3,
          },
          10,
          frame,
        ),
      ),
      leo: actor(
        'leo',
        [0.18, 0, 0.28],
        rad(18),
        breathe(
          {
            ...standing,
            ...armsCradle,
            torsoX: rad(1),
            headX: rad(-2),
            headY: rad(28 - pan * 16),
            shoulderRx: lerp(-0.92, -0.66, phoneAway),
            elbowRx: lerp(-1.45, -1.22, phoneAway),
            gripR: 0.42,
            gripL: 0.65,
          },
          frame,
          5,
        ),
        buildFace(
          'leo',
          {
            ...gaze(0.25, 0.02),
            browLY: 0.06,
            browRY: 0.02,
            mouthOpen: 0.05,
            mouthTension: 0.14,
          },
          2,
          frame,
        ),
      ),
    },
    focus: pan < 0.5 ? 'Rohit opens wallet · extra cash stays put' : 'Aman steps into aisle · shoulders rise · hand shoots forward',
  };
}

function shot09(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const protect = smooth(clamp((frame - 831) / 17));
  const mirror = smooth(clamp((frame - 868) / 22));
  const collapse = smooth(clamp((frame - 890) / 25));
  const phoneLook = smooth(clamp((frame - 856) / 14));
  const camera = mixCam(
    cam([0.5, 1.66, 2.5], [0.3, 1.3, -0.32], 50),
    cam([0.44, 1.64, 2.4], [0.26, 1.29, -0.3], 49),
    smooth(clamp((frame - 810) / 120)),
  );
  const leoPose = {
    ...standing,
    ...armsCradle,
    torsoX: rad(-1),
    torsoY: rad(-10 - protect * 9),
    headX: rad(-2),
    headY: rad(-13 + mirror * 20),
    shoulderRx: lerp(-0.66, -0.88, mirror),
    shoulderRz: lerp(0.42, 0.58, mirror),
    elbowRx: lerp(-1.22, -0.58, mirror),
    wristRx: -0.45 * mirror,
    gripR: lerp(0.45, 0.05, mirror),
    gripL: 0.75,
  } as CharacterPose;
  const amanPose = {
    ...standing,
    torsoX: rad(-3),
    torsoY: rad(22),
    headX: rad(2),
    headY: rad(-22 - phoneLook * 22 + collapse * 14),
    shoulderRx: lerp(-1.05, -0.5, collapse),
    shoulderRz: 0.35,
    elbowRx: lerp(-0.38, -0.9, collapse),
    wristRx: 0.16,
    shoulderLx: lerp(-0.4, -0.1, collapse),
    elbowLx: lerp(-0.65, -0.2, collapse),
    gripR: lerp(0.1, 0.0, collapse),
    bodyY: -0.02 * collapse,
  } as CharacterPose;
  return {
    camera,
    actors: {
      leo: actor(
        'leo',
        [0.0, 0, 0.1],
        rad(25),
        breathe(leoPose, frame, 4),
        buildFace(
          'leo',
          {
            ...gaze(mirror > 0.3 ? 0.65 : 0.2, -0.05),
            browLY: lerp(0.04, 0.28, mirror),
            browRY: -0.02,
            browLR: lerp(-0.06, 0.12, mirror),
            mouthOpen: 0.07,
            mouthSmile: lerp(0, 0.1, mirror),
            mouthTension: 0.12,
          },
          7,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [0.78, 0, -0.12],
        rad(-28),
        breathe(amanPose, frame, 8),
        buildFace(
          'aman',
          {
            ...gaze(lerp(0.85, 0.2, phoneLook), lerp(-0.15, -0.65, phoneLook)),
            browLY: lerp(0.62, 0.12, collapse),
            browRY: lerp(0.66, 0.16, collapse),
            browLR: 0.04,
            browRR: -0.05,
            mouthOpen: lerp(0.52, 0.11, collapse),
            mouthSmile: lerp(-0.15, 0.02, collapse),
            mouthTension: 0.2,
          },
          13,
          frame,
        ),
      ),
      rohit: actor(
        'rohit',
        [0.05, 0, -0.9],
        rad(2),
        rohitSeated({ torsoX: rad(2), headY: rad(-22), shoulderLx: -0.24, elbowLx: -0.4, shoulderRx: -0.2, elbowRx: -0.36 }),
        buildFace('rohit', { ...gaze(0.1, 0), mouthSmile: 0.12 }, 17, frame),
      ),
    },
    focus: mirror > 0.2 ? 'Phone → tablet → shoes · Aman reads the reversal' : 'Aman reaches · Leo shifts tablet to chest before contact',
  };
}

function shot10(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const stop = smooth(clamp((frame - 934) / 13));
  const retrieve = smooth(clamp((frame - 951) / 18));
  const handoff = smooth(clamp((frame - 978) / 22));
  const release = smooth(clamp((frame - 1008) / 12));
  const check = smooth(clamp((frame - 1017) / 12));
  const point = smooth(clamp((frame - 1031) / 15));
  const insert = frame >= 984 && frame <= 1014;
  const camera = insert
    ? cam([0.92, 1.52, 1.46], [0.34, 1.16, -0.52], 40)
    : mixCam(
        cam([0.9, 1.58, 2.16], [0.34, 1.26, -0.56], 48),
        cam([0.96, 1.56, 2.08], [0.36, 1.25, -0.56], 47),
        smooth(clamp((frame - 930) / 120)),
      );
  const amanPose = {
    ...standing,
    torsoY: rad(-34),
    torsoX: rad(2),
    headX: rad(3),
    headY: rad(26),
    shoulderLx: lerp(-0.25, -0.88, retrieve) + point * 0.2,
    shoulderLz: lerp(-0.1, -0.24, retrieve),
    elbowLx: lerp(-0.24, -0.34, retrieve),
    wristLx: -0.2,
    gripL: lerp(0.1, release > 0.4 ? 0.0 : 0.8, release),
    shoulderRx: 0.06 + point * -0.55,
    shoulderRz: 0.1 + point * 0.35,
    elbowRx: -0.15,
    headZ: rad(-point * 4),
  } as CharacterPose;
  const rohitPose = {
    ...rohitSeated({
      torsoX: rad(5),
      headX: rad(8),
      headY: rad(-12),
      shoulderLx: -0.85,
      shoulderLz: -0.25,
      elbowLx: -1.05,
      wristLx: 0.3,
      gripL: check > 0.3 ? 0.9 : 0.15,
      shoulderRx: -0.4,
      elbowRx: -0.7,
    }),
    headZ: rad(-point * 3),
  };
  return {
    camera,
    actors: {
      aman: actor(
        'aman',
        [0.6, 0, -0.22],
        rad(-16),
        breathe(amanPose, frame, 2),
        buildFace(
          'aman',
          {
            ...gaze(0.55, -0.3),
            browLY: lerp(0.2, 0.05, handoff),
            browRY: lerp(0.24, 0.08, handoff),
            mouthOpen: lerp(0.12, 0.08, stop),
            mouthSmile: lerp(0.08, -0.08, handoff),
            mouthShift: -0.1,
            mouthTension: 0.24,
          },
          5,
          frame,
        ),
      ),
      rohit: actor(
        'rohit',
        [0.08, 0, -0.86],
        rad(6),
        breathe(rohitPose, frame, 6),
        buildFace(
          'rohit',
          {
            ...gaze(lerp(0.6, -0.2, check), lerp(-0.45, 0.05, check)),
            browLY: lerp(0.15, -0.18, check),
            browRY: lerp(0.12, -0.12, check),
            mouthOpen: lerp(0.14, 0.08, check),
            mouthSmile: lerp(0.35, -0.15, check),
            mouthTension: 0.1,
          },
          11,
          frame,
        ),
      ),
      leo: actor(
        'leo',
        [-0.75, 0, -0.1],
        rad(34),
        breathe(
          {
            ...standing,
            ...armsCradle,
            headY: rad(-9),
            headX: rad(5),
          },
          frame,
          8,
        ),
        buildFace('leo', { ...gaze(0.55, 0.0), browLY: 0.02, mouthOpen: 0.05 }, 3, frame),
      ),
    },
    focus: handoff > 0.3 && check < 0.8 ? 'Same two ₹500 notes · Aman releases only after Rohit’s fingers close' : 'Flat-palm stop · refund → wallet · point to shoes, then door',
  };
}

function shot11(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const stand = smooth(clamp((frame - 1176) / 18));
  const exit = smooth(clamp((frame - 1188) / 12));
  const shake = Math.sin(clamp((frame - 1182) / 18) * Math.PI * 3) * 0.24;
  const camA = mixCam(
    cam([0.46, 1.42, 1.94], [0.04, 1.06, -0.8], 48),
    cam([0.38, 1.38, 1.86], [0.0, 1.03, -0.8], 47),
    smooth(clamp((frame - 1050) / 96)),
  );
  const camB = mixCam(
    cam([0.0, 1.38, 1.18], [-1.2, 0.72, -1.3], 54),
    cam([-0.08, 1.35, 1.1], [-1.25, 0.7, -1.32], 53),
    smooth(clamp((frame - 1150) / 50)),
  );
  const standPose = mixPose(
    rohitSeated({
      torsoX: rad(16),
      headX: rad(15),
      shoulderLx: -0.9,
      shoulderRx: -0.9,
      shoulderLz: -0.2,
      shoulderRz: 0.2,
      elbowLx: -1.38,
      elbowRx: -1.3,
      ankleLx: rad(-14),
    }),
    {
      ...standing,
      bodyY: -0.03,
      headX: rad(12),
      headY: rad(-9),
      torsoX: rad(8),
      shoulderLx: -0.15,
      shoulderRx: -0.12,
      elbowLx: -0.4,
      elbowRx: -0.4,
    },
    stand,
  );
  const exitPose = {
    ...standPose,
    headZ: rad(shake),
    headY: rad(-18),
    torsoY: rad(-8),
    bodyY: (standPose.bodyY ?? 0) + 0.01 * stand,
  } as CharacterPose;
  return {
    camera: frame < 1150 ? camA : camB,
    actors: {
      rohit: actor(
        'rohit',
        [lerp(0.05, -0.2, exit), 0, lerp(-0.86, -0.55, exit)],
        rad(8 + exit * 20),
        breathe(exitPose, frame, 1, 0.8),
        buildFace(
          'rohit',
          {
            ...gaze(exit > 0.2 ? 0.4 : -0.1, -0.2),
            browLY: lerp(-0.2, 0.26, stand),
            browRY: lerp(-0.16, 0.2, stand),
            mouthOpen: lerp(0.1, 0.16, stand),
            mouthSmile: lerp(0.1, -0.22, exit),
            mouthTension: 0.2,
          },
          6,
          frame,
        ),
      ),
      leo: actor(
        'leo',
        [-0.55, 0, 0.0],
        rad(30),
        breathe(
          {
            ...standing,
            ...armsCradle,
            torsoX: rad(1),
            headX: rad(4),
            headY: rad(-18),
          } as CharacterPose,
          frame,
          3,
        ),
        buildFace('leo', { ...gaze(0.5, -0.35), mouthOpen: 0.05 }, 9, frame),
      ),
      aman: actor(
        'aman',
        [lerp(0.68, 0.9, smooth(clamp((frame - 1130) / 40))), 0, 0.1],
        rad(-33),
        breathe(
          {
            ...standing,
            bodyY: -0.005,
            torsoX: rad(3),
            torsoY: rad(-10),
            headY: rad(22),
            headX: rad(8),
            shoulderLx: -0.2,
            elbowLx: -0.3,
          },
          frame,
          11,
        ),
        buildFace('aman', { ...gaze(0.6, -0.3), mouthSmile: 0.06, browLY: 0.08, browRY: 0.12 }, 2, frame),
      ),
    },
    focus: frame < 1150 ? 'One hand supports heel · other lifts tongue · foot clears opening' : 'Both red high-tops together at Leo’s cubby · Rohit exits in socks',
  };
}

function shot12(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const lower = smooth(clamp((frame - 1205) / 24));
  const release = smooth(clamp((frame - 1233) / 10));
  const amanHand = smooth(clamp((frame - 1240) / 8));
  const crouch = smooth(clamp((frame - 1252) / 15));
  const lift = smooth(clamp((frame - 1258) / 14));
  const caseIt = smooth(clamp((frame - 1273) / 14));
  const camA = mixCam(
    cam([0.45, 1.58, 2.22], [1.0, 1.22, -0.28], 46),
    cam([0.5, 1.52, 2.12], [0.98, 1.08, -0.28], 45),
    smooth(clamp((frame - 1200) / 48)),
  );
  const camB = mixCam(
    cam([-0.02, 1.24, -0.3], [-1.5, 0.8, -1.55], 52),
    cam([-0.09, 1.21, -0.36], [-1.54, 0.78, -1.57], 51),
    smooth(clamp((frame - 1249) / 41)),
  );
  const leoBase = {
    ...standing,
    ...armsCradle,
    torsoX: rad(2),
    headX: rad(5),
    headY: rad(-18),
  } as CharacterPose;
  const leoPut = {
    ...standing,
    ...armsCradle,
    shoulderLx: -0.95,
    elbowLx: -1.1,
    shoulderRx: -0.7,
    elbowRx: -0.85,
    torsoX: rad(7),
    headX: rad(22),
    headY: rad(-25),
    gripL: 0.55 - release * 0.5,
    gripR: 0.25 - release * 0.25,
  } as CharacterPose;
  const leoCase = {
    ...standing,
    rootY: -0.22 * crouch,
    torsoX: rad(13 + crouch * 12),
    headX: rad(15),
    headY: rad(30),
    hipLx: rad(-35 * crouch),
    hipRx: rad(-30 * crouch),
    kneeLx: rad(48 * crouch),
    kneeRx: rad(42 * crouch),
    shoulderLx: -0.72,
    shoulderRx: -0.8,
    elbowLx: -1.05,
    elbowRx: -1.15,
    gripL: lift * 0.9,
    gripR: lift * 0.9,
  } as CharacterPose;
  return {
    camera: frame < 1249 ? camA : camB,
    actors: {
      leo: actor(
        'leo',
        frame < 1249 ? [0.72, 0, 0.06] : [-0.45, 0, -1.14],
        frame < 1249 ? rad(78) : rad(-102),
        breathe(frame < 1249 ? mixPose(leoBase, leoPut, lower) : mixPose(leoCase, leoCase, caseIt), frame, 1),
        buildFace(
          'leo',
          {
            ...gaze(frame < 1249 ? 0.65 : 0.1, frame < 1249 ? -0.55 : -0.45),
            browLY: 0.02,
            mouthOpen: 0.05,
            mouthTension: 0.16,
          },
          3,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [1.48, 0, -0.84],
        rad(6),
        breathe(
          {
            ...standing,
            torsoX: rad(7),
            torsoY: rad(-10),
            headX: rad(12),
            headY: rad(12),
            shoulderRx: -0.92,
            shoulderRz: 0.32,
            elbowRx: -0.6 + amanHand * 0.38,
            wristRx: 0.12,
            gripR: amanHand,
            bodyY: -0.015,
          },
          frame,
          6,
        ),
        buildFace(
          'aman',
          {
            ...gaze(0.6, -0.35),
            browLY: 0.12,
            browRY: 0.16,
            mouthOpen: amanHand * 0.24,
            mouthSmile: -0.06,
            mouthTension: 0.22,
          },
          8,
          frame,
        ),
      ),
      rohit: actor('rohit', [1.2, 0, 1.4], rad(-100), standing, buildFace('rohit', {}, 14, frame), false),
    },
    focus: frame < 1249 ? 'Tablet meets mat → fingers release only after contact → Aman’s hand covers it' : 'Returned sneakers gathered by heel collars · placed into Leo’s cubby',
  };
}

function shot13(frame: number): { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string } {
  const place = smooth(clamp((frame - 1304) / 22));
  const widen = smooth(clamp((frame - 1342) / 22));
  const nod = Math.sin(clamp((frame - 1380) / 18) * Math.PI) * 0.12;
  const look = smooth(clamp((frame - 1358) / 18));
  const camera = mixCam(
    cam([0.98, 1.48, 1.04], [1.33, 0.94, 0.02], 38),
    cam([0.32, 1.58, 1.94], [1.24, 1.06, -0.24], 45),
    widen,
  );
  return {
    camera,
    actors: {
      leo: actor(
        'leo',
        [1.04, 0, 0.34],
        rad(64),
        breathe(
          {
            ...standing,
            torsoX: rad(2),
            headX: rad(5 + nod * 80),
            headY: rad(19),
            shoulderRx: -0.38,
            elbowRx: -1.0,
            wristRx: 0.25,
            gripR: 0.2,
            shoulderLx: 0.04,
            elbowLx: -0.16,
          },
          frame,
          1,
        ),
        buildFace(
          'leo',
          {
            ...gaze(0.75, -0.55 + widen * 0.4),
            browLY: 0.08,
            browRY: -0.01,
            mouthOpen: 0.05,
            mouthSmile: widen * 0.18,
            mouthTension: 0.06,
          },
          2,
          frame,
        ),
      ),
      aman: actor(
        'aman',
        [1.5, 0, -0.66],
        rad(2),
        breathe(
          {
            ...standing,
            bodyY: -0.02,
            torsoX: rad(5),
            torsoY: rad(18),
            headX: rad(15),
            headY: rad(-14 - look * 8),
            shoulderRx: -0.72,
            shoulderRz: 0.32,
            elbowRx: -0.55,
            wristRx: 0.12,
            shoulderLx: 0.04,
            elbowLx: -0.25,
          },
          frame,
          4,
        ),
        buildFace(
          'aman',
          {
            ...gaze(0.15, -0.6),
            browLY: lerp(0.14, -0.1, look),
            browRY: lerp(0.18, -0.06, look),
            browLR: 0.03,
            browRR: -0.02,
            mouthOpen: 0.08,
            mouthSmile: lerp(0.0, 0.16, look),
            mouthTension: 0.2,
          },
          7,
          frame,
        ),
      ),
      rohit: actor('rohit', [1.2, 0, 1.4], rad(-100), standing, buildFace('rohit', {}, 11, frame), false),
    },
    focus: place < 0.85 ? 'INSERT · ₹200 + ₹100 beside Aman’s phone · Wi-Fi + ₹300 together' : 'Exact debt settled · shoes secure · tablet safe · 0.7s final hold',
  };
}

export function evaluateFrame(frameRaw: number): FrameDirection {
  const frame = Math.max(0, Math.min(1409, Math.round(frameRaw)));
  const shot = frameToShot(frame);
  const departments: Record<number, (f: number) => { camera: CameraFrame; actors: Record<CastId, ActorFrame>; focus: string }> = {
    1: shot01,
    2: shot02,
    3: shot03,
    4: shot04,
    5: shot05,
    6: shot06,
    7: shot07,
    8: shot08,
    9: shot09,
    10: shot10,
    11: shot11,
    12: shot12,
    13: shot13,
  };
  const result = departments[shot.index](frame);
  return { frame, shot, camera: result.camera, actors: result.actors, focus: result.focus };
}

/* ------------------------------------------------------------------ */
/* PROP & SET-STATE EVALUATION                                         */
/* ------------------------------------------------------------------ */

function setVisible(obj: THREE.Object3D, visible: boolean) {
  obj.visible = visible;
}

function handWorld(rig: { handL: THREE.Group; handR: THREE.Group }, side: 'L' | 'R') {
  const hand = side === 'L' ? rig.handL : rig.handR;
  hand.updateWorldMatrix(true, false);
  const p = new THREE.Vector3();
  hand.getWorldPosition(p);
  return p;
}

function midpoint(a: THREE.Vector3, b: THREE.Vector3, t: number) {
  return a.clone().lerp(b, t);
}

export type RigMap = Record<CastId, import('./character').CharacterRig>;

/**
 * Applies prop ownership and world transforms after the characters have been
 * posed. There is no hidden animation history: every prop state is derived
 * from the frame number and the current world transforms.
 */
export function applyPropState(
  frameRaw: number,
  direction: FrameDirection,
  rigs: RigMap,
  props: PropSet,
  room: Room,
) {
  const frame = Math.max(0, Math.min(1409, Math.round(frameRaw)));
  const cameraPos = new THREE.Vector3(...direction.camera.position);
  const leo = rigs.leo;
  const aman = rigs.aman;
  const rohit = rigs.rohit;
  [leo.root, aman.root, rohit.root].forEach((r) => r.updateMatrixWorld(true));

  // mat always stays on the desk (it is already modeled flat in XZ)
  props.mat.position.copy(MAT_HOME);
  props.mat.rotation.set(0, 0, 0);

  // ---------------- tablet ----------------
  // The tablet's world transform is derived from the posed hands, never from
  // hidden history. In the carry interval it is defined by the two palms, so
  // it reads as supported; on the desk it is locked to the same protective mat.
  setVisible(props.tablet.group, true);
  const held = frame >= 577 && frame < 1233;
  const liftT = window01(frame, 577, 607);
  const placeT = window01(frame, 1205, 1233);
  const matQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const lh = handWorld(leo, 'L');
  const rh = handWorld(leo, 'R');
  const cradle = lh.clone().lerp(rh, 0.5);
  const span = rh.clone().sub(lh);
  if (span.length() < 0.08) span.set(0.3, 0, 0.02);
  span.normalize();
  const towardCam = cameraPos.clone().sub(cradle).normalize();
  const yAxis = new THREE.Vector3().crossVectors(towardCam, span).normalize();
  if (yAxis.length() < 0.1) yAxis.set(0, 1, 0);
  const zAxis = new THREE.Vector3().crossVectors(span, yAxis).normalize();
  const basis = new THREE.Matrix4().makeBasis(span, yAxis, zAxis);
  const cradleQuat = new THREE.Quaternion().setFromRotationMatrix(basis);

  if (!held) {
    props.tablet.group.position.copy(TABLET_HOME);
    props.tablet.group.quaternion.copy(matQuat);
  } else if (frame < 615) {
    props.tablet.group.position.copy(TABLET_HOME).lerp(cradle.clone().add(new THREE.Vector3(0, 0.02, 0.02)), liftT);
    props.tablet.group.quaternion.copy(matQuat).slerp(cradleQuat, liftT);
  } else if (frame < 1205) {
    // Show the glowing face to the coverage camera; derive position from the
    // grip so the hands keep contact with the lower corners.
    const display = cradle.clone().add(new THREE.Vector3(0, 0.08, 0.09));
    props.tablet.group.position.copy(display);
    props.tablet.group.lookAt(cameraPos);
    props.tablet.group.rotateX(-0.18);
    props.tablet.group.rotateZ(-0.05);
  } else {
    // lower to the mat: surface contact precedes the release of the fingers
    props.tablet.group.position.copy(cradle.clone().add(new THREE.Vector3(0, 0.015, 0.02))).lerp(TABLET_HOME, placeT);
    props.tablet.group.quaternion.copy(cradleQuat).slerp(matQuat, placeT);
    if (frame >= 1233) {
      props.tablet.group.position.copy(TABLET_HOME);
      props.tablet.group.quaternion.copy(matQuat);
    }
  }

  // ---------------- Aman's phone ----------------
  const amanPhoneUp = frame >= 195 && frame < 283;
  setVisible(props.amanPhone.group, frame >= 195);
  if (amanPhoneUp) {
    const hr = handWorld(aman, 'R');
    const settle = window01(frame, 280, 293);
    if (settle <= 0) {
      props.amanPhone.group.position.copy(hr).add(new THREE.Vector3(0, 0.072, 0.055));
      props.amanPhone.group.quaternion.copy(aman.handR.getWorldQuaternion(new THREE.Quaternion()));
      props.amanPhone.group.rotateZ(tabletTiltFor(frame));
      props.amanPhone.group.rotateX(-0.18);
      props.amanPhone.group.scale.setScalar(1.15);
    } else {
      props.amanPhone.group.position.copy(hr).lerp(AMAN_PHONE_HOME, settle);
      props.amanPhone.group.rotation.set(lerp(-0.3, -1.2, settle), 0.08, 0.03);
      props.amanPhone.group.scale.setScalar(1);
    }
  } else {
    props.amanPhone.group.position.copy(AMAN_PHONE_HOME);
    props.amanPhone.group.rotation.set(-1.2, 0.06, 0.02);
    props.amanPhone.group.scale.setScalar(1);
  }

  // ---------------- Leo's phone ----------------
  const leoPhoneOn = frame >= 626 && frame < 770;
  setVisible(props.leoPhone.group, leoPhoneOn);
  if (leoPhoneOn) {
    const hp = handWorld(leo, 'R');
    const show = window01(frame, 652, 668);
    const hold = hp.clone().add(new THREE.Vector3(0.0, 0.045, 0.085));
    const tPos = props.tablet.group.position;
    const toCam = cameraPos.clone().sub(tPos).normalize();
    const screenRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), toCam).normalize();
    const present = tPos.clone().add(screenRight.multiplyScalar(0.335)).add(new THREE.Vector3(0, 0.075, 0.06));
    props.leoPhone.group.position.copy(hold).lerp(present, show);
    props.leoPhone.group.lookAt(cameraPos);
    props.leoPhone.group.rotateZ(0.02);
    props.leoPhone.group.rotateY(-0.1);
    props.leoPhone.group.scale.setScalar(1.12);
  }

  // ---------------- notes: original ₹1,000, then the refund ----------------
  const inAmanHand = frame < 54;
  const refundHeld = frame >= 964 && frame < 1022;
  const refundWithRohit = frame >= 1005 && frame < 1040;
  const finalCash = frame >= 1302;
  const n500Scale = 1.05;
  const handNoteA = handWorld(aman, 'R').add(new THREE.Vector3(-0.042, 0.01, 0.085));
  const handNoteB = handWorld(aman, 'R').add(new THREE.Vector3(0.044, 0.017, 0.075));
  const rohitHand = handWorld(rohit, 'L').add(new THREE.Vector3(-0.02, 0.02, 0.09));
  const refundA = handWorld(aman, 'L').add(new THREE.Vector3(-0.04, 0.035, 0.09));
  const refundB = handWorld(aman, 'L').add(new THREE.Vector3(0.04, 0.04, 0.08));
  const handoffT = window01(frame, 989, 1008);

  setVisible(props.notes.n500a, inAmanHand || refundHeld);
  setVisible(props.notes.n500b, inAmanHand || refundHeld);
  if (inAmanHand) {
    props.notes.n500a.position.copy(handNoteA);
    props.notes.n500b.position.copy(handNoteB);
    [props.notes.n500a, props.notes.n500b].forEach((n, i) => {
      n.rotation.set(-1.1, 0.1, i ? 0.15 : -0.04);
      n.scale.setScalar(n500Scale);
    });
  } else if (refundHeld) {
    const fromA = refundA;
    const fromB = refundB;
    const targetA = rohitHand;
    const targetB = rohitHand.clone().add(new THREE.Vector3(0.045, -0.012, 0.01));
    props.notes.n500a.position.copy(fromA.lerp(targetA, handoffT));
    props.notes.n500b.position.copy(fromB.lerp(targetB, handoffT));
    [props.notes.n500a, props.notes.n500b].forEach((n, i) => {
      n.rotation.set(-1.15, 0.08, i ? 0.1 : -0.1);
      n.scale.setScalar(n500Scale);
    });
  }
  if (refundWithRohit && !(frame >= 1022)) {
    // brief overlap for finger-close release; once Rohit has it, Aman lets go
    setVisible(props.notes.n500a, true);
    setVisible(props.notes.n500b, true);
  }

  // final ₹200 + ₹100, beside Aman's phone
  setVisible(props.notes.n200, finalCash);
  setVisible(props.notes.n100, finalCash);
  const cashLift = window01(frame, 1302, 1329);
  const finalBase = new THREE.Vector3(AMAN_PHONE_HOME.x - 0.13, AMAN_PHONE_HOME.y + 0.004, AMAN_PHONE_HOME.z + 0.135);
  const walletHand = handWorld(leo, 'R');
  if (finalCash) {
    props.notes.n200.position.copy(walletHand.lerp(finalBase.clone().add(new THREE.Vector3(-0.075, 0, 0)), cashLift));
    props.notes.n100.position.copy(walletHand.lerp(finalBase.clone().add(new THREE.Vector3(0.075, 0.008, 0.014)), cashLift));
    [props.notes.n200, props.notes.n100].forEach((n, i) => {
      n.position.y += finalCash ? (1 - cashLift) * 0.08 : 0;
      n.rotation.set(-Math.PI / 2, 0.05, i ? -0.08 : 0.06);
      n.scale.setScalar(1.06);
    });
  }

  // ---------------- wallets ----------------
  const rohitWalletOpen = frame >= 730 && frame < 802;
  setVisible(props.rohitWallet, rohitWalletOpen);
  if (rohitWalletOpen) {
    const handsCenter = midpoint(handWorld(rohit, 'L'), handWorld(rohit, 'R'), 0.5).add(new THREE.Vector3(0, 0.04, 0.05));
    props.rohitWallet.position.copy(handsCenter);
    props.rohitWallet.lookAt(cameraPos);
    props.rohitWallet.rotateZ(0.06);
    props.rohitWallet.scale.setScalar(1.2);
  }

  const leoWalletOn = frame >= 1298 && frame < 1355;
  setVisible(props.leoWallet, leoWalletOn);
  if (leoWalletOn) {
    const hr = handWorld(leo, 'R');
    props.leoWallet.position.copy(hr).add(new THREE.Vector3(0, 0.05, 0.04));
    props.leoWallet.lookAt(cameraPos);
    props.leoWallet.rotateZ(-0.04);
    props.leoWallet.scale.setScalar(1.2);
  }

  // ---------------- sneakers ----------------
  const leftWornUntil = 1092;
  const rightWornUntil = 1138;
  const leftHandoff = window01(frame, 1092, 1114);
  const rightHandoff = window01(frame, 1138, 1159);
  const gather = window01(frame, 1252, 1273);
  const shoeboxA = SHOE_FLOOR_SPOT_A;
  const shoeboxB = SHOE_FLOOR_SPOT_B;
  const cubbyA = SHOE_CUBBY_SPOT.clone().add(new THREE.Vector3(0.0, 0.0, 0.09));
  const cubbyB = SHOE_CUBBY_SPOT.clone().add(new THREE.Vector3(0.17, 0.0, -0.08));

  const setShoe = (
    shoe: THREE.Group,
    worn: boolean,
    ankle: THREE.Group,
    mode: 'worn' | 'carried' | 'floor' | 'cubby',
    target: THREE.Vector3,
    carriedHand: THREE.Group,
    t = 1,
  ) => {
    if (worn) {
      ankle.updateWorldMatrix(true, false);
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      ankle.getWorldPosition(p);
      ankle.getWorldQuaternion(q);
      shoe.position.copy(p).add(new THREE.Vector3(0, -0.105, 0.025));
      shoe.quaternion.copy(q);
      return;
    }
    const handP = new THREE.Vector3();
    carriedHand.updateWorldMatrix(true, false);
    carriedHand.getWorldPosition(handP);
    const carry = handP.clone().add(new THREE.Vector3(0, -0.02, 0.055));
    if (mode === 'carried') {
      shoe.position.copy(carry);
      shoe.rotation.set(-1.1, 0.2, 0.1);
    } else if (mode === 'floor') {
      if (frame >= 1092) {
        shoe.position.copy(carry).lerp(target, t);
        shoe.rotation.set(lerp(-1.1, 0, t), 0.28, lerp(0.1, 0, t));
      } else {
        shoe.position.copy(target);
        shoe.rotation.set(0, 0.3, 0);
      }
    } else if (mode === 'cubby') {
      if (gather > 0 && gather < 1) {
        shoe.position.copy(target).lerp(carry, gather);
        shoe.rotation.set(lerp(0, -1.1, gather), lerp(0.28, 0.1, gather), 0);
      } else if (gather >= 1) {
        shoe.position.copy(carry).lerp(target, window01(frame, 1273, 1287));
        shoe.rotation.set(lerp(-1.1, 0, window01(frame, 1273, 1287)), 0.2, 0);
      } else {
        shoe.position.copy(target);
        shoe.rotation.set(0, 0.3, 0);
      }
    }
  };

  const leftMode: 'worn' | 'carried' | 'floor' | 'cubby' =
    frame < leftWornUntil ? 'worn' : frame < 1150 ? 'floor' : 'floor';
  const rightMode: 'worn' | 'carried' | 'floor' | 'cubby' =
    frame < rightWornUntil ? 'worn' : 'floor';

  setShoe(
    props.sneakers.left.group,
    frame < leftWornUntil,
    rohit.ankleL,
    leftMode,
    shoeboxA,
    rohit.handL,
    leftHandoff,
  );
  setShoe(
    props.sneakers.right.group,
    frame < rightWornUntil,
    rohit.ankleR,
    frame < 1190 ? rightMode : 'floor',
    shoeboxB,
    rohit.handR,
    rightHandoff,
  );
  if (frame >= 1092 && frame < 1150) {
    props.sneakers.left.group.position.x = lerp(handWorld(rohit, 'L').x, shoeboxA.x, leftHandoff);
    props.sneakers.left.group.position.z = lerp(handWorld(rohit, 'L').z + 0.06, shoeboxA.z, leftHandoff);
  }
  if (frame >= 1138 && frame < 1190) {
    props.sneakers.right.group.position.x = lerp(handWorld(rohit, 'R').x, shoeboxB.x, rightHandoff);
    props.sneakers.right.group.position.z = lerp(handWorld(rohit, 'R').z + 0.06, shoeboxB.z, rightHandoff);
  }

  // Shot 12: collect from the cubby-side mat and case them on the shelf
  if (frame >= leftWornUntil) {
    if (frame < 1249) {
      props.sneakers.left.group.position.copy(shoeboxA);
      props.sneakers.left.group.rotation.set(0, 0.3, 0);
      props.sneakers.right.group.position.copy(shoeboxB);
      props.sneakers.right.group.rotation.set(0, 0.24, 0);
    } else {
      const lh = handWorld(leo, 'L').add(new THREE.Vector3(0, 0.02, 0.04));
      const rh = handWorld(leo, 'R').add(new THREE.Vector3(0, 0.02, 0.04));
      const tc = window01(frame, 1273, 1286);
      props.sneakers.left.group.position.copy(shoeboxA).lerp(lh, gather).lerp(cubbyA, tc * gather);
      props.sneakers.right.group.position.copy(shoeboxB).lerp(rh, gather).lerp(cubbyB, tc * gather);
      props.sneakers.left.group.rotation.set(lerp(0, -1.1, gather) * (1 - tc), 0.3 - tc * 0.25, 0);
      props.sneakers.right.group.rotation.set(lerp(0, -1.1, gather) * (1 - tc), 0.24 - tc * 0.2, 0);
      if (frame >= 1286) {
        props.sneakers.left.group.position.copy(cubbyA);
        props.sneakers.right.group.position.copy(cubbyB);
        props.sneakers.left.group.rotation.set(0, 0.1, 0);
        props.sneakers.right.group.rotation.set(0, 0.14, 0);
      }
    }
  }

  // ---------------- set props & cubby state ----------------
  props.shoeBox.position.copy(room.shoeBoxHome);
  props.shoeBox.rotation.set(0, 0.92, 0);
  props.shoeBox.visible = true;

  props.backpack.visible = frame >= 390;
  if (frame >= 390) {
    props.backpack.position.set(-1.15, 0.79, -0.63);
    props.backpack.rotation.set(0, 0.5, 0);
  }

  // bottle on the desk
  props.bottle.position.set(1.52, 0.79, -0.5);
  props.bottle.rotation.set(0, 0, 0);

  // Aman pushes his chair toward the desk before the refund, clearing the aisle.
  const chairTuck = window01(frame, 930, 958);
  room.amanChair.position.set(1.13 + chairTuck * 0.45, 0, chairTuck * -0.56);
  room.amanChair.rotation.y = -Math.PI / 2 + 0.16 + chairTuck * 0.4;

  // soft door movement only in the opening
  if (frame <= 54) {
    room.door.rotation.y = 0.84 + window01(frame, 4, 24) * 0.24;
  } else {
    room.door.rotation.y = 0.84;
  }

  // cubby door: close on the final shoe placement
  if (room.cubbyDoor) {
    const close = window01(frame, 1280, 1295);
    room.cubbyDoor.rotation.y = -0.95 * close;
    room.cubbyDoor.position.x = -0.24 + close * 0.24;
  }
}

function tabletTiltFor(frame: number) {
  return Math.sin(frame * 0.02) * 0.02 - 0.08;
}

/** UI-facing continuity summary (also used in the export overlay). */
export function continuityAt(frame: number): {
  shoeSale: string;
  refund: string;
  wifi: string;
  counter: string;
  tablet: string;
  sneakers: string;
} {
  return {
    shoeSale:
      frame < 54
        ? '₹1,000 changing hands'
        : frame < 930
          ? 'In Aman’s pocket'
          : frame < 1005
            ? 'Refund in transit'
            : 'Returned to Rohit',
    refund:
      frame < 930
        ? 'Not started'
        : frame < 1022
          ? 'Two ₹500 notes handed back'
          : frame < 1200
            ? 'Rohit checks · same notes'
            : 'Closed',
    wifi: frame < 1290 ? '₹300 outstanding' : frame < 1329 ? 'Notes placed' : '₹300 exact · settled',
    counter:
      frame < 615 ? 'Not offered' : frame < 810 ? '₹2,000 offered' : frame < 1050 ? 'Declined by circumstance' : 'Never completed',
    tablet:
      frame < 577
        ? 'On protective mat'
        : frame < 1200
          ? 'Cradled by Leo'
          : frame < 1233
            ? 'Being lowered'
            : 'On the same mat · Aman’s hand',
    sneakers:
      frame < 1092
        ? 'Worn by Rohit'
        : frame < 1160
          ? 'Being removed'
          : frame < 1249
            ? 'Together near cubby'
            : frame < 1286
              ? 'Returned by Leo'
              : 'Secure in Leo’s cubby',
  };
}
