import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  moneyTexture,
  phoneScreen,
  type MoneyDenomination,
  routerLabel,
  shoeBoxLabel,
  shoeSticker,
} from './textures';
import { characterName, type Language } from '../lib/dialogue';

const std = (color: string, roughness = 0.7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

function rbox(
  parent: THREE.Object3D,
  size: [number, number, number],
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  radius = 0.01,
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

function screenMaterial(tex: THREE.Texture, strength = 0.45) {
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: tex,
    emissiveIntensity: strength,
    roughness: 0.32,
    metalness: 0,
  });
}

export type PhoneProp = {
  group: THREE.Group;
  screen: THREE.Mesh;
  setKind: (kind: 'wifi' | 'offer') => void;
  setLanguage: (language: Language) => void;
};

export function createPhone(kind: 'wifi' | 'offer', language: Language = 'hinglish'): PhoneProp {
  const group = new THREE.Group();
  group.name = kind === 'wifi' ? 'aman_phone' : 'leo_phone';
  const dark = std('#171718', 0.42, 0.25);
  rbox(group, [0.092, 0.192, 0.013], dark, [0, 0, 0], 0.018);
  const bezel = std('#2b2a29', 0.35, 0.4);
  rbox(group, [0.083, 0.182, 0.002], bezel, [0, 0, 0.0075], 0.013);
  let currentKind = kind;
  let currentLanguage = language;
  const tex = phoneScreen(kind, language);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.079, 0.165), screenMaterial(tex, 0.55));
  screen.position.set(0, 0, 0.0092);
  group.add(screen);
  const cameraBump = rbox(group, [0.027, 0.027, 0.004], std('#090909', 0.3), [-0.018, 0.07, -0.009], 0.008);
  cameraBump.rotation.z = 0.1;
  group.userData.type = 'phone';
  const updateScreen = () => {
    const next = phoneScreen(currentKind, currentLanguage);
    const material = screen.material as THREE.MeshStandardMaterial;
    material.map?.dispose();
    material.map = next;
    material.emissiveMap = next;
    material.needsUpdate = true;
  };
  return {
    group,
    screen,
    setKind: (kindNext) => {
      currentKind = kindNext;
      updateScreen();
    },
    setLanguage: (languageNext) => {
      currentLanguage = languageNext;
      updateScreen();
    },
  };
}

export type TabletProp = {
  group: THREE.Group;
  screen: THREE.Mesh;
  setLanguage: (language: Language) => void;
};

function tabletScreenTexture(language: Language) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 342;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 342);
  grad.addColorStop(0, '#16253a');
  grad.addColorStop(0.55, '#2f3b46');
  grad.addColorStop(1, '#704a30');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 342);
  g.fillStyle = 'rgba(255,255,255,.08)';
  g.beginPath();
  g.arc(398, 86, 145, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f5efe2';
  g.font = '300 82px system-ui, sans-serif';
  g.fillText('21:14', 28, 93);
  g.font = '600 19px system-ui, sans-serif';
  g.fillStyle = 'rgba(250,242,226,.75)';
  g.fillText('MONDAY  ·  4B', 31, 127);
  g.fillStyle = 'rgba(255,255,255,.08)';
  g.beginPath();
  g.roundRect(26, 178, 354, 80, 18);
  g.fill();
  g.fillStyle = '#f4eee1';
  g.font = '500 18px system-ui, sans-serif';
  g.fillText(language === 'english' ? 'ADAM’S TABLET' : 'AMAN’S TABLET', 46, 211);
  g.fillStyle = 'rgba(245,239,226,.62)';
  g.font = '400 15px system-ui, sans-serif';
  g.fillText('Not for resale', 46, 236);
  g.fillStyle = 'rgba(255,255,255,.48)';
  g.font = '500 16px system-ui, sans-serif';
  g.fillText('study notes / 34%', 30, 314);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTablet(language: Language = 'hinglish'): TabletProp {
  const group = new THREE.Group();
  group.name = 'aman_tablet';
  const aluminum = std('#393b3d', 0.34, 0.62);
  const body = rbox(group, [0.47, 0.325, 0.019], aluminum, [0, 0, 0], 0.018);
  body.name = 'tablet_body';
  const inner = std('#080a0c', 0.38);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.438, 0.292), inner);
  screen.position.z = 0.0105;
  group.add(screen);
  const faceMaterial = screenMaterial(tabletScreenTexture(language), 0.6);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.287), faceMaterial);
  face.position.z = 0.011;
  group.add(face);
  const lip = rbox(group, [0.475, 0.33, 0.008], std('#1a1b1c', 0.38, 0.3), [0, 0, -0.014], 0.02);
  lip.name = 'tablet_bezel';
  group.userData.type = 'tablet';
  let currentLanguage = language;
  return {
    group,
    screen: face,
    setLanguage: (nextLanguage) => {
      if (nextLanguage === currentLanguage) return;
      currentLanguage = nextLanguage;
      faceMaterial.map?.dispose();
      const nextTexture = tabletScreenTexture(nextLanguage);
      faceMaterial.map = nextTexture;
      faceMaterial.emissiveMap = nextTexture;
      faceMaterial.needsUpdate = true;
    },
  };
}

