/**
 * Localized money textures: receipt (before / after Leo's payment), banknotes and the bank card.
 * All drawn with canvas from LangData, so changing an amount in data/languages.ts updates every prop.
 * Banknote and card artwork is ORIGINAL stylised art (not a reproduction of real currency).
 */
import * as THREE from "three";
import type { LangData } from "../data/languages";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  return { c, g: c.getContext("2d")! };
}
function tex(c: HTMLCanvasElement, aniso = 8) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true; return t;
}

export function receiptTexture(l: LangData, paid: boolean): THREE.CanvasTexture {
  const W = 680, H = 880; const { c, g } = canvas(W, H);
  g.fillStyle = "#f6f1e6"; g.fillRect(0, 0, W, H);
  // paper fibre
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(120,100,70,${0.012 + (i % 7) * 0.002})`; g.fillRect((i * 97) % W, (i * 57) % H, 2, 1); }
  const ink = "#2a2622"; g.fillStyle = ink; g.textAlign = "center";
  g.font = "bold 50px Georgia, serif"; g.fillText(l.receipt.restaurant, W / 2, 80);
  g.font = "24px 'Courier New', monospace"; g.fillText(l.receipt.sub, W / 2, 118);
  g.fillText(l.receipt.table + "   ·   3 GUESTS", W / 2, 150);
  g.fillRect(40, 170, W - 80, 3);
  g.textAlign = "left"; g.font = "bold 30px 'Courier New', monospace";
  let y = 225;
  const f = l.money.fmt;
  for (const it of l.receipt.lines) {
    if (it.leo) { g.fillStyle = "rgba(255,226,120,0.75)"; g.fillRect(30, y - 30, W - 60, 42); g.fillStyle = ink; }
    const itemName = it.leo ? `${it.name} (${l.characters.leo})` : it.name;
    g.fillText(itemName, 44, y); g.textAlign = "right"; g.fillText(f(it.amount), W - 44, y); g.textAlign = "left";
    g.font = "22px 'Courier New', monospace"; g.fillStyle = "#6d6557"; g.fillText("   " + (it.qty ?? ""), 44, y + 24);
    g.font = "bold 30px 'Courier New', monospace"; g.fillStyle = ink; y += 64;
  }
  g.fillText(l.receipt.serviceLabel, 44, y); g.textAlign = "right"; g.fillText(f(l.receipt.service), W - 44, y); g.textAlign = "left";
  y += 34; g.fillRect(40, y, W - 80, 3); y += 70;
  g.font = "bold 54px 'Courier New', monospace"; g.fillText("TOTAL", 44, y); g.textAlign = "right"; g.fillText(f(l.money.total), W - 44, y);
  g.textAlign = "left";
  if (paid) {
    y += 64; g.font = "bold 28px 'Courier New', monospace"; g.fillStyle = "#1c5d8f";
    g.fillText(`PAID · ${l.characters.leo} (lime water)`, 44, y); g.textAlign = "right"; g.fillText("-" + f(l.money.paid), W - 44, y); g.textAlign = "left";
    y += 60; g.fillStyle = ink; g.font = "bold 44px 'Courier New', monospace"; g.fillText("BALANCE", 44, y);
    g.textAlign = "right"; g.fillText(f(l.money.remaining), W - 44, y);
  } else {
    y += 52; g.font = "22px 'Courier New', monospace"; g.fillStyle = "#6d6557"; g.textAlign = "center"; g.fillText("Thank you for dining with us", W / 2, y);
  }
  return tex(c);
}

export function noteTexture(l: LangData): THREE.CanvasTexture {
  const W = 800, H = 350; const { c, g } = canvas(W, H);
  const inr = l.money.noteKind === "inr100";
  const base = inr ? ["#c9b6e6", "#a98fd0"] : ["#b8d3ae", "#8fb783"];
  const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, base[0]); grd.addColorStop(1, base[1]);
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(60,40,90,0.35)"; g.lineWidth = 1.2;
  for (let k = 0; k < 26; k++) { g.beginPath(); for (let x = 0; x <= W; x += 8) { const yy = H / 2 + Math.sin(x * 0.02 + k * 0.5) * (30 + k * 5) * Math.cos(x * 0.004 + k); x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); }
  g.strokeStyle = inr ? "#4b3a78" : "#2f5a2a"; g.lineWidth = 8; g.strokeRect(14, 14, W - 28, H - 28);
  g.lineWidth = 2; g.strokeRect(30, 30, W - 60, H - 60);
  // medallion
  g.fillStyle = "rgba(255,255,255,0.28)"; g.beginPath(); g.ellipse(W * 0.5, H / 2, 105, 125, 0, 0, 7); g.fill();
  g.strokeStyle = inr ? "#4b3a78" : "#2f5a2a"; g.lineWidth = 4; g.beginPath(); g.ellipse(W * 0.5, H / 2, 105, 125, 0, 0, 7); g.stroke();
  g.fillStyle = inr ? "#4b3a78" : "#2f5a2a"; g.beginPath(); g.arc(W * 0.5, H / 2 - 28, 36, 0, 7); g.fill(); g.fillRect(W * 0.5 - 60, H / 2 + 16, 120, 70);
  g.textAlign = "center"; g.font = "bold 120px Georgia, serif"; g.fillText(inr ? "100" : "5", W * 0.2, H * 0.62);
  g.fillText(inr ? "100" : "5", W * 0.8, H * 0.62);
  g.font = "bold 48px Georgia, serif"; g.fillText(inr ? "₹" : "$", W * 0.2, H * 0.3); g.fillText(inr ? "₹" : "$", W * 0.8, H * 0.3);
  g.font = "bold 26px 'Courier New', monospace"; g.fillText(inr ? "RESERVE NOTE · ONE HUNDRED RUPEES" : "RESERVE NOTE · FIVE DOLLARS", W / 2, H - 46);
  g.font = "bold 24px 'Courier New', monospace"; g.fillText("AB 4417 09231", W * 0.5, 62);
  return tex(c);
}

export function cardTexture(l: LangData): THREE.CanvasTexture {
  const W = 640, H = 404; const { c, g } = canvas(W, H);
  const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, "#ff9a1f"); grd.addColorStop(0.55, "#f2561d"); grd.addColorStop(1, "#c62a3b");
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(255,255,255,0.12)"; g.beginPath(); g.arc(W * 0.85, -20, 260, 0, 7); g.fill();
  g.fillStyle = "#e9c46a"; g.fillRect(56, 120, 92, 70); g.strokeStyle = "rgba(90,60,10,.6)"; g.lineWidth = 3; g.strokeRect(56, 120, 92, 70);
  g.beginPath(); g.moveTo(102, 120); g.lineTo(102, 190); g.moveTo(56, 155); g.lineTo(148, 155); g.stroke();
  g.fillStyle = "#fff"; g.font = "bold 38px 'Courier New', monospace"; g.textAlign = "left"; g.fillText("•••• •••• •••• 4417", 56, 262);
  g.font = "bold 30px Georgia, serif"; g.fillText(`${l.characters.kabir.toUpperCase()} MEHRA`, 56, 340); g.font = "bold 34px Georgia, serif"; g.textAlign = "right"; g.fillText("NOVA BANK", W - 50, 70);
  g.font = "italic bold 30px Georgia, serif"; g.fillText("platinum", W - 50, 340);
  return tex(c);
}

export function foilTexture(): THREE.CanvasTexture { // dark stripe back of card (not used on top face)
  const { c, g } = canvas(64, 64); g.fillStyle = "#2b2b30"; g.fillRect(0, 0, 64, 64); return tex(c);
}
