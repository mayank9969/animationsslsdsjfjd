import * as THREE from "three";
import { mat, mesh, rbox } from "./rig";
import { drawPlaque, drawTV } from "./textures";

export const LOCK = new THREE.Vector3(0.57, 1.2, -1.965);
export const DOOR_HINGE = new THREE.Vector3(-0.33, 0, -2.02);

export interface ScreenProp {
  group: THREE.Group;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
}

function canvasTex(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { canvas, ctx, tex };
}

/** basis helper: object axes -> parent axes */
export function basisQuat(x: [number, number, number], y: [number, number, number], z: [number, number, number]) {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z));
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

export function makePhone(cw: number, ch: number, scale = 1): ScreenProp {
  const g = new THREE.Group();
  const W = 0.085 * scale, H = 0.172 * scale, T = 0.011 * scale;
  const body = mesh(W, H, T, mat(0x15151c, 0.35, 0.4), 0.012 * scale);
  g.add(body);
  const { canvas, ctx, tex } = canvasTex(cw, ch);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 0.92, H * 0.95),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
  );
  screen.position.z = T / 2 + 0.0008;
  g.add(screen);
  return { group: g, canvas, ctx, tex };
}

export function makeSign() {
  const g = new THREE.Group();
  const W = 0.6, H = 0.82;
  const board = mesh(W + 0.03, H + 0.03, 0.02, mat(0xf3ead2, 0.8), 0.01);
  g.add(board);
  const { canvas, ctx, tex } = canvasTex(512, 700);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
  face.position.z = 0.0115;
  g.add(face);
  return { group: g, canvas, ctx, tex };
}

export function makeJuice() {
  const g = new THREE.Group();
  const box = mesh(0.07, 0.1, 0.045, mat(0xffa21a, 0.5), 0.008);
  g.add(box);
  const label = mesh(0.072, 0.045, 0.047, mat(0xfff2cf, 0.5), 0.004);
  label.position.y = 0.004;
  g.add(label);
  const cap = mesh(0.07, 0.014, 0.045, mat(0x2fa84f, 0.5), 0.004);
  cap.position.y = 0.056;
  g.add(cap);
  // straw (bent)
  const sm = mat(0xe7343a, 0.4);
  const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.085, 8), sm);
  s1.position.set(0.012, 0.1, 0);
  s1.castShadow = true;
  g.add(s1);
  const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.04, 8), sm);
  s2.rotation.z = Math.PI / 2 - 0.1;
  s2.position.set(0.03, 0.143, 0);
  g.add(s2);
  return g;
}

export function makeKey() {
  const g = new THREE.Group();
  const brass = mat(0xe0b040, 0.3, 0.9);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 20), brass);
  bow.position.y = -0.045;
  bow.castShadow = true;
  g.add(bow);
  const blade = mesh(0.01, 0.075, 0.004, brass, 0.002);
  blade.position.y = 0.0;
  g.add(blade);
  const t1 = mesh(0.016, 0.008, 0.004, brass, 0.001); t1.position.set(0.009, 0.025, 0); g.add(t1);
  const t2 = mesh(0.016, 0.008, 0.004, brass, 0.001); t2.position.set(0.009, 0.01, 0); g.add(t2);
  return g;
}

export function makeController(color = 0x22222a, accent = 0xff4d5e) {
  const g = new THREE.Group();
  const b = mesh(0.15, 0.03, 0.08, mat(color, 0.5), 0.012);
  g.add(b);
  const gl = mesh(0.045, 0.035, 0.09, mat(color, 0.5), 0.014); gl.position.x = -0.065; g.add(gl);
  const gr = mesh(0.045, 0.035, 0.09, mat(color, 0.5), 0.014); gr.position.x = 0.065; g.add(gr);
  for (let i = 0; i < 4; i++) {
    const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 10), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.5 }));
    bt.position.set(0.045 + (i % 2) * 0.016 - 0.008, 0.019, (i < 2 ? -1 : 1) * 0.012);
    g.add(bt);
  }
  return g;
}

