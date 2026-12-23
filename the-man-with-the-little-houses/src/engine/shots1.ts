import * as THREE from "three";
import type { Stage, ShotFn } from "./stage";
import { lerpAngle } from "./stage";
import { Char, exprAt } from "./character";
import { V, clamp, lerp, sstep, prog, kf, kfV, Path, easeOut } from "./util";
import { TILE, tileX, CL, HM, GATE, TRAY } from "./world";

export const NR = new THREE.Euler(Math.PI / 2, 0, Math.PI / 2, "ZXY"); // note lying in a palm, long side along fingers
export const PI = Math.PI;

/** eyes lead, head follows ~0.22s later */
export const lead = (c: Char, lt: number, keys: [number, THREE.Vector3][], lag = 0.22, follow = 0.7) => c.gaze(kfV(lt, keys), kfV(lt - lag, keys), follow);
export const ek = (c: Char, lt: number, keys: [number, string, number?][]) => { c.P.expr = exprAt(lt, keys); };
export const yk = (lt: number, keys: [number, number][]) => kf(lt, keys);
export const blendLegs = (c: Char, h0: number, k0: number, h1: number, k1: number, w: number, i: number) => {
  const l = c.P.leg[i]; l.h = lerp(l.h, lerp(h0, h1, 1) , w * 0) + (lerp(h0, h1, 1) - l.h) * w; l.k = l.k + (lerp(k0, k1, 1) - l.k) * w; l.a = undefined;
};
/** note / prop follows hands: segs = [{t, palm}] fully in seg at t, blended from the previous during `blend` seconds */
export function carry(S: Stage, o: THREE.Object3D, lt: number, segs: { t: number; palm: THREE.Object3D; off?: THREE.Vector3; rot?: THREE.Euler }[], blend = 0.22) {
  S.post(() => {
    let k = 0;
    for (let i = 1; i < segs.length; i++) if (lt >= segs[i].t - blend) k = i;
    const put = (s: (typeof segs)[0], tgt: THREE.Object3D) => { S.props.hold(tgt, s.palm, s.off ?? V(0, -0.05, 0.012), s.rot ?? NR); };
    put(segs[k], o);
    if (k > 0 && lt < segs[k].t) {
      const w = clamp((lt - (segs[k].t - blend)) / blend);
      const a = new THREE.Object3D(); put(segs[k - 1], a);
      const b = new THREE.Object3D(); put(segs[k], b);
      o.position.lerpVectors(a.position, b.position, w * w * (3 - 2 * w));
      o.quaternion.slerpQuaternions(a.quaternion, b.quaternion, w * w * (3 - 2 * w));
    }
    o.visible = true;
  });
}
export const hangPt = (c: Char, side: number) => c.localToWorld(side * 0.4, 0.8, 0.06);
export const palmUp = V(0, 1, 0);
export const tip = (n: number, t: number, a = 1) => Math.sin(t * n) * a;

export const shots1: ShotFn[] = [];

// ---------------------------------------------------------------- SHOT 01
shots1[0] = (S, lt) => {
  const w = S.C.womanA, P = S.props;
  S.on(w); S.crowdDay(S.t); S.shadowSize = 5;
  P.rollDie(prog(lt, 0, 0.62), V(-4.4, 0.7, 0.0), V(-3.4, 0, 0.55), 4, 0.5);
  const r = S.walkPath(w, new Path([V(-4.3, 0, 0), V(-1.2, 0, 0)]), lt, 0.45, 1.2, { run: 0.9, endYaw: PI / 2, a: 0.22, d: 0.2 });
  const raise = sstep(1.05, 1.5, lt);
  const hold = V(-0.93, 1.2, -0.08);
  w.reach(0, V().lerpVectors(hangPt(w, 1), hold, raise), 0.5, palmUp);
  const count = prog(lt, 1.55, 1.95);
  w.reach(1, V().lerpVectors(hangPt(w, -1), hold.clone().add(V(0.0 + count * 0.1, 0.07 - count * 0.02, 0.1)), raise), 0.3);
  ek(w, lt, [[0, "worry", 0.7], [1.1, "worry", 1], [1.9, "worry", 1]]);
  lead(w, lt, [[0, V(-1, 1, 3)], [1.15, V(-1, 1, 3)], [1.3, V(-0.93, 1.1, -0.05)]]);
  for (let i = 0; i < 4; i++) {
    const shift = clamp(count * 4.4 - i, 0, 1);
    carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: w.palmPt[0], off: V(-0.05 * shift * 0 + 0.0, -0.05 - shift * 0.0, 0.012 + 0.004 * i + shift * 0.03) }]);
    P.notes[i].visible = lt > 1.0;
  }
  if (lt < 1.55) {
    const cx = r.pos.x + lerp(0.7, 0.2, prog(lt, 0.9, 1.3));
    const tilt = sstep(1.12, 1.52, lt);
    S.cam([cx, lerp(0.25, 0.95, tilt), lerp(1.1, 2.1, tilt)], [lerp(cx + 0.2, r.pos.x, tilt), lerp(0.1, 1.55, tilt), 0], 28);
  } else S.camKF(prog(lt, 1.55, 2.0), { p: [0.05, 1.36, 1.55], t: [-0.95, 1.2, -0.1], mm: 60 }, { p: [-0.1, 1.32, 1.35], t: [-0.95, 1.2, -0.1], mm: 70 });
  if (lt >= 1.55) S.macro = true, S.shadowSize = 3;
};

