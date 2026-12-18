import { SHOTS } from "./cameras";
import { END, LINES, Lang, NAMES, SCENES, TREMBLE_STOP } from "./script";

export const CUES: [number, string][] = [
  [0.35, "SFX door thump (feet push door open)"], [0.9, "SFX bag rustle"], [0.9, "SFX footsteps"],
  [3.42, "SFX soda can clatter (Kabir jerks arm back)"], [4.0, "SFX key CLACK on console (own moment)"],
  [4.6, "MUSIC 130 BPM original synth beat in"], [21.3, "SFX two quick footsteps + flashlight click ON (21.5)"],
  [27.9, "MUSIC duck under Riya interruption"], [28.4, "SFX flashlight click OFF"],
  [37.3, "SFX jacket fabric"], [54.2, "SFX door latch"], [54.7, "SFX shoes scuff/bump into hallway"],
  [61.2, "SFX phone tap + speaker tap"], [62.0, "SFX digital ring"], [62.85, "SFX call connects"],
  [69.0, "VOICE filtered speaker (front desk)"], [TREMBLE_STOP, "MUSIC CUT exactly — Kabir stops trembling"],
  [76.4, "MUSIC low metallic drone in"], [84.0, "SFX hallway footsteps (guards)"],
  [101.95, "SFX bottle/glass"], [102.5, "SFX pour"], [108.05, "SFX ZZZZIP — last sound before black"],
  [END.black, "BLACK"], [END.card, "END CARD + sting"],
];

export function buildCSV(lang: Lang) {
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows: string[] = [];
  rows.push("TYPE,START_S,END_S,NAME/SPEAKER,TEXT/DETAIL");
  SCENES.forEach((s) => rows.push(["SCENE", s.start, s.end, q(`Scene ${s.n} ${s.name}`), q(`script guide ${s.guide}`)].join(",")));
  SHOTS.forEach((s) => rows.push(["SHOT", s.t0, s.t1, q(s.name), q(`cam ${s.p0.join("/")} -> ${s.p1.join("/")} look ${s.l0.join("/")} -> ${s.l1.join("/")} fov ${s.f0}->${s.f1}`)].join(",")));
  LINES.forEach((l) => rows.push(["LINE", l.start, l.end, NAMES[l.who], q(lang === "hi" ? l.hi : l.en)].join(",")));
  CUES.forEach(([t, n]) => rows.push(["CUE", t, "", "", q(n)].join(",")));
  return rows.join("\n");
}

export function buildLuau() {
  const v = (a: number[]) => `Vector3.new(${a.join(", ")})`;
  const shots = SHOTS.map((s) => `\t{name=${JSON.stringify(s.name)}, t0=${s.t0}, t1=${s.t1}, pos0=${v(s.p0)}, pos1=${v(s.p1)}, look0=${v(s.l0)}, look1=${v(s.l1)}, fov0=${s.f0}, fov1=${s.f1}},`).join("\n");
  const lines = LINES.map((l) => `\t{id=${JSON.stringify(l.id)}, who=${JSON.stringify(NAMES[l.who])}, start=${l.start}, stop=${l.end}, hi=${JSON.stringify(l.hi)}, en=${JSON.stringify(l.en)}},`).join("\n");
  const cues = CUES.map(([t, n]) => `\t{t=${t}, name=${JSON.stringify(n)}},`).join("\n");
  return `-- Flat 402 · Tower A — shared camera/dialogue/cue timeline for Roblox Studio.
-- Drop into ReplicatedStorage as a ModuleScript named "Flat402_Timeline", then require it from a LocalScript.
-- Coordinates are studs in the rebuilt scene's space (Y up, door wall at z=19.5, sofa near (1.8, 0, -4)).
-- This is NOT a .rbxl place: it only carries the exact shot list, FOV, dialogue and sound-cue timings.
local RunService = game:GetService("RunService")
local M = {}

M.Total = ${END.total}
M.Shots = {
${shots}
}
M.Lines = {
${lines}
}
M.Cues = {
${cues}
}

local function lerp(a, b, k) return a + (b - a) * k end
local function smooth(u) return u * u * (3 - 2 * u) end

-- lang: "hi" or "en". onCaption(speaker, text) / onCue(name) are optional callbacks.
function M.Play(lang, onCaption, onCue)
	local cam = workspace.CurrentCamera
	cam.CameraType = Enum.CameraType.Scriptable
	local t0 = os.clock()
	local firedCue, lastLine = {}, nil
	local conn
	conn = RunService.RenderStepped:Connect(function()
		local t = os.clock() - t0
		for _, s in ipairs(M.Shots) do
			if t >= s.t0 and t < s.t1 then
				local u = (t - s.t0) / (s.t1 - s.t0)
				local k = u * 0.6 + smooth(u) * 0.4
				cam.CFrame = CFrame.lookAt(s.pos0:Lerp(s.pos1, k), s.look0:Lerp(s.look1, k))
				cam.FieldOfView = lerp(s.fov0, s.fov1, k)
				break
			end
		end
		for i, c in ipairs(M.Cues) do
			if not firedCue[i] and t >= c.t then firedCue[i] = true; if onCue then onCue(c.name) end end
		end
		for _, l in ipairs(M.Lines) do
			if t >= l.start and t <= l.stop and lastLine ~= l.id then
				lastLine = l.id
				if onCaption then onCaption(l.who, l[lang]) end
			end
		end
		if t >= M.Total then conn:Disconnect() end
	end)
end

return M
`;
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
