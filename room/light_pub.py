# lights the pub: lamps, fire, dusk through the windows. always evening
import bpy,math,json
J=json.load(open(f'{R}/pub.json')); W,D,H=J['w'],J['d'],J['h']; S=bpy.context.scene
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.2,.3,.62,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.3
def lamp(kind,loc,rot,e,col,**k):
    l=bpy.data.lights.new('l',kind); l.energy=e; l.color=col; [setattr(l,a,b) for a,b in k.items()]; o=bpy.data.objects.new('l',l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.visible_camera=False; o.visible_glossy=False; return o
for x in(-1.75,.95,3.75): lamp('AREA',(x,D+.5,1.8),(math.radians(-90),0,0),20,(.62,.72,1),shape='RECTANGLE',size=2,size_y=1.6)
for _,p,r in J['bulbs']:
    small=r>.047; lamp('POINT',(p[0],p[1],p[2]+(.0 if small else -.055)),(0,0,0),34 if small else 78,(1,.66,.36),shadow_soft_size=.05)
f=J['fire']; lamp('AREA',(f[0]-.08,f[1],f[2]+.22),(0,math.radians(90),0),95,(1,.42,.14),shape='RECTANGLE',size=.5,size_y=.75); lamp('POINT',(f[0],f[1],f[2]+.12),(0,0,0),24,(1,.38,.11),shadow_soft_size=.12)
b=J['bar']; lamp('AREA',((b[0]+b[1])/2,-D+.36,2.22),(0,0,0),34,(1,.74,.45),shape='RECTANGLE',size=b[1]-b[0]-.3,size_y=.06)
for x in(-3.2,3.2): lamp('AREA',(x,.4,1.9),(math.pi,0,0),44,(1,.76,.52),shape='RECTANGLE',size=6,size_y=5.6) # bounce off the ceiling
T=J['table']; lamp('POINT',(T[0]-.16,T[1]-.02,.9),(0,0,0),1.2,(1,.55,.22),shadow_soft_size=.02)
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',d.type=='METAL') for d in pr.devices]
S.render.engine='CYCLES'; S.cycles.device='GPU'; S.cycles.max_bounces=10; S.cycles.diffuse_bounces=8; S.cycles.sample_clamp_indirect=4
