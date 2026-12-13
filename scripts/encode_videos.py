#!/usr/bin/env python3
"""Encode the full-resolution frame sequences and verify each dialogue MP4."""
from __future__ import annotations

import argparse
import re
import subprocess
from pathlib import Path

from build_audio import ffmpeg_path

ROOT = Path(__file__).resolve().parents[1]
FRAMES = 1410
FPS = 30
WIDTH = 1440
HEIGHT = 2560
LANGUAGES = ("hinglish", "english")
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


def png_dimensions(path: Path) -> tuple[int, int]:
    with path.open("rb") as image:
        header = image.read(24)
    if len(header) < 24 or header[:8] != PNG_SIGNATURE or header[12:16] != b"IHDR":
        raise ValueError(f"Not a complete PNG frame: {path}")
    return int.from_bytes(header[16:20], "big"), int.from_bytes(header[20:24], "big")


def verify_video(ffmpeg: str, path: Path) -> None:
    command = [
        ffmpeg, "-hide_banner", "-nostats", "-loglevel", "error", "-progress", "pipe:1",
        "-i", str(path), "-map", "0:v:0", "-map", "0:a:0", "-f", "null", "-",
    ]
    result = subprocess.run(command, cwd=ROOT, check=True, capture_output=True, text=True)
    frame_values = re.findall(r"^frame=(\d+)$", result.stdout, flags=re.MULTILINE)
    time_values = re.findall(r"^out_time=(\d{2}:\d{2}:\d{2}\.\d+)$", result.stdout, flags=re.MULTILINE)
    if not frame_values or int(frame_values[-1]) != FRAMES:
        raise RuntimeError(f"{path.name}: expected {FRAMES} decoded frames; progress was {result.stdout[-500:]}")
    if not time_values:
        raise RuntimeError(f"{path.name}: FFmpeg returned no decoded duration; progress was {result.stdout[-500:]}")
    hours, minutes, seconds = time_values[-1].split(":")
    duration_seconds = int(hours) * 3600 + int(minutes) * 60 + float(seconds)
    if abs(duration_seconds - 47.0) > 0.04:
        raise RuntimeError(f"{path.name}: expected 47.00s, got {duration_seconds:.3f}s")
    print(f"verified {path.name}: {frame_values[-1]} decoded frames, {duration_seconds:.3f}s")


def encode(language: str, frame_root: Path, output_root: Path, overwrite: bool) -> Path:
    frame_dir = frame_root / language
    if not frame_dir.is_dir():
        raise FileNotFoundError(f"No rendered frame folder for {language}: {frame_dir}")
    sample_frames = (0, 89, 720, 1409)
    for frame in sample_frames:
        path = frame_dir / f"{frame:04d}.png"
        if not path.is_file():
            raise FileNotFoundError(f"Missing rendered frame: {path}")
        dimensions = png_dimensions(path)
        if dimensions != (WIDTH, HEIGHT):
            raise ValueError(f"{path}: expected {WIDTH}×{HEIGHT}, got {dimensions[0]}×{dimensions[1]}")

    mix = ROOT / "public/audio/mixes" / f"{language}.wav"
    if not mix.is_file():
        raise FileNotFoundError(f"Missing dialogue mix: {mix}")

    output_root.mkdir(parents=True, exist_ok=True)
    output = output_root / f"the-300-wifi-bill_{language}_1440x2560_30fps.mp4"
    ffmpeg = ffmpeg_path()
    command = [
        ffmpeg, "-y" if overwrite else "-n", "-hide_banner", "-loglevel", "warning",
        "-framerate", str(FPS), "-start_number", "0", "-i", str(frame_dir / "%04d.png"),
        "-i", str(mix),
        "-map", "0:v:0", "-map", "1:a:0", "-vf", "setsar=1",
        "-frames:v", str(FRAMES), "-r", str(FPS), "-t", "47",
        "-c:v", "libx264", "-preset", "medium", "-crf", "16",
        "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-movflags", "+faststart", str(output),
    ]
    subprocess.run(command, cwd=ROOT, check=True)
    verify_video(ffmpeg, output)
    print(f"encoded {output.relative_to(ROOT)} ({output.stat().st_size:,} bytes)")
    return output


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--frames", type=Path, default=Path("render-frames"),
                        help="Folder containing <language>/0000.png … 1409.png")
    parser.add_argument("--output", type=Path, default=Path("public/downloads"), help="MP4 output folder served by the local app")
    parser.add_argument("--language", choices=LANGUAGES, help="Encode only one language")
    parser.add_argument("--no-overwrite", action="store_true", help="Fail if an MP4 already exists")
    args = parser.parse_args()
    frame_root = args.frames if args.frames.is_absolute() else ROOT / args.frames
    output_root = args.output if args.output.is_absolute() else ROOT / args.output
    languages = (args.language,) if args.language else LANGUAGES
    for language in languages:
        encode(language, frame_root, output_root, overwrite=not args.no_overwrite)


if __name__ == "__main__":
    main()
