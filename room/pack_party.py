import numpy as np,json,base64,glob,os,sys
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
out={}
def beat(z,T):
    s=[]
    for k in ('h','lf','rf','lh','rh'):
        v=np.linalg.norm(np.diff(z[k][:T],axis=0),axis=1)*15; v=v-v.mean(); s.append(v/(v.std()+1e-6))
    y=np.diff(z['h'][:T,1])*15; y-=y.mean(); s.append(2*y/(y.std()+1e-6))
    n=len(s[0]); lags=np.arange(4,24); up=np.linspace(4,20,321); r=sum(np.array([(x[:-l]*x[l:]).mean() for l in lags]) for x in s)
    R=np.interp(up,lags,r); pk=[i for i in range(1,len(up)-1) if R[i]>R[i-1] and R[i]>=R[i+1]]; pk=sorted(pk,key=lambda i:-R[i])[:3]
    return [(round(60/(up[i]/15),1),round(float(R[i]),2)) for i in pk]
for f in sorted(glob.glob('out/clip_*.npz')):
    n=os.path.basename(f)[5:-4]
    if not any(k in n for k in ('cheer','claphands','dancing','laugh')) or n=='m_cheer_01': continue
    z=np.load(f); q=z['q'].astype('f4'); h=z['h'].astype('f4'); once='cheer' in n or 'laugh' in n; T=len(q); e=out[n]={}
    if once:
        T=min(T,105); q=q[:T];h=h[:T]
    else:
        T=min(T-14,240 if 'dancing' in n else 90); s0=30 if 'dancing' in n else 12; T=min(T,len(q)-s0-13); q=q[s0:];h=h[s0:]; h[:,[0,2]]-=h[:T,[0,2]].mean(0); F=12; a=np.linspace(0,1,F+2)[1:-1,None,None]; q=q[:T+F].copy(); h=h[:T+F].copy(); A,B=q[T:T+F],q[:F].copy(); s=np.sign((A*B).sum(2,keepdims=True)); s[s==0]=1; q[:F]=A*(1-a)+B*s*a; h[:F]=h[T:T+F]*(1-a[:,0])+h[:F]*a[:,0]; q=q[:T];h=h[:T]
    q=q/np.linalg.norm(q,axis=2,keepdims=True); e.update(n=len(q),once=once,q=b64(np.round(q*32767).astype('<i2')),h=b64(np.round(h*8000).astype('<i2')))
    m=dict(np.load(f)); roam=float(np.abs(h[:,[0,2]]).max()); b=beat(m,len(m['h']))
    print(n,len(q),'roams',round(roam,2),'low',round(float(h[:,1].min()),2),'beats',b if 'dancing' in n or 'clap' in n else '')
    if 'dancing' in n: e['bpm']=b[0][0]
json.dump({'clips':out},open(sys.argv[1],'w')); print(os.path.getsize(sys.argv[1])//1000,'KB')
