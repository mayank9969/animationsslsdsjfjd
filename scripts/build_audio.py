#!/usr/bin/env python3
"""Measure replaceable WAV takes, schedule cues, and build 47-second dialogue mixes."""
from __future__ import annotations

import array
import json
import math
import os
import shutil
import subprocess
import sys
import wave
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIALOGUE_FILE = ROOT / "src/data/dialogue.json"
SOURCE_MANIFEST = ROOT / "src/data/audio-cue-manifest.json"
PUBLIC_AUDIO = ROOT / "public/audio"
FPS = 30
DURATION = 47.0
INTER_LINE_GAP = 0.08
FINAL_REACTION_HOLD = 1.2
SPEECH_RATE = 1.08
SILENCE_TRIM_EDGE_SECONDS = 0.015
MIX_GAIN = 0.9
LIMITER = 0.89
TARGET_ACTIVE_DBFS = -16.0


@dataclass(frozen=True)
class WavMetrics:
    source_duration: float
    trim_start: float
    trim_end: float
    trimmed_duration: float
    envelope: list[float]
    sample_rate: int
    peak: float
    rms: float
    active_rms: float


def wav_metrics(path: Path) -> WavMetrics:
    """Measure a replaceable take and trim only leading/trailing digital silence."""
    with wave.open(str(path), "rb") as wav:
        channels = wav.getnchannels()
        width = wav.getsampwidth()
        rate = wav.getframerate()
        count = wav.getnframes()
        if width != 2:
            raise ValueError(f"{path}: expected 16-bit PCM WAV, got {width * 8}-bit")
        if channels != 1:
            raise ValueError(f"{path}: expected mono replaceable take, got {channels} channels")
        raw = wav.readframes(count)

    samples = array.array("h")
    samples.frombytes(raw)
    if sys.byteorder != "little":
        samples.byteswap()
    if not samples:
        raise ValueError(f"{path}: empty WAV")

    peak_sample = max(abs(sample) for sample in samples)
    peak = peak_sample / 32768.0
    rms = math.sqrt(sum(sample * sample for sample in samples) / len(samples)) / 32768.0
    active_threshold = max(12, round(peak_sample * 0.08))
    active_indices = [index for index, sample in enumerate(samples) if abs(sample) >= active_threshold]
    if not active_indices:
        raise ValueError(f"{path}: no active speech found")

    edge_samples = round(rate * SILENCE_TRIM_EDGE_SECONDS)
    start_sample = max(0, active_indices[0] - edge_samples)
    end_sample = min(len(samples), active_indices[-1] + edge_samples + 1)
    trimmed = samples[start_sample:end_sample]
    active_samples = [sample for sample in trimmed if abs(sample) >= active_threshold]
    active_rms = (
        math.sqrt(sum(sample * sample for sample in active_samples) / len(active_samples)) / 32768.0
    )

    samples_per_bin = max(1, round(rate / FPS))
    raw_envelope: list[float] = []
    for offset in range(0, len(trimmed), samples_per_bin):
        block = trimmed[offset : offset + samples_per_bin]
        if not block:
            continue
        block_rms = math.sqrt(sum(sample * sample for sample in block) / len(block)) / 32768.0
        raw_envelope.append(block_rms)

    peak_bin = max(raw_envelope, default=0.0)
    floor = min(peak_bin * 0.12, 0.018)
    normalized = [
        max(0.0, min(1.0, (value - floor) / max(peak_bin - floor, 1e-8)))
        for value in raw_envelope
    ]
    # Smooth the source envelope, then resample it to follow the faster mix.
    smoothed = [
        round(sum(normalized[max(0, i - 1) : min(len(normalized), i + 2)]) /
              len(normalized[max(0, i - 1) : min(len(normalized), i + 2)]), 4)
        for i in range(len(normalized))
    ]
    output_bins = max(1, math.ceil(len(smoothed) / SPEECH_RATE))
    envelope = [smoothed[min(len(smoothed) - 1, math.floor(i * SPEECH_RATE))] for i in range(output_bins)]

    trim_start = start_sample / rate
    trim_end = end_sample / rate
    trimmed_duration = len(trimmed) / rate
    return WavMetrics(
        source_duration=count / rate,
        trim_start=trim_start,
        trim_end=trim_end,
        trimmed_duration=trimmed_duration,
        envelope=envelope,
        sample_rate=rate,
        peak=peak,
        rms=rms,
        active_rms=active_rms,
    )


