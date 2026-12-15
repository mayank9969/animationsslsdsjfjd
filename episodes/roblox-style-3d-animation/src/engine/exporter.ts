import JSZip from "jszip";
import { CUES, END_CARD, END_CARD_START, FPS, LABEL_LINES, OUT_H, OUT_W, SFX, SHOTS, SILENCE, TOTAL_FRAMES, type Lang } from "../data/timeline";
import { labelTex, parchmentTex } from "./world";
import type { Director } from "./director";
import indexHtml from "../../index.html?raw";
import pkgJson from "../../package.json?raw";
import viteCfg from "../../vite.config.ts?raw";
import tsconfig from "../../tsconfig.json?raw";

const sources = import.meta.glob("/src/**/*.{ts,tsx,css}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
function srtTime(frame: number, vtt = false) {
  const ms = Math.round((frame / FPS) * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${pad(h)}:${pad(m)}:${pad(s)}${vtt ? "." : ","}${pad(r, 3)}`;
}
const NAMES: Record<string, string> = { bunty: "BUNTY", kabir: "KABIR", leo: "LEO", date: "DATE (O.S.)" };

export function toSRT(lang: Lang) {
  return CUES.slice().sort((a, b) => a.start - b.start).map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${NAMES[c.who]}: ${c.text[lang]}\n`).join("\n");
}
export function toVTT(lang: Lang) {
  return "WEBVTT\n\n" + CUES.slice().sort((a, b) => a.start - b.start).map((c) => `${c.id}\n${srtTime(c.start, true)} --> ${srtTime(c.end, true)}\n<v ${NAMES[c.who]}>${c.text[lang]}\n`).join("\n");
}
const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");

export function timingJson() {
  return JSON.stringify({
    title: "Kabir ka Bhoot Jolokia Karma / Kabir’s Ghost Pepper Karma",
    output: { width: OUT_W, height: OUT_H, fps: FPS, totalFrames: TOTAL_FRAMES, seconds: TOTAL_FRAMES / FPS },
    silence: { ...SILENCE, note: "music + bed fully dropped (1.5 s)" },
    endCard: { startFrame: END_CARD_START, text: END_CARD },
    warningLabel: LABEL_LINES,
    shots: SHOTS,
    cues: CUES,
    sfx: SFX,
  }, null, 2);
}

/* ------------------------- Roblox Studio scaffold ------------------- */
const v3 = (v: number[]) => `Vector3.new(${v.map((n) => +n.toFixed(3)).join(", ")})`;
const lstr = (s: string) => JSON.stringify(s);

export function luauShotList() {
  const shots = SHOTS.map((s) => `\t{ id = ${lstr(s.id)}, title = ${lstr(s.title)}, start = ${s.start}, ["end"] = ${s.end}, shake = ${s.shake}, keys = {\n` +
    s.keys.map((k) => `\t\t{ f = ${k.f}, pos = ${v3(k.pos)}, at = ${typeof k.at === "string" ? lstr(k.at[0].toUpperCase() + k.at.slice(1)) : v3(k.at)}, fov = ${k.fov}, ease = ${lstr(k.ease ?? "io")} },`).join("\n") + "\n\t} },").join("\n");
  const cues = CUES.map((c) => `\t{ id = ${lstr(c.id)}, who = ${lstr(c.who)}, start = ${c.start}, ["end"] = ${c.end}, offscreen = ${c.offscreen ? "true" : "false"}, text = { hi = ${lstr(c.text.hi)}, en = ${lstr(c.text.en)} } },`).join("\n");
  const sfx = SFX.map((c) => `\t{ id = ${lstr(c.id)}, frame = ${c.frame}, kind = ${lstr(c.kind)}, dur = ${c.dur ?? 10} },`).join("\n");
  return `-- Generated from the web preview's timing data. 1 stud = 1 unit in the preview.
-- Place as a ModuleScript named "ShotList" under the CameraDirector LocalScript.
local ShotList = {}
ShotList.FPS = ${FPS}
ShotList.TotalFrames = ${TOTAL_FRAMES}
ShotList.Silence = { start = ${SILENCE.start}, ["end"] = ${SILENCE.end} }
ShotList.EndCardStart = ${END_CARD_START}
ShotList.Shots = {
${shots}
}
ShotList.Cues = {
${cues}
}
ShotList.Sfx = {
${sfx}
}
return ShotList
`;
}

export const LUAU_DIRECTOR = `-- CameraDirector (LocalScript) — StarterPlayer > StarterPlayerScripts
-- Drives the Roblox camera from ShotList and shows replaceable subtitles.
-- Rigs named Kabir / Leo / Bunty / Date (R15, with Head) must exist in Workspace.
-- Set workspace attribute "Lang" to "hi" or "en"; set "Frame" (number) to scrub, or leave nil to play.
local RunService = game:GetService("RunService")
local ShotList = require(script:WaitForChild("ShotList"))
local cam = workspace.CurrentCamera
cam.CameraType = Enum.CameraType.Scriptable

local gui = Instance.new("ScreenGui")
gui.Name = "Subs"; gui.ResetOnSpawn = false; gui.Parent = game.Players.LocalPlayer:WaitForChild("PlayerGui")
local sub = Instance.new("TextLabel")
sub.AnchorPoint = Vector2.new(0.5, 1); sub.Position = UDim2.fromScale(0.5, 0.78); sub.Size = UDim2.fromScale(0.9, 0.12)
sub.BackgroundTransparency = 1; sub.TextColor3 = Color3.new(1, 1, 1); sub.TextStrokeTransparency = 0
sub.Font = Enum.Font.FredokaOne; sub.TextScaled = true; sub.Text = ""; sub.Parent = gui

local function ease(t, e)
	t = math.clamp(t, 0, 1)
	if e == "lin" then return t elseif e == "out" then return 1 - (1 - t) ^ 3
	elseif e == "in" then return t ^ 3 elseif e == "expo" then return 1 - 2 ^ (-10 * t) end
	return t * t * (3 - 2 * t)
end
local function resolve(at)
	if typeof(at) == "string" then
		local m = workspace:FindFirstChild(at)
		return m and m:FindFirstChild("Head") and m.Head.Position or Vector3.new()
	end
	return at
end
local function shotAt(f)
	for _, s in ipairs(ShotList.Shots) do if f >= s.start and f < s["end"] then return s end end
	return ShotList.Shots[#ShotList.Shots]
end

local t0 = os.clock()
local fired = {}
RunService:BindToRenderStep("CameraDirector", Enum.RenderPriority.Camera.Value + 1, function()
	local f = workspace:GetAttribute("Frame") or math.floor((os.clock() - t0) * ShotList.FPS)
	f = math.clamp(f, 0, ShotList.TotalFrames - 1)
	local shot = shotAt(f)
	local i = 1
	while i < #shot.keys and shot.keys[i + 1].f <= f do i += 1 end
	local a, b = shot.keys[i], shot.keys[math.min(i + 1, #shot.keys)]
	local t = (a == b) and 0 or (f - a.f) / math.max(1, b.f - a.f)
	local e = ease(t, a.ease)
	local pos = a.pos:Lerp(b.pos, e)
	local at = resolve(a.at):Lerp(resolve(b.at), e)
	cam.CFrame = CFrame.lookAt(pos, at)
	cam.FieldOfView = a.fov + (b.fov - a.fov) * e
	-- subtitles (swap in localized text freely)
	local lang = workspace:GetAttribute("Lang") or "hi"
	local line = ""
	for _, c in ipairs(ShotList.Cues) do
		if f >= c.start and f <= c["end"] then line = string.upper(c.who) .. ": " .. c.text[lang] end
	end
	sub.Text = line
	-- SFX hooks: put Sounds named doorbell/lock/door/... in Workspace.SFX
	for _, s in ipairs(ShotList.Sfx) do
		if f >= s.frame and f < s.frame + 2 and not fired[s.id] then
			fired[s.id] = true
			local snd = workspace:FindFirstChild("SFX") and workspace.SFX:FindFirstChild(s.kind)
			if snd then snd:Play() end
		elseif f < s.frame then fired[s.id] = nil end
	end
end)
`;

const README = (lang: Lang) => `# Kabir ka Bhoot Jolokia Karma — Roblox-style comedy short (source package)

Target: 9:16 vertical, ${OUT_W}×${OUT_H}, ${FPS} fps, ${TOTAL_FRAMES} frames (${TOTAL_FRAMES / FPS}s).
Package created with the "${lang === "hi" ? "Hinglish" : "English"}" track selected; both tracks are included.

## What is in here
- \`project/\` — the complete editable React + Three.js project (run \`npm install && npm run dev\`).
- \`timing/\` — timing.json (shots, cues, SFX, silence, end card), SRT/VTT for Hinglish + English, CSVs.
- \`assets/\` — warning label and parchment textures as PNGs.
- \`previews/\` — still of every shot's first frame (if included).
- \`roblox/\` — Roblox Studio scaffold (ShotList module + CameraDirector LocalScript) generated from the same timing.

## Replacing things
- Dialogue/subtitles: edit \`src/data/timeline.ts\` (CUES) or the Cue editor in the preview, then re-export.
- Lip-sync: \`mouthAt()\` in timeline.ts derives mouth shapes from text; swap for a viseme track from real audio.
- Voice-over: none is generated. Drop recorded audio against each cue's start/end frame (timing.json).
- Music: placeholder phonk bed + motivated SFX are synthesized in \`src/engine/audio.ts\`; the music is cut for the 1.5 s silence (frames ${SILENCE.start}–${SILENCE.end}).
- End card text is data (END_CARD) and rendered as HTML, never baked into the 3D scene.

## Rendering
Export is manual by design: step/scrub in the preview, use "Download frame PNG (1440×2560)" for any frame,
or capture frames externally. Nothing here renders or encodes the final video.

## Honest note on Roblox Studio
The preview is a Three.js re-creation of a Roblox look (R15 proportions, studs, plastic parts, decal faces).
It is NOT an exported .rbxl. The \`roblox/\` folder is a starting scaffold (camera path, subtitles, SFX hooks) —
rigs, apartment build and Animation Editor keyframes still need to be authored in Studio using the preview as the shot reference.
`;

function canvasBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}

