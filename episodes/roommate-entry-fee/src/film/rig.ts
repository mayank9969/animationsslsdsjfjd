import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const D = Math.PI / 180;

/* ------------------------------------------------------------------ */
/*  Pose + keyframe tracks                                             */
/* ------------------------------------------------------------------ */
export interface Pose {
  x: number; y: number; z: number; yaw: number;
  sit: number; lean: number; twist: number; roll: number;
  hy: number; hp: number; hr: number; // head yaw (+left) / pitch (+down) / roll
  Lf: number; Lo: number; Le: number; // left arm  fwd / out / elbow
  Rf: number; Ro: number; Re: number; // right arm fwd / out / elbow
  gx: number; gy: number; // eye gaze (+gx = character's left, +gy = up)
  smile: number; brow: number; worry: number; bAsym: number;
  mO: number; eye: number; smirk: number; blush: number;
}

export const NEUTRAL: Pose = {
  x: 0, y: 0, z: 0, yaw: 0, sit: 0, lean: 0, twist: 0, roll: 0,
  hy: 0, hp: 0, hr: 0,
  Lf: 3, Lo: 5, Le: 8, Rf: 3, Ro: 5, Re: 8,
  gx: 0, gy: 0, smile: 0.25, brow: 0, worry: 0, bAsym: 0,
  mO: 0, eye: 1, smirk: 0, blush: 0,
};

export type Ease = "s" | "l" | "h" | "o" | "i" | "q";
export type Key = { t: number; e?: Ease } & Partial<Pose>;
export type Tracks = Record<string, { t: number; v: number; e: Ease }[]>;

export function compile(keys: Key[]): Tracks {
  const tr: Tracks = {};
  [...keys].sort((a, b) => a.t - b.t).forEach((k) => {
    for (const p of Object.keys(k)) {
      if (p === "t" || p === "e") continue;
      (tr[p] ??= []).push({ t: k.t, v: (k as any)[p], e: k.e ?? "s" });
    }
  });
  // hold the neutral value until just before a track's first key (no backwards bleed)
  for (const p of Object.keys(tr)) {
    const a = tr[p];
    if (a[0].t > 0.05 && p !== "x" && p !== "z" && p !== "yaw") {
      const n = (NEUTRAL as any)[p] ?? 0;
      a.unshift({ t: 0, v: n, e: "s" }, { t: Math.max(0.01, a[0].t - 0.7), v: n, e: "s" });
    }
  }
  return tr;
}

export function ease(e: Ease, x: number): number {
  switch (e) {
    case "l": return x;
    case "h": return x >= 1 ? 1 : 0;
    case "o": { const c1 = 1.35, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
    case "i": return x * x;
    case "q": return 1 - (1 - x) * (1 - x);
    default: return x * x * (3 - 2 * x);
  }
}

export function sampleTrack(arr: { t: number; v: number; e: Ease }[], t: number): number {
  if (t <= arr[0].t) return arr[0].v;
  const last = arr[arr.length - 1];
  if (t >= last.t) return last.v;
  let i = 0;
  while (i < arr.length - 1 && arr[i + 1].t <= t) i++;
  const a = arr[i], b = arr[i + 1];
  const x = (t - a.t) / (b.t - a.t);
  return a.v + (b.v - a.v) * ease(b.e, x);
}

export function evalPose(tr: Tracks, t: number): Pose {
  const p: any = { ...NEUTRAL };
  for (const k of Object.keys(tr)) p[k] = sampleTrack(tr[k], t);
  return p as Pose;
}

/* ------------------------------------------------------------------ */
/*  Geometry helpers                                                   */
/* ------------------------------------------------------------------ */
const geoCache = new Map<string, THREE.BufferGeometry>();
export function rbox(w: number, h: number, d: number, r = 0.02): THREE.BufferGeometry {
  const key = [w, h, d, r].join("|");
  let g = geoCache.get(key);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2));
    geoCache.set(key, g);
  }
  return g;
}

export function mat(color: number | string, rough = 0.75, metal = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
}

export function mesh(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], r = 0.02, shadow = true) {
  const o = new THREE.Mesh(rbox(w, h, d, r), m);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}

