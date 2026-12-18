// Flat 402, Tower A — built from simple Roblox-style geometry.
import * as THREE from "three";
import { box, mat } from "./rig";
import { Lang, PHONE } from "./script";

export const SOFA = { x: 1.8, z: -4, r: -0.25 };
export function sofaPos(lx: number, lz: number): [number, number] {
  const c = Math.cos(SOFA.r), s = Math.sin(SOFA.r);
  return [SOFA.x + lx * c + lz * s, SOFA.z - lx * s + lz * c];
}
export const TABLE = { x: -4.4, z: -0.4 };
export const DOOR_HINGE = { x: 2.0, z: 19.5 };
export const SHOES_SPOT: [number, number] = [-3.9, -2.9];

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return { c, t };
}

export interface ScreenTex { c: HTMLCanvasElement; t: THREE.CanvasTexture }

export interface SetRefs {
  scene: THREE.Scene;
  door: THREE.Group;
  props: Record<string, THREE.Object3D>;
  glassFill: THREE.Mesh;
  pourStream: THREE.Mesh;
  flash: THREE.SpotLight;
  lamp: THREE.PointLight;
  screens: { leo: ScreenTex; kabir: ScreenTex; bunty: ScreenTex; tablet: ScreenTex; ac: ScreenTex };
  drawAC: (lang: Lang) => void;
  drawLeoPhone: (lang: Lang, mode: "home" | "ring" | "speaker") => void;
  drawKabirPhone: (lang: Lang, mode: "lock" | "lease") => void;
  leoMode: string; kabirMode: string; lang: Lang;
}

