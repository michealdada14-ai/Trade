"""Speaks passages with Chatterbox Turbo (Resemble AI, MIT licence) in the synthetic voice of narrator.wav. Runs in its own Python (models/cbenv).
Usage: chatterbox_say.py jobs.json worker workers   where jobs = [[text, seed, out.wav], ...]"""
import json, os, sys
import soundfile as sf
import torch
from chatterbox.tts_turbo import ChatterboxTurboTTS

here = os.path.dirname(os.path.abspath(__file__)); k, n = int(sys.argv[2]), int(sys.argv[3]); torch.set_num_threads(max(1, (os.cpu_count() or 2) // n))
tts = ChatterboxTurboTTS.from_local(os.path.join(here, '..', 'models', 'chatterbox'), 'cpu'); norm = tts.norm_loudness
tts.norm_loudness = lambda w, sr, **o: norm(w, sr, **o).astype('float32')   # the library hands on float64 with newer numpy
tts.prepare_conditionals(os.path.join(here, 'narrator.wav'))
for text, seed, out in json.load(open(sys.argv[1]))[k::n]:
    torch.manual_seed(seed); sf.write(out, tts.generate(text)[0].numpy(), tts.sr)
