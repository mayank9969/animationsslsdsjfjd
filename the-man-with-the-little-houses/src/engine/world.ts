import * as THREE from "three";
import { V, mat, bx, mesh, texPave, texStone, texWood, texBrick, canvasTex, labelTex, rng } from "./util";
import type { Mode } from "../data/production";

export const tileX = (i: number) => -4.4 + 0.8 * i;
export const TILE = (i: number, y = 0) => V(tileX(i), y, 0);
export const CL = V(60, 0, 0); // clinic origin
export const HM = V(-60, 0, 0); // home origin
export const GATE = V(-9, 0, 9.3);
export const TRAY = V(6.6, 0, -4.4);
export const CAB = { front: 17.9, zMin: 3.25, zMax: 4.75, shelf: 0.9 };

const tiled = (t: THREE.Texture, x: number, y: number) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(x, y);
  c.needsUpdate = true;
  return c;
};

export const glassMat = () =>
  new THREE.MeshPhysicalMaterial({ color: "#d4ecf2", roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.2, envMapIntensity: 3, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, specularIntensity: 1 });

export function miniHouse(body: string, roof: string, warm: THREE.Material) {
  const g = new THREE.Group();
  g.add(bx(0.2, 0.14, 0.2, mat(body, 0.7), 0, 0.07, 0, 0.006));
  for (const s of [1, -1]) {
    const r = bx(0.23, 0.015, 0.12, mat(roof, 0.6), 0, 0.185, s * 0.055, 0.003);
    r.rotation.x = s * 0.7; g.add(r);
  }
  g.add(bx(0.2, 0.06, 0.012, mat(body, 0.7), 0, 0.17, 0.0, 0));
  g.add(bx(0.04, 0.06, 0.04, mat("#4a3226", 0.8), 0.07, 0.22, -0.04, 0.003));
  g.add(bx(0.045, 0.075, 0.01, mat("#3b2418", 0.7), -0.0, 0.0375, 0.102, 0.002));
  for (const x of [-0.065, 0.065]) g.add(bx(0.04, 0.04, 0.008, warm, x, 0.085, 0.102, 0.002, false));
  g.add(bx(0.036, 0.03, 0.008, warm, 0, 0.16, 0.003, 0.002, false));
  g.children[g.children.length - 1].position.z = 0.0;
  return g;
}

export class World {
  group = new THREE.Group();
  lampBulb = new THREE.MeshStandardMaterial({ color: "#fff3c8", emissive: "#ffb347", emissiveIntensity: 0.0, roughness: 0.4 });
  winMat = new THREE.MeshStandardMaterial({ color: "#a9cfe0", roughness: 0.12, metalness: 0.2, emissive: "#ffcf7a", emissiveIntensity: 0.0 });
  warm = new THREE.MeshStandardMaterial({ color: "#ffd9a0", emissive: "#ffb24a", emissiveIntensity: 1.2, roughness: 0.5 });
  signMats: THREE.MeshStandardMaterial[] = [];
  stars: THREE.Points;
  bell = new THREE.Group();
  doorL = new THREE.Group();
  doorR = new THREE.Group();
  valeDoor = new THREE.Group();
  cabDoor = new THREE.Group();
  curtainGeo!: THREE.PlaneGeometry;
  curtain!: THREE.Mesh;
  lampPos: THREE.Vector3[] = [];
  glass = glassMat();
  crowdSpots: THREE.Vector3[] = [];
  interiorLamp = new THREE.MeshStandardMaterial({ color: "#fff1d0", emissive: "#ffc46b", emissiveIntensity: 0.0 });
  looseTile = new THREE.Group();
  vh!: { cabinetLights: THREE.Vector3 };

