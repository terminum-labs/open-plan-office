# where two separately lit sections of the office meet: how much brighter one side is, so the page can blend them.  python3 seams.py <data folder>
import numpy as np,json,sys,cv2
N=24; W=dict(L=8.,M=4.,R=4.)
def sampler(k,h):
    z=np.load(f'raw/geo_{k}.npz'); g=[str(x) for x in z['groups']]; lm=np.load(f'out/clean_{k}_{h}.npy').astype('f4'); n=lm.shape[0]; T=[]
    for i,name in enumerate(g):
        if name not in('oak','plaster','concrete'): continue
        p,t,uv=z[f'{i}_p'],z[f'{i}_t'],z[f'{i}_lm']; T.append((p[t],uv[t]))
    P=np.concatenate([a for a,_ in T]); U=np.concatenate([b for _,b in T])
    def at(q,ax):
        """light at points q on flat surfaces across axis ax"""
        o=[a for a in range(3) if a!=ax]; flat=np.abs(P[:,:,ax]-q[0][ax]).max(1)<.03; A=P[flat][:,:,o]; V=U[flat]; out=np.full((len(q),3),np.nan)
        a,b,c=A[:,0],A[:,1],A[:,2]; den=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1]); den[np.abs(den)<1e-9]=1e9
        for j,s in enumerate(q):
            x,y=s[o]; w1=((x-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(y-a[:,1]))/den; w2=((b[:,0]-a[:,0])*(y-a[:,1])-(x-a[:,0])*(b[:,1]-a[:,1]))/den; hit=np.where((w1>-1e-4)&(w2>-1e-4)&(w1+w2<1.0001))[0]
            if len(hit):
                i=hit[0]; u=V[i,0]*(1-w1[i]-w2[i])+V[i,1]*w1[i]+V[i,2]*w2[i]; X,Y=u[0]*n-.5,(1-u[1])*n-.5; X2=np.clip(int(round(X)),0,n-1); 
                out[j]=[lm[int(np.clip(round(u[1]*n-.5),0,n-1)),X2],lm[int(np.clip(round(Y),0,n-1)),X2]][FLIP]
        return out
    return at
SURF=[('floor',2,0.,-6.9,6.9),('ceil',2,4.,-6.9,6.9),('kitchen',1,-7.,.15,3.9),('window',1,7.,.15,3.9)]
def prof(at,x0,sgn,ax,v,lo,hi):
    s=np.linspace(lo,hi,N*3); R=[]
    for d in(.08,.16,.26,.38):
        q=np.zeros((len(s),3)); q[:,0]=x0+sgn*d; q[:,ax]=v; q[:,1 if ax==2 else 2]=s; R.append(at(q,ax))
    with np.errstate(all='ignore'): return np.nanmedian(np.stack(R),0)
FLIP=1
if __name__=='__main__':
    out={}
    for h in('two','gold','dusk'):
        A={k:sampler(k+'A',h) for k in 'LMR'}; rows=[]
        for (l,xl),(r,xr) in((('L',8.),('M',0.)),(('M',4.),('R',0.)),(('M',4.),('M',0.))):
            for name,ax,v,lo,hi in SURF:
                a=prof(A[l],xl,-1,ax,v,lo,hi); b=prof(A[r],xr,1,ax,v,lo,hi)
                with np.errstate(all='ignore'): g=np.log2(a+.004)-np.log2(b+.004)
                lit=lambda v:v.sum(1)>.42*np.nanmedian(v.sum(1)); ok=np.isfinite(g).all(1)&lit(a)&lit(b); 
                if ok.sum()<4: rows.append(np.zeros((N,3))); print(h,l+r,name,'none',ok.sum()); continue
                x=np.arange(len(g)); g=np.stack([np.interp(x,x[ok],g[ok,c]) for c in range(3)],1); g=np.clip(g,-1.9,1.9)
                if l+r=='MM': m=np.median(g,0); g=np.where(np.abs(g-m)>.22,m,g)  # the same section twice: anything larger is the edge of a sunbeam
                g=cv2.medianBlur(g.astype('f4'),5) if False else g
                g=cv2.GaussianBlur(g.astype('f4'),(1,0) if False else (1,13),0,sigmaY=2.6); g=g.reshape(N,3,3).mean(1); print(h,l+r,name,ok.sum(),'light ratio',np.round(2**g.mean(1)[::4],2)); 
                rows.append(g)
        out[h]=[[round(float(v),3) for v in r.ravel()] for r in rows]
    f=sys.argv[1]+'/office.json'; J=json.load(open(f)); J['seam']=out; json.dump(J,open(f,'w'),separators=(',',':'))
