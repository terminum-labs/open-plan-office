# Blender: one Rocketbox person or a set of movements -> plain numbers for the page. y up, facing -z, metres.
import bpy,sys,os,json,glob,math
import numpy as np
from mathutils import Matrix,Quaternion,Vector
A=sys.argv[sys.argv.index('--')+1:]; HERE=os.path.dirname(os.path.abspath(__file__)); D=HERE+'/dl/rb/Assets/'
K=['Pelvis','Spine','Spine1','Spine2','Neck','Head','REye','LEye']+[f'{s} {b}' for s in 'LR' for b in ('Clavicle','UpperArm','Forearm','Hand')]+[f'{s} Finger{f}{j}' for s in 'LR' for f in range(5) for j in ('','1','2')]+[f'{s} {b}' for s in 'LR' for b in ('Thigh','Calf','Foot','Toe0')]
PAR={'Pelvis':None,'Spine':'Pelvis','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck','REye':'Head','LEye':'Head'}
for s in 'LR':
    PAR.update({f'{s} Clavicle':'Neck',f'{s} UpperArm':f'{s} Clavicle',f'{s} Forearm':f'{s} UpperArm',f'{s} Hand':f'{s} Forearm',f'{s} Thigh':'Spine',f'{s} Calf':f'{s} Thigh',f'{s} Foot':f'{s} Calf',f'{s} Toe0':f'{s} Foot'})
    for f in range(5): PAR[f'{s} Finger{f}']=f'{s} Hand';PAR[f'{s} Finger{f}1']=f'{s} Finger{f}';PAR[f'{s} Finger{f}2']=f'{s} Finger{f}1'
PI=[-1 if PAR[k] is None else K.index(PAR[k]) for k in K]
C=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)
def load(f):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f,use_anim=True); bpy.context.view_layer.update()
    return next(o for o in bpy.data.objects if o.type=='ARMATURE')
def norm(M):  # rotation part without scale
    return M/np.linalg.norm(M,axis=0,keepdims=True)
def turn(a): c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def q(R):
    t=Matrix(R.tolist()).to_quaternion(); return [t.x,t.y,t.z,t.w]
def facing(P): # angle that turns the hips to face -z
    r=P[K.index('R Thigh')]-P[K.index('L Thigh')]; return math.atan2(r[2],r[0])
if A[0]=='body':
    f=A[1]; name=os.path.basename(f).replace('_facial.fbx',''); a=load(f); W=np.array(a.matrix_world)
    G=[W@np.array(a.data.bones['Bip01 '+k].matrix_local) for k in K]; P=np.array([C@g[:3,3] for g in G]); R=[C@norm(g[:3,:3]) for g in G]
    T=turn(facing(P)); P=P@T.T; R=[T@r for r in R]; root=np.array([P[0][0],0,P[0][2]]); 
    o=next(o for o in bpy.data.objects if o.type=='MESH'); me=o.data; MW=np.array(o.matrix_world); [setattr(m,'show_viewport',False) for m in o.modifiers]
    n=len(me.vertices); co=np.empty(n*3,'f4'); sk=me.shape_keys
    (sk.key_blocks['Basis'].data if sk else me.vertices).foreach_get('co',co); co=co.reshape(-1,3)
    tr=lambda v,p=True:(((v@MW[:3,:3].T)+(MW[:3,3] if p else 0))@C.T)@T.T
    V=tr(co)-root; P=P-root; V[:,1]-=V[:,1].min()*0
    # skin weights: the face follows the head; mouths move with shapes instead
    gi={g.index:g.name.replace('Bip01 ','') for g in o.vertex_groups}; w=np.zeros((n,len(K)),'f4')
    for v in me.vertices:
        for g in v.groups:
            k=gi.get(g.group,''); w[v.index][K.index(k) if k in K else 5]+=g.weight
    top=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,top,1); ww/=np.maximum(ww.sum(1,keepdims=True),1e-6)
    want={'aa':['AA_VI_10_aa'],'E':['AA_VI_11_E'],'O':['AA_VI_13_O'],'U':['AA_VI_14_U'],'PP':['AA_VI_01_PP'],'SS':['AA_VI_07_SS'],'blink':['AK_09_EyeBlinkLeft','AK_10_EyeBlinkRight'],'smile':['AK_44_MouthSmileLeft','AK_45_MouthSmileRight'],'brow':['AK_03_BrowInnerUp','AK_04_BrowOuterUpLeft','AK_05_BrowOuterUpRight'],'frown':['AK_01_BrowDownLeft','AK_02_BrowDownRight']}
    MO={}
    for k,l in want.items():
        d=np.zeros((n,3),'f4')
        for s in l:
            z=np.empty(n*3,'f4'); sk.key_blocks[s].data.foreach_get('co',z); d+=z.reshape(-1,3)-co
        MO[k]=tr(d,False)
    def ex(me,V,w4,j4,MO,tag):
        me.calc_loop_triangles(); T3=me.loop_triangles; nl=len(me.loops); vi=np.empty(nl,'i4'); me.loops.foreach_get('vertex_index',vi); uv=np.empty(nl*2,'f4'); me.uv_layers[0].data.foreach_get('uv',uv); no=np.empty(nl*3,'f4'); me.corner_normals.foreach_get('vector',no); no=tr(no.reshape(-1,3),False); no/=np.maximum(np.linalg.norm(no,axis=1,keepdims=True),1e-9)
        tl=np.empty(len(T3)*3,'i4'); T3.foreach_get('loops',tl); tm=np.empty(len(T3),'i4'); T3.foreach_get('material_index',tm); mats=[m.name.split('_')[-1].split('.')[0] for m in me.materials]
        lm=np.zeros(nl,'i4'); lm[tl]=np.repeat(tm,3); key=np.concatenate([vi[:,None],np.round(uv.reshape(-1,2)*8192).astype('i4'),np.round(no*60).astype('i4'),lm[:,None]],1); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
        np.savez(HERE+f'/out/{name}{tag}.npz',v=V[vi[first]],n=no[first],uv=uv.reshape(-1,2)[first],j=j4[vi[first]],w=w4[vi[first]],t=inv[tl].reshape(-1,3),m=tm,mats=np.array(mats),P=P,R=np.array(R),**{'mo_'+k:d[vi[first]] for k,d in MO.items()}); return len(first),len(T3)
    first,T3,mats=range(len(co)),range(ex(me,V,ww,top,MO,'')[1]),[m.name for m in me.materials]
    for tag,ra in (('_1',.36),('_2',.1)):
        bpy.context.view_layer.objects.active=o; o2=o.copy(); o2.data=o.data.copy(); bpy.context.scene.collection.objects.link(o2); o2.shape_key_clear() if o2.data.shape_keys else None
        [o2.modifiers.remove(m) for m in list(o2.modifiers)]; d=o2.modifiers.new('d','DECIMATE'); d.ratio=ra; me2=bpy.data.meshes.new_from_object(o2.evaluated_get(bpy.context.evaluated_depsgraph_get())); c2=np.empty(len(me2.vertices)*3,'f4'); me2.vertices.foreach_get('co',c2); c2=c2.reshape(-1,3)
        near=np.array([np.argmin(((co-x)**2).sum(1)) for x in c2]); print('LOD',name,tag,ex(me2,tr(c2)-root,ww[near],top[near],{},tag))
    print('BODY',name,'points',len(first),'tris',len(T3),mats,'height',V[:,1].min().round(3),V[:,1].max().round(3),'hips',P[0].round(3),'eyes z',P[6].round(3),'nose z',V[:,2].min().round(3))
