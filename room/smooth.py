# evens out the grain in the light stored on furniture, without softening real shadows.  python3 smooth.py <data folder>
import numpy as np,json,base64,gzip,sys,os
from multiprocessing import Pool
def pairs(p,r):
    """every two points closer than r"""
    c=np.floor(p/r).astype('i8')+4000; key=lambda q:(q[:,0]*8000+q[:,1])*8000+q[:,2]; k=key(c); o=np.argsort(k,kind='stable'); ks=k[o]; R=[]
    for d in [(x,y,z) for x in(-1,0,1) for y in(-1,0,1) for z in(-1,0,1) if (x,y,z)>=(0,0,0)]:
        t=key(c+np.array(d)); lo=np.searchsorted(ks,t,'left'); n=np.searchsorted(ks,t,'right')-lo; a=np.repeat(np.arange(len(p)),n)
        if not len(a): continue
        b=o[np.repeat(lo-np.concatenate([[0],np.cumsum(n)[:-1]]),n)+np.arange(n.sum())]
        ok=((p[a]-p[b])**2).sum(1)<r*r
        if d==(0,0,0): ok&=a<b
        R.append(np.stack([a[ok],b[ok]],1))
    return np.concatenate(R) if R else np.zeros((0,2),int)
D=sys.argv[1]
def load(p):
    j=json.load(open(p)); b=gzip.decompress(base64.b64decode(j['b'])); return j,{n:np.frombuffer(b,t,int(np.prod(s)),o).reshape(s).copy() for n,t,s,o in j['h']['a']}
def save(p,j,A):
    b=b''; h={k:v for k,v in j['h'].items() if k!='a'}; h['a']=[]
    for n,t,s,o in j['h']['a']: a=np.ascontiguousarray(A[n]); b+=b'\0'*(-len(b)%4); h['a'].append([n,a.dtype.str,list(a.shape),len(b)]); b+=a.tobytes()
    json.dump({'h':h,'b':base64.b64encode(gzip.compress(b,9)).decode()},open(p,'w'),separators=(',',':'))
def one(k):
    if not os.path.exists(f'{D}/room/{k}.b64.json'): return k,'missing'
    g,G=load(f'{D}/room/{k}.b64.json'); hs=[h for h in('two','gold','dusk','pub') if os.path.exists(f'{D}/light/{k}_{h}.b64.json')]; L={h:load(f'{D}/light/{k}_{h}.b64.json') for h in hs}; rep=[]
    for i,name in g['h']['groups']:
        p=G[f'{i}p']/3900.; n=G[f'{i}n']/127.; n/=np.maximum(np.linalg.norm(n,axis=1),1e-6)[:,None]; leafy='leaves' in name or 'plant_04' in name
        if leafy: continue
        r=.13 if name=='weave' else .045; pr=pairs(p,r)
        if not len(pr): continue
        a,b=pr[:,0],pr[:,1]; dot=(n[a]*n[b]).sum(1); ok=dot>.75; a,b,dot=a[ok],b[ok],dot[ok]; d2=((p[a]-p[b])**2).sum(1); w=np.exp(-d2/(2*(r*.55)**2))*dot**4
        for h in hs:
            j,A=L[h]; c=A[f'{i}c']; v=np.log2((c/255.)**2.2+.004); v0=v.copy()
            for _ in range(3):
                l=v.mean(1); e=np.exp(-((l[a]-l[b])/.85)**2)*w; s=np.ones(len(p)); acc=v.copy(); np.add.at(s,a,e); np.add.at(s,b,e)
                for q in range(3): acc[:,q]+=np.bincount(a,e*v[b,q],len(p))+np.bincount(b,e*v[a,q],len(p))
                v=acc/s[:,None]
            A[f'{i}c']=np.round(np.clip(2**v-.004,0,1)**(1/2.2)*255).astype('u1')
            if h==hs[0]: rep.append((name,len(p),round(float(np.abs(v-v0).mean()),2)))
    for h in hs: save(f'{D}/light/{k}_{h}.b64.json',*L[h])
    return k,rep
if __name__=='__main__':
    with Pool(4) as P:
        for r in P.imap(one,['LB','MB','RB','PB']): print(r)
