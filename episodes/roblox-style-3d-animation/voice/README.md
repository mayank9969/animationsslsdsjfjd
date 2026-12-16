# Dialogue WAVs and synchronized animation preview

## Audio package

- `hinglish/` and `english/` hold separate, editable mono PCM WAVs named `<cue-id>_<language>.wav`.
- 27 of 28 requested clips were generated: 14 Hinglish and 13 English. English `s2_bunty_en.wav` was blocked twice; its exact supplied text remains unchanged and no replacement wording was used.
- Every generated cue WAV retains its clean 150 ms digital-silence head and tail. `padding-manifest.json` records source and padded durations; `placements.csv` measures the complete padded WAVs against the original source cue windows.
- `masters/dialogue_hi.wav` and `masters/dialogue_en.wav` are 96-second, 24 kHz PCM dialogue mixes rebuilt from the approved retimed schedule; they contain dialogue only. Music and SFX are separate preview layers. English starts with those layers muted by default, while Hinglish keeps the previous mix. The preview plays each master as one continuous source; the separate cue WAVs remain the editable originals. The blocked English `s2_bunty` slot stays silent in the English master.

## English-localized character names

The English dialogue, subtitles, speaker labels, and end card use Ben (Bunty), Kyle (Kabir), Leo, and Emma (the off-screen date). Hinglish keeps Bunty, Kabir, Leo, and the off-screen date. Internal cue IDs and rig keys remain unchanged.

## Retimed preview sync

- The animation preview uses a shared 96-second, 30 fps output timeline with a separate, piecewise-retimed schedule for each language. The master builder places each original padded cue at its approved `audioStartFrame`, without time-stretching the dialogue.
- `retimed-timeline.json` is the generated schedule and source/output frame map; the preview's copy lives at `src/data/retimed-timeline.json`.
- `retimed-placements.csv` is the current per-language placement sheet. The Hinglish final padded clip ends at frame 2652 (88.400 s); the English schedule, with one provisional blocked slot, ends at frame 2840 (94.667 s).
- The 1.5-second dialogue/music drop after Leo's warning is exact digital silence in the dialogue master. The bottle-clatter SFX remains a separate event inside that gap; it is muted by default in English playback.
- The exact English `s2_bunty` text remains visible in the preview/captions, but it has no WAV. Its reserved 5.5-second padded slot is an estimate only, not a measured duration.

## Rebuilding timing and dialogue masters

From the repository root, run:

```bash
python3 episodes/roblox-style-3d-animation/tools/report_voice_timing.py
python3 episodes/roblox-style-3d-animation/tools/build_retimed_timeline.py
python3 episodes/roblox-style-3d-animation/tools/build_dialogue_masters.py
python3 episodes/roblox-style-3d-animation/tools/report_voice_timing.py
```

The report command measures cue WAVs and refreshes `placements.csv`; the retiming command writes both schedule JSON copies and `retimed-placements.csv`; the master builder resamples and positions each available padded cue according to the schedule. Run the report again afterward so its summary reflects the new schedule. Do not use `sourceDurationSeconds` alone to schedule a padded file; use its complete padded duration. Do not time-compress or rewrite dialogue to fit the old 60-second source cut.

The ready-to-use 27-clip bundle is `kabir-bhoot-jolokia-dialogue-27-clips.zip`. The preview source ZIP includes the separate generated WAVs and the two resynced language masters. Neither ZIP is a rendered final video.
