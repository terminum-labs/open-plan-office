# geometry, stored light and pictures -> files for the page.  python3 -I pack_room.py <data folder> [geo] [tex] [light] [view]
import numpy as np,cv2,json,gzip,base64,os,sys,glob
from multiprocessing import Pool
cv2.setNumThreads(2); R=os.path.dirname(os.path.abspath(__file__)); OUT=sys.argv[1]; DO=sys.argv[2:] or ['geo','tex','light','view']; HS=['pub']
J=json.load(open(R+'/pub.json')); SP=J['mat']; names=list(SP); [os.makedirs(f'{OUT}/{d}',exist_ok=True) for d in('room','light','tex')]
enc=lambda x:np.where(x<=.0031308,12.92*x,1.055*np.maximum(x,1e-9)**(1/2.4)-.055); G=1/2.2
def dump(p,head,arrs):
    b=b''; head=dict(head); head['a']=[]
    for n,a in arrs:
        a=np.ascontiguousarray(a); b+=b'\0'*(-len(b)%4); head['a'].append([n,a.dtype.str,list(a.shape),len(b)]); b+=a.tobytes()
    json.dump({'h':head,'b':base64.b64encode(gzip.compress(b,9)).decode()},open(p,'w'),separators=(',',':')); return os.path.getsize(p)
