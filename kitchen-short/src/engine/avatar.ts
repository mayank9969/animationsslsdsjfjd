import * as THREE from "three";
import { Pose, canvasTex, clamp, rrect } from "./util";

export const BODY0: Pose = {
  x: 0, y: 0, z: 0, yaw: 0, hip: 2,
  lean: 0, twist: 0, roll: 0, hp: 0, hy: 0, hr: 0,
  lf: 0, lo: 0.07, rf: 0, ro: 0.07,
  lgf: 0, lgo: 0.04, rgf: 0, rgo: 0.04,
  iLw: 0, iLx: 0, iLy: 0, iLz: 0, iLf: 0,
  iRw: 0, iRx: 0, iRy: 0, iRz: 0, iRf: 0,
  ws: 1,
};
/** face layer: brows (bl/br height, ba angle), eyes (eo open, gx/gy gaze), mouth (mo open, ms smile, mw width, th teeth), fl flush */
export const FACE0: Pose = { bl: 0, br: 0, ba: 0, eo: 1, gx: 0, gy: 0, mo: 0, ms: 0.15, mw: 0.5, th: 0, fl: 0 };

export interface AvatarSpec {
  name: string;
  skin: string;
  torso: string;
  sleeve: string;
  pants: string;
  shoe: string;
  glossShoe?: boolean;
  brow: string;
  stache?: string;
  mouthY?: number;
  torsoDraw: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  hair: (add: (w: number, h: number, d: number, x: number, y: number, z: number, col: string) => void) => void;
  hood?: boolean;
}

