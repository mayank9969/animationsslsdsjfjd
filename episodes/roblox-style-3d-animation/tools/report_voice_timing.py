#!/usr/bin/env python3
"""Regenerate the dialogue clip-vs-cue timing report from the animation cue sheet."""
from __future__ import annotations

import csv
import io
import json
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOICE = ROOT / "voice"


def clock(seconds: float) -> str:
    minutes = int(seconds // 60)
    secs = seconds - minutes * 60
    return f"{minutes:02d}:{secs:05.2f}"


def duration(path: Path) -> float:
    with wave.open(str(path), "rb") as wav:
        return wav.getnframes() / wav.getframerate()


def main() -> None:
    spec = json.loads((VOICE / "cues.json").read_text(encoding="utf-8"))
    statuses_path = VOICE / "generation-status.json"
    statuses = json.loads(statuses_path.read_text(encoding="utf-8")) if statuses_path.exists() else {}
    blocked = statuses.get("blocked", {})
    cues = spec["cues"]
    languages = (("hi", "hinglish", "Hinglish"), ("en", "english", "English"))

    lines = [
        "# Dialogue timing report",
        "",
        f"Base animation: `{spec.get('sourceTimeline', 'user-supplied cue sheet')}` · {spec['fps']} fps · {spec['durationSeconds']} s.",
        "The table below compares padded clips with the original source windows. Current preview placements are in `retimed-placements.csv`.",
        "Clip durations include the 150 ms clean head and tail. No speed change or line edit is applied.",
        "An overflow is the padded WAV envelope beyond its supplied cue-window length if placed at the window start; it is a timing flag, not a recommendation to rush.",
        "",
        "| Cue | Animation frames | Editing window | Length | Hinglish WAV | Hinglish overflow | English WAV | English overflow |",
        "|---|---:|---:|---:|---:|---:|---:|---:|",
    ]

    durations: dict[tuple[str, str], float] = {}
    placement_rows: list[dict[str, str | int | float]] = []
    for cue in cues:
        window = cue["end"] - cue["start"]
        cells: list[str] = []
        for lang, folder, label in languages:
            path = VOICE / folder / f"{cue['id']}_{lang}.wav"
            if path.exists():
                d = duration(path)
                durations[(cue["id"], lang)] = d
                overflow = max(0.0, d - window)
                status = "generated_over_window" if overflow > 0.005 else "generated_fits_window"
                cells.extend([f"{d:.3f} s", f"+{overflow:.3f} s" if overflow > 0.005 else "fits"])
                placement_rows.append({
                    "cue_id": cue["id"], "speaker": cue["speaker"], "language": lang,
                    "start_seconds": cue["start"], "end_seconds": cue["end"],
                    "start_frame": cue["startFrame"], "end_frame": cue["endFrame"],
                    "window_seconds": round(window, 6), "clip_path": path.relative_to(ROOT).as_posix(),
                    "clip_duration_seconds": round(d, 6), "overflow_seconds": round(overflow, 6),
                    "status": status,
                })
            else:
                key = f"{cue['id']}_{lang}"
                status = "blocked_by_speech_moderation" if key in blocked else "pending"
                cells.extend(["not generated", "blocked by speech moderation"] if key in blocked else ["pending", "—"])
                placement_rows.append({
                    "cue_id": cue["id"], "speaker": cue["speaker"], "language": lang,
                    "start_seconds": cue["start"], "end_seconds": cue["end"],
                    "start_frame": cue["startFrame"], "end_frame": cue["endFrame"],
                    "window_seconds": round(window, 6), "clip_path": "",
                    "clip_duration_seconds": "", "overflow_seconds": "", "status": status,
                })
        lines.append(
            f"| `{cue['id']}` | {cue['startFrame']}–{cue['endFrame']} | "
            f"{clock(cue['start'])}–{clock(cue['end'])} | {window:.3f} s | "
            + " | ".join(cells) + " |"
        )

    lines.extend(["", "## Padded-envelope overlaps at the supplied start times", ""])
    overlaps = []
    for lang, folder, label in languages:
        for i, cue in enumerate(cues[:-1]):
            d = durations.get((cue["id"], lang))
            if d is None:
                continue
            next_cue = cues[i + 1]
            end_at = cue["start"] + d
            spill = end_at - next_cue["start"]
            if spill > 0.005:
                overlaps.append(
                    f"- **{label}:** `{cue['id']}` → `{next_cue['id']}`: padded clip ends at "
                    f"{clock(end_at)}, {spill:.3f} s past the next cue start ({clock(next_cue['start'])})."
                )
    lines.extend(overlaps or ["No generated padded WAV currently crosses the next cue start."])

    lines.extend(["", "## Synchronized 30 fps preview output", ""])
    retimed_path = VOICE / "retimed-timeline.json"
    if retimed_path.exists():
        retimed = json.loads(retimed_path.read_text(encoding="utf-8"))
        lines.append(
            f"The animation is retimed to {retimed['durationSeconds']:.1f} s "
            f"({retimed['totalFrames']} frames). Cue speech windows follow the natural takes; padded WAV playback starts/ends are separate frame fields."
        )
        lines.append("")
        lines.append("| Track | Last speech end | Last padded WAV end | Missing/estimated cue |")
        lines.append("|---|---:|---:|---|")
        for lang, track in retimed["byLanguage"].items():
            last = track["cues"][-1]
            missing = ", ".join(f"`{cue_id}`" for cue_id in track["reservedMissingCues"]) or "none"
            lines.append(
                f"| {lang} | {clock(last['endFrame'] / retimed['fps'])} "
                f"(f{last['endFrame']}) | {clock(last['audioEndFrame'] / retimed['fps'])} "
                f"(f{last['audioEndFrame']}) | {missing} |"
            )
        lines.extend(["", "| Track | Leo warning ends | Dialogue/music drop | Bottle clatter |"])
        lines.append("|---|---:|---:|---:|")
        for lang, track in retimed["byLanguage"].items():
            silence = track["silence"]
            clatter = track["sfxOverrides"]["clatter_1"]
            lines.append(
                f"| {lang} | f{silence['startFrame']} | f{silence['startFrame']}–f{silence['endFrame']} "
                f"(45 frames) | f{clatter} |"
            )
        lines.extend([
            "",
            "The 1.5 s gap follows `s4_leo`; dialogue and the music bed drop there, while the existing 40-frame bottle-clatter SFX stays in the gap and may ring into the following beat.",
        ])
    else:
        lines.append("Run `python3 tools/build_retimed_timeline.py` to generate the language-specific preview placements.")

    lines.extend(["", "## Status", "", "- The exact supplied dialogue and original 30 fps source cue frames remain unchanged. The preview uses the language-specific retime map and does not time-compress any take."])
    if blocked:
        lines.append("- Blocked exact-text clips: " + ", ".join(f"`{k}`" for k in sorted(blocked)) + ".")
    pending = [
        f"{cue['id']}_{lang}" for cue in cues for lang, _folder, _label in languages
        if not (VOICE / _folder / f"{cue['id']}_{lang}.wav").exists() and f"{cue['id']}_{lang}" not in blocked
    ]
    if pending:
        lines.append(f"- Pending clips ({len(pending)}): " + ", ".join(f"`{p}`" for p in pending) + ".")
    (VOICE / "timing-report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    csv_buffer = io.StringIO()
    fields = [
        "cue_id", "speaker", "language", "start_seconds", "end_seconds",
        "start_frame", "end_frame", "window_seconds", "clip_path",
        "clip_duration_seconds", "overflow_seconds", "status",
    ]
    writer = csv.DictWriter(csv_buffer, fieldnames=fields)
    writer.writeheader()
    writer.writerows(placement_rows)
    (VOICE / "placements.csv").write_text(csv_buffer.getvalue(), encoding="utf-8")


if __name__ == "__main__":
    main()
