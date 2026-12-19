import * as THREE from "three";
import { rand } from "../engine/math";

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function canvasTex(w: number, h: number, draw: Draw, repeat: [number, number] = [1, 1], srgb = true): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, light: string, dark: string, maxR = 1.6) {
  const r = rand(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() > 0.5 ? light : dark;
    g.globalAlpha = 0.08 + r() * 0.35;
    const s = 0.4 + r() * maxR;
    g.fillRect(r() * w, r() * h, s, s);
  }
  g.globalAlpha = 1;
}

export function asphalt(repeat: [number, number]) {
  const base: Draw = (g, w, h) => {
    g.fillStyle = "#4a4b4e";
    g.fillRect(0, 0, w, h);
    const r = rand(5);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(${30 + r() * 40},${30 + r() * 40},${34 + r() * 40},0.12)`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 20 + r() * 80, 15 + r() * 60, r() * 3, 0, 7);
      g.fill();
    }
    speckle(g, w, h, 26000, 7, "#b9b6ae", "#16171a", 2.2);
    // hairline cracks
    g.strokeStyle = "rgba(15,15,18,0.55)";
    g.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      let x = r() * w,
        y = r() * h;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 14; k++) {
        x += (r() - 0.4) * 34;
        y += (r() - 0.5) * 22;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  };
  const map = canvasTex(1024, 1024, base, repeat);
  const rough = canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#c8c8c8";
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 12000, 9, "#ffffff", "#8a8a8a", 3);
    },
    repeat,
    false,
  );
  const bump = canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#808080";
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 30000, 11, "#ffffff", "#000000", 2.4);
    },
    repeat,
    false,
  );
  return { map, rough, bump };
}

export function concreteSlabs(repeat: [number, number]) {
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#b3afa6";
      g.fillRect(0, 0, w, h);
      const r = rand(3);
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(${150 + r() * 40},${146 + r() * 40},${138 + r() * 40},0.18)`;
        g.beginPath();
        g.ellipse(r() * w, r() * h, 30 + r() * 80, 30 + r() * 60, 0, 0, 7);
        g.fill();
      }
      speckle(g, w, h, 9000, 4, "#ffffff", "#4f4c46", 1.6);
      g.strokeStyle = "rgba(60,58,54,0.8)";
      g.lineWidth = 3;
      g.strokeRect(0, 0, w, h);
      g.beginPath();
      g.moveTo(w / 2, 0);
      g.lineTo(w / 2, h);
      g.lineWidth = 1.5;
      g.stroke();
    },
    repeat,
  );
}

export function brick(repeat: [number, number], tone = "#9a4e3a") {
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = "#6e675e";
      g.fillRect(0, 0, w, h);
      const r = rand(12);
      const bw = 64,
        bh = 24;
      for (let y = 0; y < h / bh; y++) {
        for (let x = -1; x < w / bw + 1; x++) {
          const off = y % 2 ? bw / 2 : 0;
          const c = new THREE.Color(tone);
          c.offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.12, (r() - 0.5) * 0.08);
          g.fillStyle = "#" + c.getHexString();
          g.fillRect(x * bw + off + 2, y * bh + 2, bw - 4, bh - 4);
        }
      }
      speckle(g, w, h, 5000, 2, "#ffffff", "#000000", 1.5);
    },
    repeat,
  );
}

export function plaster(color: string, repeat: [number, number] = [1, 1]) {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 6000, 21, "#ffffff", "#000000", 1.4);
    },
    repeat,
  );
}

export function woodPlanks(repeat: [number, number], base = "#a9774a", planks = 8, seed = 4) {
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      const r = rand(seed);
      const pw = w / planks;
      for (let i = 0; i < planks; i++) {
        const c = new THREE.Color(base);
        c.offsetHSL((r() - 0.5) * 0.015, 0, (r() - 0.5) * 0.07);
        g.fillStyle = "#" + c.getHexString();
        g.fillRect(i * pw, 0, pw, h);
        g.strokeStyle = "rgba(60,35,15,0.28)";
        for (let k = 0; k < 14; k++) {
          g.lineWidth = 0.6 + r() * 1.2;
          g.beginPath();
          const x = i * pw + r() * pw;
          g.moveTo(x, 0);
          g.bezierCurveTo(x + (r() - 0.5) * 8, h * 0.3, x + (r() - 0.5) * 8, h * 0.6, x + (r() - 0.5) * 6, h);
          g.stroke();
        }
        g.fillStyle = "rgba(30,15,5,0.7)";
        g.fillRect(i * pw, 0, 1.5, h);
        g.fillRect(i * pw, r() * h, pw, 1.5);
      }
    },
    repeat,
  );
}

