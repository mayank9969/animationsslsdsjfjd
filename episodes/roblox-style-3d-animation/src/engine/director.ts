import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Char, POSE_DEFAULT, type CharId, type Pose } from "./rig";
import { buildWorld, L, type World } from "./world";
import { ANCHORS, CHAR_IDS, GAZE, TRACKS, X as _X, ease, samplePose, stepAt, sweatAmount, steamEars, steamMouth, type Anchor, type GazeTarget } from "./anim";
import { CUES, FPS, SHOTS, SOURCE_TOTAL_FRAMES, TOTAL_FRAMES, mouthAt, shotAt, sourceFrameAtOutputFrame, type CamKey, type Lang, type Vec3 } from "../data/timeline";

void _X;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const wrapA = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
const sstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface RenderOpts { lang: Lang; dof: boolean }

const CARTON_SCALE = 0.8;
const BOX_REST2 = new THREE.Vector3(7.1, 3.0, -3.0);

export class Director {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.25, 160);
  composer: EffectComposer;
  bokeh: BokehPass;
  world: World;
  chars: Record<CharId, Char>;
  mirrorKabir: Char;
  mirrorBunty: Char;
  cum: Record<CharId, Float32Array>;
  dropStart = new THREE.Vector3();
  lastShotId = "";
  lastFrame = -1;
  info = { shot: "", focus: 0, fov: 40 };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.scene.background = new THREE.Color(0x1a2036);
    this.world = buildWorld(this.scene);
    this.chars = { kabir: new Char("kabir"), leo: new Char("leo"), bunty: new Char("bunty"), date: new Char("date") };
    for (const id of CHAR_IDS) this.scene.add(this.chars[id].root);
    this.mirrorKabir = new Char("kabir");
    this.mirrorKabir.setShadows(false);
    this.world.mirrorGroup.add(this.mirrorKabir.root);
    this.mirrorBunty = new Char("bunty");
    this.mirrorBunty.setShadows(false);
    this.world.mirrorGroup.add(this.mirrorBunty.root);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bokeh = new BokehPass(this.scene, this.camera, { focus: 10, aperture: 0.0006, maxblur: 0.012 });
    this.composer.addPass(this.bokeh);
    this.composer.addPass(new OutputPass());

    // cumulative travel distance for the procedural walk cycle
    this.cum = {} as Record<CharId, Float32Array>;
    for (const id of CHAR_IDS) {
      const arr = new Float32Array(SOURCE_TOTAL_FRAMES + 1);
      let px = 0;
      let pz = 0;
      let c = 0;
      for (let f = 0; f <= SOURCE_TOTAL_FRAMES; f++) {
        const p = samplePose(TRACKS[id], f);
        if (f > 0) {
          const d = Math.hypot(p.px - px, p.pz - pz);
          if (d < 2.2) c += d;
        }
        px = p.px;
        pz = p.pz;
        arr[f] = c;
      }
      this.cum[id] = arr;
    }
    // where does the cologne leave Kabir's hand?
    this.solveChars(925, "hi");
    this.chars.kabir.handR.getWorldPosition(this.dropStart);
    this.setSize(540, 960);
  }

  setSize(w: number, h: number, pixelRatio = 1) {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /* ------------------------------ helpers ---------------------------- */
  private rootToWorld(p: Pose, x: number, y: number, z: number, out = new THREE.Vector3()) {
    const c = Math.cos(p.yaw);
    const s = Math.sin(p.yaw);
    return out.set(p.px + x * c + z * s, y, p.pz - x * s + z * c);
  }

  private headApprox(p: Pose, out = new THREE.Vector3()) {
    return out.set(p.px, 4.65 + p.py, p.pz);
  }

  private camAt(f: number, poses: Record<CharId, Pose>) {
    const shot = shotAt(f);
    const keys = shot.keys;
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1].f <= f) i++;
    const a = keys[i];
    const b = keys[Math.min(i + 1, keys.length - 1)];
    const t = b === a ? 0 : (f - a.f) / Math.max(1, b.f - a.f);
    let e: number;
    switch (a.ease) {
      case "expo": e = 1 - Math.pow(2, -10 * clamp(t, 0, 1)); break;
      case "lin": e = clamp(t, 0, 1); break;
      case "out": e = ease(t, "out"); break;
      case "in": e = ease(t, "in"); break;
      default: e = ease(t, "io");
    }
    const at = (k: CamKey) => {
      if (typeof k.at === "string") return this.headApprox(poses[k.at]);
      return new THREE.Vector3(...(k.at as Vec3));
    };
    const pos = new THREE.Vector3(...a.pos).lerp(new THREE.Vector3(...b.pos), e);
    const tgt = at(a).lerp(at(b), e);
    const fov = a.fov + (b.fov - a.fov) * e;
    // gentle handheld
    const sh = shot.shake;
    const tt = f / FPS;
    pos.x += (Math.sin(tt * 1.7) + Math.sin(tt * 3.3 + 1)) * 0.035 * sh;
    pos.y += (Math.sin(tt * 2.1 + 2) + Math.sin(tt * 4.1)) * 0.03 * sh;
    tgt.x += Math.sin(tt * 2.3 + 0.5) * 0.04 * sh;
    tgt.y += Math.cos(tt * 1.9) * 0.04 * sh;
    return { shot, pos, tgt, fov, a, b, e };
  }

  private focusPoint(name: CamKey["focus"], poses: Record<CharId, Pose>, out: THREE.Vector3) {
    switch (name) {
      case "box": return out.copy(this.world.box.position).add(new THREE.Vector3(0, 1.4, 0));
      case "wrapper": return out.copy(this.world.wrapper.position);
      case "bottle": return out.copy(this.world.bottle.position).add(new THREE.Vector3(0, 0.6, 0));
      case "bunty": return this.headApprox(poses.bunty, out);
      case "kabir": return this.headApprox(poses.kabir, out);
      case "leo": return this.headApprox(poses.leo, out);
      case "date": return this.headApprox(poses.date, out);
      case "label": return out.copy(this.world.label.position);
      case "hands": return this.rootToWorld(poses.leo, 0, 3.3, 1.5, out);
      case "fridge": return out.set(16, 4, -10.5);
      case "milk": return out.copy(this.world.milk.position);
      case "door": return out.set(0, 4, 14.5);
    }
  }

  private gazeTargetPos(t: GazeTarget, who: CharId, poses: Record<CharId, Pose>, camPos: THREE.Vector3, out: THREE.Vector3) {
    switch (t) {
      case "bunty": case "kabir": case "leo": case "date": return this.headApprox(poses[t], out);
      case "cam": return out.copy(camPos);
      case "mirror": return out.set(L.MIRROR_X, 5.0, -14);
      case "box": return out.copy(this.world.box.position).add(new THREE.Vector3(0, 1.3, 0));
      case "label": return out.copy(this.world.label.position);
      case "fridge": return out.set(16, 4, -10);
      case "milk": return this.rootToWorld(poses.bunty, -0.4, 3.9, 1.1, out);
      case "door": return out.set(0, 4.5, 14.5);
      case "floor": return this.rootToWorld(poses[who], 0, 0.2, 1.8, out);
      default: return null;
    }
  }

  private gazeAngles(p: Pose, head: THREE.Vector3, tgt: THREE.Vector3 | null) {
    if (!tgt) return { hy: 0, hp: 0, lx: 0, ly: 0 };
    const dx = tgt.x - head.x;
    const dz = tgt.z - head.z;
    const rel = wrapA(Math.atan2(dx, dz) - p.yaw);
    const hy = clamp(rel, -1.15, 1.15) * 0.85;
    const lx = clamp((rel - hy) / 0.6, -1, 1);
    const pitch = Math.atan2(tgt.y - head.y, Math.hypot(dx, dz));
    const hp = clamp(-pitch * 0.8, -0.5, 0.55);
    const ly = clamp((-pitch - -hp) / 0.4, -1, 1) * 0.8;
    return { hy, hp, lx, ly };
  }

  /* ------------------------- character solve ------------------------- */
  solveChars(f: number, lang: Lang, camPos = new THREE.Vector3(2, 5, 10)) {
    const poses = {} as Record<CharId, Pose>;
    for (const id of CHAR_IDS) poses[id] = samplePose(TRACKS[id], f);
    const head = new THREE.Vector3();
    const tgt = new THREE.Vector3();
    for (const id of CHAR_IDS) {
      const p = poses[id];
      // gaze (with 7-frame cross-fade between targets)
      const list = GAZE[id];
      let gi = 0;
      while (gi < list.length - 1 && list[gi + 1][0] <= f) gi++;
      const cur = list[gi];
      const prev = list[Math.max(0, gi - 1)];
      const w = clamp((f - cur[0]) / 7, 0, 1);
      this.headApprox(p, head);
      const gc = this.gazeAngles(p, head, this.gazeTargetPos(cur[1], id, poses, camPos, tgt));
      const gp = this.gazeAngles(p, head, this.gazeTargetPos(prev[1], id, poses, camPos, tgt));
      const sw = sstep(0, 1, w);
      p.hy += gp.hy + (gc.hy - gp.hy) * sw;
      p.hp += gp.hp + (gc.hp - gp.hp) * sw;
      p.lookx = gp.lx + (gc.lx - gp.lx) * sw;
      p.looky = gp.ly + (gc.ly - gp.ly) * sw;

      // dialogue-driven mouth + talking body language (replaceable via mouthAt)
      const cue = CUES.find((c) => c.who === id && f >= c.start && f < c.end + 1);
      if (cue) {
        const m = mouthAt(cue, lang, Math.min(f, cue.end));
        p.mo = m.mo;
        p.mw *= m.mw;
        p.hp += Math.sin(f * 0.62 + id.length) * 0.035;
        p.hr += Math.sin(f * 0.21 + id.length * 2) * 0.03;
        p.brow += Math.sin(f * 0.37) * 0.12;
        p.py += Math.abs(Math.sin(f * 0.5)) * 0.03;
      }
      // blink
      const bp = Math.floor((f + id.length * 23) % 92);
      if (bp < 4) p.eye *= [0.55, 0.1, 0.1, 0.55][bp];
      // breathing
      p.py += Math.sin(f * 0.13 + id.length) * 0.025;
      p.lean += Math.sin(f * 0.13 + id.length) * 0.008;
      // walk cycle
      const c = this.cum[id];
      const cumulativeAt = (atFrame: number) => {
        const x = clamp(atFrame, 0, c.length - 1);
        const i = Math.floor(x);
        const t = x - i;
        return c[i] + (c[Math.min(i + 1, c.length - 1)] - c[i]) * t;
      };
      const distance = cumulativeAt(f);
      const speed = f > 2 ? (distance - cumulativeAt(f - 3)) / 3 : 0;
      const amp = clamp(speed / 0.18, 0, 1) * (speed > 0.3 ? 1.35 : 1.0) * 0.75;
      const phase = distance * 1.1;
      (p as Pose & { _amp?: number; _ph?: number })._amp = amp;
      (p as Pose & { _amp?: number; _ph?: number })._ph = phase;
    }
    // pass 1 (roots + FK) so we can read mouth / box positions
    for (const id of CHAR_IDS) {
      const p = poses[id] as Pose & { _amp: number; _ph: number };
      this.chars[id].apply(p, p._amp, p._ph, f / FPS);
    }
    return poses;
  }

  /* ------------------------------ render ----------------------------- */
  render(frame: number, opts: RenderOpts) {
    const outputFrame = clamp(Math.round(frame), 0, TOTAL_FRAMES - 1);
    const f = clamp(sourceFrameAtOutputFrame(outputFrame, opts.lang), 0, SOURCE_TOTAL_FRAMES - 1);
    const W = this.world;
    const ch = this.chars;

    // camera first (gaze needs camera position)
    const roughPoses = {} as Record<CharId, Pose>;
    for (const id of CHAR_IDS) roughPoses[id] = samplePose(TRACKS[id], f);
    const cam = this.camAt(f, roughPoses);

    const poses = this.solveChars(f, opts.lang, cam.pos);
    // Character keys should frame the rig's actual head after posing, not a fixed
    // root-height estimate; apply only the tracking correction so handheld shake remains.
    const aimAt = (key: CamKey, poseSet: Record<CharId, Pose>, posed: boolean) => {
      if (typeof key.at === "string") {
        const id = key.at as CharId;
        return posed
          ? ch[id].headWorld(new THREE.Vector3())
          : this.headApprox(poseSet[id]);
      }
      return new THREE.Vector3(...(key.at as Vec3));
    };
    const actualAim = aimAt(cam.a, poses, true).lerp(aimAt(cam.b, poses, true), cam.e);
    const roughAim = aimAt(cam.a, roughPoses, false).lerp(aimAt(cam.b, roughPoses, false), cam.e);
    cam.tgt.add(actualAim.sub(roughAim));

    /* ------- box + label (depend only on Leo's root) ------- */
    const leoP = poses.leo;
    const restBox = L.BOX_REST;
    const box = W.box;
    let lidAngle = 3.45;
    if (f < 540) {
      box.position.copy(restBox);
      box.rotation.set(0, 0, 0);
    } else {
      const held = new THREE.Vector3();
      ch.leo.root.localToWorld(held.set(0, 2.65 + Math.sin(f * 0.1) * 0.015, 1.5));
      const hb = sstep(765, 830, f);
      box.position.copy(held).lerp(BOX_REST2, hb);
      box.rotation.set(-0.12 * (1 - hb), leoP.yaw * (1 - hb), 0);
      lidAngle = 0.12 - 0.1 * hb;
    }
    W.lid.rotation.z = lidAngle;
    box.updateMatrixWorld(true);

    // label
    const label = W.label;
    const peel = sstep(594, 738, f);
    const curl = 1 - sstep(738, 762, f);
    this.updateLabelGeometry(peel, curl);
    {
      const boxFront = new THREE.Matrix4().multiplyMatrices(box.matrixWorld, new THREE.Matrix4().makeTranslation(0, 0.65, 1.312));
      const pB = new THREE.Vector3();
      const qB = new THREE.Quaternion();
      const sB = new THREE.Vector3();
      boxFront.decompose(pB, qB, sB);
      const leoYawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), leoP.yaw);
      const lowQ = leoYawQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.25, Math.PI, 0)));
      const upQ = leoYawQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.1, 0, 0)));
      const lowP = ch.leo.root.localToWorld(new THREE.Vector3(0, 3.0, 1.3));
      const upP = ch.leo.root.localToWorld(new THREE.Vector3(0, 3.45 + Math.sin(f * 0.37) * 0.012, 1.7));
      if (f < 738) {
        label.position.copy(pB);
        label.quaternion.copy(qB);
        label.scale.setScalar(1);
      } else if (f < 780) {
        const t = sstep(738, 780, f);
        label.position.copy(pB).lerp(lowP, t);
        label.quaternion.copy(qB).slerp(lowQ, t);
        label.scale.setScalar(1 + 0.0 * t);
      } else if (f < 840) {
        label.position.copy(lowP);
        label.quaternion.copy(lowQ);
        label.scale.setScalar(1);
      } else if (f < 884) {
        const t = sstep(840, 884, f);
        label.position.copy(lowP).lerp(upP, t);
        label.quaternion.copy(lowQ).slerp(upQ, t);
        label.scale.setScalar(1 + 0.3 * t);
      } else if (f < 1140) {
        label.position.copy(upP);
        label.quaternion.copy(upQ);
        label.scale.setScalar(1.3);
      }
      if (f >= 1140) {
        // hanging from Leo's left hand (positioned after final pose below)
        label.scale.setScalar(0.85);
      }
      label.updateMatrixWorld(true);
    }

    /* ------- hand anchors (IK overrides) ------- */
    const doorOpen = f < 1572 ? 0 : ease((f - 1572) / 28, "out");
    const fridgeOpen = f < 1172 ? 0 : ease((f - 1172) / 10, "out");
    W.fridgeDoor.rotation.y = fridgeOpen * 1.95;
    W.doorGroup.rotation.y = doorOpen * 1.6;
    W.thumb.rotation.z = sstep(1560, 1566, f) * Math.PI / 2;
    W.fridgeDoor.updateMatrixWorld(true);
    W.doorGroup.updateMatrixWorld(true);

    const anchorPos = (a: Anchor, out: THREE.Vector3): THREE.Vector3 | null => {
      switch (a) {
        case "boxL": return box.localToWorld(out.set(1.62, 0.65, 0.2));
        case "boxR": return box.localToWorld(out.set(-1.62, 0.65, 0.2));
        case "labelEnd": return label.localToWorld(out.set(this.labelEnd.x, this.labelEnd.y, this.labelEnd.z));
        case "labelL": return label.localToWorld(out.set(1.3, -0.2, 0.0));
        case "labelR": return label.localToWorld(out.set(-1.3, -0.2, 0.0));
        case "fridgeHandle": return W.fridgeDoor.localToWorld(out.set(-3.05, 4.1, 0.65));
        case "knob": return W.doorGroup.localToWorld(out.set(4.3, 3.6, -0.7));
        case "thumb": return W.doorGroup.localToWorld(out.set(4.0, 4.5, -0.5));
        default: return null;
      }
    };
    const sideLocal = (id: CharId, side: "L" | "R", p: Pose) => {
      const list = ANCHORS[id][side];
      const cur = stepAt(list, f);
      let idx = 0;
      for (let i = 0; i < list.length; i++) if (f >= list[i][0]) idx = i;
      const prev = list[Math.max(0, idx - 1)][1];
      const t = sstep(0, 8, f - list[idx][0]);
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      const pa = anchorPos(cur, a);
      const pb = anchorPos(prev, b);
      if (!pa) return null;
      const target = pb && t < 1 ? b.lerp(a, t) : a;
      const wgt = pb ? 1 : t;
      const loc = ch[id].root.worldToLocal(target.clone());
      void p;
      return { loc, w: wgt };
    };
    for (const id of ["leo", "kabir"] as CharId[]) {
      const p = poses[id];
      for (const side of ["L", "R"] as const) {
        const s = sideLocal(id, side, p);
        if (!s) continue;
        const [kx, ky, kz, kw] = side === "L" ? (["lx", "ly", "lz", "lw"] as const) : (["rx", "ry", "rz", "rw"] as const);
        p[kx] = p[kx] + (s.loc.x - p[kx]) * s.w;
        p[ky] = p[ky] + (s.loc.y - p[ky]) * s.w;
        p[kz] = p[kz] + (s.loc.z - p[kz]) * s.w;
        p[kw] = Math.max(p[kw], s.w);
      }
    }
    // Bunty's straw finds his mouth
    {
      const p = poses.bunty;
      if (p.sip > 0.001 && f >= 1200) {
        const mouth = ch.bunty.neck.localToWorld(new THREE.Vector3(0, 0.38, 0.66));
        const off = this.strawTipOffset(p.yaw);
        const tgtW = mouth.sub(off);
        const loc = ch.bunty.root.worldToLocal(tgtW);
        p.rx += (loc.x - p.rx) * p.sip;
        p.ry += (loc.y - p.ry) * p.sip;
        p.rz += (loc.z - p.rz) * p.sip;
        p.rw = Math.max(p.rw, p.sip);
      }
    }
    // pass 2
    for (const id of CHAR_IDS) {
      const p = poses[id] as Pose & { _amp: number; _ph: number };
      ch[id].apply(p, p._amp, p._ph, f / FPS);
    }
    this.mirrorKabir.apply(poses.kabir as Pose & { _amp: number; _ph: number }, (poses.kabir as Pose & { _amp: number })._amp, (poses.kabir as Pose & { _ph: number })._ph, f / FPS);

    {
      const bp = poses.bunty as Pose & { _amp: number; _ph: number };
      this.mirrorBunty.apply(bp, bp._amp, bp._ph, f / FPS);
    }

    /* ------- hand-attached props ------- */
    this.placeProps(f, poses);

    /* ------- particles ------- */
    this.updateParticles(f, poses);

    /* ------- lights ------- */
    W.fridgeLight.intensity = fridgeOpen * 30;
    W.fridgeGlow.emissiveIntensity = fridgeOpen * 0.28;

    /* ------- camera + DOF ------- */
    const camObj = this.camera;
    camObj.position.copy(cam.pos);
    camObj.fov = cam.fov;
    camObj.updateProjectionMatrix();
    camObj.lookAt(cam.tgt);
    camObj.updateMatrixWorld(true);
    const fwd = new THREE.Vector3();
    camObj.getWorldDirection(fwd);
    const pa = this.focusPoint(cam.a.focus, poses, new THREE.Vector3());
    const pb = this.focusPoint(cam.b.focus, poses, new THREE.Vector3());
    const da = pa!.sub(cam.pos).dot(fwd);
    const db = pb!.sub(cam.pos).dot(fwd);
    const focusDist = Math.max(0.5, da + (db - da) * (cam.a.focus === cam.b.focus ? 0 : sstep(0, 1, cam.e)));
    const dofOn = opts.dof && cam.shot.dof > 0;
    this.bokeh.enabled = dofOn;
    (this.bokeh.uniforms as Record<string,{value:number}>)["focus"].value = focusDist;
    (this.bokeh.uniforms as Record<string,{value:number}>)["aperture"].value = 0.0010 * cam.shot.dof * (16 / Math.max(14, cam.fov * 0.9 + 10)) ;
    (this.bokeh.uniforms as Record<string,{value:number}>)["maxblur"].value = 0.011;
    this.info = { shot: cam.shot.id, focus: focusDist, fov: cam.fov };
    this.lastFrame = f;
    this.composer.render();
  }

  /* ----------------------------- label bend --------------------------- */
  labelEnd = new THREE.Vector3(-1.3, 0, 0);
  private updateLabelGeometry(p: number, curl: number) {
    const geo = this.world.label.geometry as THREE.PlaneGeometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const base = this.world.labelBase;
    const Wd = 2.6;
    const fx = -Wd / 2 + Wd * p;
    const a0 = 1.15 * curl;
    const kk = 0.5 * curl;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      let x = bx;
      let z = 0;
      if (p > 0.0001 && bx < fx) {
        const s = fx - bx;
        if (kk > 1e-4) {
          x = fx - (Math.sin(a0 + kk * s) - Math.sin(a0)) / kk;
          z = (Math.cos(a0) - Math.cos(a0 + kk * s)) / kk;
        } else {
          x = fx - s * Math.cos(a0);
          z = s * Math.sin(a0);
        }
      }
      pos.setXYZ(i, x, by, z);
      if (i === 0) this.labelEnd.set(x, 0, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  private strawTipOffset(yaw: number) {
    // carton origin sits CARTON_SCALE*0.85 below the palm; tip of the bent straw relative to the palm
    const tipLocal = new THREE.Vector3(0, 3.19 * CARTON_SCALE - 0.85 * CARTON_SCALE, 0.49 * CARTON_SCALE);
    return tipLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  }

  /* ------------------------------ props ------------------------------ */
  private placeProps(f: number, poses: Record<CharId, Pose>) {
    const W = this.world;
    const ch = this.chars;
    const wp = new THREE.Vector3();
    const q = new THREE.Quaternion();

    // wrapper
    {
      const w = W.wrapper;
      const restP = W.box.position.clone().add(new THREE.Vector3(0, 1.34, -1.15));
      const restQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      if (f < 540) {
        const t = sstep(40, 72, f);
        ch.bunty.handR.getWorldPosition(wp);
        const flutter = Math.sin(f * 0.45) * 0.08 + Math.sin(f * 0.9) * 0.03;
        const sway = f >= 322 && f <= 346 ? Math.sin((f - 322) * 0.9) * 0.5 : 0;
        const heldQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 + flutter, poses.bunty.yaw + 0.6 + sway * 0.5, sway * 0.4, "YXZ"));
        w.position.copy(restP).lerp(wp.add(new THREE.Vector3(0, 0.25, 0.1)), t);
        w.quaternion.copy(restQ).slerp(heldQ, t);
        w.scale.setScalar(0.9 + 0.1 * t);
      } else {
        w.position.set(2.5, 3.03, -4.7);
        w.quaternion.copy(restQ);
        w.scale.setScalar(0.9);
      }
    }

    // cologne bottle
    {
      const b = W.bottle;
      if (f < 925) {
        const hq = new THREE.Quaternion();
        ch.kabir.handR.getWorldQuaternion(hq);
        ch.kabir.handR.getWorldPosition(wp);
        q.copy(hq).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
        b.quaternion.copy(q);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
        b.position.copy(wp).addScaledVector(up, -0.5);
      } else {
        this.simBottle(f, b);
      }
      W.bottleMirror.position.copy(b.position);
      W.bottleMirror.quaternion.copy(b.quaternion);
    }

    // milk carton + straw
    {
      const m = W.milk;
      m.visible = f >= 1200;
      if (m.visible) {
        ch.bunty.handR.getWorldPosition(wp);
        m.scale.setScalar(CARTON_SCALE);
        m.position.set(wp.x, wp.y - 0.85 * CARTON_SCALE, wp.z);
        m.rotation.set(0, poses.bunty.yaw, 0);
      }
    }

    // date's phone (left hand)
    {
      const ph = W.phone;
      ch.date.handL.getWorldPosition(wp);
      ph.position.copy(wp).add(new THREE.Vector3(0, 0.35, 0.05));
      ph.rotation.set(-0.2, poses.date.yaw, 0.15);
    }

    // label hanging in Leo's left hand after the reveal
    if (f >= 1140) {
      const l = W.label;
      ch.leo.handL.getWorldPosition(wp);
      l.position.copy(wp).add(new THREE.Vector3(0, -0.55, 0.1));
      l.rotation.set(-0.15, poses.leo.yaw + Math.PI, 0.05);
      l.updateMatrixWorld(true);
    }
  }

  private simBottle(f: number, b: THREE.Group) {
    const T = (f - 925) / FPS;
    const dt = 1 / 240;
    const g = 70;
    const pos = this.dropStart.clone();
    const v = new THREE.Vector3(0.9, 1.6, 1.4);
    let spin = 0;
    let w = 9;
    let bounces = 0;
    for (let t = 0; t < T; t += dt) {
      v.y -= g * dt;
      pos.addScaledVector(v, dt);
      spin += w * dt;
      if (pos.y < 0.3) {
        pos.y = 0.3;
        if (Math.abs(v.y) > 2.0) {
          v.y = -v.y * 0.42;
          v.x *= 0.7;
          v.z *= 0.7;
          w *= 0.55;
          bounces++;
        } else {
          v.set(v.x * 0.9, 0, v.z * 0.9);
          w *= 0.9;
        }
      }
    }
    void bounces;
    b.position.copy(pos);
    const lying = sstep(0, 0.5, T);
    b.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2 * lying + spin * (1 - lying) * 0.4, spin * 0.2 * (1 - lying), spin * 0.35, "ZXY"));
  }

  /* ---------------------------- particles ---------------------------- */
  private updateParticles(f: number, poses: Record<CharId, Pose>) {
    const W = this.world;
    const kabir = this.chars.kabir;
    const head = kabir.headWorld(new THREE.Vector3());
    const yaw = poses.kabir.yaw;
    const rot = (v: THREE.Vector3) => v.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

    // sweat
    const amt = sweatAmount(f);
    const burst = f >= 930 && f < 990;
    W.sweat.forEach((m, i) => {
      if (amt <= 0 || i >= Math.ceil(W.sweat.length * (burst ? 1 : amt * 0.7))) {
        m.visible = false;
        return;
      }
      const life = burst ? 26 : 30 + (i % 4) * 4;
      const off = burst ? (i * 2) % 12 : i * 7;
      const cyc = Math.floor((f + off) / life);
      const age = ((f + off) % life) / FPS;
      const life_s = life / FPS;
      const r1 = hash(i * 7.3 + cyc * 3.1);
      const r2 = hash(i * 3.9 + cyc * 5.7);
      const r3 = hash(i * 1.7 + cyc * 9.3);
      const startOff = new THREE.Vector3((r1 - 0.5) * 1.1, 0.2 + r2 * 0.8, 0.45 + r3 * 0.25);
      let vel: THREE.Vector3;
      if (burst) {
        const ang = r1 * Math.PI * 2;
        vel = new THREE.Vector3(Math.cos(ang) * (3 + r2 * 4), 2 + r3 * 4, Math.sin(ang) * (2 + r2 * 3) + 1.5);
      } else {
        vel = new THREE.Vector3((r1 - 0.5) * 1.6, 0.4 + r2 * 0.8, 0.8 + r3 * 0.8);
      }
      const pp = rot(startOff.clone().addScaledVector(vel, age));
      pp.y -= 0.5 * 14 * age * age;
      m.position.copy(head).add(pp);
      const sc = (burst ? 0.7 : 0.5) * Math.min(1, age * 14) * (1 - sstep(life_s * 0.6, life_s, age));
      m.scale.set(sc, sc * 1.4, sc);
      m.visible = sc > 0.02;
    });

    // steam from ears (panic) / mouth (volcano breath)
    const ears = steamEars(f);
    const mouthS = steamMouth(f);
    W.steam.forEach((m, i) => {
      let show = false;
      const mat = m.material as THREE.MeshBasicMaterial;
      if (ears && i < 8) {
        const side = i % 2 ? 1 : -1;
        const life = 22;
        const age = ((f + i * 5) % life) / life;
        const base = rot(new THREE.Vector3(side * 0.7, 0.55, 0));
        m.position.copy(head).add(base).add(new THREE.Vector3(side * age * 0.6, age * 2.4, 0));
        const s = 0.35 + age * 1.1;
        m.scale.setScalar(s);
        mat.opacity = 0.65 * (1 - age);
        show = true;
      } else if (mouthS) {
        const life = 28;
        const age = ((f + i * 4) % life) / life;
        const base = rot(new THREE.Vector3(0, 0.2, 0.9));
        m.position.copy(head).add(base).add(rot(new THREE.Vector3((hash(i) - 0.5) * 0.4, age * 0.7, age * 2.2)));
        m.scale.setScalar(0.3 + age * 1.0);
        mat.opacity = 0.7 * (1 - age);
        show = true;
      }
      m.visible = show;
    });

    // cologne mist
    const spraying = f >= 152 && f < 186;
    const bq = this.world.bottle.quaternion;
    const nozzle = new THREE.Vector3(0, 1.5, 0).applyQuaternion(bq).add(this.world.bottle.position);
    const dir = new THREE.Vector3(0, 1, 0).applyQuaternion(bq);
    W.mist.forEach((m, i) => {
      if (!spraying) {
        m.visible = false;
        return;
      }
      const life = 12;
      const age = ((f + i * 2) % life) / life;
      m.position.copy(nozzle).addScaledVector(dir, age * 1.6).add(new THREE.Vector3((hash(i) - 0.5) * 0.3 * age, (hash(i + 4) - 0.5) * 0.3 * age, (hash(i + 8) - 0.5) * 0.3 * age));
      m.scale.setScalar(0.25 + age * 0.9);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - age);
      m.visible = true;
    });
  }

  dispose() {
    this.composer.dispose();
    this.renderer.dispose();
  }

  /** Render the current frame at an arbitrary size and return a PNG blob. */
  async snapshot(frame: number, w: number, h: number, opts: RenderOpts): Promise<Blob> {
    const prevW = this.renderer.domElement.width;
    const prevH = this.renderer.domElement.height;
    this.setSize(w, h, 1);
    this.render(frame, opts);
    const blob = await new Promise<Blob>((res, rej) => this.renderer.domElement.toBlob((b) => (b ? res(b) : rej(new Error("toBlob failed"))), "image/png"));
    this.setSize(prevW, prevH, 1);
    this.render(frame, opts);
    return blob;
  }
}

export { SHOTS, POSE_DEFAULT };
