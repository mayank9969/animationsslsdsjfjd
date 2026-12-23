import * as THREE from "three";
import type { Stage, ShotFn } from "./stage";
import type { Char } from "./character";
import { V, lerp, sstep, prog, kf, Path } from "./util";
import { TILE, HM, TRAY } from "./world";
import { lead, ek, carry, hangPt, palmUp, PI, NR } from "./shots1";

export const shots2: ShotFn[] = [];

/** Vale holds Bunty's glass case on a palm; the miniature stands inside it. Everything is derived from Vale's updated palm. */
export function holdCase(S: Stage, vale: Char, mini: Char, hand: number, o: { open?: number; yaw?: number; offs?: THREE.Vector3; stumble?: number; press?: number; pressSide?: number; face?: THREE.Vector3 } = {}) {
  const P = S.props, c = P.caseG;
  const palm = vale.palmPt[hand];
  const ex = V(), cp = V(), cq = new THREE.Quaternion();
  P.caseLid.rotation.x = -(o.open ?? 0);
  c.visible = true;
  mini.follow = () => {
    P.hold(c, palm, V(0, 0, 0.0), new THREE.Euler(PI / 2, 0, 0));
    c.updateMatrixWorld(true);
    c.getWorldPosition(cp); c.getWorldQuaternion(cq);
    const loc = (x: number, y: number, z: number) => ex.set(x, y, z).applyQuaternion(cq).add(cp).clone();
    const base = o.offs ?? V(0, 0.03, 0);
    const st = o.stumble ?? 0;
    const pos = loc(base.x + Math.sin(st * 9) * 0.012 * st, base.y, base.z);
    const press = o.press ?? 0;
    // pane in the direction of o.face (world point) — palms press against it
    const faceDir = (o.face ?? V(0, 0, 5)).clone().sub(cp); faceDir.y = 0; faceDir.normalize();
    const lx = Math.abs(faceDir.x) > Math.abs(faceDir.z);
    const paneOff = lx ? V(Math.sign(faceDir.x) * 0.15, 0, 0) : V(0, 0, Math.sign(faceDir.z) * 0.12);
    const wp = (dx: number, y: number) => loc(0, 0, 0).add(paneOff.clone().multiplyScalar(0.0)).add(new THREE.Vector3().copy(paneOff).applyQuaternion(cq)).add(lx ? V(0, 0, dx).applyQuaternion(cq) : V(dx, 0, 0).applyQuaternion(cq)).add(V(0, y, 0));
    for (const i of [0, 1]) {
      const rest = mini.localToWorld(i ? -0.3 : 0.3, 0.8, 0.05);
      mini.reach(i, V().lerpVectors(rest, wp(i ? -0.04 : 0.04, 0.12), press), 0.0 + 0.0, V(faceDir.x, 0.0, faceDir.z).multiplyScalar(-1));
      mini.P.arm[i].palm = faceDir.clone().multiplyScalar(-1).setY(0.2);
    }
    mini.P.yaw = o.yaw ?? Math.atan2(faceDir.x, faceDir.z);
    return pos;
  };
}
/** pane touch point on case (world), side pointing to world dir */
export const casePane = (S: Stage, toward: THREE.Vector3, y = 0.15) => {
  const c = S.props.caseG, p = V(); c.getWorldPosition(p);
  const d = toward.clone().sub(p); d.y = 0; d.normalize();
  const q = new THREE.Quaternion(); c.getWorldQuaternion(q);
  return p.add(d.multiplyScalar(0.158)).add(V(0, y, 0));
};
const armFor = (c: Char, w: THREE.Vector3) => {
  const l = c.root.worldToLocal(w.clone());
  return l.x > 0 ? 0 : 1;
};

// ---------------------------------------------------------------- SHOT 12
shots2[0] = (S, lt) => {
  const { vale, trayMan: tm } = S.C;
  S.on(vale, tm); S.crowdDay(S.t); S.shadowSize = 6;
  vale.place(TRAY.x + 0.0, TRAY.z - 0.62, 0); vale.P.lean = 0.28;
  const tp = V(TRAY.x + 0.12, 0.97, TRAY.z + 0.02);
  tm.place(tp.x, tp.z, 0.5, tp.y);
  // foreground walkers crossing in front of lens
  const w1 = S.crowd[4], w2 = S.crowd[5];
  w1.place(1.5 + (lt - 0.3) * 1.3, 0.4, PI / 2); w1.gait(lt * 1.3, 1.3);
  w2.place(-6, 6, 0);
  // passing woman in front of tray
  const wm = S.crowd[6];
  const wx = 3.4 + lt * 1.4; wm.place(wx, -3.3, PI / 2); wm.gait(lt * 1.4, 1.3); wm.gaze(V(0, 1.5, 0));
  const wHead = V(wx, 1.4, -3.3);
  const lower = sstep(0.8, 1.5, lt);
  const dirT = V(wx - tp.x, 0, -3.3 - tp.z).normalize();
  const up = tp.clone().add(V(0, 0.09, 0)).add(dirT.clone().multiplyScalar(0.12));
  const down = tp.clone().add(V(0.015, 0.045, 0.035));
  const armT = V().lerpVectors(up, down, lower);
  tm.reach(0, armT.clone(), 0.2);
  tm.reach(1, tm.localToWorld(-0.3, 0.8, 0.0), 0.2);
  tm.gaze(wHead, undefined, 0.9);
  ek(tm, lt, [[0, "worry", 0.7], [1.2, "fear", 0.8]]);
  // Vale: precise gloved pinch at the tiny man's forearm
  const shoulder = tm.localToWorld(0.355, 1.36, 0.0);
  const pinch = V().lerpVectors(shoulder, armT, 0.62);
  const reachIn = sstep(0.4, 0.85, lt);
  vale.reach(1, V().lerpVectors(vale.localToWorld(-0.4, 0.9, 0.35), pinch, reachIn), 0.65 * reachIn, V(0, -0.4, 1));
  vale.arm(0, 0.15, 0.1, 0.5);
  lead(vale, lt, [[0, V(TRAY.x - 1.5, 1.3, TRAY.z + 3)], [0.35, tp], [1.6, tp]], 0.2);
  S.camKF(lt / 2, { p: [-1.4, 1.38, 3.2], t: [6.3, 1.12, -4.4], mm: 75 }, { p: [-0.3, 1.36, 3.0], t: [6.5, 1.1, -4.4], mm: 75 });
};

