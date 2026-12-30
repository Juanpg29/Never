import onnx,sys,numpy as np,os
from onnx import numpy_helper as nh,helper as h
if __name__=="__main__":
  for f,o in [('es_MX-claude-high','mx'),('es_ES-sharvard-medium','es'),('es_MX-ald-medium','ald')]:
   m=onnx.load(f+'.onnx');g=m.graph;N=[];keep=[];n=0
   for t in g.initializer:
     if t.data_type==1:
       a=nh.to_array(t)
       if a.size>256 and abs(a).max()<6e4:
         q=nh.from_array(a.astype(np.float16),t.name+'_h');keep.append(q);N.append(h.make_node('Cast',[t.name+'_h'],[t.name],to=1));n+=1;continue
     keep.append(t)
   # las constantes grandes tambien
   L=[]
   for nd in g.node:
     if nd.op_type=='Constant' and nd.attribute[0].name=='value' and nd.attribute[0].t.data_type==1:
       a=nh.to_array(nd.attribute[0].t)
       if a.size>256: keep.append(nh.from_array(a.astype(np.float16),nd.output[0]+'_h'));N.append(h.make_node('Cast',[nd.output[0]+'_h'],[nd.output[0]],to=1));continue
     L.append(nd)
   del g.initializer[:];g.initializer.extend(keep);del g.node[:];g.node.extend(N+L)
   onnx.save(m,o+'.onnx');print(o,n,os.path.getsize(o+'.onnx')/2**20)
import onnxruntime as r,json,wave
from phonemizer.backend.espeak.wrapper import EspeakWrapper as W
import espeakng_loader as e
W.set_library(e.get_library_path());W.set_data_path(e.get_data_path())
from phonemizer import phonemize
import time
def f0(x,sr):
  L=[]
  for i in range(0,len(x)-2048,1024):
    w=x[i:i+2048]-x[i:i+2048].mean()
    if w.std()<.02: continue
    c=np.correlate(w,w,'full')[2047:];a,b=int(sr/400),int(sr/65);k=a+c[a:b].argmax()
    if c[k]>.5*c[0]:L.append(sr/k)
  return np.median(L) if L else 0
if __name__=='__main__':
  for o,j,sids in [('mx','es_MX-claude-high',[None]),('es','es_ES-sharvard-medium',[0,1])]:
    M=json.load(open(j+'.json'))['phoneme_id_map'];s=r.InferenceSession(o+'.onnx')
    p=phonemize('Hola, jefe. La carrera ya tiene niebla, y el coche derrapa mejor en las curvas cerradas.',language='es-419',backend='espeak',with_stress=True,preserve_punctuation=True).strip()
    I=[1,0]
    for c in p:
      if c in M: I+=M[c]+[0]
    I.append(2)
    for sid in sids:
      t=time.time();d={'input':np.array([I],np.int64),'input_lengths':np.array([len(I)],np.int64),'scales':np.array([.5,1,.6],np.float32)}
      if sid is not None:d['sid']=np.array([sid],np.int64)
      a=s.run(None,d)[0].ravel();print(o,sid,len(a)/22050,'s en',round(time.time()-t,2),'f0',f0(a,22050),'pico',abs(a).max())