// ---------------------------------------------------------------- SHOT 02
shots1[1] = (S, lt) => {
  const { womanA: w, ownerF: o, brotherA: b } = S.C, P = S.props;
  S.on(w, o, b); S.crowdDay(S.t); S.shadowSize = 6;
  const wy = yk(lt, [[0, 2.0], [0.7, 2.0], [1.0, 0.75], [1.45, 0.75], [1.85, 2.42]]);
  w.place(-1.2, 0, wy);
  o.place(-0.45, -0.85, -0.72);
  const run = S.walkPath(b, new Path([V(2.4, 0, 3.4), V(-0.55, 0, 0.72)]), lt, 0.05, 1.0, { run: 0.6, a: 0.25, d: 0.3, endYaw: Math.atan2(-0.65, -0.72) });
  // brother: hand dives into pocket while moving, produces note, places it
  const pocket = b.localToWorld(-0.28, 0.72, 0.1);
  const out = sstep(0.3, 0.6, lt) * (1 - sstep(0.95, 1.1, lt));
  const give = sstep(0.95, 1.25, lt);
  const meet = V(-0.88, 1.08, 0.5);
  b.reach(1, V().lerpVectors(V().lerpVectors(hangPt(b, -1), pocket, sstep(0.2, 0.45, lt)), meet, give), 0.45);
  b.P.lean += 0.06 * (1 - give);
  b.face(lt > 1.1 ? "grin" : "tense", 0.8); b.P.breath = 2.4; b.gaze(w.headPos(), undefined, 0.8);
  void out;
  // woman
  const left = w.localToWorld(0.1, 1.12, 0.36);
  const toOwner = V(-0.85, 1.12, -0.38);
  const stackT = sstep(1.55, 1.85, lt);
  w.reach(0, V().lerpVectors(left, toOwner, stackT), 0.5, palmUp);
  const rT = V().lerpVectors(V().lerpVectors(w.localToWorld(-0.3, 0.85, 0.15), meet, sstep(0.75, 1.0, lt)), left.clone().add(V(0, 0.06, 0.06)), sstep(1.3, 1.55, lt));
  w.reach(1, rT, 0.3, palmUp);
  lead(w, lt, [[0, V(3, 1.4, 4)], [0.8, V(3, 1.4, 4)], [1.0, b.headPos()], [1.4, b.headPos()], [1.6, o.headPos()]]);
  ek(w, lt, [[0, "worry"], [1.2, "worry", 0.7], [1.45, "neutral"], [1.9, "warm", 0.6], [2.0, "smile", 0.5]]);
  w.P.lean = -0.05 * sstep(1.8, 2.0, lt) + 0.04; w.P.breath = lt > 1.8 ? 0.8 : 1.5;
  // owner receives
  o.reach(1, V().lerpVectors(hangPt(o, -1), toOwner.clone().add(V(0.02, -0.03, 0)), sstep(1.4, 1.7, lt) * (1 - sstep(1.95, 2.0, lt)) + sstep(1.95, 2.0, lt) * 0.0), 0.2 + sstep(1.8, 1.95, lt) * 0.55, palmUp);
  if (lt > 1.95) o.reach(1, V().lerpVectors(toOwner, o.localToWorld(-0.25, 1.0, 0.3), sstep(1.95, 2.0, lt)), 0.8);
  o.gaze(w.headPos()); o.face("neutral", 0.6);
  // notes
  const wl = w.palmPt[0], wr = w.palmPt[1], br = b.palmPt[1], op = o.palmPt[1];
  for (let i = 0; i < 4; i++) carry(S, P.setNote(i, 100), lt, [{ t: 0, palm: wl, off: V(0, -0.05, 0.012 + 0.004 * i) }, { t: 1.75, palm: wl, off: V(0, -0.05, 0.012 + 0.004 * i) }, { t: 1.9, palm: op, off: V(0, -0.05, 0.02 + 0.004 * i) }]);
  carry(S, P.setNote(4, 100), lt, [{ t: 0, palm: br, off: V(0, -0.05, 0.02) }, { t: 1.2, palm: wr, off: V(0, -0.05, 0.02) }, { t: 1.55, palm: wl, off: V(0, -0.05, 0.028) }, { t: 1.9, palm: op, off: V(0, -0.05, 0.036) }]);
  P.notes[4].visible = lt > 0.45;
  S.camKF(lt / 2, { p: [1.7, 1.85, -2.0], t: [-1.1, 1.3, 0.2], mm: 40 }, { p: [1.6, 1.85, -1.95], t: [-1.15, 1.3, 0.2], mm: 40 }, false);
  void run;
};

// ---------------------------------------------------------------- SHOT 03
shots1[2] = (S, lt) => {
  const { playerB: p, ownerF: o } = S.C;
  S.on(p, o); S.crowdDay(S.t); S.shadowSize = 6;
  const step = sstep(1.45, 1.85, lt) * 0.28;
  p.place(-1.2, -step * 0.0 - step, 0);
  p.gait(-step * 1.1 * 0 + step * 3.2, step > 0 && step < 0.27 ? 0.8 : 0.0);
  // pockets empty: pat, then shrug with palms up
  const pat = sstep(0.1, 0.35, lt), shrug = sstep(0.8, 1.15, lt);
  const pk = (s: number) => p.localToWorld(s * 0.3, 0.78, 0.08);
  for (const i of [0, 1]) {
    const s = i ? -1 : 1;
    const patPt = pk(s).add(V(0, Math.sin(lt * 14) * 0.02 * (1 - shrug), 0));
    const open = p.localToWorld(s * 0.62, 1.0, 0.25);
    p.reach(i, V().lerpVectors(V().lerpVectors(hangPt(p, s), patPt, pat), open, shrug), 0.1 + 0.4 * (1 - shrug), shrug > 0.5 ? palmUp : undefined);
  }
  p.P.lean = 0.03;
  ek(p, lt, [[0, "tense"], [0.7, "worry", 0.8], [1.5, "fear", 0.8], [2, "fear", 0.9]]);
  lead(p, lt, [[0, V(-4, 1.5, 4)], [0.5, V(-4, 1.5, 4)], [0.7, V(-2, 1.5, 4)], [1.1, V(0, 1.5, 4)], [1.4, V(2, 1.5, 4)], [1.7, V(0, 1.5, 4)]]);
  o.place(-0.45, -0.85, -0.72);
  const ext = sstep(1.1, 1.45, lt);
  o.reach(1, V().lerpVectors(hangPt(o, -1), V(-0.95, 1.18, -0.3), ext), 0.1, palmUp, 0.6);
  o.gaze(p.headPos()); o.face("neutral", 0.5);
  // the crowd refuses: step back & look away
  const arc: [number, number][] = [[-3.2, 2.4], [-1.9, 2.8], [-0.5, 2.3], [1.0, 2.7], [2.3, 2.3], [3.5, 2.8]];
  [0, 1, 2, 3, 8, 9].forEach((ci, k) => {
    const c = S.crowd[ci], [x, z] = arc[k];
    const bk = sstep(0.6 + k * 0.1, 1.2 + k * 0.1, lt) * 0.35;
    c.place(x, z + bk, Math.atan2(-1.2 - x, -z) + 0.0);
    if (bk > 0 && bk < 0.34) c.gait(bk * 3, 0.5);
    c.face("worry", 0.6); c.gaze(lt > 0.9 + k * 0.1 ? V(x + (k % 2 ? 3 : -3), 0.2, z + 2) : p.headPos());
    c.P.k = 1;
  });
  S.camKF(lt / 2, { p: [1.8, 1.85, -1.9], t: [-1.2, 1.35, 0.4], mm: 40 }, { p: [1.2, 1.85, -2.5], t: [-1.2, 1.35, 0.4], mm: 40 });
};

