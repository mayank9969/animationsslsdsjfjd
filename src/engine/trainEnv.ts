import * as THREE from 'three';
import { box, canvasTex, mat } from './avatar';
import { blanketFolded, pillow, suitcase, backpack } from './props';

const V = THREE.Vector3;

export const TRAIN = {
  wallZ: -1.0,
  berthTop: 0.42,
  upperTop: 1.62,
  berthX: [-1.0, 1.0] as [number, number],
  berthZ: [-0.95, -0.2] as [number, number],
  ladderBase: new V(1.3, 0, -0.4),
  ladderTop: new V(1.3, 1.56, -0.5),
  pillowPos: new V(0.74, 0.42, -0.58),
  blanketPos: new V(0.42, 0.42, -0.42),
  sill: new V(-0.3, 0.86, -0.9),
  doorX: 5.2,
};

const steel = () => new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: 0.28, metalness: 0.9 });
const stripeTex = (base: string, line: string, vertical = true) =>
  canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    c.fillStyle = line;
    for (let i = 0; i < 8; i++) vertical ? c.fillRect(i * 8, 0, 1.5, h) : c.fillRect(0, i * 8, w, 1.5);
  }, true);

export function buildTrainEnv() {
  const g = new THREE.Group();
  const b = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, r = 0, parent: THREE.Object3D = g) =>
    box(w, h, d, m, parent, x, y, z, r);

  /* ---------- materials */
  const cream = mat(0xe9dfc6, { roughness: 0.9 });
  const creamDark = mat(0xd9cdb0, { roughness: 0.9 });
  const woodTex = stripeTex('#9c6a3f', '#7f522d');
  woodTex.repeat.set(10, 1);
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.7 });
  const ceilingM = mat(0xf2efe6, { roughness: 0.95 });
  const floorTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#58626d'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { c.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h);
  }, true);
  floorTex.repeat.set(12, 4);
  const floorM = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.75 });
  const blueTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#1f4fa3'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#173f86'; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12);
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.setLineDash([4, 5]); c.lineWidth = 1.5; c.strokeRect(12, 12, w - 24, h - 24);
  }, true);
  blueTex.repeat.set(3, 1);
  const blue = new THREE.MeshStandardMaterial({ map: blueTex, roughness: 0.55 });
  const blueSide = mat(0x1b4590, { roughness: 0.6 });
  const dark = mat(0x2a2d33, { roughness: 0.7 });
  const rubber = mat(0x17181b, { roughness: 0.9 });
  const emissive = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffe2a8, emissiveIntensity: 1.6, roughness: 0.4 });
  const st = steel();
  const L = -3.0,
    R = 5.2,
    FZ = 1.6,
    BZ = -1.0,
    CH = 2.5;

  /* ---------- floor / ceiling / walls */
  b(R - L, 0.05, FZ - BZ, floorM, (L + R) / 2, -0.025, (FZ + BZ) / 2);
  b(R - L, 0.012, 0.9, mat(0x3b4048, { roughness: 1 }), (L + R) / 2, 0.003, 0.5); // aisle runner
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(R - L, FZ - BZ), ceilingM);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set((L + R) / 2, CH, (FZ + BZ) / 2);
  ceil.receiveShadow = true;
  g.add(ceil);
  // back (window) wall
  const wt = 0.12,
    wz = BZ - wt / 2;
  b(R - L, 0.85, wt, cream, (L + R) / 2, 0.425, wz);
  b(R - L, 0.48, 0.02, wood, (L + R) / 2, 0.24, BZ + 0.005); // laminate dado
  b(-0.5 - L, CH - 0.85, wt, cream, (L - 0.5) / 2, 0.85 + (CH - 0.85) / 2, wz);
  b(2.4 - 0.5, CH - 0.85, wt, cream, (2.4 + 0.5) / 2, 0.85 + (CH - 0.85) / 2, wz);
  b(R - 3.4, CH - 0.85, wt, cream, (R + 3.4) / 2, 0.85 + (CH - 0.85) / 2, wz);
  b(1.0, CH - 1.45, wt, cream, 2.9, 1.45 + (CH - 1.45) / 2, wz);
  b(1.0, CH - 1.45, wt, cream, 0, 1.45 + (CH - 1.45) / 2, wz);
  // left end wall + right end wall with door opening
  b(0.12, CH, FZ - BZ, creamDark, L - 0.06, CH / 2, (FZ + BZ) / 2);
  const endX = R + 0.06;
  b(0.12, CH, 1.1, cream, endX, CH / 2, BZ + 0.55);
  b(0.12, CH, 0.6, cream, endX, CH / 2, FZ - 0.3);
  b(0.12, CH - 2.15, 0.9, cream, endX, 2.15 + (CH - 2.15) / 2, 0.55);
  // far wall (single sided, faces -z, invisible from outside the set)
  const far = new THREE.Mesh(new THREE.PlaneGeometry(R - L, CH), cream);
  far.rotation.y = Math.PI;
  far.position.set((L + R) / 2, CH / 2, FZ);
  far.receiveShadow = true;
  g.add(far);
  const farDado = new THREE.Mesh(new THREE.PlaneGeometry(R - L, 0.48), wood);
  farDado.rotation.y = Math.PI;
  farDado.position.set((L + R) / 2, 0.24, FZ - 0.01);
  g.add(farDado);
  // door frame + glass + vestibule glow
  b(0.05, 2.15, 0.06, st, R - 0.02, 1.075, 0.08);
  b(0.05, 2.15, 0.06, st, R - 0.02, 1.075, 1.02);
  b(0.05, 0.06, 0.98, st, R - 0.02, 2.15, 0.55);
  const vest = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8), new THREE.MeshBasicMaterial({ color: 0xdfeeff }));
  vest.rotation.y = -Math.PI / 2;
  vest.position.set(R + 1.4, 1.2, 0.55);
  g.add(vest);
  b(1.4, 0.04, 2.6, mat(0x777c82), R + 0.7, -0.02, 0.5); // vestibule floor
  // coach number sign above the door and on the door pillar
  const bTex = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#0e2a5c'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#fff'; c.font = 'bold 84px sans-serif'; c.textAlign = 'center'; c.fillText('B3', w / 2, 94);
  });
  const bSign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: bTex, emissive: 0x335577, emissiveMap: bTex, emissiveIntensity: 0.4 }));
  bSign.rotation.y = -Math.PI / 2;
  bSign.position.set(R - 0.005, 2.33, 0.55);
  g.add(bSign);
  const door3AC = canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = '#f2efe6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a3d7c'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('COACH B3 · 3 AC', w / 2, 44);
  });
  const dSign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.15), new THREE.MeshStandardMaterial({ map: door3AC }));
  dSign.rotation.y = -Math.PI / 2;
  dSign.position.set(R - 0.005, 1.95, 1.4);
  g.add(dSign);

  /* ---------- window (metal frame, glass, curtains, rail) */
  const curtains: THREE.Mesh[] = [];
  const curtainTex = canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = '#2f6aa8'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.07)'; c.fillRect(i * 8, 0, 8, h); }
    c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(0, h - 6, w, 6);
  }, true);
  const curtainM = new THREE.MeshStandardMaterial({ map: curtainTex, roughness: 1, side: THREE.DoubleSide });
  const makeWindow = (cx: number) => {
  b(1.1, 0.06, 0.16, st, cx, 0.88, BZ + 0.01); // sill
  const frame = (w: number, h: number, d: number, x: number, y: number) => b(w, h, d, st, cx + x, y, BZ - 0.01);
  frame(1.12, 0.05, 0.08, 0, 0.88);
  frame(1.12, 0.05, 0.08, 0, 1.45);
  frame(0.05, 0.62, 0.08, -0.54, 1.165);
  frame(0.05, 0.62, 0.08, 0.54, 1.165);
  frame(0.04, 0.58, 0.07, 0, 1.165);
  frame(1.0, 0.03, 0.07, 0, 1.2);
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 0.58),
    new THREE.MeshStandardMaterial({ color: 0xbfe3f2, transparent: true, opacity: 0.1, roughness: 0.05, depthWrite: false })
  );
  glass.position.set(cx, 1.165, BZ - 0.03);
  g.add(glass);
  // curtain rail + curtains
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 10), st);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(cx, 1.5, BZ + 0.1);
  g.add(rail);
  for (const [x, w] of [[-0.66, 0.26], [0.66, 0.26]] as const) {
    const piv = new THREE.Group();
    piv.position.set(cx + x, 1.49, BZ + 0.12);
    g.add(piv);
    const m = box(w, 0.72, 0.035, curtainM, piv, 0, -0.36, 0, 0.012);
    curtains.push(m);
    for (let i = 0; i < 6; i++) box(0.014, 0.018, 0.02, st, piv, -w / 2 + (i + 0.5) * (w / 6), 0.0, 0.0, 0);
  }
  };
  makeWindow(0);
  makeWindow(2.9);
  // water bottle + small window notice
  const bottle = new THREE.Group();
  bottle.position.set(0.3, 0.91, BZ + 0.1);
  const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), new THREE.MeshStandardMaterial({ color: 0xaee2f5, transparent: true, opacity: 0.7, roughness: 0.2 }));
  bm.position.y = 0.1; bm.castShadow = true; bottle.add(bm);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), mat(0x2f6aa8)); cap.position.y = 0.215; bottle.add(cap);
  g.add(bottle);

  /* ---------- lower berth (seat 24) */
  const bx0 = TRAIN.berthX[0],
    bx1 = TRAIN.berthX[1];
  const bd = TRAIN.berthZ[1] - TRAIN.berthZ[0];
  const bzc = (TRAIN.berthZ[0] + TRAIN.berthZ[1]) / 2;
  const bw = bx1 - bx0;
  b(bw, 0.05, bd, dark, 0, 0.345, bzc); // plywood base
  const cushion = box(bw - 0.02, 0.055, bd - 0.02, [blueSide, blueSide, blue, blueSide, blueSide, blueSide], g, 0, 0.3925 + 0.0, bzc, 0.02);
  cushion.position.y = 0.39;
  // end panels + legs + front rail (open underneath to show luggage)
  b(0.05, 0.34, bd, dark, bx0 + 0.03, 0.17, bzc);
  b(0.05, 0.34, bd, dark, bx1 - 0.03, 0.17, bzc);
  b(bw, 0.05, 0.03, st, 0, 0.33, TRAIN.berthZ[1] - 0.005); // steel front edge
  // under-berth luggage
  const bag = box(0.7, 0.26, 0.4, mat(0x4a4f5a), g, 0.1, 0.14, -0.62, 0.05);
  box(0.12, 0.03, 0.03, st, g, 0.1, 0.28, -0.4, 0.01);
  void bag;
  const sandals = new THREE.Group();
  for (const s of [0, 1]) {
    box(0.1, 0.025, 0.28, mat(0x5a3a22), sandals, s * 0.15, 0.0125, 0, 0.008);
    box(0.08, 0.02, 0.06, mat(0x8a5a30), sandals, s * 0.15, 0.03, 0.04, 0.008);
  }
  sandals.position.set(-0.45, 0.0, -0.38);
  sandals.rotation.y = 0.5;
  g.add(sandals);
  // pillow + blanket
  const pil = pillow(0.46, 0.36, 0.11);
  pil.position.copy(TRAIN.pillowPos);
  g.add(pil);
  const blk = blanketFolded(0.42, 0.34);
  blk.position.copy(TRAIN.blanketPos);
  g.add(blk);

  /* ---------- upper berth + chains */
  const ut = TRAIN.upperTop;
  b(bw, 0.05, bd, dark, 0, ut - 0.07, bzc);
  box(bw - 0.02, 0.055, bd - 0.02, [blueSide, blueSide, blue, blueSide, blueSide, blueSide], g, 0, ut - 0.0275, bzc, 0.02);
  b(bw, 0.06, 0.03, st, 0, ut - 0.07, TRAIN.berthZ[1] - 0.005);
  for (const x of [bx0 + 0.04, bx1 - 0.04]) {
    b(0.012, 0.9, 0.012, st, x, ut + 0.4, TRAIN.berthZ[1] - 0.01);
    b(0.012, 0.9, 0.012, st, x, ut + 0.4, TRAIN.berthZ[0] + 0.01);
  }
  const upPillow = pillow(0.44, 0.3, 0.09, 0xe6edf5);
  upPillow.position.set(0.72, ut, -0.55);
  g.add(upPillow);
  // reading light pods on the wall
  for (const x of [-0.78, 0.78]) {
    b(0.1, 0.05, 0.05, dark, x, 1.38, BZ + 0.04);
    b(0.06, 0.02, 0.04, emissive, x, 1.35, BZ + 0.06);
  }
  // number plates
  const plate = (txt: string, sub: string, x: number, y: number) => {
    const t = canvasTex(128, 80, (c, w, h) => {
      c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#223'; c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6);
      c.fillStyle = '#10213f'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.fillText(txt, w / 2, 56);
      c.font = 'bold 13px sans-serif'; c.fillText(sub, w / 2, 74);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    m.position.set(x, y, BZ + 0.015);
    g.add(m);
    return m;
  };
  const plate24 = plate('24', 'LOWER', -0.78, 1.12);
  plate('B3', 'COACH', 0.78, 1.12);
  plate('24', 'LB · B3', -0.9, 0.62).scale.setScalar(0.7);

  /* ---------- ladder (narrow stainless) */
  const lb = TRAIN.ladderBase,
    lt = TRAIN.ladderTop;
  const ladder = new THREE.Group();
  const axis = lt.clone().sub(lb);
  const len = axis.length();
  for (const dx of [-0.13, 0.13]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, len, 10), st);
    const mid = lb.clone().add(lt).multiplyScalar(0.5).add(new V(dx, 0, 0));
    r.position.copy(mid);
    r.quaternion.setFromUnitVectors(new V(0, 1, 0), axis.clone().normalize());
    r.castShadow = true;
    ladder.add(r);
  }
  const rungs: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i++) {
    const f = 0.12 + i * 0.165;
    const p = lb.clone().lerp(lt, f);
    rungs.push(p);
    const rg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), st);
    rg.rotation.z = Math.PI / 2;
    rg.position.copy(p);
    rg.castShadow = true;
    ladder.add(rg);
  }
  box(0.34, 0.03, 0.06, st, ladder, lt.x, lt.y + 0.02, lt.z - 0.03, 0.005); // hook
  g.add(ladder);

  /* ---------- ceiling: lights, AC ducts and vents */
  const lights: THREE.Vector3[] = [];
  for (const x of [-1.6, 0.4, 2.4, 4.3]) {
    b(1.0, 0.025, 0.16, st, x, CH - 0.013, 0.25);
    b(0.92, 0.012, 0.12, emissive, x, CH - 0.03, 0.25);
    lights.push(new V(x, CH - 0.1, 0.25));
  }
  b(R - L, 0.07, 0.34, creamDark, (L + R) / 2, CH - 0.035, 0.85); // AC duct
  for (let i = 0; i < 11; i++) {
    b(0.5, 0.01, 0.2, rubber, -2.4 + i * 0.95, CH - 0.073, 0.85);
    for (let k = 0; k < 4; k++) b(0.5, 0.004, 0.018, mat(0x777b82), -2.4 + i * 0.95, CH - 0.08, 0.78 + k * 0.045);
  }
  // little round vents above the berth
  for (const x of [-0.4, 0.4]) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 16), dark);
    v.position.set(x, CH - 0.01, -0.6);
    g.add(v);
  }

  /* ---------- luggage area + wall details */
  const lug = new THREE.Group();
  g.add(lug);
  const bigBag = box(0.55, 0.7, 0.3, mat(0x2d6a55), lug, 1.9, 0.35, BZ + 0.2, 0.05);
  bigBag.rotation.y = 0.05;
  box(0.7, 0.35, 0.38, mat(0x6b4a2a), lug, 2.45, 0.18, BZ + 0.24, 0.04);
  const bp = backpack(0xc0762a);
  bp.position.set(1.6, 0.0, BZ + 0.18);
  bp.rotation.y = -0.3;
  lug.add(bp);
  // steel luggage rail + chain on the wall
  b(1.2, 0.025, 0.04, st, 2.1, 0.95, BZ + 0.03);
  // extinguisher near door
  const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 14), mat(0xc0272d, { roughness: 0.4 }));
  ext.position.set(4.6, 0.75, BZ + 0.1);
  ext.castShadow = true;
  g.add(ext);
  b(0.05, 0.06, 0.05, rubber, 4.6, 0.98, BZ + 0.1);
  // notice board on far wall + windows on far wall
  for (const x of [2.8, 4.3]) {
    b(1.0, 0.6, 0.04, st, x, 1.3, FZ - 0.03);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ color: 0xa9d5ee }));
    sky.rotation.y = Math.PI;
    sky.position.set(x, 1.3, FZ - 0.055);
    g.add(sky);
  }
  // opposite side berth set (far wall) so the corridor reads as a real coach
  for (const bx of [3.7]) {
    b(1.9, 0.05, 0.75, dark, bx, 0.345, FZ - 0.4);
    box(1.88, 0.055, 0.73, [blueSide, blueSide, blue, blueSide, blueSide, blueSide], g, bx, 0.39, FZ - 0.4, 0.02);
    box(1.88, 0.055, 0.73, [blueSide, blueSide, blue, blueSide, blueSide, blueSide], g, bx, 1.59, FZ - 0.4, 0.02);
    b(1.9, 0.05, 0.75, dark, bx, 1.52, FZ - 0.4);
    b(0.05, 0.34, 0.75, dark, bx - 0.93, 0.17, FZ - 0.4);
    b(0.05, 0.34, 0.75, dark, bx + 0.93, 0.17, FZ - 0.4);
  }
  // opposite: wall-mounted fold-up table
  b(0.6, 0.03, 0.4, wood, 0.0, 0.78, BZ + 0.2);

  /* ---------- lighting rig */
  const hemi = new THREE.HemisphereLight(0xfff1dc, 0x8a7f72, 1.05);
  g.add(hemi);
  const spot = new THREE.SpotLight(0xffe2b8, 95, 9, 0.9, 0.9, 1.6);
  spot.position.set(0.9, 2.35, 1.2);
  spot.target.position.set(0.0, 0.5, -0.5);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  spot.shadow.radius = 5;
  g.add(spot, spot.target);
  const warm: THREE.PointLight[] = [];
  for (const p of lights) {
    const pl = new THREE.PointLight(0xffd9a0, 5.5, 5.5, 1.6);
    pl.position.copy(p);
    g.add(pl);
    warm.push(pl);
  }
  const fill = new THREE.DirectionalLight(0xcfe3ff, 0.65);
  fill.position.set(2.5, 2, 4);
  g.add(fill);

  return { group: g, curtains, ladder, rungs, pillow: pil, blanket: blk, plate24, sandals, bottle, lights: { spot, warm, hemi, fill } };
}