export type MoneyNote = THREE.Group & {
  setValue: (value: MoneyDenomination, language: Language) => void;
};

function noteEdgeColor(value: MoneyDenomination, language: Language) {
  if (language === 'english') return value === 50 ? '#5b6570' : value === 10 ? '#697451' : '#76634a';
  return value >= 1000 ? '#b7798b' : value === 500 ? '#8c8964' : value === 200 ? '#c2a449' : '#9f86ad';
}

export function createNote(value: MoneyDenomination, language: Language = 'hinglish'): MoneyNote {
  const group = new THREE.Group() as MoneyNote;
  group.name = `note_${language}_${value}`;
  const tex = moneyTexture(value, language);
  const paperMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
  const edgeMat = std(noteEdgeColor(value, language), 0.88);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.078, 0.0035), edgeMat);
  group.add(edge);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.164, 0.0775), paperMat);
  face.position.z = 0.0022;
  group.add(face);
  const back = face.clone();
  back.position.z = -0.0022;
  back.rotation.y = Math.PI;
  group.add(back);
  group.userData.type = 'note';
  group.userData.value = value;
  group.userData.language = language;
  group.setValue = (nextValue, nextLanguage) => {
    paperMat.map?.dispose();
    paperMat.map = moneyTexture(nextValue, nextLanguage);
    paperMat.needsUpdate = true;
    edgeMat.color.set(noteEdgeColor(nextValue, nextLanguage));
    group.name = `note_${nextLanguage}_${nextValue}`;
    group.userData.value = nextValue;
    group.userData.language = nextLanguage;
  };
  return group;
}

export type SneakerProp = {
  group: THREE.Group;
  side: 'L' | 'R';
};

