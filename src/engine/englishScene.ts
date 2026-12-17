import * as THREE from 'three';
import { Avatar, CFG, box, canvasTex, mat } from './avatar';
import { Actor, Cut, DialogueCue, Production, SceneSettings, evalCamera, widenCameraCuts } from './stage';
import { juiceBox, icedCoffee, pillow, boardingPass, backpack, neckPillow, sneakers } from './props';
import { K, seg, Path, V, PI, H, follow, drop, makeScene, V3 } from './choreo';
import { PoseKey } from './anim';

const DUR = 47;
const ROW_X = 0; // row 12
const SEAT_Z = [-0.8, -0.32, 0.16]; // A, B, C
const SEAT_TOP = 0.45;

function buildCabin() {
  const g = new THREE.Group();
  const white = mat(0xf1f1ee, { roughness: 0.7 });
  const grey = mat(0xd5d8dc, { roughness: 0.75 });
  const navy = mat(0x25405f, { roughness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: 0.3, metalness: 0.85 });
  const carpet = canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = '#3b4a63'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)'; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  }, true);
  carpet.repeat.set(30, 8);
  const L = -11, R = 5.5, WZ = -1.2, FZ = 2.9, CH = 2.3;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(R - L, FZ - WZ), new THREE.MeshStandardMaterial({ map: carpet, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set((L + R) / 2, 0, (FZ + WZ) / 2); floor.receiveShadow = true; g.add(floor);
  const aisle = new THREE.Mesh(new THREE.PlaneGeometry(R - L, 0.5), mat(0x2a3446, { roughness: 1 }));
  aisle.rotation.x = -Math.PI / 2; aisle.position.set((L + R) / 2, 0.004, 0.85); g.add(aisle);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(R - L, FZ - WZ), mat(0xf4f3ef));
  ceil.rotation.x = Math.PI / 2; ceil.position.set((L + R) / 2, CH, (FZ + WZ) / 2); g.add(ceil);
  // curved-ish side wall (window side) : flat plane + sloped upper panel
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(R - L, 1.5), mat(0xe9e6df, { roughness: 0.9 }));
  wall.position.set((L + R) / 2, 0.75 + 0.0, WZ); wall.receiveShadow = true; g.add(wall);
  const upper = new THREE.Mesh(new THREE.PlaneGeometry(R - L, 1.0), mat(0xf3f1ec));
  upper.position.set((L + R) / 2, 1.8, WZ); g.add(upper);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(R - L, CH), mat(0xe9e6df));
  far.rotation.y = Math.PI; far.position.set((L + R) / 2, CH / 2, FZ); g.add(far);
  // end walls
  const endL = new THREE.Mesh(new THREE.PlaneGeometry(FZ - WZ, CH), mat(0xdedbd2));
  endL.rotation.y = Math.PI / 2; endL.position.set(L, CH / 2, (FZ + WZ) / 2); g.add(endL);
  const endR = new THREE.Mesh(new THREE.PlaneGeometry(FZ - WZ, CH), mat(0xdedbd2));
  endR.rotation.y = -Math.PI / 2; endR.position.set(R, CH / 2, (FZ + WZ) / 2); g.add(endR);

  // window with shade
  const winTex = canvasTex(64, 96, (c, w, h) => {
    c.fillStyle = '#e8e8e6'; c.beginPath(); c.roundRect(0, 0, w, h, 22); c.fill();
    const gr = c.createLinearGradient(0, 0, 0, h * 0.7); gr.addColorStop(0, '#5aa4e6'); gr.addColorStop(1, '#d8ecfa');
    c.fillStyle = gr; c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 16); c.fill();
    c.fillStyle = '#f7f7f5'; c.fillRect(8, 8, w - 16, 20);
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(24, 60, 16, 7, 0, 0, 7); c.ellipse(40, 56, 14, 6, 0, 0, 7); c.fill();
  });
  const rows: number[] = [];
  for (let i = -10; i <= 5; i++) rows.push(i * 0.85);
  for (const rx of rows) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.44), new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.6 }));
    w.position.set(rx, 1.12, WZ + 0.01); g.add(w);
  }
  // seats (left bank always, right bank only at the far ends)
  const seat = (rx: number, z: number) => {
    const s = new THREE.Group();
    s.position.set(rx, 0, z);
    box(0.5, 0.12, 0.48, navy, s, 0, SEAT_TOP - 0.06, 0, 0.03);
    box(0.4, 0.3, 0.08, grey, s, -0.05, 0.2, 0, 0.01);
    const back = box(0.1, 0.64, 0.48, navy, s, -0.27, 0.78, 0, 0.04);
    back.rotation.z = 0.1;
    box(0.09, 0.2, 0.32, white, s, -0.31, 1.2, 0, 0.04).rotation.z = 0.1;
    box(0.02, 0.3, 0.38, grey, s, -0.2, 0.86, 0, 0.005).rotation.z = 0.1; // tray table
    box(0.03, 0.14, 0.34, navy, s, -0.19, 0.58, 0, 0.01);
    // seat belt strap + buckle
    box(0.05, 0.012, 0.2, mat(0x40464f), s, 0.06, SEAT_TOP + 0.004, 0.12, 0);
    box(0.05, 0.012, 0.1, mat(0x40464f), s, 0.06, SEAT_TOP + 0.004, -0.14, 0);
    box(0.06, 0.016, 0.06, steel, s, 0.06, SEAT_TOP + 0.01, -0.03, 0.004);
    g.add(s);
  };
  for (const rx of rows) for (const z of SEAT_Z) seat(rx, z);
  for (const rx of rows) if (Math.abs(rx) > 3.2) for (const z of [1.5, 1.98, 2.46]) seat(rx, z);
  // armrests at aisle
  for (const rx of rows) box(0.45, 0.05, 0.05, grey, g, rx - 0.0, 0.56, 0.42, 0.01);
  // overhead bins + vents + lights + row placards
  for (const rx of rows) {
    box(0.82, 0.42, 1.38, white, g, rx, 1.82, WZ + 0.72, 0.1);
    box(0.8, 0.03, 0.1, grey, g, rx, 1.6, 0.42, 0.01);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 12), mat(0x3a3d44)); v.position.set(rx + 0.2, 1.6, -0.5); g.add(v);
    box(0.06, 0.012, 0.06, new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffeab0, emissiveIntensity: 1.3 }), g, rx - 0.15, 1.605, -0.2, 0);
  }
  const placard = canvasTex(128, 48, (c, w, h) => { c.fillStyle = '#10213f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('12  A B C', w / 2, 34); });
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), new THREE.MeshStandardMaterial({ map: placard, emissive: 0x223355, emissiveMap: placard, emissiveIntensity: 0.4 }));
  pm.position.set(ROW_X + 0.0, 1.76, 0.425); pm.rotation.y = 0; g.add(pm);
  // ceiling light strips
  for (let x = -10; x <= 5; x += 2) box(1.2, 0.02, 0.14, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2dc, emissiveIntensity: 1.5 }), g, x, CH - 0.02, 0.85, 0);
  // rear: galley curtain + lavatory
  box(0.1, 2.0, 2.2, mat(0xdcdad2), g, L + 0.8, 1.0, 0.85, 0.02);
  const lav = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#16345e'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 38px sans-serif'; c.textAlign = 'center'; c.fillText('LAV', w / 2, 46); });
  const ls = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshStandardMaterial({ map: lav, emissive: 0x203050, emissiveMap: lav, emissiveIntensity: 0.6 }));
  ls.rotation.y = Math.PI / 2; ls.position.set(L + 0.74, 1.95, 0.85); g.add(ls);
  box(0.06, 1.8, 0.8, mat(0xcfd2d6), g, L + 0.73, 0.9, 0.35, 0.02);
  const occ = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.07), new THREE.MeshBasicMaterial({ color: 0x4ccf6a })); occ.rotation.y = Math.PI / 2; occ.position.set(L + 0.695, 1.3, 0.62); g.add(occ);
  // lights
  const hemi = new THREE.HemisphereLight(0xf3f6ff, 0x8d8780, 1.0); g.add(hemi);
  const spot = new THREE.SpotLight(0xfff0dc, 70, 12, 0.95, 0.9, 1.5);
  spot.position.set(1.2, 2.2, 1.4); spot.target.position.set(0, 0.5, -0.3);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.02; spot.shadow.radius = 5;
  g.add(spot, spot.target);
  for (const x of [-3, -1, 1, 3]) { const p = new THREE.PointLight(0xffe2b8, 4, 5, 1.6); p.position.set(x, 2.1, 0.8); g.add(p); }
  const fill = new THREE.DirectionalLight(0xd8e8ff, 0.7); fill.position.set(2, 2, 5); g.add(fill);
  return { group: g, lights: { hemi, spot, fill } };
}

