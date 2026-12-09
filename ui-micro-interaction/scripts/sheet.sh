#!/usr/bin/env bash
# Contact sheet of the key moments, to look at before rendering every frame.
#   bash sheet.sh scene.html 0,1300,2700,3200,4300,6000 sheet.png
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
html=$1; times=$2; out=$3
tmp=$(mktemp -d)
python3 "$here/render.py" "$html" "$tmp" 60 "$times"
python3 - "$tmp" "$out" <<'EOF'
import sys, glob
from PIL import Image, ImageDraw
files = sorted(glob.glob(sys.argv[1] + "/t*.png"))
cols = 2 if len(files) > 1 else 1
w, h = 800, 450
rows = (len(files) + cols - 1) // cols
sheet = Image.new("RGB", (w * cols, h * rows), "black")
for i, f in enumerate(files):
    im = Image.open(f).convert("RGB").resize((w, h))
    ImageDraw.Draw(im).text((12, 10), f.split("/t")[-1][:-4].lstrip("0") + " ms", fill="white")
    sheet.paste(im, ((i % cols) * w, (i // cols) * h))
sheet.save(sys.argv[2])
EOF
echo "$out"
