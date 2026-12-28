# Uso: pip install mujoco; python3 caida_mujoco.py <mujoco>/model/humanoid/humanoid.xml
# Referencia de caída: humanoide MuJoCo (pose de pie, sin control, con tono que decae) y límites articulares
import sys,glob; import mujoco, numpy as np
f=[g for g in glob.glob(sys.argv[1])][0]; m=mujoco.MjModel.from_xml_path(f)
J=lambda i:mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_JOINT,i); B=lambda i:mujoco.mj_id2name(m,mujoco.mjtObj.mjOBJ_BODY,i)
print({J(i):np.degrees(m.jnt_range[i]).round().tolist() for i in range(1,m.njnt)}); M=m.body_mass; print('masa',M.sum().round(1),{B(i):round(100*M[i]/M.sum(),1) for i in range(1,m.nbody)})
T=[];S=[];rng=np.random.default_rng(1); cab=mujoco.mj_name2id(m,mujoco.mjtObj.mjOBJ_BODY,'head')
for k in range(24):
    d=mujoco.MjData(m); mujoco.mj_resetData(m,d); a=rng.uniform(0,6.28); v=rng.uniform(.4,1.2); d.qvel[0:2]=[v*np.cos(a),v*np.sin(a)]; mujoco.mj_forward(m,d); h0=d.xpos[cab,2]; t50=None;tq=None;V=[]
    while d.time<4:
        tono=max(0,1-d.time/.9); d.qfrc_applied[6:]=-20*tono*d.qpos[7:]-1.0*d.qvel[6:]; mujoco.mj_step(m,d); 
        if t50 is None and d.xpos[cab,2]<.3*h0: t50=d.time
        if d.time>.3 and tq is None and np.abs(d.qvel[6:]).max()<.6 and d.xpos[cab,2]<.4*h0: tq=d.time
    T.append(t50); S.append(tq)
g=lambda L:[x for x in L if x]; print('cabeza <30% altura: media',np.mean(g(T)).round(2),'rango',np.min(g(T)).round(2),np.max(g(T)).round(2),'n',len(g(T)),'| reposo',np.mean(g(S)).round(2) if g(S) else None)
