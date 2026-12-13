import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type CastId = 'leo' | 'aman' | 'rohit';
export type MaterialKey =
  | 'skin'
  | 'skinDeep'
  | 'skinWarm'
  | 'hair'
  | 'hairSoft'
  | 'eyeWhite'
  | 'pupil'
  | 'brow'
  | 'mouth'
  | 'lip'
  | 'shirt'
  | 'shirtAccent'
  | 'tee'
  | 'trouser'
  | 'cuff'
  | 'shoe'
  | 'sole'
  | 'slipper';

export type CharacterRig = {
  id: CastId;
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  head: THREE.Group;
  faceRoot: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  wristL: THREE.Group;
  wristR: THREE.Group;
  handL: THREE.Group;
  handR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  ankleL: THREE.Group;
  ankleR: THREE.Group;
  fingerGroups: THREE.Group[];
  thumbL: THREE.Group;
  thumbR: THREE.Group;
  eyes: {
    lidL: THREE.Group;
    lidR: THREE.Group;
    pupilL: THREE.Mesh;
    pupilR: THREE.Mesh;
    browL: THREE.Group;
    browR: THREE.Group;
    eyeL: THREE.Mesh;
    eyeR: THREE.Mesh;
  };
  mouth: {
    group: THREE.Group;
    cavity: THREE.Mesh;
    upperLip: THREE.Mesh;
    lowerLip: THREE.Mesh;
  };
  nose: THREE.Group;
  materials: Record<MaterialKey, THREE.MeshStandardMaterial>;
};

const M = (
  color: string,
  roughness = 0.78,
  metalness = 0,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {},
) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });

function box(
  parent: THREE.Object3D,
  args: [number, number, number],
  mat: THREE.Material,
  pos: [number, number, number],
  radius = 0.012,
) {
  const [w, h, d] = args;
  const r = Math.min(radius, w / 2.1, h / 2.1, d / 2.1);
  const geo = new RoundedBoxGeometry(w, h, d, 2, Math.max(0.002, r));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function flatBox(
  parent: THREE.Object3D,
  args: [number, number, number],
  mat: THREE.Material,
  pos: [number, number, number],
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...args), mat);
  mesh.position.set(...pos);
  parent.add(mesh);
  return mesh;
}

function groupAt(parent: THREE.Object3D, pos: [number, number, number]) {
  const g = new THREE.Group();
  g.position.set(...pos);
  parent.add(g);
  return g;
}

const skinTone = {
  leo: { skin: '#a66b42', deep: '#855231', warm: '#bd7a4b' },
  aman: { skin: '#8f5837', deep: '#70412b', warm: '#a76a44' },
  rohit: { skin: '#b97b4e', deep: '#8f5a39', warm: '#cc8b59' },
};

const clothing = {
  leo: { shirt: '#29456f', accent: '#1c3154', tee: '#d7c5a5', trouser: '#29292d', shoe: '#252328' },
  aman: { shirt: '#a64e2f', accent: '#7e3822', tee: '#a64e2f', trouser: '#615d43', shoe: '#66503f' },
  rohit: { shirt: '#485c42', accent: '#35462f', tee: '#485c42', trouser: '#a98a63', shoe: '#7b5c42' },
};

