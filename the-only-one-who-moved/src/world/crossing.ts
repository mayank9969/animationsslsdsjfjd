import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { Actor, ak, fk, type ActorSpec } from "../engine/actor";
import { smooth, seg, worldTime, type Key } from "../engine/math";
import * as T from "./textures";
import { box, cyl, makeBunty, makeLeo, makeStudent, plane, setTexRepeat, stdMat } from "./util";
import type { StageScene } from "./types";

export const CROSS_FREEZE: [number, number] = [1.5, 8.0];
const lead = (k: Key[], dt: number): Key[] => k.map((x) => [x[0] - dt, ...x.slice(1)]);

/** global story time -> crossing real time (null when this location is not on screen) */
export function crossingClock(g: number): number | null {
  if (g >= 0 && g < 4) return g;
  if (g >= 15 && g < 21) return 4 + (g - 15);
  if (g >= 54 && g < 57) return 0.4 + (g - 54);
  return null;
}

export class CrossingScene implements StageScene {
  id = "crossing";
  group = new THREE.Group();
  fog = new THREE.FogExp2(0xdbe3e8, 0.0105);
  background: THREE.Texture | THREE.Color;
  exposure = 1.0;
  actors: Actor[] = [];
  leo: Actor;
  bunty: Actor;
  bus = new THREE.Group();
  wheels: THREE.Group[] = [];
  paper: THREE.Mesh;
  ct = 0;
  wt = 0;
  busX = 0;
  paperPos = new THREE.Vector3();
  sun: THREE.DirectionalLight;
  window!: Reflector;
  extras: { a: Actor; t0: number }[] = [];

  constructor() {
    const G = this.group;
    this.background = T.skyTexture();
    (this.background as THREE.Texture).mapping = THREE.EquirectangularReflectionMapping;

    // ---------------- lights ----------------
    this.sun = new THREE.DirectionalLight(0xffe0b0, 3.4);
    this.sun.position.set(-9, 19, -8);
    this.sun.target.position.set(3, 0, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera;
    sc.left = -17;
    sc.right = 17;
    sc.top = 15;
    sc.bottom = -15;
    sc.near = 1;
    sc.far = 70;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    G.add(this.sun, this.sun.target);
    G.add(new THREE.HemisphereLight(0xbcd8ff, 0x8b7b66, 0.85));

    // ---------------- ground ----------------
    const a = T.asphalt([22, 3]);
    const roadMat = stdMat(0xffffff, 1, 0, { map: a.map, roughnessMap: a.rough, bumpMap: a.bump, bumpScale: 1.4 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(120, 8.5), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -1.25);
    road.receiveShadow = true;
    G.add(road);
    // tyre-wear tracks & oil stain decals
    const dec = (w: number, d: number, x: number, z: number, op: number, col = 0x000000) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.004, z);
      G.add(m);
    };
    dec(120, 0.5, 0, -0.1, 0.09);
    dec(120, 0.5, 0, 1.7, 0.09);
    dec(120, 0.45, 0, -3.5, 0.07);
    dec(1.4, 0.8, 8.5, 0.3, 0.2);
    // lane markings
    const paint = stdMat(0xe9e6dc, 0.7);
    const yellow = stdMat(0xe3b82a, 0.7);
    const strip = (w: number, d: number, x: number, z: number, m: THREE.Material) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
      s.rotation.x = -Math.PI / 2;
      s.position.set(x, 0.006, z);
      s.receiveShadow = true;
      G.add(s);
    };
    strip(120, 0.12, 0, -0.92, yellow);
    strip(120, 0.12, 0, -0.78, yellow);
    strip(120, 0.14, 0, 2.7, paint);
    for (let i = -30; i < 30; i++) strip(2.2, 0.14, i * 4.2, -4.4, paint);
    for (let i = 0; i < 8; i++) strip(0.5, 8.4, 12.2 + i * 0.95, -1.25, paint); // zebra crossing
    // sidewalks
    const slabs = T.concreteSlabs([30, 1]);
    const swMat = stdMat(0xffffff, 0.92, 0, { map: slabs });
    const sw = box(G, 120, 0.15, 2.0, swMat, 0, 0.075, 4.0);
    slabs.repeat.set(80, 1.4);
    const sw2 = box(G, 120, 0.15, 2.6, swMat.clone(), 0, 0.075, -6.8);
    (sw2.material as THREE.MeshStandardMaterial).map = slabs;
    void sw;
    box(G, 120, 0.15, 0.14, stdMat(0xc2beb4, 0.85), 0, 0.075, 2.94); // curb face
    box(G, 120, 0.15, 0.14, stdMat(0xc2beb4, 0.85), 0, 0.075, -5.56);
    // ground behind buildings / alley floor
    box(G, 120, 0.1, 12, stdMat(0x6f6c66, 1), 0, -0.05, 11, { cast: false });
    box(G, 120, 0.1, 12, stdMat(0x6f6c66, 1), 0, -0.05, -15, { cast: false });
    box(G, 1.2, 0.14, 11, stdMat(0x87837a, 1), 6.6, 0.01, 10.5, { cast: false });

