import * as THREE from "three";
import type { Stage, ShotFn } from "./stage";
import { SPECS, drawFace, EXPR } from "./character";
import type { Char } from "./character";
import { V, lerp, sstep, prog, kf, Path, canvasTex } from "./util";
import { TILE, CL, CAB } from "./world";
import { lead, ek, carry, hangPt, palmUp, PI, clinicLeo } from "./shots1";
import { holdCase, nightCrowd } from "./shots2";

export const shots3: ShotFn[] = [];

// consistent night-game blocking (see shot 24)
const POS = {
  mom: V(3.55, 0, 0.1), leo: V(1.5, 0, 1.6), vale: V(3.6, 0, 2.2),
  caseHand: V(3.55, 1.07, 1.62),
};
const stageNight = (S: Stage, lt: number, vz = 2.2, tension = 0.9) => {
  const { mom, leo, vale, bunty: b } = S.C;
  S.on(mom, leo, vale, b); nightCrowd(S, lt, tension);
  mom.place(POS.mom.x, POS.mom.z, -0.94);
  leo.place(POS.leo.x, POS.leo.z, 1.31); leo.P.limp = 1;
  vale.place(3.6, vz, PI);
  ek(vale, lt, [[0, "vale"]]);
};
const valeCase = (S: Stage, _lt: number, opts: Parameters<typeof holdCase>[4] = {}, lift = 0) => {
  const { vale, bunty: b } = S.C;
  const t = POS.caseHand.clone().add(V(0, 0.2 * lift, 0.0));
  const arm = 0; // Vale faces -z: his left is world -x... use IK; whichever arm is closer handled below
  const l = vale.root.worldToLocal(t.clone());
  const ai = l.x > 0 ? 0 : 1;
  void arm;
  vale.reach(ai, t, 0.1, palmUp, 0.5);
  vale.arm(1 - ai, 0.12, 0.1, 0.35);
  holdCase(S, vale, b, ai, opts);
  b.P.k = 0.075;
  return ai;
};

// ---------------------------------------------------------------- SHOT 25 Vale's offer
shots3[0] = (S, lt) => {
  const { vale, leo, mom } = S.C, P = S.props;
  stageNight(S, lt); S.macro = true; S.shadowSize = 3;
  const ai = valeCase(S, lt, { face: V(0, 1, 6) });
  if (lt < 1.4) {
    // Vale's free hand rests gently beside the case
    vale.reach(1 - ai, POS.caseHand.clone().add(V(ai ? 0.2 : -0.2, 0.06, 0.12)), 0.35, V(0, 0, 1));
    lead(vale, lt, [[0, leo.headPos()]], 0.2);
    S.camKF(lt / 1.4, { p: [3.15, 1.52, 3.7], t: [3.58, 1.42, 2.2], mm: 75 }, { p: [3.2, 1.5, 3.6], t: [3.58, 1.42, 2.2], mm: 78 });
  } else if (lt < 2.0) {
    // insert: Leo's money, clearly sufficient (5 x 100)
    leo.reach(0, V(1.95, 1.18, 1.5), 0.85, V(0, 1, 0.3));
    for (let i = 0; i < 5; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: leo.palmPt[0], off: V(-0.01 + i * 0.002, -0.05, 0.015 + 0.006 * i), rot: new THREE.Euler(PI / 2 - 0.35, 0.06 * i, PI / 2 + 0.12 * (i - 2), "ZXY") }]);
    S.camKF(prog(lt, 1.4, 2.0), { p: [2.25, 1.55, 1.95], t: [1.95, 1.15, 1.5], mm: 85 }, { p: [2.2, 1.45, 1.85], t: [1.95, 1.15, 1.5], mm: 90 });
    S.macro = true;
  } else {
    // Mom's open palm, rent sign beyond
    mom.reach(1, V(3.25, 1.12, 0.62), 0.05, palmUp, 0.5);
    mom.arm(0, 0.1, 0.1, 0.3);
    for (let i = 0; i < 5; i++) { const n = P.setNote(i, 100); n.visible = false; }
    lead(mom, lt, [[0, leo.headPos()]], 0.2); ek(mom, lt, [[0, "tense", 0.8], [3, "worry", 0.8]]);
    S.camKF(prog(lt, 2.0, 3.0), { p: [2.55, 1.35, 1.65], t: [3.3, 1.12, 0.6], mm: 85 }, { p: [2.7, 1.3, 1.6], t: [3.3, 1.12, 0.6], mm: 85 });
  }
  ek(S.C.bunty, lt, [[0, "worry", 0.9]]); S.C.bunty.gaze(leo.headPos());
  void mom;
};

// ---------------------------------------------------------------- SHOT 26 through glass
shots3[1] = (S, lt) => {
  const { vale, leo, bunty: b } = S.C;
  stageNight(S, lt); S.macro = true; S.shadowSize = 1.6;
  const open = kf(lt, [[0.3, 0], [0.7, 0.45], [1.0, 0.45], [1.4, 0]]);
  const ai = valeCase(S, lt, { open, press: sstep(0.0, 0.4, lt), face: V(2.6, 1.1, 0.9) });
  const lidT = POS.caseHand.clone().add(V(0, 0.36, 0.1));
  vale.reach(1 - ai, V().lerpVectors(POS.caseHand.clone().add(V(ai ? 0.2 : -0.2, 0.06, 0.12)), lidT, sstep(0.2, 0.6, lt) * (1 - sstep(1.0, 1.4, lt)) ), 0.5, V(0, -1, 0.2));
  ek(b, lt, [[0, "worry", 0.9], [1.0, "hurt", 0.8], [2.0, "fear", 0.6]]);
  lead(b, lt, [[0, leo.headPos()]], 0.2);
  lead(vale, lt, [[0, leo.headPos()]], 0.2);
  lead(leo, lt, [[0, V(3.55, 1.1, 1.62)]], 0.2); ek(leo, lt, [[0, "worry", 0.8], [2, "guilty", 0.7]]);
  S.camKF(lt / 3, { p: [2.6, 1.3, 0.7], t: [3.55, 1.17, 1.62], mm: 80 }, { p: [2.6, 1.3, 0.74], t: [3.55, 1.17, 1.62], mm: 84 }, true);
};