export function createSneaker(side: 'L' | 'R'): SneakerProp {
  const group = new THREE.Group();
  group.name = `red_high_top_${side}`;
  const red = std('#a92e2b', 0.43);
  const redDark = std('#741e1e', 0.48);
  const white = std('#d9d0bf', 0.6);
  const rubber = std('#e7dfcd', 0.72);
  const cream = std('#c5ae8c', 0.82);
  const dark = std('#261b1a', 0.66);

  // Outsole with separate heel and forefoot contact surfaces
  rbox(group, [0.19, 0.037, 0.39], rubber, [0, 0.019, 0.025], 0.035);
  rbox(group, [0.185, 0.025, 0.27], white, [0, 0.048, 0.06], 0.028);
  rbox(group, [0.18, 0.018, 0.09], redDark, [0, 0.064, -0.13], 0.018);
  // tread blocks read in a low insert
  for (let i = 0; i < 5; i += 1) {
    rbox(group, [0.17, 0.01, 0.027], white, [0, 0.004, -0.13 + i * 0.075], 0.004);
  }

  // red upper, toe cap and quarter panels
  rbox(group, [0.172, 0.095, 0.33], red, [0, 0.108, 0.025], 0.034);
  const toe = rbox(group, [0.166, 0.078, 0.115], red, [0, 0.108, 0.195], 0.03);
  toe.rotation.x = 0.09;
  rbox(group, [0.16, 0.055, 0.08], white, [0, 0.07, 0.205], 0.022);
  rbox(group, [0.187, 0.045, 0.13], white, [0, 0.06, -0.13], 0.022);
  // high-top ankle collar
  rbox(group, [0.178, 0.18, 0.135], red, [0, 0.19, -0.09], 0.032);
  rbox(group, [0.178, 0.048, 0.142], redDark, [0, 0.275, -0.09], 0.022);
  // heel opening with a dark interior
  const opening = rbox(group, [0.11, 0.012, 0.09], dark, [0, 0.296, -0.075], 0.014);
  opening.rotation.z = 0;
  // tongue, raised and angled
  const tongue = rbox(group, [0.1, 0.15, 0.036], redDark, [0, 0.22, 0.055], 0.025);
  tongue.rotation.x = -0.21;
  rbox(group, [0.075, 0.052, 0.018], cream, [0, 0.257, 0.088], 0.014);
  // laces: deliberately loose loops over the instep
  const laceMat = new THREE.MeshStandardMaterial({ color: '#d8c8ab', roughness: 0.82 });
  for (let i = 0; i < 4; i += 1) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.085, 0.2 - i * 0.005, 0.04 + i * 0.03),
      new THREE.Vector3(-0.035, 0.235, 0.055 + i * 0.03),
      new THREE.Vector3(0.035, 0.235, 0.055 + i * 0.03),
      new THREE.Vector3(0.085, 0.2 - i * 0.005, 0.04 + i * 0.03),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 9, 0.0067, 4, false), laceMat);
    tube.castShadow = true;
    group.add(tube);
  }
  // loose lace tail and eyelets
  const laceCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.085, 0.185, 0.14),
    new THREE.Vector3(-0.14, 0.15, 0.1),
    new THREE.Vector3(-0.18, 0.09, 0.13),
    new THREE.Vector3(-0.15, 0.03, 0.2),
  ]);
  const laceLoop = new THREE.Mesh(new THREE.TubeGeometry(laceCurve, 16, 0.0064, 4, false), laceMat);
  laceLoop.castShadow = true;
  group.add(laceLoop);
  const eyeletMat = std('#b9a77f', 0.44, 0.25);
  for (let i = 0; i < 4; i += 1) {
    for (const x of [-0.075, 0.075]) {
      const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0028, 5, 8), eyeletMat);
      eyelet.position.set(x, 0.205 - i * 0.001, 0.04 + i * 0.03);
      eyelet.rotation.x = Math.PI / 2;
      group.add(eyelet);
    }
  }
  // heel pull tab
  rbox(group, [0.055, 0.08, 0.018], redDark, [0, 0.315, -0.148], 0.012);
  // side stripe and stitch bands
  rbox(group, [0.012, 0.018, 0.18], cream, [side === 'L' ? -0.09 : 0.09, 0.12, -0.015], 0.005);
  // sole lettering plate (very small, diegetic)
  const plateTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 56;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#efe7d7';
    ctx.fillRect(0, 0, 256, 56);
    ctx.fillStyle = '#8f2925';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('COBALT COURT', 128, 38);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 0.027),
    new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.78 }),
  );
  plate.position.set(0, 0.045, -0.171);
  plate.rotation.y = Math.PI;
  group.add(plate);

  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  group.userData.type = 'sneaker';
  group.userData.side = side;
  return { group, side };
}

export type ShoeBoxProp = THREE.Group & { setLanguage: (language: Language) => void };

