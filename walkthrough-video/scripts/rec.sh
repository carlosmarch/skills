#!/bin/bash
# Record a video project: ./rec.sh <project-dir> [x11|playwright]
#   x11 (default on Linux with Xvfb): headed Chromium on a virtual display, grabbed by ffmpeg.
#   playwright (any OS): Playwright's built-in recorder. Softer image, no Xvfb needed.
# Writes <project-dir>/raw.mp4 and beats.json. Then run mix.py.
set -e
DIR="$(cd "$1" && pwd)"; MODE="${2:-}"
if [ -z "$MODE" ]; then if command -v Xvfb >/dev/null && command -v ffmpeg >/dev/null; then MODE=x11; else MODE=playwright; fi; fi
cd "$DIR"; rm -f ready ffstarted ffstart_ms
if [ "$MODE" = playwright ]; then
  MODE=playwright node record.cjs 2>&1 | tee rec.log
  echo "recorded (playwright) -> $DIR/raw.mp4"; exit 0
fi
Xvfb :99 -screen 0 1920x1300x24 >/dev/null 2>&1 &
XV=$!; trap 'kill $XV 2>/dev/null || true' EXIT; sleep 1
export DISPLAY=:99
MODE=x11 node record.cjs > rec.log 2>&1 &
NP=$!
while [ ! -f ready ]; do
  if ! kill -0 $NP 2>/dev/null; then echo "record.cjs exited before it was ready:"; tail -20 rec.log; exit 1; fi
  sleep 0.2
done
# The page sits under the browser toolbar: capture the 1920×1080 viewport below it
date +%s%3N > ffstart_ms
ffmpeg -y -loglevel error -f x11grab -draw_mouse 0 -framerate 30 -video_size 1920x1080 -i :99+0,87 \
  -c:v libx264 -preset veryfast -crf 16 -pix_fmt yuv420p raw.mp4 &
FF=$!
sleep 0.5; touch ffstarted
wait $NP || { echo "record.cjs failed:"; tail -20 rec.log; kill -INT $FF; exit 1; }
sleep 1; kill -INT $FF; wait $FF || true
echo "recorded (x11) -> $DIR/raw.mp4"
