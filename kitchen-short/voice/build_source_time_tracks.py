#!/usr/bin/env python3
"""Assemble voice-only character stems at their exact source-story cue starts.

Unlike build_tracks.py, this builder does not retime dialogue-free spans or fit
speech to a cue window. It places each cue at its exact manifest start, preserving
its pace and internal silences; only excess trailing encoder padding is trimmed.
"""
from __future__ import annotations

import array
import json
import sys
import tempfile
import wave
import zipfile
from pathlib import Path

VOICE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = VOICE_DIR.parent
MANIFEST = json.loads((VOICE_DIR / "sync-manifest.json").read_text(encoding="utf-8"))
SAMPLE_RATE = int(MANIFEST["sampleRateHz"])
TIMELINE_SECONDS = float(MANIFEST["timelineDurationSeconds"])
TOTAL_FRAMES = round(TIMELINE_SECONDS * SAMPLE_RATE)
CAST = list(MANIFEST["tracks"])
LANGUAGES = list(MANIFEST["languages"])
OUTPUT_ROOT = PROJECT_DIR / "public" / "voiceover" / "cue-timed"
ZIP_PATH = PROJECT_DIR / "voiceover-wavs.zip"
FILE_NAMES = {"leo": "leo", "bunty": "bunty", "gupta": "henderson", "tenant": "tenant"}


def read_pcm(path: Path) -> array.array:
    with wave.open(str(path), "rb") as wav:
        channels = wav.getnchannels()
        width = wav.getsampwidth()
        rate = wav.getframerate()
        raw = wav.readframes(wav.getnframes())
    if (channels, width, rate) != (1, 2, SAMPLE_RATE):
        raise ValueError(f"Expected mono 16-bit {SAMPLE_RATE} Hz WAV, got {channels}ch/{width * 8}bit/{rate}Hz: {path}")
    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder != "little":
        samples.byteswap()
    return samples


def trim_tail_padding(samples: array.array) -> array.array:
    """Discard only encoder-added trailing silence, retaining a short natural tail."""
    frame = max(1, SAMPLE_RATE // 100)  # 10 ms
    threshold_rms = 70
    last_active_end = 0
    for offset in range(0, len(samples), frame):
        block = samples[offset:offset + frame]
        if block and (sum(sample * sample for sample in block) / len(block)) ** 0.5 >= threshold_rms:
            last_active_end = min(offset + frame, len(samples))
    if not last_active_end:
        return samples
    keep_until = min(len(samples), last_active_end + round(0.08 * SAMPLE_RATE))
    return samples[:keep_until]


def write_pcm(path: Path, samples: array.array) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        wav.writeframes(samples.tobytes() if sys.byteorder == "little" else samples.byteswap().tobytes())


def build_language(language: str) -> tuple[list[str], list[tuple[str, str, float, float, float]]]:
    tracks = {actor: array.array("h", [0]) * TOTAL_FRAMES for actor in CAST}
    report_rows: list[tuple[str, str, float, float, float]] = []

    for cue in MANIFEST["cues"]:
        actor = cue["who"]
        source = VOICE_DIR / cue[language]
        if not source.is_file():
            raise FileNotFoundError(f"Missing {language} cue {cue['id']}: {source.relative_to(PROJECT_DIR)}")
        clip = trim_tail_padding(read_pcm(source))
        start = round(float(cue["start"]) * SAMPLE_RATE)
        end = start + len(clip)
        if start < 0 or end > TOTAL_FRAMES:
            raise ValueError(f"Cue {cue['id']} exceeds the {TIMELINE_SECONDS:.2f}s source timeline.")
        if any(tracks[actor][start:end]):
            raise ValueError(f"Overlapping cues on {actor}'s own track near cue {cue['id']}.")
        tracks[actor][start:end] = clip
        report_rows.append((language, cue["id"], float(cue["start"]), len(clip) / SAMPLE_RATE, float(cue["end"])))

    written: list[str] = []
    for actor in CAST:
        filename = f"{FILE_NAMES[actor]}.wav"
        destination = OUTPUT_ROOT / language / filename
        write_pcm(destination, tracks[actor])
        written.append(str(destination.relative_to(PROJECT_DIR)))
    return written, report_rows


def update_archive(files: list[Path], report: Path) -> None:
    temporary = ZIP_PATH.with_suffix(".tmp.zip")
    with zipfile.ZipFile(temporary, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as output:
        if ZIP_PATH.exists():
            with zipfile.ZipFile(ZIP_PATH, "r") as existing:
                for info in existing.infolist():
                    if not info.filename.startswith("cue-timed/"):
                        output.writestr(info, existing.read(info.filename))
        for file in files:
            output.write(file, f"cue-timed/{file.relative_to(OUTPUT_ROOT).as_posix()}")
        output.write(report, "cue-timed/TIMING-REPORT.md")
    temporary.replace(ZIP_PATH)


def main() -> None:
    all_files: list[Path] = []
    report_rows: list[tuple[str, str, float, float, float]] = []
    for language in LANGUAGES:
        written, rows = build_language(language)
        all_files.extend(PROJECT_DIR / relative for relative in written)
        report_rows.extend(rows)

    report = VOICE_DIR / "SOURCE-TIME-TRACKS.md"
    lines = [
        "# Cue-timed, voice-only character stems",
        "",
        f"Each stem is {TIMELINE_SECONDS:.2f}s long ({SAMPLE_RATE} Hz, mono, 16-bit PCM). Dialogue begins at the exact source-story cue start times from `sync-manifest.json`; clips are not retimed or time-compressed, internal pauses are preserved, and all non-dialogue spans remain silent. Up to 80 ms of trailing encoder padding is kept after speech. These stems contain dialogue only, with no music or sound effects.",
        "",
        "The app's playable mix remains in the separate retimed `public/voiceover/{language}/mix.wav` files. Use these cue-timed tracks when you need the original story-time positions.",
        "",
        "Some generated takes are longer than their manifest cue windows. These source-time stems keep the full spoken takes rather than compressing them; check the listed clip end times when layering characters. The in-app MP4s use the separate animation-synced retimed mixes.",
        "",
        "| Language | Cue | Source start | Clip length | Clip end | Cue-window end |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for language, cue_id, start, duration, cue_end in report_rows:
        lines.append(f"| {language} | {cue_id} | {start:.2f}s | {duration:.2f}s | {start + duration:.2f}s | {cue_end:.2f}s |")
    report.write_text("\n".join(lines) + "\n", encoding="utf-8")
    update_archive(all_files, report)
    print(f"Wrote {len(all_files)} cue-timed character stems under {OUTPUT_ROOT}")
    print(f"Wrote timing report {report.relative_to(PROJECT_DIR)} and added the tracks to {ZIP_PATH.name}")


if __name__ == "__main__":
    main()
