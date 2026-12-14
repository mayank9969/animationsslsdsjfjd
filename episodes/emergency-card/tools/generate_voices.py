#!/usr/bin/env python3
"""
Generate the real voice clips, cue manifests, lip-sync envelopes, subtitles and
script text files for "The Emergency Card".

  pip install edge-tts numpy imageio-ffmpeg
  python3 tools/generate_voices.py            # all languages
  python3 tools/generate_voices.py english    # one language

Outputs
  assets/voice/<language>/<speaker>/<id>_<speaker>.mp3   (replaceable clips)
  src/film/data/cues.<language>.json                     (cue manifest: ACTUAL durations + mouth envelopes)
  timing/<language>.cues.json | .srt | .vtt              (timing + subtitle tracks)
  script/<language>.txt, script/lines.master.json        (individual script files)

To replace a voice: drop a new mp3 with the same file name in assets/voice/... and re-run
`python3 tools/analyze_clips.py` (re-measures durations + envelopes without re-synthesis).

`start` is the moment (seconds) the clip begins on the shared visual timeline. Both
languages share starts so the visual timeline is identical; the mouth follows each
recording's own envelope. `window` is the target window from the brief.
"""
import asyncio, json, os, subprocess, sys, textwrap
import numpy as np
import imageio_ffmpeg
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = 24000
ENV_HZ = 60

VOICES = {
    "hinglish": {
        "leo":   dict(voice="hi-IN-MadhurNeural", rate="-6%", pitch="-18Hz"),
        "kabir": dict(voice="hi-IN-MadhurNeural", rate="+4%", pitch="+12Hz"),
        "riya":  dict(voice="hi-IN-SwaraNeural",  rate="-2%", pitch="+0Hz"),
    },
    "english": {
        "leo":   dict(voice="en-US-BrianNeural",   rate="-6%", pitch="-6Hz"),
        "kabir": dict(voice="en-US-AndrewNeural",  rate="+0%", pitch="+2Hz"),
        "riya":  dict(voice="en-US-AriaNeural",    rate="-2%", pitch="+0Hz"),
    },
}

# Internal speaker ids stay stable for animation/audio routing. Display names can
# differ by language without changing either character rig or voice-file path.
DISPLAY_NAMES = {
    "hinglish": {"kabir": "Kabir", "leo": "Leo", "riya": "Riya"},
    "english": {"kabir": "Ethan", "leo": "Luke", "riya": "Grace"},
}