export function buildSet(scene: THREE.Scene): SetRefs {
  const B = (w: number, h: number, d: number, color: string | number, x: number, y: number, z: number, parent: THREE.Object3D = scene) => box(w, h, d, color, x, y, z, parent);

  // ---------- floors ----------
  const wood = canvasTex(512, 512, (g) => {
    g.fillStyle = "#b07a45"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#a86f3c" : "#b88250"; g.fillRect(0, i * 64, 512, 62);
      g.fillStyle = "rgba(60,30,10,0.35)"; g.fillRect(0, i * 64 + 62, 512, 2);
      const off = (i * 137) % 256; g.fillRect(off, i * 64, 2, 62); g.fillRect(off + 256, i * 64, 2, 62);
    }
  }, [6, 5]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 21.5), new THREE.MeshLambertMaterial({ map: wood.t }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1.75); floor.receiveShadow = true; scene.add(floor);
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 7.2), mat("#9a9488")); hallFloor.rotation.x = -Math.PI / 2; hallFloor.position.set(0, 0.01, 16); hallFloor.receiveShadow = true; scene.add(hallFloor);
  const corridorFloor = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), mat("#4a5566")); corridorFloor.rotation.x = -Math.PI / 2; corridorFloor.position.set(0, 0, 24.5); corridorFloor.receiveShadow = true; scene.add(corridorFloor);
  B(26, 0.04, 2.4, "#3a4558", 0, 0.02, 24.5);

  // ---------- walls ----------
  const sage = "#9eb09a", cream = "#e9dfcc", hallWall = "#d8d4c8", corridorWall = "#b9c2d0";
  const WH = 11;
  B(26, WH, 0.5, sage, 0, WH / 2, -9.25);           // back wall
  B(0.5, WH, 21.5, cream, -13.25, WH / 2, 1.75);    // left
  B(0.5, WH, 21.5, cream, 13.25, WH / 2, 1.75);     // right
  B(9.8, WH, 0.5, cream, -8.1, WH / 2, 12.75);      // living front wall left of hall
  B(9.8, WH, 0.5, cream, 8.1, WH / 2, 12.75);
  B(0.4, WH, 7.2, hallWall, -3.4, WH / 2, 16); B(0.4, WH, 7.2, hallWall, 3.4, WH / 2, 16); // hall walls
  // front door wall (z=19.5) with opening x:[-2,2]
  B(11, WH, 0.5, corridorWall, -7.5, WH / 2, 19.75); B(11, WH, 0.5, corridorWall, 7.5, WH / 2, 19.75);
  B(4, WH - 7.6, 0.5, corridorWall, 0, 7.6 + (WH - 7.6) / 2, 19.75);
  // door frame
  B(0.3, 7.6, 0.7, "#3b2a1c", -2.15, 3.8, 19.7); B(0.3, 7.6, 0.7, "#3b2a1c", 2.15, 3.8, 19.7); B(4.6, 0.3, 0.7, "#3b2a1c", 0, 7.55, 19.7);
  // corridor shell
  B(0.5, WH, 10, corridorWall, -13.25, WH / 2, 24.5); B(0.5, WH, 10, corridorWall, 13.25, WH / 2, 24.5);
  B(26.5, WH, 0.5, "#a9b3c4", 0, WH / 2, 29.75);
  // ceilings (non-casting)
  const ceil = (w: number, d: number, x: number, z: number, y: number, c: string) => { const m = B(w, 0.3, d, c, x, y, z); m.castShadow = false; return m; };
  ceil(26, 21.5, 0, 1.75, WH, "#e8e2d6"); ceil(26, 10, 0, 24.5, 9.5, "#7d879a");
  ceil(6.4, 7.2, 0, 16, 9.6, "#d8d4c8");
  // light panels in corridor ceiling
  [-8, 0, 8].forEach((x) => { const p = B(3, 0.1, 1.2, "#e6f1ff", x, 9.3, 23.5); (p.material as THREE.MeshLambertMaterial) = new THREE.MeshBasicMaterial({ color: "#dff0ff" }) as never; });
  // neighbor doors + elevator
  B(4, 7.2, 0.2, "#4d3a2c", -9, 3.6, 19.4); B(4, 7.2, 0.2, "#4d3a2c", 9, 3.6, 19.4);
  B(0.9, 0.5, 0.05, "#c7b27a", -9, 5.3, 19.28); B(0.9, 0.5, 0.05, "#c7b27a", 9, 5.3, 19.28);
  B(4.4, 7.6, 0.2, "#aeb6c2", 7.5, 3.8, 29.4); B(0.08, 7.4, 0.25, "#3b4350", 7.5, 3.8, 29.28);
  B(2.4, 0.7, 0.1, "#12331c", -4, 8.2, 19.3); B(2.0, 0.35, 0.05, "#38e07a", -4, 8.2, 19.24); // exit sign
  B(1.4, 1.5, 1.4, "#6b4a30", -11, 0.75, 27); { const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), mat("#2f7a3c")); leaf.position.set(-11, 2.8, 27); scene.add(leaf); }

  // ---------- door ----------
  const door = new THREE.Group();
  door.position.set(DOOR_HINGE.x, 0, DOOR_HINGE.z);
  scene.add(door);
  B(4.05, 7.2, 0.3, "#5e3b22", -2.0, 3.6, 0, door);
  B(3.2, 3.0, 0.06, "#6b4529", -2.0, 5.2, 0.17, door); B(3.2, 3.0, 0.06, "#6b4529", -2.0, 5.2, -0.17, door);
  B(3.2, 2.4, 0.06, "#6b4529", -2.0, 1.9, 0.17, door); B(3.2, 2.4, 0.06, "#6b4529", -2.0, 1.9, -0.17, door);
  B(0.9, 0.5, 0.05, "#d8be76", -2.0, 6.4, 0.22, door); B(0.9, 0.5, 0.05, "#d8be76", -2.0, 6.4, -0.22, door);
  B(0.3, 0.3, 0.5, "#c9ced6", -3.45, 3.5, 0, door); B(0.9, 0.14, 0.14, "#c9ced6", -3.2, 3.5, 0.3, door); B(0.9, 0.14, 0.14, "#c9ced6", -3.2, 3.5, -0.3, door);

  // ---------- sofa ----------
  const sofa = new THREE.Group(); sofa.position.set(SOFA.x, 0, SOFA.z); sofa.rotation.y = SOFA.r; scene.add(sofa);
  const sofaC = "#27395f", sofaL = "#31497a";
  B(9.8, 1.0, 3.8, "#1f2e4d", 0, 0.5, 0, sofa);
  [-2.9, 0, 2.9].forEach((x) => B(2.85, 0.65, 2.9, sofaL, x, 1.325, 0.5, sofa));
  B(9.8, 3.1, 0.9, sofaC, 0, 2.55, -1.45, sofa);
  [-2.9, 0, 2.9].forEach((x) => B(2.8, 1.2, 0.5, sofaL, x, 2.4, -0.85, sofa));
  B(0.9, 2.7, 3.8, sofaC, -4.9, 1.35, 0, sofa); B(0.9, 2.7, 3.8, sofaC, 4.9, 1.35, 0, sofa);
  const pil = B(1.5, 1.5, 0.5, "#e0a23a", 3.3, 2.3, 0.0, sofa); pil.rotation.set(-0.2, 0.3, 0.25);
  const pil2 = B(1.4, 1.4, 0.45, "#5aa59a", 3.7, 2.2, 0.1, sofa); pil2.rotation.set(-0.15, -0.2, -0.1);
  B(2.2, 0.18, 2.6, "#c85a4a", 4.6, 2.78, 0, sofa); // throw blanket on arm
  // sofa legs
  [[-4.6, 1.6], [4.6, 1.6], [-4.6, -1.6], [4.6, -1.6]].forEach(([x, z]) => B(0.4, 0.2, 0.4, "#111", x, 0.0, z, sofa));

  // ---------- rug ----------
  const rug = canvasTex(256, 256, (g) => {
    g.fillStyle = "#cfc3a8"; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#6c8b86"; g.lineWidth = 10; g.strokeRect(14, 14, 228, 228);
    g.strokeStyle = "#b98b6a"; g.lineWidth = 4; g.strokeRect(34, 34, 188, 188);
    g.fillStyle = "#7e9e98";
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.save(); g.translate(52 + i * 38, 52 + j * 38); g.rotate(Math.PI / 4); g.fillRect(-9, -9, 18, 18); g.restore(); }
  });
  const rugM = new THREE.Mesh(new THREE.PlaneGeometry(12, 8.5), new THREE.MeshLambertMaterial({ map: rug.t })); rugM.rotation.x = -Math.PI / 2; rugM.position.set(0.5, 0.03, -1.1); rugM.receiveShadow = true; scene.add(rugM);

  // ---------- coffee table & items ----------
  const table = new THREE.Group(); table.position.set(TABLE.x, 0, TABLE.z); table.rotation.y = 0.12; scene.add(table);
  B(3.8, 0.22, 2.1, "#8a5a33", 0, 1.8, 0, table);
  B(3.4, 0.18, 1.7, "#6e4527", 0, 1.55, 0, table);
  [[-1.7, 0.85], [1.7, 0.85], [-1.7, -0.85], [1.7, -0.85]].forEach(([x, z]) => B(0.2, 1.7, 0.2, "#6e4527", x, 0.85, z, table));
  const props: Record<string, THREE.Object3D> = {};
  const tTop = 1.91;
  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 20), mat("#2b2b30")); coaster.position.set(0.4, tTop + 0.03, 0.2); table.add(coaster);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.75, 16, 1, true), new THREE.MeshLambertMaterial({ color: "#cfe8f5", transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  glass.position.set(0.4, tTop + 0.43, 0.2); table.add(glass);
  const glassFill = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.23, 0.6, 14), mat("#e0782a")); glassFill.position.set(0.4, tTop + 0.1 + 0.05, 0.2); glassFill.scale.y = 0.001; table.add(glassFill);
  const bottle = new THREE.Group();
  const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.0, 14), new THREE.MeshLambertMaterial({ color: "#d8741f" })); bottle.add(bb);
  const bn = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.35, 12), mat("#d8741f")); bn.position.y = 0.65; bottle.add(bn);
  const bc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10), mat("#e8e8e8")); bc.position.y = 0.87; bottle.add(bc);
  const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.4, 14), mat("#f2f0e6")); bl.position.y = -0.05; bottle.add(bl);
  bottle.position.set(1.1, tTop + 0.52, -0.2); table.add(bottle);
  table.updateMatrixWorld(true);
  { const v = new THREE.Vector3(); bottle.getWorldPosition(v); scene.add(bottle); bottle.position.copy(v); bottle.rotation.y = table.rotation.y; }
  props.bottle = bottle;
  // pour stream
  const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 6), new THREE.MeshBasicMaterial({ color: "#e0782a" })); pourStream.visible = false; scene.add(pourStream);

  const can = new THREE.Group();
  const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.62, 16), mat("#d8352a")); can.add(cb);
  const cs = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.2, 16), mat("#f4f4f4")); can.add(cs);
  const ct = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.05, 16), mat("#c9ced6")); ct.position.y = 0.335; can.add(ct);
  cb.castShadow = true;
  scene.add(can); props.can = can;
  { const v = new THREE.Vector3(-0.9, tTop + 0.33, 0.35); table.localToWorld(v); can.position.copy(v); }
  // glass & coaster positions already world via table

  // ---------- shoes (Kabir's sneakers) ----------
  const shoes = new THREE.Group();
  [-0.65, 0.65].forEach((x, i) => {
    const sh = new THREE.Group();
    B(0.95, 0.5, 1.7, "#f4f4f2", 0, 0.38, 0, sh); B(1.0, 0.18, 1.78, "#d93b33", 0, 0.09, 0, sh);
    B(0.95, 0.38, 0.7, "#e9e9e6", 0, 0.7, -0.45, sh); B(0.55, 0.12, 0.5, "#d93b33", 0, 0.58, 0.45, sh);
    sh.position.set(x, 0, 0); sh.rotation.y = i ? -0.1 : 0.12; shoes.add(sh);
  });
  shoes.position.set(SHOES_SPOT[0], 0.0, SHOES_SPOT[1]); shoes.rotation.y = 0.35;
  scene.add(shoes); props.shoes = shoes;

  // ---------- console + hall details ----------
  const consoleG = new THREE.Group(); consoleG.position.set(-2.55, 0, 17.0); scene.add(consoleG);
  B(1.3, 0.2, 3.8, "#5b3d27", 0, 3.0, 0, consoleG);
  [[-0.5, 1.6], [0.5, 1.6], [-0.5, -1.6], [0.5, -1.6]].forEach(([x, z]) => B(0.15, 3, 0.15, "#3a281a", x, 1.5, z, consoleG));
  B(1.1, 0.15, 3.5, "#4a3220", 0, 1.1, 0, consoleG);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.35, 0.22, 14), mat("#2c6f73")); bowl.position.set(0, 3.2, -0.9); consoleG.add(bowl);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.4, 12), mat("#f1f1f1")); mug.position.set(0, 3.3, 1.3); consoleG.add(mug);
  B(0.12, 2.4, 2.6, "#2c2c2c", -1.6, 5.9, 0, consoleG); B(0.04, 2.2, 2.4, "#bfd3dc", -1.53, 5.9, 0, consoleG); // mirror on wall
  B(0.1, 0.1, 0.1, "#fff", 0, 0, 0, consoleG).visible = false;
  // wall sconce in hall (cool)
  B(0.3, 0.9, 0.9, "#dbe8ff", 3.1, 6.6, 15.5);
  // shoe mat + umbrella in hall
  B(2.2, 0.06, 1.4, "#403b36", 1.7, 0.04, 14.6);

  // ---------- back wall: window, AC, shelves ----------
  const city = canvasTex(512, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#0a1230"); gr.addColorStop(1, "#27355e"); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#f6f1d0"; g.beginPath(); g.arc(400, 90, 28, 0, 7); g.fill();
    for (let i = 0; i < 14; i++) {
      const w = 34 + ((i * 37) % 40), h = 120 + ((i * 71) % 200), x = i * 38 - 10;
      g.fillStyle = i % 2 ? "#141b36" : "#1a2347"; g.fillRect(x, 512 - h, w, h);
      for (let yy = 512 - h + 10; yy < 500; yy += 18) for (let xx = x + 6; xx < x + w - 6; xx += 12) { if (((xx * 7 + yy * 3) % 5) < 2) { g.fillStyle = "#ffd98a"; g.fillRect(xx, yy, 6, 9); } }
    }
  });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.6), new THREE.MeshBasicMaterial({ map: city.t })); win.position.set(7.8, 6.2, -8.95); scene.add(win);
  B(6.8, 0.3, 0.4, "#e8e8e8", 7.8, 3.3, -8.85); B(6.8, 0.3, 0.4, "#e8e8e8", 7.8, 9.15, -8.85); B(0.3, 6.1, 0.4, "#e8e8e8", 4.5, 6.2, -8.85); B(0.3, 6.1, 0.4, "#e8e8e8", 11.1, 6.2, -8.85); B(0.18, 5.8, 0.3, "#e8e8e8", 7.8, 6.2, -8.83);
  B(1.3, 6.8, 0.6, "#3f5a63", 3.5, 6.2, -8.6); B(1.3, 6.8, 0.6, "#3f5a63", 12.0, 6.2, -8.6); B(14, 0.15, 0.2, "#222", 7.8, 9.7, -8.55);
  // AC unit
  const ac = new THREE.Group(); ac.position.set(-3.2, 8.6, -8.75); scene.add(ac);
  B(4.4, 1.35, 0.7, "#efece4", 0, 0, 0, ac); B(4.0, 0.12, 0.1, "#cfcac0", 0, -0.45, 0.38, ac);
  const acScreen = canvasTex(256, 128, () => {});
  const acPane = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.45), new THREE.MeshBasicMaterial({ map: acScreen.t })); acPane.position.set(1.3, 0.1, 0.4); ac.add(acPane);
  B(1.15, 0.58, 0.04, "#111", 1.3, 0.1, 0.345, ac);
  const drawAC = (lang: Lang) => {
    const g = acScreen.c.getContext("2d")!;
    g.fillStyle = "#07151c"; g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#6fe6ff"; g.font = "bold 78px 'Courier New', monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(PHONE[lang].ac, 128, 70);
    g.font = "bold 20px Arial"; g.fillStyle = "#9fdcee"; g.fillText("COOL", 40, 16);
    acScreen.t.needsUpdate = true;
  };
  drawAC("en");
  // bookshelf
  const shelf = new THREE.Group(); shelf.position.set(-9.8, 0, -8.3); scene.add(shelf);
  B(4.2, 7.4, 1.2, "#6a4a30", 0, 3.7, 0, shelf);
  const bcols = ["#c65a4a", "#4a7fb3", "#e0b24a", "#5f9e6e", "#8a5fa8", "#d9d2c0", "#3a4a66"];
  [1.0, 2.9, 4.8, 6.4].forEach((y, r) => { for (let i = 0; i < 9; i++) B(0.34, 1.2 + ((i * 7 + r) % 3) * 0.2, 0.8, bcols[(i + r * 2) % 7], -1.8 + i * 0.44, y + 0.25, 0.25, shelf); });
  // poster + wall clock
  B(2.6, 3.4, 0.1, "#1e2430", -12.9, 6.3, 3); B(2.3, 3.1, 0.06, "#e0a23a", -12.82, 6.3, 3);
  B(0.06, 1.0, 1.0, "#222", -12.7, 7.0, -4).visible = false;
  // plant by window
  B(1.3, 1.3, 1.3, "#7a5b3e", 0.6, 0.65, -7.6); { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), mat("#3a8a4a")); l.position.set(0.6, 2.7, -7.6); scene.add(l); }
  // kitchen
  B(2.2, 3.2, 10, "#d9d4c8", 11.8, 1.6, -3.5); B(2.4, 0.2, 10.2, "#4a4f58", 11.8, 3.3, -3.5);
  B(2.4, 6.9, 2.4, "#d4d8dc", 11.6, 3.45, -7.6); // fridge
  B(1.4, 0.35, 1.4, "#d8b25a", 11.8, 3.55, -2).rotation.y = 0.3; // pizza box
  B(0.5, 0.5, 0.5, "#f2f2f2", 11.4, 3.6, 0.5);
  [-0.5, 2, 4.5].forEach((z) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.2, 14), mat("#2c2c30")); st.position.set(9.2, 2.6, z + 1); scene.add(st); B(0.15, 2.5, 0.15, "#222", 9.2, 1.3, z + 1); });
  const pend = B(1.6, 0.5, 1.6, "#fff4d6", 9.5, 9.2, -1.5); pend.material = new THREE.MeshBasicMaterial({ color: "#fff1cc" }) as never;
  // floor lamp (practical)
  B(0.12, 6.4, 0.12, "#222", 7.4, 3.2, -5.6); B(0.6, 0.18, 0.6, "#222", 7.4, 0.09, -5.6);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 1.3, 16, 1, true), new THREE.MeshBasicMaterial({ color: "#ffd9a0", side: THREE.DoubleSide })); shade.position.set(7.4, 6.5, -5.6); scene.add(shade);
  // lived-in: controller + remote on rug
  B(0.9, 0.18, 0.55, "#2a2a30", 4.2, 0.2, 1.8).rotation.y = 0.5; B(0.3, 0.1, 1.0, "#1c1c1c", 5.2, 0.2, 2.6).rotation.y = -0.2;
  // soda cans / snacks on the floor corner
  B(1.0, 0.6, 1.0, "#d9c9a0", -9, 0.3, 2).rotation.y = 0.4;

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0x8ea0c8, 0x4a3524, 0.32));
  scene.add(new THREE.AmbientLight(0xffe8d0, 0.18));
  const lamp = new THREE.PointLight(0xffb468, 150, 28, 1.6); lamp.position.set(7.0, 6.0, -4.5); lamp.castShadow = false; scene.add(lamp);
  const kitchen = new THREE.PointLight(0xfff0dc, 110, 30, 1.6); kitchen.position.set(9.5, 8.4, -1.5); scene.add(kitchen);
  const moon = new THREE.DirectionalLight(0xc9d6ff, 0.45); moon.position.set(2, 14, 14); moon.target.position.set(0, 0, -2);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 18, bottom: -14, near: 1, far: 50 }); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.04;
  scene.add(moon); scene.add(moon.target);
  const warmMid = new THREE.PointLight(0xffc890, 60, 26, 1.5); warmMid.position.set(-2, 8, 2); scene.add(warmMid);
  const hallCool = new THREE.PointLight(0xa8c8ff, 150, 22, 1.5); hallCool.position.set(0, 8.2, 24); scene.add(hallCool);
  const hallIn = new THREE.PointLight(0xd8e6ff, 60, 16, 1.5); hallIn.position.set(0, 8.4, 15.5); scene.add(hallIn);
  const winRim = new THREE.PointLight(0x7f9bff, 90, 20, 1.5); winRim.position.set(7.5, 6, -6.5); scene.add(winRim);
  const flash = new THREE.SpotLight(0xf4f8ff, 0, 16, 0.3, 0.8, 1.4); flash.visible = false; scene.add(flash); scene.add(flash.target);

  // ---------- phones & tablet ----------
  const mkScreen = (w = 256, h = 512): ScreenTex => canvasTex(w, h, () => {});
  const sLeo = mkScreen(), sKabir = mkScreen(), sBunty = mkScreen(), sTab = mkScreen(384, 512);
  const phone = (tex: ScreenTex, w = 0.78, h = 1.4, body = "#101114") => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), mat(body)));
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.07, h - 0.1), new THREE.MeshBasicMaterial({ map: tex.t }));
    sc.position.z = 0.037; g.add(sc);
    g.traverse((o) => { o.castShadow = true; });
    return g;
  };
  props.phoneLeo = phone(sLeo); props.phoneKabir = phone(sKabir); props.phoneKabir.scale.setScalar(1.45); props.phoneBunty = phone(sBunty, 0.7, 1.28, "#2b2f38");
  props.tablet = phone(sTab, 1.5, 2.0, "#15171c");
  [props.phoneLeo, props.phoneKabir, props.phoneBunty, props.tablet].forEach((p) => scene.add(p));

  // ---------- takeaway bags / keys / keycard ----------
  const mkBag = () => {
    const g = new THREE.Group();
    B(1.2, 1.4, 0.85, "#c79a5a", 0, -0.9, 0, g); B(1.0, 0.18, 0.65, "#b3864a", 0, -0.12, 0, g);
    B(0.6, 0.5, 0.04, "#d93b33", 0, -0.9, 0.45, g); B(0.36, 0.1, 0.05, "#fff", 0, -0.9, 0.47, g);
    B(0.7, 0.3, 0.5, "#f2e3c2", 0, -0.05, 0.05, g);
    return g;
  };
  props.bagLeo = mkBag(); props.bagB1 = mkBag(); props.bagB2 = mkBag();
  [props.bagLeo, props.bagB1, props.bagB2].forEach((p) => scene.add(p));
  const keys = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 6, 14), mat("#cfd3da")); keys.add(ring);
  [0.2, -0.1, 0.0].forEach((r, i) => { const k = B(0.12, 0.42, 0.03, "#d9c05a", 0.05 * (i - 1), -0.3, 0, keys); k.rotation.z = r; });
  B(0.2, 0.3, 0.08, "#d93b33", -0.2, -0.28, 0, keys);
  scene.add(keys); props.keys = keys;
  const card = new THREE.Group();
  B(0.45, 0.66, 0.035, "#f6f6f6", 0, 0, 0, card); B(0.45, 0.16, 0.04, "#2f7de0", 0, 0.25, 0, card); B(0.2, 0.05, 0.04, "#444", 0, -0.1, 0, card);
  scene.add(card); props.card = card;

  const refs: SetRefs = {
    scene, door, props, glassFill, pourStream, flash, lamp,
    screens: { leo: sLeo, kabir: sKabir, bunty: sBunty, tablet: sTab, ac: acScreen },
    drawAC, drawLeoPhone: () => {}, drawKabirPhone: () => {}, leoMode: "", kabirMode: "", lang: "en",
  };

  // ---------- phone screen drawing ----------
  const roundRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const speakerIcon = (g: CanvasRenderingContext2D, cx: number, cy: number, s: number, col: string) => {
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = s * 0.12; g.lineCap = "round";
    g.beginPath(); g.moveTo(cx - s * 0.5, cy - s * 0.2); g.lineTo(cx - s * 0.22, cy - s * 0.2); g.lineTo(cx + s * 0.1, cy - s * 0.5); g.lineTo(cx + s * 0.1, cy + s * 0.5); g.lineTo(cx - s * 0.22, cy + s * 0.2); g.lineTo(cx - s * 0.5, cy + s * 0.2); g.closePath(); g.fill();
    g.beginPath(); g.arc(cx + s * 0.1, cy, s * 0.32, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(cx + s * 0.1, cy, s * 0.55, -0.9, 0.9); g.stroke();
  };
  refs.drawLeoPhone = (lang, mode) => {
    const g = sLeo.c.getContext("2d")!; const P = PHONE[lang];
    g.fillStyle = "#0e1623"; g.fillRect(0, 0, 256, 512);
    g.textAlign = "center"; g.textBaseline = "middle";
    if (mode === "home") {
      g.fillStyle = "#9fb6d8"; g.font = "bold 20px Arial"; g.fillText("TOWER A · INTERCOM", 128, 40);
      [P.caller, "Concierge", "Parking"].forEach((t, i) => { g.fillStyle = i === 0 ? "#2f6fd6" : "#1c2a42"; roundRect(g, 18, 90 + i * 84, 220, 68, 16); g.fill(); g.fillStyle = "#fff"; g.font = "bold 20px Arial"; g.fillText(t, 128, 124 + i * 84); });
    } else {
      g.fillStyle = "#2a3a58"; g.beginPath(); g.arc(128, 110, 52, 0, 7); g.fill();
      g.fillStyle = "#cfe0ff"; g.font = "bold 46px Arial"; g.fillText("🛡", 128, 112);
      g.fillStyle = "#fff"; { let p = 30; g.font = `bold ${p}px Arial`; while (g.measureText(P.caller).width > 226 && p > 12) { p--; g.font = `bold ${p}px Arial`; } g.fillText(P.caller, 128, 205); }
      g.fillStyle = "#9fb6d8"; g.font = "20px Arial"; g.fillText(P.callerSub, 128, 238);
      g.fillStyle = mode === "ring" ? "#ffd36a" : "#6be08f"; g.font = "bold 22px Arial"; g.fillText(mode === "ring" ? "Calling…" : "00:03 · Connected", 128, 272);
      const on = mode === "speaker";
      g.fillStyle = on ? "#4ad981" : "#2b3548"; g.beginPath(); g.arc(128, 360, 56, 0, 7); g.fill();
      speakerIcon(g, 128, 360, 78, on ? "#0b2416" : "#cfd8ea");
      g.fillStyle = "#cfd8ea"; g.font = "bold 18px Arial"; g.fillText(on ? "SPEAKER ON" : "SPEAKER", 128, 438);
      g.fillStyle = "#e0453a"; g.beginPath(); g.arc(128, 480, 20, 0, 7); g.fill();
    }
    sLeo.t.needsUpdate = true;
  };
  refs.drawKabirPhone = (lang, mode) => {
    const g = sKabir.c.getContext("2d")!; const L = PHONE[lang].lease;
    const fit = (txt: string, x: number, y: number, px: number, maxW = 218) => { let p = px; g.font = `bold ${p}px Arial`; while (g.measureText(txt).width > maxW && p > 10) { p -= 1; g.font = `bold ${p}px Arial`; } g.fillText(txt, x, y); };
    g.textAlign = "center"; g.textBaseline = "middle";
    if (mode === "lock") {
      g.fillStyle = "#14161d"; g.fillRect(0, 0, 256, 512); g.fillStyle = "#4b5368"; g.font = "bold 54px Arial"; g.fillText("11:42", 128, 200);
    } else {
      g.fillStyle = "#f4f6fa"; g.fillRect(0, 0, 256, 512);
      g.fillStyle = "#1e3a6e"; g.fillRect(0, 0, 256, 54); g.fillStyle = "#fff"; g.font = "bold 18px Arial"; g.fillText("TOWER A · RESIDENT PORTAL", 128, 28);
      const [head, status] = L[0].split(" · ");
      g.fillStyle = "#1a2a44"; fit(head, 128, 104, 46);
      g.fillStyle = "#1f9d55"; roundRect(g, 12, 134, 232, 76, 14); g.fill();
      g.fillStyle = "#fff"; fit("✔ " + status.split(" ")[0], 128, 160, 24); fit(status.split(" ").slice(1).join(" "), 128, 190, 24);
      const parts = L[1].split(" · ");
      g.fillStyle = "#e4e9f2"; roundRect(g, 12, 232, 232, 110, 14); g.fill();
      if (parts.length > 1) { g.fillStyle = "#5a6a86"; fit(parts[0], 128, 262, 20); g.fillStyle = "#14223c"; fit(parts[1], 128, 308, 32); }
      else {
        g.fillStyle = "#5a6a86"; g.font = "bold 20px Arial"; g.fillText("NEW LEASEHOLDERS", 128, 262);
        g.fillStyle = "#14223c"; fit("KABIR SHARMA", 128, 296, 30); fit("& RIYA VERMA", 128, 330, 30);
      }
      g.fillStyle = "#d93b33"; roundRect(g, 12, 366, 232, 118, 14); g.fill();
      const lp = L[2].split(" · ");
      g.fillStyle = "#fff"; fit(lp[0], 128, 404, 40);
      fit("✖ " + lp[1], 128, 452, 26);
    }
    sKabir.t.needsUpdate = true;
  };
  // bunty torch screen + tablet
  { const g = sBunty.c.getContext("2d")!; g.fillStyle = "#1c1f27"; g.fillRect(0, 0, 256, 512); g.fillStyle = "#fff6c8"; g.beginPath(); g.arc(128, 230, 70, 0, 7); g.fill(); g.fillStyle = "#1c1f27"; g.fillRect(112, 190, 32, 80); sBunty.t.needsUpdate = true; }
  { const g = sTab.c.getContext("2d")!; g.fillStyle = "#e9eef6"; g.fillRect(0, 0, 384, 512); g.fillStyle = "#1e3a6e"; g.fillRect(0, 0, 384, 60); g.fillStyle = "#fff"; g.font = "bold 24px Arial"; g.textAlign = "center"; g.fillText("RESIDENT PORTAL · TOWER A", 192, 36); g.fillStyle = "#b8c4d8"; for (let i = 0; i < 6; i++) g.fillRect(24, 90 + i * 60, 336, 40); sTab.t.needsUpdate = true; }
  refs.drawLeoPhone("en", "home"); refs.drawKabirPhone("en", "lock");
  return refs;
}