else:
    for f in A[1:]:
        name=os.path.basename(f).replace('.max.fbx','').replace(' ','_'); a=load(f); sc=bpy.context.scene; f0,f1=[int(v) for v in a.animation_data.action.frame_range]; pb=a.pose.bones; Q=[];H=[];F=[]
        miss=[k for k in K if 'Bip01 '+k not in pb]
        rest=[np.array(a.matrix_world)@np.array(a.data.bones['Bip01 '+k].matrix_local) if k not in miss else None for k in K]
        n=min(f1-f0,30*26)
        for fr in range(f0,f0+n+1,2):
            sc.frame_set(fr); W=np.array(a.matrix_world); G=[W@np.array(pb['Bip01 '+k].matrix) if k not in miss else None for k in K]
            P=np.array([C@g[:3,3] if g is not None else [0,0,0] for g in G]); R=[C@norm(g[:3,:3]) if g is not None else None for g in G]
            for i,k in enumerate(K):
                if R[i] is None: R[i]=R[PI[i]]
            F.append(facing(P)); Q.append(R); H.append(P)
        H=np.array(H); ref=-1 if 'sit_down' in name else 0; fa=F[ref] if '_down_' in name or 'stand_up' in name else math.atan2(np.mean(np.sin(F)),np.mean(np.cos(F))); T=turn(fa); H=H-np.array([H[ref,0,0],0,H[ref,0,2]]); H=H@T.T; Q=np.array(Q); Q=np.einsum('ij,tbjk->tbik',T,Q)
        L=np.empty((len(Q),len(K),4),'f4')
        for t in range(len(Q)):
            for i in range(len(K)): L[t,i]=q(Q[t,i] if PI[i]<0 else Q[t,PI[i]].T@Q[t,i])
            if t: s=np.sign((L[t]*L[t-1]).sum(1)); s[s==0]=1; L[t]*=s[:,None]
        # limb directions seen from their own bone, to compare skeletons
        off={k:(Q[0,PI[i]].T@(H[0,i]-H[0,PI[i]])).round(3).tolist() for i,k in enumerate(K) if PI[i]>=0 and k in('L Forearm','L Hand','R Calf','R Foot','Head')}
        np.savez(HERE+f'/out/clip_{name}.npz',q=L,h=H[:,0],lf=H[:,K.index('L Foot')],rf=H[:,K.index('R Foot')],lh=H[:,K.index('L Hand')],rh=H[:,K.index('R Hand')])
        print('CLIP',name,len(L),'at 15/s','hips',H[0,0].round(3),H[-1,0].round(3),'missing',miss,'off',off,'face',round(fa,2))
json.dump({'bones':K,'parent':PI},open(HERE+'/out/rig.json','w'))
