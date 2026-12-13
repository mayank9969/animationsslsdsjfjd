import * as THREE from 'three';
import type { Language } from '../lib/dialogue';

/** Local, generated textures: no runtime asset downloads. */
const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const finish = (c: HTMLCanvasElement, repeat?: [number, number]) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
};

function noise(g: CanvasRenderingContext2D, w: number, h: number, amount: number, alpha = 0.05) {
  for (let i = 0; i < amount; i += 1) {
    const v = Math.random() * 60;
    g.fillStyle = `rgba(${v + 15},${v + 8},${v},${Math.random() * alpha})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

export function woodTexture(base = '#5b3520', grain = '#2c170d', repeat: [number, number] = [3, 3]) {
  const c = canvas(1024, 1024);
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 1024);
  const planks = 8;
  for (let p = 0; p < planks; p += 1) {
    const y = (p * 1024) / planks;
    const shade = p % 2 === 0 ? 10 : -8;
    g.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 180 : 0},${shade > 0 ? 110 : 0},${Math.abs(shade) / 150})`;
    g.fillRect(0, y, 1024, 1024 / planks);
    for (let i = 0; i < 55; i += 1) {
      const gy = y + 3 + Math.random() * (1024 / planks - 6);
      const x = Math.random() * 1024;
      const len = 30 + Math.random() * 400;
      g.strokeStyle = grain;
      g.globalAlpha = 0.04 + Math.random() * 0.11;
      g.lineWidth = 0.6 + Math.random() * 2.1;
      g.beginPath();
      g.moveTo(x, gy);
      g.bezierCurveTo(x + len * 0.28, gy - 4, x + len * 0.7, gy + 5, x + len, gy);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(0, y, 1024, 3);
  }
  g.globalAlpha = 0.18;
  for (let k = 0; k < 7; k += 1) {
    const x = Math.random() * 1024;
    const y = Math.random() * 1024;
    g.strokeStyle = '#160b05';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(x, y, 22 + Math.random() * 45, 4 + Math.random() * 9, Math.random(), 0, Math.PI * 2);
    g.stroke();
  }
  g.globalAlpha = 1;
  noise(g, 1024, 1024, 4000, 0.08);
  return finish(c, repeat);
}

export function plasterTexture(repeat: [number, number] = [2, 2]) {
  const c = canvas(512, 512);
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#3b2b23');
  grad.addColorStop(1, '#2a1e19');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i += 1) {
    g.fillStyle = `rgba(255,220,190,${Math.random() * 0.035})`;
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 512, Math.random() * 24, 0, Math.PI * 2);
    g.fill();
  }
  noise(g, 512, 512, 3000, 0.045);
  return finish(c, repeat);
}

export function rugTexture() {
  const c = canvas(512, 512);
  const g = c.getContext('2d')!;
  g.fillStyle = '#6a3b2b';
  g.fillRect(0, 0, 512, 512);
  for (let i = -512; i < 1024; i += 64) {
    g.fillStyle = i % 128 === 0 ? 'rgba(32,20,18,.35)' : 'rgba(214,159,92,.10)';
    g.save();
    g.translate(256, 256);
    g.rotate(Math.PI / 4);
    g.fillRect(i, -420, 28, 840);
    g.restore();
  }
  g.strokeStyle = 'rgba(238,197,136,.22)';
  g.lineWidth = 5;
  g.strokeRect(18, 18, 476, 476);
  g.strokeRect(31, 31, 450, 450);
  noise(g, 512, 512, 6000, 0.15);
  return finish(c, [1, 1]);
}

const wifiGlyph = (g: CanvasRenderingContext2D, cx: number, cy: number, scale: number, color = '#2a211c') => {
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = color;
  g.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    g.lineWidth = scale * 0.09;
    g.beginPath();
    g.arc(0, scale * 0.3, scale * (0.16 + i * 0.16), Math.PI * 1.22, Math.PI * 1.78);
    g.stroke();
  }
  g.fillStyle = color;
  g.beginPath();
  g.arc(0, scale * 0.26, scale * 0.065, 0, Math.PI * 2);
  g.fill();
  g.restore();
};

