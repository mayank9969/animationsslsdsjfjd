import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DialogueCue, Production, SceneSettings } from './stage';
import { buildHinglish } from './hinglishScene';
import { buildEnglish } from './englishScene';
import { drawOverlay, OverlayOpts } from './overlay';

export type Version = 'hinglish' | 'english';

/** Owns the WebGL renderer; renders any frame of any version deterministically. */
export class Player {
  renderer: THREE.WebGLRenderer;
  prods: Partial<Record<Version, Production>> = {};
  env: THREE.Texture;
  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = (THREE as any).NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }
  prod(v: Version) {
    let p = this.prods[v];
    if (!p) {
      p = v === 'hinglish' ? buildHinglish() : buildEnglish();
      p.scene.environment = this.env;
      (p.scene as any).environmentIntensity = 0.32;
      this.prods[v] = p;
    }
    return p;
  }
  size(w: number, h: number) {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
  }
  render(v: Version, t: number, dlg: DialogueCue[], settings: SceneSettings) {
    const p = this.prod(v);
    this.renderer.toneMappingExposure = settings.exposure;
    p.applySettings(settings);
    p.update(t, dlg);
    this.renderer.render(p.scene, p.camera);
    return p;
  }
  /** Render a composite directly into reusable canvases; avoids per-frame canvas allocation and WebGL resizing. */
  compositeInto(
    v: Version,
    t: number,
    dlg: DialogueCue[],
    settings: SceneSettings,
    w: number,
    h: number,
    o: OverlayOpts,
    output: CanvasRenderingContext2D,
    overlay: CanvasRenderingContext2D,
  ) {
    if (this.canvas.width !== w || this.canvas.height !== h) this.size(w, h);
    const p = this.render(v, t, dlg, settings);
    output.clearRect(0, 0, w, h);
    output.drawImage(this.canvas, 0, 0, w, h);
    const cut = [...p.cuts].reverse().find((k) => t >= k.start);
    drawOverlay(overlay, w, h, t, dlg, settings, { ...o, flashback: cut?.tag === 'flashback' });
    output.drawImage(overlay.canvas, 0, 0, w, h);
  }

  /** composite 3D frame + overlay into a 2D canvas of the requested size */
  composite(v: Version, t: number, dlg: DialogueCue[], settings: SceneSettings, w: number, h: number, o: OverlayOpts) {
    const prev = [this.canvas.width, this.canvas.height];
    this.size(w, h);
    const p = this.render(v, t, dlg, settings);
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const c = out.getContext('2d')!;
    c.drawImage(this.canvas, 0, 0);
    const cut = [...p.cuts].reverse().find((k) => t >= k.start);
    const ov = document.createElement('canvas');
    ov.width = w; ov.height = h;
    drawOverlay(ov.getContext('2d')!, w, h, t, dlg, settings, { ...o, flashback: cut?.tag === 'flashback' });
    c.drawImage(ov, 0, 0);
    this.size(prev[0], prev[1]);
    return out;
  }
}
