# blender -b office.blend -P bake2.py -- <hour> <map samples> <corner samples> <map size>
import bpy,sys,os,time
import numpy as np
R=os.path.dirname(os.path.abspath(bpy.data.filepath)); A=sys.argv[sys.argv.index('--')+1:]; HOUR=A[0]; BAYS=3; MAIN=1; exec(open(R+'/light2.py').read()); os.makedirs(R+'/raw',exist_ok=True)
S.cycles.use_denoising=True; b=S.render.bake; b.use_clear=True; b.margin=5; b.use_pass_color=False; b.use_pass_direct=b.use_pass_indirect=True
for m in bpy.data.materials: # metal takes no diffuse light, so it would be stored as black; what is wanted here is the light that falls on it
    for q in (m.node_tree.nodes if m.node_tree else []):
        if q.type=='BSDF_PRINCIPLED':
            for l in list(q.inputs['Metallic'].links): m.node_tree.links.remove(l)
            q.inputs['Metallic'].default_value=0
for k in (A[4].split(',') if len(A)>4 else ('MA','LA','RA','MB','LB','RB')):
    t0=time.time(); o=bpy.data.objects[k]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    if k[1]=='A':
        n=int(A[3]); S.cycles.samples=int(A[1]); b.target='IMAGE_TEXTURES'; o.data.uv_layers.active=o.data.uv_layers['lm']; im=bpy.data.images.new('bk',n,n,float_buffer=True,alpha=False); im.colorspace_settings.name='Non-Color'
        for m in o.data.materials: q=m.node_tree.nodes.new('ShaderNodeTexImage'); q.image=im; q.name='bk'; m.node_tree.nodes.active=q
        bpy.ops.object.bake(type='DIFFUSE'); a=np.empty(n*n*4,'f4'); im.pixels.foreach_get(a); a=a.reshape(n,n,4)[::-1,:,:3]
        for m in o.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes['bk'])
    else:
        S.cycles.samples=int(A[2]); b.target='VERTEX_COLORS'; c=o.data.color_attributes.new('bk','FLOAT_COLOR','CORNER'); o.data.color_attributes.active_color=c; bpy.ops.object.bake(type='DIFFUSE'); a=np.empty(len(c.data)*4,'f4'); c.data.foreach_get('color',a); a=a.reshape(-1,4)[:,:3]; o.data.color_attributes.remove(c)
    np.save(f'{R}/raw/{k}_{HOUR}.npy',a.astype('f2')); print('BAKED',k,HOUR,a.shape,round(time.time()-t0,1),'s mean',a.mean(tuple(range(a.ndim-1))).round(2),'p99',np.percentile(a,99).round(2),'dark',(a.sum(-1)<.004).mean().round(3),flush=True)
