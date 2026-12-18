import * as THREE from "three";
import { Avatar } from "./avatar";
import { D, KeyDef, Pose, Track, clamp, lerp, smooth } from "./util";
import { BODY0, FACE0 } from "./avatar";
import { Lang, World } from "./world";

/* ------------------------------------------------------------ timing */
export const T = { s1: 0, s2: 15.2, s3: 38.8, s4: 57.2, s5: 71.4, s6: 84.0, end: 105.4, card: 4 };
export const FPS = 30;

export const SCENES = [
  { n: 1, name: "The Greedy Notice", t0: T.s1, t1: T.s2 },
  { n: 2, name: "The Callout", t0: T.s2, t1: T.s3 },
  { n: 3, name: "The Calm Setup", t0: T.s3, t1: T.s4 },
  { n: 4, name: "The Morning Flex", t0: T.s4, t1: T.s5 },
  { n: 5, name: "The Empty Floor", t0: T.s5, t1: T.s6 },
  { n: 6, name: "The Rolling Payoff", t0: T.s6, t1: T.end },
];

export interface Cue { id: string; who: "leo" | "bunty" | "gupta" | "tenant"; start: number; end: number; scene: number; hi: string; en: string }
const a3 = T.s3, a4 = T.s4, a5 = T.s5, a6 = T.s6;
export const CUES: Cue[] = [
  { id: "1a", who: "gupta", start: 2.6, end: 8.0, scene: 1, hi: "Kal subah aath baje tak flat khali chahiye. Naya corporate tenant saatth hazaar rent de raha hai!", en: "Keys on the counter by eight tomorrow. I've got someone offering three times your rent." },
  { id: "1b", who: "leo", start: 8.9, end: 15.0, scene: 1, hi: "Gupta Ji, agreement mein do saal ka lock-in tha. Humne teen hafte laga ke is kabaadkhana flat ko aesthetic banaya hai.", en: "We signed for six months, Henderson. We spent three weeks getting rid of the mold in this place." },
  { id: "2a", who: "bunty", start: 18.2, end: 28.6, scene: 2, hi: "Aesthetic chhod Leo! Pichle saal jab bathroom ki pipe phati thi aur bedroom swimming pool bana tha, tab toh phone switch off karke so rahe the Gupta Ji! Aaj humari mehnat dekh ke Ambani ban gaye?!", en: "Oh, so you do know where we live. We called you for two months when the bathroom flooded. Now you're giving tours like you built the place?" },
  { id: "2b", who: "gupta", start: 29.2, end: 38.6, scene: 2, hi: "Abe bakwaas band kar bhikhari! Agreement padha hai? Flat ke andar ka har ek fixture landlord ki property hoti hai! Ek keel bhi deewar se nikali toh deposit zabt kar loonga!", en: "You think you're smart? Read clause nine. Anything bolted down stays here. Pull out one screw and I'm keeping your deposit." },
  { id: "3a", who: "leo", start: a3 + 7.8, end: a3 + 14.0, scene: 3, hi: "Deposit ki chinta mat kijiye Gupta Ji. Hum deewar se ek keel bhi nahi nikalenge. Kal subah aath baje naye tenant ko le aana.", en: "Relax, Henderson. We won't touch a screw. Bring them by at eight. You'll get the place just as you found it." },
  { id: "3b", who: "gupta", start: a3 + 14.4, end: a3 + 17.9, scene: 3, hi: "Aise line pe aate hain student log! Aath baje chabi counter pe milni chahiye!", en: "That's better. And wipe down those counters before you go." },
  { id: "4a", who: "gupta", start: a4 + 0.8, end: a4 + 8.2, scene: 4, hi: "Sir aap flat dekho bas! Imported marble kitchen island hai, European smart lighting hai, open-concept bar hai! Photos dekhi thi na aapne listing pe?", en: "Now, take a look at this kitchen. Quartz island, custom cabinets, lighting all the way around. Just like the photos, right?" },
  { id: "4b", who: "tenant", start: a4 + 8.8, end: a4 + 13.2, scene: 4, hi: "Haan, kitchen dekh ke hi main saatth hazaar ka advance cheque sign karke laya hoon.", en: "Yeah, the kitchen sold me. I've got the three grand ready." },
  { id: "5a", who: "gupta", start: a5 + 7.6, end: a5 + 9.2, scene: 5, hi: "Y-Yeh... yeh kya hai?!", en: "What the... where'd everything go?" },
  { id: "5b", who: "tenant", start: a5 + 9.5, end: a5 + 12.0, scene: 5, hi: "Photos wala kitchen kahan hai?", en: "Where's the kitchen from the photos?" },
  { id: "6a", who: "bunty", start: a6 + 0.5, end: a6 + 2.2, scene: 6, hi: "Woh bhi shift ho raha hai!", en: "Kitchen's moving out too!" },
  { id: "6b", who: "leo", start: a6 + 5.0, end: a6 + 12.4, scene: 6, hi: "Island castor wheels pe tha. Lights plug-in thi. Cabinets freestanding the. Deewar ko haath bhi nahi lagaya. Aapka original khandar mubarak ho Gupta Ji.", en: "The island's on wheels. The lights plug in, and the cabinets stand on their own. We didn't touch a screw. Enjoy the place, Henderson." },
  { id: "6c", who: "tenant", start: a6 + 13.8, end: a6 + 16.7, scene: 6, hi: "Fraud aadmi! Police complaint karunga tumhari!", en: "You wasted my time, Henderson!" },
];

/* ------------------------------------------------------------ helpers */
export interface Ctx {
  t: number;
  w: World;
  av: Record<string, Avatar>;
  P: Record<string, Pose>;
  lang: Lang;
  hold(o: THREE.Object3D, who: string, side: "L" | "R", pos?: number[], rot?: number[]): void;
  put(o: THREE.Object3D, pos: number[], rot?: number[]): void;
  follow(o: THREE.Object3D, who: string, side: "L" | "R", off: number[], rotY?: number, rot?: number[]): void;
}
export const WHO = ["leo", "bunty", "gupta", "tenant"] as const;
const K = (t: number, p: Pose, d?: number, e?: "s" | "l" | "i" | "o"): KeyDef => [t, p, d, e];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// truck transform (matches world.ts)
const TR = { x: -6.8, z: 17.2, r: -0.45 };
const TT = (lx: number, ly: number, lz: number): [number, number, number] => [
  TR.x + lx * Math.cos(TR.r) + lz * Math.sin(TR.r),
  ly,
  TR.z - lx * Math.sin(TR.r) + lz * Math.cos(TR.r),
];

const doorAngle = (t: number) => {
  if (t < T.s4) return t < 0.45 ? 0 : 1.65 * smooth(clamp((t - 0.45) / 0.9));
  return t < a5 + 0.9 ? 0 : 1.65 * smooth(clamp((t - (a5 + 0.9)) / 0.7));
};
const doorPoint = (t: number, r: number, y: number, off: number) => {
  const th = doorAngle(t);
  return V(2 + r * Math.cos(th) + off * Math.sin(th), y, 8.5 - r * Math.sin(th) + off * Math.cos(th));
};

