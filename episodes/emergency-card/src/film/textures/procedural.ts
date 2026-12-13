/** Procedural textures for the restaurant (deterministic: seeded pseudo-random only). */
import * as THREE from "three";
import { hash } from "../math";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; return { c, g: c.getContext("2d")! };
}
function tex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export function walnutTexture(base = "#5a3520", w = 1024, h = 512, seed = 1) {
  const { c, g } = canvas(w, h);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y = hash(i + seed) * h, th = 1 + hash(i * 3 + seed) * 4, a = 0.05 + hash(i * 5) * 0.18;
    g.strokeStyle = hash(i * 7) > 0.5 ? `rgba(20,8,2,${a})` : `rgba(150,90,50,${a * 0.7})`; g.lineWidth = th;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6 + Math.sin(x * 0.043 + i * 2) * 2);
    g.stroke();
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** Soft out-of-focus night city seen through the window (this provides the restrained depth-of-field look). */
export function bokehWindowTexture() {
  const { c, g } = canvas(1024, 1024);
  const grd = g.createLinearGradient(0, 0, 0, 1024); grd.addColorStop(0, "#0b1428"); grd.addColorStop(0.6, "#1a2240"); grd.addColorStop(1, "#3a2a3c");
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 1024);
  const cols = ["255,196,110", "255,230,180", "140,190,255", "255,140,90", "190,160,255", "255,255,255"];
  for (let i = 0; i < 170; i++) {
    const x = hash(i * 1.7) * 1024, y = 380 + hash(i * 2.3) * 600, r = 14 + hash(i * 3.1) * 52, col = cols[Math.floor(hash(i * 4.9) * cols.length)];
    const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${col},${0.5 + hash(i) * 0.4})`); rg.addColorStop(0.7, `rgba(${col},0.22)`); rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return tex(c);
}

export function vignetteTexture() {
  const { c, g } = canvas(256, 456);
  const rg = g.createRadialGradient(128, 228, 60, 128, 228, 290);
  rg.addColorStop(0, "rgba(0,0,0,0)"); rg.addColorStop(0.65, "rgba(8,3,2,0.14)"); rg.addColorStop(1, "rgba(4,1,1,0.62)");
  g.fillStyle = rg; g.fillRect(0, 0, 256, 456); return tex(c);
}

export function blobTexture() {
  const { c, g } = canvas(128, 128);
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62); rg.addColorStop(0, "rgba(0,0,0,0.85)"); rg.addColorStop(0.5, "rgba(0,0,0,0.45)"); rg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128); return tex(c, false);
}

export function glowTexture(color = "255,180,90") {
  const { c, g } = canvas(128, 128);
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, `rgba(${color},0.95)`); rg.addColorStop(0.3, `rgba(${color},0.3)`); rg.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128); return tex(c);
}

export function limeSliceTexture() {
  const { c, g } = canvas(256, 256);
  g.fillStyle = "#6fa92b"; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.fillStyle = "#e8f2b0"; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2; g.fillStyle = "#b9d96a"; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 104, a + 0.05, a + 0.7); g.closePath(); g.fill();
  }
  g.fillStyle = "#f4f8d6"; g.beginPath(); g.arc(128, 128, 10, 0, 7); g.fill(); return tex(c);
}

export function leatherNormalish(color = "#2a1a12") {
  const { c, g } = canvas(256, 256); g.fillStyle = color; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${hash(i) * 0.12})`; g.fillRect(hash(i * 2) * 256, hash(i * 3) * 256, 2, 2); }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