// ---------------------------------------------------------------- SHOT 27 reverse close-ups
shots3[2] = (S, lt) => {
  const { mom, leo, bunty: b, vale } = S.C;
  stageNight(S, lt);
  valeCase(S, lt, { face: V(3.0, 1.1, 1.3), press: sstep(1.2, 1.6, lt) });
  b.P.yaw = -2.2;
  lead(vale, lt, [[0, mom.headPos()]], 0.2);
  S.macro = true; S.shadowSize = 3;
  if (lt < 1.45) {
    // Mom turns toward Leo
    const turn = sstep(0.0, 0.5, lt);
    mom.P.yaw = lerp(-0.2, -0.94, turn);
    mom.P.arm[0].tgt = undefined;
    lead(mom, lt, [[0, V(3.55, 1.5, 2.2)], [0.35, leo.headPos()]], 0.2);
    ek(mom, lt, [[0, "stern", 0.6], [0.5, "stern", 1], [1.3, "fear", 0.6]]);
    mom.P.breath = 1.5;
    S.camKF(lt / 1.45, { p: [2.35, 1.56, 1.35], t: [3.52, 1.5, 0.1], mm: 70 }, { p: [2.45, 1.56, 1.3], t: [3.52, 1.5, 0.1], mm: 72 });
  } else if (lt < 2.2) {
    const shake = Math.sin((lt - 1.45) * 14) * 0.5 * (1 - sstep(1.9, 2.2, lt));
    b.P.hy = shake;
    ek(b, lt, [[0, "worry"], [1.5, "fear", 0.9], [2.0, "worry", 1]]);
    b.P.talk = lt > 1.45 && lt < 2.1 ? 1 : 0;
    S.camKF(prog(lt, 1.45, 2.2), { p: [3.0, 1.18, 1.35], t: [3.55, 1.15, 1.62], mm: 85 }, { p: [3.0, 1.18, 1.4], t: [3.55, 1.15, 1.62], mm: 88 });
  } else {
    const bt = lt - 2.2;
    lead(leo, lt, [[0, V(3.55, 1.1, 1.62)], [2.4, V(3.55, 1.1, 1.62)], [2.6, mom.headPos()], [2.85, mom.headPos()], [3.0, V(3.55, 1.1, 1.62)]], 0.12, 0.8);
    ek(leo, lt, [[0, "worry", 0.9], [2.5, "fear", 0.9], [3, "guilty", 1]]);
    leo.P.breath = 1.2 + bt * 2.5;
    leo.reach(0, V(1.95, 1.18, 1.5), 0.9, V(0, 1, 0.3));
    S.camKF(bt / 0.8, { p: [2.55, 1.55, 0.9], t: [1.55, 1.52, 1.6], mm: 68 }, { p: [2.55, 1.55, 0.92], t: [1.55, 1.52, 1.6], mm: 68 }, false);
  }
};

// ---------------------------------------------------------------- SHOT 28 Leo: guilt, packet insert
shots3[3] = (S, lt) => {
  const { leo, mom, vale } = S.C, P = S.props;
  stageNight(S, lt); S.macro = true; S.shadowSize = 3;
  valeCase(S, lt, { face: V(0, 1, 6) });
  const clench = sstep(0.0, 0.5, lt);
  leo.reach(0, V(1.95, 1.12, 1.45), 0.4 + 0.5 * clench, V(0, 1, 0.3));
  for (let i = 0; i < 5; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: leo.palmPt[0], off: V(0, -0.05, 0.02 + 0.004 * i), rot: new THREE.Euler(PI / 2 - 0.3, 0.1 * i, PI / 2 + 0.1 * i, "ZXY") }]);
  lead(leo, lt, [[0, V(3.55, 1.1, 1.62)], [0.7, V(3.55, 1.1, 1.62)], [1.0, V(3.55, 1.1, 1.62)], [2.3, V(3.55, 1.1, 1.62)], [2.7, V(2.0, 0.3, 1.6)]], 0.2);
  ek(leo, lt, [[0, "worry", 0.8], [1.2, "hurt", 0.9], [2.2, "guilty", 1], [3, "guilty", 1]]);
  leo.P.lean = 0.05; leo.P.breath = 1.6;
  lead(mom, lt, [[0, leo.headPos()]], 0.2); lead(vale, lt, [[0, leo.headPos()]], 0.2);
  if (lt > 1.2 && lt < 1.65) {
    // match cut: the clinic medicine packet in Leo's palm
    S.forceMode = "clinic"; S.on(leo);
    leo.place(CL.x - 4.0, -3.35, 0); clinicLeo(S, leo, lt); leo.P.arm[1].tgt = undefined;
    const pm = V(CL.x - 3.95, 0.62, -3.05);
    leo.reach(1, pm, 0.6, palmUp);
    carry(S, P.packet, lt, [{ t: 0, palm: leo.palmPt[1], off: V(0, -0.045, 0.03), rot: new THREE.Euler(PI / 2, 0, PI / 2, "ZXY") }]);
    for (let i = 0; i < 5; i++) P.notes[i].visible = false;
    ek(leo, lt, [[0, "smile", 0.8]]); leo.gaze(pm.clone());
    S.camKF(prog(lt, 1.2, 1.65), { p: [CL.x - 3.5, 0.95, -2.35], t: [CL.x - 3.95, 0.6, -3.05], mm: 75 }, { p: [CL.x - 3.55, 0.92, -2.4], t: [CL.x - 3.95, 0.6, -3.05], mm: 80 });
    S.shadowSize = 2.5;
  } else S.camKF(lt / 3, { p: [2.55, 1.52, 1.15], t: [1.5, 1.5, 1.62], mm: 70 }, { p: [2.5, 1.5, 1.15], t: [1.5, 1.48, 1.62], mm: 72 });
};