SKIP=('wall_clock_glass',)
def geo(k):
    z=np.load(f'{R}/raw/geo_{k}.npz'); gs=[str(g) for g in z['groups']]; keep=[i for i,g in enumerate(gs) if not any(s in g for s in SKIP)]; A=[]; lights={h:[] for h in HS}
    raw={h:np.load(f'{R}/raw/{k}_{h}.npy').astype('f4') for h in HS} if k[1]=='B' else {}
    for i in keep:
        p,n,uv,t=z[f'{i}_p'],z[f'{i}_n'],z[f'{i}_uv'],z[f'{i}_t']; assert np.abs(p).max()<8.4 and np.abs(uv).max()<21.8,(k,gs[i],np.abs(p).max(),np.abs(uv).max())
        # order the points as the triangles meet them: packs smaller and draws faster
        o=np.unique(t.ravel(),return_index=True); order=o[0][np.argsort(o[1])]; inv=np.empty(len(p),'i4'); inv[order]=np.arange(len(order)); t2=inv[t]
        A+=[(f'{i}p',np.round(p[order]*3900).astype('<i2')),(f'{i}n',np.round(n[order]*127).astype('i1')),(f'{i}u',np.round(uv[order]*1500).astype('<i2')),(f'{i}m',z[f'{i}_m'][order].astype('u1')),(f'{i}t',t2.ravel().astype('<u2') if len(order)<65536 else t2.ravel().astype('<u4'))]
        if k[1]=='A': A.append((f'{i}l',np.round(np.clip(z[f'{i}_lm'][order],0,1)*65535).astype('<u2')))
        else:
            L,iv=z[f'{i}_l'],z[f'{i}_inv']; c=np.maximum(np.bincount(iv,minlength=len(p)),1)[:,None]
            for h in HS:
                a=np.nan_to_num(raw[h][L]); v=np.stack([np.bincount(iv,a[:,j],len(p)) for j in range(3)],1)/c
                for _ in range(2): # points buried in other things borrow from their neighbours
                    lum=v.sum(1); tl=lum[t]; best=v[np.take_along_axis(t,tl.argmax(1)[:,None],1)[:,0]]; acc=np.zeros_like(v); cnt=np.zeros(len(p)); [ (np.add.at(acc,t[:,j],best),np.add.at(cnt,t[:,j],1)) for j in range(3)]; bad=lum<.012*np.median(lum[lum>0]) if (lum>0).any() else lum<0; v[bad]=(.4*acc/np.maximum(cnt,1)[:,None])[bad]
                lights[h].append(v[order])
    s=[dump(f'{OUT}/room/{k}.b64.json',{'groups':[[i,gs[i]] for i in keep]},A)]; rg={}
    for h in HS:
        if k[1]=='B': top=float(np.percentile(np.concatenate(lights[h]),99.7)); rg[h]=round(top,4); s.append(dump(f'{OUT}/light/{k}_{h}.b64.json',{'top':top},[(f'{i}c',np.round(np.clip(v/top,0,1)**G*255).astype('u1')) for i,v in zip(keep,lights[h])]))
    return k,rg,[x//1000 for x in s]
def light(j):
    k,h=j; a=np.nan_to_num(np.load(f'{R}/raw/{k}_{h}.npy').astype('f4')); top=float(np.percentile(a,99.95)); a=np.clip(a,0,top); l=cv2.bilateralFilter(np.log2(a+.02),5,.22,1.6); a=np.maximum(2**l-.02,0); n=a.shape[0]
    cv2.imwrite(f'{OUT}/light/{k}_{h}.webp',np.clip((np.clip(a/top,0,1)**G+(np.random.default_rng(1).random((n,n,1))-.5)/300)[...,::-1]*255+.5,0,255).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,91]); return k,{h:round(top,4)},[os.path.getsize(f'{OUT}/light/{k}_{h}.webp')//1000]
def nr(n,r,m=None):
    if m is not None: r=np.where(m>.5,.5+r*.49,r*.49)
    return np.stack([r*255,n[...,1],n[...,2]],2).clip(0,255).astype('u1') # file order is b g r: rough, ny, nx
def tex(j):
    kind,n=j; q=cv2.IMWRITE_WEBP_QUALITY; rs=lambda i,s:cv2.resize(i,(s,s),interpolation=cv2.INTER_AREA)
    if kind=='tile':
        d={'oak':'laminate_floor_02','brick':'brick_wall_001','plaster':'painted_plaster_wall','concrete':'concrete_wall_008','weave':'fabric_pattern_07'}[n]; s=2048 if n=='oak' else 1024; P=f'{R}/dl/ph/{d}/'
        if n!='weave': cv2.imwrite(f'{OUT}/tex/{n}.webp',rs(cv2.imread(P+'Diffuse.jpg'),s),[q,86])
        N=rs(cv2.imread(P+'nor_gl.jpg'),1024); r=rs(cv2.imread(P+'Rough.jpg',0),1024)/255; cv2.imwrite(f'{OUT}/tex/{n}_n.webp',nr(N,r),[q,88])
    elif kind=='art': i=cv2.imread(f'{R}/art/{n}.png'); cv2.imwrite(f'{OUT}/tex/{n}.webp',i,[q,88])
    else:
        m=SP[n]; f=n.split(':')[1]; big=any(x in n for x in('bar_chair','sofa','leaves','plant_02_pot','plant_04','drawer','table')); s=1024 if big else 512
        cv2.imwrite(f'{OUT}/tex/{f}.webp',rs(cv2.imread(m['base']),s),[q,85]); N=rs(cv2.imread(m['normal']),s); a=cv2.imread(m['mr']); a=rs(a if a.ndim==3 else cv2.merge([a]*3),s)/255; cv2.imwrite(f'{OUT}/tex/{f}_n.webp',nr(N,a[...,1],a[...,0]*(m['metal'] if m['metal'] else 0)),[q,88])
    return None
def view(h):
    V=R+'/../bb/work/film/stills'; w,ht=4096,1496; az=(np.arange(w)+.5)/w*230-115; th=np.radians(48+(np.arange(ht)+.5)/ht*84); A,T=np.meshgrid(np.radians(az),th); dx,dy,dz=np.sin(A)*np.sin(T),np.cos(T),np.cos(A)*np.sin(T); f=14/18; acc=np.zeros((ht,w,3),'f4'); ws=np.zeros((ht,w,1),'f4')
    for n,d in (('l',-68),('c',0),('r',68)):
        im=cv2.imread(f'{V}/pubv{n}0.png').astype('f4'); H,Wd=im.shape[:2]; a=np.radians(d); x=dx*np.cos(a)-dz*np.sin(a); z=dx*np.sin(a)+dz*np.cos(a); ok=z>.05; u=np.where(ok,x/np.maximum(z,.05)*f,9); v=np.where(ok,-dy/np.maximum(z,.05)*f*Wd/H,9)
        p=cv2.remap(im,((u+1)/2*Wd-.5).astype('f4'),((v+1)/2*H-.5).astype('f4'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); m=np.clip((1-np.abs(u))/.12,0,1)*(np.abs(v)<1.0); m=m[...,None].astype('f4')+1e-6*ok[...,None]; acc+=p*m; ws+=m
    cv2.imwrite(f'{OUT}/light/view_pub.webp',np.clip(acc/np.maximum(ws,1e-9),0,255).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,84]); return None
def run(j): return j[0](j[1])
if __name__=='__main__':
    ks=('PA','PB'); jobs=[]
    if 'geo' in DO: jobs+=[(geo,k) for k in ks]
    if 'light' in DO: jobs+=[(light,(k,h)) for k in ks if k[1]=='A' for h in HS]
    if 'tex' in DO: jobs+=[(tex,('art',n)) for n in('a1','a2','a3','a4')]+[(tex,('m',n)) for n in names if 'model' in SP[n] and 'bar_chair' in n and not any(s in n for s in SKIP) and n.split(':')[1] not in('modern_ceiling_globe','modern_ceiling_lamp_01_glass','desk_lamp_arm_01_light')]
    if 'view' in DO: jobs.append((view,'pub'))
    with Pool(8) as p: got=[g for g in p.map(run,jobs,chunksize=1) if g]
    f=OUT+'/pub.json'; O=json.load(open(f)) if os.path.exists(f) else {}; T=O.get('top',{})
    for k,r,s in got: T.setdefault(k,{}).update(r); print(k,r,s,'KB')
    O.update({k:v for k,v in J.items() if k!='mat'}); O['top']=T; O['mat']=[[*[round(c,4) for c in SP[n]['col']],SP[n]['rough'],SP[n]['metal'],SP[n]['nor']] for n in names]; json.dump(O,open(f,'w'),separators=(',',':'))
    print(round(sum(os.path.getsize(x) for d in('room','light','tex') for x in glob.glob(f'{OUT}/{d}/*'))/1e6,1),'MB')
