import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { V, clamp, lerp, sstep, prog, profile, Path, lens2fov, easeIO } from "./util";
import { Char, SPECS, extraSpec, EXPR } from "./character";
import { World, TILE } from "./world";
import { Props } from "./props";
import { SHOTS, CUES, type Mode, TOTAL } from "../data/production";
import { shots1 } from "./shots1";
import { shots2 } from "./shots2";
import { shots3 } from "./shots3";

export type Key = { p: [number, number, number]; t: [number, number, number]; mm: number; roll?: number };

interface LightPreset {
  bg: string; fog: [string, number, number]; hemi: [string, string, number]; sun: [string, number, [number, number, number]]; env: number; exposure: number;
}
const PRESETS: Record<Mode, LightPreset> = {
  day: { bg: "#a9d3f2", fog: ["#cfe3ee", 40, 150], hemi: ["#bfdcff", "#8a7a66", 0.95], sun: ["#fff0d2", 3.4, [-0.45, 0.8, 0.55]], env: 0.65, exposure: 1.0 },
  clinic: { bg: "#b8d6ea", fog: ["#d6e4ec", 45, 160], hemi: ["#d8e8f8", "#8f8776", 1.1], sun: ["#f3f6ff", 2.6, [-0.3, 0.85, 0.6]], env: 0.95, exposure: 1.0 },
  home: { bg: "#2a1d16", fog: ["#2a1d16", 40, 120], hemi: ["#ffe6c2", "#7a5a40", 0.55], sun: ["#dbe8ff", 1.3, [0.1, 0.55, -0.8]], env: 0.4, exposure: 1.05 },
  night: { bg: "#0a1430", fog: ["#0d1938", 14, 85], hemi: ["#35569a", "#1a1a2c", 1.0], sun: ["#86a6ff", 1.5, [0.35, 0.8, -0.45]], env: 0.2, exposure: 1.1 },
  vale: { bg: "#090e22", fog: ["#0b122c", 14, 85], hemi: ["#28375e", "#150f10", 0.65], sun: ["#6f8fe0", 0.9, [-0.5, 0.7, -0.4]], env: 0.28, exposure: 1.12 },
};

export type ShotFn = (S: Stage, lt: number, u: number) => void;

