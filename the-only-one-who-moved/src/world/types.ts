import type * as THREE from "three";
import type { Actor } from "../engine/actor";

export interface StageScene {
  id: string;
  group: THREE.Group;
  fog: THREE.FogExp2 | null;
  background: THREE.Texture | THREE.Color;
  exposure: number;
  actors: Actor[];
  /** returns false when this location is not on screen at story time g */
  update(g: number, cam: THREE.Camera): boolean;
}
