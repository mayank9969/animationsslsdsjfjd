import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const easeIn = (x: number) => Math.pow(clamp(x), 2.2);
export const easeIO = (x: number) => sstep(0, 1, x);
export const lens2fov = (mm: number) => (2 * Math.atan(18 / mm) * 180) / Math.PI; // portrait 24x36 sensor, vertical = 36mm

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Keyframes of numbers: [[time, value], ...] with smoothstep between keys */
export function kf(t: number, keys: [number, number][]): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) return lerp(v0, v1, sstep(t0, t1, t));
  }
  return keys[keys.length - 1][1];
}
/** Keyframes of vectors */
export function kfV(t: number, keys: [number, THREE.Vector3][], out = new THREE.Vector3()): THREE.Vector3 {
  if (t <= keys[0][0]) return out.copy(keys[0][1]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) return out.lerpVectors(v0, v1, sstep(t0, t1, t));
  }
  return out.copy(keys[keys.length - 1][1]);
}

export function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d")!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(cv);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string | number, rough = 0.7, metal = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const key = JSON.stringify([color, rough, metal, Object.keys(extra).map((k) => k + ((extra as any)[k]?.uuid ?? (extra as any)[k]))]);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
    matCache.set(key, m);
  }
  return m;
}

const boxCache = new Map<string, THREE.BufferGeometry>();
export function rbox(w: number, h: number, d: number, r = 0.02) {
  const key = [w, h, d, r].join(",");
  let g = boxCache.get(key);
  if (!g) {
    g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)) : new THREE.BoxGeometry(w, h, d);
    boxCache.set(key, g);
  }
  return g;
}
export function mesh(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  return o;
}
export function bx(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, r = 0.015, shadow = true) {
  return mesh(rbox(w, h, d, r), m, x, y, z, shadow);
}

// ---------- procedural textures ----------
export const texBrick = () =>
  canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = "#6b3f33";
    c.fillRect(0, 0, w, h);
    const r = rng(3);
    const bw = 64, bh = 32;
    for (let y = 0; y < h / bh; y++)
      for (let x = -1; x < w / bw; x++) {
        const ox = (y % 2) * (bw / 2);
        const l = 36 + r() * 14;
        c.fillStyle = `hsl(${12 + r() * 10},${38 + r() * 14}%,${l}%)`;
        c.fillRect(x * bw + ox + 2, y * bh + 2, bw - 4, bh - 4);
      }
  });
export const texStone = (base = "#a89f92") =>
  canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    const r = rng(11);
    for (let i = 0; i < 2200; i++) {
      const v = 90 + r() * 90;
      c.fillStyle = `rgba(${v},${v - 6},${v - 14},0.13)`;
      c.fillRect(r() * w, r() * h, 2 + r() * 8, 2 + r() * 5);
    }
    c.strokeStyle = "rgba(40,32,28,0.55)";
    c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      c.beginPath(); c.moveTo(0, (i * h) / 4); c.lineTo(w, (i * h) / 4); c.stroke();
      c.beginPath(); c.moveTo((i * w) / 4, 0); c.lineTo((i * w) / 4, h); c.stroke();
    }
  });
export const texWood = (base = "#4a2c1c", ring = "#33190f") =>
  canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 140; i++) {
      c.strokeStyle = r() > 0.5 ? ring : "rgba(120,70,40,0.35)";
      c.globalAlpha = 0.25 + r() * 0.3;
      c.lineWidth = 1 + r() * 2.5;
      c.beginPath();
      const y = r() * h;
      c.moveTo(0, y);
      c.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 18, w * 0.6, y + (r() - 0.5) * 18, w, y + (r() - 0.5) * 10);
      c.stroke();
    }
    c.globalAlpha = 1;
  });
export const texKnit = () =>
  canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#808080";
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      const g = c.createLinearGradient(x, 0, x + 8, 0);
      g.addColorStop(0, "#5a5a5a"); g.addColorStop(0.5, "#cfcfcf"); g.addColorStop(1, "#5a5a5a");
      c.fillStyle = g;
      c.fillRect(x, 0, 8, h);
    }
  }, false);
export const texPave = () =>
  canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = "#8d8272";
    c.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        const v = 120 + r() * 40;
        c.fillStyle = `rgb(${v},${v - 10},${v - 22})`;
        c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
        for (let k = 0; k < 18; k++) {
          c.fillStyle = `rgba(0,0,0,${r() * 0.07})`;
          c.fillRect(x * 64 + r() * 60, y * 64 + r() * 60, 3 + r() * 6, 3 + r() * 6);
        }
      }
  });

export function labelTex(lines: { text: string; size: number; color?: string; y: number }[], bg: string, border = "#fff", w = 512, h = 256, font = "Arial Black, Arial, sans-serif") {
  return canvasTex(w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = border;
    c.lineWidth = 10;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (const l of lines) {
      c.fillStyle = l.color ?? "#fff";
      c.font = `bold ${l.size}px ${font}`;
      c.fillText(l.text, w / 2, l.y);
    }
  });
}

// ---------- path following ----------
export class Path {
  pts: THREE.Vector3[];
  cum: number[] = [0];
  len = 0;
  constructor(pts: THREE.Vector3[]) {
    this.pts = pts;
    for (let i = 1; i < pts.length; i++) this.cum.push((this.len += pts[i].distanceTo(pts[i - 1])));
  }
  at(s: number, out = new THREE.Vector3()) {
    s = clamp(s, 0, this.len);
    for (let i = 1; i < this.pts.length; i++)
      if (s <= this.cum[i]) return out.lerpVectors(this.pts[i - 1], this.pts[i], (s - this.cum[i - 1]) / Math.max(1e-6, this.cum[i] - this.cum[i - 1]));
    return out.copy(this.pts[this.pts.length - 1]);
  }
  dirAt(s: number) {
    const a = this.at(s - 0.05), b = this.at(s + 0.05);
    return b.sub(a);
  }
}
/** trapezoid motion profile: position fraction & velocity fraction vs u */
export function profile(u: number, a = 0.2, d = 0.2): [number, number] {
  u = clamp(u);
  const vm = 1 / (1 - (a + d) / 2);
  if (u < a) return [(0.5 * vm * u * u) / a, (vm * u) / a];
  if (u < 1 - d) return [0.5 * vm * a + vm * (u - a), vm];
  const k = 1 - u;
  return [1 - (0.5 * vm * k * k) / d, (vm * k) / d];
}