export function floorTiles(repeat: [number, number], a = "#d8d2c2", b = "#bdb6a4") {
  return canvasTex(
    512,
    512,
    (g, w, h) => {
      const n = 4;
      const r = rand(8);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          g.fillStyle = (x + y) % 2 ? a : b;
          g.fillRect((x * w) / n, (y * h) / n, w / n, h / n);
          g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.05})`;
          g.fillRect((x * w) / n, (y * h) / n, w / n, h / n / 2);
        }
      speckle(g, w, h, 9000, 3, "#ffffff", "#000000", 1.2);
      g.strokeStyle = "rgba(70,65,55,0.7)";
      g.lineWidth = 2;
      for (let i = 0; i <= n; i++) {
        g.beginPath();
        g.moveTo((i * w) / n, 0);
        g.lineTo((i * w) / n, h);
        g.moveTo(0, (i * h) / n);
        g.lineTo(w, (i * h) / n);
        g.stroke();
      }
    },
    repeat,
  );
}

export function carpet(repeat: [number, number], color = "#5a3b36") {
  return canvasTex(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 16000, 31, "#ffffff", "#000000", 1.2);
    },
    repeat,
  );
}

export function signTex(text: string, bg: string, fg: string, w = 512, h = 128, font = "bold 64px Georgia, serif") {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = fg;
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, w / 2, h / 2 + 3);
  });
}

/** A building facade with a window grid and a ground-floor shopfront band. */
export function facade(color: string, floors: number, cols: number, seed: number, brickTone?: string) {
  const W = 512,
    H = 128 * (floors + 1);
  return canvasTex(W, H, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    if (brickTone) {
      const r = rand(seed);
      for (let y = 0; y < h / 16; y++)
        for (let x = 0; x < w / 40; x++) {
          g.fillStyle = `rgba(0,0,0,${r() * 0.1})`;
          g.fillRect(x * 40 + (y % 2 ? 20 : 0), y * 16, 38, 14);
        }
    }
    speckle(g, w, h, 12000, seed, "#ffffff", "#000000", 1.4);
    const r = rand(seed + 5);
    for (let f = 1; f <= floors; f++) {
      for (let c = 0; c < cols; c++) {
        const ww = (w / cols) * 0.5,
          wh = 78;
        const x = (c + 0.5) * (w / cols) - ww / 2,
          y = h - f * 128 - 128 + 28;
        const grad = g.createLinearGradient(x, y, x + ww, y + wh);
        grad.addColorStop(0, "#9fb7c9");
        grad.addColorStop(0.5, "#5e7589");
        grad.addColorStop(1, "#33424f");
        g.fillStyle = "#e8e4da";
        g.fillRect(x - 6, y - 6, ww + 12, wh + 12);
        g.fillStyle = grad;
        g.fillRect(x, y, ww, wh);
        if (r() > 0.55) {
          g.fillStyle = "rgba(240,225,190,0.5)";
          g.fillRect(x, y, ww, wh * 0.45);
        }
        g.fillStyle = "#e8e4da";
        g.fillRect(x + ww / 2 - 2, y, 4, wh);
        g.fillRect(x, y + wh / 2 - 2, ww, 4);
        g.fillStyle = "rgba(0,0,0,0.25)";
        g.fillRect(x - 8, y + wh + 6, ww + 16, 5);
      }
    }
    // ground-floor band
    g.fillStyle = "rgba(30,28,26,0.88)";
    g.fillRect(0, h - 128, w, 128);
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * (w / cols) - w / cols / 2 + 12;
      g.fillStyle = "#26323b";
      g.fillRect(x, h - 112, w / cols - 24, 88);
      g.fillStyle = "rgba(255,230,180,0.2)";
      g.fillRect(x, h - 112, w / cols - 24, 30);
    }
  });
}

export function skyTexture() {
  return canvasTex(
    16,
    256,
    (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "#5f95cf");
      gr.addColorStop(0.55, "#a9cbe8");
      gr.addColorStop(0.85, "#e7ecee");
      gr.addColorStop(1, "#f0e5cf");
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    },
    [1, 1],
  );
}

export function busLettering() {
  return canvasTex(1024, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#101010";
    g.font = "900 92px 'Arial Black', Arial, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("SCHOOL BUS", w / 2, h / 2 + 4);
  });
}

export function lockerBank(cols: number, seed: number, color = "#2f6f93") {
  return canvasTex(
    cols * 128,
    512,
    (g, w, h) => {
      g.fillStyle = "#1b2430";
      g.fillRect(0, 0, w, h);
      const r = rand(seed);
      for (let c = 0; c < cols; c++) {
        for (let row = 0; row < 2; row++) {
          const x = c * 128 + 5,
            y = row * 256 + 5;
          const col = new THREE.Color(color);
          col.offsetHSL((r() - 0.5) * 0.01, 0, (r() - 0.5) * 0.04);
          const grad = g.createLinearGradient(x, y, x + 118, y);
          grad.addColorStop(0, "#" + col.clone().multiplyScalar(0.85).getHexString());
          grad.addColorStop(0.5, "#" + col.getHexString());
          grad.addColorStop(1, "#" + col.clone().multiplyScalar(0.8).getHexString());
          g.fillStyle = grad;
          g.fillRect(x, y, 118, 246);
          g.fillStyle = "rgba(255,255,255,0.18)";
          g.fillRect(x, y, 118, 3);
          g.fillStyle = "rgba(0,0,0,0.35)";
          g.fillRect(x, y + 243, 118, 3);
          // vents
          g.fillStyle = "rgba(0,0,0,0.55)";
          for (let v = 0; v < 6; v++) g.fillRect(x + 22, y + 24 + v * 8, 74, 3.5);
          // handle
          g.fillStyle = "#cfd3d6";
          g.fillRect(x + 92, y + 120, 8, 36);
          g.fillStyle = "#6f757a";
          g.fillRect(x + 92, y + 150, 8, 6);
          // number plate
          g.fillStyle = "#e7e1c9";
          g.fillRect(x + 48, y + 80, 28, 14);
          g.fillStyle = "#222";
          g.font = "bold 11px sans-serif";
          g.textAlign = "center";
          g.fillText(String(100 + c * 2 + row + 1), x + 62, y + 91);
          // stickers
          if (r() > 0.7) {
            g.fillStyle = ["#e5b53a", "#d8573f", "#7bb36a"][Math.floor(r() * 3)];
            g.fillRect(x + 14 + r() * 40, y + 170 + r() * 40, 22, 18);
          }
        }
      }
    },
    [1, 1],
  );
}

export function corkboard(seed: number) {
  return canvasTex(512, 384, (g, w, h) => {
    g.fillStyle = "#b98a58";
    g.fillRect(0, 0, w, h);
    speckle(g, w, h, 14000, seed, "#f1d0a0", "#5e3b1c", 2);
    const r = rand(seed);
    const cols = ["#f7f1d8", "#9fd0ea", "#f2a7b4", "#f6d86a", "#b7e0a4", "#ffffff"];
    for (let i = 0; i < 12; i++) {
      const x = 20 + r() * (w - 140),
        y = 20 + r() * (h - 130);
      g.save();
      g.translate(x + 50, y + 50);
      g.rotate((r() - 0.5) * 0.25);
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(-48, -46, 100, 100);
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.fillRect(-50, -50, 100, 100);
      g.fillStyle = "rgba(40,40,60,0.55)";
      for (let l = 0; l < 6; l++) g.fillRect(-40, -34 + l * 13, 40 + r() * 40, 4);
      g.fillStyle = "#d1322a";
      g.beginPath();
      g.arc(0, -46, 4, 0, 7);
      g.fill();
      g.restore();
    }
  });
}

export function posterTex(seed: number) {
  return canvasTex(256, 320, (g, w, h) => {
    const r = rand(seed);
    g.fillStyle = ["#fdf2c0", "#cfe8f6", "#f9d3dc", "#d8f0c8"][seed % 4];
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = ["#e0564a", "#3a78c2", "#f2b632", "#4aa36a", "#8a5bc2"][Math.floor(r() * 5)];
      g.beginPath();
      g.arc(30 + r() * 200, 60 + r() * 220, 14 + r() * 28, 0, 7);
      g.fill();
    }
    g.fillStyle = "#222";
    g.font = "bold 34px 'Comic Sans MS', sans-serif";
    g.textAlign = "center";
    g.fillText(["Art Week", "Be Kind", "Read!", "Team Spirit"][seed % 4], w / 2, 40);
  });
}

export function cartonTex(color: string, label: string) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath();
    g.arc(w / 2, h * 0.42, 62, 0, 7);
    g.fill();
    g.fillStyle = "#e8742a";
    g.beginPath();
    g.arc(w / 2, h * 0.42, 46, 0, 7);
    g.fill();
    g.fillStyle = "#3a8f3f";
    g.beginPath();
    g.ellipse(w / 2 + 14, h * 0.42 - 44, 14, 7, -0.6, 0, 7);
    g.fill();
    g.fillStyle = "#fff";
    g.font = "900 44px Arial, sans-serif";
    g.textAlign = "center";
    g.fillText(label, w / 2, h * 0.84);
  });
}

export function watchDial(dark: boolean) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = dark ? "#0c0d10" : "#e9ecef";
    g.beginPath();
    g.arc(64, 64, 62, 0, 7);
    g.fill();
    g.strokeStyle = dark ? "#9aa3ad" : "#2a2f35";
    g.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50);
      g.lineTo(64 + Math.sin(a) * 58, 64 - Math.cos(a) * 58);
      g.stroke();
    }
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(64 + 30, 64 - 18);
    g.stroke();
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(64 - 8, 64 - 44);
    g.stroke();
    g.strokeStyle = "#d33";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(64 + 38, 64 + 20);
    g.stroke();
  });
}
