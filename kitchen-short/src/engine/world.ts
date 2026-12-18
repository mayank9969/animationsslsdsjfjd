import * as THREE from "three";
import { canvasTex, rng, rrect } from "./util";
import { mk } from "./avatar";

export type Mode = "evening" | "morning" | "photo";
export type Lang = "hi" | "en";

/* ----------------------------------------------------------- textures */
function speckle(c: CanvasRenderingContext2D, w: number, h: number, cols: string[], n: number, size = 2, seed = 1) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = cols[Math.floor(r() * cols.length)];
    c.fillRect(r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
}
const woodTex = () =>
  canvasTex(512, 512, (c, w, h) => {
    const r = rng(11);
    const rows = 8;
    for (let i = 0; i < rows; i++) {
      let x = -r() * 200;
      while (x < w) {
        const len = 150 + r() * 220;
        const l = 41 + r() * 9;
        c.fillStyle = `hsl(${28 + r() * 5},${42 + r() * 10}%,${l}%)`;
        c.fillRect(x, (i * h) / rows, len, h / rows);
        c.strokeStyle = "rgba(60,35,15,0.35)";
        c.lineWidth = 2;
        c.strokeRect(x, (i * h) / rows, len, h / rows);
        c.strokeStyle = "rgba(70,40,18,0.13)";
        c.lineWidth = 1;
        for (let k = 0; k < 5; k++) {
          const yy = (i * h) / rows + 6 + r() * (h / rows - 12);
          c.beginPath();
          c.moveTo(x + 4, yy);
          c.lineTo(x + len - 4, yy + (r() - 0.5) * 3);
          c.stroke();
        }
        x += len;
      }
    }
  }, { repeat: [3, 3] });

const scuffTex = () =>
  canvasTex(640, 340, (c, w, h) => {
    const r = rng(77);
    c.fillStyle = "#a98e66";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = `hsl(${30 + r() * 6},28%,${46 + r() * 12}%)`;
      c.fillRect(0, (i * h) / 7, w, h / 7);
      c.fillStyle = "rgba(40,25,10,0.5)";
      c.fillRect(0, (i * h) / 7, w, 2);
    }
    // heavy scuffs, scratches and stains
    for (let i = 0; i < 90; i++) {
      c.strokeStyle = `rgba(${r() > 0.5 ? "30,18,8" : "235,215,175"},${0.25 + r() * 0.4})`;
      c.lineWidth = 1 + r() * 3;
      const x = r() * w, y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 140, y + (r() - 0.5) * 50);
      c.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const g = c.createRadialGradient(r() * w, r() * h, 2, r() * w, r() * h, 60);
      const x = r() * w, y = r() * h;
      const gg = c.createRadialGradient(x, y, 2, x, y, 40 + r() * 40);
      gg.addColorStop(0, "rgba(50,35,20,0.45)");
      gg.addColorStop(1, "rgba(50,35,20,0)");
      c.fillStyle = gg;
      c.fillRect(0, 0, w, h);
      void g;
    }
    // caster dents
    c.fillStyle = "rgba(20,12,6,0.75)";
    for (const [fx, fy] of [[0.075, 0.145], [0.925, 0.145], [0.075, 0.855], [0.925, 0.855]]) c.fillRect(fx * w - 12, fy * h - 12, 24, 24);
    // soot border
    c.strokeStyle = "rgba(25,15,8,0.8)";
    c.lineWidth = 12;
    c.strokeRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,0.12)";
    c.lineWidth = 3;
    c.strokeRect(14, 14, w - 28, h - 28);
  });

const marbleTex = () =>
  canvasTex(512, 256, (c, w, h) => {
    const r = rng(5);
    c.fillStyle = "#efeee9";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      c.strokeStyle = `rgba(${95 + r() * 40},${100 + r() * 40},${110 + r() * 30},${0.2 + r() * 0.4})`;
      c.lineWidth = 0.8 + r() * 2.6;
      c.beginPath();
      let x = r() * w, y = r() * h;
      c.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += 30 + r() * 60;
        y += (r() - 0.5) * 90;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    speckle(c, w, h, ["rgba(180,180,185,0.25)", "rgba(255,255,255,0.4)"], 600, 2, 3);
  });

const tileTex = () =>
  canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = "#d9e2e0";
    c.fillRect(0, 0, w, h);
    const th = 32, tw = 64;
    for (let j = 0; j < h / th; j++)
      for (let i = -1; i < w / tw + 1; i++) {
        const x = i * tw + (j % 2) * (tw / 2);
        c.fillStyle = j % 2 ? "#2f8f94" : "#379ba0";
        c.fillRect(x + 2, j * th + 2, tw - 4, th - 4);
        c.fillStyle = "rgba(255,255,255,0.22)";
        c.fillRect(x + 2, j * th + 2, tw - 4, 5);
      }
  }, { repeat: [6, 1.4] });

const laminateTex = () =>
  canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#cdb98f";
    c.fillRect(0, 0, w, h);
    speckle(c, w, h, ["#b9a276", "#dccaa0", "#a99166", "#e6d8b4"], 900, 2, 9);
  }, { repeat: [4, 1] });

const concreteTex = (base = "#b8b6b0", seed = 4, rep: [number, number] = [4, 4]) =>
  canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    speckle(c, w, h, ["rgba(0,0,0,0.08)", "rgba(255,255,255,0.1)", "rgba(80,70,60,0.12)"], 1800, 2, seed);
  }, { repeat: rep });

const paversTex = () =>
  canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#8d8a84";
    c.fillRect(0, 0, w, h);
    const r = rng(8);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 2; i++) {
        c.fillStyle = `hsl(35,6%,${68 + r() * 8}%)`;
        c.fillRect(i * 128 + 4, j * 64 + 4, 120, 56);
      }
  }, { repeat: [1, 9] });

const grassTex = () =>
  canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#5f9f45";
    c.fillRect(0, 0, w, h);
    speckle(c, w, h, ["#6db251", "#52913b", "#78bd5a", "#4a8535"], 2500, 3, 6);
  }, { repeat: [30, 30] });

