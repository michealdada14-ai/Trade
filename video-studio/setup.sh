#!/usr/bin/env bash
# Installs everything the studio needs (safe to re-run).
set -euo pipefail
cd "$(dirname "$0")"
pip install -q kokoro-onnx onnx onnxruntime soundfile numpy scipy pillow
npm install --silent
mkdir -p models
BASE=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -s models/kokoro-v1.0.onnx ] || curl -sL -o models/kokoro-v1.0.onnx $BASE/kokoro-v1.0.onnx
[ -s models/voices-v1.0.bin ]  || curl -sL -o models/voices-v1.0.bin  $BASE/voices-v1.0.bin
command -v ffmpeg >/dev/null || (apt-get update -qq && apt-get install -y -qq ffmpeg)
echo "studio ready"
