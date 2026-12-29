# blender: modules -> plain arrays, grouped by picture set
import bpy,json,os,sys
import numpy as np
R=os.path.dirname(os.path.abspath(bpy.data.filepath)); J=json.load(open(R+'/office.json')); SP=J['mat']; names=list(SP)
grp=lambda n: ('m:'+n if 'model' in SP[n] else (SP[n]['tex'] or 'flat'))
for k in (sys.argv[-1].split(',') if '--' in sys.argv else ('MA','LA','RA','MB','LB','RB')):
    o=bpy.data.objects[k]; me=o.data; nl=len(me.loops); g=lambda c,a,n,t='f4':(lambda z:(c.foreach_get(a,z),z)[1])(np.empty(n,t))
    vi=g(me.loops,'vertex_index',nl,'i4'); co=g(me.vertices,'co',len(me.vertices)*3).reshape(-1,3); no=g(me.corner_normals,'vector',nl*3).reshape(-1,3); uv=g(me.uv_layers['uv'].data,'uv',nl*2).reshape(-1,2); me.calc_loop_triangles(); T=me.loop_triangles; tl=g(T,'loops',len(T)*3,'i4').reshape(-1,3); tm=g(T,'material_index',len(T),'i4')
    lm=g(me.uv_layers['lm'].data,'uv',nl*2).reshape(-1,2) if k[1]=='A' else None
    mats=[m.name if m.name in SP else m.name.rsplit('.',1)[0] for m in me.materials]; out={'groups':[]}
    for G in dict.fromkeys(grp(m) for m in mats):
        ids=[i for i,m in enumerate(mats) if grp(m)==G]; t=tl[np.isin(tm,ids)]; mi=np.repeat(tm[np.isin(tm,ids)],3); L=t.ravel()
        key=np.concatenate([vi[L][:,None],np.round(uv[L]*4096).astype('i8'),np.round(no[L]*40).astype('i8'),mi[:,None]]+([np.round(lm[L]*16384).astype('i8')] if lm is not None else []),1)
        _,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); l=L[f]; i=len(out['groups']); out['groups'].append(G); tile=SP[mats[ids[0]]]['tile']
        out[f'{i}_p']=co[vi[l]]; out[f'{i}_n']=no[l]; out[f'{i}_uv']=uv[l]/tile; out[f'{i}_m']=np.array([names.index(mats[x]) for x in mi[f]],'i4'); out[f'{i}_t']=inv.reshape(-1,3); out[f'{i}_l']=L; out[f'{i}_inv']=inv
        if lm is not None: out[f'{i}_lm']=lm[l]
    np.savez(f'{R}/raw/geo_{k}.npz',**out); print('GEO',k,[(g,len(out[f'{i}_p']),len(out[f'{i}_t'])) for i,g in enumerate(out['groups'])])
