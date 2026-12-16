#!/usr/bin/env python3
"""Re-sync the approved per-cue WAVs into one continuous 96-second track per language.

Run after build_retimed_timeline.py. The original cue WAVs remain untouched; this
creates voice/masters/dialogue_hi.wav and dialogue_en.wav for one-source preview
playback. Only the Python standard library is required.
"""
from __future__ import annotations

import array
import json
import sys
import warnings
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOICE = ROOT / "voice"
MASTER_DIR = VOICE / "masters"
TIMELINE_PATH = VOICE / "retimed-timeline.json"
FPS = 30
RATE = 24_000
WIDTH = 2


def read_pcm(path: Path) -> tuple[array.array, int]:
    with wave.open(str(path), "rb") as source:
        if source.getcomptype() != "NONE" or source.getsampwidth() != WIDTH or source.getnchannels() != 1:
            raise ValueError(f"Expected mono 16-bit PCM WAV: {path}")
        rate = source.getframerate()
        raw = source.readframes(source.getnframes())
    values = array.array("h")
    values.frombytes(raw)
    if sys.byteorder != "little":
        values.byteswap()
    return values, rate


def resample(values: array.array, input_rate: int) -> array.array:
    if input_rate == RATE:
        return values
    raw = values.tobytes()
    if sys.byteorder != "little":
        swapped = array.array("h", values)
        swapped.byteswap()
        raw = swapped.tobytes()

    # Prefer the standard library's rate converter when available (Python <=3.12).
    # Keep a small linear fallback for Python versions where audioop was removed.
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", DeprecationWarning)
            import audioop  # type: ignore[deprecated]

        converted, _ = audioop.ratecv(raw, WIDTH, 1, input_rate, RATE, None)
        output = array.array("h")
        output.frombytes(converted)
        if sys.byteorder != "little":
            output.byteswap()
        return output
    except ImportError:
        output_count = round(len(values) * RATE / input_rate)
        output = array.array("h")
        for index in range(output_count):
            position = min(index * input_rate / RATE, len(values) - 1)
            left = min(int(position), len(values) - 1)
            right = min(left + 1, len(values) - 1)
            fraction = position - left
            sample = round(values[left] * (1 - fraction) + values[right] * fraction)
            output.append(max(-32768, min(32767, sample)))
        return output


def main() -> None:
    timeline = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    total_frames = int(timeline["totalFrames"])
    if RATE % FPS:
        raise ValueError("Target sample rate must divide evenly by the frame rate")
    samples_per_frame = RATE // FPS
    total_samples = total_frames * samples_per_frame
    MASTER_DIR.mkdir(parents=True, exist_ok=True)

    for language, folder in (("hi", "hinglish"), ("en", "english")):
        track = timeline["byLanguage"][language]
        pcm = array.array("h", [0]) * total_samples
        previous_end = 0
        placed = []

        for cue in track["cues"]:
            if not cue.get("hasAudio") or not cue.get("filePath"):
                continue
            source_path = ROOT / cue["filePath"]
            if not source_path.is_file():
                raise FileNotFoundError(source_path)
            samples, source_rate = read_pcm(source_path)
            samples = resample(samples, source_rate)
            start = int(cue["audioStartFrame"]) * samples_per_frame
            end = start + len(samples)
            if start < previous_end:
                raise ValueError(f"Overlapping padded WAVs in {language}: {cue['id']}")
            if end > total_samples:
                raise ValueError(f"{cue['id']} extends past the {total_frames}-frame master")
            pcm[start:end] = samples
            previous_end = end
            placed.append({"id": cue["id"], "startFrame": cue["audioStartFrame"], "endSample": end})
            print(f"{language}: {cue['id']} at frame {cue['audioStartFrame']} ({source_rate} -> {RATE} Hz)")

        # Keep the approved post-warning dialogue/music drop exactly digital-silent,
        # including any sub-frame residue from the WAV handles at its boundaries.
        silence = track["silence"]
        silence_start = int(silence["startFrame"]) * samples_per_frame
        silence_end = int(silence["endFrame"]) * samples_per_frame
        pcm[silence_start:silence_end] = array.array("h", [0]) * (silence_end - silence_start)

        destination = MASTER_DIR / f"dialogue_{language}.wav"
        with wave.open(str(destination), "wb") as output:
            output.setnchannels(1)
            output.setsampwidth(WIDTH)
            output.setframerate(RATE)
            output.writeframes(pcm.tobytes() if sys.byteorder == "little" else _little_endian(pcm))
        print(f"Wrote {destination.relative_to(ROOT)}: {total_frames / FPS:.1f}s, {destination.stat().st_size:,} bytes, {len(placed)} cues")


def _little_endian(pcm: array.array) -> bytes:
    little = array.array("h", pcm)
    little.byteswap()
    return little.tobytes()


if __name__ == "__main__":
    main()