/* ------------------------------------------------------------------ */
/*  Character                                                          */
/* ------------------------------------------------------------------ */
export interface CharDef {
  id: string;
  skin: string;
  shirt: number;
  sleeve: number;
  shortSleeve?: boolean;
  pants: number;
  shoes: number;
  frontTex?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  decorate?: (c: Character) => void;
  noSwing?: "L" | "R";
  blinkOffset: number;
  pupil?: string;
}

export interface FaceState {
  gx: number; gy: number; smile: number; brow: number; worry: number; bAsym: number;
  mO: number; eye: number; smirk: number; blush: number; speech: number; blink: number;
}

export class Character {
  root = new THREE.Group();
  body = new THREE.Group();
  torso = new THREE.Group();
  neck = new THREE.Group();
  head: THREE.Mesh;
  armL = new THREE.Group(); armR = new THREE.Group();
  foreL = new THREE.Group(); foreR = new THREE.Group();
  mountL = new THREE.Object3D(); mountR = new THREE.Object3D();
  legL = new THREE.Group(); legR = new THREE.Group();
  shinL = new THREE.Group(); shinR = new THREE.Group();
  torsoMesh: THREE.Mesh;
  blob: THREE.Mesh;
  faceCanvas = document.createElement("canvas");
  faceTex: THREE.CanvasTexture;
  faceCtx: CanvasRenderingContext2D;
  def: CharDef;

  constructor(def: CharDef) {
    this.def = def;
    const skin = mat(def.skin, 0.62);
    const shirt = mat(def.shirt, 0.85);
    const sleeve = mat(def.sleeve, 0.85);
    const pants = mat(def.pants, 0.8);
    const shoes = mat(def.shoes, 0.6);

    this.root.add(this.body);
    this.body.add(this.torso);

    // torso (front texture)
    const tc = document.createElement("canvas");
    tc.width = 256; tc.height = 280;
    const tctx = tc.getContext("2d")!;
    tctx.fillStyle = "#" + def.shirt.toString(16).padStart(6, "0");
    tctx.fillRect(0, 0, 256, 280);
    def.frontTex?.(tctx, 256, 280);
    const ttex = new THREE.CanvasTexture(tc);
    ttex.colorSpace = THREE.SRGBColorSpace;
    ttex.anisotropy = 4;
    const frontMat = new THREE.MeshStandardMaterial({ map: ttex, roughness: 0.85 });
    this.torsoMesh = mesh(0.5, 0.7, 0.27, [shirt, shirt, shirt, pants, frontMat, shirt], 0.035);
    this.torsoMesh.position.y = 0.35;
    this.torso.add(this.torsoMesh);

    // neck + head
    this.neck.position.set(0, 0.7, 0);
    this.torso.add(this.neck);
    this.faceCanvas.width = 256; this.faceCanvas.height = 256;
    this.faceCtx = this.faceCanvas.getContext("2d")!;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceTex.anisotropy = 4;
    const faceMat = new THREE.MeshStandardMaterial({ map: this.faceTex, roughness: 0.6 });
    this.head = mesh(0.46, 0.46, 0.46, [skin, skin, skin, skin, faceMat, skin], 0.06);
    this.head.position.y = 0.25;
    this.neck.add(this.head);

    // arms
    const makeArm = (side: 1 | -1, arm: THREE.Group, fore: THREE.Group, mount: THREE.Object3D) => {
      arm.position.set(side * 0.36, 0.61, 0);
      arm.rotation.order = "XZY";
      this.torso.add(arm);
      const up = mesh(0.18, 0.31, 0.18, sleeve, 0.04);
      up.position.y = -0.14;
      arm.add(up);
      fore.position.y = -0.29;
      arm.add(fore);
      const fm = def.shortSleeve ? skin : sleeve;
      const fa = mesh(0.165, 0.31, 0.165, fm, 0.04);
      fa.position.y = -0.14;
      fore.add(fa);
      const hand = mesh(0.13, 0.13, 0.13, skin, 0.04);
      hand.position.y = -0.33;
      fore.add(hand);
      mount.position.set(0, -0.36, 0);
      fore.add(mount);
    };
    makeArm(1, this.armL, this.foreL, this.mountL);
    makeArm(-1, this.armR, this.foreR, this.mountR);

    // legs
    const makeLeg = (side: 1 | -1, leg: THREE.Group, shin: THREE.Group) => {
      leg.position.set(side * 0.13, 0, 0);
      this.body.add(leg);
      const th = mesh(0.22, 0.36, 0.24, pants, 0.04);
      th.position.y = -0.17;
      leg.add(th);
      shin.position.y = -0.35;
      leg.add(shin);
      const sh = mesh(0.2, 0.37, 0.22, pants, 0.04);
      sh.position.y = -0.18;
      shin.add(sh);
      const foot = mesh(0.22, 0.09, 0.32, shoes, 0.035);
      foot.position.set(0, -0.375, 0.05);
      shin.add(foot);
    };
    makeLeg(1, this.legL, this.shinL);
    makeLeg(-1, this.legR, this.shinR);

    // blob contact shadow
    const bc = document.createElement("canvas");
    bc.width = bc.height = 128;
    const bx = bc.getContext("2d")!;
    const gr = bx.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, "rgba(10,6,4,0.55)");
    gr.addColorStop(0.6, "rgba(10,6,4,0.25)");
    gr.addColorStop(1, "rgba(10,6,4,0)");
    bx.fillStyle = gr; bx.fillRect(0, 0, 128, 128);
    const bt = new THREE.CanvasTexture(bc);
    this.blob = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.006;
    this.blob.renderOrder = 1;
    this.root.add(this.blob);

