/** Intimate high-end restaurant booth: walnut table, burgundy upholstery, window bokeh, amber pendants, depth props. */
import * as THREE from "three";
import { box } from "./characters";
import { bokehWindowTexture, glowTexture, leatherNormalish, walnutTexture } from "../textures/procedural";
import { TABLE_Y } from "../config";
import { hash } from "../math";

const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

export function buildEnvironment(scene: THREE.Scene) {
  const g = new THREE.Group(); scene.add(g);
  const wood = walnutTexture(); wood.repeat.set(2, 1);
  const tableMat = new THREE.MeshPhysicalMaterial({ map: wood, color: "#d8b9a0", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 1.1 });
  const floorMat = std("#1c120e", 0.5); floorMat.map = walnutTexture("#2b1a12", 1024, 512, 5); floorMat.map.repeat.set(4, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);

  // ---- room shell ----
  const wallM = std("#2a1a1d", 0.9);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), wallM); back.position.set(0, 3, -3.4); g.add(back);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), wallM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 3.4, 3, -0.5); g.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), std("#140d0c", 1)); ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.6; g.add(ceil);
  // wainscot panelling
  const pan = std("#3a2418", 0.55); pan.map = walnutTexture("#4a2c1b", 512, 512, 9);
  box(g, 14, 1.1, 0.06, pan, 0, 0.55, -3.36, 0.01);
  for (let i = -6; i <= 6; i++) box(g, 0.025, 1.0, 0.04, std("#241309", 0.6), i * 1.0, 0.55, -3.32, 0.004);
  // window with out-of-focus city
  const win = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.2), new THREE.MeshBasicMaterial({ map: bokehWindowTexture(), color: "#b8b2ac", toneMapped: true }));
  win.position.set(0.4, 2.0, -3.3); g.add(win);
  for (let i = 0; i <= 4; i++) box(g, 0.08, 2.3, 0.1, std("#1d120c", 0.5), -2.8 + i * 1.6, 2.0, -3.25, 0.01);
  box(g, 6.6, 0.1, 0.1, std("#1d120c", 0.5), 0.4, 3.12, -3.25, 0.01); box(g, 6.6, 0.1, 0.1, std("#1d120c", 0.5), 0.4, 0.9, -3.25, 0.01);
  // bokeh practicals scattered in the dark depth
  const glowW = glowTexture("255,176,92");
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.28 + hash(i) * 0.3 }));
    const sc = 0.3 + hash(i * 3) * 0.55; s.scale.set(sc, sc, 1); s.position.set(-3 + hash(i * 5) * 6.2, 0.9 + hash(i * 7) * 1.6, -2.6 - hash(i * 9) * 0.6); g.add(s);
  }
  // distant tables & chairs for depth
  for (let i = 0; i < 5; i++) {
    const x = -2.6 + i * 1.35, z = -2.4 - (i % 2) * 0.35;
    const t = new THREE.Group(); t.position.set(x, 0, z); g.add(t);
    box(t, 0.7, 0.04, 0.7, std("#2a170e", 0.4), 0, 0.72, 0, 0.01); box(t, 0.06, 0.7, 0.06, std("#120a06", 0.5), 0, 0.36, 0, 0.01);
    box(t, 0.5, 0.35, 0.08, std("#3c1219", 0.5), 0, 0.55, 0.62, 0.02); box(t, 0.5, 0.35, 0.08, std("#3c1219", 0.5), 0, 0.55, -0.62, 0.02);
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.6 })); h.scale.set(0.35, 0.35, 1); h.position.set(0, 0.8, 0); t.add(h);
  }

  // ---- booth: burgundy upholstery ----
  const leather = new THREE.MeshPhysicalMaterial({ color: "#6b1424", roughness: 0.45, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color("#c25a6c"), map: leatherNormalish("#6b1424"), envMapIntensity: 0.9 });
  const darkWood = std("#24130c", 0.4); darkWood.map = walnutTexture("#2d170d", 512, 512, 3);
  const backrest = box(g, 4.0, 0.78, 0.16, leather, -0.35, 0.82, -1.2, 0.05);
  box(g, 4.1, 0.06, 0.2, darkWood, -0.35, 1.24, -1.2, 0.015);
  const btn = std("#1a0409", 0.3, 0.3);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 17; c++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), btn); b.position.set(-2.2 + c * 0.24 + (r % 2) * 0.12, 0.62 + r * 0.22, -1.112); b.scale.z = 0.5; g.add(b); }
  box(g, 4.0, 0.14, 0.78, leather, -0.35, 0.37, -0.82, 0.05); box(g, 4.0, 0.3, 0.06, std("#2a0a10", 0.6), -0.35, 0.15, -0.46, 0.01);
  void backrest;
  // Riya's armchair (turned toward the table)
  const ch = new THREE.Group(); ch.position.set(1.32, 0, -0.1); ch.rotation.y = -0.92; g.add(ch);
  box(ch, 0.7, 0.14, 0.64, leather, 0, 0.37, 0.05, 0.05); box(ch, 0.7, 0.7, 0.12, leather, 0, 0.8, -0.3, 0.045); box(ch, 0.72, 0.05, 0.14, darkWood, 0, 1.17, -0.3, 0.015);
  for (const s of [-1, 1]) { box(ch, 0.05, 0.3, 0.05, darkWood, s * 0.3, 0.15, 0.3, 0.01); box(ch, 0.05, 0.3, 0.05, darkWood, s * 0.3, 0.15, -0.2, 0.01); }

  // ---- table ----
  const tbl = new THREE.Group(); g.add(tbl);
  const top = box(tbl, 2.55, 0.05, 0.98, tableMat, -0.25, TABLE_Y - 0.025, 0.04, 0.018); top.receiveShadow = true;
  box(tbl, 2.45, 0.035, 0.88, std("#140a06", 0.6), -0.25, TABLE_Y - 0.07, 0.04, 0.01);
  box(tbl, 0.14, 0.68, 0.14, darkWood, -0.25, 0.37, 0.04, 0.02); box(tbl, 0.8, 0.04, 0.5, darkWood, -0.25, 0.02, 0.04, 0.015);

  // ---- pendant lamps (shaded, amber) ----
  const lampM = new THREE.MeshStandardMaterial({ color: "#2a1a10", roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
  const inner = new THREE.MeshStandardMaterial({ color: "#ffb05a", emissive: "#ff9a3a", emissiveIntensity: 1.8, side: THREE.BackSide });
  for (const x of [-0.7, 0.55]) {
    const L = new THREE.Group(); L.position.set(x, 2.15, -0.12); g.add(L);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 0.26, 28, 1, true), lampM); shade.castShadow = false; L.add(shade);
    const lining = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.295, 0.255, 28, 1, true), inner); L.add(lining);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshBasicMaterial({ color: "#ffe2b0" })); bulb.position.y = -0.04; L.add(bulb);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowW, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })); halo.scale.set(1.0, 1.0, 1); halo.position.y = -0.1; L.add(halo);
    box(L, 0.01, 1.5, 0.01, std("#0b0605", 0.5), 0, 0.88, 0, 0.002);
  }
  // framed art on the back wall for texture
  for (const x of [-2.0, 2.2]) { box(g, 0.7, 0.9, 0.05, std("#1c0f09", 0.5), x, 1.9, -3.3, 0.01); box(g, 0.6, 0.8, 0.02, std(x < 0 ? "#44323a" : "#3a3a2c", 0.8), x, 1.9, -3.27, 0.004); }
  return { group: g, tableMat };
}
