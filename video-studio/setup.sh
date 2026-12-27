#!/usr/bin/env bash
# Installs everything the studio needs (safe to re-run).
set -euo pipefail
cd "$(dirname "$0")"
pip install -q kokoro-onnx sherpa-onnx soundfile numpy scipy pillow
npm install --silent
mkdir -p models
# only for stories made before 27 Dec (about 9 GB that voice 1 does not need): OLD=1 ./setup.sh
if [ "${OLD:-0}" = 1 ]; then
BASE=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -s models/kokoro-v1.0.onnx ] || curl -sL -o models/kokoro-v1.0.onnx $BASE/kokoro-v1.0.onnx
[ -s models/voices-v1.0.bin ]  || curl -sL -o models/voices-v1.0.bin  $BASE/voices-v1.0.bin
fi
# natural narrator (Supertonic) + speech recognition used to check takes and time the captions
SH=https://github.com/k2-fsa/sherpa-onnx/releases/download
if [ ! -s models/supertonic/voice.bin ]; then mkdir -p models/supertonic; curl -sL $SH/tts-models/sherpa-onnx-supertonic-tts-int8-2026-03-06.tar.bz2 | tar xj -C models/supertonic --strip-components=1; fi
if [ ! -s models/aligner/tokens.txt ]; then
  mkdir -p models/aligner; curl -sL $SH/asr-models/sherpa-onnx-zipformer-small-en-2023-06-26.tar.bz2 | tar xj -C models/aligner --strip-components=1
  for x in encoder decoder joiner; do mv models/aligner/$x-epoch-99-avg-1.onnx models/aligner/$x.onnx; done; rm -rf models/aligner/test_wavs models/aligner/*int8*
fi
# the narrator's voice engine (Chatterbox Turbo, MIT licence, about 9 GB with its own Python). Needs huggingface.co allowed. Never stops the rest of the setup.
if [ "${OLD:-0}" = 1 ] && [ ! -s models/chatterbox/ready ]; then (
  python3 -m venv models/cbenv && models/cbenv/bin/pip install -q chatterbox-tts==0.1.7 "setuptools<81" &&
  models/cbenv/bin/python -c "from huggingface_hub import snapshot_download as d; d('ResembleAI/chatterbox-turbo', revision='749d1c1a46eb10492095d68fbcf55691ccf137cd', local_dir='models/chatterbox', token=False, allow_patterns=['t3_turbo_v1.safetensors', 's3gen_meanflow.safetensors', 've.safetensors', '*.json', '*.txt', 'conds.pt'])" &&
  echo ok > models/chatterbox/ready ) || echo "WARNING: voice engine not installed"; fi
# better listening for the voice check: hears fast speech and swearing (Parakeet TDT 0.6b v2, CC-BY-4.0)
if [ ! -s models/parakeet/tokens.txt ]; then mkdir -p models/parakeet; curl -sL $SH/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2 | tar xj -C models/parakeet --strip-components=1; rm -rf models/parakeet/test_wavs; fi
# the narrator the user chose on 27 Dec: Qwen3-TTS, voice "Ryan" (Apache 2.0, about 11 GB with its own Python). Needs huggingface.co allowed. Never stops the rest of the setup.
if [ ! -s models/qwen/CustomVoice/ready ]; then (
  python3 -m venv models/qwenenv && models/qwenenv/bin/python -m pip install -q qwen-tts==0.1.1 &&
  models/qwenenv/bin/python -c "from huggingface_hub import snapshot_download as d; d('Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice', revision='0c0e3051f131929182e2c023b9537f8b1c68adfe', local_dir='models/qwen/CustomVoice', token=False)" &&
  echo ok > models/qwen/CustomVoice/ready ) || echo "WARNING: narrator engine not installed"; fi
command -v ffmpeg >/dev/null || (apt-get update -qq && apt-get install -y -qq ffmpeg)
echo "studio ready"
