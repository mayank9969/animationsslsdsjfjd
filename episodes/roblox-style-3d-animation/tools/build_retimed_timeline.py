#!/usr/bin/env python3
"""Build the 30 fps per-language preview schedule from measured padded WAVs."""
from __future__ import annotations

import csv
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOICE = ROOT / "voice"
FPS = 30
SOURCE_TOTAL_FRAMES = 1800
OUTPUT_TOTAL_FRAMES = 2880  # 96 s shared master duration
INITIAL_SPEECH_FRAME = 8
PAD_HEAD_FRAMES = math.ceil(0.150 * FPS)  # at least 150 ms at the 30 fps edit grid
MIN_DIALOGUE_GAP_FRAMES = 10  # minimum pause between spoken lines
SOURCE_SILENCE = {"start": 900, "end": 945}
SOURCE_CLATTER_FRAME = 926

# The exact English line is preserved, but its take was blocked twice. Reserve a
# clearly marked provisional slot based on the earlier duration estimate; this
# is not an assertion about the missing WAV's final duration.
MISSING_CLIP_ESTIMATES = {
    "s2_bunty_en": {"speechSeconds": 5.2, "paddedSeconds": 5.5},
}


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def load_measured_placements() -> dict[tuple[str, str], dict[str, str]]:
    result = {}
    with (VOICE / "placements.csv").open(newline="", encoding="utf-8") as stream:
        for row in csv.DictReader(stream):
            result[(row["cue_id"], row["language"])] = row
    return result


def interpolate(points: list[dict[str, int]], x: float, x_key: str, y_key: str) -> float:
    if x <= points[0][x_key]:
        return float(points[0][y_key])
    for left, right in zip(points, points[1:]):
        if x <= right[x_key]:
            width = right[x_key] - left[x_key]
            ratio = (x - left[x_key]) / width
            return left[y_key] + ratio * (right[y_key] - left[y_key])
    return float(points[-1][y_key])


