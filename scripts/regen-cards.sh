#!/usr/bin/env bash
# Render the video's full-screen cards to 1920x1080 MP4s, one per card.
#
#   ./scripts/regen-cards.sh <out-dir> [as-of YYYY-MM-DD]
#   CARDS="charts end" ./scripts/regen-cards.sh <out-dir>   (only those cards)
#
# Needs Node 22+, Google Chrome (or $CHROME) and ffmpeg. The numbers come from
# scripts/video-cards-data.js (the repo's label copy and catalog, generic names).
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:?usage: regen-cards.sh <out-dir> [as-of]}"; asof="${2:-2026-12-18}"
mkdir -p "$out"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
node scripts/video-cards-data.js "$asof" > "$tmp/data.json"
for card in ${CARDS:-clock churn peak charts end}; do
  node -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1]));d.card=process.argv[2];process.stdout.write(JSON.stringify(d))' "$tmp/data.json" "$card" > "$tmp/$card.json"
  SCALE=1.5 node docs/tour/render.mjs docs/tour/cards.html "$tmp/$card.json" "$tmp/$card" 30
  ffmpeg -loglevel error -y -framerate 30 -i "$tmp/$card/f_%05d.png" -c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -movflags +faststart "$out/$card.mp4"
  rm -rf "$tmp/$card"
  echo "$out/$card.mp4  $(( $(stat -c%s "$out/$card.mp4") / 1024 )) KiB"
done
cp "$tmp/data.json" "$out/data.json"
