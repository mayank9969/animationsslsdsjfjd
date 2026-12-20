import { DIALOGUE, SHOTS, dialogueEnd, shotAt, type SfxCue } from "./story";
import type { Stage } from "../engine/stage";

export function download(name: string, data: BlobPart, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const tc = (t: number) => {
  const h = Math.floor(t / 3600),
    m = Math.floor((t % 3600) / 60),
    s = Math.floor(t % 60),
    ms = Math.round((t - Math.floor(t)) * 1000);
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(h)}:${p(m)}:${p(s)},${p(ms, 3)}`;
};

export function dialogueSrt(lang: "hinglish" | "english") {
  return DIALOGUE.map((c, i) => `${i + 1}\n${tc(c.t0)} --> ${tc(dialogueEnd(c, lang))}\n${c.speaker}${c.kind === "VO" ? " (VO)" : c.kind === "MOUTHED" ? " (mouthed)" : ""}: ${lang === "hinglish" ? c.hinglish : c.english}\n`).join("\n");
}

export function dialogueCsv(lang: "hinglish" | "english") {
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = ["cue,shot,start_s,end_s,speaker,type,text,notes"];
  for (const c of DIALOGUE) rows.push([c.id, c.shot, c.t0.toFixed(2), dialogueEnd(c, lang).toFixed(2), c.speaker, c.kind, q(lang === "hinglish" ? c.hinglish : c.english), q(c.note ?? "")].join(","));
  return rows.join("\n");
}

export function sfxCsv(cues: SfxCue[]) {
  const rows = ["start_s,duration_s,type,gain,note"];
  for (const c of [...cues].sort((a, b) => a.t - b.t)) rows.push(`${c.t.toFixed(3)},${c.dur.toFixed(2)},${c.type},${c.gain.toFixed(2)},"${c.note}"`);
  return rows.join("\n");
}

/** Bake camera animation and the principal character motion at 30 fps (editable curves for other tools). */
export function bakeAnimation(stage: Stage) {
  const fps = 30;
  const cameras: { t: number; shot: number; p: number[]; target: number[]; fov: number }[] = [];
  const actors: Record<string, { t: number; pos: number[]; yaw: number; head: number[]; handL: number[]; handR: number[] }[]> = {};
  for (let i = 0; i < 75 * fps; i++) {
    const t = i / fps;
    const { shot, active } = stage.update(t);
    const cam = shot.cam(t, stage.S);
    cameras.push({ t: +t.toFixed(4), shot: shot.n, p: cam.p.toArray().map((v) => +v.toFixed(4)), target: cam.l.toArray().map((v) => +v.toFixed(4)), fov: +cam.fov.toFixed(2) });
    for (const a of active.actors) {
      if (!["leo", "ben", "leoKid", "benKid"].includes(a.id)) continue;
      const arr = (actors[a.id] ??= []);
      arr.push({
        t: +t.toFixed(4),
        pos: a.pose.pos.toArray().map((v) => +v.toFixed(4)),
        yaw: +a.pose.yaw.toFixed(4),
        head: a.char.headPos().toArray().map((v) => +v.toFixed(4)),
        handL: a.char.handPos(0).toArray().map((v) => +v.toFixed(4)),
        handR: a.char.handPos(1).toArray().map((v) => +v.toFixed(4)),
      });
    }
  }
  for (const s of stage.scenes) s.group.visible = false;
  return { fps, units: "metres, Y up", shots: SHOTS.map((s) => ({ n: s.n, t0: s.t0, t1: s.t1, scene: s.scene, title: s.title })), cameras, actors };
}

export const shotInfo = (t: number) => shotAt(t);
