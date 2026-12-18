// Flat, graphic Roblox-style face layers drawn on a canvas and swapped per expression.
import * as THREE from "three";

export type Expr =
  | "neutral" | "happy" | "surprised" | "angry" | "worried" | "smug"
  | "shocked" | "annoyed" | "calm" | "grin" | "yell" | "scared";

interface Def { by: number; tilt: number; asym: number; open: number; mouth: string; pupil?: number }

const DEFS: Record<Expr, Def> = {
  neutral: { by: 70, tilt: 0, asym: 0, open: 1, mouth: "smile" },
  happy: { by: 62, tilt: -2, asym: 0, open: 0.9, mouth: "smile" },
  grin: { by: 60, tilt: 4, asym: 8, open: 0.95, mouth: "grin" },
  surprised: { by: 52, tilt: -6, asym: 0, open: 1.3, mouth: "o" },
  scared: { by: 56, tilt: -14, asym: 0, open: 1.25, mouth: "wobble", pupil: 7 },
  worried: { by: 62, tilt: -14, asym: 0, open: 1.05, mouth: "wobble" },
  angry: { by: 66, tilt: 17, asym: 0, open: 0.8, mouth: "frown" },
  yell: { by: 64, tilt: 20, asym: 0, open: 0.85, mouth: "yell" },
  smug: { by: 70, tilt: 5, asym: 14, open: 0.58, mouth: "smirk" },
  shocked: { by: 52, tilt: -4, asym: 0, open: 1.3, mouth: "slack", pupil: 6 },
  annoyed: { by: 70, tilt: 8, asym: 0, open: 0.55, mouth: "flat" },
  calm: { by: 70, tilt: 0, asym: 0, open: 0.9, mouth: "flat" },
};

const INK = "#161616";

function stroke(ctx: CanvasRenderingContext2D, w = 8) {
  ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round";
}

export function drawFace(expr: Expr, gx: number, gy: number, mouth: number, blink: boolean, browColor = INK): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d")!;
  const d = DEFS[expr];
  const open = blink ? 0.06 : d.open;
  const eyes = [88, 168];
  const ey = 118;
  // eyes
  eyes.forEach((cx) => {
    const rx = 25, ry = Math.max(3, 29 * Math.min(open, 1.3));
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, ey + (open < 0.7 ? 6 : 0), rx, ry, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = "#fff"; ctx.fillRect(cx - 40, ey - 50, 80, 110);
    const pr = d.pupil ?? 12;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx + gx * 11, ey + gy * 9 + (open < 0.7 ? 6 : 0), pr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx + gx * 11 - 4, ey + gy * 9 - 4 + (open < 0.7 ? 6 : 0), 3.5, 0, Math.PI * 2); ctx.fill();
    // heavy upper lid when half-open
    if (open < 0.7 && !blink) { ctx.fillStyle = "rgba(0,0,0,0)"; }
    ctx.restore();
    stroke(ctx, 4);
    ctx.beginPath(); ctx.ellipse(cx, ey + (open < 0.7 ? 6 : 0), rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    if (open < 0.7 && !blink) { // lid line
      stroke(ctx, 7); ctx.beginPath(); ctx.moveTo(cx - rx - 2, ey + 6 - ry + 1); ctx.lineTo(cx + rx + 2, ey + 6 - ry + 1); ctx.stroke();
    }
  });
  // brows
  ctx.strokeStyle = browColor; ctx.lineWidth = 10; ctx.lineCap = "round";
  const by = d.by;
  // left brow (viewer left): outer at x=56, inner at x=116
  ctx.beginPath(); ctx.moveTo(54, by - d.tilt * 0.5); ctx.lineTo(116, by + d.tilt); ctx.stroke();
  // right brow: optionally raised
  ctx.beginPath(); ctx.moveTo(140, by + d.tilt - d.asym); ctx.lineTo(202, by - d.tilt * 0.5 - d.asym); ctx.stroke();
  // mouth
  const mx = 128, my = 192;
  stroke(ctx, 8);
  const talk = mouth > 0;
  if (talk) {
    const rx = d.mouth === "yell" ? 34 : mouth === 2 ? 28 : 21;
    const ry = d.mouth === "yell" ? 26 : mouth === 2 ? 20 : 10;
    ctx.fillStyle = "#3a0d10";
    ctx.beginPath(); ctx.ellipse(mx, my + 4, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (d.mouth === "yell" || d.mouth === "grin" || expr === "angry") {
      ctx.fillStyle = "#fff"; ctx.fillRect(mx - rx + 8, my + 4 - ry + 3, (rx - 8) * 2, 7);
    }
    ctx.fillStyle = "#d8575f"; ctx.beginPath(); ctx.ellipse(mx, my + ry * 0.55 + 4, rx * 0.5, ry * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    switch (d.mouth) {
      case "smile": ctx.beginPath(); ctx.moveTo(94, my - 6); ctx.quadraticCurveTo(128, my + 28, 162, my - 6); ctx.stroke(); break;
      case "grin":
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(86, my - 8); ctx.quadraticCurveTo(128, my + 44, 170, my - 8); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
      case "smirk": ctx.beginPath(); ctx.moveTo(96, my + 4); ctx.quadraticCurveTo(138, my + 20, 172, my - 14); ctx.stroke(); break;
      case "flat": ctx.beginPath(); ctx.moveTo(100, my + 4); ctx.lineTo(156, my + 4); ctx.stroke(); break;
      case "frown": ctx.beginPath(); ctx.moveTo(94, my + 14); ctx.quadraticCurveTo(128, my - 14, 162, my + 14); ctx.stroke(); break;
      case "yell": ctx.beginPath(); ctx.moveTo(94, my + 14); ctx.quadraticCurveTo(128, my - 14, 162, my + 14); ctx.stroke(); break;
      case "o": ctx.fillStyle = "#3a0d10"; ctx.beginPath(); ctx.ellipse(mx, my + 4, 15, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
      case "slack": ctx.fillStyle = "#3a0d10"; ctx.beginPath(); ctx.ellipse(mx, my + 8, 16, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
      case "wobble":
        ctx.beginPath(); ctx.moveTo(92, my + 10); ctx.quadraticCurveTo(108, my - 6, 118, my + 6); ctx.quadraticCurveTo(128, my + 14, 138, my + 6); ctx.quadraticCurveTo(148, my - 6, 164, my + 10); ctx.stroke(); break;
    }
  }
  return c;
}

export class FaceSet {
  cache = new Map<string, THREE.CanvasTexture>();
  constructor(public browColor = INK) {}
  get(expr: Expr, gx: number, gy: number, mouth: number, blink: boolean): THREE.CanvasTexture {
    const q = (v: number) => Math.round(v * 2) / 2;
    const key = `${expr}|${q(gx)}|${q(gy)}|${mouth}|${blink ? 1 : 0}`;
    let t = this.cache.get(key);
    if (!t) {
      t = new THREE.CanvasTexture(drawFace(expr, q(gx), q(gy), mouth, blink, this.browColor));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      this.cache.set(key, t);
    }
    return t;
  }
}
