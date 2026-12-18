# Cue-timed, voice-only character stems

Each stem is 109.40s long (24000 Hz, mono, 16-bit PCM). Dialogue begins at the exact source-story cue start times from `sync-manifest.json`; clips are not retimed or time-compressed, internal pauses are preserved, and all non-dialogue spans remain silent. Up to 80 ms of trailing encoder padding is kept after speech. These stems contain dialogue only, with no music or sound effects.

The app's playable mix remains in the separate retimed `public/voiceover/{language}/mix.wav` files. Use these cue-timed tracks when you need the original story-time positions.

Some generated takes are longer than their manifest cue windows. These source-time stems keep the full spoken takes rather than compressing them; check the listed clip end times when layering characters. The in-app MP4s use the separate animation-synced retimed mixes.

| Language | Cue | Source start | Clip length | Clip end | Cue-window end |
|---|---:|---:|---:|---:|---:|
| hinglish | 1a | 2.60s | 6.04s | 8.64s | 8.00s |
| hinglish | 1b | 8.90s | 7.61s | 16.51s | 15.00s |
| hinglish | 2a | 18.20s | 11.06s | 29.26s | 28.60s |
| hinglish | 2b | 29.20s | 10.71s | 39.91s | 38.60s |
| hinglish | 3a | 46.60s | 7.68s | 54.28s | 52.80s |
| hinglish | 3b | 53.20s | 4.71s | 57.91s | 56.70s |
| hinglish | 4a | 58.00s | 9.93s | 67.93s | 65.40s |
| hinglish | 4b | 66.00s | 4.00s | 70.00s | 70.40s |
| hinglish | 5a | 79.00s | 1.84s | 80.84s | 80.60s |
| hinglish | 5b | 80.90s | 1.89s | 82.79s | 83.40s |
| hinglish | 6a | 84.50s | 1.53s | 86.03s | 86.20s |
| hinglish | 6b | 89.00s | 9.57s | 98.57s | 96.40s |
| hinglish | 6c | 97.80s | 3.18s | 100.98s | 100.70s |
| english | 1a | 2.60s | 5.21s | 7.81s | 8.00s |
| english | 1b | 8.90s | 6.45s | 15.35s | 15.00s |
| english | 2a | 18.20s | 8.77s | 26.97s | 28.60s |
| english | 2b | 29.20s | 10.07s | 39.27s | 38.60s |
| english | 3a | 46.60s | 6.73s | 53.33s | 52.80s |
| english | 3b | 53.20s | 3.55s | 56.75s | 56.70s |
| english | 4a | 58.00s | 8.58s | 66.58s | 65.40s |
| english | 4b | 66.00s | 4.16s | 70.16s | 70.40s |
| english | 5a | 79.00s | 1.91s | 80.91s | 80.60s |
| english | 5b | 80.90s | 2.31s | 83.21s | 83.40s |
| english | 6a | 84.50s | 1.63s | 86.13s | 86.20s |
| english | 6b | 89.00s | 8.64s | 97.64s | 96.40s |
| english | 6c | 97.80s | 2.73s | 100.53s | 100.70s |