# id, speaker, window, start, per-language (tts text, caption), style overrides
LINES = [
 dict(id="01", speaker="kabir", window=[0, 5], start=0.60, style=dict(volume="-35%", rate="-6%"),
  hinglish=("कार्ड तू लगा। रिया को बोला है, डिनर मेरी तरफ़ से है।", "Card tu laga. Riya ko bola hai dinner meri taraf se hai."),
  english=("Use your card. I told Grace dinner was on me.", "Use your card. I told Grace dinner was on me.")),
 dict(id="02", speaker="leo", window=[5, 9], start=5.30, style=dict(rate="+7%"),
  hinglish=("चौदह हज़ार आठ सौ? मेरा बस नींबू पानी था।", "Chaudah hazaar aath sau? Mera bas nimbu paani tha."),
  english=("A hundred and eighty-five? I only had lime water.", "A hundred and eighty-five? I only had lime water.")),
 dict(id="03", speaker="kabir", window=[9, 13], start=9.45, style=dict(volume="-15%"),
  hinglish=("धीरे बोल। तू दे दे, कल ट्रांसफ़र कर दूँगा।", "Dheere bol. Tu de de, kal transfer kar dunga."),
  english=("Keep it down. Pay now. I'll transfer it tomorrow.", "Keep it down. Pay now. I'll transfer it tomorrow.")),
 dict(id="04a", speaker="leo", window=[13, 20], start=13.40, style={},
  hinglish=("कल?", "Kal?"), english=("Tomorrow?", "Tomorrow?")),
 dict(id="04b", speaker="leo", window=[13, 20], start=15.30, style=dict(rate="-4%"),
  hinglish=("पिछले साल की मैगी के चालीस रुपये अभी तक प्रोसेसिंग में हैं।", "Pichle saal ki Maggi ke chaalis rupaye abhi tak ‘processing’ mein hain."),
  english=("You still owe me three bucks for last year's Maggi.", "You still owe me three bucks for last year's Maggi.")),
 dict(id="05", speaker="riya", window=[20, 24], start=20.45, style={},
  hinglish=("कबीर… डिनर तो तेरी तरफ़ से था?", "Kabir… dinner toh teri taraf se tha?"),
  english=("Ethan… you said you were taking me out.", "Ethan… you said you were taking me out.")),
 dict(id="06a", speaker="kabir", window=[24, 28], start=24.40, style={},
  hinglish=("था न!", "Tha na!"), english=("I am!", "I am!")),
 dict(id="06b", speaker="kabir", window=[24, 28], start=25.55, style=dict(rate="-12%", volume="-10%"),
  hinglish=("बस कार्ड… घर रह गया।", "Bas card… ghar reh gaya."),
  english=("I just… left my card at home.", "I just… left my card at home.")),
 dict(id="07", speaker="leo", window=[28, 32], start=29.20, style=dict(rate="-8%"),
  hinglish=("मेरे नींबू पानी के सौ।", "Mere nimbu paani ke sau."),
  english=("Five for my lime water.", "Five for my lime water.")),
 dict(id="08", speaker="leo", window=[32, 36], start=32.55, style={},
  hinglish=("बाक़ी तेरा। ट्रीट तूने दी थी।", "Baaki tera. Treat tune di thi."),
  english=("The rest is yours. You offered dinner.", "The rest is yours. You offered dinner.")),
 dict(id="09", speaker="riya", window=[36, 40], start=37.00, style={},
  hinglish=("यह कार्ड किसका है?", "Yeh card kiska hai?"),
  english=("Whose card is that, then?", "Whose card is that, then?")),
 dict(id="10", speaker="kabir", window=[40, 44], start=41.50, style=dict(rate="-14%", volume="-30%", pitch="-4Hz"),
  hinglish=("वो… इमरजेंसी के लिए है।", "Woh… emergency ke liye hai."),
  english=("That's… for emergencies.", "That's… for emergencies.")),
 dict(id="11", speaker="leo", window=[44, 48], start=44.35, style=dict(rate="-12%"),
  hinglish=("आ गई इमरजेंसी।", "Aa gayi emergency."), english=("You're having one.", "You're having one.")),
]
GAPS_NOTE = "04a/04b and 06a/06b are split so the Maggi pause and Kabir's hesitation are real silence."


def ff(args, data=None):
    return subprocess.run([FFMPEG, "-v", "error", *args], input=data, stdout=subprocess.PIPE, check=True).stdout