// ---------------------------------------------------------------- SHOT 29 Mom reaches
shots3[4] = (S, lt) => {
  const { mom, leo } = S.C, P = S.props;
  stageNight(S, lt); S.macro = true; S.shadowSize = 3.5;
  valeCase(S, lt, { face: V(3.55, 1, 0.0) });
  const step = sstep(1.9, 2.8, lt);
  leo.place(lerp(1.5, 2.15, step), lerp(1.6, 1.25, step), 1.0);
  if (step > 0 && step < 1) leo.gait(step * 0.9, 1.0);
  const ext = sstep(0.0, 0.6, lt);
  mom.reach(1, V().lerpVectors(mom.localToWorld(-0.3, 0.8, 0.2), V(3.0, 1.1, 0.55), ext).add(V(Math.sin(lt * 31) * 0.004, Math.sin(lt * 27) * 0.004, 0)), 0.05, palmUp, 0.5);
  mom.arm(0, 0.1, 0.1, 0.3);
  leo.reach(0, V(2.2, 1.12, 1.15), 0.9, V(0, 1, 0.3));
  for (let i = 0; i < 5; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: leo.palmPt[0], off: V(0, -0.05, 0.02 + 0.004 * i), rot: new THREE.Euler(PI / 2 - 0.3, 0.1 * i, PI / 2 + 0.1 * i, "ZXY") }]);
  lead(mom, lt, [[0, leo.headPos()]], 0.2);
  ek(mom, lt, [[0, "worry", 0.8], [1.5, "hurt", 0.5], [3, "worry", 1]]);
  mom.P.breath = 1.6;
  lead(leo, lt, [[0, mom.headPos()], [1.2, mom.headPos()], [1.6, V(3.55, 1.1, 1.62)], [2.5, mom.headPos()]], 0.2);
  ek(leo, lt, [[0, "worry", 0.8], [3, "guilty", 0.8]]);
  S.camKF(lt / 3, { p: [4.75, 1.6, 1.25], t: [3.45, 1.35, 0.35], mm: 70 }, { p: [4.55, 1.58, 1.15], t: [3.35, 1.35, 0.4], mm: 70 });
};

// ---------------------------------------------------------------- SHOT 30 competing choices
shots3[5] = (S, lt) => {
  const { mom, leo, vale, bunty: b } = S.C, P = S.props;
  stageNight(S, lt, 2.0); S.shadowSize = 7;
  const lift = sstep(0.0, 0.5, lt);
  leo.place(2.2, 1.3, 1.1);
  const ai = valeCase(S, lt, { face: V(0.5, 1.0, 1.3), press: 1 }, lift);
  void ai;
  b.P.lean = -0.25;
  const to = sstep(0.4, 1.0, lt);
  const caseAt = POS.caseHand.clone().add(V(0, 0.2 * lift, 0));
  leo.reach(1, V().lerpVectors(leo.localToWorld(-0.3, 0.7, 0.2), V(3.05, 1.27, 1.6), to), 0.1, palmUp);
  leo.reach(0, V(2.7, 1.18, 0.65), 0.95, V(0, 1, 0.3));
  for (let i = 0; i < 5; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: leo.palmPt[0], off: V(0, -0.05, 0.02 + 0.004 * i), rot: new THREE.Euler(PI / 2 - 0.3, 0.1 * i, PI / 2 + 0.1 * i, "ZXY") }]);
  leo.P.lean = 0.1 * to;
  lead(leo, lt, [[0, mom.headPos()], [0.5, caseAt], [1.4, mom.headPos()], [1.8, caseAt]], 0.18, 0.8);
  ek(leo, lt, [[0, "guilty", 0.8], [1.2, "fear", 0.6], [2, "guilty", 1]]);
  mom.reach(1, V(3.0, 1.1, 0.55), 0.05, palmUp, 0.5); mom.arm(0, 0.1, 0.1, 0.3);
  ek(mom, lt, [[0, "hurt", 0.5], [2, "hurt", 0.8]]); lead(mom, lt, [[0, leo.headPos()]], 0.2);
  ek(b, lt, [[0, "fear", 0.9]]); b.gaze(leo.headPos(), undefined, 0.8);
  lead(vale, lt, [[0, leo.headPos()]], 0.2);
  S.camKF(lt / 2, { p: [7.0, 1.9, 0.4], t: [2.7, 1.1, 1.2], mm: 38 }, { p: [6.8, 1.85, 0.5], t: [2.7, 1.1, 1.2], mm: 38 });
};