/* ------------------------------------------------------------ glass choreography */
const GLASS_REST = V(-1.0, 3.0, -0.3);
function glassPose(t: number, p: Pose) {
  const b = a3;
  const e = (x: number) => smooth(clamp(x));
  const lift = e((t - (b + 0.6)) / 1.1) - e((t - (b + 3.4)) / 0.9);
  const tilt = 0.2 * lift + 0.95 * (e((t - (b + 1.7)) / 0.6) - e((t - (b + 2.9)) / 0.5));
  // approximate mouth from Leo's track pose
  const fy = p.yaw + p.hy;
  const lean = p.lean;
  const head = V(p.x + Math.sin(p.yaw) * 2 * Math.sin(lean), p.hip + 2 * Math.cos(lean) + 0.62, p.z + Math.cos(p.yaw) * 2 * Math.sin(lean));
  const dirF = V(Math.sin(fy), 0, Math.cos(fy));
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0).cross(dirF).normalize(), tilt);
  const rim = head.clone().add(dirF.clone().multiplyScalar(0.72)).add(V(0, -0.32, 0));
  const mouthPos = rim.clone().sub(V(0, 0.95, 0).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0).cross(dirF).normalize(), 1.0)));
  const pos = GLASS_REST.clone().lerp(mouthPos, lift);
  const grip = pos.clone().add(V(0, 0.4, 0).applyQuaternion(q));
  return { pos, q, grip, tilt, lift };
}

