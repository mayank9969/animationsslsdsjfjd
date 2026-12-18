// Classic R6-style block rigs: block torso, one rigid block per limb, classic cylinder head,
// flat decal faces, basic hair and simple clothing textures.
import * as THREE from "three";
import { FaceSet, Expr } from "./faces";

const matCache = new Map<string, THREE.MeshLambertMaterial>();
export function mat(color: string | number, opts: Partial<THREE.MeshLambertMaterialParameters> = {}) {
  const key = String(color) + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial({ color, ...opts }); matCache.set(key, m); }
  return m;
}

export function box(w: number, h: number, d: number, color: string | number, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent?.add(m);
  return m;
}

export type PoseRec = Record<string, number>;
export const POSE_KEYS = [
  "x", "y", "z", "yaw", "sit", "lean", "roll", "hy", "hp", "hr",
  "alx", "alz", "arx", "arz", "llx", "llz", "lrx", "lrz", "gx", "gy", "zip", "swing", "trem",
] as const;

export const BASE_POSE: PoseRec = {
  x: 0, y: 3, z: 0, yaw: 0, sit: 0, lean: 0, roll: 0, hy: 0, hp: 0, hr: 0,
  alx: 0, alz: 0.06, arx: 0, arz: 0.06, llx: 0, llz: 0.02, lrx: 0, lrz: 0.02, gx: 0, gy: 0, zip: 0.4, swing: 1, trem: 0,
};

type Painter = (ctx: CanvasRenderingContext2D, zip: number) => void;

export interface CharSpec {
  name: string;
  skin: string;
  torso: string;
  sleeve: string;
  sleeveLen: number;
  pants: string;
  shoe: string | null;
  sock?: string;
  hair: "short" | "spiky" | "long" | "quiff" | "cap";
  hairColor: string;
  paint: Painter;
  extras?: (c: Character) => void;
  cuff?: string;
}

function poly(ctx: CanvasRenderingContext2D, pts: number[][], fill: string) {
  ctx.fillStyle = fill; ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath(); ctx.fill();
}

// ---------- outfits ----------
const paintLeo: Painter = (g) => {
  g.fillStyle = "#3b6cb4"; g.fillRect(0, 0, 256, 256);
  // white tee under open overshirt
  g.fillStyle = "#f1f1ee"; g.fillRect(92, 0, 72, 256);
  poly(g, [[92, 0], [164, 0], [128, 40]], "#d9a67f"); // neckline skin
  g.fillStyle = "#2c548f"; g.fillRect(84, 0, 10, 256); g.fillRect(162, 0, 10, 256);
  // collar
  poly(g, [[60, 0], [100, 0], [94, 46]], "#2d5590"); poly(g, [[196, 0], [156, 0], [162, 46]], "#2d5590");
  // pockets
  g.strokeStyle = "#2a4f86"; g.lineWidth = 5; g.strokeRect(28, 150, 40, 40); g.strokeRect(188, 150, 40, 40);
  g.fillStyle = "#cfe0ff"; [60, 100, 140, 180, 220].forEach((y) => g.fillRect(124, y, 8, 8));
  // lanyard + keycard
  g.strokeStyle = "#ff7a2f"; g.lineWidth = 6; g.beginPath(); g.moveTo(104, 0); g.lineTo(128, 150); g.lineTo(152, 0); g.stroke();
  g.fillStyle = "#fff"; g.fillRect(112, 150, 32, 44); g.fillStyle = "#2f7de0"; g.fillRect(112, 150, 32, 12);
  g.fillStyle = "#333"; g.fillRect(118, 170, 20, 4); g.fillRect(118, 180, 14, 4);
};

const paintBunty: Painter = (g) => {
  g.fillStyle = "#e3a62b"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#c98f1c"; poly(g, [[70, 0], [186, 0], [128, 52]], "#b57d15");
  g.strokeStyle = "#f6f2e6"; g.lineWidth = 5;
  g.beginPath(); g.moveTo(108, 28); g.lineTo(104, 100); g.moveTo(148, 28); g.lineTo(152, 100); g.stroke();
  g.fillStyle = "#f6f2e6"; g.fillRect(100, 100, 9, 9); g.fillRect(148, 100, 9, 9);
  // kangaroo pocket
  poly(g, [[32, 160], [224, 160], [244, 246], [12, 246]], "#cf9420");
  g.strokeStyle = "#a87413"; g.lineWidth = 5; g.beginPath(); g.moveTo(32, 160); g.lineTo(224, 160); g.moveTo(128, 160); g.lineTo(128, 246); g.stroke();
  // chest print
  g.fillStyle = "#222"; g.font = "bold 28px Arial"; g.textAlign = "center"; g.fillText("UNC", 128, 134);
};

