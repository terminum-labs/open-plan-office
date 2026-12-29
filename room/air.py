import numpy as np,json,gzip,base64,sys,os
R=os.path.dirname(os.path.abspath(__file__))
O=sys.argv[1]
for h in(sys.argv[2:] or ['two','gold','dusk']):
    a=np.nan_to_num(np.load(f'{R}/raw/probe_{h}.npy').astype('f8')); bad=a.sum((3,4))<.05*np.median(a.sum((3,4)))
    for _ in range(4): # points inside furniture take the light around them
        s=np.zeros_like(a);n=np.zeros(a.shape[:3])
        for ax in(0,1,2):
            for d in(1,-1):
                r=np.roll(a,d,ax); g=np.roll(~bad,d,ax).astype(float); ix=[slice(None)]*3; ix[ax]=0 if d==1 else -1; g[tuple(ix)]=0; s+=r*g[...,None,None]; n+=g
        f=bad&(n>0); a[f]=(s/np.maximum(n,1)[...,None,None])[f]; bad&=~f
    top=float(np.percentile(a,99.9)); b=np.round(np.clip(a/top,0,1)**(1/2.2)*255).astype('u1'); j={'h':{'top':top,'a':[['c','|u1',[b.size],0]]},'b':base64.b64encode(gzip.compress(b.tobytes(),9)).decode()}; json.dump(j,open(f'{O}/light/air_{h}.b64.json','w')); print(h,a.shape,round(top,2),'left bad',bad.sum())