    // ---------------- buildings ----------------
    const building = (x0: number, x1: number, h: number, front: "near" | "far", color: string, floors: number, seed: number, brick?: string) => {
      const w = x1 - x0;
      const cols = Math.max(2, Math.round(w / 3.3));
      const tex = T.facade(color, floors, cols, seed, brick);
      const fm = stdMat(0xffffff, 0.85, 0, { map: tex });
      const side = stdMat(color, 0.9);
      const mats = front === "near" ? [side, side, side, side, side, fm] : [side, side, side, side, fm, side];
      const z = front === "near" ? 5 + 6 : -8.0 - 6;
      const b = box(G, w, h, 12, mats, (x0 + x1) / 2, h / 2, z);
      // cornice
      box(G, w + 0.3, 0.3, 0.5, stdMat(0xd9d3c4, 0.7), (x0 + x1) / 2, h - 0.1, front === "near" ? 4.8 : -7.8);
      return b;
    };
    const hOf = (f: number) => f * 3.2 + 4;
    building(-46, -24, hOf(4), "near", "#b98b6a", 4, 1, "x");
    building(-24, -10, hOf(5), "near", "#c9c0aa", 5, 2);
    building(-10, -3.2, hOf(3), "near", "#a85d46", 3, 3, "x");
    building(-3.2, 6.0, hOf(4), "near", "#d8cdb6", 4, 4); // shop block
    building(7.2, 18, hOf(6), "near", "#8d9aa6", 6, 5);
    building(18, 31, hOf(3), "near", "#c5a07c", 3, 6, "x");
    building(31, 48, hOf(5), "near", "#b9b1a0", 5, 7);
    building(-48, -26, hOf(5), "far", "#bba98c", 5, 8);
    building(-26, -8, hOf(4), "far", "#9c5744", 4, 9, "x");
    building(-8, 10, hOf(6), "far", "#a7b2b8", 6, 10);
    building(10, 28, hOf(4), "far", "#d0c4a8", 4, 11);
    building(28, 50, hOf(5), "far", "#9b6c55", 5, 12, "x");
    // distant towers for depth
    for (let i = 0; i < 6; i++) box(G, 9, 26 + i * 4, 9, stdMat(0x9aa7b4, 0.9), -60 + i * 22, 13 + i * 2, -48, { cast: false });

