#!/usr/bin/env python3
"""Procedural Foley, restaurant ambience and a quiet music bed (numpy only, deterministic seeds).
Outputs mp3 into assets/sfx and assets/music. Replace any file with your own recording of the same name.
  python3 tools/make_sfx.py
"""
import os, subprocess
import numpy as np
import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 32000
rng = np.random.default_rng(7)


def t_(d): return np.arange(int(d * SR)) / SR
def env(n, a=0.005, r=0.1):
    x = np.ones(n); na, nr = max(1, int(a * SR)), max(1, int(r * SR))
    x[:na] = np.linspace(0, 1, na); x[-nr:] = np.minimum(x[-nr:], np.linspace(1, 0, nr)); return x
def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for i in range(len(x)): s = (1 - a) * x[i] + a * s; y[i] = s
    return y
def hp(x, fc): return x - lp(x, fc)
def bp(x, lo, hi): return lp(hp(x, lo), hi)
def noise(d): return rng.standard_normal(int(d * SR))
def decay(d, tau): return np.exp(-t_(d) / tau)
def ping(f, d, tau, amp=1.0): return amp * np.sin(2 * np.pi * f * t_(d)) * decay(d, tau)
def S(*a):
    n = max(len(x) for x in a); o = np.zeros(n)
    for x in a: o[:len(x)] += x
    return o
def norm(x, peak=0.8): return x / (np.abs(x).max() + 1e-9) * peak


def save(path, x, sr=SR, br="64k"):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()
    subprocess.run([FF, "-v", "error", "-y", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", br, path], input=pcm, check=True)


def swish(d, lo, hi, shape=1.0):
    x = bp(noise(d), lo, hi); n = len(x); e = np.sin(np.linspace(0, np.pi, n)) ** shape
    return x * e


def tick(d=0.06, f=2500, tau=0.008): return hp(noise(d), 800) * decay(d, tau) + ping(f, d, tau * 1.5, 0.3)


SFX = {
 "folder_slide": lambda: norm(swish(0.7, 250, 2200, 0.8) + 0.3 * swish(0.7, 80, 400, 1.2), 0.5),
 "cloth": lambda: norm(swish(0.6, 120, 1400, 1.5), 0.35),
 "leather": lambda: norm(swish(0.55, 150, 1800, 2.2) * (0.7 + 0.5 * np.abs(np.sin(t_(0.55) * 40))), 0.4),
 "wallet_open": lambda: norm(np.concatenate([swish(0.25, 200, 2500, 1.5), tick(0.1, 1800, 0.01) * 0.8, np.zeros(int(0.05 * SR)), swish(0.18, 300, 1800, 1)]), 0.5),
 "card_slide": lambda: norm(swish(0.28, 1200, 6000, 0.7), 0.4),
 "card_place": lambda: norm(S(tick(0.09, 3200, 0.012), 0.6 * ping(1100, 0.06, 0.015)), 0.5),
 "note_slide": lambda: norm(swish(0.55, 2000, 9000, 1.0) * (0.6 + 0.4 * np.sin(t_(0.55) * 90) ** 2), 0.3),
 "note_place": lambda: norm(swish(0.16, 600, 4000, 0.6), 0.3),
 "glass_touch": lambda: norm(S(ping(2350, 0.5, 0.12), 0.6 * ping(3790, 0.4, 0.07), 0.3 * ping(5210, 0.3, 0.04)), 0.35),
 "glass_set": lambda: norm(S(ping(150, 0.14, 0.03) * 1.2, hp(noise(0.14), 600) * decay(0.14, 0.01), 0.5 * ping(2250, 0.6, 0.14)), 0.5),
 "ice_clink": lambda: norm(S(ping(3300, 0.25, 0.05), 0.7 * ping(4500, 0.2, 0.03), hp(noise(0.2), 2000) * decay(0.2, 0.01) * 0.3), 0.3),
 "finger_tap": lambda: norm(ping(210, 0.12, 0.025) + lp(noise(0.12), 900) * decay(0.12, 0.012) * 0.7, 0.6),
 "exhale": lambda: norm(bp(noise(1.0), 300, 2500) * np.sin(np.linspace(0, np.pi, SR)) ** 1.4, 0.3),
 "sip": lambda: norm(bp(noise(0.5), 400, 3000) * np.sin(np.linspace(0, np.pi, int(0.5 * SR))) ** 2 * (0.7 + 0.3 * np.sin(t_(0.5) * 60)), 0.22),
}


def ambience(d=49.0):
    n = int(d * SR); out = np.zeros(n)
    base = lp(noise(d), 700)
    out += base * 0.5
    for k in range(6):  # murmur: band-limited noise with syllable-rate modulation
        band = bp(noise(d), 180 + 60 * k, 600 + 150 * k)
        m = np.abs(lp(noise(d), 5)); m = m / (m.max() + 1e-9)
        out += band * (m ** 1.5) * 1.8
    out += lp(noise(d), 60) * 0.4
    for tc in rng.uniform(2, d - 2, 11):  # distant plates / cutlery
        i = int(tc * SR); ck = S(ping(rng.uniform(2800, 4200), 0.25, 0.05), 0.5 * ping(rng.uniform(4500, 6000), 0.2, 0.03)) * rng.uniform(0.03, 0.08)
        out[i:i + len(ck)] += ck[: n - i]
    fade = np.minimum(1, np.minimum(t_(d) / 1.0, (d - t_(d)) / 1.0))
    return norm(out * fade, 0.5)


def music(d=49.0):
    """Quiet felt-piano-ish bed: Fmaj7 - Em7 - Dm9 - Cmaj9, resolving and thinning before the end."""
    chords = [[174.6, 261.6, 329.6, 440.0], [164.8, 246.9, 293.7, 392.0], [146.8, 220.0, 261.6, 329.6, 349.2], [130.8, 196.0, 246.9, 329.6, 392.0]]
    out = np.zeros(int(d * SR)); step = 3.0
    for bar in range(int(d / step) + 1):
        ch = chords[bar % 4]
        for j, f in enumerate(ch):
            t0 = bar * step + j * 0.17
            if t0 >= d - 0.5: continue
            n = min(int(3.4 * SR), len(out) - int(t0 * SR)); tt = np.arange(n) / SR
            tone = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * 2 * f * tt) * np.exp(-tt * 3) + 0.12 * np.sin(2 * np.pi * 3 * f * tt) * np.exp(-tt * 6)) * np.exp(-tt / 1.3)
            tone *= np.minimum(1, tt / 0.01); i = int(t0 * SR); out[i:i + n] += tone * 0.25
        bass = np.sin(2 * np.pi * ch[0] / 2 * np.arange(int(2.8 * SR)) / SR) * np.exp(-np.arange(int(2.8 * SR)) / SR / 1.1)
        i = int(bar * step * SR); m = min(len(bass), len(out) - i)
        if m > 0: out[i:i + m] += bass[:m] * 0.3
    tt = t_(d)
    out *= np.minimum(1, tt / 1.5) * np.clip((d - 1.0 - tt) / 3.5 + 0.0, 0, 1) ** 1.0 * (1 - 0.0)
    return norm(out, 0.5)


if __name__ == "__main__":
    for name, fn in SFX.items():
        save(os.path.join(ROOT, "assets/sfx", name + ".mp3"), fn(), br="48k"); print("sfx", name)
    save(os.path.join(ROOT, "assets/music/ambience.mp3"), ambience(), br="40k"); print("ambience")
    save(os.path.join(ROOT, "assets/music/bed.mp3"), music(), br="40k"); print("music bed")