export async function buildZip(opts: { lang: Lang; director?: Director | null; stills: boolean; onProgress?: (msg: string) => void }) {
  const zip = new JSZip();
  const say = (m: string) => opts.onProgress?.(m);
  zip.file("README.md", README(opts.lang));
  const t = zip.folder("timing")!;
  t.file("timing.json", timingJson());
  t.file("subtitles_hinglish.srt", toSRT("hi"));
  t.file("subtitles_hinglish.vtt", toVTT("hi"));
  t.file("subtitles_english.srt", toSRT("en"));
  t.file("subtitles_english.vtt", toVTT("en"));
  t.file("cues.csv", csv([["id", "speaker", "start_frame", "end_frame", "start_s", "end_s", "hinglish", "english"], ...CUES.map((c) => [c.id, c.who, c.start, c.end, (c.start / FPS).toFixed(3), (c.end / FPS).toFixed(3), c.text.hi, c.text.en])]));
  t.file("sfx_cues.csv", csv([["id", "frame", "seconds", "kind", "label", "dur_frames"], ...SFX.map((s) => [s.id, s.frame, (s.frame / FPS).toFixed(3), s.kind, s.label, s.dur ?? ""])]));
  t.file("shots.csv", csv([["id", "title", "start", "end", "dof", "shake"], ...SHOTS.map((s) => [s.id, s.title, s.start, s.end, s.dof, s.shake])]));
  const r = zip.folder("roblox")!;
  r.file("ShotList.lua", luauShotList());
  r.file("CameraDirector.client.lua", LUAU_DIRECTOR);

  say("Packing source…");
  const proj = zip.folder("project")!;
  for (const [path, text] of Object.entries(sources)) proj.file(path.replace(/^\//, ""), text);
  proj.file("index.html", indexHtml);
  proj.file("package.json", pkgJson);
  proj.file("vite.config.ts", viteCfg);
  proj.file("tsconfig.json", tsconfig);

  say("Texture assets…");
  const a = zip.folder("assets")!;
  const lt = labelTex(LABEL_LINES).image as HTMLCanvasElement;
  a.file("label_warning.png", await canvasBlob(lt));
  const pt = parchmentTex().image as HTMLCanvasElement;
  a.file("parchment_sauce.png", await canvasBlob(pt));

  if (opts.stills && opts.director) {
    const p = zip.folder("previews")!;
    let n = 0;
    for (const s of SHOTS) {
      say(`Still ${++n}/${SHOTS.length}…`);
      const blob = await opts.director.snapshot(s.start + 6, 540, 960, { lang: opts.lang, dof: true });
      p.file(`shot_${s.id}_f${s.start + 6}.png`, blob);
      await new Promise((r2) => setTimeout(r2, 0));
    }
  }
  say("Compressing…");
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