/* ------------------------------------------------------------ build */
export function buildStory(lang: Lang) {
  const en = lang === "en";
  const body: Record<string, KeyDef[]> = { leo: [], bunty: [], gupta: [], tenant: [] };
  const face: Record<string, KeyDef[]> = { leo: [], bunty: [], gupta: [], tenant: [] };
  const hair = { x: 0 };
  void hair;

  /* ===== LEO ===== */
  body.leo.push(
    K(0, { x: -2.0, z: 1.9, yaw: 3.14, lean: 0.16, hp: 0.42, lgo: 0.12, rgo: 0.12, iLw: 1, iLx: -3.3, iLy: 3.5, iLz: 0.0, iRw: 1, iRf: 1 }, 0),
    K(3.2, { hp: 0.1, hy: -0.7 }, 0.35),
    K(4.3, { hp: 0.5, hy: -0.1, lean: 0.22 }, 0.5),
    K(8.9, { hp: -0.02, hy: -0.6, yaw: 2.8, lean: 0.0 }, 1.0),
    K(9.9, { iRw: 0, iLw: 0 }, 0.7),
    K(11.6, { rf: 0.75, ro: 0.28 }, 0.6),
    K(13.6, { rf: 0.05, ro: 0.1, hp: 0.12 }, 0.8),
    K(16.6, { lf: 1.2, lo: -0.55, rf: 1.4, ro: -0.5, hy: -0.5, hp: 0.12 }, 0.8), // folds arms to listen
    K(23.0, { hp: 0.3, hy: -0.2 }, 1.0),
    K(27.4, { hy: -0.55, hp: 0.05 }, 0.7),
    K(35.6, { hp: 0.32, lean: 0.1 }, 0.8),
    K(a3 - 0.9, { lf: 0, lo: 0.07, rf: 0, ro: 0.07, hy: -0.7, hp: 0.1, lean: 0.0 }, 0.7),
    K(a3 - 0.1, { iRx: -1.0, iRy: 3.5, iRz: -0.3 }, 0),
    K(a3 + 0.6, { iRw: 1, iRf: 1 }, 0.6),
    K(a3 + 1.0, { iRf: 0 }, 0.4),
    K(a3 + 3.3, { iRf: 1 }, 0.3),
    K(a3 + 4.4, { iRw: 0 }, 0.7),
    K(a3 + 5.9, { hy: -0.85, hp: 0.0 }, 0.5),
    K(a3 + 7.5, { hy: -0.55, hp: 0.04 }, 0.9),
    // morning hiding spot, then S6 stage
    K(a4 - 0.01, { x: -7.8, z: -5.4, yaw: 0.9, lean: 0, hy: 0, hp: 0, lf: 0, rf: 0, lo: 0.07, ro: 0.07 }, 0),
    K(a6 + 0.7, { x: 2.4, z: -7.4, yaw: 0.0 }, 3.2),
    K(a6 + 3.9, { yaw: 0.0, hp: 0.0, hy: 0 }, 0.5),
    K(a6 + 4.5, { rf: 0.95, ro: 0.2, hp: 0.06 }, 0.5),
    K(a6 + 6.5, { rf: 1.35, ro: 0.2 }, 0.4),
    K(a6 + 6.9, { rf: 0.95 }, 0.4),
    K(a6 + 8.0, { rf: 1.35 }, 0.4),
    K(a6 + 8.4, { rf: 0.95 }, 0.4),
    K(a6 + 9.5, { rf: 1.35 }, 0.4),
    K(a6 + 9.9, { rf: 0.95 }, 0.4),
    K(a6 + 12.0, { hp: 0.0, hy: 0.0 }, 0.5)
  );
  if (en) {
    body.leo.push(
      K(a6 + 10.6, { iRx: -0.7, iRy: 3.5, iRz: -7.8, iRw: 0 }, 0),
      K(a6 + 11.4, { iRw: 1, iRf: 1 }, 0.8),
      K(a6 + 12.8, { iRw: 0 }, 0.6)
    );
  } else {
    body.leo.push(K(a6 + 12.0, { rf: 1.55, ro: -0.05, lean: 0.06, yaw: 0.0 }, 0.6), K(a6 + 12.9, { rf: 1.55 }, 0.4));
  }
  face.leo.push(
    K(0, { eo: 0.8, gy: 0.8, ba: 0.3, ms: -0.2, bl: -0.1, br: -0.1 }, 0),
    K(3.2, { eo: 1, gy: 0, gx: -0.8, bl: 0.7, br: 0.7, ba: 0, mo: 0.4, ms: -0.4 }, 0.2),
    K(4.3, { eo: 0.75, gy: 0.7, gx: 0, bl: 0, br: 0, ba: 0.8, mo: 0, ms: -0.7, fl: 0.5 }, 0.4),
    K(8.9, { eo: 0.9, gy: 0, gx: -0.7, ba: 0.55, ms: -0.35, fl: 0.4 }, 0.9),
    K(14.5, { ba: 0.65, fl: 0.5 }, 1),
    K(16.6, { eo: 0.85, ba: 0.45, ms: -0.3, gx: -0.6, fl: 0.2 }, 0.7),
    K(23.0, { eo: 0.6, gy: 0.5, ba: 0.25 }, 0.6),
    K(24.2, { eo: 0.9, gy: 0, ba: 0.4 }, 0.3),
    K(35.6, { eo: 0.2, gy: 0 }, 0.3), K(36.0, { eo: 0.85 }, 0.3),
    K(a3 + 0.3, { ba: 0.5, ms: -0.3, gx: -0.8, fl: 0.3 }, 0.6),
    K(a3 + 1.4, { eo: 0.25, ba: 0.1, gx: 0, fl: 0 }, 0.5), // eyes close for the sip
    K(a3 + 3.0, { eo: 0.85, ba: 0, ms: 0.25, bl: 0.1, br: 0.1, gx: -0.2, fl: 0 }, 0.5),
    K(a3 + 5.9, { gx: -0.85, ms: 0.18, eo: 0.9 }, 0.5), // looks at Bunty
    K(a3 + 7.4, { gx: -0.5, ms: 0.05, ba: 0, eo: 0.82, bl: 0, br: 0 }, 0.6), // straight face
    K(a4 - 0.01, { gx: 0, ms: 0.15, eo: 1, ba: 0, fl: 0 }, 0),
    K(a6 + 4.8, { eo: 0.9, ms: 0.1, ba: -0.1, gx: 0 }, 0.5),
    K(a6 + 10.5, { ms: 0.3, ba: -0.2, bl: 0.2, br: 0.2 }, 1.0)
  );

  /* ===== BUNTY ===== */
  body.bunty.push(
    K(0, { x: 0.2, z: 1.9, yaw: 3.14, lean: 0.15, hp: 0.4, iLw: 1, iLx: -1.3, iLy: 3.5, iLz: 0.0, iRw: 1, iRf: 1, lgo: 0.12, rgo: 0.12 }, 0),
    K(3.4, { hp: -0.05, hy: -0.8 }, 0.4),
    K(3.9, { iRw: 0, iLw: 0 }, 0.5),
    K(4.8, { lf: 1.2, lo: -0.55, rf: 1.4, ro: -0.5, yaw: 2.5, lean: -0.05, hp: 0.05 }, 0.8),
    K(14.4, { lf: 0.05, lo: 0.07, rf: -0.95, ro: 0.1, lean: 0.0, hy: -0.2 }, 0.6),
    K(15.5, { rf: 1.5, ro: 0.05, lean: 0.12 }, 0.2, "i"),
    K(16.5, { rf: 0.15, lean: 0.0 }, 0.6),
    K(18.0, { x: 1.4, z: 2.3, yaw: 1.95, hy: 0, hp: 0.0 }, 1.1),
    K(20.2, { hr: 0.1, lo: 0.25, ro: 0.25 }, 1.0), // dry shrug
    K(22.3, { rf: 1.55, ro: 0.0, lean: 0.14, hp: 0.05 }, 0.4), // sharper, points at the landlord
    K(24.0, { rf: 0.3, lf: 0.5, lo: 1.1, ro: 1.1, lean: 0.12 }, 0.5), // swimming-pool wave
    K(26.3, { lf: 0.4, rf: 0.4, lo: 1.35, ro: 1.35, lean: 0.24, hp: -0.1 }, 0.6), // leans into the jab
    K(28.8, { lf: 0, rf: 0.0, lo: 0.2, ro: 0.2, lean: 0.05 }, 0.6),
    K(a3 - 0.7, { x: 1.5, z: 1.9, yaw: 2.3, lf: 1.2, lo: -0.55, rf: 1.4, ro: -0.5, lean: -0.05, hy: 0, hp: 0.0 }, 0.9),
    K(a3 + 2.6, { hp: 0.55, hy: -0.2 }, 0.45), // eyeline down to the caster
    K(a3 + 3.5, { yaw: 3.0 }, 0.45),
    K(a3 + 4.5, { rgf: 0.72 }, 0.18, "o"),
    K(a3 + 4.8, { rgf: 0 }, 0.22),
    K(a3 + 5.4, { hp: -0.05, hy: 0.0, yaw: 2.75 }, 0.5),
    // truck seat
    ...(() => {
      const [px, , pz] = TT(-0.9, 0, 2.4);
      return [
        K(a6 - 0.02, { x: px, y: 4.0, z: pz, yaw: Math.PI + TR.r, lean: -0.08, hp: 0.05, hy: 0, lgf: 1.42, rgf: 1.48, lgo: 0.14, rgo: 0.14, lf: 0.95, lo: -0.28, rf: 1.15, ro: -0.3, ws: 0, iRw: 0, iLw: 0 }, 0),
        K(a6 + 0.4, { lean: -0.12, hp: -0.1 }, 0.4),
        K(a6 + 3.2, { rgf: 1.22, lgf: 1.5 }, 0.8),
        K(a6 + 4.4, { rgf: 1.5 }, 0.6),
      ];
    })()
  );
  face.bunty.push(
    K(0, { eo: 0.85, gy: 0.8, ba: 0.15, ms: 0.0 }, 0),
    K(3.4, { eo: 1, gy: 0, gx: -0.8, bl: 0.6, br: 0.6, mo: 0.3 }, 0.2),
    K(4.8, { eo: 0.8, bl: 0, br: 0, ba: 0.5, ms: -0.4, mo: 0 }, 0.5),
    K(14.4, { ms: 0.7, th: 1, ba: 0, eo: 0.9, gx: -0.5, bl: 0.1 }, 0.6),
    K(17.2, { th: 0, ms: 0.05, eo: 0.68, ba: 0.15, bl: 0, gx: -0.7 }, 0.5), // dry
    K(21.5, { eo: 0.95, ba: 0.65, ms: -0.35, fl: 0.25 }, 0.5), // sharper
    K(26.0, { ba: 0.5, bl: 0.5, br: 0.2, ms: 0.85, th: 1, mw: 0.85, fl: 0.4 }, 0.5), // grin jab
    K(28.9, { th: 0, ms: 0.3, ba: 0.4, bl: 0, br: 0, fl: 0.1, mw: 0.5 }, 0.5),
    K(a3 + 2.6, { eo: 0.85, gy: 0.9, gx: 0, ms: 0.1, ba: 0 }, 0.4),
    K(a3 + 4.5, { ms: 0.55, bl: 0.5, br: 0 }, 0.3),
    K(a3 + 5.4, { gy: 0, gx: -0.85, eo: 1, ms: 0.5 }, 0.4),
    K(a6 - 0.02, { eo: 0.9, gx: 0, gy: 0, bl: 0.1, br: 0.1, ms: 0.5, ba: 0, fl: 0, th: 0 }, 0),
    K(a6 + 2.4, { ms: 0.7, bl: 0.3, br: 0 }, 0.4)
  );

  /* ===== GUPTA / HENDERSON ===== */
  body.gupta.push(
    K(0, { x: 4.5, z: 10.0, yaw: 3.14, lean: 0.04, lf: 0.95, lo: 0.25, rgo: 0.1, lgo: 0.1, ws: 0.35 }, 0),
    K(1.1, { x: 4.3, z: 8.7 }, 1.1, "i"),
    K(3.45, { x: 3.4, z: 2.4 }, 2.35),
    K(3.95, { x: 3.35, z: 1.75 }, 0.5),
    K(3.95, { yaw: 4.4 }, 0.7),
    K(0.0, { iRw: 0, iRf: 0.5 }, 0),
    K(1.3, { iRw: 1 }, 0.45), // layer drives target (door push)
    K(1.6, { iRw: 0 }, 0.4),
    K(1.9, { rf: 1.3, ro: 0.3 }, 0.5),
    K(2.5, { lean: -0.1, hp: -0.2, iRx: 2.6, iRy: 6.4, iRz: 1.0 }, 0.7),
    K(3.1, { iRw: 1 }, 0.5),
    K(3.9, { iRx: 2.1, iRy: 3.52, iRz: -0.1, iRf: 1 }, 0.22, "i"),
    K(5.8, { iRw: 1 }, 0.1),
    K(6.5, { iRw: 0, iRf: 0, rf: 0.2, ro: 0.5 }, 0.7),
    K(4.6, { lean: -0.14, hp: -0.26 }, 0.7),
    K(8.6, { lo: 0.85, ro: 0.85, lf: -0.1, rf: -0.1, lean: -0.1, hp: -0.2 }, 0.9), // hands on hips
    K(16.1, { hp: 0.55, lean: 0.06 }, 0.4), // looks at shoe
    K(18.2, { hp: -0.12, lean: -0.1 }, 0.5),
    K(22.5, { hr: -0.08 }, 0.8),
    K(27.0, { x: 3.95, lean: -0.22, lo: 0.55, ro: 0.55, lf: 0.55, rf: 0.55, yaw: 4.95 }, 0.7), // steps back half a pace
    K(29.7, { lean: 0.12, lf: -0.1, rf: 1.5, ro: 0.0, lo: 0.4, hp: -0.05, hr: 0 }, 0.35, "i"), // snaps, points
    K(31.4, { rf: 0.95, ro: 0.55, lf: 0.95, lo: 0.55, lean: 0.05 }, 0.6),
    K(33.2, { rf: 0.8, ro: -0.35, lf: 0.0, lo: 0.3, lean: 0.12 }, 0.5),
    K(35.0, { lf: 0.35, lo: 1.5, hy: 1.1, rf: 0.0, ro: 0.5 }, 0.45, "i"), // points at the wall
    K(36.7, { hy: 0.0, rf: 1.35, ro: 0.05, lo: 1.4 }, 0.5),
    K(38.3, { lo: 0.9, ro: 0.9, lf: -0.1, rf: -0.1, hy: 0 }, 0.6),
    K(a3 + 0.6, { lean: -0.2, hp: -0.3, x: 3.9, yaw: 4.7 }, 1.0),
    K(a3 + 5.0, { hp: -0.12, hr: 0.06 }, 0.9),
    K(a3 + 14.2, { rf: 1.42, ro: 0.1, lo: 1.0, lean: -0.1 }, 0.4),
    K(a3 + 16.0, { hp: -0.3, rf: 0.2, ro: 0.9 }, 0.6),
    // ---- morning
    K(a4 - 0.01, { x: 5.2, z: 19.6, y: 0, yaw: 3.14, lean: 0, hp: 0, hy: 0, hr: 0, lf: 0.95, lo: 0.25, rf: 0, ro: 0.2, ws: 0.5, roll: 0, iRw: 0, iLw: 0 }, 0),
    K(a4 + 5.5, { x: 5.9, z: 10.6 }, 5.4),
    K(a4 + 1.7, { rf: 1.2, ro: 0.95, lean: -0.08 }, 0.5), // broad sweep: "finish"
    K(a4 + 3.2, { rf: 2.5, ro: 0.2, hp: -0.15 }, 0.5), // marble up high
    K(a4 + 4.6, { rf: 1.1, ro: 1.0, lf: 1.1, lo: 0.95 }, 0.5), // smart lighting, both arms
    K(a4 + 6.0, { rf: 0.6, ro: 1.4, lf: 0.6, lo: 1.4, lean: -0.1 }, 0.5), // open-concept bar
    K(a4 + 7.3, { hy: 0.85, rf: 0.5, ro: 0.3, lf: 0.95, lo: 0.25, lean: 0.08, hp: 0.03 }, 0.6), // turns to the tenant
    K(a4 + 9.6, { hy: 0.45, hp: 0.0 }, 0.8),
    K(a5 - 0.1, { hy: 0.2, x: 5.9, z: 10.6, yaw: 3.3 }, 0.6),
    K(a5 + 0.25, { iLw: 0, iLx: 5.2, iLy: 3.4, iLz: 9.0, lf: 0.95 }, 0),
    K(a5 + 0.6, { iLw: 1, iLf: 0.5 }, 0.4),
    K(a5 + 1.7, { iLw: 0 }, 0.4),
    K(a5 + 2.3, { lf: 1.25, lo: 0.75, hy: 0.7, hp: 0.0, lean: -0.1 }, 0.6), // presents the room
    K(a5 + 2.9, { x: 5.2, z: 8.6, yaw: 3.2 }, 0.9),
    K(a5 + 4.3, { hy: 0.1 }, 0.6),
    K(a5 + 5.0, { lf: 0.2, lo: 0.2, lean: 0.0, hy: 0.0 }, 1.6), // the arm slowly lowers
    K(a5 + 7.4, { lf: 0.5, lo: -0.5, rf: 1.0, ro: -0.5, hp: 0.1, lean: 0.14, hy: 0.6 }, 0.4),
    K(a5 + 10.0, { x: 5.35, hy: 0.8, lean: 0.2, hp: 0.0 }, 0.5),
    K(a6 + 13.5, { hy: 0.9, lf: 0.6, rf: 0.6, lo: 0.5, ro: 0.5 }, 0.6),
    K(a6 + 16.4, { hp: 0.6, hy: 0.0, lean: 0.1 }, 0.5),
    K(a6 + 18.0, { yaw: 5.39, hp: -0.05, lean: -0.05, lf: 0.15, rf: 0.15, lo: 0.2, ro: 0.2 }, 0.9),
    K(a6 + 19.1, { hp: -0.08, lean: -0.12 }, 0.5)
  );
  if (en) {
    body.gupta.push(K(a6 + 16.5, { roll: 0.0 }, 0.01), K(a6 + 17.0, { roll: 0.22, x: 5.45, z: 8.6 }, 0.2), K(a6 + 17.6, { roll: 0.0 }, 0.6));
  }
  face.gupta.push(
    K(0, { ms: 0.7, mw: 0.7, eo: 0.85, bl: 0.2, br: 0.2, gy: -0.1 }, 0),
    K(2.5, { ms: 0.9, th: 1, mw: 0.85, ba: 0.15, eo: 0.8 }, 0.4),
    K(3.7, { ba: 0.5, ms: 0.5, th: 0, mo: 0.6 }, 0.2),
    K(4.4, { ms: 0.9, th: 1, mo: 0, ba: 0.2 }, 0.4),
    K(8.2, { ms: 0.6, th: 0, ba: 0.35, eo: 0.9, gx: 0.3 }, 0.6),
    K(15.8, { ms: 0.5, ba: 0.2 }, 0.3),
    K(16.2, { eo: 0.9, gy: 0.9, bl: 0.6, br: 0.6, ba: -0.2, ms: -0.4, mo: 0.15 }, 0.3), // looking at the shoe
    K(18.3, { gy: 0, gx: 0.4, bl: 0.8, br: 0.8, ba: -0.3, ms: -0.5, mo: 0.2, eo: 1, fl: 0.2 }, 0.4), // offended
    K(24.0, { ba: 0.3, bl: 0.2, br: 0.2, ms: -0.6, fl: 0.45 }, 1.2),
    K(27.0, { ba: 0.0, bl: 0.9, br: 0.9, ms: -0.3, mo: 0.4, fl: 0.6 }, 0.4),
    K(29.5, { ba: 0.95, bl: 0, br: 0, ms: -0.5, fl: 0.95, eo: 1, mo: 0.0 }, 0.25),
    K(34.8, { ba: 1.0, fl: 1.0, ms: -0.7 }, 1.0),
    K(a3 + 0.6, { ba: 0.2, fl: 0.2, ms: 0.9, th: 1, mw: 0.85, bl: 0.3, br: 0.3, eo: 0.85 }, 1.2),
    K(a3 + 14.2, { ba: 0.1, eo: 0.8, ms: 1.0 }, 0.5),
    K(a4 - 0.01, { ms: 0.9, th: 1, mw: 0.9, ba: 0, bl: 0.35, br: 0.35, fl: 0, eo: 0.95, gx: 0, gy: 0 }, 0),
    K(a4 + 7.3, { bl: 0.8, br: 0.8, eo: 1.0 }, 0.5),
    K(a5 + 2.3, { ms: 0.95, th: 1, bl: 0.3, br: 0.3, eo: 0.95, gx: 0.7 }, 0.5), // smile holds as he watches the tenant
    K(a5 + 4.4, { gx: 0, bl: 0.2, br: 0.2, ms: 0.9 }, 0.6), // eyes follow into the kitchen
    K(a5 + 5.0, { bl: 1.0, br: 1.0, eo: 1.0, ms: 0.5, th: 0 }, 0.35), // brow rises
    K(a5 + 5.6, { mo: 0.95, ms: -0.3, mw: 0.6, th: 0, ba: -0.4, gy: 0.2 }, 0.4), // jaw drops
    K(a5 + 7.2, { mo: 0.3, ba: -0.8, bl: 0.7, br: 0.9, gx: 0.8, gy: 0.2, ms: -0.4, fl: 0.2 }, 0.4),
    K(a5 + 10.2, { gx: 0.9, ba: -0.9, ms: -0.6, mo: 0.2 }, 0.6),
    K(a6 + 13.6, { ba: -0.7, bl: 0.8, br: 0.8, eo: 1, ms: -0.4 }, 0.4),
    K(a6 + 16.4, { gy: 0.9, gx: 0.0, ms: -0.3, mo: 0.35, bl: 0.5, br: 0.5 }, 0.5),
    K(a6 + 18.6, { gy: 0.0, gx: -0.7, eo: 1, bl: 1.0, br: 1.0, ba: -0.9, mo: 0.8, ms: -0.1, mw: 0.5, fl: 0.0 }, 0.8),
    K(a6 + 19.4, { mo: 0.7, eo: 1.0 }, 0.8)
  );

  /* ===== TENANT ===== */
  body.tenant.push(
    K(a4 - 0.01, { x: 3.2, z: 22.0, yaw: 3.14, lean: 0.0, hy: -0.55, ws: 0.6, lf: 0.0, rf: 0.0 }, 0),
    K(a4 + 5.7, { x: 3.2, z: 11.4 }, 5.6),
    K(a4 + 7.0, { yaw: 1.3, hy: 0.0 }, 0.9),
    K(a4 + 13.6, { yaw: 3.14 }, 0.9),
    K(a4 + 8.1, { lf: 1.25, lo: -0.7, hy: -0.2, hp: 0.0 }, 0.8),
    K(a4 + 9.0, { hp: 0.32 }, 0.3),
    K(a4 + 9.9, { hp: -0.02, hy: 0.0 }, 0.4),
    K(a4 + 13.4, { lf: 0.3, lo: -0.2 }, 0.8),
    K(a5 + 2.6, { x: 3.4, z: 9.0 }, 1.4),
    K(a5 + 3.5, { x: 2.6, z: 8.4 }, 0.9),
    K(a5 + 4.6, { hp: 0.05, hy: -0.15 }, 0.6),
    K(a5 + 6.7, { rf: 1.85, ro: -0.55, hp: 0.34 }, 0.7), // lifts the phone, looks at the photo
    K(a5 + 7.8, { hp: 0.5, hy: 0.0 }, 0.45), // down to the floor
    K(a5 + 8.7, { hp: 0.02, yaw: 2.3, hy: -0.1, lean: 0.12 }, 0.7), // up to the landlord and squares up
    K(a5 + 10.2, { lean: 0.2, rf: 1.5, ro: 0.0, lf: 0.45, lo: 0.2 }, 0.5),
    K(a5 + 11.5, { rf: 0.5, ro: 0.15 }, 0.5),
    K(a6 + 13.2, { lf: 1.3, lo: -0.55, rf: 1.35, ro: -0.55, lean: 0.12, rgf: 0, lgf: 0 }, 0.5),
    K(a6 + 14.2, { lo: 0.35, ro: 0.35, lf: 1.25, rf: 1.3, lean: 0.18 }, 0.28, "i"), // clean two-handed tear
    K(a6 + 15.4, { lf: 0.4, rf: 0.4, lo: 0.4, ro: 0.4, lean: 0.12 }, 0.6)
  );
  if (en) {
    body.tenant.push(
      K(a6 + 16.5, { x: 3.7, z: 8.8, yaw: 0.95 }, 0.3),
      K(a6 + 17.1, { x: 4.7, z: 9.1, yaw: 0.6 }, 0.5, "i"),
      K(a6 + 17.9, { x: 5.0, z: 13.8, yaw: 0.2 }, 0.8)
    );
  } else {
    body.tenant.push(K(a6 + 16.0, { lean: 0.2, hp: 0.05 }, 0.5));
  }
  face.tenant.push(
    K(a4 - 0.01, { ms: 0.55, bl: 0.3, br: 0.3, eo: 1, gx: -0.7 }, 0),
    K(a4 + 4.0, { ms: 0.7, bl: 0.45, br: 0.45 }, 0.6),
    K(a4 + 8.0, { gx: 0, gy: 0.5, ms: 0.4 }, 0.4),
    K(a4 + 9.9, { gy: 0, ms: 0.65, bl: 0.2, br: 0.2, eo: 0.95 }, 0.4),
    K(a5 + 4.6, { ms: 0.0, bl: 0.4, br: 0.0, ba: -0.4, eo: 1 }, 0.6), // confusion first
    K(a5 + 6.8, { gy: 0.6, ba: -0.2, ms: -0.2 }, 0.4),
    K(a5 + 7.8, { gy: 0.8, bl: 0.6, br: 0.1, ba: -0.4, ms: -0.3 }, 0.4),
    K(a5 + 8.8, { gy: 0, gx: -0.9, bl: 0.2, br: 0.2, ba: 0.2, ms: -0.5, eo: 1 }, 0.5), // then anger
    K(a5 + 9.6, { mo: 0.0, bl: 0.6, br: 0.6, ba: -0.1, eo: 1 }, 0.3), // disbelief
    K(a5 + 11.4, { ba: 0.9, bl: 0, br: 0, ms: -0.7, fl: 0.9, eo: 0.9 }, 1.2), // ends as anger
    K(a6 + 12.8, { ba: 0.95, fl: 1, ms: -0.7 }, 0.1),
    K(a6 + 16.0, { ba: 0.8, fl: 0.9 }, 0.5)
  );

  const bodyT: Record<string, Track> = {};
  const faceT: Record<string, Track> = {};
  for (const k of WHO) {
    bodyT[k] = new Track(BODY0, body[k]);
    faceT[k] = new Track(FACE0, face[k]);
  }

  /* ===== layers: procedural motion on top of the keyframes ===== */
  const speakers = (t: number) => {
    const o: Record<string, number> = { leo: 0, bunty: 0, gupta: 0, tenant: 0 };
    for (const c of CUES) if (t >= c.start && t <= c.end) o[c.who] = Math.min(1, (t - c.start) / 0.15, (c.end - t) / 0.15);
    return o;
  };

  function layers(t: number, P: Record<string, Pose>, ctx: { av: Record<string, Avatar> }) {
    void ctx;
    const sp = speakers(t);
    // idle breathing + weight shift
    WHO.forEach((k, i) => {
      const p = P[k];
      p.lean += 0.011 * Math.sin((t / 3.3) * Math.PI * 2 + i);
      p.hp += 0.012 * Math.sin((t / 4.1) * Math.PI * 2 + i * 2);
      p.roll += 0.012 * Math.sin((t / 5.2) * Math.PI * 2 + i * 1.3);
      // speech head motion (listening characters stay still)
      const e = sp[k];
      if (e > 0) {
        p.hp += 0.035 * e * Math.sin(t * 7.3 + i);
        p.hy += 0.03 * e * Math.sin(t * 4.1 + i * 1.7);
        p.lean += 0.02 * e * Math.max(0, Math.sin(t * 2.4 + i));
      }
    });
    // wiping (hands follow the island surface)
    if (t < 9.9) {
      const amp = 1 - smooth(clamp((t - 3.9) / 0.5));
      const l = P.leo;
      l.iRx = -1.0 + amp * 0.85 * Math.sin(t * 5.6);
      l.iRy = 3.5;
      l.iRz = -0.05 + amp * 0.13 * Math.sin(t * 11.2);
      if (l.iRw > 0.5) l.iRf = 1;
    }
    if (t < 3.9) {
      const b = P.bunty;
      const amp = 1 - smooth(clamp((t - 3.1) / 0.5));
      b.iRx = 0.9 + amp * 0.8 * Math.sin(t * 6.1 + 1);
      b.iRy = 3.5;
      b.iRz = 0.0 + amp * 0.13 * Math.sin(t * 12.2);
    }
    // jingle keys
    if ((t > 4.5 && t < 8.6) || (t > 11.5 && t < 12.2) || (t > a4 + 12 && t < a4 + 14)) P.gupta.lf += 0.07 * Math.sin(t * 24);
    // door push (Gupta, right hand at the start; left hand at the morning reveal)
    if (t < 1.8) {
      const pt = doorPoint(t, 3.0, 3.6, 0.28);
      P.gupta.iRx = pt.x; P.gupta.iRy = pt.y; P.gupta.iRz = pt.z;
    }
    if (t >= a5 && t < a5 + 2.2) {
      const pt = t < a5 + 0.9 ? doorPoint(t, 3.5, 3.45, 0.32) : doorPoint(t, 3.0, 3.6, 0.32);
      P.gupta.iLx = pt.x; P.gupta.iLy = pt.y; P.gupta.iLz = pt.z;
    }
    // sip
    if (t >= a3 - 0.2 && t < a3 + 5) {
      const g = glassPose(t, P.leo);
      P.leo.iRx = g.grip.x; P.leo.iRy = g.grip.y; P.leo.iRz = g.grip.z;
    }
    // Bunty points at the island with the orange (truck)
    if (t >= a6 - 0.1) {
      const b = P.bunty;
      const pt = TT(-0.9, 5.5 + 0.05, 3.4);
      b.iRx = pt[0]; b.iRy = pt[1] + 0.35; b.iRz = pt[2];
      b.iRf = 0;
      const u = smooth(clamp((t - (a6 + 1.0)) / 0.35)) - smooth(clamp((t - (a6 + 1.9)) / 0.5));
      b.iRw = u;
      if (t > a6 + 0.5 && t < a6 + 2.6) b.rgf += 0.1 * Math.sin(t * 5);
      b.lgf += 0.07 * Math.sin(t * 2.5);
    }
    // tenant nod while listening
    if (t > a4 && t < a4 + 8) P.tenant.hp += 0.05 * Math.max(0, Math.sin(t * 2.2));
  }

  /* ===== props ===== */
  function props(t: number, c: Ctx) {
    const { w, av, P } = c;
    const dressed = t < T.s4;
    for (const o of [w.glass, w.paper, w.cloth[0], w.cloth[1]]) o.visible = dressed;
    w.door.rotation.y = doorAngle(t);
    // glass
    if (dressed) {
      const g = glassPose(t, P.leo);
      c.put(w.glass, [g.pos.x, g.pos.y, g.pos.z]);
      w.glass.quaternion.copy(g.q);
      const dr = smooth(clamp((t - (a3 + 2.3)) / 0.6));
      w.water.scale.y = 1 - 0.38 * dr;
      w.water.position.y = 0.02 + 0.35 * w.water.scale.y;
      w.water.visible = true;
    }
    // cloths
    if (t < 4.3) c.follow(w.cloth[0], "leo", "R", [0, -0.43, 0], P.leo.yaw);
    else c.put(w.cloth[0], [-1.0, 3.03, -0.05], [0, 0.3, 0]);
    if (t < 15.4) {
      if (t < 3.9) c.follow(w.cloth[1], "bunty", "R", [0, -0.43, 0], P.bunty.yaw);
      else c.hold(w.cloth[1], "bunty", "R", [0, -0.2, 0.45], [0, 0, 0]);
    } else {
      const shoe = av.gupta.legL.localToWorld(V(0, -1.62, 0.28));
      const start = av.bunty.handR.getWorldPosition(V(0, 0, 0));
      if (t < 15.5) c.hold(w.cloth[1], "bunty", "R", [0, -0.2, 0.45], [0, 0, 0]);
      else {
        const u = clamp((t - 15.55) / 0.62);
        const p = start.clone().lerp(shoe, u);
        p.y += 1.6 * Math.sin(Math.PI * u);
        c.put(w.cloth[1], [p.x, p.y, p.z], [u * 9, u * 3 + 0.4, u * 4 * (1 - u)]);
        if (u >= 1) {
          c.put(w.cloth[1], [shoe.x, shoe.y + 0.06, shoe.z], [0, 0.5, 0.16]);
        }
      }
    }
    // paper (notice)
    if (t < 3.7) {
      if (t > 1.7) {
        c.hold(w.paper, "gupta", "R", [0, -0.2, 0.55], [0.1, 0.5, 0.0]);
        w.paper.visible = true;
      } else w.paper.visible = false;
    } else {
      const land: number[] = [1.5, 3.03, -0.95];
      const hp = av.gupta.handR.getWorldPosition(V(0, 0, 0));
      const u = smooth(clamp((t - 3.8) / 0.35));
      const px = lerp(hp.x, land[0], u), py = lerp(hp.y - 0.1, land[1], u), pz = lerp(hp.z, land[2], u);
      c.put(w.paper, [px, py, pz], [-Math.PI / 2, lerp(0.5, Math.PI + 0.06, u), 0]);
    }
    // landlord keys (always in his left hand)
    c.hold(w.keys, "gupta", "L", [0, -0.1, 0.35], [0.3, 0, 0]);
    // Leo's key (S6)
    const keyVis = t > a6 + 3.8;
    w.key.visible = keyVis;
    if (keyVis) {
      if (en && t > a6 + 12.3) c.put(w.key, [-0.7, 3.06, -7.8], [Math.PI / 2, 0.5, 0.2]);
      else c.hold(w.key, "leo", "R", [0, -0.15, 0.2], [Math.PI / 2, 0, 0.3]);
    }
    // phone + cheque
    const phoneOn = t > a5 + 6.4 && t < a5 + 11.2;
    w.phone.visible = phoneOn;
    if (phoneOn) c.follow(w.phone, "tenant", "R", [0, 0.05, 0.1], P.tenant.yaw + Math.PI);
    const chequeOn = t > a4 + 8.0;
    const torn = t >= a6 + 14.1;
    w.cheque.visible = chequeOn && !torn;
    w.chequeL.visible = w.chequeR.visible = torn;
    if (chequeOn && !torn) {
      if (t > a6 + 13.0) {
        const l = av.tenant.handL.getWorldPosition(V(0, 0, 0)), r = av.tenant.handR.getWorldPosition(V(0, 0, 0));
        const m = l.clone().add(r).multiplyScalar(0.5);
        c.put(w.cheque, [m.x, m.y + 0.2, m.z + 0.0]);
        w.cheque.rotation.set(0, P.tenant.yaw, 0);
      } else c.follow(w.cheque, "tenant", "L", [0, 0.28, 0.12], P.tenant.yaw);
    }
    if (torn) {
      const l = av.tenant.handL.getWorldPosition(V(0, 0, 0)), r = av.tenant.handR.getWorldPosition(V(0, 0, 0));
      const fall = clamp((t - (a6 + 15.4)) / 0.8);
      const drop = fall * fall * 2.6;
      const sp = (v: THREE.Vector3, s: number) => [v.x, v.y + 0.25 - drop, v.z + s * 0.3 * fall];
      c.put(w.chequeL, sp(l, 1), [0, P.tenant.yaw, 0.25 + fall * 1.2]);
      c.put(w.chequeR, sp(r, -1), [0, P.tenant.yaw, -0.3 - fall * 0.9]);
      w.chequeL.position.y = Math.max(w.chequeL.position.y, 0.1 + 0.0);
      w.chequeR.position.y = Math.max(w.chequeR.position.y, 0.1);
    }
    // orange + peel
    const orangeOn = t > a6 - 0.05;
    w.orange.visible = orangeOn;
    w.peel.visible = orangeOn && t < a6 + 3.0;
    if (orangeOn) {
      c.hold(w.orange, "bunty", "R", [0, -0.15, 0.3], [0, 0, 0]);
      if (w.peel.visible) c.hold(w.peel, "bunty", "L", [0, -0.1, 0.3], [0, 0, 0.3]);
    }
    // evening/morning kitchen state and truck
    w.truck.visible = t >= a6 - 0.05;
  }

  /* ===== cameras ===== */
  type Pt = number[] | [string, number, number, number];
  interface Cam { p: Pt; l: Pt; f: number }
  interface Shot { n: string; t0: number; t1: number; a: Cam; b?: Cam; open?: boolean }
  const S = (n: string, t0: number, t1: number, a: Cam, b?: Cam, open?: boolean): Shot => ({ n, t0, t1, a, b, open });
  const hd = (who: string, dx = 0, dy = 0, dz = 0): Pt => [who + ":head", dx, dy, dz];
  const shots: Shot[] = [
    S("S1 establishing wide: full room + landlord enters", 0, 3.55, { p: [-3.8, 6.7, -15.2], l: [0.6, 3.3, 2.8], f: 68 }, { p: [-3.2, 6.5, -14.0], l: [0.8, 3.4, 2.6], f: 62 }, true),
    S("S1 insert: notice hits counter", 3.55, 5.0, { p: [1.1, 4.6, -6.4], l: [1.4, 3.0, -0.8], f: 58 }, { p: [1.2, 4.2, -5.6], l: [1.4, 3.0, -0.8], f: 52 }),
    S("S1 landlord: keys and grin", 5.0, 7.9, { p: [-0.8, 5.3, 5.5], l: hd("gupta", 0, -0.3, 0), f: 54 }, { p: [-0.3, 5.3, 4.5], l: hd("gupta", 0, -0.3, 0), f: 46 }),
    S("S1 Leo reaction: slow push-in", 7.9, T.s2, { p: [-2.0, 5.1, -4.8], l: hd("leo"), f: 52 }, { p: [-1.8, 5.1, -3.6], l: hd("leo"), f: 42 }),
    S("S2 wide: Bunty winds up", T.s2, 15.75, { p: [-3.0, 6.5, -13.5], l: [0.5, 3.9, 2.0], f: 64 }, undefined, true),
    S("S2 insert: cloth lands on shoe", 15.75, 17.25, { p: [-1.8, 2.6, 4.8], l: [3.0, 1.0, 2.1], f: 58 }, { p: [-1.2, 2.2, 4.4], l: [3.0, 0.8, 2.1], f: 50 }),
    S("S2 three-shot: Bunty steps in", 17.25, 21.0, { p: [-3.5, 6.5, -13.5], l: [0.6, 4.0, 2.0], f: 66 }, { p: [-2.8, 6.2, -12.0], l: [0.8, 4.1, 2.0], f: 60 }, true),
    S("S2 Bunty: dry roast to punch-in", 21.0, 25.2, { p: [4.8, 5.0, -3.8], l: hd("bunty"), f: 50 }, { p: [4.6, 5.0, -3.2], l: hd("bunty"), f: 42 }),
    S("S2 reaction wide: the last jab", 25.2, 28.9, { p: [-2.8, 6.5, -12.5], l: [1.6, 4.2, 1.9], f: 66 }, { p: [-2.2, 6.2, -11.0], l: [1.8, 4.2, 1.9], f: 60 }, true),
    S("S2 Gupta snaps: measured push-in", 28.9, 34.4, { p: [-0.4, 5.3, 0.3], l: hd("gupta"), f: 52 }, { p: [-0.1, 5.3, 0.2], l: hd("gupta"), f: 42 }),
    S("S2 wide insert: points at the wall", 34.4, T.s3, { p: [-3.0, 5.8, -5.8], l: [3.0, 4.3, 2.0], f: 64 }),
    S("S3 Leo: quiet sip, gentle push", T.s3, a3 + 3.1, { p: [-2.2, 5.2, -4.6], l: hd("leo"), f: 52 }, { p: [-1.8, 5.1, -3.6], l: hd("leo"), f: 44 }),
    S("S3 Bunty reaction cutaway", a3 + 3.1, a3 + 3.9, { p: [4.6, 5.3, -2.4], l: hd("bunty"), f: 56 }),
    S("S3 detail insert: caster brake", a3 + 3.9, a3 + 5.8, { p: [-1.2, 1.4, 1.7], l: [1.9, 0.9, 0.0], f: 68 }, { p: [-0.8, 1.2, 1.6], l: [1.9, 0.8, 0.0], f: 60 }),
    S("S3 wide: let the reveal breathe", a3 + 5.8, a3 + 7.8, { p: [-4.0, 7.0, -14.0], l: [-0.2, 4.2, 2.0], f: 66 }, undefined, true),
    S("S3 Leo: calm promise, slow zoom", a3 + 7.8, a3 + 14.4, { p: [-2.1, 5.2, -4.7], l: hd("leo"), f: 50 }, { p: [-1.8, 5.1, -3.5], l: hd("leo"), f: 42 }),
    S("S3 Gupta: confident counter-shot", a3 + 14.4, T.s4, { p: [2.3, 5.3, -4.8], l: hd("gupta"), f: 52 }, { p: [2.6, 5.3, -3.8], l: hd("gupta"), f: 44 }),
    S("S4 wide exterior: morning arrival", a4, a4 + 5.4, { p: [-7.5, 4.8, 22.4], l: [4.0, 4.2, 21.0], f: 68 }, { p: [-7.3, 4.8, 13.4], l: [4.0, 4.2, 12.2], f: 64 }),
    S("S4 wide: beside the doorway", a4 + 5.4, a4 + 8.8, { p: [12.8, 5.1, 16.2], l: [4.6, 4.2, 10.8], f: 64 }),
    S("S4 tenant: cheque and kitchen pitch", a4 + 8.8, a4 + 13.2, { p: [9.0, 5.3, 16.0], l: hd("tenant", 0, -0.6, 0), f: 60 }, { p: [8.2, 5.0, 14.8], l: hd("tenant", 0, -0.6, 0), f: 50 }),
    S("S4 handoff: follow to the door", a4 + 13.2, T.s5, { p: [11.5, 5.0, 16.5], l: [5.6, 3.9, 9.8], f: 64 }),
    S("S5 wide over-shoulder: door reveal", T.s5, a5 + 3.7, { p: [4.8, 7.4, 15.8], l: [-0.2, 2.2, -6.0], f: 64 }, { p: [4.5, 7.0, 14.6], l: [-0.2, 2.2, -6.0], f: 58 }),
    S("S5 landlord reaction: shock builds", a5 + 3.7, a5 + 6.9, { p: [4.0, 6.0, -0.5], l: hd("gupta"), f: 64 }, { p: [4.2, 5.8, 0.5], l: hd("gupta"), f: 58 }),
    S("S5 insert: empty kitchen reveal", a5 + 6.9, a5 + 7.6, { p: [-5.5, 6.2, 4.5], l: [-0.5, 1.8, -6.7], f: 68 }, { p: [-5.0, 5.8, 4.0], l: [-0.5, 1.8, -6.7], f: 60 }),
    S("S5 Gupta: shock close-up push-in", a5 + 7.6, a5 + 9.5, { p: [4.6, 5.2, -1.0], l: hd("gupta"), f: 46 }, { p: [4.7, 5.0, -0.2], l: hd("gupta"), f: 40 }),
    S("S5 tenant: confused to irritated", a5 + 9.5, T.s6, { p: [3.8, 5.2, 4.2], l: hd("tenant", 0.1, -0.1, 0), f: 54 }, { p: [3.2, 4.9, 3.4], l: hd("tenant", 0.1, -0.1, 0), f: 44 }),
    S("S6 wide hero reveal: rolling kitchen", a6, a6 + 4.4, { p: [-18.0, 9.0, 11.0], l: [-8.5, 5.2, 22.0], f: 74 }, { p: [-17.2, 8.6, 11.8], l: [-8.2, 5.0, 22.2], f: 68 }),
    S("S6 Leo: key handoff push-in", a6 + 4.4, a6 + 13.2, { p: [4.4, 5.1, 8.5], l: hd("leo"), f: 50 }, { p: [4.4, 4.9, 7.2], l: hd("leo"), f: 42 }),
    S("S6 insert: signed cheque before the tear", a6 + 13.2, a6 + 14.1, { p: [7.5, 5.0, 3.8], l: [4.0, 3.6, 7.2], f: 52 }, { p: [7.1, 4.9, 4.2], l: [4.0, 3.5, 7.2], f: 50 }),
    S("S6 two-shot: tenant tears the cheque", a6 + 14.1, a6 + 17.6, { p: [7.5, 5.5, -0.5], l: [4.1, 3.3, 7.2], f: 68 }, { p: [6.4, 5.0, -0.5], l: [4.0, 3.2, 7.2], f: 62 }),
    S("S6 Gupta: final freeze push-in", a6 + 17.6, T.end + 1, { p: [-4.5, 7.0, 22.0], l: hd("gupta"), f: 62 }, { p: [-5.2, 6.4, 21.0], l: hd("gupta"), f: 54 }),
  ];

  const dump = () => ({
    timing: T,
    scenes: SCENES,
    cues: CUES.map((c) => ({ ...c, text: en ? c.en : c.hi })),
    cameras: shots,
    body: Object.fromEntries(WHO.map((k) => [k, bodyT[k].dump()])),
    face: Object.fromEntries(WHO.map((k) => [k, faceT[k].dump()])),
  });

  return { body: bodyT, face: faceT, layers, props, shots, speakers, dump };
}

export { D };
