import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { watchDial } from "../world/textures";
import { clamp, lerp, smooth } from "./math";

export type HairStyle = "leo" | "bunty" | "bob" | "pony" | "curly" | "buzz" | "bun" | "long" | "afro" | "cap" | "kidleo" | "kidbunty";

export interface CharLook {
  name: string;
  skin: string;
  hoodie: string;
  trousers: string;
  shoes?: string;
  hair: HairStyle;
  hairColor: string;
  scale?: number;
  headScale?: number;
  watch?: "silver" | "dark" | null;
  sleeveLen?: number;
  shadow?: boolean;
  glasses?: boolean;
  eye?: string;
  blinkSeed?: number;
  freckles?: boolean;
  lowDetail?: boolean;
}

export interface FaceState {
  smile: number; // -1..1
  mouth: number; // 0..1 open
  brow: number; // -1..1 raise
  worry: number; // -1..1 inner brow raised (+) / angry (-)
  eyeOpen: number; // 0..1
  mustache: number; // 0..1 marker stroke progress
  blush: number;
  talk: number; // lip-sync amplitude
}

export interface ArmPose {
  w: number; // 0 = free hang/swing, 1 = IK to world target
  tgt: THREE.Vector3;
  swing: number; // forward/back (rad)
  abd: number; // out (rad)
  roll: number; // forearm roll
  finger: number; // 0..1 curl
  sleeveUp: number;
}

export interface Pose {
  pos: THREE.Vector3;
  yaw: number;
  clockBody: number; // time used for breathing/blinking
  hipsDrop: number;
  sit: number;
  gait: number; // phase in cycles
  walkAmt: number;
  walkDir: number;
  stride: number; // world metres per cycle
  lean: THREE.Vector3; // torso pitch, yaw, roll
  sway: number; // lateral weight shift
  breath: number;
  look: THREE.Vector3 | null;
  eye: THREE.Vector3 | null;
  headTilt: number;
  arms: [ArmPose, ArmPose]; // [left(+x), right(-x)]
  footL: number; // extra heel lift
  footR: number;
  face: FaceState;
}

export const newArm = (): ArmPose => ({ w: 0, tgt: new THREE.Vector3(), swing: 0, abd: 0.08, roll: 0, finger: 0, sleeveUp: 0 });
export const newFace = (): FaceState => ({ smile: 0.15, mouth: 0, brow: 0, worry: 0, eyeOpen: 1, mustache: 0, blush: 0, talk: 0 });
export const newPose = (): Pose => ({
  pos: new THREE.Vector3(),
  yaw: 0,
  clockBody: 0,
  hipsDrop: 0,
  sit: 0,
  gait: 0,
  walkAmt: 0,
  walkDir: 1,
  stride: 1.2,
  lean: new THREE.Vector3(),
  sway: 0,
  breath: 1,
  look: null,
  eye: null,
  headTilt: 0,
  arms: [newArm(), newArm()],
  footL: 0,
  footR: 0,
  face: newFace(),
});

// ---------- rig proportions (model units; body group is scaled) ----------
const LEG_U = 0.4,
  LEG_L = 0.4,
  ANK = 0.09;
const ARM_U = 0.3,
  ARM_L = 0.3;