const asphaltTex = () =>
  canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#3b3d42";
    c.fillRect(0, 0, w, h);
    speckle(c, w, h, ["#474a50", "#303236", "#55585e"], 2200, 2, 2);
  }, { repeat: [20, 4] });

const sidingTex = (base: string, line: string) =>
  canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = base;
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) {
      c.fillStyle = line;
      c.fillRect(0, j * 16 + 13, w, 3);
      c.fillStyle = "rgba(255,255,255,0.1)";
      c.fillRect(0, j * 16, w, 2);
    }
  }, { repeat: [8, 1.2] });

const brickTex = () =>
  canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#6e3b2c";
    c.fillRect(0, 0, w, h);
    const r = rng(2);
    for (let j = 0; j < 8; j++)
      for (let i = -1; i < 4; i++) {
        c.fillStyle = `hsl(12,${40 + r() * 10}%,${30 + r() * 10}%)`;
        c.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14);
      }
  }, { repeat: [10, 1] });

const hedgeTex = () =>
  canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#2f6b2b";
    c.fillRect(0, 0, w, h);
    speckle(c, w, h, ["#3f8a38", "#27581f", "#4b9a40", "#1f4a1a"], 900, 5, 12);
  }, { repeat: [6, 1] });

const doorTex = () =>
  canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = "#6c4126";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#4a2a15";
    c.lineWidth = 6;
    for (const [x, y, ww, hh] of [[14, 14, 100, 90], [14, 120, 100, 120]]) c.strokeRect(x, y, ww, hh);
    c.fillStyle = "rgba(255,255,255,0.06)";
    c.fillRect(14, 14, 100, 90);
    c.fillRect(14, 120, 100, 120);
  });

const leafTex = () =>
  canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = "#3f8b3a";
    c.fillRect(0, 0, w, h);
    speckle(c, w, h, ["#4fa048", "#2f6f2d"], 200, 4, 3);
  });

/* ----------------------------------------------------------- builders */
function plane(parent: THREE.Object3D, w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const L = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);

export function makeIsland(items = true) {
  const g = new THREE.Group();
  const marble = L({ map: marbleTex() });
  const top = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 3), marble);
  top.position.y = 2.8;
  top.castShadow = top.receiveShadow = true;
  g.add(top);
  mk(5.5, 0.1, 2.55, "#d8d6cf", g, 0, 2.55, 0);
  mk(5.4, 2.0, 2.5, "#1d4d39", g, 0, 1.6, 0);
  for (const sz of [1, -1]) {
    mk(2.4, 1.3, 0.06, "#27694c", g, -1.35, 1.6, sz * 1.27);
    mk(2.4, 1.3, 0.06, "#27694c", g, 1.35, 1.6, sz * 1.27);
    mk(0.9, 0.08, 0.1, "#cfa84e", g, -1.35, 2.15, sz * 1.34);
    mk(0.9, 0.08, 0.1, "#cfa84e", g, 1.35, 2.15, sz * 1.34);
  }
  mk(5.3, 0.14, 2.4, "#101012", g, 0, 0.57, 0);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const cg = new THREE.Group();
      cg.position.set(sx * 2.45, 0, sz * 1.0);
      g.add(cg);
      mk(0.55, 0.08, 0.55, "#0d0d0f", cg, 0, 0.5, 0);
      mk(0.07, 0.42, 0.4, "#15151a", cg, 0.16, 0.28, 0);
      mk(0.07, 0.42, 0.4, "#15151a", cg, -0.16, 0.28, 0);
      const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.22, 18), L({ color: "#09090b" }));
      wh.rotation.z = Math.PI / 2;
      wh.position.y = 0.27;
      wh.castShadow = true;
      cg.add(wh);
      mk(0.3, 0.12, 0.12, "#3b3b42", cg, 0, 0.27, 0); // hub
      // brake lever (pressed down = locked)
      const lev = new THREE.Group();
      lev.position.set(0.2 * sx, 0.44, 0);
      lev.rotation.x = sz * 0.55;
      cg.add(lev);
      mk(0.07, 0.06, 0.62, "#1a1a1e", lev, 0, 0, sz * 0.31);
      mk(0.12, 0.09, 0.2, "#d0342c", lev, 0, 0, sz * 0.58);
    }
  if (items) {
    // plant
    mk(0.7, 0.55, 0.7, "#b9683f", g, -2.3, 3.2, -0.7);
    for (const [x, y, z, s] of [[0, 0.5, 0, 0.55], [0.2, 0.75, 0.1, 0.4], [-0.2, 0.68, -0.12, 0.42], [0.05, 1.0, -0.05, 0.3]] as const)
      mk(s, s, s, "#3c9a45", g, -2.3 + x, 3.2 + y, -0.7 + z).rotation.y = x * 4;
    // fruit bowl
    mk(0.9, 0.22, 0.9, "#e8e2d4", g, -0.2, 3.1, -1.0);
    mk(0.26, 0.26, 0.26, "#d9852e", g, -0.32, 3.3, -1.02);
    mk(0.26, 0.26, 0.26, "#c2412f", g, -0.08, 3.3, -0.94);
    // dish towel draped over the front edge
    mk(0.8, 0.05, 1.1, "#e9eef2", g, -2.55, 3.02, -0.9);
    mk(0.8, 0.06, 0.14, "#c9473d", g, -2.55, 3.03, -0.9);
    mk(0.05, 0.9, 1.1, "#e9eef2", g, -2.97, 2.57, -0.9);
    mk(0.06, 0.12, 1.1, "#c9473d", g, -3.0, 2.3, -0.9);
  }
  return g;
}