    // ---------------- storefront with real reflection ----------------
    const frameM = stdMat(0x2b2f33, 0.45, 0.6);
    const winW = 5.3,
      winH = 2.25,
      wx = 1.7,
      wy = 1.5 + 0.15;
    this.window = new Reflector(new THREE.PlaneGeometry(winW, winH), {
      textureWidth: 1024,
      textureHeight: 1024,
      color: 0x8c98a2,
      clipBias: 0.003,
    });
    this.window.position.set(wx, wy, 4.985);
    this.window.rotation.y = Math.PI;
    G.add(this.window);
    // frame, mullions, sill
    box(G, winW + 0.3, 0.14, 0.16, frameM, wx, wy + winH / 2 + 0.07, 4.93);
    box(G, winW + 0.3, 0.14, 0.16, frameM, wx, wy - winH / 2 - 0.07, 4.93);
    for (const x of [-1, 1]) box(G, 0.14, winH + 0.2, 0.16, frameM, wx + x * (winW / 2 + 0.07), wy, 4.93);
    for (const x of [-0.5, 0.5]) box(G, 0.06, winH, 0.1, frameM, wx + x * winW * 0.5 * 0.7, wy, 4.94);
    box(G, winW + 0.5, 0.12, 0.3, stdMat(0xcfc8b8, 0.8), wx, 0.65 + 0.15 - 0.2, 4.85); // sill
    box(G, winW + 0.1, 0.65, 0.12, stdMat(0x3a2f28, 0.7), wx, 0.15 + 0.33 - 0.1, 4.94); // stall riser
    // sign + awning
    const signM = stdMat(0xffffff, 0.55, 0, { map: T.signTex("CORNER BOOKS & TEA", "#1f3a33", "#f1d58a") });
    box(G, 4.6, 0.62, 0.1, signM, wx, 3.35, 4.93);
    const awn = box(G, winW + 0.4, 0.08, 1.0, stdMat(0xb84535, 0.85), wx, 3.0, 4.5);
    awn.rotation.x = 0.22;
    for (let i = 0; i < 10; i++) {
      const s = box(G, 0.27, 0.085, 1.02, stdMat(0xf2ead6, 0.85), wx - winW / 2 - 0.2 + 0.27 * (i * 2 + 1) * 0.5 + 0.0, 3.0, 4.5, { cast: false });
      s.rotation.x = 0.22;
      s.position.x = wx - (winW + 0.4) / 2 + 0.27 * (i * 2 + 1) * 0.5 + 0.0;
      if (s.position.x > wx + (winW + 0.4) / 2) s.visible = false;
    }
    // shop door (left)
    box(G, 1.1, 2.3, 0.1, frameM, -2.0, 1.3, 4.94);
    box(G, 0.85, 1.9, 0.05, stdMat(0x1a2530, 0.1, 0.2), -2.0, 1.35, 4.88);
    // alley sides
    box(G, 0.4, 12, 12, stdMat(0x7e756a, 1), 6.6, 6, 11, { cast: false }).scale.x = 0.001;

