import * as THREE from 'three';
import { box, canvasTex, mat } from './avatar';

/* ---------------------------------------------------------------- mango juice box */
export function juiceBox() {
  const g = new THREE.Group();
  const tex = canvasTex(128, 192, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ffc93c');
    gr.addColorStop(1, '#ff8f1f');
    c.fillStyle = gr;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff3c4';
    c.beginPath(); c.arc(64, 84, 44, 0, 7); c.fill();
    c.fillStyle = '#ffa41c';
    c.beginPath(); c.ellipse(64, 86, 30, 38, -0.5, 0, 7); c.fill();
    c.fillStyle = '#ffd04a';
    c.beginPath(); c.ellipse(55, 74, 10, 16, -0.5, 0, 7); c.fill();
    c.fillStyle = '#2f9e44';
    c.beginPath(); c.ellipse(78, 46, 18, 8, -0.7, 0, 7); c.fill();
    c.fillStyle = '#b2430c';
    c.font = 'bold 26px sans-serif'; c.textAlign = 'center';
    c.fillText('MANGO', 64, 152);
    c.font = 'bold 14px sans-serif';
    c.fillText('JUICE DRINK', 64, 174);
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, 14);
  });
  const faceM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
  const sideM = mat(0xff9a22, { roughness: 0.55 });
  const body = box(0.085, 0.125, 0.05, [sideM, sideM, mat(0xe8e8e4), sideM, faceM, faceM], g, 0, 0, 0, 0.004);
  body.name = 'juiceBody';
  const strawM = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.4 });
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 8), strawM);
  s1.position.set(0.012, 0.1, 0);
  s1.castShadow = true;
  g.add(s1);
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.045, 8), strawM);
  s2.position.set(0.034, 0.139, 0);
  s2.rotation.z = -1.0;
  g.add(s2);
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.0043, 0.0043, 0.008, 8), mat(0xd23030));
    r.position.set(0.012, 0.075 + i * 0.02, 0);
    g.add(r);
  }
  g.userData.strawTip = new THREE.Object3D();
  g.userData.strawTip.position.set(0.048, 0.147, 0);
  g.add(g.userData.strawTip);
  return g;
}

/* ---------------------------------------------------------------- samosa plate */
export function samosaPlate() {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.014, 28), mat(0xfaf8f2, { roughness: 0.9 }));
  plate.castShadow = plate.receiveShadow = true;
  g.add(plate);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.147, 0.006, 6, 28), mat(0xe9e5da));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.007;
  g.add(rim);
  const sam = mat(0xd89a3a, { roughness: 0.8 });
  const dark = mat(0xa86a22, { roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.045, 3), sam);
    m.position.set(Math.cos(a) * 0.06, 0.035, Math.sin(a) * 0.06);
    m.rotation.set(Math.PI / 2, 0, 0);
    m.rotation.order = 'YXZ';
    m.rotation.y = a * 2;
    m.castShadow = true;
    g.add(m);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), dark);
    tip.position.set(Math.cos(a) * 0.06, 0.06, Math.sin(a) * 0.06);
    g.add(tip);
  }
  const chut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 16), mat(0x4e9a3d));
  chut.position.set(0.0, 0.016, -0.1);
  g.add(chut);
  return g;
}

