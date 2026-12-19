import * as THREE from "three";
import { Actor, ak, fk, type ActorSpec } from "../engine/actor";
import { Character } from "../engine/character";
import { clamp, lerp, seg, smooth, worldTime, type Key } from "../engine/math";
import * as T from "./textures";
import { box, cyl, makeBunty, makeLeo, plane, stdMat } from "./util";
import type { StageScene } from "./types";

export const LUNCH_FREEZE: [number, number] = [1.0, 8.1];
const LEO_SEAT: [number, number] = [-0.15, -0.36];
const BUN_SEAT: [number, number] = [0.2, 0.36];
const TABLE_Y = 0.64;
const GRAV = 3.2;

export function lunchClock(g: number): number | null {
  if (g >= 4 && g < 15) return g - 4;
  if (g >= 51 && g < 54) return 5.7 + (g - 51) * 0.8;
  return null;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export class LunchScene implements StageScene {
  id = "lunch";
  group = new THREE.Group();
  fog: THREE.FogExp2 | null = null;
  background = new THREE.Color(0xdfe9f2);
  exposure = 1.0;
  actors: Actor[] = [];
  leo: Actor;
  bunty: Actor;
  lt = 0;
  wt = 0;
  marker = new THREE.Group();
  carton = new THREE.Group();
  spare = new THREE.Group();
  drop: THREE.Mesh;
  puddle: THREE.Mesh;
  splash: THREE.Mesh[] = [];
  dropOrigin: THREE.Vector3 | null = null;
  tip = new THREE.Vector3();
  spout = new THREE.Vector3();
  dropPos = new THREE.Vector3();
  markerAxis = new THREE.Vector3(-0.5, 0.55, -0.7).normalize();
  sun: THREE.DirectionalLight;
  private tipRest = V(0.0, TABLE_Y + 0.016, -0.02);
  private axisRest = V(-1, 0, 0);

  constructor() {
    const G = this.group;
    this.sun = new THREE.DirectionalLight(0xfff0d8, 3.0);
    this.sun.position.set(-9, 7, 2.5);
    this.sun.target.position.set(0, 0.5, 0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -6;
    sc.right = 6;
    sc.top = 5;
    sc.bottom = -5;
    sc.near = 1;
    sc.far = 30;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 4;
    G.add(this.sun, this.sun.target);
    G.add(new THREE.HemisphereLight(0xdfeaff, 0xb59a7c, 1.0));

    // ---------- room ----------
    const floor = stdMat(0xffffff, 0.5, 0, { map: T.woodPlanks([5, 4], "#b98550", 8, 6) });
    const fl = plane(G, 9.2, 7.2, floor, 0, 0, 0, -Math.PI / 2);
    fl.receiveShadow = true;
    const wallM = stdMat(0xffffff, 0.92, 0, { map: T.plaster("#f0e4c8", [3, 1]) });
    const wain = stdMat(0x5b8f78, 0.6);
    // back wall (z=-3.5) & front wall (z=3.5)
    for (const [z, ry] of [[-3.5, 0], [3.5, Math.PI]] as [number, number][]) {
      plane(G, 9.2, 3.1, wallM, 0, 1.55, z, 0, ry);
      box(G, 9.2, 0.95, 0.08, wain, 0, 0.475, z > 0 ? z - 0.04 : z + 0.04);
      box(G, 9.2, 0.06, 0.1, stdMat(0xf2ead8, 0.6), 0, 0.97, z > 0 ? z - 0.05 : z + 0.05);
    }
    // +x wall
    plane(G, 7.2, 3.1, wallM, 4.6, 1.55, 0, 0, -Math.PI / 2);
    box(G, 0.08, 0.95, 7.2, wain, 4.56, 0.475, 0);
    // -x wall with window openings
    const wx = -4.6;
    const wallBox = (z0: number, z1: number, y0: number, y1: number) =>
      box(G, 0.2, y1 - y0, z1 - z0, stdMat(0xf0e4c8, 0.92), wx, (y0 + y1) / 2, (z0 + z1) / 2);
    wallBox(-3.6, 3.6, 0, 0.95);
    wallBox(-3.6, 3.6, 2.45, 3.1);
    const piers: [number, number][] = [[-3.6, -2.85], [-1.15, -0.85], [0.85, 1.15], [2.85, 3.6]];
    for (const [a, b] of piers) wallBox(a, b, 0.95, 2.45);
    const frame = stdMat(0xf5f2ea, 0.5);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, roughness: 0.02, transparent: true, opacity: 0.1, clearcoat: 1, depthWrite: false });
    for (const zc of [-2, 0, 2]) {
      box(G, 0.12, 0.06, 1.7, frame, wx + 0.02, 0.95, zc);
      box(G, 0.12, 0.06, 1.7, frame, wx + 0.02, 2.45, zc);
      box(G, 0.12, 1.55, 0.06, frame, wx + 0.02, 1.7, zc);
      box(G, 0.1, 1.5, 0.04, frame, wx + 0.02, 1.7, zc - 0.85);
      box(G, 0.1, 1.5, 0.04, frame, wx + 0.02, 1.7, zc + 0.85);
      box(G, 0.1, 0.04, 1.7, frame, wx + 0.02, 1.7, zc);
      plane(G, 1.7, 1.5, glass, wx + 0.0, 1.7, zc, 0, Math.PI / 2);
      box(G, 0.35, 0.05, 1.9, frame, wx + 0.15, 0.93, zc); // sill
    }
    // outside view: bright sky + hedge
    const outside = T.canvasTex(256, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "#9cc8ee");
      gr.addColorStop(0.6, "#e5f0f6");
      gr.addColorStop(1, "#cfe3b0");
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#5c9a48";
      for (let i = 0; i < 18; i++) {
        g.beginPath();
        g.arc(i * 16 + 6, h * 0.82 + Math.sin(i) * 8, 26, 0, 7);
        g.fill();
      }
    });
    plane(G, 14, 6, new THREE.MeshBasicMaterial({ map: outside, toneMapped: false, color: 0xffffff }), -9, 2.2, 0, 0, Math.PI / 2);
    // ceiling + light panels
    plane(G, 9.2, 7.2, stdMat(0xf4f1ea, 0.95), 0, 3.1, 0, Math.PI / 2);
    for (const x of [-2.2, 2.2]) for (const z of [-1.5, 1.5]) box(G, 1.6, 0.04, 0.5, stdMat(0xffffff, 0.4, 0, { emissive: 0xfff8e8, emissiveIntensity: 0.9 }), x, 3.07, z, { cast: false });
    // decor: posters, clock, cubbies
    for (let i = 0; i < 5; i++) {
      const p = plane(G, 0.7, 0.88, stdMat(0xffffff, 0.8, 0, { map: T.posterTex(i) }), -2.6 + i * 1.3, 1.9, -3.46);
      p.castShadow = false;
    }
    const clock = cyl(G, 0.28, 0.28, 0.05, stdMat(0xfaf8f0, 0.5), 3.2, 2.5, -3.45, 32);
    clock.rotation.x = Math.PI / 2;
    box(G, 0.02, 0.2, 0.01, stdMat(0x222, 0.5), 3.2, 2.56, -3.41);
    box(G, 0.15, 0.02, 0.01, stdMat(0x222, 0.5), 3.26, 2.5, -3.41);
    const cub = stdMat(0xc99a5e, 0.7);
    box(G, 3.2, 1.0, 0.45, cub, 2.6, 0.5, -3.25);
    for (let i = 0; i < 4; i++) box(G, 0.7, 0.8, 0.46, stdMat(0x3a2a1c, 0.9), 1.45 + i * 0.8, 0.52, -3.25);
    plane(G, 3.0, 1.3, stdMat(0xffffff, 0.9, 0, { map: T.corkboard(7) }), 3.0, 1.75, 4.5 - 0.06, 0, -Math.PI / 2);
    // door on front wall
    box(G, 1.1, 2.2, 0.08, stdMat(0x8a6a48, 0.6), -2.6, 1.1, 3.44);
    // backpacks
    for (const [x, z, c] of [[-0.9, -0.9, 0xc4362b], [1.0, 0.95, 0x2f6c9c]] as [number, number, number][]) {
      box(G, 0.3, 0.38, 0.17, stdMat(c, 0.8), x, 0.2, z, { r: 0.05 });
      box(G, 0.22, 0.16, 0.05, stdMat(0xe3b53a, 0.8), x, 0.12, z + 0.1, { r: 0.02 });
    }
    // background tables & chairs
    for (const z of [2.4, -2.4]) {
      this.makeTable(G, 1.6, 0.6, 0.68, 0, z, 0.0);
      for (const dz of [-0.45, 0.45]) box(G, 1.4, 0.04, 0.26, stdMat(0xd8a65a, 0.6), 0, 0.34, z + dz * 1.0 + (z > 0 ? 0.1 : -0.1), { r: 0.01 });
    }

    // ---------- main table & benches ----------
    this.makeTable(G, 2.0, 0.5, TABLE_Y, 0, 0, 0);
    const bm = stdMat(0xd5994f, 0.55);
    for (const s of [-1, 1]) {
      box(G, 1.9, 0.045, 0.27, bm, 0, 0.335, s * 0.38, { r: 0.012 });
      for (const x of [-0.8, 0.8]) {
        box(G, 0.05, 0.32, 0.24, stdMat(0x6f5230, 0.7), x, 0.16, s * 0.38);
      }
    }

    // ---------- table props ----------
    // lunch boxes
    this.lunchBox(G, V(-0.62, TABLE_Y, -0.08), 0xc4362b, 0.1);
    this.lunchBox(G, V(0.68, TABLE_Y, 0.07), 0x2f6c9c, -0.2);
    // apple
    const apple = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 12), stdMat(0xc3261f, 0.35));
    apple.position.set(-0.4, TABLE_Y + 0.035, 0.12);
    apple.castShadow = true;
    G.add(apple);
    // spare carton (slides to Leo)
    this.buildCarton(this.spare, "#4aa0d8", "APPLE");
    this.spare.position.set(0.5, TABLE_Y + 0.05, 0.12);
    G.add(this.spare);
    // Bunty's carton
    this.buildCarton(this.carton, "#f0932b", "ORANGE", true);
    G.add(this.carton);
    // marker
    const mk = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.11, 14), stdMat(0x1b1d22, 0.4, 0.2));
    body.castShadow = true;
    mk.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0092, 0.03, 14), stdMat(0xd8392e, 0.4));
    band.position.y = 0.02;
    mk.add(band);
    const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0075, 0.02, 12), stdMat(0x080808, 0.5));
    nib.position.y = -0.065;
    nib.rotation.x = Math.PI;
    mk.add(nib);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.015, 12), stdMat(0xd8392e, 0.4));
    cap.position.y = 0.062;
    mk.add(cap);
    this.marker.add(mk);
    G.add(this.marker);

    // drop (teardrop via lathe), puddle & splash
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const a = t * Math.PI;
      const r = Math.sin(a) * 0.012 * (1 - 0.55 * t);
      const y = -Math.cos(a) * 0.012 + t * 0.018;
      pts.push(new THREE.Vector2(r, y));
    }
    pts.push(new THREE.Vector2(0, 0.034));
    const juice = new THREE.MeshPhysicalMaterial({ color: 0xff9318, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.92, clearcoat: 1, clearcoatRoughness: 0.02, emissive: 0xff6a00, emissiveIntensity: 0.12, envMapIntensity: 2.5 });
    this.drop = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), juice);
    this.drop.castShadow = true;
    G.add(this.drop);
    this.puddle = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), new THREE.MeshPhysicalMaterial({ color: 0xff9318, roughness: 0.05, transparent: true, opacity: 0.85, clearcoat: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.puddle.rotation.x = -Math.PI / 2;
    G.add(this.puddle);
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), juice);
      s.visible = false;
      G.add(s);
      this.splash.push(s);
    }

    // ---------- actors ----------
    const leoLookA: Key[] = [
      [0, 0.2, 1.0, 0.3],
      [0.7, 0.15, 1.05, -0.1],
      [1.2, 0.2, 1.1, 0.2],
      [2.5, 0.25, 1.1, 0.25],
      [3.2, 0.0, 0.7, -0.05],
      [4.5, 0.2, 1.0, 0.2],
      [8.0, 0.2, 1.05, 0.2],
      [8.5, 0.2, 1.05, 0.2],
      [9.4, 0.2, 1.05, 0.2],
      [10.5, 0.2, 1.0, 0.3],
    ];
    const leoSpec: ActorSpec = {
      start: LEO_SEAT,
      yaw: [[0, 0]],
      sit: [[0, 1]],
      lean: [
        [0, 0.0, 0, 0],
        [0.6, 0.1, 0.0, 0],
        [1.5, -0.08, 0, 0],
        [2.8, 0.1, 0.1, 0],
        [3.5, 0.35, 0.3, 0],
        [4.8, 0.45, 0.5, 0],
        [5.6, 0.6, 0.55, 0.0],
        [7.7, 0.6, 0.55, 0.0],
        [8.2, 0.12, 0.1, 0],
        [8.6, -0.05, 0, 0],
        [10.3, 0.05, 0.05, 0],
        [10.8, 0.28, 0.2, 0],
        [11, 0.15, 0.1, 0],
      ],
      breath: [[0, 1.6]],
      look: leoLookA,
      eye: leoLookA,
      face: [
        fk(0, 0.8, 0.35, 0.3, 0, 0.9, 0.3),
        fk(0.7, 0.45, 0, 0.2, 0, 1),
        fk(1.2, 0.9, 0.4, 0.6, 0, 1.0, 0.2),
        fk(3.0, 0.55, 0, 0.1, -0.1, 1),
        fk(5.0, 0.35, 0, -0.1, -0.35, 1),
        fk(7.7, 0.9, 0.2, 0.0, -0.2, 0.9),
        fk(8.4, 0.3, 0, 0.3, 0.2, 1),
        fk(9.2, 0.8, 0.3, 0.3, 0, 0.9),
        fk(11, 0.9, 0.4, 0.2, 0, 0.9),
      ],
      armR: [
        ak(0, 1, [-0.15, 0.7, -0.14], 0, 0.1, 0, 0),
        ak(0.55, 1, [0.0, 0.76, -0.2], 0, 0.1, 0, 0),
        ak(0.8, 1, [0.0, 0.725, -0.18], 0, 0.1, 0, 0.7),
        ak(1.0, 1, [-0.05, 0.7, -0.14], 0, 0.1, 0, 0),
        ak(1.6, 1, [-0.3, TABLE_Y + 0.06, -0.12], 0, 0.1, 0, 0),
        ak(7.7, 1, [-0.3, TABLE_Y + 0.06, -0.12], 0, 0.1, 0, 0),
        ak(7.95, 1, [0.0, 0.76, -0.18], 0, 0.1, 0, 0),
        ak(8.05, 1, [0.0, 0.725, -0.18], 0, 0.1, 0, 0.7),
        ak(8.4, 1, [-0.3, TABLE_Y + 0.06, -0.12], 0, 0.1, 0, 0),
        ak(10.6, 1, [-0.3, TABLE_Y + 0.06, -0.12], 0, 0.1, 0, 0),
        ak(10.9, 1, [-0.12, TABLE_Y + 0.07, -0.08], 0, 0.1, 0, 0.2),
      ],
      armL: [
        ak(0, 1, [0.1, 0.78, -0.12], 0, 0.1, 0, 0),
        ak(0.5, 1, [-0.08, 0.7, -0.16], 0, 0.1, 0.0, 0),
        ak(1.0, 1, [-0.08, 0.7, -0.16], 0, 0.1, 0.0, 0),
        ak(1.8, 1, [0.1, TABLE_Y + 0.06, -0.2], 0, 0.1, 0, 0),
        ak(3.0, 1, [0.1, TABLE_Y + 0.06, -0.2], 0, 0.1, 0, 0),
      ],
    };
    const bLook: Key[] = [
      [0, 1.4, 1.05, 0.0],
      [4.0, 1.4, 1.05, 0.0],
      [4.4, 1.4, 1.05, 0.0],
      [4.9, 1.4, 1.05, 0.0],
    ];
    // body clock = world clock (frozen); the "secret" channels run on the real clock
    const bEyeSec: Key[] = [
      [0, 1.4, 1.05, 0.0],
      [4.6, 1.4, 1.05, 0.0],
      [5.0, 0.1, 1.0, 0.1],
      [8.0, 0.1, 1.0, 0.1],
      [8.15, -0.15, 1.05, -0.4],
      [9.0, -0.15, 1.05, -0.4],
      [9.3, -0.15, 1.1, -0.3],
      [11, -0.15, 1.1, -0.3],
    ];
    const buntySpec: ActorSpec = {
      start: BUN_SEAT,
      yaw: [[0, Math.PI]],
      sit: [[0, 1]],
      breath: [[0, 1.4]],
      lean: [
        [0, -0.05, 0, 0],
        [0.5, -0.12, -0.1, 0.04],
        [1.0, -0.15, -0.2, 0.06],
        [1.5, 0.05, 0, 0],
        [2.0, 0.0, 0.1, 0],
        [4, 0.05, 0.1, 0],
      ],
      look: bLook,
      eye: undefined,
      tilt: [
        [0, 0.0],
        [1.0, 0.18],
        [1.6, 0.0],
        [4, 0],
      ],
      face: [
        fk(0, 0.9, 0.5, 0.3, 0, 0.8, 0.4),
        fk(0.6, 1.0, 0.65, 0.4, 0, 0.8, 0.5),
        fk(1.0, 1.0, 0.6, 0.4, 0, 0.85, 0.5),
        fk(1.35, 0.2, 0.1, 0.3, 0, 1, 0.2),
        fk(1.6, 0.1, 0.25, 0.7, 0.2, 1.0, 0.2),
        fk(2.0, 0.7, 0.1, 0.1, 0, 1, 0.3),
        fk(2.6, 0.9, 0.5, 0.2, 0, 0.9, 0.3),
        fk(3.4, 0.9, 0.3, 0.2, 0, 0.9, 0.3),
        fk(4, 0.8, 0.1, 0.1, 0, 1, 0.2),
      ],
      armL: undefined,
      secret: {
        eye: bEyeSec,
        armL: [
          ak(0, 1, [-0.12, TABLE_Y + 0.07, 0.17], 0, 0.1, 0, 0.1),
          ak(6.0, 1, [-0.12, TABLE_Y + 0.07, 0.17], 0, 0.1, 0, 0.1),
          ak(6.35, 1, [-0.12, TABLE_Y + 0.07, 0.17], 0, 0.1, 0, 0.9),
          ak(6.7, 1, [-0.12, TABLE_Y + 0.07, 0.17], 0, 0.1, 0, 0.1),
          ak(7.0, 1, [-0.12, TABLE_Y + 0.07, 0.17], 0, 0.1, 0, 0.8),
          ak(7.4, 1, [-0.12, TABLE_Y + 0.07, 0.17], 0, 0.1, 0, 0.1),
          ak(8.5, 1, [-0.12, TABLE_Y + 0.07, 0.17], 0, 0.1, 0, 0.1),
          ak(8.7, 1, [0.07, 1.0, 0.12], 0, 0.1, 0, 0), // touches lip
          ak(9.3, 1, [0.07, 1.0, 0.12], 0, 0.1, 0, 0),
          ak(9.7, 1, [0.25, 0.7, 0.2], 0, 0.1, 0, 0),
          ak(10.2, 1, [0.25, TABLE_Y + 0.06, 0.12], 0, 0.1, 0, 0),
          ak(11, 1, [0.25, TABLE_Y + 0.06, 0.12], 0, 0.1, 0, 0),
        ],
      },
    };
    this.leo = new Actor("leoKid", makeLeo(true), leoSpec);
    this.bunty = new Actor("buntyKid", makeBunty(true), buntySpec);
    // set kid scale slightly bigger for arm reach
    this.leo.char.scale = 0.7;
    this.leo.char.body.scale.setScalar(0.7);
    this.bunty.char.scale = 0.7;
    this.bunty.char.body.scale.setScalar(0.7);
    this.actors.push(this.leo, this.bunty);
    G.add(this.leo.char.root, this.bunty.char.root);
  }

  private makeTable(parent: THREE.Object3D, w: number, d: number, h: number, x: number, z: number, _r: number) {
    const top = stdMat(0xffffff, 0.45, 0, { map: T.woodPlanks([1.5, 1], "#c28a52", 5, 9) });
    box(parent, w, 0.045, d, top, x, h - 0.0225, z, { r: 0.012 });
    const leg = stdMat(0x57606a, 0.4, 0.8);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(parent, 0.025, 0.025, h - 0.04, leg, x + sx * (w / 2 - 0.08), (h - 0.04) / 2, z + sz * (d / 2 - 0.06), 10);
    box(parent, w - 0.2, 0.04, 0.04, leg, x, 0.25, z);
  }

  private lunchBox(parent: THREE.Object3D, p: THREE.Vector3, color: number, ry: number) {
    const g = new THREE.Group();
    box(g, 0.2, 0.06, 0.13, stdMat(color, 0.4), 0, 0.03, 0, { r: 0.015 });
    box(g, 0.17, 0.02, 0.1, stdMat(0xe8d9a8, 0.8), 0, 0.058, 0);
    // food bits
    const rice = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), stdMat(0xf5f1e6, 0.9));
    rice.scale.y = 0.5;
    rice.position.set(-0.04, 0.07, 0);
    g.add(rice);
    const carrot = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8), stdMat(0xe8832a, 0.6));
    carrot.rotation.z = Math.PI / 2;
    carrot.position.set(0.04, 0.072, 0.02);
    g.add(carrot);
    const lid = box(g, 0.2, 0.012, 0.13, stdMat(color, 0.4), 0.0, 0.1, -0.1, { r: 0.004 });
    lid.rotation.x = 1.1;
    g.position.copy(p);
    g.rotation.y = ry;
    parent.add(g);
  }

  private buildCarton(g: THREE.Group, color: string, label: string, withSpout = false) {
    const tex = T.cartonTex(color, label);
    const m = stdMat(0xffffff, 0.55, 0, { map: tex });
    const plain = stdMat(color, 0.55);
    const bodyM = [plain, plain, plain, plain, m, m];
    const b = box(g, 0.062, 0.1, 0.042, bodyM, 0, 0, 0, { r: 0.002 });
    b.castShadow = true;
    // gable top
    const top = box(g, 0.062, 0.03, 0.03, plain, 0, 0.065, 0);
    top.rotation.x = 0;
    const fin = box(g, 0.062, 0.012, 0.045, stdMat(0xf2f2f0, 0.6), 0, 0.083, 0);
    fin.scale.y = 1;
    if (withSpout) {
      // open pour corner
      const sp = box(g, 0.02, 0.012, 0.02, stdMat(0xe9e9e6, 0.4), 0, 0.087, 0.02);
      sp.rotation.x = -0.4;
    } else {
      const straw = cyl(g, 0.0025, 0.0025, 0.11, stdMat(0xe84a4a, 0.4), 0.012, 0.12, 0, 6);
      straw.rotation.z = -0.25;
    }
  }

  private cartonKeys: Key[] = [
    // [wt, px,py,pz, rx,ry,rz]   (world clock)
    [0, 0.42, TABLE_Y + 0.05, 0.12, 0, 0, 0],
    [0.35, 0.36, 0.98, 0.22, -0.4, 0.2, 0.7],
    [0.8, 0.45, 0.9, 0.17, -0.9, 0.3, 1.0],
    [1.0, 0.46, 0.89, 0.17, -0.95, 0.3, 1.05],
    [1.6, 0.4, 0.95, 0.2, -0.5, 0.2, 0.7],
    [2.0, 0.46, TABLE_Y + 0.05, 0.2, 0, 0, 0],
    [4, 0.46, TABLE_Y + 0.05, 0.2, 0, 0, 0],
  ];

  private cartonAt(wt: number) {
    const k = this.cartonKeys;
    let i = 0;
    while (i < k.length - 2 && wt > k[i + 1][0]) i++;
    const a = k[i],
      b = k[i + 1];
    const u = smooth((wt - a[0]) / (b[0] - a[0]));
    const o = [];
    for (let j = 1; j < 7; j++) o.push(lerp(a[j], b[j], clamp(u)));
    return o;
  }

  private poseCarton(wt: number) {
    const o = this.cartonAt(wt);
    this.carton.position.set(o[0], o[1], o[2]);
    this.carton.rotation.set(o[3], o[4], o[5], "YXZ");
    this.carton.updateMatrixWorld(true);
  }

  private spoutWorld(out: THREE.Vector3) {
    return this.carton.localToWorld(out.set(0, 0.095, 0.024));
  }

  /** stroke progress of the moustache (driven by the same lt in shot 05 and the later replay) */
  static stroke(lt: number) {
    return smooth(seg(lt, 6.1, 7.6));
  }

  update(g: number, cam: THREE.Camera) {
    const lt = lunchClock(g);
    if (lt === null) return false;
    this.lt = lt;
    const wt = worldTime(lt, [LUNCH_FREEZE]);
    this.wt = wt;
    const L = this.leo,
      B = this.bunty;

    // --- Bunty (world clock) ---
    B.sample(wt, lt);
    // carton is an animated prop on the world clock; both hands follow it
    this.poseCarton(wt);
    const grip = this.carton.localToWorld(V(0.0, -0.02, 0.0));
    const holdW = 1 - smooth(seg(wt, 1.6, 2.0));
    const hold = wt < 1.6 ? 1 : holdW;
    const ar = B.pose.arms[1];
    ar.w = Math.max(hold, 0.0001);
    ar.tgt.copy(grip).add(V(0.035, -0.01, 0.01));
    ar.roll = 0;
    if (wt >= 2.0) {
      ar.w = 1;
      ar.tgt.set(0.5, TABLE_Y + 0.06, 0.25);
    }
    B.pose.arms[0].roll = 0;
    // moustache (real clock so that the replay is bit-identical)
    B.pose.face.mustache = lt > 8.1 && wt > 0 ? 1 : LunchScene.stroke(lt);
    if (lt >= 6.1 && lt < 8.1) B.pose.face.mustache = LunchScene.stroke(lt);
    B.apply(cam);
    B.char.head.updateWorldMatrix(true, false);
    if (!this.dropOrigin) {
      this.poseCarton(0.75);
      this.dropOrigin = this.spoutWorld(new THREE.Vector3());
      this.poseCarton(wt);
    }

    // --- marker path (real clock) ---
    const stroke = LunchScene.stroke(lt);
    const faceTip = (p: number) => {
      const pt = Character.mustachePoint(p);
      return B.char.facePoint(pt[0], pt[1]);
    };
    const tipHover = V(0.02, 0.86, -0.02);
    const tipLift = V(-0.1, 0.78, -0.03);
    const f0 = faceTip(0).clone();
    const f1 = faceTip(stroke);
    const fEnd = faceTip(1).clone();
    const tip = this.tip;
    const lerpV = (a: THREE.Vector3, b: THREE.Vector3, u: number) => tip.copy(a).lerp(b, smooth(u));
    let held = 0;
    if (lt < 3.2) {
      tip.copy(this.tipRest);
    } else if (lt < 3.9) {
      lerpV(this.tipRest, tipLift, seg(lt, 3.2, 3.9));
      held = smooth(seg(lt, 3.2, 3.8));
    } else if (lt < 5.0) {
      lerpV(tipLift, tipHover, seg(lt, 3.9, 5.0));
      held = 1;
    } else if (lt < 6.05) {
      lerpV(tipHover, f0, seg(lt, 5.0, 6.05));
      held = 1;
    } else if (lt < 7.6) {
      tip.copy(f1);
      held = 1;
    } else if (lt < 8.4) {
      lerpV(fEnd, tipHover, seg(lt, 7.6, 8.4));
      held = 1;
    } else if (lt < 9.0) {
      lerpV(tipHover, this.tipRest, seg(lt, 8.4, 9.0));
      held = 1 - smooth(seg(lt, 8.7, 9.0));
    } else tip.copy(this.tipRest);
    // tiny hand tremor/pressure on the face
    if (lt > 6.1 && lt < 7.6) tip.addScaledVector(V(0, 1, 0), Math.sin(lt * 30) * 0.0012);
    const axis = new THREE.Vector3().copy(this.axisRest).lerp(this.markerAxis, held).normalize();
    this.marker.position.copy(tip).addScaledVector(axis, 0.065);
    this.marker.quaternion.setFromUnitVectors(V(0, 1, 0), axis);
    // --- Leo (real clock) ---
    L.sample(lt, lt);
    const wl = held > 0.01 ? Math.max(held, 0.0001) : 0;
    const al = L.pose.arms[0];
    if (lt >= 3.0 && lt < 9.3) {
      al.w = lt < 3.2 ? lerp(al.w, 1, 1) : 1;
      al.tgt.copy(tip).addScaledVector(axis, 0.075).add(V(0, 0, 0));
      al.roll = 0.0;
      if (lt >= 8.9 && lt < 9.3) al.w = 1 - smooth(seg(lt, 8.9, 9.3)) * 1;
    }
    void wl;
    // restore press
    L.char.watchPulse = seg(lt, 0.8, 1.5) > 0 && seg(lt, 0.8, 1.5) < 1 ? seg(lt, 0.8, 1.5) : seg(lt, 8.02, 8.8) > 0 && seg(lt, 8.02, 8.8) < 1 ? seg(lt, 8.02, 8.8) : 0;
    // catch the spare carton (right hand) at the end
    const sp = this.spare;
    const slide = smooth(seg(wt, 3.1, 3.7));
    if (wt > 3.1) {
      sp.position.set(lerp(0.5, -0.12, slide), TABLE_Y + 0.05, lerp(0.12, -0.06, slide));
    } else sp.position.set(0.5, TABLE_Y + 0.05, 0.12);
    if (lt > 10.7) {
      const u = smooth(seg(lt, 10.7, 11));
      sp.position.lerp(V(-0.0, 0.76, -0.2), u * 0.0 + 0);
    }
    L.apply(cam);
    // Bunty's slide: hand pushes carton
    // --- drop (world clock) ---
    const d = this.dropOrigin!;
    const dp = this.dropPos;
    const sw = this.spoutWorld(new THREE.Vector3());
    const tFall = 0.75;
    if (wt < tFall) {
      const gr = smooth(seg(wt, 0.15, 0.75));
      dp.copy(sw);
      this.drop.visible = gr > 0.02;
      this.drop.scale.setScalar(0.3 + gr * 0.8);
      dp.y -= gr * 0.02;
      this.drop.scale.y = 0.3 + gr * 1.1;
    } else {
      const f = wt - tFall;
      const y = d.y - 0.5 * GRAV * f * f - 0.02;
      dp.set(d.x, y, d.z);
      this.drop.visible = y > TABLE_Y + 0.004;
      this.drop.scale.set(1.1, 1.5 + Math.min(f * 1.2, 0.5), 1.1);
    }
    this.drop.position.copy(dp).add(V(0, -0.017, 0));
    // impact
    const tImpact = tFall + Math.sqrt((2 * (d.y - 0.02 - TABLE_Y - 0.005)) / GRAV);
    const since = wt - tImpact;
    this.puddle.visible = since > 0;
    this.puddle.position.set(d.x, TABLE_Y + 0.003, d.z);
    this.puddle.scale.setScalar(Math.min(1, since * 6) * 0.9 + 0.01);
    this.splash.forEach((s, i) => {
      const vis = since > 0 && since < 0.45;
      s.visible = vis;
      if (vis) {
        const a = (i / this.splash.length) * Math.PI * 2;
        const sp2 = 0.12 + (i % 3) * 0.05;
        s.position.set(d.x + Math.cos(a) * sp2 * since, TABLE_Y + 0.01 + 1.3 * since - 3.6 * since * since * 1.1, d.z + Math.sin(a) * sp2 * since);
        s.scale.setScalar(Math.max(0.2, 1 - since * 2));
      }
    });
    return true;
  }
}