// ---------------------------------------------------------------- SHOT 31 Mom shrinks
shots3[6] = (S, lt) => {
  const { mom, leo, vale, bunty: b } = S.C, P = S.props;
  stageNight(S, lt, 2.0); S.macro = true; S.shadowSize = 2.2;
  valeCase(S, lt, { face: V(0.5, 1, 1.3), press: 1 }, 1);
  const approach = sstep(0.0, 1.5, lt);
  vale.place(3.6, lerp(2.0, 0.95, approach), PI);
  if (approach > 0 && approach < 1) vale.gait(approach * 1.2, 0.7);
  vale.reach(0, POS.caseHand.clone().add(V(0, 0.2, 0)).lerp(vale.localToWorld(0.3, 1.0, 0.5), 0.0), 0.1, palmUp, 0.5);
  const l2 = vale.root.worldToLocal(POS.caseHand.clone());
  void l2;
  // Vale's free palm waits under Mom
  const palm = V(3.5, 1.14, 0.58);
  vale.reach(1, V().lerpVectors(vale.localToWorld(-0.3, 0.9, 0.3), palm, sstep(0.8, 1.5, lt)), 0.1, palmUp, 0.5);
  leo.place(2.15, 1.25, 1.1);
  leo.reach(0, V(2.7, 1.18, 0.65), 0.95, V(0, 1, 0.3));
  leo.P.arm[1].tgt = undefined; leo.arm(1, 0.1, 0.1, 0.3);
  for (let i = 0; i < 5; i++) { const n = P.notes[i]; n.visible = false; }
  const down = sstep(0.1, 0.6, lt);
  lead(leo, lt, [[0, mom.headPos()], [0.3, mom.headPos()], [0.7, V(2.5, 0.9, 1.1)]], 0.2, 0.9);
  const fist = lt > 1.15 && lt < 1.6;
  ek(leo, lt, [[0, "guilty", 0.8], [0.7, "guilty", 1], [3, "guilty", 1]]);
  leo.P.hp = 0.15 * down; leo.P.lean = 0.08 * down;
  // Mom
  const k = sstep(1.7, 2.0, lt);
  mom.P.k = lerp(1, 0.075, k * k * (3 - 2 * k));
  mom.P.yaw = lerp(-0.94, -0.7, k);
  const start = POS.mom.clone();
  mom.follow = () => { const pp = vale.palm(1).clone().add(V(0, 0.004, 0)); const e = k * k * (3 - 2 * k); const r = V().lerpVectors(start, pp, e); r.y += Math.sin(e * PI) * 0.1; return r; };
  ek(mom, lt, [[0, "hurt", 0.8], [0.9, "hurt", 1], [1.65, "shock", 1], [2, "shock", 1]]);
  lead(mom, lt, [[0, leo.headPos()], [1.0, leo.headPos()]], 0.2);
  mom.reach(1, mom.localToWorld(-0.3, 0.8, 0.2), 0.2);
  if (lt > 1.7) { mom.reach(0, mom.localToWorld(0.35, 0.9, 0.2), 0.2); mom.reach(1, mom.localToWorld(-0.35, 0.9, 0.2), 0.2); }
  mom.P.talk = lt > 0.2 && lt < 1.4 ? 1 : 0;
  ek(b, lt, [[0, "fear", 0.9]]); b.gaze(mom.headPos(), undefined, 0.8);
  if (lt > 1.65) P.ding(V(3.5, 1.15 + 0.2 * (1 - k), 0.6), lt - 1.7, 1.0);
  // camera: face → fist insert → face and tilt down to follow
  if (lt < 1.15) S.camKF(lt / 1.15, { p: [2.8, 1.62, 1.5], t: [3.52, 1.55, 0.1], mm: 68 }, { p: [2.9, 1.6, 1.45], t: [3.52, 1.55, 0.1], mm: 72 });
  else if (fist) {
    leo.P.arm[0].grip = 1;
    for (let i = 0; i < 5; i++) { const n = P.setNote(i, 100); n.visible = true; }
    for (let i = 0; i < 5; i++) carry(S, P.notes[i], lt, [{ t: 0, palm: leo.palmPt[0], off: V(0.0 + i * 0.004, -0.03, 0.02), rot: new THREE.Euler(PI / 2 - 0.9 + i * 0.4, 0.3 * i, PI / 2 + 0.7 * i, "ZXY") }]);
    S.camKF(prog(lt, 1.15, 1.6), { p: [2.6, 1.32, 0.85], t: [2.7, 1.18, 0.65], mm: 90 }, { p: [2.62, 1.3, 0.84], t: [2.7, 1.18, 0.65], mm: 92 });
  } else {
    const t2 = sstep(1.8, 2.0, lt);
    S.cam([2.9, lerp(1.6, 1.3, t2), 1.45], [3.52, lerp(1.55, 1.2, t2), lerp(0.1, 0.5, t2)], 72);
  }
};

// ---------------------------------------------------------------- SHOT 32 handshake
export const HS = { vale: V(3.55, 0, 0.85), leo: V(2.75, 0, 0.85) };
export function handshakeStage(S: Stage, lt: number) {
  const { leo, vale, mom } = S.C;
  S.on(leo, vale, mom); nightCrowd(S, lt, 0.95);
  vale.place(HS.vale.x, HS.vale.z, -PI / 2); leo.place(HS.leo.x, HS.leo.z, PI / 2); leo.P.limp = 1;
  mom.P.k = 0.075; mom.P.yaw = -PI / 2 - 0.3;
  mom.follow = () => vale.palm(0).clone().add(V(0, 0.004, 0));
  mom.arm(0, 0.0, 0.2, 0.5); mom.arm(1, 0.0, -0.2, 0.5);
  ek(mom, lt, [[0, "shock", 1], [1.5, "fear", 0.9], [3, "hurt", 1]]);
  mom.gaze(S.C.bunty.headPos(), undefined, 0.8);
  ek(vale, lt, [[0, "vale"]]);
}
shots3[7] = (S, lt) => {
  const { leo, vale, bunty: b } = S.C;
  S.macro = true; S.shadowSize = 2.2;
  handshakeStage(S, lt);
  S.on(b);
  const toLeo = sstep(0.15, 0.85, lt), settle = sstep(1.2, 1.5, lt);
  const rp = V(3.05, 1.12, 0.66), lp = V(3.0, 1.1, 0.66);
  vale.reach(0, vale.localToWorld(0.3, 0.9, 0.35), 0.1, palmUp);
  vale.reach(0, V(3.62, 1.08, 1.05), 0.1, palmUp, 0.5);
  const shake0 = sstep(1.75, 2.25, lt);
  const shakePt = V(3.15, 1.12 + Math.sin(lt * 16) * 0.012 * sstep(2.3, 2.5, lt) * (1 - sstep(2.8, 3.0, lt)), 1.02);
  vale.reach(1, V().lerpVectors(V().lerpVectors(vale.localToWorld(-0.3, 0.9, 0.3), rp, toLeo), shakePt, shake0), 0.2 + 0.7 * sstep(2.3, 2.45, lt), V(shake0 > 0.5 ? -1 : 0, shake0 > 0.5 ? 0.3 : 1, 0));
  leo.reach(0, V().lerpVectors(leo.localToWorld(0.3, 0.6, 0.2), lp, sstep(0.7, 1.2, lt)), 0.2 + 0.4 * sstep(1.1, 1.4, lt), palmUp);
  leo.reach(1, V().lerpVectors(V().lerpVectors(leo.localToWorld(-0.3, 0.7, 0.2), leo.localToWorld(-0.45, 0.85, 0.25), sstep(1.2, 1.7, lt)), shakePt.clone().add(V(-0.05, 0, 0)), sstep(2.15, 2.4, lt)), 0.2 + 0.7 * sstep(2.3, 2.45, lt), V(1, 0.3, 0));
  // Bunty: from Vale's palm, to Leo's palm, then restored
  const grow = sstep(2.35, 2.95, lt);
  b.P.k = lerp(0.075, 1, grow * grow * (3 - 2 * grow));
  b.P.yaw = -PI / 2 + 0.5 - grow * 0.4;
  const hand = sstep(0.75, 1.25, lt);
  b.follow = () => {
    const a = vale.palm(1), l = leo.palm(0);
    const pos = V().lerpVectors(a, l, hand).add(V(0, 0.005, 0));
    pos.y += Math.sin(hand * PI) * 0.05;
    const g = grow * grow * (3 - 2 * grow);
    const ground = V(2.15, 0, 0.55);
    return pos.lerp(ground, g);
  };
  void settle;
  ek(b, lt, [[0, "fear", 0.9], [1.4, "worry", 1], [2.4, "shock", 0.8], [2.95, "worry", 0.8]]);
  b.gaze(leo.headPos(), undefined, 0.8);
  if (grow > 0.5) { b.P.lean = -0.18 * Math.sin(grow * PI); b.arm(0, 0.4, 0.5, 0.2); b.arm(1, 0.4, -0.5, 0.2); b.P.arm[0].tgt = undefined; }
  if (grow > 0 && grow < 1) b.gait(-grow * 1.0, 0.9 * Math.sin(grow * PI));
  lead(leo, lt, [[0, V(3.5, 1.0, 1.1)], [0.4, vale.headPos()], [1.2, lp], [1.7, vale.headPos()], [2.0, shakePt], [2.5, lp]], 0.2);
  ek(leo, lt, [[0, "guilty", 0.8], [1.6, "worry", 0.9], [2.0, "guilty", 1], [2.8, "shock", 0.6]]);
  lead(vale, lt, [[0, lp], [1.0, leo.headPos()]], 0.2);
  if (lt > 2.3) P_ding(S, V(2.8, 1.0 * (1 - grow) + 0.2, 0.7), lt - 2.3);
  S.camKF(lt / 3, { p: [3.2, 1.4, 1.95], t: [3.15, 1.12, 0.85], mm: 60 }, { p: [3.1, 1.36, 1.8], t: [3.1, 1.1, 0.85], mm: 56 });
};
const P_ding = (S: Stage, p: THREE.Vector3, age: number) => S.props.ding(p, age, 1.1);

