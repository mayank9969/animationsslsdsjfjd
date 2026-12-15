import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/* ------------------------------------------------------------------ *
 *  Roblox-style (R15-proportioned) blocky avatar rig.
 *  Studs are the world unit. Characters face local +Z.
 *  Every pose value is a named number so that keyframe tracks can
 *  interpolate it (see anim.ts).
 * ------------------------------------------------------------------ */

export type CharId = "kabir" | "leo" | "bunty" | "date";

export const POSE_DEFAULT = {
  // root placement
  px: 0, pz: 0, py: 0, yaw: 0, sy: 1,
  // torso
  lean: 0, twist: 0, tilt: 0,
  // head (added on top of automatic gaze)
  hy: 0, hp: 0, hr: 0,
  // FK arms: raise (forward), out (abduct), elbow bend
  alr: 0, alo: 0.08, ale: 0.12,
  arr: 0, aro: 0.08, are: 0.12,
  // IK arm targets in root-local space + blend weight
  lx: 0, ly: 0, lz: 0, lw: 0,
  rx: 0, ry: 0, rz: 0, rw: 0,
  // legs (hip swing forward-negative, knee bend)
  llh: 0, llk: 0, rlh: 0, rlk: 0,
  // shake
  trem: 0,
  // face
  eye: 1, brow: 0, bt: 0, smile: 0.1, smirk: 0, mo: 0, mw: 1,
  lookx: 0, looky: 0, pupil: 1,
  // body tint (face flush) + wet shirt
  flush: 0, wet: 0,
  // director-only: straw-to-mouth blend
  sip: 0,
};
export type Pose = typeof POSE_DEFAULT;
export type PoseKey = keyof Pose;

export interface Style {
  skin: number; shirt: number; sleeves: "long" | "short" | "none"; pants: number; shorts?: boolean;
  shoes: number; hair: number; kind: "kabir" | "leo" | "bunty" | "date"; accent: number;
}

export const STYLES: Record<CharId, Style> = {
  kabir: { skin: 0xc98d5e, shirt: 0xf4f4f4, sleeves: "none", pants: 0x59616f, shorts: true, shoes: 0xf4f4f4, hair: 0x15151a, kind: "kabir", accent: 0xe21b3c },
  leo: { skin: 0xf0c8a0, shirt: 0x1fa79e, sleeves: "long", pants: 0x2f4c86, shoes: 0x23262e, hair: 0x4a2f1f, kind: "leo", accent: 0x0e6f6a },
  bunty: { skin: 0x8a5738, shirt: 0xf3c21f, sleeves: "long", pants: 0x2b2e37, shoes: 0xd8332a, hair: 0x1a1210, kind: "bunty", accent: 0x2f9e5b },
  date: { skin: 0xf4c9aa, shirt: 0xff6fa8, sleeves: "short", pants: 0x6b4bd6, shoes: 0xffffff, hair: 0x2b1810, kind: "date", accent: 0xffe14a },
};

const mat = (c: number, rough = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.0 });

function box(w: number, h: number, d: number, m: THREE.Material, r = 0.07) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* --------------------------- FACE ---------------------------------- */
export interface FaceState {
  eye: number; brow: number; bt: number; smile: number; smirk: number; mo: number; mw: number;
  lookx: number; looky: number; pupil: number;
}