/* ---------------------------------------------------------------- phone with live screen */
export interface PhoneState {
  page: 'off' | 'lock' | 'home' | 'form' | 'done';
  press: number; // 0..1 submit button press
  fill: number; // 0..1 form fields filled
  t: number;
}
function drawPhone(c: CanvasRenderingContext2D, w: number, h: number, s: PhoneState) {
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#05070a';
  c.fillRect(0, 0, w, h);
  const txt = (t: string, x: number, y: number, size: number, color = '#fff', align: CanvasTextAlign = 'left', weight = 'bold') => {
    c.fillStyle = color;
    c.font = `${weight} ${size}px 'Segoe UI', Arial, sans-serif`;
    c.textAlign = align;
    c.fillText(t, x, y);
  };
  const rr = (x: number, y: number, ww: number, hh: number, r: number, f: string) => {
    c.fillStyle = f;
    c.beginPath();
    c.roundRect(x, y, ww, hh, r);
    c.fill();
  };
  if (s.page === 'off') return;
  if (s.page === 'lock') {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1b2a5c');
    g.addColorStop(1, '#6a3b86');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    txt('11:42', w / 2, 170, 78, '#fff', 'center', '300');
    txt('Tuesday, 14 October', w / 2, 210, 22, '#dfe6ff', 'center', '500');
    rr(w / 2 - 60, h - 40, 120, 6, 3, 'rgba(255,255,255,0.8)');
    txt('Swipe up to unlock', w / 2, h - 60, 18, '#dfe6ff', 'center', '500');
    return;
  }
  c.fillStyle = '#f2f5fa';
  c.fillRect(0, 0, w, h);
  // header
  c.fillStyle = '#1e4fa3';
  c.fillRect(0, 0, w, 96);
  rr(18, 34, 44, 44, 10, '#ffffff');
  txt('R', 40, 68, 32, '#1e4fa3', 'center');
  txt('RailMadad', 76, 68, 34, '#fff');
  if (s.page === 'home') {
    txt('Passenger help & complaints', 20, 150, 22, '#1e2b44', 'left');
    for (let i = 0; i < 3; i++) {
      rr(20, 180 + i * 90, w - 40, 72, 14, '#fff');
      txt(['Register complaint', 'Track complaint', 'Helpline 139'][i], 40, 225 + i * 90, 24, '#1e2b44');
    }
    rr(20, 180, w - 40, 72, 14, '#dfe9ff');
    txt('Register complaint', 40, 225, 24, '#1e4fa3');
    txt('Fictional demo UI', w / 2, h - 18, 14, '#7a869c', 'center', '500');
    return;
  }
  if (s.page === 'form') {
    txt('New complaint', 20, 140, 26, '#1e2b44');
    const field = (label: string, val: string, y: number, on: number) => {
      txt(label, 24, y, 15, '#5b6a86', 'left', '600');
      rr(20, y + 8, w - 40, 54, 10, '#fff');
      c.strokeStyle = '#c9d3e6'; c.lineWidth = 2; c.beginPath(); c.roundRect(20, y + 8, w - 40, 54, 10); c.stroke();
      if (on > 0) txt(val.slice(0, Math.max(1, Math.round(val.length * on))), 36, y + 46, 28, '#102a56');
    };
    field('COACH', 'COACH B3', 168, clamp01(s.fill * 3));
    field('BERTH', 'BERTH 24', 254, clamp01(s.fill * 3 - 1));
    field('ISSUE', 'Berth occupied, no ticket', 340, clamp01(s.fill * 3 - 2));
    const pr = s.press;
    rr(20, 440 + pr * 2, w - 40, 64, 14, pr > 0.5 ? '#c86a07' : '#f08a1c');
    txt('SUBMIT', w / 2, 482 + pr * 2, 30, '#fff', 'center');
    if (pr > 0.05) {
      c.fillStyle = `rgba(255,255,255,${0.25 * pr})`;
      c.beginPath(); c.arc(w / 2 + 40, 472, 30 * pr, 0, 7); c.fill();
    }
    return;
  }
  // done
  c.fillStyle = '#e9f7ee';
  c.fillRect(0, 96, w, h - 96);
  c.fillStyle = '#1fae5b';
  c.beginPath(); c.arc(w / 2, 220, 62, 0, 7); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 14; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(w / 2 - 28, 222); c.lineTo(w / 2 - 6, 246); c.lineTo(w / 2 + 32, 196); c.stroke();
  txt('COMPLAINT', w / 2, 340, 34, '#0f6b3a', 'center');
  txt('SUBMITTED', w / 2, 380, 34, '#0f6b3a', 'center');
  txt('COACH B3 · BERTH 24', w / 2, 430, 22, '#1e2b44', 'center');
  txt('Ref RM-B3-24-0001', w / 2, 462, 18, '#4b5a74', 'center', '500');
  txt('Fictional demo UI', w / 2, h - 18, 14, '#7a869c', 'center', '500');
}
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

export function phone() {
  const g = new THREE.Group();
  const W = 0.1,
    H = 0.205;
  box(W, H, 0.012, mat(0x101216, { roughness: 0.35, metalness: 0.4 }), g, 0, 0, 0, 0.012);
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 0.92, H * 0.95),
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.3 })
  );
  screen.position.z = 0.0065;
  g.add(screen);
  let last = '';
  const api = {
    group: g,
    W,
    H,
    screen,
    /** local position of the submit button on the screen plane */
    submitLocal: new THREE.Vector3(0, H * 0.95 * (0.5 - 482 / 512) , 0.008),
    set(s: PhoneState) {
      const key = s.page + '|' + s.press.toFixed(2) + '|' + s.fill.toFixed(2);
      if (key === last) return;
      last = key;
      drawPhone(ctx, 256, 512, s);
      tex.needsUpdate = true;
    },
  };
  api.set({ page: 'off', press: 0, fill: 0, t: 0 });
  return api;
}

