import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Actor, ak, fk, type ActorSpec } from "../engine/actor";
import { clamp, lerp, rand, seg, smooth, worldTime, type Key } from "../engine/math";
import * as T from "./textures";
import { box, cyl, makeBunty, makeLeo, makeStudent, plane, stdMat } from "./util";
import type { StageScene } from "./types";

export const SCHOOL_FREEZES: [number, number][] = [
  [34.0, 63.2],
  [67.2, 1e6],
];
export function schoolActive(g: number) {
  return (g >= 21 && g < 51) || g >= 57;
}
const lead = (k: Key[], dt: number): Key[] => k.map((x) => [x[0] - dt, ...x.slice(1)]);

const SEAT_X = [1.55, 2.45, 3.35, 4.25, 5.15];
const ROW_Z = (r: number) => -4.6 + r;

export class SchoolScene implements StageScene {
  id = "school";
  group = new THREE.Group();
  fog: THREE.FogExp2 | null = null;
  background = new THREE.Color(0xcfd8e0);
  exposure = 1.0;
  actors: Actor[] = [];
  leo: Actor;
  bunty: Actor;
  stuA!: Actor;
  stuB!: Actor;
  stuC!: Actor;
  stuD!: Actor;
  stuE!: Actor;
  students: Actor[] = [];
  t = 0;
  wt = 0;
  doors: THREE.Group[] = [];
  lockerDoor: THREE.Group;
  program: THREE.Mesh;
  hallCarton: THREE.Group;
  sun: THREE.DirectionalLight;

