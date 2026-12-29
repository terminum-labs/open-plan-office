# packs the pub again after bake_pub.py: shapes, stored light, brightest values:  python3 partpub.py <data folder>
import sys,os,json,time
OUT=os.path.abspath(sys.argv[1]); os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.argv=['x',OUT]
import numpy as np, cv2, pack_pub as P, grain, smooth
if __name__=='__main__':
    t=time.time(); J=json.load(open(OUT+'/pub.json')); N=json.load(open('pub.json'))
    for k in('PA','PB'):
        _,r,s=P.geo(k); J['top'].setdefault(k,{}).update(r); print(k,r,s,'KB')
    print(grain.one(('PA','pub'))); a=np.load('out/clean_PA_pub.npy').astype('f4'); top=float(np.percentile(a,99.95)); n=a.shape[0]
    cv2.imwrite(f'{OUT}/light/PA_pub.webp',np.clip((np.clip(a/top,0,1)**(1/2.2)+(np.random.default_rng(1).random((n,n,1))-.5)/300)[...,::-1]*255+.5,0,255).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,93]); J['top']['PA']['pub']=round(top,4)
    print(str(smooth.one('PB'))[:80]); J['bulbs']=N['bulbs']; json.dump(J,open(OUT+'/pub.json','w'),separators=(',',':')); print(round(time.time()-t),'s')
