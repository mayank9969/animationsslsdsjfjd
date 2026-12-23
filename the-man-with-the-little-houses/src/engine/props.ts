import * as THREE from "three";
import { V, mat, bx, mesh, canvasTex, labelTex, rng, clamp, easeOut } from "./util";
import { familyPhoto } from "./character";

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.28, 0.28], [0.72, 0.72]],
  3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
  5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
  6: [[0.3, 0.25], [0.7, 0.25], [0.3, 0.5], [0.7, 0.5], [0.3, 0.75], [0.7, 0.75]],
};
const pipTex = (n: number) =>
  canvasTex(128, 128, (c) => {
    c.fillStyle = "#f6f1e6"; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = "#d8d0bf"; c.lineWidth = 6; c.strokeRect(3, 3, 122, 122);
    c.fillStyle = n === 1 ? "#c0302a" : "#1a1a1a";
    for (const [x, y] of PIPS[n]) { c.beginPath(); c.arc(x * 128, y * 128, n === 1 ? 17 : 11, 0, 7); c.fill(); }
  });
// face order of BoxGeometry: +x,-x,+y,-y,+z,-z
const FACE_VAL = [2, 5, 1, 6, 3, 4];
const FACE_N = [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)];

export const NOTE_COL: Record<number, [string, string]> = { 10: ["#9dbf86", "#486a3a"], 50: ["#e8a46a", "#8a4a1c"], 100: ["#7fb7c4", "#245a6a"], 500: ["#b48ad0", "#52317a"] };
const noteMat = (v: number) => {
  const [a, b] = NOTE_COL[v] ?? NOTE_COL[100];
  const t = canvasTex(256, 112, (c) => {
    c.fillStyle = a; c.fillRect(0, 0, 256, 112); c.strokeStyle = b; c.lineWidth = 6; c.strokeRect(6, 6, 244, 100);
    c.fillStyle = b; c.font = "bold 54px Arial"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(v), 128, 58);
    c.beginPath(); c.arc(34, 56, 18, 0, 7); c.stroke(); c.beginPath(); c.arc(222, 56, 18, 0, 7); c.stroke();
  });
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
};

export class Props {
  group = new THREE.Group();
  die: THREE.Mesh;
  notes: THREE.Mesh[] = [];
  wallet = new THREE.Group(); walletFlap = new THREE.Group();
  packet: THREE.Mesh;
  tin = new THREE.Group(); tinLid = new THREE.Group();
  snack = new THREE.Group(); snackMain: THREE.Mesh; snackCorner: THREE.Mesh; crumbs: THREE.Mesh[] = [];
  caseG = new THREE.Group(); caseLid = new THREE.Group();
  photo = new THREE.Group();
  bag = new THREE.Group();
  tally: THREE.Mesh;
  rings: THREE.Mesh[] = []; sparks: THREE.Mesh[] = [];
  fxGroup = new THREE.Group();
  all: THREE.Object3D[] = [];
  private spinAxis = V(0.6, 0.3, 0.74).normalize();