export function makeCrate() {
  const g = new THREE.Group();
  const m = mat(0x35b6c9, 0.45);
  const base = mesh(0.46, 0.04, 0.32, m, 0.015); base.position.y = -0.1; g.add(base);
  const f = mesh(0.46, 0.2, 0.03, m, 0.012); f.position.set(0, 0, 0.145); g.add(f);
  const b = mesh(0.46, 0.2, 0.03, m, 0.012); b.position.set(0, 0, -0.145); g.add(b);
  const l = mesh(0.03, 0.2, 0.32, m, 0.012); l.position.set(-0.215, 0, 0); g.add(l);
  const r = mesh(0.03, 0.2, 0.32, m, 0.012); r.position.set(0.215, 0, 0); g.add(r);
  const cols = [0xff4d5e, 0x4dd2ff, 0x59e07f, 0xffb347];
  cols.forEach((c, i) => {
    const ctl = makeController(0x22222a, c);
    ctl.position.set(-0.13 + i * 0.09, -0.04 + (i % 2) * 0.012, -0.03 + (i % 2) * 0.06);
    ctl.rotation.y = 0.4 * (i - 1.5);
    ctl.scale.setScalar(0.9);
    g.add(ctl);
  });
  return g;
}

/* ------------------------------------------------------------------ */
export interface SetHandles {
  doorPivot: THREE.Group;
  lever: THREE.Group;
  bolt: THREE.Mesh;
  tv: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture };
  keyLight: THREE.DirectionalLight;
  doorSpill: THREE.PointLight;
  roomLight: THREE.PointLight;
  tvLight: THREE.PointLight;
}

