import * as THREE from "three";
import { V, clamp, lerp, sstep, rng, mat, bx, mesh, rbox, canvasTex, texKnit } from "./util";

// ====================== EXPRESSIONS ======================
export interface Expr {
  lx: number; ly: number; bl: number; by: number; bt: number; op: number; sm: number; mw: number; wd: number; sq: number;
}
const E = (o: Partial<Expr>): Expr => ({ lx: 0, ly: 0, bl: 0, by: 0, bt: 0, op: 0, sm: 0.1, mw: 1, wd: 0, sq: 0, ...o });
export const EXPR: Record<string, Expr> = {
  neutral: E({}),
  smile: E({ sm: 0.65, by: 0.1, sq: 0.15 }),
  grin: E({ sm: 0.95, op: 0.4, sq: 0.3, by: 0.15, mw: 1.15 }),
  smirk: E({ sm: 0.55, by: 0.15, bt: -0.25, sq: 0.2, mw: 0.9 }),
  worry: E({ by: 0.35, bt: 0.85, sm: -0.3, mw: 0.85 }),
  fear: E({ by: 0.85, bt: 0.9, wd: 0.85, op: 0.35, sm: -0.45 }),
  shock: E({ by: 0.95, wd: 1, op: 0.65, sm: -0.1, mw: 0.7 }),
  hurt: E({ by: 0.1, bt: 1, sm: -0.65, sq: 0.25, mw: 0.8 }),
  annoyed: E({ by: -0.45, bt: -0.8, sm: -0.2, sq: 0.4, mw: 0.9 }),
  offended: E({ by: -0.25, bt: -0.55, sm: -0.35, sq: 0.25, op: 0.12 }),
  guilty: E({ by: 0.15, bt: 0.75, sm: -0.45, sq: 0.2, mw: 0.8 }),
  warm: E({ sm: 0.5, by: 0.15, bt: 0.2, sq: 0.1 }),
  stern: E({ by: -0.2, bt: -0.3, sm: -0.2, mw: 0.9 }),
  tense: E({ by: 0.2, bt: 0.3, sm: -0.15, mw: 0.9 }),
  vale: E({ sm: 0.38, by: 0.05, mw: 0.92 }),
  tearful: E({ by: 0.3, bt: 1, sm: -0.7, wd: 0.2, sq: 0.1, mw: 0.75 }),
  joy: E({ sm: 1, op: 0.5, sq: 0.45, by: 0.3, mw: 1.2 }),
};
export function mixE(a: Expr, b: Expr, w: number): Expr {
  const o: any = {};
  for (const k in a) o[k] = lerp((a as any)[k], (b as any)[k], w);
  return o as Expr;
}
/** time-keyed expression blend: keys [time, presetName, amount?] */
export function exprAt(t: number, keys: [number, string, number?][]): Expr {
  const get = (k: [number, string, number?]) => mixE(EXPR.neutral, EXPR[k[1]], k[2] ?? 1);
  if (t <= keys[0][0]) return get(keys[0]);
  for (let i = 0; i < keys.length - 1; i++)
    if (t <= keys[i + 1][0]) return mixE(get(keys[i]), get(keys[i + 1]), sstep(keys[i][0], keys[i + 1][0], t));
  return get(keys[keys.length - 1]);
}

// ====================== SPEC ======================
export interface Spec {
  skin: string; hair: string; hairHi?: string;
  style: "messy" | "neat" | "short" | "long" | "bun" | "wavy";
  eye: string; top: string; topDark: string; pants: string; shoe: string;
  kind: "sweater" | "cardigan" | "suit" | "shirt" | "jacket";
  inner?: string; glove?: string; earrings?: boolean; mustache?: boolean; bandage?: boolean;
  seed: number; k?: number; detail?: boolean; pale?: boolean; dress?: boolean;
}

export const SPECS: Record<string, Spec> = {
  leo: { skin: "#e9b98f", hair: "#16120f", hairHi: "#3a342f", style: "messy", eye: "#3a2616", top: "#1f3a6e", topDark: "#16294f", pants: "#2a2c33", shoe: "#f4f4f2", kind: "sweater", seed: 1, bandage: true },
  bunty: { skin: "#d9a273", hair: "#241812", hairHi: "#4a3a2e", style: "short", eye: "#2c1b10", top: "#d9a521", topDark: "#a97c12", pants: "#25272d", shoe: "#f4f4f2", kind: "sweater", seed: 2 },
  mom: { skin: "#e3ae86", hair: "#2a1a14", hairHi: "#55392b", style: "bun", eye: "#3a2314", top: "#7a1e2c", topDark: "#561320", pants: "#2e2a34", shoe: "#4a3c36", kind: "cardigan", inner: "#e8dcc6", earrings: true, seed: 3 },
  vale: { skin: "#efe3d8", hair: "#1c1a1c", hairHi: "#4b4a50", style: "neat", eye: "#4d5a63", top: "#1c1d24", topDark: "#101116", pants: "#16171c", shoe: "#0c0c0e", kind: "suit", inner: "#f5f3ee", glove: "#f7f7f5", seed: 4, pale: true },
  dad: { skin: "#dca97d", hair: "#3a2418", hairHi: "#6b4a34", style: "wavy", eye: "#3b2a1a", top: "#2f7a3e", topDark: "#215a2d", pants: "#33373f", shoe: "#5a4636", kind: "shirt", mustache: true, seed: 5 },
};
const PAL = ["#e8b48a", "#c98d62", "#f0c9a5", "#a8714a", "#d9a273"];
const HAIRS = ["#16120f", "#3a2418", "#5b3a22", "#222", "#6a4a2a", "#7d5a38"];
const TOPS = ["#3f8f8f", "#c25f7a", "#6d8f3a", "#8a5fb0", "#d97c3a", "#4f6fb5", "#b8433a", "#7b8a96", "#e0c46a", "#3c6e5a"];
export function extraSpec(i: number, o: Partial<Spec> = {}): Spec {
  const r = rng(100 + i * 7);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const top = pick(TOPS);
  return {
    skin: pick(PAL), hair: pick(HAIRS), style: pick(["short", "long", "messy", "bun", "wavy", "neat"] as Spec["style"][]),
    eye: "#33231a", top, topDark: top, pants: pick(["#2c2f38", "#3b3a33", "#27333f", "#463a30"]), shoe: pick(["#f1f1ef", "#3a3a3c", "#6b4e3a"]),
    kind: pick(["sweater", "jacket", "shirt"] as Spec["kind"][]), seed: 20 + i, ...o,
  };
}