  constructor(glass: THREE.Material) {
    const G = this.group;
    this.die = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14).toNonIndexed(), FACE_VAL.map((v) => new THREE.MeshStandardMaterial({ map: pipTex(v), roughness: 0.35 })));
    this.die.castShadow = true;
    // rounded look: slightly bevelled via second box
    G.add(this.die);
    // notes
    const mats = [100, 50, 500, 10].map(noteMat);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.004, 0.09), mats[0]);
      m.castShadow = true; m.userData.mats = mats; this.notes.push(m); G.add(m);
    }
    // wallet
    this.wallet.add(bx(0.2, 0.03, 0.12, mat("#3a2418", 0.6), 0, 0, 0, 0.008));
    this.walletFlap.position.set(0, 0.016, -0.06);
    this.walletFlap.add(bx(0.2, 0.012, 0.12, mat("#46291b", 0.6), 0, 0, 0.06, 0.004));
    this.wallet.add(this.walletFlap);
    this.wallet.add(bx(0.18, 0.004, 0.1, mat("#d9cdb6", 0.8), 0, 0.017, 0, 0));
    G.add(this.wallet);
    // medicine packet
    this.packet = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.045, 0.1), [0, 1, 2, 3, 4, 5].map((k) => k === 2 ? new THREE.MeshStandardMaterial({ map: labelTex([{ text: "+", size: 120, y: 90, color: "#c0302a" }, { text: "MEDS", size: 48, y: 190, color: "#1d5a3a" }], "#f6f6ef", "#1d5a3a", 256, 256), roughness: 0.7 }) : mat("#eef2ea", 0.7)));
    this.packet.castShadow = true; G.add(this.packet);
    // tin
    this.tin.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.13, 24), mat("#b3342b", 0.35, 0.6), 0, 0.065, 0));
    this.tin.add(mesh(new THREE.CylinderGeometry(0.151, 0.151, 0.05, 24, 1, true), new THREE.MeshStandardMaterial({ map: labelTex([{ text: "SAVINGS", size: 70, y: 128, color: "#2b1b10" }], "#f0e0b8", "#b3342b", 512, 256), roughness: 0.5 }), 0, 0.07, 0));
    this.tinLid.position.set(0, 0.13, -0.15);
    this.tinLid.add(mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.02, 24), mat("#c23c32", 0.3, 0.7), 0, 0.01, 0.15));
    this.tin.add(this.tinLid);
    this.tin.add(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 20), mat("#d9d0bc", 0.9), 0, 0.12, 0));
    G.add(this.tin);
    // snack
    const wrap = new THREE.MeshStandardMaterial({ map: labelTex([{ text: "CRUNCH", size: 60, y: 90, color: "#fff4d8" }, { text: "BAR", size: 40, y: 160, color: "#fff4d8" }], "#d4561f", "#f4c14e", 256, 128), roughness: 0.4 });
    this.snackMain = bx(0.2, 0.034, 0.075, mat("#e0b36a", 0.8), 0, 0, 0, 0.01);
    this.snack.add(this.snackMain);
    this.snack.add(bx(0.07, 0.04, 0.08, wrap, -0.12, 0, 0, 0.008)); // wrapper left end
    this.snackCorner = bx(0.045, 0.034, 0.04, mat("#e0b36a", 0.8), 0, 0, 0, 0.008);
    G.add(this.snackCorner);
    for (let i = 0; i < 6; i++) { const c = bx(0.008, 0.008, 0.008, mat("#d9a65a", 0.9), 0, 0, 0, 0.002); this.crumbs.push(c); G.add(c); }
    G.add(this.snack);
    // glass carrying case (interior ~0.28 x 0.3 x 0.22)
    this.caseG.add(bx(0.32, 0.03, 0.26, mat("#4a2a18", 0.4), 0, 0.015, 0, 0.006));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.caseG.add(bx(0.016, 0.31, 0.016, mat("#c9a24a", 0.28, 1), x * 0.153, 0.185, z * 0.123, 0.003));
    for (const [w, d, x, z] of [[0.3, 0.004, 0, 0.123], [0.3, 0.004, 0, -0.123], [0.004, 0.24, 0.153, 0], [0.004, 0.24, -0.153, 0]] as number[][]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), glass); p.position.set(x, 0.185, z); this.caseG.add(p);
    }
    this.caseLid.position.set(0, 0.34, -0.123);
    const lidG = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.004, 0.25), glass); lidG.position.set(0, 0.0, 0.125); this.caseLid.add(lidG);
    this.caseLid.add(bx(0.33, 0.015, 0.02, mat("#c9a24a", 0.28, 1), 0, 0.0, 0.0, 0.003)); this.caseLid.add(bx(0.33, 0.015, 0.02, mat("#c9a24a", 0.28, 1), 0, 0.0, 0.25, 0.003));
    this.caseLid.add(bx(0.1, 0.02, 0.02, mat("#c9a24a", 0.28, 1), 0, 0.02, 0.125, 0.006));
    this.caseG.add(this.caseLid);
    G.add(this.caseG);
    // family photograph in frame
    const tex = familyPhoto();
    this.photo.add(bx(0.36, 0.26, 0.02, mat("#6a4128", 0.45), 0, 0, 0, 0.006));
    const ph = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.22), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })); ph.position.z = 0.0105; this.photo.add(ph);
    this.photo.add(bx(0.36, 0.004, 0.2, mat("#6a4128", 0.45), 0, -0.13, -0.09, 0)); // easel back leg hidden
    G.add(this.photo);
    // Mom's bag
    this.bag.add(bx(0.42, 0.3, 0.16, mat("#7a5238", 0.8), 0, 0.15, 0, 0.05));
    this.bag.add(bx(0.4, 0.1, 0.17, mat("#5e3e29", 0.8), 0, 0.27, 0, 0.04));
    this.bag.add(bx(0.2, 0.02, 0.02, mat("#c9a14a", 0.3, 1), 0, 0.26, 0.09, 0.005));
    G.add(this.bag);
    // game-ledger tally (diegetic rent counter)
    this.tally = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.15), new THREE.MeshBasicMaterial({ map: labelTex([{ text: "950", size: 120, y: 90, color: "#ffe9a0" }, { text: "of 1,000", size: 48, y: 190, color: "#ffb0a8" }], "#2a1418", "#c93a3a", 256, 256), transparent: true, opacity: 0.92 }));
    G.add(this.tally);
    // FX
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: i ? "#fff2a8" : "#6ee7ff", transparent: true})); (r.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending; (r.material as THREE.MeshBasicMaterial).depthWrite = false; r.rotation.x = Math.PI / 2; this.rings.push(r); this.fxGroup.add(r); }
    for (let i = 0; i < 16; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), new THREE.MeshBasicMaterial({ color: ["#fff2a8", "#6ee7ff", "#ff9ad5", "#b6ff9a"][i % 4], transparent: true })); (s.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending; (s.material as THREE.MeshBasicMaterial).depthWrite = false; this.sparks.push(s); this.fxGroup.add(s); }
    G.add(this.fxGroup);
    this.all = [this.die, ...this.notes, this.wallet, this.packet, this.tin, this.snack, this.snackCorner, ...this.crumbs, this.caseG, this.photo, this.bag, this.tally, this.fxGroup];
  }

  hideAll() { for (const o of this.all) o.visible = false; this.rings.forEach((r) => (r.visible = false)); this.sparks.forEach((r) => (r.visible = false)); }
  show(...o: THREE.Object3D[]) { o.forEach((x) => (x.visible = true)); }
  setNote(i: number, value: number, visible = true) { const n = this.notes[i]; n.material = n.userData.mats[[100, 50, 500, 10].indexOf(value)] ?? n.userData.mats[0]; n.visible = visible; return n; }

  /** place a note flat at p with yaw, optional bend-less */
  putNote(i: number, p: THREE.Vector3, yaw = 0, tilt = 0, roll = 0) {
    const n = this.notes[i]; n.visible = true; n.position.copy(p); n.rotation.set(tilt, yaw, roll, "YXZ"); return n;
  }
  /** attach object to a hand palm: follows fingers */
  hold(o: THREE.Object3D, palmObj: THREE.Object3D, off = V(0, 0, 0), rot = new THREE.Euler(0, 0, 0)) {
    palmObj.updateWorldMatrix(true, false);
    const q = new THREE.Quaternion(); const p = new THREE.Vector3(); const s = new THREE.Vector3();
    palmObj.matrixWorld.decompose(p, q, s);
    o.visible = true;
    o.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(rot));
    o.position.copy(p).add(off.clone().multiplyScalar(s.x).applyQuaternion(q));
  }

  /** die roll: u 0..1, returns settled flag */
  rollDie(u: number, p0: THREE.Vector3, p1: THREE.Vector3, value: number, yaw = 0.3) {
    const d = this.die; d.visible = true;
    const e = 1 - Math.pow(1 - clamp(u), 2.2);
    const x = THREE.MathUtils.lerp(p0.x, p1.x, e), z = THREE.MathUtils.lerp(p0.z, p1.z, e);
    const idx = FACE_VAL.indexOf(value);
    const qf = new THREE.Quaternion().setFromUnitVectors(FACE_N[idx], V(0, 1, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw));
    const ang = Math.pow(1 - clamp(u), 1.5) * 11;
    const q = new THREE.Quaternion().setFromAxisAngle(this.spinAxis, ang).multiply(qf);
    d.quaternion.copy(q);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
    const el = m.elements; // y row = elements[1],[5],[9]
    const half = 0.07 * (Math.abs(el[1]) + Math.abs(el[5]) + Math.abs(el[9]));
    const seg = (a: number, b: number, h: number) => h * 4 * ((u - a) / (b - a)) * (1 - (u - a) / (b - a));
    let by = 0;
    const y0 = Math.max(0, p0.y - p1.y - half);
    if (u < 0.26) { const s = u / 0.26; by = y0 * (1 - s * s); }
    else if (u < 0.56) by = seg(0.26, 0.56, 0.3);
    else if (u < 0.8) by = seg(0.56, 0.8, 0.1);
    else if (u < 0.92) by = seg(0.8, 0.92, 0.025);
    d.position.set(x, p1.y + half + by, z);
  }

  /** cheerful DING FX: age in seconds since the transformation moment */
  ding(pos: THREE.Vector3, age: number, scale = 1) {
    if (age < 0 || age > 1.3) return;
    this.fxGroup.visible = true;
    this.rings.forEach((r, i) => {
      const a = age - i * 0.08;
      if (a < 0) return r.visible = false;
      r.visible = true; r.position.copy(pos); r.position.y += 0.02 + i * 0.1 * scale;
      const s = (0.06 + easeOut(a / 0.9) * 0.5) * scale; r.scale.setScalar(s);
      (r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - a / 0.9);
    });
    const rr = rng(4);
    this.sparks.forEach((s, i) => {
      const a = rr() * 6.283, sp = (0.25 + rr() * 0.35) * scale, up = (0.3 + rr() * 0.5) * scale;
      s.visible = true;
      s.position.set(pos.x + Math.cos(a) * sp * easeOut(age / 1.1), pos.y + 0.1 * scale + up * easeOut(age / 1.1) - 0.2 * scale * age * age, pos.z + Math.sin(a) * sp * easeOut(age / 1.1));
      s.rotation.set(age * 6 + i, age * 4, 0); s.scale.setScalar(scale * (1 + (i % 3) * 0.3) * Math.max(0, 1 - age / 1.2) * 2);
      (s.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - age / 1.2);
    });
  }
}
