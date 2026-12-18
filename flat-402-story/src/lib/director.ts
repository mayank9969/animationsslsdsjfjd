// The performance: pose keyframes for every rig, prop tracks, door/can/lights/screens.
import * as THREE from "three";
import { Character, SPECS, BASE_POSE, PoseRec, POSE_KEYS } from "./rig";
import { buildSet, SetRefs, sofaPos, SOFA, SHOES_SPOT } from "./set";
import { Expr } from "./faces";
import { LINES, Lang, TREMBLE_STOP, Who } from "./script";

type Key = { [K in (typeof POSE_KEYS)[number]]?: number } & { t: number; e?: Expr; lin?: boolean };
const PI = Math.PI;
const sm = (u: number) => u * u * (3 - 2 * u);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

class Track {
  full: any[] = [];
  constructor(keys: Key[], base: Record<string, number> = {}) {
    let prev: PoseRec = { ...BASE_POSE, ...base };
    let pe: Expr = "neutral";
    keys.sort((a, b) => a.t - b.t).forEach((k) => {
      const { t, e, lin, ...rest } = k;
      const cur = { ...prev, ...(rest as Record<string, number>) } as PoseRec;
      pe = e ?? pe;
      this.full.push({ ...cur, t, e: pe, lin: !!lin });
      prev = cur;
    });
  }
  at(t: number): { p: PoseRec; e: Expr } {
    const f = this.full;
    if (t <= f[0].t) return { p: f[0], e: f[0].e };
    if (t >= f[f.length - 1].t) return { p: f[f.length - 1], e: f[f.length - 1].e };
    let i = 0;
    while (i < f.length - 2 && t >= f[i + 1].t) i++;
    const a = f[i], b = f[i + 1];
    let u = (t - a.t) / (b.t - a.t);
    u = b.lin ? u : sm(u);
    const out: PoseRec = {};
    for (const k in BASE_POSE) out[k] = lerp(a[k], b[k], u);
    return { p: out, e: a.e };
  }
}

export const nearest = (a: number, ref: number) => { while (a - ref > PI) a -= 2 * PI; while (a - ref < -PI) a += 2 * PI; return a; };
const Y = (ax: number, az: number, bx: number, bz: number, ref = 0) => nearest(Math.atan2(bx - ax, bz - az), ref);

// ----- world anchors -----
const KS = sofaPos(-2.4, -0.5);
const RS = sofaPos(0.2, 0.4);
const SEATY = 3.15;
const SY = SOFA.r;
export const ANCH = { kabir: KS, riya: RS };

// Prop track: hold | fly | rest
interface PKey {
  t: number; kind: "hold" | "fly" | "rest";
  holder?: string; off?: { p?: number[]; r?: number[] };
  p?: number[]; r?: number[]; dur?: number; arc?: number; roll?: number;
  toHold?: { holder: string; off?: { p?: number[]; r?: number[] } };
}
interface Xf { p: THREE.Vector3; q: THREE.Quaternion }

export class Director {
  chars: Record<string, Character> = {};
  tracks: Record<string, Track> = {};
  refs: SetRefs;
  props: Record<string, PKey[]> = {};
  holders: Record<string, THREE.Object3D> = {};
  cache = new Map<PKey, { s?: Xf; e?: Xf }>();
  lang: Lang = "en";
  prevWalkT = -1;
  tmpM = new THREE.Matrix4();

