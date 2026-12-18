import * as THREE from "three";
import { Avatar, BUNTY, GUPTA, LEO, TENANT } from "./avatar";
import { Ctx, T, WHO, buildStory } from "./story";
import { Pose, clamp, smooth } from "./util";
import { Lang, Mode, World } from "./world";

export const W = 1080;
export const H = 1920;

type Story = ReturnType<typeof buildStory>;

export class Director {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  world = new World();
  av: Record<string, Avatar> = {};
  story!: Story;
  lang: Lang = "hi";
  private dist: Record<string, Float32Array> = {};
  private lastMode: Mode | "" = "";
  private lastDressed: boolean | null = null;
  private photo: HTMLCanvasElement | null = null;
  private exportOverlayScene = new THREE.Scene();
  private exportOverlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  private exportOverlayTexture: THREE.CanvasTexture | null = null;
  private exportOverlayMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  private exportOverlayMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.exportOverlayMaterial);
  shotName = "";

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.exportOverlayCamera.position.z = 1;
    this.exportOverlayScene.add(this.exportOverlayMesh);
    this.exportOverlayMesh.visible = false;

    const specs = { leo: LEO, bunty: BUNTY, gupta: GUPTA, tenant: TENANT };
    for (const k of WHO) {
      this.av[k] = new Avatar(specs[k]);
      this.world.scene.add(this.av[k].root);
    }
    this.world.paper.rotation.order = "YXZ";
    this.world.scene.add(this.camera);
    this.setLang("hi");
    this.bakePhoto();
  }

  setLang(l: Lang) {
    this.lang = l;
    this.world.setLang(l);
    this.story = buildStory(l);
    this.lastMode = "";
    // walk-cycle distance tables from the raw root path
    const n = Math.ceil((T.end + 2) * 60);
    for (const k of WHO) {
      const d = new Float32Array(n);
      let prev = this.story.body[k].eval(0);
      for (let i = 1; i < n; i++) {
        const p = this.story.body[k].eval(i / 60);
        d[i] = d[i - 1] + Math.hypot(p.x - prev.x, p.z - prev.z);
        prev = p;
      }
      this.dist[k] = d;
    }
    if (this.photo) this.world.setListingPhoto(this.photo);
  }

  /** the listing photo is a real render of the dressed kitchen from the morning-reveal position */
  private bakePhoto() {
    const w = this.world;
    const vis: [THREE.Object3D, boolean][] = [];
    const hide = (o: THREE.Object3D) => {
      vis.push([o, o.visible]);
      o.visible = false;
    };
    for (const k of WHO) hide(this.av[k].root);
    [w.glass, w.paper, ...w.cloth, w.keys, w.key, w.phone, w.cheque, w.chequeL, w.chequeR, w.orange, w.peel, w.truck].forEach(hide);
    w.setMode("photo");
    w.setDressed(true);
    w.door.rotation.y = 1.65;
    const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 400);
    cam.position.set(4.0, 4.8, 8.7);
    cam.lookAt(-0.5, 3.4, -8.0);
    w.fill.position.copy(cam.position);
    this.renderer.render(w.scene, cam);
    const cv = document.createElement("canvas");
    cv.width = 540;
    cv.height = 960;
    cv.getContext("2d")!.drawImage(this.canvas, 0, 0, 540, 960);
    this.photo = cv;
    vis.forEach(([o, v]) => (o.visible = v));
    this.lastMode = "";
    this.lastDressed = null;
    w.setListingPhoto(cv);
  }

  private resolve(pt: (number | string)[]): THREE.Vector3 {
    if (typeof pt[0] === "string") {
      const [who, part] = (pt[0] as string).split(":");
      const a = this.av[who];
      const base = part === "chest" ? a.chestWorld() : a.headWorld();
      return base.add(new THREE.Vector3(pt[1] as number, pt[2] as number, pt[3] as number));
    }
    return new THREE.Vector3(pt[0] as number, pt[1] as number, pt[2] as number);
  }

  render(t: number, overlay?: HTMLCanvasElement) {
    const { world: w, av, story } = this;
    t = clamp(t, 0, T.end + 0.5);
    const mode: Mode = t < T.s4 ? "evening" : "morning";
    const dressed = t < T.s4;
    if (mode !== this.lastMode) {
      w.setMode(mode);
      this.lastMode = mode;
    }
    if (dressed !== this.lastDressed) {
      w.setDressed(dressed);
      this.lastDressed = dressed;
    }
    // 1. keyframes
    const P: Record<string, Pose> = {};
    for (const k of WHO) P[k] = story.body[k].eval(t);
    // 2. procedural layers
    story.layers(t, P, { av });
    // 3. walk cycle driven by the root path
    for (const k of WHO) {
      const p = P[k];
      const tab = this.dist[k];
      const at = (s: number) => {
        const f = clamp(s, 0, T.end + 1.9) * 60;
        const i = Math.floor(f);
        return tab[i] + (tab[Math.min(i + 1, tab.length - 1)] - tab[i]) * (f - i);
      };
      const speed = (at(t + 0.06) - at(t - 0.06)) / 0.12;
      const amp = p.y > 0.1 ? 0 : smooth(clamp((speed - 0.25) / 1.1));
      if (amp > 0.001) {
        const ph = at(t) * 1.25;
        const s = Math.sin(ph);
        p.lgf += amp * 0.72 * s;
        p.rgf -= amp * 0.72 * s;
        const aw = amp * 0.5 * p.ws;
        if (p.iLw < 0.01) p.lf -= aw * s;
        if (p.iRw < 0.01) p.rf += aw * s;
        p.hip -= amp * 0.05 * Math.abs(Math.cos(ph));
        p.lean += amp * 0.03;
      }
    }
    // 4. visibility
    av.leo.root.visible = t < T.s4 || t >= T.s6;
    av.bunty.root.visible = t < T.s4 || t >= T.s6;
    av.tenant.root.visible = t >= T.s4;
    // 5. pose + face
    const sp = story.speakers(t);
    for (const k of WHO) {
      av[k].setBody(P[k]);
      const f = story.face[k].eval(t);
      const flap = sp[k] > 0 ? sp[k] * (0.22 + 0.55 * Math.abs(Math.sin(t * 12.5 + k.length)) * (0.65 + 0.35 * Math.sin(t * 3.3))) : 0;
      av[k].setFace(f, flap);
    }
    // 6. props
    story.props(t, this.makeCtx(t, P));
    // 7. camera
    const shot = story.shots.find((s) => t >= s.t0 && t < s.t1) ?? story.shots[story.shots.length - 1];
    this.shotName = shot.n;
    const u = shot.b ? smooth(clamp((t - shot.t0) / (shot.t1 - shot.t0))) : 0;
    const pa = this.resolve(shot.a.p), la = this.resolve(shot.a.l);
    const pos = shot.b ? pa.lerp(this.resolve(shot.b.p), u) : pa;
    const look = shot.b ? la.lerp(this.resolve(shot.b.l), u) : la;
    const fov = shot.b ? shot.a.f + (shot.b.f - shot.a.f) * u : shot.a.f;
    pos.x += 0.012 * Math.sin(t * 1.7);
    pos.y += 0.01 * Math.sin(t * 2.3 + 1);
    this.camera.position.copy(pos);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(look);
    w.fill.position.copy(pos).add(new THREE.Vector3(0.6, 1.2, 0));
    w.fill.target.position.copy(look);
    w.setOpenBack(!!shot.open);
    this.renderer.render(w.scene, this.camera);
    if (overlay) this.renderCanvasOverlay(overlay);
    else this.exportOverlayMesh.visible = false;
  }

  private renderCanvasOverlay(canvas: HTMLCanvasElement) {
    if (this.exportOverlayTexture?.image !== canvas) {
      this.exportOverlayTexture?.dispose();
      this.exportOverlayTexture = new THREE.CanvasTexture(canvas);
      this.exportOverlayTexture.colorSpace = THREE.SRGBColorSpace;
      this.exportOverlayMaterial.map = this.exportOverlayTexture;
      this.exportOverlayMaterial.needsUpdate = true;
    }
    this.exportOverlayMesh.visible = true;
    const autoClear = this.renderer.autoClear;
    this.renderer.autoClear = false;
    try {
      this.renderer.clearDepth();
      this.renderer.render(this.exportOverlayScene, this.exportOverlayCamera);
    } finally {
      this.renderer.autoClear = autoClear;
    }
  }

  private makeCtx(t: number, P: Record<string, Pose>): Ctx {
    const { world: w, av } = this;
    const scene = w.scene;
    return {
      t, w, av, P, lang: this.lang,
      hold(o, who, side, pos = [0, 0, 0], rot = [0, 0, 0]) {
        const a = av[who];
        const anchor = side === "L" ? a.handL : a.handR;
        if (o.parent !== anchor) anchor.add(o);
        o.position.set(pos[0], pos[1], pos[2]);
        o.rotation.set(rot[0], rot[1], rot[2]);
        o.quaternion.setFromEuler(o.rotation);
      },
      put(o, pos, rot) {
        if (o.parent !== scene) scene.add(o);
        o.position.set(pos[0], pos[1], pos[2]);
        if (rot) o.rotation.set(rot[0], rot[1], rot[2]);
      },
      follow(o, who, side, off, rotY = 0, rot = [0, 0, 0]) {
        if (o.parent !== scene) scene.add(o);
        const hpos = av[who].handWorld(side);
        o.position.set(hpos.x + off[0], hpos.y + off[1], hpos.z + off[2]);
        o.rotation.set(rot[0], rotY, rot[2]);
      },
    };
  }

  /** real-time capture of the clean silent master (canvas only: no UI, captions or end card) */
  async record(
    onProgress: (t: number) => void,
    signal: { stop: boolean },
    options: { duration?: number; mapTime?: (time: number) => number } = {}
  ): Promise<Blob> {
    const duration = options.duration ?? T.end + 0.4;
    const mapTime = options.mapTime ?? ((time: number) => Math.min(time, T.end));
    const stream = this.canvas.captureStream(30);
    const types = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const mime = types.find((m) => MediaRecorder.isTypeSupported(m)) ?? "video/webm";
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 14_000_000 });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<Blob>((res) => (rec.onstop = () => res(new Blob(chunks, { type: "video/webm" }))));
    rec.start(500);
    const t0 = performance.now();
    await new Promise<void>((resolve) => {
      const step = () => {
        const t = (performance.now() - t0) / 1000;
        this.render(Math.min(mapTime(t), T.end));
        onProgress(t);
        if (t < duration && !signal.stop) requestAnimationFrame(step);
        else resolve();
      };
      step();
    });
    rec.stop();
    return done;
  }
}