def main() -> None:
    cue_doc = read_json(VOICE / "cues.json")
    padded = read_json(VOICE / "padding-manifest.json")["padded"]
    status_doc = read_json(VOICE / "generation-status.json")
    blocked = status_doc.get("blocked", {})
    measured = load_measured_placements()
    cues = cue_doc["cues"]
    language_specs = (("hi", "hinglish"), ("en", "english"))
    built: dict[str, dict] = {}

    for lang, folder in language_specs:
        cursor_audio = INITIAL_SPEECH_FRAME - PAD_HEAD_FRAMES
        placed = []
        anchors = [
            {"outputFrame": 0, "sourceFrame": 0},
            {"outputFrame": INITIAL_SPEECH_FRAME, "sourceFrame": cues[0]["startFrame"]},
        ]

        for i, cue in enumerate(cues):
            cue_id = cue["id"]
            key = f"{cue_id}_{lang}"
            relative_path = f"voice/{folder}/{key}.wav"
            measurement = measured.get((cue_id, lang), {})
            manifest_entry = padded.get(relative_path)
            has_audio = bool(manifest_entry and measurement.get("clip_duration_seconds"))
            is_estimate = False

            if has_audio:
                speech_seconds = float(manifest_entry["sourceDurationSeconds"])
                padded_seconds = float(measurement["clip_duration_seconds"])
                manifest_seconds = float(manifest_entry["clipDurationSeconds"])
                if abs(padded_seconds - manifest_seconds) > 0.02:
                    raise RuntimeError(f"Measured WAV duration mismatch for {relative_path}")
            else:
                estimate = MISSING_CLIP_ESTIMATES.get(key)
                if estimate is None:
                    raise RuntimeError(f"No measured WAV or reserved duration for {key}")
                speech_seconds = estimate["speechSeconds"]
                padded_seconds = estimate["paddedSeconds"]
                is_estimate = True

            speech_frames = math.ceil(speech_seconds * FPS)
            padded_frames = math.ceil(padded_seconds * FPS)
            audio_start = cursor_audio
            audio_end = audio_start + padded_frames
            speech_start = audio_start + PAD_HEAD_FRAMES
            speech_end = speech_start + speech_frames  # exclusive end
            tail_frames = audio_end - speech_end
            if tail_frames < 0:
                raise RuntimeError(f"Padded WAV shorter than speech for {key}")
            source_start = cue["startFrame"]
            source_end_exclusive = cue["endFrame"] + 1
            cue_status = "generated" if has_audio else blocked.get(key, {}).get("status", "missing_audio")

            placed.append({
                "id": cue_id,
                "speaker": cue["speaker"],
                "startFrame": speech_start,
                "endFrame": speech_end,
                "audioStartFrame": audio_start,
                "audioEndFrame": audio_end,
                "sourceStartFrame": source_start,
                "sourceEndFrameExclusive": source_end_exclusive,
                "speechDurationSeconds": round(speech_seconds, 6),
                "paddedDurationSeconds": round(padded_seconds, 6),
                "speechDurationFrames": speech_frames,
                "paddedDurationFrames": padded_frames,
                "filePath": relative_path if has_audio else None,
                "hasAudio": has_audio,
                "durationIsEstimate": is_estimate,
                "status": cue_status,
            })
            anchors.extend([
                {"outputFrame": speech_start, "sourceFrame": source_start},
                {"outputFrame": speech_end, "sourceFrame": source_end_exclusive},
            ])

            if i < len(cues) - 1:
                source_gap = max(0, cues[i + 1]["startFrame"] - source_end_exclusive)
                if cue_id == "s4_leo":
                    # The spoken-line-to-spoken-line gap is exactly 1.5 s. The
                    # WAV tail and next WAV head are silent parts of that window.
                    requested_speech_gap = 45
                    inter_clip_gap = max(0, requested_speech_gap - tail_frames - PAD_HEAD_FRAMES)
                else:
                    # Retain source action/dialogue pauses after each complete WAV;
                    # short source gaps are given a 10-frame breathing beat.
                    requested_speech_gap = max(MIN_DIALOGUE_GAP_FRAMES, source_gap)
                    inter_clip_gap = requested_speech_gap
                placed[-1]["requestedSpeechGapFrames"] = requested_speech_gap
                placed[-1]["interClipGapFrames"] = inter_clip_gap
                placed[-1]["actualSpeechGapFrames"] = tail_frames + inter_clip_gap + PAD_HEAD_FRAMES
                cursor_audio = audio_end + inter_clip_gap

        last_cue = placed[-1]
        if last_cue["audioEndFrame"] > OUTPUT_TOTAL_FRAMES - FPS:
            raise RuntimeError(
                f"{lang} schedule leaves less than one second for the end hold: "
                f"{last_cue['audioEndFrame'] / FPS:.3f}s"
            )

        anchors.append({"outputFrame": OUTPUT_TOTAL_FRAMES - 1, "sourceFrame": SOURCE_TOTAL_FRAMES - 1})
        anchors = list({(point["outputFrame"], point["sourceFrame"]): point for point in anchors}.values())
        anchors.sort(key=lambda point: point["outputFrame"])
        for left, right in zip(anchors, anchors[1:]):
            if right["outputFrame"] <= left["outputFrame"] or right["sourceFrame"] < left["sourceFrame"]:
                raise RuntimeError(f"Non-monotonic {lang} time map: {left} -> {right}")

        leo_warning = next(c for c in placed if c["id"] == "s4_leo")
        silence = {"startFrame": leo_warning["endFrame"], "endFrame": leo_warning["endFrame"] + 45}
        # Preserve the source clatter's position within the moved 1.5 s gap.
        clatter_offset = SOURCE_CLATTER_FRAME - SOURCE_SILENCE["start"]
        sfx_overrides = {"clatter_1": silence["startFrame"] + clatter_offset}
        built[lang] = {
            "cues": placed,
            "anchors": anchors,
            "silence": silence,
            "sfxOverrides": sfx_overrides,
            "sourceSilenceFrames": [SOURCE_SILENCE["start"], SOURCE_SILENCE["end"]],
            "reservedMissingCues": [cue["id"] for cue in placed if not cue["hasAudio"]],
            "estimatedDurationCues": [cue["id"] for cue in placed if cue["durationIsEstimate"]],
        }

    document = {
        "fps": FPS,
        "sourceTotalFrames": SOURCE_TOTAL_FRAMES,
        "totalFrames": OUTPUT_TOTAL_FRAMES,
        "durationSeconds": OUTPUT_TOTAL_FRAMES / FPS,
        "note": (
            "30 fps piecewise retime. Generated WAVs retain their 150 ms head and tail; "
            "speech onset/end and full padded-clip playback are represented separately. "
            "No generated dialogue is time-compressed."
        ),
        "byLanguage": built,
    }
    output = VOICE / "retimed-timeline.json"
    payload = json.dumps(document, ensure_ascii=False, indent=2) + "\n"
    output.write_text(payload, encoding="utf-8")
    (ROOT / "src" / "data" / "retimed-timeline.json").write_text(payload, encoding="utf-8")

    rows = []
    for lang, _folder in language_specs:
        for cue in built[lang]["cues"]:
            rows.append({
                "cue_id": cue["id"],
                "speaker": cue["speaker"],
                "language": lang,
                "speech_start_frame": cue["startFrame"],
                "speech_end_frame_exclusive": cue["endFrame"],
                "speech_start_seconds": f"{cue['startFrame'] / FPS:.3f}",
                "speech_end_seconds": f"{cue['endFrame'] / FPS:.3f}",
                "audio_start_frame": cue["audioStartFrame"],
                "audio_end_frame_exclusive": cue["audioEndFrame"],
                "padded_wav_seconds": f"{cue['paddedDurationSeconds']:.6f}",
                "clip_path": cue["filePath"] or "",
                "status": "estimated_slot_blocked" if cue["durationIsEstimate"] else cue["status"],
            })
    csv_path = VOICE / "retimed-placements.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

    print(f"Wrote {output.relative_to(ROOT)} and src/data/retimed-timeline.json.")
    for lang, track in built.items():
        last = track["cues"][-1]
        print(
            f"{lang}: final speech ends {last['endFrame'] / FPS:.3f}s, "
            f"last padded clip ends {last['audioEndFrame'] / FPS:.3f}s; "
            f"missing/estimated {track['reservedMissingCues']}"
        )


if __name__ == "__main__":
    main()
