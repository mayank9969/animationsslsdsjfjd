# Dialogue timing report

Base animation: `src/data/timeline.ts (cue frame ranges are exact)` · 30 fps · 60 s.
The table below compares padded clips with the original source windows. Current preview placements are in `retimed-placements.csv`.
Clip durations include the 150 ms clean head and tail. No speed change or line edit is applied.
An overflow is the padded WAV envelope beyond its supplied cue-window length if placed at the window start; it is a timing flag, not a recommendation to rush.

| Cue | Animation frames | Editing window | Length | Hinglish WAV | Hinglish overflow | English WAV | English overflow |
|---|---:|---:|---:|---:|---:|---:|---:|
| `s1_bunty` | 8–108 | 00:00.27–00:03.60 | 3.330 s | 5.540 s | +2.210 s | 6.860 s | +3.530 s |
| `s1_kabir` | 114–236 | 00:03.80–00:07.87 | 4.070 s | 6.500 s | +2.430 s | 8.404 s | +4.334 s |
| `s2_bunty` | 252–372 | 00:08.40–00:12.40 | 4.000 s | 5.100 s | +1.100 s | not generated | blocked by speech moderation |
| `s2_kabir` | 388–528 | 00:12.93–00:17.60 | 4.670 s | 7.220 s | +2.550 s | 5.501 s | +0.831 s |
| `s3_leo` | 552–738 | 00:18.40–00:24.60 | 6.200 s | 7.380 s | +1.180 s | 9.124 s | +2.924 s |
| `s3_kabir` | 752–834 | 00:25.07–00:27.80 | 2.730 s | 4.460 s | +1.730 s | 5.583 s | +2.853 s |
| `s4_leo` | 852–900 | 00:28.40–00:30.00 | 1.600 s | 2.740 s | +1.140 s | 2.540 s | +0.940 s |
| `s4_kabir` | 945–1044 | 00:31.50–00:34.80 | 3.300 s | 6.380 s | +3.080 s | 6.186 s | +2.886 s |
| `s4_bunty` | 1050–1134 | 00:35.00–00:37.80 | 2.800 s | 4.740 s | +1.940 s | 6.460 s | +3.660 s |
| `s5_kabir` | 1268–1362 | 00:42.27–00:45.40 | 3.130 s | 6.220 s | +3.090 s | 5.838 s | +2.708 s |
| `s5_bunty` | 1390–1496 | 00:46.33–00:49.87 | 3.540 s | 7.260 s | +3.720 s | 6.460 s | +2.920 s |
| `s6_date` | 1508–1548 | 00:50.27–00:51.60 | 1.330 s | 2.700 s | +1.370 s | 2.297 s | +0.967 s |
| `s6_leo` | 1628–1698 | 00:54.27–00:56.60 | 2.330 s | 3.980 s | +1.650 s | 4.131 s | +1.801 s |
| `s6_bunty` | 1704–1796 | 00:56.80–00:59.87 | 3.070 s | 4.580 s | +1.510 s | 6.180 s | +3.110 s |

## Padded-envelope overlaps at the supplied start times

- **Hinglish:** `s1_bunty` → `s1_kabir`: padded clip ends at 00:05.81, 2.010 s past the next cue start (00:03.80).
- **Hinglish:** `s1_kabir` → `s2_bunty`: padded clip ends at 00:10.30, 1.900 s past the next cue start (00:08.40).
- **Hinglish:** `s2_bunty` → `s2_kabir`: padded clip ends at 00:13.50, 0.570 s past the next cue start (00:12.93).
- **Hinglish:** `s2_kabir` → `s3_leo`: padded clip ends at 00:20.15, 1.750 s past the next cue start (00:18.40).
- **Hinglish:** `s3_leo` → `s3_kabir`: padded clip ends at 00:25.78, 0.710 s past the next cue start (00:25.07).
- **Hinglish:** `s3_kabir` → `s4_leo`: padded clip ends at 00:29.53, 1.130 s past the next cue start (00:28.40).
- **Hinglish:** `s4_kabir` → `s4_bunty`: padded clip ends at 00:37.88, 2.880 s past the next cue start (00:35.00).
- **Hinglish:** `s5_kabir` → `s5_bunty`: padded clip ends at 00:48.49, 2.160 s past the next cue start (00:46.33).
- **Hinglish:** `s5_bunty` → `s6_date`: padded clip ends at 00:53.59, 3.320 s past the next cue start (00:50.27).
- **Hinglish:** `s6_leo` → `s6_bunty`: padded clip ends at 00:58.25, 1.450 s past the next cue start (00:56.80).
- **English:** `s1_bunty` → `s1_kabir`: padded clip ends at 00:07.13, 3.330 s past the next cue start (00:03.80).
- **English:** `s1_kabir` → `s2_bunty`: padded clip ends at 00:12.20, 3.804 s past the next cue start (00:08.40).
- **English:** `s2_kabir` → `s3_leo`: padded clip ends at 00:18.43, 0.031 s past the next cue start (00:18.40).
- **English:** `s3_leo` → `s3_kabir`: padded clip ends at 00:27.52, 2.454 s past the next cue start (00:25.07).
- **English:** `s3_kabir` → `s4_leo`: padded clip ends at 00:30.65, 2.253 s past the next cue start (00:28.40).
- **English:** `s4_kabir` → `s4_bunty`: padded clip ends at 00:37.69, 2.686 s past the next cue start (00:35.00).
- **English:** `s5_kabir` → `s5_bunty`: padded clip ends at 00:48.11, 1.778 s past the next cue start (00:46.33).
- **English:** `s5_bunty` → `s6_date`: padded clip ends at 00:52.79, 2.520 s past the next cue start (00:50.27).
- **English:** `s6_leo` → `s6_bunty`: padded clip ends at 00:58.40, 1.601 s past the next cue start (00:56.80).

## Synchronized 30 fps preview output

The animation is retimed to 96.0 s (2880 frames). Cue speech windows follow the natural takes; padded WAV playback starts/ends are separate frame fields.

| Track | Last speech end | Last padded WAV end | Missing/estimated cue |
|---|---:|---:|---|
| hi | 01:28.27 (f2648) | 01:28.40 (f2652) | none |
| en | 01:34.53 (f2836) | 01:34.67 (f2840) | `s2_bunty` |

| Track | Leo warning ends | Dialogue/music drop | Bottle clatter |
|---|---:|---:|---:|
| hi | f1263 | f1263–f1308 (45 frames) | f1289 |
| en | f1401 | f1401–f1446 (45 frames) | f1427 |

The 1.5 s gap follows `s4_leo`; dialogue and the music bed drop there, while the existing 40-frame bottle-clatter SFX stays in the gap and may ring into the following beat.

## Status

- The exact supplied dialogue and original 30 fps source cue frames remain unchanged. The preview uses the language-specific retime map and does not time-compress any take.
- Blocked exact-text clips: `s2_bunty_en`.
