import * as THREE from 'three';
import { Avatar } from './avatar';
import { Ease, Pose, PoseKey, clamp, ease, lerp, prog } from './anim';

export const V = THREE.Vector3;
export type V3 = THREE.Vector3;

/** pose key shorthand */
export const K = (t: number, pose: Partial<Pose>, e: Ease = 'io'): PoseKey => ({ t, e, ...pose });
/** eased progress of t inside [a,b] */
export const seg = (t: number, a: number, b: number, e: Ease = 'io') => ease(e, prog(t, a, b));
export const mix = (a: number, b: number, k: number) => lerp(a, b, k);
export const bump = (t: number, a: number, b: number) => Math.sin(Math.PI * clamp((t - a) / (b - a)));
export const PI = Math.PI;

/** helper: root y that puts the hip pivot at `y` (with default hip offset) */
export const H = (y: number) => y - 0.67;

export type SP = 'S' | 'B' | 'W' | 'R';
export interface TK {
  t: number;
  p: [number, number, number] | (() => V3);
  sp?: SP;
  e?: Ease;
}
/** Keyframed IK target. Key positions are expressed in spine / body / root / world space and
 *  converted to world every frame, so targets ride along with the body they belong to. */
export class Path {
  constructor(public av: Avatar, public keys: TK[]) {}
  private w(k: TK, out: V3) {
    if (typeof k.p === 'function') return out.copy(k.p());
    out.set(k.p[0], k.p[1], k.p[2]);
    switch (k.sp ?? 'W') {
      case 'S': return this.av.spine.localToWorld(out);
      case 'B': return this.av.body.localToWorld(out);
      case 'R': return this.av.root.localToWorld(out);
      default: return out;
    }
  }
  at(t: number, out = new V()): V3 {
    const ks = this.keys;
    if (t <= ks[0].t) return this.w(ks[0], out);
    const last = ks[ks.length - 1];
    if (t >= last.t) return this.w(last, out);
    let i = 0;
    while (i < ks.length - 2 && ks[i + 1].t <= t) i++;
    const a = ks[i], b = ks[i + 1];
    const k = ease(b.e ?? 'io', (t - a.t) / (b.t - a.t));
    const A = this.w(a, new V()), B = this.w(b, new V());
    return out.copy(A.lerp(B, k));
  }
}

export const qBasis = (x: V3, y: V3, z: V3) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
export const qEuler = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

/** put prop in a parent at a local transform (re-parents only when needed) */
export function hold(prop: THREE.Object3D, parent: THREE.Object3D, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], scale = 1) {
  if (prop.parent !== parent) parent.add(prop);
  prop.position.set(...pos);
  prop.rotation.set(...rot);
  prop.scale.setScalar(scale);
}
/** put prop in world space (child of `world`) */
export function drop(prop: THREE.Object3D, world: THREE.Object3D, pos: V3 | [number, number, number], rotY = 0, rotX = 0, rotZ = 0) {
  if (prop.parent !== world) world.add(prop);
  if (Array.isArray(pos)) prop.position.set(...pos);
  else prop.position.copy(pos);
  prop.rotation.set(rotX, rotY, rotZ);
}
/** keep prop upright in the world but glued to a grip point */
export function follow(prop: THREE.Object3D, world: THREE.Object3D, grip: THREE.Object3D, offset: [number, number, number], rotY: number, rotX = 0, rotZ = 0) {
  const g = grip.getWorldPosition(new V());
  const o = new V(...offset).applyEuler(new THREE.Euler(0, rotY, 0));
  drop(prop, world, g.add(o), rotY, rotX, rotZ);
}

export const world = (o: THREE.Object3D) => o.getWorldPosition(new V());

/** Standard renderer-side environment (soft IBL so steel reads as steel without bloom) */
export function makeScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.05, 80);
  return { scene, camera };
}

/** mid-air shortcut: arc offset for stepping feet */
export const arc = (k: number, h: number) => Math.sin(Math.PI * clamp(k)) * h;
