import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Pose, STRIDE, clamp, lerp, hash } from './anim';

type V3 = THREE.Vector3;
const V = THREE.Vector3;

/* ------------------------------------------------------------------ helpers */
export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export const mat = (color: number, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0, ...o });

const geoCache = new Map<string, THREE.BufferGeometry>();
export function boxGeo(w: number, h: number, d: number, r = 0.02) {
  const key = [w, h, d, r].map((n) => n.toFixed(3)).join('_');
  let g = geoCache.get(key);
  if (!g) {
    g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)) : new THREE.BoxGeometry(w, h, d);
    geoCache.set(key, g);
  }
  return g;
}
export function box(
  w: number, h: number, d: number,
  m: THREE.Material | THREE.Material[],
  parent?: THREE.Object3D,
  x = 0, y = 0, z = 0, r = 0.02, shadow = true
) {
  const mesh = new THREE.Mesh(boxGeo(w, h, d, r), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent?.add(mesh);
  return mesh;
}

/* ------------------------------------------------------------------ dimensions */
export const DIM = { TW: 0.56, TH: 0.62, TD: 0.3, HEAD: 0.46, L1: 0.3, L2: 0.3, FOOT: 0.09, HIP: 0.69 };

/* ------------------------------------------------------------------ outfits */
export interface AvatarCfg {
  name: string;
  skin: number;
  torso: number;
  sleeve: number;
  shortSleeve?: boolean;
  pants: number;
  shoe: number;
  hair: number;
  hairKind: 'leo' | 'bunty' | 'uncle' | 'tte' | 'police' | 'attendant' | 'man';
  outfit: 'leo' | 'uncle' | 'bunty' | 'tte' | 'police' | 'attendant' | 'man';
  feet: 'shoe' | 'sock' | 'bare';
  bulk?: [number, number];
  seed: number;
}

export const CFG: Record<string, AvatarCfg> = {
  leo: { name: 'Leo', skin: 0xdcae86, torso: 0x2f6fe4, sleeve: 0x2f6fe4, pants: 0x2b3042, shoe: 0xf2f2ee, hair: 0x4a2e1c, hairKind: 'leo', outfit: 'leo', feet: 'shoe', seed: 1 },
  uncle: { name: 'Uncle', skin: 0xc48c62, torso: 0xcdb98b, sleeve: 0xcdb98b, shortSleeve: true, pants: 0xbfaa7c, shoe: 0, hair: 0x15151a, hairKind: 'uncle', outfit: 'uncle', feet: 'sock', bulk: [1.14, 1.35], seed: 2 },
  bunty: { name: 'Bunty', skin: 0xa8734a, torso: 0x1d1d24, sleeve: 0x1d1d24, pants: 0x2c3a2f, shoe: 0x111114, hair: 0x0e0e12, hairKind: 'bunty', outfit: 'bunty', feet: 'shoe', seed: 3 },
  tte: { name: 'TTE', skin: 0xb98258, torso: 0x17181d, sleeve: 0x17181d, pants: 0x17181d, shoe: 0x0d0d0d, hair: 0x1b1b1b, hairKind: 'tte', outfit: 'tte', feet: 'shoe', bulk: [1.05, 1.1], seed: 4 },
  police: { name: 'Police', skin: 0xb07a52, torso: 0xb59a64, sleeve: 0xb59a64, pants: 0xa88f5c, shoe: 0x1a120c, hair: 0x1b1b1b, hairKind: 'police', outfit: 'police', feet: 'shoe', seed: 5 },
  police2: { name: 'Police2', skin: 0x9d6a44, torso: 0xb59a64, sleeve: 0xb59a64, pants: 0xa88f5c, shoe: 0x1a120c, hair: 0x1b1b1b, hairKind: 'police', outfit: 'police', feet: 'shoe', bulk: [1.08, 1.1], seed: 6 },
  man: { name: 'Man', skin: 0xc79468, torso: 0x9a7a4e, sleeve: 0x9a7a4e, pants: 0x3a4a63, shoe: 0, hair: 0x241810, hairKind: 'man', outfit: 'man', feet: 'bare', bulk: [1.12, 1.3], seed: 7 },
  attendant: { name: 'Attendant', skin: 0xd8a47c, torso: 0x1c2a4d, sleeve: 0x1c2a4d, pants: 0x1c2a4d, shoe: 0x0d0d12, hair: 0x3a2417, hairKind: 'attendant', outfit: 'attendant', feet: 'shoe', seed: 8 },
};

function paintTorso(c: CanvasRenderingContext2D, w: number, h: number, cfg: AvatarCfg) {
  c.clearRect(0, 0, w, h);
  const line = (x1: number, y1: number, x2: number, y2: number, col_: string, lw = 3) => {
    c.strokeStyle = col_;
    c.lineWidth = lw;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  };
  const rect = (x: number, y: number, ww: number, hh: number, f: string, s?: string) => {
    c.fillStyle = f;
    c.fillRect(x, y, ww, hh);
    if (s) {
      c.strokeStyle = s;
      c.lineWidth = 2;
      c.strokeRect(x, y, ww, hh);
    }
  };
  switch (cfg.outfit) {
    case 'leo': {
      // open blue jacket over a white tee, zip pulls, mango patch
      rect(w * 0.36, 0, w * 0.28, h, '#f3f3ef');
      c.fillStyle = '#f3f3ef';
      c.beginPath();
      c.moveTo(w * 0.36, 0);
      c.lineTo(w * 0.5, h * 0.12);
      c.lineTo(w * 0.64, 0);
      c.fill();
      line(w * 0.36, 0, w * 0.36, h, '#1b4aa8', 4);
      line(w * 0.64, 0, w * 0.64, h, '#1b4aa8', 4);
      // collar
      c.fillStyle = '#1f55bd';
      c.beginPath();
      c.moveTo(w * 0.2, 0); c.lineTo(w * 0.36, 0); c.lineTo(w * 0.36, h * 0.2); c.closePath(); c.fill();
      c.beginPath();
      c.moveTo(w * 0.8, 0); c.lineTo(w * 0.64, 0); c.lineTo(w * 0.64, h * 0.2); c.closePath(); c.fill();
      // pockets
      line(w * 0.12, h * 0.68, w * 0.28, h * 0.68, '#1b4aa8', 3);
      line(w * 0.72, h * 0.68, w * 0.88, h * 0.68, '#1b4aa8', 3);
      // mango patch
      c.fillStyle = '#ffb21a';
      c.beginPath(); c.ellipse(w * 0.2, h * 0.3, 8, 10, -0.5, 0, 7); c.fill();
      c.fillStyle = '#3fae49';
      c.beginPath(); c.ellipse(w * 0.2 + 3, h * 0.3 - 11, 5, 2.6, -0.6, 0, 7); c.fill();
      // hem
      rect(0, h * 0.94, w, h * 0.06, '#1b4aa8');
      break;
    }
    case 'uncle': {
      c.fillStyle = '#e0cfa3'; // collar
      c.beginPath(); c.moveTo(w * 0.28, 0); c.lineTo(w * 0.5, h * 0.17); c.lineTo(w * 0.72, 0); c.lineTo(w * 0.62, 0); c.lineTo(w * 0.5, h * 0.1); c.lineTo(w * 0.38, 0); c.fill();
      line(w * 0.5, h * 0.12, w * 0.5, h * 0.86, '#9c8a5c', 3);
      for (let i = 0; i < 5; i++) { c.fillStyle = '#6a5a3a'; c.beginPath(); c.arc(w * 0.5, h * (0.2 + i * 0.14), 3.4, 0, 7); c.fill(); }
      // chest pockets with flaps
      for (const px of [0.1, 0.62]) {
        rect(w * px, h * 0.24, w * 0.28, h * 0.2, '#c3ae7d', '#8d7a4c');
        rect(w * px, h * 0.24, w * 0.28, h * 0.06, '#b7a272', '#8d7a4c');
        c.fillStyle = '#6a5a3a'; c.beginPath(); c.arc(w * (px + 0.14), h * 0.33, 2.8, 0, 7); c.fill();
      }
      // lower pockets
      for (const px of [0.08, 0.64]) rect(w * px, h * 0.6, w * 0.28, h * 0.17, '#c3ae7d', '#8d7a4c');
      // belt
      rect(0, h * 0.86, w, h * 0.09, '#4a3220');
      rect(w * 0.43, h * 0.855, w * 0.14, h * 0.1, '#d9b24a', '#8a6a1c');
      break;
    }
    case 'bunty': {
      line(w * 0.5, 0, w * 0.5, h, '#9aa0aa', 3);
      c.fillStyle = '#e8e8e8'; // tee at neck
      c.beginPath(); c.moveTo(w * 0.34, 0); c.lineTo(w * 0.5, h * 0.1); c.lineTo(w * 0.66, 0); c.fill();
      rect(w * 0.14, 0, w * 0.72, h * 0.07, '#7a1f2e'); // ribbed collar
      rect(0, h * 0.9, w, h * 0.1, '#7a1f2e'); // maroon hem
      rect(w * 0.1, h * 0.4, w * 0.8, h * 0.05, '#7a1f2e'); // chest stripe
      line(w * 0.1, h * 0.65, w * 0.28, h * 0.65, '#333', 3);
      line(w * 0.72, h * 0.65, w * 0.9, h * 0.65, '#333', 3);
      c.fillStyle = '#ffffff'; c.font = 'bold 14px sans-serif'; c.fillText('B', w * 0.68, h * 0.34);
      break;
    }
    case 'tte': {
      c.fillStyle = '#f4f4f2'; // white shirt
      c.beginPath(); c.moveTo(w * 0.3, 0); c.lineTo(w * 0.7, 0); c.lineTo(w * 0.62, h * 0.9); c.lineTo(w * 0.38, h * 0.9); c.fill();
      c.fillStyle = '#0d0d10'; // tie
      c.beginPath(); c.moveTo(w * 0.47, h * 0.03); c.lineTo(w * 0.53, h * 0.03); c.lineTo(w * 0.56, h * 0.5); c.lineTo(w * 0.5, h * 0.58); c.lineTo(w * 0.44, h * 0.5); c.fill();
      for (let i = 0; i < 3; i++) { c.fillStyle = '#d6b34a'; c.beginPath(); c.arc(w * 0.34, h * (0.3 + i * 0.17), 3.2, 0, 7); c.fill(); c.beginPath(); c.arc(w * 0.66, h * (0.3 + i * 0.17), 3.2, 0, 7); c.fill(); }
      // ID badge on lanyard
      line(w * 0.4, 0, w * 0.46, h * 0.42, '#1f6fd0', 3);
      line(w * 0.6, 0, w * 0.54, h * 0.42, '#1f6fd0', 3);
      rect(w * 0.42, h * 0.42, w * 0.16, h * 0.2, '#ffffff', '#555');
      rect(w * 0.42, h * 0.42, w * 0.16, h * 0.05, '#c0272d');
      rect(w * 0.45, h * 0.5, w * 0.06, h * 0.07, '#999');
      // brass nameplate
      rect(w * 0.7, h * 0.22, w * 0.2, h * 0.07, '#e2c04f', '#8a6a1c');
      c.fillStyle = '#222'; c.font = 'bold 8px sans-serif'; c.fillText('TTE', w * 0.74, h * 0.275);
      break;
    }
    case 'police': {
      rect(w * 0.1, h * 0.22, w * 0.28, h * 0.2, '#a58a55', '#7b663c');
      rect(w * 0.62, h * 0.22, w * 0.28, h * 0.2, '#a58a55', '#7b663c');
      line(w * 0.5, 0, w * 0.5, h * 0.88, '#8d7647', 3);
      for (let i = 0; i < 4; i++) { c.fillStyle = '#d6b34a'; c.beginPath(); c.arc(w * 0.5, h * (0.14 + i * 0.18), 3.2, 0, 7); c.fill(); }
      rect(w * 0.62, h * 0.12, w * 0.2, h * 0.05, '#f3f3f3');
      rect(0, h * 0.86, w, h * 0.09, '#141414');
      rect(w * 0.44, h * 0.855, w * 0.12, h * 0.1, '#c9a63a');
      break;
    }
    case 'attendant': {
      c.fillStyle = '#f4f4f2'; c.beginPath(); c.moveTo(w * 0.32, 0); c.lineTo(w * 0.68, 0); c.lineTo(w * 0.5, h * 0.22); c.fill();
      c.fillStyle = '#d13a3a'; c.beginPath(); c.moveTo(w * 0.38, 0); c.lineTo(w * 0.62, 0); c.lineTo(w * 0.5, h * 0.3); c.fill();
      c.fillStyle = '#d6b34a'; c.beginPath(); c.moveTo(w * 0.68, h * 0.3); c.lineTo(w * 0.84, h * 0.34); c.lineTo(w * 0.68, h * 0.37); c.fill();
      rect(0, h * 0.9, w, h * 0.04, '#d6b34a');
      line(w * 0.5, h * 0.3, w * 0.5, h * 0.9, '#121c36', 2);
      break;
    }
    case 'man': {
      line(w * 0.5, 0, w * 0.5, h, '#6b5333', 3);
      c.fillStyle = '#7e6240'; c.beginPath(); c.moveTo(w * 0.2, 0); c.lineTo(w * 0.5, h * 0.14); c.lineTo(w * 0.8, 0); c.lineTo(w * 0.7, 0); c.lineTo(w * 0.5, h * 0.08); c.lineTo(w * 0.3, 0); c.fill();
      rect(w * 0.08, h * 0.62, w * 0.3, h * 0.16, '#8b6d46', '#6b5333');
      rect(w * 0.62, h * 0.62, w * 0.3, h * 0.16, '#8b6d46', '#6b5333');
      rect(0, h * 0.92, w, h * 0.08, '#6b5333');
      break;
    }
  }
}

function paintSock(c: CanvasRenderingContext2D, w: number, h: number, dirty: number) {
  c.fillStyle = '#efe6c2';
  c.fillRect(0, 0, w, h);
  const n = 7;
  for (let i = 0; i < n; i++) {
    c.fillStyle = '#e6b61e';
    c.fillRect(0, (i * 2 + 0.2) * (h / (n * 2)), w, h / (n * 2) * 1.0);
  }
  // grime
  for (let i = 0; i < 26; i++) {
    const x = hash(i + dirty) * w, y = hash(i * 3.1 + dirty) * h;
    const g = c.createRadialGradient(x, y, 0, x, y, 8 + hash(i * 7) * 20 * (dirty + 0.4));
    g.addColorStop(0, `rgba(86,62,30,${0.34 + 0.2 * dirty})`);
    g.addColorStop(1, 'rgba(86,62,30,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  const g2 = c.createLinearGradient(0, h * 0.7, 0, h);
  g2.addColorStop(0, 'rgba(60,44,24,0)');
  g2.addColorStop(1, `rgba(60,44,24,${0.35 + 0.3 * dirty})`);
  c.fillStyle = g2;
  c.fillRect(0, 0, w, h);
}

/* ------------------------------------------------------------------ face canvas */
function paintMouth(c: CanvasRenderingContext2D, smile: number, open: number) {
  c.clearRect(0, 0, 128, 64);
  c.strokeStyle = '#3a1d16';
  c.fillStyle = '#3a1d16';
  c.lineWidth = 8;
  c.lineCap = 'round';
  if (open > 0.1) {
    const hh = 6 + open * 22;
    c.beginPath();
    c.ellipse(64, 24 + hh * 0.4, 30 - (1 - open) * 4, hh, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c4574f';
    c.beginPath();
    c.ellipse(64, 24 + hh * 0.9, 16, hh * 0.45, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.fillRect(44, 24 + hh * 0.4 - hh, 40, 5);
  } else {
    c.beginPath();
    c.moveTo(34, 26);
    c.quadraticCurveTo(64, 26 + smile * 34, 94, 26);
    c.stroke();
  }
}

/* ------------------------------------------------------------------ Avatar */
interface Limb {
  sh: THREE.Group;
  el: THREE.Group;
  end: THREE.Group;
}

export class Avatar {
  root = new THREE.Group();
  body = new THREE.Group();
  spine = new THREE.Group();
  head = new THREE.Group();
  arm!: { L: Limb; R: Limb };
  leg!: { L: Limb; R: Limb };
  grip!: { L: THREE.Object3D; R: THREE.Object3D };
  anchors: Record<string, THREE.Object3D> = {};
  blob: THREE.Mesh;
  holes: THREE.Object3D[] = [];
  sandals = new THREE.Group();
  /** called after FK + matrices, before IK: scripts set tHand/tFoot here (so they can use spine/body space) */
  beforeIK: (() => void) | null = null;
  tHand: { L: V3 | null; R: V3 | null } = { L: null, R: null };
  tFoot: { L: V3 | null; R: V3 | null } = { L: null, R: null };
  qFoot: { L: THREE.Quaternion | null; R: THREE.Quaternion | null } = { L: null, R: null };
  private face: any = {};
  private mouthKey = '';
  private mouthCtx!: CanvasRenderingContext2D;
  private mouthTex!: THREE.CanvasTexture;
  private sx = 0.4;

  constructor(public cfg: AvatarCfg) {
    const { TW, TH, TD, HEAD } = DIM;
    const [bx, bz] = cfg.bulk ?? [1, 1];
    const skin = mat(cfg.skin);
    const shirt = mat(cfg.torso);
    const sleeve = mat(cfg.sleeve);
    const pants = mat(cfg.pants);
    const shoeM = mat(cfg.shoe || 0x222222, { roughness: 0.6 });
    this.root.add(this.body);
    this.body.add(this.spine);

    // ---------- torso
    box(TW * bx, TH, TD * bz, shirt, this.spine, 0, TH / 2, 0, 0.035);
    const decalTex = canvasTex(128, 140, (c, w, h) => paintTorso(c, w, h, cfg));
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(TW * bx * 0.985, TH * 0.985),
      new THREE.MeshStandardMaterial({ map: decalTex, transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    decal.position.set(0, TH / 2, (TD * bz) / 2 + 0.003);
    this.spine.add(decal);
    // pelvis (pants colour) so the waist reads
    box(TW * bx * 0.98, 0.07, TD * bz * 0.98, pants, this.spine, 0, 0.0, 0, 0.02);

    // ---------- anchors
    this.sx = (TW * bx) / 2 + 0.115;
    const mk = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const o = new THREE.Object3D();
      o.position.set(x, y, z);
      parent.add(o);
      this.anchors[name] = o;
    };
    mk('chest', this.spine, 0, 0.45, (TD * bz) / 2 + 0.03);
    mk('shoulderL', this.spine, this.sx - 0.02, TH + 0.02, 0);
    mk('shoulderR', this.spine, -(this.sx - 0.02), TH + 0.02, 0);
    mk('belly', this.spine, 0, 0.3, (TD * bz) / 2 + 0.02);
    mk('lap', this.body, 0, 0.12, 0.3);

    // ---------- head
    this.spine.add(this.head);
    this.head.position.set(0, TH + 0.01, 0);
    box(0.1, 0.06, 0.1, skin, this.head, 0, 0.0, 0, 0.01);
    const headMesh = box(HEAD, HEAD, HEAD, skin, this.head, 0, 0.25, 0, 0.07);
    headMesh.name = 'head';
    this.buildFace(cfg);
    this.buildHair(cfg);
    mk('headTop', this.head, 0, 0.55, 0);

    // ---------- arms
    const mkArm = (side: 'L' | 'R'): Limb => {
      const s = side === 'L' ? 1 : -1;
      const sh = new THREE.Group();
      sh.position.set(s * this.sx, TH - 0.07, 0);
      this.spine.add(sh);
      box(0.22, 0.3, 0.22, sleeve, sh, 0, -0.14, 0, 0.03);
      const el = new THREE.Group();
      el.position.set(0, -0.3, 0);
      sh.add(el);
      box(0.2, 0.2, 0.2, cfg.shortSleeve ? skin : sleeve, el, 0, -0.1, 0, 0.03);
      box(0.185, 0.12, 0.185, skin, el, 0, -0.24, 0, 0.035);
      const end = new THREE.Group();
      end.position.set(0, -0.3, 0);
      el.add(end);
      const grip = new THREE.Object3D();
      grip.position.set(0, -0.25, 0.0);
      el.add(grip);
      (this.grip ||= {} as any)[side] = grip;
      return { sh, el, end };
    };
    this.arm = { L: mkArm('L'), R: mkArm('R') };

    // ---------- legs
    const socks = cfg.feet === 'sock';
    const bare = cfg.feet === 'bare';
    const sockTex = canvasTex(64, 64, (c, w, h) => paintSock(c, w, h, 0.4));
    const sockDirty = canvasTex(64, 64, (c, w, h) => paintSock(c, w, h, 1));
    const sockMat = new THREE.MeshStandardMaterial({ map: sockTex, roughness: 1 });
    const sockSole = new THREE.MeshStandardMaterial({ map: sockDirty, roughness: 1 });
    const footSkin = mat(cfg.skin);
    const dirtySole = mat(0x6d4e32, { roughness: 1 });
    const mkLeg = (side: 'L' | 'R'): Limb => {
      const s = side === 'L' ? 1 : -1;
      const hp = new THREE.Group();
      hp.position.set(s * 0.145, 0, 0);
      this.body.add(hp);
      box(0.26, 0.3, 0.26, pants, hp, 0, -0.15, 0, 0.03);
      const kn = new THREE.Group();
      kn.position.set(0, -0.3, 0);
      hp.add(kn);
      const sockLen = socks || bare ? 0.11 : 0;
      box(0.245, 0.3 - sockLen, 0.245, pants, kn, 0, -(0.3 - sockLen) / 2, 0, 0.03);
      const ank = new THREE.Group();
      ank.position.set(0, -0.3, 0);
      kn.add(ank);
      if (socks) {
        box(0.235, sockLen + 0.01, 0.235, sockMat, kn, 0, -0.3 + sockLen / 2, 0, 0.0);
        const f = box(0.27, 0.1, 0.42, [sockMat, sockMat, sockMat, sockSole, sockMat, sockMat], ank, 0, -0.045, 0.08, 0.0);
        f.scale.setScalar(1.05);
        // heel holes (revealed in the final shot)
        const holeTex = canvasTex(64, 64, (c) => {
          c.fillStyle = '#4b3420';
          c.beginPath(); c.ellipse(32, 32, 28, 25, 0, 0, 7); c.fill();
          c.fillStyle = '#d3a077';
          c.beginPath(); c.ellipse(32, 32, 21, 18, 0, 0, 7); c.fill();
        });
        const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.13), new THREE.MeshStandardMaterial({ map: holeTex, transparent: true, roughness: 1 }));
        hole.rotation.y = Math.PI;
        hole.position.set(0, -0.05, -0.145);
        hole.visible = false;
        ank.add(hole);
        this.holes.push(hole);
        // sandals (only shown in the platform flashback)
        const sand = new THREE.Group();
        box(0.3, 0.03, 0.46, mat(0x5a3a22), sand, 0, -0.105, 0.08, 0.01);
        box(0.26, 0.03, 0.08, mat(0x7a4d2b), sand, 0, -0.07, 0.12, 0.01);
        sand.visible = false;
        ank.add(sand);
        this.sandals.add(sand);
      } else if (bare) {
        box(0.235, sockLen + 0.01, 0.235, footSkin, kn, 0, -0.3 + sockLen / 2, 0, 0.0);
        box(0.265, 0.1, 0.34, [footSkin, footSkin, footSkin, dirtySole, footSkin, footSkin], ank, 0, -0.045, 0.05, 0.02);
        for (let i = 0; i < 5; i++) box(0.045, 0.05, 0.07, footSkin, ank, (i - 2) * 0.05, -0.07, 0.24 - i * 0.003 + (i === 0 ? 0 : 0.0), 0.01);
        box(0.27, 0.01, 0.2, dirtySole, ank, 0, -0.092, 0.0, 0);
      } else {
        box(0.265, 0.1, 0.4, shoeM, ank, 0, -0.045, 0.07, 0.04);
        box(0.27, 0.025, 0.41, mat(0xe9e9e4), ank, 0, -0.082, 0.07, 0.01);
      }
      return { sh: hp, el: kn, end: ank };
    };
    this.leg = { L: mkLeg('L'), R: mkLeg('R') };

    // ---------- blob shadow (soft contact shadow under standing avatars)
    const blobTex = canvasTex(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
      g.addColorStop(0, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.75), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.006;
    this.blob.renderOrder = 1;
  }

  /* ---- face */
  private buildFace(cfg: AvatarCfg) {
    const f = this.face;
    const z = DIM.HEAD / 2 + 0.002;
    const white = new THREE.MeshStandardMaterial({ color: 0xf7f6ef, roughness: 0.6, emissive: 0x888880, emissiveIntensity: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 0.5, emissive: 0x111111, emissiveIntensity: 0.3 });
    const browM = mat(cfg.hairKind === 'uncle' ? 0x2a2a2e : cfg.hair, { roughness: 0.9 });
    f.eye = {};
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? 1 : -1;
      const g = new THREE.Group();
      g.position.set(s * 0.105, 0.275, z);
      this.head.add(g);
      const sclera = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.125), white);
      g.add(sclera);
      const pupil = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.074), dark);
      pupil.position.z = 0.001;
      g.add(pupil);
      const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.014), white);
      glint.position.set(0.012, 0.016, 0.002);
      pupil.add(glint);
      const lidGeo = new THREE.PlaneGeometry(0.112, 0.138);
      lidGeo.translate(0, -0.069, 0);
      const lid = new THREE.Mesh(lidGeo, mat(cfg.skin, { roughness: 0.9 }));
      lid.position.set(0, 0.069, 0.004);
      g.add(lid);
      const lash = new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.014), dark);
      lash.position.set(0, -0.138, 0.001);
      lid.add(lash);
      const brow = box(0.125, 0.028, 0.014, browM, this.head, s * 0.105, 0.365, z + 0.004, 0.005, false);
      f.eye[side] = { g, pupil, lid, lash, brow };
    }
    const mc = document.createElement('canvas');
    mc.width = 128;
    mc.height = 64;
    this.mouthCtx = mc.getContext('2d')!;
    this.mouthTex = new THREE.CanvasTexture(mc);
    this.mouthTex.colorSpace = THREE.SRGBColorSpace;
    const mouth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.19, 0.095),
      new THREE.MeshStandardMaterial({ map: this.mouthTex, transparent: true, roughness: 0.8 })
    );
    mouth.position.set(0, 0.105, z + 0.001);
    this.head.add(mouth);
    paintMouth(this.mouthCtx, 0.25, 0);
    this.mouthTex.needsUpdate = true;
  }

  private buildHair(cfg: AvatarCfg) {
    const h = this.head;
    const hm = mat(cfg.hair, { roughness: 0.95 });
    const grey = mat(0x9a9aa0, { roughness: 0.95 });
    const hb = (w: number, hh: number, d: number, x: number, y: number, z: number, m = hm, rz = 0) => {
      const b = box(w, hh, d, m, h, x, y, z, 0.025);
      b.rotation.z = rz;
      return b;
    };
    const H = DIM.HEAD;
    switch (cfg.hairKind) {
      case 'leo':
        hb(H + 0.04, 0.1, H + 0.04, 0, 0.5, -0.005);
        hb(H + 0.04, 0.34, 0.09, 0, 0.3, -H / 2 - 0.0);
        hb(0.05, 0.22, 0.3, H / 2 + 0.01, 0.37, -0.06);
        hb(0.05, 0.22, 0.3, -H / 2 - 0.01, 0.37, -0.06);
        hb(0.3, 0.09, 0.07, -0.05, 0.455, H / 2 + 0.012, hm, 0.12);
        hb(0.1, 0.12, 0.06, 0.15, 0.43, H / 2 + 0.01);
        break;
      case 'bunty':
        hb(H + 0.03, 0.075, H + 0.03, 0, 0.49, -0.005);
        hb(H + 0.03, 0.3, 0.07, 0, 0.32, -H / 2);
        hb(0.04, 0.2, 0.28, H / 2 + 0.008, 0.36, -0.08);
        hb(0.04, 0.2, 0.28, -H / 2 - 0.008, 0.36, -0.08);
        hb(0.26, 0.1, 0.22, 0.02, 0.55, 0.1, hm, -0.15);
        break;
      case 'uncle':
        hb(H - 0.02, 0.07, H * 0.62, 0, 0.5, -0.09);
        hb(H + 0.03, 0.3, 0.07, 0, 0.33, -H / 2, hm);
        hb(0.05, 0.2, 0.34, H / 2 + 0.012, 0.36, -0.04, grey);
        hb(0.05, 0.2, 0.34, -H / 2 - 0.012, 0.36, -0.04, grey);
        hb(0.2, 0.04, 0.035, 0, 0.165, H / 2 + 0.014, mat(0x16161a)); // moustache
        break;
      case 'man':
        hb(H + 0.03, 0.09, H + 0.03, 0, 0.5, -0.005);
        hb(H + 0.03, 0.3, 0.07, 0, 0.33, -H / 2);
        hb(0.04, 0.2, 0.3, H / 2 + 0.008, 0.36, -0.06);
        hb(0.04, 0.2, 0.3, -H / 2 - 0.008, 0.36, -0.06);
        hb(0.26, 0.07, 0.03, 0, 0.06, H / 2 + 0.01, mat(0x2b1e14)); // stubble chin strip
        hb(0.17, 0.035, 0.03, 0, 0.158, H / 2 + 0.013, mat(0x2b1e14));
        break;
      case 'tte': {
        const cap = mat(0x14161c);
        hb(H + 0.07, 0.12, H + 0.07, 0, 0.53, 0, cap);
        hb(H + 0.075, 0.035, H + 0.075, 0, 0.485, 0, mat(0xd6b34a));
        const visor = hb(0.38, 0.025, 0.2, 0, 0.485, H / 2 + 0.1, cap);
        visor.rotation.x = 0.12;
        hb(0.04, 0.12, 0.3, H / 2 + 0.01, 0.34, -0.03, grey);
        hb(0.04, 0.12, 0.3, -H / 2 - 0.01, 0.34, -0.03, grey);
        break;
      }
      case 'police': {
        const cap = mat(0x8d7647);
        hb(H + 0.07, 0.12, H + 0.07, 0, 0.53, 0, cap);
        hb(H + 0.075, 0.03, H + 0.075, 0, 0.482, 0, mat(0xb52a2a));
        const visor = hb(0.38, 0.025, 0.18, 0, 0.485, H / 2 + 0.09, mat(0x2a2016));
        visor.rotation.x = 0.1;
        break;
      }
      case 'attendant':
        hb(H + 0.04, 0.09, H + 0.04, 0, 0.5, -0.005);
        hb(H + 0.04, 0.36, 0.09, 0, 0.3, -H / 2);
        hb(0.22, 0.2, 0.2, 0, 0.55, -0.2);
        hb(0.05, 0.3, 0.3, H / 2 + 0.01, 0.33, -0.06);
        hb(0.05, 0.3, 0.3, -H / 2 - 0.01, 0.33, -0.06);
        hb(0.26, 0.08, 0.06, 0.05, 0.455, H / 2 + 0.012, hm, -0.1);
        break;
    }
  }

  setSandals(v: boolean) {
    this.sandals.children.forEach((c) => (c.visible = v));
  }
  setHoles(v: boolean) {
    this.holes.forEach((h) => (h.visible = v));
  }

  /* ---- 2-bone IK (analytic). Returns shoulder/hip quaternion + hinge angle in the parent frame */
  private ik(S: V3, T: V3, L1: number, L2: number, pole: V3, sgn: number) {
    const d0 = T.clone().sub(S);
    let d = d0.length();
    const dir = d0.clone().normalize();
    d = clamp(d, Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.998);
    const Tc = S.clone().addScaledVector(dir, d);
    const a = (d * d + L1 * L1 - L2 * L2) / (2 * d);
    const hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    let pv = pole.clone().addScaledVector(dir, -pole.dot(dir));
    if (pv.lengthSq() < 1e-6) pv = new V(0, 0, 1).addScaledVector(dir, -dir.z);
    pv.normalize();
    const E = S.clone().addScaledVector(dir, a).addScaledVector(pv, hh);
    const u = E.clone().sub(S).normalize();
    const f = Tc.clone().sub(E).normalize();
    let hinge = u.clone().cross(f);
    if (hinge.lengthSq() < 1e-8) hinge = pv.clone().cross(u);
    hinge.normalize();
    const phi = Math.acos(clamp(u.dot(f), -1, 1));
    const x = hinge.clone().multiplyScalar(sgn);
    const y = u.clone().negate();
    const z = x.clone().cross(y);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    return { q, th: sgn * phi };
  }

  /** Pose the avatar for time t. Call after the parent scene transforms are final. */
  apply(p: Pose, t: number, walk: { phase: number; amt: number }) {
    const { TH } = DIM;
    const idle = p.idle;
    const breath = Math.sin(t * 1.9 + this.cfg.seed) * idle;
    // root & body
    this.root.visible = p.vis > 0.5;
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.set(0, p.ry, 0);
    const bob = walk.amt * 0.022 * Math.cos(walk.phase * Math.PI * 4);
    this.body.position.set(0, DIM.HIP + p.hip + breath * 0.003 + bob, 0);
    this.body.rotation.set(p.rx, 0, p.rz);
    const wp = walk.phase * Math.PI * 2;
    this.spine.rotation.set(p.lean + breath * 0.012 + walk.amt * 0.05, p.twist + Math.sin(wp) * 0.1 * walk.amt, p.side, 'YXZ');
    // blink
    const per = 3.2 + hash(this.cfg.seed) * 1.8;
    const lt = (t + hash(this.cfg.seed * 3) * per) % per;
    const blink = idle > 0 && lt < 0.13 ? 1 - Math.abs(lt / 0.065 - 1) : 0;
    this.head.rotation.set(p.hp + Math.sin(t * 0.7 + this.cfg.seed) * 0.01 * idle - Math.sin(wp * 2) * 0.02 * walk.amt, p.hyaw - Math.sin(wp) * 0.07 * walk.amt, p.hr, 'YXZ');
    // arms FK
    const sw = Math.cos(wp) * 0.55 * walk.amt;
    const fkArm = (side: 'L' | 'R') => {
      const a = this.arm[side];
      const s = side === 'L' ? 1 : -1;
      const mult = side === 'L' ? p.swL : p.swR;
      const x = (side === 'L' ? p.aLx : p.aRx) + (side === 'L' ? -sw : sw) * mult;
      const z = side === 'L' ? p.aLz : p.aRz;
      const y = side === 'L' ? p.aLy : p.aRy;
      const e = (side === 'L' ? p.aLe : p.aRe) + walk.amt * 0.25 * mult + breath * 0.01;
      a.sh.rotation.set(-x, y * s, z * s, 'XZY');
      a.el.rotation.set(-e, 0, 0);
    };
    fkArm('L');
    fkArm('R');
    // legs FK baseline
    const fkLeg = (side: 'L' | 'R') => {
      const l = this.leg[side];
      const s = side === 'L' ? 1 : -1;
      l.sh.rotation.set(-(side === 'L' ? p.lLx : p.lRx), 0, s * (side === 'L' ? p.lLz : p.lRz), 'XZY');
      l.el.rotation.set(side === 'L' ? p.lLk : p.lRk, 0, 0);
      l.end.quaternion.identity();
    };
    fkLeg('L');
    fkLeg('R');
    this.updateFace(p, t, blink);
    this.root.updateMatrixWorld(true);
    this.beforeIK?.();

    // ---- arm IK
    for (const side of ['L', 'R'] as const) {
      const w = clamp(side === 'L' ? p.kLA : p.kRA);
      const T = this.tHand[side];
      if (w < 0.001 || !T) continue;
      const a = this.arm[side];
      const s = side === 'L' ? 1 : -1;
      const Tl = this.spine.worldToLocal(T.clone());
      const r = this.ik(a.sh.position, Tl, DIM.L1, DIM.L2 - 0.02, new V(s * 0.35, -0.55, -1), -1);
      a.sh.quaternion.slerp(r.q, w);
      a.el.rotation.x = lerp(a.el.rotation.x, r.th, w);
    }
    this.root.updateMatrixWorld(true);

    // ---- leg IK (auto stand / walk feet blended with explicit targets)
    const yawQ = new THREE.Quaternion();
    this.root.getWorldQuaternion(yawQ);
    for (const side of ['L', 'R'] as const) {
      const lg = this.leg[side];
      const s = side === 'L' ? 1 : -1;
      const wExp = this.tFoot[side] ? clamp(side === 'L' ? p.kLL : p.kRL) : 0;
      const wAuto = p.auto * (1 - wExp);
      const wTot = wExp + wAuto;
      if (wTot < 0.001) continue;
      // auto target in root space
      const f = (((walk.phase + (side === 'R' ? 0.5 : 0)) % 1) + 1) % 1;
      let zr: number, yl: number;
      if (f < 0.5) {
        zr = STRIDE / 2 - (f / 0.5) * STRIDE;
        yl = 0;
      } else {
        const q = (f - 0.5) / 0.5;
        zr = -STRIDE / 2 + q * STRIDE;
        yl = 0.13 * Math.sin(Math.PI * q);
      }
      const autoT = this.root.localToWorld(new V(s * 0.145, 0.095 + yl * walk.amt, zr * walk.amt));
      let T = autoT;
      if (wExp > 0) T = autoT.clone().multiplyScalar(wAuto).addScaledVector(this.tFoot[side]!, wExp).multiplyScalar(1 / wTot);
      const Tl = this.body.worldToLocal(T.clone());
      const r = this.ik(lg.sh.position, Tl, DIM.L1, DIM.L2, new V(s * 0.06, 0, 1), 1);
      const w = clamp(wTot);
      lg.sh.quaternion.slerp(r.q, w);
      lg.el.rotation.x = lerp(lg.el.rotation.x, r.th, w);
      // keep foot oriented
      lg.el.updateWorldMatrix(true, false);
      const kq = new THREE.Quaternion();
      lg.el.getWorldQuaternion(kq);
      const want = this.qFoot[side] && wExp > 0.5 ? this.qFoot[side]! : yawQ;
      lg.end.quaternion.copy(kq.invert().multiply(want));
    }
    this.root.updateMatrixWorld(true);
    // blob shadow follows root (hidden when body is not upright)
    this.blob.position.x = p.x;
    this.blob.position.z = p.z;
    this.blob.rotation.z = -p.ry;
    this.blob.visible = this.root.visible && Math.abs(p.rx) < 0.3 && p.y < 0.05;
    void TH;
  }

  private updateFace(p: Pose, t: number, blink: number) {
    const f = this.face;
    for (const side of ['L', 'R'] as const) {
      const e = f.eye[side];
      const s = side === 'L' ? 1 : -1;
      e.pupil.position.set(p.eX * 0.021, p.eY * 0.026, 0.001);
      const closure = clamp(Math.max(side === 'L' ? p.lidL : p.lidR, blink));
      e.lid.scale.y = Math.max(0.001, closure);
      e.lid.visible = closure > 0.01;
      e.lash.scale.y = 1 / Math.max(0.2, closure);
      e.lash.visible = closure > 0.35;
      const raise = side === 'L' ? p.bL : p.bR;
      e.brow.position.y = 0.365 + raise * 0.05 - (closure > 0.3 ? 0.01 : 0);
      e.brow.rotation.z = s * p.bA * 0.4;
    }
    const sm = Math.round(p.smile * 8) / 8;
    const op = Math.round(clamp(p.mouth) * 6) / 6;
    const key = sm + '|' + op;
    if (key !== this.mouthKey) {
      this.mouthKey = key;
      paintMouth(this.mouthCtx, sm, op);
      this.mouthTex.needsUpdate = true;
    }
    void t;
  }

  /** world position helper */
  worldOf(o: THREE.Object3D, out = new V()) {
    return o.getWorldPosition(out);
  }
}
