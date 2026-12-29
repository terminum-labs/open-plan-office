# lays the modules out as a row and lights them. needs HOUR, BAYS
import bpy,math,json
J=json.load(open(f'{R}/office.json')); H,D,BAY,LW,RW=J['h'],J['d'],J['bay'],J['lw'],J['rw']; S=bpy.context.scene; LEN=LW+BAYS*BAY+RW
LK={'two':dict(sun=5.5,col=(1,.93,.84),el=50,az=-28,sky=(.55,.72,1),sk=1.4,win=150,sl=95,pen=14,wc=(.82,.9,1)),'gold':dict(sun=11,col=(1,.64,.34),el=27,az=-38,sky=(.62,.7,.92),sk=.8,win=95,sl=45,pen=30,wc=(1,.87,.74)),'dusk':dict(sun=0,col=(1,.6,.3),el=10,az=0,sky=(.2,.3,.62),sk=.3,win=20,sl=9,pen=62,wc=(.42,.55,1))}[HOUR]
def off(m,i=0): return {'L':0,'M':LW+i*BAY,'R':LW+BAYS*BAY}[m]
for m in 'MRL':
    for q in 'AB':
        o=bpy.data.objects[m+q]; o.location.x=off(m,MAIN if m=='M' else 0)
        if m=='M':
            for i in range(BAYS):
                if i!=MAIN: c=bpy.data.objects.new(f'M{q}{i}',o.data); c.location.x=off('M',i); S.collection.objects.link(c)
wd=bpy.data.worlds.new('w'); S.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(*LK['sky'],1); wd.node_tree.nodes['Background'].inputs[1].default_value=LK['sk']
def lamp(kind,loc,rot,e,col,**k):
    l=bpy.data.lights.new('l',kind); l.energy=e; l.color=col; [setattr(l,a,b) for a,b in k.items()]; o=bpy.data.objects.new('l',l); S.collection.objects.link(o); o.location=loc; o.rotation_euler=rot; o.visible_camera=False; o.visible_glossy=False; return o
if LK['sun']: lamp('SUN',(0,0,9),(math.radians(90-LK['el']),0,math.radians(180+LK['az'])),LK['sun'],LK['col'],angle=math.radians(.9)).rotation_euler=(math.radians(-(90-LK['el'])),0,math.radians(LK['az']))
wx=[2,6]+[LW+2+i*BAY for i in range(BAYS)]+[LW+BAYS*BAY+2]
for x in wx:
    lamp('AREA',(x,D+.5,2),(math.radians(-90),0,0),LK['win'],LK['wc'],shape='RECTANGLE',size=3.3,size_y=3.1)
    lamp('AREA',(x,-3.9,H+.45),(0,0,0),LK['sl'],LK['wc'],shape='RECTANGLE',size=2.1,size_y=1.6)
for m,p in J['bulbs']:
    for i in range(BAYS if m=='M' else 1): lamp('POINT',(p[0]+off(m,i),p[1],p[2]-.14),(0,0,0),LK['pen'],(1,.72,.45),shadow_soft_size=.13)
for x in (-1.6,): lamp('AREA',(x,-1,2.8),(0,0,0),35,(1,.8,.6),shape='RECTANGLE',size=1.5,size_y=1)
for n in list(bpy.data.materials): # globes let their own bulb out
    if n.name.startswith('modern_ceiling_lamp_01:') and n.use_nodes:
        b=n.node_tree.nodes.get('Principled BSDF'); print('LAMP',n.name)
pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices(); [setattr(d,'use',d.type=='METAL') for d in pr.devices]
S.render.engine='CYCLES'; S.cycles.device='GPU'; S.cycles.max_bounces=10; S.cycles.diffuse_bounces=8; S.cycles.sample_clamp_indirect=4
