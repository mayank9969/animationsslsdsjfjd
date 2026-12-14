/**
 * FilmRenderer — builds the scene once and exposes renderFrame(frame, width, height).
 *
 *   const film = new FilmRenderer(canvas, { quality: "preview" | "export" });
 *   film.setLanguage("english");
 *   film.renderFrame(frame, width, height);   // deterministic: same frame -> same pixels
 *
 * Seeking is free: renderFrame() recomputes every pose from the frame number.
 */
import * as THREE from "three";
import { ASPECT, FPS, type Lang } from "../config";
import { LANGUAGES } from "../data/languages";
import { buildEnvironment } from "../scene/environment";
import { buildLights } from "../scene/lights";
import {
  applyBody, applyFace, applyHandShape, buildCharacter, setArmParent, shapeBlend, solveArm, type Rig,
} from "../scene/characters";
import { blob, makeCandle, makeCard, makeCup, makeFolder, makeGlass, makeKabirWallet, makeLeoWallet, makeNote, makePhone } from "../scene/props";
import { vignetteTexture } from "../textures/procedural";
import { evaluate, type FilmState, type Placed } from "../timeline/timeline";
import { CANDLE_POS, CUP_POS, H, KABIR_WALLET, LEO_WALLET, PHONE, SEAT } from "../timeline/layout";
import { wobble } from "../math";
import type { CharId } from "../timeline/poses";

export interface RendererOptions { quality: "preview" | "export"; preserveDrawingBuffer?: boolean }
const CHARS: Record<CharId, { skin: string; hair: string; top: string; topDark: string; accent: string; lips: string }> = {
  leo: { skin: "#a8744b", hair: "#14100f", top: "#1f4fc4", topDark: "#16398f", accent: "#16398f", lips: "#8a4a3a" },
  kabir: { skin: "#c08a60", hair: "#1c1411", top: "#7a1630", topDark: "#5a0f23", accent: "#5a0f23", lips: "#9a5144" },
  riya: { skin: "#c99673", hair: "#17100d", top: "#3d8a86", topDark: "#2b6866", accent: "#2b6866", lips: "#a4504a" },
};

export class FilmRenderer {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(36, ASPECT, 0.05, 30);
  rigs = {} as Record<CharId, Rig>; lang: Lang = "hinglish"; lastState?: FilmState; maxStretch = 0;
  private overlay = new THREE.Scene(); private overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private p: ReturnType<FilmRenderer["buildProps"]>; private candleLight!: THREE.PointLight;
  private w = 0; private h = 0;

