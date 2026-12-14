/**
 * Table props modelled for close shots: receipt folder + paper, wallets, phone, bank card, banknote,
 * lime-water glass (ice, lime, straw, condensation), cocktail glass, cup, candle. Origin of every prop group is its base.
 */
import * as THREE from "three";
import { box } from "./characters";
import { blobTexture, leatherNormalish, limeSliceTexture, glowTexture } from "../textures/procedural";
import { cardTexture, noteTexture, receiptTexture } from "../textures/currency";
import type { LangData } from "../data/languages";
import { hash } from "../math";

const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

let blobTex: THREE.Texture;
export function blob(parent: THREE.Object3D, w: number, d: number, x = 0, z = 0, op = 0.55) {
  blobTex ??= blobTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.0015, z); m.renderOrder = 1; parent.add(m); return m;
}

export function makeGlass(opts: { liquid: string; lime: boolean; tall?: number }) {
  const g = new THREE.Group(); const H = opts.tall ?? 0.14;
  const glassMat = new THREE.MeshPhysicalMaterial({ color: "#eef6f4", roughness: 0.03, metalness: 0, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false, ior: 1.5, specularIntensity: 1 });
  const pts = [[0.0, 0.0], [0.034, 0.0], [0.036, 0.012], [0.042, H], [0.0405, H], [0.0345, 0.016], [0.0, 0.015]].map((p) => new THREE.Vector2(p[0], p[1]));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), glassMat); body.renderOrder = 4; g.add(body);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0412, 0.0011, 6, 40), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.1, transparent: true, opacity: 0.6 })); rim.rotation.x = Math.PI / 2; rim.position.y = H; g.add(rim);
  const liqH = H * 0.74;
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.0375 + (0.0035 * liqH) / H, 0.0335, liqH, 36), new THREE.MeshPhysicalMaterial({ color: opts.liquid, roughness: 0.08, transparent: true, opacity: 0.6, transmission: 0, clearcoat: 0.6, envMapIntensity: 1.2 }));
  liq.position.y = 0.016 + liqH / 2; liq.renderOrder = 3; g.add(liq);
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.0378 + 0.0035 * liqH / H, 36), new THREE.MeshPhysicalMaterial({ color: opts.liquid, roughness: 0.03, transparent: true, opacity: 0.7, clearcoat: 1, envMapIntensity: 2 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.016 + liqH; g.add(top);
  if (opts.lime) {
    const iceM = new THREE.MeshPhysicalMaterial({ color: "#f4fbff", roughness: 0.08, transparent: true, opacity: 0.55, clearcoat: 1, envMapIntensity: 2 });
    [[-0.012, 0.06, 0.008, 0.3], [0.014, 0.075, -0.008, 0.9], [0.0, 0.098, 0.012, 0.5], [-0.01, 0.09, -0.016, 1.2]].forEach((p, i) => {
      const c = box(g, 0.026, 0.026, 0.026, iceM, p[0], p[1], p[2], 0.005, [p[3], p[3] * 0.7, 0.2 * i], false); c.renderOrder = 5;
    });
    const lime = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 32), [std("#79b02f", 0.5), new THREE.MeshStandardMaterial({ map: limeSliceTexture(), roughness: 0.35 }), new THREE.MeshStandardMaterial({ map: limeSliceTexture(), roughness: 0.35 })]);
    lime.position.set(0.034, H + 0.002, 0); lime.rotation.set(0.3, 0, 1.15); lime.castShadow = true; g.add(lime);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.2, 10), std("#f0ece0", 0.4)); straw.position.set(-0.016, 0.1, -0.006); straw.rotation.set(0.1, 0, -0.18); straw.castShadow = true; g.add(straw);
  }
  // condensation droplets
  const n = 90; const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.02, transparent: true, opacity: 0.55, clearcoat: 1, envMapIntensity: 3 }), n);
  const dm = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    const a = hash(i * 1.3) * Math.PI * 2, y = 0.025 + hash(i * 2.9) * (H - 0.04), r = 0.0345 + (0.0075 * y) / H + 0.0006, s = 0.0012 + hash(i * 4.1) * 0.0022;
    dm.position.set(Math.cos(a) * r, y, Math.sin(a) * r); dm.scale.set(s, s * (1 + hash(i) * 1.8), s); dm.updateMatrix(); drops.setMatrixAt(i, dm.matrix);
  }
  drops.renderOrder = 6; g.add(drops);
  blob(g, 0.16, 0.16, 0.0, 0.0, 0.5);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.05, 40), new THREE.MeshBasicMaterial({ color: "#20100a", transparent: true, opacity: 0.25, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.0012; g.add(ring);
  return g;
}

export function makePhone() {
  const g = new THREE.Group();
  box(g, 0.078, 0.011, 0.158, std("#1a1b1f", 0.25, 0.7), 0, 0.0055, 0, 0.012);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.15), new THREE.MeshPhysicalMaterial({ color: "#090a0e", roughness: 0.05, metalness: 0.3, clearcoat: 1, emissive: "#0c1730", emissiveIntensity: 0.6, envMapIntensity: 2 }));
  scr.rotation.x = -Math.PI / 2; scr.position.y = 0.0113; g.add(scr);
  box(g, 0.02, 0.003, 0.02, std("#22262e", 0.3, 0.8), 0.022, 0.0118, -0.054, 0.003, undefined, false);
  blob(g, 0.14, 0.22, 0, 0, 0.5); return g;
}

