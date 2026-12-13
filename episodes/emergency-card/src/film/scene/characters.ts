/**
 * Blocky, Roblox-inspired characters. Original geometry: modelled noses, ears, mouth, rectangular eyes with
 * independent lids / brows / pupils, designed hair, articulated shoulder-elbow-wrist and block fingers.
 * Everything here is *construction*; animation values come from timeline/poses.ts via applyBody/applyFace/applyHand.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { V3 } from "../math";

const gcache = new Map<string, THREE.BufferGeometry>();
export function geo(w: number, h: number, d: number, r = 0.012) {
  const k = [w, h, d, r].join(",");
  let g = gcache.get(k);
  if (!g) {
    const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    g = rr < 0.0015 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, rr);
    gcache.set(k, g);
  }
  return g;
}
export function box(parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, r = 0.01, rot?: V3, shadow = true) {
  const m = new THREE.Mesh(geo(w, h, d, r), mat);
  m.position.set(x, y, z); if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}

export interface CharSpec {
  id: "leo" | "kabir" | "riya"; skin: string; hair: string; top: string; topDark: string; accent: string; lips: string;
  pos: V3; yaw: number;
}
export interface EyeRig { white: THREE.Mesh; pupil: THREE.Mesh; lidTop: THREE.Mesh; lidBot: THREE.Mesh; x: number }
export interface HandRig { group: THREE.Group; fingers: { p1: THREE.Group; p2: THREE.Group }[]; thumb: { p1: THREE.Group; p2: THREE.Group }; side: number; contact: THREE.Vector3 }
export interface Rig {
  spec: CharSpec; root: THREE.Group; torsoPivot: THREE.Group; headPivot: THREE.Group; torso: THREE.Mesh;
  eyes: EyeRig[]; brows: THREE.Mesh[];
  mouth: { cavity: THREE.Mesh; teeth: THREE.Mesh; upper: THREE.Mesh; lower: THREE.Mesh; cornerL: THREE.Mesh; cornerR: THREE.Mesh };
  upper: Record<"L" | "R", THREE.Group>; fore: Record<"L" | "R", THREE.Group>; elbow: Record<"L" | "R", THREE.Mesh>;
  hands: Record<"L" | "R", HandRig>; shoulder: Record<"L" | "R", V3>;
  skinMat: THREE.Material;
}

export const ARM = { upper: 0.32, fore: 0.30 };
const HEAD = { w: 0.36, h: 0.38, d: 0.34 };

const clothMat = (c: string, rough = 0.9) => new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: 0, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color(c).lerp(new THREE.Color("#ffffff"), 0.12) });
const matte = (c: string, rough = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0 });

export function buildCharacter(spec: CharSpec): Rig {
  const skin = matte(spec.skin, 0.78); const skinShade = matte(new THREE.Color(spec.skin).multiplyScalar(0.72).getStyle(), 0.8);
  const hairM = new THREE.MeshStandardMaterial({ color: spec.hair, roughness: 0.55, metalness: 0.05 });
  const top = clothMat(spec.top); const topDark = clothMat(spec.topDark); const accent = clothMat(spec.accent, 0.85);
  const dark = matte("#171211", 0.6); const lipM = matte(spec.lips, 0.5);
  const white = new THREE.MeshStandardMaterial({ color: "#f5f3ee", roughness: 0.35 });
  const pants = clothMat(spec.id === "leo" ? "#2b2f3a" : spec.id === "kabir" ? "#26262b" : "#1f2a33"); const shoe = matte("#14100e", 0.45);

  const root = new THREE.Group(); root.position.set(...spec.pos); root.rotation.y = spec.yaw;
  // ---------- seat: hips + legs ----------
  box(root, 0.46, 0.17, 0.3, pants, 0, 0.53, 0.0, 0.03);
  for (const s of [-1, 1]) {
    box(root, 0.19, 0.15, 0.46, pants, s * 0.13, 0.53, 0.25, 0.03);
    box(root, 0.17, 0.5, 0.17, pants, s * 0.13, 0.27, 0.46, 0.03);
    box(root, 0.18, 0.08, 0.27, shoe, s * 0.13, 0.04, 0.54, 0.03);
  }
  // ---------- torso ----------
  const torsoPivot = new THREE.Group(); torsoPivot.position.set(0, 0.55, 0); root.add(torsoPivot);
  const torso = box(torsoPivot, 0.5, 0.54, 0.27, top, 0, 0.27, 0, 0.022);
  const hem = box(torsoPivot, 0.51, 0.045, 0.28, topDark, 0, 0.03, 0, 0.012);
  void hem;
  const shoulder: Record<"L" | "R", V3> = { L: [0.31, 0.46, 0], R: [-0.31, 0.46, 0] };
  for (const s of [-1, 1]) { box(torsoPivot, 0.12, 0.13, 0.19, top, s * 0.3, 0.46, 0, 0.03); box(torsoPivot, 0.006, 0.13, 0.19, topDark, s * 0.239, 0.46, 0, 0.001); }
  // neck
  box(torsoPivot, 0.13, 0.08, 0.12, skinShade, 0, 0.58, 0.0, 0.012);
  const headPivot = new THREE.Group(); headPivot.position.set(0, 0.62, 0.0); torsoPivot.add(headPivot);
  const head = new THREE.Group(); head.position.y = 0.19; headPivot.add(head);
  box(head, HEAD.w, HEAD.h, HEAD.d, skin, 0, 0, 0, 0.03);
  // ears
  for (const s of [-1, 1]) { box(head, 0.03, 0.085, 0.055, skin, s * 0.19, -0.005, 0.0, 0.008); box(head, 0.012, 0.045, 0.028, skinShade, s * 0.2, -0.005, 0.004, 0.003); }
  // nose
  box(head, 0.046, 0.09, 0.04, skin, 0, -0.005, 0.185, 0.008);
  box(head, 0.06, 0.036, 0.036, skin, 0, -0.05, 0.198, 0.01);
  for (const s of [-1, 1]) box(head, 0.012, 0.01, 0.006, skinShade, s * 0.017, -0.07, 0.2, 0.002);
  // eyes
  const eyes: EyeRig[] = [];
  for (const s of [1, -1]) {
    const x = s * 0.088, y = 0.035;
    const wh = box(head, 0.09, 0.062, 0.01, white, x, y, 0.172, 0.004);
    const pupil = box(head, 0.042, 0.054, 0.006, matte("#120c0a", 0.3), x, y, 0.179, 0.003, undefined, false);
    const lt = new THREE.Mesh(geo(0.1, 0.07, 0.014, 0.004), skin); lt.geometry = geo(0.1, 0.07, 0.014, 0.004); lt.castShadow = false;
    const ltG = new THREE.Group(); ltG.position.set(x, y + 0.031, 0.184); lt.position.y = -0.035; ltG.add(lt); head.add(ltG);
    const lb = new THREE.Mesh(geo(0.1, 0.05, 0.014, 0.004), skin); const lbG = new THREE.Group(); lbG.position.set(x, y - 0.031, 0.184); lb.position.y = 0.025; lbG.add(lb); head.add(lbG);
    eyes.push({ white: wh, pupil, lidTop: ltG as unknown as THREE.Mesh, lidBot: lbG as unknown as THREE.Mesh, x });
  }
  // brows
  const browM = new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.hair).lerp(new THREE.Color("#000"), 0.1), roughness: 0.6 });
  const brows = [1, -1].map((s) => box(head, 0.105, spec.id === "riya" ? 0.016 : 0.024, 0.016, browM, s * 0.088, 0.105, 0.18, 0.004));
  // mouth
  const mg = new THREE.Group(); mg.position.set(0, -0.105, 0.172); head.add(mg);
  const cavity = box(mg, 0.09, 0.02, 0.008, matte("#2a0d10", 0.7), 0, -0.01, 0, 0.002, undefined, false);
  const teeth = box(mg, 0.076, 0.012, 0.01, white, 0, -0.006, 0.004, 0.002, undefined, false);
  const upper = box(mg, 0.1, 0.012, 0.014, lipM, 0, 0.004, 0.003, 0.004, undefined, false);
  const lower = box(mg, 0.092, 0.015, 0.014, lipM, 0, -0.02, 0.003, 0.004, undefined, false);
  const cornerL = box(mg, 0.016, 0.022, 0.012, lipM, 0.05, -0.006, 0.002, 0.003, undefined, false);
  const cornerR = box(mg, 0.016, 0.022, 0.012, lipM, -0.05, -0.006, 0.002, 0.003, undefined, false);
  // hair & clothing
  if (spec.id === "leo") { dressLeo(torsoPivot, head, { top, topDark, accent, hairM, skinShade, dark }); }
  if (spec.id === "kabir") { dressKabir(torsoPivot, head, { top, topDark, accent, hairM, skinShade, dark, skin, white }); }
  if (spec.id === "riya") { dressRiya(torsoPivot, head, { top, topDark, accent, hairM, skinShade, dark, skin }); }

  // ---------- arms ----------
  const upperG = {} as Record<"L" | "R", THREE.Group>, foreG = {} as Record<"L" | "R", THREE.Group>, elbowM = {} as Record<"L" | "R", THREE.Mesh>, hands = {} as Record<"L" | "R", HandRig>;
  const rolled = spec.id === "kabir"; const threeQ = spec.id === "riya";
  for (const k of ["L", "R"] as const) {
    const ug = new THREE.Group(); box(ug, 0.125, 0.125, ARM.upper, top, 0, 0, ARM.upper / 2, 0.025); box(ug, 0.13, 0.13, 0.012, topDark, 0, 0, 0.012, 0.002); scene0(root).add(ug); upperG[k] = ug;
    const fg = new THREE.Group();
    const sleeveLen = rolled || threeQ ? ARM.fore * 0.45 : ARM.fore;
    box(fg, 0.108, 0.108, ARM.fore, rolled || threeQ ? skin : top, 0, 0, ARM.fore / 2, 0.02);
    box(fg, 0.116, 0.116, sleeveLen, top, 0, 0, sleeveLen / 2, 0.022);
    // cuff (modelled band, slightly proud) with seam line
    const cz = rolled || threeQ ? sleeveLen : ARM.fore - 0.03;
    box(fg, 0.124, 0.124, 0.05, spec.id === "leo" ? topDark : accent, 0, 0, cz, 0.012);
    box(fg, 0.128, 0.128, 0.006, dark, 0, 0, cz + 0.026, 0.001);
    scene0(root).add(fg); foreG[k] = fg;
    const el = box(scene0(root), 0.125, 0.125, 0.125, top, 0, 0, 0, 0.03); elbowM[k] = el;
    hands[k] = buildHand(k === "L" ? 1 : -1, skin, skinShade); scene0(root).add(hands[k].group);
  }
  return { spec, root, torsoPivot, headPivot, torso, eyes, brows, mouth: { cavity, teeth, upper, lower, cornerL, cornerR }, upper: upperG, fore: foreG, elbow: elbowM, hands, shoulder, skinMat: skin };
}

/** Arms live in world space (parented to the scene) so IK is solved with world targets. */
let sceneRoot: THREE.Object3D;
export function setArmParent(o: THREE.Object3D) { sceneRoot = o; }
function scene0(_r: THREE.Object3D): THREE.Object3D { return sceneRoot; }

