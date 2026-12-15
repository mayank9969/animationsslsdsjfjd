import { Cue, CONFIRM, econ, PAY_T, SPEAKER_NAME, FPS } from "./script";
import { fmt, Lang, unit } from "./textures";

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

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (c.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

const SPK_COLOR: Record<string, string> = { leo: "#6fa0ff", kabir: "#ffc23d", g1: "#c6a6ff", bunty: "#9be04a", g3: "#ff8cc0" };

export interface OverlayOpts { subtitles: boolean; hud: boolean; safeGuides: boolean }

export function drawOverlay(c: CanvasRenderingContext2D, W: number, H: number, frame: number, lang: Lang, cues: Cue[], opts: OverlayOpts) {
  const t = frame / FPS;
  const s = W / 1080;
  c.clearRect(0, 0, W, H);
  c.save();
  c.scale(s, s);
  const w = 1080, h = H / s;

  /* ---------- HUD: collected total ---------- */
  if (opts.hud) {
    const E = econ(t, lang);
    const lastChange = Math.max(PAY_T + 0.3, ...CONFIRM.filter((x) => x <= t));
    const since = t - lastChange;
    const pop = since >= 0 && since < 0.35 && t > 1 ? 1 + Math.sin((since / 0.35) * Math.PI) * 0.1 : 1;
    const x = 64, y = h * 0.105;
    c.save();
    c.translate(x, y); c.scale(pop, pop);
    c.shadowColor = "rgba(0,0,0,0.35)"; c.shadowBlur = 18;
    c.fillStyle = "rgba(14,16,28,0.78)"; rr(c, 0, 0, 392, 112, 26); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = E.collected > 0 ? "rgba(140,242,176,0.9)" : "rgba(255,255,255,0.35)"; c.lineWidth = 3; rr(c, 0, 0, 392, 112, 26); c.stroke();
    c.font = `800 25px ${FONT}`; c.fillStyle = "#b9c0d8"; c.textAlign = "left"; c.textBaseline = "middle";
    c.fillText("KABIR'S COLLECTION", 24, 30);
    c.font = `900 58px ${FONT}`; c.fillStyle = E.collected > 0 ? "#8cf2b0" : "#ffffff";
    c.fillText(fmt(lang, E.collected * unit(lang)), 24, 77);
    c.font = `800 27px ${FONT}`; c.fillStyle = "#b9c0d8"; c.textAlign = "right";
    c.fillText(`${E.collected} × ${fmt(lang, unit(lang))}`, 368, 79);
    c.restore();
  }

  /* ---------- subtitles ---------- */
  if (opts.subtitles) {
    const cue = cues.find((q) => t >= q.start && t <= q.end);
    if (cue) {
      const text = lang === "hi" ? cue.hi : cue.en;
      c.font = `${cue.vo ? "italic 800" : "800"} 50px ${FONT}`;
      const lines = wrap(c, text, 860);
      const lh = 62;
      const bh = lines.length * lh + 58;
      const by = h * 0.735 - bh / 2;
      const a = Math.min(1, (t - cue.start) / 0.12, (cue.end - t) / 0.15);
      c.globalAlpha = Math.max(0, a);
      let bw = 0;
      lines.forEach((l) => { bw = Math.max(bw, c.measureText(l).width); });
      bw += 64;
      c.fillStyle = "rgba(10,10,20,0.66)"; rr(c, (w - bw) / 2, by, bw, bh, 26); c.fill();
      c.textAlign = "center"; c.textBaseline = "middle";
      c.font = `900 24px ${FONT}`;
      c.fillStyle = SPK_COLOR[cue.speaker] ?? "#fff";
      c.fillText(SPEAKER_NAME[cue.speaker] + (cue.vo ? "  (VO)" : ""), w / 2, by + 24);
      c.font = `${cue.vo ? "italic 800" : "800"} 50px ${FONT}`;
      c.fillStyle = "#fff";
      lines.forEach((l, i) => c.fillText(l, w / 2, by + 56 + i * lh + 8));
      c.globalAlpha = 1;
    }
  }

  /* ---------- poll ---------- */
  const pt = (t - 44.35) / 0.6;
  if (pt > 0) {
    const k = Math.min(1, pt);
    const e = 1 - Math.pow(1 - k, 3);
    const q = lang === "hi" ? "Kabir se refund karwana sahi tha?" : "Was Leo right to ask for refunds?";
    const yes = lang === "hi" ? "HAAN" : "YES";
    const no = lang === "hi" ? "NAHI" : "NO";
    const prompt = lang === "hi" ? "Comments mein batao." : "Tell us in the comments.";
    const cw = 900, ch = 430;
    const x = (w - cw) / 2;
    const y = h * 0.585 + (1 - e) * 120;
    c.globalAlpha = e;
    c.shadowColor = "rgba(0,0,0,0.45)"; c.shadowBlur = 36;
    c.fillStyle = "rgba(16,18,34,0.9)"; rr(c, x, y, cw, ch, 44); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = "rgba(255,255,255,0.2)"; c.lineWidth = 3; rr(c, x, y, cw, ch, 44); c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `900 56px ${FONT}`; c.fillStyle = "#fff";
    const ql = wrap(c, q, cw - 100);
    ql.forEach((l, i) => c.fillText(l, w / 2, y + 82 + i * 68 - (ql.length - 1) * 20));
    const by = y + 190;
    const hover = 0.5 + 0.5 * Math.sin(t * 3);
    // yes
    c.fillStyle = "#1fbf6a"; rr(c, x + 50, by, 370, 112, 56); c.fill();
    c.fillStyle = "#e84a5f"; rr(c, x + cw - 420, by, 370, 112, 56); c.fill();
    c.strokeStyle = `rgba(255,255,255,${0.35 + hover * 0.4})`; c.lineWidth = 5;
    rr(c, x + 50, by, 370, 112, 56); c.stroke();
    c.font = `900 56px ${FONT}`; c.fillStyle = "#fff";
    c.fillText(yes, x + 50 + 185, by + 58);
    c.fillText(no, x + cw - 420 + 185, by + 58);
    c.font = `700 36px ${FONT}`; c.fillStyle = "#c8cde6";
    c.fillText(prompt, w / 2, y + ch - 52);
    c.globalAlpha = 1;
  }

  /* ---------- safe-area guides ---------- */
  if (opts.safeGuides) {
    c.strokeStyle = "rgba(0,255,200,0.7)"; c.lineWidth = 3; c.setLineDash([14, 10]);
    c.strokeRect(w * 0.06, h * 0.1, w * 0.88, h * 0.7);
    c.setLineDash([]);
  }
  c.restore();
}
