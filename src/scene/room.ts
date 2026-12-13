import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { leafTexture, notesCover, plasterTexture, rugTexture, woodTexture } from './textures';
import { createRouter } from './props';
import type { Language } from '../lib/dialogue';

const std = (color: string, roughness = 0.8, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function rbox(
  parent: THREE.Object3D,
  size: [number, number, number],
  mat: THREE.Material,
  pos: [number, number, number],
  radius = 0.012,
) {
  const [w, h, d] = size;
  const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2.2, h / 2.2, d / 2.2));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function contactShadow(size = 1) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 124);
  grad.addColorStop(0, 'rgba(12,7,4,0.42)');
  grad.addColorStop(0.45, 'rgba(12,7,4,0.24)');
  grad.addColorStop(1, 'rgba(12,7,4,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  mesh.renderOrder = 1;
  return mesh;
}

function createDesk(side: 'left' | 'right', wood: THREE.Texture, accent: string) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.78 });
  const dark = std('#382319', 0.86);
  const metal = std('#766c5e', 0.35, 0.4);
  // tops run along the side wall
  rbox(group, [0.68, 0.065, 1.18], woodMat, [0, 0.755, 0], 0.014);
  rbox(group, [0.64, 0.045, 1.1], dark, [0, 0.716, 0], 0.01);
  for (const z of [-0.5, 0.5]) {
    for (const x of [-0.25, 0.25]) {
      rbox(group, [0.055, 0.72, 0.055], metal, [x, 0.36, z], 0.01);
    }
  }
  // drawer stack on the wall side
  rbox(group, [0.52, 0.5, 0.36], woodMat, [0, 0.48, -0.36], 0.014);
  for (let i = 0; i < 3; i += 1) {
    rbox(group, [0.43, 0.13, 0.028], dark, [0, 0.35 + i * 0.15, -0.545], 0.01);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 8), metal);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.35 + i * 0.15, -0.565);
    group.add(handle);
  }
  // pinboard / shallow back rail
  rbox(group, [0.035, 0.42, 0.72], std(accent, 0.9), [side === 'left' ? 0.3 : -0.3, 0.98, 0.22], 0.01);
  // notebooks and pen cup are part of the set dressing
  const bookA = rbox(group, [0.26, 0.028, 0.35], std('#c7b086', 0.87), [0.04, 0.804, 0.25], 0.008);
  bookA.rotation.y = -0.18;
  const bookB = rbox(group, [0.23, 0.023, 0.3], std('#7b402e', 0.9), [0.02, 0.827, 0.24], 0.007);
  bookB.rotation.y = 0.1;
  rbox(group, [0.09, 0.012, 0.125], std('#ede3cd', 0.95), [0.02, 0.841, 0.235], 0.005);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.12, 14), std('#2e4447', 0.55));
  cup.position.set(-0.2, 0.85, 0.34);
  cup.castShadow = true;
  group.add(cup);
  for (let i = 0; i < 3; i += 1) {
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.19, 7), std(['#d4a44c', '#a63e2e', '#d9d0bd'][i], 0.62));
    pencil.position.set(-0.2 + (i - 1) * 0.018, 0.92, 0.34 + (i % 2) * 0.012);
    pencil.rotation.z = (i - 1) * 0.12;
    group.add(pencil);
  }
  group.add(contactShadow(1.2));
  group.userData.side = side;
  return group;
}

function createChair(fabricColor = '#5d4937', wood = '#4d3323') {
  const group = new THREE.Group();
  const woodMat = std(wood, 0.8);
  const fabric = std(fabricColor, 0.92);
  const metal = std('#544d45', 0.38, 0.5);
  for (const x of [-0.23, 0.23]) {
    for (const z of [-0.23, 0.23]) {
      rbox(group, [0.045, 0.44, 0.045], metal, [x, 0.22, z], 0.008);
    }
  }
  rbox(group, [0.55, 0.105, 0.54], fabric, [0, 0.485, 0], 0.055);
  rbox(group, [0.52, 0.055, 0.51], woodMat, [0, 0.42, 0], 0.028);
  // back posts and slats, slightly reclined
  for (const x of [-0.23, 0.23]) {
    const post = rbox(group, [0.045, 0.78, 0.045], metal, [x, 0.78, -0.27], 0.008);
    post.rotation.x = -0.08;
  }
  const back = rbox(group, [0.5, 0.28, 0.055], fabric, [0, 0.93, -0.3], 0.05);
  back.rotation.x = -0.08;
  rbox(group, [0.46, 0.07, 0.06], woodMat, [0, 0.76, -0.285], 0.018);
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  group.add(contactShadow(1));
  group.userData.type = 'chair';
  return group;
}