export function buildEnglish(): Production {
  const { scene, camera } = makeScene();
  scene.background = new THREE.Color(0x0c0e12);
  const cab = new THREE.Group();
  scene.add(cab);
  const env = buildCabin();
  cab.add(env.group);
  const mk = (cfg: typeof CFG.leo) => { const a = new Avatar(cfg); cab.add(a.root); cab.add(a.blob); return a; };
  const avLeo = mk(CFG.leo), avMan = mk(CFG.man), avBunty = mk(CFG.bunty), avAtt = mk(CFG.attendant);

  const juice = juiceBox(), coffee = icedCoffee(), pass = boardingPass(), pack = backpack(0x34506e), npil = neckPillow(), shoes = sneakers();
  const pil = pillow(0.46, 0.34, 0.1);
  pil.position.set(ROW_X - 0.02, SEAT_TOP, SEAT_Z[0]);
  cab.add(pil, juice, coffee, pass, pack, shoes);
  drop(pack, cab, [0.0, SEAT_TOP, SEAT_Z[2] + 0.02], 0.4);
  drop(shoes, cab, [0.3, 0, -0.5], 0.3);

  /* ---- LEO */
  const leoKeys: PoseKey[] = [
    K(0, { x: 0.7, z: 0.85, ry: 1.0, hp: 0.28, hyaw: 1.0, eY: -0.6, kLA: 1, smile: 0.1 }),
    K(3.4, { hp: 0.14, eY: -0.2 }),
    K(4.0, { hp: -0.02, eY: 0.1 }),
    K(5.0, { hp: 0.1, eY: -0.4 }),
    K(5.6, { hp: -0.03, hyaw: 0.7, eY: 0.25, bL: 0.9, lidL: 0.25, lidR: 0.25, smile: 0 }, 'out'),
    K(7.2, { x: 0.7, z: 0.85, ry: 1.0, hyaw: 0.7 }),
    K(7.9, { x: 0.82, z: 0.9, ry: -3.0, hp: 0.2, hyaw: 0.9, kRA: 0, eY: -0.4, bL: 0, lidL: 0.1, lidR: 0.1 }, 'back'),
    K(8.2, { kRA: 1 }),
    K(9.0, { kRA: 0, hp: 0.0, hyaw: 0.9, lidL: 0.3, lidR: 0.3 }),
    K(14.5, { hyaw: 0.9, bA: 0.2 }),
    K(18.0, { hyaw: 0.9, bA: 0, lidL: 0.2, lidR: 0.2 }),
    K(25.5, { hyaw: 0.6, bL: 0.2 }),
    K(26.2, { kRA: 1, hyaw: 0.4 }),
    K(30.0, { kRA: 0 }),
    K(37.2, { x: 0.82, z: 0.9, ry: -3.0, hyaw: 0.6, auto: 1, kLL: 0 }),
    K(38.0, { x: 0.25, z: 0.8, ry: -PI }),
    K(39.0, { x: 0.25, z: -0.6, ry: -PI, hyaw: 0 }),
    K(39.5, { x: 0.25, z: -0.6, ry: -1.5 * PI, auto: 1 }),
    K(39.6, { auto: 0, kLL: 1, kRL: 1 }),
    K(40.5, { x: -0.1, z: SEAT_Z[0], y: H(0.58), ry: -1.5 * PI, lean: -0.08, hp: -0.05, smile: 0.4, auto: 0, kLL: 1, kRL: 1 }, 'out'),
    K(43.8, { hyaw: -0.1, hp: -0.1, eX: 0.5, eY: 0 }),
    K(44.2, { hyaw: 0.9, eX: -0.6, eY: 0.3, smile: 0.5, bL: 0.5 }),
    K(46, { hyaw: 0.0, eX: 0, smile: 0.45 }),
  ];
  const leo = new Actor(avLeo, leoKeys, DUR);

  /* ---- MAN (the seat stealer) */
  const LY = { x: 0.02, y: H(0.62), z: -0.42, ry: PI, rx: -PI / 2 };
  const SIT = { x: -0.05, y: H(0.58), z: -0.34, ry: PI / 2, rx: 0 };
  const manKeys: PoseKey[] = [
    K(0, { ...LY, auto: 0, kLL: 1, kRL: 1, kLA: 1, kRA: 1, lidL: 1, lidR: 1, hyaw: 0.4, smile: 0 }),
    K(8.7, { lidR: 1 }),
    K(9.2, { lidL: 0.45, bL: 0.5, bA: 0.2 }, 'out'),
    K(9.8, { lidL: 1, bL: 0, bA: 0.5, smile: 0.3 }),
    K(17.9, { ...LY, bA: 0.5 }),
    K(18.2, { ...LY, lidL: 0.6, lidR: 0.6, bA: 0.7 }, 'out'),
    K(18.9, { ...SIT, lean: 0.12, lidL: 0, lidR: 0, bA: 0.7, hyaw: 0, smile: -0.5 }, 'back'),
    K(19.5, { lean: 0.32, hp: 0.12, lidL: 0.5, lidR: 0.5, bA: -0.7, bL: 0.7, bR: 0.7, smile: -0.8 }, 'out'),
    K(23.0, { lean: 0.32 }),
    K(24.2, { lean: -0.2, hp: -0.12, bA: 0.7, bL: 0, bR: 0, lidL: 0.3, lidR: 0.3, smile: 0.35 }, 'back'),
    K(31.0, { lean: -0.2, hyaw: 0.0 }),
    K(31.6, { lean: -0.05, hp: 0.0, hyaw: 0.7, lidL: 0.1, lidR: 0.1, bA: -0.1, smile: -0.4, eX: 0.7 }, 'back'),
    K(33.0, { lean: 0.1, hyaw: 0.0, hp: 0.3, eY: -0.5, smile: -0.7, bA: -0.5, bL: 0.6, bR: 0.6, ...SIT }),
    K(34.0, { ...SIT, lean: 0.25 }),
    K(35.0, { x: 0.25, y: 0, z: -0.34, ry: PI / 2, rx: 0, lean: 0.1, hip: -0.02, auto: 0, kLL: 1, kRL: 1 }, 'out'),
    K(35.2, { auto: 1, kLL: 0, kRL: 0, kLA: 0, kRA: 0 }),
    K(36.4, { x: 0.25, z: 0.0, ry: 0.0, hp: 0.1, hyaw: 0, eY: -0.2 }),
    K(37.4, { x: 0.25, z: 0.85, ry: 0.0 }),
    K(37.9, { x: 0.25, z: 0.85, ry: -PI / 2 }),
    K(42.2, { x: -5.4, z: 0.85, ry: -PI / 2 }),
    K(47, { x: -7.4, z: 0.85, ry: -PI / 2 }),
  ];
  const man = new Actor(avMan, manKeys, DUR, { track: 'uncle' });
  man.track = new Actor(avMan, [...manKeys, K(39.6, { hyaw: 1.1, hp: 0.05, eY: -0.1, bA: -0.4, smile: -0.7, bL: 0.7, bR: 0.7 }), K(40.6, { hyaw: 0.0 }), K(38.4, { hyaw: 0 })], DUR).track;

  /* ---- BUNTY */
  const buntyKeys: PoseKey[] = [
    K(0, { x: 4.6, z: 0.95, ry: -PI / 2, vis: 0, kRA: 1, swR: 0 }),
    K(16.6, { x: 4.6, z: 0.95, ry: -PI / 2, vis: 1 }),
    K(18.4, { x: -0.7, z: 0.98, ry: -PI / 2 }),
    K(18.9, { x: -0.7, z: 0.98, ry: 2.0, lean: 0.22, hp: 0.05, hyaw: 0.6, lidL: 0.25, lidR: 0.25, smile: 0 }, 'back'),
    K(22.9, { hyaw: 0.9, lean: 0.2, bL: 0.9 }),
    K(24.0, { hyaw: 0.9, bL: 0, smile: 0.2 }),
    K(37.0, { hyaw: 0.6, lean: 0.12 }),
    K(40.0, { hyaw: 0.8, hp: -0.2, eY: 0.4, lean: 0.12 }),
    K(46, { hyaw: 0.9, smile: 0.4 }),
  ];
  const bunty = new Actor(avBunty, buntyKeys, DUR, { track: 'bunty' });

  /* ---- ATTENDANT */
  const attKeys: PoseKey[] = [
    K(0, { x: 4.6, z: 0.9, ry: -PI / 2, vis: 0, kLA: 0, kRA: 0 }),
    K(25.2, { x: 4.6, z: 0.9, ry: -PI / 2, vis: 1 }),
    K(27.2, { x: 1.35, z: 0.9, ry: -PI / 2 }),
    K(27.7, { x: 1.35, z: 0.9, ry: -3.2, hp: 0.3, hyaw: 0.4, lean: 0.08 }, 'back'),
    K(29.2, { hp: 0.0, smile: 0.3, hyaw: 0.2 }),
    K(31.4, { hyaw: 0.1, kRA: 1, kLA: 1 }),
    K(31.9, { hyaw: -0.4, smile: 0.1, kLA: 1 }),
    K(35.5, { hyaw: 0.0, smile: 0.2 }),
    K(38.0, { x: 1.35, z: 0.9, ry: -3.2 }),
    K(39.0, { x: 1.35, z: 0.9, ry: PI / 2 }),
    K(44.0, { x: 6.0, z: 0.9, ry: PI / 2 }),
  ];
  const att = new Actor(avAtt, attKeys, DUR, { track: 'official' });

  /* ---- IK paths */
  const manL = new Path(avMan, [
    { t: 0, p: [0.12, 0.3, 0.24], sp: 'S' },
    { t: 9.4, p: [0.12, 0.3, 0.24], sp: 'S' },
    { t: 10.2, p: [-1.25, 0.92, 0.25], sp: 'W', e: 'back' },
    { t: 13.2, p: [-1.25, 0.92, 0.25], sp: 'W' },
    { t: 14.0, p: [0.12, 0.3, 0.24], sp: 'S' },
    { t: 18.6, p: [0.3, 0.12, -0.25], sp: 'S', e: 'back' },
    { t: 23.4, p: [0.3, 0.12, -0.25], sp: 'S' },
    { t: 24.4, p: [-0.2, 0.36, 0.46], sp: 'S', e: 'back' },
    { t: 33.0, p: [-0.2, 0.36, 0.46], sp: 'S' },
    { t: 33.6, p: [0.3, 0.0, 0.3], sp: 'B' },
    { t: 34.4, p: [0.3, 0.0, 0.3], sp: 'B' },
  ]);
  const manR = new Path(avMan, [
    { t: 0, p: [0.52, 0.42, 0.2], sp: 'W' },
    { t: 8.7, p: [0.52, 0.42, 0.2], sp: 'W' },
    { t: 9.2, p: [0.5, 0.95, 0.5], sp: 'W', e: 'out' },
    { t: 9.4, p: [0.7, 0.95, 0.5], sp: 'W' },
    { t: 9.6, p: [0.4, 0.95, 0.5], sp: 'W' },
    { t: 9.9, p: [0.52, 0.42, 0.2], sp: 'W' },
    { t: 18.6, p: [-0.3, 0.12, -0.25], sp: 'S', e: 'back' },
    { t: 23.4, p: [-0.3, 0.12, -0.25], sp: 'S' },
    { t: 24.4, p: [0.2, 0.42, 0.4], sp: 'S', e: 'back' },
    { t: 33.0, p: [0.2, 0.42, 0.4], sp: 'S' },
    { t: 34.0, p: [0.12, 0.05, 0.3], sp: 'B' },
    { t: 34.6, p: () => new V(0.0, SEAT_TOP + 0.25, SEAT_Z[2] + 0.05), sp: 'W', e: 'io' },
    { t: 35.2, p: [-0.3, 0.45, 0.0], sp: 'S' },
  ]);
  const leoL = new Path(avLeo, [{ t: 0, p: [0.3, 0.14, 0.36], sp: 'S' }, { t: 3.2, p: [0.3, 0.14, 0.36], sp: 'S' }, { t: 3.8, p: () => sipT(avLeo, juice, 0.03), sp: 'W' }, { t: 4.7, p: () => sipT(avLeo, juice, 0.03), sp: 'W' }, { t: 5.2, p: [0.3, 0.14, 0.36], sp: 'S' }]);
  const leoR = new Path(avLeo, [
    { t: 7.9, p: [-0.4, 0.05, 0.1], sp: 'S' },
    { t: 8.2, p: [-0.3, 0.5, 0.4], sp: 'S' },
    { t: 8.5, p: () => avMan.anchors.shoulderR.getWorldPosition(new V()).add(new V(0, 0.07, 0)), sp: 'W' },
    { t: 8.65, p: () => avMan.anchors.shoulderR.getWorldPosition(new V()).add(new V(0, 0.07, 0)), sp: 'W' },
    { t: 9.1, p: [-0.4, 0.05, 0.1], sp: 'S' },
    { t: 26.0, p: [-0.4, 0.05, 0.1], sp: 'S' },
    { t: 26.8, p: [-0.35, 0.48, 0.62], sp: 'S', e: 'back' },
    { t: 29.6, p: [-0.35, 0.48, 0.62], sp: 'S' },
    { t: 30.2, p: [-0.4, 0.05, 0.1], sp: 'S' },
  ]);
  const buntyR = new Path(avBunty, [
    { t: 16.6, p: [-0.24, 0.2, 0.4], sp: 'S' },
    { t: 23.0, p: [-0.24, 0.2, 0.4], sp: 'S' },
    { t: 23.6, p: () => sipT(avBunty, coffee, 0.0, 0.2), sp: 'W' },
    { t: 24.2, p: () => sipT(avBunty, coffee, 0.0, 0.2), sp: 'W' },
    { t: 24.8, p: [-0.24, 0.2, 0.4], sp: 'S' },
    { t: 38.0, p: [-0.24, 0.2, 0.4], sp: 'S' },
    { t: 38.5, p: () => sipT(avBunty, coffee, 0.0, 0.2), sp: 'W' },
    { t: 39.4, p: () => sipT(avBunty, coffee, 0.0, 0.2), sp: 'W' },
    { t: 40.0, p: [-0.24, 0.2, 0.4], sp: 'S' },
  ]);
  const attL = new Path(avAtt, [{ t: 31.3, p: [0.25, 0.1, 0.2], sp: 'S' }, { t: 31.9, p: [-1.4, 1.25, 0.95], sp: 'W', e: 'back' }, { t: 35.6, p: [-1.4, 1.25, 0.95], sp: 'W' }, { t: 36.2, p: [0.25, 0.1, 0.2], sp: 'S' }]);
  const attR = new Path(avAtt, [{ t: 0, p: [-0.3, 0.3, 0.3], sp: 'S' }]);

  function sipT(av: Avatar, _prop: THREE.Object3D, _y: number, tipY = 0.147): V3 {
    const tip = new V(_y === 0.03 ? 0.048 : 0, tipY, 0);
    const mouth = av.head.localToWorld(new V(0, 0.105, 0.285));
    return mouth.sub(tip).sub(new V(0, _y === 0.03 ? 0.03 : 0, 0));
  }

  /* ---- cameras */
  const C = (id: string, shot: number, label: string, start: number, end: number, from: Cut['from'], to?: Cut['from'], extra: Partial<Cut> = {}): Cut => ({ id, shot, label, start, end, from, to, ...extra });
  const cuts: Cut[] = widenCameraCuts([
    C('1A', 1, 'Wide prop opener: bare foot on pillow → smooth pull-back', 0, 3.4, { p: [0.75, 1.0, 0.95], l: [0.0, 0.66, -0.78], fov: 40 }, { p: [1.8, 1.55, 3.6], l: [0.1, 0.8, -0.2], fov: 48 }, { moveStart: 0.6, moveEnd: 0.4, ease: 'io' }),
    C('1B', 1, 'Medium-wide: Leo sips and glances at the foot', 3.4, 7.8, { p: [1.9, 1.6, 3.3], l: [0.7, 1.5, 0.85], fov: 42 }),
    C('2A', 2, 'Wide aisle two-shot', 7.8, 10.2, { p: [1.0, 1.5, 3.9], l: [0.2, 0.95, 0.2], fov: 46 }),
    C('2B', 2, 'Medium-wide: man gestures toward the back', 10.2, 13.2, { p: [1.1, 1.35, 3.3], l: [-0.5, 0.9, 0.3], fov: 42 }),
    C('2C', 2, 'Medium reaction on Leo', 13.2, 15.4, { p: [1.5, 1.6, 3.3], l: [0.8, 1.5, 0.9], fov: 40 }),
    C('2D', 2, 'Wide lateral slide as Bunty approaches', 15.4, 17.4, { p: [0.0, 1.5, 3.9], l: [0.0, 1.0, 0.2], fov: 46 }, { p: [0.5, 1.5, 3.9], l: [0.0, 1.0, 0.2], fov: 46 }),
    C('3A', 3, 'Medium-wide two-shot: Bunty joins Leo', 17.4, 19.1, { p: [0.6, 1.5, 3.9], l: [0.1, 1.1, 0.1], fov: 48 }),
    C('3B', 3, 'Medium-wide on Bunty during the roast', 19.1, 21.1, { p: [1.4, 1.6, 3.0], l: [-0.7, 1.45, 0.98], fov: 44 }),
    C('3C', 3, 'Wide reaction two-shot: Bunty and passenger', 21.1, 22.9, { p: [0.5, 1.55, 4.2], l: [-0.1, 1.1, 0.2], fov: 48 }),
    C('3D', 3, 'Medium-wide reaction: passenger clutches lower back', 22.9, 24.2, { p: [1.2, 1.4, 3.5], l: [0.0, 1.1, -0.3], fov: 42 }),
    C('4A', 4, 'Wide cabin three-shot: man crosses arms', 24.2, 26.4, { p: [0.4, 1.5, 3.9], l: [0.1, 1.0, 0.2], fov: 46 }),
    C('4B', 4, 'Medium-wide: Leo shows boarding pass', 26.4, 29.0, { p: [1.9, 1.55, 3.6], l: [1.0, 1.4, 0.9], fov: 44 }),
    C('4C', 4, 'Medium-wide two-shot: attendant checks the seat assignment', 29.0, 31.0, { p: [1.6, 1.5, 3.2], l: [1.0, 1.3, 0.9], fov: 42 }),
    C('5A', 5, 'Wide cabin shot: attendant points to the rear seat', 31.0, 33.0, { p: [0.6, 1.5, 3.9], l: [0.0, 1.2, 0.5], fov: 46 }),
    C('5B', 5, 'Medium-wide two-shot: attendant redirects the passenger', 33.0, 34.4, { p: [1.0, 1.5, 3.6], l: [0.2, 1.1, 0.25], fov: 44 }),
    C('5C', 5, 'Medium-wide: passenger collects belongings', 34.4, 37.2, { p: [0.8, 1.3, 3.2], l: [0.1, 0.9, -0.1], fov: 42 }),
    C('6A', 6, 'Wide tracking shot: barefoot walk to lavatory row', 37.2, 40.6, { p: [2.0, 1.45, 3.6], l: [-1.0, 1.2, 0.9], fov: 48 }, { p: [1.2, 1.45, 3.6], l: [-4.2, 1.2, 0.9], fov: 48 }, { ease: 'io' }),
    C('6B', 6, 'Medium-wide: Leo at 12A, Bunty sips', 40.6, 42.0, { p: [0.3, 1.3, 3.7], l: [-0.2, 1.0, -0.1], fov: 44 }),
    C('6C', 6, 'Wide reaction on the aisle and 12A', 42.0, 43.4, { p: [0.7, 1.55, 4.2], l: [-0.05, 1.1, 0.15], fov: 48 }),
    C('6D', 6, 'Wide final reaction + poll', 43.4, 47, { p: [0.1, 1.3, 3.9], l: [-0.2, 1.1, 0.0], fov: 48 }),
  ]);

  function update(t: number, dlg: DialogueCue[]) {
    scene.updateMatrixWorld(true);
    const acts = [man, leo, bunty, att];
    acts.forEach((a) => a.sample(t, dlg));
    if (t < 9) man.p.mouth = Math.max(man.p.mouth, 0.12 + 0.2 * (0.5 + 0.5 * Math.sin(t * 2.6)));
    const mime = (a: number, b: number) => (t > a && t < b ? Math.abs(Math.sin(t * 16)) * 0.8 : 0);
    man.p.mouth = Math.max(man.p.mouth, mime(24.6, 25.8), mime(31.8, 32.6) * 0.8);

    const manFlatL = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0.2, 0));
    avMan.beforeIK = () => {
      const k = seg(t, 17.9, 18.9, 'out');
      const lyL = new V(-0.1, SEAT_TOP + 0.1 + 0.09, SEAT_Z[0] + 0.0), lyR = new V(0.1, SEAT_TOP + 0.1 + 0.09, SEAT_Z[0] + 0.05);
      const sL = new V(0.42, 0.095, -0.34 + 0.145), sR = new V(0.42, 0.095, -0.34 - 0.145);
      avMan.tFoot.L = lyL.clone().lerp(sL, k).add(new V(0, Math.sin(Math.PI * k) * 0.3, 0));
      avMan.tFoot.R = lyR.clone().lerp(sR, k).add(new V(0, Math.sin(Math.PI * k) * 0.3, 0));
      avMan.qFoot.L = t < 18 ? manFlatL : new THREE.Quaternion().setFromEuler(new THREE.Euler(0, avMan.root.rotation.y, 0));
      avMan.qFoot.R = t < 18 ? manFlatL : avMan.qFoot.L;
      avMan.tHand.L = manL.at(t);
      avMan.tHand.R = manR.at(t);
    };
    avLeo.beforeIK = () => {
      avLeo.tHand.L = leoL.at(t);
      avLeo.tHand.R = leoR.at(t);
      avLeo.tFoot.L = new V(0.4, 0.095, SEAT_Z[0] + 0.14);
      avLeo.tFoot.R = new V(0.4, 0.095, SEAT_Z[0] - 0.14);
    };
    avBunty.beforeIK = () => { avBunty.tHand.R = buntyR.at(t); };
    avAtt.beforeIK = () => { avAtt.tHand.L = attL.at(t); avAtt.tHand.R = attR.at(t); };
    man.apply(t); leo.apply(t); bunty.apply(t); att.apply(t);
    avMan.blob.visible = avMan.blob.visible && t > 35;

    /* props */
    follow(juice, cab, avLeo.grip.L, [0, 0.03, 0], avLeo.root.rotation.y, 0);
    coffee.visible = t > 16.5;
    follow(coffee, cab, avBunty.grip.R, [0, 0.04, 0], avBunty.root.rotation.y, 0);
    // neck pillow rides on the man's shoulders
    if (npil.parent !== avMan.spine) avMan.spine.add(npil);
    npil.position.set(0, 0.64, 0);
    npil.rotation.set(0, 0, 0);
    // boarding pass
    const passOn = t > 26.4 && t < 30.6;
    pass.visible = passOn;
    if (passOn) {
      if (pass.parent !== avLeo.grip.R) avLeo.grip.R.add(pass);
      pass.position.set(0, 0.0, 0.1);
      pass.rotation.set(Math.PI / 2, 0, 0);
      pass.scale.setScalar(1.2);
    }
    // backpack: on seat C, lifted by the man, then on his shoulder; sneakers in his hand
    if (t > 34.6) {
      if (t < 35.3) follow(pack, cab, avMan.grip.R, [0, -0.2, 0], avMan.root.rotation.y, 0);
      else { if (pack.parent !== avMan.spine) avMan.spine.add(pack); pack.position.set(-0.36, 0.2, -0.22); pack.rotation.set(0, 0, 0.1); pack.scale.setScalar(1); }
    }
    if (t > 35.0) follow(shoes, cab, avMan.grip.L, [0, -0.06, 0], avMan.root.rotation.y, 0);
    evalCamera(cuts, t, camera);
  }

  return {
    id: 'english', scene, camera, duration: DUR, cuts, update,
    applySettings(s: SceneSettings) {
      env.lights.hemi.intensity = s.ambient;
      env.lights.spot.intensity = s.keyLight.intensity;
      env.lights.spot.color.setHex(s.keyLight.color);
      env.lights.fill.intensity = s.fillLight.intensity;
      env.lights.fill.color.setHex(s.fillLight.color);
    },
    dispose() { scene.traverse((o: any) => o.geometry?.dispose?.()); },
  };
}
