#!/usr/bin/env python3
"""Mix the final soundtrack for one or both languages exactly as the browser does.
  python3 tools/mix_audio.py            -> exports/audio/emergency-card-<lang>.wav (+ .mp3)
Voices come from src/film/data/cues.<lang>.json, Foley from src/film/data/sfx.json."""
import json, os, subprocess, sys
import numpy as np
import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FF = imageio_ffmpeg.get_ffmpeg_exe()
SR, DUR = 48000, 48.0


def load(rel):
    raw = subprocess.run([FF, "-v", "error", "-i", os.path.join(ROOT, rel), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def put(buf, x, t, gain=1.0, pan=0.0):
    i = int(round(t * SR)); x = x[: max(0, len(buf) - i)]
    l = gain * np.cos((pan + 1) * np.pi / 4) * 1.414; r = gain * np.sin((pan + 1) * np.pi / 4) * 1.414
    buf[i:i + len(x), 0] += x * l; buf[i:i + len(x), 1] += x * r


def mix(lang):
    sfx = json.load(open(os.path.join(ROOT, "src/film/data/sfx.json")))
    cues = json.load(open(os.path.join(ROOT, f"src/film/data/cues.{lang}.json")))
    m = sfx["mix"]; buf = np.zeros((int(DUR * SR), 2), dtype=np.float32)
    amb = load("assets/music/ambience.mp3"); put(buf, amb[: int(DUR * SR)], 0, m["ambience"])
    bed = load("assets/music/bed.mp3"); put(buf, bed[: int(DUR * SR)], 0, m["music"])
    cache = {}
    for e in sfx["events"]:
        cache.setdefault(e["id"], load(f"assets/sfx/{e['id']}.mp3")); put(buf, cache[e["id"]], e["t"], e["gain"] * m["sfx"], e["pan"])
    pans = {"leo": -0.35, "kabir": 0.05, "riya": 0.4}
    for c in cues:
        put(buf, load("assets/voice/" + c["file"]), c["start"], m["voice"], pans[c["speaker"]])
    peak = np.abs(buf).max(); buf *= min(1.0, 0.9 / (peak + 1e-9))
    out = os.path.join(ROOT, "exports/audio"); os.makedirs(out, exist_ok=True)
    wav = os.path.join(out, f"emergency-card-{lang}.wav")
    pcm = (np.clip(buf, -1, 1) * 32767).astype(np.int16)
    subprocess.run([FF, "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", wav], input=pcm.tobytes(), check=True)
    subprocess.run([FF, "-v", "error", "-y", "-i", wav, "-c:a", "libmp3lame", "-b:a", "128k", wav.replace(".wav", ".mp3")], check=True)
    print(lang, "peak", round(float(peak), 3), "->", wav)


if __name__ == "__main__":
    for l in (sys.argv[1:] or ["hinglish", "english"]):
        mix(l)