/* ---------------------------------------------------------------- suitcase */
export function suitcase() {
  const g = new THREE.Group();
  const shellTex = canvasTex(128, 192, (c, w, h) => {
    c.fillStyle = '#8f1d2c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#741522'; c.lineWidth = 4;
    for (let x = 10; x < w; x += 18) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    c.fillStyle = '#f3e7c8'; c.fillRect(34, 120, 60, 44);
    c.fillStyle = '#222'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('50 KG', 64, 148);
  });
  const shell = new THREE.MeshStandardMaterial({ map: shellTex, roughness: 0.5 });
  const side = mat(0x7a1624, { roughness: 0.55 });
  box(0.56, 0.8, 0.3, [side, side, side, side, shell, side], g, 0, 0.45, 0, 0.04);
  const metal = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.3, metalness: 0.9 });
  box(0.6, 0.03, 0.32, metal, g, 0, 0.45, 0, 0.005);
  box(0.03, 0.1, 0.04, metal, g, 0.15, 0.85, 0, 0.004);
  box(0.03, 0.1, 0.04, metal, g, -0.15, 0.85, 0, 0.004);
  box(0.36, 0.03, 0.04, mat(0x222222), g, 0, 0.905, 0, 0.012);
  box(0.16, 0.05, 0.04, mat(0x222222), g, -0.28, 0.45, 0.0, 0.012);
  for (const x of [-0.22, 0.22]) box(0.08, 0.07, 0.1, mat(0x222222), g, x, 0.04, -0.08, 0.02);
  const hand = new THREE.Object3D();
  hand.position.set(0, 0.905, 0);
  g.add(hand);
  g.userData.top = hand;
  const side2 = new THREE.Object3D();
  side2.position.set(-0.3, 0.45, 0);
  g.add(side2);
  g.userData.side = side2;
  return g;
}

/* ---------------------------------------------------------------- receipt / paper */
export function receipt() {
  const g = new THREE.Group();
  const tex = canvasTex(128, 192, (c, w, h) => {
    c.fillStyle = '#fbfaf3'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b3202a'; c.fillRect(0, 0, w, 26);
    c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText('PENALTY RECEIPT', w / 2, 18);
    c.fillStyle = '#222'; c.font = 'bold 14px sans-serif'; c.textAlign = 'left';
    c.fillText('COACH B3', 12, 56); c.fillText('BERTH 24', 12, 78);
    c.font = '11px sans-serif'; c.fillStyle = '#555';
    c.fillText('Unauthorised occupation', 12, 100);
    c.fillStyle = '#b3202a'; c.font = 'bold 30px sans-serif'; c.fillText('₹1,000', 12, 144);
    c.fillStyle = '#777'; c.font = '9px sans-serif'; c.fillText('Fictional amount for story', 12, 176);
  });
  const faceM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const edge = mat(0xf2f1e8);
  const m = box(0.11, 0.003, 0.165, [edge, edge, faceM, edge, edge, edge], g, 0, 0, 0, 0);
  m.castShadow = true;
  return g;
}

/* ---------------------------------------------------------------- TTE chart/tablet */
export function chartBoard() {
  const g = new THREE.Group();
  box(0.2, 0.28, 0.02, mat(0x5a3a22), g, 0, 0, 0, 0.008);
  const paper = canvasTex(96, 128, (c, w, h) => {
    c.fillStyle = '#f7f6ee'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#8b94a6'; c.lineWidth = 1;
    for (let y = 14; y < h; y += 10) { c.beginPath(); c.moveTo(4, y); c.lineTo(w - 4, y); c.stroke(); }
    c.fillStyle = '#222'; c.font = 'bold 9px sans-serif'; c.fillText('B3  24  OCC?', 6, 10);
    c.strokeStyle = '#c0272d'; c.lineWidth = 2; c.strokeRect(5, 44, w - 10, 12);
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.24), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }));
  p.position.z = 0.011;
  g.add(p);
  box(0.06, 0.025, 0.02, mat(0xb8bcc4, { metalness: 0.8, roughness: 0.3 }), g, 0, 0.145, 0.01, 0.005);
  return g;
}

