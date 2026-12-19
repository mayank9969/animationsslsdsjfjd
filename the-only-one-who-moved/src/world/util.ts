import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Character, type CharLook, type HairStyle } from "../engine/character";
import { rand } from "../engine/math";

export const stdMat = (color: string | number, rough = 0.8, metal = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

export function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  m: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
  opts: { r?: number; cast?: boolean; recv?: boolean } = {},
) {
  const g = opts.r ? new RoundedBoxGeometry(w, h, d, 3, opts.r) : new THREE.BoxGeometry(w, h, d);
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = opts.cast !== false;
  o.receiveShadow = opts.recv !== false;
  parent.add(o);
  return o;
}

export function cyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  m: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  seg = 20,
) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}

export function plane(parent: THREE.Object3D, w: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.receiveShadow = true;
  parent.add(o);
  return o;
}

export function setTexRepeat(m: THREE.MeshStandardMaterial, rx: number, ry: number) {
  for (const k of ["map", "roughnessMap", "bumpMap", "normalMap"] as const) {
    const t = m[k];
    if (t) t.repeat.set(rx, ry);
  }
}

// ------- character factory --------
export function makeLeo(kid = false) {
  const look: CharLook = {
    name: kid ? "Leo (kid)" : "Leo",
    skin: "#e9b894",
    hoodie: "#2f6fe0",
    trousers: "#262a36",
    shoes: "#f4f4f2",
    hair: kid ? "kidleo" : "leo",
    hairColor: "#6a4122",
    watch: "silver",
    sleeveLen: 0.7,
    scale: kid ? 0.62 : 0.88,
    headScale: kid ? 1.2 : 1,
    eye: "#4a3220",
    blinkSeed: 0.3,
  };
  return new Character(look);
}
export function makeBunty(kid = false) {
  const look: CharLook = {
    name: kid ? "Bunty (kid)" : "Bunty",
    skin: "#d6a074",
    hoodie: "#5f7d58",
    trousers: "#23262d",
    shoes: "#dcdad2",
    hair: kid ? "kidbunty" : "bunty",
    hairColor: "#1a1412",
    watch: "dark",
    sleeveLen: 0.97,
    scale: kid ? 0.62 : 0.88,
    headScale: kid ? 1.2 : 1,
    eye: "#1c1410",
    blinkSeed: 1.7,
  };
  return new Character(look);
}

const SKINS = ["#f1c9a5", "#e3b08a", "#c68b61", "#9b6a47", "#7a4f35", "#f3d2b6", "#d9a47c"];
const HOODS = ["#d4553f", "#e5b13a", "#3a9a7a", "#8a5bc2", "#e8e8ea", "#d46aa0", "#2d3a5c", "#e87d3e", "#4c8fb8", "#b04a4a", "#6aa84f", "#7d7d86"];
const PANTS = ["#262a36", "#3b4251", "#4a3b2e", "#2b3b36", "#5a5f6b", "#1e2230"];
const HAIRS = ["#17110e", "#3a2517", "#6b4a2a", "#c79a4e", "#8c3b24", "#222", "#e8e0c8"];
const STYLES: HairStyle[] = ["bob", "pony", "curly", "buzz", "bun", "long", "afro", "cap", "buzz", "bob"];

export function makeStudent(seed: number) {
  const r = rand(seed * 7919 + 11);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const look: CharLook = {
    name: "Student " + seed,
    skin: pick(SKINS),
    hoodie: pick(HOODS),
    trousers: pick(PANTS),
    shoes: pick(["#f4f4f2", "#d33", "#2a2a2a", "#4a7ad0", "#e5b13a"]),
    hair: pick(STYLES),
    hairColor: pick(HAIRS),
    sleeveLen: 0.8 + r() * 0.2,
    scale: 0.82 + r() * 0.1,
    glasses: r() > 0.82,
    shadow: true,
    lowDetail: true,
    blinkSeed: r(),
    freckles: r() > 0.8,
    eye: pick(["#3b2a1c", "#2c4a63", "#2f5a3a", "#1c1410"]),
  };
  return new Character(look);
}