  constructor() {
    this.buildSquare();
    this.buildClinic();
    this.buildHome();
    this.buildVale();
    const sg = new THREE.BufferGeometry(), r = rng(8), p: number[] = [];
    for (let i = 0; i < 700; i++) { const a = r() * 6.28, h = 0.25 + r() * 0.75; p.push(Math.cos(a) * 160 * (1 - h * 0.3), 30 + h * 120, Math.sin(a) * 160 * (1 - h * 0.3)); }
    sg.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: "#dfe8ff", size: 0.9, sizeAttenuation: false, fog: false }));
    this.stars.visible = false;
    this.group.add(this.stars);
  }

  setMode(m: Mode) {
    const night = m === "night" || m === "vale";
    this.lampBulb.emissiveIntensity = night ? 3 : 0.0;
    this.winMat.emissiveIntensity = night ? 0.9 : m === "day" ? 0.0 : 0.15;
    this.stars.visible = night;
    this.signMats.forEach((s) => (s.emissiveIntensity = night ? 0.75 : 0.0));
    this.interiorLamp.emissiveIntensity = m === "home" || m === "vale" ? 2 : m === "clinic" ? 1.2 : 0.4;
  }

  // ---------------------------------------------------------------- SQUARE
  building(x: number, z: number, yaw: number, w: number, h: number, color: string, name: string, roof = "#6a3b2c", awn = true, door = true) {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = yaw;
    const wallM = mat(color, 0.9);
    g.add(bx(w, h, 5, wallM, 0, h / 2, -2.5, 0.02));
    g.add(bx(w + 0.3, 0.3, 5.3, mat(roof, 0.7), 0, h + 0.15, -2.5, 0.02));
    g.add(bx(w + 0.1, 0.9, 0.12, mat("#e9e1d0", 0.8), 0, 0.45, 0.04, 0.01)); // plinth
    for (let i = 0; i < Math.floor(w / 1.9); i++) {
      const wx = -w / 2 + 1.1 + i * 1.9;
      for (const wy of h > 4.5 ? [1.7, 3.5] : [2.9]) {
        g.add(bx(1.1, 1.2, 0.08, mat("#f3ecdc", 0.7), wx, wy, 0.04, 0.01));
        g.add(bx(0.95, 1.05, 0.1, this.winMat, wx, wy, 0.06, 0.005, false));
        g.add(bx(0.05, 1.05, 0.12, mat("#f3ecdc", 0.7), wx, wy, 0.07, 0));
        g.add(bx(0.95, 0.05, 0.12, mat("#f3ecdc", 0.7), wx, wy, 0.07, 0));
        g.add(bx(1.2, 0.12, 0.2, mat("#7a4e32", 0.8), wx, wy - 0.68, 0.13, 0.01));
        g.add(bx(1.1, 0.12, 0.14, mat(i % 2 ? "#c96a8a" : "#e8b13a", 0.8), wx, wy - 0.58, 0.14, 0.04));
      }
    }
    if (door) {
      g.add(bx(1.1, 2.2, 0.1, mat("#4a2e1e", 0.6), w / 2 - 0.9, 1.1, 0.05, 0.01));
      g.add(mesh(new THREE.SphereGeometry(0.05, 8, 8), mat("#c9a14a", 0.3, 1), w / 2 - 1.2, 1.1, 0.12));
    }
    if (awn) {
      const at = canvasTex(256, 64, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#f4efe2" : color; c.fillRect(i * 32, 0, 32, 64); } });
      const aw = mesh(new THREE.BoxGeometry(w - 0.8, 0.06, 1.3), new THREE.MeshStandardMaterial({ map: at, roughness: 0.9 }), 0, 2.75, 0.75);
      aw.rotation.x = 0.28; g.add(aw);
      g.add(bx(2.4, 0.5, 0.08, new THREE.MeshStandardMaterial({ map: labelTex([{ text: name, size: 70, y: 128 }], "#2c2a26", "#e4c46a", 512, 256), roughness: 0.6 }), -w / 2 + 1.7, 3.35, 0.1, 0.01));
    }
    this.group.add(g);
    return g;
  }

  buildSquare() {
    const G = this.group;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: tiled(texPave(), 14, 14), roughness: 0.92 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; G.add(ground);
    // plaza border strip
    const strip = mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshStandardMaterial({ map: tiled(texStone("#9a8f80"), 14, 3), roughness: 0.85 }), 0, 0.005, 0, false);
    strip.rotation.x = -Math.PI / 2; G.add(strip);
    // game path: 12 clearly separated tiles
    for (let i = 0; i < 12; i++) {
      const col = i % 2 ? "#e9dcc0" : "#d1c3a4";
      const t = bx(0.72, 0.05, 0.72, mat(col, 0.7), tileX(i), 0.025, 0, 0.012);
      G.add(t);
      const num = mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: labelTex([{ text: String(i + 1), size: 150, y: 128, color: "#5a4a38" }], col, col, 256, 256), transparent: true, opacity: 0.55 }), tileX(i), 0.052, 0.26, false);
      num.rotation.x = -Math.PI / 2; G.add(num);
    }
    // property markers + signs
    const prop = (i: number, owner: string, rent: string, col: string, bg: string) => {
      G.add(bx(0.72, 0.012, 0.18, mat(bg, 0.6), tileX(i), 0.056, -0.28, 0.002, false));
      const m = new THREE.MeshStandardMaterial({ map: labelTex([{ text: owner, size: 70, y: 80 }, { text: "RENT " + rent, size: 74, y: 176, color: "#fff4c8" }], bg, col, 512, 256), roughness: 0.5, emissive: "#ffffff", emissiveIntensity: 0, emissiveMap: null });
      m.emissive = new THREE.Color(bg).multiplyScalar(0.6);
      this.signMats.push(m);
      G.add(bx(0.06, 1.15, 0.06, mat("#2b2623", 0.5, 0.4), tileX(i), 0.57, -1.0, 0.01));
      G.add(bx(0.78, 0.46, 0.05, m, tileX(i), 1.05, -0.97, 0.015));
      G.add(bx(0.82, 0.5, 0.03, mat("#e8e1d0", 0.5), tileX(i), 1.05, -1.0, 0.01));
    };
    prop(4, "TEA HOUSE", "500", "#e7f0ff", "#1d4f9e");
    prop(6, "VALE", "1,000", "#ffd9d9", "#b01e26");
    prop(10, "VALE", "500", "#ffd9d9", "#b01e26");
    // buildings: enclosed square
    const cols = ["#d96b5f", "#e6b34a", "#5ea3b8", "#8fbf7a", "#c97fb0", "#e08a4a"];
    const names = ["BAKERY", "BOOKS", "TEA & CO", "GROCER", "TAILOR", "TOYS"];
    for (let i = 0; i < 6; i++) this.building(-12.5 + i * 4.9, -9.5, 0, 4.4, i % 2 ? 4.4 : 5.6, cols[i], names[i], i % 2 ? "#4d5a6a" : "#6a3b2c");
    for (let i = 0; i < 4; i++) this.building(-14.5, -8 + i * 6.3, Math.PI / 2, 5.2, 4.8 + (i % 2), cols[(i + 2) % 6], ["CAFE", "FLOWERS", "CLINIC OFFICE", "MILL"][i], "#6a3b2c", true, false);
    for (let i = 0; i < 6; i++) this.building(-13.5 + i * 5.0, 14.2, Math.PI, 4.6, 4.6 + (i % 3) * 0.5, cols[(i + 4) % 6], i === 1 ? "HOME" : ["SWEETS", "HOME", "WATCHES", "CORNER", "SPICES", "TOYS"][i], "#5b4a40", i !== 1);
    for (const z of [-5.6, 10.2]) this.building(13, z, -Math.PI / 2, 5.4, 4.6, "#c3503a", "INN", "#3d2f2a", true, false);
    // Leo's family gate and fence (z=10), loose tile
    for (let i = 0; i < 9; i++) { if (Math.abs(-12 + i * 0.75 + 0.2 - GATE.x) < 0.7) continue; G.add(bx(0.07, 0.9, 0.07, mat("#e8e2d2", 0.7), -12 + i * 0.75, 0.45, 10.4, 0.01)); }
    G.add(bx(6.4, 0.06, 0.06, mat("#e8e2d2", 0.7), -9, 0.75, 10.4, 0.01)); G.add(bx(6.4, 0.06, 0.06, mat("#e8e2d2", 0.7), -9, 0.35, 10.4, 0.01));
    for (const s of [-0.62, 0.62]) G.add(bx(0.14, 1.15, 0.14, mat("#6a4a3a", 0.7), GATE.x + s, 0.57, 10.4, 0.02));
    // path to gate: paving slabs; hole under loose tile
    for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j++) {
      if (i === 1 && j === 0) continue;
      G.add(bx(0.6, 0.06, 0.6, mat("#b4a998", 0.85), GATE.x + j * 0.64, 0.03, 10.0 - i * 0.64 + 0.0, 0.01));
    }
    G.add(bx(0.6, 0.05, 0.6, mat("#16110d", 1), GATE.x, 0.01, 9.36, 0.005, false)); // dark hole
    this.looseTile.add(bx(0.6, 0.06, 0.6, mat("#b9ae9d", 0.85), 0, 0.03, 0, 0.01));
    this.looseTile.add(bx(0.2, 0.01, 0.01, mat("#7d7466", 1), 0, 0.062, 0.1, 0));
    this.looseTile.position.set(GATE.x, 0, 9.36);
    G.add(this.looseTile);
    // clock tower
    const ct = new THREE.Group(); ct.position.set(-9.2, 0, -6.2);
    ct.add(bx(1.7, 4.0, 1.7, new THREE.MeshStandardMaterial({ map: tiled(texBrick(), 2, 4), roughness: 0.9 }), 0, 2, 0, 0.02));
    ct.add(bx(2.0, 0.25, 2.0, mat("#d9d0bd", 0.8), 0, 4.1, 0, 0.01));
    ct.add(bx(1.8, 1.9, 1.8, mat("#e7dfcb", 0.8), 0, 5.2, 0, 0.02));
    const clockM = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c) => { c.fillStyle = "#f7f3e6"; c.fillRect(0, 0, 256, 256); c.strokeStyle = "#2b2420"; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 110, 0, 7); c.stroke(); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; c.lineWidth = 6; c.beginPath(); c.moveTo(128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92); c.lineTo(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104); c.stroke(); } c.lineWidth = 9; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 56); c.stroke(); c.lineWidth = 7; c.beginPath(); c.moveTo(128, 128); c.lineTo(176, 148); c.stroke(); }), roughness: 0.4 });
    for (let k = 0; k < 4; k++) { const f = mesh(new THREE.PlaneGeometry(1.5, 1.5), clockM, 0, 5.2, 0.91, false); const gg = new THREE.Group(); gg.rotation.y = (k * Math.PI) / 2; gg.add(f); ct.add(gg); }
    const rf = mesh(new THREE.ConeGeometry(1.5, 1.6, 4), mat("#3f7d6b", 0.5, 0.4), 0, 7.0, 0); rf.rotation.y = Math.PI / 4; ct.add(rf);
    G.add(ct);
    // street lamps
    const lampSpots: [number, number][] = [[-5.5, 2.4], [-1.5, 2.4], [2.5, 2.4], [6.5, 2.4], [-5.5, -2.4], [7.5, -2.4], [10, 5], [-11, 5]];
    for (const [x, z] of lampSpots) {
      G.add(bx(0.05, 3.1, 0.05, mat("#23262b", 0.4, 0.8), x, 1.55, z, 0.01));
      G.add(bx(0.2, 0.2, 0.2, mat("#23262b", 0.4, 0.8), x, 0.1, z, 0.02));
      G.add(bx(0.3, 0.06, 0.3, mat("#23262b", 0.4, 0.8), x, 3.2, z, 0.01));
      G.add(mesh(new THREE.SphereGeometry(0.15, 14, 12), this.lampBulb, x, 3.02, z, false));
      this.lampPos.push(V(x, 2.95, z));
    }
    // benches, tables, trees
    const bench = (x: number, z: number, yaw: number) => {
      const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = yaw;
      const w = mat("#8a5a36", 0.7), m = mat("#2b2d31", 0.4, 0.8);
      b.add(bx(1.5, 0.06, 0.45, w, 0, 0.42, 0, 0.01));
      b.add(bx(1.5, 0.35, 0.05, w, 0, 0.72, -0.22, 0.01));
      for (const s of [-0.65, 0.65]) b.add(bx(0.05, 0.42, 0.45, m, s, 0.21, 0, 0.01));
      G.add(b);
    };
    bench(-6.5, 3.8, Math.PI); bench(6.0, 3.8, Math.PI); bench(-2, -3.2, 0); bench(1.5, 4.5, Math.PI);
    const table = (x: number, z: number) => {
      G.add(bx(1.3, 0.07, 0.8, new THREE.MeshStandardMaterial({ map: texWood("#8a5a36", "#5a3820"), roughness: 0.75 }), x, 0.78, z, 0.01));
      for (const [dx, dz] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) G.add(bx(0.07, 0.75, 0.07, mat("#5a3820", 0.8), x + dx, 0.38, z + dz, 0.01));
      for (const dz of [-0.75, 0.75]) G.add(mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.45, 12), mat("#7a4e32", 0.8), x, 0.23, z + dz));
    };
    table(-6.2, -5.8); table(-3.6, -6.4); table(9.4, 3.0);
    // Vale's wooden tray table
    G.add(bx(1.3, 0.06, 0.8, new THREE.MeshStandardMaterial({ map: texWood("#5a3a22", "#3a2214"), roughness: 0.5 }), TRAY.x, 0.9, TRAY.z, 0.01));
    for (const [dx, dz] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) G.add(bx(0.06, 0.9, 0.06, mat("#3a2214", 0.7), TRAY.x + dx, 0.45, TRAY.z + dz, 0.01));
    const tr = new THREE.Group(); tr.position.set(TRAY.x, 0.93, TRAY.z);
    tr.add(bx(1.1, 0.04, 0.62, mat("#4a2e1c", 0.4), 0, 0.02, 0, 0.01)); tr.add(bx(1.1, 0.06, 0.03, mat("#6a4128", 0.4), 0, 0.05, 0.3, 0.005)); tr.add(bx(1.1, 0.06, 0.03, mat("#6a4128", 0.4), 0, 0.05, -0.3, 0.005));
    tr.add(bx(0.03, 0.06, 0.62, mat("#6a4128", 0.4), 0.55, 0.05, 0, 0.005)); tr.add(bx(0.03, 0.06, 0.62, mat("#6a4128", 0.4), -0.55, 0.05, 0, 0.005));
    const hc = [["#b8423a", "#2c2a2e"], ["#d9a85c", "#5a2a24"], ["#6a8fb0", "#2c2a2e"], ["#a6c27a", "#5a3a2a"], ["#c98aa8", "#3a3a40"]];
    hc.forEach((c, i) => { const h = miniHouse(c[0], c[1], this.warm); h.position.set(-0.4 + i * 0.2, 0.04, i % 2 ? 0.15 : -0.1); h.rotation.y = (i - 2) * 0.12; tr.add(h); });
    G.add(tr);
    for (const [x, z] of [[-11, 7], [11, 8], [-11, -3], [11, -2.5]]) {
      G.add(bx(0.3, 1.6, 0.3, mat("#5a3d28", 0.9), x, 0.8, z, 0.05));
      for (let k = 0; k < 4; k++) G.add(mesh(new THREE.IcosahedronGeometry(1.1 - k * 0.14, 1), mat(["#4d8a45", "#5a9a4c", "#477c3f", "#62a352"][k], 0.9), x + (k % 2) * 0.35 - 0.2, 2.1 + k * 0.5, z + (k % 3) * 0.2 - 0.2));
    }
    // goods crates for shopkeepers
    for (let i = 0; i < 6; i++) {
      const x = -12.5 + i * 4.9 + 1.2;
      G.add(bx(0.9, 0.6, 0.6, mat("#a2784a", 0.8), x, 0.3, -6.5, 0.02));
      for (let k = 0; k < 5; k++) G.add(mesh(new THREE.SphereGeometry(0.11, 10, 8), mat(["#d63b2f", "#e8a21c", "#78a83c", "#d6522f", "#e8c21c"][(k + i) % 5], 0.5), x - 0.3 + k * 0.15, 0.7, -6.5));
    }
    // game bell on post
    const bp = new THREE.Group(); bp.position.set(-5.5, 0, -3.4);
    bp.add(bx(0.12, 2.4, 0.12, mat("#3a2a20", 0.7), 0, 1.2, 0, 0.01)); bp.add(bx(0.8, 0.1, 0.1, mat("#3a2a20", 0.7), 0.3, 2.4, 0, 0.01));
    const lat = new THREE.LatheGeometry([[0.02, 0], [0.16, 0.0], [0.15, 0.08], [0.11, 0.2], [0.06, 0.26], [0.02, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
    this.bell.position.set(0.55, 2.35, 0); this.bell.add(mesh(lat, mat("#c9a14a", 0.25, 1), 0, -0.3, 0)); bp.add(this.bell);
    G.add(bp);
    // planters & barrels
    for (const [x, z] of [[-3, -7.8], [3.2, -7.9], [0.6, -7.5]]) { G.add(bx(0.8, 0.5, 0.45, mat("#7a5238", 0.8), x, 0.25, z, 0.03)); for (let k = 0; k < 6; k++) G.add(mesh(new THREE.SphereGeometry(0.15, 8, 6), mat(["#e75a7c", "#f2c14e", "#f4f1e6"][k % 3], 0.7), x - 0.3 + k * 0.12, 0.6, z)); }
  }

  // ---------------------------------------------------------------- CLINIC
  buildClinic() {
    const g = new THREE.Group(); g.position.copy(CL); this.group.add(g);
    const fl = mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshStandardMaterial({ map: tiled(texStone("#b3aa9c"), 10, 8), roughness: 0.75 }), 0, 0, 2, false);
    fl.rotation.x = -Math.PI / 2; g.add(fl);
    // road + curb at front
    const rd = mesh(new THREE.PlaneGeometry(40, 8), mat("#3a3c40", 0.95), 0, 0.001, 14, false); rd.rotation.x = -Math.PI / 2; g.add(rd);
    g.add(bx(40, 0.15, 0.3, mat("#9d9a92", 0.8), 0, 0.075, 9.9, 0.01));
    const wallM = mat("#d9d3c6", 0.85);
    g.add(bx(14, 5, 0.4, wallM, 0, 2.5, -4.6, 0.01));
    // glass storefront opening
    const front = new THREE.Group(); front.position.z = -4.3; g.add(front);
    g.add(bx(14, 0.6, 0.45, mat("#2f6b73", 0.6), 0, 5.2, -4.4, 0.02));
    g.add(bx(5.6, 0.5, 0.1, new THREE.MeshStandardMaterial({ map: labelTex([{ text: "CITY CLINIC  +  PHARMACY", size: 52, y: 128 }], "#2f6b73", "#e8f5f0", 1024, 256), roughness: 0.4 }), 0, 4.5, -4.12, 0.01));
    for (const s of [-1, 1]) g.add(bx(0.12, 3.4, 0.2, mat("#aeb4b9", 0.3, 0.9), s * 2.0, 1.7, -4.3, 0.01));
    g.add(bx(4.1, 0.12, 0.2, mat("#aeb4b9", 0.3, 0.9), 0, 3.4, -4.3, 0.01));
    for (const [d, s] of [[this.doorL, -1], [this.doorR, 1]] as [THREE.Group, number][]) {
      d.position.set(s * 1.0, 0, -4.2);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.3), this.glass); pane.position.set(0, 1.7, 0); d.add(pane);
      d.add(bx(0.06, 3.35, 0.06, mat("#c4c8cc", 0.25, 1), -s * 0.95, 1.7, 0, 0.005));
      d.add(bx(0.06, 3.35, 0.06, mat("#c4c8cc", 0.25, 1), s * 0.95, 1.7, 0, 0.005));
      d.add(bx(1.9, 0.08, 0.06, mat("#c4c8cc", 0.25, 1), 0, 3.35, 0, 0.005));
      d.add(bx(0.03, 0.7, 0.06, mat("#d9dcdf", 0.2, 1), -s * 0.8, 1.4, 0.06, 0.005));
      g.add(d);
    }
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.3), this.glass); w.position.set(s * 5.0, 1.8, -4.3); g.add(w);
      g.add(bx(4.3, 0.1, 0.1, mat("#aeb4b9", 0.3, 0.9), s * 5.0, 3.5, -4.3, 0.01));
    }
    // interior (seen through glass)
    g.add(bx(14, 0.05, 6, mat("#e8e4da", 0.5), 0, 0.02, -7.5, 0));
    g.add(bx(14, 5, 0.2, mat("#eef0ea", 0.8), 0, 2.5, -10.5, 0));
    for (let i = 0; i < 5; i++) { g.add(bx(2.2, 2.6, 0.6, mat("#d9dedc", 0.5), -5.5 + i * 2.7, 1.3, -10.1, 0.02)); for (let k = 0; k < 4; k++) for (let j = 0; j < 6; j++) g.add(bx(0.22, 0.28, 0.2, mat(["#d85a4a", "#3f8fb0", "#e8c54a", "#7ab86a", "#fff"][(i + j + k) % 5], 0.6), -6.4 + i * 2.7 + j * 0.34, 0.45 + k * 0.6, -9.7, 0.02)); }
    g.add(bx(5, 1.1, 0.8, mat("#f2f2ee", 0.4), 0, 0.55, -8, 0.02)); g.add(bx(5.2, 0.06, 0.9, mat("#8a6a4a", 0.4), 0, 1.12, -8, 0.01));
    g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 24), this.interiorLamp, 0, 4.9, -7, false));
    g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 24), this.interiorLamp, -4, 4.9, -7, false));
    g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 24), this.interiorLamp, 4, 4.9, -7, false));
    // metal bench along the wall, left of doors
    const bench = new THREE.Group(); bench.position.set(-3.6, 0, -3.3); g.add(bench);
    const steel = mat("#a9b0b6", 0.3, 0.95);
    bench.add(bx(2.2, 0.05, 0.5, steel, 0, 0.36, 0, 0.008));
    for (let k = 0; k < 4; k++) bench.add(bx(2.2, 0.05, 0.08, steel, 0, 0.52 + k * 0.13, -0.24, 0.005)); // slatted back
    bench.add(bx(0.05, 0.9, 0.05, steel, -1.05, 0.45, -0.24, 0.005)); bench.add(bx(0.05, 0.9, 0.05, steel, 1.05, 0.45, -0.24, 0.005));
    for (const s of [-1.0, 1.0]) bench.add(bx(0.05, 0.36, 0.45, steel, s, 0.18, 0, 0.005));
    // planter, bin, poster
    g.add(bx(1.0, 0.6, 0.5, mat("#6b5a4a", 0.8), 3.9, 0.3, -3.4, 0.03));
    for (let k = 0; k < 6; k++) g.add(mesh(new THREE.IcosahedronGeometry(0.28, 1), mat("#4d8a45", 0.9), 3.6 + k * 0.1, 0.9 + (k % 2) * 0.15, -3.4));
    g.add(bx(0.5, 0.8, 0.45, mat("#3d5f7a", 0.5, 0.3), 5.8, 0.4, -3.5, 0.03));
    g.add(bx(1.0, 1.3, 0.04, new THREE.MeshStandardMaterial({ map: labelTex([{ text: "HEALTH", size: 70, y: 90 }, { text: "CHECK-UPS", size: 52, y: 170 }, { text: "TODAY", size: 52, y: 220 }], "#e9f4ee", "#2f6b73", 512, 256), roughness: 0.6 }), -6.2, 1.8, -4.35, 0.005));
    // awning
    g.add(bx(7, 0.08, 1.8, mat("#2f6b73", 0.8), 0, 3.9, -3.3, 0.01));
    for (let k = 0; k < 4; k++) { g.add(bx(0.08, 3.9, 0.08, mat("#aeb4b9", 0.3, 0.9), -3.4 + k * 2.27, 1.95, -2.5, 0.01)); }
    // backdrop buildings across the street
    for (let i = 0; i < 6; i++) g.add(bx(5.5, 6 + (i % 3) * 1.5, 4, mat(["#d96b5f", "#e6b34a", "#5ea3b8", "#8fbf7a", "#c97fb0", "#e08a4a"][i], 0.9), -14 + i * 6, 3.5, 25, 0.02));
  }

  // ---------------------------------------------------------------- HOME
  buildHome() {
    const g = new THREE.Group(); g.position.copy(HM); this.group.add(g);
    const woodF = new THREE.MeshStandardMaterial({ map: tiled(texWood("#a07048", "#7a4e30"), 3, 3), roughness: 0.6 });
    const fl = mesh(new THREE.PlaneGeometry(9, 7), woodF, 0, 0, 0, false); fl.rotation.x = -Math.PI / 2; g.add(fl);
    const wallM = mat("#e6d3b3", 0.92);
    g.add(bx(9, 0.9, 0.2, wallM, 0, 0.45, -3.5, 0)); g.add(bx(9, 0.7, 0.2, wallM, 0, 2.85, -3.5, 0));
    g.add(bx(3.6, 1.6, 0.2, wallM, -2.7, 1.7, -3.5, 0)); g.add(bx(3.6, 1.6, 0.2, wallM, 2.7, 1.7, -3.5, 0));
    g.add(bx(0.2, 3.2, 7, wallM, -4.5, 1.6, 0, 0)); g.add(bx(0.2, 3.2, 7, wallM, 4.5, 1.6, 0, 0));
    g.add(bx(9, 0.05, 0.1, mat("#f4ead6", 0.7), 0, 0.03, -3.38, 0)); // skirting
    const wf = mat("#f4ead6", 0.6);
    g.add(bx(0.1, 1.7, 0.14, wf, -0.9, 1.7, -3.45, 0)); g.add(bx(0.1, 1.7, 0.14, wf, 0.9, 1.7, -3.45, 0)); g.add(bx(1.9, 0.1, 0.14, wf, 0, 0.88, -3.4, 0)); g.add(bx(1.9, 0.1, 0.14, wf, 0, 2.55, -3.45, 0));
    const wg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.65), this.glass); wg.position.set(0, 1.7, -3.5); g.add(wg);
    // view outside: Vale's dark house across the lane + dusk sky
    const sky = mesh(new THREE.PlaneGeometry(14, 8), new THREE.MeshBasicMaterial({ map: canvasTex(8, 64, (c) => { const gr = c.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, "#b7d6ec"); gr.addColorStop(1, "#f5e4c4"); c.fillStyle = gr; c.fillRect(0, 0, 8, 64); }), fog: false }), 0, 3, -9.8, false); g.add(sky);
    g.add(bx(4.6, 3.6, 0.5, mat("#26211f", 0.7), -0.4, 1.8, -8.6, 0.02));
    g.add(bx(5.0, 0.4, 0.8, mat("#15110f", 0.6), -0.4, 3.8, -8.6, 0.02));
    for (const x of [-1.6, 0.8]) { g.add(bx(0.8, 1.4, 0.06, this.warm, x, 2.1, -8.32, 0.01, false)); g.add(bx(0.06, 1.4, 0.08, mat("#15110f", 0.7), x, 2.1, -8.3, 0)); }
    g.add(bx(1.0, 1.8, 0.1, mat("#3a1c12", 0.6), -0.4, 0.9, -8.32, 0.01));
    // curtain
    const cg = new THREE.PlaneGeometry(1, 1.9, 22, 20);
    this.curtainGeo = cg;
    this.curtain = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = "#b9524a"; c.fillRect(0, 0, 128, 128); for (let i = 0; i < 128; i += 16) { c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(i, 0, 4, 128); } }), roughness: 0.95, side: THREE.DoubleSide }));
    this.curtain.castShadow = true; this.curtain.position.set(0, 2.55, -3.3); g.add(this.curtain);
    const rodM = mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 8), mat("#c9a14a", 0.3, 1), 0, 2.63, -3.3, false); rodM.rotation.z = Math.PI / 2; g.add(rodM);
    this.updateCurtain(0, 0, 0);
    // table + chairs
    const tbl = new THREE.Group(); tbl.position.set(0, 0, 0.2); g.add(tbl);
    tbl.add(bx(2.0, 0.07, 1.1, new THREE.MeshStandardMaterial({ map: texWood("#b58455", "#8a5c36"), roughness: 0.55 }), 0, 0.76, 0, 0.012));
    for (const [dx, dz] of [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]]) tbl.add(bx(0.08, 0.75, 0.08, mat("#8a5c36", 0.7), dx, 0.375, dz, 0.01));
    tbl.add(bx(0.6, 0.012, 0.6, mat("#f4ead6", 0.95), -0.55, 0.8, -0.1, 0)); // cloth square
    tbl.add(mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.1, 14), mat("#cfc7b7", 0.4), 0.45, 0.85, -0.25)); // mug
    tbl.add(mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.05, 16), mat("#eae6dc", 0.3), 0.65, 0.82, 0.2));
    const chair = (x: number, z: number, yaw: number) => {
      const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = yaw; const w = mat("#7a4e32", 0.7);
      c.add(bx(0.45, 0.05, 0.45, w, 0, 0.34, 0, 0.01)); c.add(bx(0.45, 0.5, 0.04, w, 0, 0.62, -0.2, 0.01));
      for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) c.add(bx(0.04, 0.34, 0.04, w, dx, 0.17, dz, 0.005));
      g.add(c);
    };
    chair(-1.5, 0.2, Math.PI / 2); chair(1.5, 0.2, -Math.PI / 2); chair(0, 1.35, Math.PI);
    // shelf with savings reminder, door, rug
    g.add(bx(1.8, 0.04, 0.3, mat("#8a5c36", 0.6), -3.3, 1.6, -3.3, 0.005));
    g.add(bx(1.4, 1.0, 0.04, new THREE.MeshStandardMaterial({ map: labelTex([{ text: "HOME SWEET", size: 60, y: 100 }, { text: "HOME", size: 80, y: 180 }], "#f4ead6", "#b9524a", 512, 256), roughness: 0.7 }), 3.3, 1.9, -3.38, 0.005));
    const rug = mesh(new THREE.PlaneGeometry(3.4, 2.4), new THREE.MeshStandardMaterial({ map: canvasTex(256, 192, (c) => { c.fillStyle = "#8a3a3a"; c.fillRect(0, 0, 256, 192); c.strokeStyle = "#e8d6a8"; c.lineWidth = 6; c.strokeRect(10, 10, 236, 172); c.strokeRect(24, 24, 208, 144); }), roughness: 1 }), 0, 0.006, 0.4, false); rug.rotation.x = -Math.PI / 2; g.add(rug);
    // schoolbag on floor by wall
    const bag = new THREE.Group(); bag.position.set(-3.2, 0, -2.6);
    bag.add(bx(0.4, 0.5, 0.22, mat("#2a5a8a", 0.8), 0, 0.28, 0, 0.05)); bag.add(bx(0.34, 0.2, 0.06, mat("#1c4468", 0.8), 0, 0.2, 0.13, 0.03)); bag.add(bx(0.3, 0.04, 0.2, mat("#f2c14e", 0.6), 0, 0.5, 0.0, 0.01));
    g.add(bag);
    // door on right wall
    g.add(bx(0.1, 2.1, 0.95, mat("#5a3828", 0.6), 4.38, 1.05, -1.2, 0.01));
    // ceiling lamp glow
    g.add(mesh(new THREE.SphereGeometry(0.22, 16, 12), this.interiorLamp, 0, 3.0, 0.2, false));
    g.add(bx(0.02, 0.5, 0.02, mat("#222", 0.5), 0, 3.2, 0.2, 0, false));
  }

  /** c: 0 open … 1 closed; drag: lag of fabric bottom; t: time for flutter */
  updateCurtain(c: number, t: number, drag: number) {
    const pos = this.curtainGeo.attributes.position as THREE.BufferAttribute;
    const anchor = 0.92, lead = THREE.MathUtils.lerp(0.62, -0.94, c);
    const w = lead - anchor;
    const cols = 22, rows = 20;
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const u = i / cols, v = j / rows;
        const idx = j * (cols + 1) + i;
        const amp = 0.05 + 0.1 * (1 - c * 0.8) * (1 - u * 0.2);
        const pleat = Math.sin(u * Math.PI * 2 * 5.5) * amp;
        const lag = drag * v * 0.22 * (0.4 + u);
        const flutter = Math.sin(v * 4 - t * 7 + u * 3) * 0.02 * Math.min(1, Math.abs(drag) * 3) * v;
        pos.setXYZ(idx, anchor + w * u + lag, -v * 1.9 + 0.95, pleat + flutter);
      }
    pos.needsUpdate = true;
    this.curtainGeo.computeVertexNormals();
  }
  curtainLead(c: number) { return HM.clone().add(V(THREE.MathUtils.lerp(0.62, -0.94, c), 1.5, -3.2)); }

  // ---------------------------------------------------------------- VALE'S HOUSE
  buildVale() {
    const G = this.group;
    const wood = new THREE.MeshStandardMaterial({ map: tiled(texWood("#3b2216", "#26140c"), 3, 3), roughness: 0.38, metalness: 0.05 });
    const floor = new THREE.MeshStandardMaterial({ map: tiled(texWood("#4a2a18", "#2c170d"), 4, 4), roughness: 0.14, metalness: 0.12, envMapIntensity: 1.6 });
    const brass = mat("#c9a24a", 0.28, 1);
    const fl = mesh(new THREE.PlaneGeometry(6.2, 10.6), floor, 16.1, 0.001, 4, false); fl.rotation.x = -Math.PI / 2; G.add(fl);
    const ceil = mesh(new THREE.PlaneGeometry(6.2, 10.6), mat("#1d130e", 0.9), 16.1, 3.4, 4, false); ceil.rotation.x = Math.PI / 2; G.add(ceil);
    // front wall (x=13) with window z 2.4..5.6 and door z 7.6..8.6
    const wx = 13;
    const segs: [number, number, number, number][] = [ // zc, width, y, h
      [-1.0 + 1.7 / 2 - 0.0, 1.0, 0, 0],
    ];
    void segs;
    const wall = (zc: number, wd: number, yc: number, h: number) => G.add(bx(0.3, h, wd, wood, wx + 0.15, yc, zc, 0.01));
    wall(0.7, 3.4, 1.7, 3.4); // z -1..2.4
    wall(4.0, 3.2, 0.2, 0.4); wall(4.0, 3.2, 3.1, 0.6); // below/above window z 2.4..5.6, y .4..2.8
    wall(6.6, 2.0, 1.7, 3.4); // 5.6..7.6
    wall(8.1, 1.0, 3.1, 0.6); // above door
    wall(9.3, 1.4, 1.7, 3.4); // 8.6..10
    for (const [zc, w] of [[4.0, 3.2]] as [number, number][]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.4), this.glass); win.rotation.y = Math.PI / 2; win.position.set(wx + 0.15, 1.6, zc); G.add(win);
      for (const z of [zc - w / 2, zc + w / 2, zc]) G.add(bx(0.08, 2.5, 0.07, brass, wx + 0.05, 1.6, z, 0.005));
      for (const y of [0.4, 2.8, 1.6]) G.add(bx(0.08, 0.07, w, brass, wx + 0.05, y, zc, 0.005));
    }
    this.valeDoor.position.set(wx + 0.15, 0, 7.6);
    this.valeDoor.add(bx(0.07, 2.6, 1.0, new THREE.MeshStandardMaterial({ map: texWood("#2a190f", "#1a0d07"), roughness: 0.4 }), 0, 1.3, 0.5, 0.01));
    this.valeDoor.add(mesh(new THREE.SphereGeometry(0.05, 10, 10), brass, -0.07, 1.2, 0.88));
    G.add(this.valeDoor);
    G.add(bx(5.4, 3.4, 0.3, wood, 16.1, 1.7, -1.1, 0.01)); // side walls
    G.add(bx(5.4, 3.4, 0.3, wood, 16.1, 1.7, 9.1, 0.01));
    G.add(bx(0.3, 3.4, 10.6, wood, 19.15, 1.7, 4, 0.01)); // back wall
    for (let k = 0; k < 6; k++) G.add(bx(0.04, 3.2, 0.05, brass, 18.98, 1.7, 0.5 + k * 1.2, 0)); // brass strips
    // skirting and crown
    G.add(bx(0.06, 0.3, 10, mat("#2a170d", 0.5), 13.35, 0.15, 4, 0.005));
    // chandelier
    const ch = new THREE.Group(); ch.position.set(16, 3.4, 4);
    ch.add(bx(0.03, 0.8, 0.03, brass, 0, -0.4, 0, 0)); ch.add(mesh(new THREE.TorusGeometry(0.45, 0.025, 8, 28), brass, 0, -0.85, 0).rotateX(Math.PI / 2));
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; ch.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), this.interiorLamp, Math.cos(a) * 0.45, -0.78, Math.sin(a) * 0.45, false)); }
    G.add(ch);
    // armchair + side table + rug for set dressing
    G.add(bx(0.9, 0.55, 0.9, mat("#5a1f26", 0.85), 14.4, 0.28, 8.0, 0.1)); G.add(bx(0.9, 0.7, 0.25, mat("#5a1f26", 0.85), 14.0, 0.7, 8.0, 0.08));
    const rug = mesh(new THREE.PlaneGeometry(3.4, 2.4), new THREE.MeshStandardMaterial({ map: canvasTex(256, 192, (c) => { c.fillStyle = "#4a1c1f"; c.fillRect(0, 0, 256, 192); c.strokeStyle = "#c9a24a"; c.lineWidth = 5; c.strokeRect(12, 12, 232, 168); }), roughness: 0.95 }), 15.6, 0.006, 4, false); rug.rotation.x = -Math.PI / 2; G.add(rug);
    // ---- glass cabinet ----
    const f = CAB.front, zc = (CAB.zMin + CAB.zMax) / 2, W = CAB.zMax - CAB.zMin;
    const cw = mat("#4a2a18", 0.35, 0.05);
    G.add(bx(0.95, 0.75, W + 0.16, cw, f + 0.5, 0.375, zc, 0.01)); // base
    for (const s of [-1, 1]) G.add(bx(1.0, 2.9, 0.08, cw, f + 0.5, 1.5 + 0.35, zc + (s * (W + 0.08)) / 2, 0.01)); // sides
    G.add(bx(1.0, 0.1, W + 0.24, cw, f + 0.5, 3.0, zc, 0.01)); G.add(bx(0.05, 2.3, W, cw, f + 1.0, 1.85, zc, 0)); // top + back
    G.add(bx(1.05, 0.12, W + 0.3, brass, f + 0.5, 3.1, zc, 0.01));
    const sf = (y: number, m = cw) => G.add(bx(0.95, 0.05, W, m, f + 0.5, y, zc, 0.005));
    sf(CAB.shelf - 0.025, new THREE.MeshStandardMaterial({ map: tiled(texWood("#2a170d", "#1a0d07"), 1, 1), roughness: 0.18, metalness: 0.1, envMapIntensity: 1.5 })); sf(1.75);
    // green felt village platform
    G.add(bx(0.88, 0.01, W - 0.1, mat("#27402c", 1), f + 0.5, CAB.shelf + 0.004, zc, 0, false));
    // houses
    const hs: [number, number, string, string, number][] = [[18.65, 3.45, "#b8423a", "#2c2a2e", 0.2], [18.6, 4.55, "#d9a85c", "#5a2a24", -0.3], [18.7, 4.0, "#6a8fb0", "#2c2a2e", 0.0], [18.35, 3.55, "#a6c27a", "#5a3a2a", 0.1], [18.4, 4.5, "#c98aa8", "#3a3a40", 0.0]];
    for (const [x, z, a, b, ry] of hs) {
      const h = miniHouse(a, b, this.warm); h.scale.setScalar(1.25); h.position.set(x, CAB.shelf + 0.01, z); h.rotation.y = -Math.PI / 2 + ry; G.add(h);
    }
    for (const z of [3.5, 4.0, 4.5]) { const h = miniHouse(["#c98aa8", "#6a8fb0", "#d9a85c"][Math.floor((z - 3.5) * 2)], "#3a2a24", this.warm); h.position.set(18.55, 1.76, z); h.rotation.y = -Math.PI / 2; G.add(h); }
    // door (hinged on +z side)
    this.cabDoor.position.set(f + 0.02, CAB.shelf - 0.03, CAB.zMax + 0.03);
    const dgl = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.04, 2.12), this.glass); dgl.rotation.y = Math.PI / 2; dgl.position.set(0, 1.07, -(W + 0.04) / 2); this.cabDoor.add(dgl);
    const rail = (y: number, h: number) => this.cabDoor.add(bx(0.05, h, W + 0.08, brass, 0, y, -(W + 0.04) / 2, 0.005));
    rail(0.02, 0.05); rail(2.13, 0.05);
    this.cabDoor.add(bx(0.05, 2.15, 0.05, brass, 0, 1.07, 0, 0.005)); this.cabDoor.add(bx(0.05, 2.15, 0.05, brass, 0, 1.07, -(W + 0.04), 0.005));
    this.cabDoor.add(bx(0.06, 0.28, 0.035, brass, -0.05, 0.62, -(W + 0.04) + 0.09, 0.01));
    G.add(this.cabDoor);
    this.vh = { cabinetLights: V(18.3, 1.4, 4.0) };
    // lower drawers
    for (let k = 0; k < 2; k++) G.add(bx(0.02, 0.5, 0.6, mat("#3a2112", 0.4), f - 0.005, 0.4, zc - 0.38 + k * 0.76, 0.005));
    for (let k = 0; k < 2; k++) G.add(mesh(new THREE.SphereGeometry(0.03, 8, 8), brass, f - 0.03, 0.42, zc - 0.38 + k * 0.76));
  }
  /** angle in radians: 0 closed, 1.75 open */
  setCabDoor(a: number) { this.cabDoor.rotation.y = a; }
  cabHandle(a: number) {
    const W = CAB.zMax - CAB.zMin;
    return V(CAB.front + 0.02 - (W - 0.05) * Math.sin(a) - 0.05 * Math.cos(a), CAB.shelf - 0.03 + 0.62, CAB.zMax + 0.03 - (W - 0.05) * Math.cos(a));
  }
}