// ---------------------------------------------------------------- SHOT 04 (transformation)
shots1[3] = (S, lt) => {
  const { playerB: p, ownerF: o } = S.C;
  S.on(p, o); S.macro = true; S.shadowSize = 2.2;
  o.place(-0.45, -0.85, -0.72);
  const pal = V(-0.9, 1.1, -0.3);
  o.reach(1, pal, 0.12, palmUp, 0.7);
  o.gaze(lt < 1.0 ? p.headPos() : pal.clone().add(V(0, 0.05, 0)), undefined, 0.8); o.face("neutral", 0.5);
  const sh = sstep(0.3, 1.05, lt), ds = S.t - 6.3;
  p.P.k = lerp(1, 0.075, sh);
  p.P.yaw = lerp(0, -0.3, sh);
  const start = V(-1.2, 0, 0);
  const thumbT = V(), indexT = V();
  p.follow = () => {
    const pp = o.palm(1);
    const e = sh * sh * (3 - 2 * sh);
    const r = V().lerpVectors(start, pp.clone().add(V(0, 0.004, 0)), e);
    r.y += Math.sin(e * Math.PI) * 0.15;
    // hands: press against thumb
    const th = o.thumbs[1].getWorldPosition(thumbT);
    const press = sstep(1.4, 1.8, lt);
    for (const i of [0, 1]) {
      const rest = p.localToWorld(i ? -0.3 : 0.3, 0.8, 0.05);
      p.reach(i, V().lerpVectors(rest, th.clone().add(V(0, 0.01, 0)).add(V(i ? -0.004 : 0.004, 0.004, 0.006)), press), 0.15);
    }
    void indexT;
    return r;
  };
  ek(p, lt, [[0, "tense"], [0.4, "shock"], [1.3, "shock", 1], [2, "fear", 0.9]]);
  p.gaze(o.headPos(), undefined, 0.8);
  if (lt > 0.28) S.props.ding(V(-1.1, 0.9 + 0.2 * (1 - sh), -0.1), lt - 0.3, 1.1);
  void ds;
  S.camKF(lt / 2, { p: [0.55, 1.4, 1.25], t: [-0.95, 1.15, -0.25], mm: 55 }, { p: [0.3, 1.33, 0.95], t: [-0.9, 1.12, -0.3], mm: 65 });
};

// ---------------------------------------------------------------- SHOT 05 handshake release
export const S5 = V(-3.2, 0, 3.8);
shots1[4] = (S, lt) => {
  const { ownerM: o, girl: g, mother: m } = S.C;
  S.on(o, g, m); S.shadowSize = 3; S.macro = true;
  o.place(S5.x - 0.5, S5.z, PI / 2);
  const back = sstep(2.15, 2.8, lt);
  g.place(S5.x + 0.55 + back * 0.55, S5.z, -PI / 2);
  if (back > 0 && back < 1) g.gait(-back * 1.4, 1.0 * Math.sin(back * PI));
  // owner holds mini woman, then lowers her into girl's palm
  const hand = sstep(0.35, 1.0, lt);
  const oP = V(S5.x - 0.1, 1.15, S5.z + 0.02), gP = V(S5.x + 0.2, 0.95, S5.z + 0.02);
  o.reach(0, V().lerpVectors(oP.clone().add(V(-0.1, 0.1, 0)), oP, 0.5), 0.2, palmUp);
  o.reach(0, V().lerpVectors(oP.clone().add(V(-0.12, 0.08, 0)), gP.clone().add(V(-0.08, 0.04, 0)), hand), 0.2, palmUp);
  g.reach(0, V().lerpVectors(g.localToWorld(0.35, 0.55, 0.1), gP, sstep(0.3, 0.8, lt)), 0.15, palmUp);
  g.reach(1, V().lerpVectors(g.localToWorld(-0.35, 0.55, 0.1), gP.clone().add(V(0.0, -0.03, -0.1)), sstep(0.6, 1.1, lt)), 0.3, palmUp);
  // handshake: owner's other hand meets girl's other hand over the mini
  const sk = sstep(1.5, 1.95, lt);
  const shake = V(S5.x + 0.12, 1.12 + Math.sin(lt * 13) * 0.02 * sstep(1.95, 2.1, lt) * (1 - sstep(2.3, 2.5, lt)), S5.z + 0.32);
  o.reach(1, V().lerpVectors(hangPt(o, -1), shake, sk), 0.2 + sstep(1.95, 2.1, lt) * 0.6, V(-1, 0.3, 0));
  g.reach(1, V().lerpVectors(g.localToWorld(-0.35, 0.55, 0.1), shake.clone().add(V(0.06, 0, 0)), sk) , 0.2 + sstep(1.95, 2.1, lt) * 0.6, V(1, 0.3, 0));
  const grow = sstep(2.15, 2.75, lt), small = sstep(0, 0.1, lt);
  m.P.k = lerp(0.075, 1, grow); void small;
  m.P.yaw = -PI / 2 - 0.2 + grow * 0.2;
  m.follow = () => {
    const a = o.palm(0), b = g.palm(0), tr = sstep(0.55, 1.0, lt);
    const pos = V().lerpVectors(a, b, tr).add(V(0, 0.01, 0));
    const ground = V(S5.x + 0.5, 0, S5.z);
    pos.lerp(V(ground.x - 0.0, 0, ground.z), grow * grow);
    return pos;
  };
  ek(m, lt, [[0, "fear"], [2.1, "fear", 0.9], [2.4, "shock", 0.7], [2.8, "tearful", 0.9]]);
  m.gaze(g.headPos(), undefined, 0.8);
  if (grow > 0.7) { const t2 = sstep(2.6, 3.0, lt); m.reach(0, V().lerpVectors(m.localToWorld(0.4, 0.8, 0.1), g.localToWorld(0.3, 1.0, 0.1), t2), 0.2); m.reach(1, V().lerpVectors(m.localToWorld(-0.4, 0.8, 0.1), g.localToWorld(-0.3, 1.0, 0.1), t2), 0.2); }
  ek(g, lt, [[0, "worry", 0.7], [1.2, "tense"], [2.3, "shock", 0.6], [2.8, "joy", 0.8]]);
  g.gaze(lt < 2.2 ? gP.clone() : m.headPos(), undefined, 0.8);
  ek(o, lt, [[0, "warm", 0.5], [2.3, "smile", 0.8]]);
  o.gaze(lt < 1.3 ? gP : g.headPos());
  if (lt > 2.1) S.props.ding(V(S5.x + 0.45, 0.9 * (1 - grow) + 0.1, S5.z), lt - 2.15, 1.5);
  S.camKF(lt / 3, { p: [S5.x + 0.1, 1.0, S5.z + 2.1], t: [S5.x + 0.05, 1.05, S5.z], mm: 40 }, { p: [S5.x + 0.3, 1.1, S5.z + 2.9], t: [S5.x + 0.3, 1.1, S5.z], mm: 36 });
};