const paintRiya: Painter = (g) => {
  g.fillStyle = "#3f9d5c"; g.fillRect(0, 0, 256, 256);
  poly(g, [[70, 0], [186, 0], [128, 76]], "#e8b690");
  g.fillStyle = "#357f4b"; g.fillRect(0, 226, 256, 30);
  g.strokeStyle = "#2f7a47"; g.lineWidth = 4; g.beginPath(); g.moveTo(70, 0); g.lineTo(128, 76); g.lineTo(186, 0); g.stroke();
  g.fillStyle = "#ffd76a"; g.beginPath(); g.arc(128, 90, 7, 0, 7); g.fill(); // small pendant
};

const paintKabir: Painter = (g, p) => {
  // dark shirt underneath
  g.fillStyle = "#1f2127"; g.fillRect(0, 0, 256, 256);
  const yp = 236 - p * 212; // zipper pull y
  const wTop = (1 - p) * 62;
  // brown leather jacket panels
  g.fillStyle = "#7b4a27"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#8a5730"; g.fillRect(0, 70, 256, 6);
  g.fillStyle = "#68391d"; g.fillRect(0, 232, 256, 24); // hem band
  g.strokeStyle = "#5a2f17"; g.lineWidth = 3; g.setLineDash([8, 6]);
  g.beginPath(); g.moveTo(54, 40); g.lineTo(54, 230); g.moveTo(202, 40); g.lineTo(202, 230); g.stroke(); g.setLineDash([]);
  // zip pockets
  g.strokeStyle = "#b9bec6"; g.lineWidth = 4; g.beginPath(); g.moveTo(34, 176); g.lineTo(78, 200); g.moveTo(222, 176); g.lineTo(178, 200); g.stroke();
  // opening above pull (dark shirt visible)
  poly(g, [[128, yp], [128 - wTop, 0], [128 + wTop, 0]], "#1f2127");
  // zipper tape up to the pull
  g.fillStyle = "#4a2a14"; g.fillRect(124, yp, 8, 240 - yp);
  g.fillStyle = "#c9cdd4"; for (let y = 236; y > yp; y -= 8) { g.fillRect(122, y, 5, 4); g.fillRect(129, y - 4, 5, 4); }
  // pale collar / lapels
  const lw = 12 + wTop;
  poly(g, [[8, 0], [128 - wTop + 4, 0], [128 - wTop + 10, 30], [128 - wTop - 8, 54 + (1 - p) * 20], [20, 40]], "#eadfc4");
  poly(g, [[248, 0], [128 + wTop - 4, 0], [128 + wTop - 10, 30], [128 + wTop + 8, 54 + (1 - p) * 20], [236, 40]], "#eadfc4");
  g.strokeStyle = "#b9a982"; g.lineWidth = 3; g.beginPath(); g.moveTo(20, 40); g.lineTo(128 - wTop - 8, 54 + (1 - p) * 20); g.moveTo(236, 40); g.lineTo(128 + wTop + 8, 54 + (1 - p) * 20); g.stroke();
  void lw;
  // original patch: red roundel with yellow bolt (viewer's right chest)
  g.fillStyle = "#e0412f"; g.beginPath(); g.arc(194, 112, 34, 0, 7); g.fill();
  g.strokeStyle = "#f7e7a8"; g.lineWidth = 5; g.beginPath(); g.arc(194, 112, 34, 0, 7); g.stroke();
  poly(g, [[200, 88], [180, 118], [194, 118], [186, 140], [210, 106], [196, 106]], "#ffd23a");
};