def decode(path):
    raw = ff(["-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"])
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def encode(pcm, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = (np.clip(pcm, -1, 1) * 32767).astype(np.int16).tobytes()
    ff(["-y", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "64k", path], data)


def trim(pcm):
    hop = 240
    n = len(pcm) // hop
    rms = np.sqrt((pcm[: n * hop].reshape(n, hop) ** 2).mean(1))
    idx = np.where(rms > max(rms.max() * 0.035, 0.001))[0]
    if not idx.size:
        idx = np.where(rms > max(rms.max() * 0.01, 0.00005))[0]
    if not idx.size:
        return pcm
    a = max(0, (idx[0] - 3) * hop)
    b = min(len(pcm), (idx[-1] + 12) * hop)
    return pcm[a:b]


def compress_pauses(pcm, max_pause=0.38):
    """TTS inserts ~1 s gaps at sentence ends; trim them to a natural beat (intentional long
    pauses in the film are separate clips: 04a/04b and 06a/06b)."""
    hop = 240
    n = len(pcm) // hop
    rms = np.sqrt((pcm[: n * hop].reshape(n, hop) ** 2).mean(1))
    sil = rms < rms.max() * 0.05
    keep = np.ones(n, dtype=bool)
    lim = int(max_pause * SR / hop)
    i = 0
    while i < n:
        if sil[i]:
            j = i
            while j < n and sil[j]:
                j += 1
            if j - i > lim:
                cut = j - i - lim
                a = i + lim // 2
                keep[a:a + cut] = False
            i = j
        else:
            i += 1
    out = pcm[: n * hop].reshape(n, hop)[keep].reshape(-1)
    return out


def envelope(pcm):
    """Mouth-driving envelope: openness (rms) + brightness (zero-crossing rate), 60 Hz, ints 0..100."""
    hop, win = SR // ENV_HZ, int(SR * 0.03)
    n = len(pcm) // hop + 1
    pad = np.pad(pcm, (win, win))
    rms = np.zeros(n); zc = np.zeros(n)
    for i in range(n):
        seg = pad[i * hop + win // 2: i * hop + win // 2 + win]
        if len(seg) < 4: continue
        rms[i] = np.sqrt((seg ** 2).mean())
        zc[i] = (np.abs(np.diff(np.sign(seg))) > 0).mean()
    ref = np.percentile(rms, 95) or 1.0
    o = np.clip(rms / ref, 0, 1) ** 0.8
    o = np.convolve(o, [0.25, 0.5, 0.25], mode="same")
    b = np.clip((zc - 0.04) / 0.25, 0, 1)
    b = np.convolve(b, np.ones(5) / 5, mode="same")
    return [int(round(v * 100)) for v in o], [int(round(v * 100)) for v in b]


def wrap(text):
    return textwrap.wrap(text, len(text) // 2 + 7)[:2] if len(text) > 34 else [text]


def ts(sec, comma=True):
    ms = int(round(sec * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{',' if comma else '.'}{ms:03d}"


async def synth(lang, line, path):
    v = dict(VOICES[lang][line["speaker"]]); v.update(line["style"])
    tmp = path + ".raw.mp3"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    await edge_tts.Communicate(line[lang][0], v["voice"], rate=v["rate"], pitch=v["pitch"], volume=v.get("volume", "+0%")).save(tmp)
    pcm = compress_pauses(trim(decode(tmp))); os.remove(tmp)
    encode(pcm, path)
    return v


def build(lang, synthesize=True):
    cues, srt, vtt, txt = [], [], ["WEBVTT\n"], []
    for i, ln in enumerate(LINES):
        rel = f"{lang}/{ln['speaker']}/{ln['id']}_{ln['speaker']}.mp3"
        path = os.path.join(ROOT, "assets", "voice", rel)
        voice = None
        if synthesize:
            voice = asyncio.run(synth(lang, ln, path))
        pcm = decode(path)
        dur = round(len(pcm) / SR, 3)
        o, b = envelope(pcm)
        start = ln["start"]
        end = round(start + dur, 3)
        ok = end <= ln["window"][1] - 0.1
        cap = wrap(ln[lang][1])
        cues.append(dict(id=ln["id"], speaker=ln["speaker"], file=rel, start=start, duration=dur, end=end,
                         window=ln["window"], fitsWindow=ok, tts=ln[lang][0], text=ln[lang][1], caption=cap,
                         voice=voice or "existing", envHz=ENV_HZ, open=o, bright=b))
        print(f"{lang:9s} {ln['id']:4s} {ln['speaker']:6s} start {start:6.2f} dur {dur:5.2f} end {end:6.2f} window {ln['window']} {'OK' if ok else 'OVER!'}")
        srt.append(f"{i+1}\n{ts(start)} --> {ts(end+0.15)}\n" + "\n".join(cap) + "\n")
        vtt.append(f"{ts(start, False)} --> {ts(end+0.15, False)}\n" + "\n".join(cap) + "\n")
        display_speaker = DISPLAY_NAMES[lang][ln["speaker"]]
        txt.append(f"[{ln['window'][0]//60:02d}:{ln['window'][0]%60:02d}] {display_speaker.upper()}: {ln[lang][1]}")
    os.makedirs(os.path.join(ROOT, "src/film/data"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "timing"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "script"), exist_ok=True)
    json.dump(cues, open(os.path.join(ROOT, f"src/film/data/cues.{lang}.json"), "w"), ensure_ascii=False)
    slim = [{k: v for k, v in c.items() if k not in ("open", "bright")} for c in cues]
    json.dump(slim, open(os.path.join(ROOT, f"timing/{lang}.cues.json"), "w"), ensure_ascii=False, indent=2)
    open(os.path.join(ROOT, f"timing/{lang}.srt"), "w").write("\n".join(srt))
    open(os.path.join(ROOT, f"timing/{lang}.vtt"), "w").write("\n".join(vtt))
    open(os.path.join(ROOT, f"script/{lang}.txt"), "w").write(f"THE EMERGENCY CARD — {lang.upper()}\n\n" + "\n".join(txt) + "\n")


if __name__ == "__main__":
    langs = sys.argv[1:] or ["hinglish", "english"]
    for l in langs:
        build(l, synthesize=True)
    os.makedirs(os.path.join(ROOT, "script"), exist_ok=True)
    json.dump(LINES, open(os.path.join(ROOT, "script/lines.master.json"), "w"), ensure_ascii=False, indent=2)
