# Voiceover sync timing report

The source story is 105.4s plus a 4.0s end card. Dialogue cues keep their original durations; dialogue-free spans run at 1.25×, shortening the complete timeline to 101.30s (story: 98.10s). Each spoken clip starts at its retimed cue boundary and leaves the remaining cue gap silent.

This report describes the animation-synced mixes used by the MP4 preview. For per-character delivery stems with original source-time starts and uncompressed clip pace, use `SOURCE-TIME-TRACKS.md` and `public/voiceover/cue-timed/`.

Clips longer than their assigned dialogue window are pitch-preservingly accelerated to fit in the synced mix. Speeds above 1.25× are flagged as not fitting naturally; review those lines before final publishing.

| Language | Cue | Character | Source window | Playback window | Source clip | Clip speed | Assessment |
|---|---:|---|---:|---:|---:|---:|---|
| hinglish | 1a | gupta | 2.60–8.00s | 2.08–7.48s | 6.24s | 1.16× | Tight — mildly accelerated |
| hinglish | 1b | leo | 8.90–15.00s | 8.20–14.30s | 7.80s | 1.28× | FLAG — cannot fit naturally at original pace |
| hinglish | 2a | bunty | 18.20–28.60s | 16.86–27.26s | 11.32s | 1.09× | Fits naturally |
| hinglish | 2b | gupta | 29.20–38.60s | 27.74–37.14s | 10.96s | 1.17× | Tight — mildly accelerated |
| hinglish | 3a | leo | 46.60–52.80s | 43.54–49.74s | 7.96s | 1.28× | FLAG — cannot fit naturally at original pace |
| hinglish | 3b | gupta | 53.20–56.70s | 50.06–53.56s | 4.96s | 1.42× | FLAG — cannot fit naturally at original pace |
| hinglish | 4a | gupta | 58.00–65.40s | 54.60–62.00s | 10.20s | 1.38× | FLAG — cannot fit naturally at original pace |
| hinglish | 4b | tenant | 66.00–70.40s | 62.48–66.88s | 4.40s | 1.00× | Fits naturally |
| hinglish | 5a | gupta | 79.00–80.60s | 73.76–75.36s | 2.08s | 1.30× | FLAG — cannot fit naturally at original pace |
| hinglish | 5b | tenant | 80.90–83.40s | 75.60–78.10s | 2.12s | 1.00× | Fits naturally |
| hinglish | 6a | bunty | 84.50–86.20s | 78.98–80.68s | 1.76s | 1.04× | Fits naturally |
| hinglish | 6b | leo | 89.00–96.40s | 82.92–90.32s | 9.72s | 1.31× | FLAG — cannot fit naturally at original pace |
| hinglish | 6c | tenant | 97.80–100.70s | 91.44–94.34s | 3.52s | 1.21× | Tight — mildly accelerated |
| english | 1a | gupta | 2.60–8.00s | 2.08–7.48s | 5.48s | 1.01× | Fits naturally |
| english | 1b | leo | 8.90–15.00s | 8.20–14.30s | 6.68s | 1.10× | Fits naturally |
| english | 2a | bunty | 18.20–28.60s | 16.86–27.26s | 9.20s | 1.00× | Fits naturally |
| english | 2b | gupta | 29.20–38.60s | 27.74–37.14s | 10.36s | 1.10× | Tight — mildly accelerated |
| english | 3a | leo | 46.60–52.80s | 43.54–49.74s | 6.88s | 1.11× | Tight — mildly accelerated |
| english | 3b | gupta | 53.20–56.70s | 50.06–53.56s | 3.72s | 1.06× | Fits naturally |
| english | 4a | gupta | 58.00–65.40s | 54.60–62.00s | 8.76s | 1.18× | Tight — mildly accelerated |
| english | 4b | tenant | 66.00–70.40s | 62.48–66.88s | 4.40s | 1.00× | Fits naturally |
| english | 5a | gupta | 79.00–80.60s | 73.76–75.36s | 1.91s | 1.19× | Tight — mildly accelerated |
| english | 5b | tenant | 80.90–83.40s | 75.60–78.10s | 2.48s | 1.00× | Fits naturally |
| english | 6a | bunty | 84.50–86.20s | 78.98–80.68s | 1.88s | 1.11× | Tight — mildly accelerated |
| english | 6b | leo | 89.00–96.40s | 82.92–90.32s | 8.92s | 1.21× | Tight — mildly accelerated |
| english | 6c | tenant | 97.80–100.70s | 91.44–94.34s | 3.00s | 1.03× | Fits naturally |