function ell(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

export function drawFace(ctx: CanvasRenderingContext2D, s: FaceState, skinCss: string, kind: Style["kind"], browCss: string) {
  ctx.clearRect(0, 0, 256, 256);
  const ex = [88, 168];
  const cy = 118;
  const eyeOpen = clamp(s.eye, 0, 1.25);
  for (let i = 0; i < 2; i++) {
    const cx = ex[i];
    const rx = 27;
    const ry = 40 + Math.max(0, eyeOpen - 1) * 30;
    ctx.fillStyle = "#ffffff";
    ell(ctx, cx, cy, rx, ry);
    ctx.fill();
    ctx.save();
    ell(ctx, cx, cy, rx, ry);
    ctx.clip();
    const pr = 15 * s.pupil;
    const px = cx + s.lookx * 11;
    const py = cy + s.looky * 15;
    ctx.fillStyle = "#14151c";
    ell(ctx, px, py, pr * 0.95, pr * 1.35);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ell(ctx, px - pr * 0.3, py - pr * 0.55, pr * 0.32, pr * 0.32);
    ctx.fill();
    const lid = (1 - clamp(eyeOpen, 0, 1)) * (ry * 2 + 4);
    if (lid > 0.5) {
      ctx.fillStyle = skinCss;
      ctx.fillRect(cx - rx - 4, cy - ry - 4, rx * 2 + 8, lid + 4);
      ctx.strokeStyle = "#1a1210";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - rx - 2, cy - ry + lid);
      ctx.lineTo(cx + rx + 2, cy - ry + lid);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = "#1a1210";
    ctx.lineWidth = 4;
    ell(ctx, cx, cy, rx, ry);
    ctx.stroke();
  }
  if (kind === "leo") {
    ctx.strokeStyle = "#16181f";
    ctx.lineWidth = 7;
    for (const cx of ex) {
      ctx.beginPath();
      ctx.roundRect(cx - 38, cy - 50, 76, 100, 22);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(120, cy - 6);
    ctx.lineTo(136, cy - 6);
    ctx.stroke();
  }
  if (kind === "date") {
    ctx.strokeStyle = "#1a1210";
    ctx.lineWidth = 5;
    for (let i = 0; i < 2; i++) {
      const dir = i === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(ex[i] + dir * 24, cy - 26);
      ctx.lineTo(ex[i] + dir * 38, cy - 36);
      ctx.stroke();
    }
  }
  // brows
  ctx.strokeStyle = browCss;
  ctx.lineCap = "round";
  ctx.lineWidth = kind === "date" ? 8 : 11;
  for (let i = 0; i < 2; i++) {
    const cx = ex[i];
    const dir = i === 0 ? 1 : -1; // inner direction
    let base = 64 - s.brow * 22;
    if (i === 1) base -= s.smirk * 14;
    else base += s.smirk * 6;
    const inner = base - s.bt * 18;
    const outer = base + s.bt * 10;
    ctx.beginPath();
    ctx.moveTo(cx - dir * 32, outer);
    ctx.quadraticCurveTo(cx, base - 6 - Math.abs(s.bt) * 2, cx + dir * 30, inner);
    ctx.stroke();
  }
  // mouth
  const my = 188;
  const hw = 32 * s.mw;
  const sm = s.smile;
  const lx = 128 - hw;
  const rx2 = 128 + hw;
  const ly = my - sm * 16 + s.smirk * 8;
  const ry2 = my - sm * 16 - s.smirk * 14;
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#2a1210";
  if (s.mo < 0.06) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(128, my + sm * 34, rx2, ry2);
    ctx.stroke();
  } else {
    const op = s.mo * 70;
    const topCtrl = my + sm * 26 - 6;
    const botCtrl = my + sm * 26 + op * 1.9;
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(128, topCtrl, rx2, ry2);
      ctx.quadraticCurveTo(128, botCtrl, lx, ly);
      ctx.closePath();
    };
    shape();
    ctx.fillStyle = "#5c1418";
    ctx.fill();
    ctx.save();
    shape();
    ctx.clip();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(lx - 4, my - 60, hw * 2 + 8, 60 + 14 + sm * 16 + s.mo * 6);
    ctx.fillStyle = "#ff7a8a";
    ell(ctx, 128, my + op * 1.15 + sm * 10 + 6, hw * 0.55, op * 0.5 + 2);
    ctx.fill();
    ctx.restore();
    shape();
    ctx.stroke();
  }
}

/* --------------------------- CHARACTER ----------------------------- */
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpM = new THREE.Matrix4();
const tmpE = new THREE.Euler();

export class Char {
  id: CharId;
  style: Style;
  root = new THREE.Group();
  hips = new THREE.Group();
  torso = new THREE.Group();
  neck = new THREE.Group();
  shL = new THREE.Group();
  shR = new THREE.Group();
  elL = new THREE.Group();
  elR = new THREE.Group();
  handL = new THREE.Object3D();
  handR = new THREE.Object3D();
  lgL = new THREE.Group();
  lgR = new THREE.Group();
  knL = new THREE.Group();
  knR = new THREE.Group();
  skinMats: THREE.MeshStandardMaterial[] = [];
  shirtMats: THREE.MeshStandardMaterial[] = [];
  headMat: THREE.MeshStandardMaterial;
  faceCanvas = document.createElement("canvas");
  faceTex: THREE.CanvasTexture;
  faceKey = "";
  private baseSkin: THREE.Color;
  private baseShirt: THREE.Color;
  private wetShirt = new THREE.Color();
  private red = new THREE.Color(0xff2a14);
  private browCss: string;