// ====================== FACE ======================
export function drawFace(ctx: CanvasRenderingContext2D, S: number, sp: Spec, e: Expr) {
  const u = S / 256;
  ctx.save();
  ctx.scale(u, u);
  ctx.fillStyle = sp.skin;
  ctx.fillRect(0, 0, 256, 256);
  const g = ctx.createRadialGradient(128, 150, 10, 128, 130, 150);
  g.addColorStop(0, "rgba(255,160,140,0.16)");
  g.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // nose
  ctx.fillStyle = "rgba(90,40,20,0.16)";
  ctx.beginPath(); ctx.moveTo(122, 128); ctx.lineTo(134, 128); ctx.lineTo(140, 152); ctx.quadraticCurveTo(128, 160, 116, 152); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(126, 118, 4, 20);
  if (sp.pale) { ctx.fillStyle = "rgba(70,60,90,0.12)"; ctx.beginPath(); ctx.ellipse(74, 134, 26, 8, 0, 0, 7); ctx.ellipse(182, 134, 26, 8, 0, 0, 7); ctx.fill(); }
  const lid = clamp(Math.max(e.bl, e.sq * 0.38));
  const lower = e.sq * 0.18;
  for (const s of [-1, 1]) {
    const ex = 128 + s * 54, ey = 112;
    const rx = 25, ry = 26 * (1 + e.wd * 0.28);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(ex, ey, rx, ry, 0, 0, 7); ctx.clip();
    ctx.fillStyle = "#f7f3ef"; ctx.fillRect(ex - 30, ey - 34, 60, 70);
    ctx.fillStyle = "rgba(120,80,70,0.18)"; ctx.fillRect(ex - 30, ey - 34, 60, 9);
    const ix = ex + e.lx * 10, iy = ey + e.ly * 8 + 1;
    ctx.fillStyle = sp.eye; ctx.beginPath(); ctx.arc(ix, iy, 15 + e.wd * 1.5, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.beginPath(); ctx.arc(ix, iy + 5, 9, 0, 3.14); ctx.fill();
    ctx.fillStyle = "#070707"; ctx.beginPath(); ctx.arc(ix, iy, 7.5 - e.wd, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ix - 5, iy - 6, 3.4, 0, 7); ctx.arc(ix + 4, iy + 3, 1.6, 0, 7); ctx.fill();
    // lids
    ctx.fillStyle = sp.skin;
    ctx.fillRect(ex - 30, ey - ry - 2, 60, (ry * 2 + 4) * lid * 0.52 + 2);
    ctx.fillRect(ex - 30, ey + ry - 2 * ry * lower, 60, 2 * ry * lower + 4);
    ctx.restore();
    // upper lid line
    const ly = ey - ry + ry * 2 * lid * 0.52;
    ctx.strokeStyle = "rgba(40,20,14,0.85)"; ctx.lineWidth = 4.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.ellipse(ex, ey, rx + 1, ry + 1, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    if (lid > 0.2) { ctx.beginPath(); ctx.moveTo(ex - rx, ly); ctx.quadraticCurveTo(ex, ly + 6 * lid, ex + rx, ly); ctx.stroke(); }
    // brow
    const by = 66 - e.by * 17 + e.sq * 4;
    const inner = by - e.bt * 13 * s * 0 - e.bt * 13;
    const outer = by + e.bt * 7;
    ctx.strokeStyle = sp.hair; ctx.lineWidth = sp.pale ? 8 : 10;
    ctx.beginPath();
    ctx.moveTo(128 + s * 14, inner + 1);
    ctx.quadraticCurveTo(128 + s * 52, Math.min(inner, outer) - 9, 128 + s * 86, outer + 3);
    ctx.stroke();
  }
  // mouth
  const mw = 30 * e.mw, my = 196;
  const cy = my - e.sm * 15, midy = my + e.sm * 7;
  const L = 128 - mw, R = 128 + mw;
  if (e.op > 0.05) {
    const bot = midy + e.op * 46;
    ctx.fillStyle = "#3b1214";
    ctx.beginPath(); ctx.moveTo(L, cy); ctx.quadraticCurveTo(128, midy - 6 + e.sm * 3, R, cy); ctx.quadraticCurveTo(128, bot + 14, L, cy); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = "#f4efe8"; ctx.fillRect(L, midy - 12, mw * 2, Math.min(14, e.op * 28));
    if (e.op > 0.3) { ctx.fillStyle = "#b5565b"; ctx.beginPath(); ctx.ellipse(128, bot + 4, mw * 0.55, 14, 0, 0, 7); ctx.fill(); }
    ctx.restore();
    ctx.strokeStyle = "#6a2b2e"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(L, cy); ctx.quadraticCurveTo(128, midy - 6 + e.sm * 3, R, cy); ctx.quadraticCurveTo(128, bot + 14, L, cy); ctx.stroke();
  } else {
    ctx.strokeStyle = "#6a2b2e"; ctx.lineWidth = 6.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(L, cy); ctx.quadraticCurveTo(128, midy + e.sm * 4, R, cy); ctx.stroke();
  }
  if (e.sm > 0.5) { ctx.strokeStyle = "rgba(90,40,30,0.35)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(L - 4, cy - 6, 9, -0.5, 1.2); ctx.stroke(); ctx.beginPath(); ctx.arc(R + 4, cy - 6, 9, 1.94, 3.6); ctx.stroke(); }
  if (sp.mustache) {
    ctx.fillStyle = sp.hair;
    ctx.beginPath(); ctx.moveTo(128, 168); ctx.quadraticCurveTo(96, 156, 76, 180); ctx.quadraticCurveTo(100, 176, 128, 176); ctx.quadraticCurveTo(156, 176, 180, 180); ctx.quadraticCurveTo(160, 156, 128, 168); ctx.fill();
  }
  ctx.restore();
}

// ====================== RIG ======================
const UP = 0.4, LO = 0.36, AN = 0.08, AU = 0.3, AL = 0.28, HAND = 0.1;
export interface ArmP { x: number; y: number; z: number; e: number; roll: number; grip: number; tgt?: THREE.Vector3; palm?: THREE.Vector3; out: number }
export interface LegP { h: number; k: number; z: number; a?: number }

const newArm = (side: number): ArmP => ({ x: 0.04, y: 0, z: side * 0.07, e: -0.12, roll: -side * 1.2, grip: 0.18, out: 0.45 });

let knitMap: THREE.Texture | null = null;
let blobTex: THREE.Texture | null = null;

export class Char {
  name: string;
  spec: Spec;
  root = new THREE.Group();
  pelvis = new THREE.Group();
  spine = new THREE.Group();
  head = new THREE.Group();
  sh: THREE.Group[] = []; el: THREE.Group[] = []; wr: THREE.Group[] = [];
  fingers: THREE.Group[][] = [[], []]; fingers2: THREE.Group[][] = [[], []]; thumbs: THREE.Group[] = [];
  palmPt: THREE.Object3D[] = [];
  hip: THREE.Group[] = []; knee: THREE.Group[] = []; ank: THREE.Group[] = [];
  faceTex: THREE.CanvasTexture;
  faceCtx: CanvasRenderingContext2D;
  faceKey = "";
  P: any;
  follow: (() => THREE.Vector3) | null = null;
  ghost = false;
  constructor(name: string, spec: Spec) {
    this.name = name;
    this.spec = spec;
    const sp = spec;
    knitMap ??= (() => { const t = texKnit(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 3); return t; })();
    const skin = mat(sp.skin, 0.62);
    const top = mat(sp.top, sp.kind === "suit" ? 0.78 : 0.95, 0, sp.kind === "suit" ? {} : { bumpMap: knitMap, bumpScale: 0.6 });
    const topD = mat(sp.topDark, 0.9);
    const pants = mat(sp.pants, 0.85);
    const shoeM = mat(sp.shoe, sp.kind === "suit" ? 0.3 : 0.55);
    const soleM = mat(sp.kind === "suit" ? "#080808" : "#d8d6d0", 0.8);
    const handM = sp.glove ? mat(sp.glove, 0.55) : skin;
    this.root.add(this.pelvis);
    this.root.name = name;
    blobTex ??= canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, "rgba(0,0,0,0.62)"); g.addColorStop(0.55, "rgba(0,0,0,0.28)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, false);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    blob.rotation.x = -Math.PI / 2; blob.position.y = 0.004; blob.renderOrder = 1; this.root.add(blob);
    // pelvis
    this.pelvis.add(bx(0.5, 0.2, 0.27, pants, 0, 0.02, 0, 0.04));
    this.pelvis.add(bx(0.51, 0.04, 0.275, mat("#1b1b1b", 0.5), 0, 0.1, 0, 0.01));
    // legs
    for (const s of [1, -1]) {
      const i = s > 0 ? 0 : 1;
      const hip = new THREE.Group(); hip.position.set(s * 0.125, -0.03, 0);
      hip.add(bx(0.21, UP, 0.235, pants, 0, -UP / 2 + 0.02, 0, 0.045));
      const knee = new THREE.Group(); knee.position.y = -UP;
      knee.add(bx(0.19, LO, 0.205, pants, 0, -LO / 2 + 0.01, 0, 0.04));
      if (sp.kind === "suit") knee.add(bx(0.01, LO * 0.95, 0.2, mat("#26272d", 0.8), 0, -LO / 2, 0, 0)); // crease
      const ank = new THREE.Group(); ank.position.y = -LO;
      ank.add(bx(0.2, 0.085, 0.31, shoeM, 0, -0.035, 0.05, 0.035));
      ank.add(bx(0.205, 0.025, 0.32, soleM, 0, -0.0675, 0.05, 0.01));
      if (sp.kind !== "suit") ank.add(bx(0.17, 0.04, 0.09, mat("#ffffff", 0.5), 0, -0.04, 0.16, 0.02));
      if (sp.kind === "sweater" || sp.kind === "jacket") ank.add(bx(0.205, 0.02, 0.04, mat(sp.top, 0.6), 0, -0.02, -0.08, 0.005)); // heel tab
      knee.add(ank); hip.add(knee); this.pelvis.add(hip);
      this.hip[i] = hip; this.knee[i] = knee; this.ank[i] = ank;
      if (sp.bandage && s > 0) {
        const b = new THREE.Group();
        for (let k = 0; k < 5; k++) b.add(mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.036, 14), mat(k % 2 ? "#ece6da" : "#f6f2ea", 0.95), 0, -0.1 + k * 0.032, 0));
        b.add(mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.01, 14), mat("#b9b2a2", 0.9), 0, -0.02, 0));
        knee.add(b); b.position.y = -LO + 0.02;
      }
    }
    // spine / torso
    this.spine.position.y = 0.06;
    this.pelvis.add(this.spine);
    this.spine.add(bx(0.54, 0.52, 0.285, top, 0, 0.26, 0, 0.05));
    this.spine.add(bx(0.555, 0.07, 0.3, topD, 0, 0.03, 0, 0.02)); // hem
    this.spine.add(bx(0.01, 0.5, 0.29, topD, 0.27, 0.26, 0, 0)); // side seams
    this.spine.add(bx(0.01, 0.5, 0.29, topD, -0.27, 0.26, 0, 0));
    this.spine.add(bx(0.2, 0.07, 0.17, skin, 0, 0.55, 0, 0.03)); // neck
    this.spine.add(bx(0.27, 0.05, 0.22, topD, 0, 0.51, 0, 0.02)); // collar
    if (sp.kind === "cardigan") {
      this.spine.add(bx(0.17, 0.5, 0.012, mat(sp.inner!, 0.9), 0, 0.26, 0.145, 0));
      for (let k = 0; k < 4; k++) this.spine.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 10), mat("#2a1a14", 0.4), 0.0 + 0.07, 0.08 + k * 0.11, 0.152).rotateX(Math.PI / 2));
      this.spine.add(bx(0.03, 0.5, 0.018, topD, 0.1, 0.26, 0.145, 0.005));
      this.spine.add(bx(0.03, 0.5, 0.018, topD, -0.1, 0.26, 0.145, 0.005));
    }
    if (sp.kind === "suit") {
      this.spine.add(bx(0.15, 0.36, 0.012, mat(sp.inner!, 0.7), 0, 0.33, 0.146, 0));
      this.spine.add(bx(0.045, 0.3, 0.016, mat("#2a2a30", 0.5), 0, 0.31, 0.152, 0.004)); // tie
      for (const s of [1, -1]) {
        const l = bx(0.075, 0.34, 0.02, topD, s * 0.095, 0.33, 0.15, 0.006); l.rotation.z = -s * 0.18; this.spine.add(l);
      }
      this.spine.add(bx(0.05, 0.025, 0.01, mat("#fff", 0.6), -0.17, 0.36, 0.148, 0)); // pocket square
      this.spine.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 10), mat("#9a9aa2", 0.3, 0.9), 0.0, 0.08, 0.152).rotateX(Math.PI / 2));
      this.spine.add(bx(0.545, 0.06, 0.29, topD, 0, 0.0, 0, 0.02));
    }
    if (sp.kind === "shirt") {
      this.spine.add(bx(0.04, 0.5, 0.016, topD, 0, 0.26, 0.148, 0.004));
      for (let k = 0; k < 4; k++) this.spine.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 10), mat("#e8e6dc", 0.4), 0, 0.1 + k * 0.1, 0.158).rotateX(Math.PI / 2));
      this.spine.add(bx(0.13, 0.04, 0.08, topD, 0.06, 0.52, 0.09, 0.01)); this.spine.add(bx(0.13, 0.04, 0.08, topD, -0.06, 0.52, 0.09, 0.01));
    }
    // arms
    for (const s of [1, -1]) {
      const i = s > 0 ? 0 : 1;
      const sh = new THREE.Group(); sh.position.set(s * 0.355, 0.46, 0);
      sh.add(bx(0.185, AU, 0.185, top, 0, -AU / 2 + 0.03, 0, 0.05));
      sh.add(bx(0.19, 0.02, 0.19, topD, 0, 0.03, 0, 0.008)); // shoulder seam
      const el = new THREE.Group(); el.position.y = -AU;
      el.add(bx(0.17, AL, 0.17, top, 0, -AL / 2 + 0.01, 0, 0.04));
      const wr = new THREE.Group(); wr.position.y = -AL;
      const cuff = bx(0.178, 0.045, 0.178, sp.kind === "suit" ? mat(sp.inner!, 0.7) : topD, 0, 0.005, 0, 0.012);
      el.add(cuff); cuff.position.y = -AL + 0.025;
      if (sp.kind === "suit") {
        const cl = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), mat("#c9cbd2", 0.2, 1), s * 0.092, -AL + 0.03, 0.02); cl.rotation.z = Math.PI / 2; el.add(cl);
        el.add(bx(0.18, 0.05, 0.18, topD, 0, -AL + 0.065, 0, 0.012));
      }
      // hand
      const hand = new THREE.Group();
      hand.add(bx(0.125, 0.085, 0.065, handM, 0, -0.045, 0, 0.022));
      const hs = sp.detail === false;
      if (!hs) {
        for (let f = 0; f < 4; f++) {
          const fg = new THREE.Group(); fg.position.set(-0.047 + f * 0.0313, -0.085, 0.0);
          const len = f === 1 || f === 2 ? 0.05 : 0.044;
          fg.add(bx(0.028, len, 0.03, handM, 0, -len / 2, 0, 0.01));
          const f2 = new THREE.Group(); f2.position.y = -len;
          f2.add(bx(0.026, len * 0.85, 0.028, handM, 0, -len * 0.42, 0, 0.01));
          fg.add(f2); hand.add(fg);
          this.fingers[i].push(fg); this.fingers2[i].push(f2);
        }
        const th = new THREE.Group(); th.position.set(s * 0.068, -0.03, 0.012);
        th.add(bx(0.032, 0.055, 0.034, handM, 0, -0.025, 0, 0.012));
        const th2 = new THREE.Group(); th2.position.y = -0.05;
        th2.add(bx(0.028, 0.04, 0.03, handM, 0, -0.018, 0, 0.01)); th.add(th2);
        hand.add(th); this.thumbs[i] = th;
      }
      wr.add(hand);
      const pp = new THREE.Object3D(); pp.position.set(0, -0.06, 0.045); wr.add(pp); this.palmPt[i] = pp;
      el.add(wr); sh.add(el); this.spine.add(sh);
      this.sh[i] = sh; this.el[i] = el; this.wr[i] = wr;
    }
    // head
    this.head.position.y = 0.52;
    this.spine.add(this.head);
    this.head.add(bx(0.375, 0.375, 0.375, skin, 0, 0.2, 0, 0.07));
    for (const s of [1, -1]) {
      this.head.add(bx(0.04, 0.085, 0.05, skin, s * 0.195, 0.19, 0, 0.015));
      if (sp.earrings) this.head.add(mesh(new THREE.SphereGeometry(0.016, 10, 8), mat("#d6d9de", 0.2, 1), s * 0.202, 0.135, 0.0));
    }
    const fcv = document.createElement("canvas");
    fcv.width = fcv.height = sp.detail === false ? 128 : 256;
    this.faceCtx = fcv.getContext("2d")!;
    this.faceTex = new THREE.CanvasTexture(fcv);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceTex.anisotropy = 4;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.372, 0.372), new THREE.MeshStandardMaterial({ map: this.faceTex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    face.position.set(0, 0.2, 0.1885); face.receiveShadow = true; this.head.add(face);
    this.buildHair();
    this.P = this.freshPose();
    this.drawFaceNow(EXPR.neutral);
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; } });
  }

  buildHair() {
    const sp = this.spec, r = rng(sp.seed * 31 + 7);
    const hm = mat(sp.hair, 0.42, 0.05), hh = mat(sp.hairHi ?? sp.hair, 0.3, 0.1);
    const H = this.head, cy = 0.2;
    H.add(bx(0.4, 0.13, 0.4, hm, 0, cy + 0.165, -0.005, 0.05));
    H.add(bx(0.4, 0.3, 0.11, hm, 0, cy + 0.06, -0.15, 0.05));
    for (const s of [1, -1]) H.add(bx(0.045, 0.17, 0.3, hm, s * 0.195, cy + 0.1, -0.04, 0.02));
    const strand = (len: number, w: number) => new THREE.CylinderGeometry(w * 0.15, w, len, 5);
    const add = (n: number, lmin: number, lmax: number, w: number, spread: number, hiP: number) => {
      for (let i = 0; i < n; i++) {
        const az = r() * Math.PI * 2, el = 0.35 + r() * 1.1 * spread;
        const d = V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
        if (d.z > 0.55 && d.y < 0.7) continue;
        const len = lmin + r() * (lmax - lmin);
        const m = new THREE.Mesh(strand(len, w), r() < hiP ? hh : hm);
        m.position.set(d.x * 0.2, cy + d.y * 0.2, d.z * 0.2).add(d.clone().multiplyScalar(len * 0.4));
        m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().add(V((r() - 0.5) * 0.4, (r() - 0.3) * 0.3, (r() - 0.5) * 0.4)).normalize());
        m.castShadow = true; H.add(m);
      }
    };
    const fringe = (n: number, w: number, drop: number) => {
      for (let i = 0; i < n; i++) {
        const x = -0.17 + (0.34 * i) / (n - 1);
        const m = bx(w, drop + r() * 0.03, 0.035, r() < 0.2 ? hh : hm, x, cy + 0.185 - drop / 2 + 0.01, 0.195, 0.01);
        m.rotation.z = (r() - 0.5) * 0.35; m.rotation.x = -0.12 - r() * 0.12; H.add(m);
      }
    };
    switch (sp.style) {
      case "messy": add(28, 0.1, 0.2, 0.034, 1, 0.22); fringe(7, 0.06, 0.07); for (let i = 0; i < 4; i++) { const m = bx(0.05, 0.1, 0.04, hm, -0.15 + i * 0.1, cy + 0.2, 0.2, 0.01); m.rotation.z = (i - 1.5) * 0.4; m.rotation.x = -0.4; H.add(m); } break;
      case "short": add(16, 0.05, 0.1, 0.03, 0.8, 0.25); fringe(6, 0.07, 0.05); break;
      case "neat": {
        H.add(bx(0.41, 0.05, 0.4, hm, 0, cy + 0.215, 0.0, 0.02));
        const sw = bx(0.22, 0.07, 0.06, hm, -0.08, cy + 0.185, 0.195, 0.02); sw.rotation.z = 0.28; H.add(sw);
        const sw2 = bx(0.2, 0.05, 0.05, hh, -0.04, cy + 0.2, 0.2, 0.02); sw2.rotation.z = 0.2; H.add(sw2);
        for (let i = 0; i < 9; i++) { const m = bx(0.03, 0.01, 0.3, i % 3 ? hm : hh, -0.17 + i * 0.043, cy + 0.222, 0.0, 0.004); H.add(m); }
        break;
      }
      case "long": add(10, 0.05, 0.09, 0.03, 0.7, 0.3); fringe(6, 0.08, 0.06); for (const s of [1, -1]) { H.add(bx(0.07, 0.42, 0.11, hm, s * 0.19, cy - 0.12, -0.04, 0.03)); H.add(bx(0.4, 0.38, 0.09, hm, 0, cy - 0.1, -0.18, 0.04)); } break;
      case "bun": add(8, 0.05, 0.08, 0.03, 0.7, 0.3); fringe(5, 0.09, 0.06); H.add(mesh(new THREE.SphereGeometry(0.1, 14, 12), hm, 0, cy + 0.2, -0.19)); H.add(bx(0.4, 0.32, 0.08, hm, 0, cy - 0.0, -0.17, 0.03)); H.add(mesh(new THREE.TorusGeometry(0.098, 0.012, 6, 16), mat("#7a1e2c", 0.7), 0, cy + 0.2, -0.19).rotateX(Math.PI / 2)); break;
      case "wavy": add(22, 0.07, 0.13, 0.036, 0.9, 0.25); fringe(6, 0.07, 0.065); break;
    }
  }

  freshPose() {
    return {
      x: 0, y: 0, z: 0, yaw: 0, k: 1,
      hipY: null as number | null, lift: 0, sway: 0, swayZ: 0,
      lean: 0, twist: 0, roll: 0, pYaw: 0,
      hy: 0, hp: 0, hr: 0,
      arm: [newArm(1), newArm(-1)] as ArmP[],
      leg: [{ h: 0, k: 0.02, z: 0.03 }, { h: 0, k: 0.02, z: -0.03 }] as LegP[],
      expr: { ...EXPR.neutral } as Expr,
      eyeT: null as THREE.Vector3 | null, headT: null as THREE.Vector3 | null, headFollow: 0.65,
      talk: 0, breath: 1, noBlink: false, limp: 0, t: 0, ghost: 0,
    };
  }
  reset() { this.P = this.freshPose(); this.follow = null; }

  place(x: number, z: number, yaw: number, y = 0) { const P = this.P; P.x = x; P.z = z; P.yaw = yaw; P.y = y; return this; }
  face(name: string, amt = 1) { this.P.expr = mixE(EXPR.neutral, EXPR[name], amt); return this; }
  faceMix(a: string, b: string, w: number) { this.P.expr = mixE(EXPR[a], EXPR[b], w); return this; }
  arm(i: number, x: number, z: number, e: number, roll?: number, y = 0) { const a = this.P.arm[i]; a.x = x; a.z = z; a.e = e; a.y = y; if (roll !== undefined) a.roll = roll; a.tgt = undefined; return this; }
  reach(i: number, tgt: THREE.Vector3, grip = 0.2, palm?: THREE.Vector3, out = 0.45) { const a = this.P.arm[i]; a.tgt = tgt; a.grip = grip; a.palm = palm; a.out = out; return this; }
  grip(i: number, g: number) { this.P.arm[i].grip = g; return this; }
  sitOn(seatTop: number) { const P = this.P; P.hipY = seatTop + 0.11 + 0.02; P.leg[0] = { h: 1.48, k: 1.48, z: 0.03 }; P.leg[1] = { h: 1.48, k: 1.48, z: -0.03 }; return this; }
  stance(i: number, h: number, k: number, z = 0.03) { this.P.leg[i] = { h, k, z }; return this; }
  gaze(eye: THREE.Vector3, head?: THREE.Vector3, follow = 0.65) { this.P.eyeT = eye; this.P.headT = head ?? eye; this.P.headFollow = follow; return this; }

  /** locomotion: dist travelled so far, speed m/s */
  gait(dist: number, speed: number, run = 0) {
    const P = this.P, A0 = lerp(0.5, 0.88, run);
    const amp = clamp(Math.pow(speed / lerp(1.35, 3.4, run), 0.7), 0, 1.12);
    const A = A0 * amp, ph = dist / (0.535 * Math.sin(A0));
    const lm = 1 - P.limp * 0.45;
    for (let i = 0; i < 2; i++) {
      const p = ph + i * Math.PI, s = Math.sin(p), c = Math.cos(p);
      const f = i === 0 ? lm : 1;
      P.leg[i] = { h: A * s * f + 0.03, k: (0.1 + (0.95 + run * 0.6) * Math.max(0, c)) * amp * f + 0.02, z: (i ? -1 : 1) * 0.03 };
      const sw = -A * s * (0.62 + run * 0.35);
      P.arm[i] = { ...P.arm[i], x: sw, z: (i ? -1 : 1) * (0.07 + run * 0.05), e: -0.18 - run * 1.2 - Math.max(0, -sw) * 0.5, roll: P.arm[i].roll, tgt: undefined };
    }
    P.lean += run * 0.22 * amp + 0.03 * amp;
    P.twist += Math.sin(ph) * 0.1 * amp;
    P.roll += Math.cos(ph * 2) * 0.012 * amp;
    return this;
  }
  headPos(out = new THREE.Vector3()) { this.head.getWorldPosition(out); const s = this.root.scale.y; out.y += 0.2 * s; return out; }
  chestPos(out = new THREE.Vector3()) { this.spine.getWorldPosition(out); out.y += 0.35 * this.root.scale.y; return out; }
  palm(i: number, out = new THREE.Vector3()) { return this.palmPt[i].getWorldPosition(out); }
  /** world position helper for a point in char-local space (before update — uses P) */
  localToWorld(x: number, y: number, z: number, out = new THREE.Vector3()) {
    const P = this.P, c = Math.cos(P.yaw), s = Math.sin(P.yaw), k = this.baseK();
    return out.set(P.x + (x * c + z * s) * k, P.y + y * k, P.z + (-x * s + z * c) * k);
  }
  baseK() { return this.P.k; }

  drawFaceNow(e: Expr) {
    const sz = this.faceCtx.canvas.width;
    drawFace(this.faceCtx, sz, this.spec, e);
    this.faceTex.needsUpdate = true;
  }

  private tmp = new THREE.Vector3();
  private q1 = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();

  update(t: number) {
    const P = this.P, sp = this.spec;
    if (!this.root.visible) return;
    if (this.follow) { const f = this.follow(); P.x = f.x; P.y = f.y; P.z = f.z; }
    const seed = sp.seed * 1.7;
    // ----- idle life -----
    const br = P.breath, bph = t * 1.9 * br + seed;
    const bre = Math.sin(bph);
    this.root.position.set(P.x, P.y, P.z);
    this.root.rotation.set(0, P.yaw, 0);
    this.root.scale.setScalar(P.k);
    // legs
    const D = (l: LegP) => UP * Math.cos(l.h) + (LO + AN) * Math.cos(l.h - l.k);
    const hy = P.hipY ?? Math.max(D(P.leg[0]), D(P.leg[1])) - P.lift;
    this.pelvis.position.set(P.sway + Math.sin(t * 0.45 + seed) * 0.008 * (P.hipY ? 0 : 1), hy, P.swayZ);
    this.pelvis.rotation.set(0, P.pYaw, Math.sin(t * 0.37 + seed) * 0.008 + P.roll * 0.4);
    for (let i = 0; i < 2; i++) {
      const l = P.leg[i];
      this.hip[i].rotation.set(-l.h, 0, l.z + (i ? -1 : 1) * (P.hipY ? 0.02 : 0));
      this.knee[i].rotation.x = l.k;
      this.ank[i].rotation.x = l.a ?? l.h - l.k;
    }
    // spine
    this.spine.rotation.set(P.lean + bre * 0.006, P.twist, P.roll * 0.6);
    this.spine.scale.set(1 + bre * 0.008, 1 + bre * 0.012, 1 + bre * 0.012);
    // head / gaze
    this.root.updateMatrixWorld(true);
    let hy2 = P.hy, hp2 = P.hp, ex = 0, ey = 0;
    if (P.eyeT) {
      const inv = new THREE.Matrix4().copy(this.spine.matrixWorld).invert();
      const yp = (target: THREE.Vector3) => {
        const l = target.clone().applyMatrix4(inv).sub(V(0, 0.72, 0));
        return [Math.atan2(l.x, l.z), Math.atan2(l.y, Math.hypot(l.x, l.z))];
      };
      const [ye, pe] = yp(P.eyeT);
      const [yh, ph] = yp(P.headT ?? P.eyeT);
      hy2 += clamp(yh * P.headFollow, -1.0, 1.0);
      hp2 += clamp(-ph * P.headFollow, -0.5, 0.5);
      ex = clamp((ye - (hy2 - P.hy)) / 0.42, -1, 1);
      const appliedPitch = -(hp2 - P.hp);
      ey = clamp(-(pe - appliedPitch) / 0.34, -1, 1);
    }
    this.head.rotation.set(hp2 + P.talk * Math.sin(t * 6.1 + seed) * 0.025 + Math.sin(t * 0.8 + seed) * 0.01, hy2 + Math.sin(t * 0.55 + seed * 2) * 0.012, P.hr);
    // arms
    this.spine.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) this.solveArm(i);
    this.setGrip(0, P.arm[0].grip); this.setGrip(1, P.arm[1].grip);
    // ----- face -----
    let e: Expr = { ...P.expr };
    if (sp.kind === "suit") e = { ...mixE(e, EXPR.vale, 0.85) };
    const per = 2.5 + (seed % 1.7), phs = (t + seed * 7.3) % per;
    const blink = !P.noBlink && phs < 0.15 ? Math.sin((Math.PI * phs) / 0.15) : 0;
    const talk = P.talk * (sp.kind === "suit" ? 0.35 : 1);
    const tf = Math.abs(Math.sin(t * 13 + seed) * Math.sin(t * 5.3 + seed * 3)) * 0.55 + 0.12;
    e.bl = Math.max(e.bl, blink);
    e.op = clamp(e.op + talk * tf, 0, 1);
    e.mw *= 1 - talk * 0.18 * Math.sin(t * 9 + seed);
    e.lx = clamp(e.lx + ex + Math.sin(t * 0.9 + seed) * 0.05, -1, 1);
    e.ly = clamp(e.ly + ey, -1, 1);
    const key = [e.lx, e.ly, e.bl, e.by, e.bt, e.op, e.sm, e.mw, e.wd, e.sq].map((v) => Math.round(v * 40)).join(",");
    if (key !== this.faceKey) { this.faceKey = key; this.drawFaceNow(e); }
  }

  private solveArm(i: number) {
    const P = this.P, A: ArmP = P.arm[i], sh = this.sh[i], el = this.el[i], wr = this.wr[i];
    const side = i === 0 ? 1 : -1;
    if (!A.tgt) {
      sh.rotation.set(-A.x, A.y, A.z);
      el.rotation.set(-A.e, 0, 0);
      wr.rotation.set(0, A.roll, 0);
      return;
    }
    const spineInv = this.q1;
    void spineInv;
    const tl = this.spine.worldToLocal(this.tmp.copy(A.tgt));
    const d = tl.clone().sub(sh.position);
    const dn0 = d.clone().normalize();
    d.addScaledVector(dn0, -HAND * 0.92);
    let Ld = d.length();
    const maxL = AU + AL - 0.004, minL = 0.08;
    Ld = clamp(Ld, minL, maxL);
    const dn = d.normalize();
    const ce = clamp((Ld * Ld - AU * AU - AL * AL) / (2 * AU * AL), -1, 1);
    const e = -Math.acos(ce); // bends forearm forward
    const w0 = V(0, -AU - AL * Math.cos(e), -AL * Math.sin(e)).normalize();
    const Q = new THREE.Quaternion().setFromUnitVectors(w0, dn);
    const tw = new THREE.Quaternion().setFromAxisAngle(dn, A.out * side * 1.0);
    sh.quaternion.copy(tw.multiply(Q));
    el.rotation.set(e, 0, 0);
    wr.rotation.set(0, 0, 0);
    if (A.palm) {
      sh.updateMatrixWorld(true);
      const ep = el.getWorldPosition(new THREE.Vector3()), wp = wr.getWorldPosition(new THREE.Vector3());
      const ax = wp.sub(ep).normalize();
      const eq = el.getWorldQuaternion(this.q2);
      const p = V(0, 0, 1).applyQuaternion(eq);
      const dd = A.palm.clone().normalize();
      p.addScaledVector(ax, -p.dot(ax)).normalize();
      dd.addScaledVector(ax, -dd.dot(ax)).normalize();
      const ang = Math.atan2(ax.dot(p.clone().cross(dd)), p.dot(dd));
      wr.rotation.y = -ang;
    } else wr.rotation.y = A.roll;
  }

  setGrip(i: number, g: number) {
    const pointing = !!this.P.arm[i].point, idx = i === 0 ? 3 : 0;
    for (let f = 0; f < this.fingers[i].length; f++) {
      const stag = 1 + (f === 3 ? -0.08 : 0);
      const gg = pointing && f === idx ? 0.02 : g;
      this.fingers[i][f].rotation.x = -gg * 1.35 * stag;
      this.fingers2[i][f].rotation.x = -gg * 1.45 * stag;
    }
    const th = this.thumbs[i];
    if (th) { const s = i === 0 ? 1 : -1; th.rotation.z = -s * (0.25 + g * 0.55); th.rotation.x = -g * 0.5; }
  }

  makeGhost(op: number) {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        const mm = (m.material as THREE.Material).clone();
        mm.transparent = true; (mm as any).opacity = op; mm.depthWrite = false;
        m.material = mm; m.castShadow = false;
      }
    });
    this.ghost = true;
  }
}