// ---------------------------------------------------------------- SHOT 06 hands -> clinic ankle
shots1[5] = (S, lt) => {
  const { girl: g, mother: m, leo } = S.C;
  if (lt < 2.45) {
    S.on(g, m); S.macro = true; S.shadowSize = 3;
    const mx = S5.x + 0.5, mz = S5.z;
    m.place(mx - 0.1, mz, PI / 2 + 0.2); g.place(mx + 0.42, mz, -PI / 2);
    m.P.k = 1; m.P.lean = 0.18; g.P.lean = 0.0;
    const sway = Math.sin(lt * 1.6) * 0.01, br = (1 - sstep(0.5, 2.4, lt));
    for (const s of [0, 1]) {
      const sg = s ? -1 : 1;
      m.reach(s, g.localToWorld(sg * 0.2 + sway, 1.0, -0.3), 0.25, V(0, 0, -1));
      g.reach(s, m.localToWorld(sg * 0.34, 0.98 + sway, -0.2), 0.3, V(0, 0, -1));
    }
    m.P.breath = 1.2 + br * 1.5; g.P.breath = 1.1 + br * 1.4;
    m.gaze(V(mx + 3, 1.6, mz - 1)); m.face("tearful", 0.5 + 0.2 * (1 - br)); g.face("smile", 0.7); g.gaze(V(mx - 3, 1.2, mz + 1));
    m.P.noBlink = false;
    const u = prog(lt, 0, 2.45);
    S.camKF(u, { p: [mx + 0.3, 1.1, mz + 1.1], t: [mx + 0.2, 1.0, mz], mm: 50 }, { p: [mx + 0.4, 1.25, mz + 2.6], t: [mx + 0.2, 1.1, mz], mm: 40 });
    S.crowdDay(S.t);
  } else {
    // match cut: Leo's bandaged ankle resting on the clinic footrest — camera continues the same pull-back
    S.forceMode = "clinic"; S.on(leo); S.macro = true; S.shadowSize = 2.5;
    clinicLeo(S, leo, lt);
    const u = prog(lt, 2.45, 3.0);
    S.camKF(u, { p: [CL.x - 3.5, 0.62, -1.75], t: [CL.x - 3.875, 0.45, -2.69], mm: 60 }, { p: [CL.x - 3.0, 0.85, -1.2], t: [CL.x - 3.9, 0.7, -2.8], mm: 50 });
  }
};

// ---------------------------------------------------------------- CLINIC SHOTS
export const LEO_POS = V(CL.x - 4.0, 0, -3.35);
export const ANKLE = V(CL.x - 3.875, 0.47, -2.69);
export function clinicLeo(_S: Stage, leo: Char, lt: number, o: { calm?: boolean } = {}) {
  leo.place(LEO_POS.x, LEO_POS.z, 0);
  leo.sitOn(0.36); leo.P.swayZ = -0.02;
  leo.P.leg[0] = { h: 1.5, k: 0.06, z: 0.03 };
  leo.P.lean = -0.1;
  void lt; void o;
}