export function makeCabinet() {
  const g = new THREE.Group();
  const wood = "#3a2518", wood2 = "#503422";
  mk(0.18, 6, 1.8, wood, g, -1.31, 3, 0);
  mk(0.18, 6, 1.8, wood, g, 1.31, 3, 0);
  mk(2.8, 0.22, 1.8, wood, g, 0, 5.89, 0);
  mk(2.8, 0.45, 1.8, "#241509", g, 0, 0.22, 0);
  mk(2.44, 5.5, 0.08, wood2, g, 0, 3, -0.86);
  for (const y of [2.55, 3.75, 4.85]) mk(2.44, 0.14, 1.6, wood, g, 0, y, -0.05);
  mk(1.17, 2.0, 0.08, wood2, g, -0.6, 1.5, 0.88);
  mk(1.17, 2.0, 0.08, wood2, g, 0.6, 1.5, 0.88);
  mk(0.1, 0.3, 0.1, "#cfa84e", g, -0.1, 1.5, 0.98);
  mk(0.1, 0.3, 0.1, "#cfa84e", g, 0.1, 1.5, 0.98);
  // books and jars
  const bk = ["#a63d40", "#3b6ea8", "#d9b44a", "#4a8a5c", "#8a5aa8"];
  bk.forEach((c, i) => mk(0.22, 0.85 - (i % 2) * 0.12, 0.8, c, g, -0.95 + i * 0.25, 3.2 - (i % 2) * 0.06, -0.1));
  mk(0.6, 0.7, 0.6, "#cfe2e0", g, 0.55, 4.18, -0.1);
  mk(0.5, 0.5, 0.5, "#c9803d", g, -0.6, 4.35, 0);
  mk(0.9, 0.55, 0.8, "#e8dfc9", g, 0, 5.2, 0);
  mk(0.4, 0.8, 0.4, "#6a7fa8", g, 0.8, 5.35, 0);
  return g;
}

export function makeStand(cord: boolean) {
  const g = new THREE.Group();
  const metal = L({ color: "#17171b" });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.95, 0.22, 24), metal);
  base.position.y = 0.11;
  base.castShadow = base.receiveShadow = true;
  g.add(base);
  const pts = [[0, 0.2, 0], [0, 4, 0], [0, 6.5, 0], [-0.5, 7.5, 0.4], [-1.6, 8.3, 1.2], [-2.5, 8.1, 2.1], [-2.8, 7.75, 2.4]].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.3);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.09, 8), metal);
  tube.castShadow = true;
  g.add(tube);
  const brass = L({ color: "#cfa84e" });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 10), brass);
  ring.position.y = 3.2;
  g.add(ring);
  // pendant
  const pg = new THREE.Group();
  pg.position.set(-2.8, 7.75, 2.4);
  g.add(pg);
  mk(0.05, 0.6, 0.05, "#111", pg, 0, -0.3, 0);
  const dome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.95, 0.85, 20, 1, true),
    new THREE.MeshLambertMaterial({ color: "#e9a13a", emissive: "#b86a14", side: THREE.DoubleSide })
  );
  dome.position.y = -1.03;
  dome.castShadow = true;
  pg.add(dome);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffe2a6" }));
  bulb.position.y = -1.25;
  pg.add(bulb);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(0.9, 20),
    new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true, opacity: 0.6, side: THREE.DoubleSide })
  );
  glow.rotation.x = Math.PI / 2;
  glow.position.y = -1.46;
  pg.add(glow);
  const light = new THREE.PointLight("#ffb25e", 95, 30, 2);
  light.position.set(-2.8, 7.75 - 1.25, 2.4);
  g.add(light);
  if (!cord) {
    // coiled loose cord on the truck
    const cp = [[0.9, 0.2, 0], [1.4, 0.1, 0.5], [0.8, 0.1, 1.0], [1.5, 0.1, 1.3], [1.2, 0.1, 0.4]].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const t2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 20, 0.05, 6), L({ color: "#e9e4d8" }));
    g.add(t2);
  }
  return { g, light, glow };
}

function makeTruck() {
  const g = new THREE.Group();
  const body = "#e8672a";
  mk(5.4, 0.3, 7.8, "#7b7b80", g, 0, 2.35, 3.9); // bed floor
  mk(5.4, 0.25, 1.6, "#6d6d72", g, 0, 2.3, -0.8); // lowered tailgate
  mk(0.3, 1.5, 7.8, body, g, -2.55, 3.2, 3.9);
  mk(0.3, 1.5, 7.8, body, g, 2.55, 3.2, 3.9);
  mk(5.4, 2.2, 0.3, body, g, 0, 3.6, 7.9);
  // cab
  mk(5.4, 1.9, 4.4, body, g, 0, 3.45, 10.2);
  mk(5.3, 1.7, 3.6, "#2a3a4c", g, 0, 5.2, 10.2);
  mk(5.4, 0.35, 4.0, body, g, 0, 6.2, 10.2);
  mk(5.4, 1.4, 3.5, body, g, 0, 3.05, 14.2);
  mk(5.5, 0.4, 0.5, "#cfcfd2", g, 0, 2.7, 16.1);
  for (const sx of [-1, 1]) mk(0.9, 0.5, 0.12, "#fff6c9", g, sx * 1.8, 3.4, 15.98);
  mk(5.35, 0.12, 2.3, "#6b8197", g, 0, 5.15, 9.3).visible = false;
  const wheelGeo = new THREE.CylinderGeometry(1.25, 1.25, 0.8, 20);
  for (const sx of [-1, 1])
    for (const wz of [2.8, 12.8]) {
      const w = new THREE.Mesh(wheelGeo, L({ color: "#141416" }));
      w.rotation.z = Math.PI / 2;
      w.position.set(sx * 2.65, 1.25, wz);
      w.castShadow = true;
      g.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.85, 12), L({ color: "#bdbdc2" }));
      hub.rotation.z = Math.PI / 2;
      hub.position.copy(w.position);
      g.add(hub);
    }
  const decal = canvasTex(256, 96, (c, w, h) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#e8672a";
    c.font = "900 44px Arial Black, Arial";
    c.textAlign = "center";
    c.fillText("QUICK", w / 2, 42);
    c.fillStyle = "#222";
    c.fillText("MOVERS", w / 2, 86);
  });
  for (const sx of [-1, 1]) plane(g, 3.2, 1.2, L({ map: decal }), sx * 2.72, 3.5, 10.2, 0, sx * Math.PI / 2);
  return g;
}