export function phoneScreen(kind: 'wifi' | 'offer', language: Language = 'hinglish') {
  const c = canvas(420, 820);
  const g = c.getContext('2d')!;
  const english = language === 'english';
  const wifiAmount = english ? '$15' : '₹300';
  const offerAmount = english ? '$40' : '₹2,000';
  const offerValue = english ? '40' : '2000';
  g.fillStyle = kind === 'wifi' ? '#f1e7d2' : '#0e1b2d';
  g.fillRect(0, 0, 420, 820);
  if (kind === 'wifi') {
    g.fillStyle = '#1c1916';
    g.font = '600 27px system-ui, sans-serif';
    g.fillText('9:41', 32, 54);
    g.textAlign = 'right';
    g.fillText('◒  ◔  100%', 388, 54);
    g.textAlign = 'left';
    g.fillStyle = '#d6b17b';
    g.fillRect(0, 82, 420, 250);
    wifiGlyph(g, 210, 196, 190, '#2b211a');
    g.fillStyle = '#2b211a';
    g.font = '700 24px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('WIFI — OCTOBER', 210, 300);
    g.fillStyle = '#24201b';
    g.font = '500 22px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText('Shared room connection', 35, 390);
    g.fillStyle = '#84725f';
    g.font = '400 18px system-ui, sans-serif';
    g.fillText('Leo · pending', 35, 424);
    g.fillStyle = '#1d1915';
    g.font = '800 104px system-ui, sans-serif';
    g.fillText(wifiAmount, 33, 560);
    g.fillStyle = '#877566';
    g.font = '500 20px system-ui, sans-serif';
    g.fillText('AMOUNT DUE', 36, 597);
    g.strokeStyle = 'rgba(38,31,25,.2)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(35, 640);
    g.lineTo(385, 640);
    g.stroke();
    g.fillStyle = '#48705b';
    g.font = '600 19px system-ui, sans-serif';
    g.fillText('INTERNET  ·  UNPAID', 35, 681);
    g.fillStyle = '#1c1916';
    g.font = '600 25px system-ui, sans-serif';
    g.fillText('Settle balance', 35, 750);
    g.strokeStyle = '#1c1916';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(270, 742);
    g.lineTo(385, 742);
    g.stroke();
  } else {
    g.fillStyle = '#79a7ff';
    g.font = '600 24px system-ui, sans-serif';
    g.fillText('CALCULATOR', 28, 52);
    g.textAlign = 'right';
    g.fillStyle = 'rgba(209,226,255,.65)';
    g.font = '500 20px system-ui, sans-serif';
    g.fillText('AC', 390, 52);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(129,169,231,.16)';
    g.fillRect(25, 85, 370, 265);
    g.fillStyle = '#7793b6';
    g.font = '500 24px system-ui, sans-serif';
    g.fillText('OFFER FOR TABLET', 48, 123);
    g.fillStyle = '#f4f7ff';
    g.font = '700 118px system-ui, sans-serif';
    g.fillText(offerValue, 47, 250);
    g.fillStyle = '#a9c7f4';
    g.font = '600 34px system-ui, sans-serif';
    g.fillText(offerAmount, 49, 307);
    const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '='];
    keys.forEach((key, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 28 + col * 122;
      const y = 386 + row * 103;
      g.fillStyle = key === '=' ? '#e5b261' : 'rgba(150,185,238,.12)';
      g.beginPath();
      g.roundRect(x, y, 108, 84, 18);
      g.fill();
      g.fillStyle = key === '=' ? '#1a2432' : '#ecf3ff';
      g.font = '600 40px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(key, x + 54, y + 55);
      g.textAlign = 'left';
    });
    g.fillStyle = 'rgba(227,241,255,.55)';
    g.font = '500 16px system-ui, sans-serif';
    g.fillText('PRICE HELD · 1 TABLET', 30, 802);
  }
  return finish(c);
}

