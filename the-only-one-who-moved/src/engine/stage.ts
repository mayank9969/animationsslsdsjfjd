import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CrossingScene } from "../world/crossing";
import { LunchScene } from "../world/lunch";
import { SchoolScene } from "../world/school";
import type { StageScene } from "../world/types";
import { SHOTS, shotAt, talkAmp, type Scenes, type SfxCue, type Shot, type VoiceLanguage } from "../story/story";
import { seg, smooth } from "./math";

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    flash: { value: 0 },
    fade: { value: 1 },
    vig: { value: 0.28 },
    sat: { value: 1.06 },
    contrast: { value: 1.07 },
    tint: { value: new THREE.Vector3(1.03, 1.0, 0.965) },
    grain: { value: 0.012 },
    time: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float flash, fade, vig, sat, contrast, grain, time; uniform vec3 tint;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 uv = vUv;
      // time-freeze ripple (subtle radial refraction while the pulse expands)
      vec2 c = uv - 0.5; float r = length(c);
      uv += normalize(c+1e-5) * sin(r*40.0 - flash*18.0) * 0.004 * flash;
      vec4 s = texture2D(tDiffuse, uv);
      vec3 col = s.rgb;
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      col = mix(vec3(l), col, sat);
      col = max((col - 0.18) * contrast + 0.18, 0.0);
      col *= tint;
      col = mix(col, vec3(l) * vec3(0.8,1.0,1.15), flash * 0.35);
      col += flash * vec3(0.35,0.7,0.9) * 0.22;
      float d = distance(vUv, vec2(0.5));
      col *= 1.0 - vig * smoothstep(0.32, 0.9, d);
      col += (hash(vUv*vec2(1013.0,1777.0)+time) - 0.5) * grain * 0.5;
      col *= fade;
      gl_FragColor = vec4(max(col,0.0), 1.0);
    }`,
};

export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.05, 500);
  composer!: EffectComposer;
  gtao!: GTAOPass;
  grade!: ShaderPass;
  crossing = new CrossingScene();
  lunch = new LunchScene();
  school = new SchoolScene();
  S: Scenes = { crossing: this.crossing, lunch: this.lunch, school: this.school };
  scenes: StageScene[] = [this.crossing, this.lunch, this.school];
  width = 720;
  height = 1280;
  quality: "cinematic" | "fast" = "cinematic";
  dialogueLang: VoiceLanguage = "english";
  orbit: OrbitControls;
  director = false;
  currentShot: Shot = SHOTS[0];
  lastT = 0;
  stepCapture: ((id: string, t: number, pos: THREE.Vector3) => void) | null = null;
  private envTex: THREE.Texture;

  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.45;
    for (const s of this.scenes) {
      s.group.visible = false;
      this.scene.add(s.group);
    }
    this.scene.add(this.camera);
    this.orbit = new OrbitControls(this.camera, canvas);
    this.orbit.enabled = false;
    this.orbit.enableDamping = true;
    this.buildComposer();
    this.resize(720, 1280);
    // footsteps are generated from the real gait phase of every walking character
    for (const sc of this.scenes)
      for (const a of sc.actors) {
        a.char.onStep = () => {
          this.stepCapture?.(a.id, this.lastT, a.char.root.position);
        };
      }
  }

  private buildComposer() {
    const rt = new THREE.WebGLRenderTarget(this.width, this.height, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.gtao = new GTAOPass(this.scene, this.camera, this.width, this.height);
    this.gtao.output = GTAOPass.OUTPUT.Default;
    this.gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 12, distanceFallOff: 1.0, screenSpaceRadius: false });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    this.gtao.blendIntensity = 0.85;
    this.composer.addPass(this.gtao);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }

  setQuality(q: "cinematic" | "fast") {
    this.quality = q;
    this.gtao.enabled = q === "cinematic";
  }

  setDialogueLang(lang: VoiceLanguage) {
    this.dialogueLang = lang;
  }

  resize(w: number, h: number) {
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setDirector(on: boolean) {
    this.director = on;
    this.orbit.enabled = on;
    if (on) {
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      this.orbit.target.copy(this.camera.position).addScaledVector(dir, 3.5);
      this.orbit.update();
    }
  }

  private noise(t: number, k: number) {
    return Math.sin(t * 2.1 + k) * 0.5 + Math.sin(t * 3.7 + k * 2.3) * 0.3 + Math.sin(t * 6.3 + k * 0.7) * 0.2;
  }

  /** Evaluate the world and camera at story time t (pure function of t). */
  update(t: number) {
    this.lastT = t;
    const shot = shotAt(t);
    this.currentShot = shot;
    const active = this.scenes.find((s) => s.id === shot.scene)!;
    for (const s of this.scenes) s.group.visible = s === active;
    active.update(t, this.camera);
    this.scene.fog = active.fog;
    this.scene.background = active.background;
    this.renderer.toneMappingExposure = active.exposure;
    // lip-sync
    for (const a of active.actors) {
      if (a.id === "leo" || a.id === "leoKid" || a.id === "ben" || a.id === "benKid") {
        const speaker = a.id === "leo" || a.id === "leoKid" ? "LEO" : "BEN";
        const amp = talkAmp(speaker, t, this.dialogueLang, shot.scene);
        if (amp > 0) {
          a.pose.face.talk = amp;
          // Re-apply face only (cheap); this also covers childhood doubles.
          a.char.setPose(a.pose, this.camera);
        }
      }
    }
    return { shot, active };
  }

  renderAt(t: number) {
    const { shot, active } = this.update(t);
    const cam = shot.cam(t, this.S);
    if (!this.director) {
      const sh = cam.shake ?? 0;
      const p = cam.p.clone();
      const l = cam.l.clone();
      p.x += this.noise(t, 1) * 0.006 * sh;
      p.y += this.noise(t, 2) * 0.006 * sh;
      p.z += this.noise(t, 3) * 0.006 * sh;
      l.x += this.noise(t, 4) * 0.01 * sh;
      l.y += this.noise(t, 5) * 0.01 * sh;
      this.camera.position.copy(p);
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(l);
      if (cam.roll) this.camera.rotateZ(cam.roll);
      this.camera.fov = cam.fov;
      this.camera.updateProjectionMatrix();
    } else {
      this.orbit.update();
    }
    this.camera.updateMatrixWorld(true);
    // freeze flash from any watch pulse on screen
    let flash = 0;
    for (const a of active.actors) {
      const p = a.char.watchPulse;
      if (p > 0 && p < 1) flash = Math.max(flash, Math.exp(-p * 7) * (1 - smooth(seg(p, 0.35, 0.6))));
    }
    const u = this.grade.uniforms;
    u.flash.value = flash;
    u.fade.value = 1 - smooth(seg(t, 74.35, 74.95));
    u.time.value = (t * 37.1) % 100;
    this.composer.render();
  }

  /** Run the whole story without rendering and collect footstep timings from real gait cycles. */
  collectFootsteps(): SfxCue[] {
    const cues: SfxCue[] = [];
    const seen = new Map<string, number>();
    this.stepCapture = (id, t, pos) => {
      const last = seen.get(id) ?? -1;
      if (t - last < 0.12) return;
      seen.set(id, t);
      const key = id === "leo" || id === "ben" ? 1 : id.startsWith("ped") || id.startsWith("c") ? 0.25 : 0.6;
      const shot = shotAt(t);
      const cam = shot.cam(t, this.S);
      const d = cam.p.distanceTo(pos);
      const g = Math.min(1, (key * 2.2) / (1 + d * 0.35));
      if (g > 0.07) cues.push({ t, dur: 0.15, type: "step", gain: g, note: `Footstep — ${id}` });
    };
    for (let t = 0; t < 75; t += 1 / 30) {
      this.update(t);
      // cameras depend on poses, evaluated inside the capture
    }
    this.stepCapture = null;
    for (const s of this.scenes) s.group.visible = false;
    return cues;
  }
}