export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.03, 300);
  world: World;
  props: Props;
  C: Record<string, Char> = {};
  crowd: Char[] = [];
  minis: Char[] = [];
  all: Char[] = [];
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  pls: THREE.PointLight[] = [];
  focus = V();
  shadowSize = 8;
  macro = false;
  mode: Mode = "day";
  t = 0;
  shotIdx = 0;
  ghostVale: Char;
  black = false;
  shots: ShotFn[] = [...shots1, ...shots2, ...shots3];
  sfxFlash = "";
  forceMode: Mode | null = null;
  handheld = 1;
  private bellT = 99;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.world = new World();
    this.props = new Props(this.world.glass);
    this.scene.add(this.world.group, this.props.group);

    this.hemi = new THREE.HemisphereLight("#fff", "#888", 1);
    this.sun = new THREE.DirectionalLight("#fff", 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 3;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    for (let i = 0; i < 4; i++) { const p = new THREE.PointLight("#fff", 0, 14, 2); this.pls.push(p); this.scene.add(p); }
    this.buildCast();
    this.ghostVale = new Char("ghostVale", SPECS.vale);
    this.ghostVale.makeGhost(0.2);
    this.scene.add(this.ghostVale.root);
    this.all.push(this.ghostVale);
  }

  private mk(name: string, spec = SPECS[name], k = 1) {
    const c = new Char(name, spec);
    c.P.k = k;
    this.C[name] = c; this.all.push(c); this.scene.add(c.root);
    return c;
  }
  buildCast() {
    for (const n of ["leo", "bunty", "mom", "vale", "dad"]) this.mk(n);
    const ex = (name: string, i: number, o = {}, k = 1) => this.mk(name, extraSpec(i, { detail: true, ...o }), k);
    ex("womanA", 1, { style: "long", top: "#c25f7a", topDark: "#9a4560", kind: "jacket", skin: "#e8b48a", hair: "#2a1a14" });
    ex("brotherA", 2, { style: "short", top: "#4f6fb5", topDark: "#3a5590", kind: "shirt", skin: "#e0a77c" });
    ex("ownerF", 3, { style: "bun", top: "#2f6e86", topDark: "#245668", kind: "jacket", skin: "#d9a273", hair: "#222" });
    ex("playerB", 4, { style: "messy", top: "#6d8f3a", topDark: "#557029", kind: "sweater", skin: "#c98d62" });
    ex("ownerM", 5, { style: "neat", top: "#8a5fb0", topDark: "#6e4590", kind: "jacket", skin: "#e8b48a", hair: "#3a2418" });
    ex("mother", 6, { style: "long", top: "#d97c3a", topDark: "#b8602a", kind: "cardigan", inner: "#f0e6d0", skin: "#d9a273", hair: "#241812" });
    ex("girl", 7, { style: "long", top: "#e8c54a", topDark: "#c4a230", kind: "sweater", skin: "#d9a273", hair: "#241812" }, 0.72);
    for (let i = 0; i < 14; i++) {
      const kid = i === 2 || i === 3;
      const c = new Char("crowd" + i, extraSpec(30 + i, { detail: i < 8 }));
      c.P.k = kid ? 0.62 : 0.94 + (i % 4) * 0.03;
      this.crowd.push(c); this.all.push(c); this.scene.add(c.root);
    }
    for (let i = 0; i < 6; i++) {
      const c = new Char("mini" + i, extraSpec(60 + i, { detail: true }));
      c.P.k = 0.075;
      this.minis.push(c); this.all.push(c); this.scene.add(c.root);
    }
    this.C.trayMan = this.minis[5];
  }

  // -------------------------------------------------------------- lighting
  applyMode(mode: Mode, focus: THREE.Vector3) {
    const P = PRESETS[mode];
    this.mode = mode;
    this.world.setMode(mode);
    (this.scene.background as THREE.Color | null) ?? (this.scene.background = new THREE.Color());
    (this.scene.background as THREE.Color).set(P.bg);
    this.scene.fog = this.scene.fog ?? new THREE.Fog("#fff", 10, 100);
    const f = this.scene.fog as THREE.Fog; f.color.set(P.fog[0]); f.near = P.fog[1]; f.far = P.fog[2];
    this.hemi.color.set(P.hemi[0]); this.hemi.groundColor.set(P.hemi[1]); this.hemi.intensity = P.hemi[2];
    this.sun.color.set(P.sun[0]); this.sun.intensity = P.sun[1];
    const d = V(...P.sun[2]).normalize();
    this.sun.position.copy(focus).addScaledVector(d, 40);
    this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera, sz = this.shadowSize;
    sc.left = -sz; sc.right = sz; sc.top = sz; sc.bottom = -sz; sc.near = 5; sc.far = 80; sc.updateProjectionMatrix();
    this.scene.environmentIntensity = P.env;
    this.renderer.toneMappingExposure = P.exposure;
    const L = (i: number, col: string, int: number, pos: THREE.Vector3, dist = 14) => { const p = this.pls[i]; p.color.set(col); p.intensity = int; p.position.copy(pos); p.distance = dist; };
    for (let i = 0; i < 4; i++) this.pls[i].intensity = 0;
    const fc = focus.clone();
    if (mode === "night") {
      L(0, "#ffb55a", 38, fc.clone().add(V(1.6, 2.8, 1.8)), 12);
      L(1, "#ffa940", 26, fc.clone().add(V(-2.4, 2.8, -1.4)), 12);
      L(2, "#7a9cff", 12, fc.clone().add(V(0.5, 1.8, -3.2)), 10); // cool rim
      L(3, "#ffcf8a", 6, fc.clone().add(V(0, 0.6, 1.2)), 5); // soft face fill
    } else if (mode === "home") {
      L(0, "#ffd9a0", 18, V(-60, 2.7, 0.4), 14);
      L(1, "#ffe9c8", 6, V(-60, 1.6, 2.6), 9);
      L(2, "#cfe0ff", 6, V(-60, 1.9, -3.4), 7);
    } else if (mode === "vale") {
      L(0, "#ffb866", 7, V(18.35, 1.5, 4.0), 5);
      L(1, "#ffcf8a", 22, V(16.0, 2.9, 4.0), 12);
      L(2, "#6a8cff", 9, V(14.2, 2.2, 1.6), 10);
      L(3, "#ffd9a0", 3.5, V(17.6, 1.2, 4.0), 4);
    } else if (mode === "clinic") {
      L(0, "#fff1d6", 5, fc.clone().add(V(0, 2.2, 2.4)), 9);
    }
    // "day" macro fill
    if (mode === "day") L(0, "#fff1da", 2.0, fc.clone().add(V(0.5, 1.2, 1.8)), 6);
  }

  // -------------------------------------------------------------- camera helpers
  cam(p: [number, number, number], t: [number, number, number], mm: number, roll = 0) {
    const c = this.camera, tt = this.t;
    const hh = this.handheld;
    const n = (a: number) => Math.sin(tt * a) * Math.sin(tt * a * 0.37 + 1.3);
    c.position.set(p[0] + n(1.3) * 0.0035 * hh, p[1] + n(1.7) * 0.0035 * hh, p[2] + n(1.1) * 0.0035 * hh);
    c.up.set(0, 1, 0);
    c.lookAt(t[0] + n(0.9) * 0.002 * hh, t[1] + n(1.9) * 0.002 * hh, t[2]);
    if (roll) c.rotateZ(roll);
    c.fov = lens2fov(mm);
    c.updateProjectionMatrix();
    this.focus.set(t[0], t[1], t[2]);
  }
  camKF(u: number, a: Key, b: Key, ease = true) {
    const w = ease ? easeIO(u) : u;
    const m = (x: number[], y: number[]) => x.map((v, i) => lerp(v, y[i], w)) as [number, number, number];
    this.cam(m(a.p, b.p), m(a.t, b.t), lerp(a.mm, b.mm, w), lerp(a.roll ?? 0, b.roll ?? 0, w));
  }
  /** orbit helper: returns position around target */
  orbit(t: [number, number, number], r: number, az: number, h: number): [number, number, number] {
    return [t[0] + Math.sin(az) * r, t[1] + h, t[2] + Math.cos(az) * r];
  }

  on(...cs: Char[]) { cs.forEach((c) => (c.root.visible = true)); }

  /** walk a character along a path with ease profile; call every frame */
  walkPath(c: Char, path: Path, lt: number, t0: number, t1: number, o: { a?: number; d?: number; run?: number; endYaw?: number; startYaw?: number } = {}) {
    const u = prog(lt, t0, t1);
    const [f, vf] = profile(u, o.a ?? 0.18, o.d ?? 0.2);
    const s = f * path.len, v = (vf * path.len) / (t1 - t0);
    const p = path.at(s);
    const dir = path.dirAt(clamp(s, 0.06, path.len - 0.06));
    let yaw = Math.atan2(dir.x, dir.z);
    if (o.endYaw !== undefined && u > 0.8) yaw = lerpAngle(yaw, o.endYaw, sstep(0.8, 1, u));
    if (o.startYaw !== undefined && u < 0.15) yaw = lerpAngle(o.startYaw, yaw, sstep(0, 0.15, u));
    c.place(p.x, p.z, yaw, p.y);
    c.gait(s, v, o.run ?? 0);
    return { s, v, u, pos: p, yaw };
  }

  // -------------------------------------------------------------- crowd
  private pingPong(t: number, a: THREE.Vector3, b: THREE.Vector3, speed: number, pause: number, off: number) {
    const L = a.distanceTo(b), T = L / speed, P = 2 * (T + pause), tt0 = t + off, tt = ((tt0 % P) + P) % P, cyc = Math.floor(tt0 / P);
    let s: number, fwd = true, dist: number, moving = true, leg = 0, lt = 0;
    if (tt < T) { s = tt * speed; dist = cyc * 2 * L + s; lt = tt; leg = T; }
    else if (tt < T + pause) { s = L; dist = cyc * 2 * L + L; moving = false; }
    else if (tt < 2 * T + pause) { const q = tt - T - pause; s = L - q * speed; fwd = false; dist = cyc * 2 * L + L + q * speed; lt = q; leg = T; }
    else { s = 0; fwd = false; dist = cyc * 2 * L + 2 * L; moving = false; }
    const pos = a.clone().lerp(b, s / L);
    const dir = fwd ? b.clone().sub(a) : a.clone().sub(b);
    const ramp = moving ? clamp(Math.min(lt, leg - lt) / 0.6) : 0;
    return { pos, yaw: Math.atan2(dir.x, dir.z), dist, vel: speed * ramp };
  }
  crowdDay(t: number) {
    const cr = this.crowd;
    cr.forEach((c) => (c.root.visible = true));
    const walk = (i: number, a: [number, number], b: [number, number], sp: number, off: number) => {
      const r = this.pingPong(t, V(a[0], 0, a[1]), V(b[0], 0, b[1]), sp, 1.4, off), c = cr[i];
      c.place(r.pos.x, r.pos.z, r.yaw); c.gait(r.dist, r.vel); c.face("neutral");
    };
    walk(4, [-9, 6.2], [9, 6.2], 1.05, 0); walk(5, [8.5, 7.4], [-8, 7.4], 1.25, 3); walk(6, [-10, -4.2], [10, -4.2], 0.95, 5); walk(7, [10, 5.0], [-10, 5.0], 1.15, 9);
    const talk = (a: number, b: number, x: number, z: number, ph: number) => {
      const A = cr[a], B = cr[b];
      A.place(x - 0.5, z, Math.PI / 2 + 0.2); B.place(x + 0.5, z, -Math.PI / 2 - 0.2);
      for (const [c, o, who] of [[A, B, 0], [B, A, 1]] as [Char, Char, number][]) {
        const turn = Math.floor(t / 2.2 + ph) % 2 === who;
        c.P.talk = turn ? 1 : 0; c.P.lean = turn ? 0.05 : 0.0;
        c.gaze(o.headPos().clone(), undefined, 0.6);
        if (turn) c.arm(0, 0.9 + Math.sin(t * 3 + ph) * 0.3, 0.2, 1.1 + Math.sin(t * 2.3) * 0.3, 0.6);
        c.face(turn ? "smile" : "neutral");
      }
    };
    talk(8, 9, -7.2, 2.3, 0); talk(10, 11, 7.6, 1.9, 1);
    for (const [i, x] of [[12, -6.4], [13, 3.4]] as [number, number][]) {
      const c = cr[i]; c.place(x, -5.55, Math.PI); c.P.lean = 0.2;
      const ph = t * 1.4 + i;
      c.reach(0, V(x - 0.15 + Math.sin(ph) * 0.18, 0.82 + Math.max(0, Math.sin(ph * 2)) * 0.12, -6.5), 0.4, V(0, 1, 0));
      c.reach(1, V(x + 0.2 + Math.cos(ph) * 0.15, 0.8 + Math.max(0, Math.cos(ph * 2)) * 0.1, -6.5), 0.4, V(0, 1, 0));
      c.gaze(V(x, 0.8, -6.5)); c.face("smile", 0.5);
    }
    // family waiting
    cr[0].place(6.3, 2.7, -2.7); cr[1].place(7.1, 2.8, -2.9); cr[2].place(6.6, 3.5, -2.8); cr[3].place(7.4, 3.6, -3.0);
    cr[2].P.lift = -Math.max(0, Math.sin(t * 4)) * 0.03;
    [0, 1, 2, 3].forEach((i) => { cr[i].gaze(V(0, 1.4, 0)); cr[i].face("neutral", 0.6); });
  }
  crowdNight(t: number, tension: number, bellAge = 99) {
    const cr = this.crowd;
    cr.forEach((c) => (c.root.visible = true));
    const spots: [number, number][] = [[-5.8, 2.6], [-4.2, 3.2], [-2.6, 2.4], [-0.9, 3.3], [3.4, 2.6], [4.6, 3.4], [6.0, 2.6], [-3.2, -2.9], [-1.0, -2.6], [1.6, -3.0], [4.2, -2.7], [6.0, -3.2], [-6.6, -2.4], [2.5, 3.8]];
    cr.forEach((c, i) => {
      const [x, z] = spots[i];
      const sx = Math.sin(t * 0.6 + i) * 0.03 * (1 + tension);
      c.place(x + sx, z, Math.atan2(-x * 0.5 + 0.0, -z + 0.0) + Math.sin(t * 0.3 + i) * 0.08);
      const bell = bellAge < 0.7 && bellAge > 0;
      const tgt = bell ? V(-5.5, 2.6, -3.4) : V(Math.sin(t * 0.4 + i * 1.3) * 3, 1.0, 0);
      c.gaze(tgt, undefined, 0.6);
      c.face(tension > 0.65 ? "fear" : tension > 0.3 ? "worry" : "tense", clamp(0.5 + tension * 0.5));
      c.P.breath = 1 + tension * 1.2;
      if (bell) { c.P.lean = -0.08; c.P.arm[0].x = 0.3; c.P.arm[1].x = 0.3; }
      if (i % 3 === 0 && tension > 0.4) c.arm(0, 1.4, 0.15, 1.7, 0.3).arm(1, 1.3, -0.1, 1.8, -0.3); // hands near mouth/chest
    });
  }
  bellSwing(age: number) {
    const a = age > 0 && age < 3 ? Math.sin(age * 14) * Math.exp(-age * 1.6) * 0.45 : 0;
    this.world.bell.rotation.z = a;
  }

  // -------------------------------------------------------------- frame
  render(t: number) {
    t = clamp(t, 0, TOTAL - 1e-4);
    this.t = t;
    let si = SHOTS.findIndex((s) => t >= s.start && t < s.end);
    if (si < 0) si = SHOTS.length - 1;
    this.shotIdx = si;
    const sh = SHOTS[si], lt = t - sh.start, u = lt / (sh.end - sh.start);
    // reset everything
    this.all.forEach((c) => { c.reset(); c.root.visible = false; });
    this.crowd.forEach((c) => (c.P.k = c.P.k)); // keep scale
    this.props.hideAll();
    this.world.setCabDoor(0);
    this.world.doorL.position.x = -1.0; this.world.doorR.position.x = 1.0;
    this.world.valeDoor.rotation.y = 0;
    this.world.looseTile.position.set(-9, 0, 9.36); this.world.looseTile.rotation.set(0, 0, 0);
    this.world.updateCurtain(0, t, 0);
    this.world.bell.rotation.z = 0;
    this.forceMode = null;
    this.handheld = 1; this.macro = false; this.shadowSize = 8; this.black = false;
    this.ghostVale.root.visible = false;
    this.minisReset();
    // per-char scale defaults
    const D: Record<string, number> = { girl: 0.72 };
    for (const [n, c] of Object.entries(this.C)) if (!n.startsWith("mini")) c.P.k = D[n] ?? (n === "trayMan" ? 0.075 : 1);
    this.crowd.forEach((c, i) => (c.P.k = i === 2 || i === 3 ? 0.62 : 0.94 + (i % 4) * 0.03));
    this.minis.forEach((c) => (c.P.k = 0.075));
    this.posts = [];
    this.shots[si]?.(this, lt, u);
    // speech
    for (const c of CUES) if (t >= c.start && t <= c.end) { const ch = this.C[c.who.toLowerCase()]; if (ch) ch.P.talk = 1; }
    this.applyMode(this.forceMode ?? sh.mode, this.focus);
    // update in dependency order
    const ord = [...this.all.filter((c) => !c.follow), ...this.all.filter((c) => c.follow)];
    for (const c of ord) c.update(t);
    for (const f of this.posts) f();
    // contact blobs hidden when ghost
    this.ghostVale.root.visible && this.ghostVale.update(t);
    this.scene.updateMatrixWorld(true);
    if (this.black || t > 104.72) { this.scene.visible = false; (this.scene.background as THREE.Color).set("#000000"); this.scene.fog = null; }
    else this.scene.visible = true;
    this.renderer.render(this.scene, this.camera);
  }
  posts: (() => void)[] = [];
  post(f: () => void) { this.posts.push(f); }
  minisReset() { /* minis are positioned by shots */ }

  setSize(w: number, h: number, pr: number, css = true) {
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, css);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  ring(age: number) { void age; }
  noteBell(t: number) { this.bellT = t; }
  get bell() { return this.bellT; }
}

export function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export const T = TILE;
export { EXPR };
