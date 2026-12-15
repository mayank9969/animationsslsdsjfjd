import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Character, compile, evalPose, sampleTrack, Tracks, D } from "./rig";
import { makeBunty, makeGuest1, makeGuest3, makeKabir, makeLeo } from "./chars";
import { basisQuat, buildSet, LOCK, makeCrate, makeJuice, makeKey, makePhone, makeSign, SetHandles } from "./set";
import { drawGuestPhone, drawKabirPhone, drawSign, drawTV, Lang } from "./textures";
import {
  BUNTY_KEYS, boltOut, crateHold, Cue, DEFAULT_CUES, doorAngle, DURATION, econ, FPS, G1_KEYS, G3_KEYS, KABIR_KEYS,
  keyTurn, keyVisible, LEO_KEYS, leverAngle, SHOTS, signHold, Speaker, CamKey, TOTAL_FRAMES,
} from "./script";

type CharId = "leo" | "kabir" | "g1" | "bunty" | "g3";
const IDS: CharId[] = ["leo", "kabir", "g1", "bunty", "g3"];


interface Rig {
  ch: Character;
  tracks: Tracks;
  dist: Float32Array; // cumulative path length, 120 Hz
  pose?: any;
}

const CAM_PARAMS: (keyof CamKey)[] = ["px", "py", "pz", "lx", "ly", "lz", "fov", "fx", "fy", "fz", "ap"];

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 60);
  composer!: EffectComposer;
  bokeh!: BokehPass;
  set: SetHandles;
  rigs = {} as Record<CharId, Rig>;
  lang: Lang = "hi";
  cues: Cue[] = DEFAULT_CUES.map((c) => ({ ...c }));
  width = 540; height = 960;
  currentShot = 0;
  shotTracks: Tracks[];

  sign = makeSign();
  kPhone = makePhone(512, 1024, 1.0);
  gPhones: ReturnType<typeof makePhone>[] = [];
  juice = makeJuice();
  keyWrap = new THREE.Group();
  keyInner = new THREE.Group();
  crate = makeCrate();

  private tmpV = new THREE.Vector3();
  private tmpV2 = new THREE.Vector3();
    private phoneHoldQ = basisQuat([-1, 0, 0], [0, 0, 1], [0, 1, 0]);
  private signOff = new THREE.Vector3(-0.02, 0.27, 0.08);
  private crateOff = new THREE.Vector3(0.02, 0.08, 0.2);
  private signRest = { p: new THREE.Vector3(-0.82, 0.45, -1.88), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, 0.05, 0)) };
  private crateRest = { p: new THREE.Vector3(-0.35, 0.12, -1.78), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.2, 0)) };

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.set = buildSet(this.scene);

    // characters
    const chars: Record<CharId, Character> = { leo: makeLeo(), kabir: makeKabir(), g1: makeGuest1(), bunty: makeBunty(), g3: makeGuest3() };
    const keysFor: Record<CharId, any> = { leo: LEO_KEYS, kabir: KABIR_KEYS, g1: G1_KEYS, bunty: BUNTY_KEYS, g3: G3_KEYS };
    for (const id of IDS) {
      const ch = chars[id];
      this.scene.add(ch.root);
      const tracks = compile(keysFor[id]);
      const n = Math.ceil(DURATION * 120) + 1;
      const dist = new Float32Array(n);
      let px = sampleTrack(tracks.x, 0), pz = sampleTrack(tracks.z, 0), acc = 0;
      for (let i = 0; i < n; i++) {
        const t = i / 120;
        const x = sampleTrack(tracks.x, t), z = sampleTrack(tracks.z, t);
        acc += Math.hypot(x - px, z - pz);
        dist[i] = acc; px = x; pz = z;
      }
      this.rigs[id] = { ch, tracks, dist };
    }

    // props
    this.scene.add(this.sign.group);
    this.sign.group.traverse((o) => { (o as any).castShadow = true; });
    this.scene.add(this.crate);
    this.rigs.kabir.ch.mountL.add(this.kPhone.group);
    this.kPhone.group.position.set(0, 0.1, 0.055);
    this.kPhone.group.quaternion.copy(basisQuat([-1, 0, 0], [0, 0, 1], [0, 1, 0]));
    const gIds: CharId[] = ["g1", "bunty", "g3"];
    gIds.forEach((id) => {
      const p = makePhone(320, 640, 1.0);
      this.rigs[id].ch.mountR.add(p.group);
      p.group.position.set(0, 0.1, 0.055);
      p.group.quaternion.copy(basisQuat([-1, 0, 0], [0, 0, 1], [0, 1, 0]));
      this.gPhones.push(p);
    });
    this.rigs.leo.ch.mountR.add(this.juice);
    this.juice.position.set(0, -0.0, 0.05);
    this.juice.quaternion.copy(basisQuat([1, 0, 0], [0, 0, 1], [0, -1, 0]));
    this.rigs.leo.ch.mountL.add(this.keyWrap);
    this.keyWrap.add(this.keyInner);
    this.keyInner.add(makeKey());
    this.keyWrap.position.set(0, -0.06, 0);
    this.keyWrap.quaternion.copy(basisQuat([1, 0, 0], [0, -1, 0], [0, 0, -1]));

    this.shotTracks = SHOTS.map((s) => compile(s.keys as any));
    this.buildComposer(540, 960);
    this.setSize(540, 960);
  }

  private buildComposer(w: number, h: number) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bokeh = new BokehPass(this.scene, this.camera, { focus: 6, aperture: 0.006, maxblur: 0.012 });
    this.composer.addPass(this.bokeh);
    this.composer.addPass(new OutputPass());
  }

  setSize(w: number, h: number) {
    this.width = w; this.height = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /* ---------------------------------------------------------------- */
  private speech(id: CharId, t: number): number {
    for (const c of this.cues) {
      if (c.speaker !== id || c.vo) continue;
      if (t < c.start || t > c.end) continue;
      const text = this.lang === "hi" ? c.hi : c.en;
      const syl = Math.max(3, (text.match(/[aeiouAEIOU]+/g) || []).length);
      const x = (t - c.start) / Math.max(0.1, c.end - c.start);
      const ph = x * syl;
      const env = Math.min(1, (t - c.start) / 0.08, (c.end - t) / 0.1);
      const pulse = Math.abs(Math.sin(Math.PI * ph));
      const hash = Math.abs(Math.sin(Math.floor(ph) * 12.9898 + 4.1)) * 0.5 + 0.5;
      return Math.max(0, env) * (0.12 + 0.88 * pulse * (0.55 + 0.45 * hash)) * (c.amp ?? 1) * 0.85;
    }
    return 0;
  }

  /** object held "body-aligned": upright, facing the carrier's body yaw (+ offset), positioned from the hand */
  private blend(obj: THREE.Object3D, ch: Character, side: "L" | "R", off: THREE.Vector3, yawOff: number, rest: { p: THREE.Vector3; q: THREE.Quaternion }, w: number) {
    const mount = side === "L" ? ch.mountL : ch.mountR;
    mount.getWorldPosition(this.tmpV);
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ch.root.rotation.y + yawOff);
    const o = off.clone().applyQuaternion(yawQ);
    this.tmpV.add(o);
    const q = yawQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0, 0)));
    obj.position.lerpVectors(rest.p, this.tmpV, w);
    obj.position.y += Math.sin(Math.PI * Math.min(1, Math.max(0, w))) * 0.08;
    obj.quaternion.slerpQuaternions(rest.q, q, w);
  }

  currentFrameState: { t: number; shot: number } = { t: 0, shot: 0 };

  renderFrame(frame: number) {
    frame = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(frame)));
    const t = frame / FPS;
    const E = econ(t, this.lang);

    // characters
    for (const id of IDS) {
      const r = this.rigs[id];
      const pose = evalPose(r.tracks, t);
      const i = Math.min(r.dist.length - 1, Math.round(t * 120));
      const dist = r.dist[i];
      const di = Math.max(0, i - 6), dj = Math.min(r.dist.length - 1, i + 6);
      const speed = (r.dist[dj] - r.dist[di]) / ((dj - di) / 120);
      const walkAmt = Math.max(0, Math.min(1, (speed - 0.12) / 0.7)) * (1 - pose.sit);
      const phase = (dist / 1.25) * Math.PI * 2;
      r.pose = pose;
      r.ch.apply(pose, phase, walkAmt, t);
      // blink
      const bp = (t + r.ch.def.blinkOffset) % 3.6;
      const blink = bp < 0.14 ? 1 - Math.sin((bp / 0.14) * Math.PI) * 0.95 : 1;
      r.ch.drawFace({ gx: pose.gx, gy: pose.gy, smile: pose.smile, brow: pose.brow, worry: pose.worry, bAsym: pose.bAsym, mO: pose.mO, eye: pose.eye, smirk: pose.smirk, blush: pose.blush, speech: this.speech(id, t), blink });
    }
    this.scene.updateMatrixWorld(true);

    // door / lock
    const ang = doorAngle(t);
    this.set.doorPivot.rotation.y = ang * D;
    this.set.lever.rotation.z = -leverAngle(t) * D;
    this.set.bolt.position.x = 1.075 - 0.035 * (1 - boltOut(t));
    this.set.doorSpill.intensity = 14 * Math.sin((ang / 96) * Math.PI / 2);

    // key
    this.keyWrap.visible = keyVisible(t);
    this.keyInner.rotation.y = keyTurn(t);
    // keep the key aimed at the lock while inserted
    void LOCK;

    // sign + crate
    drawSign(this.sign.ctx, E); this.sign.tex.needsUpdate = true;
    {
      const kp = this.rigs.kabir.pose;
      const hang = kp ? Math.min(1, Math.max(0, (70 - (kp.Rf + kp.Re)) / 30)) : 0;
      const sh = hang * hang * (3 - 2 * hang);
      this.signOff.y = 0.27 - 0.6 * sh;
    }
    this.blend(this.sign.group, this.rigs.kabir.ch, "R", this.signOff, 0.42, this.signRest, signHold(t));
    const cw = crateHold(t);
    this.blend(this.crate, this.rigs.kabir.ch, "L", this.crateOff, 0, this.crateRest, cw);
    this.crate.visible = true;

    // phones
    {
      // insert cheat: tilt Kabir's phone toward the lens so the screen reads (he "shows" it to us)
      const g = this.kPhone.group;
      g.quaternion.copy(this.phoneHoldQ);
      const w = Math.min(Math.max((t - 28.8) / 0.5, 0), Math.max((32.5 - t) / 0.5, 0), 1);
      if (w > 0.001) {
        this.scene.updateMatrixWorld(true);
        const P = new THREE.Vector3(); g.getWorldPosition(P);
        const yaw = this.rigs.kabir.ch.root.rotation.y;
        const C = P.clone().add(new THREE.Vector3(Math.sin(yaw), 0.04, Math.cos(yaw)).multiplyScalar(0.62));
        // float the phone off the hand toward the lens so fingers don't cover the screen
        g.position.set(0, 0.1, 0.055).addScaledVector(new THREE.Vector3(0, 0, 0), 0);
        g.lookAt(C);
        g.position.set(0, 0.1 + 0.0, 0.055 + 0.0);
        const look = g.quaternion.clone();
        g.quaternion.slerpQuaternions(this.phoneHoldQ, look, w);
        const lift = new THREE.Vector3(Math.sin(yaw) * 0.13, 0.13, Math.cos(yaw) * 0.13).multiplyScalar(w);
        const par = g.parent!;
        par.updateWorldMatrix(true, false);
        const wp = P.clone().add(lift);
        g.position.copy(par.worldToLocal(wp));
      }
    }
    this.kPhone.group.visible = t < 41.6;
    drawKabirPhone(this.kPhone.ctx, E); this.kPhone.tex.needsUpdate = true;
    this.gPhones.forEach((p, i) => { drawGuestPhone(p.ctx, i, E); p.tex.needsUpdate = true; });

    // tv
    drawTV(this.set.tv.ctx, t); this.set.tv.tex.needsUpdate = true;

    this.scene.updateMatrixWorld(true);
    this.applyCamera(t);
    this.composer.render();
  }

  private applyCamera(t: number) {
    let si = SHOTS.findIndex((s) => t >= s.t0 && t < s.t1);
    if (si < 0) si = SHOTS.length - 1;
    this.currentShot = si;
    const shot = SHOTS[si];
    const tr = this.shotTracks[si];
    const v: Record<string, number> = {};
    for (const p of CAM_PARAMS) if (tr[p]) v[p] = sampleTrack(tr[p], t);
    const cam = this.camera;
    const focus = this.tmpV2;

    if (shot.dynamic === "phone") {
      // over-the-shoulder insert: aim at Kabir's phone screen
      const ph = this.kPhone.group;
      const pos = new THREE.Vector3(), q = new THREE.Quaternion();
      ph.getWorldPosition(pos); ph.getWorldQuaternion(q);
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
      const k = (t - shot.t0) / (shot.t1 - shot.t0);
      const dist = 0.6 - 0.08 * k;
      cam.position.copy(pos).addScaledVector(n, dist).addScaledVector(right, -0.1).addScaledVector(up, 0.26);
      const look = pos.clone().addScaledVector(up, -0.005);
      cam.lookAt(look);
      cam.fov = v.fov ?? 27;
      focus.copy(pos);
    } else {
      cam.position.set(v.px, v.py, v.pz);
      // very gentle handheld-free breathing on moving shots only
      cam.lookAt(v.lx, v.ly, v.lz);
      cam.fov = v.fov;
      focus.set(v.fx, v.fy, v.fz);
    }
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    const dist = cam.position.distanceTo(focus);
    const u = (this.bokeh as any).uniforms;
    u.focus.value = dist;
    u.aperture.value = (v.ap ?? 0.006) * (this.height / 960);
    u.maxblur.value = 0.014;
    this.currentFrameState = { t, shot: si };
  }

  getCharWorld(id: CharId) { return this.rigs[id].ch.root.position.clone(); }
  setLang(l: Lang) { this.lang = l; }
  dispose() { this.renderer.dispose(); }
}

export type { Speaker };