function createBed(wood: THREE.Texture) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.82 });
  const dark = std('#2d2420', 0.87);
  const linen = std('#b29a7b', 0.95);
  const blanket = std('#4c5c55', 0.94);
  rbox(group, [1.35, 0.14, 0.72], dark, [0, 0.31, 0], 0.02);
  rbox(group, [1.29, 0.15, 0.68], linen, [0, 0.44, 0], 0.035);
  const duvet = rbox(group, [0.79, 0.13, 0.66], blanket, [0.25, 0.52, 0], 0.05);
  duvet.rotation.z = 0.015;
  rbox(group, [0.41, 0.13, 0.5], std('#d9c8ae', 0.95), [-0.43, 0.55, 0], 0.06);
  for (const x of [-0.625, 0.625]) {
    for (const z of [-0.3, 0.3]) rbox(group, [0.07, 0.3, 0.07], woodMat, [x, 0.15, z], 0.01);
  }
  const headboard = rbox(group, [1.4, 0.7, 0.08], woodMat, [0, 0.45, -0.41], 0.025);
  headboard.rotation.x = -0.03;
  group.userData.type = 'bed';
  return group;
}

function createShelf(wood: THREE.Texture) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.8 });
  rbox(group, [1.55, 0.055, 0.28], woodMat, [0, 0.08, 0], 0.008);
  rbox(group, [1.55, 0.045, 0.28], woodMat, [0, 0.57, 0], 0.008);
  for (const x of [-0.75, 0.75]) rbox(group, [0.05, 0.6, 0.28], woodMat, [x, 0.3, 0], 0.008);
  const colors = ['#7c3f2c', '#2c4a5c', '#a78649', '#4a5941', '#685263', '#a65a3c', '#263a4b', '#c0a07b'];
  for (let i = 0; i < 13; i += 1) {
    const h = 0.17 + (i % 3) * 0.025;
    const book = rbox(group, [0.038 + (i % 2) * 0.012, h, 0.19], std(colors[i % colors.length], 0.86), [-0.62 + i * 0.048, 0.6 + h / 2, 0.01], 0.004);
    book.rotation.z = i === 8 ? 0.16 : 0;
  }
  const box = rbox(group, [0.24, 0.2, 0.2], std('#8c6b48', 0.9), [0.35, 0.7, 0], 0.018);
  box.rotation.y = 0.2;
  rbox(group, [0.14, 0.012, 0.1], std('#d7cab6', 0.93), [0.37, 0.806, 0.012], 0.004);
  return group;
}

export type Room = {
  group: THREE.Group;
  deskRight: THREE.Group;
  deskLeft: THREE.Group;
  cubby: THREE.Group;
  cubbyDoor: THREE.Object3D;
  cubbyAnchor: THREE.Vector3;
  cubbyShoeAnchor: THREE.Vector3;
  rohitChair: THREE.Group;
  amanChair: THREE.Group;
  deskRightAnchor: THREE.Vector3;
  lampLightPosition: THREE.Vector3;
  windowLightPosition: THREE.Vector3;
  shoeBoxHome: THREE.Vector3;
  tabletMatHome: THREE.Vector3;
  tabletHome: THREE.Vector3;
  router: THREE.Group;
  door: THREE.Group;
  floorY: number;
  setLanguage: (language: Language) => void;
};

const ROHIT_CHAIR = new THREE.Vector3(0.02, 0, -0.86);
const AMAN_CHAIR = new THREE.Vector3(1.13, 0, -0.0);

