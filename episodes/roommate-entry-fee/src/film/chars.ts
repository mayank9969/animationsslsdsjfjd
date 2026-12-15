import * as THREE from "three";
import { Character, CharDef, mat, mesh } from "./rig";

type Ctx = CanvasRenderingContext2D;

const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");

function hair(c: Character, color: number, h = 0.1) {
  const m = mat(color, 0.9);
  const top = mesh(0.5, h, 0.5, m, 0.04); top.position.set(0, 0.23 + h / 2 - 0.02, 0); c.head.add(top);
  const back = mesh(0.5, 0.3, 0.1, m, 0.04); back.position.set(0, 0.06, -0.2); c.head.add(back);
  const sl = mesh(0.06, 0.14, 0.4, m, 0.02); sl.position.set(0.235, 0.14, -0.02); c.head.add(sl);
  const sr = sl.clone(); sr.position.x = -0.235; c.head.add(sr);
  const fringe = mesh(0.5, 0.07, 0.07, m, 0.03); fringe.position.set(0, 0.2, 0.2); c.head.add(fringe);
}

export function makeLeo() {
  const def: CharDef = {
    id: "leo", skin: "#d8a37b", shirt: 0x2459f0, sleeve: 0x2459f0, pants: 0x2b3148, shoes: 0xf2f2f2,
    blinkOffset: 0.3, noSwing: "R",
    frontTex: (c: Ctx, w, h) => {
      c.fillStyle = "#1c43c4"; c.beginPath(); c.roundRect(w * 0.2, h * 0.58, w * 0.6, h * 0.3, 14); c.fill();
      c.strokeStyle = "#e9eefc"; c.lineWidth = 7; c.lineCap = "round";
      c.beginPath(); c.moveTo(w * 0.4, h * 0.02); c.lineTo(w * 0.4, h * 0.3); c.moveTo(w * 0.6, h * 0.02); c.lineTo(w * 0.6, h * 0.3); c.stroke();
    },
    decorate: (c) => {
      hair(c, 0x241812, 0.12);
      const hood = mesh(0.44, 0.14, 0.16, mat(0x1c43c4, 0.9), 0.05);
      hood.position.set(0, 0.68, -0.15); c.torso.add(hood);
    },
  };
  return new Character(def);
}

export function makeKabir() {
  const def: CharDef = {
    id: "kabir", skin: "#c58a5f", shirt: 0xf1f1ea, sleeve: 0xe2a62c, pants: 0x8e7a58, shoes: 0xd13030,
    blinkOffset: 1.7,
    frontTex: (c: Ctx, w, h) => {
      c.fillStyle = "#e2a62c"; c.fillRect(0, 0, w * 0.2, h); c.fillRect(w * 0.8, 0, w * 0.2, h);
      c.fillStyle = "#c58a15"; c.fillRect(w * 0.19, 0, 6, h); c.fillRect(w * 0.8, 0, 6, h);
      c.fillStyle = "#1c1b2e"; c.font = "900 30px Arial"; c.textAlign = "center";
      c.fillText("HUSTLE", w / 2, h * 0.45); c.font = "900 22px Arial"; c.fillText("INC.", w / 2, h * 0.58);
    },
    decorate: (c) => {
      const black = mat(0x16161c, 0.8);
      const crown = mesh(0.5, 0.14, 0.5, black, 0.05); crown.position.set(0, 0.28, 0); c.head.add(crown);
      const brim = mesh(0.34, 0.03, 0.22, black, 0.012); brim.position.set(0, 0.22, -0.34); c.head.add(brim);
      const hr = mesh(0.5, 0.1, 0.1, mat(0x1b1210, 0.9), 0.03); hr.position.set(0, 0.08, -0.2); c.head.add(hr);
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 24), mat(0xf3cf5a, 0.25, 0.9));
      chain.position.set(0, 0.6, 0.14); chain.rotation.x = Math.PI / 2 + 0.3; c.torso.add(chain);
    },
  };
  return new Character(def);
}

