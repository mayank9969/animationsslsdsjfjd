// WebGL stage + 2D overlay (captions, title, fade, end card) composited into one clean 9:16 canvas.
import * as THREE from "three";
import { Director } from "./director";
import { shotAt } from "./cameras";
import { captionAt, ENDCARD, END, Lang, NAMES, TAG_COLORS, TITLE } from "./script";

const sm = (u: number) => u * u * (3 - 2 * u);
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 200);
  director: Director;
  overlay = document.createElement("canvas");
  overlayTex: THREE.CanvasTexture;
  ovScene = new THREE.Scene();
  ovCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  camLight = new THREE.PointLight(0xffe2c4, 70, 20, 1.2);
  W = 720; H = 1280;
  lastOverlayKey = "";
  ovMesh?: THREE.Mesh;
  title = true;

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;
    this.scene.background = new THREE.Color(0x05060a);
    this.scene.add(this.camLight);
    this.director = new Director(this.scene);
    this.overlayTex = new THREE.CanvasTexture(this.overlay);
    this.overlayTex.colorSpace = THREE.SRGBColorSpace;
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: this.overlayTex, transparent: true, depthTest: false }));
    this.ovScene.add(quad); this.ovMesh = quad;
    this.setSize(this.W, this.H);
  }

  setSize(w: number, h: number) {
    this.W = w; this.H = h;
    this.renderer.setSize(w, h, false);
    this.overlay.width = w; this.overlay.height = h;
    if (this.ovMesh) {
      this.overlayTex.dispose();
      this.overlayTex = new THREE.CanvasTexture(this.overlay); this.overlayTex.colorSpace = THREE.SRGBColorSpace;
      (this.ovMesh.material as THREE.MeshBasicMaterial).map = this.overlayTex; (this.ovMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
    }
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, 0, h * 0.075, w, h); // subjects ride high, captions sit low
    this.camera.updateProjectionMatrix();
    this.lastOverlayKey = "";
  }

  render(t: number, lang: Lang) {
    const d = this.director;
    d.update(t, lang);
    // camera
    const s = shotAt(t);
    const u = clamp((t - s.t0) / (s.t1 - s.t0));
    const e = sm(u);
    const L = (a: number[], b: number[], k: number) => new THREE.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    const k = u * 0.6 + e * 0.4;
    const fp = s.follow ? this.director.refs.props[s.follow].position : null;
    this.camera.position.copy(L(s.p0, s.p1, k));
    if (fp) this.camera.position.add(fp);
    // handheld breath
    this.camera.position.x += Math.sin(t * 1.3) * 0.012; this.camera.position.y += Math.sin(t * 1.7) * 0.01;
    const look = L(s.l0, s.l1, k); if (fp) look.add(fp);
    this.camera.lookAt(look);
    const fov = s.f0 + (s.f1 - s.f0) * k;
    if (Math.abs(this.camera.fov - fov) > 1e-4) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
    this.camLight.position.copy(this.camera.position).add(new THREE.Vector3(0, 0.6, 0));
    const close = s.f0 < 22;
    this.camLight.intensity = close ? 8 : 30;
    // black after the zipper
    const black = t >= END.black;
    this.renderer.clear();
    if (!black) this.renderer.render(this.scene, this.camera);
    this.drawOverlay(t, lang);
    this.renderer.clearDepth();
    this.renderer.render(this.ovScene, this.ovCam);
  }

  drawOverlay(t: number, lang: Lang) {
    const cap = captionAt(t, lang);
    const { W, H } = this;
    const g = this.overlay.getContext("2d")!;
    g.clearRect(0, 0, W, H);
    // vignette
    if (t < END.black) {
      const v = g.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.45, H * 0.72);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.38)");
      g.fillStyle = v; g.fillRect(0, 0, W, H);
    }
    // title plate (first seconds)
    if (t < 4.6 && t > 0.15) {
      const a = Math.min(1, (t - 0.15) / 0.4) * Math.min(1, (4.6 - t) / 0.5);
      const tt = TITLE[lang];
      g.save(); g.globalAlpha = a;
      g.fillStyle = "rgba(10,12,18,0.72)"; this.rr(g, W * 0.05, H * 0.028, W * 0.9, H * 0.082, 18); g.fill();
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = "#ffd23a"; g.font = `800 ${W * 0.034}px 'Arial Black', Arial, sans-serif`; g.fillText(tt.name.toUpperCase(), W / 2, H * 0.048);
      g.fillStyle = "#fff"; g.font = `800 ${W * 0.038}px Arial, sans-serif`;
      this.wrap(g, tt.title, W * 0.86).forEach((ln, i, arr) => g.fillText(ln, W / 2, H * (0.073 + (i - (arr.length - 1) / 2) * 0.0 + i * 0.026) - (arr.length - 1) * 0.0));
      g.restore();
    }
    // captions
    if (cap && t < END.black) {
      const fs = W * 0.07;
      g.save();
      g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `900 ${fs}px 'Arial Black', Impact, Arial, sans-serif`;
      const lines = this.wrap(g, cap.text, W * 0.88);
      const cy = H * 0.785;
      const h = lines.length * fs * 1.12;
      // speaker chip
      g.font = `800 ${fs * 0.46}px Arial, sans-serif`;
      const nm = NAMES[cap.who]; const tw = g.measureText(nm).width + fs * 0.7;
      g.fillStyle = TAG_COLORS[cap.who];
      this.rr(g, W / 2 - tw / 2, cy - h / 2 - fs * 0.78, tw, fs * 0.6, fs * 0.3); g.fill();
      g.fillStyle = "#0b0d12"; g.fillText(nm, W / 2, cy - h / 2 - fs * 0.48);
      g.font = `900 ${fs}px 'Arial Black', Impact, Arial, sans-serif`;
      g.lineJoin = "round";
      lines.forEach((ln, i) => {
        const y = cy - h / 2 + fs * 0.56 + i * fs * 1.12;
        g.strokeStyle = "#000"; g.lineWidth = fs * 0.2; g.strokeText(ln, W / 2, y);
        g.fillStyle = "#fff"; g.fillText(ln, W / 2, y);
      });
      g.restore();
    }
    // end card
    if (t >= END.card) {
      const lt = t - END.card;
      g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
      const L = ENDCARD[lang];
      g.textAlign = "center"; g.textBaseline = "middle";
      const pop = (d: number) => sm(clamp((lt - d) / 0.35));
      // line 1
      let p = pop(0.1);
      g.save(); g.translate(W / 2, H * 0.3); g.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p); g.globalAlpha = p;
      g.font = `900 ${W * 0.085}px 'Arial Black', Impact, sans-serif`;
      const l1 = this.wrap(g, L[0], W * 0.86);
      l1.forEach((ln, i) => { g.fillStyle = "#ffd23a"; g.fillText(ln, 0, (i - (l1.length - 1) / 2) * W * 0.1); });
      g.restore();
      // line 2: versus pill
      p = pop(1.0);
      g.save(); g.translate(W / 2, H * 0.47); g.scale(0.7 + 0.3 * p, 0.7 + 0.3 * p); g.globalAlpha = p;
      const parts = L[1].split(/\s+vs\s+/);
      g.font = `900 ${W * 0.058}px 'Arial Black', Impact, sans-serif`;
      g.fillStyle = "#e8433a"; this.rr(g, -W * 0.44, -W * 0.19, W * 0.88, W * 0.11, 20); g.fill();
      g.fillStyle = "#fff"; g.fillText(parts[0], 0, -W * 0.135);
      g.font = `900 ${W * 0.045}px Arial, sans-serif`; g.fillStyle = "#8d96a8"; g.fillText("VS", 0, -W * 0.035 + 0);
      g.font = `900 ${W * 0.058}px 'Arial Black', Impact, sans-serif`;
      g.fillStyle = "#2f7de0"; this.rr(g, -W * 0.44, W * 0.015, W * 0.88, W * 0.11, 20); g.fill();
      g.fillStyle = "#fff"; g.fillText(parts[1], 0, W * 0.07);
      g.restore();
      // subscribe
      p = pop(2.0);
      const pulse = 1 + 0.04 * Math.sin(lt * 6) * (lt > 2.3 ? 1 : 0);
      g.save(); g.translate(W / 2, H * 0.7); g.scale((0.7 + 0.3 * p) * pulse, (0.7 + 0.3 * p) * pulse); g.globalAlpha = p;
      g.fillStyle = "#ff1f1f"; this.rr(g, -W * 0.42, -W * 0.09, W * 0.84, W * 0.18, W * 0.09); g.fill();
      g.fillStyle = "#fff"; g.font = `900 ${W * 0.062}px 'Arial Black', Impact, sans-serif`; g.fillText(L[2], W * 0.03, 0);
      g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-W * 0.36, -W * 0.035); g.lineTo(-W * 0.36, W * 0.035); g.lineTo(-W * 0.3, 0); g.closePath(); g.fill();
      g.restore();
    }
    this.overlayTex.needsUpdate = true;
  }

  rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
    if (g.measureText(text).width <= maxW) return [text];
    const words = text.split(" "); const out: string[] = []; let cur = "";
    for (const w of words) { const tst = cur ? cur + " " + w : w; if (g.measureText(tst).width > maxW && cur) { out.push(cur); cur = w; } else cur = tst; }
    if (cur) out.push(cur);
    return out;
  }
}
