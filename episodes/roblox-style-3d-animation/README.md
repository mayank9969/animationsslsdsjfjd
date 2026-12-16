# Roblox-Style 3D Animation — Extracted Project

This episode was extracted from `roblox-style-3d-animation.zip` and placed in the active Arena branch.

The project is an editable React, Vite, and Three.js preview of a Roblox-style blocky scene; it is not a native Roblox Studio place file (`.rbxl`/`.rbxlx`). Its original 60-second source animation and bilingual 30 fps dialogue windows remain intact. The interactive preview maps that source into a shared 96-second output timeline, retimed separately for Hinglish and English so generated dialogue plays at natural speed.

## Synced dialogue

The preview plays each language from a single 96-second dialogue master, rebuilt from the approved frame schedule; the original per-cue WAVs remain available for editing. The English track uses Ben (Bunty), Kyle (Kabir), Leo, and Emma (the off-screen date); Hinglish keeps the original names. English playback starts with dialogue only: the separate music and SFX layers are off by default, while Hinglish keeps the previous mix. This avoids per-cue startup scheduling and keeps the dialogue track aligned from frame zero. The 1.5-second dialogue/music drop follows Leo's warning; the bottle-clatter remains a separate SFX event in the relocated gap (muted by default in English). There are 27 generated clips (14 Hinglish, 13 English). The exact English `s2_bunty` line remains unchanged but has no WAV because speech moderation blocked it twice; the preview marks its reserved duration as an estimate.

See [`voice/README.md`](voice/README.md) for the separate cue WAVs, language masters, retimed placement files, and regeneration steps. The full 27-clip package is [`voice/kabir-bhoot-jolokia-dialogue-27-clips.zip`](voice/kabir-bhoot-jolokia-dialogue-27-clips.zip).

## Finished MP4 renders

Use the separate **Download Hinglish MP4** and **Download English MP4** controls in the preview. Each render is a caption-free 96-second H.264/AAC MP4 at 1440×2560 and 30 fps. The matching language dialogue master is always included; the selected language's phonk/SFX toggles control those optional layers. The current preview end card is included. MP4 encoding runs locally in the browser and can take several minutes or longer depending on your device; it requires a current browser with WebCodecs support.

## Run locally

From this folder, install dependencies with `npm install`, then start the preview with `npm run dev`. Use `npm run build` to create the browser build. Audio playback is frame-synchronized at 1×; slow-motion preview is visual-only.

See [`script/dialogue-and-voice-prompt.md`](script/dialogue-and-voice-prompt.md) for the supplied dialogue, voice descriptions, and original voice-generation prompt.
