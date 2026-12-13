#!/usr/bin/env bash
# Regenerate the README animation: docs/img/tour.gif and docs/img/tour.mp4.
#
#   ./scripts/regen-tour.sh
#
# Needs Node 22+, Google Chrome (or $CHROME) and ffmpeg. It is generated, never hand-made:
# scripts/tour-data.js runs the app's own checker on the sample's Prolia call guide against
# live DailyMed, and docs/tour/tour.html animates that output. Open tour.html in a browser
# to watch it with the data saved in the file.
set -euo pipefail
cd "$(dirname "$0")/.."
for t in node ffmpeg; do command -v "$t" >/dev/null || { echo "missing $t" >&2; exit 1; }; done
command -v "${CHROME:-google-chrome}" >/dev/null || { echo "missing Chrome (set CHROME)" >&2; exit 1; }

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
node scripts/tour-data.js > "$tmp/data.json"
node docs/tour/render.mjs docs/tour/tour.html "$tmp/data.json" "$tmp/frames" 30
ffmpeg -loglevel error -y -framerate 30 -i "$tmp/frames/f_%05d.png" \
  -c:v libx264 -pix_fmt yuv420p -crf 20 -preset slow -movflags +faststart docs/img/tour.mp4
ffmpeg -loglevel error -y -framerate 30 -i "$tmp/frames/f_%05d.png" \
  -vf "fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" \
  docs/img/tour.gif
for f in docs/img/tour.gif docs/img/tour.mp4; do echo "$f  $(( $(stat -c%s "$f") / 1024 )) KiB"; done