// ---------------------------------------------------------------- SHOT 33
shots3[8] = (S, lt) => {
  const { leo, vale, bunty: b, mom } = S.C;
  handshakeStage(S, lt);
  S.on(b);
  b.place(2.2, 0.6, PI / 2 - 0.2);
  const lunge = sstep(0.25, 0.65, lt);
  const away = sstep(0.4, 0.9, lt);
  const turn = sstep(1.5, 2.3, lt);
  vale.P.yaw = lerp(-PI / 2, -PI / 2 + 1.9, turn);
  vale.reach(0, V().lerpVectors(V(3.62, 1.08, 1.05), V(4.05, 1.18, 1.5), away), 0.1, palmUp, 0.5);
  vale.arm(1, 0.1, 0.1, 0.35);
  mom.follow = () => vale.palm(0).clone().add(V(0, 0.004, 0));
  b.reach(1, V().lerpVectors(b.localToWorld(-0.3, 0.7, 0.2), V(3.35, 1.12, 1.0), lunge * (1 - 0.35 * away)), 0.1, palmUp);
  b.reach(0, V().lerpVectors(b.localToWorld(0.3, 0.7, 0.2), V(3.3, 1.2, 1.15), lunge * (1 - 0.35 * away)), 0.1, palmUp);
  b.P.lean = 0.35 * lunge * (1 - 0.5 * away);
  b.P.leg[0] = { h: 0.5 * lunge, k: 0.3 * lunge, z: 0.03 };
  if (lunge > 0.2 && lunge < 1) b.gait(lunge * 0.6, 0.0);
  b.P.leg[0] = { h: 0.5 * lunge, k: 0.2 * lunge, z: 0.03 }; b.P.leg[1] = { h: -0.15 * lunge, k: 0.05, z: -0.03 };
  b.P.hipY = null;
  lead(b, lt, [[0, mom.headPos()], [1.2, vale.headPos()]], 0.2);
  ek(b, lt, [[0, "fear", 0.9], [0.9, "annoyed", 0.9], [1.5, "hurt", 0.8]]);
  lead(vale, lt, [[0, b.headPos()], [1.2, b.headPos()], [2.0, V(4.5, 1.5, 3.0)]], 0.2);
  leo.reach(0, leo.localToWorld(0.3, 0.7, 0.2), 0.8); leo.arm(1, 0.1, 0.1, 0.3);
  lead(leo, lt, [[0, mom.headPos()], [1.2, b.headPos()]], 0.2); ek(leo, lt, [[0, "shock", 0.8], [1.5, "guilty", 1]]);
  S.macro = true; S.shadowSize = 4;
  S.camKF(lt / 3, { p: [2.9, 1.5, 2.45], t: [3.15, 1.15, 0.9], mm: 45 }, { p: [3.0, 1.48, 2.5], t: [3.3, 1.15, 0.95], mm: 45 });
};

