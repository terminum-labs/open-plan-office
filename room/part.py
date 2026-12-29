# packs one section again without touching the others:  python3 part.py <data folder> L
# Rebuilding office.blend can lay the light picture (LA, MA, RA) out differently each time: always bake and export those from the same office.blend.
import sys,os,json,time
import numpy as np
OUT=os.path.abspath(sys.argv[1]); K=os.environ.get('PART','') or (sys.argv[2] if len(sys.argv)>2 else ''); os.environ['PART']=K; assert K; sys.argv=['x',OUT];  # helpers start this file again with the shortened arguments, so the section travels in the environment
os.chdir(os.path.dirname(os.path.abspath(__file__)))
import cv2, pack_room as P, grain, smooth
from multiprocessing import Pool
def geo(k): return P.geo(k)
def lm(h):
    k=K+'A'; r=grain.one((k,h)); a=np.load(f'out/clean_{k}_{h}.npy').astype('f4'); top=float(np.percentile(a,99.95)); n=a.shape[0]
    cv2.imwrite(f'{OUT}/light/{k}_{h}.webp',np.clip((np.clip(a/top,0,1)**(1/2.2)+(np.random.default_rng(1).random((n,n,1))-.5)/300)[...,::-1]*255+.5,0,255).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,93]); return h,round(top,4),r
if __name__=='__main__':
    t=time.time(); f=OUT+'/office.json'; J=json.load(open(f)); N=json.load(open('office.json')); assert [[*[round(c,4) for c in m['col']],m['rough'],m['metal'],m['nor']] for m in N['mat'].values()].__len__()==len(J['mat'])
    with Pool(5) as p: a=p.map_async(geo,[K+'A',K+'B'],chunksize=1); b=p.map_async(lm,['two','gold','dusk'],chunksize=1); G,L=a.get(),b.get()
    for k,r,s in G: J['top'].setdefault(k,{}).update(r); print(k,r,s,'KB')
    for h,top,r in L: J['top'][K+'A'][h]=top; print(h,top,r)
    J['bulbs']=N['bulbs']; json.dump(J,open(f,'w'),separators=(',',':')); print(smooth.one(K+'B')); print(round(time.time()-t),'s')