function createHair(id: CastId, headPivot: THREE.Group, materials: Record<MaterialKey, THREE.MeshStandardMaterial>) {
  const hair = new THREE.Group();
  hair.name = `${id}_hair`;
  headPivot.add(hair);
  const capHeight = id === 'rohit' ? 0.13 : id === 'leo' ? 0.14 : 0.10;
  // core cap is deliberately oversized so the skull reads as a solid block
  box(hair, [0.475, capHeight * 0.9, 0.40], materials.hair, [0, 0.472, -0.035], 0.042);
  box(hair, [0.45, 0.24, 0.15], materials.hair, [0, 0.34, -0.23], 0.034);
  box(hair, [0.06, 0.28, 0.35], materials.hair, [-0.245, 0.33, -0.025], 0.02);
  box(hair, [0.06, 0.24, 0.30], materials.hair, [0.245, 0.34, -0.08], 0.02);

  if (id === 'leo') {
    // Side-swept architectural fringe: three overlapping, angled masses.
    const sweepA = box(hair, [0.40, 0.085, 0.11], materials.hair, [0.045, 0.455, 0.195], 0.022);
    sweepA.rotation.z = -0.16;
    sweepA.rotation.x = -0.08;
    const sweepB = box(hair, [0.29, 0.08, 0.10], materials.hair, [-0.085, 0.435, 0.205], 0.02);
    sweepB.rotation.z = 0.22;
    const sweepC = box(hair, [0.16, 0.07, 0.08], materials.hair, [-0.205, 0.39, 0.19], 0.018);
    sweepC.rotation.z = 0.46;
    box(hair, [0.06, 0.15, 0.10], materials.hair, [-0.238, 0.24, 0.08], 0.016);
    box(hair, [0.065, 0.13, 0.10], materials.hair, [0.238, 0.245, 0.075], 0.016);
  } else if (id === 'aman') {
    const fringe = box(hair, [0.36, 0.075, 0.14], materials.hair, [-0.015, 0.46, 0.175], 0.02);
    fringe.rotation.z = 0.07;
    box(hair, [0.15, 0.06, 0.085], materials.hairSoft, [0.12, 0.435, 0.225], 0.02);
    box(hair, [0.14, 0.055, 0.08], materials.hairSoft, [-0.15, 0.43, 0.222], 0.02);
    box(hair, [0.065, 0.15, 0.10], materials.hair, [-0.228, 0.235, 0.13], 0.015);
    box(hair, [0.065, 0.13, 0.10], materials.hair, [0.228, 0.24, 0.13], 0.015);
  } else {
    // tousled, separated chunks with the same designed geometry
    const chunks: Array<[number, number, number, number]> = [
      [-0.15, 0.49, -0.04, -0.18],
      [-0.035, 0.515, 0.05, 0.12],
      [0.105, 0.495, -0.015, -0.2],
      [0.2, 0.47, 0.01, 0.28],
    ];
    chunks.forEach(([x, y, z, rz], i) => {
      const c = box(
        hair,
        [0.18 - i * 0.01, 0.10, 0.26],
        i % 2 ? materials.hairSoft : materials.hair,
        [x, y, z],
        0.03,
      );
      c.rotation.z = rz;
      c.rotation.y = i === 2 ? -0.1 : 0.06;
    });
    const front = box(hair, [0.29, 0.065, 0.10], materials.hair, [-0.05, 0.442, 0.175], 0.02);
    front.rotation.z = 0.24;
    box(hair, [0.08, 0.24, 0.13], materials.hair, [-0.232, 0.265, 0.09], 0.02);
    box(hair, [0.08, 0.2, 0.12], materials.hair, [0.232, 0.27, 0.08], 0.02);
  }
  return hair;
}