shots1[6] = (S, lt) => {
  S.forceMode = "clinic";
  const { leo, bunty: b } = S.C, P = S.props, W = S.world;
  S.on(leo, b); S.shadowSize = 6;
  const off = sstep(0, 0.45, lt) - sstep(1.4, 2.0, lt);
  W.doorL.position.x = -1.0 - 0.95 * off; W.doorR.position.x = 1.0 + 0.95 * off;
  clinicLeo(S, leo, lt);
  const path = new Path([V(CL.x - 1.5, 0, -4.4), V(CL.x - 1.6, 0, -3.7), V(CL.x - 3.3, 0, -2.2)]);
  const r = S.walkPath(b, path, lt, 0.15, 1.85, { a: 0.2, d: 0.3, endYaw: -2.3 });
  const M = V(CL.x - 3.65, 0.85, -2.8);
  const hand = sstep(1.3, 1.75, lt), after = sstep(2.0, 2.35, lt);
  // Bunty carries packet in right hand, then hands it over; left hand brings wallet up
  const carryPt = b.localToWorld(-0.25, 1.0, 0.32);
  b.reach(1, V().lerpVectors(V().lerpVectors(hangPt(b, -1), carryPt, sstep(0.2, 0.6, lt)), M, hand).lerp(b.localToWorld(-0.15, 0.9, 0.25), sstep(1.95, 2.3, lt)), 0.45, palmUp);
  const wallet = b.localToWorld(0.12, 1.0, 0.34);
  if (lt > 1.8) b.reach(0, V().lerpVectors(hangPt(b, 1), wallet, after), 0.25, V(0, 1, 0.2));
  // Leo receives
  const leoHand = sstep(1.2, 1.6, lt) * (1 - sstep(2.5, 2.9, lt));
  const seatPt = V(CL.x - 3.55, 0.45, -3.3);
  leo.reach(1, V().lerpVectors(V().lerpVectors(leo.localToWorld(-0.32, 0.5, 0.15), M, leoHand), seatPt, sstep(2.5, 2.9, lt)), 0.1 + sstep(1.75, 1.95, lt) * 0.45, palmUp);
  leo.reach(0, leo.localToWorld(0.3, 0.52, 0.15), 0.2);
  leo.P.arm[0].tgt = undefined; leo.arm(0, 0.5, 0.15, 0.6, 1.2);
  // packet
  const pk = P.packet;
  const place = V(CL.x - 3.55, 0.385, -3.3);
  carry(S, pk, lt, [{ t: 0, palm: b.palmPt[1], off: V(0, -0.045, 0.03), rot: new THREE.Euler(PI / 2, 0, PI / 2, "ZXY") }, { t: 1.75, palm: leo.palmPt[1], off: V(0, -0.045, 0.03) , rot: new THREE.Euler(PI / 2, 0, PI / 2, "ZXY") }]);
  if (lt > 2.9) S.post(() => { pk.position.copy(place); pk.rotation.set(0, 0.3, 0); });
  // wallet
  if (lt > 1.7) { carry(S, P.wallet, lt, [{ t: 1.7, palm: b.palmPt[0], off: V(0, -0.03, 0.04), rot: new THREE.Euler(0, 0, 0) }]); P.wallet.visible = true; }
  P.walletFlap.rotation.x = -1.7 * sstep(2.0, 2.3, lt);
  for (let i = 0; i < 3; i++) carry(S, P.setNote(5 + i, 50, lt > 2.1), lt, [{ t: 0, palm: b.palmPt[0], off: V(-0.01 + i * 0.012, -0.0, 0.07 + 0.003 * i), rot: new THREE.Euler(PI / 2 - 0.3, 0.1, PI / 2, "ZXY") }]);
  if (lt > 2.1) b.reach(1, wallet.clone().add(V(-0.05 + Math.sin(lt * 5) * 0.02, 0.07, 0.06)), 0.35);
  // faces
  lead(b, lt, [[0, V(CL.x - 3.5, 1.0, -2.8)], [1.2, leo.headPos()], [1.6, M], [2.0, wallet]]);
  ek(b, lt, [[0, "smile", 0.5], [1.9, "smile", 0.6], [2.2, "smirk", 0.9]]);
  lead(leo, lt, [[0, b.headPos()], [1.2, M], [1.85, M], [2.0, wallet], [2.15, b.headPos()]], 0.22, 0.7);
  ek(leo, lt, [[0, "neutral"], [1.0, "smile", 0.5], [1.3, "annoyed", 0.5], [2.1, "offended", 1], [3, "offended", 0.8]]);
  const off2 = b.headPos();
  void off2; void r;
  // camera: tracking beside Bunty, medium side shot
  const cx = lerp(CL.x - 1.8, CL.x - 3.55, sstep(0.0, 2.0, lt));
  S.cam([cx, 1.12, -0.35], [cx - 0.25, 0.95, -3.0], 33);
};

