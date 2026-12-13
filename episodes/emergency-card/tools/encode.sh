#!/usr/bin/env bash
# Encode exported frames + the mixed soundtrack into the final 1440x2560 / 30 fps MP4.
#   bash tools/encode.sh english      # needs frames/english/frame_00000.png ... and exports/audio/emergency-card-english.wav
#   bash tools/encode.sh hinglish
set -euo pipefail
L="${1:-english}"
ffmpeg -y -framerate 30 -i "frames/${L}/frame_%05d.png" -i "exports/audio/emergency-card-${L}.wav" \
  -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -t 48 -movflags +faststart \
  "exports/the-emergency-card-${L}-1440x2560.mp4"
echo "wrote exports/the-emergency-card-${L}-1440x2560.mp4"