function createHead(id: CastId, parent: THREE.Object3D, materials: Record<MaterialKey, THREE.MeshStandardMaterial>) {
  const headPivot = groupAt(parent, [0, 0.63, 0]);
  const head = new THREE.Group();
  head.position.set(0, 0.025, 0);
  headPivot.add(head);

  const skull = box(head, [0.47, 0.48, 0.40], materials.skin, [0, 0.255, 0], 0.042);
  skull.name = `${id}_head_shell`;
  // jaw plane, catch light without softening the silhouette
  box(head, [0.34, 0.10, 0.28], materials.skinDeep, [0, 0.075, 0.055], 0.025);

  // modeled ears with interiors
  for (const side of [-1, 1]) {
    const ear = box(head, [0.055, 0.13, 0.11], materials.skin, [side * 0.252, 0.245, -0.006], 0.021);
    ear.rotation.z = side * 0.08;
    flatBox(ear, [0.012, 0.06, 0.046], materials.skinDeep, [side * 0.029, -0.005, 0.018]);
    flatBox(ear, [0.012, 0.035, 0.026], materials.skinWarm, [side * 0.031, 0.025, 0.0]);
  }

  const faceRoot = groupAt(head, [0, 0.275, 0.198]);
  faceRoot.name = `${id}_face`;

  // eye whites recessed into a shallow socket plane
  const eyeGeo = new RoundedBoxGeometry(0.118, 0.088, 0.018, 2, 0.010);
  const eyeL = new THREE.Mesh(eyeGeo, materials.eyeWhite);
  eyeL.position.set(-0.105, 0.018, 0.006);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.105;
  faceRoot.add(eyeL, eyeR);

  const pupilGeo = new RoundedBoxGeometry(0.05, 0.062, 0.018, 2, 0.009);
  const pupilL = new THREE.Mesh(pupilGeo, materials.pupil);
  pupilL.position.set(-0.105, 0.012, 0.023);
  const pupilR = pupilL.clone();
  pupilR.position.x = 0.105;
  faceRoot.add(pupilL, pupilR);

  const lidGeo = new RoundedBoxGeometry(0.126, 0.075, 0.022, 2, 0.01);
  const makeLid = (x: number) => {
    const pivot = groupAt(faceRoot, [x, 0.054, 0.013]);
    const lid = new THREE.Mesh(lidGeo, materials.skin);
    lid.position.y = -0.05;
    lid.castShadow = true;
    pivot.add(lid);
    pivot.scale.y = 0.001;
    return pivot;
  };
  const lidL = makeLid(-0.105);
  const lidR = makeLid(0.105);

  // thick, separate eyebrows (their own pivots for independent acting)
  const browGeo = new RoundedBoxGeometry(0.118, 0.028, 0.03, 2, 0.006);
  const makeBrow = (x: number) => {
    const pivot = groupAt(faceRoot, [x, 0.112, 0.012]);
    const brow = new THREE.Mesh(browGeo, materials.brow);
    brow.position.y = 0;
    brow.rotation.z = x < 0 ? -0.05 : 0.03;
    pivot.add(brow);
    return pivot;
  };
  const browL = makeBrow(-0.108);
  const browR = makeBrow(0.108);

  // nose bridge, tip and nostril geometry
  const nose = groupAt(faceRoot, [0, -0.03, 0.012]);
  box(nose, [0.074, 0.125, 0.075], materials.skinWarm, [0, 0.018, 0.012], 0.018);
  box(nose, [0.06, 0.045, 0.05], materials.skinWarm, [0, -0.04, 0.04], 0.014);
  flatBox(nose, [0.019, 0.014, 0.011], materials.skinDeep, [-0.022, -0.056, 0.064]);
  flatBox(nose, [0.019, 0.014, 0.011], materials.skinDeep, [0.022, -0.056, 0.064]);

  // mouth: a modeled cavity with independently movable lips
  const mouthGroup = groupAt(faceRoot, [0, -0.127, 0.008]);
  const cavity = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.042, 0.021, 2, 0.012), materials.mouth);
  cavity.position.set(0, 0, 0.008);
  const upperLip = new THREE.Mesh(new RoundedBoxGeometry(0.155, 0.018, 0.028, 2, 0.007), materials.lip);
  upperLip.position.set(0, 0.028, 0.012);
  const lowerLip = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.024, 0.03, 2, 0.009), materials.skinWarm);
  lowerLip.position.set(0, -0.023, 0.014);
  mouthGroup.add(cavity, upperLip, lowerLip);
  mouthGroup.scale.y = 0.55;

  createHair(id, headPivot, materials);

  return { headPivot, head, faceRoot, eyeL, eyeR, pupilL, pupilR, lidL, lidR, browL, browR, nose, mouthGroup, cavity, upperLip, lowerLip };
}

function createHand(side: -1 | 1, materials: Record<MaterialKey, THREE.MeshStandardMaterial>) {
  const wrist = new THREE.Group();
  const palm = box(wrist, [0.135, 0.13, 0.085], materials.skin, [0, -0.065, 0.006], 0.018);
  palm.name = side < 0 ? 'left_palm' : 'right_palm';
  const fingerGroups: THREE.Group[] = [];
  const widths = [0.028, 0.03, 0.029, 0.025];
  widths.forEach((w, i) => {
    const pivot = groupAt(wrist, [-0.045 + i * 0.03, -0.128, 0.025]);
    const finger = box(pivot, [w, 0.075 - Math.abs(i - 1) * 0.005, 0.034], materials.skin, [0, -0.037, 0], 0.009);
    finger.name = `${side < 0 ? 'L' : 'R'} finger ${i}`;
    pivot.rotation.x = 0;
    fingerGroups.push(pivot);
  });
  const thumb = groupAt(wrist, [side * -0.084, -0.067, 0.028]);
  const thumbMesh = box(thumb, [0.035, 0.083, 0.038], materials.skin, [side * -0.008, -0.033, 0.008], 0.011);
  thumb.rotation.z = side * 0.55;
  thumb.rotation.x = -0.22;
  thumbMesh.name = `${side < 0 ? 'left' : 'right'}_thumb`;
  return { wrist, fingerGroups, thumb };
}

