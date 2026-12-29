import numpy as np,cv2,sys
from multiprocessing import Pool
cv2.setNumThreads(2)
def clean(a):
    """takes the grain out of stored light; edges of shadows and of neighbouring pieces stay"""
    top=float(np.percentile(a,99.95)); a=np.clip(a,0,top); l=np.log2(a+.02).astype('f4'); ok=a.sum(2)>1e-5
    d=np.abs(l[1:-1,1:-1].mean(2)-cv2.medianBlur(l.mean(2),5)[1:-1,1:-1]); s=float(np.median(d[ok[1:-1,1:-1]]))*1.4826
    # single bright specks: more than any smooth change allows
    m=np.stack([cv2.medianBlur(l[...,c],5) for c in range(3)],2); hot=(l.mean(2)-m.mean(2)>3.2*s)&(l.mean(2)-m.mean(2)<1.2); l[hot]=m[hot]
    g=l.mean(2); lone=g-cv2.morphologyEx(g,cv2.MORPH_OPEN,np.ones((3,3),'u1'))>max(.3,4*s); l[lone]=m[lone]; m2=np.stack([cv2.medianBlur(l[...,c],3) for c in range(3)],2); g=l.mean(2); lone=g-cv2.morphologyEx(g,cv2.MORPH_OPEN,np.ones((3,3),'u1'))>max(.3,4*s); l[lone]=m2[lone]
    n=1 if s<.03 else 2 if s<.06 else 3
    for _ in range(n): l=cv2.bilateralFilter(l,9,max(.2,min(.55,4.5*s)),2.6)
    return np.maximum(2**l-.02,0),top,s,n
def one(j):
    k,h=j; a=np.nan_to_num(np.load(f'raw/{k}_{h}.npy').astype('f4')); b,top,s,n=clean(a); np.save(f'out/clean_{k}_{h}.npy',b.astype('f2')); return j,round(s,4),n,round(float(b.mean()/a.mean()),4)
if __name__=='__main__':
    import json,os
    OUT=sys.argv[1]; G=1/2.2
    with Pool(6) as p: print(p.map(one,[(k,h) for h in('two','gold','dusk') for k in('LA','MA','RA')]+[('PA','pub')],chunksize=1))
    J=json.load(open(OUT+'/office.json')); P=json.load(open(OUT+'/pub.json'))
    print({k:v for k,v in P.items() if 'top' in k})
    for h in('two','gold','dusk','pub'):
        for k in(('PA',) if h=='pub' else('LA','MA','RA')):
            a=np.load(f'out/clean_{k}_{h}.npy').astype('f4'); top=float(np.percentile(a,99.95)); n=a.shape[0]; f=f'{OUT}/light/{k}_{h}.webp'; was=os.path.getsize(f)
            cv2.imwrite(f,np.clip((np.clip(a/top,0,1)**G+(np.random.default_rng(1).random((n,n,1))-.5)/300)[...,::-1]*255+.5,0,255).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,93]); print(k,h,was//1000,'->',os.path.getsize(f)//1000,'KB', 'top',top)
            if h!='pub': J['top'][k][h]=round(top,4)
            else: json.dump(top,open('out/pub_top.json','w'))
    json.dump(J,open(OUT+'/office.json','w'),separators=(',',':'))