// ---------------------------------------------------------------- SHOT 34 broken friendship
shots3[9] = (S, lt) => {
  const { leo, bunty: b, vale, mom } = S.C, P = S.props;
  S.on(leo, b); nightCrowd(S, lt, 0.95); S.shadowSize = 3; S.macro = true;
  b.place(2.2, 0.8, lerp(PI / 2 - 0.2, PI / 2 + 0.5, sstep(0.0, 0.5, lt)) );
  leo.place(2.85, 0.85, -PI / 2 - 0.2); leo.P.limp = 1;
  void vale; void mom;
  const open = sstep(0.9, 1.5, lt);
  const fistP = V(2.55, 1.12, 0.95);
  leo.reach(0, fistP, 1 - 0.9 * open, V(0, 1, 0.25));
  leo.arm(1, 0.1, 0.1, 0.3);
  for (let i = 0; i < 5; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: leo.palmPt[0], off: V(0.0 + 0.003 * i, -0.035, 0.016 + 0.005 * i), rot: new THREE.Euler(PI / 2 - 0.9 + i * 0.4, 0.3 * i, PI / 2 + 0.7 * i, "ZXY") }]);
  b.arm(0, 0.0, 0.2, 0.3); b.arm(1, 0.0, -0.2, 0.3);
  lead(b, lt, [[0, V(3.7, 1.1, 1.2)], [0.3, leo.headPos()], [1.6, fistP], [2.2, leo.headPos()]], 0.2, 0.8);
  ek(b, lt, [[0, "hurt", 0.7], [0.5, "annoyed", 0.7], [1.4, "hurt", 1], [2.5, "tearful", 0.8]]);
  lead(leo, lt, [[0, V(3.7, 1.1, 1.2)], [0.5, b.headPos()], [0.9, V(2.7, 0.3, 0.9)], [3, V(2.6, 0.2, 0.9)]], 0.18, 0.9);
  ek(leo, lt, [[0, "guilty", 0.8], [1.0, "guilty", 1], [2.0, "tearful", 0.7]]);
  leo.P.hp = 0.18; leo.P.lean = 0.05; leo.P.breath = 1.4;
  S.camKF(lt / 3, { p: [2.55, 1.62, 2.6], t: [2.55, 1.55, 0.85], mm: 55 }, { p: [2.55, 1.62, 2.35], t: [2.55, 1.55, 0.85], mm: 55 });
};

// ---------------------------------------------------------------- SHOT 35 following Vale
export const DOOR = V(13.15, 0, 7.6);
shots3[10] = (S, lt) => {
  const { vale, leo, bunty: b, mom } = S.C;
  S.on(vale, leo, b, mom);
  S.shadowSize = 8;
  const vp = S.walkPath(vale, new Path([V(10.0, 0, 6.9), V(12.2, 0, 7.6), V(14.6, 0, 7.6)]), lt, 0, 2.5, { a: 0.1, d: 0.2 });
  vale.reach(0, vale.localToWorld(0.28, 1.05, 0.34), 0.1, palmUp, 0.5); vale.arm(1, 0.15, 0.1, 0.35);
  mom.P.k = 0.075; mom.follow = () => vale.palm(0).clone().add(V(0, 0.004, 0));
  S.world.valeDoor.rotation.y = -1.5 * sstep(0.0, 0.6, lt);
  const lp = S.walkPath(leo, new Path([V(6.2, 0, 4.9), V(11.0, 0, 4.9), V(12.1, 0, 3.8)]), lt, 0.0, 2.35, { run: 0.55, a: 0.2, d: 0.35, endYaw: PI / 2 });
  leo.P.limp = 1;
  const bp = S.walkPath(b, new Path([V(4.8, 0, 4.4), V(10.3, 0, 4.4), V(11.5, 0, 4.55)]), lt, 0.1, 2.6, { run: 0.55, a: 0.2, d: 0.35, endYaw: PI / 2 });
  void bp; void vp; void lp;
  ek(mom, lt, [[0, "fear", 0.9], [3, "worry", 1]]); mom.gaze(leo.headPos(), undefined, 0.8);
  ek(vale, lt, [[0, "vale"]]);
  lead(leo, lt, [[0, vale.headPos()]], 0.2); ek(leo, lt, [[0, "fear", 0.9], [2, "fear", 1]]);
  ek(b, lt, [[0, "worry", 0.9]]); b.gaze(leo.headPos(), undefined, 0.8);
  if (lt < 2.2) {
    const cx = lerp(5.8, 11.0, sstep(0.0, 2.3, lt));
    S.cam([cx, 1.15, 1.7], [cx + 0.6, 1.0, 5.2], 35);
  } else {
    const u = sstep(2.2, 3.0, lt);
    S.cam([lerp(11.0, 10.55, u), lerp(1.15, 1.62, u), lerp(1.7, 3.25, u)], [lerp(11.6, 17.0, u), lerp(1.0, 1.3, u), lerp(5.2, 4.1, u)], lerp(35, 40, u));
  }
};

// ---------------------------------------------------------------- CABINET
export const CABX = CAB.front;
let reflection: THREE.Mesh | null = null;
function ensureReflection(S: Stage) {
  if (reflection) return reflection;
  const tex = canvasTex(256, 320, (c) => {
    c.clearRect(0, 0, 256, 320);
    const g = c.createLinearGradient(0, 200, 0, 320);
    g.addColorStop(0, "rgba(28,29,36,0.9)"); g.addColorStop(1, "rgba(10,10,14,0.9)");
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 320); c.lineTo(30, 240); c.quadraticCurveTo(128, 215, 226, 240); c.lineTo(256, 320); c.fill();
    c.fillStyle = "#f5f3ee"; c.beginPath(); c.moveTo(108, 232); c.lineTo(148, 232); c.lineTo(128, 290); c.fill();
    c.fillStyle = "#efe3d8"; c.fillRect(110, 190, 36, 48);
    const t = document.createElement("canvas"); t.width = t.height = 256;
    drawFace(t.getContext("2d")!, 256, SPECS.vale, EXPR.vale);
    c.drawImage(t, 56, 40, 144, 160);
    c.fillStyle = SPECS.vale.hair; c.fillRect(52, 24, 152, 38); c.fillRect(50, 34, 12, 70); c.fillRect(194, 34, 12, 70);
  });
  reflection = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.0, depthWrite: false, color: "#9fb4d8" }));
  reflection.rotation.y = PI / 2; reflection.position.set(0.006, 0.28, -0.7);
  S.world.cabDoor.add(reflection);
  return reflection;
}

