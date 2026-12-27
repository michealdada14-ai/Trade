"""bring a voice sample to the reference pace: cut dead air to a breath, then speed up a little without changing the pitch"""
import sys,subprocess,numpy as np,soundfile as sf
src,dst,words,target=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]); a,sr=sf.read(src,dtype='float32'); h=sr//100
e=np.array([np.sqrt((a[i:i+h]**2).mean()) for i in range(0,len(a)-h,h)]); q=e<np.percentile(e,95)*0.05; keep=np.ones(len(a),bool); i=0; B=11
while i<len(q):
    j=i
    while j<len(q) and q[j]: j+=1
    if j-i>B: keep[(i+B//2)*h:(j-(B-B//2))*h]=False
    i=max(j,i+1)
b=a[keep].copy(); pos=np.cumsum(keep); f=sr//200
for c in np.where(np.diff(keep.astype(int))==-1)[0]:
    p=pos[c]; b[max(0,p-f):p]*=np.linspace(1,0,min(f,p)); b[p:p+f]*=np.linspace(0,1,len(b[p:p+f]))
r=max(1,min(1.35,target/(words/(len(b)/sr)))); sf.write('/tmp/_pace.wav',b,sr)
has='rubberband' in subprocess.run(['ffmpeg','-filters'],capture_output=True,text=True).stdout
flt=(f'rubberband=tempo={r}:formant=preserved' if has else f'atempo={r}')+',acompressor=threshold=0.08:ratio=2.5:attack=6:release=120,loudnorm=I=-14:TP=-1.5'
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/_pace.wav','-af',flt,'-ar','44100','-c:a','aac','-b:a','192k',dst],check=True); print(dst.split('/')[-1],'silence cut %.1fs -> %.1fs, sped up x%.2f'%(len(a)/sr,len(b)/sr,r),'rubberband' if has else 'atempo')
