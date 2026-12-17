import * as THREE from 'three';
import { Avatar, CFG } from './avatar';
import { Actor, Cut, DialogueCue, Production, SceneSettings, evalCamera, punchInCameraCuts, widenCameraCuts } from './stage';
import { buildTrainEnv, buildScenery, buildPlatform, TRAIN } from './trainEnv';
import { juiceBox, samosaPlate, phone, suitcase, receipt, chartBoard } from './props';
import { K, seg, Path, V, PI, H, follow, drop, qBasis, makeScene, V3 } from './choreo';
import { PoseKey, clamp, ss } from './anim';

const DUR = 48;
const MEM0 = 24.5, MEM1 = 26.4; // flashback window

/** speed of the train relative to the world (m/s) — decelerates into the station at ~33.5 s */
function trainDist(t: number) {
  const v0 = 11, ts = 33.4, te = 35.6;
  if (t < ts) return v0 * t;
  if (t < te) {
    const d = t - ts, T = te - ts;
    return v0 * ts + v0 * (d - (d * d) / (2 * T));
  }
  return v0 * ts + (v0 * (te - ts)) / 2;
}

export function buildHinglish(): Production {
  const { scene, camera } = makeScene();
  scene.background = new THREE.Color(0x0c0e12);
  const coach = new THREE.Group();
  scene.add(coach);
  const env = buildTrainEnv();
  coach.add(env.group);
  const scenery = buildScenery();
  scene.add(scenery.group);
  const platform = buildPlatform();
  platform.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m && (m as any).isMeshStandardMaterial) {
      m.emissive = m.color.clone().multiplyScalar(0.5);
      if (m.map) m.emissiveMap = m.map;
      m.emissiveIntensity = 0.9;
    }
  });
  platform.visible = false;
  scene.add(platform);
  const sun = new THREE.DirectionalLight(0xfff0d0, 0.0);
  scene.add(sun);

  /* ------------------------------------------------------------ avatars */
  const mk = (cfgKey: string, parent: THREE.Object3D = coach, cfg = CFG[cfgKey]) => {
    const a = new Avatar(cfg);
    parent.add(a.root);
    parent.add(a.blob);
    return a;
  };
  const avLeo = mk('leo'), avUncle = mk('uncle'), avBunty = mk('bunty'), avTte = mk('tte'), avP1 = mk('police'), avP2 = mk('police2');
  const avMem = mk('uncle', platform);
  avMem.setSandals(true);
  const avBg1 = mk('leo', platform, { ...CFG.leo, name: 'bg1', torso: 0xc0392b, sleeve: 0xc0392b, pants: 0x3b3f4a, hairKind: 'bunty', hair: 0x2a1a10, seed: 11 });
  const avBg2 = mk('attendant', platform, { ...CFG.attendant, torso: 0x2c8c6a, sleeve: 0x2c8c6a, pants: 0x3a3f66, seed: 12 });

  const SIT_Y = H(0.56);

  /* ---------------------------------------------------------------- LEO */
  const leoKeys: PoseKey[] = [
    K(0, { x: 2.2, z: 0.38, ry: -PI / 2, hp: 0.32, eY: -0.7, smile: 0.1, kLA: 1, bL: 0, bR: 0, auto: 1 }),
    K(3.0, { hp: 0.3, eY: -0.7 }),
    K(3.6, { hp: 0.12, eY: -0.2, hyaw: -0.12 }),
    K(4.15, { hp: -0.02, eY: 0.1, hyaw: -0.12 }),
    K(4.9, { hp: 0.08, eY: -0.5 }),
    K(5.25, { hp: 0.3, eY: -0.75, hyaw: 0, bL: 0 }),
    K(5.55, { hp: -0.05, eY: 0.25, hyaw: 0.0, bL: 0.9, lidL: 0.25, lidR: 0.25, smile: 0.0 }, 'out'), // glance sock -> Uncle, one brow up
    K(5.9, { x: 2.2, z: 0.38, ry: -PI / 2 }),
    K(6.8, { x: 0.9, z: 0.5, ry: -PI / 2 }),
    K(7.9, { x: -0.75, z: 0.34, ry: -PI / 2, hp: 0.08, hyaw: 0.0, bL: 0, lidL: 0.1, lidR: 0.1, eY: -0.2 }),
    K(8.45, { ry: -3.62, hp: 0.28, eY: -0.5, kRA: 1 }, 'back'),
    K(9.4, { hp: 0.05, hyaw: 0.5, eX: 0.6, eY: 0.0, lidL: 0.3, lidR: 0.3 }), // glance at the "24" plate
    K(10.0, { hp: 0.05, hyaw: -0.1, eX: -0.3, lidL: 0.15, lidR: 0.15 }),
    K(10.2, { x: -0.75, z: 0.34, kRA: 0 }),
    K(10.9, { x: -0.75, z: 0.5, ry: -3.7, bL: 0.4, bR: 0.0, hyaw: 0.0 }),
    K(13.4, { hp: 0.0, hyaw: 0.2, lidL: 0.3, lidR: 0.3, bA: 0.2, smile: -0.05 }),
    K(16.2, { hyaw: 0.0, lidL: 0.15, lidR: 0.15, bA: 0 }),
    K(18.0, { hyaw: 0.4, hp: 0.0, eX: 0.0, lidL: 0.2, lidR: 0.2, bL: 0, bR: 0 }),
    K(23.5, { hyaw: 0.5, bL: 0.3 }),
    K(27.8, { hyaw: 0.3, bL: 0, hp: 0.05 }),
    // phone
    K(28.5, { kRA: 0, hp: 0.12, hyaw: 0 }),
    K(28.9, { kRA: 1 }),
    K(30.0, { hp: 0.32, eY: -0.5, lidL: 0.1, lidR: 0.1 }),
    K(33.4, { hp: 0.3, bL: 0.4, smile: 0.12 }),
    K(34.2, { hp: 0.05, hyaw: -0.15, eY: 0.1, bL: 0.4, smile: 0.2 }),
    K(36.2, { kRA: 1, hyaw: 0.3 }),
    K(36.9, { kRA: 0, hyaw: 0.45, hp: 0.0 }),
    K(41.0, { x: -0.75, z: 0.5, ry: -3.7, hyaw: 0.6, hp: 0 }),
    K(42.0, { x: -0.35, z: 0.14, ry: -3.62, hyaw: 0.0, auto: 1, kLL: 0 }),
    K(42.55, { x: -0.35, z: 0.14, ry: -2 * PI, auto: 1, kLL: 0 }),
    K(42.58, { auto: 0, kLL: 1, kRL: 1 }),
    K(43.45, { x: -0.3, z: -0.4, y: SIT_Y, lean: -0.1, hp: -0.05, hyaw: 0.0, smile: 0.35, auto: 0, kLL: 1, kRL: 1 }, 'out'),
    K(44.6, { hyaw: -0.35, hp: -0.15, eX: -0.7, eY: 0.6 }),
    K(45.1, { hyaw: -0.05, hp: -0.05, eX: -0.5, eY: 0.5, smile: 0.45, bL: 0.5 }),
    K(45.6, { hyaw: 0.0, hp: -0.15, eX: 0, eY: 0, smile: 0.35, bL: 0 }),
    K(46.8, { hp: 0.0, smile: 0.5 }),
  ];
  const leo = new Actor(avLeo, leoKeys, DUR);

  /* ---------------------------------------------------------------- UNCLE */

  /* ---------------------------------------------------------------- ladder climb (4-point crawl on the stainless ladder) */
  const rungs = env.rungs;
  const CLIMB0 = 42.9, STEP = 0.78, NSTEP = 3, CLIMB1 = CLIMB0 + NSTEP * STEP;
  const rungP = (i: number) => rungs[clamp(Math.round(i), 0, rungs.length - 1)];
  /** limb 0=LH 1=RH 2=LF 3=RF; sub-moves go in that order, one rung per cycle */
  function limbState(limb: number, t: number) {
    const k = ((t - CLIMB0) / STEP) * 4;
    let idx = [3, 3, 0, 0][limb], frac = 0;
    for (let c = limb; c < 4 * NSTEP; c += 4) {
      const f = clamp(k - c, 0, 1);
      if (f >= 1) idx += 1;
      else { frac = f; break; }
    }
    return { idx, frac };
  }
  const climbHand = (side: 'L' | 'R', t: number) => {
    const { idx, frac } = limbState(side === 'L' ? 0 : 1, t);
    const p = rungP(idx).clone().lerp(rungP(idx + 1), ss(frac));
    p.y += Math.sin(Math.PI * frac) * 0.07 + 0.03;
    p.x = 1.3 + (side === 'L' ? -0.12 : 0.12);
    p.z += 0.05;
    return p;
  };
  const climbFoot = (side: 'L' | 'R', t: number) => {
    const { idx, frac } = limbState(side === 'L' ? 2 : 3, t);
    const p = rungP(idx).clone().lerp(rungP(idx + 1), ss(frac));
    p.y += Math.sin(Math.PI * frac) * 0.09 + 0.125;
    p.x = 1.3 + (side === 'L' ? -0.12 : 0.12);
    p.z += 0.17;
    return p;
  };
  const climbKeys: PoseKey[] = [];
  for (let t = CLIMB0 - 0.4; t <= CLIMB1 + 0.01; t += 0.1) {
    const fl = climbFoot('L', t), fr = climbFoot('R', t);
    const y = (fl.y + fr.y) / 2 + 0.56 - 0.59;
    const lean = 0.3 + 0.05 * Math.sin(t * 8);
    climbKeys.push(K(t, { x: 1.3, y, z: -0.17 - (y / 1.5) * 0.04, ry: PI, hip: -0.1, lean, auto: 0, kLL: 1, kRL: 1, kLA: 1, kRA: 1, hp: -0.3, eY: 0.7, bA: 0.7, smile: -0.7, mouth: 0.3, swL: 0, swR: 0, lidL: 0.1, lidR: 0.1, bL: 0.4, bR: 0.4 }, 'lin'));
  }
  const climbKeysCatch: PoseKey[] = [
    K(43.95, { lean: 0.3 }), K(44.1, { lean: -0.05, z: -0.1, hp: -0.1, bL: 1, bR: 1, mouth: 0.6, eY: -0.4 }, 'out'), K(44.55, { lean: 0.38, z: -0.19, hp: -0.3 }, 'back'),
  ];
  const TOP = { x: 0.75, y: H(TRAIN.upperTop + 0.13 + 0.0), z: -0.45 };
  const LY = { x: 0.18, y: -0.05, z: -0.58, ry: PI / 2, rx: -PI / 2 };
  const SIT = { x: -0.05, y: SIT_Y, z: -0.45, ry: 0, rx: 0 };
  const uncleKeys: PoseKey[] = [
    K(0, { ...LY, auto: 0, kLL: 1, kRL: 1, kLA: 1, kRA: 1, lidL: 1, lidR: 1, hyaw: -0.5, hp: 0.0, smile: 0.0, bA: 0.0 }),
    K(8.3, { lidR: 1 }),
    K(8.85, { lidR: 0.45, bR: 0.5, bA: 0.2, hyaw: -0.42 }, 'out'),
    K(9.4, { lidR: 0.5 }),
    K(9.65, { lidR: 1, bR: 0, bA: 0.5, hyaw: -0.5, smile: 0.3 }),
    K(12.5, { smile: 0.4, bA: 0.5 }),
    K(19.9, { ...LY, lidL: 1, lidR: 1, lean: 0, smile: 0.3 }),
    K(20.2, { ...LY, lidL: 0.7, lidR: 0.7, bA: 0.7 }, 'out'),
    K(20.8, { ...SIT, lean: 0.12, lidL: 0, lidR: 0, bA: 0.8, hyaw: 0.0, hp: -0.05, smile: -0.4, bL: 0.3, bR: 0.3 }, 'back'),
    K(21.3, { lean: 0.38, hp: 0.15, lidL: 0.55, lidR: 0.55, bA: -0.7, bL: 0.6, bR: 0.6, smile: -0.8, hyaw: 0.0 }, 'out'),
    K(23.9, { lean: 0.4, smile: -0.7 }),
    K(24.5, { lean: 0.3, hp: 0.0, lidL: 0.2, lidR: 0.2, bA: -0.3, hyaw: 0.3, eX: 0.8, eY: -0.2 }),
    K(26.6, { lean: 0.2, hp: 0.3, eX: -0.6, eY: -0.7, bA: -0.6, bL: 0.7, bR: 0.7, lidL: 0, lidR: 0, smile: -0.2, hyaw: 0.0 }),
    K(27.7, { lean: 0.12, hp: 0.3, eX: -0.6, eY: -0.6 }),
    K(28.5, { lean: -0.2, hp: -0.12, bA: 0.7, bL: 0, bR: 0, lidL: 0.3, lidR: 0.3, smile: 0.35, eX: 0, eY: 0.0, hyaw: 0.0 }, 'back'),
    K(33.2, { lean: -0.2, hp: -0.12, hyaw: 0.0 }),
    K(33.65, { lean: -0.05, hp: 0.05, hyaw: -0.7, lidL: 0, lidR: 0, bL: 0.9, bR: 0.9, bA: 0.0, smile: -0.35, mouth: 0.2, eX: -0.9, eY: -0.2 }, 'back'),
    K(34.9, { hyaw: -0.6, bA: -0.3, smile: -0.5 }),
    K(38.5, { hyaw: 0.55, hp: 0.0, eX: 0.5, eY: 0.0, bA: -0.2, smile: -0.3, lean: -0.05 }),
    K(39.2, { lean: 0.22, hp: 0.5, hyaw: 0.0, eX: 0, eY: -0.9, bL: 1.0, bR: 1.0, bA: -0.5, smile: -0.6, mouth: 0.25, ...SIT }, 'back'),
    K(39.8, { hp: 0.05, hyaw: 0.6, eX: 0.8, eY: 0.0 }),
    K(40.35, { hp: 0.12, hyaw: -0.5, eX: 0.9, eY: -0.1, bA: -0.4, smile: -0.7, mouth: 0.0 }),
    K(40.3, { ...SIT, lean: 0.3, hp: 0.15, hyaw: 0.0, eX: 0.2, eY: -0.2, kLL: 1, kRL: 1, auto: 0, kLA: 1, kRA: 1 }),
    K(40.85, { x: -0.05, y: 0, z: 0.03, ry: 0, rx: 0, lean: 0.1, hip: -0.02, auto: 0, kLL: 1, kRL: 1, kLA: 1, kRA: 1, bA: 0.5, smile: -0.5 }, 'out'),
    K(41.0, { x: -0.05, z: 0.03, auto: 1, kLL: 0, kRL: 0, kLA: 0, kRA: 0, lean: 0.05, hp: 0, hyaw: 0.2 }),
    K(41.4, { x: 0.5, z: 0.4, ry: 1.3, hyaw: 0.0, swL: 1, swR: 1 }),
    K(41.9, { x: 1.28, z: 0.42, ry: PI / 2, hp: 0.15, eY: -0.3 }),
    K(41.95, { x: 1.28, z: 0.42, ry: PI / 2, kLA: 1, lean: 0.25, hip: -0.06 }),
    K(42.35, { lean: 0.12, hip: -0.03, side: -0.12 }, 'back'),
    K(42.5, { x: 1.28, z: 0.4, ry: PI / 2, lean: 0.05, side: 0, kLA: 1 }),
    K(42.9, { x: 1.3, y: 0.0, z: -0.12, ry: PI, auto: 0, kLL: 1, kRL: 1, kRA: 1, kLA: 1, lean: 0.25 }, 'io'),
    ...climbKeys,
    ...climbKeysCatch,
    K(45.5, { x: 1.2, y: 1.3, z: -0.18, ry: PI + 0.5, lean: 0.55, hip: -0.1, hp: -0.1, auto: 0, kLL: 1, kRL: 1, kLA: 1, kRA: 1 }, 'io'),
    K(46.35, { x: 0.95, y: TOP.y - 0.2, z: -0.3, ry: PI + 1.6, lean: 0.9, hip: -0.02, hp: 0.0, bA: -0.4, bL: 0.8, bR: 0.8, smile: -0.8 }, 'io'),
    K(47.0, { x: TOP.x, y: TOP.y, z: TOP.z, ry: 2 * PI, lean: 1.0, hip: -0.02, hp: 0.25, eY: -0.6, bA: -0.5, smile: -0.4, mouth: 0.0, lidL: 0.4, lidR: 0.4 }, 'back'),
    K(48, { lean: 1.05, hp: 0.3, side: 0.05 }),
  ];
  const uncle = new Actor(avUncle, uncleKeys, DUR, { track: 'uncle' });

  /* ---------------------------------------------------------------- BUNTY */
  const buntyKeys: PoseKey[] = [
    K(0, { x: 4.2, z: 0.55, ry: -PI / 2, vis: 0, kRA: 0, swR: 0 }),
    K(15.2, { x: 4.2, z: 0.55, ry: -PI / 2, vis: 1, kRA: 1, swR: 0 }),
    K(17.3, { x: 0.72, z: 0.52, ry: -PI / 2, hp: 0.0 }),
    K(17.75, { x: 0.72, z: 0.52, ry: -2.9, hp: 0.05, hyaw: 0.0, eY: -0.1, lidL: 0.2, lidR: 0.2, smile: 0.0 }, 'back'),
    K(19.0, { hp: 0.12, hyaw: -0.1, eX: -0.4, eY: -0.3, bL: 0.5 }),
    K(20.2, { hp: 0.35, hyaw: 0.0, eY: -0.8, bL: 0, lidL: 0.35, lidR: 0.35 }), // slow look at the samosas
    K(22.7, { hp: 0.4, eY: -0.8 }),
    K(23.1, { hp: 0.05, hyaw: 0.0, eX: 0, eY: 0, bL: 1.0, bR: 0.0, lidL: 0.3, lidR: 0.3, smile: 0.05 }, 'out'), // eyebrow up
    K(25.8, { bL: 0.9, hp: 0.0, hyaw: -0.1 }),
    K(26.6, { hp: 0.0, bL: 0.9, smile: 0.35, lidL: 0.25, lidR: 0.25 }),
    K(27.7, { bL: 0.0, smile: 0.12, hp: 0.0 }),
    K(33.5, { hyaw: -0.4, hp: 0.1, eX: -0.6, eY: -0.1 }),
    K(35.8, { x: 0.72, z: 0.52, ry: -2.9, hyaw: -0.2 }),
    K(36.7, { x: 1.55, z: 0.95, ry: -3.0, hyaw: 0.5, eX: 0.6, hp: 0.0 }),
    K(41.5, { hyaw: 0.0, eX: 0 }),
    K(43.0, { hyaw: 0.0, hp: -0.5, eX: 0.3, eY: 0.8, smile: 0.3 }),
    K(44.8, { hp: -0.45, hyaw: 0.0, eX: 0.3, eY: 0.8, smile: 0.5 }),
    K(46.0, { hp: -0.3, smile: 0.4 }),
  ];
  const bunty = new Actor(avBunty, buntyKeys, DUR, { track: 'bunty' });

  /* ---------------------------------------------------------------- TTE + police */
  const tteKeys: PoseKey[] = [
    K(0, { x: 7.0, z: 0.6, ry: -PI / 2, vis: 0, kLA: 1, kRA: 1, swL: 0, swR: 0 }),
    K(34.8, { x: 7.0, z: 0.6, ry: -PI / 2, vis: 1 }),
    K(36.2, { x: 4.5, z: 0.6, ry: -PI / 2 }),
    K(38.35, { x: 0.95, z: 0.34, ry: -PI / 2, hp: 0.0 }),
    K(38.75, { x: 0.95, z: 0.3, ry: -3.0, hp: 0.0, hyaw: 0.3, lean: 0.03 }, 'out'),
    K(39.2, { hp: 0.35, hyaw: 0.0, lean: 0.22, eY: -0.6 }),
    K(39.6, { hp: 0.05, lean: 0.0, hyaw: 0.0, eY: 0, bA: 0.2, lidL: 0.2, lidR: 0.2 }),
    K(40.4, { x: 0.95, z: 0.3, ry: -3.0, hyaw: 0.4 }),
    K(40.9, { x: 0.95, z: 0.8, ry: -3.0, hyaw: 0.2 }),
    K(41.8, { x: 0.95, z: 0.8, ry: -3.0 }),
    K(42.5, { x: 0.95, z: 0.8, ry: PI / 2 }),
    K(46.5, { x: 5.6, z: 0.7, ry: PI / 2 }),
  ];
  const tte = new Actor(avTte, tteKeys, DUR, { track: 'official' });
  const polKeys = (x0: number, x1: number, z1: number, t0: number, t1: number): PoseKey[] => [
    K(0, { x: x0, z: 0.8, ry: -PI / 2, vis: 0 }),
    K(t0, { x: x0, z: 0.8, ry: -PI / 2, vis: 1 }),
    K(t1, { x: x1, z: z1, ry: -PI / 2 }),
    K(t1 + 0.5, { x: x1, z: z1, ry: -2.5, hyaw: 0.3 }, 'out'),
    K(t1 + 1.6, { hyaw: -0.25, hp: 0.05 }),
    K(t1 + 3.2, { hyaw: 0.3, hp: 0.0, lean: 0.02 }),
    K(t1 + 4.0, { hyaw: -0.2 }),
    K(t1 + 4.6, { x: x1, z: z1, ry: PI / 2 }),
    K(t1 + 8.6, { x: 6.2, z: 0.8, ry: PI / 2 }),
  ];
  const p1 = new Actor(avP1, polKeys(6.2, 1.9, 1.0, 35.3, 38.5), DUR);
  const p2 = new Actor(avP2, polKeys(7.0, 2.7, 1.05, 35.5, 38.7), DUR);

  /* ---------------------------------------------------------------- platform actors (flashback + background) */
  const memKeys: PoseKey[] = [
    K(0, { x: -4.8, z: -3.2, ry: PI / 2, vis: 0 }),
    K(MEM0 + 0.05, { x: -4.8, z: -3.2, ry: PI / 2, vis: 1, aLe: 1.5, aRe: 1.5, bA: 0.6, mouth: 0.5, smile: 0.5, hp: -0.15 }),
    K(MEM1 - 0.1, { x: 3.4, z: -3.2, ry: PI / 2, hp: -0.15 }, 'lin'),
    K(MEM1 + 0.05, { vis: 0 }),
  ];
  const mem = new Actor(avMem, memKeys, DUR);
  const bg1 = new Actor(avBg1, [K(0, { x: 6, z: -3.6, ry: -PI / 2 }), K(34.5, { x: 6, z: -3.6, ry: -PI / 2 }), K(41, { x: -4, z: -3.6, ry: -PI / 2 }), K(48, { x: -9, z: -3.6, ry: -PI / 2 })], DUR);
  const bg2 = new Actor(avBg2, [K(0, { x: -7, z: -4.2, ry: PI / 2 }), K(34.5, { x: -7, z: -4.2, ry: PI / 2 }), K(42, { x: 2, z: -4.2, ry: PI / 2 }), K(48, { x: 5, z: -4.2, ry: PI / 2 })], DUR);

  /* ---------------------------------------------------------------- props */
  const juice = juiceBox();
  const plate = samosaPlate();
  const ph = phone();
  const suit = suitcase();
  const rec = receipt();
  const chart = chartBoard();
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 1), new THREE.MeshStandardMaterial({ color: CFG.leo.skin, roughness: 0.9 }));
  thumb.castShadow = true;
  ph.group.add(thumb);
  coach.add(juice, plate, suit, rec, chart);
  // suitcase waits at the right end of the berth
  const SUIT0 = new V(1.78, 0, 0.0);
  drop(suit, coach, SUIT0, 0.2);
  coach.add(ph.group);

  const TP = (k: number) => new V(0, 0, 0).setScalar(k);
  void TP;
  const headMouthW = (av: Avatar) => av.head.localToWorld(new V(0, 0.105, 0.285));

  /* ---------------------------------------------------------------- paths (IK targets) */
  const uShoulder = () => avUncle.anchors.shoulderR.getWorldPosition(new V()).add(new V(0, 0.07, 0.0));
  const blanketTop = () => new V(TRAIN.blanketPos.x, 0.42 + 0.105 + 0.006, TRAIN.blanketPos.z);

  const leoL = new Path(avLeo, [
    { t: 0, p: [0.3, 0.14, 0.36], sp: 'S' },
    { t: 3.3, p: [0.3, 0.14, 0.36], sp: 'S' },
    { t: 3.95, p: () => sipTarget(), sp: 'W', e: 'io' },
    { t: 4.75, p: () => sipTarget(), sp: 'W' },
    { t: 5.25, p: [0.3, 0.14, 0.36], sp: 'S', e: 'io' },
    { t: 45.2, p: [0.3, 0.1, 0.32], sp: 'S' },
    { t: 45.95, p: () => sipTarget(), sp: 'W', e: 'io' },
    { t: 46.75, p: () => sipTarget(), sp: 'W' },
    { t: 47.3, p: [0.3, 0.1, 0.32], sp: 'S', e: 'io' },
  ]);
  const sipTarget = () => {
    const tip = new V(0.048, 0.147, 0).applyEuler(new THREE.Euler(0, avLeo.root.rotation.y + juiceYawOff(), 0));
    return headMouthW(avLeo).sub(tip).sub(new V(0, 0.03, 0));
  };
  const juiceYawOff = () => 0.0;
  const leoR = new Path(avLeo, [
    { t: 7.3, p: [-0.42, 0.05, 0.1], sp: 'S' },
    { t: 7.85, p: [-0.3, 0.45, 0.38], sp: 'S' },
    { t: 8.1, p: uShoulder, sp: 'W', e: 'io' },
    { t: 8.22, p: uShoulder, sp: 'W' },
    { t: 8.7, p: [-0.3, 0.32, 0.3], sp: 'S' },
    { t: 9.2, p: [-0.42, 0.0, 0.1], sp: 'S' },
    { t: 28.5, p: [-0.34, 0.0, 0.08], sp: 'S' },
    { t: 29.5, p: [-0.12, 0.55, 0.42], sp: 'S' },
    { t: 33.0, p: [-0.12, 0.55, 0.42], sp: 'S' },
    { t: 33.3, p: [-0.11, 0.53, 0.44], sp: 'S' },
    { t: 35.9, p: [-0.12, 0.55, 0.42], sp: 'S' },
    { t: 36.6, p: [-0.32, 0.0, 0.08], sp: 'S' },
  ]);
  const leoFootL = new Path(avLeo, [{ t: 0, p: [-0.3 + 0.145, 0.095, -0.08], sp: 'W' }]);
  const leoFootR = new Path(avLeo, [{ t: 0, p: [-0.3 - 0.145, 0.095, -0.08], sp: 'W' }]);

  const uncleR = new Path(avUncle, [
    { t: 0, p: [-0.4, 0.34, -0.08], sp: 'W' },
    { t: 8.4, p: [-0.4, 0.34, -0.08], sp: 'W' },
    { t: 8.85, p: [-0.3, 0.92, 0.1], sp: 'W', e: 'out' },
    { t: 9.05, p: [-0.3, 0.92, 0.34], sp: 'W', e: 'io' },
    { t: 9.25, p: [-0.3, 0.92, 0.04], sp: 'W' },
    { t: 9.45, p: [-0.3, 0.94, 0.3], sp: 'W' },
    { t: 9.65, p: [-0.3, 0.92, 0.1], sp: 'W' },
    { t: 10.15, p: [-0.38, 1.46, -0.1], sp: 'W', e: 'back' },
    { t: 12.2, p: [-0.38, 1.46, -0.1], sp: 'W' },
    { t: 12.85, p: [-0.4, 0.34, -0.08], sp: 'W', e: 'io' },
    { t: 19.9, p: [-0.4, 0.34, -0.08], sp: 'W' },
    { t: 20.6, p: [-0.3, 0.05, 0.22], sp: 'B', e: 'out' },
    { t: 21.2, p: [-0.15, 0.04, 0.3], sp: 'B', e: 'back' },
    { t: 26.4, p: [-0.15, 0.04, 0.3], sp: 'B' },
    { t: 27.3, p: [-0.3, 0.0, 0.1], sp: 'B' },
    { t: 28.5, p: [0.2, 0.42, 0.4], sp: 'S', e: 'back' }, // arms crossed
    { t: 39.0, p: [0.2, 0.42, 0.4], sp: 'S' },
    { t: 39.45, p: [-0.15, 0.03, 0.3], sp: 'B', e: 'back' },
    { t: 40.4, p: [-0.15, 0.03, 0.3], sp: 'B' },
    { t: 41.0, p: [-0.3, 0.03, 0.18], sp: 'B' },
  ]);
  const uncleL = new Path(avUncle, [
    { t: 0, p: [0.12, 0.3, 0.3], sp: 'S' },
    { t: 20.0, p: [0.12, 0.3, 0.3], sp: 'S' },
    { t: 20.6, p: [0.3, 0.05, 0.22], sp: 'B', e: 'out' },
    { t: 21.3, p: [-0.05, 0.05, 0.27], sp: 'B', e: 'back' },
    { t: 26.4, p: [-0.05, 0.05, 0.27], sp: 'B' },
    { t: 27.3, p: [0.3, 0.0, 0.1], sp: 'B' },
    { t: 28.6, p: [-0.2, 0.36, 0.46], sp: 'S', e: 'back' },
    { t: 39.0, p: [-0.2, 0.36, 0.46], sp: 'S' },
    { t: 39.5, p: [0.15, 0.03, 0.3], sp: 'B', e: 'back' },
    { t: 40.4, p: [0.15, 0.03, 0.3], sp: 'B' },
    { t: 41.0, p: [0.3, 0.03, 0.18], sp: 'B' },
  ]);

  const buntyR = new Path(avBunty, [
    { t: 15.2, p: [-0.24, 0.18, 0.42], sp: 'S' },
    { t: 24.9, p: [-0.24, 0.18, 0.42], sp: 'S' },
    { t: 25.45, p: [-0.12, 0.3, 0.46], sp: 'S', e: 'in' },
    { t: 25.8, p: [-0.08, 0.34, 0.78], sp: 'S', e: 'back' }, // point with the edge of the plate
    { t: 26.9, p: [-0.08, 0.34, 0.78], sp: 'S' },
    { t: 27.5, p: [-0.24, 0.18, 0.42], sp: 'S' },
  ]);

  const tteR = new Path(avTte, [
    { t: 34.8, p: [-0.3, 0.1, 0.25], sp: 'S' },
    { t: 38.75, p: [-0.3, 0.22, 0.3], sp: 'S' },
    { t: 39.0, p: () => blanketTop().add(new V(0, 0.07, 0.0)), sp: 'W', e: 'io' },
    { t: 39.25, p: () => blanketTop().add(new V(0, 0.07, 0.0)), sp: 'W' },
    { t: 39.8, p: [-0.3, 0.0, 0.1], sp: 'S' },
  ]);
  const tteL = new Path(avTte, [{ t: 0, p: [0.24, 0.3, 0.34], sp: 'S' }]);

  /* ---------------------------------------------------------------- cameras */
  const C = (id: string, shot: number, label: string, start: number, end: number, from: Cut['from'], to?: Cut['from'], extra: Partial<Cut> = {}): Cut => ({ id, shot, label, start, end, from, to, ...extra });
  const cuts: Cut[] = punchInCameraCuts(widenCameraCuts([
    C('1A', 1, 'Wide prop opener: sock on pillow → smooth pull-back', 0, 3.0, { p: [1.95, 0.95, 0.7], l: [0.8, 0.68, -0.5], fov: 34 }, { p: [1.95, 1.5, 2.1], l: [0.2, 0.62, -0.5], fov: 46 }, { moveStart: 0.55, moveEnd: 0.4, ease: 'io' }),
    C('1B', 1, 'Medium shot: Leo sips, glances sock → Uncle', 3.0, 6.3, { p: [1.2, 1.5, 1.3], l: [2.2, 1.5, 0.38], fov: 30 }, { p: [1.3, 1.5, 1.25], l: [2.2, 1.5, 0.38], fov: 28 }, { ease: 'lin' }),
    C('2A', 2, 'Wide aisle two-shot', 6.3, 9.7, { p: [0.9, 1.5, 3.7], l: [-0.1, 1.0, -0.2], fov: 46 }),
    C('2B', 2, 'Medium insert: Uncle points upward', 9.7, 12.2, { p: [0.2, 0.9, 1.5], l: [-0.5, 1.0, -0.3], fov: 44 }),
    C('2C', 2, 'Medium reaction on Leo', 12.2, 14.2, { p: [-0.35, 1.4, -0.82], l: [-0.75, 1.55, 0.4], fov: 34 }),
    C('2D', 2, 'Wide two-shot, lateral slide as Bunty arrives', 14.2, 16.4, { p: [0.2, 1.5, 3.7], l: [-0.1, 1.0, 0.0], fov: 46 }, { p: [1.0, 1.5, 3.7], l: [0.3, 1.0, 0.0], fov: 46 }, { ease: 'io' }),
    C('3A', 3, 'Medium-wide two-shot: Bunty stops beside Leo', 16.4, 19.2, { p: [0.6, 1.5, 3.8], l: [0.1, 1.1, 0.0], fov: 50 }),
    C('3B', 3, 'Medium close reaction: Bunty', 19.2, 20.5, { p: [1.0, 1.45, -0.85], l: [0.7, 1.5, 0.5], fov: 38 }),
    C('3C', 3, 'Medium detail: Uncle clutches his knee', 20.5, 23.2, { p: [-0.25, 1.0, 1.9], l: [0.0, 0.8, -0.3], fov: 38 }),
    C('3D', 3, 'Medium close: Bunty, samosa plate and reaction', 23.2, 24.5, { p: [1.0, 1.45, -0.85], l: [0.7, 1.5, 0.5], fov: 38 }),
    C('3E', 3, 'Flashback: Uncle sprints to the samosa stall', MEM0, MEM1, { p: [-1.4, 1.15, -1.45], l: [0.3, 0.95, -3.7], fov: 50 }, { p: [-0.6, 1.15, -1.45], l: [0.9, 0.95, -3.7], fov: 50 }, { ease: 'lin', tag: 'flashback' }),
    C('3F', 3, 'Medium return: Uncle embarrassed', MEM1, 27.7, { p: [0.3, 1.4, 2.4], l: [-0.05, 1.3, -0.45], fov: 30 }, { p: [0.25, 1.4, 2.2], l: [-0.05, 1.3, -0.45], fov: 26 }, { ease: 'io' }),
    C('4A', 4, 'Wide three-shot: Uncle crosses arms', 27.7, 29.2, { p: [0.4, 1.5, 3.7], l: [-0.1, 1.0, 0.0], fov: 46 }),
    C('4B', 4, 'Medium shot: Leo takes out phone', 29.2, 30.7, { p: [-0.35, 1.4, -0.82], l: [-0.75, 1.55, 0.4], fov: 34 }),
    C('4C', 4, 'Over-the-shoulder phone shot', 30.7, 32.6, { p: [-1.45, 2.05, 2.05], l: [-0.6, 1.1, 0.15], fov: 30 }),
    C('4D', 4, 'Phone detail insert: thumb presses SUBMIT', 32.6, 33.65, { p: [-1.1, 1.8, 1.55], l: [-0.6, 1.1, 0.15], fov: 20 }),
    C('4E', 4, 'Medium reaction on Uncle', 33.65, 34.7, { p: [0.3, 1.4, 2.3], l: [-0.05, 1.3, -0.45], fov: 28 }),
    C('5A', 5, 'Wide window establishing: train stops at Rampur Jn.', 34.7, 36.0, { p: [2.9, 1.2, 0.55], l: [2.9, 1.15, -1.0], fov: 38 }),
    C('5B', 5, 'Wide corridor reveal: TTE & police enter', 36.0, 37.6, { p: [-2.1, 1.45, 1.2], l: [3.5, 1.15, 0.5], fov: 38 }),
    C('5C', 5, 'Medium-wide: TTE checks the berth details', 37.6, 39.0, { p: [0.5, 1.5, 3.7], l: [0.4, 1.0, 0.2], fov: 46 }),
    C('5D', 5, 'Detail insert: receipt lands on blanket', 39.0, 39.8, { p: [0.62, 0.95, 0.65], l: [0.42, 0.5, -0.42], fov: 28 }),
    C('5E', 5, 'Medium reaction on Uncle', 39.8, 41.3, { p: [0.3, 1.4, 2.3], l: [-0.05, 1.3, -0.45], fov: 26 }),
    C('5F', 5, 'Side medium-wide: Uncle lifts the suitcase', 41.3, 42.6, { p: [0.3, 1.0, 2.6], l: [1.4, 0.7, 0.2], fov: 42 }),
    C('6A', 6, 'Low medium-wide: ladder and Uncle', 42.6, 45.4, { p: [-1.7, 0.7, 1.7], l: [1.3, 1.0, -0.2], fov: 50 }, { p: [-1.3, 0.7, 1.7], l: [1.3, 1.3, -0.2], fov: 50 }, { ease: 'io' }),
    C('6B', 6, 'Medium: Leo comfortable by the window', 45.4, 46.6, { p: [-0.2, 1.2, 2.6], l: [-0.3, 1.0, -0.4], fov: 36 }),
    C('6C', 6, 'Wide final two-level composition, quick motivated push-in', 46.6, 48, { p: [0.4, 1.2, 3.9], l: [0.4, 1.25, -0.3], fov: 56 }),
  ]), ['2B', '2C', '3B', '4E', '5E', '6C']);

  /* ---------------------------------------------------------------- update */
  const BERTH_FEET_L = new V(0.78, 0.65, -0.58 - 0.145);
  const BERTH_FEET_R = new V(0.78, 0.65, -0.58 + 0.145);
  // lying foot orientation: toes up, soles facing +x (toward the camera), splayed outward
  const footQ = (flop: number) => {
    const base = qBasis(new V(0, 0, -1), new V(-1, 0, 0), new V(0, 1, 0));
    return new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), flop).multiply(base);
  };
  const QL = footQ(-0.35), QR = footQ(0.6);
  const sitFeet = (side: 'L' | 'R') => new V(-0.05 + (side === 'L' ? 0.145 : -0.145) * 1.0, 0.095, -0.1);

  const lookYaw = (a: number) => a;
  void lookYaw;

  let t_ = 0;
  function update(t: number, dlg: DialogueCue[]) {
    t_ = t;
    /* train motion & world */
    const run = 1 - seg(t, 33.4, 35.6);
    coach.position.y = (0.0026 * Math.sin(t * 14.1) + 0.0012 * Math.sin(t * 5.3 + 1)) * run;
    coach.rotation.z = 0.0016 * Math.sin(t * 3.1 + 0.6) * run;
    scenery.update(trainDist(t));
    const platOn = t > 33.6 && t < 42.5;
    const memOn = t >= MEM0 - 0.05 && t <= MEM1 + 0.05;
    platform.visible = platOn || memOn;
    platform.position.set(memOn ? 0 : 26 * (1 - seg(t, 33.6, 35.7, 'out')), 0, 0);
    scenery.group.children.forEach((c, i) => { if (i >= 3) c.visible = !(platOn || memOn); });
    env.curtains.forEach((c, i) => {
      (c.parent as THREE.Object3D).rotation.z = Math.sin(t * 2.3 + i * 2) * 0.012 * run;
    });
    scene.updateMatrixWorld(true);

    const acts = [uncle, leo, bunty, tte, p1, p2, mem, bg1, bg2];
    acts.forEach((a) => a.sample(t, dlg));
    const U = uncle.p, B = bunty.p;

    // snore / mime overlays
    if (t < 9.3) uncle.p.mouth = Math.max(U.mouth, 0.12 + 0.2 * (0.5 + 0.5 * Math.sin(t * 2.6)));
    const mime = (a: number, b: number) => (t > a && t < b ? Math.abs(Math.sin(t * 16)) * 0.8 : 0);
    U.mouth = Math.max(U.mouth, mime(20.35, 21.0) * 1.1, mime(28.5, 30.2), mime(40.5, 40.8) * 0.3);
    B.mouth = Math.max(B.mouth, 0);

    /* ---------- Uncle feet */
    avUncle.beforeIK = () => {
      let fl: V3, fr: V3;
      const k = seg(t, 19.9, 20.75, 'out');
      const arcY = Math.sin(Math.PI * k) * 0.35;
      if (t < 19.9) { fl = BERTH_FEET_L; fr = BERTH_FEET_R; }
      else {
        fl = BERTH_FEET_L.clone().lerp(sitFeet('L'), k); fl.y += arcY;
        fr = BERTH_FEET_R.clone().lerp(sitFeet('R'), k); fr.y += arcY;
      }
      avUncle.tFoot.L = fl.clone(); avUncle.tFoot.R = fr.clone();
      avUncle.qFoot.L = t < 20.0 ? QL : new THREE.Quaternion().setFromEuler(new THREE.Euler(0, avUncle.root.rotation.y, 0));
      avUncle.qFoot.R = t < 20.0 ? QR : new THREE.Quaternion().setFromEuler(new THREE.Euler(0, avUncle.root.rotation.y, 0));
      if (t < 20.0) { avUncle.qFoot.L = QL; avUncle.qFoot.R = QR; }
      const mount = t > CLIMB1 + 0.25;
      if (t < 41.7) {
        avUncle.tHand.L = uncleL.at(t);
        avUncle.tHand.R = uncleR.at(t);
      } else if (t < CLIMB0 - 0.4) {
        avUncle.tHand.L = carryHandle();
        avUncle.tHand.R = new V().copy(avUncle.body.localToWorld(new V(-0.3, -0.05, 0.1)));
      } else if (!mount) {
        avUncle.tHand.L = climbHand('L', t);
        avUncle.tHand.R = climbHand('R', t);
        avUncle.tFoot.L = climbFoot('L', t);
        avUncle.tFoot.R = climbFoot('R', t);
        avUncle.qFoot.L = avUncle.qFoot.R = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI, 0));
      } else {
        const k = seg(t, CLIMB1 + 0.25, 46.9);
        const hl = new V(0.95, TRAIN.upperTop + 0.03, -0.22), hr = new V(0.5, TRAIN.upperTop + 0.2, -0.5);
        avUncle.tHand.L = climbHand('L', CLIMB1 + 0.2).lerp(hl, k);
        avUncle.tHand.R = climbHand('R', CLIMB1 + 0.2).lerp(hr, k);
        const dl = new V(0.75 + 0.145, 1.2, -0.02), dr = new V(0.75 - 0.145, 1.2, -0.02);
        avUncle.tFoot.L = climbFoot('L', CLIMB1 + 0.2).lerp(dl, k);
        avUncle.tFoot.R = climbFoot('R', CLIMB1 + 0.2).lerp(dr, k);
        avUncle.tFoot.L.y += Math.sin(Math.PI * k) * 0.12;
        avUncle.qFoot.L = avUncle.qFoot.R = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, avUncle.root.rotation.y + 0.0, 0));
      }
    };
    // lying->sitting weights on feet continue until stand-up (keys handle auto/kLL)

    /* ---------- Leo */
    avLeo.beforeIK = () => {
      avLeo.tHand.L = leoL.at(t);
      avLeo.tHand.R = leoR.at(t);
      avLeo.tFoot.L = leoFootL.at(t).set(-0.3 + 0.145, 0.095, -0.1);
      avLeo.tFoot.R = leoFootR.at(t).set(-0.3 - 0.145, 0.095, -0.1);
    };
    avBunty.beforeIK = () => { avBunty.tHand.R = buntyR.at(t); };
    avTte.beforeIK = () => { avTte.tHand.R = tteR.at(t); avTte.tHand.L = tteL.at(t); };

    // apply in dependency order (Uncle first, others read his anchors)
    uncle.apply(t);
    leo.apply(t);
    bunty.apply(t);
    tte.apply(t);
    p1.apply(t);
    p2.apply(t);
    mem.apply(t);
    bg1.apply(t);
    bg2.apply(t);
    avBg1.blob.visible = avBg2.blob.visible = avMem.blob.visible = false;
    const showBlob = (a: Avatar) => (a.blob.visible = a.blob.visible && true);
    [avLeo, avUncle, avBunty, avTte, avP1, avP2].forEach(showBlob);
    avUncle.blob.visible = avUncle.blob.visible && (t > 20.8);

    /* ---------- props */
    // juice box: always glued to Leo's left hand
    const jt = (t > 3.6 && t < 5.2) || (t > 45.9 && t < 47.0) ? 0 : 0;
    follow(juice, coach, avLeo.grip.L, [0, 0.03, 0.0], avLeo.root.rotation.y, jt);
    // samosa plate
    plate.visible = t > 15.1;
    if (plate.visible) follow(plate, coach, avBunty.grip.R, [0, 0.02, 0], avBunty.root.rotation.y, 0.0 + 0.3 * seg(t, 25.5, 25.9) * (1 - seg(t, 27, 27.5)), 0);
    // phone
    const phoneOn = t > 28.9 && t < 36.5;
    ph.group.visible = phoneOn;
    if (phoneOn) {
      const pq = qBasis(new V(-1, 0, 0), new V(0, 0, 1), new V(0, 1, 0));
      if (ph.group.parent !== avLeo.grip.R) avLeo.grip.R.add(ph.group);
      ph.group.position.set(0, 0.05, 0.075);
      ph.group.quaternion.copy(pq);
      ph.group.scale.setScalar(1.12);
      const buzz = t > 33.15 && t < 33.5 ? Math.sin(t * 190) * 0.004 : 0;
      ph.group.position.x += buzz;
      const page = t < 29.9 ? 'off' : t < 30.45 ? 'lock' : t < 31.1 ? 'home' : t < 33.12 ? 'form' : 'done';
      const press = seg(t, 32.78, 32.95) * (1 - seg(t, 33.0, 33.15));
      ph.set({ page: t > 29.7 && t < 29.9 ? 'lock' : page, press, fill: seg(t, 31.35, 32.55, 'lin'), t });
      // thumb: rests low-right, then taps the screen (home button, fields, SUBMIT)
      const tap = Math.max(seg(t, 30.7, 30.8) * (1 - seg(t, 30.85, 30.95)), seg(t, 31.6, 31.7) * (1 - seg(t, 31.75, 31.85)), press);
      const rest = new V(0.07, -0.1, 0.05);
      const tipRest = new V(0.015, -0.095, 0.04);
      const tipOn = ph.submitLocal.clone().add(new V(0.0, t < 31.2 ? 0.07 : 0, 0.002));
      const tip = tipRest.clone().lerp(tipOn, Math.max(tap, seg(t, 30.2, 30.6) * 0.0 + (t > 30.6 && t < 33.5 ? 0.35 * seg(t, 30.6, 30.7) : 0)));
      const dir = tip.clone().sub(rest);
      thumb.position.copy(rest.clone().add(tip).multiplyScalar(0.5));
      thumb.scale.z = dir.length();
      thumb.quaternion.setFromUnitVectors(new V(0, 0, 1), dir.normalize());
      thumb.visible = t > 30.4;
    } else if (ph.group.parent !== coach) {
      // phone tucked back into the jacket pocket (hidden by the hip)
      ph.group.visible = false;
    }
    // chart for TTE
    chart.visible = t > 34.9;
    const cq = qBasis(new V(-1, 0, 0), new V(0, 0, 1), new V(0, 1, 0));
    if (chart.parent !== avTte.grip.L) avTte.grip.L.add(chart);
    chart.position.set(0, 0.08, 0.1);
    chart.quaternion.copy(cq);
    // receipt: in TTE's right hand, then lands on the blanket
    rec.visible = t > 36.6;
    if (t < 39.05) {
      if (rec.parent !== avTte.grip.R) avTte.grip.R.add(rec);
      rec.position.set(0, 0.0, 0.03);
      rec.rotation.set(0, 0, 0);
      rec.scale.setScalar(1.25);
    } else {
      if (rec.parent !== coach) coach.add(rec);
      const k = seg(t, 39.05, 39.2, 'in');
      const start = blanketTop().add(new V(0, 0.16, 0.0));
      rec.position.copy(start.lerp(blanketTop().add(new V(0, 0.002, 0)), k));
      rec.rotation.set(0, 0.35 - 0.2 * k, 0);
      rec.scale.setScalar(1.25);
    }
    // suitcase: stands by the berth, lifted by the left hand, then hooked on the left elbow for the climb
    if (t < 41.95) drop(suit, coach, SUIT0, 0.2);
    else {
      const hGrip = avUncle.grip.L.getWorldPosition(new V());
      const hElb = avUncle.arm.L.el.getWorldPosition(new V()).add(new V(0, -0.03, 0.0));
      const hook = seg(t, 42.35, 42.7);
      hElb.z += 0.42 * seg(t, CLIMB0, CLIMB0 + 0.4) * (t > 44.0 && t < 44.5 ? 0.35 : 1);
      const handle = hGrip.lerp(hElb, hook);
      const swing = Math.sin(t * 6.5) * 0.04 * seg(t, 42.4, 42.8) * (1 - seg(t, 45.4, 46.3));
      suit.position.copy(handle.sub(new V(0, 0.905, 0)));
      suit.rotation.set(0, 0.2 + (PI / 2) * seg(t, 42.5, 42.9) * 0, swing);
      if (t > 45.4) {
        const k2 = seg(t, 45.6, 46.7);
        const flat = new V(0.28, TRAIN.upperTop + 0.15, -0.55);
        suit.position.lerp(flat, k2);
        suit.rotation.set(0, 0.2 * (1 - k2), swing + (PI / 2) * k2);
      }
    }
    // heel holes show in the final shot
    avUncle.setHoles(t > 41.5);
    avMem.setSandals(true);
    sun.intensity = 0;

    // settings-driven lights are on the env rig
    const cut = evalCamera(cuts, t, camera);
    if ((cut.id === '4C' || cut.id === '4D') && ph.group.visible) {
      // phone inserts ride with the phone so the screen stays framed (camera stays steady relative to it)
      const P = ph.group.getWorldPosition(new V());
      const ry = avLeo.root.rotation.y;
      const f = new V(Math.sin(ry), 0, Math.cos(ry));
      const right = new V(-Math.cos(ry), 0, Math.sin(ry));
      const d = cut.id === '4C' ? 0.9 : 0.5, up = cut.id === '4C' ? 0.5 : 0.25, rr = cut.id === '4C' ? -0.75 : -0.6;
      camera.position.copy(P).addScaledVector(f, -d).addScaledVector(right, rr).add(new V(0, up, 0));
      camera.lookAt(P.clone().add(new V(0, 0.01, 0)));
      camera.fov = cut.id === '4C' ? 30 : 24;
      camera.updateProjectionMatrix();
    }
  }

  const carryHandle = () => {
    const lift = seg(t_, 41.95, 42.35);
    const grab = SUIT0.clone().add(new V(0, 0.905, 0));
    const carry = avUncle.body.localToWorld(new V(0.52, 0.3, 0.12));
    return grab.lerp(carry, lift);
  };

  return {
    id: 'hinglish',
    scene,
    camera,
    duration: DUR,
    cuts,
    update,
    applySettings(s: SceneSettings) {
      env.lights.hemi.intensity = s.ambient;
      env.lights.spot.intensity = s.keyLight.intensity;
      env.lights.spot.color.setHex(s.keyLight.color);
      env.lights.fill.intensity = s.fillLight.intensity;
      env.lights.fill.color.setHex(s.fillLight.color);
    },
    dispose() {
      scene.traverse((o: any) => { o.geometry?.dispose?.(); });
    },
  };
}