/** idle life of the miniature residents: breathe, blink, look around, reach toward each other */
export function cabinetMinis(S: Stage, lt: number) {
  const spots: [number, number, number][] = [[18.55, 3.42, 0.4], [18.3, 4.62, 2.6], [18.7, 4.3, -1.4], [18.28, 3.6, 0.9], [18.52, 4.62, -2.2]];
  const y = CAB.shelf + 0.012;
  S.minis.slice(0, 5).forEach((m, i) => {
    S.on(m);
    const [x, z, yaw] = spots[i];
    const nb = spots[(i + 1) % 5];
    m.place(x, z, yaw + Math.sin(S.t * 0.3 + i) * 0.2, y);
    const nbP = V(nb[0], y + 0.1, nb[1]);
    const reach = sstep(0.45, 0.8, Math.sin(S.t * 0.5 + i * 1.7) * 0.5 + 0.5);
    m.gaze(V().lerpVectors(V(x - 3, 1.3, z + Math.sin(S.t * 0.7 + i) * 2), nbP, reach * 0.8), undefined, 0.7);
    if (reach > 0.5) m.reach(i % 2, nbP, 0.2, undefined);
    m.face(["worry", "tense", "fear", "worry", "hurt"][i], 0.6);
    m.P.breath = 1.1 + 0.1 * i;
  });
  void lt;
}

const MOM_LAND = V(18.08, CAB.shelf + 0.01, 4.3), DAD_POS = V(18.36, CAB.shelf + 0.01, 3.98);
const cabinetBase = (S: Stage, lt: number, doorAngle: number) => {
  S.world.setCabDoor(doorAngle);
  S.world.valeDoor.rotation.y = -1.5;
  cabinetMinis(S, lt);
};

// ---------------------------------------------------------------- SHOT 36 through the window
shots3[11] = (S, lt) => {
  const { vale, leo, bunty: b, mom, dad } = S.C;
  S.on(vale, leo, b, mom, dad); S.shadowSize = 9;
  (ensureReflection(S).material as THREE.MeshBasicMaterial).opacity = 0;
  leo.place(11.9, 3.7, PI / 2); leo.P.limp = 1; b.place(11.35, 4.5, PI / 2);
  leo.P.arm[0].tgt = undefined; leo.arm(0, 0.1, 0.1, 0.5); leo.arm(1, 0.1, 0.1, 0.5);
  b.arm(0, 0.1, 0.1, 0.2); b.arm(1, 0.1, 0.1, 0.2);
  lead(leo, lt, [[0, V(17.0, 1.3, 4)]]); lead(b, lt, [[0, V(17.0, 1.3, 4)]]);
  ek(leo, lt, [[0, "fear", 1]]); ek(b, lt, [[0, "fear", 0.8]]);
  leo.P.lean = 0.05; leo.P.breath = 1.8;
  const ang = kf(lt, [[1.15, 0], [2.0, 1.75]]);
  cabinetBase(S, lt, ang);
  // Vale walks in and stops by the cabinet
  const r = S.walkPath(vale, new Path([V(14.6, 0, 7.6), V(16.4, 0, 6.4), V(17.15, 0, 3.15)]), lt, 0.0, 1.2, { a: 0.1, d: 0.35, endYaw: PI / 2 });
  void r;
  const handle = S.world.cabHandle(Math.min(ang, 0.9));
  const open = sstep(1.0, 1.25, lt) * (1 - sstep(1.7, 2.0, lt));
  vale.reach(1, V().lerpVectors(vale.localToWorld(-0.3, 0.9, 0.35), handle, sstep(0.95, 1.2, lt)).lerp(vale.localToWorld(-0.3, 1.0, 0.4), sstep(1.75, 2.1, lt)), 0.4 * open + 0.1);
  // Mom is carried on Vale's left palm, then lowered onto the shelf
  vale.reach(0, V().lerpVectors(vale.localToWorld(0.28, 1.05, 0.34), V(17.7, 1.1, 4.1), sstep(1.9, 2.5, lt)), 0.1, palmUp, 0.5);
  mom.P.k = 0.075;
  const down = sstep(2.0, 2.65, lt);
  mom.follow = () => { const p = vale.palm(0).clone().add(V(0, 0.004, 0)); return p.lerp(MOM_LAND, down).add(V(0, Math.sin(down * PI) * 0.03, 0)); };
  mom.P.yaw = lerp(PI / 2 - 0.4, PI / 2 + 0.2, down);
  if (down > 0.8) { mom.P.lean = -0.05; mom.arm(0, 0.3, 0.4, 0.3); mom.arm(1, 0.3, -0.4, 0.3); mom.P.arm[0].tgt = undefined; }
  lead(mom, lt, [[0, V(17.0, 1.3, 5)], [2.5, V(17.0, 1.3, 5)], [2.8, dad.headPos()]], 0.2);
  ek(mom, lt, [[0, "shock", 0.8], [2.6, "worry", 0.8], [3.0, "shock", 1], [3.6, "shock", 1]]);
  lead(vale, lt, [[0, mom.headPos()]], 0.2);
  // Dad: back turned, then turns
  dad.P.k = 0.075;
  const turn = sstep(3.0, 3.75, lt);
  dad.place(DAD_POS.x, DAD_POS.z, lerp(PI / 2 + 0.1, -PI / 2 - 0.6, turn), DAD_POS.y);
  dad.arm(0, 0.0, 0.1, 0.3); dad.arm(1, 0.0, 0.1, 0.3);
  dad.gaze(turn < 0.2 ? V(25, 1.0, 4) : mom.headPos(), undefined, 0.8);
  ek(dad, lt, [[0, "tense", 0.8], [3.0, "tense", 1], [3.6, "shock", 0.7]]);
  if (turn > 0 && turn < 1) dad.P.talk = 0;
  const push = sstep(0, 4, lt);
  S.camKF(push, { p: [11.0, 1.56, 3.9], t: [18.2, 1.25, 4.05], mm: 50 }, { p: [11.6, 1.5, 3.95], t: [18.2, 1.15, 4.05], mm: 52 }, false);
};