// ---------------------------------------------------------------- SHOT 13
shots2[1] = (S, lt) => {
  const { vale, mom, leo } = S.C;
  S.on(vale, mom, leo); S.crowdDay(S.t); S.shadowSize = 6;
  vale.place(TRAY.x + 0.0, TRAY.z - 0.75, 0);
  const walk1 = new Path([V(8.0, 0, -2.75), V(5.4, 0, -2.75)]), walk2 = new Path([V(5.4, 0, -2.75), V(4.2, 0, -1.2)]);
  let m: ReturnType<typeof S.walkPath>, l: ReturnType<typeof S.walkPath>;
  if (lt < 3.0) { m = S.walkPath(mom, walk1, lt, 0, 1.6, { a: 0.05, d: 0.3, endYaw: -PI / 2 }); l = S.walkPath(leo, new Path([V(8.0, 0, -2.0), V(5.55, 0, -2.0)]), lt, 0, 1.6, { a: 0.05, d: 0.3, endYaw: -PI / 2 }); }
  else { m = S.walkPath(mom, walk2, lt, 3.0, 4.0, { a: 0.4, d: 0.3, startYaw: -PI / 2 }); l = S.walkPath(leo, new Path([V(5.55, 0, -2.0), V(4.9, 0, -0.6)]), lt, 3.1, 4.0, { a: 0.4, d: 0.3, startYaw: -PI / 2 }); }
  leo.P.limp = 1;
  // hand on wrist: tightens when Vale speaks
  const grip = lt < 2.0 ? 0.25 : kf(lt, [[2.0, 0.25], [2.3, 0.95]]);
  const wr = leo.localToWorld(-0.37, 0.8, 0.05);
  mom.reach(0, wr, grip); leo.reach(1, wr.clone().add(V(0, 0.02, 0)), 0.15);
  mom.arm(1, 0.3 * 0, 0.1, 0.2);
  // Vale: head first, shoulders follow, eyes keep following
  const turn = kf(lt, [[0.1, 0], [0.7, 1]]), sh = kf(lt, [[0.45, 0], [1.1, 1]]);
  const mp = mom.headPos();
  vale.P.hy = 0; vale.gaze(lt < 0.15 ? V(TRAY.x, 0.9, TRAY.z + 0.5) : V().lerpVectors(V(TRAY.x, 1.1, TRAY.z + 1), mp, turn), undefined, 0);
  vale.P.eyeT = V().lerpVectors(V(TRAY.x, 1.0, TRAY.z + 1), mp, kf(lt, [[0.0, 0], [0.4, 1]]));
  vale.P.headT = V().lerpVectors(V(TRAY.x, 1.0, TRAY.z + 1), mp, turn);
  vale.P.headFollow = 0.9;
  vale.P.twist = 0.35 * sh; vale.P.pYaw = 0.18 * sh;
  vale.P.arm[1].x = 0.0;
  vale.arm(1, 0.3, 0.1, 0.55, 0.3).arm(0, 0.25, 0.1, 0.5, -0.3);
  vale.P.arm[1].tgt = undefined;
  ek(vale, lt, [[0, "vale"], [3, "vale"]]);
  // Mom & Leo faces
  lead(mom, lt, [[0, V(3, 1.5, -2.7)], [1.2, V(3, 1.5, -2.7)], [1.6, vale.headPos()], [2.8, vale.headPos()], [3.3, leo.headPos()]], 0.2);
  ek(mom, lt, [[0, "neutral"], [1.5, "tense", 0.8], [2.3, "fear", 0.6], [3, "stern", 1]]);
  lead(leo, lt, [[0, V(3, 1.5, -2.7)], [1.5, vale.headPos()], [2.4, mom.headPos()], [3.3, V(0, 1.4, 0)]], 0.25);
  ek(leo, lt, [[0, "neutral"], [1.6, "worry", 0.6], [2.5, "worry", 0.9]]);
  void m; void l;
  S.camKF(lt / 4, { p: [3.3, 1.46, 0.6], t: [5.7, 1.25, -3.2], mm: 55 }, { p: [3.5, 1.44, 0.2], t: [5.65, 1.25, -3.3], mm: 58 });
};

