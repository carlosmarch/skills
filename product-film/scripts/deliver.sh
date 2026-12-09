#!/usr/bin/env bash
# silent web encode of a rendered film, plus a poster frame.
# usage: deliver.sh <film.mp4> <poster-second> <out-dir> [name=reel]
# writes <out-dir>/<name>.mp4 (h264, CRF 22, no audio, faststart) and <out-dir>/<name>-poster.webp
set -euo pipefail
IN=$1; AT=$2; OUT=$3; NAME=${4:-reel}
mkdir -p "$OUT"
ffmpeg -v error -y -i "$IN" -an -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -movflags +faststart -tag:v avc1 "$OUT/$NAME.mp4"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
ffmpeg -v error -y -ss "$AT" -i "$IN" -frames:v 1 "$TMP/p.png"
python3 -c "from PIL import Image;Image.open('$TMP/p.png').save('$OUT/$NAME-poster.webp',quality=82,method=6)"
ls -la "$OUT/$NAME.mp4" "$OUT/$NAME-poster.webp"
ffprobe -v error -show_entries stream=codec_type,width,height:format=duration -of compact "$OUT/$NAME.mp4"