/* ====================================================================== scenery + platform */
export function buildScenery() {
  const g = new THREE.Group();
  const layers: { m: THREE.Mesh; tex: THREE.CanvasTexture; f: number; w: number }[] = [];
  const mk = (z: number, w: number, h: number, y: number, f: number, rep: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, transparent = true) => {
    const tex = canvasTex(1024, 256, draw, true);
    tex.repeat.set(rep, 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent, depthWrite: false, fog: false }));
    m.position.set(0.2, y, z);
    g.add(m);
    layers.push({ m, tex, f, w: w / rep });
  };
  // sky
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 14),
    new THREE.MeshBasicMaterial({ map: canvasTex(8, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6db3e8'); gr.addColorStop(0.7, '#cfe9f5'); gr.addColorStop(1, '#f3ead1'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }) })
  );
  sky.position.set(0, 3.5, -16);
  g.add(sky);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
  sun.position.set(-4, 5.2, -15.5);
  g.add(sun);
  mk(-13, 40, 6, 1.4, 0.015, 2, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#8fb3a3';
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) c.lineTo(x, h * 0.55 - Math.sin(x / w * Math.PI * 4) * 30 - Math.sin(x / 37) * 8);
    c.lineTo(w, h); c.fill();
  });
  mk(-8, 30, 3.6, 0.6, 0.05, 3, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#5f9a63';
    c.fillRect(0, h * 0.82, w, h * 0.18);
    for (let i = 0; i < 14; i++) {
      const x = (i + 0.5) * (w / 14) + Math.sin(i * 3.3) * 14, s = 34 + (i % 3) * 14;
      c.fillStyle = '#6d4a2c'; c.fillRect(x - 3, h * 0.82 - 18, 6, 22);
      c.fillStyle = i % 2 ? '#3f8a4b' : '#4c9a54';
      c.beginPath(); c.moveTo(x - s * 0.5, h * 0.82 - 14); c.lineTo(x, h * 0.82 - 14 - s * 1.3); c.lineTo(x + s * 0.5, h * 0.82 - 14); c.fill();
    }
  });
  mk(-4.2, 22, 2.8, 0.45, 0.2, 2, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#c9b27a'; c.fillRect(0, h * 0.78, w, h * 0.22);
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.5) * (w / 4);
      c.fillStyle = '#5a4630'; c.fillRect(x - 5, 10, 10, h);
      c.fillRect(x - 40, 30, 80, 6); c.fillRect(x - 34, 52, 68, 5);
      c.fillStyle = '#e8e2d0'; for (const dx of [-36, -18, 18, 36]) c.fillRect(x + dx - 3, 24, 6, 8);
    }
    c.fillStyle = '#7a8f55'; for (let i = 0; i < 20; i++) c.fillRect(i * 52 + 6, h * 0.78 - 8, 30, 8);
  });
  return {
    group: g,
    update(s: number) {
      for (const l of layers) l.tex.offset.x = (s * l.f) / l.w;
    },
    setVisible(v: boolean) { g.visible = v; },
  };
}