function shoeFor(id: CastId, materials: Record<MaterialKey, THREE.MeshStandardMaterial>) {
  const g = new THREE.Group();
  if (id === 'aman') {
    // house slipper: open toe, thick footbed
    box(g, [0.17, 0.035, 0.28], materials.sole, [0, 0.018, 0.055], 0.014);
    const strap = box(g, [0.175, 0.035, 0.10], materials.shirt, [0, 0.065, 0.02], 0.012);
    strap.rotation.x = -0.08;
    box(g, [0.07, 0.012, 0.11], materials.cuff, [0, 0.086, 0.035], 0.006);
  } else {
    box(g, [0.15, 0.024, 0.25], materials.sole, [0, 0.014, 0.04], 0.01);
    box(g, [0.145, 0.065, 0.23], materials.shoe, [0, 0.05, 0.04], 0.018);
    const cap = box(g, [0.142, 0.045, 0.09], materials.shoe, [0, 0.058, 0.14], 0.024);
    cap.rotation.x = 0.08;
  }
  return g;
}

export function createCharacter(id: CastId): CharacterRig {
  const tones = skinTone[id];
  const cloth = clothing[id];
  const materials: Record<MaterialKey, THREE.MeshStandardMaterial> = {
    skin: M(tones.skin, 0.72),
    skinDeep: M(tones.deep, 0.82),
    skinWarm: M(tones.warm, 0.75),
    hair: M(id === 'rohit' ? '#2c221b' : '#211d1b', 0.6),
    hairSoft: M(id === 'rohit' ? '#3b2c22' : '#2d2926', 0.64),
    eyeWhite: M('#fffaf0', 0.38, 0, { emissive: '#5a5045', emissiveIntensity: 0.24 }),
    pupil: M('#17110e', 0.4),
    brow: M(id === 'rohit' ? '#2e2119' : '#221a16', 0.64),
    mouth: M('#3c1517', 0.7),
    lip: M(tones.deep, 0.72),
    shirt: M(cloth.shirt, id === 'rohit' ? 0.88 : 0.8),
    shirtAccent: M(cloth.accent, 0.86),
    tee: M(cloth.tee, 0.86),
    trouser: M(cloth.trouser, 0.87),
    cuff: M(id === 'leo' ? '#ded1b8' : id === 'rohit' ? '#53674b' : '#bb8267', 0.88),
    shoe: M(cloth.shoe, id === 'aman' ? 0.72 : 0.48),
    sole: M(id === 'aman' ? '#b9a58d' : '#c8beb0', 0.68),
    slipper: M('#7b6250', 0.7),
  };

  const root = new THREE.Group();
  root.name = `CAST_${id.toUpperCase()}`;
  root.scale.setScalar(0.95);

  const hips = groupAt(root, [0, 0.82, 0]);
  box(hips, [0.36, 0.20, 0.24], materials.trouser, [0, 0.0, 0], 0.028);

  const torso = groupAt(hips, [0, 0.055, 0]);
  const chest = box(
    torso,
    id === 'rohit' ? [0.53, 0.58, 0.30] : [0.49, 0.57, 0.27],
    materials.shirt,
    [0, 0.295, 0],
    0.03,
  );
  chest.name = `${id}_chest`;

  if (id === 'leo') {
    // open cobalt overshirt with cream tee placket and modeled collar
    flatBox(torso, [0.17, 0.5, 0.012], materials.tee, [0, 0.285, 0.14]);
    const lapelL = box(torso, [0.11, 0.25, 0.035], materials.shirtAccent, [-0.105, 0.385, 0.15], 0.016);
    lapelL.rotation.z = -0.18;
    const lapelR = box(torso, [0.11, 0.25, 0.035], materials.shirtAccent, [0.105, 0.385, 0.15], 0.016);
    lapelR.rotation.z = 0.18;
    box(torso, [0.31, 0.055, 0.28], materials.shirt, [0, 0.578, 0.0], 0.016);
    // hem line and pocket
    box(torso, [0.45, 0.032, 0.285], materials.shirtAccent, [0, 0.018, 0], 0.008);
    box(torso, [0.12, 0.08, 0.012], materials.shirtAccent, [0.135, 0.3, 0.143], 0.007);
  } else if (id === 'aman') {
    box(torso, [0.24, 0.04, 0.27], materials.shirtAccent, [0, 0.552, 0], 0.012);
    box(torso, [0.42, 0.05, 0.287], materials.shirtAccent, [0, 0.02, 0], 0.01);
    // small chest pocket
    box(torso, [0.1, 0.085, 0.012], materials.shirtAccent, [-0.125, 0.33, 0.14], 0.006);
  } else {
    // hood mass and drawstrings give Rohit his silhouette
    box(torso, [0.34, 0.20, 0.14], materials.shirtAccent, [0, 0.53, -0.17], 0.035);
    box(torso, [0.26, 0.06, 0.06], materials.cuff, [0, 0.51, -0.10], 0.02);
    for (const side of [-1, 1]) {
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6), materials.cuff);
      string.position.set(side * 0.055, 0.41, 0.158);
      string.castShadow = true;
      torso.add(string);
      const aglet = box(torso, [0.018, 0.035, 0.018], materials.shoe, [side * 0.055, 0.29, 0.158], 0.005);
      aglet.rotation.z = side * 0.03;
    }
    box(torso, [0.34, 0.16, 0.018], materials.shirtAccent, [0, 0.17, 0.153], 0.02);
    box(torso, [0.46, 0.045, 0.30], materials.shirtAccent, [0, 0.02, 0], 0.01);
  }

  box(torso, [0.11, 0.095, 0.11], materials.skin, [0, 0.62, 0], 0.018);
  const face = createHead(id, torso, materials);

  const arms: ReturnType<typeof createHand>[] = [];
  let shoulderL!: THREE.Group;
  let shoulderR!: THREE.Group;
  let elbowL!: THREE.Group;
  let elbowR!: THREE.Group;
  for (const side of [-1, 1] as const) {
    const shoulder = groupAt(torso, [side * 0.3, 0.51, 0]);
    if (side < 0) shoulderL = shoulder;
    else shoulderR = shoulder;
    // shoulder is a separate modeled cap, sleeve and cuff are distinct bands
    box(shoulder, [0.165, 0.17, 0.19], materials.shirt, [0, -0.045, 0], 0.035);
    const upper = id === 'leo' ? materials.shirt : materials.shirt;
    box(shoulder, [0.14, 0.27, 0.155], upper, [0, -0.175, 0], 0.026);
    const elbow = groupAt(shoulder, [0, -0.305, 0]);
    if (side < 0) elbowL = elbow;
    else elbowR = elbow;
    // elbow articulation seam
    box(elbow, [0.125, 0.06, 0.14], id === 'aman' ? materials.skin : materials.shirt, [0, 0, 0], 0.024);
    const fore = id === 'aman' ? materials.skin : materials.shirt;
    box(elbow, [0.115, 0.235, 0.13], fore, [0, -0.13, 0], 0.023);
    if (id !== 'aman') {
      box(elbow, [0.132, 0.045, 0.145], materials.cuff, [0, -0.245, 0], 0.012);
    }
    box(elbow, [0.1, 0.05, 0.11], materials.skin, [0, -0.278, 0], 0.016);
    const hand = createHand(side, materials);
    hand.wrist.position.set(0, -0.29, 0);
    elbow.add(hand.wrist);
    arms.push(hand);
  }
  const leftHand = arms[0];
  const rightHand = arms[1];

  let hipL!: THREE.Group;
  let hipR!: THREE.Group;
  let kneeL!: THREE.Group;
  let kneeR!: THREE.Group;
  let ankleL!: THREE.Group;
  let ankleR!: THREE.Group;
  for (const side of [-1, 1] as const) {
    const hip = groupAt(hips, [side * 0.115, -0.045, 0]);
    if (side < 0) hipL = hip;
    else hipR = hip;
    box(hip, [0.175, 0.36, 0.19], materials.trouser, [0, -0.17, 0], 0.028);
    const knee = groupAt(hip, [0, -0.365, 0]);
    if (side < 0) kneeL = knee;
    else kneeR = knee;
    box(knee, [0.16, 0.055, 0.175], materials.trouser, [0, 0, 0], 0.018);
    box(knee, [0.155, 0.27, 0.17], materials.trouser, [0, -0.15, 0], 0.023);
    const ankle = groupAt(knee, [0, -0.315, 0]);
    if (side < 0) ankleL = ankle;
    else ankleR = ankle;
    // cuff / hem then sock foot
    const cuff = box(ankle, [0.165, 0.06, 0.18], materials.shirtAccent, [0, -0.01, 0], 0.014);
    cuff.rotation.x = 0.02;
    box(ankle, [0.145, 0.075, 0.24], id === 'rohit' ? materials.cuff : materials.shoe, [0, -0.06, 0.055], 0.02);
    if (id !== 'rohit') {
      const shoe = shoeFor(id, materials);
      shoe.position.set(0, -0.098, 0.04);
      ankle.add(shoe);
    }
  }

  const rig: CharacterRig = {
    id,
    root,
    hips,
    torso,
    headPivot: face.headPivot,
    head: face.head,
    faceRoot: face.faceRoot,
    shoulderL,
    shoulderR,
    elbowL,
    elbowR,
    wristL: leftHand.wrist,
    wristR: rightHand.wrist,
    handL: leftHand.wrist,
    handR: rightHand.wrist,
    hipL,
    hipR,
    kneeL,
    kneeR,
    ankleL,
    ankleR,
    fingerGroups: [...leftHand.fingerGroups, ...rightHand.fingerGroups],
    thumbL: leftHand.thumb,
    thumbR: rightHand.thumb,
    eyes: {
      lidL: face.lidL,
      lidR: face.lidR,
      pupilL: face.pupilL,
      pupilR: face.pupilR,
      browL: face.browL,
      browR: face.browR,
      eyeL: face.eyeL,
      eyeR: face.eyeR,
    },
    mouth: {
      group: face.mouthGroup,
      cavity: face.cavity,
      upperLip: face.upperLip,
      lowerLip: face.lowerLip,
    },
    nose: face.nose,
    materials,
  };

  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return rig;
}