function mk(
  w: number, h: number, d: number, color: string | THREE.Material | THREE.Material[],
  parent: THREE.Object3D, x = 0, y = 0, z = 0, gloss = false
) {
  const mat =
    typeof color === "string"
      ? gloss
        ? new THREE.MeshPhongMaterial({ color, shininess: 90, specular: 0x666666 })
        : new THREE.MeshLambertMaterial({ color })
      : color;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export { mk };

const blobTex = canvasTex(64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, "rgba(0,0,0,0.55)");
  g.addColorStop(0.6, "rgba(0,0,0,0.25)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});

export class Avatar {
  root = new THREE.Group();
  hipG = new THREE.Group();
  torsoG = new THREE.Group();
  headG = new THREE.Group();
  armL = new THREE.Group();
  armR = new THREE.Group();
  legL = new THREE.Group();
  legR = new THREE.Group();
  handL = new THREE.Object3D();
  handR = new THREE.Object3D();
  blob: THREE.Mesh;
  private faceCv = document.createElement("canvas");
  private faceTex: THREE.CanvasTexture;

  constructor(public spec: AvatarSpec) {
    const s = spec;
    this.root.add(this.hipG);
    this.hipG.add(this.torsoG, this.legL, this.legR);
    this.torsoG.rotation.order = "YXZ";
    this.headG.rotation.order = "YXZ";

    // torso (front face carries the clothing texture)
    const front = canvasTex(128, 128, s.torsoDraw);
    const sideMat = () => new THREE.MeshLambertMaterial({ color: s.torso });
    const tm: THREE.Material[] = [sideMat(), sideMat(), sideMat(), new THREE.MeshLambertMaterial({ color: s.pants }), new THREE.MeshLambertMaterial({ map: front }), sideMat()];
    mk(2, 2, 1, tm, this.torsoG, 0, 1, 0);

    // head: two crossed boxes give the classic chamfered silhouette
    this.torsoG.add(this.headG);
    this.headG.position.set(0, 2, 0);
    mk(1.25, 1.2, 1.15, s.skin, this.headG, 0, 0.6, 0);
    mk(1.15, 1.2, 1.25, s.skin, this.headG, 0, 0.6, 0);
    s.hair((w, h, d, x, y, z, col) => mk(w, h, d, col, this.headG, x, y, z));

    this.faceCv.width = 160;
    this.faceCv.height = 160;
    this.faceTex = new THREE.CanvasTexture(this.faceCv);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.faceTex.anisotropy = 4;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshLambertMaterial({ map: this.faceTex, transparent: true })
    );
    face.position.set(0, 0.6, 0.631);
    this.headG.add(face);

    if (s.hood) mk(1.5, 0.55, 0.65, s.torso, this.torsoG, 0, 2.15, -0.55);

    // arms
    for (const [g, hand, sx] of [[this.armL, this.handL, 1], [this.armR, this.handR, -1]] as const) {
      g.position.set(1.5 * sx, 2, 0);
      this.torsoG.add(g);
      mk(1, 1.65, 1, s.sleeve, g, 0, -0.825, 0);
      mk(0.98, 0.42, 0.98, s.skin, g, 0, -1.79, 0);
      hand.position.set(0, -1.98, 0);
      g.add(hand);
    }
    // legs
    for (const [g, sx] of [[this.legL, 1], [this.legR, -1]] as const) {
      g.position.set(0.5 * sx, 0, 0);
      mk(1, 1.68, 1, s.pants, g, 0, -0.84, 0);
      mk(1.02, 0.34, 1.12, s.shoe, g, 0, -1.83, 0.05, !!s.glossShoe);
    }

    this.blob = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.03;
    this.blob.renderOrder = 1;
    this.root.add(this.blob);
  }

  headWorld(offsetY = 0.6) {
    this.headG.updateWorldMatrix(true, false);
    return this.headG.localToWorld(new THREE.Vector3(0, offsetY, 0));
  }
  chestWorld() {
    this.torsoG.updateWorldMatrix(true, false);
    return this.torsoG.localToWorld(new THREE.Vector3(0, 1.2, 0));
  }
  handWorld(side: "L" | "R") {
    const h = side === "L" ? this.handL : this.handR;
    h.updateWorldMatrix(true, false);
    return h.getWorldPosition(new THREE.Vector3());
  }

  setBody(p: Pose) {
    const r = this.root;
    r.position.set(p.x, p.y, p.z);
    r.rotation.y = p.yaw;
    this.hipG.position.y = p.hip;
    this.torsoG.rotation.set(p.lean, p.twist, p.roll);
    this.headG.rotation.set(p.hp, p.hy, p.hr);
    this.armL.rotation.set(-p.lf, 0, p.lo);
    this.armR.rotation.set(-p.rf, 0, -p.ro);
    this.legL.rotation.set(-p.lgf, 0, p.lgo);
    this.legR.rotation.set(-p.rgf, 0, -p.rgo);
    this.blob.visible = p.y < 0.05;
    r.updateMatrixWorld(true);
    if (p.iRw > 0.001) this.ik("R", new THREE.Vector3(p.iRx, p.iRy, p.iRz), p.iRw, p.iRf);
    if (p.iLw > 0.001) this.ik("L", new THREE.Vector3(p.iLx, p.iLy, p.iLz), p.iLw, p.iLf);
  }

  /** aim a rigid R6 arm at a world target; optional body shift keeps the hand exactly on the surface */
  private ik(side: "L" | "R", target: THREE.Vector3, w: number, fix: number) {
    const arm = side === "L" ? this.armL : this.armR;
    const pv = new THREE.Vector3();
    arm.getWorldPosition(pv);
    if (fix > 0.001) {
      const dx = target.x - pv.x, dz = target.z - pv.z, dy = target.y - pv.y;
      const hc = Math.hypot(dx, dz);
      const h = Math.sqrt(Math.max(0.04, 4 - dy * dy));
      if (hc > 1e-4) {
        const k = (hc - h) * clamp(fix * w);
        this.root.position.x += (dx / hc) * k;
        this.root.position.z += (dz / hc) * k;
        this.root.updateMatrixWorld(true);
      }
    }
    const local = target.clone();
    this.torsoG.worldToLocal(local);
    local.sub(arm.position).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), local);
    arm.quaternion.slerp(q, clamp(w));
    this.root.updateMatrixWorld(true);
  }

  setFace(f: Pose, speak: number) {
    const c = this.faceCv.getContext("2d")!;
    const s = this.spec;
    c.clearRect(0, 0, 160, 160);
    if (f.fl > 0.02) {
      c.fillStyle = `rgba(215,50,40,${0.3 * f.fl})`;
      c.fillRect(8, 40, 144, 100);
    }
    const eo = clamp(f.eo);
    const eyeY = 70;
    for (let i = 0; i < 2; i++) {
      const cx = i === 0 ? 46 : 114;
      const top = eyeY - 16 + (1 - eo) * 26;
      const bot = eyeY + 15;
      const h = Math.max(4, bot - top);
      c.save();
      rrect(c, cx - 17, top, 34, h, 7);
      c.fillStyle = "#fff";
      c.fill();
      c.clip();
      c.fillStyle = "#16161a";
      c.beginPath();
      c.arc(cx + f.gx * 8, eyeY + f.gy * 6, 9.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
      rrect(c, cx - 17, top, 34, h, 7);
      c.lineWidth = 3.5;
      c.strokeStyle = "#1a1a1e";
      c.stroke();
      // brows
      const raise = i === 0 ? f.bl : f.br;
      const by = 40 - raise * 14;
      const inner = i === 0 ? cx + 22 : cx - 22;
      const outer = i === 0 ? cx - 22 : cx + 22;
      c.strokeStyle = s.brow;
      c.lineWidth = 9;
      c.lineCap = "round";
      c.beginPath();
      c.moveTo(outer, by - f.ba * 5);
      c.lineTo(inner, by + f.ba * 11);
      c.stroke();
    }
    const my = s.mouthY ?? 122;
    if (s.stache) {
      c.fillStyle = s.stache;
      c.beginPath();
      c.moveTo(80, my - 18);
      c.quadraticCurveTo(52, my - 28, 40, my - 8);
      c.quadraticCurveTo(62, my - 12, 80, my - 10);
      c.quadraticCurveTo(98, my - 12, 120, my - 8);
      c.quadraticCurveTo(108, my - 28, 80, my - 18);
      c.fill();
    }
    const mo = clamp(Math.max(f.mo, speak));
    const w = 14 + f.mw * 26;
    const ms = f.ms;
    const cy = my - ms * 9;
    const topMid = my + ms * 7;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(80 - w, cy);
    c.quadraticCurveTo(80, 2 * topMid - cy, 80 + w, cy);
    if (mo > 0.06) {
      const botMid = topMid + mo * 30;
      c.quadraticCurveTo(80, 2 * botMid - cy, 80 - w, cy);
      c.closePath();
      c.save();
      c.fillStyle = "#3a1111";
      c.fill();
      c.clip();
      if (f.th > 0.3) {
        c.fillStyle = "#fff";
        c.fillRect(0, topMid - 14, 160, 15 + mo * 6);
      } else if (mo > 0.35) {
        c.fillStyle = "#c4534f";
        c.beginPath();
        c.ellipse(80, botMid, w * 0.55, 8 + mo * 6, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      c.lineWidth = 4;
      c.strokeStyle = "#1c0c0c";
      c.stroke();
    } else {
      c.lineWidth = 6.5;
      c.strokeStyle = "#251010";
      c.stroke();
    }
    this.faceTex.needsUpdate = true;
  }
}

/* ------------------------------------------------------------------ cast */
const wash = (c: CanvasRenderingContext2D, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(0, 0, w, h);
};

export const LEO: AvatarSpec = {
  name: "Leo", skin: "#d9a577", torso: "#86bde8", sleeve: "#86bde8", pants: "#262a36", shoe: "#16161a", brow: "#1f1a16",
  torsoDraw: (c, w, h) => {
    wash(c, w, h, "#86bde8");
    c.fillStyle = "#f2f2ef"; // white tee under open overshirt
    c.fillRect(46, 0, 36, h);
    c.fillStyle = "#6aa3cf";
    c.fillRect(40, 0, 6, h); c.fillRect(82, 0, 6, h);
    c.fillRect(12, 70, 24, 22); // pocket
    c.fillStyle = "#79b0dc"; c.fillRect(14, 72, 20, 18);
    c.fillStyle = "#262a36"; c.fillRect(0, 116, w, 12);
  },
  hair: (a) => {
    const col = "#231d1a";
    a(1.32, 0.3, 1.32, 0, 1.3, 0, col);
    a(1.32, 0.9, 0.26, 0, 0.78, -0.56, col);
    a(0.14, 0.55, 1.15, 0.66, 0.92, 0, col);
    a(0.14, 0.55, 1.15, -0.66, 0.92, 0, col);
    a(1.2, 0.2, 0.2, 0, 1.14, 0.62, col);
  },
};

export const BUNTY: AvatarSpec = {
  name: "Bunty", skin: "#c48a5f", torso: "#e0a321", sleeve: "#e0a321", pants: "#3a3b46", shoe: "#f1f1ee", brow: "#3a1d0d", hood: true,
  torsoDraw: (c, w, h) => {
    wash(c, w, h, "#e0a321");
    c.fillStyle = "#c98f12";
    c.beginPath(); c.moveTo(22, 78); c.lineTo(106, 78); c.lineTo(116, 116); c.lineTo(12, 116); c.closePath(); c.fill();
    c.fillStyle = "#b57f0c"; c.fillRect(63, 78, 2, 38);
    c.fillStyle = "#f6efe0"; c.fillRect(48, 0, 5, 44); c.fillRect(75, 0, 5, 44);
    c.fillStyle = "#c98f12"; c.fillRect(0, 118, w, 10);
  },
  hair: (a) => {
    const col = "#b5481a";
    a(1.4, 0.35, 1.4, 0, 1.35, 0, col);
    a(1.05, 0.38, 1.05, -0.06, 1.7, 0.05, "#c8571f");
    a(0.62, 0.34, 0.62, 0.12, 2.04, 0.0, "#d9682a");
    a(0.35, 0.3, 0.35, -0.28, 2.0, 0.3, col);
    a(1.42, 0.7, 0.3, 0, 0.9, -0.6, col);
    a(0.25, 0.5, 0.9, 0.7, 0.95, -0.05, col);
    a(0.25, 0.5, 0.9, -0.7, 0.95, -0.05, col);
    a(1.2, 0.26, 0.25, 0, 1.12, 0.66, col);
  },
};

export const GUPTA: AvatarSpec = {
  name: "Gupta Ji / Henderson", skin: "#b9835a", torso: "#2b2a34", sleeve: "#f0e5c6", pants: "#3b322d", shoe: "#0b0b0d", glossShoe: true,
  brow: "#555a5e", stache: "#4d5256", mouthY: 128,
  torsoDraw: (c, w, h) => {
    wash(c, w, h, "#2b2a34");
    c.fillStyle = "#f0e5c6"; // shirt V
    c.beginPath(); c.moveTo(40, 0); c.lineTo(88, 0); c.lineTo(64, 70); c.closePath(); c.fill();
    c.fillStyle = "#c9a43b";
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(64, 78 + i * 12, 3, 0, 7); c.fill(); }
    c.fillStyle = "#3b3945"; c.fillRect(20, 96, 22, 3); c.fillRect(86, 96, 22, 3);
  },
  hair: (a) => {
    const col = "#9da0a3";
    a(0.14, 0.55, 1.0, 0.66, 0.72, -0.05, col);
    a(0.14, 0.55, 1.0, -0.66, 0.72, -0.05, col);
    a(1.3, 0.55, 0.22, 0, 0.82, -0.58, col);
    a(1.0, 0.1, 0.9, 0, 1.23, -0.1, "#a9856a");
  },
};

export const TENANT: AvatarSpec = {
  name: "New Tenant", skin: "#e2b794", torso: "#1d2c58", sleeve: "#1d2c58", pants: "#1d2c58", shoe: "#101014", glossShoe: true,
  brow: "#2a1c14",
  torsoDraw: (c, w, h) => {
    wash(c, w, h, "#1d2c58");
    c.fillStyle = "#f4f4f2";
    c.beginPath(); c.moveTo(48, 0); c.lineTo(80, 0); c.lineTo(64, 56); c.closePath(); c.fill();
    c.fillStyle = "#b32334"; // tie
    c.beginPath(); c.moveTo(60, 8); c.lineTo(68, 8); c.lineTo(71, 24); c.lineTo(64, 84); c.lineTo(57, 24); c.closePath(); c.fill();
    c.fillStyle = "#14204a";
    c.beginPath(); c.moveTo(34, 0); c.lineTo(48, 0); c.lineTo(62, 60); c.lineTo(54, 118); c.lineTo(34, 118); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(94, 0); c.lineTo(80, 0); c.lineTo(66, 60); c.lineTo(74, 118); c.lineTo(94, 118); c.closePath(); c.fill();
    c.fillStyle = "#e8e8e4"; c.fillRect(20, 78, 14, 3); // pocket square
  },
  hair: (a) => {
    const col = "#2a1c14";
    a(1.3, 0.28, 1.3, 0, 1.28, 0, col);
    a(1.3, 0.8, 0.24, 0, 0.8, -0.56, col);
    a(0.14, 0.45, 1.1, 0.66, 0.95, 0, col);
    a(0.14, 0.45, 1.1, -0.66, 0.95, 0, col);
    a(0.9, 0.2, 0.3, -0.2, 1.46, 0.35, col);
    a(0.6, 0.18, 0.22, 0.3, 1.14, 0.64, col);
  },
};