function buildHand(side: number, skin: THREE.Material, shade: THREE.Material): HandRig {
  const g = new THREE.Group();
  box(g, 0.092, 0.032, 0.078, skin, 0, 0, 0.04, 0.012);
  box(g, 0.1, 0.03, 0.03, shade, 0, 0.0, 0.0, 0.008); // wrist
  const lens: [number, number][] = [[0.046, 0.04], [0.05, 0.043], [0.046, 0.04], [0.038, 0.033]];
  const fingers: HandRig["fingers"] = [];
  lens.forEach((l, i) => {
    const p1 = new THREE.Group(); p1.position.set(side * (0.033 - i * 0.022), 0.002, 0.078); g.add(p1);
    box(p1, 0.02, 0.021, l[0], skin, 0, 0, l[0] / 2, 0.006);
    const p2 = new THREE.Group(); p2.position.z = l[0]; p1.add(p2); box(p2, 0.019, 0.02, l[1], skin, 0, 0, l[1] / 2, 0.006);
    fingers.push({ p1, p2 });
  });
  const t1 = new THREE.Group(); t1.position.set(side * 0.05, -0.004, 0.02); g.add(t1);
  box(t1, 0.024, 0.024, 0.046, skin, 0, 0, 0.023, 0.007);
  const t2 = new THREE.Group(); t2.position.z = 0.046; t1.add(t2); box(t2, 0.022, 0.022, 0.04, skin, 0, 0, 0.02, 0.007);
  return { group: g, fingers, thumb: { p1: t1, p2: t2 }, side, contact: new THREE.Vector3() };
}