/** The family photograph — drawn with the very same face renderer & specs as the 3D models. */
export function familyPhoto(w = 640, h = 480) {
  return canvasTex(w, h, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#c9b79a"); bg.addColorStop(1, "#8f7a5c");
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = "#6e8a5a"; c.fillRect(0, h * 0.72, w, h * 0.28);
    const person = (sp: Spec, cx: number, base: number, sc: number, expr: Expr, bodyH = 1) => {
      const hw = 150 * sc;
      c.fillStyle = sp.pants; c.fillRect(cx - hw * 0.5, base - 80 * sc, hw, 80 * sc);
      c.fillStyle = sp.top; c.fillRect(cx - hw * 0.65, base - 80 * sc - 140 * sc * bodyH, hw * 1.3, 140 * sc * bodyH + 6);
      c.fillStyle = sp.topDark; c.fillRect(cx - hw * 0.65, base - 80 * sc - 140 * sc * bodyH, hw * 1.3, 14 * sc);
      c.fillStyle = sp.skin; c.fillRect(cx - hw * 0.1, base - 80 * sc - 150 * sc * bodyH, hw * 0.2, 14 * sc);
      const top = base - 80 * sc - 140 * sc * bodyH - hw * 1.0;
      const tmp = document.createElement("canvas"); tmp.width = tmp.height = 256;
      drawFace(tmp.getContext("2d")!, 256, sp, expr);
      c.fillStyle = sp.hair; c.fillRect(cx - hw * 0.55, top - 12 * sc, hw * 1.1, hw * 0.34);
      c.drawImage(tmp, cx - hw * 0.5, top + hw * 0.08, hw, hw * 0.92);
      c.fillStyle = sp.hair; c.fillRect(cx - hw * 0.5, top + 2 * sc, hw * 0.12, hw * 0.4); c.fillRect(cx + hw * 0.38, top + 2 * sc, hw * 0.12, hw * 0.4);
    };
    person(SPECS.mom, w * 0.3, h * 0.92, 1.08, EXPR.smile);
    person(SPECS.dad, w * 0.7, h * 0.92, 1.12, EXPR.grin);
    person({ ...SPECS.leo, bandage: false }, w * 0.5, h * 0.95, 0.62, EXPR.joy, 0.9);
    c.strokeStyle = "rgba(0,0,0,0.25)"; c.lineWidth = 14; c.strokeRect(0, 0, w, h);
  });
}

export { rbox };