const stitch = std("#c9a56a", 0.7);
function stitches(parent: THREE.Object3D, x0: number, x1: number, z: number, y: number, n = 14) {
  for (let i = 0; i < n; i++) box(parent, 0.007, 0.0015, 0.0024, stitch, x0 + ((x1 - x0) * i) / (n - 1), y, z, 0.0005, undefined, false);
}

export function makeKabirWallet() {
  const g = new THREE.Group(); const lm = new THREE.MeshStandardMaterial({ color: "#2a1d17", roughness: 0.5, map: leatherNormalish("#2a1d17") });
  const lm2 = new THREE.MeshStandardMaterial({ color: "#3a2a20", roughness: 0.45, map: leatherNormalish("#3a2a20") });
  box(g, 0.31, 0.012, 0.2, lm, 0, 0.006, 0, 0.004); box(g, 0.004, 0.014, 0.2, std("#120b08", 0.8), 0, 0.007, 0, 0.0005);
  // right slot flap (covers the card, leaving the card's colored edge visible)
  box(g, 0.14, 0.005, 0.1, lm2, 0.082, 0.0145, 0.045, 0.002); stitches(g, 0.02, 0.145, 0.092, 0.0175); stitches(g, 0.02, 0.145, -0.002, 0.0175);
  // left side: two more card edges + pocket
  box(g, 0.12, 0.002, 0.07, std("#25262c", 0.35, 0.2), -0.085, 0.0135, 0.06, 0.0008);
  box(g, 0.12, 0.002, 0.07, std("#bfc3c9", 0.25, 0.7), -0.08, 0.0152, 0.036, 0.0008);
  box(g, 0.14, 0.005, 0.08, lm2, -0.082, 0.0175, 0.03, 0.002); stitches(g, -0.145, -0.02, 0.07, 0.0205);
  box(g, 0.13, 0.006, 0.05, lm2, -0.078, 0.0185, -0.065, 0.002); // cash pocket
  blob(g, 0.4, 0.3, 0, 0, 0.6); return g;
}

export function makeLeoWallet() {
  const g = new THREE.Group(); const lm = new THREE.MeshStandardMaterial({ color: "#6a4026", roughness: 0.5, map: leatherNormalish("#6a4026") });
  const lining = std("#2b1b15", 0.8);
  const left = new THREE.Group(); g.add(left);
  box(left, 0.15, 0.011, 0.2, lm, -0.075, 0.0055, 0, 0.004); box(left, 0.14, 0.003, 0.19, lining, -0.075, 0.0125, 0, 0.001);
  box(left, 0.14, 0.006, 0.045, lm, -0.075, 0.0165, -0.075, 0.002); stitches(left, -0.135, -0.015, -0.0515, 0.02, 10); // strap that hides the note
  const hinge = new THREE.Group(); hinge.position.set(0, 0.0, 0); g.add(hinge);
  box(hinge, 0.15, 0.011, 0.2, lm, 0.075, 0.0055, 0, 0.004); box(hinge, 0.14, 0.003, 0.19, lining, 0.075, 0.0125, 0, 0.001);
  box(hinge, 0.11, 0.006, 0.08, lm, 0.08, 0.0165, 0.04, 0.002); stitches(hinge, 0.03, 0.13, 0.082, 0.02, 10);
  blob(g, 0.36, 0.3, 0, 0, 0.55);
  return { group: g, hinge, left };
}

