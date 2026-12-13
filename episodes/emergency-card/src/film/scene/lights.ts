/** Lighting rig: amber practical key spots (from the pendants), cool soft face fill, warm rim, candle. All editable here. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface LightRig { lights: Record<string, THREE.Light>; }

export function buildLights(scene: THREE.Scene, renderer: THREE.WebGLRenderer, shadowSize: number): LightRig {
  const lights: Record<string, THREE.Light> = {};
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.28;

  scene.add(new THREE.HemisphereLight("#ffd9b0", "#2a1018", 0.35));

  const key = (name: string, x: number, intensity: number) => {
    const s = new THREE.SpotLight("#ffb66a", intensity, 7, 0.78, 0.9, 1.6);
    s.position.set(x, 2.0, 0.0); s.target.position.set(x * 0.8, 0.75, -0.25);
    s.castShadow = true; s.shadow.mapSize.set(shadowSize, shadowSize); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.012; s.shadow.radius = 4; s.shadow.camera.near = 0.5; s.shadow.camera.far = 6;
    scene.add(s, s.target); lights[name] = s; return s;
  };
  key("keyLeft", -0.7, 30); key("keyRight", 0.55, 32);

  // soft cooler face fill from camera side (no shadows)
  const fill = new THREE.DirectionalLight("#9fc2ff", 0.55); fill.position.set(-1.5, 1.8, 3.5); fill.target.position.set(0, 1.1, -0.5); scene.add(fill, fill.target); lights.fill = fill;
  const fill2 = new THREE.DirectionalLight("#ffd0a0", 0.3); fill2.position.set(2.0, 1.4, 3.0); fill2.target.position.set(0.5, 1.1, -0.3); scene.add(fill2, fill2.target); lights.fill2 = fill2;
  // warm rim from behind-window to separate silhouettes from the wall
  const rim = new THREE.SpotLight("#ff9f60", 22, 8, 0.9, 1, 1.5); rim.position.set(0.3, 2.3, -2.4); rim.target.position.set(0.1, 1.2, -0.8); scene.add(rim, rim.target); lights.rim = rim;
  const candle = new THREE.PointLight("#ff9b4a", 1.6, 2.2, 2); candle.position.set(0.35, 0.9, 0.3); scene.add(candle); lights.candle = candle;
  return { lights };
}