  constructor(id: CharId) {
    this.id = id;
    const st = (this.style = STYLES[id]);
    this.baseSkin = new THREE.Color(st.skin);
    this.baseShirt = new THREE.Color(st.shirt);
    this.browCss = "#" + new THREE.Color(st.hair).multiplyScalar(0.8).getHexString();

    const skin = () => {
      const m = mat(st.skin, 0.55);
      this.skinMats.push(m);
      return m;
    };
    const shirt = () => {
      const m = mat(st.shirt, 0.62);
      this.shirtMats.push(m);
      return m;
    };
    const pantsM = mat(st.pants, 0.7);
    const shoesM = mat(st.shoes, 0.45);
    const isDate = st.kind === "date";

    this.root.add(this.hips);
    this.hips.position.y = 2;
    this.hips.add(this.torso);

    const tMesh = box(2, 2, 1, shirt(), 0.09);
    tMesh.position.y = 1;
    this.torso.add(tMesh);
    const lower = box(2.02, 0.55, 1.02, pantsM, 0.08);
    lower.position.y = 0.28;
    this.torso.add(lower);

    this.neck.position.y = 2;
    this.torso.add(this.neck);
    this.headMat = mat(st.skin, 0.5);
    const head = box(1.2, 1.2, 1.2, this.headMat, 0.16);
    head.position.y = 0.65;
    this.neck.add(head);
    this.faceCanvas.width = 256;
    this.faceCanvas.height = 256;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceTex.anisotropy = 4;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 1.0),
      new THREE.MeshBasicMaterial({ map: this.faceTex, transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    face.position.set(0, 0.65, 0.606);
    this.neck.add(face);

    const sleeveMat = st.sleeves === "none" ? null : shirt();
    for (const side of ["L", "R"] as const) {
      const sx = side === "L" ? 1.5 : -1.5;
      const sh = side === "L" ? this.shL : this.shR;
      const el = side === "L" ? this.elL : this.elR;
      const hand = side === "L" ? this.handL : this.handR;
      sh.position.set(sx, 1.78, 0);
      this.torso.add(sh);
      const up = box(0.96, 1.0, 0.96, sleeveMat ?? skin(), 0.1);
      up.position.y = -0.5;
      sh.add(up);
      el.position.y = -1.0;
      sh.add(el);
      const fore = box(0.9, 0.7, 0.9, st.sleeves === "long" ? shirt() : skin(), 0.1);
      fore.position.y = -0.35;
      el.add(fore);
      const h = box(0.86, 0.4, 0.86, skin(), 0.12);
      h.position.y = -0.85;
      el.add(h);
      hand.position.set(0, -1.05, 0.05);
      el.add(hand);
    }

    for (const side of ["L", "R"] as const) {
      const lg = side === "L" ? this.lgL : this.lgR;
      const kn = side === "L" ? this.knL : this.knR;
      lg.position.set(side === "L" ? 0.5 : -0.5, 0, 0);
      this.hips.add(lg);
      const th = box(0.96, 1.0, 0.98, isDate ? skin() : pantsM, 0.09);
      th.position.y = -0.5;
      lg.add(th);
      kn.position.y = -1;
      lg.add(kn);
      const shin = box(0.9, 0.72, 0.92, st.shorts || isDate ? skin() : pantsM, 0.09);
      shin.position.y = -0.38;
      kn.add(shin);
      const foot = box(0.96, 0.32, 1.28, shoesM, 0.1);
      foot.position.set(0, -0.84, 0.14);
      kn.add(foot);
    }

    this.buildAccessories(pantsM);
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    face.castShadow = false;
    face.receiveShadow = false;
    this.apply({ ...POSE_DEFAULT }, 0, 0, 0);
  }

  private buildAccessories(pantsM: THREE.Material) {
    const st = this.style;
    const hairM = mat(st.hair, 0.6);
    const accM = mat(st.accent, 0.5);
    const N = this.neck;
    const T = this.torso;
    const add = (parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.06) => {
      const b = box(w, h, d, m, r);
      b.position.set(x, y, z);
      parent.add(b);
      return b;
    };
    if (st.kind === "kabir") {
      add(N, 1.3, 0.34, 1.3, hairM, 0, 1.24, 0);
      add(N, 1.3, 0.7, 0.3, hairM, 0, 0.95, -0.55);
      for (let i = 0; i < 5; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 4), hairM);
        cone.position.set(-0.5 + i * 0.25, 1.62, i % 2 ? 0.12 : -0.12);
        cone.rotation.z = (i - 2) * -0.1;
        N.add(cone);
      }
      add(N, 1.27, 0.2, 1.27, accM, 0, 1.0, 0, 0.04);
      const sauce = new THREE.MeshStandardMaterial({ color: 0xd2161c, roughness: 0.3 });
      const stain = new THREE.Mesh(new THREE.CircleGeometry(0.32, 14), sauce);
      stain.position.set(0, -0.45, 0.495);
      this.lgL.add(stain);
      const stain2 = new THREE.Mesh(new THREE.CircleGeometry(0.17, 12), sauce);
      stain2.position.set(-0.22, -0.2, 0.495);
      this.lgL.add(stain2);
      const bolt = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ color: 0xffe14a }));
      bolt.position.set(0, 1.2, 0.511);
      T.add(bolt);
    } else if (st.kind === "leo") {
      add(N, 1.3, 0.42, 1.3, hairM, 0, 1.2, 0);
      add(N, 1.3, 1.0, 0.3, hairM, 0, 0.8, -0.55);
      add(N, 1.0, 0.22, 0.2, hairM, 0.1, 1.06, 0.6);
      add(N, 0.2, 0.5, 0.9, hairM, 0.62, 1.0, -0.1);
      add(N, 0.2, 0.5, 0.9, hairM, -0.62, 1.0, -0.1);
      add(T, 1.7, 0.5, 0.6, accM, 0, 2.05, -0.55);
      add(T, 1.3, 0.55, 0.1, accM, 0, 0.55, 0.52);
    } else if (st.kind === "bunty") {
      add(N, 1.36, 0.46, 1.36, accM, 0, 1.2, 0);
      add(N, 1.1, 0.08, 0.7, accM, 0, 1.05, -0.95, 0.03);
      add(N, 1.2, 0.3, 0.2, hairM, 0, 0.95, 0.55);
      add(T, 1.3, 0.55, 0.1, mat(0xd9a50f, 0.6), 0, 0.55, 0.52);
      add(T, 0.08, 0.7, 0.06, mat(0xffffff, 0.5), -0.3, 1.7, 0.52);
      add(T, 0.08, 0.7, 0.06, mat(0xffffff, 0.5), 0.3, 1.7, 0.52);
    } else {
      add(N, 1.3, 0.4, 1.3, hairM, 0, 1.2, 0);
      add(N, 1.36, 1.9, 0.4, hairM, 0, 0.35, -0.56);
      add(N, 0.22, 1.5, 0.7, hairM, 0.66, 0.5, 0.0);
      add(N, 0.22, 1.5, 0.7, hairM, -0.66, 0.5, 0.0);
      add(N, 1.0, 0.25, 0.2, hairM, 0, 1.05, 0.6);
      add(N, 0.25, 0.18, 0.1, accM, 0.42, 1.0, 0.64);
      add(this.hips, 2.5, 0.9, 1.5, pantsM, 0, -0.2, 0, 0.1);
    }
  }

  /** Apply pose. walkAmp/phase drive procedural gait. */
  apply(p: Pose, walkAmp: number, walkPhase: number, time: number) {
    const tr = p.trem;
    const jx = tr ? Math.sin(time * 2.1) * 0.05 * tr : 0;
    const jz = tr ? Math.cos(time * 2.7) * 0.04 * tr : 0;
    this.root.position.set(p.px + jx * 2, 0, p.pz);
    this.root.rotation.set(0, p.yaw, 0);
    this.root.scale.set(1, p.sy, 1);
    this.hips.position.y = 2 + p.py + Math.abs(Math.sin(walkPhase)) * 0.16 * walkAmp;
    this.torso.rotation.set(p.lean + walkAmp * 0.12 + jz, p.twist, p.tilt, "YXZ");
    this.neck.rotation.set(p.hp + jz * 0.8, p.hy, p.hr + jx * 0.6, "YXZ");

    const sw = Math.sin(walkPhase) * walkAmp;
    this.lgL.rotation.x = p.llh - sw * 0.9;
    this.lgR.rotation.x = p.rlh + sw * 0.9;
    this.knL.rotation.x = p.llk + Math.max(0, Math.sin(walkPhase + 1.3)) * walkAmp * 1.1;
    this.knR.rotation.x = p.rlk + Math.max(0, -Math.sin(walkPhase + 1.3)) * walkAmp * 1.1;

    const swingL = sw * 0.8 * (1 - p.lw);
    const swingR = -sw * 0.8 * (1 - p.rw);
    this.shL.quaternion.setFromEuler(tmpE.set(-p.alr + swingL + jx, 0, p.alo, "ZXY"));
    this.shR.quaternion.setFromEuler(tmpE.set(-p.arr + swingR - jx, 0, -p.aro, "ZXY"));
    this.elL.rotation.set(-p.ale, 0, 0);
    this.elR.rotation.set(-p.are, 0, 0);

    this.root.updateMatrixWorld(true);
    if (p.lw > 0.001) this.ik("L", p);
    if (p.rw > 0.001) this.ik("R", p);

    const f = p.flush;
    this.headMat.color.copy(this.baseSkin).lerp(this.red, f);
    for (const m of this.skinMats) m.color.copy(this.baseSkin).lerp(this.red, f * 0.5);
    this.wetShirt.copy(this.baseShirt).multiplyScalar(0.55);
    for (const m of this.shirtMats) {
      m.color.copy(this.baseShirt).lerp(this.wetShirt, p.wet);
      m.roughness = 0.62 - p.wet * 0.35;
    }
    this.root.updateMatrixWorld(true);
    this.updateFace(p);
  }

  private ik(side: "L" | "R", p: Pose) {
    const sh = side === "L" ? this.shL : this.shR;
    const el = side === "L" ? this.elL : this.elR;
    const w = side === "L" ? p.lw : p.rw;
    const tgt = side === "L" ? tmpV.set(p.lx, p.ly, p.lz) : tmpV.set(p.rx, p.ry, p.rz);
    this.root.localToWorld(tgt);
    this.torso.worldToLocal(tgt);
    tgt.sub(sh.position);
    const L1 = 1.0;
    const L2 = 1.05;
    const d = clamp(tgt.length(), 0.3, L1 + L2 - 0.004);
    const th = tmpV2.copy(tgt).normalize();
    const beta = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const e = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    const pole = new THREE.Vector3(side === "L" ? 0.55 : -0.55, -1, -0.8).normalize();
    let n = new THREE.Vector3().crossVectors(th, pole);
    if (n.lengthSq() < 1e-5) n = new THREE.Vector3(1, 0, 0);
    n.normalize();
    const u = th.clone().applyAxisAngle(n, beta);
    const yAx = u.clone().negate();
    const zAx = new THREE.Vector3().crossVectors(n, yAx);
    tmpM.makeBasis(n, yAx, zAx);
    tmpQ.setFromRotationMatrix(tmpM);
    sh.quaternion.slerp(tmpQ, w);
    el.rotation.x = THREE.MathUtils.lerp(el.rotation.x, -e, w);
  }

  headWorld(out: THREE.Vector3) {
    return this.neck.localToWorld(out.set(0, 0.65, 0));
  }

  private updateFace(p: Pose) {
    const q = (v: number, k: number) => Math.round(v * k);
    const key = [q(p.eye, 24), q(p.brow, 16), q(p.bt, 16), q(p.smile, 16), q(p.smirk, 12), q(p.mo, 20), q(p.mw, 12), q(p.lookx, 12), q(p.looky, 12), q(p.pupil, 12), q(p.flush, 30)].join(",");
    if (key === this.faceKey) return;
    this.faceKey = key;
    const ctx = this.faceCanvas.getContext("2d")!;
    const skinCss = "#" + this.headMat.color.getHexString();
    drawFace(ctx, p, skinCss, this.style.kind, this.browCss);
    this.faceTex.needsUpdate = true;
  }

  setShadows(on: boolean) {
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = on;
    });
  }
}
