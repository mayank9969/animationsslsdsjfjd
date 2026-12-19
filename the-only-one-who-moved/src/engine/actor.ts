import * as THREE from "three";
import { Character, newPose, type Pose } from "./character";
import { clamp, sampleKeys, smooth, type Key } from "./math";

export interface WalkSeg {
  t0: number;
  t1: number;
  to: [number, number];
  back?: boolean;
  stride?: number;
}

export interface Channels {
  yaw?: Key[]; // [t, yaw]
  sit?: Key[]; // [t, sit]
  drop?: Key[]; // [t, hipsDrop]
  lean?: Key[]; // [t, pitch, yaw, roll]
  sway?: Key[]; // [t, v]
  breath?: Key[]; // [t, amp]
  look?: Key[]; // [t, x,y,z]
  eye?: Key[]; // [t, x,y,z]
  tilt?: Key[]; // [t, roll]
  armL?: Key[]; // see ak()
  armR?: Key[];
  face?: Key[]; // see fk()
  foot?: Key[]; // [t, left, right]
}

export interface ActorSpec extends Channels {
  start: [number, number];
  ground?: (x: number, z: number) => number;
  walks?: WalkSeg[];
  /** channels sampled with the *real* clock even when the world is frozen */
  secret?: Channels;
  blinkSeed?: number;
  /** arm targets are expressed in character-local metres (x=left, y=up, z=forward) */
  rel?: boolean;
}

/** arm key: [t, w, x, y, z, swing, abd, roll, finger, sleeveUp] */
export const ak = (t: number, w = 0, p: [number, number, number] = [0, 0, 0], swing = 0, abd = 0.08, roll = 0, finger = 0, sleeveUp = 0): Key => [
  t, w, p[0], p[1], p[2], swing, abd, roll, finger, sleeveUp,
];
/** face key: [t, smile, mouth, brow, worry, eyeOpen, blush, mustache] */
export const fk = (t: number, smile = 0.15, mouth = 0, brow = 0, worry = 0, eyeOpen = 1, blush = 0, mustache = 0): Key => [
  t, smile, mouth, brow, worry, eyeOpen, blush, mustache,
];

/** Fill target positions on w=0 keys from neighbours so interpolation never sweeps through the origin. */
function fillArm(keys: Key[] | undefined): Key[] | undefined {
  if (!keys) return keys;
  const out = keys.map((k) => k.slice());
  for (let i = 0; i < out.length; i++) {
    if (out[i][1] > 0.001) continue;
    let src = -1;
    for (let j = i + 1; j < out.length; j++) if (out[j][1] > 0.001) { src = j; break; }
    if (src < 0) for (let j = i - 1; j >= 0; j--) if (out[j][1] > 0.001) { src = j; break; }
    if (src >= 0) { out[i][2] = out[src][2]; out[i][3] = out[src][3]; out[i][4] = out[src][4]; }
  }
  return out;
}

// trapezoid-eased progress with distance s(u) in 0..1 and speed factor
function trap(u: number) {
  u = clamp(u);
  const r = 0.2;
  const vmax = 1 / (1 - r);
  let s: number, v: number;
  if (u < r) {
    s = (vmax * u * u) / (2 * r);
    v = (vmax * u) / r;
  } else if (u > 1 - r) {
    const w = 1 - u;
    s = 1 - (vmax * w * w) / (2 * r);
    v = (vmax * w) / r;
  } else {
    s = (vmax * r) / 2 + vmax * (u - r);
    v = vmax;
  }
  return { s, v };
}

const tmp: number[] = [];
const Y_AXIS = new THREE.Vector3(0, 1, 0);

export class Actor {
  char: Character;
  spec: ActorSpec;
  pose: Pose = newPose();
  eyeTmp = new THREE.Vector3();
  lookTmp = new THREE.Vector3();
  armKeys: [Key[] | undefined, Key[] | undefined];
  secArm: [Key[] | undefined, Key[] | undefined];
  /** speaker id for lip sync */
  id: string;
  constructor(id: string, char: Character, spec: ActorSpec) {
    this.id = id;
    this.char = char;
    this.spec = spec;
    this.armKeys = [fillArm(spec.armL), fillArm(spec.armR)];
    this.secArm = [fillArm(spec.secret?.armL), fillArm(spec.secret?.armR)];
  }

