/* Canvas-drawn textures: QR sign, phone screens, TV, plaque. All fictional UI. */

export type Lang = "hi" | "en";

export interface Econ {
  lang: Lang;
  paid: number; // payments received (0..3)
  refunded: number; // refunds sent (0..3)
  collected: number; // paid - refunded
  activeIdx: number; // guest row being refunded (-1 none)
  pressed: number; // 0..1 button press amount
  toastIdx: number; // which confirmation is on screen (-1 none)
  toastA: number; // toast alpha 0..1
  guestState: ("paying" | "paid" | "refunded")[];
  guestFlash: number[]; // 0..1 banner pop per guest
  freeStamp: number; // 0..1
  t: number;
}

export const unit = (l: Lang) => (l === "hi" ? 200 : 10);
export const sym = (l: Lang) => (l === "hi" ? "₹" : "$");
export const fmt = (l: Lang, n: number) => `${sym(l)}${n}`;

const FONT = `"Inter","Segoe UI","Helvetica Neue",Arial,sans-serif`;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, weight = 800, align: CanvasTextAlign = "center") {
  c.font = `${weight} ${size}px ${FONT}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(s, x, y);
}

/* ---- QR (fictional pattern) ---- */
function qrPattern(): boolean[][] {
  const N = 25;
  let seed = 1337;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const g: boolean[][] = Array.from({ length: N }, () => Array.from({ length: N }, () => rnd() > 0.5));
  const finder = (ox: number, oy: number) => {
    for (let y = -1; y <= 7; y++)
      for (let x = -1; x <= 7; x++) {
        const gx = ox + x, gy = oy + y;
        if (gx < 0 || gy < 0 || gx >= N || gy >= N) continue;
        const ring = x === 0 || x === 6 || y === 0 || y === 6;
        const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        g[gy][gx] = x >= 0 && x <= 6 && y >= 0 && y <= 6 && (ring || core);
      }
  };
  finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
  return g;
}
const QR = qrPattern();

export function drawSign(c: CanvasRenderingContext2D, e: Econ) {
  const W = 512, H = 700;
  c.clearRect(0, 0, W, H);
  c.fillStyle = "#fffaf0"; rr(c, 0, 0, W, H, 26); c.fill();
  c.lineWidth = 12; c.strokeStyle = "#1c1b2e"; rr(c, 6, 6, W - 12, H - 12, 24); c.stroke();
  // header
  c.fillStyle = "#ff6b2c"; rr(c, 22, 22, W - 44, 84, 14); c.fill();
  text(c, "GAME NIGHT ENTRY", W / 2, 64, 46, "#fff", 900);
  // QR
  const qs = 244, qx = (W - qs) / 2, qy = 124;
  c.fillStyle = "#fff"; c.fillRect(qx - 12, qy - 12, qs + 24, qs + 24);
  c.strokeStyle = "#1c1b2e"; c.lineWidth = 5; c.strokeRect(qx - 12, qy - 12, qs + 24, qs + 24);
  const cell = qs / 25;
  c.fillStyle = "#101018";
  QR.forEach((row, y) => row.forEach((on, x) => { if (on) c.fillRect(qx + x * cell, qy + y * cell, cell + 0.6, cell + 0.6); }));
  text(c, "SCAN TO PAY", W / 2, qy + qs + 44, 34, "#1c1b2e", 900);
  // amount
  const amt = fmt(e.lang, unit(e.lang));
  text(c, amt, W / 2 - 40, 468, 150, e.freeStamp > 0.5 ? "#9a9a9a" : "#d8261b", 900);
  text(c, "each", W / 2 + 170, 492, 40, "#1c1b2e", 800);
  if (e.freeStamp > 0.5) {
    c.strokeStyle = "#d8261b"; c.lineWidth = 12;
    c.beginPath(); c.moveTo(70, 470); c.lineTo(W - 70, 440); c.stroke();
  }
  // tally
  c.fillStyle = "#1c1b2e"; rr(c, 30, 546, W - 60, 124, 16); c.fill();
  const total = e.collected * unit(e.lang);
  text(c, `PAID ${e.collected}/3`, W / 2, 582, 36, "#8cf2b0", 900);
  text(c, `${e.collected} × ${fmt(e.lang, unit(e.lang))} = ${fmt(e.lang, total)}`, W / 2, 634, 50, "#fff", 900);
  if (e.freeStamp > 0.01) {
    c.save();
    c.translate(W / 2, 330); c.rotate(-0.22); c.globalAlpha = Math.min(1, e.freeStamp);
    c.strokeStyle = "#1f9d55"; c.lineWidth = 14; rr(c, -190, -66, 380, 132, 18); c.stroke();
    text(c, "FREE ENTRY", 0, 0, 82, "#1f9d55", 900);
    c.restore();
  }
}

/* ---- Kabir phone (512x1024) ---- */
export function drawKabirPhone(c: CanvasRenderingContext2D, e: Econ) {
  const W = 512, H = 1024;
  const L = e.lang, u = unit(L);
  c.fillStyle = "#f4f6fb"; c.fillRect(0, 0, W, H);
  c.fillStyle = "#0e7c86"; c.fillRect(0, 0, W, 270);
  text(c, "PayNow  ·  Game Night", 30, 62, 32, "#d9fbff", 700, "left");
  text(c, "COLLECTED", W / 2, 120, 30, "#bff3f7", 800);
  text(c, fmt(L, e.collected * u), W / 2, 192, 110, "#ffffff", 900);
  text(c, e.collected > 0 ? `${e.collected} × ${fmt(L, u)}` : "all refunded", W / 2, 245, 34, "#d9fbff", 700);
  // rows
  for (let i = 0; i < 3; i++) {
    const y = 300 + i * 150;
    const isRef = e.refunded > i;
    const active = e.activeIdx === i && !isRef;
    c.fillStyle = active ? "#fff4d6" : "#fff";
    rr(c, 24, y, W - 48, 128, 22); c.fill();
    c.strokeStyle = active ? "#ff9d00" : "#dde3ee"; c.lineWidth = active ? 5 : 3; c.stroke();
    c.fillStyle = ["#7c4dff", "#ff8a3d", "#ff5fa2"][i];
    c.beginPath(); c.arc(78, y + 64, 32, 0, Math.PI * 2); c.fill();
    text(c, String(i + 1), 78, y + 66, 36, "#fff", 900);
    text(c, `Guest ${i + 1}`, 128, y + 44, 32, "#1c1b2e", 800, "left");
    text(c, fmt(L, u), 128, y + 88, 38, isRef ? "#8a93a6" : "#0e7c86", 900, "left");
    if (isRef) {
      c.fillStyle = "#e6e9f0"; rr(c, 290, y + 34, 190, 60, 30); c.fill();
      text(c, "REFUNDED", 385, y + 65, 27, "#6b7385", 900);
    } else {
      const press = active ? e.pressed : 0;
      c.fillStyle = press > 0.4 ? "#d9540a" : "#ff6b2c";
      const s = 1 - press * 0.06;
      c.save(); c.translate(385, y + 64); c.scale(s, s);
      rr(c, -95, -33, 190, 66, 33); c.fill();
      text(c, "REFUND", 0, 2, 31, "#fff", 900);
      c.restore();
    }
  }
  if (e.refunded >= 3) {
    c.fillStyle = "#e7f8ee"; rr(c, 24, 770, W - 48, 100, 22); c.fill();
    text(c, `✓ ${fmt(L, 3 * u)} returned to 3 guests`, W / 2, 820, 31, "#1f7a45", 800);
  }
  // toast
  if (e.toastIdx >= 0 && e.toastA > 0.01) {
    c.save();
    c.globalAlpha = e.toastA;
    const lift = (1 - e.toastA) * 30;
    c.fillStyle = "#12a150"; rr(c, 26, 880 + lift, W - 52, 112, 26); c.fill();
    text(c, `✓ ${fmt(L, u)} REFUNDED`, W / 2, 920 + lift, 54, "#fff", 900);
    text(c, `Guest ${e.toastIdx + 1}`, W / 2, 966 + lift, 28, "#c8f5da", 700);
    c.restore();
  }
}

/* ---- Guest phone (320x640) ---- */
export function drawGuestPhone(c: CanvasRenderingContext2D, idx: number, e: Econ) {
  const W = 320, H = 640, L = e.lang, u = unit(L);
  const st = e.guestState[idx];
  c.fillStyle = "#f4f6fb"; c.fillRect(0, 0, W, H);
  c.fillStyle = "#4b3fd6"; c.fillRect(0, 0, W, 90);
  text(c, "PayNow", 24, 48, 30, "#fff", 800, "left");
  if (st === "paying") {
    text(c, "Pay to", W / 2, 190, 28, "#6b7385", 700);
    text(c, "Game Night", W / 2, 232, 40, "#1c1b2e", 900);
    text(c, fmt(L, u), W / 2, 330, 100, "#1c1b2e", 900);
    c.fillStyle = "#4b3fd6"; rr(c, 40, 450, W - 80, 86, 43); c.fill();
    text(c, "PAY", W / 2, 494, 42, "#fff", 900);
  } else if (st === "paid") {
    c.fillStyle = "#12a150"; c.beginPath(); c.arc(W / 2, 220, 70, 0, Math.PI * 2); c.fill();
    text(c, "✓", W / 2, 224, 100, "#fff", 900);
    text(c, "PAID", W / 2, 340, 54, "#12a150", 900);
    text(c, fmt(L, u), W / 2, 420, 86, "#1c1b2e", 900);
    text(c, "Game Night entry", W / 2, 490, 26, "#6b7385", 700);
  } else {
    const pop = 1 + (1 - Math.min(1, e.guestFlash[idx] * 4)) * 0.08;
    c.save(); c.translate(W / 2, 260); c.scale(pop, pop);
    c.fillStyle = "#e7f8ee"; rr(c, -140, -150, 280, 300, 28); c.fill();
    c.fillStyle = "#12a150"; c.beginPath(); c.arc(0, -70, 52, 0, Math.PI * 2); c.fill();
    text(c, "✓", 0, -66, 74, "#fff", 900);
    text(c, fmt(L, u), 0, 28, 92, "#0b6b37", 900);
    text(c, "REFUNDED", 0, 100, 46, "#12a150", 900);
    c.restore();
    text(c, "Game Night entry", W / 2, 470, 26, "#6b7385", 700);
  }
}

/* ---- Wall plaque (lease) ---- */
export function drawPlaque(c: CanvasRenderingContext2D) {
  const W = 512, H = 400;
  c.fillStyle = "#2b2118"; c.fillRect(0, 0, W, H);
  c.fillStyle = "#e7c36a"; rr(c, 14, 14, W - 28, H - 28, 18); c.fill();
  c.fillStyle = "#fff8e3"; rr(c, 30, 30, W - 60, H - 60, 12); c.fill();
  text(c, "FLAT 4B", W / 2, 96, 64, "#2b2118", 900);
  c.fillStyle = "#c9b27a"; c.fillRect(70, 140, W - 140, 5);
  text(c, "LEASE HOLDER", W / 2, 206, 44, "#6b5a33", 800);
  text(c, "LEO", W / 2, 292, 100, "#1c3fa8", 900);
}

/* ---- TV game screen (1024x576) ---- */
export function drawTV(c: CanvasRenderingContext2D, t: number) {
  const W = 1024, H = 576;
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#1b2a8a"); g.addColorStop(1, "#7a2aa8");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i < 9; i++) {
    const x = ((i * 140 + t * 20) % (W + 200)) - 100;
    c.beginPath(); c.arc(x, 70 + (i % 3) * 190, 60 + (i % 4) * 14, 0, Math.PI * 2); c.fill();
  }
  text(c, "BLOCK PARTY", W / 2, 110, 100, "#ffe14d", 900);
  text(c, "PRESS START", W / 2, 470, 48 + Math.sin(t * 4) * 2, "#fff", 800);
  const cols = ["#ff4d5e", "#4dd2ff", "#59e07f", "#ffb347"];
  cols.forEach((col, i) => {
    const x = 150 + i * 240;
    c.fillStyle = col; rr(c, x - 80, 200, 160, 190, 22); c.fill();
    c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(x - 40, 240, 80, 80);
    text(c, `P${i + 1}`, x, 355, 48, "#fff", 900);
  });
}