// ---------------------------------------------------------------- SHOT 14 photograph
shots2[2] = (S, lt) => {
  const { mom, leo } = S.C, P = S.props;
  S.on(mom, leo); S.shadowSize = 5;
  const tableTop = 0.81;
  const mp = S.C.mom.P;
  void mp;
  S.on(mom, leo);
  S.walkPath(mom, new Path([V(HM.x - 1.7, 0, 1.75), V(HM.x - 0.95, 0, 1.1)]), lt, 0, 0.4, { a: 0.1, d: 0.5, endYaw: 2.3 });
  leo.place(HM.x + 1.05, 0.95, -2.2);
  const bagPos = V(HM.x - 0.5, tableTop, 0.55);
  const set = sstep(0.0, 0.4, lt);
  mom.reach(1, V().lerpVectors(mom.localToWorld(-0.45, 0.9, 0.3), bagPos.clone().add(V(0, 0.2, 0)), set), 0.5);
  mom.reach(0, V().lerpVectors(mom.localToWorld(0.3, 0.8, 0.1), bagPos.clone().add(V(0.1, 0.12, 0.05)), sstep(0.3, 0.6, lt)), 0.3);
  carry(S, P.bag, lt, [{ t: 0, palm: mom.palmPt[1], off: V(0, -0.2, 0.1), rot: new THREE.Euler(PI / 2, 0, 0) }]);
  if (lt > 0.4) S.post(() => { P.bag.visible = true; P.bag.position.copy(bagPos); P.bag.rotation.set(0, 0.5, 0); });
  // photo slides out, Leo picks it up
  const slide = sstep(0.3, 0.75, lt), pick = sstep(0.75, 1.2, lt);
  const flat = V(lerp(HM.x - 0.5, HM.x + 0.32, slide), tableTop + 0.012, lerp(0.5, 0.5, slide));
  const held = leo.localToWorld(0.0, 1.12, 0.38);
  S.post(() => {
    const ph = P.photo; ph.visible = true;
    ph.position.lerpVectors(flat, held, pick);
    ph.rotation.set(-PI / 2 * (1 - pick), 0, 0);
    if (pick > 0) { ph.lookAt(S.camera.position); }
  });
  leo.reach(1, V().lerpVectors(leo.localToWorld(-0.3, 0.7, 0.2), flat.clone().add(V(0.14, 0.05, 0)), sstep(0.6, 0.9, lt)).lerp(held.clone().add(V(-0.15, -0.05, 0.0)), pick), 0.5);
  leo.reach(0, V().lerpVectors(leo.localToWorld(0.3, 0.7, 0.2), held.clone().add(V(0.15, -0.05, 0.0)), pick), 0.5);
  const shut = sstep(0.0, 0.5, lt);
  mom.P.lean = 0.12 * (1 - shut) + 0.1;
  lead(leo, lt, [[0, mom.headPos()], [0.45, flat], [1.2, held], [1.7, mom.headPos()]], 0.2);
  ek(leo, lt, [[0, "neutral"], [1.0, "worry", 0.5], [1.8, "worry", 0.8]]);
  lead(mom, lt, [[0, bagPos], [0.8, flat], [1.4, held], [1.8, V(HM.x + 2, 1.5, 1)]], 0.2);
  ek(mom, lt, [[0, "tense", 0.6], [1.0, "warm", 0.5], [1.8, "tense", 0.9]]);
  const k = sstep(1.25, 1.95, lt);
  S.camKF(k, { p: [HM.x + 2.2, 1.5, 3.3], t: [HM.x + 0.1, 0.95, 0.6], mm: 35 }, { p: [HM.x + 2.0, 1.55, 3.0], t: [HM.x - 0.8, 1.45, 1.1], mm: 40 }, false);
  S.world.updateCurtain(0, S.t, 0);
};

// ---------------------------------------------------------------- SHOT 15 curtain
shots2[3] = (S, lt) => {
  const { mom, leo } = S.C, P = S.props;
  S.on(mom, leo); S.shadowSize = 4; S.macro = false;
  const c = kf(lt, [[0, 0], [0.95, 0.8], [2, 0.82]]);
  const drag = -(c - kf(lt - 0.1, [[0, 0], [0.95, 0.8], [2, 0.82]])) * 9;
  S.world.updateCurtain(c, S.t, drag);
  const lead3 = S.world.curtainLead(c);
  const mx = lead3.x + 0.42;
  mom.place(mx, -2.65, -PI / 2);
  if (lt < 1.0) mom.gait((lt) * 1.0, 0.9);
  mom.reach(1, V(lead3.x + 0.02, 1.38, -3.12), 0.75 - (lt > 1 ? 0.25 : 0));
  mom.arm(0, 0.1, 0.1, 0.4);
  // fingers pause on fabric, tiny tremor
  if (lt > 1.0) mom.reach(1, V(lead3.x + 0.02, 1.38 + Math.sin(lt * 3.2) * 0.004, -3.12), 0.55);
  lead(mom, lt, [[0, V(lead3.x, 1.4, -3.2)], [1.1, V(lead3.x, 1.4, -3.2)], [1.3, V(HM.x + 0.5, 1.4, -1)]], 0.2, 0.8);
  ek(mom, lt, [[0, "tense", 0.8], [1.2, "worry", 0.7], [2, "stern", 1]]);
  leo.place(HM.x + 0.55, -1.2, PI + 0.5);
  lead(leo, lt, [[0, mom.headPos()], [1.9, mom.headPos()]], 0.2);
  ek(leo, lt, [[0, "worry", 0.6], [1.3, "worry", 0.9], [1.7, "guilty", 0.5], [2, "worry", 0.7]]);
  S.post(() => { const ph = P.photo; ph.visible = true; ph.position.set(HM.x + 0.28, 0.81 + 0.15, -0.3); ph.rotation.set(-0.12, -0.45, 0.03); });
  S.camKF(lt / 2, { p: [HM.x + 0.15, 1.36, -0.42], t: [HM.x - 0.45, 1.42, -3.0], mm: 45 }, { p: [HM.x + 0.2, 1.35, -0.55], t: [HM.x - 0.5, 1.42, -3.0], mm: 48 });
};