shots1[7] = (S, lt) => {
  S.forceMode = "clinic";
  const { leo, bunty: b, mom } = S.C, P = S.props;
  S.on(leo, b, mom); S.shadowSize = 6;
  clinicLeo(S, leo, lt);
  const M = V(CL.x - 3.65, 0.85, -2.8);
  // Mom enters from the right, kneels at the footrest end
  const path = new Path([V(CL.x - 0.6, 0, -1.6), V(CL.x - 2.5, 0, -2.0), V(CL.x - 3.3, 0, -2.45)]);
  const r = S.walkPath(mom, path, lt, 0.0, 1.15, { a: 0.05, d: 0.3, endYaw: -PI / 2 });
  const kn = sstep(1.0, 1.55, lt);
  mom.P.leg[0] = { ...mom.P.leg[0], h: lerp(mom.P.leg[0].h, 1.45, kn), k: lerp(mom.P.leg[0].k, 1.45, kn) };
  mom.P.leg[1] = { ...mom.P.leg[1], h: lerp(mom.P.leg[1].h, 0.0, kn), k: lerp(mom.P.leg[1].k, 1.5, kn) };
  mom.P.lean += 0.35 * kn;
  const bt = prog(lt, 0, 0.5);
  b.place(lerp(CL.x - 3.3, CL.x - 3.0, bt), lerp(-2.2, -2.85, bt), lerp(-2.3, -PI / 2 - 0.3, bt));
  b.P.lean = 0.0;
  // exchange: Leo -> Bunty -> Mom
  const toB = sstep(0.4, 0.9, lt), toM = sstep(1.5, 2.0, lt);
  const hold = b.localToWorld(-0.25, 1.0, 0.3);
  leo.reach(1, V().lerpVectors(V(CL.x - 3.55, 0.45, -3.3), M.clone().add(V(0.1, 0, 0.1)), toB).lerp(V(CL.x - 3.55, 0.45, -3.3), sstep(1.0, 1.4, lt)), 0.45, palmUp);
  leo.arm(0, 0.5, 0.15, 0.6, 1.2);
  const mHand = V(CL.x - 3.25, 0.95, -2.7);
  b.reach(1, V().lerpVectors(V().lerpVectors(V(CL.x - 3.55, 0.45, -3.3), hold, sstep(0.8, 1.2, lt)), mHand, toM), 0.4, palmUp);
  const walletPt = b.localToWorld(0.28, 0.82, 0.12);
  b.reach(0, walletPt, 0.5);
  const A = ANKLE;
  const touch = sstep(1.3, 1.8, lt);
  mom.reach(0, V().lerpVectors(mom.localToWorld(0.3, 0.7, 0.2), A.clone().add(V(0.02, 0.05, 0.12)), touch).add(V(0, Math.sin(lt * 3) * 0.006, 0)), 0.2);
  mom.reach(1, lt < 1.9 ? V().lerpVectors(mom.localToWorld(-0.3, 0.7, 0.2), A.clone().add(V(0, 0.03, -0.1)), touch) : V().lerpVectors(A.clone().add(V(0, 0.03, -0.1)), mHand, sstep(1.95, 2.3, lt)), 0.35, palmUp);
  carry(S, P.packet, lt, [{ t: 0, palm: leo.palmPt[1], off: V(0, -0.045, 0.03), rot: new THREE.Euler(PI / 2, 0, PI / 2, "ZXY") }, { t: 1.0, palm: leo.palmPt[1], off: V(0, -0.045, 0.03), rot: new THREE.Euler(PI / 2, 0, PI / 2, "ZXY") }, { t: 1.4, palm: b.palmPt[1], off: V(0, -0.045, 0.03), rot: new THREE.Euler(PI / 2, 0, PI / 2, "ZXY") }, { t: 2.1, palm: mom.palmPt[1], off: V(0, -0.045, 0.03), rot: new THREE.Euler(PI / 2, 0, PI / 2, "ZXY") }], 0.3);
  P.wallet.visible = true; P.walletFlap.rotation.x = -1.6 * (1 - sstep(2.3, 2.55, lt));
  carry(S, P.wallet, lt, [{ t: 0, palm: b.palmPt[0], off: V(0, -0.03, 0.04), rot: new THREE.Euler(0, 0, 0) }]);
  lead(mom, lt, [[0, leo.headPos()], [0.9, A], [1.5, A], [1.7, V(b.P.x, 0.9, b.P.z)], [2.1, walletPt], [2.8, b.headPos()]], 0.2);
  ek(mom, lt, [[0, "worry", 0.6], [1.5, "worry", 0.9], [2.5, "worry", 1]]);
  lead(b, lt, [[0, hold], [0.9, mom.headPos()], [1.5, mHand], [1.9, mom.headPos()], [2.1, walletPt], [2.6, mom.headPos()]]);
  ek(b, lt, [[0, "smirk", 0.5], [1.9, "smile", 0.6], [2.4, "smile", 0.7]]);
  lead(leo, lt, [[0, b.headPos()], [1.2, ANKLE], [1.9, mom.headPos()]], 0.2);
  ek(leo, lt, [[0, "neutral"], [1.8, "hurt", 0.4], [2.2, "worry", 0.4]]);
  void r;
  S.camKF(lt / 3, { p: [CL.x - 6.0, 1.25, -0.6], t: [CL.x - 3.75, 0.85, -2.9], mm: 45 }, { p: [CL.x - 5.7, 1.2, -0.9], t: [CL.x - 3.7, 0.85, -2.8], mm: 45 });
};

shots1[8] = (S, lt) => {
  S.forceMode = "clinic";
  const { leo, bunty: b, mom } = S.C, P = S.props;
  S.on(leo, b, mom); S.shadowSize = 5;
  clinicLeo(S, leo, lt);
  // Bunty sits beside Leo; Mom stays kneeling
  b.place(CL.x - 3.1, -3.35, 0); b.sitOn(0.36); b.P.swayZ = -0.02; b.P.lean = 0.05;
  mom.place(CL.x - 3.3, -2.45, -PI / 2 - 0.35);
  mom.P.leg[0] = { h: 1.45, k: 1.45, z: 0.03 }; mom.P.leg[1] = { h: 0.0, k: 1.5, z: -0.03 }; mom.P.lean = 0.4;
  const seat = V(CL.x - 3.5, 0.385, -3.3);
  const place = sstep(1.0, 1.55, lt), slide = sstep(1.9, 2.55, lt);
  const pkPos = V().lerpVectors(V().lerpVectors(mom.localToWorld(0.0, 0.8, 0.4), seat, place), V(CL.x - 3.88, 0.385, -3.3), slide);
  // mom hands: holding packet then putting it down
  mom.reach(1, pkPos.clone().add(V(0, 0.04, 0.0)), 0.4, palmUp);
  mom.reach(0, ANKLE.clone().add(V(0.02, 0.05, 0.12)), 0.2);
  // bunty nudges with fingertips
  b.reach(1, V().lerpVectors(b.localToWorld(-0.3, 0.55, 0.2), pkPos.clone().add(V(0.08, 0.05, 0.0)), sstep(1.7, 2.0, lt)), 0.6);
  b.reach(0, b.localToWorld(0.3, 0.45, 0.1), 0.3);
  leo.reach(1, V().lerpVectors(leo.localToWorld(-0.3, 0.55, 0.15), seat.clone().add(V(-0.32, 0.1, 0.02)), sstep(2.45, 2.85, lt)), 0.1 + 0.5 * sstep(2.75, 2.95, lt), palmUp);
  leo.arm(0, 0.5, 0.15, 0.6, 1.2);
  if (lt < 2.85) S.post(() => { P.packet.visible = true; P.packet.position.copy(pkPos); P.packet.rotation.set(0, 0.2 + place * 0.1, 0); P.packet.position.y = lerp(pkPos.y, 0.41, place); });
  else carry(S, P.packet, lt, [{ t: 0, palm: leo.palmPt[1], off: V(0, -0.045, 0.03) }]);
  lead(mom, lt, [[0, ANKLE], [0.8, V(b.P.x, 1.0, b.P.z)], [1.1, pkPos], [1.9, leo.headPos()]]);
  ek(mom, lt, [[0, "worry", 0.6], [1.2, "warm", 0.8], [2, "warm", 0.9]]);
  lead(leo, lt, [[0, mom.headPos()], [1.3, mom.headPos()], [1.6, b.headPos()], [2.2, pkPos], [2.8, b.headPos()]], 0.2);
  ek(leo, lt, [[0, "worry", 0.4], [1.2, "neutral"], [1.8, "smile", 0.5], [2.7, "warm", 1]]);
  lead(b, lt, [[0, mom.headPos()], [1.7, pkPos], [2.2, leo.headPos()]]);
  ek(b, lt, [[0, "smile", 0.6], [2.2, "grin", 0.6]]);
  S.camKF(lt / 3, { p: [CL.x - 5.0, 1.38, -3.95], t: [CL.x - 3.55, 0.95, -2.5], mm: 65 }, { p: [CL.x - 4.9, 1.35, -3.85], t: [CL.x - 3.5, 0.92, -2.55], mm: 65 });
};

