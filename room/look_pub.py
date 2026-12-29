import bpy,sys,os,math
from mathutils import Vector
R=os.path.dirname(os.path.abspath(bpy.data.filepath)); A=sys.argv[sys.argv.index('--')+1:]; exec(open(R+'/light_pub.py').read())
S.cycles.samples=int(A[0]); S.cycles.use_denoising=True; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=1.0; S.render.resolution_x,S.render.resolution_y=1200,640
im=bpy.data.images.load(R+'/../bb/work/film/stills/pubvc0.png'); bpy.ops.mesh.primitive_plane_add(size=1); v=bpy.context.object; v.scale=(60,45,1); v.rotation_euler=(math.radians(90),0,math.radians(180)); v.location=(0,D+24,1.95); m=bpy.data.materials.new('v'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); i=t.nodes.new('ShaderNodeTexImage'); i.image=im; o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(i.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],o.inputs[0]); e.inputs[1].default_value=.6; v.data.materials.append(m); v.visible_diffuse=False; v.visible_shadow=False
V={'a':((-4.6,2.9,1.6),(2.2,-2.0,1.15),20),'b':((4.2,1.45,1.2),(-1.5,.6,1.15),18),'c':((-1.2,-.4,1.6),(6,1.5,1.0),20),'d':((2.6,-1.0,1.6),(-6,.3,1.1),20),'e':((.2,-.6,1.5),(1.2,4.2,1.5),18)}
for k in A[1:]:
    p,q,f=V[k]; c=bpy.data.cameras.new(k); c.lens=f; c.clip_end=300; o=bpy.data.objects.new(k,c); S.collection.objects.link(o); o.location=p; o.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler(); S.camera=o; S.render.filepath=f'{R}/look_pub_{k}.png'; bpy.ops.render.render(write_still=True); print('LOOK',k)