/* ----------------------------------------------------------- world */
export class World {
  scene = new THREE.Scene();
  hemi = new THREE.HemisphereLight("#fff", "#444", 1);
  sun = new THREE.DirectionalLight("#fff", 1);
  fill = new THREE.DirectionalLight("#fff", 0.4);
  amb = new THREE.AmbientLight("#fff", 0.0);
  island = makeIsland(true);
  cabinet = makeCabinet();
  lamp = new THREE.Group();
  lampLight!: THREE.PointLight;
  lampGlow!: THREE.Mesh;
  door = new THREE.Group();
  truck = makeTruck();
  truckCargo = new THREE.Group();
  skyDay: THREE.Texture;
  backdrop!: THREE.Mesh;
  backdropEve: THREE.Texture;
  backdropDay: THREE.Texture;
  mode: Mode = "evening";
  // props
  glass = new THREE.Group();
  water!: THREE.Mesh;
  cloth: THREE.Mesh[] = [];
  paper!: THREE.Mesh;
  keys = new THREE.Group();
  key = new THREE.Group();
  phone = new THREE.Group();
  phoneScreen!: THREE.Mesh;
  cheque = new THREE.Group();
  chequeFull!: THREE.Mesh;
  chequeL!: THREE.Mesh;
  chequeR!: THREE.Mesh;
  chequeCv = document.createElement("canvas");
  orange = new THREE.Group();
  peel = new THREE.Group();
  windowDay!: THREE.Mesh;
  lang: Lang = "hi";

  constructor() {
    const s = this.scene;
    s.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target, this.amb);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera;
    sc.left = -24; sc.right = 24; sc.top = 30; sc.bottom = -26; sc.near = 1; sc.far = 90;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.radius = 3;