// ---------------------------------------------------------------- SHOT 37 Dad
shots3[12] = (S, lt) => {
  const { leo, mom, dad, vale } = S.C;
  S.on(leo, mom, dad, vale); S.shadowSize = lt < 1.7 ? 1.2 : 9; S.macro = lt < 1.7;
  (ensureReflection(S).material as THREE.MeshBasicMaterial).opacity = 0;
  cabinetBase(S, lt, 1.75);
  vale.place(17.1, 3.1, PI / 2); vale.arm(0, 0.1, 0.1, 0.4); vale.arm(1, 0.1, 0.1, 0.4);
  const meet = sstep(0.55, 1.5, lt);
  const mx = lerp(MOM_LAND.x, 18.2, meet), mz = lerp(MOM_LAND.z, 4.12, meet);
  const dx = lerp(DAD_POS.x, 18.22, meet), dz = lerp(DAD_POS.z, 4.0, meet);
  mom.P.k = 0.075; dad.P.k = 0.075;
  const dy = Math.atan2(mx - dx, mz - dz) , my = Math.atan2(dx - mx, dz - mz);
  dad.place(dx, dz, dy, DAD_POS.y); mom.place(mx, mz, my, DAD_POS.y);
  if (meet > 0 && meet < 1) { dad.gait(meet * 0.12, 0.5 * Math.sin(meet * PI)); mom.gait(meet * 0.12, 0.5 * Math.sin(meet * PI)); }
  // hands: Dad reaches first, Mom takes his hand — fingers close
  const hp = V((mx + dx) / 2, DAD_POS.y + 0.075 * 0.82, (mz + dz) / 2);
  const dr = sstep(0.3, 0.9, lt), take = sstep(1.0, 1.45, lt);
  dad.reach(1, V().lerpVectors(dad.localToWorld(-0.3, 0.8, 0.1), hp.clone().add(V(0, 0, -0.004)), dr), 0.1 + 0.8 * take, V(0, 0.2, -1));
  mom.reach(0, V().lerpVectors(mom.localToWorld(0.3, 0.8, 0.1), hp.clone().add(V(0, 0, 0.004)), sstep(0.8, 1.3, lt)), 0.1 + 0.8 * take, V(0, 0.2, 1));
  dad.arm(0, 0.05, 0.12, 0.25); mom.arm(1, 0.05, -0.12, 0.25);
  lead(dad, lt, [[0, V(17.6, 1.05, 3.9)], [0.2, mom.headPos()]], 0.15, 0.9);
  ek(dad, lt, [[0, "shock", 0.9], [0.5, "shock", 1], [1.5, "joy", 0.5], [2, "tearful", 0.6]]);
  ek(mom, lt, [[0, "shock", 1], [1.2, "tearful", 0.9]]); lead(mom, lt, [[0, dad.headPos()]], 0.15, 0.9);
  dad.P.talk = 0;
  if (lt < 1.7) S.camKF(lt / 1.7, { p: [17.7, 1.07, 4.06], t: [18.25, 1.04, 4.07], mm: 72 }, { p: [17.72, 1.07, 4.06], t: [18.25, 1.04, 4.07], mm: 78 });
  else {
    // outside the window: Leo recognises his father
    S.forceMode = null;
    leo.place(11.9, 3.7, PI / 2); leo.P.lean = 0; leo.P.limp = 1;
    lead(leo, lt, [[0, V(18.3, 1.0, 4)]], 0.2);
    const rec = sstep(2.05, 2.6, lt);
    ek(leo, lt, [[0, "worry", 0.7], [1.9, "worry", 0.9], [2.1, "shock", 0.6], [2.6, "shock", 1], [3, "tearful", 0.6]]);
    leo.P.talk = lt > 1.85 && lt < 2.45 ? 1 : 0;
    leo.P.expr = { ...leo.P.expr, op: Math.max(leo.P.expr.op, 0.25 * (1 - rec) + 0.2) };
    leo.P.breath = 1.7;
    S.macro = false;
    S.camKF(prog(lt, 1.7, 3.0), { p: [13.7, 1.72, 3.95], t: [11.9, 1.7, 3.7], mm: 70 }, { p: [13.5, 1.72, 3.95], t: [11.9, 1.7, 3.7], mm: 78 });
  }
};

// ---------------------------------------------------------------- SHOT 38 final
shots3[13] = (S, lt) => {
  const { mom, dad, vale } = S.C;
  S.on(mom, dad, vale); S.macro = true; S.shadowSize = 1.4;
  const refl = ensureReflection(S);
  const close = kf(lt, [[0.55, 1.75], [1.5, 0.0]]);
  cabinetBase(S, lt, close);
  mom.P.k = 0.075; dad.P.k = 0.075;
  mom.place(18.1, 3.96, -PI / 2, DAD_POS.y); dad.place(18.1, 4.06, -PI / 2, DAD_POS.y);
  const hp = V(18.1, DAD_POS.y + 0.062, 4.01);
  dad.reach(1, hp.clone().add(V(0, 0, 0.003)), 0.85, V(0, 0.2, -1)); mom.reach(0, hp.clone().add(V(0, 0, -0.003)), 0.85, V(0, 0.2, 1));
  dad.arm(0, 0.05, 0.12, 0.25); mom.arm(1, 0.05, -0.12, 0.25);
  mom.P.hy = 0; dad.P.hy = 0;
  mom.gaze(V(11.9, 1.6, 3.7), undefined, 0.9); dad.gaze(V(11.9, 1.6, 3.7), undefined, 0.9);
  ek(mom, lt, [[0, "tearful", 0.9], [1.5, "hurt", 1]]); ek(dad, lt, [[0, "tearful", 0.8], [1.5, "hurt", 1]]);
  mom.P.noBlink = true; dad.P.noBlink = true; mom.P.breath = 0.8; dad.P.breath = 0.8;
  vale.place(17.0, 3.2, PI / 2); vale.P.k = 1; vale.root.visible = true;
  vale.reach(1, S.world.cabHandle(Math.max(close, 0.2) * 0.0 + Math.min(close, 0.9)), 0.4);
  vale.arm(0, 0.1, 0.1, 0.4);
  ek(vale, lt, [[0, "vale"]]);
  (refl.material as THREE.MeshBasicMaterial).opacity = 0.34 * sstep(0.9, 1.4, lt);
  S.cam([17.4, 1.045, 3.99], [18.1, 1.03, 4.0], 85);
  S.camera.up.set(0, 1, 0);
};

export { TILE, hangPt, PI };
export type { Char };
