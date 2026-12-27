#!/usr/bin/env bash
# Installs everything the studio needs (safe to re-run).
set -euo pipefail
cd "$(dirname "$0")"
pip install -q kokoro-onnx sherpa-onnx soundfile numpy scipy pillow
npm install --silent
mkdir -p models
BASE=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -s models/kokoro-v1.0.onnx ] || curl -sL -o models/kokoro-v1.0.onnx $BASE/kokoro-v1.0.onnx
[ -s models/voices-v1.0.bin ]  || curl -sL -o models/voices-v1.0.bin  $BASE/voices-v1.0.bin
# natural narrator (Supertonic) + speech recognition used to check takes and time the captions
SH=https://github.com/k2-fsa/sherpa-onnx/releases/download
if [ ! -s models/supertonic/voice.bin ]; then mkdir -p models/supertonic; curl -sL $SH/tts-models/sherpa-onnx-supertonic-tts-int8-2026-03-06.tar.bz2 | tar xj -C models/supertonic --strip-components=1; fi
# conversational narrator (Pocket TTS, weights CC-BY-4.0 by Kyutai); it speaks in the synthetic voice of pipeline/narrator.wav
if [ ! -s models/pocket/vocab.json ]; then mkdir -p models/pocket; curl -sL $SH/tts-models/sherpa-onnx-pocket-tts-2026-01-26.tar.bz2 | tar xj -C models/pocket --strip-components=1; rm -rf models/pocket/test_wavs; fi
if [ ! -s models/aligner/tokens.txt ]; then
  mkdir -p models/aligner; curl -sL $SH/asr-models/sherpa-onnx-zipformer-small-en-2023-06-26.tar.bz2 | tar xj -C models/aligner --strip-components=1
  for x in encoder decoder joiner; do mv models/aligner/$x-epoch-99-avg-1.onnx models/aligner/$x.onnx; done; rm -rf models/aligner/test_wavs models/aligner/*int8*
fi
command -v ffmpeg >/dev/null || (apt-get update -qq && apt-get install -y -qq ffmpeg)
echo "studio ready"