  constructor(public scene: THREE.Scene) {
    this.refs = buildSet(scene);
    (Object.keys(SPECS) as string[]).forEach((k) => {
      const c = new Character(SPECS[k]);
      c.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; } });
      scene.add(c.root);
      this.chars[k] = c;
    });
    const C = this.chars;
    this.holders = {
      "leo.R": C.leo.handR, "leo.L": C.leo.handL, "leo.T": C.leo.upper,
      "bunty.R": C.bunty.handR, "bunty.L": C.bunty.handL,
      "kabir.R": C.kabir.handR, "kabir.L": C.kabir.handL,
      "riya.R": C.riya.handR, "guard1.L": C.guard1.handL, "guard1.R": C.guard1.handR,
    };
    this.buildTracks();
    this.buildProps();
    this.refs.flash.target.position.set(0, 0, 0);
    scene.updateMatrixWorld(true);
  }

  // ------------------------------------------------------------------ poses
  buildTracks() {
    const doorY = Math.PI; // facing -z
    // ---------------- LEO ----------------
    const leoStand = (x: number, z: number) => ({ x, z });
    void leoStand;
    const LEO_THRESH = [-0.7, 19.6], LEO_STAND = [-2.2, -2.0];
    const leoToKabir = Y(LEO_STAND[0], LEO_STAND[1], KS[0], KS[1], doorY);
    this.tracks.leo = new Track([
      { t: 0, x: -1.0, z: 21.6, yaw: doorY, arx: -0.12, arz: 0.1, alx: -0.75, alz: 0.12, e: "neutral" },
      { t: 0.2, llx: 0 }, { t: 0.35, llx: -1.15 }, { t: 0.6, llx: 0 },
      { t: 0.85, x: -1.0, z: 21.6 },
      { t: 2.1, x: LEO_THRESH[0], z: LEO_THRESH[1], lin: false },
      { t: 3.5, alx: -1.0, alz: 0.75, hy: -0.15, hp: 0.05 },
      { t: 4.0, alx: -1.05, alz: 0.78 },
      { t: 4.3, alx: -0.4, alz: 0.2, gx: -0.5, hy: -0.12, e: "surprised" },
      { t: 4.7, gx: -1, hy: -0.2, e: "shocked" },
      { t: 5.1, gx: 0.3, gy: 0.9, hp: 0.28, hy: 0, e: "angry" },
      { t: 5.6, lean: 0.06, hp: 0.12, gy: 0.2, gx: 0, e: "angry", alx: -0.35, alz: 0.2 },
      { t: 8.2, lean: 0.1, e: "angry", hp: 0.05 },
      { t: 8.8, lean: 0.22, e: "yell", alx: -1.55, alz: 0.05, hp: 0.0 },
      { t: 11.6, lean: 0.22, e: "yell", alx: -1.55, alz: 0.05 },
      { t: 12.4, lean: 0.08, e: "angry", alx: -0.35, alz: 0.18, hp: 0.08 },
      { t: 18.2, lean: 0.1, e: "angry" },
      { t: 19.1, lean: 0.62, arx: 0.35, hp: -0.2 },
      { t: 19.85, lean: 0.62, arx: 0.35 },
      { t: 20.6, lean: 0.0, arx: -0.95, arz: -0.9, alx: -0.95, alz: -0.9, hp: 0.05, e: "angry" },
      { t: 31.4, x: LEO_THRESH[0], z: LEO_THRESH[1], yaw: doorY, hy: 0 },
      { t: 33.0, hy: 0.0 },
      { t: 36.0, x: LEO_STAND[0], z: LEO_STAND[1], yaw: leoToKabir, lin: true },
      { t: 36.5, lean: 0.12, arx: -0.1, arz: 0.15, alx: -0.1, alz: 0.15, hp: 0.28, gy: 1, e: "angry" },
      { t: 44.3, lean: 0.14 },
      { t: 44.7, lean: 0.28, e: "yell", alx: -0.5, alz: 1.0 },
      { t: 46.0, lean: 0.14, e: "angry", alx: -0.15, alz: 0.2 },
      { t: 47.0, arx: -1.9, arz: 0.12, hp: 0.2, e: "angry" },
      { t: 49.4, hp: 0.3, hy: 0 },
      { t: 50.0, hy: 1.4, hp: 0.0, gx: 1, e: "angry" },
      { t: 51.8, hy: 1.4 },
      { t: 52.6, hy: 0.0, hp: 0.3, gx: 0, gy: 1 },
      { t: 59.6, arx: -1.9 },
      { t: 60.4, arx: -1.85, hp: 0.3 },
      { t: 61.0, arx: -1.87 }, { t: 61.1, arx: -1.85 }, { t: 61.45, arx: -1.85 }, { t: 61.55, arx: -1.88 }, { t: 61.65, arx: -1.85 },
      { t: 62.9, e: "angry", lean: 0.08 },
      { t: 63.2, lean: 0.14, hp: 0.22, e: "angry", alx: -0.3, alz: 0.2 },
      { t: 68.6, lean: 0.12, alx: -0.2, alz: 0.15, e: "angry" },
      { t: 69.2, lean: 0.04, e: "surprised", hp: 0.14, gy: 0.2 },
      { t: 71.6, arx: -1.85 },
      { t: 72.6, e: "neutral", gy: 0.6, hp: 0.25, arx: -1.0 },
      { t: 76.2, e: "worried", arx: -1.0 },
      { t: 79.2, arx: -1.0 },
      { t: 80.2, arx: -0.7, e: "surprised", hp: 0.1, gy: 0.2 },
      { t: 82.9, e: "worried", hp: 0.05 },
      { t: 85.8, e: "angry", yaw: leoToKabir, hy: 0, arx: -0.3 },
      { t: 86.6, yaw: 0.3, hy: 0, gx: 0.5, e: "angry" },
      { t: 87.8, yaw: leoToKabir, hy: -1.1, alx: -1.55, alz: 0.05, e: "angry" },
      { t: 89.0, yaw: leoToKabir, hy: -1.1, alx: -1.55, alz: 0.05 },
      { t: 90.3, x: -3.4, z: -2.3, yaw: 1.25, hy: 0.0 },
      { t: 91.0, e: "surprised", alx: -0.9, alz: 0.1, hy: 0.0, gx: 0.8, lean: 0.0 },
      { t: 93.8, e: "worried", alx: -0.2, alz: 0.1, hy: 0.0, gx: 0, hp: 0.0 },
      { t: 94.6, e: "shocked", hy: -0.5, gx: -1, gy: 0.3, arx: -0.3 },
      { t: 99.6, e: "shocked", hy: 0.1, gx: 0, gy: 0.2, hp: 0.05 },
      { t: 101.3, e: "shocked", alx: -0.5, alz: -0.1, arx: -0.15 },
      { t: 102.0, alx: -0.2, alz: 0.1 },
      { t: 106.0, e: "shocked", hy: 0.0 },
      { t: 108.0, e: "shocked", hp: 0.12 },
    ]);

    // ---------------- BUNTY ----------------
    const BUN_S2 = [-0.9, -1.3];
    const bunToKab = Y(BUN_S2[0], BUN_S2[1], KS[0], KS[1], PI);
    const bunToRiya = Y(BUN_S2[0], BUN_S2[1], RS[0], RS[1], PI);
    const BUN_BACK = [3.4, -0.9];
    const bunBackYaw = Y(BUN_BACK[0], BUN_BACK[1], KS[0], KS[1], PI);
    const SH = SHOES_SPOT;
    const bunToShoes = Y(BUN_BACK[0], BUN_BACK[1], SH[0] + 1.2, SH[1] + 0.8, PI);
    const DOORSPOT = [0.7, 18.6];
    this.tracks.bunty = new Track([
      { t: 0, x: 1.1, z: 21.9, yaw: doorY, alx: -0.18, arx: -0.18, alz: 0.14, arz: 0.14, e: "happy" },
      { t: 0.2, lrx: 0 }, { t: 0.32, lrx: -1.2 }, { t: 0.65, lrx: 0 },
      { t: 1.0, x: 1.1, z: 21.9 },
      { t: 2.3, x: 1.1, z: 20.7 },
      { t: 3.6, e: "surprised", hp: 0.04 },
      { t: 4.9, e: "shocked", hy: -0.05 },
      { t: 8.0, e: "grin", gx: -0.5 },
      { t: 14.0, e: "grin" },
      { t: 18.9, e: "angry", x: 1.1, z: 20.7 },
      { t: 19.7, x: 1.0, z: 17.8, lin: true },
      { t: 20.05, lean: 0.55, arx: 0.3, alx: 0.3, hp: -0.1 },
      { t: 20.5, lean: 0.0, arx: -0.1, alx: -0.1, hp: 0 },
      { t: 21.7, x: BUN_S2[0], z: BUN_S2[1], yaw: bunToKab, lin: true, arx: -1.55, arz: 0.05, alx: -0.2, alz: 0.3, e: "grin" },
      { t: 22.2, e: "yell", lean: 0.1, alx: -0.4, alz: 1.0 },
      { t: 23.5, alz: 0.3, alx: -1.2 }, { t: 24.6, alz: 1.1, alx: -0.3 }, { t: 26.0, alz: 0.4, alx: -1.0 },
      { t: 27.6, alz: 0.2, alx: -0.4, e: "yell" },
      { t: 28.1, yaw: bunToRiya, arx: -0.1, arz: 0.15, alx: -1.45, alz: 0.1, e: "angry" },
      { t: 30.2, e: "yell", lean: 0.14 },
      { t: 31.0, alz: 0.1, alx: -1.5 }, { t: 33.5, alx: -1.2, alz: 0.9 },
      { t: 35.6, e: "angry", lean: 0.05 },
      { t: 36.2, x: BUN_BACK[0], z: BUN_BACK[1], yaw: bunBackYaw, arx: -0.95, arz: -0.9, alx: -0.95, alz: -0.9, lean: 0, e: "smug" },
      { t: 44.0, e: "smug" },
      { t: 50.0, e: "angry", hy: 0, gx: 0 },
      { t: 50.7, yaw: bunToShoes, e: "angry", arx: -0.1, arz: 0.15, alx: -0.1, alz: 0.15 },
      { t: 51.6, x: SH[0] + 1.2, z: SH[1] + 0.8, lin: true },
      { t: 52.05, lean: 0.8, arx: 0.4, alx: 0.4, hp: -0.1 },
      { t: 52.5, lean: 0.05, arx: -0.6, alx: -0.2, hp: 0 },
      { t: 52.6, yaw: Y(SH[0], SH[1], DOORSPOT[0], DOORSPOT[1], PI), e: "grin" },
      { t: 54.5, x: DOORSPOT[0], z: DOORSPOT[1], lin: true },
      { t: 54.6, yaw: 0.2, arx: -0.7, alx: 0.0, alz: 1.3, e: "grin" },
      { t: 54.85, lrx: 0, lean: -0.05 }, { t: 55.0, lrx: -1.25, lean: -0.1, arx: 0.2 }, { t: 55.35, lrx: 0, lean: 0, arx: -0.1 },
      { t: 55.9, yaw: 0.1, arx: -1.55, arz: 0.1, alz: 1.0, alx: -0.1, e: "yell" },
      { t: 59.6, arx: -1.55, e: "yell" },
      { t: 60.4, e: "smug", arx: -0.5 },
      { t: 70.6, e: "smug", yaw: 0.1, x: DOORSPOT[0], z: DOORSPOT[1] },
      { t: 84.0, e: "neutral" },
      { t: 85.8, hy: -0.5, e: "surprised" },
      { t: 87.5, x: 1.4, z: 18.4, hy: 0.4, yaw: 0.6, e: "surprised" },
      { t: 92.0, hy: 1.0, e: "shocked", yaw: 0.9 },
      { t: 108.0, hy: 1.0 },
    ]);

    // ---------------- KABIR ----------------
    const kabirBase = { x: KS[0], z: KS[1], y: SEATY, yaw: SY, sit: 1, llz: 0.1, lrz: 0.1 };
    this.tracks.kabir = new Track([
      { t: 0, ...kabirBase, alz: 1.5, alx: 0.12, arx: -1.2, arz: 0.12, hy: 0.6, gx: 1, lean: 0.04, e: "grin", zip: 0.42 },
      { t: 2.6, hy: 0.65, e: "happy" },
      { t: 3.0, hy: 0.0, gx: 0, e: "surprised" },
      { t: 3.3, alz: 1.5, lean: 0.0, e: "surprised" },
      { t: 3.5, alz: 0.35, alx: -0.2, arx: -0.35, arz: 1.1, lean: -0.15, hy: 0.05, e: "scared" },
      { t: 4.1, arx: -1.5, arz: 0.4, alx: -1.5, alz: 0.4, lean: -0.2, trem: 1, e: "scared", llz: 0.1, lrz: 0.1 },
      { t: 5.4, arx: -1.35, arz: -0.2, alx: -1.35, alz: -0.2, e: "worried", hp: 0.1 },
      { t: 9.0, e: "worried", gx: -0.5 },
      { t: 12.2, e: "scared", lean: -0.1 },
      { t: 13.4, arx: -1.7, arz: 0.3, alx: -1.7, alz: 0.3, hp: 0.0 },
      { t: 15.5, arx: -1.35, arz: -0.1, alx: -1.7, alz: 0.4 },
      { t: 18.2, arx: -1.5, arz: 0.2, alx: -1.5, alz: 0.2, e: "worried" },
      { t: 20.8, arx: -1.3, arz: -0.2, alx: -1.3, alz: -0.1, hp: 0.0, gx: 0 },
      { t: 21.6, arx: -2.5, arz: -0.5, alx: -1.2, alz: -0.15, e: "scared", hy: -0.15, hp: 0.15 },
      { t: 27.8, arx: -2.5, arz: -0.5 },
      { t: 28.5, arx: -1.35, arz: -0.2, alx: -1.35, alz: -0.2, e: "worried", hy: 0.35, gx: 1 },
      { t: 31.0, hy: 0.0, gx: 0, e: "worried" },
      { t: 36.8, arx: -1.4, arz: -1.0, alx: -1.4, alz: -1.0, e: "scared", lean: 0.08, hp: 0.12, gy: -0.5, gx: 0 },
      { t: 40.0, lean: 0.12, arx: -1.45, alx: -1.45 },
      { t: 44.0, lean: 0.03, e: "worried", hp: 0.18 },
      { t: 49.0, e: "worried", arx: -1.3, arz: -0.5, alx: -1.3, alz: -0.5, hp: 0.22 },
      { t: 52.0, e: "scared", hy: 0.35 },
      { t: 55.0, hy: 0.0 },
      { t: 59.0, e: "scared", hy: -0.3, gx: -1 },
      { t: 61.0, arx: -1.3, arz: -0.45, alx: -1.3, alz: -0.45, e: "worried", hy: 0.0, gx: 0, hp: 0.15 },
      { t: 69.0, e: "worried" },
      { t: 70.0, hy: 0.1, e: "worried" },
      { t: 71.0, hy: -0.1, gx: -0.9, gy: -0.2, hp: 0.0, e: "scared" },
      { t: 74.0, hy: -0.1, gx: -0.9 },
      { t: 75.15, trem: 1, arx: -1.35, arz: -0.5, alx: -1.35, alz: -0.5 },
      { t: 75.2, trem: 0, hy: -0.1 },
      { t: 75.55, arx: -0.8, arz: 0.1, alx: -0.8, alz: 0.1, e: "calm", hp: 0.0, lean: -0.04, gx: -0.4 },
      { t: 76.4, arx: -1.0, arz: 0.0, alx: 0.1, alz: 1.5, e: "smug", lean: -0.18, hy: 0.0, gx: -0.8, hr: 0.12, llz: 0.1, lrz: 0.5, lrx: -0.25 },
      { t: 85.0, e: "smug" },
      { t: 87.0, e: "smug", gx: 0.6 },
      { t: 91.0, arx: -1.4, arz: 0.0 },
      { t: 93.2, arx: -1.5, arz: -0.15, e: "calm" },
      { t: 99.6, arx: -1.5, arz: -0.15, e: "calm" },
      { t: 101.0, arx: -1.0, arz: 0.0, e: "smug" },
      { t: 107.0, arx: -1.0, arz: 0.0, e: "smug", zip: 0.42 },
      { t: 107.35, arx: -1.35, arz: -0.55, zip: 0.42, lean: -0.05, hp: 0.1, gx: 0, gy: 0.2, e: "smug" },
      { t: 108.0, zip: 0.42, arx: -1.35, arz: -0.55 },
      { t: 109.1, zip: 1.0, arx: -1.5, arz: -0.45, hp: 0.12 },
    ], { ...kabirBase });

    // ---------------- RIYA ----------------
    const riyaBase = { x: RS[0], z: RS[1], y: SEATY, yaw: SY, sit: 1, llz: 0.06, lrz: 0.06 };
    const RIYA_STAND = [-1.7, 0.2];
    const riyaPourYaw = -PI / 2 - 0.1;
    this.tracks.riya = new Track([
      { t: 0, ...riyaBase, alx: -0.5, alz: 0.1, arx: -0.7, arz: 0.15, hy: -0.55, gx: -1, lean: 0.03, hr: -0.1, e: "happy" },
      { t: 2.6, hy: -0.6, e: "happy" },
      { t: 3.1, hy: 0.0, gx: 0, hr: 0, e: "surprised" },
      { t: 3.9, e: "shocked", lean: -0.02 },
      { t: 4.8, e: "annoyed", hy: 0.1, gx: 0.7, gy: 0.2 },
      { t: 8.0, hy: -0.1, gx: -0.2, e: "annoyed" },
      { t: 12.6, hy: -0.5, gx: -1, e: "worried" },
      { t: 16.0, hy: 0.1, gx: 0.4, e: "annoyed" },
      { t: 20.5, e: "annoyed", hy: 0.2, gx: 0.8, gy: 0.1 },
      { t: 22.0, alx: -0.95, alz: -0.9, arx: -0.95, arz: -0.9, e: "annoyed", hy: -0.4, gx: -0.5 },
      { t: 27.6, hy: -0.4 },
      { t: 28.0, lean: 0.12, hy: -0.35, gx: -0.8, e: "angry" },
      { t: 28.6, lean: 0.14, e: "yell", alx: -0.5, alz: 0.5 },
      { t: 30.3, e: "angry", lean: 0.05, alx: -0.95, alz: -0.9 },
      { t: 32.0, e: "shocked", hy: -0.4, lean: -0.02 },
      { t: 35.6, e: "annoyed", hy: 0.0, gx: 0.6 },
      { t: 38.0, hy: 0.3, gx: 1, gy: 0.1, e: "annoyed" },
      { t: 50.0, hy: 0.3, e: "annoyed" },
      { t: 54.0, hy: -0.2, gx: 0, e: "annoyed" },
      { t: 63.0, hy: -0.4, gx: -1, e: "annoyed" },
      { t: 70.0, hy: -0.4, e: "calm" },
      { t: 76.4, hy: -0.7, gx: -1, e: "smug" },
      { t: 85.0, hy: -0.1, gx: 0, e: "calm" },
      { t: 100.0, e: "calm", hy: 0.0 },
      { t: 100.6, lean: 0.35, sit: 1, alx: -0.2, alz: 0.1 },
      { t: 101.6, x: RS[0] + 0.3, z: RS[1] + 1.2, y: 3.0, sit: 0, lean: 0.0, yaw: 0.3, hy: 0, e: "calm", alx: -0.05, alz: 0.1, arx: -0.1, arz: 0.1 },
      { t: 102.1, x: 2.3, z: 2.0, yaw: 1.9, lin: true },
      { t: 103.0, x: RIYA_STAND[0], z: RIYA_STAND[1], yaw: riyaPourYaw, lin: true },
      { t: 103.4, lean: 0.28, hp: 0.35, gy: 1, arx: -1.35, arz: 0.15, alx: -0.4, alz: 0.1, e: "calm" },
      { t: 106.0, lean: 0.25, e: "calm" },
      { t: 107.0, lean: 0.0, arx: -0.7, hp: 0.0, hy: 0.4, gy: 0, e: "smug" },
    ], { ...riyaBase });
    // her walk is: stand 100.6→101.6, stride to table. patch keyframe times above (stand up then walk)
    // (note: line 'riya2' starts 102.6; she is pouring while speaking)

    // ---------------- GUARDS ----------------
    const GUARD1_END = [0.2, -0.7], GUARD2_END = [1.4, 0.6];
    const LEO_FINAL = [-3.3, -1.9];
    void LEO_FINAL;
    const g1ToLeo = Y(GUARD1_END[0], GUARD1_END[1], -3.4, -2.3, -1.6);
    const g2ToLeo = Y(GUARD2_END[0], GUARD2_END[1], -3.4, -2.3, -1.6);
    this.tracks.guard1 = new Track([
      { t: 0, x: 9, z: 25, y: 3, yaw: -1.9, alx: -0.9, alz: -0.6, arx: -0.1, arz: 0.1, e: "calm" },
      { t: 84.0, x: 9, z: 25, yaw: -1.9 },
      { t: 85.2, x: 4.5, z: 22.6, yaw: -2.6, lin: true },
      { t: 86.1, x: 0.4, z: 21.2, yaw: PI, lin: true },
      { t: 86.9, x: 0.0, z: 19.2, yaw: PI, lin: true },
      { t: 88.2, x: -0.1, z: 13.0, yaw: PI, lin: true },
      { t: 89.6, x: GUARD1_END[0], z: GUARD1_END[1], yaw: -2.9, lin: true },
      { t: 90.0, yaw: g1ToLeo + 0.0 },
      { t: 100.8, yaw: g1ToLeo, e: "calm" },
      { t: 104.0, yaw: g1ToLeo },
    ]);
    this.tracks.guard2 = new Track([
      { t: 0, x: 11, z: 25.4, y: 3, yaw: -1.9, alx: -0.1, alz: 0.1, arx: -0.1, arz: 0.1, e: "calm" },
      { t: 84.6, x: 11, z: 25.4, yaw: -1.9 },
      { t: 85.6, x: 5.8, z: 23.0, yaw: -2.6, lin: true },
      { t: 86.7, x: 0.9, z: 21.4, yaw: PI, lin: true },
      { t: 87.5, x: 0.7, z: 19.4, yaw: PI, lin: true },
      { t: 88.8, x: 0.6, z: 13.0, yaw: PI, lin: true },
      { t: 90.2, x: GUARD2_END[0], z: GUARD2_END[1], yaw: g2ToLeo, lin: true },
      { t: 91.0, yaw: g2ToLeo },
      { t: 104.0, yaw: g2ToLeo },
    ]);
    // guard 1 holds a tablet in the left hand across the chest; gestures lightly while speaking
    // (speaking handled procedurally)
    void bunBackYaw; void bunToRiya;
  }

  // ------------------------------------------------------------------ props
  buildProps() {
    const P = this.refs.props;
    const off = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => ({ p: [x, y, z], r: [rx, ry, rz] });
    const hide = [0, -30, 0];
    const shoesRest = { p: [SHOES_SPOT[0], 0, SHOES_SPOT[1]], r: [0, 0.35, 0] };
    const canRest = { p: [P.can.position.x, P.can.position.y, P.can.position.z], r: [0, 0, 0] };
    void canRest;
    this.props = {
      bagLeo: [
        { t: 0, kind: "hold", holder: "leo.R", off: off(0, -0.05, 0.1) },
        { t: 19.45, kind: "fly", dur: 0.45, arc: 0.4, p: [-1.8, 0.7, 18.2], r: [0, 0.5, 0] },
      ],
      bagB1: [
        { t: 0, kind: "hold", holder: "bunty.R", off: off(0, -0.05, 0.1) },
        { t: 20.0, kind: "fly", dur: 0.35, arc: 0.3, p: [0.9, 0.7, 17.6], r: [0, 0.3, 0] },
      ],
      bagB2: [
        { t: 0, kind: "hold", holder: "bunty.L", off: off(0, -0.05, 0.1) },
        { t: 20.05, kind: "fly", dur: 0.35, arc: 0.3, p: [1.6, 0.7, 17.0], r: [0, -0.4, 0.1] },
      ],
      keys: [
        { t: 0, kind: "hold", holder: "leo.L", off: off(0, -0.15, 0.1) },
        { t: 3.98, kind: "fly", dur: 0.22, arc: 0.25, p: [-2.55, 3.15, 17.4], r: [1.4, 0.4, 0.3] },
      ],
      card: [{ t: 0, kind: "hold", holder: "leo.T", off: off(0, 0.62, 0.55) },
        { t: 101.2, kind: "fly", dur: 0.5, arc: 0.2, toHold: { holder: "leo.L", off: off(0, -0.4, 0.3, 0.4, 0, 0) } }],
      can: [
        { t: 0, kind: "rest", p: [P.can.position.x, P.can.position.y, P.can.position.z], r: [0, 0, 0] },
        { t: 3.42, kind: "fly", dur: 0.55, arc: 1.2, p: [-1.8, 0.24, 0.6], r: [0, 0, 1.57] },
        { t: 3.97, kind: "fly", dur: 1.6, arc: 0, p: [0.6, 0.24, 2.2], r: [0, 1.0, 1.57] },
      ],
      shoes: [
        { t: 0, kind: "rest", ...shoesRest },
        { t: 51.6, kind: "fly", dur: 0.5, arc: 0.3, toHold: { holder: "bunty.R", off: off(0, -0.4, 0.2, 0.6, 0.0, 0) } },
        { t: 54.9, kind: "fly", dur: 0.18, arc: 0.0, p: [0.2, 0.2, 19.2], r: [0, 0.2, 0] },
        { t: 55.1, kind: "fly", dur: 1.0, arc: 0.0, p: [-0.9, 0.0, 23.4], r: [0, 1.5, 0] },
      ],
      phoneLeo: [
        { t: 0, kind: "rest", p: hide, r: [0, 0, 0] },
        { t: 46.5, kind: "fly", dur: 0.5, arc: 0.3, toHold: { holder: "leo.R", off: off(0, -0.95, 0.5, 1.95, PI, 0) } },
      ],
      phoneBunty: [
        { t: 0, kind: "rest", p: hide, r: [0, 0, 0] },
        { t: 20.6, kind: "fly", dur: 0.4, arc: 0.2, toHold: { holder: "bunty.R", off: off(0, -0.1, 0.4, 1.55, PI, 0) } },
        { t: 28.5, kind: "fly", dur: 0.5, arc: 0, p: hide, r: [0, 0, 0] },
      ],
      phoneKabir: [
        { t: 0, kind: "rest", p: hide, r: [0, 0, 0] },
        { t: 90.6, kind: "fly", dur: 0.6, arc: 0.3, toHold: { holder: "kabir.R", off: off(0, -0.95, 0.55, 1.45, 0, 0) } },
        { t: 99.6, kind: "fly", dur: 0.5, arc: 0.0, p: hide, r: [0, 0, 0] },
      ],
      tablet: [{ t: 0, kind: "hold", holder: "guard1.L", off: off(0.1, -0.1, 0.55, 1.25, 0, 0.0) }],
      bottle: [
        { t: 0, kind: "rest", p: [P.bottle.position.x, P.bottle.position.y, P.bottle.position.z], r: [0, 0, 0] },
        { t: 103.2, kind: "fly", dur: 0.45, arc: 0.3, toHold: { holder: "riya.R", off: off(0, -0.15, 0.5, 2.2, 0, 0) } },
        { t: 106.1, kind: "fly", dur: 0.5, arc: 0.2, p: [-3.3, 2.45, -0.5], r: [0, 0, 0] },
      ],
    };
    Object.keys(this.props).forEach((k) => { if (!P[k]) P[k] = new THREE.Object3D(); });
    this.precomputeProps();
  }

  setPoses(t: number) {
    const dtw = 0.04;
    for (const k in this.chars) {
      const c = this.chars[k], tr = this.tracks[k];
      const { p, e } = tr.at(t);
      const q = { ...p };
      const p2 = tr.at(t - dtw).p;
      const sp = Math.hypot(q.x - p2.x, q.z - p2.z) / dtw;
      if (sp > 0.6 && q.sit < 0.3) {
        const amp = Math.min(sp / 7, 1) * 0.95;
        const ph = t * 11;
        q.llx += Math.sin(ph) * amp; q.lrx -= Math.sin(ph) * amp;
        const sw = q.swing * amp * 0.6;
        // only swing arms that are hanging
        if (Math.abs(q.alx) < 0.5) q.alx -= Math.sin(ph) * sw;
        if (Math.abs(q.arx) < 0.5) q.arx += Math.sin(ph) * sw;
        q.y += Math.abs(Math.cos(ph)) * 0.08 * amp;
      }
      // breathing
      q.lean += Math.sin(t * 1.9 + k.length) * 0.008;
      // talk
      const line = this.speaking(k, t);
      let mouth = 0;
      if (line) {
        const s = Math.sin(t * 15.5 + k.length * 2);
        mouth = s > 0.35 ? 2 : s > -0.45 ? 1 : 0;
        const loud = e === "yell" ? 2.2 : 1;
        q.hp += Math.sin(t * 8.5) * 0.035 * loud; q.hy += Math.sin(t * 5.3) * 0.03 * loud;
        if (e === "yell") q.lean += Math.max(0, Math.sin(t * 7)) * 0.03;
        if (k === "guard1") { q.alx += Math.sin(t * 3.1) * 0.05; }
      }
      // trembling
      if (q.trem > 0.01) {
        const a = q.trem;
        q.alx += Math.sin(t * 43) * 0.045 * a; q.arx += Math.sin(t * 47 + 1) * 0.045 * a;
        q.alz += Math.sin(t * 39) * 0.03 * a; q.arz += Math.sin(t * 41) * 0.03 * a;
        q.hr += Math.sin(t * 37) * 0.035 * a; q.hy += Math.sin(t * 31) * 0.02 * a; q.lean += Math.sin(t * 29) * 0.02 * a;
        q.x += Math.sin(t * 53) * 0.015 * a;
      }
      const blink = ((t * 1.0 + k.length * 0.7) % 3.6) < 0.12;
      // Leo's frozen beat: tiny shake
      c.apply(q);
      const gaze = { gx: q.gx, gy: q.gy };
      c.setFace(e, gaze.gx, gaze.gy, mouth, blink);
      c.root.visible = true;
    }
  }

  speaking(char: string, t: number) {
    const w: Who = char === "guard1" ? "guard" : (char as Who);
    for (const l of LINES) if (l.who === w && t >= l.start && t <= l.end) return l;
    return null;
  }

  // transform of a prop at (hold) time
  holdXf(holder: string, off: { p?: number[]; r?: number[] } | undefined, t: number): Xf {
    this.setPoses(t);
    const h = this.holders[holder];
    h.updateWorldMatrix(true, false);
    const o = off ?? {};
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...((o.p ?? [0, 0, 0]) as [number, number, number])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...((o.r ?? [0, 0, 0]) as [number, number, number]))),
      new THREE.Vector3(1, 1, 1));
    m.premultiply(h.matrixWorld);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(p, q, s);
    return { p, q };
  }
  worldXf(p: number[], r: number[]): Xf {
    return { p: new THREE.Vector3(...(p as [number, number, number])), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r as [number, number, number]))) };
  }

  precomputeProps() {
    this.scene.updateMatrixWorld(true);
    for (const name in this.props) {
      const keys = this.props[name];
      keys.forEach((k, i) => {
        if (k.kind !== "fly") return;
        const prev = keys[i - 1];
        const ent: { s?: Xf; e?: Xf } = {};
        // start transform: end of previous key
        ent.s = this.endXf(name, prev, i - 1);
        ent.e = k.toHold ? this.holdXf(k.toHold.holder, k.toHold.off, k.t + (k.dur ?? 0.3)) : this.worldXf(k.p!, k.r ?? [0, 0, 0]);
        this.cache.set(k, ent);
      });
    }
  }
  endXf(name: string, k: PKey | undefined, idx: number): Xf {
    if (!k) return this.worldXf([0, -30, 0], [0, 0, 0]);
    if (k.kind === "hold") return this.holdXf(k.holder!, k.off, this.props[name][idx + 1]?.t ?? k.t);
    if (k.kind === "rest") return this.worldXf(k.p!, k.r ?? [0, 0, 0]);
    return this.cache.get(k)!.e!;
  }

  setProps(t: number) {
    const tmp = new THREE.Matrix4();
    void tmp;
    for (const name in this.props) {
      const keys = this.props[name]; const obj = this.refs.props[name];
      let i = 0;
      while (i < keys.length - 1 && t >= keys[i + 1].t) i++;
      let k = keys[i];
      if (t < keys[0].t) k = keys[0];
      let xf: Xf;
      if (k.kind === "hold") xf = this.holdXf(k.holder!, k.off, t);
      else if (k.kind === "rest") xf = this.worldXf(k.p!, k.r ?? [0, 0, 0]);
      else {
        const c = this.cache.get(k)!;
        const dur = k.dur ?? 0.3;
        const u = Math.min(1, Math.max(0, (t - k.t) / dur));
        if (u >= 1) {
          xf = k.toHold ? this.holdXf(k.toHold.holder, k.toHold.off, t) : c.e!;
        } else {
          const e = sm(u);
          const p = c.s!.p.clone().lerp(c.e!.p, e);
          p.y += Math.sin(u * PI) * (k.arc ?? 0);
          xf = { p, q: c.s!.q.clone().slerp(c.e!.q, e) };
        }
      }
      obj.position.copy(xf.p); obj.quaternion.copy(xf.q);
    }
  }

  // ------------------------------------------------------------------ whole-scene update
  update(t: number, lang: Lang) {
    const R = this.refs;
    if (lang !== this.lang || R.lang !== lang) {
      this.lang = lang; R.lang = lang; R.drawAC(lang); R.leoMode = ""; R.kabirMode = "";
    }
    this.setPoses(t);
    // door: closed → kicked open → held wider by Bunty
    const open = (a: number, b: number, from: number, to: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return lerp(from, to, sm(u)); };
    let ang = open(0.3, 1.2, 0, -1.48);
    ang = t > 54.3 ? open(54.3, 54.9, -1.48, -1.68) : ang;
    R.door.rotation.y = ang;
    this.setProps(t);

    // can lies on the floor after the clatter; make it roll along its length
    // flashlight
    const fOn = t >= 21.5 && t < 28.4;
    R.flash.visible = fOn;
    if (fOn) {
      const ph = this.refs.props.phoneBunty;
      R.flash.position.copy(ph.position);
      const kab = this.chars.kabir.root.position;
      R.flash.target.position.set(kab.x, 4.6, kab.z);
      R.flash.intensity = 70 * Math.min(1, (t - 21.5) / 0.08);
      R.flash.target.updateMatrixWorld();
    }
    // phone screens
    const leoMode = t < 61.0 ? "home" : t < 61.5 ? "ring" : "speaker";
    if (R.leoMode !== leoMode) { R.leoMode = leoMode; R.drawLeoPhone(lang, leoMode as never); }
    const kmode = t >= 93.2 && t < 99.6 ? "lease" : "lock";
    if (R.kabirMode !== kmode) { R.kabirMode = kmode; R.drawKabirPhone(lang, kmode as never); }
    // pour
    const pouring = t >= 103.8 && t < 105.6;
    R.pourStream.visible = pouring;
    R.glassFill.scale.y = Math.max(0.001, Math.min(1, (t - 103.9) / 1.6));
    R.glassFill.position.y = 1.91 + 0.1 + 0.3 * R.glassFill.scale.y;
    if (pouring) {
      const b = R.props.bottle;
      const top = new THREE.Vector3(0, 0.95, 0).applyQuaternion(b.quaternion).add(b.position);
      const gl = new THREE.Vector3(0.4, 2.5, 0.2); this.refs.scene.children.forEach(() => {});
      const glassW = new THREE.Vector3(-4.0, 2.4, -0.3);
      void gl;
      const mid = top.clone().add(glassW).multiplyScalar(0.5);
      R.pourStream.position.set(glassW.x, mid.y, glassW.z);
      const hgt = Math.max(0.1, top.y - 2.2);
      R.pourStream.scale.y = hgt;
      R.pourStream.position.set(glassW.x, 2.2 + hgt / 2, glassW.z);
    }
    { const kc = this.chars.kabir; if (kc.pullHand) kc.pullHand.visible = t >= 107.5 && t < 109.8; }
    void TREMBLE_STOP;
  }
}