const TORSO_H = 0.62;
const SHOULDER = new THREE.Vector3(0.4, 0.52, 0);
const FACE_W = 0.37;
const FACE_Z = 0.2225;
const HEAD_Y = 0.25;
const STAND_Y = ANK + (LEG_U + LEG_L) * 0.985;

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rough = 0.8, metal = 0): THREE.MeshStandardMaterial {
  const k = `${color}|${rough}|${metal}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    matCache.set(k, m);
  }
  return m;
}
const geoCache = new Map<string, THREE.BufferGeometry>();
function rb(w: number, h: number, d: number, r = 0.05, seg = 3, dy = 0): THREE.BufferGeometry {
  const k = [w, h, d, r, seg, dy].join("|");
  let g = geoCache.get(k);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, seg, r);
    if (dy) g.translate(0, dy, 0);
    geoCache.set(k, g);
  }
  return g;
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}

const sh = (hex: string, f: number) => "#" + new THREE.Color(hex).multiplyScalar(f).getHexString();

const _v1 = new THREE.Vector3(),
  _v2 = new THREE.Vector3(),
  _v3 = new THREE.Vector3(),
  _v4 = new THREE.Vector3(),
  _q1 = new THREE.Quaternion(),
  _q2 = new THREE.Quaternion(),
  _m1 = new THREE.Matrix4();

/** Analytic two-bone IK. Limb extends along local -Y. */
function solveLimb(
  upper: THREE.Object3D,
  lower: THREE.Object3D,
  S: THREE.Vector3,
  Tin: THREE.Vector3,
  pole: THREE.Vector3,
  a: number,
  b: number,
) {
  const D = _v1.copy(Tin).sub(S);
  let d = D.length();
  const maxD = (a + b) * 0.998,
    minD = Math.abs(a - b) + 0.02;
  if (d > maxD) d = maxD;
  if (d < minD) d = minD;
  const Dn = D.normalize();
  const T = _v4.copy(S).addScaledVector(Dn, d);
  const x = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(a * a - x * x, 0));
  const perp = _v2.copy(pole).addScaledVector(Dn, -pole.dot(Dn));
  if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1).addScaledVector(Dn, -Dn.z);
  perp.normalize();
  const E = _v3.copy(S).addScaledVector(Dn, x).addScaledVector(perp, h);
  // upper basis
  const yU = new THREE.Vector3().copy(S).sub(E).normalize();
  const zU = new THREE.Vector3().copy(perp).addScaledVector(yU, -perp.dot(yU)).normalize();
  const xU = new THREE.Vector3().crossVectors(yU, zU);
  _m1.makeBasis(xU, yU, zU);
  const qU = _q1.setFromRotationMatrix(_m1).clone();
  upper.position.copy(S);
  upper.quaternion.copy(qU);
  const yL = new THREE.Vector3().copy(E).sub(T).normalize();
  const zL = new THREE.Vector3().copy(perp).addScaledVector(yL, -perp.dot(yL)).normalize();
  const xL = new THREE.Vector3().crossVectors(yL, zL);
  _m1.makeBasis(xL, yL, zL);
  const qL = _q2.setFromRotationMatrix(_m1);
  lower.quaternion.copy(qU).invert().multiply(qL);
}

interface ArmRig {
  side: number;
  sh: THREE.Group;
  elbow: THREE.Group;
  roll: THREE.Group;
  hand: THREE.Group;
  finger: THREE.Group;
  sleeve: THREE.Mesh;
  cuff: THREE.Mesh;
  sleeveLen: number;
  watch?: THREE.Group;
  fx?: THREE.Mesh;
  dial?: THREE.Mesh;
}
interface LegRig {
  side: number;
  hip: THREE.Group;
  knee: THREE.Group;
  foot: THREE.Group;
}

export class Character {
  look: CharLook;
  root = new THREE.Group();
  body = new THREE.Group();
  hips = new THREE.Group();
  torso = new THREE.Group();
  neck = new THREE.Group();
  head = new THREE.Group();
  arms: ArmRig[] = [];
  legs: LegRig[] = [];
  scale: number;
  pose = newPose();
  // face
  private faceCanvas: HTMLCanvasElement;
  private faceCtx: CanvasRenderingContext2D;
  private faceTex: THREE.CanvasTexture;
  private faceKey = "";
  private blinkOff: number;
  private blob: THREE.Mesh;
  watchPulse = 0;
  private torsoMesh!: THREE.Mesh;
  private lastGaitStep = -999;
  onStep?: (foot: number) => void;
  private rig: { footTarget: [THREE.Vector3, THREE.Vector3] } = { footTarget: [new THREE.Vector3(), new THREE.Vector3()] };

  constructor(look: CharLook) {
    this.look = look;
    this.scale = look.scale ?? 0.88;
    this.blinkOff = (look.blinkSeed ?? Math.random()) * 3;
    const skin = mat(look.skin, 0.62);
    const hood = mat(look.hoodie, 0.9);
    const hoodDark = mat(sh(look.hoodie, 0.78), 0.92);
    const trou = mat(look.trousers, 0.85);
    const shoeCol = look.shoes ?? "#f2f2f0";
    const low = !!look.lowDetail;
    const shadow = look.shadow !== false;

    this.root.name = look.name;
    this.root.add(this.body);
    this.body.scale.setScalar(this.scale);
    this.body.add(this.hips);

    // contact blob shadow
    const bc = document.createElement("canvas");
    bc.width = bc.height = 64;
    const bg = bc.getContext("2d")!;
    const gr = bg.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, "rgba(0,0,0,0.55)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    bg.fillStyle = gr;
    bg.fillRect(0, 0, 64, 64);
    this.blob = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.9),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.012;
    this.blob.renderOrder = 1;
    this.body.add(this.blob);

    // pelvis
    const pelvis = mesh(rb(0.58, 0.22, 0.31, 0.07), trou, shadow);
    pelvis.position.y = -0.03;
    this.hips.add(pelvis);
    this.hips.add(this.torso);

    // torso
    const tm = mesh(rb(0.6, TORSO_H, 0.32, 0.075), hood, shadow);
    tm.position.y = TORSO_H / 2;
    this.torsoMesh = tm;
    this.torso.add(tm);
    const hem = mesh(rb(0.62, 0.075, 0.335, 0.035), hoodDark, shadow);
    hem.position.y = 0.04;
    this.torso.add(hem);
    // kangaroo pocket + seams
    const pocket = mesh(rb(0.36, 0.15, 0.03, 0.012, 2), mat(sh(look.hoodie, 0.9), 0.95), false);
    pocket.position.set(0, 0.16, 0.165);
    this.torso.add(pocket);
    if (!low) {
      const seamM = mat(sh(look.hoodie, 0.62), 1);
      for (const x of [-0.19, 0.19]) {
        const s = mesh(rb(0.012, 0.14, 0.034, 0.005, 1), seamM, false);
        s.position.set(x, 0.16, 0.168);
        s.rotation.z = x > 0 ? 0.25 : -0.25;
        this.torso.add(s);
      }
      const shSeam = mesh(rb(0.6, 0.012, 0.325, 0.004, 1), mat(sh(look.hoodie, 0.7), 1), false);
      shSeam.position.y = TORSO_H - 0.1;
      this.torso.add(shSeam);
      // drawstrings
      for (const x of [-0.065, 0.065]) {
        const ds = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.17, 6), mat("#e9e4d6", 0.7), false);
        ds.position.set(x, 0.5, 0.168);
        this.torso.add(ds);
        const tip = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6), mat("#c9c3b4", 0.5, 0.3), false);
        tip.position.set(x, 0.405, 0.168);
        this.torso.add(tip);
      }
    }
    // hood bundle & collar
    const hoodBack = mesh(rb(0.4, 0.15, 0.2, 0.06), hoodDark, shadow);
    hoodBack.position.set(0, 0.63, -0.1);
    this.torso.add(hoodBack);
    const collar = mesh(rb(0.34, 0.09, 0.28, 0.04), hoodDark, shadow);
    collar.position.set(0, 0.625, 0.0);
    this.torso.add(collar);

    // neck + head
    this.neck.position.set(0, TORSO_H + 0.01, 0);
    this.torso.add(this.neck);
    this.neck.add(this.head);
    const hs = look.headScale ?? 1;
    this.head.scale.setScalar(hs);
    const headMesh = mesh(rb(0.46, 0.46, 0.44, 0.1, 4), skin, shadow);
    headMesh.position.y = HEAD_Y;
    this.head.add(headMesh);
    // ears
    for (const x of [-1, 1]) {
      const ear = mesh(rb(0.04, 0.1, 0.07, 0.015, 2), skin, false);
      ear.position.set(x * 0.235, HEAD_Y - 0.01, -0.01);
      this.head.add(ear);
    }
    // face plane
    this.faceCanvas = document.createElement("canvas");
    this.faceCanvas.width = this.faceCanvas.height = 256;
    this.faceCtx = this.faceCanvas.getContext("2d")!;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceTex.anisotropy = 8;
    const facePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(FACE_W, FACE_W),
      new THREE.MeshStandardMaterial({ map: this.faceTex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    );
    facePlane.position.set(0, HEAD_Y, FACE_Z);
    facePlane.receiveShadow = true;
    this.head.add(facePlane);
    this.buildHair(look);
    this.drawFace(newFace(), 0, 0);

    // arms
    const sleeveLen = look.sleeveLen ?? 0.8;
    for (const side of [1, -1]) {
      const shG = new THREE.Group();
      shG.position.set(side * SHOULDER.x, SHOULDER.y, 0);
      this.torso.add(shG);
      const cap = mesh(new THREE.SphereGeometry(0.108, 14, 10), hood, shadow);
      shG.add(cap);
      const up = mesh(rb(0.205, ARM_U + 0.02, 0.205, 0.06), hood, shadow);
      up.position.y = -ARM_U / 2 + 0.01;
      shG.add(up);
      const elbow = new THREE.Group();
      elbow.position.y = -ARM_U;
      shG.add(elbow);
      const eb = mesh(new THREE.SphereGeometry(0.1, 12, 8), hood, shadow);
      elbow.add(eb);
      const roll = new THREE.Group();
      elbow.add(roll);
      const skinFore = mesh(rb(0.15, ARM_L, 0.15, 0.04), skin, shadow);
      skinFore.position.y = -ARM_L / 2;
      roll.add(skinFore);
      const sleeveG = rb(0.205, ARM_L, 0.205, 0.05, 3, -ARM_L / 2);
      const sleeve = mesh(sleeveG, hood, shadow);
      sleeve.scale.y = sleeveLen;
      roll.add(sleeve);
      const cuff = mesh(rb(0.222, 0.045, 0.222, 0.02, 2), hoodDark, shadow);
      cuff.position.y = -ARM_L * sleeveLen + 0.02;
      roll.add(cuff);
      const hand = new THREE.Group();
      hand.position.y = -ARM_L;
      roll.add(hand);
      const palm = mesh(rb(0.15, 0.115, 0.13, 0.04), skin, shadow);
      palm.position.y = -0.04;
      hand.add(palm);
      const thumb = mesh(rb(0.045, 0.075, 0.05, 0.02, 2), skin, false);
      thumb.position.set(side * 0.085, -0.03, 0.025);
      hand.add(thumb);
      const finger = new THREE.Group();
      finger.position.set(0, -0.085, 0.05);
      hand.add(finger);
      const fm = mesh(rb(0.12, 0.075, 0.05, 0.02, 2), skin, false);
      fm.position.set(0, -0.035, 0.0);
      finger.add(fm);
      const arm: ArmRig = { side, sh: shG, elbow, roll, hand, finger, sleeve, cuff, sleeveLen };
      if (look.watch && side === 1) this.buildWatch(arm, look.watch);
      this.arms.push(arm);
    }

    // legs
    for (const side of [1, -1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.15, 0, 0);
      this.hips.add(hip);
      const up = mesh(rb(0.235, LEG_U + 0.02, 0.255, 0.06), trou, shadow);
      up.position.y = -LEG_U / 2 + 0.01;
      hip.add(up);
      const knee = new THREE.Group();
      knee.position.y = -LEG_U;
      hip.add(knee);
      const lowM = mesh(rb(0.22, LEG_L, 0.235, 0.055), trou, shadow);
      lowM.position.y = -LEG_L / 2;
      knee.add(lowM);
      const kneeS = mesh(new THREE.SphereGeometry(0.115, 10, 8), trou, shadow);
      knee.add(kneeS);
      const foot = new THREE.Group();
      foot.position.y = -LEG_L;
      knee.add(foot);
      const sole = mesh(rb(0.24, 0.06, 0.36, 0.028), mat("#fafafa", 0.55), shadow);
      sole.position.set(0, -0.06, 0.06);
      foot.add(sole);
      const upper = mesh(rb(0.215, 0.085, 0.3, 0.04), mat(shoeCol, 0.6), shadow);
      upper.position.set(0, -0.01, 0.045);
      foot.add(upper);
      const toe = mesh(rb(0.2, 0.06, 0.1, 0.03), mat(sh(shoeCol, 0.93), 0.55), false);
      toe.position.set(0, -0.025, 0.17);
      foot.add(toe);
      if (!low) {
        const lace = mesh(rb(0.12, 0.012, 0.1, 0.004, 1), mat("#d8d8d4", 0.8), false);
        lace.position.set(0, 0.034, 0.08);
        foot.add(lace);
      }
      this.legs.push({ side, hip, knee, foot });
    }
    this.hips.position.y = STAND_Y;
  }

  private buildWatch(arm: ArmRig, kind: "silver" | "dark") {
    const g = new THREE.Group();
    const dark = kind === "dark";
    const metal = dark ? mat("#202226", 0.35, 0.85) : mat("#c9ced4", 0.18, 1);
    const band = dark ? mat("#141517", 0.5, 0.2) : mat("#aeb4bb", 0.22, 1);
    g.position.set(0, dark ? -0.2 : -0.248, 0);
    const bandMesh = mesh(rb(0.172, 0.058, 0.172, 0.04, 3), band, false);
    g.add(bandMesh);
    const case_ = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 32), metal, false);
    case_.rotation.x = -Math.PI / 2;
    case_.position.z = -0.088;
    g.add(case_);
    const bezel = mesh(new THREE.TorusGeometry(0.056, 0.008, 10, 36), mat(dark ? "#3b3f46" : "#e7eaee", 0.15, 1), false);
    bezel.position.z = -0.104;
    g.add(bezel);
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 32),
      new THREE.MeshStandardMaterial({ map: watchDial(dark), roughness: 0.4, metalness: 0.2, emissive: new THREE.Color("#8fe9ff"), emissiveIntensity: 0, emissiveMap: null }),
    );
    dial.rotation.y = Math.PI;
    dial.position.z = -0.1045;
    g.add(dial);
    const glass = new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 32),
      new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, clearcoat: 1, envMapIntensity: 2.5 }),
    );
    glass.rotation.y = Math.PI;
    glass.position.z = -0.1065;
    g.add(glass);
    const crown = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.02, 10), metal, false);
    crown.rotation.z = Math.PI / 2;
    crown.position.set(0.062, 0, -0.088);
    g.add(crown);
    const fx = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1, 64),
      new THREE.MeshBasicMaterial({ color: "#a8ecff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide }),
    );
    fx.renderOrder = 20;
    fx.visible = false;
    g.add(fx);
    arm.roll.add(g);
    arm.watch = g;
    arm.fx = fx;
    arm.dial = dial;
  }

  private buildHair(look: CharLook) {
    const hm = new THREE.MeshPhysicalMaterial({ color: look.hairColor, roughness: 0.42, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.32, sheen: 0.6, sheenColor: new THREE.Color(look.hairColor).offsetHSL(0, 0, 0.18) });
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, r = 0.05) => {
      const m = mesh(rb(w, h, d, r, 3), hm, !look.lowDetail);
      m.position.set(x, HEAD_Y + y, z);
      m.rotation.set(rx, ry, rz);
      this.head.add(m);
      return m;
    };
    const addS = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
      const m = mesh(new THREE.SphereGeometry(r, 12, 10), hm, !look.lowDetail);
      m.position.set(x, HEAD_Y + y, z);
      m.scale.set(sx, sy, sz);
      this.head.add(m);
      return m;
    };
    const st = look.hair;
    const base = () => {
      add(0.5, 0.17, 0.49, 0, 0.19, -0.005, 0, 0, 0, 0.08); // top cap
      add(0.5, 0.36, 0.14, 0, 0.04, -0.19, 0, 0, 0, 0.06); // back
      add(0.055, 0.2, 0.3, 0.245, 0.1, -0.05, 0, 0, 0, 0.02);
      add(0.055, 0.2, 0.3, -0.245, 0.1, -0.05, 0, 0, 0, 0.02);
    };
    if (st === "leo" || st === "kidleo") {
      base();
      // swept fringe tufts (distinct silhouette)
      add(0.16, 0.085, 0.13, -0.15, 0.255, 0.17, -0.35, 0.1, 0.35, 0.04);
      add(0.17, 0.09, 0.13, 0.0, 0.27, 0.185, -0.45, 0, 0.12, 0.04);
      add(0.15, 0.085, 0.12, 0.15, 0.255, 0.18, -0.4, -0.15, -0.25, 0.04);
      add(0.12, 0.07, 0.1, 0.205, 0.2, 0.19, -0.2, -0.2, -0.6, 0.03);
      add(0.2, 0.11, 0.22, 0.02, 0.31, 0.05, -0.25, 0, 0.1, 0.05); // quiff
      add(0.1, 0.1, 0.1, -0.225, 0.15, 0.17, 0, 0, 0.2, 0.03);
    } else if (st === "bunty" || st === "kidbunty") {
      base();
      add(0.44, 0.06, 0.06, 0, 0.145, 0.215, 0, 0, 0, 0.02); // crisp fringe line
      add(0.2, 0.06, 0.1, -0.1, 0.235, 0.175, -0.3, 0, 0.08, 0.03);
      add(0.2, 0.06, 0.1, 0.1, 0.235, 0.18, -0.25, 0, -0.1, 0.03);
      add(0.3, 0.05, 0.3, 0, 0.285, -0.02, 0, 0, 0, 0.03);
    } else if (st === "buzz") {
      add(0.48, 0.1, 0.47, 0, 0.2, 0, 0, 0, 0, 0.05);
      add(0.48, 0.2, 0.06, 0, 0.12, -0.2, 0, 0, 0, 0.03);
    } else if (st === "bob") {
      base();
      add(0.5, 0.3, 0.1, 0, 0.0, -0.22, 0, 0, 0, 0.05);
      add(0.06, 0.34, 0.4, 0.255, 0.04, -0.02, 0, 0, 0, 0.03);
      add(0.06, 0.34, 0.4, -0.255, 0.04, -0.02, 0, 0, 0, 0.03);
      add(0.46, 0.09, 0.07, 0, 0.17, 0.215, -0.15, 0, 0, 0.03);
    } else if (st === "pony") {
      base();
      add(0.46, 0.09, 0.07, 0, 0.17, 0.215, -0.15, 0, 0, 0.03);
      const p = add(0.1, 0.34, 0.1, 0, 0.0, -0.3, 0.35, 0, 0, 0.045);
      p.position.y = HEAD_Y + 0.02;
      addS(0.07, 0, 0.22, -0.26);
    } else if (st === "curly") {
      base();
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        addS(0.09, Math.sin(a) * 0.2, 0.27 + Math.cos(i * 2) * 0.02, Math.cos(a) * 0.19 - 0.02, 1, 0.9, 1);
      }
      addS(0.12, 0, 0.32, 0.02);
    } else if (st === "bun") {
      base();
      add(0.44, 0.08, 0.07, 0, 0.17, 0.215, -0.1, 0, 0, 0.03);
      addS(0.12, 0, 0.36, -0.06);
    } else if (st === "long") {
      base();
      add(0.5, 0.5, 0.1, 0, -0.1, -0.23, 0, 0, 0, 0.05);
      add(0.06, 0.45, 0.2, 0.255, -0.06, -0.12, 0, 0, 0, 0.03);
      add(0.06, 0.45, 0.2, -0.255, -0.06, -0.12, 0, 0, 0, 0.03);
      add(0.46, 0.09, 0.07, 0, 0.17, 0.215, -0.15, 0, 0, 0.03);
    } else if (st === "afro") {
      addS(0.34, 0, 0.18, -0.03, 1, 0.9, 1);
    } else if (st === "cap") {
      add(0.5, 0.17, 0.49, 0, 0.2, 0, 0, 0, 0, 0.08);
      const capM = mat("#c0463a", 0.6);
      const brim = mesh(rb(0.4, 0.03, 0.22, 0.012, 2), capM, false);
      brim.position.set(0, HEAD_Y + 0.15, 0.3);
      this.head.add(brim);
      add(0.5, 0.22, 0.14, 0, 0.1, -0.19, 0, 0, 0, 0.05);
    }
    if (look.glasses) {
      const gm = mat("#1d1f22", 0.4, 0.3);
      for (const x of [-0.09, 0.09]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.007, 8, 24), gm);
        ring.position.set(x, HEAD_Y + 0.03, FACE_Z + 0.006);
        this.head.add(ring);
      }
      const br = mesh(rb(0.06, 0.01, 0.01, 0.004, 1), gm, false);
      br.position.set(0, HEAD_Y + 0.04, FACE_Z + 0.006);
      this.head.add(br);
    }
  }

  // ---------- face drawing ----------
  static mustachePoint(p: number): [number, number] {
    const pts: [number, number][] = [
      [66, 176],
      [78, 164],
      [100, 158],
      [128, 164],
      [156, 158],
      [178, 164],
      [190, 176],
    ];
    const f = clamp(p) * (pts.length - 1);
    const i = Math.min(Math.floor(f), pts.length - 2);
    const u = f - i;
    const a = pts[i],
      b = pts[i + 1];
    // slight curve bulge
    return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * 2];
  }

  facePoint(u: number, v: number, out = new THREE.Vector3()) {
    out.set((u / 256 - 0.5) * FACE_W, HEAD_Y + (0.5 - v / 256) * FACE_W, FACE_Z + 0.004);
    return this.head.localToWorld(out);
  }

  private drawFace(f: FaceState, ex: number, ey: number) {
    const g = this.faceCtx;
    const W = 256;
    const skin = this.look.skin;
    g.fillStyle = skin;
    g.fillRect(0, 0, W, W);
    // soft nose + cheeks
    g.fillStyle = "rgba(120,60,40,0.10)";
    g.beginPath();
    g.ellipse(128, 146, 10, 7, 0, 0, 7);
    g.fill();
    if (f.blush > 0.01 || true) {
      g.fillStyle = `rgba(230,110,110,${0.1 + f.blush * 0.25 + Math.max(f.smile, 0) * 0.08})`;
      g.beginPath();
      g.ellipse(58, 150, 22, 12, 0, 0, 7);
      g.ellipse(198, 150, 22, 12, 0, 0, 7);
      g.fill();
    }
    if (this.look.freckles) {
      g.fillStyle = "rgba(120,70,40,0.35)";
      for (let i = 0; i < 10; i++) {
        g.beginPath();
        g.arc(60 + (i % 5) * 9, 146 + Math.floor(i / 5) * 8, 1.6, 0, 7);
        g.arc(196 - (i % 5) * 9, 146 + Math.floor(i / 5) * 8, 1.6, 0, 7);
        g.fill();
      }
    }
    const open = clamp(f.eyeOpen);
    const eyeCol = this.look.eye ?? "#3b2a1c";
    for (const sx of [-1, 1]) {
      const cx = 128 + sx * 44;
      const cy = 112;
      const ew = 27,
        eh = 21 * open + 1.5;
      // sclera
      g.save();
      g.beginPath();
      g.ellipse(cx, cy, ew, eh, 0, 0, 7);
      g.clip();
      g.fillStyle = "#f7f6f2";
      g.fillRect(cx - ew, cy - eh, ew * 2, eh * 2);
      // iris
      const ix = cx + ex * 9,
        iy = cy - ey * 6 + (1 - open) * -2;
      g.fillStyle = eyeCol;
      g.beginPath();
      g.arc(ix, iy, 13.5, 0, 7);
      g.fill();
      g.fillStyle = "#0b0a0c";
      g.beginPath();
      g.arc(ix, iy, 7.3, 0, 7);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.95)";
      g.beginPath();
      g.arc(ix + 4, iy - 5, 3.4, 0, 7);
      g.fill();
      // upper lid shadow
      g.fillStyle = "rgba(60,30,20,0.25)";
      g.fillRect(cx - ew, cy - eh, ew * 2, 5);
      g.restore();
      g.strokeStyle = "rgba(35,20,15,0.95)";
      g.lineWidth = 3.5;
      g.lineCap = "round";
      g.beginPath();
      g.ellipse(cx, cy, ew, eh, 0, Math.PI * 1.06, Math.PI * 1.94);
      g.stroke();
      g.lineWidth = 1.6;
      g.beginPath();
      g.ellipse(cx, cy, ew, eh, 0, 0.1, Math.PI - 0.1);
      g.stroke();
      // brows
      const by = 70 - f.brow * 12 - 0 * 1;
      const inner = by - f.worry * 11;
      const outer = by + f.worry * 6 + (f.worry < 0 ? 0 : 0);
      const ix1 = cx - sx * 24,
        ox1 = cx + sx * 26;
      g.strokeStyle = this.look.hairColor === "#e8e0c8" ? "#9a8f70" : sh(this.look.hairColor, 0.85);
      g.lineWidth = 8.5;
      g.beginPath();
      g.moveTo(ix1, inner + 2);
      g.quadraticCurveTo(cx, by - 5 - f.brow * 3, ox1, outer + 2);
      g.stroke();
    }
    // mouth
    const my = 192;
    const talkMouth = f.mouth;
    const sm = f.smile;
    g.strokeStyle = "#5b2a22";
    g.lineWidth = 4.5;
    g.lineCap = "round";
    if (talkMouth > 0.06) {
      const mw = 26 + sm * 14 - talkMouth * 6;
      const mh = 4 + talkMouth * 24;
      g.fillStyle = "#4a1812";
      g.beginPath();
      g.ellipse(128, my + mh * 0.3 - sm * 2, mw, mh, 0, 0, Math.PI * 2);
      g.fill();
      if (mh > 8) {
        g.fillStyle = "#f4f1ea";
        g.beginPath();
        g.ellipse(128, my + mh * 0.3 - sm * 2 - mh * 0.55, mw * 0.82, Math.min(6, mh * 0.35), 0, 0, Math.PI);
        g.fill();
        g.fillStyle = "#b8574f";
        g.beginPath();
        g.ellipse(128, my + mh * 0.3 - sm * 2 + mh * 0.5, mw * 0.5, mh * 0.35, 0, 0, Math.PI);
        g.fill();
      }
      g.beginPath();
      g.ellipse(128, my + mh * 0.3 - sm * 2, mw, mh, 0, 0, Math.PI * 2);
      g.stroke();
    } else {
      g.beginPath();
      const w = 28 + Math.abs(sm) * 12;
      g.moveTo(128 - w, my - sm * 6 + 0);
      g.quadraticCurveTo(128, my + sm * 16 + (sm < 0 ? 0 : 4), 128 + w, my - sm * 6);
      g.stroke();
    }
    // marker moustache (progress-driven so the 3D marker tip and the stroke agree)
    if (f.mustache > 0.001) {
      g.strokeStyle = "#111114";
      g.lineWidth = 9;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      const n = Math.max(2, Math.floor(f.mustache * 60));
      for (let i = 0; i <= n; i++) {
        const p = Character.mustachePoint((i / n) * f.mustache);
        if (i === 0) g.moveTo(p[0], p[1]);
        else g.lineTo(p[0], p[1]);
      }
      g.stroke();
      // curl tips
      if (f.mustache > 0.95) {
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(66, 176);
        g.quadraticCurveTo(60, 168, 64, 160);
        g.moveTo(190, 176);
        g.quadraticCurveTo(196, 168, 192, 160);
        g.stroke();
      }
    }
    this.faceTex.needsUpdate = true;
  }

  // ---------- pose application ----------
  setPose(p: Pose, cam?: THREE.Camera) {
    this.pose = p;
    const sc = this.scale;
    this.root.position.copy(p.pos);
    this.root.rotation.y = p.yaw;
    this.root.updateMatrixWorld(true);
    const tm = p.clockBody;

    // --- legs: foot targets (body-local, unscaled) ---
    const D = p.stride / sc;
    const amt = p.walkAmt;
    const ft = this.rig.footTarget;
    const footPitch = [0, 0];
    const seatZ = 0.42 * p.sit;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      let ph = p.gait + (i === 0 ? 0 : 0.5);
      ph = ph - Math.floor(ph);
      const s = 0.6 * D * 0.5; // half stance
      let z = 0,
        y = 0;
      if (amt > 0.001) {
        if (ph < 0.6) {
          z = s - ((2 * s) * ph) / 0.6;
          y = 0.06 * smooth((ph - 0.42) / 0.18);
          footPitch[i] = 0.45 * smooth((ph - 0.42) / 0.18);
        } else {
          const u = (ph - 0.6) / 0.4;
          z = -s + 2 * s * smooth(u);
          y = 0.15 * Math.sin(Math.PI * u) + 0.06 * (1 - smooth(u * 2));
          footPitch[i] = lerp(0.45, -0.18, smooth(u * 1.4)) * (u < 0.8 ? 1 : 1 - (u - 0.8) / 0.2) + (u >= 0.8 ? 0 : 0);
        }
        z *= p.walkDir;
      }
      const extra = i === 0 ? p.footL : p.footR;
      ft[i].set(side * 0.15 + side * 0.0, ANK + y * amt + extra * 0.18, z * amt + seatZ);
      footPitch[i] = footPitch[i] * amt - extra * 0.5;
    }
    // hips height
    let hipsY = lerp(STAND_Y, 0.65, p.sit) - p.hipsDrop;
    const reach = (LEG_U + LEG_L) * 0.985;
    const swayX = p.sway * 0.05;
    for (let i = 0; i < 2; i++) {
      const hx = (i === 0 ? 1 : -1) * 0.15 + swayX;
      const dx = ft[i].x - hx,
        dz = ft[i].z - (p.sit > 0.5 ? -0.02 : 0);
      const v = Math.sqrt(Math.max(reach * reach - dx * dx - dz * dz, 0.05)) + ft[i].y;
      hipsY = Math.min(hipsY, v);
    }
    const bob = amt * 0.012 * Math.cos(p.gait * Math.PI * 4);
    this.hips.position.set(swayX, hipsY - bob, 0);
    this.hips.rotation.set(0, amt * 0.09 * Math.sin(p.gait * Math.PI * 2) * p.walkDir, amt * 0.025 * Math.sin(p.gait * Math.PI * 2) + p.sway * 0.03);
    this.hips.updateMatrixWorld(true);

    const rootQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw);
    for (let i = 0; i < 2; i++) {
      const leg = this.legs[i];
      const S = new THREE.Vector3(leg.side * 0.15, 0, 0);
      const T = _v4.copy(ft[i]);
      T.sub(this.hips.position);
      T.applyQuaternion(_q1.copy(this.hips.quaternion).invert());
      T.y = T.y + 0 - 0; // ankle position already includes ANK
      solveLimb(leg.hip, leg.knee, S, T, new THREE.Vector3(leg.side * 0.08, 0.2, 1), LEG_U, LEG_L);
      // foot flat in world: orientation = root yaw * pitch
      leg.knee.updateWorldMatrix(true, false);
      const kq = new THREE.Quaternion();
      leg.knee.getWorldQuaternion(kq);
      const want = rootQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), footPitch[i]));
      leg.foot.quaternion.copy(kq.invert().multiply(want));
    }

    // --- torso ---
    const br = Math.sin(tm * 2 * Math.PI * 0.27) * p.breath;
    const walkTwist = -amt * 0.12 * Math.sin(p.gait * Math.PI * 2) * p.walkDir;
    this.torso.rotation.set(p.lean.x + br * 0.012 + p.sit * -0.02, p.lean.y + walkTwist, p.lean.z - p.sway * 0.04, "YXZ");
    this.torso.position.y = br * 0.004;
    this.torsoMesh.scale.set(1 + br * 0.01, 1 + br * 0.006, 1 + br * 0.014);
    this.torso.updateMatrixWorld(true);

    // --- head & eyes ---
    this.neck.updateWorldMatrix(true, false);
    let yawH = 0,
      pitchH = 0;
    if (p.look) {
      _v1.copy(p.look);
      this.torso.worldToLocal(_v1);
      _v1.sub(this.neck.position);
      yawH = Math.atan2(_v1.x, _v1.z);
      pitchH = Math.atan2(-_v1.y + 0.25, Math.hypot(_v1.x, _v1.z));
    }
    this.head.rotation.set(clamp(pitchH * 0.85, -0.7, 0.7), clamp(yawH, -1.25, 1.25), p.headTilt + p.sway * 0.02, "YXZ");
    this.head.updateMatrixWorld(true);
    let ex = 0,
      ey = 0;
    const et = p.eye ?? p.look;
    if (et) {
      _v2.copy(et);
      this.head.worldToLocal(_v2);
      _v2.y -= HEAD_Y;
      ex = clamp(Math.atan2(_v2.x, _v2.z) / 0.5, -1, 1);
      ey = clamp(Math.atan2(_v2.y, Math.hypot(_v2.x, _v2.z)) / 0.4, -1, 1);
    }

    // --- arms ---
    for (let i = 0; i < 2; i++) {
      const a = this.arms[i];
      const ap = p.arms[i];
      const side = a.side;
      const S = new THREE.Vector3(side * SHOULDER.x, SHOULDER.y, 0);
      // free target (swing opposite to leg)
      const sw = ap.swing + (amt > 0.001 ? amt * 0.62 * Math.sin((p.gait + (i === 0 ? 0.5 : 0)) * Math.PI * 2) * p.walkDir * -1 : 0);
      const abd = ap.abd;
      const dirF = new THREE.Vector3(side * Math.sin(abd), -Math.cos(sw) * Math.cos(abd), Math.sin(sw) * Math.cos(abd));
      const Tfree = S.clone().addScaledVector(dirF, 0.575);
      const T = Tfree;
      let fw = 0;
      if (ap.w > 0.001) {
        const Tw = _v3.copy(ap.tgt);
        this.torso.worldToLocal(Tw);
        const dd = new THREE.Vector3().copy(Tw).sub(S).normalize();
        Tw.addScaledVector(dd, -0.07);
        fw = ap.w;
        T.lerp(Tw, fw);
      }
      const dir = new THREE.Vector3().copy(T).sub(S).normalize();
      const f = clamp(dir.z, 0, 1);
      const pole = new THREE.Vector3(side * 0.45, -0.15 - f, -0.8 * (1 - f)).normalize();
      solveLimb(a.sh, a.elbow, S, T, pole, ARM_U, ARM_L);
      a.roll.rotation.y = ap.roll;
      a.finger.rotation.x = ap.finger * 1.2;
      const su = a.sleeveLen * (1 - 0.5 * ap.sleeveUp);
      a.sleeve.scale.y = su;
      a.cuff.position.y = -ARM_L * su + 0.02;
    }

    // face redraw (quantised)
    const fc = p.face;
    const blinkT = (tm + this.blinkOff) % 3.6;
    const bl = blinkT < 0.13 ? 1 - Math.sin((blinkT / 0.13) * Math.PI) : 1;
    const talk = fc.talk > 0 ? fc.talk * (0.25 + 0.75 * Math.abs(Math.sin(tm * 11.3) * Math.sin(tm * 4.1 + 1.3))) : 0;
    const mouth = clamp(fc.mouth + talk);
    const eo = fc.eyeOpen * bl;
    const q = (x: number, s = 24) => Math.round(x * s);
    const key = [q(fc.smile), q(mouth, 14), q(fc.brow), q(fc.worry), q(eo, 12), q(fc.mustache, 64), q(fc.blush, 8), q(ex, 10), q(ey, 10)].join(",");
    if (key !== this.faceKey) {
      this.faceKey = key;
      this.drawFace({ ...fc, mouth, eyeOpen: eo }, ex, ey);
    }

    // watch pulse FX
    for (const a of this.arms) {
      if (!a.fx || !a.dial) continue;
      const wp = this.watchPulse;
      a.fx.visible = wp > 0 && wp < 1;
      (a.dial.material as THREE.MeshStandardMaterial).emissiveIntensity = wp > 0 && wp < 1 ? 2.2 * (1 - wp) : 0;
      if (a.fx.visible) {
        const sc2 = 0.06 + wp * 0.85;
        a.fx.scale.setScalar(sc2);
        (a.fx.material as THREE.MeshBasicMaterial).opacity = Math.pow(1 - wp, 1.4) * 0.9;
        a.fx.position.z = -0.12;
        if (cam) {
          a.fx.parent!.updateWorldMatrix(true, false);
          a.fx.lookAt(cam.position);
        }
      }
    }

    // footsteps
    if (amt > 0.35) {
      const stepIdx = Math.floor(p.gait * 2 + 0.0);
      if (stepIdx !== this.lastGaitStep) {
        if (this.lastGaitStep !== -999 && Math.abs(stepIdx - this.lastGaitStep) === 1) this.onStep?.(stepIdx & 1);
        this.lastGaitStep = stepIdx;
      }
    } else this.lastGaitStep = -999;
  }

  // ---- helpers for choreography ----
  headPos(out = new THREE.Vector3()) {
    this.head.updateWorldMatrix(true, false);
    return this.head.localToWorld(out.set(0, HEAD_Y, 0));
  }
  eyePos(out = new THREE.Vector3()) {
    return this.head.localToWorld(out.set(0, HEAD_Y + 0.03, 0.2));
  }
  chestPos(out = new THREE.Vector3()) {
    return this.torso.localToWorld(out.set(0, 0.38, 0.1));
  }
  handPos(i: number, out = new THREE.Vector3()) {
    this.arms[i].hand.updateWorldMatrix(true, false);
    return this.arms[i].hand.localToWorld(out.set(0, -0.06, 0.02));
  }
  watchPos(out = new THREE.Vector3()) {
    const w = this.arms[0].watch;
    if (!w) return this.handPos(0, out);
    w.updateWorldMatrix(true, false);
    return w.localToWorld(out.set(0, 0, -0.1));
  }
  footWorld(i: number, out = new THREE.Vector3()) {
    this.legs[i].foot.updateWorldMatrix(true, false);
    return this.legs[i].foot.localToWorld(out.set(0, -0.09, 0.05));
  }
  get object() {
    return this.root;
  }
}