// ---------------------------------------------------------------- NIGHT: BUNTY'S ROLL
export function nightCrowd(S: Stage, lt: number, tension: number, bellAt = -1) {
  S.crowdNight(S.t, tension, bellAt < 0 ? 99 : lt - bellAt);
  if (bellAt >= 0) S.bellSwing(lt - bellAt);
}
shots2[4] = (S, lt) => {
  const { bunty: b } = S.C, P = S.props;
  S.on(b); nightCrowd(S, lt, 0.25, 0.1); S.shadowSize = 9;
  const pts = [0, 1, 2, 3, 4, 5, 6].map((i) => TILE(i)); 
  const r = S.walkPath(b, new Path(pts), lt, 1.0, 2.6, { run: 0.45, a: 0.25, d: 0.22, endYaw: 0.6, startYaw: PI / 2 });
  if (lt < 1.0) b.place(TILE(0).x, 0.0, PI / 2);
  // throw
  const wind = sstep(0.25, 0.5, lt), rel = sstep(0.5, 0.65, lt);
  if (lt < 1.0) {
    b.reach(1, V().lerpVectors(V().lerpVectors(hangPt(b, -1), b.localToWorld(-0.3, 0.9, 0.2), wind), b.localToWorld(-0.25, 0.9, 0.8), rel), 0.5 * (1 - rel));
    b.P.lean = 0.25 * rel;
    if (lt < 0.55) carry(S, P.die, lt, [{ t: 0, palm: b.palmPt[1], off: V(0, -0.05, 0.05), rot: new THREE.Euler(0.4, 0.4, 0) }]);
  }
  if (lt >= 0.55) P.rollDie(prog(lt, 0.55, 1.2), V(TILE(0).x + 0.35, 1.0, 0.45), V(-2.6, 0, 0.55), 6, 0.8);
  ek(b, lt, [[0, "tense", 0.5], [0.6, "neutral"], [1.6, "tense", 0.6], [2.5, "neutral"], [2.75, "fear", 0.8], [3, "fear", 1]]);
  lead(b, lt, [[0, V(-4, 0.5, 2)], [0.7, V(-2.6, 0, 0.55)], [1.0, V(0.4, 0.2, 0)], [2.7, V(0.4, 1.4, -1)], [2.95, V(-0.6, 1.5, 0.7)]], 0.2);
  // camera: high-angle geography -> low tracking -> close on face/sign
  if (lt < 0.7) S.camKF(lt / 0.7, { p: [-2.0, 9.5, 7.0], t: [-0.8, 0.2, 0.3], mm: 28 }, { p: [-3.0, 8.0, 5.8], t: [-1.5, 0.2, 0.4], mm: 28 }, false);
  else if (lt < 1.35) { const u = sstep(0.7, 1.35, lt); const cx = lerp(-3.0, r.pos.x + 0.9, u); S.cam([cx, lerp(8, 0.5, u), lerp(5.8, 1.5, u)], [lerp(-1.5, r.pos.x + 0.3, u), lerp(0.2, 0.2, u), 0.2], 28); }
  else {
    const f = sstep(2.5, 3.0, lt);
    const cx = r.pos.x + 0.9 - f * 0.4;
    S.cam([lerp(cx, 0.9, f), lerp(0.5, 1.45, f), lerp(1.5, 1.7, f)], [lerp(r.pos.x + 0.3, 0.4, f), lerp(0.2, 1.45, f), 0.0], lerp(28, 45, f));
  }
};

// ---------------------------------------------------------------- SHOT 17 counting
shots2[5] = (S, lt) => {
  const { leo, mom, bunty: b } = S.C, P = S.props, cr = S.crowd;
  S.on(leo, mom, b); nightCrowd(S, lt, 0.55); S.shadowSize = 7;
  const C = V(0.28, 1.08, 0.82);
  leo.place(-0.42, 0.82, PI / 2); leo.P.limp = 1;
  b.place(0.98, 0.82, -PI / 2);
  mom.place(0.28, 1.38, PI);
  // hands: pooling notes onto Mom's open palm
  const drop = (t0: number) => sstep(t0, t0 + 0.35, lt);
  mom.reach(0, C.clone().add(V(0.0, -0.02, 0.0)), 0.1, palmUp);
  mom.reach(1, V().lerpVectors(mom.localToWorld(-0.3, 0.9, 0.2), C.clone().add(V(0.14, 0.1, -0.05)), sstep(0.3, 0.7, lt)), 0.4);
  const lh = V().lerpVectors(leo.localToWorld(0.3, 0.9, 0.3), C.clone().add(V(-0.16, 0.1, 0.0)), drop(0.2));
  leo.reach(1, lh.clone(), 0.45, palmUp);
  leo.reach(0, leo.localToWorld(0.3, 0.9, 0.3).lerp(C.clone().add(V(-0.17, 0.12, 0.08)), drop(0.6)), 0.4, palmUp);
  b.reach(0, V().lerpVectors(b.localToWorld(0.3, 0.9, 0.3), C.clone().add(V(0.16, 0.1, 0.0)), drop(0.3)), 0.45, palmUp);
  b.reach(1, V().lerpVectors(b.localToWorld(-0.3, 0.9, 0.3), C.clone().add(V(0.17, 0.12, -0.08)), drop(0.7)), 0.4, palmUp);
  // 6 notes: 500, 100x4, 50 = 950
  const vals = [500, 100, 100, 100, 100, 50];
  const src = [mom.palmPt[0], leo.palmPt[1], leo.palmPt[0], b.palmPt[0], b.palmPt[1], mom.palmPt[1]];
  vals.forEach((v, i) => {
    const t0 = [0, 0.7, 1.1, 0.9, 1.3, 0.5][i];
    carry(S, P.setNote(i, v), lt, [{ t: 0, palm: src[i], off: V(0, -0.05, 0.012 + 0.003 * i) }, { t: t0 + 0.55, palm: mom.palmPt[0], off: V(0, -0.05, 0.015 + 0.004 * i) }], 0.4);
  });
  S.post(() => { const t = P.tally; t.visible = lt > 1.4; t.position.copy(C).add(V(0.0, 0.34, 0.0)); t.lookAt(S.camera.position); });
  lead(mom, lt, [[0, V(0.28, 1.0, 0.82)], [0.8, V(0.28, 1.0, 0.82)], [1.0, V(2.8, 1.5, 2.6)], [3, V(2.8, 1.5, 2.6)]], 0.2);
  ek(mom, lt, [[0, "tense"], [1.0, "worry", 1], [3, "fear", 0.7]]);
  lead(leo, lt, [[0, V(0.28, 1.0, 0.82)], [1.5, V(0.28, 1.0, 0.82)], [2.2, V(2.8, 1.5, 2.6)]], 0.2);
  ek(leo, lt, [[0, "worry", 0.7], [2.5, "worry", 1]]);
  lead(b, lt, [[0, V(0.28, 1.0, 0.82)], [2.0, V(0.28, 1.0, 0.82)], [2.6, V(2.8, 1.5, 2.6)]], 0.2);
  ek(b, lt, [[0, "worry", 0.6], [3, "fear", 0.7]]);
  // the family decides
  const man = cr[0], wife = cr[1], k1 = cr[2], k2 = cr[3];
  man.place(2.9, 2.3, -2.4); wife.place(3.6, 2.4, -2.9); k1.place(3.2, 3.1, -3.0); k2.place(3.85, 3.2, -2.9);
  const pocketA = sstep(2.3, 2.8, lt) * (1 - sstep(3.3, 3.6, lt));
  man.reach(1, V().lerpVectors(hangPt(man, -1), man.localToWorld(-0.3, 0.75, 0.12), pocketA), 0.3);
  const hold = sstep(3.0, 3.35, lt);
  wife.reach(0, V().lerpVectors(hangPt(wife, 1), man.localToWorld(-0.38, 1.05, 0.05), hold), 0.7);
  lead(man, lt, [[0, C], [2.4, V(0.28, 1.0, 0.82)], [3.1, wife.headPos()], [3.6, k1.headPos()]], 0.2);
  ek(man, lt, [[0, "tense"], [2.4, "worry", 0.7], [3.3, "guilty", 0.9]]);
  lead(wife, lt, [[0, C], [2.5, C], [2.8, k1.headPos()], [3.3, man.headPos()]], 0.2);
  ek(wife, lt, [[0, "tense"], [2.6, "fear", 0.9]]);
  k1.gaze(C); k2.gaze(C); k1.face("fear", 0.6); k2.face("worry", 0.8);
  man.P.talk = 0; wife.P.talk = lt > 3.0 && lt < 3.6 ? 1 : 0;
  const pan = sstep(2.1, 3.0, lt);
  S.cam([lerp(0.28, 1.9, pan), lerp(1.35, 1.45, pan), lerp(-0.25, -0.35, pan)], [lerp(0.28, 3.3, pan), lerp(1.1, 1.3, pan), lerp(0.82, 2.4, pan)], lerp(50, 50, pan));
};