export type CharacterPose = {
  rootY?: number;
  bodyY?: number;
  bodyX?: number;
  bodyZ?: number;
  torsoX?: number;
  torsoY?: number;
  torsoZ?: number;
  headX?: number;
  headY?: number;
  headZ?: number;
  shoulderLx?: number;
  shoulderLy?: number;
  shoulderLz?: number;
  shoulderRx?: number;
  shoulderRy?: number;
  shoulderRz?: number;
  elbowLx?: number;
  elbowLz?: number;
  elbowRx?: number;
  elbowRz?: number;
  wristLx?: number;
  wristLz?: number;
  wristRx?: number;
  wristRz?: number;
  hipLx?: number;
  hipLz?: number;
  hipRx?: number;
  hipRz?: number;
  kneeLx?: number;
  kneeRx?: number;
  ankleLx?: number;
  ankleRx?: number;
  gripL?: number;
  gripR?: number;
};

/** Apply absolute local rotation values (radians) — no accumulation, no drift. */
export function applyPose(rig: CharacterRig, p: CharacterPose) {
  const set = (obj: THREE.Object3D, x = 0, y = 0, z = 0) => obj.rotation.set(x, y, z);
  rig.root.position.y = p.rootY ?? 0;
  rig.hips.position.set(p.bodyX ?? 0, 0.82 + (p.bodyY ?? 0), p.bodyZ ?? 0);
  set(rig.torso, p.torsoX ?? 0, p.torsoY ?? 0, p.torsoZ ?? 0);
  set(rig.headPivot, p.headX ?? 0, p.headY ?? 0, p.headZ ?? 0);
  set(rig.shoulderL, p.shoulderLx ?? 0, p.shoulderLy ?? 0, p.shoulderLz ?? 0);
  set(rig.shoulderR, p.shoulderRx ?? 0, p.shoulderRy ?? 0, p.shoulderRz ?? 0);
  set(rig.elbowL, p.elbowLx ?? 0, 0, p.elbowLz ?? 0);
  set(rig.elbowR, p.elbowRx ?? 0, 0, p.elbowRz ?? 0);
  set(rig.wristL, p.wristLx ?? 0, 0, p.wristLz ?? 0);
  set(rig.wristR, p.wristRx ?? 0, 0, p.wristRz ?? 0);
  set(rig.hipL, p.hipLx ?? 0, 0, p.hipLz ?? 0);
  set(rig.hipR, p.hipRx ?? 0, 0, p.hipRz ?? 0);
  set(rig.kneeL, p.kneeLx ?? 0, 0, 0);
  set(rig.kneeR, p.kneeRx ?? 0, 0, 0);
  set(rig.ankleL, p.ankleLx ?? 0, 0, 0);
  set(rig.ankleR, p.ankleRx ?? 0, 0, 0);
  const gripL = p.gripL ?? 0;
  const gripR = p.gripR ?? 0;
  rig.fingerGroups.slice(0, 4).forEach((f) => (f.rotation.x = -gripL * 1.05));
  rig.fingerGroups.slice(4).forEach((f) => (f.rotation.x = -gripR * 1.05));
  rig.thumbL.rotation.x = -gripL * 0.55;
  rig.thumbR.rotation.x = -gripR * 0.55;
}

