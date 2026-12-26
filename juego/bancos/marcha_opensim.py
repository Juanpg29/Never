# Curvas de marcha del sujeto 01 (CC BY 3.0). Uso: pip install opensim; python3 marcha_opensim.py <opensim-models>
import sys,json; import numpy as np, opensim as o
o.Logger.setLevelString('Off'); B=sys.argv[1]+'/Pipelines/Gait2392_Simbody/'
def lee(f):
    L=open(f).read().split('endheader')[1].strip().split('\n'); H=L[0].split(); return H,np.array([[float(x) for x in l.split()] for l in L[1:]])
H,D=lee(B+'OutputReference/subject01_walk1_ik.mot'); G,F=lee(B+'subject01_walk1_grf.mot'); t=D[:,0]
vy=[h for h in G if h.endswith('force_vy') or h.endswith('_vy')]; fy=np.interp(t,F[:,0],F[:,G.index(vy[0])]); fy2=np.interp(t,F[:,0],F[:,G.index(vy[1])]); print(vy)
m=o.Model(B+'OutputReference/subject01_simbody.osim'); s=m.initSystem(); cs=m.getCoordinateSet(); bs=m.getBodySet(); N=['femur_r','tibia_r','talus_r','calcn_r','toes_r']; P=[];pi=[]
for r in D:
    for i in range(cs.getSize()):
        k=cs.get(i); n=k.getName()
        if n in H: x=r[H.index(n)]; k.setValue(s,x if n in('pelvis_tx','pelvis_ty','pelvis_tz') else np.radians(x),False)
    m.realizePosition(s); P.append([[bs.get(n).getPositionInGround(s).get(j) for j in range(3)] for n in N])
    X=bs.get('calcn_r').getTransformInGround(s).R(); pi.append(np.degrees(np.arctan2(X.get(1,0),X.get(0,0))))
P=np.array(P); pi=np.array(pi)
on=[i for i in range(1,len(t)) if fy[i]>20 and fy[i-1]<=20]; off=[i for i in range(1,len(t)) if fy[i]<=20 and fy[i-1]>20]; print('on',t[on],'off',t[off])
a=on[0]; b=[x for x in on if x>a+20][0]; c=[x for x in off if x>a][0]; T=t[b]-t[a]; ap=(t[c]-t[a])/T
Ls=np.linalg.norm(P[:,2]-P[:,1],axis=1).mean(); Lm=np.linalg.norm(P[:,1]-P[:,0],axis=1).mean(); print('ciclo',T,'apoyo',ap,'muslo',Lm,'pierna',Ls)
q=np.linspace(t[a],t[b],41); I=lambda v:np.interp(q,t,v); med=a+int((b-a)*ap*.45); p0=pi[med]; suelo=P[med,2,1]
k=.84/(Lm+Ls); R=dict(ciclo=T,apoyo=ap,escala=k,x=(I(P[:,2,0]-P[:,0,0])*k).round(4).tolist(),y=((I(P[:,2,1])-suelo)*k).round(4).tolist(),cad=((I(P[:,0,1])-suelo)*k).round(4).tolist(),pitch=(I(pi)-p0).round(2).tolist(),punta=((I(P[:,4,1]))*k).round(4).tolist())
an=lambda u,v:np.degrees(np.arctan2(v[:,0]-u[:,0],-(v[:,1]-u[:,1]))); mu=an(P[:,0],P[:,1]); es=an(P[:,1],P[:,2]); R.update(h=I(mu).round(2).tolist(),k=I(es-mu).round(2).tolist(),t=(I(pi)-p0-I(es)).round(2).tolist())
qs=[i for i in range(a+int((b-a)*.12),a+int((b-a)*.4))]; R['vel']=float(-np.polyfit(t[qs],P[qs,2,0],1)[0]*k); json.dump(R,open('marcha.json','w')); [print(x,y) for x,y in R.items()]