export function shoeSticker(price = '15,000', language: Language = 'hinglish') {
  const c = canvas(512, 384);
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4eddc';
  g.beginPath();
  g.roundRect(4, 4, 504, 376, 18);
  g.fill();
  g.strokeStyle = '#d6c9b2';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#c8b99e';
  g.font = '600 19px system-ui, sans-serif';
  g.fillText('LEO’S / PRIVATE PAIR', 28, 42);
  g.fillStyle = '#b8322d';
  g.beginPath();
  g.moveTo(80, 205);
  g.lineTo(160, 115);
  g.lineTo(196, 127);
  g.lineTo(245, 96);
  g.quadraticCurveTo(292, 74, 316, 102);
  g.lineTo(330, 142);
  g.lineTo(408, 188);
  g.quadraticCurveTo(442, 210, 428, 240);
  g.lineTo(112, 240);
  g.quadraticCurveTo(64, 240, 80, 205);
  g.fill();
  g.fillStyle = '#f7f1e4';
  g.fillRect(93, 210, 324, 23);
  g.strokeStyle = '#b8322d';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(164, 122);
  g.lineTo(181, 93);
  g.moveTo(204, 124);
  g.lineTo(218, 91);
  g.stroke();
  g.fillStyle = '#bd3a32';
  g.font = '800 22px system-ui, sans-serif';
  g.fillText('COBALT COURT', 28, 291);
  g.fillStyle = '#26211b';
  g.font = '800 58px system-ui, sans-serif';
  g.fillText(`${language === 'english' ? '$' : '₹'}${price}`, 28, 351);
  g.fillStyle = '#786c5c';
  g.font = '600 16px system-ui, sans-serif';
  g.fillText('NOT FOR SALE', 338, 350);
  return finish(c);
}

export function shoeBoxLabel() {
  const c = canvas(512, 256);
  const g = c.getContext('2d')!;
  g.fillStyle = '#2b2320';
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#c23f37';
  g.fillRect(22, 22, 28, 212);
  g.fillStyle = '#efe8da';
  g.font = '800 46px system-ui, sans-serif';
  g.fillText('COBALT COURT', 82, 91);
  g.fillStyle = '#b8aca0';
  g.font = '600 19px system-ui, sans-serif';
  g.fillText('RED HIGH-TOP / M-9', 84, 128);
  g.strokeStyle = '#9d8f82';
  g.lineWidth = 2;
  g.strokeRect(84, 151, 108, 62);
  for (let i = 0; i < 14; i += 1) {
    g.fillStyle = '#e8e0d2';
    g.fillRect(90 + i * 7, 157, i % 2 ? 2 : 4, 50);
  }
  g.fillStyle = '#d9cfc1';
  g.font = '500 17px system-ui, sans-serif';
  g.fillText('SNEAKERS / LEO', 82, 241);
  return finish(c);
}

export function routerLabel() {
  const c = canvas(256, 128);
  const g = c.getContext('2d')!;
  g.fillStyle = '#e6ddcc';
  g.fillRect(0, 0, 256, 128);
  wifiGlyph(g, 128, 52, 95, '#302821');
  g.fillStyle = '#302821';
  g.font = '700 20px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('DORM NET', 128, 108);
  return finish(c);
}

export type MoneyDenomination = 5 | 10 | 50 | 100 | 200 | 500 | 1000 | 2000;

