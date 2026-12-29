# packs only the furniture (LB, MB, RB) again: shapes and stored light:  python3 partb.py <data folder> LB,MB,RB
import sys,os,json,time
OUT=os.path.abspath(sys.argv[1]); os.environ.setdefault('PART',sys.argv[2] if len(sys.argv)>2 else 'LB,MB,RB'); KS=os.environ.get('PART','').split(','); sys.argv=['x',OUT]  # helpers start this file again with the shortened arguments
os.chdir(os.path.dirname(os.path.abspath(__file__)))
import pack_room as P, smooth
from multiprocessing import Pool
if __name__=='__main__':
    t=time.time(); f=OUT+'/office.json'; J=json.load(open(f))
    with Pool(3) as p: G=p.map(P.geo,KS,chunksize=1)
    for k,r,s in G: J['top'].setdefault(k,{}).update(r); print(k,r,s,'KB')
    json.dump(J,open(f,'w'),separators=(',',':'))
    with Pool(3) as p: [print(str(x)[:80]) for x in p.map(smooth.one,KS,chunksize=1)]
    print(round(time.time()-t),'s')
