#!/usr/bin/env python3
"""Add clean 150 ms digital-silence handles to generated dialogue WAVs.

Run from any directory with `python3 tools/pad_clips.py` after placing new
clips in voice/hinglish or voice/english. The manifest prevents double-padding.
"""
from __future__ import annotations

import json
import os
import tempfile
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VOICE = ROOT / "voice"
STATE_PATH = VOICE / "padding-manifest.json"
HEAD_MS = 150
TAIL_MS = 150


def main() -> None:
    VOICE.mkdir(parents=True, exist_ok=True)
    try:
        state = json.loads(STATE_PATH.read_text(encoding="utf-8"))
    except FileNotFoundError:
        state = {"headMs": HEAD_MS, "tailMs": TAIL_MS, "padded": {}}

    files = sorted(
        p for language in ("hinglish", "english")
        for p in (VOICE / language).glob("*.wav")
    )
    if not files:
        print("No dialogue WAVs found.")
        return

    for path in files:
        rel = path.relative_to(ROOT).as_posix()
        if rel in state["padded"]:
            continue
        with wave.open(str(path), "rb") as src:
            if src.getcomptype() != "NONE":
                raise ValueError(f"Expected uncompressed PCM WAV: {path}")
            channels = src.getnchannels()
            sample_width = src.getsampwidth()
            sample_rate = src.getframerate()
            original_frames = src.getnframes()
            frames = src.readframes(original_frames)

        bytes_per_frame = channels * sample_width
        head_frames = round(sample_rate * HEAD_MS / 1000)
        tail_frames = round(sample_rate * TAIL_MS / 1000)
        silence_head = b"\x00" * head_frames * bytes_per_frame
        silence_tail = b"\x00" * tail_frames * bytes_per_frame

        fd, tmp_name = tempfile.mkstemp(prefix=path.stem + ".", suffix=".tmp.wav", dir=path.parent)
        os.close(fd)
        try:
            with wave.open(tmp_name, "wb") as dst:
                dst.setnchannels(channels)
                dst.setsampwidth(sample_width)
                dst.setframerate(sample_rate)
                dst.setcomptype("NONE", "not compressed")
                dst.writeframes(silence_head + frames + silence_tail)
            os.replace(tmp_name, path)
        finally:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)

        state["padded"][rel] = {
            "headMs": HEAD_MS,
            "tailMs": TAIL_MS,
            "sampleRate": sample_rate,
            "sourceDurationSeconds": round(original_frames / sample_rate, 6),
            "clipDurationSeconds": round((original_frames + head_frames + tail_frames) / sample_rate, 6),
        }
        print(f"Padded {rel}: {HEAD_MS} ms head + {TAIL_MS} ms tail")

    tmp = STATE_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, STATE_PATH)


if __name__ == "__main__":
    main()