export function moneyTexture(value: MoneyDenomination, language: Language = 'hinglish') {
  const c = canvas(640, 300);
  const g = c.getContext('2d')!;
  const english = language === 'english';
  const theme: Record<number, string[]> = english
    ? {
        5: ['#b9a789', '#66513b'],
        10: ['#9da88e', '#4c5b42'],
        50: ['#9ba7b5', '#4b5b70'],
      }
    : {
        100: ['#b6a2c2', '#6b4c7c'],
        200: ['#d5b85b', '#7f6221'],
        500: ['#9c9b74', '#57562f'],
        1000: ['#d7a067', '#85512a'],
        2000: ['#d9afc4', '#8b486c'],
      };
  const symbol = english ? '$' : '₹';
  const issuer = english ? 'UNITED STATES OF AMERICA' : 'RESERVE BANK OF INDIA';
  g.fillStyle = theme[value][0];
  g.fillRect(0, 0, 640, 300);
  g.strokeStyle = theme[value][1];
  g.lineWidth = 6;
  g.strokeRect(12, 12, 616, 276);
  g.globalAlpha = 0.28;
  for (let i = 0; i < 12; i += 1) {
    g.strokeStyle = theme[value][1];
    g.lineWidth = 1.3;
    g.beginPath();
    g.ellipse(236, 150, 30 + i * 12, 120 - i * 3, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = '#2b2722';
  g.font = '800 92px system-ui, sans-serif';
  g.fillText(`${value}`, 44, 186);
  g.font = '700 25px system-ui, sans-serif';
  g.fillText(issuer, 48, 224);
  g.font = '600 16px system-ui, sans-serif';
  g.fillText(`${symbol}${value}`, 510, 258);
  g.fillStyle = theme[value][1];
  g.beginPath();
  g.arc(520, 106, 50, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = theme[value][0];
  g.font = '800 38px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(symbol, 520, 119);
  g.textAlign = 'left';
  return finish(c);
}

export function notesCover(language: Language = 'hinglish') {
  const c = canvas(512, 700);
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9c9ae';
  g.fillRect(0, 0, 512, 700);
  g.fillStyle = '#2a211a';
  g.font = '800 54px system-ui, sans-serif';
  g.fillText('MAIN AISLE', 34, 86);
  g.font = '500 20px system-ui, sans-serif';
  g.fillStyle = '#6d5c49';
  g.fillText(language === 'english' ? 'THE $15 WI-FI BILL' : 'THE ₹300 WI-FI BILL', 34, 122);
  g.strokeStyle = '#9c876d';
  g.beginPath();
  g.moveTo(34, 146);
  g.lineTo(478, 146);
  g.stroke();
  g.fillStyle = '#756653';
  g.font = '500 17px system-ui, sans-serif';
  [
    language === 'english' ? 'LEO / ADAM / RYAN' : 'LEO / AMAN / ROHIT',
    'DORM 4B · 21:14',
    'TABLE READ',
    'SILENT PASS',
    '47 SEC / 30 FPS',
  ].forEach((line, i) => g.fillText(line, 34, 188 + i * 34));
  g.fillStyle = '#1f1a15';
  g.font = '800 360px system-ui, sans-serif';
  g.fillText('4', 62, 500);
  g.globalAlpha = 0.2;
  g.font = '800 82px system-ui, sans-serif';
  g.fillText('MAIN AISLE', 186, 488);
  g.globalAlpha = 1;
  return finish(c);
}

export function leafTexture() {
  const c = canvas(256, 256);
  const g = c.getContext('2d')!;
  g.fillStyle = '#334e31';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#21361f';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(128, 22);
  g.quadraticCurveTo(95, 130, 128, 242);
  g.stroke();
  for (let i = 0; i < 6; i += 1) {
    g.beginPath();
    g.moveTo(128, 45 + i * 30);
    g.quadraticCurveTo(70, 39 + i * 32, 38, 57 + i * 30);
    g.moveTo(128, 45 + i * 30);
    g.quadraticCurveTo(184, 39 + i * 32, 218, 57 + i * 30);
    g.stroke();
  }
  return finish(c);
}
