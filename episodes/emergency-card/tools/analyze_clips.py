#!/usr/bin/env python3
"""Re-measure durations / mouth envelopes / subtitles from the clips already on disk
(use after replacing a voice file). Does not call any TTS service."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import generate_voices as g

for lang in (sys.argv[1:] or ["hinglish", "english"]):
    g.build(lang, synthesize=False)
