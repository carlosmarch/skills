#!/usr/bin/env bash
# Encode rendered frames to MP4 + GIF and check the loop.
#   bash encode.sh frames/ out/name [fps=60]
# Writes out/name.mp4 and out/name.gif, and prints whether the first and last frames match.
set -euo pipefail
frames=$1; out=$2; fps=${3:-60}
mkdir -p "$(dirname "$out")"

ffmpeg -loglevel error -y -framerate "$fps" -i "$frames/f%05d.png" \
  -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p -movflags +faststart "$out.mp4"

# 24 fps, 1000 px, 128 colours, bayer dither: keeps an 8 s dark or gradient clip around 2-3 MB.
ffmpeg -loglevel error -y -i "$out.mp4" -vf \
  "fps=24,scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" \
  "$out.gif"

frames_list=("$frames"/f*.png); first=${frames_list[0]}; last=${frames_list[-1]}
python3 - "$first" "$last" <<'EOF'
import sys
from PIL import Image, ImageChops
a, b = (Image.open(p).convert("RGB") for p in sys.argv[1:3])
box = ImageChops.difference(a, b).getbbox()
print("loop: seamless" if box is None else f"loop: first and last frames differ in {box}")
EOF
ls -lh "$out.mp4" "$out.gif" | awk '{print $5, $9}'