export function makeBunty() {
  const def: CharDef = {
    id: "bunty", skin: "#e2b38a", shirt: 0xd9483b, sleeve: 0xd9483b, pants: 0xc9a66b, shoes: 0x1fa39a,
    blinkOffset: 2.6,
    frontTex: (c: Ctx, w, h) => {
      c.fillStyle = "#f6ead2";
      for (let y = 20; y < h; y += 56) c.fillRect(0, y, w, 26);
      c.fillStyle = "#b9884a"; c.fillRect(w * 0.18, h * 0.62, w * 0.64, h * 0.4);
      c.fillStyle = "#8a6330"; c.fillRect(w * 0.18, h * 0.62, w * 0.64, 6);
      c.fillRect(w * 0.18, 0, 14, h); c.fillRect(w * 0.82 - 14, 0, 14, h);
    },
    decorate: (c) => {
      const lime = mat(0x9bd63a, 0.9);
      const beanie = mesh(0.5, 0.17, 0.5, lime, 0.06); beanie.position.set(0, 0.28, 0); c.head.add(beanie);
      const cuff = mesh(0.52, 0.05, 0.52, mat(0x7db52b, 0.9), 0.02); cuff.position.set(0, 0.2, 0); c.head.add(cuff);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), mat(0xfff3b0, 0.95));
      pom.position.set(0, 0.4, 0); c.head.add(pom);
      const gm = mat(0xf5c400, 0.3, 0.7);
      for (const sx of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.008, 8, 24), gm);
        ring.position.set(sx * 0.098, 0.02, 0.235); ring.castShadow = true; c.head.add(ring);
      }
      const bridge = mesh(0.05, 0.01, 0.01, gm, 0.004); bridge.position.set(0, 0.04, 0.236); c.head.add(bridge);
    },
  };
  return new Character(def);
}

export function makeGuest1() {
  const def: CharDef = {
    id: "g1", skin: "#8f5b3c", shirt: 0x7a52d6, sleeve: 0x7a52d6, pants: 0x242a34, shoes: 0xf2f2f2,
    blinkOffset: 3.9,
    frontTex: (c: Ctx, w, h) => {
      c.fillStyle = "#5f3db4"; c.beginPath(); c.roundRect(w * 0.2, h * 0.58, w * 0.6, h * 0.3, 14); c.fill();
    },
    decorate: (c) => {
      const m = mat(0x15110f, 0.9);
      for (let i = 0; i < 5; i++) {
        const sp = mesh(0.09, 0.14, 0.09, m, 0.03);
        sp.position.set(-0.17 + i * 0.085, 0.31, 0.02 - (i % 2) * 0.12); sp.rotation.z = (i - 2) * 0.12; c.head.add(sp);
      }
      const base = mesh(0.5, 0.08, 0.5, m, 0.03); base.position.set(0, 0.22, 0); c.head.add(base);
      const back = mesh(0.5, 0.26, 0.08, m, 0.03); back.position.set(0, 0.08, -0.21); c.head.add(back);
      const bp = mesh(0.4, 0.5, 0.17, mat(0xff8a3d, 0.8), 0.05); bp.position.set(0, 0.34, -0.22); c.torso.add(bp);
    },
  };
  return new Character(def);
}

export function makeGuest3() {
  const def: CharDef = {
    id: "g3", skin: "#6d4330", shirt: 0xf6f2ea, sleeve: 0xf6f2ea, shortSleeve: true, pants: 0x4a6fa5, shoes: 0xff8cc0,
    blinkOffset: 5.2,
    frontTex: (c: Ctx, w, h) => {
      c.fillStyle = "#ff7eb6"; c.fillRect(0, 0, w * 0.26, h); c.fillRect(w * 0.74, 0, w * 0.26, h);
      c.fillStyle = "#e0609a"; c.fillRect(w * 0.25, 0, 6, h); c.fillRect(w * 0.74, 0, 6, h);
      c.fillStyle = "#1c1b2e"; c.font = "900 30px Arial"; c.textAlign = "center"; c.fillText("★", w / 2, h * 0.5);
    },
    decorate: (c) => {
      const m = mat(0x1a1210, 0.9);
      const top = mesh(0.5, 0.1, 0.5, m, 0.04); top.position.set(0, 0.24, 0); c.head.add(top);
      const back = mesh(0.5, 0.42, 0.1, m, 0.04); back.position.set(0, -0.02, -0.2); c.head.add(back);
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), m); bun.position.set(0, 0.34, -0.08); bun.castShadow = true; c.head.add(bun);
      const band = mesh(0.52, 0.05, 0.52, mat(0x2fc4b2, 0.7), 0.02); band.position.set(0, 0.2, 0); c.head.add(band);
      const sl = mesh(0.06, 0.2, 0.3, m, 0.02); sl.position.set(0.235, 0.1, -0.05); c.head.add(sl);
      const sr = sl.clone(); sr.position.x = -0.235; c.head.add(sr);
      void hex;
    },
  };
  return new Character(def);
}