export function makeCard(l: LangData): THREE.Group {
  const g = new THREE.Group();
  const front = new THREE.MeshPhysicalMaterial({ map: cardTexture(l), roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.6 });
  const edge = new THREE.MeshPhysicalMaterial({ color: "#f26a1b", roughness: 0.3, clearcoat: 1 });
  const geom = new THREE.BoxGeometry(0.115, 0.0022, 0.0725);
  const m = new THREE.Mesh(geom, [edge, edge, front, front, edge, edge]); m.castShadow = true; m.receiveShadow = true; g.add(m);
  return g;
}

export function makeNote(l: LangData): THREE.Group {
  const g = new THREE.Group(); const t = new THREE.MeshStandardMaterial({ map: noteTexture(l), roughness: 0.8 });
  const edge = std("#d9d2c4", 0.9);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.0009, 0.075), [edge, edge, t, t, edge, edge]); m.castShadow = true; m.receiveShadow = true; g.add(m);
  return g;
}

export function makeFolder(l: LangData) {
  const g = new THREE.Group(); const lm = new THREE.MeshStandardMaterial({ color: "#2b1218", roughness: 0.55, map: leatherNormalish("#2b1218") });
  const inner = std("#0f0b0c", 0.7);
  box(g, 0.43, 0.012, 0.27, lm, 0, 0.006, 0, 0.005); box(g, 0.006, 0.015, 0.27, std("#12080b", 0.8), 0, 0.0075, 0, 0.001);
  box(g, 0.4, 0.002, 0.24, inner, 0, 0.0128, 0, 0.001, undefined, false);
  stitches(g, -0.19, 0.19, 0.125, 0.0135, 22); stitches(g, -0.19, 0.19, -0.125, 0.0135, 22);
  for (const s of [-1, 1]) box(g, 0.05, 0.003, 0.05, lm, s * 0.19, 0.0145, -0.115, 0.002);
  const mk = (paid: boolean) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.22), new THREE.MeshStandardMaterial({ map: receiptTexture(l, paid), roughness: 0.85 })); p.rotation.x = -Math.PI / 2; p.position.set(0.105, 0.0155, 0.0); p.receiveShadow = true; g.add(p); return p; };
  const before = mk(false), after = mk(true);
  box(g, 0.17, 0.0006, 0.22, std("#e9e3d4", 0.9), 0.105, 0.0148, 0, 0.0002, undefined, false);
  blob(g, 0.58, 0.4, 0, 0.01, 0.65);
  return { group: g, before, after };
}

export function makeCup() {
  const g = new THREE.Group(); const p = std("#f3f0ea", 0.25);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.012, 32), p); saucer.position.y = 0.006; saucer.castShadow = true; saucer.receiveShadow = true; g.add(saucer);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.055, 32), p); cup.position.y = 0.04; cup.castShadow = true; g.add(cup);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.036, 28), std("#1c0e08", 0.15)); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.064; g.add(coffee);
  box(g, 0.03, 0.008, 0.012, p, 0.047, 0.045, 0, 0.003); blob(g, 0.2, 0.2, 0, 0, 0.5); return g;
}

export function makeCandle() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.06, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: "#c46a2a", roughness: 0.1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, clearcoat: 1 }));
  glass.position.y = 0.03; g.add(glass);
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.045, 20), std("#f2e6cf", 0.7)); wax.position.y = 0.0225; g.add(wax);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffd48a" })); flame.scale.set(0.8, 1.9, 0.8); flame.position.y = 0.065; g.add(flame);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture("255,170,80"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })); halo.scale.set(0.22, 0.22, 1); halo.position.y = 0.068; g.add(halo);
  blob(g, 0.16, 0.16, 0, 0, 0.45); return { group: g, flame, halo };
}
