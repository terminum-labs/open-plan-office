import numpy as np,json,base64,glob,os,sys
from PIL import Image
from multiprocessing import Pool
OUT=sys.argv[1]; os.makedirs(OUT+'/people',exist_ok=True); rig=json.load(open('out/rig.json'))
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def tex(n):
    d=glob.glob(f'dl/rb/Assets/Avatars/*/{n}/Textures')[0]; g=lambda s:Image.open(sorted(f for f in glob.glob(d+'/*'+s+'.tga') if 'glasses' not in f and ' - ' not in f)[0])
    a=Image.new('RGB',(4096,2048)); a.paste(g('body_color').convert('RGB'),(0,0)); a.paste(g('head_color').convert('RGB'),(2048,0)); a.save(f'{OUT}/people/{n}_hi.webp',quality=84,method=5); a.resize((2048,1024),Image.LANCZOS).save(f'{OUT}/people/{n}.webp',quality=84,method=5)
    N=np.zeros((1024,2048,3),'f4')
    for i,k in enumerate(('body','head')):
        m=np.asarray(g(k+'_normal').convert('RGB').resize((1024,1024),Image.LANCZOS),'f4'); s=np.asarray(g(k+'_specular').convert('L').resize((1024,1024),Image.LANCZOS),'f4')/255
        N[:,i*1024:i*1024+1024,:2]=m[...,:2]; N[:,i*1024:i*1024+1024,2]=255*np.clip((.86 if k=='body' else .66)-(.75 if k=='body' else .5)*s,.25,.95)
    Image.fromarray(N.round().astype('u1')).save(f'{OUT}/people/{n}_n.webp',quality=92,method=5)
    h=[f for f in glob.glob(d+'/*opacity_color.tga') if 'glasses' not in f]
    if h:
        i=Image.open(h[0]).convert('RGBA'); A=np.asarray(i).astype('f4'); al=A[...,3:]/255; w=al+1e-4 # push hair colour outwards so edges stay dark
        c=A[...,:3]; small=Image.fromarray(np.clip(np.concatenate([c*al,al*255],2),0,255).astype('u1'),'RGBA')
        for r in (512,128,32): 
            q=np.asarray(small.resize((r,r),Image.BOX).resize(i.size,Image.BILINEAR),'f4'); f=q[...,:3]/np.maximum(q[...,3:]/255,1e-3); c=np.where(al>.35,c,np.where(q[...,3:]>6,f,c)) if r==512 else np.where((al<=.35)&(c.sum(2,keepdims=True)<9),f,c)
        Image.fromarray(np.clip(np.concatenate([c,al*255],2),0,255).astype('u1'),'RGBA').resize((1024,1024),Image.LANCZOS).save(f'{OUT}/people/{n}_h.webp',quality=86,alpha_quality=95,method=5)
    return bool(h)