// ---------------------------------------------------------------- SHOT 18 three-shot
shots2[6] = (S, lt) => {
  const { leo, bunty: b, vale, mom } = S.C, P = S.props;
  S.on(leo, b, vale, mom); nightCrowd(S, lt, 0.8); S.shadowSize = 6;
  leo.place(-0.35, 0.2, 0.85); leo.P.limp = 1;
  b.place(0.45, 0.05, -0.75);
  mom.place(-1.3, 0.6, 1.2);
  const vp = S.walkPath(vale, new Path([V(3.0, 0, -0.9), V(1.35, 0, -0.55)]), lt, 0, 1.2, { a: 0.2, d: 0.4, endYaw: -1.15 });
  void vp;
  const palm = V(0.95, 1.22, -0.12), away = V(1.6, 1.15, -0.55);
  const pT = V().lerpVectors(vale.localToWorld(-0.3, 0.9, 0.25), palm, sstep(1.7, 2.2, lt)).lerp(away, sstep(2.75, 3.0, lt));
  vale.reach(1, pT, 0.12, palmUp, 0.5); vale.arm(0, 0.1, 0.1, 0.3);
  const k = sstep(2.45, 3.0, lt);
  b.P.k = lerp(1, 0.075, k * k * (3 - 2 * k));
  b.follow = () => { const pp = vale.palm(1); const e = k * k * (3 - 2 * k); const r = V().lerpVectors(V(0.45, 0, 0.05), pp.clone().add(V(0, 0.004, 0)), e); r.y += Math.sin(e * PI) * 0.12; return r; };
  b.P.yaw = lerp(-0.75, -1.0, k);
  if (lt > 2.4) P.ding(V(0.5, 0.9 * (1 - k) + 0.9, 0.05), lt - 2.45, 1.2);
  // Leo: looks at Bunty, speaks, then reaches & stops
  const reachL = sstep(2.65, 2.85, lt);
  leo.reach(1, V().lerpVectors(leo.localToWorld(-0.3, 0.8, 0.1), V().lerpVectors(palm, V(0.8, 1.15, -0.1), 0.0), reachL), 0.1, palmUp);
  leo.P.lean = 0.2 * reachL - 0.12 * sstep(2.85, 3.0, lt); leo.arm(0, 0.2, 0.1, 0.4);
  leo.P.leg[0] = { ...leo.P.leg[0], h: 0.25 * reachL, k: 0.1 };
  lead(leo, lt, [[0, b.headPos()], [2.5, b.headPos()]], 0.2);
  ek(leo, lt, [[0, "guilty", 0.8], [1.7, "worry", 0.8], [2.6, "shock", 0.9]]);
  lead(b, lt, [[0, leo.headPos()], [2.2, vale.headPos()]], 0.2);
  ek(b, lt, [[0, "worry", 0.7], [1.5, "smile", 0.5], [2.3, "shock", 0.8], [3, "fear", 1]]);
  b.P.arm[0].tgt = undefined;
  b.arm(1, 0.1, 0.1, 0.2).arm(0, 0.1, 0.1, 0.2);
  lead(vale, lt, [[0, b.headPos()]], 0.2); ek(vale, lt, [[0, "vale"]]);
  lead(mom, lt, [[0, b.headPos()], [2.0, vale.headPos()]], 0.2); ek(mom, lt, [[0, "fear", 0.6]]);
  S.camKF(lt / 3, { p: [0.35, 1.5, 3.1], t: [0.4, 1.3, 0.0], mm: 30 }, { p: [0.5, 1.46, 2.9], t: [0.55, 1.28, 0.0], mm: 32 });
};

