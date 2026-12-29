# light in the air, for the people: small cubes on a grid, six directions each, with and without the direct sun
import bpy,bmesh,sys,os,json
import numpy as np
R=os.path.dirname(os.path.abspath(bpy.data.filepath)); HOUR=sys.argv[sys.argv.index('--')+1]; BAYS=3; MAIN=1; exec(open(R+'/light2.py').read())
xs=np.arange(.5,LW+3*BAY+RW,1.0); ys=np.arange(-6.5,7,1.0); zs=[.35,1.0,1.65]; b=bmesh.new()
for x in xs:
    for y in ys:
        for z in zs: r=bmesh.ops.create_cube(b,size=.03); bmesh.ops.translate(b,vec=(x,y,z),verts=r['verts'])
me=bpy.data.meshes.new('p'); b.to_mesh(me); o=bpy.data.objects.new('p',me); S.collection.objects.link(o); m=bpy.data.materials.new('p'); m.use_nodes=True; me.materials.append(m); c=me.color_attributes.new('bk','FLOAT_COLOR','CORNER'); me.color_attributes.active_color=c; o.visible_shadow=False; o.visible_diffuse=False; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bk=S.render.bake; bk.target='VERTEX_COLORS'; bk.use_pass_color=False
n=np.empty(len(me.polygons)*3,'f4'); me.polygons.foreach_get('normal',n); n=n.reshape(-1,6,3)
def go(ind,spp): S.cycles.samples=spp; bk.use_pass_direct=True; bk.use_pass_indirect=ind; bpy.ops.object.bake(type='DIFFUSE'); a=np.empty(len(c.data)*4,'f4'); c.data.foreach_get('color',a); return a.reshape(len(n),6,4,4)[...,:3].mean(2)
A=go(True,2048); B=0
if LK['sun']:
    for l in bpy.data.objects:
        if l.type=='LIGHT' and l.data.type!='SUN': l.hide_render=True
    wd.node_tree.nodes['Background'].inputs[1].default_value=0; B=go(False,256)
# order: +x -x +y -y +z -z of the page (x, z up -> y, -y -> z)
page=np.stack([n[...,0],n[...,2],-n[...,1]],-1); D=np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]); ix=np.argmax(np.einsum('pfc,dc->pdf',page,D),2); V=np.take_along_axis(np.maximum(A-B,0),ix[...,None],1); np.save(f'{R}/raw/probe_{HOUR}.npy',V.reshape(len(xs),len(ys),len(zs),6,3)); print('PROBE',HOUR,V.shape,V.mean((0,1)).round(2),'dark',(V.sum((1,2))<.05).mean())
