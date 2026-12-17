import { DialogueCue, SceneSettings } from './stage';
import { ease, prog } from './anim';

export interface OverlayOpts {
  captions: boolean;
  poll: boolean;
  flashback: boolean;
}

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (c.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

const COLORS: Record<string, string> = { leo: '#ffffff', uncle: '#ffd37a', bunty: '#9fe6ff', official: '#c8ffb0' };

/** 2D overlay drawn on top of the 3D frame: flashback tint, captions and the poll. */
export function drawOverlay(c: CanvasRenderingContext2D, W: number, H: number, t: number, dlg: DialogueCue[], settings: SceneSettings, o: OverlayOpts) {
  c.clearRect(0, 0, W, H);
  const u = W / 1080;
  if (o.flashback) {
    const g = c.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.7);
    g.addColorStop(0, 'rgba(255,200,120,0.0)');
    g.addColorStop(1, 'rgba(120,60,10,0.45)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,190,110,0.12)';
    c.fillRect(0, 0, W, H);
    c.font = `800 ${34 * u}px 'Segoe UI', Arial, sans-serif`;
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.beginPath(); c.roundRect(W / 2 - 150 * u, 170 * u, 300 * u, 60 * u, 30 * u); c.fill();
    c.fillStyle = '#ffe2a8'; c.textAlign = 'center';
    c.fillText('FLASHBACK', W / 2, 212 * u);
  }
  if (o.captions) {
    const cue = dlg.find((d) => d.enabled !== false && t >= d.start && t <= d.end);
    if (cue) {
      c.font = `800 ${46 * u}px 'Segoe UI', Arial, sans-serif`;
      c.textAlign = 'center';
      c.lineJoin = 'round';
      const lines = wrap(c, cue.text, W * 0.84);
      const lh = 56 * u;
      // show two lines at a time, advancing with the speech
      const per = 2;
      const total = Math.ceil(lines.length / per);
      const page = Math.min(total - 1, Math.floor(prog(t, cue.start, cue.end) * total));
      const vis = lines.slice(page * per, page * per + per);
      const y0 = H * 0.735 - ((vis.length - 1) * lh) / 2;
      vis.forEach((ln, i) => {
        c.lineWidth = 12 * u;
        c.strokeStyle = 'rgba(0,0,0,0.9)';
        c.strokeText(ln, W / 2, y0 + i * lh);
        c.fillStyle = COLORS[cue.track] || '#fff';
        c.fillText(ln, W / 2, y0 + i * lh);
      });
      c.font = `700 ${22 * u}px 'Segoe UI', Arial, sans-serif`;
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 6 * u; c.strokeStyle = 'rgba(0,0,0,0.8)';
      c.strokeText(cue.speaker, W / 2, y0 - 52 * u);
      c.fillText(cue.speaker, W / 2, y0 - 52 * u);
    }
  }
  if (o.poll && t >= settings.poll.start) {
    const k = ease('back', prog(t, settings.poll.start, settings.poll.start + 0.45));
    c.save();
    c.translate(W / 2, 150 * u);
    c.scale(k, k);
    const pw = 800 * u, ph = 186 * u;
    c.fillStyle = 'rgba(10,12,18,0.82)';
    c.beginPath(); c.roundRect(-pw / 2, -ph / 2, pw, ph, 28 * u); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 3 * u; c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#ffd24a';
    c.font = `900 ${40 * u}px 'Segoe UI', Arial, sans-serif`;
    c.fillText(settings.poll.title, 0, -ph / 2 + 56 * u);
    const bw = 366 * u, bh = 72 * u;
    const btn = (x: number, label: string, col: string) => {
      c.fillStyle = col;
      c.beginPath(); c.roundRect(x - bw / 2, 8 * u, bw, bh, 20 * u); c.fill();
      c.fillStyle = '#fff';
      c.font = `900 ${32 * u}px 'Segoe UI', Arial, sans-serif`;
      c.fillText(label, x, 8 * u + bh / 2 + 11 * u);
    };
    btn(-200 * u, settings.poll.a, '#1f9d55');
    btn(200 * u, settings.poll.b, '#d6452d');
    c.restore();
  }
}