// ---------------------------------------------------------------- SHOT 19 case macro
export function valeCaseSetup(S: Stage, lt: number, o: { vale?: [number, number, number]; yaw?: number; palmL?: THREE.Vector3; palmR?: THREE.Vector3; bunty?: any } = {}) {
  const { vale } = S.C;
  S.on(vale);
  const vp = o.vale ?? [1.2, -0.55, -0.9];
  vale.place(vp[0], vp[1], vp[2]);
  void lt;
  return vale;
}
shots2[7] = (S, lt) => {
  const { vale, bunty: b, leo } = S.C, P = S.props;
  S.on(vale, b, leo); nightCrowd(S, lt, 0.8); S.macro = true; S.shadowSize = 2.2;
  vale.place(1.25, -0.5, -1.0);
  const L = V(0.72, 1.06, -0.2);
  vale.reach(0, L, 0.1, palmUp, 0.5);
  const lower = sstep(0.1, 1.3, lt);
  const rStart = V(0.82, 1.4, -0.1), rEnd = V(0.72, 1.14, -0.2);
  vale.reach(1, V().lerpVectors(rStart, rEnd, lower).add(V(0, Math.sin(lower * PI) * 0.0, 0)), 0.3, palmUp);
  const lid = sstep(0.0, 0.2, lt) * (1 - sstep(2.45, 2.85, lt));
  // after lowering, right hand moves to close the lid
  const close = sstep(1.8, 2.5, lt);
  if (lt > 1.5) vale.reach(1, V().lerpVectors(rEnd, V(0.72, 1.44, -0.16), sstep(1.5, 2.0, lt)).lerp(V(0.72, 1.4, -0.28), close * 0.0), 0.2, V(0, -1, 0));
  holdCase(S, vale, b, 0, { open: lid * 1.5, stumble: sstep(1.25, 1.5, lt) * (1 - sstep(1.5, 1.9, lt)), press: sstep(1.9, 2.3, lt), face: S.camera.position });
  const hopIn = sstep(0.15, 1.25, lt);
  const base = b.follow!;
  b.follow = () => {
    const casePos = base();
    const handPos = vale.palm(1).clone().add(V(0, 0.006, 0));
    const e = hopIn * hopIn * (3 - 2 * hopIn);
    return handPos.lerp(casePos, e);
  };
  b.P.k = 0.075;
  b.P.lean = 0.1 + 0.25 * sstep(1.25, 1.4, lt) * (1 - sstep(1.4, 1.9, lt));
  ek(b, lt, [[0, "fear", 0.8], [1.3, "shock", 0.9], [2.0, "worry", 1]]);
  b.gaze(V(0.0, 1.35, 0.5), undefined, 0.8);
  leo.place(-0.35, 0.5, 1.0); leo.arm(0, 0.2, 0.1, 0.4); leo.P.arm[1].tgt = undefined; leo.arm(1, 0.5, 0.1, 0.6, -0.6);
  lead(leo, lt, [[0, V(0.72, 1.1, -0.2)]]); ek(leo, lt, [[0, "worry", 0.9], [2, "hurt", 0.9]]);
  lead(vale, lt, [[0, V(0.72, 1.1, -0.2)], [1.0, V(0.72, 1.1, -0.2)], [2.4, leo.headPos()]], 0.2); ek(vale, lt, [[0, "vale"]]);
  void P;
  S.camKF(lt / 3, { p: [0.25, 1.42, 1.75], t: [0.72, 1.18, -0.2], mm: 60 }, { p: [0.4, 1.36, 1.55], t: [0.72, 1.16, -0.2], mm: 66 });
};

// ---------------------------------------------------------------- SHOT 20
shots2[8] = (S, lt) => {
  const { vale, bunty: b, leo, mom } = S.C;
  S.on(vale, b, leo, mom); nightCrowd(S, lt, 0.85); S.shadowSize = 5;
  const slide = sstep(0.55, 1.2, lt);
  vale.place(lerp(1.25, 1.95, slide), lerp(-0.5, -0.95, slide), -1.1);
  if (slide > 0 && slide < 1) vale.gait(slide * 1.2, 0.8, 0);
  const Lp = V().lerpVectors(V(0.78, 1.1, -0.3), V(1.45, 1.15, -0.75), slide);
  vale.reach(0, Lp, 0.1, palmUp, 0.5); vale.arm(1, 0.1, 0.1, 0.3, -0.5);
  holdCase(S, vale, b, 0, { open: 0, press: 1, face: V(-1, 1.2, 0.6) });
  b.P.k = 0.075;
  ek(b, lt, [[0, "worry", 0.9], [1.5, "fear", 0.8]]);
  b.gaze(leo.headPos(), undefined, 0.8);
  leo.place(-0.2, 0.7, 1.9); leo.P.limp = 1;
  const fol = sstep(0.1, 0.55, lt) * (1 - 0.35 * sstep(0.9, 1.3, lt));
  const lower = sstep(2.2, 3.0, lt);
  const cTarget = V().lerpVectors(V(0.78, 1.1, -0.3), Lp, 0.8);
  const rt = V().lerpVectors(leo.localToWorld(-0.3, 0.8, 0.2), cTarget, fol);
  leo.reach(1, V().lerpVectors(rt, leo.localToWorld(-0.3, 0.6, 0.1), lower), 0.0 + 0.3 * (1 - lower));
  leo.reach(0, leo.localToWorld(0.3, 0.6, 0.1), 0.2);
  leo.P.lean = 0.25 * fol * (1 - lower);
  mom.place(0.0, 1.5, 2.2); mom.P.limp = 0;
  const touch = sstep(1.3, 1.9, lt);
  mom.reach(0, V().lerpVectors(mom.localToWorld(0.3, 0.8, 0.1), leo.localToWorld(-0.37, 1.42, 0.0), touch), 0.5);
  mom.arm(1, 0.1, 0.1, 0.3);
  lead(leo, lt, [[0, V(0.8, 1.2, -0.3)], [1.2, V(0.8, 1.2, -0.3)], [1.6, mom.headPos()], [2.4, V(0.8, 1.2, -0.3)]], 0.2);
  ek(leo, lt, [[0, "worry", 0.9], [1.8, "hurt", 0.9], [2.6, "guilty", 0.9]]);
  lead(mom, lt, [[0, V(0.8, 1.2, -0.3)], [1.0, leo.headPos()]], 0.2); ek(mom, lt, [[0, "fear", 0.6], [1.5, "stern", 0.8], [2.6, "worry", 0.8]]);
  lead(vale, lt, [[0, leo.headPos()]], 0.2); ek(vale, lt, [[0, "vale"]]);
  S.camKF(lt / 3, { p: [-2.7, 1.85, 2.8], t: [1.0, 1.15, -0.4], mm: 45 }, { p: [-2.5, 1.8, 2.7], t: [1.1, 1.15, -0.45], mm: 45 }, true);
};