const paintGuard = (badge: string): Painter => (g) => {
  g.fillStyle = "#1b2b52"; g.fillRect(0, 0, 256, 256);
  poly(g, [[86, 0], [170, 0], [128, 54]], "#f1f1ee"); // collar shirt
  poly(g, [[120, 40], [136, 40], [140, 190], [128, 204], [116, 190]], "#0f1830"); // tie
  g.strokeStyle = "#2f4577"; g.lineWidth = 5; g.beginPath(); g.moveTo(86, 0); g.lineTo(128, 54); g.lineTo(170, 0); g.stroke();
  // shield badge (original)
  poly(g, [[176, 96], [220, 96], [220, 134], [198, 158], [176, 134]], "#e6b92e");
  poly(g, [[182, 102], [214, 102], [214, 131], [198, 148], [182, 131]], "#1b2b52");
  g.fillStyle = "#e6b92e"; g.font = "bold 20px Arial"; g.textAlign = "center"; g.fillText("TA", 198, 128);
  // name tag
  g.fillStyle = "#e9e9e9"; g.fillRect(34, 104, 60, 22); g.fillStyle = "#222"; g.font = "bold 14px Arial"; g.fillText(badge, 64, 120);
  g.fillStyle = "#e6b92e"; g.fillRect(0, 236, 256, 6);
};

export const SPECS: Record<string, CharSpec> = {
  leo: {
    name: "Leo", skin: "#f0c8a0", torso: "#3b6cb4", sleeve: "#3b6cb4", sleeveLen: 0.72, pants: "#262a34", shoe: "#f0f0f0",
    hair: "short", hairColor: "#141414", paint: paintLeo,
    extras: (c) => { box(1.06, 0.14, 1.06, "#2a2a2a", -0.5, -1.1, 0, c.armR); },
  },
  bunty: {
    name: "Bunty", skin: "#d79d73", torso: "#e3a62b", sleeve: "#e3a62b", sleeveLen: 0.82, pants: "#3a3d46", shoe: "#f4f1ea",
    hair: "spiky", hairColor: "#b8481c", paint: paintBunty,
    extras: (c) => {
      box(1.7, 0.6, 0.5, "#c98f1c", 0, 1.82, -0.55, c.upper); // hood
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.13, 8, 24), mat("#f2f2f2"));
      ring.rotation.x = Math.PI / 2 - 0.25; ring.position.set(0, 2.0, 0.08); ring.castShadow = true; c.upper.add(ring); // headphones around neck
      box(0.3, 0.45, 0.35, "#f2f2f2", 0.8, 1.75, 0.5, c.upper); box(0.3, 0.45, 0.35, "#f2f2f2", -0.8, 1.75, 0.5, c.upper);
    },
  },
  riya: {
    name: "Riya", skin: "#e8b690", torso: "#3f9d5c", sleeve: "#3f9d5c", sleeveLen: 0.34, pants: "#3c4b72", shoe: "#f0f0f0",
    hair: "long", hairColor: "#1f1410", paint: paintRiya,
    extras: (c) => {
      const s = (x: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat("#ffd24a")); m.position.set(x, 0.3, 0.08); c.head.add(m); };
      s(0.62); s(-0.62);
      box(0.28, 0.12, 0.12, "#ffd24a", 0.42, 0.95, 0.5, c.head);
    },
  },
  kabir: {
    name: "Kabir", skin: "#c98f64", torso: "#7b4a27", sleeve: "#7b4a27", sleeveLen: 0.97, pants: "#2b2e3a", shoe: null, sock: "#f4f4f4",
    hair: "quiff", hairColor: "#33201a", paint: paintKabir, cuff: "#eadfc4",
    extras: (c) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat("#d8dde6")); m.position.set(-0.62, 0.35, 0.05); c.head.add(m);
    },
  },
  guard1: {
    name: "Guard 1", skin: "#e2b48f", torso: "#1b2b52", sleeve: "#1b2b52", sleeveLen: 0.9, pants: "#10182c", shoe: "#161616",
    hair: "cap", hairColor: "#1b2b52", paint: paintGuard("GUARD 1"),
    extras: (c) => { box(0.4, 0.55, 0.22, "#111", 0.62, 1.1, 0.56, c.upper); box(0.05, 0.4, 0.05, "#111", 0.74, 1.55, 0.56, c.upper); },
  },
  guard2: {
    name: "Guard 2", skin: "#b9825a", torso: "#1b2b52", sleeve: "#1b2b52", sleeveLen: 0.9, pants: "#10182c", shoe: "#161616",
    hair: "cap", hairColor: "#1b2b52", paint: paintGuard("GUARD 2"),
  },
};