export function createRoom(language: Language = 'hinglish'): Room {
  const group = new THREE.Group();
  group.name = 'DORM_4B';
  const floorWood = woodTexture('#5b3a26', '#2a160c', [3, 3.4]);
  const darkWood = woodTexture('#4b2f1e', '#24130b', [2, 2]);
  const wall = new THREE.MeshStandardMaterial({ map: plasterTexture([2.2, 2.2]), roughness: 0.97 });
  const trim = std('#3b271c', 0.86);

  // floor + ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4.8), new THREE.MeshStandardMaterial({ map: floorWood, roughness: 0.82 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.position.set(0, 0, 0);
  group.add(floor);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4.8), std('#211713', 0.98));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 2.9;
  group.add(ceiling);

  // walls
  const back = new THREE.Mesh(new THREE.BoxGeometry(4.3, 2.9, 0.12), wall);
  back.position.set(0, 1.45, -2.4);
  back.receiveShadow = true;
  group.add(back);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.9, 4.8), wall);
  left.position.set(-2.15, 1.45, 0);
  left.receiveShadow = true;
  group.add(left);
  const right = left.clone();
  right.position.x = 2.15;
  group.add(right);
  // baseboards
  rbox(group, [4.25, 0.14, 0.05], trim, [0, 0.07, -2.32], 0.008);
  rbox(group, [0.05, 0.14, 4.7], trim, [-2.08, 0.07, 0], 0.008);
  rbox(group, [0.05, 0.14, 4.7], trim, [2.08, 0.07, 0], 0.008);

  // wide window with a cool, soft sky beyond
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-1.23, 1.72, -2.33);
  const frameMat = std('#4b3829', 0.74);
  rbox(windowGroup, [1.18, 1.26, 0.1], frameMat, [0, 0, 0], 0.014);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#9db7c9' });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.14), glowMat);
  sky.position.z = 0.056;
  windowGroup.add(sky);
  const night = std('#4a6879', 0.92);
  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.35), night);
  horizon.position.set(0, -0.36, 0.06);
  windowGroup.add(horizon);
  for (let i = 0; i < 3; i += 1) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.13, 0.035), frameMat);
    bar.position.set(-0.33 + i * 0.33, 0, 0.08);
    windowGroup.add(bar);
  }
  const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.03, 0.035), frameMat);
  hBar.position.set(0, 0.08, 0.08);
  windowGroup.add(hBar);
  const curtainMat = std('#8c6e52', 0.97);
  for (const x of [-0.68, 0.68]) {
    const curtain = rbox(windowGroup, [0.26, 1.48, 0.09], curtainMat, [x, 0.1, 0.12], 0.02);
    curtain.rotation.z = x < 0 ? -0.03 : 0.03;
  }
  const sill = rbox(group, [1.3, 0.07, 0.24], frameMat, [-1.23, 1.07, -2.24], 0.01);
  windowGroup.add(new THREE.Mesh());
  group.add(windowGroup, sill);
  // glass highlight
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 1.12),
    new THREE.MeshPhysicalMaterial({
      color: '#a9c2cf',
      transparent: true,
      opacity: 0.13,
      roughness: 0.08,
      metalness: 0.05,
    }),
  );
  glass.position.set(0, 0, 0.09);
  windowGroup.add(glass);
  // plant on sill
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.13, 12), std('#9c5f3e', 0.83));
  pot.position.set(-1.7, 1.18, -2.2);
  pot.castShadow = true;
  group.add(pot);
  for (let i = 0; i < 5; i += 1) {
    const leafMat = new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: 0.85, side: THREE.DoubleSide });
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.31), leafMat);
    leaf.position.set(-1.7 + (i - 2) * 0.026, 1.35 + (i % 3) * 0.025, -2.18);
    leaf.rotation.z = (i - 2) * 0.18;
    leaf.rotation.x = -0.2;
    group.add(leaf);
  }

  // wall shelf and router with wifi pictogram
  const shelf = createShelf(darkWood);
  shelf.position.set(0.22, 1.86, -2.24);
  shelf.rotation.y = 0;
  group.add(shelf);
  const router = createRouter();
  router.position.set(0.42, 2.45, -2.2);
  router.rotation.y = -0.05;
  group.add(router);

  // framed poster / room sign
  rbox(group, [0.64, 0.86, 0.035], std('#201a18', 0.8), [-0.5, 1.8, -2.3], 0.01);
  const coverMat = new THREE.MeshStandardMaterial({ map: notesCover(language), roughness: 0.9 });
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.76), coverMat);
  cover.position.set(-0.5, 1.8, -2.275);
  group.add(cover);
  const frame = rbox(group, [0.72, 0.94, 0.025], std('#6b4c33', 0.8), [-0.5, 1.8, -2.305], 0.006);
  frame.position.z = -2.3;
  group.add(frame);

  // warm string lights across the back wall
  const cablePoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i += 1) {
    const x = -1.95 + (i / 20) * 3.9;
    const y = 2.64 + Math.sin((i / 20) * Math.PI) * -0.12 + Math.sin(i * 0.8) * 0.018;
    cablePoints.push(new THREE.Vector3(x, y, -2.28));
  }
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePoints), 48, 0.0035, 4, false),
    std('#181312', 0.7),
  );
  group.add(cable);
  for (let i = 2; i < 20; i += 2) {
    const p = cablePoints[i];
    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#ffd79d',
      emissive: '#ffb55f',
      emissiveIntensity: 3.2,
      roughness: 0.4,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), bulbMat);
    bulb.position.copy(p);
    bulb.position.y -= 0.018;
    group.add(bulb);
  }

  // loose rug, anchored under the character blocking
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.75),
    new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.rotation.z = 0.08;
  rug.position.set(-0.05, 0.012, 0.0);
  rug.receiveShadow = true;
  group.add(rug);

  // desks
  const deskLeft = createDesk('left', darkWood, '#6e4a32');
  deskLeft.position.set(-1.66, 0, -0.68);
  deskLeft.rotation.y = Math.PI / 2;
  group.add(deskLeft);
  const deskRight = createDesk('right', darkWood, '#7b4d33');
  deskRight.position.set(1.66, 0, -0.48);
  deskRight.rotation.y = -Math.PI / 2;
  group.add(deskRight);

  // Leo's shoe cubby is part of the set dressing at left-back
  const cubby = new THREE.Group();
  const cubbyWood = new THREE.MeshStandardMaterial({ map: darkWood, roughness: 0.82 });
  const cubbyDarkMat = std('#352218', 0.9);
  rbox(cubby, [0.98, 1.22, 0.44], cubbyDarkMat, [0, 0.61, 0], 0.014);
  rbox(cubby, [0.9, 1.12, 0.36], std('#261a14', 0.95), [0, 0.61, 0.06], 0.01);
  for (const y of [0.04, 0.4, 0.79, 1.18]) {
    rbox(cubby, [0.95, 0.045, 0.4], cubbyWood, [0, y, 0.03], 0.01);
  }
  rbox(cubby, [0.045, 1.18, 0.39], cubbyWood, [-0.47, 0.61, 0.03], 0.008);
  rbox(cubby, [0.045, 1.18, 0.39], cubbyWood, [0.47, 0.61, 0.03], 0.008);
  const cubbyDoor = rbox(cubby, [0.44, 0.7, 0.025], cubbyWood, [-0.24, 0.43, 0.235], 0.008);
  cubbyDoor.rotation.y = 0;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.045, 8), std('#b99a66', 0.35, 0.45));
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.1, 0.55, 0.255);
  cubby.add(handle);
  cubby.position.set(-1.78, 0, -1.72);
  cubby.rotation.y = 0.05;
  group.add(cubby);
  group.add(contactShadow(0.95).translateX(-1.7).translateZ(-1.7));

  // bed in the back-right corner, layered for background depth
  const bed = createBed(darkWood);
  bed.position.set(1.18, 0, -1.78);
  bed.rotation.y = Math.PI;
  bed.scale.set(1, 0.9, 1);
  group.add(bed);
  const bedThrow = rbox(group, [0.48, 0.06, 0.58], std('#8e4b3a', 0.96), [0.9, 0.6, -1.77], 0.02);
  bedThrow.rotation.z = 0.06;

  const rohitChair = createChair('#59483a', '#4b3224');
  rohitChair.position.copy(ROHIT_CHAIR);
  rohitChair.rotation.y = -0.06;
  group.add(rohitChair);
  const amanChair = createChair('#4b3b33', '#402b1f');
  amanChair.position.copy(AMAN_CHAIR);
  amanChair.rotation.y = -Math.PI / 2 + 0.16;
  group.add(amanChair);

  // lamp on Aman's desk
  const lamp = new THREE.Group();
  const metal = std('#5e5142', 0.38, 0.32);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.035, 20), metal);
  lampBase.position.y = 0.017;
  lampBase.castShadow = true;
  lamp.add(lampBase);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.44, 10), metal);
  stem.position.set(0, 0.24, 0);
  stem.castShadow = true;
  lamp.add(stem);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.25, 10), metal);
  arm.position.set(-0.1, 0.42, 0.02);
  arm.rotation.z = Math.PI / 2.8;
  lamp.add(arm);
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.17, 0.18, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: '#7a5b3b', roughness: 0.7, side: THREE.DoubleSide }),
  );
  shade.position.set(-0.22, 0.38, 0.02);
  shade.rotation.z = 0.18;
  shade.castShadow = true;
  lamp.add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#ffe0b3', emissive: '#ffb463', emissiveIntensity: 5 }),
  );
  bulb.position.set(-0.22, 0.32, 0.02);
  lamp.add(bulb);
  lamp.position.set(1.35, 0.8, -0.94);
  group.add(lamp);

  // floor details
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.3, 14, 1, true), std('#594a3c', 0.97, 0));
  basket.position.set(1.78, 0.15, 1.27);
  basket.castShadow = true;
  group.add(basket);
  for (let i = 0; i < 6; i += 1) {
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.07 + i * 0.006, 8, 6), std(['#786855', '#47504a', '#9a785c'][i % 3], 0.98));
    cloth.position.set(1.78 + (i % 3 - 1) * 0.06, 0.28 + i * 0.02, 1.27 + Math.sin(i) * 0.05);
    cloth.scale.set(1, 0.5, 1);
    group.add(cloth);
  }

  // papers, a spare chair and floor shadows
  for (let i = 0; i < 3; i += 1) {
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), std('#d6c9b4', 0.92));
    paper.rotation.x = -Math.PI / 2;
    paper.rotation.z = i * 0.9;
    paper.position.set(-1.16 + i * 0.06, 0.016, -0.2 + i * 0.08);
    group.add(paper);
  }

  // entry door, set in the front-left return wall. The leaf is angled into the room.
  const door = new THREE.Group();
  door.name = 'entry_door';
  const doorWood = new THREE.MeshStandardMaterial({ map: darkWood, roughness: 0.82 });
  const leaf = rbox(door, [0.78, 1.96, 0.065], doorWood, [0.39, 0.98, 0], 0.01);
  leaf.name = 'door_leaf';
  rbox(door, [0.64, 0.85, 0.07], std('#4a3022', 0.85), [0.39, 1.48, 0.005], 0.01);
  rbox(door, [0.55, 0.52, 0.075], std('#3d281d', 0.86), [0.39, 0.59, 0.005], 0.01);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), std('#b49b6d', 0.32, 0.55));
  knob.position.set(0.72, 1.02, 0.07);
  door.add(knob);
  const jambMat = std('#503524', 0.82);
  rbox(group, [0.16, 2.2, 0.15], jambMat, [-1.93, 1.1, 1.88], 0.01);
  rbox(group, [0.16, 2.2, 0.15], jambMat, [-1.18, 1.1, 1.88], 0.01);
  rbox(group, [0.9, 0.16, 0.15], jambMat, [-1.55, 2.2, 1.88], 0.01);
  door.position.set(-1.93, 0, 1.82);
  door.rotation.y = 0.84;
  group.add(door);

  // small fan on the cubby, adds a moving silhouette in the background
  const wallClock = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 28), std('#2a2320', 0.65));
  wallClock.rotation.x = Math.PI / 2;
  wallClock.position.set(1.55, 2.0, -2.31);
  group.add(wallClock);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.15, 28), std('#ccb998', 0.9));
  clockFace.position.set(1.55, 2.0, -2.295);
  group.add(clockFace);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.1, 0.008), std('#211b17', 0.7));
  hand.position.set(1.55, 2.05, -2.28);
  hand.rotation.z = -0.8;
  group.add(hand);
  const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.075, 0.008), std('#211b17', 0.7));
  hand2.position.set(1.55, 1.98, -2.28);
  hand2.rotation.z = 0.9;
  group.add(hand2);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  const deskRightWorld = new THREE.Vector3(1.66, 0.79, -0.48);
  return {
    group,
    deskRight,
    deskLeft,
    cubby,
    cubbyDoor,
    cubbyAnchor: new THREE.Vector3(-1.78, 0.86, -1.49),
    cubbyShoeAnchor: new THREE.Vector3(-1.78, 0.82, -1.62),
    rohitChair,
    amanChair,
    deskRightAnchor: deskRightWorld,
    lampLightPosition: new THREE.Vector3(1.13, 1.15, -0.94),
    windowLightPosition: new THREE.Vector3(-1.25, 1.85, -2.1),
    shoeBoxHome: new THREE.Vector3(-1.19, 0, -1.38),
    tabletMatHome: new THREE.Vector3(1.22, 0.798, -0.26),
    tabletHome: new THREE.Vector3(1.22, 0.817, -0.26),
    router,
    door,
    floorY: 0,
    setLanguage: (nextLanguage) => {
      coverMat.map?.dispose();
      coverMat.map = notesCover(nextLanguage);
      coverMat.needsUpdate = true;
    },
  };
}