// ---------------------------------------------------------------- SHOT 21 through glass
shots2[9] = (S, lt) => {
  const { vale, bunty: b, leo } = S.C;
  S.on(vale, b, leo); S.macro = true; S.shadowSize = 1.6; nightCrowd(S, lt, 0.85);
  vale.place(1.15, -0.1, -1.9);
  const L = V(0.62, 1.12, 0.1);
  vale.reach(0, L, 0.1, palmUp, 0.5); vale.arm(1, 0.1, 0.1, 0.3);
  const raise = sstep(0.3, 0.9, lt);
  holdCase(S, vale, b, 0, { open: 0, press: 0, face: V(-3, 1.2, 1.0) });
  const base = b.follow!;
  b.follow = () => {
    const p = base();
    const c = S.props.caseG;
    const cp = V(); c.getWorldPosition(cp);
    const q = new THREE.Quaternion(); c.getWorldQuaternion(q);
    const pane = V(-0.145, 0.16, 0.0).applyQuaternion(q).add(cp);
    const rest = b.localToWorld(-0.3, 0.8, 0.05);
    b.reach(1, V().lerpVectors(rest, pane.clone().add(V(0, 0.0, 0.0)), raise), 0.0, V(-1, 0, 0));
    b.P.arm[1].palm = V(-1, 0.0, 0.0);
    b.arm(0, 0.0, 0.1, 0.3);
    b.P.yaw = -PI / 2 - 0.15;
    return p;
  };
  b.P.k = 0.075;
  leo.place(-0.1, 0.6, 2.15); leo.P.limp = 1;
  const fingerT = V(0.5, 1.28, 0.1);
  const touch = sstep(0.55, 1.2, lt);
  leo.reach(1, V().lerpVectors(leo.localToWorld(-0.3, 0.7, 0.2), fingerT.clone().add(V(-0.03, 0, 0)), touch), 0.5, V(1, 0, 0));
  leo.P.arm[1].point = true;
  leo.arm(0, 0.0, 0.1, 0.3); leo.P.lean = 0.12 * touch;
  lead(leo, lt, [[0, V(0.55, 1.28, 0.1)]], 0.2); ek(leo, lt, [[0, "worry", 0.9], [1.2, "hurt", 1]]);
  lead(b, lt, [[0, V(0.0, 1.5, 0.5)], [0.9, V(0.0, 1.5, 0.5)], [1.4, leo.headPos()]], 0.25);
  ek(b, lt, [[0, "worry", 0.8], [1.0, "hurt", 0.6], [1.6, "warm", 0.4]]);
  lead(vale, lt, [[0, V(0.62, 1.2, 0.1)]], 0.2); ek(vale, lt, [[0, "vale"]]);
  S.camKF(lt / 2, { p: [0.28, 1.34, 0.95], t: [0.52, 1.25, 0.1], mm: 85 }, { p: [0.3, 1.32, 0.88], t: [0.5, 1.25, 0.1], mm: 90 });
};

// ---------------------------------------------------------------- SHOT 22 Leo's safe roll
shots2[10] = (S, lt) => {
  const { leo, mom } = S.C, P = S.props;
  S.on(leo, mom); nightCrowd(S, lt, 0.7); S.shadowSize = 5;
  leo.place(TILE(1).x, 0, 0.5); leo.P.limp = 1;
  mom.place(TILE(1).x - 0.85, 0.75, 1.1);
  const th = sstep(0.0, 0.3, lt);
  leo.reach(1, V().lerpVectors(leo.localToWorld(-0.3, 0.9, 0.35), leo.localToWorld(-0.25, 0.85, 0.7), th), 0.5 * (1 - th));
  leo.P.lean = 0.12 * th;
  if (lt < 0.3) carry(S, P.die, lt, [{ t: 0, palm: leo.palmPt[1], off: V(0, -0.05, 0.05) }]);
  else P.rollDie(prog(lt, 0.3, 0.95), V(TILE(1).x + 0.3, 1.0, 0.5), V(TILE(1).x + 0.95, 0.0, 0.5), 2, 0.4);
  const relax = sstep(0.95, 1.3, lt);
  leo.P.lean -= 0.06 * relax; leo.P.breath = lerp(2.3, 1, relax);
  const hand = sstep(0.8, 1.4, lt);
  mom.reach(0, V().lerpVectors(mom.localToWorld(0.3, 0.8, 0.1), leo.localToWorld(0.3, 1.0, 0.36), hand), 0.4, palmUp);
  mom.arm(1, 0.1, 0.1, 0.3);
  leo.reach(0, V().lerpVectors(leo.localToWorld(0.3, 0.6, 0.1), leo.localToWorld(0.3, 1.0, 0.36), sstep(1.2, 1.6, lt)), 0.1 + 0.8 * sstep(1.5, 1.9, lt), palmUp);
  for (let i = 0; i < 5; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: mom.palmPt[0], off: V(0, -0.05, 0.012 + 0.004 * i) }, { t: 1.6, palm: leo.palmPt[0], off: V(0, -0.045, 0.012 + 0.004 * i) }], 0.3);
  lead(leo, lt, [[0, V(TILE(1).x + 0.9, 0.2, 0.5)], [0.9, V(TILE(1).x + 0.9, 0.2, 0.5)], [1.2, mom.headPos()], [2.1, mom.headPos()], [2.4, leo.localToWorld(0.3, 1.0, 0.36)]], 0.2);
  ek(leo, lt, [[0, "tense"], [0.9, "tense", 0.8], [1.1, "worry", 0.2], [1.6, "neutral"], [2.3, "smile", 0.5], [3, "guilty", 0.4]]);
  lead(mom, lt, [[0, V(TILE(1).x + 0.9, 0.2, 0.5)], [0.6, leo.headPos()]], 0.2);
  ek(mom, lt, [[0, "tense", 0.6], [1.2, "warm", 0.6], [2.4, "smile", 0.7]]);
  S.camKF(lt / 3, { p: [-2.35, 1.45, 2.2], t: [-3.45, 1.25, 0.6], mm: 55 }, { p: [-2.6, 1.42, 2.1], t: [-3.45, 1.28, 0.6], mm: 58 });
};