    // ---------------- street furniture ----------------
    const pole = stdMat(0x2d3b34, 0.55, 0.6);
    const lamp = (x: number, z: number, flip = 1) => {
      cyl(G, 0.07, 0.1, 5, pole, x, 2.5, z);
      box(G, 0.14, 0.14, 1.3, pole, x, 5.0, z - flip * 0.6);
      box(G, 0.35, 0.12, 0.55, stdMat(0xe9e3d0, 0.5, 0.2, { emissive: 0xfff2c8, emissiveIntensity: 0.25 }), x, 4.95, z - flip * 1.2);
    };
    lamp(-8, 3.45);
    lamp(11, 3.45);
    lamp(24, 3.45);
    lamp(-3, -5.9, -1);
    lamp(15, -5.9, -1);
    // trash can, bench, hydrant, planters, mailbox, bollards
    cyl(G, 0.28, 0.25, 0.9, stdMat(0x3c4f48, 0.6, 0.4), -0.9, 0.6, 4.55);
    cyl(G, 0.3, 0.3, 0.06, stdMat(0x222a27, 0.6, 0.4), -0.9, 1.08, 4.55);
    cyl(G, 0.13, 0.15, 0.7, stdMat(0xc2342a, 0.5, 0.2), 9.5, 0.5, 3.45);
    cyl(G, 0.16, 0.16, 0.08, stdMat(0xc2342a, 0.5, 0.2), 9.5, 0.89, 3.45);
    for (let i = 0; i < 4; i++) cyl(G, 0.06, 0.06, 0.8, stdMat(0x2a2d31, 0.5, 0.6), 4.7 + i * 0.01 + 8.5 + i * 0.9, 0.55, 3.2);
    const bench = (x: number, z: number) => {
      box(G, 1.7, 0.07, 0.5, stdMat(0x8a5a34, 0.7), x, 0.62, z);
      box(G, 1.7, 0.4, 0.07, stdMat(0x8a5a34, 0.7), x, 0.92, z + 0.22);
      for (const s of [-0.75, 0.75]) box(G, 0.07, 0.5, 0.45, stdMat(0x202428, 0.5, 0.7), x + s, 0.4, z);
    };
    bench(-6, 4.2);
    bench(14, 4.3);
    for (let i = 0; i < 3; i++) {
      cyl(G, 0.3, 0.24, 0.5, stdMat(0xa4523a, 0.8), 4.8 + i * 0.01 - 5.6 + i * 0.9 + 7.4, 0.4, 4.55, 16);
    }
    const tree = (x: number, z: number, s = 1) => {
      cyl(G, 0.12 * s, 0.17 * s, 2.6 * s, stdMat(0x5a4330, 1), x, 1.3 * s, z, 8);
      const leaf = stdMat(0x4f8a3e, 0.9);
      for (let i = 0; i < 6; i++) {
        const sph = new THREE.Mesh(new THREE.IcosahedronGeometry((1.0 + (i % 3) * 0.15) * s, 1), leaf);
        sph.position.set(x + Math.cos(i * 1.1) * 0.8 * s, (3.2 + (i % 2) * 0.5) * s, z + Math.sin(i * 1.7) * 0.8 * s);
        sph.castShadow = true;
        sph.receiveShadow = true;
        G.add(sph);
      }
    };
    tree(-12, -6.9);
    tree(5, -6.9);
    tree(22, -6.9);
    tree(17.5, 4.6, 0.9);
    tree(-16, 4.6, 0.9);
    // parked cars (far kerb)
    const car = (x: number, col: number) => {
      const c = new THREE.Group();
      const paintM = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.12 });
      box(c, 4.2, 0.62, 1.8, paintM, 0, 0.7, 0, { r: 0.2 });
      box(c, 2.3, 0.55, 1.65, paintM, -0.2, 1.25, 0, { r: 0.22 });
      const gl = stdMat(0x101820, 0.05, 0.6);
      box(c, 2.1, 0.42, 1.68, gl, -0.2, 1.27, 0, { r: 0.1 });
      for (const wx2 of [-1.3, 1.3]) for (const wz of [-0.86, 0.86]) {
        const w = cyl(c, 0.34, 0.34, 0.24, stdMat(0x131313, 0.95), wx2, 0.34, wz, 20);
        w.rotation.x = Math.PI / 2;
        const rim = cyl(c, 0.2, 0.2, 0.26, stdMat(0xb8bcc2, 0.25, 1), wx2, 0.34, wz, 14);
        rim.rotation.x = Math.PI / 2;
      }
      c.position.set(x, 0, -4.75);
      G.add(c);
    };
    car(-14, 0x8d2b2b);
    car(2.2, 0x2d4f7a);
    car(21, 0xd7d3c8);

    // ---------------- school bus ----------------
    this.buildBus();
    G.add(this.bus);

    // ---------------- paper ----------------
    const pg = new THREE.PlaneGeometry(0.3, 0.22, 8, 5);
    const pa = pg.attributes.position;
    for (let i = 0; i < pa.count; i++) pa.setZ(i, Math.sin(pa.getX(i) * 14) * 0.018 + pa.getY(i) * pa.getX(i) * 0.4);
    pg.computeVertexNormals();
    this.paper = new THREE.Mesh(
      pg,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.9,
        side: THREE.DoubleSide,
        map: T.canvasTex(128, 96, (g, w, h) => {
          g.fillStyle = "#f6f3ea";
          g.fillRect(0, 0, w, h);
          g.fillStyle = "rgba(40,50,80,0.6)";
          for (let i = 0; i < 9; i++) g.fillRect(8, 10 + i * 9, 40 + ((i * 37) % 70), 3);
        }),
      }),
    );
    this.paper.castShadow = true;
    G.add(this.paper);

    // ---------------- actors ----------------
    const ground = (_x: number, z: number) => 0.15 * smooth((z - 2.95) / 0.12);
    const leoLook: Key[] = [
      [0, -2.5, 1.1, 1.6],
      [0.9, 2.5, 1.1, 1.8],
      [1.2, 2.0, 1.3, 2.3],
      [1.45, 1.95, 1.2, 2.4],
      [1.95, 4.7, 0.7, 2.0],
      [2.5, 2.0, 1.2, 2.2],
      [3.0, 4.5, 1.3, 3.6],
      [3.7, 3.4, 1.45, 5.0],
      [4.6, 2.6, 1.5, 5.0],
      [6.2, 2.4, 1.5, 5.0],
      [6.9, 3.0, 1.2, 1.0],
      [7.6, 4.8, 1.0, 1.5],
      [8.1, 2.3, 1.1, 2.2],
      [8.7, 4.5, 1.1, 1.2],
      [9.3, 2.0, 1.2, 2.4],
    ];
    const leoSpec: ActorSpec = {
      start: [2.0, 3.65],
      ground,
      rel: true,
      yaw: [
        [0, Math.PI],
        [4.1, Math.PI],
        [5.0, 0],
        [6.3, 0],
        [6.95, Math.PI],
      ],
      walks: [
        { t0: 1.0, t1: 1.45, to: [2.0, 2.88], stride: 0.85 },
        { t0: 6.9, t1: 7.7, to: [2.0, 3.55], back: true, stride: 0.9 },
      ],
      lean: [
        [0, 0, 0, 0],
        [0.95, 0, 0, 0],
        [1.12, 0.42, 0.1, 0.03],
        [1.5, 0.3, 0.05, -0.05],
        [1.9, 0.1, 0, 0],
        [2.15, -0.2, -0.08, 0.06],
        [2.7, -0.02, 0, 0],
        [4.5, 0.02, 0, 0],
        [5.5, 0.03, 0, 0.12],
        [6.1, 0.03, 0, -0.1],
        [6.6, 0, 0, 0],
        [7.0, 0.05, 0, 0],
        [7.9, 0.08, 0, 0],
        [9.2, 0.1, 0, 0],
      ],
      sway: [
        [0, 0],
        [0.5, 0.5],
        [1.0, 0.1],
        [1.5, 0.6],
        [2.15, -0.9],
        [2.8, 0.6],
        [3.4, 0],
        [5.5, 0.8],
        [6.2, -0.4],
        [6.6, 0],
      ],
      breath: [
        [0, 1],
        [1.6, 1.6],
        [4, 2.2],
        [9, 2.4],
      ],
      look: leoLook,
      eye: lead(leoLook, 0.4),
      armL: [
        ak(0, 0, [0, 0, 0], 0.05),
        ak(1.0, 0, [0, 0, 0], 0.2),
        ak(1.25, 1, [0.17, 1.17, 0.36], 0, 0.1, 0.0),
        ak(2.0, 1, [0.17, 1.17, 0.36], 0, 0.1, 0.0),
        ak(2.2, 0, [0, 0, 0], 0.45, 0.6),
        ak(2.9, 0, [0, 0, 0], 0.1, 0.25),
        ak(4, 0, [0, 0, 0], 0.0, 0.1),
        ak(7.4, 0, [0, 0, 0], 0.0, 0.1),
        ak(7.75, 1, [0.17, 1.17, 0.36], 0, 0.1, 0.0),
        ak(8.45, 1, [0.17, 1.17, 0.36], 0, 0.1, 0.0),
        ak(8.8, 0, [0, 0, 0], 0.0, 0.1),
      ],
      armR: [
        ak(0, 0, [0, 0, 0], -0.05),
        ak(1.0, 0, [0, 0, 0], 0.3, 0.5),
        ak(1.3, 1, [0.1, 1.22, 0.36], 0, 0.1, 0, 0.0),
        ak(1.42, 1, [0.15, 1.19, 0.335], 0, 0.1, 0, 0.7),
        ak(1.6, 1, [0.1, 1.24, 0.4], 0, 0.1, 0, 0.0),
        ak(2.1, 0, [0, 0, 0], 0.5, 0.7),
        ak(3.0, 0, [0, 0, 0], 0.0, 0.15),
        ak(4, 0, [0, 0, 0], 0.0, 0.1),
        ak(7.7, 0, [0, 0, 0], 0.0, 0.1),
        ak(7.85, 1, [0.15, 1.19, 0.335], 0, 0.1, 0, 0.0),
        ak(7.95, 1, [0.15, 1.19, 0.335], 0, 0.1, 0, 0.7),
        ak(8.2, 1, [0.1, 1.24, 0.4], 0, 0.1, 0, 0.0),
        ak(8.7, 0, [0, 0, 0], 0.0, 0.1),
        ak(8.95, 0, [0, 0, 0], 0.0, 0.1),
        ak(9.4, 1, [-0.05, 1.42, 0.34], 0, 0.1, 0, 0.3),
      ],
      face: [
        fk(0, 0.5, 0, 0.1, 0, 1),
        fk(0.95, 0.4, 0, 0.1, 0, 1),
        fk(1.1, -0.1, 0.3, 0.7, 0.3, 1.0),
        fk(1.5, -0.1, 0.12, 0.45, 0.4, 1, 0.0),
        fk(2.3, -0.25, 0.2, 0.6, 0.55, 1),
        fk(3.2, -0.3, 0.05, 0.3, 0.6, 1),
        fk(4.5, -0.15, 0, 0.15, 0.5, 1),
        fk(6.5, -0.2, 0.1, 0.1, 0.6, 1),
        fk(7.9, -0.1, 0, -0.1, 0.45, 1),
        fk(9.0, -0.25, 0.12, 0.3, 0.7, 1),
      ],
    };
    const bLook: Key[] = [
      [0, 1.5, 1.4, 3.8],
      [0.9, 2.0, 1.5, 3.6],
      [1.8, 2.0, 1.55, 3.0],
      [2.5, 2.0, 1.6, 2.9],
      [3.0, 4.0, 1.4, 4.5],
      [4.0, 7.0, 1.4, 4.5],
      [4.6, 6.6, 1.4, 6.5],
    ];
    const buntySpec: ActorSpec = {
      start: [-0.4, 4.55],
      ground,
      rel: true,
      yaw: [
        [0, 1.745],
        [0.8, 1.745],
        [1.05, 2.64],
        [2.4, 2.64],
        [2.9, 1.595],
        [4.4, 1.595],
        [4.9, 0],
      ],
      walks: [
        { t0: 0.0, t1: 0.95, to: [1.7, 4.2], stride: 1.1 },
        { t0: 1.35, t1: 2.0, to: [2.1, 4.6], back: true, stride: 0.8 },
        { t0: 2.5, t1: 4.5, to: [6.6, 4.4], stride: 1.3 },
        { t0: 4.7, t1: 6.5, to: [6.6, 8.5], stride: 1.3 },
      ],
      lean: [
        [0, 0.05, 0, 0],
        [0.8, 0.1, 0, 0],
        [1.0, 0.38, 0, 0],
        [1.3, 0.0, 0, 0],
        [2.2, -0.05, 0, 0],
      ],
      look: bLook,
      eye: lead(bLook, 0.3),
      armL: [ak(0, 0, [0, 0, 0], 0.2)],
      armR: [
        ak(0, 0, [0, 0, 0], -0.2),
        ak(0.7, 0, [0, 0, 0], 0.3, 0.6),
        ak(0.95, 1, [-0.28, 1.27, 0.64], 0, 0.1),
        ak(1.07, 1, [-0.28, 1.27, 0.66], 0, 0.1),
        ak(1.35, 1, [-0.2, 1.15, 0.3], 0, 0.1),
        ak(1.7, 0, [0, 0, 0], 0.0, 0.15),
        ak(2.6, 0, [0, 0, 0], -0.2, 0.15),
      ],
      face: [
        fk(0, 0.2, 0, 0, -0.1, 1),
        fk(0.9, 0.05, 0, -0.35, -0.5, 0.9),
        fk(1.3, 0.0, 0, -0.2, -0.3, 1),
        fk(2.2, 0.05, 0, 0, 0.2, 1),
        fk(4, 0.0, 0, 0, 0.1, 1),
      ],
    };
    this.leo = new Actor("leo", makeLeo(), leoSpec);
    this.bunty = new Actor("bunty", makeBunty(), buntySpec);
    this.actors.push(this.leo, this.bunty);
    // background pedestrians (frozen by the world clock)
    const ped = (seed: number, x0: number, x1: number, z: number, t1: number, yaw: number) => {
      const c = makeStudent(seed);
      const act = new Actor("ped" + seed, c, { start: [x0, z], yaw: [[0, yaw]], walks: [{ t0: 0, t1, to: [x1, z], stride: 1.25 }], ground: () => 0.15 });
      this.extras.push({ a: act, t0: 0 });
      return act;
    };
    ped(41, -20, 30, -6.6, 40, Math.PI / 2);
    ped(42, 28, -22, -7.4, 38, -Math.PI / 2);
    ped(43, 14, -26, 4.3, 32, -Math.PI / 2);
    for (const e of this.extras) {
      this.actors.push(e.a);
      G.add(e.a.char.root);
    }
    G.add(this.leo.char.root, this.bunty.char.root);
  }

  private buildBus() {
    const B = this.bus;
    const paint = new THREE.MeshPhysicalMaterial({ color: 0xf2ae12, roughness: 0.38, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.18 });
    const black = stdMat(0x0f1012, 0.6, 0.2);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x0c161c, roughness: 0.05, metalness: 0.3, clearcoat: 1, envMapIntensity: 2.2 });
    box(B, 7.9, 1.9, 2.5, paint, -1.25, 2.05, 0, { r: 0.18 });
    box(B, 7.6, 0.18, 2.3, paint, -1.3, 3.05, 0, { r: 0.08 }); // roof crown
    box(B, 2.3, 1.0, 1.4, paint, 3.85, 1.27, 0, { r: 0.14 }); // hood
    box(B, 2.2, 0.42, 1.9, paint, 3.85, 1.7, 0, { r: 0.15 });
    box(B, 5.0, 0.7, 1.7, black, 0.0, 0.8, 0); // chassis
    for (const s of [-1, 1]) {
      box(B, 5.0, 0.55, 0.12, paint, -0.1, 0.84, s * 1.2, { r: 0.04 });
      box(B, 1.55, 0.1, 0.6, paint, 3.9, 1.18, s * 1.0, { r: 0.04 });
      box(B, 1.5, 0.1, 0.6, paint, -3.4, 1.14, s * 1.05, { r: 0.04 });
      // rub rails
      box(B, 7.95, 0.09, 0.05, black, -1.25, 1.35, s * 1.27);
      box(B, 7.95, 0.09, 0.05, black, -1.25, 1.62, s * 1.27);
      box(B, 7.95, 0.14, 0.05, black, -1.25, 2.02, s * 1.27);
      // windows
      for (let i = 0; i < 8; i++) {
        const x = -4.7 + i * 0.97;
        if (s > 0 && i >= 6) continue;
        box(B, 0.84, 0.7, 0.05, glass, x, 2.5, s * 1.27);
        box(B, 0.9, 0.04, 0.045, black, x, 2.87, s * 1.265);
        box(B, 0.9, 0.04, 0.045, black, x, 2.13, s * 1.265);
      }
      // lettering
      const lt = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.5), new THREE.MeshBasicMaterial({ map: T.busLettering(), transparent: true }));
      lt.position.set(-1.9, 1.82, s * 1.285);
      lt.rotation.y = s > 0 ? 0 : Math.PI;
      B.add(lt);
      // mirrors
      box(B, 0.1, 0.4, 0.22, black, 3.0, 2.3, s * 1.45);
      box(B, 0.05, 0.05, 0.3, black, 3.0, 2.3, s * 1.33);
    }
    // door (right/near side, front)
    box(B, 1.05, 1.5, 0.05, glass, 2.1, 1.95, 1.27);
    box(B, 0.04, 1.5, 0.06, black, 2.1, 1.95, 1.275);
    box(B, 1.1, 0.06, 0.06, black, 2.1, 2.72, 1.275);
    // stop-sign arm on driver side
    const stop = cyl(B, 0.28, 0.28, 0.03, stdMat(0xc4281f, 0.5), 0.9, 1.95, -1.33, 8);
    stop.rotation.x = Math.PI / 2;
    // windshield + front
    box(B, 0.06, 0.95, 2.2, glass, 2.72, 2.35, 0, { r: 0.02 });
    box(B, 0.1, 0.2, 2.2, black, 2.72, 1.85, 0);
    box(B, 0.3, 0.32, 2.3, black, 5.05, 0.6, 0, { r: 0.1 }); // bumper
    box(B, 0.1, 0.5, 1.0, black, 5.0, 1.05, 0); // grille
    for (const s of [-1, 1]) {
      const hl = cyl(B, 0.14, 0.14, 0.1, stdMat(0xfff6dc, 0.1, 0.2, { emissive: 0xfff0c0, emissiveIntensity: 0.3 }), 5.0, 1.15, s * 0.7, 18);
      hl.rotation.z = Math.PI / 2;
      box(B, 0.04, 0.16, 0.22, stdMat(0xd8271c, 0.4), -5.15, 1.5, s * 0.95);
    }
    box(B, 0.06, 0.55, 0.8, stdMat(0xf4f2e8, 0.5), -5.17, 2.3, 0); // rear panel
    // wheels
    const tireM = stdMat(0x121213, 0.97);
    const rimM = stdMat(0xaeb3b8, 0.3, 0.9);
    const hubM = stdMat(0x3b3f44, 0.4, 0.8);
    const lugGeo = new THREE.BoxGeometry(0.09, 0.05, 0.32);
    for (const [wx, ] of [[3.9], [-3.4]]) for (const s of [-1, 1]) {
      const w = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.14, 14, 44), tireM);
      tire.scale.z = 1.25;
      tire.castShadow = true;
      w.add(tire);
      const inst = new THREE.InstancedMesh(lugGeo, tireM, 40);
      const mm = new THREE.Matrix4();
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        mm.makeRotationZ(a);
        mm.setPosition(Math.cos(a) * 0.545, Math.sin(a) * 0.545, 0);
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a + Math.PI / 2);
        mm.compose(new THREE.Vector3(Math.cos(a) * 0.545, Math.sin(a) * 0.545, 0), q, new THREE.Vector3(1, 1, 1));
        inst.setMatrixAt(i, mm);
      }
      inst.castShadow = true;
      w.add(inst);
      const rim = cyl(w, 0.33, 0.33, 0.3, rimM, 0, 0, 0, 32);
      rim.rotation.x = Math.PI / 2;
      const hub = cyl(w, 0.14, 0.14, 0.4, hubM, 0, 0, 0, 20);
      hub.rotation.x = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const l = cyl(w, 0.025, 0.025, 0.36, stdMat(0x777b80, 0.3, 1), Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0, 8);
        l.rotation.x = Math.PI / 2;
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 30), hubM);
      ring.position.z = 0.17;
      w.add(ring);
      const ring2 = ring.clone();
      ring2.position.z = -0.17;
      w.add(ring2);
      w.position.set(wx, 0.54, s * 1.02);
      B.add(w);
      this.wheels.push(w);
    }
  }

  active(g: number) {
    return crossingClock(g) !== null;
  }

  update(g: number, cam: THREE.Camera) {
    const ct = crossingClock(g);
    if (ct === null) return false;
    this.ct = ct;
    const wt = worldTime(ct, [CROSS_FREEZE]);
    this.wt = wt;
    // bus: world clock → freezes with everything else
    this.busX = -6.5 + 5.0 * wt;
    this.bus.position.set(this.busX, 0, 0.8);
    const spin = -(5.0 * wt) / 0.54;
    for (const w of this.wheels) w.rotation.z = spin;
    // paper (world clock)
    let px: number, py: number, pz: number;
    if (wt < 1.5) {
      const u = wt / 1.5;
      px = -3.3 + 6.0 * u;
      py = 0.35 + 1.1 * smooth(u) + Math.sin(wt * 6) * 0.07;
      pz = 2.55 + 0.75 * smooth(u);
    } else {
      const d = wt - 1.5;
      px = 2.7 + 1.8 * d;
      py = 1.45 + 0.5 * d + Math.sin(d * 4) * 0.1;
      pz = 3.3 + 0.2 * d + Math.sin(d * 3) * 0.3;
    }
    this.paper.position.set(px, py, pz);
    this.paperPos.set(px, py, pz);
    this.paper.rotation.set(wt * 2.2 + 0.4, wt * 3.1, wt * 1.7 + 0.3);
    // actors
    this.leo.sample(ct, ct);
    this.bunty.sample(ct, ct);
    // tremor in Leo's raised hand after the second restore
    const tr = seg(ct, 8.9, 9.4);
    if (tr > 0) this.leo.pose.arms[1].tgt.x += Math.sin(ct * 55) * 0.008 * tr;
    this.leo.char.watchPulse = seg(ct, 1.42, 2.2) > 0 && seg(ct, 1.42, 2.2) < 1 ? seg(ct, 1.42, 2.2) : seg(ct, 7.92, 8.7) > 0 && seg(ct, 7.92, 8.7) < 1 ? seg(ct, 7.92, 8.7) : 0;
    this.leo.apply(cam);
    this.bunty.apply(cam);
    for (const e of this.extras) {
      e.a.sample(wt, wt);
      e.a.apply(cam);
    }
    return true;
  }
}

export { plane, setTexRepeat };