export class Character {
  root = new THREE.Group();
  upper = new THREE.Group();
  head = new THREE.Group();
  armL = new THREE.Group();
  armR = new THREE.Group();
  legL = new THREE.Group();
  legR = new THREE.Group();
  handL = new THREE.Object3D();
  handR = new THREE.Object3D();
  torsoMesh!: THREE.Mesh;
  faceMesh!: THREE.Mesh;
  faces: FaceSet;
  torsoCanvas: HTMLCanvasElement;
  torsoTex: THREE.CanvasTexture;
  lastZip = -1;
  zipPull?: THREE.Group;
  pullHand?: THREE.Group;
  curFace = "";
  constructor(public spec: CharSpec) {
    this.faces = new FaceSet(spec.hair === "spiky" ? "#3a1c0e" : "#151515");
    const root = this.root;
    root.add(this.upper);
    this.upper.position.set(0, -1, 0);

    // torso
    this.torsoCanvas = document.createElement("canvas");
    this.torsoCanvas.width = 256; this.torsoCanvas.height = 256;
    this.torsoTex = new THREE.CanvasTexture(this.torsoCanvas);
    this.torsoTex.colorSpace = THREE.SRGBColorSpace;
    this.torsoTex.anisotropy = 4;
    const side = mat(spec.torso);
    const front = new THREE.MeshLambertMaterial({ map: this.torsoTex });
    this.torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 1), [side, side, side, side, front, side]);
    this.torsoMesh.position.set(0, 1, 0);
    this.torsoMesh.castShadow = true; this.torsoMesh.receiveShadow = true;
    this.upper.add(this.torsoMesh);
    this.redrawTorso(0.4, true);

    // head: classic cylinder-ish head + curved flat face layer
    this.head.position.set(0, 2, 0);
    this.upper.add(this.head);
    const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 28), mat(spec.skin));
    headMesh.position.y = 0.6; headMesh.castShadow = true;
    this.head.add(headMesh);
    const arc = 2.1;
    const faceGeo = new THREE.CylinderGeometry(0.606, 0.606, 1.2, 24, 1, true, -arc / 2, arc);
    this.faceMesh = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, color: 0xffffff }));
    this.faceMesh.position.y = 0.6;
    this.head.add(this.faceMesh);
    this.setFace("neutral", 0, 0, 0, false);
    this.buildHair();

    // arms (shoulder pivot at the block edge like R6)
    const mkArm = (g: THREE.Group, side: number) => {
      g.position.set(side * 1, 1.5, 0);
      this.upper.add(g);
      const sl = spec.sleeveLen;
      box(1.02, 2 * sl, 1.02, spec.sleeve, side * 0.5, 0.5 - sl, 0, g);
      box(1.0, 2 * (1 - sl), 1.0, spec.skin, side * 0.5, -0.5 - sl, 0, g);
      if (spec.cuff) box(1.06, 0.12, 1.06, spec.cuff, side * 0.5, 0.5 - 2 * sl + 0.06, 0, g);
    };
    mkArm(this.armL, 1); mkArm(this.armR, -1);
    this.handL.position.set(0.5, -1.15, 0.0); this.armL.add(this.handL);
    this.handR.position.set(-0.5, -1.15, 0.0); this.armR.add(this.handR);

    // legs
    const mkLeg = (g: THREE.Group, side: number) => {
      g.position.set(side * 0.5, -1, 0);
      root.add(g);
      box(1.0, 1.55, 1.0, spec.pants, 0, -0.775, 0, g);
      if (spec.shoe) {
        box(1.02, 0.4, 1.08, spec.shoe, 0, -1.75, 0.04, g);
        box(1.05, 0.05, 1.12, "#222", 0, -1.975, 0.04, g);
      } else box(1.02, 0.45, 1.02, spec.sock ?? spec.skin, 0, -1.775, 0, g);
    };
    mkLeg(this.legL, 1); mkLeg(this.legR, -1);
    spec.extras?.(this);
    if (spec.name === "Kabir") {
      const pull = new THREE.Group();
      box(0.16, 0.26, 0.05, "#d6dae2", 0, 0, 0, pull);
      box(0.08, 0.2, 0.04, "#aeb4c0", 0, -0.2, 0.01, pull);
      pull.position.set(0, 1, 0.54);
      this.upper.add(pull);
      this.zipPull = pull;
      const ph = new THREE.Group();
      box(0.34, 0.3, 0.3, spec.skin, 0.0, 0, 0, ph); box(0.1, 0.36, 0.14, spec.skin, -0.2, -0.02, -0.02, ph); box(0.3, 0.16, 0.12, spec.skin, 0.02, 0.2, -0.04, ph);
      ph.visible = false; this.upper.add(ph); this.pullHand = ph;
    }
  }

  redrawTorso(zip: number, force = false) {
    if (!force && Math.abs(zip - this.lastZip) < 0.004) return;
    this.lastZip = zip;
    const ctx = this.torsoCanvas.getContext("2d")!;
    ctx.save(); ctx.clearRect(0, 0, 256, 256);
    this.spec.paint(ctx, zip);
    ctx.restore();
    this.torsoTex.needsUpdate = true;
    if (this.zipPull) {
      const yp = 236 - zip * 212;
      this.zipPull.position.y = 2 - yp / 128 + 0.03;
      if (this.pullHand) this.pullHand.position.set(0.1, this.zipPull.position.y - 0.12, 0.7);
    }
  }

  setFace(expr: Expr, gx: number, gy: number, mouth: number, blink: boolean) {
    const tex = this.faces.get(expr, gx, gy, mouth, blink);
    const m = this.faceMesh.material as THREE.MeshBasicMaterial;
    if (m.map !== tex) { m.map = tex; m.needsUpdate = true; }
  }

  buildHair() {
    const s = this.spec, h = this.head, col = s.hairColor;
    const hm = new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide });
    const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(g, hm); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; h.add(m); return m;
    };
    const cap = (r = 0.625, hh = 0.3) => add(new THREE.CylinderGeometry(r, r, hh, 26), 0, 1.2 - hh / 2 + 0.06, 0);
    const back = (hh = 0.75, y = 0.62) => add(new THREE.CylinderGeometry(0.645, 0.645, hh, 26, 1, true, Math.PI - 1.75, 3.5), 0, y, 0);
    switch (s.hair) {
      case "short":
        cap(); back(0.7, 0.8);
        add(new THREE.BoxGeometry(1.0, 0.13, 0.08), 0, 1.07, 0.56);
        break;
      case "spiky":
        cap(0.625, 0.26); back(0.6, 0.9);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const sp = add(new THREE.ConeGeometry(0.17, 0.62, 5), Math.sin(a) * 0.38, 1.52, Math.cos(a) * 0.34, Math.cos(a) * 0.5, -Math.sin(a) * 0.5);
          sp.castShadow = true;
        }
        add(new THREE.ConeGeometry(0.2, 0.7, 5), 0, 1.65, 0.05);
        break;
      case "long":
        cap(0.63, 0.34); back(1.2, 0.5);
        add(new THREE.BoxGeometry(1.42, 2.4, 0.4), 0, -0.1, -0.56);
        add(new THREE.BoxGeometry(0.22, 1.5, 0.7), 0.68, 0.0, -0.1);
        add(new THREE.BoxGeometry(0.22, 1.5, 0.7), -0.68, 0.0, -0.1);
        add(new THREE.BoxGeometry(0.8, 0.14, 0.08), -0.2, 1.05, 0.57, 0, 0.18);
        break;
      case "quiff":
        cap(0.625, 0.3); back(0.7, 0.85);
        add(new THREE.BoxGeometry(0.95, 0.34, 0.7), 0, 1.38, 0.25, -0.25, 0);
        add(new THREE.BoxGeometry(1.0, 0.12, 0.08), 0, 1.07, 0.56);
        break;
      case "cap": {
        const hm2 = new THREE.MeshLambertMaterial({ color: "#1b2b52" });
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.36, 26), hm2); c.position.set(0, 1.18, 0); c.castShadow = true; h.add(c);
        const brim = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.07, 0.6), mat("#10182c")); brim.position.set(0, 1.02, 0.72); brim.rotation.x = 0.12; h.add(brim);
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.05), mat("#e6b92e")); b.position.set(0, 1.18, 0.7); h.add(b);
        add(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 20, 1, true, Math.PI - 1.7, 3.4), 0, 0.85, 0);
        break;
      }
    }
  }

  apply(p: PoseRec) {
    const r = this.root;
    r.position.set(p.x, p.y, p.z);
    r.rotation.y = p.yaw;
    this.upper.rotation.set(p.lean, 0, p.roll);
    this.head.rotation.set(p.hp, p.hy, p.hr);
    this.armL.rotation.set(p.alx, 0, p.alz);
    this.armR.rotation.set(p.arx, 0, -p.arz);
    const sitAng = -Math.PI / 2 * p.sit;
    this.legL.rotation.set(p.llx + sitAng, 0, p.llz);
    this.legR.rotation.set(p.lrx + sitAng, 0, -p.lrz);
    this.redrawTorso(p.zip);
  }
}