export function buildPlatform() {
  const g = new THREE.Group();
  const st = steel();
  const slab = mat(0x9a9a94, { roughness: 0.95 });
  const top = -0.35;
  box(40, 0.4, 5.2, slab, g, 0, top - 0.2, -4.7, 0);
  box(40, 0.05, 0.14, mat(0xf0c419), g, 0, top + 0.026, -2.2, 0); // yellow safety line
  box(40, 0.3, 0.06, mat(0x6a6a66), g, 0, top - 0.05, -2.05, 0);
  // track bed + rails
  box(40, 0.25, 1.4, mat(0x6e675c, { roughness: 1 }), g, 0, -0.62, -1.4, 0);
  for (const z of [-1.7, -1.1]) box(40, 0.07, 0.06, mat(0x9aa0a8, { metalness: 0.6, roughness: 0.4 }), g, 0, -0.45, z, 0);
  for (let i = -20; i < 20; i++) box(0.18, 0.05, 1.1, mat(0x5a4a3a), g, i * 0.65, -0.48, -1.4, 0);
  // back wall of the platform + posters
  box(40, 3.2, 0.2, mat(0xd8cdb0), g, 0, 1.2, -7.4, 0);
  box(40, 0.9, 0.22, mat(0x9b3a2c), g, 0, -0.1, -7.3, 0);
  // canopy
  box(40, 0.15, 3.2, mat(0x56606b), g, 0, 3.3, -3.7, 0);
  for (let x = -18; x <= 18; x += 6) {
    box(0.18, 3.5, 0.18, mat(0x3b4350), g, x, 1.4, -2.7, 0);
    box(0.4, 0.4, 0.4, mat(0x3b4350), g, x, -0.2, -2.7, 0);
  }
  // station boards
  const sign = (x: number, y: number, z: number, ry = 0) => {
    const t = canvasTex(512, 128, (c, w, h) => {
      c.fillStyle = '#f2c500'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#111'; c.lineWidth = 6; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = '#111'; c.font = 'bold 68px sans-serif'; c.textAlign = 'center'; c.fillText('RAMPUR JN', w / 2, 80);
      c.font = 'bold 22px sans-serif'; c.fillText('रामपुर जं.   ·   PLATFORM 2', w / 2, 112);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), new THREE.MeshStandardMaterial({ map: t, emissive: 0x443300, emissiveMap: t, emissiveIntensity: 0.3 }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    g.add(m);
  };
  sign(-3, 2.7, -2.82);
  sign(5, 2.7, -2.82);
  // samosa stall (the flashback target)
  const stall = new THREE.Group();
  stall.position.set(4.2, top, -5.4);
  g.add(stall);
  box(2.2, 0.9, 0.9, mat(0xb4472c), stall, 0, 0.45, 0, 0.02);
  box(2.3, 0.08, 1.0, mat(0xe9d9b5), stall, 0, 0.94, 0, 0.01);
  for (const x of [-1.05, 1.05]) box(0.07, 1.6, 0.07, st, stall, x, 1.7, 0.4, 0);
  const awn = canvasTex(256, 64, (c, _w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#d93a2b'; c.fillRect(i * 32, 0, 32, h); } });
  const aw = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.3), new THREE.MeshStandardMaterial({ map: awn }));
  aw.position.set(0, 2.5, 0.35);
  aw.rotation.x = 0.18;
  stall.add(aw);
  const sTex = canvasTex(256, 96, (c, w, h) => {
    c.fillStyle = '#fff3c4'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3260f'; c.font = 'bold 52px sans-serif'; c.textAlign = 'center'; c.fillText('SAMOSA', w / 2, 62);
    c.font = 'bold 16px sans-serif'; c.fillStyle = '#333'; c.fillText('GARAM · ₹15', w / 2, 86);
  });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), new THREE.MeshStandardMaterial({ map: sTex, emissive: 0x332200, emissiveMap: sTex, emissiveIntensity: 0.4 }));
  sg.position.set(0, 2.0, 0.52);
  stall.add(sg);
  const kad = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.16, 20), mat(0x1c1c1c, { metalness: 0.6, roughness: 0.5 }));
  kad.position.set(-0.5, 1.04, 0.05);
  stall.add(kad);
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 3), mat(0xd89a3a));
    s.rotation.x = Math.PI / 2; s.position.set(0.3 + (i % 3) * 0.2, 1.05 + Math.floor(i / 3) * 0.05, 0.1);
    stall.add(s);
  }
  // benches + lamp posts + bins
  for (const x of [-9, -1, 9]) {
    box(1.6, 0.08, 0.5, mat(0x7a4b28), g, x, top + 0.45, -6.4, 0.01);
    box(1.6, 0.4, 0.06, mat(0x7a4b28), g, x, top + 0.75, -6.62, 0.01);
    for (const dx of [-0.7, 0.7]) box(0.06, 0.45, 0.4, st, g, x + dx, top + 0.22, -6.4, 0);
  }
  for (const x of [-6, 2, 11]) {
    box(0.07, 3.0, 0.07, mat(0x30343a), g, x, top + 1.5, -3.0, 0);
    box(0.5, 0.1, 0.2, new THREE.MeshStandardMaterial({ color: 0xfff1c4, emissive: 0xffe8a0, emissiveIntensity: 1.4 }), g, x, top + 3.0, -3.0, 0);
  }
  // clock
  const clk = new THREE.Mesh(new THREE.CircleGeometry(0.35, 28), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 6; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 22); c.moveTo(64, 64); c.lineTo(92, 74); c.stroke(); }) }));
  clk.position.set(1, 2.4, -2.8);
  g.add(clk);
  const suit = suitcase();
  suit.scale.setScalar(0.8);
  suit.position.set(-5, top, -4.2);
  suit.rotation.y = 0.5;
  g.add(suit);
  return g;
}