/* ------------------------------ clothing & hair ------------------------------ */
type M = THREE.Material;
function dressLeo(t: THREE.Group, head: THREE.Group, m: Record<string, M>) {
  const cream = clothMat("#efe3c8", 0.9);
  box(t, 0.15, 0.4, 0.008, cream, 0, 0.3, 0.137, 0.003); // tee visible between jacket fronts
  for (const s of [-1, 1]) { box(t, 0.012, 0.42, 0.01, m.topDark, s * 0.077, 0.29, 0.138, 0.002); box(t, 0.1, 0.05, 0.012, m.topDark, s * 0.17, 0.26, 0.139, 0.004); } // jacket edges + pocket welts
  box(t, 0.16, 0.03, 0.15, cream, 0, 0.545, 0.01, 0.008); // tee neckband
  for (const s of [-1, 1]) box(t, 0.09, 0.06, 0.14, m.top, s * 0.07, 0.555, 0.0, 0.015, [0, 0, s * -0.3]); // jacket collar
  box(t, 0.012, 0.5, 0.01, m.topDark, 0.0, 0.27, -0.137, 0.002);
  // angular side-swept hair
  const h = m.hairM as M;
  box(head, 0.39, 0.075, 0.38, h, 0, 0.205, -0.005, 0.02);
  box(head, 0.39, 0.28, 0.07, h, 0, 0.07, -0.185, 0.02);
  for (const s of [-1, 1]) box(head, 0.035, 0.15, 0.27, h, s * 0.188, 0.105, -0.03, 0.01);
  box(head, 0.3, 0.07, 0.22, h, 0.02, 0.255, 0.03, 0.02, [-0.12, 0, -0.14]); // quiff mass
  box(head, 0.3, 0.05, 0.1, h, -0.02, 0.188, 0.178, 0.012, [0, 0, 0.16]); // swept fringe
  box(head, 0.1, 0.085, 0.05, h, -0.14, 0.16, 0.18, 0.01, [0, 0, -0.55]); // angular lock
  box(head, 0.06, 0.05, 0.05, h, 0.13, 0.19, 0.17, 0.01, [0, 0, 0.5]);
}
function dressKabir(t: THREE.Group, head: THREE.Group, m: Record<string, M>) {
  for (let i = 0; i < 6; i++) box(t, 0.02, 0.02, 0.008, m.white, 0, 0.5 - i * 0.085, 0.14, 0.004); // buttons
  box(t, 0.045, 0.5, 0.008, m.topDark, 0, 0.27, 0.137, 0.002); // placket
  box(t, 0.1, 0.1, 0.01, m.skinShade, 0, 0.5, 0.136, 0.004); // open collar V
  for (const s of [-1, 1]) { box(t, 0.1, 0.075, 0.035, m.top, s * 0.065, 0.545, 0.115, 0.01, [0.1, 0, s * -0.55]); box(t, 0.012, 0.28, 0.012, m.topDark, s * 0.2, 0.3, 0.137, 0.002); box(t, 0.1, 0.1, 0.012, m.topDark, s * 0.14, 0.34, 0.14, 0.004); }
  box(t, 0.2, 0.03, 0.12, m.top, 0, 0.58, -0.05, 0.01);
  const h = m.hairM as M; // tousled
  box(head, 0.38, 0.07, 0.37, h, 0, 0.205, -0.005, 0.02);
  box(head, 0.38, 0.26, 0.07, h, 0, 0.08, -0.185, 0.02);
  for (const s of [-1, 1]) box(head, 0.03, 0.12, 0.26, h, s * 0.186, 0.11, -0.03, 0.01);
  const tufts: [number, number, number, number, number, number, number][] = [
    [0.09, 0.08, 0.09, -0.1, 0.25, 0.04, 0.3], [0.1, 0.07, 0.1, 0.07, 0.265, -0.04, -0.4], [0.08, 0.09, 0.08, 0.15, 0.255, 0.08, 0.6],
    [0.1, 0.06, 0.1, -0.16, 0.24, -0.06, -0.7], [0.09, 0.07, 0.09, 0.0, 0.275, 0.1, 0.1], [0.08, 0.05, 0.07, -0.06, 0.21, 0.17, 0.4], [0.07, 0.05, 0.06, 0.11, 0.21, 0.17, -0.5],
  ];
  tufts.forEach((q, i) => box(head, q[0], q[1], q[2], h, q[3], q[4], q[5], 0.012, [0.2 * (i % 3 - 1), 0.4 * ((i % 2) - 0.5), q[6]]));
}
function dressRiya(t: THREE.Group, head: THREE.Group, m: Record<string, M>) {
  box(t, 0.2, 0.1, 0.012, m.skin, 0, 0.52, 0.137, 0.004); // scoop neckline skin
  box(t, 0.22, 0.03, 0.05, m.topDark, 0, 0.475, 0.125, 0.008); // neckline binding
  for (const s of [-1, 1]) box(t, 0.012, 0.3, 0.012, m.topDark, s * 0.16, 0.25, 0.137, 0.002);
  box(t, 0.5, 0.035, 0.012, m.topDark, 0, 0.14, 0.137, 0.003); // waist seam
  const gold = new THREE.MeshStandardMaterial({ color: "#d9b36a", roughness: 0.3, metalness: 0.9 });
  box(t, 0.11, 0.008, 0.008, gold, 0, 0.465, 0.15, 0.002); box(t, 0.012, 0.03, 0.01, gold, 0, 0.445, 0.152, 0.003);
  box(t, 0.15, 0.04, 0.14, m.skinShade, 0, 0.575, 0.0, 0.01);
  const h = m.hairM as M;
  box(head, 0.4, 0.08, 0.38, h, 0, 0.205, -0.005, 0.02);
  box(head, 0.41, 0.54, 0.1, h, 0, -0.1, -0.195, 0.02); // back to shoulder length
  for (const s of [-1, 1]) { box(head, 0.05, 0.3, 0.17, h, s * 0.2, 0.03, -0.1, 0.012); box(head, 0.055, 0.14, 0.13, h, s * 0.205, -0.2, -0.12, 0.012, [0, 0, s * 0.08]); }
  box(head, 0.37, 0.07, 0.07, h, 0.0, 0.18, 0.18, 0.012, [0, 0, -0.1]); // swept bangs
  box(head, 0.16, 0.1, 0.06, h, -0.09, 0.165, 0.185, 0.012, [0, 0, 0.5]);
  box(head, 0.18, 0.05, 0.2, h, 0.04, 0.25, -0.02, 0.02, [-0.1, 0, 0.1]);
}

