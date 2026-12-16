import JSZip from "jszip";
import {
  CUES, END_CARD, FPS, LABEL_LINES, OUT_H, OUT_W, SOURCE_TOTAL_FRAMES, TOTAL_FRAMES,
  getRetimedCues, getRetimedEndCardStart, getRetimedSfx, getRetimedShots, getRetimedSilence, SPEAKER_NAME, type Lang,
} from "../data/timeline";
import { voiceAssetEntries } from "../data/voiceAssets";
import { labelTex, parchmentTex } from "./world";
import type { Director } from "./director";
import indexHtml from "../../index.html?raw";
import pkgJson from "../../package.json?raw";
import viteCfg from "../../vite.config.ts?raw";
import tsconfig from "../../tsconfig.json?raw";

const sources = import.meta.glob("/src/**/*.{ts,tsx,css,json}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
function srtTime(frame: number, vtt = false) {
  const ms = Math.round((frame / FPS) * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${pad(h)}:${pad(m)}:${pad(s)}${vtt ? "." : ","}${pad(r, 3)}`;
}
export function toSRT(lang: Lang) {
  return getRetimedCues(lang).slice().sort((a, b) => a.start - b.start).map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${SPEAKER_NAME[lang][c.who]}: ${c.text[lang]}\n`).join("\n");
}
export function toVTT(lang: Lang) {
  return "WEBVTT\n\n" + getRetimedCues(lang).slice().sort((a, b) => a.start - b.start).map((c) => `${c.id}\n${srtTime(c.start, true)} --> ${srtTime(c.end, true)}\n<v ${SPEAKER_NAME[lang][c.who]}>${c.text[lang]}\n`).join("\n");
}
const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");

export function timingJson() {
  const byLanguage = Object.fromEntries(((["hi", "en"] as Lang[]).map((lang) => [lang, {
    silence: { ...getRetimedSilence(lang), note: "1.5 s dialogue/music drop after Leo; bottle clatter retained" },
    endCard: { startFrame: getRetimedEndCardStart(lang), text: END_CARD[lang] },
    shots: getRetimedShots(lang),
    cues: getRetimedCues(lang),
    sfx: getRetimedSfx(lang),
  }]))) as Record<Lang, unknown>;
  return JSON.stringify({
    title: "Kabir ka Bhoot Jolokia Karma / Kyle’s Ghost Pepper Karma",
    output: {
      width: OUT_W, height: OUT_H, fps: FPS,
      totalFrames: TOTAL_FRAMES, seconds: TOTAL_FRAMES / FPS,
      sourceTotalFrames: SOURCE_TOTAL_FRAMES, sourceSeconds: SOURCE_TOTAL_FRAMES / FPS,
    },
    note: "Per-language piecewise retime; WAV dialogue stays at original speed and is scheduled by padded clip duration.",
    warningLabel: LABEL_LINES,
    sourceCueFrames: CUES,
    byLanguage,
  }, null, 2);
}

/* ------------------------- Roblox Studio scaffold ------------------- */
const v3 = (v: number[]) => `Vector3.new(${v.map((n) => +n.toFixed(3)).join(", ")})`;
const lstr = (s: string) => JSON.stringify(s);

export function luauShotList(lang: Lang) {
  const shotsData = getRetimedShots(lang);
  const cuesData = getRetimedCues(lang);
  const sfxData = getRetimedSfx(lang);
  const silence = getRetimedSilence(lang);
  const shots = shotsData.map((s) => `\t{ id = ${lstr(s.id)}, title = ${lstr(s.title)}, start = ${s.start}, ["end"] = ${s.end}, shake = ${s.shake}, keys = {\n` +
    s.keys.map((k) => `\t\t{ f = ${k.f}, pos = ${v3(k.pos)}, at = ${typeof k.at === "string" ? lstr(k.at[0].toUpperCase() + k.at.slice(1)) : v3(k.at)}, fov = ${k.fov}, ease = ${lstr(k.ease ?? "io")} },`).join("\n") + "\n\t} },").join("\n");
  const cues = cuesData.map((c) => `\t{ id = ${lstr(c.id)}, who = ${lstr(c.who)}, start = ${c.start}, ["end"] = ${c.end}, offscreen = ${c.offscreen ? "true" : "false"}, text = { hi = ${lstr(c.text.hi)}, en = ${lstr(c.text.en)} } },`).join("\n");
  const sfx = sfxData.map((c) => `\t{ id = ${lstr(c.id)}, frame = ${c.frame}, kind = ${lstr(c.kind)}, dur = ${c.dur ?? 10} },`).join("\n");
  return `-- Generated for the ${lang === "hi" ? "Hinglish" : "English"} retimed track.
-- Place as a ModuleScript named "ShotList" under the CameraDirector LocalScript.
local ShotList = {}
ShotList.FPS = ${FPS}
ShotList.TotalFrames = ${TOTAL_FRAMES}
ShotList.Silence = { start = ${silence.start}, ["end"] = ${silence.end} }
ShotList.EndCardStart = ${getRetimedEndCardStart(lang)}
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
		if f >= c.start and f < c["end"] then line = string.upper(c.who) .. ": " .. c.text[lang] end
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

const README = (lang: Lang) => `# ${lang === "hi" ? "Kabir ka Bhoot Jolokia Karma" : "Kyle’s Ghost Pepper Karma"} — retimed Roblox-style comedy short

Target: 9:16 vertical, ${OUT_W}×${OUT_H}, ${FPS} fps, ${TOTAL_FRAMES} frames (${TOTAL_FRAMES / FPS}s).
The selected ${lang === "hi" ? "Hinglish" : "English"} track drives this package's preview and Roblox timing. The English track uses Ben, Kyle, Leo, and Emma; Hinglish keeps the original names. Both language schedules and separate voice folders are included.

## What is in here
- \`project/\` — editable React + Three.js project (run \`npm install && npm run dev\`).
- \`project/voice/hinglish\` and \`project/voice/english\` — separate padded PCM WAVs, one per generated cue.
- \`project/voice/masters\` — 96-second Hinglish and English dialogue mixes resynced to the approved output-frame schedule.
- \`timing/\` — 30 fps per-language retimed timing.json, SRT/VTT, cue/SFX/shot CSVs.
- \`assets/\` — warning label and parchment textures; \`previews/\` contains shot stills if requested.
- \`roblox/\` — Roblox Studio camera/subtitle scaffold for the selected language.

There are 27 generated cue WAVs plus two resynced 96-second language masters. English \`s2_bunty\` remains absent because the exact supplied line was blocked twice; its text is unchanged and its reserved slot is explicitly marked as an estimate.

## Sync notes
- Output timeline is 96 seconds at 30 fps. The original 60-second animation is piecewise retimed per language around each natural take; clips are not sped up. WAV handles remain 150 ms at both ends.
- The 1.5-second dialogue/music drop follows Leo's warning. The bottle-clatter remains scheduled as a separate SFX event within that gap.
- The dialogue master contains voices only. English defaults to dialogue-only playback (phonk bed and SFX off); Hinglish keeps the previous mix. The per-language toggles control those separate background layers, and the separate cue WAVs remain available for editing.
- End-card text is data (END_CARD), rendered as HTML rather than baked into the 3D scene.

## Rendering
Export is manual by design: step/scrub in the preview, use the frame PNG control, or capture frames externally. This package does not encode a finished video.

## Honest note on Roblox Studio
The preview is a Three.js re-creation of a Roblox look (R15 proportions, studs, plastic parts, decal faces), not an exported .rbxl. The \`roblox/\` folder is a starting scaffold; rigs, apartment build and Animation Editor keyframes still need to be authored in Studio using the preview as the shot reference.
`;

function canvasBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}

export async function buildZip(opts: { lang: Lang; director?: Director | null; stills: boolean; onProgress?: (msg: string) => void }) {
  const zip = new JSZip();
  const say = (message: string) => opts.onProgress?.(message);
  const selectedCues = getRetimedCues(opts.lang);
  const selectedShots = getRetimedShots(opts.lang);
  const selectedSfx = getRetimedSfx(opts.lang);
  zip.file("README.md", README(opts.lang));

  const timing = zip.folder("timing")!;
  timing.file("timing.json", timingJson());
  timing.file("subtitles_hinglish.srt", toSRT("hi"));
  timing.file("subtitles_hinglish.vtt", toVTT("hi"));
  timing.file("subtitles_english.srt", toSRT("en"));
  timing.file("subtitles_english.vtt", toVTT("en"));
  for (const lang of ["hi", "en"] as Lang[]) {
    const cueRows = getRetimedCues(lang).map((cue) => [
      cue.id, SPEAKER_NAME[lang][cue.who], cue.start, cue.end, (cue.start / FPS).toFixed(3), (cue.end / FPS).toFixed(3),
      cue.audioStartFrame, cue.audioEndFrame, cue.paddedDurationSeconds.toFixed(6),
      cue.filePath ?? "", cue.hasAudio ? cue.status : `${cue.status} (duration estimate)`, cue.text[lang],
    ]);
    timing.file(`cues_${lang}.csv`, csv([[
      "id", "speaker", "speech_start_frame", "speech_end_frame_exclusive", "speech_start_s", "speech_end_s",
      "wav_start_frame", "wav_end_frame_exclusive", "padded_wav_seconds", "wav_path", "status", "dialogue",
    ], ...cueRows]));
  }
  timing.file("cues.csv", csv([[
    "id", "speaker", "speech_start_frame", "speech_end_frame_exclusive", "speech_start_s", "speech_end_s",
    "wav_start_frame", "wav_end_frame_exclusive", "padded_wav_seconds", "wav_path", "status", "dialogue",
  ], ...selectedCues.map((cue) => [
    cue.id, SPEAKER_NAME[opts.lang][cue.who], cue.start, cue.end, (cue.start / FPS).toFixed(3), (cue.end / FPS).toFixed(3),
    cue.audioStartFrame, cue.audioEndFrame, cue.paddedDurationSeconds.toFixed(6),
    cue.filePath ?? "", cue.hasAudio ? cue.status : `${cue.status} (duration estimate)`, cue.text[opts.lang],
  ])]));
  timing.file("sfx_cues.csv", csv([[
    "id", "output_frame", "output_seconds", "source_frame", "kind", "label", "dur_frames",
  ], ...selectedSfx.map((event) => [
    event.id, event.frame, (event.frame / FPS).toFixed(3), event.sourceFrame ?? "", event.kind, event.label, event.dur ?? "",
  ])]));
  timing.file("shots.csv", csv([[
    "id", "title", "start_frame", "end_frame_exclusive", "dof", "shake",
  ], ...selectedShots.map((shot) => [shot.id, shot.title, shot.start, shot.end, shot.dof, shot.shake])]));

  const roblox = zip.folder("roblox")!;
  roblox.file("ShotList.lua", luauShotList(opts.lang));
  roblox.file("CameraDirector.client.lua", LUAU_DIRECTOR);

  say("Packing source…");
  const project = zip.folder("project")!;
  for (const [path, text] of Object.entries(sources)) project.file(path.replace(/^\//, ""), text);
  project.file("index.html", indexHtml);
  project.file("package.json", pkgJson);
  project.file("vite.config.ts", viteCfg);
  project.file("tsconfig.json", tsconfig);

  const voiceAssets = voiceAssetEntries();
  for (let i = 0; i < voiceAssets.length; i++) {
    const asset = voiceAssets[i];
    say(`Bundling voice WAV ${i + 1}/${voiceAssets.length}…`);
    const response = await fetch(asset.url);
    if (!response.ok) throw new Error(`Could not bundle ${asset.path}: HTTP ${response.status}`);
    project.file(asset.path, await response.arrayBuffer());
  }
  project.file("voice/retimed-timeline.json", JSON.stringify(JSON.parse(timingJson()).byLanguage, null, 2));

  say("Texture assets…");
  const assets = zip.folder("assets")!;
  const labelTexture = labelTex(LABEL_LINES).image as HTMLCanvasElement;
  assets.file("label_warning.png", await canvasBlob(labelTexture));
  const parchmentTexture = parchmentTex().image as HTMLCanvasElement;
  assets.file("parchment_sauce.png", await canvasBlob(parchmentTexture));

  if (opts.stills && opts.director) {
    const previews = zip.folder("previews")!;
    let n = 0;
    for (const shot of selectedShots) {
      const outputFrame = Math.min(TOTAL_FRAMES - 1, shot.start + 6);
      say(`Still ${++n}/${selectedShots.length}…`);
      const blob = await opts.director.snapshot(outputFrame, 540, 960, { lang: opts.lang, dof: true });
      previews.file(`shot_${shot.id}_f${outputFrame}.png`, blob);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  say("Compressing…");
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}