  constructor() {
    const G = this.group;
    this.sun = new THREE.DirectionalLight(0xfff0d2, 3.6);
    this.sun.position.set(-22, 25, 32);
    this.sun.target.position.set(0, 0, 5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    const sc = this.sun.shadow.camera;
    sc.left = -24;
    sc.right = 24;
    sc.top = 24;
    sc.bottom = -24;
    sc.near = 5;
    sc.far = 90;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.radius = 3;
    G.add(this.sun, this.sun.target);
    G.add(new THREE.HemisphereLight(0xe3ecff, 0xa08c74, 1.25));

    // =============== ASSEMBLY HALL ===============
    const hallFloor = stdMat(0xffffff, 0.38, 0, { map: T.woodPlanks([8, 8], "#c89a5e", 10, 13) });
    plane(G, 16, 21, hallFloor, 0, 0, 0, -Math.PI / 2);
    const wallC = stdMat(0xffffff, 0.92, 0, { map: T.plaster("#e9e2d1", [4, 1]) });
    const panel = stdMat(0xffffff, 0.6, 0, { map: T.woodPlanks([4, 1], "#9a6a3c", 12, 3) });
    // side walls with high windows
    const frame = stdMat(0xf3f1ea, 0.5);
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xd7ebf7, roughness: 0.02, transparent: true, opacity: 0.1, clearcoat: 1, depthWrite: false });
    const outsideM = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, toneMapped: false });
    const winZ = [-8, -4.8, -1.6, 1.6, 4.8, 8];
    for (const s of [-1, 1]) {
      const x = s * 8.1;
      box(G, 0.3, 4.2, 21, wallC, x, 2.1, 0);
      box(G, 0.3, 1.1, 21, wallC, x, 6.95, 0);
      box(G, 0.12, 1.3, 21, panel, x - s * 0.1, 0.65, 0);
      const piers = [-10.5, ...winZ.flatMap((z) => [z - 0.9, z + 0.9]), 10.5];
      for (let i = 0; i < piers.length; i += 2) box(G, 0.3, 2.3, piers[i + 1] - piers[i], wallC, x, 5.35, (piers[i] + piers[i + 1]) / 2);
      for (const z of winZ) {
        box(G, 0.2, 0.08, 1.8, frame, x, 4.2, z);
        box(G, 0.2, 0.08, 1.8, frame, x, 6.5, z);
        box(G, 0.18, 2.3, 0.05, frame, x, 5.35, z);
        box(G, 0.16, 0.05, 1.8, frame, x, 5.35, z);
        plane(G, 1.8, 2.3, glass, x, 5.35, z, 0, Math.PI / 2);
      }
      plane(G, 30, 12, outsideM, s * 14, 5, 0, 0, -s * Math.PI / 2);
    }
    // front wall (stage) & ceiling
    plane(G, 16.2, 7.5, wallC, 0, 3.75, -10.5);
    plane(G, 16.2, 21.2, stdMat(0xf1ede2, 0.95), 0, 7.5, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) box(G, 16.2, 0.35, 0.3, stdMat(0xd8d1c0, 0.8), 0, 7.3, -8 + i * 3.4);
    for (const x of [-4, 4]) for (let i = 0; i < 4; i++) box(G, 1.8, 0.05, 0.5, stdMat(0xffffff, 0.4, 0, { emissive: 0xfff6e0, emissiveIntensity: 1.0 }), x, 7.1, -6 + i * 4.5, { cast: false });
    // back wall with door opening (z 10.5..11.0)
    const bz = 10.75;
    box(G, 6.7, 7.5, 0.5, wallC, -4.65, 3.75, bz);
    box(G, 6.7, 7.5, 0.5, wallC, 4.65, 3.75, bz);
    box(G, 2.7, 4.9, 0.5, wallC, 0, 5.05, bz);
    box(G, 0.14, 2.7, 0.6, frame, -1.35, 1.35, bz);
    box(G, 0.14, 2.7, 0.6, frame, 1.35, 1.35, bz);
    box(G, 2.84, 0.14, 0.6, frame, 0, 2.7, bz);
    box(G, 6.7, 1.3, 0.12, panel, -4.65, 0.65, 10.43);
    box(G, 6.7, 1.3, 0.12, panel, 4.65, 0.65, 10.43);
    // door leaves (hinged at the hall side)
    const doorM = stdMat(0x7a5535, 0.55);
    const doorGlass = new THREE.MeshPhysicalMaterial({ color: 0x9fb5c4, roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 });
    for (const s of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.position.set(s * 1.3, 0, 10.55);
      box(leaf, 1.28, 2.6, 0.07, doorM, -s * 0.65, 1.3, 0);
      box(leaf, 0.5, 0.9, 0.08, doorGlass, -s * 0.65, 1.85, 0);
      box(leaf, 0.04, 0.3, 0.1, stdMat(0xc9ced2, 0.25, 1), -s * 1.15, 1.05, 0.06);
      G.add(leaf);
      this.doors.push(leaf);
    }
    // EXIT sign, clock, banner
    box(G, 0.7, 0.22, 0.08, stdMat(0x1f9d4f, 0.4, 0, { emissive: 0x18c35a, emissiveIntensity: 0.9 }), 0, 3.2, 10.42);
    // stage
    box(G, 16, 1.1, 3.5, stdMat(0xffffff, 0.5, 0, { map: T.woodPlanks([6, 1], "#8b5a2f", 14, 4) }), 0, 0.55, -8.75);
    box(G, 4, 0.5, 0.8, stdMat(0xa06a3a, 0.6), 0, 0.25, -6.6);
    box(G, 4, 0.3, 0.5, stdMat(0xa06a3a, 0.6), 0, 0.15, -6.3);
    const curt = stdMat(0x8e1f2a, 0.9);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(G, 0.55, 6, 0.25, curt, s * (7.3 - i * 0.45), 3.6, -10.2 + (i % 2) * 0.12);
    box(G, 16, 0.8, 0.3, curt, 0, 6.6, -10.1);
    plane(G, 9, 1.6, stdMat(0xffffff, 0.6, 0, { map: T.signTex("WELCOME • ASSEMBLY", "#1d3557", "#f1faee", 1024, 192, "bold 92px Georgia, serif") }), 0, 5.2, -10.3);
    box(G, 0.9, 1.1, 0.5, stdMat(0x6a4426, 0.6), 2.5, 1.65, -8.4); // lectern
    plane(G, 5, 2.8, stdMat(0xf4f4f0, 0.5), 0, 3.2, -10.35).position.z = -10.36;
    // seats (instanced)
    const parts: THREE.BufferGeometry[] = [];
    const bx = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
      g.translate(x, y, z);
      parts.push(g);
    };
    bx(0.46, 0.05, 0.44, 0, 0.45, 0);
    bx(0.46, 0.4, 0.05, 0, 0.72, 0.22);
    const seatGeo = mergeGeometries(parts)!;
    const legParts: THREE.BufferGeometry[] = [];
    for (const lx of [-0.2, 0.2]) for (const lz of [-0.18, 0.18]) {
      const g = new THREE.BoxGeometry(0.035, 0.43, 0.035).toNonIndexed();
      g.translate(lx, 0.215, lz);
      legParts.push(g);
    }
    const legGeo = mergeGeometries(legParts)!;
    const seatM = stdMat(0x7e2f3b, 0.7);
    const nSeats = 12 * SEAT_X.length * 2;
    const seats = new THREE.InstancedMesh(seatGeo, seatM, nSeats);
    const legs = new THREE.InstancedMesh(legGeo, stdMat(0x2a2e33, 0.4, 0.8), nSeats);
    const mm = new THREE.Matrix4();
    let si = 0;
    for (let r = 0; r < 12; r++)
      for (const s of [-1, 1])
        for (const x of SEAT_X) {
          mm.makeTranslation(s * x, 0, ROW_Z(r));
          seats.setMatrixAt(si, mm);
          legs.setMatrixAt(si, mm);
          si++;
        }
    for (const o of [seats, legs]) {
      o.castShadow = true;
      o.receiveShadow = true;
      G.add(o);
    }

    // =============== CORRIDOR ===============
    const cz0 = 11.0,
      cz1 = 15.0;
    const tiles = stdMat(0xffffff, 0.35, 0.0, { map: T.floorTiles([14, 6.5], "#dcd5c3", "#b8b19c") });
    plane(G, 28, 4, tiles, 0, 0, 13, -Math.PI / 2);
    const cWall = stdMat(0xffffff, 0.9, 0, { map: T.plaster("#d9e4df", [8, 1]) });
    const lowWall = stdMat(0x3f7f6d, 0.5);
    plane(G, 12.65, 3.6, cWall, -7.675, 1.8, cz0, 0, 0);
    plane(G, 12.65, 3.6, cWall, 7.675, 1.8, cz0, 0, 0);
    plane(G, 2.7, 0.9, cWall, 0, 3.15, cz0, 0, 0);
    box(G, 12.65, 1.1, 0.06, lowWall, -7.675, 0.55, cz0 + 0.03);
    box(G, 12.65, 1.1, 0.06, lowWall, 7.675, 0.55, cz0 + 0.03);
    
    plane(G, 4, 3.6, cWall, -14, 1.8, 13, 0, Math.PI / 2);
    plane(G, 4, 3.6, cWall, 14, 1.8, 13, 0, -Math.PI / 2);
    plane(G, 28, 4, stdMat(0xf1eee6, 0.95), 0, 3.6, 13, Math.PI / 2);
    for (let i = 0; i < 7; i++) box(G, 1.4, 0.04, 0.4, stdMat(0xffffff, 0.4, 0, { emissive: 0xfff8e8, emissiveIntensity: 1.1 }), -12 + i * 4, 3.57, 13, { cast: false });
    // lockers recessed in niches
    const niche = (x0: number, x1: number, seed: number, col: string) => {
      const w = x1 - x0;
      const cols = Math.round(w / 0.5);
      const tex = T.lockerBank(cols, seed, col);
      const m = stdMat(0xffffff, 0.35, 0.35, { map: tex });
      const lp = plane(G, w, 2.1, m, (x0 + x1) / 2, 1.1, cz1 - 0.5, 0, Math.PI);
      lp.castShadow = false;
      box(G, w + 0.3, 0.2, 0.62, cWall, (x0 + x1) / 2, 2.3, cz1 - 0.3);
      box(G, 0.15, 2.3, 0.6, cWall, x0 - 0.07, 1.15, cz1 - 0.3);
      box(G, 0.15, 2.3, 0.6, cWall, x1 + 0.07, 1.15, cz1 - 0.3);
      box(G, w, 0.12, 0.5, stdMat(0x1a1f24, 0.6), (x0 + x1) / 2, 0.06, cz1 - 0.26);
      box(G, w, 0.06, 0.55, stdMat(0x2b3138, 0.4, 0.6), (x0 + x1) / 2, 2.14, cz1 - 0.28);
    };
    niche(-13.2, -5.2, 1, "#2f6f93");
    niche(-4.2, 3.0, 2, "#3f8a62");
    niche(4.2, 13.2, 3, "#b2522f");
    // Leo's open locker door (real 3D, hinged)
    this.lockerDoor = new THREE.Group();
    this.lockerDoor.position.set(-1.9, 0, cz1 - 0.5);
    box(this.lockerDoor, 0.46, 2.0, 0.03, stdMat(0x3f8a62, 0.35, 0.4), 0.23, 1.1, 0);
    for (let i = 0; i < 5; i++) box(this.lockerDoor, 0.28, 0.012, 0.035, stdMat(0x0b0f10, 0.6), 0.23, 1.8 - i * 0.04, 0.0);
    box(this.lockerDoor, 0.03, 0.2, 0.05, stdMat(0xcfd3d6, 0.2, 1), 0.42, 1.1, -0.03);
    G.add(this.lockerDoor);
    box(G, 0.5, 2.0, 0.4, stdMat(0x1a1f24, 0.8), -1.65, 1.1, cz1 - 0.28); // dark empty locker
    box(G, 0.4, 0.05, 0.36, stdMat(0x777d83, 0.4, 0.5), -1.65, 1.2, cz1 - 0.3);
    for (const [i, c] of [0x2f6c9c, 0xc4362b].entries()) box(G, 0.3, 0.04 + i * 0.03, 0.26, stdMat(c, 0.7), -1.65, 1.26 + i * 0.05, cz1 - 0.3);
    // north wall with real clerestory openings (sun enters here)
    {
      const wz = cz1 + 0.15;
      box(G, 28, 2.6, 0.3, cWall, 0, 1.3, wz);
      box(G, 28, 0.1, 0.3, cWall, 0, 3.55, wz);
      const xs = Array.from({ length: 8 }, (_, i) => -12.6 + i * 3.6);
      const edges = [-14, ...xs.flatMap((x) => [x - 1.1, x + 1.1]), 14];
      for (let i = 0; i < edges.length; i += 2) box(G, edges[i + 1] - edges[i], 0.9, 0.3, cWall, (edges[i] + edges[i + 1]) / 2, 3.05, wz);
      for (const x of xs) {
        box(G, 2.3, 0.06, 0.34, frame, x, 2.62, wz);
        box(G, 2.3, 0.06, 0.34, frame, x, 3.5, wz);
        box(G, 0.05, 0.9, 0.3, frame, x, 3.05, wz);
        plane(G, 2.2, 0.9, glass, x, 3.05, cz1 + 0.01);
      }
      plane(G, 34, 8, new THREE.MeshBasicMaterial({ color: 0xdff0ff, toneMapped: false }), 0, 3.5, cz1 + 3.5);
    }
    // south-wall dressing: noticeboards, doors, fountain, bench, plant, bin
    for (const [x, sd] of [[-10, 5], [-7.2, 6], [6.2, 8], [9.0, 9]] as [number, number][]) {
      const cb = plane(G, 1.9, 1.4, stdMat(0xffffff, 0.9, 0, { map: T.corkboard(sd) }), x, 1.7, cz0 + 0.03, 0, 0);
      cb.castShadow = false;
      box(G, 2.0, 0.07, 0.05, stdMat(0x6a4a2a, 0.6), x, 2.42, cz0 + 0.05);
      box(G, 2.0, 0.07, 0.05, stdMat(0x6a4a2a, 0.6), x, 0.98, cz0 + 0.05);
    }
    box(G, 1.1, 2.3, 0.08, doorM, -12, 1.15, cz0 + 0.05);
    box(G, 1.1, 2.3, 0.08, doorM, 12, 1.15, cz0 + 0.05);
    box(G, 0.45, 0.8, 0.3, stdMat(0xc9ced2, 0.3, 0.9), 3.9, 0.9, cz0 + 0.18);
    box(G, 0.46, 0.06, 0.34, stdMat(0xe8ecee, 0.3, 0.8), 3.9, 1.34, cz0 + 0.2);
    cyl(G, 0.02, 0.02, 0.16, stdMat(0xc9ced2, 0.2, 1), 3.9, 1.44, cz0 + 0.1);
    const bench = (x: number) => {
      box(G, 1.6, 0.06, 0.38, stdMat(0x8a5a34, 0.6), x, 0.46, cz0 + 0.3);
      for (const s of [-0.7, 0.7]) box(G, 0.06, 0.44, 0.34, stdMat(0x2a2e33, 0.5, 0.7), x + s, 0.22, cz0 + 0.3);
    };
    bench(-8.6);
    bench(-5.5);
    cyl(G, 0.24, 0.2, 0.7, stdMat(0x35403b, 0.6, 0.3), -3.1, 0.35, cz0 + 0.4);
    cyl(G, 0.2, 0.15, 0.3, stdMat(0xa4523a, 0.8), 1.6, 0.15, cz0 + 0.4);
    for (let i = 0; i < 8; i++) {
      const lf = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), stdMat(0x3f8b3f, 0.8));
      lf.position.set(1.6 + Math.cos(i * 2) * 0.12, 0.55 + (i % 3) * 0.15, cz0 + 0.4 + Math.sin(i * 2) * 0.12);
      lf.castShadow = true;
      G.add(lf);
    }
    // end window (+x)
    plane(G, 2.6, 2.0, new THREE.MeshBasicMaterial({ color: 0xe6f3ff, toneMapped: false }), 13.97, 1.9, 13, 0, -Math.PI / 2);
    box(G, 0.12, 2.1, 2.7, frame, 13.93, 1.9, 13);

    // =============== props: program + hallway carton ===============
    this.program = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.004, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, map: T.signTex("ASSEMBLY PROGRAM", "#f6f1e0", "#233a5e", 128, 160, "bold 15px Georgia") }),
    );
    this.program.castShadow = true;
    G.add(this.program);
    this.hallCarton = new THREE.Group();
    {
      const tex = T.cartonTex("#f0932b", "ORANGE");
      const m = stdMat(0xffffff, 0.55, 0, { map: tex });
      const plain = stdMat(0xf0932b, 0.55);
      box(this.hallCarton, 0.07, 0.11, 0.045, [plain, plain, plain, plain, m, m], 0, 0, 0, { r: 0.003 });
      box(this.hallCarton, 0.07, 0.03, 0.03, plain, 0, 0.07, 0);
      box(this.hallCarton, 0.07, 0.012, 0.05, stdMat(0xf2f2f0, 0.6), 0, 0.09, 0);
    }
    G.add(this.hallCarton);

    // =============== ACTORS ===============
    const flat = () => 0;
    void flat;
    // ----- LEO -----
    const lk: Key[] = [
      [21, -2.5, 1.2, 14.5],
      [22.6, -4.4, 1.3, 13.4],
      [23.3, -3.6, 1.15, 13.9],
      [24.2, -3.6, 1.15, 13.8],
      [24.6, -3.0, 1.4, 11.8],
      [25.4, -3.6, 1.1, 13.6],
      [26.0, -3.2, 1.45, 12.4],
      [27.4, -1.4, 1.4, 11.2],
      [28.9, 0.0, 1.5, 11.0],
      [29.5, 0.2, 1.5, 7.0],
      [30.5, 0.0, 1.5, 3.5],
      [33.0, 0.0, 1.5, 3.0],
      [33.4, 0.0, 1.0, 5.9],
      [35.6, 0.0, 1.5, 3.0],
      [36.0, 1.45, 1.5, 3.82],
      [38.9, 1.45, 1.5, 3.82],
      [39.7, -1.5, 1.4, 4.2],
      [40.0, -1.55, 1.3, 4.45],
      [41.5, -1.55, 1.3, 4.45],
      [41.8, 0.2, 1.5, 7.2],
      [44.0, 1.6, 1.45, 7.4],
      [47.0, 1.6, 1.45, 7.4],
      [48.6, 1.6, 1.4, 7.4],
      [49.2, 1.55, 0.95, 7.3],
      [50.6, 1.6, 1.0, 7.4],
      [51.5, 1.6, 1.45, 7.4],
      [57.0, 1.6, 1.45, 7.4],
      [62.6, 1.6, 1.45, 7.4],
      [63.4, 1.6, 1.45, 7.4],
      [66.4, 1.6, 1.45, 7.4],
      [67.0, 0.15, 1.35, 5.75],
      [68.0, -0.2, 1.4, 6.6],
      [69.0, 0.15, 1.3, 5.9],
      [70.0, 1.6, 1.5, 7.4],
      [71.5, 1.6, 1.5, 7.4],
      [75, 1.6, 1.5, 7.4],
    ];
    const lookLeo = lk;
    const leoSpec: ActorSpec = {
      start: [-1.6, 14.0],
      rel: true,
      yaw: [
        [21, 0],
        [22.7, 0],
        [23.3, -2.2],
        [26.7, -2.2],
        [27.3, 2.17],
        [28.5, 2.17],
        [28.9, 2.57],
        [29.4, 2.57],
        [29.8, 2.96],
        [35.4, 2.96],
        [35.9, Math.PI / 2],
        [39.0, Math.PI / 2],
        [39.4, -Math.PI / 2],
        [40.0, -Math.PI / 2],
        [40.4, 0],
        [41.3, 0],
        [41.6, Math.PI / 2],
        [42.15, Math.PI / 2],
        [42.5, 0.3],
        [44.0, 0.3],
        [44.6, 0.72],
      ],
      walks: [
        { t0: 27.3, t1: 28.7, to: [-1.0, 12.3], stride: 1.25 },
        { t0: 29.7, t1: 35.6, to: [0.55, 3.82], stride: 1.3 },
        { t0: 39.0, t1: 40.1, to: [-1.55, 3.82], stride: 1.25 },
        { t0: 41.5, t1: 42.2, to: [-0.45, 3.82], stride: 1.2 },
        { t0: 42.2, t1: 44.0, to: [0.15, 5.75], stride: 1.25 },
        { t0: 57.3, t1: 58.4, to: [0.15, 5.0], back: true, stride: 0.95 },
        { t0: 70.4, t1: 71.3, to: [0.15, 5.55], stride: 0.9 },
      ],
      lean: [
        [21, 0.06, 0, 0],
        [23, 0.08, 0.1, 0],
        [25, 0.12, 0, 0],
        [35.8, 0.0, 0, 0],
        [36.4, 0.28, 0, 0],
        [38.7, 0.3, 0, 0],
        [39.0, 0.0, 0, 0],
        [40.4, 0.22, 0, 0],
        [41.4, 0.22, 0, 0],
        [41.8, 0, 0, 0],
        [44, 0.02, 0, 0],
        [47.6, 0.0, 0, 0],
        [49.0, -0.1, 0, 0],
        [57, 0.0, 0, 0],
        [60, -0.05, 0, 0],
        [66.5, -0.1, 0, 0],
        [70, 0.0, 0, 0],
        [75, 0.0, 0, 0],
      ],
      breath: [[21, 1.8]],
      look: lookLeo,
      eye: lead(lookLeo, 0.35),
      armL: [
        ak(21, 1, [0.25, 1.65, 0.3], 0, 0.1, 0.0, 0.2), // hand shaking on locker door (match cut from shot 08)
        ak(22.4, 1, [0.25, 1.65, 0.3], 0, 0.1, 0.0, 0.2),
        ak(22.9, 0, [0, 0, 0], 0.15, 0.2),
        ak(33.0, 0, [0, 0, 0], 0.0, 0.1),
        ak(33.15, 1, [0.17, 1.17, 0.36], 0, 0.1, 0, 0),
        ak(34.1, 1, [0.17, 1.17, 0.36], 0, 0.1, 0, 0),
        ak(34.6, 0, [0, 0, 0], 0.0, 0.12),
        ak(62.4, 0, [0, 0, 0], 0.0, 0.12),
        ak(62.9, 1, [0.17, 1.17, 0.36], 0, 0.1, 0, 0),
        ak(63.8, 1, [0.17, 1.17, 0.36], 0, 0.1, 0, 0),
        ak(64.4, 0, [0, 0, 0], 0.1, 0.14),
        ak(66.3, 0, [0, 0, 0], 0.1, 0.14),
        ak(66.9, 1, [0.12, 1.32, 0.3], 0, 0.1, 0, 0),
        ak(69.7, 1, [0.12, 1.32, 0.3], 0, 0.1, 0, 0),
        ak(70.3, 0, [0, 0, 0], 0.15, 0.12),
        ak(72.0, 0, [0, 0, 0], 0.15, 0.12),
        ak(72.7, 1, [0.14, 1.22, 0.32], 0, 0.1, 0, 0),
        ak(73.2, 1, [0.14, 1.22, 0.32], 0, 0.1, 0, 0),
        ak(74.2, 0, [0, 0, 0], 0.05, 0.12),
      ],
      armR: [
        ak(21, 0, [0, 0, 0], 0.0, 0.1),
        ak(22.8, 0, [0, 0, 0], 0.0, 0.1),
        ak(23.1, 1, [-0.12, 1.12, 0.42], 0, 0.1, 0, 0.3), // take the carton
        ak(23.7, 1, [-0.1, 1.05, 0.3], 0, 0.1, 0, 0.3),
        ak(27.4, 1, [-0.1, 1.05, 0.3], 0, 0.1, 0, 0.3),
        ak(28.0, 1, [-0.19, 0.8, 0.2], 0, 0.1, 0, 0.3),
        ak(28.4, 0, [0, 0, 0], 0.0, 0.1),
        ak(33.0, 0, [0, 0, 0], 0.0, 0.1),
        ak(33.2, 1, [0.13, 1.2, 0.34], 0, 0.1, 0, 0.0),
        ak(33.45, 1, [0.15, 1.19, 0.335], 0, 0.1, 0, 0.7),
        ak(33.8, 1, [0.1, 1.24, 0.4], 0, 0.1, 0, 0.0),
        ak(34.5, 0, [0, 0, 0], 0.0, 0.1),
        ak(62.8, 0, [0, 0, 0], 0.0, 0.1),
        ak(63.0, 1, [0.13, 1.2, 0.34], 0, 0.1, 0, 0.0),
        ak(63.15, 1, [0.15, 1.19, 0.335], 0, 0.1, 0, 0.7),
        ak(63.6, 1, [0.1, 1.24, 0.4], 0, 0.1, 0, 0.0),
        ak(64.2, 0, [0, 0, 0], 0.05, 0.1),
      ],
      face: [
        fk(21, -0.25, 0.1, 0.3, 0.6, 1),
        fk(23.0, -0.05, 0.0, 0.3, 0.45, 1),
        fk(24.2, -0.2, 0.0, 0.2, 0.55, 1),
        fk(25.0, -0.3, 0.2, 0.1, 0.5, 1),
        fk(27.0, 0.0, 0.0, 0.3, 0.3, 1),
        fk(30, -0.1, 0.0, 0.3, 0.4, 1),
        fk(33.5, 0.0, 0.0, 0.1, 0.1, 1),
        fk(35.5, -0.1, 0.0, 0.2, 0.4, 1),
        fk(36.5, 0.2, 0.0, 0.3, 0.2, 1),
        fk(41, 0.05, 0.0, 0.2, 0.3, 1),
        fk(44, -0.15, 0.0, 0.3, 0.5, 1),
        fk(47.5, -0.1, 0.0, 0.2, 0.6, 1),
        fk(49.0, -0.1, 0.0, 0.5, 0.7, 1),
        fk(50.5, -0.3, 0.0, 0.5, 0.5, 1),
        fk(57.4, -0.5, 0.0, 0.3, 0.8, 1),
        fk(61, -0.3, 0.0, 0.5, 0.5, 1),
        fk(64, -0.3, 0.0, 0.2, 0.5, 1),
        fk(67.5, -0.4, 0.15, 0.7, 0.7, 1),
        fk(70, -0.2, 0.0, 0.4, 0.7, 1),
        fk(73.5, -0.4, 0.05, 0.4, 0.8, 1),
      ],
    };
    // ----- BUNTY -----
    const bk: Key[] = [
      [21, -5, 1.4, 13.5],
      [22.4, -1.6, 1.55, 14.0],
      [24.4, -1.6, 1.55, 14.0],
      [26.0, -1.6, 1.5, 14.0],
      [27.2, 0.0, 1.5, 10.8],
      [28.9, 0.0, 1.5, 10.5],
      [29.3, -1.0, 1.45, 12.3],
      [29.9, 0.0, 1.5, 9.0],
      [31.5, 0.0, 1.5, 4.0],
      [32.8, -0.2, 1.5, 3.9],
      [33.8, 0.2, 1.5, 3.5],
      [46.0, 0.2, 1.5, 3.5],
      [46.9, 0.2, 1.5, 3.5],
      [47.5, 0.7, 1.55, 5.7],
      [49.0, 0.7, 1.55, 5.7],
      [51.5, 0.15, 1.6, 5.75],
      [66.0, 0.15, 1.6, 5.75],
      [75, 0.15, 1.6, 5.75],
    ];
    const bEye: Key[] = [
      [21, -5, 1.4, 13.5],
      [22.4, -1.6, 1.55, 14.0],
      [24.4, -1.6, 1.55, 14.0],
      [26.0, -1.6, 1.5, 14.0],
      [27.2, 0.0, 1.5, 10.8],
      [28.9, 0.0, 1.5, 10.5],
      [29.0, -1.0, 1.45, 12.3],
      [29.9, 0.0, 1.5, 9.0],
      [31.5, 0.0, 1.5, 4.0],
      [32.8, -0.2, 1.5, 3.9],
      [33.8, -0.2, 1.45, 4.3],
      [45.0, -0.2, 1.45, 4.3],
      [46.0, 0.1, 1.45, 5.7],
      [47.0, 0.4, 1.5, 5.75],
      [49.0, 0.5, 1.5, 5.75],
      [51.5, 0.15, 1.6, 5.75],
      [60.0, 0.15, 1.6, 5.75],
      [61.5, 0.15, 1.1, 5.0],
      [62.2, 0.15, 1.6, 5.75],
      [75, 0.15, 1.6, 5.75],
    ];
    const buntySpec: ActorSpec = {
      start: [-6.0, 13.3],
      rel: true,
      yaw: [
        [21, Math.PI / 2],
        [22.5, Math.PI / 2],
        [22.9, 0.85],
        [26.8, 0.85],
        [27.1, 2.08],
        [28.5, 2.08],
        [28.8, 3.48],
        [29.3, 3.48],
        [29.8, 2.86],
        [32.2, 2.86],
        [32.8, Math.PI],
        [57.0, Math.PI],
        [57.3, 3.4],
        [58.3, 3.4],
        [58.8, Math.PI],
        [70.8, Math.PI],
        [71.3, 3.3],
      ],
      walks: [
        { t0: 21.0, t1: 22.9, to: [-2.55, 13.35], stride: 1.3 },
        { t0: 26.9, t1: 28.6, to: [0.35, 11.75], stride: 1.4 },
        { t0: 29.6, t1: 32.7, to: [1.6, 7.4], stride: 1.3 },
        { t0: 57.3, t1: 58.3, to: [1.45, 6.95], stride: 0.9 },
        { t0: 70.9, t1: 71.6, to: [1.7, 7.9], back: true, stride: 0.8 },
      ],
      lean: [
        [21, 0.05, 0, 0],
        [23, 0.1, -0.15, 0],
        [28.5, 0.15, 0, 0],
        [29.0, 0.0, 0, 0],
        [47.0, 0.0, 0, 0],
        [47.6, -0.05, 0, 0],
        [57, 0.0, 0, 0],
        [70.8, -0.0, 0, 0],
        [71.5, -0.18, 0, 0],
        [72.6, -0.12, 0, 0],
      ],
      breath: [
        [21, 1.5],
        [33.6, 1.5],
        [34.0, 0.0],
        [47.0, 0.0],
        [48.0, 1.0],
        [75, 1.2],
      ],
      look: bk,
      eye: bEye,
      armL: [
        ak(21, 0, [0, 0, 0], 0.15, 0.1),
        ak(59.9, 0, [0, 0, 0], 0.0, 0.1),
        ak(60.5, 1, [0.12, 1.15, 0.36], 0, 0.1, 0.35, 0, 0), // raise left wrist
        ak(61.0, 1, [0.12, 1.15, 0.36], 0, 0.1, 0.35, 0, 1), // sleeve pulled back
        ak(63.0, 1, [0.12, 1.15, 0.36], 0, 0.1, 0.35, 0, 1),
        ak(63.8, 0, [0, 0, 0], 0.1, 0.1, 0, 0, 1),
        ak(66.3, 0, [0, 0, 0], 0.1, 0.1, 0, 0, 1),
        ak(66.7, 1, [0.12, 1.18, 0.38], 0, 0.1, 0.35, 0, 1),
        ak(69.0, 1, [0.12, 1.18, 0.38], 0, 0.1, 0.35, 0, 1),
        ak(70.4, 0, [0, 0, 0], 0.2, 0.4, 0, 0, 1),
        ak(75, 0, [0, 0, 0], 0.25, 0.4, 0, 0, 1),
      ],
      armR: [
        ak(21, 0, [0, 0, 0], -0.1, 0.1),
        ak(22.3, 0, [0, 0, 0], 0.2, 0.2),
        ak(22.55, 1, [-0.2, 1.1, 0.5], 0, 0.1, 0, 0.2), // offering the carton
        ak(23.5, 1, [-0.2, 1.1, 0.5], 0, 0.1, 0, 0.2),
        ak(24.3, 1, [-0.18, 0.98, 0.42], 0, 0.1, 0, 0.2), // hand lowers
        ak(26.0, 1, [-0.18, 0.98, 0.42], 0, 0.1, 0, 0.2),
        ak(26.6, 0, [0, 0, 0], 0.0, 0.1),
        ak(28.3, 0, [0, 0, 0], 0.0, 0.1),
        ak(28.55, 1, [-0.12, 1.2, 0.62], 0, 0.1, 0, 0), // pushes the door
        ak(29.1, 1, [-0.12, 1.2, 0.62], 0, 0.1, 0, 0),
        ak(29.6, 0, [0, 0, 0], 0.1, 0.1),
        ak(60.1, 0, [0, 0, 0], 0.0, 0.1),
        ak(60.4, 1, [0.1, 1.17, 0.38], 0, 0.1, 0, 0.5), // right hand pinches left cuff
        ak(60.9, 1, [0.09, 1.1, 0.26], 0, 0.1, 0, 0.5), // pulls it back
        ak(61.2, 0, [0, 0, 0], 0.0, 0.12),
        ak(66.8, 0, [0, 0, 0], 0.0, 0.12),
        ak(67.0, 1, [0.12, 1.19, 0.4], 0, 0.1, 0, 0.0), // finger reaches own watch
        ak(67.2, 1, [0.11, 1.17, 0.375], 0, 0.1, 0, 0.8),
        ak(67.6, 1, [0.14, 1.22, 0.42], 0, 0.1, 0, 0.0),
        ak(68.3, 0, [0, 0, 0], 0.0, 0.1),
        ak(70.8, 0, [0, 0, 0], 0.2, 0.5),
        ak(75, 0, [0, 0, 0], 0.25, 0.5),
      ],
      face: [
        fk(21, 0.75, 0.2, 0.2, 0, 1),
        fk(22.4, 0.7, 0.45, 0.35, 0, 1),
        fk(23.5, 0.4, 0.0, 0.2, 0.25, 1),
        fk(25.5, 0.3, 0.0, 0.2, 0.3, 1),
        fk(26.8, 0.7, 0.3, 0.3, 0, 1),
        fk(29.5, 0.45, 0.0, 0.2, 0.0, 1),
        fk(33.5, 0.2, 0.0, 0.0, 0.0, 1),
        fk(45.0, 0.05, 0.0, 0.0, 0.1, 1),
        fk(46.5, 0.0, 0.2, 0.3, 0.35, 1),
        fk(47.3, -0.2, 0.0, 0.5, 0.75, 1),
        fk(49.0, -0.15, 0.0, 0.3, 0.6, 1),
        fk(52, 0.0, 0.0, 0.0, 0.5, 1),
        fk(56, -0.2, 0.0, 0.1, 0.4, 1),
        fk(60, -0.1, 0.0, 0.0, -0.2, 1),
        fk(61.2, 0.0, 0.0, -0.1, -0.5, 1),
        fk(64, -0.05, 0.0, 0.0, -0.4, 1),
        fk(67.4, -0.05, 0.0, 0.0, -0.1, 1),
        fk(69.5, 0.1, 0.0, 0.2, -0.2, 1),
        fk(71, -0.3, 0.2, 0.9, 0.8, 1),
        fk(73, -0.45, 0.05, 0.4, 0.9, 1, 0, 0),
        fk(75, -0.5, 0.0, 0.3, 0.95, 1),
      ],
    };
    this.leo = new Actor("leo", makeLeo(), leoSpec);
    this.bunty = new Actor("bunty", makeBunty(), buntySpec);
    this.actors.push(this.leo, this.bunty);
    G.add(this.leo.char.root, this.bunty.char.root);

    // ----- students (world clock) -----
    const stage = new THREE.Vector3(0, 1.4, -8);
    const seatedSpec = (x: number, z: number, seed: number, over: Partial<ActorSpec> = {}): ActorSpec => {
      const r = rand(seed);
      const looks: Key[] = [];
      let tt = 21;
      while (tt < 75) {
        const tgt = r() > 0.35 ? [stage.x + (r() - 0.5) * 3, 1.3, -8] : [x + (r() - 0.5) * 5, 1.1, z + (r() - 0.5) * 3];
        looks.push([tt, tgt[0], tgt[1], tgt[2]]);
        tt += 1.2 + r() * 3.5;
      }
      const hands = r();
      const arm = (s: number): Key[] =>
        hands > 0.5
          ? [ak(21, 1, [s * 0.14, 0.5, 0.16], 0, 0.1, 0, 0.2)]
          : [ak(21, 1, [s * 0.16, 0.54, 0.3], 0, 0.1, 0, 0.1)];
      return {
        start: [x, z],
        yaw: [[0, Math.PI]],
        sit: [[0, 1]],
        rel: true,
        look: looks,
        lean: [
          [21, 0, 0, 0],
          [30 + r() * 5, 0.05 + r() * 0.08, 0.1, 0.03],
          [45, -0.03, -0.08, 0],
          [60, 0.04, 0.05, -0.02],
        ],
        sway: [
          [21, 0],
          [36, r() - 0.5],
          [50, r() * 0.4],
        ],
        breath: [[21, 1.2]],
        armL: arm(1),
        armR: arm(-1),
        face: [fk(21, 0.2 + r() * 0.5, 0, r() * 0.2, 0, 1)],
        ...over,
      };
    };
    const addStudent = (id: string, seed: number, spec: ActorSpec) => {
      const c = makeStudent(seed);
      const a = new Actor(id, c, spec);
      this.students.push(a);
      this.actors.push(a);
      G.add(c.root);
      return a;
    };
    // random seated crowd
    const r0 = rand(1234);
    let sd = 100;
    for (let row = 0; row < 12; row++)
      for (const s of [-1, 1])
        for (let i = 0; i < SEAT_X.length; i++) {
          if (r0() > 0.3) continue;
          const x = s * SEAT_X[i],
            z = ROW_Z(row);
          // keep clear of the featured students
          const fz = (rw: number, sg: number, ix: number) => row === rw && s === sg && i === ix;
          if (fz(11, 1, 1) || fz(9, -1, 0) || fz(10, -1, 0) || fz(9, 1, 1) || fz(11, 1, 0)) continue;
          addStudent("bg" + sd, sd, seatedSpec(x, z, sd));
          sd++;
        }
    // featured students
    // D: sits next to Bunty, turned to look at the door
    addStudent("D", 7, seatedSpec(2.45, ROW_Z(11), 71, { look: [[21, 1.6, 1.3, 9.5]], face: [fk(21, 0.3, 0, 0.5, 0, 1)] }));
    this.stuD = this.students[this.students.length - 1];
    // C: left aisle seat, row 9
    addStudent("C", 8, seatedSpec(-1.55, ROW_Z(9), 72, { look: [[21, 0.0, 1.4, 0.0], [34, 0.0, 1.35, 3.3], [66, -0.5, 1.4, 4.0]], face: [fk(21, 0.3, 0, 0.2, 0, 1), fk(63.5, 0.0, 0.1, 0.8, 0.5, 1)] }));
    this.stuC = this.students[this.students.length - 1];
    // B: left aisle seat, row 10 with the program
    {
      const bz = ROW_Z(10);
      const spec = seatedSpec(-1.55, bz, 73, {
        look: [
          [21, 0, 1.4, -8],
          [31, 0, 1.3, 5.2],
          [33.4, 0, 1.2, 5.0],
          [34.5, -1.55, 0.9, 5.7],
          [36, -1.55, 0.9, 5.7],
          [37.5, 0.0, 1.4, 3.0],
        ],
        armL: [
          ak(21, 1, [0.14, 0.52, 0.2], 0, 0.1, 0, 0.1),
        ],
        armR: [
          ak(21, 1, [-0.14, 0.52, 0.2], 0, 0.1, 0, 0.1),
          ak(31.5, 1, [-0.1, 0.9, 0.34], 0, 0.1, 0, 0.4),
          ak(33.2, 1, [-0.12, 1.12, 0.34], 0, 0.1, 0, 0.4),
          ak(34.0, 1, [-0.12, 1.28, 0.34], 0, 0.1, 0, 0.0),
          ak(34.9, 1, [-0.12, 0.8, 0.3], 0, 0.1, 0, 0.0),
          ak(36.0, 1, [-0.14, 0.52, 0.2], 0, 0.1, 0, 0.1),
        ],
        face: [fk(21, 0.4, 0, 0.1, 0, 1), fk(33.5, 0.2, 0.2, 0.7, 0, 1), fk(35, 0.5, 0, 0.2, 0, 1)],
      });
      this.stuB = addStudent("B", 9, spec);
      void bz;
    }
    // A: steps into a row, turns head back towards the aisle
    {
      const aspec: ActorSpec = {
        start: [0.55, 3.82],
        rel: true,
        yaw: [
          [21, 1.57],
          [35.9, 1.57],
          [36.5, Math.PI],
        ],
        sit: [
          [36.5, 0],
          [37.8, 1],
        ],
        walks: [
          { t0: 32.5, t1: 36.0, to: [2.45, 3.82], stride: 1.1 },
          { t0: 36.2, t1: 37.0, to: [2.45, 4.4], stride: 0.7 },
        ],
        look: [
          [21, 3, 1.4, 3.9],
          [33.5, 0.2, 1.45, 3.7],
          [35.9, 0.4, 1.45, 3.75],
          [36.6, 0, 1.4, -8],
        ],
        face: [fk(21, 0.5, 0.2, 0.3, 0, 1), fk(35, 0.3, 0, 0.3, 0.2, 1), fk(37, 0.2, 0, 0.0, 0.0, 1)],
        armL: [ak(21, 0, [0, 0, 0], 0.1, 0.1)],
        armR: [ak(21, 0, [0, 0, 0], -0.1, 0.1), ak(36.4, 0, [0, 0, 0], 0, 0.1), ak(37.2, 1, [-0.14, 0.5, 0.2], 0, 0.1, 0, 0.1)],
      };
      this.stuA = addStudent("A", 10, aspec);
    }
    // E: latecomer, mid-stride when time freezes the second time
    {
      const espec: ActorSpec = {
        start: [-0.5, 10.9],
        rel: true,
        yaw: [[21, Math.PI]],
        walks: [{ t0: 33.0, t1: 40.5, to: [-0.6, 5.3], stride: 1.05 }],
        look: [
          [21, 0, 1.4, 6],
          [37, 1.0, 1.4, 5],
        ],
        face: [fk(21, 0.2, 0, 0.1, 0.1, 1)],
        armL: [ak(21, 0, [0, 0, 0], 0.1, 0.1)],
        armR: [ak(21, 0, [0, 0, 0], 0.1, 0.1)],
      };
      this.stuE = addStudent("E", 11, espec);
    }
    // corridor extras
    const cw = (id: string, seed: number, x0: number, x1: number, z: number, yaw: number, t1: number) =>
      addStudent(id, seed, {
        start: [x0, z],
        yaw: [[21, yaw]],
        rel: true,
        walks: [{ t0: 21, t1, to: [x1, z], stride: 1.15 }],
        face: [fk(21, 0.3, 0, 0, 0, 1)],
        look: [[21, x1, 1.4, z]],
      });
    cw("c1", 21, 12.5, 5.0, 12.2, -Math.PI / 2, 50);
    cw("c2", 22, -13.0, -8.5, 13.4, Math.PI / 2, 36);
    // fix: seated spec for A..E uses wt

    void clamp;
    void lerp;
    void smooth;
  }

  update(g: number, cam: THREE.Camera) {
    if (!schoolActive(g)) return false;
    const t = g;
    const wt = worldTime(t, SCHOOL_FREEZES);
    this.t = t;
    this.wt = wt;
    // doors
    const aR = -1.7 * smooth(seg(t, 28.5, 29.2));
    const aL = 1.55 * smooth(seg(t, 28.7, 29.4));
    this.doors[0].rotation.y = aL; // s = -1 → left leaf
    this.doors[1].rotation.y = aR;
    // locker door
    this.lockerDoor.rotation.y = 1.9;
    // students
    for (const s of this.students) {
      s.sample(wt, wt);
      s.apply(cam);
    }
    // sync A looking: after freeze at 34 A's head looks toward Leo
    // Leo & Bunty (real clock)
    const L = this.leo,
      B = this.bunty;
    L.sample(t, t);
    B.sample(t, t);
    // Leo's gaze goes to Bunty's wrist in shot 18
    if (t >= 48.6 && t < 51.3) {
      const wp = B.char.handPos(0);
      const k = smooth(seg(t, 48.8, 49.3)) * (1 - smooth(seg(t, 50.6, 51.2)));
      if (k > 0) {
        const cur = L.pose.eye ?? L.pose.look!;
        L.pose.eye = new THREE.Vector3().copy(cur).lerp(wp, k);
        L.pose.look = new THREE.Vector3().copy(L.pose.look ?? cur).lerp(wp, k * 0.7);
      }
    }
    // Bunty looks at Leo's silver watch (shot 22)
    if (t >= 61.4 && t < 62.4) {
      const wp = L.char.watchPos();
      B.pose.eye = new THREE.Vector3().copy(B.pose.eye ?? B.pose.look!).lerp(wp, smooth(seg(t, 61.4, 61.8)) * (1 - smooth(seg(t, 62.0, 62.4))));
    }
    // activation FX
    const pulse = (a: number, b: number) => (t > a && t < b ? (t - a) / (b - a) : 0);
    L.char.watchPulse = pulse(33.42, 34.2) || pulse(63.12, 63.9);
    B.char.watchPulse = pulse(67.2, 68.0);
    L.apply(cam);
    B.apply(cam);
    // hallway carton: Bunty's hand -> Leo's hand -> pocket
    const cv = t >= 22.6 && t < 28.1;
    this.hallCarton.visible = cv;
    if (cv) {
      const bh = B.char.handPos(1, new THREE.Vector3());
      const lh = L.char.handPos(1, new THREE.Vector3());
      const u = smooth(seg(t, 23.0, 23.5));
      this.hallCarton.position.copy(bh).lerp(lh, u);
      this.hallCarton.rotation.set(0, lerp(B.pose.yaw, L.pose.yaw, u), 0.12);
    }
    // program prop on the world clock
    const bz = ROW_Z(10);
    const lap = new THREE.Vector3(-1.5, 0.58, bz - 0.15);
    const u1 = smooth(seg(wt, 31.2, 32.6));
    const u2 = smooth(seg(wt, 33.1, 34.0));
    const u3 = smooth(seg(wt, 34.0, 35.0));
    const hold = new THREE.Vector3(-1.43, 1.12, bz - 0.34);
    const apex = new THREE.Vector3(-1.43, 1.4, bz - 0.36);
    const pp = new THREE.Vector3().copy(lap).lerp(hold, u1).lerp(apex, u2).lerp(lap, u3);
    this.program.position.copy(pp);
    this.program.rotation.set(-0.9 * (u1 - u3) + u2 * 0.5, 0.2, 0.3 * u2 - 0.2 * u3);
    return true;
  }
}
