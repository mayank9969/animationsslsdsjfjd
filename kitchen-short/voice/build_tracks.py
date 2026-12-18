#!/usr/bin/env python3
"""Build animation-synced language mixes from the manifest cue WAVs.

Requires Python 3 and FFmpeg. Dialogue cue durations are held at their animation
windows; gaps with no dialogue are sped up by the manifest's silenceSpeed factor.
Long clips are pitch-preservingly compressed to fit those windows for MP4 playback.
The final per-character deliverables are built separately by
build_source_time_tracks.py, which preserves source-time cue starts and clip pace.
"""
from __future__ import annotations

import array
import json
import os
import shutil
import subprocess
import tempfile
import wave
import zipfile
from pathlib import Path

VOICE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = VOICE_DIR.parent
MANIFEST = json.loads((VOICE_DIR / "sync-manifest.json").read_text(encoding="utf-8"))
SAMPLE_RATE = int(MANIFEST["sampleRateHz"])
SILENCE_SPEED = float(MANIFEST["silenceSpeed"])
SOURCE_STORY_END = float(MANIFEST["storyDurationSeconds"])
SOURCE_TOTAL = float(MANIFEST["timelineDurationSeconds"])
CAST = list(MANIFEST["tracks"])
LANGUAGES = list(MANIFEST["languages"])


def locate_ffmpeg() -> str:
    candidate = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
    if not candidate:
        raise SystemExit("FFmpeg is required to fit cue clips to animation windows. Set FFMPEG or add ffmpeg to PATH.")
    return candidate


def build_segments() -> tuple[list[dict[str, float]], float, float]:
    """Return source/playback spans, shortened story end, and full timeline end."""
    segments: list[dict[str, float]] = []
    source_cursor = 0.0
    timeline_cursor = 0.0

    def add_segment(source_end: float, speed: float) -> None:
        nonlocal source_cursor, timeline_cursor
        if source_end <= source_cursor:
            return
        source_duration = source_end - source_cursor
        timeline_duration = source_duration / speed
        segments.append({
            "sourceStart": source_cursor,
            "sourceEnd": source_end,
            "timelineStart": timeline_cursor,
            "timelineEnd": timeline_cursor + timeline_duration,
            "speed": speed,
        })
        source_cursor = source_end
        timeline_cursor += timeline_duration

    for cue in MANIFEST["cues"]:
        add_segment(float(cue["start"]), SILENCE_SPEED)
        add_segment(float(cue["end"]), 1.0)

    add_segment(SOURCE_STORY_END, SILENCE_SPEED)
    shortened_story_end = timeline_cursor
    add_segment(SOURCE_TOTAL, SILENCE_SPEED)
    return segments, shortened_story_end, timeline_cursor


SEGMENTS, SHORT_STORY_END, SHORT_TOTAL = build_segments()
TOTAL_FRAMES = round(SHORT_TOTAL * SAMPLE_RATE)


def source_to_timeline(source_time: float) -> float:
    source = max(0.0, min(SOURCE_TOTAL, source_time))
    for segment in SEGMENTS:
        if source <= segment["sourceEnd"] + 1e-9:
            return segment["timelineStart"] + (source - segment["sourceStart"]) / segment["speed"]
    return SHORT_TOTAL


def read_pcm(path: Path) -> array.array:
    with wave.open(str(path), "rb") as wav:
        channels = wav.getnchannels()
        sample_width = wav.getsampwidth()
        sample_rate = wav.getframerate()
        frames = wav.getnframes()
        raw = wav.readframes(frames)
    if channels != 1 or sample_width != 2 or sample_rate != SAMPLE_RATE:
        raise ValueError(f"Expected mono 16-bit {SAMPLE_RATE} Hz WAV, got {channels}ch/{sample_width * 8}bit/{sample_rate}Hz: {path}")
    samples = array.array("h")
    samples.frombytes(raw)
    if samples.itemsize != 2:
        raise RuntimeError("This Python build does not use 16-bit signed short arrays.")
    return samples


def write_pcm(path: Path, samples: array.array) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        wav.writeframes(samples.tobytes())


def fit_to_cue(source: Path, target_frames: int, ffmpeg: str, scratch: Path) -> tuple[array.array, float, float]:
    original = read_pcm(source)
    original_seconds = len(original) / SAMPLE_RATE
    target_seconds = target_frames / SAMPLE_RATE
    speed = max(1.0, original_seconds / target_seconds)
    if speed <= 1.0005:
        return original[:target_frames], original_seconds, 1.0

    fitted = scratch / f"{source.parent.name}-{source.stem}-fit.wav"
    subprocess.run(
        [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
         "-af", f"atempo={speed:.8f}", "-ar", str(SAMPLE_RATE), "-ac", "1",
         "-c:a", "pcm_s16le", str(fitted)],
        check=True,
    )
    samples = read_pcm(fitted)
    # atempo can differ by a few samples due to packet rounding; enforce the cue boundary.
    if len(samples) < target_frames:
        samples.extend(array.array("h", [0]) * (target_frames - len(samples)))
    else:
        del samples[target_frames:]
    return samples, original_seconds, speed