// ---------------------------------------------------------------- SHOT 23 Mom rolls three
shots2[11] = (S, lt) => {
  const { mom, leo } = S.C, P = S.props;
  S.on(mom, leo); nightCrowd(S, lt, 0.8); S.shadowSize = 6;
  const r = S.walkPath(mom, new Path([TILE(7), TILE(8), TILE(9), V(TILE(10).x - 0.05, 0, 0.0)]), lt, 0.5, 1.9, { a: 0.3, d: 0.3, endYaw: 0.3 });
  const th = sstep(0.0, 0.3, lt);
  if (lt < 0.5) { mom.reach(1, V().lerpVectors(mom.localToWorld(-0.3, 0.8, 0.2), mom.localToWorld(-0.25, 0.8, 0.7), th), 0.3); mom.P.lean += 0.15 * th; }
  P.rollDie(prog(lt, 0.0, 0.5), V(TILE(7).x + 0.2, 0.8, 0.5), V(TILE(7).x + 0.9, 0.0, 0.55), 3, 0.6);
  leo.place(TILE(8).x - 0.4, 0.95, PI / 2 - 0.4); leo.P.limp = 1;
  leo.reach(0, leo.localToWorld(0.3, 0.9, 0.2), 0.9); leo.arm(1, 0.1, 0.1, 0.3);
  for (let i = 0; i < 3; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: leo.palmPt[0], off: V(0, -0.045, 0.012 + 0.004 * i) }]);
  lead(mom, lt, [[0, V(TILE(7).x + 0.9, 0.1, 0.55)], [0.5, V(TILE(10).x, 0.1, 0)], [1.8, V(TILE(10).x, 0.1, 0)], [2.0, V(TILE(10).x, 1.05, -1.0)], [2.3, leo.headPos()]], 0.2);
  ek(mom, lt, [[0, "tense", 0.4], [1.0, "smile", 0.6], [1.9, "smile", 0.6], [2.1, "stern", 1], [2.8, "fear", 0.7]]);
  const x = r.pos.x;
  if (lt < 0.5) S.camKF(lt / 0.5, { p: [TILE(7).x + 0.4, 0.34, 1.35], t: [TILE(7).x + 0.9, 0.08, 0.55], mm: 30 }, { p: [TILE(7).x + 0.7, 0.3, 1.3], t: [TILE(7).x + 0.9, 0.08, 0.55], mm: 30 }, false);
  else if (lt < 1.9) S.cam([x + 0.55, 0.26, 1.2], [x + 0.25, 0.14, 0.0], 30);
  else { const t = sstep(1.9, 2.6, lt); S.cam([lerp(x + 0.55, TILE(10).x - 0.9, t), lerp(0.26, 1.2, t), lerp(1.2, 2.0, t)], [lerp(x + 0.25, TILE(10).x + 0.2, t), lerp(0.14, 1.25, t), lerp(0, -0.4, t)], 30); }
};

// ---------------------------------------------------------------- SHOT 24 triangle
shots2[12] = (S, lt) => {
  const { mom, leo, vale, bunty: b } = S.C, P = S.props;
  S.on(mom, leo, vale, b); nightCrowd(S, lt, 0.9); S.shadowSize = 8;
  mom.place(3.55, 0.1, 0.4); leo.place(1.5, 1.6, 1.2); leo.P.limp = 1;
  const settle = sstep(0, 0.9, lt);
  vale.place(3.6, 2.75, PI);
  const caseT = V(lerp(3.7, 3.55, settle), 1.05, 2.15);
  vale.reach(armFor(vale, caseT), caseT, 0.1, palmUp, 0.5);
  vale.arm(armFor(vale, caseT) ? 0 : 1, 0.1, 0.1, 0.3);
  holdCase(S, vale, b, armFor(vale, caseT), { open: 0, press: 0.0, face: V(3.5, 1.2, 0.2) });
  b.P.k = 0.075;
  mom.reach(1, mom.localToWorld(-0.3, 0.7, 0.2), 0.2); mom.arm(0, 0.1, 0.1, 0.2);
  leo.reach(0, leo.localToWorld(0.3, 1.0, 0.3), 0.9, palmUp);
  for (let i = 0; i < 5; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: leo.palmPt[0], off: V(0, -0.045, 0.012 + 0.004 * i) }]);
  leo.arm(1, 0.1, 0.1, 0.3);
  lead(mom, lt, [[0, leo.headPos()], [0.9, vale.headPos()]], 0.2); ek(mom, lt, [[0, "stern", 0.8], [1, "worry", 0.9]]);
  lead(leo, lt, [[0, V(3.5, 1.0, 2.1)]], 0.2); ek(leo, lt, [[0, "worry", 0.9]]);
  lead(vale, lt, [[0, mom.headPos()], [1.2, leo.headPos()]], 0.2); ek(vale, lt, [[0, "vale"]]);
  ek(b, lt, [[0, "worry", 0.8]]); b.gaze(mom.headPos(), undefined, 0.8);
  S.camKF(lt / 2, { p: [7.6, 2.5, 4.4], t: [3.0, 1.0, 1.4], mm: 28 }, { p: [6.9, 2.2, 3.9], t: [3.0, 1.0, 1.4], mm: 28 }, true);
};

export { NR, TRAY };
