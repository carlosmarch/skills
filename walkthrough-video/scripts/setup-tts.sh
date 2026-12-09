#!/bin/bash
# One-time setup of the local voice (Kokoro, open source, runs offline after download).
# Installs into ${KOKORO_DIR:-$HOME/.cache/kokoro}. Model files come from the kokoro-onnx GitHub releases.
set -e
K="${KOKORO_DIR:-$HOME/.cache/kokoro}"; mkdir -p "$K"
[ -x "$K/venv/bin/python" ] || python3 -m venv "$K/venv"
"$K/venv/bin/pip" install -q kokoro-onnx soundfile
R=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -s "$K/kokoro.onnx" ] || curl -sSL -o "$K/kokoro.onnx" "$R/kokoro-v1.0.int8.onnx"
[ -s "$K/voices.bin" ] || curl -sSL -o "$K/voices.bin" "$R/voices-v1.0.bin"
echo "voice ready in $K"