// ---------------------------------------------------------------- SHOT 10 loose tile + tin
shots1[9] = (S, lt) => {
  const { mom, bunty: b, leo } = S.C, P = S.props, W = S.world;
  S.on(mom, b, leo); S.shadowSize = 5;
  mom.place(-9.0, 8.55, 0);
  const sq = sstep(0.0, 0.3, lt);
  mom.P.leg[0] = { h: lerp(0.03, 1.25, sq), k: lerp(0.02, 2.35, sq), z: 0.12 }; mom.P.leg[1] = { h: lerp(0.03, 1.25, sq), k: lerp(0.02, 2.35, sq), z: -0.12 };
  mom.P.lean = 0.7 * sq - 0.25 * sstep(1.1, 1.6, lt);
  const tileAt = V(GATE.x, 0, 9.36);
  const lift = sstep(0.25, 0.7, lt), put = sstep(0.7, 1.0, lt);
  const tl = W.looseTile;
  tl.position.set(tileAt.x + 0.7 * put, 0.04 + 0.28 * lift * (1 - put) + 0.0, tileAt.z - 0.1 * put + 0.1 * lift * (1 - put));
  tl.rotation.set(-0.5 * lift * (1 - put), 0.35 * put, 0);
  const edgeL = V(tl.position.x - 0.3, tl.position.y + 0.03, tl.position.z - 0.28), edgeR = V(tl.position.x + 0.3, tl.position.y + 0.03, tl.position.z - 0.28);
  const tinPos = V(tileAt.x, 0.07 + 0.55 * sstep(0.95, 1.3, lt) * (1 - sstep(1.3, 1.6, lt)) + 0.5 * sstep(1.3, 1.6, lt), tileAt.z);
  P.tin.visible = true;
  const open = sstep(1.35, 1.7, lt);
  const tinHand = mom.localToWorld(0.1, 0.62 + 0.0, 0.5).add(V(0, 0.02, 0.0));
  const tinUp = sstep(0.95, 1.4, lt);
  P.tin.position.lerpVectors(tinPos, tinHand.clone().add(V(0, -0.04, 0)), tinUp * sstep(1.3, 1.5, lt));
  P.tin.position.y = Math.max(0.0, P.tin.position.y); P.tin.rotation.set(0, 0.3, 0);
  P.tinLid.rotation.x = -2.2 * open;
  const grabT = sstep(0.2, 0.45, lt) * (1 - sstep(0.9, 1.0, lt));
  const idle = (s: number) => mom.localToWorld(s * 0.3, 0.55, 0.45);
  if (lt < 0.95) {
    mom.reach(0, V().lerpVectors(idle(1), edgeL, sstep(0.15, 0.4, lt)), 0.55);
    mom.reach(1, V().lerpVectors(idle(-1), edgeR, sstep(0.15, 0.4, lt)), 0.55);
  } else {
    mom.reach(0, V().lerpVectors(edgeL, tinHand.clone().add(V(0.14, 0.1, 0)), sstep(0.95, 1.3, lt)).lerp(tinHand.clone().add(V(0.15, 0.02, 0.0)), sstep(1.3, 1.5, lt)), 0.5);
    mom.reach(1, V().lerpVectors(edgeR, tinHand.clone().add(V(-0.14, 0.02, 0)), sstep(0.95, 1.3, lt)), 0.5);
    if (lt > 1.6) {
      const c = prog(lt, 1.6, 2.2);
      mom.reach(1, tinHand.clone().add(V(-0.02, 0.15 + Math.sin(c * 14) * 0.02, 0.0)), 0.4);
      mom.reach(0, tinHand.clone().add(V(0.15, 0.0, 0.0)), 0.5);
    }
  }
  void grabT;
  // notes counted
  if (lt > 1.5) for (let i = 0; i < 5; i++) {
    const given = sstep(2.0, 2.45, lt);
    const fan = lt < 2.0 ? V(tinHand.x - 0.0, tinHand.y + 0.06 + 0.012 * i + 0.1 * (lt > 1.7 ? clamp((prog(lt, 1.7, 2.0)) * 5 - i, 0, 1) : 0), tinHand.z) : V();
    if (lt < 2.0) S.post(() => { const n = P.setNote(i, 50); n.position.copy(fan); n.rotation.set(0.0, 0.3 + i * 0.05, 0); });
    else carry(S, P.setNote(i, 50), lt, [{ t: 0, palm: mom.palmPt[1], off: V(0, -0.05, 0.012 + 0.004 * i) }, { t: 2.35, palm: b.palmPt[1], off: V(0, -0.05, 0.012 + 0.004 * i) }], 0.35);
    void given;
  }
  // Bunty & Leo
  b.place(-8.0, 8.6, -PI / 2 + 0.2); leo.place(-7.4, 9.1, -PI / 2 - 0.2); leo.P.limp = 1;
  const bh = sstep(2.0, 2.35, lt), refuse = sstep(2.45, 2.7, lt);
  b.reach(1, V().lerpVectors(V().lerpVectors(hangPt(b, -1), V(-8.75, 0.95, 8.62), bh), V(-8.4, 1.25, 8.7), refuse), 0.2 + 0.3 * refuse, palmUp);
  b.arm(0, 0.0, 0.1, 0.2);
  lead(b, lt, [[0, V(-9, 0.4, 9.2)], [1.9, mom.headPos()], [2.3, V(-8.75, 0.95, 8.6)], [2.5, mom.headPos()]]);
  ek(b, lt, [[0, "tense"], [1.9, "warm", 0.8], [2.6, "smirk", 1]]);
  lead(leo, lt, [[0, V(-9, 0.4, 9.2)], [1.2, mom.headPos()], [2.4, b.headPos()]]);
  ek(leo, lt, [[0, "neutral"], [2.4, "annoyed", 0.6], [3, "annoyed", 0.8]]);
  lead(mom, lt, [[0, V(-9, 0.1, 9.35)], [0.9, V(-9, 0.1, 9.35)], [1.1, V(-9, 0.5, 9.5)], [1.9, V(-9, 0.5, 9.4)], [2.1, b.headPos()]]);
  ek(mom, lt, [[0, "tense", 0.6], [1.0, "tense"], [2.0, "warm", 0.8]]);
  S.macro = true; S.shadowSize = 3.5;
  S.camKF(lt / 3, { p: [-10.3, 0.38, 7.55], t: [-8.9, 0.35, 9.0], mm: 32 }, { p: [-10.0, 0.65, 7.4], t: [-8.7, 0.7, 8.9], mm: 32 });
};