export function createShoeBox(language: Language = 'hinglish'): ShoeBoxProp {
  const group = new THREE.Group() as ShoeBoxProp;
  group.name = 'shoe_box';
  const kraft = std('#9b7147', 0.87);
  const kraftDark = std('#715033', 0.88);
  rbox(group, [0.54, 0.19, 0.36], kraft, [0, 0.095, 0], 0.017);
  const lid = rbox(group, [0.56, 0.06, 0.38], kraftDark, [0, 0.218, -0.035], 0.015);
  lid.rotation.x = -0.18;
  lid.position.z = -0.055;
  const labelTex = shoeBoxLabel();
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.37, 0.12),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.8 }),
  );
  label.position.set(0.03, 0.105, 0.181);
  group.add(label);
  // identity sticker, set slightly proud of the cardboard
  const price = language === 'english' ? '150' : '15,000';
  const stickerTex = shoeSticker(price, language);
  const stickerMat = new THREE.MeshStandardMaterial({ map: stickerTex, roughness: 0.74 });
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.155), stickerMat);
  sticker.position.set(-0.13, 0.108, 0.183);
  group.add(sticker);
  const topStickerMat = new THREE.MeshStandardMaterial({ map: stickerTex, roughness: 0.74 });
  const topSticker = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.135), topStickerMat);
  topSticker.position.set(-0.105, 0.23, 0.08);
  topSticker.rotation.x = -Math.PI / 2;
  topSticker.rotation.z = 0.02;
  group.add(topSticker);
  // tissue paper crest
  const tissue = rbox(group, [0.3, 0.03, 0.22], std('#d9c7a8', 0.93), [0.02, 0.2, 0.02], 0.008);
  tissue.rotation.z = 0.07;
  group.userData.type = 'shoeBox';
  group.setLanguage = (nextLanguage) => {
    const nextTex = shoeSticker(nextLanguage === 'english' ? '150' : '15,000', nextLanguage);
    stickerMat.map?.dispose();
    stickerMat.map = nextTex;
    stickerMat.needsUpdate = true;
    topStickerMat.map = nextTex;
    topStickerMat.needsUpdate = true;
  };
  return group;
}

export type WalletOwner = 'leo' | 'rohit';
export type WalletProp = THREE.Group & { setLanguage: (language: Language) => void };

function debitCardTexture(owner: WalletOwner, language: Language) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 92;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d4a64e';
  g.fillRect(0, 0, 256, 92);
  g.fillStyle = '#2a211c';
  g.font = '700 28px system-ui, sans-serif';
  g.fillText('HDFC', 28, 58);
  g.fillStyle = 'rgba(40,32,26,.5)';
  g.font = '500 14px system-ui, sans-serif';
  g.fillText(`DEBIT  ·  ${characterName(owner, language).toUpperCase()} S.`, 106, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWallet(
  color = '#5b3829',
  owner: WalletOwner = 'rohit',
  language: Language = 'hinglish',
): WalletProp {
  const group = new THREE.Group() as WalletProp;
  group.name = 'wallet';
  const leather = std(color, 0.72);
  const leatherDark = std('#2e1c15', 0.77);
  rbox(group, [0.22, 0.13, 0.028], leather, [0, 0, 0], 0.017);
  rbox(group, [0.21, 0.035, 0.03], leatherDark, [0, 0.035, 0.002], 0.01);
  rbox(group, [0.21, 0.035, 0.03], leatherDark, [0, -0.032, 0.002], 0.01);
  const cardMaterial = new THREE.MeshStandardMaterial({ map: debitCardTexture(owner, language), roughness: 0.6, metalness: 0.08 });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.055), cardMaterial);
  card.position.set(0, 0.012, 0.0155);
  group.add(card);
  // folded cash peeking from the slot
  const cashEdge = rbox(group, [0.15, 0.012, 0.02], std('#c28c9f', 0.8), [-0.012, 0.06, 0.004], 0.002);
  cashEdge.name = 'wallet_cash_edges';
  group.userData.type = 'wallet';
  group.setLanguage = (nextLanguage) => {
    cardMaterial.map?.dispose();
    cardMaterial.map = debitCardTexture(owner, nextLanguage);
    cardMaterial.needsUpdate = true;
  };
  return group;
}

export function createRouter() {
  const group = new THREE.Group();
  group.name = 'router';
  const black = std('#20201f', 0.55);
  rbox(group, [0.32, 0.09, 0.2], black, [0, 0.045, 0], 0.024);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.17, 0.085),
    new THREE.MeshStandardMaterial({ map: routerLabel(), roughness: 0.64 }),
  );
  label.position.set(0, 0.05, 0.101);
  group.add(label);
  for (const x of [-0.08, 0.08]) {
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.23, 8), black);
    antenna.position.set(x, 0.2, -0.015);
    antenna.rotation.z = x < 0 ? -0.12 : 0.12;
    antenna.rotation.x = -0.16;
    antenna.castShadow = true;
    group.add(antenna);
  }
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.008, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#ffd090', emissive: '#ffbe66', emissiveIntensity: 2 }),
  );
  led.position.set(0.12, 0.05, 0.104);
  group.add(led);
  group.userData.type = 'router';
  return group;
}

