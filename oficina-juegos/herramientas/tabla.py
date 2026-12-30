import json,numpy as np,onnxruntime as r,os
from fp16 import f0,phonemize
from corta import ltas
R=json.load(open('medidas.json'));SR=22050
os.makedirs('/home/user/Never/oficina-juegos/recursos/habla',exist_ok=True)
T='La carrera ya tiene niebla, y el coche derrapa mejor en las curvas cerradas. ¿Quieres que lo pruebe otra vez, o prefieres ver primero la animación del portero?'
B={};mapas={}
for o,j,sids in [('mx','es_MX-claude-high',[None]),('es','es_ES-sharvard-medium',[0,1]),('ald','es_MX-ald-medium',[None])]:
  M=json.load(open(j+'.json'))['phoneme_id_map'];mapas[o]={k:v[0] for k,v in M.items()}
  s=r.InferenceSession(o+'.onnx');p=phonemize(T,language='es-419',backend='espeak',with_stress=True,preserve_punctuation=True);I=[1,0]
  for c in p:
    if c in M:I+=M[c]+[0]
  I.append(2)
  for sid in sids:
    d={'input':np.array([I],np.int64),'input_lengths':np.array([len(I)],np.int64),'scales':np.array([.5,1,.6],np.float32)}
    if sid is not None:d['sid']=np.array([sid],np.int64)
    a=s.run(None,d)[0].ravel();rms=np.sqrt((a[abs(a)>.01]**2).mean());B[o,sid]=(a,f0(a,SR),rms);print(o,sid,B[o,sid][1:],len(a)/SR)
MUJ='renata dalia kiara sol nadia ines lucia amara vera camila greta'.split()
out={};cu={}
for k,v in R.items():
  C=[('es',1),('mx',None)] if k in MUJ else [('es',0),('ald',None)]
  def co(c):return abs(np.log(np.clip(v['f0']/B[c][1],.5,2)))+cu.get(c,0)*.035
  c=min(C,key=co);cu[c]=cu.get(c,0)+1;a,b,rm=B[c];q=float(np.clip(v['f0']/b,.84,1.2))
  alt=C[0];q2=float(np.clip(v['f0']/B[alt][1],.84,1.2))
  def eq(c,q):
    a=B[c][0];x=np.interp(np.arange(0,len(a),q),np.arange(len(a)),a);return [round(float(np.clip((h-l)*.75,-7,7)),1) for h,l in zip(v['eq'],ltas(x))]
  out[k]=dict(m=c[0],s=c[1],r=round(q,3),eq=eq(c,q),r2=round(q2,3),eq2=eq(alt,q2),s2=alt[1],d=v['seg'])
print(cu)
W=json.load(open('medidas.json'))
s="// Medido sobre las grabaciones: modelo local, tono y ecualización que acercan la voz de cada quien a la suya. m,r,eq: computadora; s2,r2,eq2: teléfono (un solo modelo).\nexport const VOCES = {\n"+',\n'.join(f"  {k}: {json.dumps(v,separators=(',',':'))}" for k,v in out.items())+"\n};\nexport const FONEMAS = "+json.dumps(mapas['es'],ensure_ascii=False,separators=(',',':'))+";\n"
open('/home/user/Never/oficina-juegos/js/voces.js','w').write(s)
for o in mapas:print(o,{k for k in mapas['es'] if mapas[o].get(k)!=mapas['es'][k]})
D='/home/user/Never/oficina-juegos/recursos/habla/'
for o in ['es','mx','ald']:
  b=open(o+'.onnx','rb').read();h=len(b)//2
  for i in (0,1):open(f'{D}{o}.{i}.bin','wb').write(b[i*h:(i+1)*h] if i==0 else b[h:])