  constructor(canvas: HTMLCanvasElement, public opts: RendererOptions = { quality: "preview" }) {
    const exp = opts.quality === "export";
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.preserveDrawingBuffer, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.82; this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(1);
    this.scene.background = new THREE.Color("#0a0506");
    this.scene.fog = new THREE.Fog("#0d0607", 6, 13);
    const lr = buildLights(this.scene, this.renderer, exp ? 4096 : 1536);
    this.candleLight = lr.lights.candle as THREE.PointLight;
    buildEnvironment(this.scene);
    setArmParent(this.scene);
    (Object.keys(CHARS) as CharId[]).forEach((id) => {
      const rig = buildCharacter({ id, ...CHARS[id], pos: SEAT[id].pos, yaw: SEAT[id].yaw });
      this.scene.add(rig.root); this.rigs[id] = rig;
      rig.root.traverse((o) => { o.frustumCulled = false; });
    });
    this.p = this.buildProps();
    const vg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: vignetteTexture(), transparent: true, depthTest: false, depthWrite: false }));
    this.overlay.add(vg);
    this.setLanguage("hinglish");
  }

  private buildProps() {
    const sc = this.scene;
    const folders = {} as Record<Lang, ReturnType<typeof makeFolder>>;
    const notes = {} as Record<Lang, THREE.Group>;
    const cards = {} as Record<Lang, ReturnType<typeof makeCard>>;
    (Object.keys(LANGUAGES) as Lang[]).forEach((l) => {
      folders[l] = makeFolder(LANGUAGES[l]); notes[l] = makeNote(LANGUAGES[l]); cards[l] = makeCard(LANGUAGES[l]);
      sc.add(folders[l].group, notes[l], cards[l]);
    });
    const phone = makePhone(); phone.position.set(...PHONE); phone.rotation.y = 0.25; sc.add(phone);
    const kw = makeKabirWallet(); kw.position.set(...KABIR_WALLET); kw.rotation.y = 0; sc.add(kw);
    const lw = makeLeoWallet(); sc.add(lw.group);
    const leoGlass = makeGlass({ liquid: "#cfe98a", lime: true }); sc.add(leoGlass);
    const riyaGlass = makeGlass({ liquid: "#f0a58a", lime: false, tall: 0.15 }); sc.add(riyaGlass);
    const cup = makeCup(); cup.position.set(...CUP_POS); sc.add(cup);
    const candle = makeCandle(); candle.group.position.set(...CANDLE_POS); sc.add(candle.group);
    // contact shadow for cup etc. are inside builders; add subtle table clutter
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.012, 40), new THREE.MeshStandardMaterial({ color: "#efece6", roughness: 0.25 }));
    plate.position.set(-0.75, H + 0.006, 0.28); plate.castShadow = true; plate.receiveShadow = true; sc.add(plate);
    const pb = new THREE.Group(); pb.position.set(-0.75, H, 0.28); blob(pb, 0.34, 0.34, 0, 0, 0.45); sc.add(pb);
    return { folders, notes, phone, kw, lw, cards, leoGlass, riyaGlass, cup, candle };
  }

  setLanguage(l: Lang) {
    this.lang = l;
    (Object.keys(LANGUAGES) as Lang[]).forEach((k) => {
      this.p.folders[k].group.visible = k === l; this.p.notes[k].visible = k === l; this.p.cards[k].visible = k === l;
    });
  }

  private place(o: THREE.Object3D, pl: Placed) {
    o.visible = pl.visible; o.position.set(...pl.pos); o.rotation.set(-pl.pitch, pl.yaw, pl.roll, "YXZ");
  }

  private apply(s: FilmState) {
    const pr = s.props, lang = s.lang;
    // ---- props ----
    const fo = this.p.folders[lang]; fo.group.position.set(...pr.folder); fo.before.visible = !pr.paid; fo.after.visible = pr.paid;
    this.place(this.p.notes[lang], s.props.note); this.place(this.p.cards[lang], pr.card);
    const lg = this.p.leoGlass; lg.position.set(...pr.leoGlass.pos); lg.rotation.set(pr.leoGlass.tilt, 0, 0);
    this.p.riyaGlass.position.set(...pr.riyaGlass);
    const w = pr.leoWallet, lw = this.p.lw;
    lw.group.visible = w.mode !== "hidden";
    if (w.mode === "hand") lw.group.position.set(...w.carry); else lw.group.position.set(LEO_WALLET[0], LEO_WALLET[1], LEO_WALLET[2]);
    lw.hinge.rotation.z = Math.PI * (1 - w.open); lw.hinge.position.y = 0.0225 * (1 - w.open);
    // candle flicker (deterministic)
    const fl = 1 + wobble(s.t * 9, 3) * 0.12; this.p.candle.flame.scale.set(0.8 * fl, 1.9 * fl, 0.8 * fl); this.candleLight.intensity = 1.5 + wobble(s.t * 7, 5) * 0.25;
    // ---- characters ----
    (Object.keys(this.rigs) as CharId[]).forEach((id) => {
      const rig = this.rigs[id], cs = s.chars[id];
      applyBody(rig, cs.body); applyFace(rig, cs.face);
      (["L", "R"] as const).forEach((side) => {
        const hp = cs.hands[side], hr = rig.hands[side];
        const sh = shapeBlend(hp.shapeA, hp.shapeB, hp.u); applyHandShape(hr, sh.curl, sh.contact);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-hp.pitch, hp.yaw, hp.roll, "YXZ"));
        const wrist = new THREE.Vector3(...hp.contact).sub(hr.contact.clone().applyQuaternion(q));
        const st = { stretch: 0 }; solveArm(rig, side, wrist, hp.yaw, hp.roll, hp.pitch, st);
        this.maxStretch = Math.max(this.maxStretch, st.stretch);
      });
    });
    // ---- camera ----
    const sh = s.shot; this.camera.position.set(...sh.pos); this.camera.fov = sh.fov; this.camera.lookAt(...sh.target);
  }

  /** Render an exact frame (0 … 1439 at 30 fps) at the given pixel size. */
  renderFrame(frame: number, width: number, height: number): FilmState {
    if (width !== this.w || height !== this.h) { this.renderer.setSize(width, height, false); this.w = width; this.h = height; }
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix();
    const s = evaluate(Math.max(0, Math.min(Math.round(frame), Math.round(48 * FPS) - 1)), this.lang);
    this.apply(s); this.camera.updateProjectionMatrix();
    this.renderer.autoClear = true; this.renderer.render(this.scene, this.camera);
    this.renderer.autoClear = false; this.renderer.render(this.overlay, this.overlayCam); this.renderer.autoClear = true;
    this.lastState = s; return s;
  }
  dispose() { this.renderer.dispose(); }
}