export function createCubbyUnit() {
  const group = new THREE.Group();
  group.name = 'leo_cubby';
  const wood = std('#5a3b27', 0.83);
  const woodDark = std('#3f291b', 0.86);
  const w = 0.92;
  const h = 1.25;
  const d = 0.48;
  rbox(group, [w, h, 0.035], woodDark, [0, h / 2, -d / 2], 0.012);
  rbox(group, [0.04, h, d], wood, [-w / 2, h / 2, 0], 0.01);
  rbox(group, [0.04, h, d], wood, [w / 2, h / 2, 0], 0.01);
  for (const y of [0.02, 0.42, 0.83, 1.22]) {
    rbox(group, [w, 0.04, d], wood, [0, y, 0], 0.01);
  }
  rbox(group, [w, h, 0.02], wood, [0, h / 2, d / 2], 0.008);
  // doors below, open upper shelf
  const door = rbox(group, [w / 2 - 0.02, 0.37, 0.025], wood, [-w / 4, 0.62, d / 2 - 0.005], 0.008);
  door.name = 'cubby_door';
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 8), std('#b39563', 0.35, 0.45));
  handle.rotation.z = Math.PI / 2;
  handle.position.set(-0.075, 0.62, d / 2 + 0.018);
  group.add(handle);
  group.userData.type = 'cubby';
  return group;
}

export function createBackpack() {
  const group = new THREE.Group();
  const fabric = std('#2d3436', 0.92);
  const strap = std('#1f2324', 0.86);
  const accent = std('#a77c45', 0.8);
  rbox(group, [0.31, 0.42, 0.17], fabric, [0, 0.21, 0], 0.065);
  rbox(group, [0.26, 0.2, 0.12], fabric, [0, 0.28, 0.06], 0.055);
  rbox(group, [0.18, 0.08, 0.03], accent, [0, 0.17, 0.108], 0.02);
  for (const x of [-0.1, 0.1]) {
    const s = rbox(group, [0.055, 0.33, 0.025], strap, [x, 0.2, -0.095], 0.012);
    s.rotation.x = -0.06;
  }
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.013, 6, 12, Math.PI), strap);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0, 0.43, 0.02);
  group.add(handle);
  group.userData.type = 'backpack';
  return group;
}

export function createDeskMat() {
  const group = new THREE.Group();
  const rubber = std('#24201d', 0.93);
  const felt = std('#4d3a2e', 1);
  const grain = rbox(group, [0.72, 0.012, 0.48], rubber, [0, 0.006, 0], 0.018);
  grain.name = 'protective_mat';
  rbox(group, [0.66, 0.004, 0.42], felt, [0, 0.014, 0], 0.012);
  group.userData.type = 'mat';
  return group;
}

export type PropSet = {
  tablet: TabletProp;
  amanPhone: PhoneProp;
  leoPhone: PhoneProp;
  notes: {
    n500a: MoneyNote;
    n500b: MoneyNote;
    n200: MoneyNote;
    n100: MoneyNote;
  };
  sneakers: {
    left: SneakerProp;
    right: SneakerProp;
  };
  shoeBox: ShoeBoxProp;
  rohitWallet: WalletProp;
  leoWallet: WalletProp;
  backpack: THREE.Group;
  mat: THREE.Group;
  bottle: THREE.Group;
};

export function createWaterBottle() {
  const group = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#a9c5c2',
    roughness: 0.18,
    transmission: 0.55,
    thickness: 0.05,
    transparent: true,
    opacity: 0.72,
    ior: 1.45,
  });
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.052, 0.22, 18), glass);
  bottle.position.y = 0.12;
  bottle.castShadow = true;
  group.add(bottle);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.045, 14), std('#2c4b57', 0.35));
  cap.position.y = 0.25;
  group.add(cap);
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(0.043, 0.048, 0.12, 18),
    new THREE.MeshPhysicalMaterial({ color: '#86aeb3', roughness: 0.1, transparent: true, opacity: 0.5 }),
  );
  water.position.y = 0.1;
  group.add(water);
  group.userData.type = 'bottle';
  return group;
}