  /** Where the character is at body-clock time t (no pose side effects). */
  place(t: number) {
    const sp = this.spec;
    let x = sp.start[0],
      z = sp.start[1];
    let dist = 0;
    let speed = 0;
    let back = false;
    let stride = 1.25;
    if (sp.walks) {
      for (const w of sp.walks) {
        const dx = w.to[0] - x,
          dz = w.to[1] - z;
        const len = Math.hypot(dx, dz);
        if (t >= w.t1) {
          dist += len;
          x = w.to[0];
          z = w.to[1];
        } else if (t > w.t0) {
          const { s, v } = trap((t - w.t0) / (w.t1 - w.t0));
          dist += len * s;
          speed = (len * v) / (w.t1 - w.t0);
          x += dx * s;
          z += dz * s;
          back = !!w.back;
          stride = w.stride ?? stride;
          break;
        } else break;
      }
    }
    return { x, z, dist, speed, back, stride };
  }

  sample(tb: number, tr: number): Pose {
    const sp = this.spec;
    const sec = sp.secret ?? {};
    const p = this.pose;
    const T = (c: keyof Channels) => (sec[c] ? tr : tb);
    const K = (c: keyof Channels) => sec[c] ?? sp[c];

    const pl = this.place(tb);
    const g = sp.ground ? sp.ground(pl.x, pl.z) : 0;
    p.pos.set(pl.x, g, pl.z);
    p.yaw = sp.yaw ? sampleKeys(sp.yaw, tb, tmp)[0] : 0;
    p.clockBody = tb;
    p.stride = pl.stride;
    p.gait = pl.dist / pl.stride;
    p.walkAmt = smooth(pl.speed / 0.4);
    p.walkDir = pl.back ? -1 : 1;
    p.sit = sp.sit ? sampleKeys(sp.sit, tb, tmp)[0] : 0;
    p.hipsDrop = sp.drop ? sampleKeys(sp.drop, tb, tmp)[0] : 0;
    if (sp.lean) {
      const a = sampleKeys(sp.lean, tb, tmp);
      p.lean.set(a[0], a[1], a[2]);
    } else p.lean.set(0, 0, 0);
    p.sway = sp.sway ? sampleKeys(sp.sway, tb, tmp)[0] : 0;
    p.breath = sp.breath ? sampleKeys(sp.breath, tb, tmp)[0] : 1;
    const lk = K("look");
    if (lk) {
      const a = sampleKeys(lk, T("look"), tmp);
      p.look = this.lookTmp.set(a[0], a[1], a[2]);
    } else p.look = null;
    const ek = K("eye");
    if (ek) {
      const a = sampleKeys(ek, T("eye"), tmp);
      p.eye = this.eyeTmp.set(a[0], a[1], a[2]);
    } else p.eye = null;
    p.headTilt = sp.tilt ? sampleKeys(sp.tilt, tb, tmp)[0] : 0;
    for (let i = 0; i < 2; i++) {
      const keys = this.secArm[i] ?? this.armKeys[i];
      const tt = this.secArm[i] ? tr : tb;
      const a = p.arms[i];
      if (keys) {
        const v = sampleKeys(keys, tt, tmp);
        a.w = v[0];
        a.tgt.set(v[1], v[2], v[3]);
        a.swing = v[4];
        a.abd = v[5];
        a.roll = v[6];
        a.finger = v[7];
        a.sleeveUp = v[8];
        if (sp.rel) a.tgt.applyAxisAngle(Y_AXIS, p.yaw).add(p.pos);
      } else {
        a.w = 0;
        a.swing = 0;
        a.abd = 0.08;
        a.roll = 0;
        a.finger = 0;
        a.sleeveUp = 0;
      }
    }
    const fkk = K("face");
    const f = p.face;
    if (fkk) {
      const v = sampleKeys(fkk, T("face"), tmp);
      f.smile = v[0];
      f.mouth = v[1];
      f.brow = v[2];
      f.worry = v[3];
      f.eyeOpen = v[4];
      f.blush = v[5];
      f.mustache = v[6];
    }
    f.talk = 0;
    if (sp.foot) {
      const v = sampleKeys(sp.foot, tb, tmp);
      p.footL = v[0];
      p.footR = v[1];
    } else {
      p.footL = 0;
      p.footR = 0;
    }
    return p;
  }

  apply(cam?: THREE.Camera) {
    this.char.setPose(this.pose, cam);
  }
}