    def.decorate?.(this);
  }

  handWorld(side: "L" | "R", out = new THREE.Vector3()) {
    (side === "L" ? this.mountL : this.mountR).getWorldPosition(out);
    return out;
  }

  apply(p: Pose, walkPhase: number, walkAmt: number, idle: number) {
    const bobWalk = Math.abs(Math.sin(walkPhase)) * 0.035 * walkAmt;
    const breathe = Math.sin(idle * 1.9 + this.def.blinkOffset) * 0.006;
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.y = p.yaw * D;
    const sit = p.sit;
    this.body.position.y = 0.72 - 0.26 * sit + bobWalk + breathe;
    this.torso.rotation.set(p.lean * D + Math.sin(idle * 1.3 + this.def.blinkOffset) * 0.006, p.twist * D, p.roll * D);

    this.neck.rotation.order = "YXZ";
    this.neck.rotation.set(p.hp * D, p.hy * D, p.hr * D);

    const sw = Math.sin(walkPhase) * walkAmt;
    const swL = this.def.noSwing === "L" ? 0.1 : 1;
    const swR = this.def.noSwing === "R" ? 0.1 : 1;
    const armSwing = 28 * (1 - sit);
    this.armL.rotation.set(-(p.Lf + sw * armSwing * swL) * D, 0, p.Lo * D);
    this.armR.rotation.set(-(p.Rf - sw * armSwing * swR) * D, 0, -p.Ro * D);
    this.foreL.rotation.x = -(p.Le + Math.max(0, -sw) * 8 * walkAmt * swL) * D;
    this.foreR.rotation.x = -(p.Re + Math.max(0, sw) * 8 * walkAmt * swR) * D;

    const legSwing = 32;
    const hipL = sw * legSwing * (1 - sit) + 80 * sit;
    const hipR = -sw * legSwing * (1 - sit) + 80 * sit;
    this.legL.rotation.x = -hipL * D;
    this.legR.rotation.x = -hipR * D;
    this.legL.rotation.z = 0.5 * D * sit;
    this.legR.rotation.z = -0.5 * D * sit;
    const kneeL = Math.max(0, Math.cos(walkPhase)) * 34 * walkAmt * (1 - sit) + 62 * sit;
    const kneeR = Math.max(0, -Math.cos(walkPhase)) * 34 * walkAmt * (1 - sit) + 62 * sit;
    this.shinL.rotation.x = kneeL * D;
    this.shinR.rotation.x = kneeR * D;

    this.blob.scale.setScalar(1 + sit * 0.1);
  }

  drawFace(f: FaceState) {
    const c = this.faceCtx;
    const S = 256;
    c.clearRect(0, 0, S, S);
    c.fillStyle = this.def.skin;
    c.fillRect(0, 0, S, S);
    const g = c.createRadialGradient(128, 120, 30, 128, 128, 170);
    g.addColorStop(0, "rgba(255,255,255,0.06)");
    g.addColorStop(1, "rgba(60,20,0,0.14)");
    c.fillStyle = g; c.fillRect(0, 0, S, S);

    if (f.blush > 0.01) {
      c.fillStyle = `rgba(230,90,80,${0.38 * f.blush})`;
      for (const sx of [-1, 1]) {
        c.beginPath(); c.ellipse(128 + sx * 78, 160, 26, 15, 0, 0, Math.PI * 2); c.fill();
      }
    }

    // eyes
    const open = Math.max(0.06, f.eye * f.blink);
    for (const sx of [-1, 1]) {
      const cx = 128 + sx * 55, cy = 118;
      c.save();
      c.beginPath();
      c.ellipse(cx, cy, 27, 33 * open, 0, 0, Math.PI * 2);
      c.fillStyle = "#fbfbf7"; c.fill();
      c.clip();
      const px = cx + f.gx * 11, py = cy - f.gy * 12 * open + (1 - open) * 6;
      c.fillStyle = this.def.pupil ?? "#2a1a12";
      c.beginPath(); c.arc(px, py, 17, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#000"; c.beginPath(); c.arc(px, py, 9, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#fff"; c.beginPath(); c.arc(px - 6, py - 7, 5, 0, Math.PI * 2); c.fill();
      c.restore();
      c.strokeStyle = "rgba(30,15,8,0.85)";
      c.lineWidth = 5;
      c.beginPath(); c.ellipse(cx, cy, 27, 33 * open, 0, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    }
    // brows
    c.lineCap = "round";
    c.strokeStyle = "#241510";
    c.lineWidth = 13;
    for (const sx of [-1, 1]) {
      const cx = 128 + sx * 55;
      const asym = sx === 1 ? f.bAsym : -f.bAsym * 0.25;
      const raise = f.brow + asym;
      const y = 66 - raise * 20 + (1 - Math.min(1, f.eye)) * 10;
      const inner = -sx;
      const innerY = y - f.worry * 16;
      const outerY = y + f.worry * 6;
      c.beginPath();
      c.moveTo(cx - inner * 30, outerY);
      c.quadraticCurveTo(cx, y - 5, cx + inner * 30, innerY);
      c.stroke();
    }
    // mouth
    const o = Math.max(f.mO, f.speech);
    const my = 195;
    c.lineWidth = 9;
    c.strokeStyle = "#3b1712";
    if (o > 0.06) {
      const rx = 24 + f.smile * 9 - o * 4;
      const ry = 5 + 30 * o;
      c.beginPath();
      c.moveTo(128 - rx, my - f.smile * 7);
      c.quadraticCurveTo(128, my - 8 - f.smile * 4, 128 + rx, my - f.smile * 7 + f.smirk * 5);
      c.quadraticCurveTo(128, my + ry * 2.1, 128 - rx, my - f.smile * 7);
      c.closePath();
      c.fillStyle = "#4a1410"; c.fill();
      c.save(); c.clip();
      c.fillStyle = "#e96a6a";
      c.beginPath(); c.ellipse(128, my + ry * 1.15, rx * 0.6, ry * 0.55, 0, 0, Math.PI * 2); c.fill();
      if (o > 0.25) { c.fillStyle = "#fff"; c.fillRect(128 - rx, my - 10, rx * 2, 9); }
      c.restore();
    } else {
      const cornerL = my - f.smile * 13 - f.smirk * 6;
      const cornerR = my - f.smile * 13 + f.smirk * 6;
      c.beginPath();
      c.moveTo(128 - 36, cornerL);
      c.quadraticCurveTo(128, my + f.smile * 24 + 3, 128 + 36, cornerR);
      c.stroke();
    }
    this.faceTex.needsUpdate = true;
  }
}
