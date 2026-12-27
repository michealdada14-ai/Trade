"""Speaks passages with Qwen3-TTS (Alibaba Qwen, Apache 2.0) in its built-in voice "Ryan", chosen by the user. Runs in its own Python (models/qwenenv).
Usage: qwen_say.py jobs.json worker workers   where jobs = [[text, seed, out.wav], ...]"""
import json, os, sys
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

here = os.path.dirname(os.path.abspath(__file__)); k, n = int(sys.argv[2]), int(sys.argv[3]); torch.set_num_threads(max(1, (os.cpu_count() or 2) // n))
STYLE = "Young American guy telling his best friend an insane story. Very fast, casual and breathless, one sentence running straight into the next with almost no pauses. Deadpan but amused, swearing comes naturally, stressing the ridiculous words."
m = Qwen3TTSModel.from_pretrained(os.path.join(here, '..', 'models', 'qwen', 'CustomVoice'), device_map='cpu', dtype=torch.bfloat16, attn_implementation='sdpa')
for text, seed, out in json.load(open(sys.argv[1]))[k::n]:
    torch.manual_seed(seed); w, sr = m.generate_custom_voice(text=text, language='English', speaker='Ryan', instruct=STYLE); sf.write(out + '.part.wav', w[0], sr); os.replace(out + '.part.wav', out)