function plankTexture() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 1024;
  const x = c.getContext("2d")!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  x.fillStyle = "#a97a4c"; x.fillRect(0, 0, 1024, 1024);
  const pw = 128;
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 4; j++) {
      const off = (i % 2) * 128;
      const xx = j * 256 + off - 256 + 256;
      const l = 40 + rnd() * 10;
      x.fillStyle = `hsl(${28 + rnd() * 6},${42 + rnd() * 10}%,${l}%)`;
      x.fillRect(xx % 1024, i * pw, 254, pw - 3);
      x.fillRect((xx % 1024) - 1024, i * pw, 254, pw - 3);
      x.strokeStyle = "rgba(60,30,10,0.16)";
      for (let k = 0; k < 6; k++) {
        x.beginPath();
        const yy = i * pw + 10 + rnd() * (pw - 20);
        x.moveTo(xx % 1024, yy); x.lineTo((xx % 1024) + 250, yy + rnd() * 4 - 2); x.stroke();
      }
    }
  }
  x.fillStyle = "rgba(40,20,5,0.55)";
  for (let i = 0; i < 8; i++) x.fillRect(0, i * pw - 1, 1024, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildSet(scene: THREE.Scene): SetHandles {
  const add = (o: THREE.Object3D) => { scene.add(o); return o; };
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, r = 0.01, shadow = true) => {
    const o = mesh(w, h, d, m, r, shadow);
    o.position.set(x, y, z);
    add(o);
    return o;
  };

  const wallM = mat(0xefdcbc, 0.9);
  const wainM = mat(0x3f8f86, 0.7);
  const trimM = mat(0xf7f0e2, 0.6);
  const darkWood = mat(0x4c3322, 0.6);

  // floor
  const ft = plankTexture();
  ft.repeat.set(5, 8);
  const floorM = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.55 });
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(9, 14), floorM);
  hall.rotation.x = -Math.PI / 2; hall.position.set(0, 0, 5); hall.receiveShadow = true; add(hall);
  const ft2 = ft.clone(); ft2.repeat.set(3, 4); ft2.needsUpdate = true;
  const roomFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 8), new THREE.MeshStandardMaterial({ map: ft2, roughness: 0.5, color: 0xcfcfdd }));
  roomFloor.rotation.x = -Math.PI / 2; roomFloor.position.set(-1.3, 0, -5.6); roomFloor.receiveShadow = true; add(roomFloor);
  const landing = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.2), mat(0x7a7f86, 0.8));
  landing.rotation.x = -Math.PI / 2; landing.position.set(2.25, 0, -3.6); landing.receiveShadow = true; add(landing);

  // ceiling (no shadow)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 14), mat(0xf2e8d6, 0.95));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 2.9, 5); add(ceil);
  const ceilR = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 8), mat(0x2a2850, 0.95));
  ceilR.rotation.x = Math.PI / 2; ceilR.position.set(-1.3, 2.9, -5.6); add(ceilR);

  // hallway side walls
  box(0.2, 2.9, 14, wallM, -4.6, 1.45, 5, 0, false);
  box(0.2, 2.9, 14, wallM, 4.6, 1.45, 5, 0, false);
  box(0.06, 0.95, 14, wainM, -4.48, 0.475, 5, 0, false);
  box(0.06, 0.95, 14, wainM, 4.48, 0.475, 5, 0, false);

  // back wall with door + arch
  const WZ = -2.125, WD = 0.25;
  box(4.25, 2.9, WD, wallM, -2.475, 1.45, WZ, 0); // x -4.6 .. -0.35
  box(0.55, 2.9, WD, wallM, 1.025, 1.45, WZ, 0); // 0.75..1.3
  box(2.3, 2.9, WD, wallM, 3.45, 1.45, WZ, 0); // 2.3..4.6
  box(1.1, 0.75, WD, wallM, 0.2, 2.525, WZ, 0); // over door
  box(1.0, 0.6, WD, wallM, 1.8, 2.6, WZ, 0); // over arch
  // wainscot on hall face
  box(4.25, 0.95, 0.03, wainM, -2.475, 0.475, -1.985, 0.005, false);
  box(0.55, 0.95, 0.03, wainM, 1.025, 0.475, -1.985, 0.005, false);
  box(2.3, 0.95, 0.03, wainM, 3.45, 0.475, -1.985, 0.005, false);
  box(4.25, 0.035, 0.05, trimM, -2.475, 0.96, -1.98, 0.005, false);
  box(0.55, 0.035, 0.05, trimM, 1.025, 0.96, -1.98, 0.005, false);
  box(2.3, 0.035, 0.05, trimM, 3.45, 0.96, -1.98, 0.005, false);
  // baseboards
  box(4.25, 0.1, 0.04, trimM, -2.475, 0.05, -1.97, 0.005, false);

  // door frame
  box(0.06, 2.2, 0.1, trimM, -0.38, 1.1, -2.0, 0.005);
  box(0.06, 2.2, 0.1, trimM, 0.78, 1.1, -2.0, 0.005);
  box(1.22, 0.06, 0.1, trimM, 0.2, 2.2, -2.0, 0.005);

  // door
  const doorPivot = new THREE.Group();
  doorPivot.position.copy(DOOR_HINGE);
  add(doorPivot);
  const doorM = mat(0xb4472f, 0.55);
  const panel = mesh(1.06, 2.14, 0.07, doorM, 0.008);
  panel.position.set(0.53 + 0.0, 1.07, 0);
  doorPivot.add(panel);
  for (const yy of [0.62, 1.55]) {
    const ins = mesh(0.72, 0.62, 0.012, mat(0x9b3a26, 0.6), 0.004);
    ins.position.set(0.53, yy, 0.04);
    doorPivot.add(ins);
  }
  const brass = mat(0xe0b040, 0.28, 0.9);
  // lock plate + keyhole
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 24), brass);
  plate.rotation.x = Math.PI / 2;
  plate.position.set(0.9, 1.2, 0.04);
  doorPivot.add(plate);
  const keyhole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 12), mat(0x111111, 0.4));
  keyhole.rotation.x = Math.PI / 2; keyhole.position.set(0.9, 1.2, 0.048); doorPivot.add(keyhole);
  // lever handle
  const lever = new THREE.Group();
  lever.position.set(0.93, 1.0, 0.04);
  doorPivot.add(lever);
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.014, 20), brass);
  rose.rotation.x = Math.PI / 2; rose.castShadow = true; lever.add(rose);
  const arm = mesh(0.13, 0.026, 0.026, brass, 0.01); arm.position.set(-0.05, 0, 0.035); lever.add(arm);
  const stem = mesh(0.026, 0.026, 0.04, brass, 0.008); stem.position.set(0.0, 0, 0.02); lever.add(stem);
  // bolt
  const bolt = mesh(0.045, 0.03, 0.022, brass, 0.004);
  bolt.position.set(1.075, 1.2, 0);
  doorPivot.add(bolt);

  // plaque (lease) + sconce
  const pq = canvasTex(512, 400);
  drawPlaque(pq.ctx); pq.tex.needsUpdate = true;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.31), new THREE.MeshStandardMaterial({ map: pq.tex, roughness: 0.5 }));
  plaque.position.set(1.025, 1.55, -1.965);
  add(plaque);
  box(0.43, 0.34, 0.02, darkWood, 1.025, 1.55, -1.975, 0.004);

  // doormat
  const dm = canvasTex(512, 320);
  dm.ctx.fillStyle = "#6b4a2e"; dm.ctx.fillRect(0, 0, 512, 320);
  dm.ctx.strokeStyle = "#e9d3a0"; dm.ctx.lineWidth = 10; dm.ctx.strokeRect(14, 14, 484, 292);
  dm.ctx.fillStyle = "#e9d3a0"; dm.ctx.font = "900 78px Arial"; dm.ctx.textAlign = "center"; dm.ctx.fillText("WELCOME", 256, 190);
  dm.tex.needsUpdate = true;
  const mat3 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.025, 0.66), new THREE.MeshStandardMaterial({ map: dm.tex, roughness: 1 }));
  mat3.position.set(0.2, 0.0125, -1.55); mat3.receiveShadow = true; add(mat3);

  // hallway dressing
  // framed art
  const art = canvasTex(256, 320);
  const ag = art.ctx.createLinearGradient(0, 0, 256, 320);
  ag.addColorStop(0, "#ffb347"); ag.addColorStop(1, "#e04e6e");
  art.ctx.fillStyle = ag; art.ctx.fillRect(0, 0, 256, 320);
  art.ctx.fillStyle = "#2b2f6e"; art.ctx.beginPath(); art.ctx.arc(128, 150, 70, 0, Math.PI * 2); art.ctx.fill();
  art.ctx.fillStyle = "#ffe9a8"; art.ctx.fillRect(40, 240, 176, 14);
  art.tex.needsUpdate = true;
  box(0.5, 0.62, 0.03, darkWood, -1.75, 1.65, -1.96, 0.005);
  const artP = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.54), new THREE.MeshStandardMaterial({ map: art.tex, roughness: 0.7 }));
  artP.position.set(-1.75, 1.65, -1.94); add(artP);
  // coat hooks + hoodie
  box(0.7, 0.05, 0.05, darkWood, -3.35, 1.7, -1.95, 0.005);
  box(0.28, 0.5, 0.1, mat(0x9b2f2f, 0.9), -3.5, 1.45, -1.88, 0.03);
  box(0.28, 0.46, 0.1, mat(0x2d6a4f, 0.9), -3.2, 1.47, -1.88, 0.03);
  // shoe rack
  box(1.0, 0.04, 0.3, darkWood, -3.2, 0.3, -1.8, 0.01);
  box(1.0, 0.04, 0.3, darkWood, -3.2, 0.12, -1.8, 0.01);
  const shoeCols = [0xf2f2f2, 0xd94f4f, 0x2c3e66, 0xf0c33c];
  shoeCols.forEach((c, i) => {
    box(0.12, 0.08, 0.26, mat(c, 0.6), -3.55 + i * 0.22, 0.36, -1.8, 0.03);
    box(0.12, 0.08, 0.26, mat(shoeCols[(i + 2) % 4], 0.6), -3.55 + i * 0.22, 0.18, -1.8, 0.03);
  });
  // plant
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.36, 20), mat(0xc2622f, 0.8));
  pot.position.set(3.3, 0.18, -1.55); pot.castShadow = true; pot.receiveShadow = true; add(pot);
  for (let i = 0; i < 7; i++) {
    const leaf = mesh(0.1, 0.55 + (i % 3) * 0.1, 0.04, mat(0x2e8b57, 0.7), 0.02);
    const a = (i / 7) * Math.PI * 2;
    leaf.position.set(3.3 + Math.cos(a) * 0.1, 0.65, -1.55 + Math.sin(a) * 0.1);
    leaf.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
    add(leaf);
  }
  // sconce (warm)
  const sconce = mesh(0.14, 0.2, 0.1, new THREE.MeshStandardMaterial({ color: 0xffe3a8, emissive: 0xffc46b, emissiveIntensity: 1.6 }), 0.04, false);
  sconce.position.set(-0.85, 1.95, -1.9); add(sconce);
  // pendant lamps in hallway
  for (const px of [-1.2, 1.2]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffcf8a, emissiveIntensity: 2 }));
    l.position.set(px, 2.55, 0.8); add(l);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.35, 6), mat(0x222222));
    cord.position.set(px, 2.75, 0.8); add(cord);
  }

  // landing (stairwell) behind arch
  box(0.12, 2.9, 3.2, wallM, 3.25, 1.45, -3.6, 0, false);
  box(0.3, 2.9, 3.2, wallM, 1.15, 1.45, -3.6, 0, false); // partition (x 1.0..1.3)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.9), new THREE.MeshStandardMaterial({ color: 0x35506b, roughness: 0.9 }));
  back.position.set(2.25, 1.45, -5.19); add(back);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.0), new THREE.MeshStandardMaterial({ color: 0x9cc7ff, emissive: 0x6ea6f0, emissiveIntensity: 1.2 }));
  win.position.set(2.25, 1.6, -5.17); add(win);
  box(0.7, 0.18, 0.04, new THREE.MeshStandardMaterial({ color: 0x3fdc7b, emissive: 0x3fdc7b, emissiveIntensity: 1.2 }), 2.25, 2.55, -5.15, 0.01, false);
  const landLight = new THREE.PointLight(0xa8c8ff, 7, 7, 1.6);
  landLight.position.set(2.2, 2.4, -3.4); add(landLight);

  /* ------------------------ gaming room ------------------------ */
  const roomWall = mat(0x2f2c63, 0.9);
  box(0.12, 2.9, 7.6, roomWall, -3.85, 1.45, -5.8, 0, false);
  box(0.12, 2.9, 7.6, roomWall, 1.06, 1.45, -5.8, 0, false);
  box(4.9, 2.9, 0.12, roomWall, -1.4, 1.45, -9.6, 0, false);
  // door-wall interior face
  box(3.45, 2.9, 0.04, roomWall, -2.075, 1.45, -2.27, 0, false);
  box(0.31, 2.9, 0.04, roomWall, 0.905, 1.45, -2.27, 0, false);
  box(1.1, 0.7, 0.04, roomWall, 0.2, 2.55, -2.27, 0, false);
  // LED strips
  const pink = new THREE.MeshStandardMaterial({ color: 0xff4fd8, emissive: 0xff4fd8, emissiveIntensity: 2.2 });
  const cyan = new THREE.MeshStandardMaterial({ color: 0x4fe6ff, emissive: 0x4fe6ff, emissiveIntensity: 2.0 });
  box(4.8, 0.04, 0.04, pink, -1.4, 2.8, -9.52, 0, false);
  box(0.04, 0.04, 7.2, cyan, -3.76, 2.8, -5.8, 0, false);
  box(4.2, 0.04, 0.04, cyan, -1.5, 2.8, -2.32, 0, false);
  // TV
  const tvc = canvasTex(1024, 576);
  drawTV(tvc.ctx, 0); tvc.tex.needsUpdate = true;
  box(2.5, 1.45, 0.08, mat(0x0c0c10, 0.4), -0.2, 1.45, -9.5, 0.02);
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 1.34), new THREE.MeshBasicMaterial({ map: tvc.tex, toneMapped: false }));
  tvScreen.position.set(-0.2, 1.45, -9.455); add(tvScreen);
  box(3.0, 0.5, 0.45, darkWood, -0.2, 0.25, -9.3, 0.02);
  // console on stand + controllers
  box(0.34, 0.06, 0.24, mat(0xeeeeee, 0.4), -0.9, 0.53, -9.3, 0.02);
  const cc = makeController(0x22222a, 0xff4d5e); cc.position.set(0.3, 0.52, -9.2); add(cc);
  // rug
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.02, 3.0), mat(0x5a3f9e, 1));
  rug.position.set(-1.7, 0.01, -5.2); rug.receiveShadow = true; add(rug);
  const rug2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.024, 2.6), mat(0x7d5fd0, 1));
  rug2.position.set(-1.7, 0.012, -5.2); rug2.receiveShadow = true; add(rug2);
  // sofa against door wall, facing -z (toward the room)
  const sofaM = mat(0xe2623d, 0.85);
  box(2.5, 0.3, 0.85, sofaM, -2.2, 0.2, -2.72, 0.06); // base
  box(2.5, 0.55, 0.22, sofaM, -2.2, 0.55, -2.43, 0.07); // back
  box(0.2, 0.5, 0.85, sofaM, -3.4, 0.42, -2.72, 0.06);
  box(0.2, 0.5, 0.85, sofaM, -1.0, 0.42, -2.72, 0.06);
  box(2.1, 0.11, 0.66, mat(0xf07a52, 0.9), -2.2, 0.41, -2.78, 0.05);
  box(0.4, 0.38, 0.12, mat(0xffd35a, 0.9), -3.0, 0.62, -2.6, 0.06).rotation.set(0.2, 0.2, 0.15);
  // coffee table + controllers
  box(1.2, 0.05, 0.7, darkWood, -1.9, 0.38, -4.6, 0.02);
  for (const [lx, lz] of [[-0.55, -0.28], [0.55, -0.28], [-0.55, 0.28], [0.55, 0.28]])
    box(0.06, 0.36, 0.06, darkWood, -1.9 + lx, 0.18, -4.6 + lz, 0.01);
  const ct1 = makeController(0x22222a, 0x4dd2ff); ct1.position.set(-2.2, 0.42, -4.55); ct1.rotation.y = 0.5; add(ct1);
  const ct2 = makeController(0x22222a, 0x59e07f); ct2.position.set(-1.6, 0.42, -4.7); ct2.rotation.y = -0.4; add(ct2);
  // beanbags
  const bean = (x: number, z: number, c: number) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), mat(c, 0.95));
    b.scale.set(1, 0.62, 1); b.position.set(x, 0.26, z); b.castShadow = true; b.receiveShadow = true; add(b);
  };
  bean(0.0, -4.6, 0x23b5a5);
  bean(-3.2, -4.4, 0xf2b632);
  // shelf along left wall with books
  box(0.3, 0.05, 2.0, darkWood, -3.65, 1.4, -6.5, 0.01);
  box(0.3, 0.05, 2.0, darkWood, -3.65, 0.9, -6.5, 0.01);
  [0xff5d73, 0x4dd2ff, 0xffd166, 0x7bd88f, 0xb388ff].forEach((c, i) => {
    box(0.18, 0.28, 0.07, mat(c, 0.7), -3.65, 1.56, -7.2 + i * 0.16, 0.01);
    box(0.18, 0.24, 0.07, mat(c, 0.7), -3.65, 1.04, -6.0 - i * 0.16, 0.01);
  });
  // poster
  const post = canvasTex(256, 360);
  const pg = post.ctx.createLinearGradient(0, 0, 0, 360);
  pg.addColorStop(0, "#ff7eb3"); pg.addColorStop(1, "#4b6cff");
  post.ctx.fillStyle = pg; post.ctx.fillRect(0, 0, 256, 360);
  post.ctx.fillStyle = "#fff"; post.ctx.font = "900 60px Arial"; post.ctx.textAlign = "center";
  post.ctx.fillText("PLAYER", 128, 160); post.ctx.fillText("ONE", 128, 230);
  post.tex.needsUpdate = true;
  const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.98), new THREE.MeshStandardMaterial({ map: post.tex, roughness: 0.7 }));
  pp.position.set(-3.78, 1.8, -4.2); pp.rotation.y = Math.PI / 2; add(pp);

  /* ----------------------------- lights ----------------------------- */
  const hemi = new THREE.HemisphereLight(0xffe7c8, 0x6a4a3a, 0.75);
  add(hemi);
  const keyLight = new THREE.DirectionalLight(0xffdcb0, 2.6);
  keyLight.position.set(3.5, 5.5, 5.5);
  keyLight.target.position.set(-0.5, 0.8, -1);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  const sc = keyLight.shadow.camera;
  sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 18;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 4;
  add(keyLight); add(keyLight.target);
  const fill = new THREE.DirectionalLight(0xb8cdff, 0.55);
  fill.position.set(-4, 3, 7); add(fill);
  const lampL = new THREE.PointLight(0xffc27a, 6, 8, 1.6); lampL.position.set(-1.2, 2.4, 0.8); add(lampL);
  const lampR = new THREE.PointLight(0xffc27a, 5, 8, 1.6); lampR.position.set(1.4, 2.4, 0.8); add(lampR);
  const doorSpill = new THREE.PointLight(0xffb36b, 0, 6, 1.6); doorSpill.position.set(0.2, 1.4, -2.7); add(doorSpill);
  const roomLight = new THREE.PointLight(0xffb070, 14, 11, 1.5); roomLight.position.set(-1.6, 2.5, -5.0); add(roomLight);
  const tvLight = new THREE.PointLight(0x7a8dff, 12, 9, 1.4); tvLight.position.set(-0.4, 1.3, -8.2); add(tvLight);
  const faceLight = new THREE.PointLight(0x8fa4ff, 6, 8, 1.6); faceLight.position.set(0.3, 1.6, -7.0); add(faceLight);

  // quiet shader-free sky for any gaps
  scene.background = new THREE.Color(0x0e0c14);
  void rbox;

  return {
    doorPivot, lever, bolt,
    tv: { canvas: tvc.canvas, ctx: tvc.ctx, tex: tvc.tex },
    keyLight, doorSpill, roomLight, tvLight,
  };
}