def ffmpeg_path() -> str:
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg  # type: ignore[import-not-found]

        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError as exc:
        raise RuntimeError(
            "FFmpeg is required to build dialogue mixes. Install system FFmpeg or run "
            "python -m pip install -r scripts/requirements.txt in the selected Python environment."
        ) from exc


def make_mix(ffmpeg: str, language: str, cues: list[dict]) -> None:
    mix_path = PUBLIC_AUDIO / "mixes" / f"{language}.wav"
    mix_path.parent.mkdir(parents=True, exist_ok=True)
    command = [ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-filter_complex_threads", "1"]
    for cue in cues:
        command.extend(["-i", str(ROOT / "public" / cue["file"].lstrip("/"))])

    filters: list[str] = []
    labels: list[str] = []
    for index, cue in enumerate(cues):
        delay_ms = max(0, round(cue["startSeconds"] * 1000))
        label = f"voice{index}"
        gain = float(cue.get("mixGain", MIX_GAIN))
        trim_start = cue.get("trimStartSeconds")
        trim_end = cue.get("trimEndSeconds")
        trim = f"atrim=start={trim_start:.6f}:end={trim_end:.6f},asetpts=PTS-STARTPTS," if trim_start is not None and trim_end is not None else ""
        tempo = float(cue.get("speechRate", 1.0))
        tempo_filter = f"atempo={tempo:.4f}," if abs(tempo - 1.0) > 1e-9 else ""
        filters.append(
            f"[{index}:a]{trim}{tempo_filter}aresample=48000,aformat=channel_layouts=stereo,"
            f"volume={gain:.6f},adelay={delay_ms}|{delay_ms}[{label}]"
        )
        labels.append(f"[{label}]")

    filters.append(f"anullsrc=r=48000:cl=stereo,atrim=duration={DURATION}[silence]")
    filters.append(
        f"{''.join(labels)}[silence]amix=inputs={len(cues) + 1}:duration=longest:"
        f"normalize=0:dropout_transition=0,alimiter=limit={LIMITER},"
        f"atrim=duration={DURATION},asetpts=N/SR/TB[out]"
    )
    command.extend([
        "-filter_complex", ";".join(filters),
        "-map", "[out]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
        "-t", str(DURATION), str(mix_path),
    ])
    subprocess.run(command, cwd=ROOT, check=True)
    print(f"mix {language}: {mix_path.relative_to(ROOT)} ({mix_path.stat().st_size:,} bytes)")


def main() -> None:
    dialogue = json.loads(DIALOGUE_FILE.read_text(encoding="utf-8"))
    fps = int(dialogue.get("fps", FPS))
    duration = float(dialogue.get("durationSeconds", DURATION))
    if fps != FPS or duration != DURATION:
        raise ValueError(f"Expected {FPS} fps / {DURATION:g}s, got {fps} fps / {duration:g}s")

    manifest: dict = {
        "version": 3,
        "fps": fps,
        "durationSeconds": duration,
        "speechRate": SPEECH_RATE,
        "leadingTrailingSilenceTrimSeconds": SILENCE_TRIM_EDGE_SECONDS,
        "languages": {},
    }

    for language, language_data in dialogue["languages"].items():
        cues: list[dict] = []
        latest_end = 0.0
        speaker_ends: dict[str, float] = {}
        lines = language_data["lines"]
        for index, line in enumerate(lines):
            file_rel = f"/audio/dialogue/{language}/{line['speaker']}/{line['id']}.wav"
            file_path = ROOT / "public" / file_rel.lstrip("/")
            if not file_path.is_file():
                raise FileNotFoundError(f"Missing replaceable line take: {file_path}")
            measured = wav_metrics(file_path)
            source_duration = measured.source_duration
            duration_seconds = measured.trimmed_duration / SPEECH_RATE
            envelope = measured.envelope
            sample_rate = measured.sample_rate
            peak = measured.peak
            rms = measured.rms
            active_rms = measured.active_rms

            prior_latest_end = latest_end
            desired = float(line["targetSeconds"])
            # Target starts are intentional edit points. Only explicit
            # cross-speaker overlap flags may cross a previous cue's tail;
            # same-speaker takes always remain separated by the safety gap.
            allow_overlap = bool(line.get("allowOverlap", False))
            speaker_ready = speaker_ends.get(line["speaker"], 0.0) + INTER_LINE_GAP
            if desired < latest_end - 1e-9:
                candidate = desired if allow_overlap else latest_end + INTER_LINE_GAP
            else:
                candidate = max(desired, latest_end + INTER_LINE_GAP)
            candidate = max(candidate, speaker_ready)
            frame = math.ceil(candidate * fps - 1e-9)
            start = frame / fps

            if index == len(lines) - 1:
                latest = math.floor((duration - FINAL_REACTION_HOLD - duration_seconds) * fps + 1e-9)
                earliest = max(
                    math.ceil((speaker_ready - 1e-9) * fps),
                    math.ceil(((latest_end + INTER_LINE_GAP) - 1e-9) * fps),
                )
                if latest < earliest:
                    raise ValueError(
                        f"{language} {line['id']} cannot fit before the final "
                        f"{FINAL_REACTION_HOLD:.1f}s hold without overlapping another cue"
                    )
                frame = min(frame, latest)
                start = frame / fps

            end = start + duration_seconds
            if index < 6 and end > 16.0:
                raise ValueError(f"{language} {line['id']} would cross the 16.00s silence")
            if start + 1e-9 < speaker_ends.get(line["speaker"], 0.0):
                raise ValueError(f"{language} {line['id']} overlaps another line from {line['speaker']}")

            target_active_rms = 10 ** (TARGET_ACTIVE_DBFS / 20)
            speech_gain = target_active_rms / max(active_rms, 1e-9)
            peak_safe_gain = LIMITER / max(peak, 1e-9)
            mix_gain = min(speech_gain, peak_safe_gain) * MIX_GAIN
            cue = {
                **line,
                "file": file_rel,
                "startSeconds": round(start, 6),
                "startFrame": frame,
                "sourceDurationSeconds": round(source_duration, 6),
                "trimStartSeconds": round(measured.trim_start, 6),
                "trimEndSeconds": round(measured.trim_end, 6),
                "actualDurationSeconds": round(duration_seconds, 6),
                "speechRate": SPEECH_RATE,
                "endSeconds": round(end, 6),
                "endFrame": round(end * fps),
                "sampleRate": sample_rate,
                "peakDbfs": round(20 * math.log10(max(peak, 1e-9)), 2),
                "rmsDbfs": round(20 * math.log10(max(rms, 1e-9)), 2),
                "activeRmsDbfs": round(20 * math.log10(max(active_rms, 1e-9)), 2),
                "mixGain": round(mix_gain, 6),
                "mixGainDb": round(20 * math.log10(max(mix_gain, 1e-9)), 2),
                "envelope": envelope,
            }
            cues.append(cue)
            speaker_ends[line["speaker"]] = end
            latest_end = max(latest_end, end)

            window_start = float(line["windowStartSeconds"])
            window_end = float(line["windowEndSeconds"])
            if start < window_start - 1e-9:
                raise ValueError(f"{language} {line['id']} starts before its allowed window")
            overrun = max(0.0, end - window_end)
            cue["windowOverrunSeconds"] = round(overrun, 6)
            window_status = "window ok" if overrun <= 1e-9 else f"window +{overrun:.2f}s"
            overlap_label = " · overlap" if start < prior_latest_end - 1e-9 else ""
            print(
                f"{language:8} {line['id']} start={start:6.3f}s "
                f"duration={duration_seconds:5.3f}s end={end:6.3f}s "
                f"{window_status}{overlap_label} peak={cue['peakDbfs']:5.1f} dBFS "
                f"mixGain={cue['mixGainDb']:+.1f} dB"
            )

        if cues[-1]["endSeconds"] > duration - FINAL_REACTION_HOLD + 1e-6:
            raise ValueError(f"{language}: the final reaction hold is shorter than {FINAL_REACTION_HOLD}s")

        manifest["languages"][language] = {
            "mix": f"/audio/mixes/{language}.wav",
            "cues": cues,
        }

    ffmpeg = ffmpeg_path()
    for language, track in manifest["languages"].items():
        make_mix(ffmpeg, language, track["cues"])

    encoded = json.dumps(manifest, ensure_ascii=False, indent=2) + "\n"
    SOURCE_MANIFEST.write_text(encoded, encoding="utf-8")
    public_manifest = PUBLIC_AUDIO / "cue-manifest.json"
    public_manifest.parent.mkdir(parents=True, exist_ok=True)
    public_manifest.write_text(encoded, encoding="utf-8")
    print(f"manifest: {SOURCE_MANIFEST.relative_to(ROOT)}")
    print(f"public manifest: {public_manifest.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
