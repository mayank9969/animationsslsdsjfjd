import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { LABEL_LINES } from "../data/timeline";

/* ------------------------------------------------------------------ *
 *  Roblox-style apartment built from plastic "parts", studs, decals.
 *  Units: studs. Back wall z=-14, front wall (door) z=+14, floor y=0.
 * ------------------------------------------------------------------ */

export const L = {
  ISL_TOP: 3.0,
  ISL_X: [0.5, 8.5] as [number, number],
  ISL_Z: [-5, -2] as [number, number],
  BOX_REST: new THREE.Vector3(4.9, 3.0, -3.5),
  MIRROR_X: 1.0,
  FRIDGE_X: [14.25, 17.75] as [number, number],
  DOOR_X: 0,
  DOOR_Z: 14.5,
};

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function std(color: number, rough = 0.6, metal = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

function slab(parent: THREE.Object3D, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function rbox(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, r = 0.06) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/* ----------------------------- textures ---------------------------- */
function studTex(base: string, hi: string) {
  const t = canvasTex(64, 64, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 64, 64);
    c.fillStyle = "rgba(0,0,0,0.18)";
    c.beginPath();
    c.arc(34, 36, 17, 0, 7);
    c.fill();
    c.fillStyle = hi;
    c.beginPath();
    c.arc(32, 32, 16, 0, 7);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.35)";
    c.beginPath();
    c.arc(27, 27, 6, 0, 7);
    c.fill();
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function woodTex() {
  const t = canvasTex(512, 512, (c) => {
    const cols = ["#c9975f", "#c18d56", "#d3a46c", "#bb8650"];
    for (let i = 0; i < 8; i++) {
      c.fillStyle = cols[i % 4];
      c.fillRect(0, i * 64, 512, 64);
      c.fillStyle = "rgba(90,55,20,0.18)";
      c.fillRect(0, i * 64, 512, 3);
      for (let j = 0; j < 6; j++) {
        c.fillRect(((i * 97 + j * 173) % 512), i * 64 + 8 + ((j * 13) % 40), 70 + j * 12, 2);
      }
      c.fillStyle = "rgba(90,55,20,0.28)";
      c.fillRect(((i * 211) % 512), i * 64, 3, 64);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 3.5);
  return t;
}

function tileTex() {
  const t = canvasTex(256, 256, (c) => {
    c.fillStyle = "#f6f3ec";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = "#cfc8b8";
    c.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      c.beginPath();
      c.moveTo(i * 64, 0);
      c.lineTo(i * 64, 256);
      c.moveTo(0, i * 64);
      c.lineTo(256, i * 64);
      c.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function parchmentTex() {
  return canvasTex(512, 512, (c) => {
    c.fillStyle = "#e8d6a6";
    c.fillRect(0, 0, 512, 512);
    // grease spots
    for (let i = 0; i < 26; i++) {
      const x = (i * 197) % 512;
      const y = (i * 311) % 512;
      const g = c.createRadialGradient(x, y, 4, x, y, 40 + (i % 5) * 14);
      g.addColorStop(0, "rgba(160,110,40,0.55)");
      g.addColorStop(1, "rgba(160,110,40,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 512);
    }
    // sauce smears
    c.strokeStyle = "#c4121a";
    c.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      c.lineWidth = 16 + (i % 3) * 10;
      c.beginPath();
      c.moveTo(60 + i * 60, 80 + ((i * 53) % 120));
      c.bezierCurveTo(120 + i * 40, 200, 40 + i * 50, 320, 180 + i * 40, 440);
      c.stroke();
    }
    c.fillStyle = "#e0161e";
    for (let i = 0; i < 14; i++) {
      c.beginPath();
      c.arc((i * 151) % 512, (i * 233) % 512, 8 + (i % 4) * 7, 0, 7);
      c.fill();
    }
    // chili seeds
    c.fillStyle = "#ffe9a8";
    for (let i = 0; i < 40; i++) c.fillRect((i * 71) % 512, (i * 127) % 512, 4, 3);
  });
}

function lidTex() {
  return canvasTex(768, 512, (c) => {
    c.fillStyle = "#111116";
    c.fillRect(0, 0, 768, 512);
    // flame ring
    c.fillStyle = "#ff3b1f";
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(60 + i * 80, 500);
      c.quadraticCurveTo(40 + i * 80, 400, 70 + i * 80, 340);
      c.quadraticCurveTo(80 + i * 80, 400, 110 + i * 80, 330);
      c.quadraticCurveTo(140 + i * 80, 420, 120 + i * 80, 500);
      c.fill();
    }
    c.fillStyle = "#ffb000";
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(75 + i * 80, 500);
      c.quadraticCurveTo(65 + i * 80, 440, 85 + i * 80, 410);
      c.quadraticCurveTo(95 + i * 80, 450, 110 + i * 80, 500);
      c.fill();
    }
    // pepper icon
    c.save();
    c.translate(384, 150);
    c.rotate(-0.5);
    c.fillStyle = "#e6162a";
    c.beginPath();
    c.moveTo(-90, -20);
    c.quadraticCurveTo(0, -70, 100, 10);
    c.quadraticCurveTo(40, 40, -90, 30);
    c.fill();
    c.fillStyle = "#2fbf4a";
    c.fillRect(-120, -34, 46, 40);
    c.restore();
    c.fillStyle = "#ffffff";
    c.font = "900 84px 'Arial Black', Impact, sans-serif";
    c.textAlign = "center";
    c.fillText("BURGER", 384, 290);
    c.fillStyle = "#ff3b1f";
    c.font = "900 92px 'Arial Black', Impact, sans-serif";
    c.fillText("CHALLENGE", 384, 380);
  });
}

export function labelTex(lines: { header: string; l1: string; l2: string; l3: string }) {
  return canvasTex(1300, 750, (c) => {
    c.fillStyle = "#f6ff1a";
    c.fillRect(0, 0, 1300, 750);
    // hazard stripes
    const stripes = (y: number) => {
      c.save();
      c.beginPath();
      c.rect(0, y, 1300, 90);
      c.clip();
      c.fillStyle = "#111";
      for (let x = -200; x < 1500; x += 90) {
        c.beginPath();
        c.moveTo(x, y + 90);
        c.lineTo(x + 45, y + 90);
        c.lineTo(x + 135, y);
        c.lineTo(x + 90, y);
        c.fill();
      }
      c.restore();
    };
    stripes(0);
    stripes(660);
    c.lineWidth = 16;
    c.strokeStyle = "#111";
    c.strokeRect(8, 8, 1284, 734);
    const fit = (text: string, y: number, size: number, color: string) => {
      let s = size;
      c.font = `900 ${s}px 'Arial Black', Impact, sans-serif`;
      while (c.measureText(text).width > 1180 && s > 20) {
        s -= 2;
        c.font = `900 ${s}px 'Arial Black', Impact, sans-serif`;
      }
      c.fillStyle = color;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(text, 650, y);
    };
    // header plate
    c.fillStyle = "#e60023";
    c.fillRect(380, 112, 540, 96);
    fit(lines.header, 162, 74, "#ffffff");
    fit(lines.l1, 290, 104, "#111111");
    fit(lines.l2, 410, 104, "#111111");
    c.fillStyle = "#111";
    c.fillRect(70, 484, 1160, 150);
    fit(lines.l3, 560, 84, "#f6ff1a");
  });
}

function milkTex() {
  return canvasTex(512, 640, (c) => {
    c.fillStyle = "#f4f9ff";
    c.fillRect(0, 0, 512, 640);
    c.fillStyle = "#1c5fd0";
    c.fillRect(0, 0, 512, 130);
    c.fillRect(0, 540, 512, 100);
    c.fillStyle = "#e3262e";
    c.beginPath();
    c.roundRect(40, 160, 432, 190, 40);
    c.fill();
    c.fillStyle = "#fff";
    c.font = "900 150px 'Arial Black', Impact, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("AMUL", 256, 258);
    c.fillStyle = "#1c5fd0";
    c.font = "900 130px 'Arial Black', Impact, sans-serif";
    c.fillText("MILK", 256, 440);
    c.fillStyle = "#fff";
    c.font = "900 56px 'Arial Black', Impact, sans-serif";
    c.fillText("CHILLED", 256, 68);
    c.font = "900 44px 'Arial Black', Impact, sans-serif";
    c.fillText("TAAZA • 1 LITRE", 256, 592);
    c.fillStyle = "rgba(170,215,255,0.8)";
    for (let i = 0; i < 28; i++) {
      c.beginPath();
      c.arc((i * 97) % 512, 140 + ((i * 53) % 480), 4 + (i % 3) * 3, 0, 7);
      c.fill();
    }
  });
}

/* ----------------------------- the world --------------------------- */
export interface World {
  group: THREE.Group;
  mirrorGroup: THREE.Group;
  box: THREE.Group;
  lid: THREE.Group;
  label: THREE.Mesh;
  labelBase: Float32Array;
  wrapper: THREE.Mesh;
  bottle: THREE.Group;
  bottleMirror: THREE.Group;
  milk: THREE.Group;
  phone: THREE.Group;
  fridgeDoor: THREE.Group;
  fridgeLight: THREE.PointLight;
  fridgeGlow: THREE.MeshStandardMaterial;
  doorGroup: THREE.Group;
  thumb: THREE.Mesh;
  sweat: THREE.Mesh[];
  steam: THREE.Mesh[];
  mist: THREE.Mesh[];
  key: THREE.DirectionalLight;
  hallLight: THREE.PointLight;
  updateLabelTexture: () => void;
  labelMat: THREE.MeshStandardMaterial;
}

export function buildWorld(scene: THREE.Scene): World {
  const g = new THREE.Group();
  scene.add(g);
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.z = -28;
  mirrorGroup.scale.z = -1;
  scene.add(mirrorGroup);

  // ---------- materials
  const wallM = std(0xf1e4cf, 0.85);
  const wallAccent = std(0x2aa6a0, 0.8);
  const trim = std(0xffffff, 0.6);
  const ceilM = std(0xfaf6ee, 0.9);
  const darkWood = std(0x5a3b26, 0.6);
  const white = std(0xf5f5f2, 0.45);
  const steel = std(0xc9d1d8, 0.35, 0.6);
  const floorM = new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.6 });
  const tileM = new THREE.MeshStandardMaterial({ map: tileTex(), roughness: 0.35 });
  tileM.map!.repeat.set(7, 1.2);

  // ---------- floor / ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 28), floorM);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  g.add(floor);
  const ceil = slab(g, -22, 22, 14, 14.6, -14, 14, ceilM, false);
  ceil.receiveShadow = false;
  for (const x of [-12, 0, 12]) {
    for (const z of [-6, 6]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, 2), new THREE.MeshBasicMaterial({ color: 0xfff6e0 }));
      panel.position.set(x, 13.9, z);
      g.add(panel);
    }
  }

  // ---------- walls
  // back wall with mirror opening
  const mx0 = L.MIRROR_X - 2.5;
  const mx1 = L.MIRROR_X + 2.5;
  slab(g, -22, mx0, 0, 14, -15, -14, wallM);
  slab(g, mx1, 22, 0, 14, -15, -14, wallM);
  slab(g, mx0, mx1, 0, 2.6, -15, -14, wallM);
  slab(g, mx0, mx1, 9.4, 14, -15, -14, wallM);
  // mirror recess (the "reflection room")
  const recessM = std(0x2b3b4a, 0.8);
  slab(g, mx0, mx1, 0, 0.1, -23, -15, std(0x3b4f63, 0.4));
  slab(g, mx0 - 0.4, mx0, 0, 14, -23, -15, recessM);
  slab(g, mx1, mx1 + 0.4, 0, 14, -23, -15, recessM);
  slab(g, mx0, mx1, 9.4, 9.6, -23, -15, recessM);
  slab(g, mx0, mx1, 0, 14, -23.2, -23, std(0x4b6e8a, 0.9));
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 6.8),
    new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.16, roughness: 0.02, metalness: 0.0, clearcoat: 1, depthWrite: false })
  );
  glass.position.set(L.MIRROR_X, 6, -14.05);
  g.add(glass);
  const frameM = std(0x1b1d22, 0.5);
  slab(g, mx0 - 0.3, mx1 + 0.3, 9.4, 9.9, -14.4, -13.8, frameM);
  slab(g, mx0 - 0.3, mx1 + 0.3, 2.1, 2.6, -14.4, -13.8, frameM);
  slab(g, mx0 - 0.3, mx0, 2.1, 9.9, -14.4, -13.8, frameM);
  slab(g, mx1, mx1 + 0.3, 2.1, 9.9, -14.4, -13.8, frameM);
  // console table under mirror
  rbox(g, 5.4, 0.25, 0.9, darkWood, L.MIRROR_X, 2.0, -13.4);
  for (const dx of [-2.5, 2.5]) rbox(g, 0.3, 2.0, 0.7, darkWood, L.MIRROR_X + dx, 1.0, -13.4);
  rbox(g, 1.0, 0.5, 0.6, std(0x2fbf4a, 0.7), L.MIRROR_X + 1.8, 2.4, -13.4);
  // backsplash tiles in kitchen + accent wall
  slab(g, 5, 22, 3.0, 7, -14, -13.9, tileM);
  slab(g, -22, -4, 0, 14, -14, -13.9, wallAccent, false);

  // left / right walls
  slab(g, -23, -22, 0, 14, -14, 14, wallM);
  const rightWall = new THREE.Group();
  g.add(rightWall);
  slab(rightWall, 22, 23, 0, 14, -14, -4, wallM);
  slab(rightWall, 22, 23, 0, 14, 8, 14, wallM);
  slab(rightWall, 22, 23, 0, 3.5, -4, 8, wallM);
  slab(rightWall, 22, 23, 11, 14, -4, 8, wallM);
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 8),
    new THREE.MeshBasicMaterial({
      map: canvasTex(512, 300, (c) => {
        const gr = c.createLinearGradient(0, 0, 0, 300);
        gr.addColorStop(0, "#1c2a6b");
        gr.addColorStop(0.7, "#ff8a5c");
        gr.addColorStop(1, "#ffcf7a");
        c.fillStyle = gr;
        c.fillRect(0, 0, 512, 300);
        c.fillStyle = "#2a2342";
        for (let i = 0; i < 14; i++) c.fillRect(i * 38, 300 - 60 - ((i * 47) % 110), 30, 200);
        c.fillStyle = "#ffe08a";
        for (let i = 0; i < 70; i++) c.fillRect((i * 53) % 512, 200 + ((i * 29) % 90), 4, 5);
      }),
    })
  );
  sky.position.set(22.6, 7.2, 2);
  sky.rotation.y = -Math.PI / 2;
  g.add(sky);
  const winFrame = std(0xffffff, 0.5);
  slab(g, 21.6, 22.2, 3.4, 3.7, -4.2, 8.2, winFrame);
  slab(g, 21.6, 22.2, 10.8, 11.1, -4.2, 8.2, winFrame);
  slab(g, 21.6, 22.2, 3.4, 11.1, 1.8, 2.2, winFrame);

  // front wall with door opening
  slab(g, -22, -2.5, 0, 14, 14, 15, wallM);
  slab(g, 2.5, 22, 0, 14, 14, 15, wallM);
  slab(g, -2.5, 2.5, 7.6, 14, 14, 15, wallM);
  // door frame
  slab(g, -2.85, -2.5, 0, 7.9, 13.8, 15.2, trim);
  slab(g, 2.5, 2.85, 0, 7.9, 13.8, 15.2, trim);
  slab(g, -2.85, 2.85, 7.6, 7.95, 13.8, 15.2, trim);
  // baseboards
  slab(g, -22, 22, 0, 0.4, -14, -13.8, trim, false);
  slab(g, -22, -2.85, 0, 0.4, 13.8, 14, trim, false);
  slab(g, 2.85, 22, 0, 0.4, 13.8, 14, trim, false);

  // hallway outside
  const hallM = std(0xd8d2e6, 0.85);
  slab(g, -7, 7, -0.2, 0, 15, 26, std(0x6e5a82, 0.6));
  slab(g, -7.4, -7, 0, 14, 15, 26, hallM);
  slab(g, 7, 7.4, 0, 14, 15, 26, hallM);
  slab(g, -7, 7, 0, 14, 26, 26.4, hallM);
  slab(g, -7, 7, 13.6, 14, 15, 26, ceilM, false);
  const nd = rbox(g, 4, 7.4, 0.3, std(0x3a5ea8, 0.6), -4.5, 3.7, 25.7, 0.05);
  nd.castShadow = false;
  rbox(g, 0.4, 0.4, 0.3, std(0xffd24a, 0.3, 0.8), -3.2, 3.6, 25.4);
  const hallLight = new THREE.PointLight(0xdfe8ff, 80, 22, 1.6);
  hallLight.position.set(0, 9.5, 19.5);
  g.add(hallLight);
  // door slab
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-2.5, 0, L.DOOR_Z);
  g.add(doorGroup);
  rbox(doorGroup, 5, 7.5, 0.5, std(0xb7743c, 0.55), 2.5, 3.75, 0, 0.05);
  rbox(doorGroup, 3.4, 2.4, 0.08, std(0xa0642f, 0.55), 2.5, 5.4, -0.26, 0.03);
  rbox(doorGroup, 3.4, 2.4, 0.08, std(0xa0642f, 0.55), 2.5, 2.2, -0.26, 0.03);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), std(0xe8c35a, 0.25, 0.9));
  knob.position.set(4.3, 3.6, -0.5);
  knob.castShadow = true;
  doorGroup.add(knob);
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.12), std(0xe8c35a, 0.25, 0.9));
  thumb.position.set(4.0, 4.5, -0.34);
  doorGroup.add(thumb);

  // ---------- kitchen run on the back wall
  const cabM = std(0xfaf8f2, 0.5);
  const cabAcc = std(0x2aa6a0, 0.5);
  slab(g, 6, 14.25, 0, 2.8, -14, -11.5, cabM);
  for (let i = 0; i < 4; i++) rbox(g, 1.9, 2.2, 0.08, cabAcc, 7.1 + i * 2.05, 1.4, -11.46, 0.04);
  slab(g, 5.8, 14.25, 2.8, 3.0, -14, -11.3, darkWood);
  slab(g, 6, 14.25, 6.2, 9.6, -14, -12.7, cabM);
  for (let i = 0; i < 4; i++) rbox(g, 1.9, 3.0, 0.08, cabAcc, 7.1 + i * 2.05, 7.9, -12.66, 0.04);
  rbox(g, 1.1, 0.8, 0.9, std(0xd8332a, 0.4), 7.5, 3.4, -13.0);
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 1.1, 18), steel);
  kettle.position.set(12.4, 3.55, -13.0);
  kettle.castShadow = true;
  g.add(kettle);
  rbox(g, 1.8, 0.5, 1.0, std(0xf3c21f, 0.5), 9.6, 3.25, -12.7);

  // ---------- island
  const islBase = std(0xfaf8f2, 0.5);
  slab(g, 0.7, 8.3, 0, 2.8, -4.8, -2.2, islBase);
  for (let i = 0; i < 3; i++) rbox(g, 2.3, 2.2, 0.08, cabAcc, 1.95 + i * 2.55, 1.4, -2.17, 0.04);
  const topTex = studTex("#8c5a34", "#a46c3f");
  topTex.repeat.set(8, 3);
  const islTop = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.2, 3.6), [
    std(0x8c5a34, 0.5), std(0x8c5a34, 0.5), new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.45 }), std(0x8c5a34, 0.5), std(0x8c5a34, 0.5), std(0x8c5a34, 0.5),
  ]);
  islTop.position.set(4.5, 2.9, -3.5);
  islTop.castShadow = true;
  islTop.receiveShadow = true;
  g.add(islTop);
  // pendant lamps
  for (const x of [1.8, 4.5, 7.2]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4, 6), std(0x111111));
    cord.position.set(x, 12, -3.5);
    g.add(cord);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.95, 0.8, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xff6a3d, roughness: 0.4, side: THREE.DoubleSide }));
    shade.position.set(x, 9.8, -3.5);
    g.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff1c2 }));
    bulb.position.set(x, 9.6, -3.5);
    g.add(bulb);
  }
  const pendant = new THREE.PointLight(0xffdca0, 35, 20, 1.5);
  pendant.position.set(4.5, 9, -2.5);
  g.add(pendant);
  // fruit bowl
  rbox(g, 1.3, 0.4, 1.3, std(0x2f6fd0, 0.4), 1.5, 3.2, -3.0);
  for (let i = 0; i < 3; i++) {
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 10), std(i === 1 ? 0xf08a24 : 0xd8332a, 0.4));
    a.position.set(1.3 + i * 0.25, 3.55, -3.0 + (i % 2) * 0.2);
    g.add(a);
  }

  // ---------- living area dressing
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9),
    new THREE.MeshStandardMaterial({
      map: canvasTex(256, 160, (c) => {
        c.fillStyle = "#e0553d";
        c.fillRect(0, 0, 256, 160);
        c.strokeStyle = "#ffd36a";
        c.lineWidth = 10;
        c.strokeRect(12, 12, 232, 136);
        c.strokeStyle = "#2aa6a0";
        c.strokeRect(30, 30, 196, 100);
      }),
      roughness: 0.95,
    })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-9, 0.03, 4);
  rug.receiveShadow = true;
  g.add(rug);
  // sofa
  const sofaM = std(0x6a4bd6, 0.7);
  rbox(g, 3.4, 1.6, 9, sofaM, -20, 0.9, 4, 0.2);
  rbox(g, 1.0, 3.2, 9, sofaM, -21.4, 2.4, 4, 0.2);
  for (const z of [1.5, 4, 6.5]) rbox(g, 2.4, 0.7, 2.3, std(0x7e62e6, 0.7), -19.6, 1.95, z, 0.2);
  // tv + stand
  rbox(g, 1.4, 2.4, 8, darkWood, -21.2, 1.2, -6.5, 0.1);
  rbox(g, 0.3, 4.4, 7.4, std(0x0b0d14, 0.2), -21.4, 4.6, -6.5, 0.1);
  // plant by the door
  rbox(g, 1.3, 1.5, 1.3, std(0xe0553d, 0.6), 7.5, 0.75, 12.5);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.6, 5), std(0x2fa84a, 0.6));
    leaf.position.set(7.5 + Math.sin(i * 1.3) * 0.5, 2.6, 12.5 + Math.cos(i * 1.3) * 0.5);
    leaf.rotation.set(Math.cos(i * 1.3) * 0.3, 0, -Math.sin(i * 1.3) * 0.3);
    leaf.castShadow = true;
    g.add(leaf);
  }
  // coat rack + shoes by door
  rbox(g, 0.3, 6.5, 0.3, std(0x222222, 0.5), -6.5, 3.25, 13.2);
  rbox(g, 2.6, 0.3, 0.3, std(0x222222, 0.5), -6.5, 6.3, 13.2);
  rbox(g, 1.8, 2.6, 0.5, std(0xff6fa8, 0.7), -7.2, 4.8, 13.3, 0.15);
  // posters
  const poster = (x: number, z: number, ry: number, hue: string, txt: string) => {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(3, 4),
      new THREE.MeshStandardMaterial({
        map: canvasTex(150, 200, (c) => {
          c.fillStyle = hue;
          c.fillRect(0, 0, 150, 200);
          c.fillStyle = "#fff";
          c.font = "900 34px 'Arial Black', sans-serif";
          c.textAlign = "center";
          c.fillText(txt, 75, 110);
          c.strokeStyle = "#fff";
          c.lineWidth = 8;
          c.strokeRect(8, 8, 134, 184);
        }),
        roughness: 0.8,
      })
    );
    p.position.set(x, 7.5, z);
    p.rotation.y = ry;
    g.add(p);
  };
  poster(-16, -13.9, 0, "#e0553d", "GYM\nBRO");
  poster(-10, -13.9, 0, "#3a5ea8", "OBBY");
  poster(-21.9, 6, Math.PI / 2, "#2fa84a", "NOOB");

  // ---------- fridge (empty)
  const fx0 = L.FRIDGE_X[0];
  const fx1 = L.FRIDGE_X[1];
  const fridgeG = new THREE.Group();
  g.add(fridgeG);
  const fridgeGlow = new THREE.MeshStandardMaterial({ color: 0xf2f6f8, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0 });
  slab(fridgeG, fx0, fx0 + 0.25, 0, 7.6, -14, -9.4, steel);
  slab(fridgeG, fx1 - 0.25, fx1, 0, 7.6, -14, -9.4, steel);
  slab(fridgeG, fx0, fx1, 7.35, 7.6, -14, -9.4, steel);
  slab(fridgeG, fx0, fx1, 0, 0.35, -14, -9.4, steel);
  slab(fridgeG, fx0 + 0.25, fx1 - 0.25, 0.35, 7.35, -14, -13.8, fridgeGlow);
  slab(fridgeG, fx0 + 0.25, fx0 + 0.3, 0.35, 7.35, -13.8, -9.4, fridgeGlow);
  slab(fridgeG, fx1 - 0.3, fx1 - 0.25, 0.35, 7.35, -13.8, -9.4, fridgeGlow);
  slab(fridgeG, fx0 + 0.25, fx1 - 0.25, 7.3, 7.35, -13.8, -9.4, fridgeGlow);
  const shelfM = new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.55, roughness: 0.1, emissive: 0x88ccff, emissiveIntensity: 0.15 });
  for (const y of [1.9, 3.3, 4.7, 6.1]) slab(fridgeG, fx0 + 0.3, fx1 - 0.3, y, y + 0.12, -13.8, -9.6, shelfM, false);
  slab(fridgeG, fx0 + 0.4, fx1 - 0.4, 0.4, 1.7, -13.7, -10, new THREE.MeshPhysicalMaterial({ color: 0x9fe0b0, transparent: true, opacity: 0.55, roughness: 0.2 }), false);
  const fridgeLight = new THREE.PointLight(0xf2fbff, 0, 14, 1.4);
  fridgeLight.position.set((fx0 + fx1) / 2, 6.5, -10.8);
  fridgeG.add(fridgeLight);
  const fridgeDoor = new THREE.Group();
  fridgeDoor.position.set(fx1, 0, -9.4);
  fridgeG.add(fridgeDoor);
  rbox(fridgeDoor, 3.5, 7.6, 0.45, steel, -1.75, 3.8, 0.22, 0.08);
  rbox(fridgeDoor, 3.1, 7.0, 0.1, white, -1.75, 3.8, -0.05, 0.04);
  for (const y of [2.3, 4.2, 6]) rbox(fridgeDoor, 3.0, 0.15, 0.55, shelfM, -1.75, y, -0.25, 0.03);
  rbox(fridgeDoor, 0.22, 3.2, 0.3, std(0x16181c, 0.4), -3.05, 4.2, 0.55, 0.08);

  // ---------- burger box (matte black)
  const box = new THREE.Group();
  box.position.copy(L.BOX_REST);
  g.add(box);
  const blackM = std(0x121216, 0.95);
  rbox(box, 3.2, 1.3, 2.6, blackM, 0, 0.65, 0, 0.1);
  // hollow look: parchment bed (top face slightly inside)
  const parch = new THREE.MeshStandardMaterial({ map: parchmentTex(), roughness: 0.55, side: THREE.DoubleSide });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.3), parch);
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = 1.32;
  bed.receiveShadow = true;
  box.add(bed);
  // sauce blobs + stems (readable "it was a challenge burger" clues)
  const sauceM = new THREE.MeshStandardMaterial({ color: 0xd1121b, roughness: 0.12, emissive: 0x4a0004, emissiveIntensity: 0.5 });
  const blobs: [number, number, number, number][] = [[-0.7, 0.3, 0.55, 0.14], [0.5, -0.3, 0.7, 0.12], [1.0, 0.5, 0.35, 0.1], [-0.2, -0.6, 0.45, 0.1]];
  for (const [x, z, r, h] of blobs) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, h, 18), sauceM);
    b.position.set(x, 1.36 + h / 2, z);
    b.scale.z = 0.7;
    box.add(b);
  }
  for (let i = 0; i < 4; i++) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.5, 6), std(0x2fbf4a, 0.5));
    stem.position.set(-1.0 + i * 0.35, 1.5, -0.8 + (i % 2) * 0.35);
    stem.rotation.set(1.3, i, 0.4);
    stem.castShadow = true;
    box.add(stem);
  }
  for (let i = 0; i < 3; i++) {
    const pep = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 14), std(0xe6162a, 0.35));
    pep.rotation.x = Math.PI / 2;
    pep.position.set(0.1 + i * 0.5, 1.42, 0.4 - i * 0.3);
    box.add(pep);
  }
  const lid = new THREE.Group();
  lid.position.set(-1.6, 1.3, 0);
  box.add(lid);
  const lidT = lidTex();
  const lidMesh = new THREE.Mesh(
    new RoundedBoxGeometry(3.2, 0.14, 2.6, 2, 0.05),
    [blackM, blackM, std(0x121216, 0.95), blackM, blackM, blackM]
  );
  lidMesh.position.set(1.6, 0.07, 0);
  lidMesh.castShadow = true;
  lid.add(lidMesh);
  // printed underside (becomes the visible face once the lid flops open)
  const lidDecal = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.4), new THREE.MeshStandardMaterial({ map: lidT, roughness: 0.6 }));
  lidDecal.rotation.set(Math.PI / 2, 0, Math.PI);
  lidDecal.position.set(1.6, -0.005, 0);
  lid.add(lidDecal);
  lid.rotation.z = 3.45;

  // warning label (bendable plane stuck on the front face)
  const labelMat = new THREE.MeshStandardMaterial({ map: labelTex(LABEL_LINES), roughness: 0.35, emissive: 0xffffff, emissiveIntensity: 0.28, side: THREE.FrontSide });
  labelMat.emissiveMap = labelMat.map;
  const labelGeo = new THREE.PlaneGeometry(2.6, 1.5, 26, 1);
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.castShadow = false;
  g.add(label);
  const labelBack = new THREE.Mesh(labelGeo, new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.8, side: THREE.BackSide }));
  label.add(labelBack);
  const labelBase = new Float32Array(labelGeo.attributes.position.array as ArrayLike<number>);
  const updateLabelTexture = () => {
    const old = labelMat.map;
    labelMat.map = labelTex(LABEL_LINES);
    labelMat.emissiveMap = labelMat.map;
    labelMat.needsUpdate = true;
    old?.dispose();
  };

  // wrapper (greasy parchment, hung from top edge)
  const wGeo = new THREE.PlaneGeometry(2.7, 2.5, 14, 14);
  wGeo.translate(0, -1.25, 0);
  const wp = wGeo.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i);
    const y = wp.getY(i);
    wp.setZ(i, Math.sin(x * 3.1 + y * 1.7) * 0.07 + Math.sin(x * 7.3 - y * 5.1) * 0.035 + Math.cos(y * 4.2) * 0.05);
  }
  wGeo.computeVertexNormals();
  const wrapper = new THREE.Mesh(wGeo, parch);
  wrapper.castShadow = true;
  wrapper.receiveShadow = true;
  g.add(wrapper);

  // cologne bottle
  const mkBottle = () => {
    const b = new THREE.Group();
    const body = new THREE.Mesh(
      new RoundedBoxGeometry(0.62, 1.1, 0.42, 3, 0.1),
      new THREE.MeshPhysicalMaterial({ color: 0x20a7ff, roughness: 0.1, transmission: 0, clearcoat: 1, metalness: 0.1 })
    );
    body.position.y = 0.55;
    body.castShadow = true;
    b.add(body);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.4, 12), std(0xc9d1d8, 0.25, 0.9));
    cap.position.y = 1.3;
    cap.castShadow = true;
    b.add(cap);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    lab.position.set(0, 0.5, 0.215);
    b.add(lab);
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.15), new THREE.MeshBasicMaterial({ color: 0xe21b3c }));
    stripe.position.set(0, 0.5, 0.216);
    b.add(stripe);
    return b;
  };
  const bottle = mkBottle();
  g.add(bottle);
  const bottleMirror = mkBottle();
  mirrorGroup.add(bottleMirror);

  // milk carton + straw
  const milk = new THREE.Group();
  g.add(milk);
  const mt = new THREE.MeshStandardMaterial({ map: milkTex(), roughness: 0.3 });
  const cartonBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.7, 1.1), [mt, mt, std(0xf4f9ff, 0.4), std(0xf4f9ff, 0.4), mt, mt]);
  cartonBody.position.y = 0.85;
  cartonBody.castShadow = true;
  milk.add(cartonBody);
  const gable = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 1.1), std(0x1c5fd0, 0.4));
  gable.rotation.z = Math.PI / 4;
  gable.position.y = 1.7;
  gable.castShadow = true;
  milk.add(gable);
  const strawMat = new THREE.MeshStandardMaterial({
    map: canvasTex(16, 64, (c) => {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i % 2 ? "#ffffff" : "#e3262e";
        c.fillRect(0, i * 8, 16, 8);
      }
    }),
    roughness: 0.3,
  });
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.9, 8), strawMat);
  straw.position.set(0.05, 2.15, 0.05);
  straw.rotation.set(0.1, 0, -0.12);
  straw.castShadow = true;
  milk.add(straw);
  const strawBend = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.6, 8), strawMat);
  strawBend.position.set(0.0, 3.05, 0.22);
  strawBend.rotation.set(1.1, 0, -0.12);
  milk.add(strawBend);
  milk.visible = false;

  // date's phone
  const phone = new THREE.Group();
  rbox(phone, 0.6, 1.0, 0.09, std(0x0f1118, 0.3), 0, 0, 0, 0.04);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.88), new THREE.MeshBasicMaterial({ color: 0x9ad8ff }));
  scr.position.z = 0.05;
  phone.add(scr);
  g.add(phone);

  // ---------- particles
  const sweat: THREE.Mesh[] = [];
  const sweatM = new THREE.MeshPhysicalMaterial({ color: 0x8fdcff, roughness: 0.05, clearcoat: 1, emissive: 0x3aa8ff, emissiveIntensity: 0.35 });
  const dropG = new THREE.SphereGeometry(0.16, 10, 8);
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(dropG, sweatM);
    m.visible = false;
    scene.add(m);
    sweat.push(m);
  }
  const steam: THREE.Mesh[] = [];
  const steamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
  const steamG = new THREE.SphereGeometry(0.4, 10, 8);
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(steamG, steamM.clone());
    m.visible = false;
    scene.add(m);
    steam.push(m);
  }
  const mist: THREE.Mesh[] = [];
  const mistG = new THREE.SphereGeometry(0.3, 10, 8);
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(mistG, new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.5, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    mist.push(m);
  }

  // ---------- lights
  scene.add(new THREE.HemisphereLight(0xfff2de, 0xb99a78, 0.8));
  const key = new THREE.DirectionalLight(0xfff0d8, 1.7);
  key.position.set(14, 24, 16);
  key.target.position.set(3, 0, -4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -26;
  key.shadow.camera.right = 26;
  key.shadow.camera.top = 26;
  key.shadow.camera.bottom = -20;
  key.shadow.camera.near = 5;
  key.shadow.camera.far = 80;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.04;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x9ec8ff, 0.9);
  rim.position.set(-10, 12, -24);
  scene.add(rim);
  const mirrorLight = new THREE.PointLight(0xdbeaff, 40, 16, 1.5);
  mirrorLight.position.set(L.MIRROR_X, 7, -17);
  scene.add(mirrorLight);
  const mirrorLight2 = new THREE.PointLight(0xfff0dd, 22, 12, 1.5);
  mirrorLight2.position.set(L.MIRROR_X, 6, -11);
  scene.add(mirrorLight2);

  const thumbRef = thumb;
  return {
    group: g, mirrorGroup, box, lid, label, labelBase, wrapper, bottle, bottleMirror, milk, phone, fridgeDoor, fridgeLight, fridgeGlow,
    doorGroup, thumb: thumbRef, sweat, steam, mist, key, hallLight, updateLabelTexture, labelMat,
  };
}