/* ------------------------------ animation application ------------------------------ */
export interface FaceParams {
  lidTop: [number, number]; lidBot: [number, number]; browY: [number, number]; browAng: [number, number];
  gazeX: number; gazeY: number; smile: number; smirk: number; open: number; wide: number;
}
export function applyFace(rig: Rig, f: FaceParams) {
  rig.eyes.forEach((e, i) => {
    const lt = e.lidTop as unknown as THREE.Group, lb = e.lidBot as unknown as THREE.Group;
    lt.scale.y = Math.max(0.0001, f.lidTop[i]); lb.scale.y = Math.max(0.0001, f.lidBot[i]);
    e.pupil.position.x = e.x + THREE.MathUtils.clamp(f.gazeX, -1, 1) * 0.02;
    e.pupil.position.y = 0.035 + THREE.MathUtils.clamp(f.gazeY, -1, 1) * 0.008;
    e.pupil.scale.y = 1 - 0.08 * Math.abs(f.gazeY);
  });
  rig.brows.forEach((b, i) => {
    const s = i === 0 ? 1 : -1;
    b.position.y = 0.105 + f.browY[i]; b.rotation.z = f.browAng[i] * (s > 0 ? -1 : 1);
    b.position.x = s * (0.088 - Math.max(0, f.browAng[i]) * -0.0 - Math.max(0, -f.browAng[i]) * 0.0);
  });
  const m = rig.mouth, open = THREE.MathUtils.clamp(f.open, 0, 1), width = 0.082 + f.wide * 0.03 - open * 0.012;
  const hgt = 0.003 + open * 0.05;
  m.cavity.scale.set(width / 0.09, hgt / 0.02, 1); m.cavity.position.y = 0.004 - hgt / 2;
  m.teeth.scale.set(Math.min(1, width / 0.08), open > 0.04 ? 1 : 0.0001, 1); m.teeth.position.y = 0.0;
  m.upper.scale.x = width / 0.1; m.upper.position.y = 0.006 + f.smile * 0.004;
  m.lower.scale.x = width / 0.095 * 0.95; m.lower.position.y = 0.004 - hgt - 0.008;
  const cy = (s: number) => -0.004 + (f.smile + s) * 0.016 - open * 0.012;
  m.cornerL.position.set(width / 2 + 0.004, cy(f.smirk * 0.5), 0.002); m.cornerR.position.set(-width / 2 - 0.004, cy(-f.smirk * 0.5), 0.002);
  m.cornerL.rotation.z = -(f.smile + f.smirk * 0.5) * 0.5; m.cornerR.rotation.z = (f.smile - f.smirk * 0.5) * 0.5;
}

