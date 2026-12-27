import sys,time,torch,soundfile as sf
from qwen_tts import Qwen3TTSModel
S,kind,threads=sys.argv[1],sys.argv[2],int(sys.argv[3]); torch.set_num_threads(threads); T=open(S+'/text.txt').read().strip(); t=time.time()
m=Qwen3TTSModel.from_pretrained(S+'/'+kind,device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa'); print('loaded %.0fs'%(time.time()-t),flush=True)
STYLE="Young American guy telling his best friend an insane story. Very fast, casual and breathless, one sentence running straight into the next with almost no pauses. Deadpan but amused, swearing comes naturally, stressing the ridiculous words."
if kind=='CustomVoice': jobs=[('ryan',lambda:m.generate_custom_voice(text=T,language='English',speaker='Ryan',instruct=STYLE)),('aiden',lambda:m.generate_custom_voice(text=T,language='English',speaker='Aiden',instruct=STYLE))]
else:
    D1="Male, late twenties, American. Warm, slightly deep, natural chest voice like a stand-up comedian on a podcast, close to the microphone. Talks very fast and casually with almost no pauses between sentences, dry and deadpan, sounds like he can't believe how stupid the story is."
    D2="Male, early thirties, American. Low, gravelly, confident voice, sarcastic storyteller. Rapid-fire delivery, no gaps, punches the swear words and the ridiculous details, completely natural and unscripted."
    jobs=[('designed_warm',lambda:m.generate_voice_design(text=T,language='English',instruct=D1)),('designed_gravel',lambda:m.generate_voice_design(text=T,language='English',instruct=D2))]
for n,f in jobs:
    torch.manual_seed(11); t=time.time(); w,sr=f(); sf.write(f'{S}/out/{n}.wav',w[0],sr); print(n,'%.1fs of audio in %.0fs'%(len(w[0])/sr,time.time()-t),flush=True)