def main() -> None:
    ffmpeg = locate_ffmpeg()
    output_root = PROJECT_DIR / "public" / "voiceover"
    zip_path = PROJECT_DIR / "voiceover-wavs.zip"
    report_path = VOICE_DIR / "TIMING-REPORT.md"
    timing_rows: list[tuple[str, str, str, float, float, float, float, float, float, str]] = []

    with tempfile.TemporaryDirectory(prefix="voiceover-fit-") as temp_dir:
        scratch = Path(temp_dir)
        all_tracks: dict[tuple[str, str], array.array] = {}
        for language in LANGUAGES:
            for actor in CAST:
                all_tracks[(language, actor)] = array.array("h", [0]) * TOTAL_FRAMES

            for cue in MANIFEST["cues"]:
                source = VOICE_DIR / cue[language]
                if not source.exists():
                    raise SystemExit(f"Missing cue WAV: {source.relative_to(PROJECT_DIR)}")
                source_start = float(cue["start"])
                source_end = float(cue["end"])
                timeline_start = source_to_timeline(source_start)
                timeline_end = source_to_timeline(source_end)
                start_frame = round(timeline_start * SAMPLE_RATE)
                end_frame = round(timeline_end * SAMPLE_RATE)
                target_frames = end_frame - start_frame
                clip, original_seconds, speed = fit_to_cue(source, target_frames, ffmpeg, scratch)
                track = all_tracks[(language, cue["who"])]
                track[start_frame:start_frame + len(clip)] = clip
                window_seconds = target_frames / SAMPLE_RATE
                if speed <= 1.10:
                    status = "Fits naturally"
                elif speed <= 1.25:
                    status = "Tight — mildly accelerated"
                else:
                    status = "FLAG — cannot fit naturally at original pace"
                timing_rows.append((language, cue["id"], cue["who"], source_start, source_end,
                                    timeline_start, timeline_end, window_seconds, original_seconds, speed, status))

        for language in LANGUAGES:
            # Cue windows remain non-overlapping. Mix the four temporary tracks;
            # only the animation-synced mix is published from this builder.
            mixed = array.array("h", [0]) * TOTAL_FRAMES
            for actor in CAST:
                stem = all_tracks[(language, actor)]
                for index, sample in enumerate(stem):
                    value = mixed[index] + sample
                    mixed[index] = max(-32768, min(32767, value))
            write_pcm(output_root / language / "mix.wav", mixed)
            for actor in CAST:
                legacy_stem = output_root / language / f"{actor}.wav"
                if legacy_stem.exists():
                    legacy_stem.unlink()

    rows = [
        "# Voiceover sync timing report",
        "",
        f"The source story is {SOURCE_STORY_END:.1f}s plus a {SOURCE_TOTAL - SOURCE_STORY_END:.1f}s end card. Dialogue cues keep their original durations; dialogue-free spans run at {SILENCE_SPEED:.2f}×, shortening the complete timeline to {SHORT_TOTAL:.2f}s (story: {SHORT_STORY_END:.2f}s). Each spoken clip starts at its retimed cue boundary and leaves the remaining cue gap silent.",
        "",
        "This report describes the animation-synced mixes used by the MP4 preview. For per-character delivery stems with original source-time starts and uncompressed clip pace, use `SOURCE-TIME-TRACKS.md` and `public/voiceover/cue-timed/`.",
        "",
        "Clips longer than their assigned dialogue window are pitch-preservingly accelerated to fit in the synced mix. Speeds above 1.25× are flagged as not fitting naturally; review those lines before final publishing.",
        "",
        "| Language | Cue | Character | Source window | Playback window | Source clip | Clip speed | Assessment |",
        "|---|---:|---|---:|---:|---:|---:|---|",
    ]
    for (language, cue_id, actor, src_start, src_end, play_start, play_end,
         window, source_duration, speed, status) in timing_rows:
        rows.append(f"| {language} | {cue_id} | {actor} | {src_start:.2f}–{src_end:.2f}s | {play_start:.2f}–{play_end:.2f}s | {source_duration:.2f}s | {speed:.2f}× | {status} |")
    report_path.write_text("\n".join(rows) + "\n", encoding="utf-8")

    temporary_zip = zip_path.with_name(f"{zip_path.stem}.mix.tmp.zip")
    with zipfile.ZipFile(temporary_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        if zip_path.exists():
            with zipfile.ZipFile(zip_path, "r") as existing:
                for info in existing.infolist():
                    if info.filename.startswith("cue-timed/"):
                        archive.writestr(info, existing.read(info.filename))
        for language in LANGUAGES:
            source = output_root / language / "mix.wav"
            archive.write(source, f"{language}/mix.wav")
        archive.write(report_path, "TIMING-REPORT.md")
    temporary_zip.replace(zip_path)

    print(f"Timeline shortened: {SOURCE_TOTAL:.2f}s -> {SHORT_TOTAL:.2f}s")
    print(f"Wrote 2 animation-synced language mixes under {output_root}")
    print("Source-time per-character voice stems are generated separately by build_source_time_tracks.py")
    print(f"Wrote mix archive {zip_path}")
    print(f"Wrote timing report {report_path}")


if __name__ == "__main__":
    main()