export interface BodyParams { lean: number; twist: number; sway: number; headPitch: number; headYaw: number; headRoll: number; breath: number; shift: V3 }
export function applyBody(rig: Rig, b: BodyParams) {
  rig.torsoPivot.rotation.set(b.lean, b.twist, b.sway, "YXZ");
  rig.torsoPivot.scale.set(1 + b.breath * 0.3, 1 + b.breath, 1 + b.breath * 0.6);
  rig.headPivot.rotation.set(-b.headPitch, b.headYaw, b.headRoll, "YXZ");
  rig.root.position.set(rig.spec.pos[0] + b.shift[0], rig.spec.pos[1] + b.shift[1], rig.spec.pos[2] + b.shift[2]);
}

export type ShapeName = "rest" | "flat" | "pinch" | "point" | "grasp" | "tap" | "fist" | "open";
export const SHAPES: Record<ShapeName, { curl: number[]; contact: V3 }> = {
  // curl order: thumb, index, middle, ring, pinky ; contact = point of the hand that touches things (hand-local)
  rest: { curl: [0.3, 0.35, 0.4, 0.45, 0.5], contact: [0, -0.017, 0.045] },
  flat: { curl: [0.08, 0.04, 0.04, 0.06, 0.1], contact: [0, -0.012, 0.15] },
  pinch: { curl: [0.55, 0.62, 0.5, 0.6, 0.7], contact: [0.0, -0.02, 0.118] },
  point: { curl: [0.5, 0.0, 0.95, 1.0, 1.0], contact: [0.03, -0.005, 0.165] },
  tap: { curl: [0.5, 0.15, 0.85, 0.95, 1.0], contact: [0.03, -0.012, 0.15] },
  grasp: { curl: [0.55, 0.62, 0.66, 0.66, 0.7], contact: [0, -0.062, 0.075] },
  fist: { curl: [0.6, 0.9, 0.95, 1.0, 1.0], contact: [0, -0.03, 0.05] },
  open: { curl: [0.15, 0.12, 0.15, 0.2, 0.25], contact: [0, -0.015, 0.1] },
};