    this.skyDay = canvasTex(8, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#6fb4ea");
      g.addColorStop(0.55, "#b4dcf5");
      g.addColorStop(1, "#e7f4fb");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
    this.backdropEve = canvasTex(512, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#232a52");
      g.addColorStop(0.6, "#9a5a6a");
      g.addColorStop(1, "#f0a05a");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#171a2b";
      const r = rng(4);
      for (let i = 0; i < 9; i++) c.fillRect(i * 60 + r() * 20, 150 + r() * 40, 50, 120);
      c.fillStyle = "#ffd98a";
      for (let i = 0; i < 20; i++) c.fillRect(r() * w, 170 + r() * 80, 6, 8);
    });
    this.backdropDay = canvasTex(512, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#7fc0ee");
      g.addColorStop(1, "#d6eefb");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#fff";
      c.fillRect(60, 40, 110, 26);
      c.fillRect(90, 26, 60, 18);
      c.fillRect(330, 70, 120, 24);
      const r = rng(9);
      for (let i = 0; i < 8; i++) {
        c.fillStyle = "#6a4a2e";
        c.fillRect(i * 66 + 20, 170, 12, 60);
        c.fillStyle = i % 2 ? "#3f9a45" : "#4fae4f";
        c.fillRect(i * 66 + 4, 120 + r() * 20, 44, 60);
      }
      c.fillStyle = "#5f9f45";
      c.fillRect(0, 225, w, 31);
    });

    this.buildInterior();
    this.buildExterior();

    // movable kitchen set pieces
    this.island.position.set(-0.5, 0, -1.1);
    this.cabinet.position.set(3.0, 0, -8.0);
    s.add(this.island, this.cabinet);
    const st = makeStand(true);
    this.lamp.add(st.g);
    this.lampLight = st.light;
    this.lampGlow = st.glow;
    st.g.position.set(5.4, 0, -5.0);
    // cord to outlet
    const cp = [[5.9, 0.12, -5.0], [6.4, 0.05, -6.2], [5.2, 0.05, -7.5], [5.7, 0.3, -8.5], [5.62, 1.4, -8.88]].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cp), 30, 0.05, 6), L({ color: "#ece6d6" }));
    this.lamp.add(cord);
    mk(0.34, 0.42, 0.3, "#ece6d6", this.lamp, 5.62, 1.5, -8.82);
    s.add(this.lamp);

    // truck cargo = same assets as the kitchen
    s.add(this.truck);
    this.truck.position.set(-6.8, 0, 17.2);
    this.truck.rotation.y = -0.45;
    const ti = makeIsland(true);
    ti.position.set(-0.9, 2.5, 4.0);
    ti.rotation.y = Math.PI / 2;
    const tc = makeCabinet();
    tc.position.set(1.6, 2.5, 5.8);
    tc.rotation.y = -Math.PI / 2;
    const ts = makeStand(false);
    ts.g.position.set(1.7, 2.5, 1.6);
    ts.light.visible = false;
    this.truckCargo.add(ti, tc, ts.g);
    this.truck.add(this.truckCargo);
    this.truck.visible = false;

    this.buildProps();
    this.setMode("evening");
  }

  /* ---------------- interior ---------------- */
  private buildInterior() {
    const s = this.scene;
    const wall = L({ color: "#ebe1d0" });
    const wallDark = L({ color: "#e6dccb" });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 17), L({ map: woodTex() }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -0.5);
    floor.receiveShadow = true;
    s.add(floor);
    // scuffed patches revealed when furniture leaves
    const scuff = plane(s, 6.4, 3.4, L({ map: scuffTex() }), -0.5, 0.012, -1.1, -Math.PI / 2);
    scuff.renderOrder = 0;
    plane(s, 3.1, 2.1, L({ color: "#9b835e" }), 3.0, 0.012, -8.0, -Math.PI / 2);
    plane(s, 2.0, 2.0, L({ color: "#a38a63" }), 5.4, 0.012, -5.0, -Math.PI / 2);

    const W = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = wall) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.receiveShadow = true;
      s.add(b);
      return b;
    };
    // back wall with window opening x[-6.2,-1.8] y[4.6,7.8]
    W(20, 4.6, 1, 0, 2.3, -9.5);
    W(20, 1.7, 1, 0, 8.65, -9.5);
    W(2.8, 3.2, 1, -7.6, 6.2, -9.5);
    W(10.8, 3.2, 1, 3.6, 6.2, -9.5);
    // side walls
    W(1, 9.5, 18, -9.5, 4.75, -0.5, wallDark);
    W(1, 9.5, 18, 9.5, 4.75, -0.5, wallDark);
    // front wall with door opening x[2,6] y[0,7]
    W(11, 9.5, 1, -3.5, 4.75, 8.5);
    W(3, 9.5, 1, 7.5, 4.75, 8.5);
    W(4, 2.5, 1, 4, 8.25, 8.5);
    // ceiling
    const ceil = W(20, 0.5, 19, 0, 9.75, -0.5, L({ color: "#f3efe6" }));
    ceil.castShadow = false;
    // baseboards
    mk(18, 0.35, 0.12, "#f6f2ea", s, 0, 0.18, -8.94).castShadow = false;
    mk(0.12, 0.35, 17, "#f6f2ea", s, -8.94, 0.18, -0.5).castShadow = false;
    mk(0.12, 0.35, 17, "#f6f2ea", s, 8.94, 0.18, -0.5).castShadow = false;
    mk(7, 0.35, 0.12, "#f6f2ea", s, -5.5, 0.18, 7.94).castShadow = false;
    // window frame + glass + backdrop
    mk(4.6, 0.2, 0.3, "#f7f7f4", s, -4, 4.55, -8.8);
    mk(4.6, 0.2, 0.3, "#f7f7f4", s, -4, 7.85, -8.8);
    mk(0.2, 3.4, 0.3, "#f7f7f4", s, -6.3, 6.2, -8.8);
    mk(0.2, 3.4, 0.3, "#f7f7f4", s, -1.7, 6.2, -8.8);
    mk(0.14, 3.2, 0.2, "#f7f7f4", s, -4, 6.2, -8.8);
    mk(4.4, 0.14, 0.2, "#f7f7f4", s, -4, 6.4, -8.8);
    this.backdrop = plane(s, 22, 12, new THREE.MeshBasicMaterial({ map: this.backdropEve }), -4, 6.6, -12.2);
    this.windowDay = this.backdrop;
    // backsplash
    plane(s, 10.2, 1.6, L({ map: tileTex() }), -3.9, 3.8, -8.97);
    // old fixed counter + sink
    const lam = L({ map: laminateTex() });
    mk(10, 2.8, 2.4, "#cfc4a8", s, -3.8, 1.4, -7.8);
    for (let i = 0; i < 4; i++) {
      mk(2.2, 2.2, 0.06, "#bfb391", s, -7.6 + i * 2.5, 1.35, -6.57);
      mk(0.4, 0.08, 0.08, "#8d8d90", s, -7.1 + i * 2.5, 2.1, -6.52);
    }
    const ctop = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.22, 2.6), lam);
    ctop.position.set(-3.8, 2.91, -7.75);
    ctop.castShadow = ctop.receiveShadow = true;
    s.add(ctop);
    mk(2.4, 0.06, 1.5, "#9a9ea3", s, -4.0, 3.04, -7.9, true); // steel basin
    mk(2.1, 0.02, 1.2, "#5f6368", s, -4.0, 3.075, -7.9);
    mk(0.18, 0.9, 0.18, "#b9bdc2", s, -4.0, 3.5, -8.7, true); // faucet
    mk(0.18, 0.18, 0.9, "#b9bdc2", s, -4.0, 3.9, -8.35, true);
    mk(0.45, 0.8, 0.3, "#e0833a", s, -6.3, 3.4, -8.5); // dish soap
    mk(0.7, 0.14, 0.45, "#e9d36a", s, -2.5, 3.05, -8.2); // sponge
    // door frame, leaf and handle
    mk(0.3, 7.2, 1.1, "#f4f1ea", s, 1.85, 3.6, 8.5);
    mk(0.3, 7.2, 1.1, "#f4f1ea", s, 6.15, 3.6, 8.5);
    mk(4.6, 0.3, 1.1, "#f4f1ea", s, 4, 7.15, 8.5);
    this.door.position.set(2, 0, 8.5);
    s.add(this.door);
    const leaf = mk(4, 7, 0.28, L({ map: doorTex() }), this.door, 2, 3.5, 0);
    leaf.material = [L({ color: "#5a341e" }), L({ color: "#5a341e" }), L({ color: "#5a341e" }), L({ color: "#5a341e" }), L({ map: doorTex() }), L({ map: doorTex() })];
    mk(0.2, 0.2, 0.5, "#d3ad4a", this.door, 3.55, 3.4, 0, true);
    mk(0.7, 0.12, 0.12, "#d3ad4a", this.door, 3.35, 3.4, 0.22, true);
    // outlet plate (stays in the morning)
    mk(0.9, 1.0, 0.06, "#f4f1ea", s, 5.62, 1.5, -8.97);
    mk(0.12, 0.26, 0.04, "#333", s, 5.4, 1.5, -8.93);
    // wall clock + picture on left wall
    mk(0.08, 1.3, 1.3, "#2b2b2b", s, -8.92, 6.2, -2.5);
    mk(0.06, 1.1, 1.1, "#f3f3f0", s, -8.88, 6.2, -2.5);
    mk(0.06, 0.4, 0.06, "#222", s, -8.84, 6.35, -2.5);
    mk(0.06, 0.06, 0.35, "#222", s, -8.84, 6.2, -2.35);
    mk(0.08, 2.0, 2.8, "#2d2d2d", s, -8.92, 5.8, 3.0);
    plane(s, 2.4, 1.6, L({ color: "#8bb3c9" }), -8.86, 5.8, 3.0, 0, Math.PI / 2);
    mk(0.06, 0.7, 2.4, "#6d9a5f", s, -8.84, 5.4, 3.0);
    // cut-away set: back wall, window, backsplash and old counter hide for the "open" wide cameras
    s.children.forEach((c) => {
      if (c.position.z < -6.4 && c.position.y > 0.1) this.backSet.push(c);
    });
    ceil.material = L({ color: "#f3efe6", emissive: "#6b5a48" });
    ceil.receiveShadow = false;
  }

  backSet: THREE.Object3D[] = [];
  private openBack = false;
  setOpenBack(v: boolean) {
    if (v === this.openBack) return;
    this.openBack = v;
    this.backSet.forEach((o) => (o.visible = !v));
  }

  /* ---------------- exterior ---------------- */
  private buildExterior() {
    const s = this.scene;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), L({ map: grassTex() }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.03, 40);
    ground.receiveShadow = true;
    s.add(ground);
    const slab = (w: number, d: number, x: number, z: number, m: THREE.Material, h = 0.16, y = 0) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y + h / 2 - 0.02, z);
      b.receiveShadow = true;
      s.add(b);
      return b;
    };
    slab(14.4, 7.3, 4, 12.65, L({ map: concreteTex("#c9c6bf", 3, [3, 3]) }), 0.18); // corridor floor
    slab(3.2, 15.5, 4, 23.5, L({ map: paversTex() }), 0.1); // path
    slab(11, 16, -7, 24, L({ map: concreteTex("#b2b0aa", 5, [4, 5]) }), 0.1); // driveway
    slab(200, 3.4, 0, 32.8, L({ map: concreteTex("#cfcdc6", 7, [40, 1]) }), 0.2); // sidewalk
    slab(200, 13.5, 0, 41.2, L({ map: asphaltTex() }), 0.06); // road
    slab(200, 3.4, 0, 50.5, L({ map: concreteTex("#cfcdc6", 7, [40, 1]) }), 0.2);
    for (let i = -9; i < 10; i++) slab(3.4, 0.35, i * 6, 41.2, L({ color: "#e7c64a" }), 0.07);
    // building shell outside
    const sid = L({ map: sidingTex("#9db4c0", "#7f98a6") });
    const B = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = sid) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.receiveShadow = true;
      b.castShadow = true;
      s.add(b);
      return b;
    };
    B(9.2, 9.5, 0.2, -4.4, 4.75, 9.1); // cladding left of door
    B(3.1, 9.5, 0.2, 7.55, 4.75, 9.1);
    B(4, 2.5, 0.2, 4, 8.25, 9.1);
    B(32, 1.4, 0.3, 0, 0.7, 9.15, L({ map: brickTex() }));
    B(5, 9.5, 20, -12.6, 4.75, -0.3); // left annex
    B(5, 9.5, 20, 12.6, 4.75, -0.3); // right annex
    B(5, 9.5, 0.2, -12.6, 4.75, 9.7);
    B(5, 9.5, 0.2, 12.6, 4.75, 9.7);
    B(29, 0.6, 21.5, 0, 9.8, 0, L({ color: "#6a6f78" })); // flat roof
    B(29.5, 0.9, 0.5, 0, 10.2, 10.4, L({ color: "#e9e6df" }));
    // front windows
    const glass = L({ color: "#8fc4e6", emissive: "#223344" });
    for (const [x, y] of [[-5.6, 5.5], [-12.6, 5.5], [12.6, 5.5]] as const) {
      mk(3.6, 3.4, 0.2, "#f7f7f4", s, x, y, 9.3);
      mk(3.2, 3.0, 0.1, glass, s, x, y, 9.42);
      mk(0.14, 3.0, 0.12, "#f7f7f4", s, x, y, 9.5);
      mk(3.2, 0.14, 0.12, "#f7f7f4", s, x, y, 9.5);
    }
    // corridor roof + posts + beam
    mk(14.4, 0.4, 7.4, "#e7e3da", s, 4, 8.9, 12.7);
    mk(14.4, 0.7, 0.3, "#c8c3b6", s, 4, 8.45, 16.3);
    for (const x of [-2.6, 10.6]) mk(0.7, 8.7, 0.7, "#f2efe8", s, x, 4.3, 16.0);
    // door extras
    mk(0.9, 0.9, 0.12, "#f4f1ea", s, 7.6, 5.2, 9.3); // house number plate
    const num = canvasTex(64, 64, (c) => {
      c.fillStyle = "#fff"; c.fillRect(0, 0, 64, 64);
      c.fillStyle = "#222"; c.font = "bold 44px Arial"; c.textAlign = "center"; c.fillText("12", 32, 48);
    });
    plane(s, 0.7, 0.7, L({ map: num }), 7.6, 5.2, 9.38);
    mk(0.5, 0.7, 0.5, "#ffe9b0", s, 7.4, 6.4, 9.45); // wall lamp
    mk(2.6, 0.08, 1.6, "#7a4f2f", s, 3.9, 0.25, 11.4); // doormat
    // planter + shoe rack
    mk(1.2, 1.2, 1.2, "#b9683f", s, 9.6, 0.7, 11.2);
    for (const [x, y, z, sz] of [[0, 1, 0, 0.9], [0.3, 1.5, 0.2, 0.6], [-0.3, 1.4, -0.2, 0.7]] as const) mk(sz, sz, sz, "#3f9a45", s, 9.6 + x, 0.9 + y, 11.2 + z);
    mk(2.4, 0.15, 0.9, "#6b4a2d", s, 0, 0.75, 10.0);
    mk(2.4, 0.15, 0.9, "#6b4a2d", s, 0, 1.5, 10.0);
    mk(0.9, 0.4, 0.5, "#c33", s, -0.5, 0.96, 10.0);
    // hedge, neighbor house, trees, street furniture
    const hedge = L({ map: hedgeTex() });
    for (const [w, d, x, z] of [[14, 1.6, 20, 17], [1.6, 14, 13.5, 24], [1.6, 12, -14, 25]] as const) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), hedge);
      h.position.set(x, 1.3, z);
      h.castShadow = h.receiveShadow = true;
      s.add(h);
    }
    const nb = L({ map: sidingTex("#e8d7ae", "#cdb988") });
    B(18, 8, 14, 27, 4, 8, nb);
    B(19, 0.7, 15, 27, 8.2, 8, L({ color: "#8c4a3a" }));
    B(16, 2.5, 12, 27, 9.7, 8, L({ color: "#9a5441" }));
    B(11, 1.6, 8, 27, 11.2, 8, L({ color: "#a85d49" }));
    B(1.5, 4, 1.5, 32, 10.6, 5, L({ color: "#7a3d33" }));
    for (const x of [22, 32]) {
      mk(3, 2.8, 0.2, "#fff", s, x, 4.6, 15.1);
      mk(2.6, 2.4, 0.1, glass, s, x, 4.6, 15.2);
    }
    mk(2.4, 5, 0.3, "#3f6a8a", s, 27, 2.5, 15.1);
    slab(2.6, 7, 27, 19, L({ map: paversTex() }), 0.1);
    const tree = (x: number, z: number, sc = 1) => {
      mk(0.9 * sc, 3.4 * sc, 0.9 * sc, "#6a4a2e", s, x, 1.7 * sc, z);
      const lm = L({ map: leafTex() });
      for (const [w, y, o] of [[4.2, 4.2, 0], [3.2, 5.9, 0.2], [2.0, 7.2, -0.1]] as const) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w * sc, 1.9 * sc, w * sc), lm);
        m.position.set(x + o, y * sc, z);
        m.castShadow = true;
        s.add(m);
      }
    };
    tree(-17, 20, 1.1);
    tree(18, 33.5, 1);
    tree(-22, 34, 1.2);
    tree(40, 22, 1.2);
    // street lamp + mailbox
    mk(0.3, 8, 0.3, "#222", s, 9, 4, 33);
    mk(1.8, 0.3, 0.3, "#222", s, 9.7, 8, 33);
    mk(0.9, 0.3, 0.6, "#fff7d0", s, 10.5, 7.8, 33);
    mk(0.2, 2.2, 0.2, "#4b3b2b", s, 7.2, 1.1, 18.5);
    mk(0.9, 0.7, 1.3, "#3a6ea8", s, 7.2, 2.4, 18.5);
    // opposite houses
    const hs = [[-18, "#d9b8b0"], [4, "#b8d0b0"], [26, "#c9c2e0"]] as const;
    for (const [x, col] of hs) {
      B(16, 7, 10, x, 3.5, 62, L({ color: col }));
      B(17, 0.6, 11, x, 7.3, 62, L({ color: "#5a5a64" }));
      B(5, 3, 8, x, 8.8, 62, L({ color: "#6b4f4a" }));
      mk(2.4, 2.4, 0.2, glass, s, x - 4, 4.2, 56.9);
      mk(2.4, 2.4, 0.2, glass, s, x + 4, 4.2, 56.9);
    }
    // blocky clouds
    const cl = new THREE.MeshBasicMaterial({ color: "#fff" });
    for (const [x, y, z, w] of [[-30, 40, 90, 22], [20, 46, 100, 28], [60, 38, 80, 18]] as const) {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(w, 5, 8), cl);
      c1.position.set(x, y, z);
      s.add(c1);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 5, 8), cl);
      c2.position.set(x + 4, y + 4, z);
      s.add(c2);
    }
  }

  /* ---------------- props ---------------- */
  private buildProps() {
    const s = this.scene;
    // glass of water
    const gl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.33, 0.95, 16, 1, true),
      new THREE.MeshPhongMaterial({ color: "#cfe9f5", transparent: true, opacity: 0.38, shininess: 100, side: THREE.DoubleSide })
    );
    gl.position.y = 0.475;
    this.glass.add(gl);
    this.water = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.7, 16), new THREE.MeshPhongMaterial({ color: "#7fc4ea", transparent: true, opacity: 0.75 }));
    this.water.position.y = 0.37;
    this.glass.add(this.water);
    mk(0.66, 0.05, 0.66, "#cfe9f5", this.glass, 0, 0.03, 0).material = new THREE.MeshPhongMaterial({ color: "#cfe9f5", transparent: true, opacity: 0.6 });
    s.add(this.glass);
    // cleaning cloths
    for (const col of ["#e9d86a", "#8fd0a9"]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.85), L({ color: col }));
      c.castShadow = true;
      s.add(c);
      this.cloth.push(c);
    }
    // notice
    const paperTex = canvasTex(512, 724, (c, w, h) => {
      c.fillStyle = "#ff8fb4";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "rgba(255,255,255,0.18)";
      c.fillRect(0, 0, w, 14);
      c.fillStyle = "#6b0a2c";
      c.textAlign = "center";
      c.font = "bold 40px Arial";
      c.fillText("LANDLORD NOTICE", w / 2, 78);
      c.fillRect(40, 96, w - 80, 6);
      c.fillStyle = "#1a0510";
      c.font = "900 250px Arial Black, Impact, Arial";
      c.fillText("24", w / 2, 340);
      c.font = "900 108px Arial Black, Impact, Arial";
      c.fillText("HOURS", w / 2, 450);
      c.fillStyle = "#c4102e";
      c.font = "900 78px Arial Black, Impact, Arial";
      c.fillText("TO VACATE", w / 2, 548);
      c.fillStyle = "#6b0a2c";
      for (let i = 0; i < 3; i++) c.fillRect(70, 590 + i * 22, w - 140 - (i === 2 ? 160 : 0), 7);
      c.font = "italic 38px Georgia";
      c.fillText("— The Landlord", w / 2 + 40, 690);
    });
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.4), L({ map: paperTex, side: THREE.DoubleSide }));
    this.paper.receiveShadow = true;
    s.add(this.paper);
    // keys (landlord) and Leo's original key
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 14), L({ color: "#b8bcc2" }));
    this.keys.add(ring);
    for (let i = 0; i < 3; i++) {
      const k = new THREE.Group();
      k.rotation.z = -0.6 + i * 0.7;
      k.position.y = 0;
      mk(0.09, 0.62, 0.05, i === 1 ? "#d9b04a" : "#c7ccd2", k, 0, -0.42, 0);
      mk(0.2, 0.1, 0.05, i === 1 ? "#d9b04a" : "#c7ccd2", k, 0.08, -0.68, 0);
      this.keys.add(k);
    }
    s.add(this.keys);
    mk(0.12, 0.78, 0.06, "#d9b04a", this.key, 0, -0.1, 0);
    mk(0.3, 0.3, 0.06, "#d9b04a", this.key, 0, 0.38, 0);
    mk(0.22, 0.12, 0.06, "#d9b04a", this.key, 0.15, -0.4, 0);
    mk(0.32, 0.5, 0.05, "#d0342c", this.key, 0, 0.7, 0);
    s.add(this.key);
    // phone
    mk(0.66, 1.32, 0.14, "#15151a", this.phone, 0, 0, 0);
    this.phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.22), new THREE.MeshBasicMaterial({ color: "#fff" }));
    this.phoneScreen.position.z = 0.075;
    this.phone.add(this.phoneScreen);
    s.add(this.phone);
    // cheque
    this.chequeCv.width = 512;
    this.chequeCv.height = 224;
    this.chequeFull = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    this.chequeL = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    this.chequeR = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.0), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    this.cheque.add(this.chequeFull);
    s.add(this.cheque, this.chequeL, this.chequeR);
    // orange + peel
    const og = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), L({ color: "#f08a1c" }));
    og.castShadow = true;
    this.orange.add(og);
    mk(0.12, 0.1, 0.12, "#3f8a2f", this.orange, 0, 0.34, 0);
    s.add(this.orange);
    mk(0.18, 0.7, 0.04, "#f6a52e", this.peel, 0, -0.35, 0);
    mk(0.18, 0.4, 0.04, "#f6a52e", this.peel, 0.05, -0.9, 0.0);
    s.add(this.peel);
    this.setLang("hi");
  }

  setLang(l: Lang) {
    this.lang = l;
    const c = this.chequeCv.getContext("2d")!;
    const w = 512, h = 224;
    c.fillStyle = "#f4f6e8";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#2f6b4a";
    c.lineWidth = 6;
    c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = "#2f6b4a";
    c.font = "bold 26px Arial";
    c.fillText("CITY BANK", 24, 44);
    c.font = "20px Arial";
    c.fillText("PAY TO: LANDLORD", 24, 90);
    c.fillStyle = "#222";
    c.font = "bold 62px Arial";
    c.fillText(l === "hi" ? "₹ 60,000" : "$ 3,000", 200, 150);
    c.strokeStyle = "#444";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(24, 188);
    c.lineTo(240, 188);
    c.stroke();
    c.font = "italic 38px Georgia";
    c.fillStyle = "#1c2e7a";
    c.fillText("R. Mehra", 300, 190);
    c.fillStyle = "#555";
    c.font = "16px Arial";
    c.fillText("SIGNED", 44, 208);
    const mkTex = (sx: number, sw: number) => {
      const cv = document.createElement("canvas");
      cv.width = sw;
      cv.height = h;
      cv.getContext("2d")!.drawImage(this.chequeCv, sx, 0, sw, h, 0, 0, sw, h);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const full = new THREE.CanvasTexture(this.chequeCv);
    full.colorSpace = THREE.SRGBColorSpace;
    (this.chequeFull.material as THREE.MeshBasicMaterial).map = full;
    (this.chequeL.material as THREE.MeshBasicMaterial).map = mkTex(0, 256);
    (this.chequeR.material as THREE.MeshBasicMaterial).map = mkTex(256, 256);
    for (const m of [this.chequeFull, this.chequeL, this.chequeR]) (m.material as THREE.Material).needsUpdate = true;
  }

  /** compose the phone UI around the baked listing photo */
  setListingPhoto(photo: HTMLCanvasElement) {
    const l = this.lang;
    const t = canvasTex(256, 544, (c, w, h) => {
      c.fillStyle = "#f6f6f8";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#e8403a";
      c.fillRect(0, 0, w, 34);
      c.fillStyle = "#fff";
      c.font = "bold 20px Arial";
      c.fillText("FlatFinder", 12, 24);
      const ph = 360, pw = (ph * photo.width) / photo.height;
      c.drawImage(photo, 0, 0, photo.width, photo.height, (w - pw) / 2, 40, pw, ph);
      c.fillStyle = "#e8403a";
      rrect(c, 10, 410, 130, 26, 13);
      c.fill();
      c.fillStyle = "#fff";
      c.font = "bold 14px Arial";
      c.fillText("★ VIRAL LISTING", 20, 428);
      c.fillStyle = "#111";
      c.font = "bold 22px Arial";
      c.fillText(l === "hi" ? "Modern Loft Kitchen" : "Modern Chef's Kitchen", 10, 466);
      c.fillStyle = "#555";
      c.font = "15px Arial";
      c.fillText(l === "hi" ? "Marble island • smart lighting" : "Quartz island • ambient lighting", 10, 490);
      c.fillStyle = "#1a7f4b";
      c.font = "bold 22px Arial";
      c.fillText(l === "hi" ? "₹60,000 advance" : "$3,000 upfront", 10, 522);
    });
    (this.phoneScreen.material as THREE.MeshBasicMaterial).map = t;
    (this.phoneScreen.material as THREE.MeshBasicMaterial).color.set("#fff");
    (this.phoneScreen.material as THREE.Material).needsUpdate = true;
  }

  /* ---------------- modes ---------------- */
  setDressed(on: boolean) {
    this.island.visible = on;
    this.cabinet.visible = on;
    this.lamp.visible = on;
    this.lampLight.visible = on && this.mode !== "morning";
  }

  setMode(m: Mode) {
    this.mode = m;
    const s = this.scene;
    const evening = m === "evening";
    s.background = evening ? new THREE.Color("#161a2c") : this.skyDay;
    this.hemi.color.set(evening ? "#ffe3c4" : "#eaf3ff");
    this.hemi.groundColor.set(evening ? "#4b3a36" : "#cdbfa6");
    this.hemi.intensity = evening ? 0.95 : m === "photo" ? 1.5 : 1.45;
    this.sun.color.set(evening ? "#ffd9a8" : "#fff3dc");
    this.sun.intensity = evening ? 0.85 : 2.1;
    if (evening) this.sun.position.set(-2, 24, 5);
    else this.sun.position.set(12, 26, 24);
    this.sun.target.position.set(0, 0, 4);
    this.fill.color.set(evening ? "#ffeeda" : "#f5f8ff");
    this.fill.intensity = evening ? 0.5 : 0.28;
    (this.backdrop.material as THREE.MeshBasicMaterial).map = evening ? this.backdropEve : this.backdropDay;
    (this.backdrop.material as THREE.Material).needsUpdate = true;
    this.lampLight.visible = this.lamp.visible && m !== "morning";
    this.lampLight.intensity = m === "photo" ? 50 : 95;
    this.lampGlow.visible = m !== "morning";
  }
}