export type FacePose = {
  blink?: number;
  blinkL?: number;
  blinkR?: number;
  pupilX?: number;
  pupilY?: number;
  pupilLX?: number;
  pupilRX?: number;
  browLY?: number;
  browRY?: number;
  browLR?: number;
  browRR?: number;
  mouthOpen?: number;
  mouthSmile?: number;
  mouthShift?: number;
  mouthTension?: number;
  squint?: number;
};

export function applyFace(rig: CharacterRig, f: FacePose) {
  const blinkL = Math.max(f.blinkL ?? 0, f.blink ?? 0);
  const blinkR = Math.max(f.blinkR ?? 0, f.blink ?? 0);
  rig.eyes.lidL.scale.y = Math.max(0.001, blinkL);
  rig.eyes.lidR.scale.y = Math.max(0.001, blinkR);
  const squint = f.squint ?? 0;
  const px = f.pupilX ?? 0;
  const py = f.pupilY ?? 0;
  rig.eyes.pupilL.position.set(-0.105 + (f.pupilLX ?? px) * 0.022, 0.012 + py * 0.018, 0.023);
  rig.eyes.pupilR.position.set(0.105 + (f.pupilRX ?? px) * 0.022, 0.012 + py * 0.018, 0.023);
  rig.eyes.browL.position.y = 0.112 + (f.browLY ?? 0) * 0.04 - squint * 0.012;
  rig.eyes.browR.position.y = 0.112 + (f.browRY ?? 0) * 0.04 - squint * 0.012;
  rig.eyes.browL.rotation.z = f.browLR ?? -0.05;
  rig.eyes.browR.rotation.z = f.browRR ?? 0.03;
  const open = f.mouthOpen ?? 0.15;
  rig.mouth.group.scale.set(1 + (f.mouthSmile ?? 0) * 0.18, 0.55 + open * 1.8, 1);
  rig.mouth.group.rotation.z = (f.mouthSmile ?? 0) * 0.12 + (f.mouthShift ?? 0) * 0.03;
  rig.mouth.group.position.x = f.mouthShift ?? 0;
  rig.mouth.upperLip.scale.x = 1 + (f.mouthSmile ?? 0) * 0.12;
  rig.mouth.lowerLip.position.y = -0.023 - open * 0.022;
  rig.mouth.cavity.position.y = open * 0.006;
  rig.mouth.cavity.scale.y = 0.7 + open * 1.6 + (f.mouthTension ?? 0) * 0.2;
  rig.nose.rotation.x = (f.mouthTension ?? 0) * 0.02;
}

export const defaultPose: CharacterPose = {
  shoulderLx: 0.02,
  shoulderRx: -0.02,
  shoulderLz: -0.08,
  shoulderRz: 0.08,
  elbowLx: -0.08,
  elbowRx: -0.06,
  hipLx: 0,
  hipRx: 0,
  kneeLx: 0,
  kneeRx: 0,
};