export function shapeBlend(a: ShapeName, b: ShapeName, u: number): { curl: number[]; contact: V3 } {
  const A = SHAPES[a], B = SHAPES[b];
  return { curl: A.curl.map((c, i) => c + (B.curl[i] - c) * u), contact: [0, 1, 2].map((i) => A.contact[i] + (B.contact[i] - A.contact[i]) * u) as V3 };
}

export function applyHandShape(h: HandRig, curl: number[], contact: V3) {
  const s = h.side;
  h.fingers.forEach((f, i) => { f.p1.rotation.x = curl[i + 1] * 1.25; f.p2.rotation.x = curl[i + 1] * 1.35; });
  h.thumb.p1.rotation.set(curl[0] * 0.55, s * (0.45 - curl[0] * 1.1), 0, "YXZ"); h.thumb.p2.rotation.x = curl[0] * 0.7;
  h.contact.set(contact[0] * (contact[0] !== 0 ? s : 1), contact[1], contact[2]);
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Vector3(), _m = new THREE.Matrix4(), _z = new THREE.Vector3();
function aim(g: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, up: THREE.Vector3) {
  _u.copy(to).sub(from).normalize();
  const u = Math.abs(_u.dot(up)) > 0.97 ? _z.set(1, 0, 0) : up;
  _m.lookAt(_u, _a.set(0, 0, 0), u); g.quaternion.setFromRotationMatrix(_m); g.position.copy(from);
}

/** Two-bone IK. Returns the stretch error (metres the target was out of reach). */
export function solveArm(rig: Rig, k: "L" | "R", wrist: THREE.Vector3, yaw: number, roll: number, pitch: number, tmpOut?: { stretch: number }) {
  rig.root.updateMatrixWorld(true);
  const S = _p.set(...rig.shoulder[k]); rig.torsoPivot.localToWorld(S);
  const sx = k === "L" ? 1 : -1;
  const out = new THREE.Vector3(sx * 0.85, -1.0, -0.55).applyQuaternion(rig.root.quaternion);
  const A = ARM.upper, B = ARM.fore;
  const d0 = wrist.distanceTo(S); const maxR = A + B - 0.004; const d = Math.min(Math.max(d0, 0.12), maxR);
  if (tmpOut) tmpOut.stretch = Math.max(0, d0 - maxR);
  const u = _u.copy(wrist).sub(S).normalize();
  const x = (A * A - B * B + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, A * A - x * x));
  const pole = out.addScaledVector(u, -out.dot(u)).normalize();
  const E = _e.copy(S).addScaledVector(u, x).addScaledVector(pole, h);
  const W = _b.copy(S).addScaledVector(u, d);
  aim(rig.upper[k], S, E, pole); rig.elbow[k].position.copy(E);
  rig.elbow[k].quaternion.copy(rig.upper[k].quaternion);
  aim(rig.fore[k], E, W, pole);
  const hg = rig.hands[k].group; hg.position.copy(wrist);
  hg.quaternion.setFromEuler(new THREE.Euler(-pitch, yaw, roll, "YXZ"));
  // blend forearm end to the hand when the target is clamped
  if (d0 > maxR) hg.position.copy(W);
}
