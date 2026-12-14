#!/usr/bin/env python3
"""Fit generated dialogue takes inside the per-line out-points from the voice brief.

Uses pitch-preserving FFmpeg atempo only when a take is too long. Then run
`python tools/analyze_clips.py <language>` to refresh cue durations, lip-sync
mouth envelopes, and subtitle timings.
"""
import os
import subprocess
import sys

import numpy as np
import generate_voices as g

# Last allowed spoken/audio end for each take, in seconds, copied from the brief.
OUT = {
    "hinglish": {
        "01": 4.71, "02": 8.78, "03": 12.64, "04a": 13.77, "04b": 19.58,
        "05": 23.34, "06a": 25.13, "06b": 27.75, "07": 31.16,
        "08": 35.17, "09": 38.49, "10": 44.01, "11": 45.80,
    },
    "english": {
        "01": 3.30, "02": 8.70, "03": 12.44, "04a": 14.00, "04b": 18.88,
        "05": 23.15, "06a": 25.01, "06b": 27.72, "07": 31.28,
        "08": 35.70, "09": 38.96, "10": 43.17, "11": 45.81,
    },
}
MARGIN_SECONDS = 0.05
# Cue 11's expanded Hinglish punchline was approved through 45.8 s; keep a small
# 20 ms buffer there while allowing the requested measured delivery.
MARGIN_OVERRIDES = {"hinglish": {"11": 0.02}}
MAX_TEMPO = 2.5  # Higher rates risk harming diction; flagged takes are left for re-recording.


def tempo_chain(factor: float) -> str:
    filters = []
    while factor > 2.0:
        filters.append("atempo=2.0")
        factor /= 2.0
    while factor < 0.5:
        filters.append("atempo=0.5")
        factor /= 0.5
    filters.append(f"atempo={factor:.6f}")
    return ",".join(filters)


def fit(lang: str) -> None:
    for line in g.LINES:
        cue_id, speaker = line["id"], line["speaker"]
        rel = f"{lang}/{speaker}/{cue_id}_{speaker}.mp3"
        path = os.path.join(g.ROOT, "assets", "voice", rel)
        if not os.path.isfile(path):
            raise FileNotFoundError(path)
        # Keep a short clean head/tail while dropping any TTS service padding.
        # generate_voices.trim retains roughly 30 ms before speech and 120 ms after it.
        pcm = g.trim(g.decode(path))
        peak = float(np.max(np.abs(pcm))) if len(pcm) else 0.0
        if peak > 0.0001:
            pcm *= min(0.60 / peak, 50.0)  # consistent dialogue presence without clipping
        g.encode(pcm, path)
        duration = len(g.decode(path)) / g.SR
        margin = MARGIN_OVERRIDES.get(lang, {}).get(cue_id, MARGIN_SECONDS)
        limit = OUT[lang][cue_id] - line["start"] - margin
        if duration <= limit:
            print(f"{lang:9s} {cue_id:4s} {duration:5.2f}s fits (limit {limit:5.2f}s)")
            continue
        factor = duration / limit
        if factor > MAX_TEMPO:
            print(f"{lang:9s} {cue_id:4s} NEEDS RETAKE: {duration:.2f}s -> {limit:.2f}s ({factor:.2f}x); left unchanged")
            continue
        temp = path + ".fit.mp3"
        subprocess.run([
            g.FFMPEG, "-y", "-v", "error", "-i", path,
            "-af", tempo_chain(factor), "-ac", "1", "-ar", str(g.SR),
            "-c:a", "libmp3lame", "-b:a", "64k", temp,
        ], check=True)
        os.replace(temp, path)
        fitted = len(g.decode(path)) / g.SR
        print(f"{lang:9s} {cue_id:4s} {duration:5.2f}s -> {fitted:5.2f}s (limit {limit:5.2f}s, {factor:.2f}x)")


if __name__ == "__main__":
    for language in (sys.argv[1:] or list(OUT)):
        if language not in OUT:
            raise SystemExit(f"Unknown language: {language}")
        fit(language)