def one(n):
    hair=tex(n); o={'id':n,'sex':'f' if 'Female' in n else 'm','hair':hair,'lod':[]}
    for tag in ('','_1','_2'):
        z=np.load(f'out/{n}{tag}.npz'); mats=[str(m) for m in z['mats']]; uv=z['uv'].copy(); t=z['t']; m=z['m']; V=z['v']
        side=np.zeros(len(V),'i4'); [side.__setitem__(t[m==i].ravel(),{'body':0,'head':1}.get(k,2)) for i,k in enumerate(mats)]
        out=((uv<-.01)|(uv>1.01)).any(1); uv=np.where(out[:,None],uv%1,np.clip(uv,0,1)); uv[:,0]=np.where(side==0,uv[:,0]*.5,np.where(side==1,.5+uv[:,0]*.5,uv[:,0]))
        op=t[np.isin(m,[i for i,k in enumerate(mats) if k in('body','head')])]; ha=t[np.isin(m,[i for i,k in enumerate(mats) if k=='opacity'])]
        w=np.round(z['w']*255).astype('i4'); w[:,0]+=255-w.sum(1); L=dict(n=len(V),p=b64(np.round(V*8000).astype('<i2')),nr=b64(np.round(z['n']*127).astype('i1')),uv=b64(np.round(uv*65535).astype('<u2')),j=b64(z['j'].astype('u1')),w=b64(w.astype('u1')),t=b64(op.astype('<u2')),th=b64(ha.astype('<u2')),s=b64(side.astype('u1')))
        if not tag:
            ks=[k[3:] for k in z.files if k.startswith('mo_')]; D=np.stack([z['mo_'+k] for k in ks],1); on=np.where((np.abs(D)>1e-4).any((1,2)))[0]; L['mk']=ks; L['mi']=b64(on.astype('<u2')); L['m']=b64(np.round(D[on]*30000).clip(-32767,32767).astype('<i2'))
        o['lod'].append(L)
    json.dump(o,open(f'{OUT}/people/{n}.json','w')); return n,hair,[l['n'] for l in o['lod']],len(on),int(out.sum()),{f.split('/')[-1][len(n):]:os.path.getsize(f)//1000 for f in glob.glob(f'{OUT}/people/{n}*') if f[len(f'{OUT}/people/{n}'):][:1] in '._'}
def clips():
    J={'fps':15,**rig,'rest':{},'clips':{}}
    for s,b in (('m','Male_Adult_08'),('f','Female_Adult_09')):
        z=np.load(f'out/{b}.npz'); R,P=z['R'],z['P']; par=rig['parent']; J['rest'][s]={'off':[[round(float(x),5) for x in (P[i] if par[i]<0 else R[par[i]].T@(P[i]-P[par[i]]))] for i in range(len(par))],'pos':P.round(5).tolist(),'rot':R.reshape(-1,9).round(6).tolist()}
    for f in sorted(glob.glob('out/clip_*.npz')):
        n=os.path.basename(f)[5:-4]; z=np.load(f); q=z['q'].astype('f4'); h=z['h'].astype('f4'); once=any(k in n for k in('sit_down','stand_up','wave','stretch','thoughtful')); T=len(q); fade=0; J['clips'][n]=e={}
        if 'walk' in n:
            e['speed']=round(float(np.linalg.norm(h[-1,[0,2]]-h[0,[0,2]])/((T-1)/15)),3); d=(h[-1]-h[0])*[1,0,1]; h=h-np.linspace(0,1,T)[:,None]*d; h[:,[0,2]]-=h[:,[0,2]].mean(0); q=q[:-1];h=h[:-1]
        elif not once:
            T=min(T-14,15*(15 if 'talk' in n or 'neutral_01' in n else 11)); F=12; a=np.linspace(0,1,F+2)[1:-1,None,None]; q=q[:T+F].copy(); h=h[:T+F].copy(); A,B=q[T:T+F],q[:F].copy(); s=np.sign((A*B).sum(2,keepdims=True)); s[s==0]=1; q[:F]=A*(1-a)+B*s*a; h[:F]=h[T:T+F]*(1-a[:,0])+h[:F]*a[:,0]; q=q[:T];h=h[:T]
        q=q/np.linalg.norm(q,axis=2,keepdims=True); e.update(n=len(q),once=once,q=b64(np.round(q*32767).astype('<i2')),h=b64(np.round(h*8000).astype('<i2')))
    json.dump(J,open(OUT+'/people/moves.json','w')); return 'moves',{k:(v['n'],v.get('speed')) for k,v in J['clips'].items()},os.path.getsize(OUT+'/people/moves.json')//1000
if __name__=='__main__':
    ns=[os.path.basename(f)[:-11] for f in glob.glob('dl/rb/Assets/Avatars/*/*/Export/*_facial.fbx')]
    with Pool(8) as p: [print(r) for r in p.imap_unordered(one,ns)]
    print(clips()); print(round(sum(os.path.getsize(f) for f in glob.glob(OUT+'/people/*'))/1e6,1),'MB')