/* ---------------------------------------------------------------- iced coffee */
export function icedCoffee() {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.034, 0.14, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xeaf4f8, transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide })
  );
  cup.position.y = 0.0;
  g.add(cup);
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.1, 20), mat(0x7a4a2a, { roughness: 0.4 }));
  liq.position.y = -0.018;
  g.add(liq);
  const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.04, 0.035, 20), mat(0xdcc29a, { roughness: 0.5 }));
  milk.position.y = 0.03;
  g.add(milk);
  for (let i = 0; i < 4; i++) {
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.022), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
    ice.position.set(Math.cos(i * 1.7) * 0.02, 0.045 + (i % 2) * 0.006, Math.sin(i * 1.7) * 0.02);
    ice.rotation.set(i, i * 2, 0);
    g.add(ice);
  }
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 20), mat(0xf4f4f4));
  lid.position.y = 0.075;
  g.add(lid);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 8), mat(0x2f9e5b));
  straw.position.set(0.01, 0.1, 0);
  straw.rotation.z = -0.12;
  g.add(straw);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.038, 0.06, 20, 1, true), mat(0x3b2a1e, { side: THREE.DoubleSide }));
  sleeve.position.y = -0.01;
  g.add(sleeve);
  g.userData.tip = new THREE.Object3D();
  g.userData.tip.position.set(0.0, 0.2, 0);
  g.add(g.userData.tip);
  return g;
}

/* ---------------------------------------------------------------- pillow, blanket, bags */
export function pillow(w = 0.5, d = 0.34, h = 0.1, color = 0xfbfbf7) {
  const g = new THREE.Group();
  const tex = canvasTex(64, 64, (c, ww, hh) => {
    c.fillStyle = '#' + color.toString(16).padStart(6, '0'); c.fillRect(0, 0, ww, hh);
    c.strokeStyle = 'rgba(0,0,0,0.08)'; c.lineWidth = 2; c.strokeRect(3, 3, ww - 6, hh - 6);
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  box(w, h, d, m, g, 0, h / 2, 0, h * 0.42);
  return g;
}
export function blanketFolded(w = 0.5, d = 0.36) {
  const g = new THREE.Group();
  const tex = canvasTex(128, 64, (c, ww, hh) => {
    c.fillStyle = '#efe9d8'; c.fillRect(0, 0, ww, hh);
    c.fillStyle = '#7d1f2c'; c.fillRect(0, 8, ww, 8); c.fillRect(0, hh - 16, ww, 8);
    c.fillStyle = '#2d3f6a'; c.fillRect(0, 20, ww, 3);
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  for (let i = 0; i < 3; i++) box(w, 0.035, d, m, g, 0, 0.0175 + i * 0.035, 0, 0.012);
  return g;
}
export function backpack(color = 0x2c4a6a) {
  const g = new THREE.Group();
  box(0.34, 0.46, 0.2, mat(color), g, 0, 0.23, 0, 0.05);
  box(0.28, 0.2, 0.06, mat(color + 0x0a0a0a), g, 0, 0.14, 0.12, 0.03);
  box(0.12, 0.03, 0.02, mat(0xc8ccd2, { metalness: 0.7 }), g, 0, 0.4, 0.105, 0.005);
  box(0.06, 0.05, 0.04, mat(0x222), g, 0, 0.5, 0, 0.02);
  return g;
}
export function neckPillow() {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 10, 24, Math.PI * 1.55), mat(0x6f7f9a, { roughness: 1 }));
  t.rotation.x = Math.PI / 2;
  t.rotation.z = Math.PI * 1.22;
  t.castShadow = true;
  g.add(t);
  return g;
}
export function sneakers() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    box(0.1, 0.07, 0.24, mat(0xeeeeee), g, s * 0.07, 0.035, 0, 0.03);
    box(0.102, 0.02, 0.245, mat(0x2a6af0), g, s * 0.07, 0.01, 0, 0.01);
  }
  return g;
}
export function boardingPass() {
  const g = new THREE.Group();
  const tex = canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1b4aa8'; c.fillRect(0, 0, w, 40);
    c.fillStyle = '#fff'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('BOARDING PASS', w / 2, 27);
    c.fillStyle = '#111'; c.textAlign = 'left'; c.font = 'bold 15px sans-serif';
    c.fillText('LEO  /  WINDOW', 12, 74);
    c.font = 'bold 52px sans-serif'; c.fillText('12A', 12, 142);
    c.font = 'bold 14px sans-serif'; c.fillStyle = '#555'; c.fillText('ROW 12 · SEAT A', 12, 168);
    for (let i = 0; i < 28; i++) { c.fillStyle = '#111'; c.fillRect(12 + i * 3.8, 192, 1 + (i % 3), 44); }
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  box(0.09, 0.003, 0.18, [mat(0xfff), mat(0xfff), m, mat(0xfff), mat(0xfff), mat(0xfff)], g, 0, 0, 0, 0);
  return g;
}