// ---------------------------------------------------------------- SHOT 11 snack
shots1[10] = (S, lt) => {
  const { leo, bunty: b } = S.C, P = S.props;
  S.on(leo, b); S.shadowSize = 4; S.macro = true;
  leo.place(-9.1, 8.4, PI / 2); leo.P.limp = 1;
  b.place(-7.85, 8.4, -PI / 2);
  // snack in Bunty's left hand; right hand breaks off corner
  const lp = b.localToWorld(0.28, 1.0, 0.32), rp = b.localToWorld(-0.28, 1.0, 0.3);
  const brk = sstep(0.45, 0.8, lt);
  b.reach(0, lp, 0.4, palmUp);
  const offerT = sstep(1.0, 1.45, lt);
  const mouth = b.headPos().add(V(0.0, -0.08, 0.2).applyAxisAngle(V(0, 1, 0), -PI / 2));
  const leoP = leo.localToWorld(-0.3, 1.0, 0.35);
  let rTarget = V().lerpVectors(b.localToWorld(-0.3, 0.8, 0.1), rp, sstep(0.3, 0.55, lt));
  rTarget.lerp(leoP.clone().add(V(0.12, 0, 0)), offerT);
  b.reach(1, rTarget, 0.75);
  if (lt > 1.6) { b.reach(0, V().lerpVectors(lp, mouth, sstep(1.7, 2.1, lt)).lerp(lp, sstep(2.6, 2.9, lt)), 0.45, undefined); }
  carry(S, P.snackMain, lt, [{ t: 0, palm: b.palmPt[0], off: V(0.0, -0.03, 0.035) }]);
  P.snack.visible = true; P.snackMain.visible = true;
  S.post(() => {
    const m = P.snackMain; m.visible = true;
    P.snack.position.copy(m.position); P.snack.quaternion.copy(m.quaternion); P.snack.visible = true;
    m.scale.x = lt > 2.1 ? lerp(1, 0.45, sstep(2.1, 2.4, lt)) : lerp(1, 0.78, brk);
    m.translateX(lt > 2.1 ? 0.0 : 0);
  });
  // corner: separates with a small snap, then to Leo's palm
  carry(S, P.snackCorner, lt, [{ t: 0, palm: b.palmPt[0], off: V(0.08, -0.03, 0.035) }, { t: 0.7, palm: b.palmPt[1], off: V(0, -0.05, 0.02), rot: new THREE.Euler(0, 0, 0) }, { t: 1.4, palm: leo.palmPt[1], off: V(0, -0.04, 0.03), rot: new THREE.Euler(0, 0, 0) }], 0.3);
  P.snackCorner.visible = lt > 0.0;
  for (let i = 0; i < 6; i++) { const c = P.crumbs[i]; const a = prog(lt, 0.7, 1.4); c.visible = a > 0 && a < 1; S.post(() => { const bp = P.snackCorner.position; c.position.set(bp.x + (i - 2.5) * 0.012 * a, bp.y - a * a * 0.4 - 0.02, bp.z + (i % 2 ? 0.02 : -0.02) * a); }); }
  const reach = sstep(0.1, 0.55, lt) * (1 - sstep(1.0, 1.3, lt));
  leo.reach(1, V().lerpVectors(leo.localToWorld(-0.3, 0.8, 0.1), b.localToWorld(0.1, 1.0, 0.45), reach).lerp(leoP, sstep(1.1, 1.5, lt)), 0.1 + 0.5 * sstep(1.4, 1.6, lt), palmUp);
  leo.arm(0, 0.0, 0.1, 0.25);
  lead(leo, lt, [[0, P.snackMain.position.clone().add(V(0, 1, 0))], [0.1, b.localToWorld(0.1, 0.95, 0.4)], [1.4, leoP], [2.2, leoP]]);
  ek(leo, lt, [[0, "smile", 0.4], [0.5, "warm", 0.6], [1.3, "offended", 0.5], [1.9, "annoyed", 0.9], [3, "offended", 1]]);
  lead(b, lt, [[0, b.localToWorld(0.1, 0.95, 0.4)], [1.0, leo.headPos()], [1.8, mouth], [2.2, leo.headPos()]]);
  ek(b, lt, [[0, "smirk", 0.6], [1.0, "smile", 0.8], [1.9, "grin", 0.9]]);
  if (lt > 2.0 && lt < 2.9) b.P.talk = 0.0, b.P.expr = { ...b.P.expr, op: 0.35 + 0.35 * Math.abs(Math.sin(lt * 11)) };
  S.camKF(lt / 3, { p: [-11.1, 1.75, 7.3], t: [-8.4, 1.2, 8.4], mm: 40 }, { p: [-10.9, 1.7, 7.3], t: [-8.3, 1.2, 8.4], mm: 44 });
};

export { lerpAngle, tileX, TILE, HM, TRAY, easeOut };
