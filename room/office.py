# The office: an entrance end (L), a ten-desk bay (M, repeated by the page), and a brick end (R). blender -b --factory-startup -P office.py
import bpy,bmesh,os,json,math,random,glob
import numpy as np
from mathutils import Vector,Matrix
R=os.path.dirname(os.path.abspath(__file__)); random.seed(11); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
H,D,BAY,LW,RW=4.0,7.0,4.0,8.0,4.0; pi=math.pi; rad=math.radians
TEX={'oak':(f'{R}/dl/ph/laminate_floor_02/Diffuse.jpg',2.0),'brick':(f'{R}/dl/ph/brick_wall_001/Diffuse.jpg',1.55),'plaster':(f'{R}/dl/ph/painted_plaster_wall/Diffuse.jpg',2.0),'concrete':(f'{R}/dl/ph/concrete_wall_008/Diffuse.jpg',4.0),'weave':(None,.4)}
for p in ('p1','p2','p3'): TEX[p]=(f'{R}/art/{p}.png',1)
SPEC={}; MAT={}
def mat(n,col=(1,1,1),rough=.6,metal=0,tex=None,nor=0,glow=0):
    SPEC[n]=dict(col=col,rough=rough,metal=metal,tex=tex,nor=nor,glow=glow,tile=TEX[tex][1] if tex else 1); m=MAT[n]=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if tex and TEX[tex][0]:
        i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(TEX[tex][0],check_existing=True); u=t.nodes.new('ShaderNodeUVMap'); u.uv_map='uv'; k=t.nodes.new('ShaderNodeVectorMath'); k.operation='SCALE'; k.inputs['Scale'].default_value=1/TEX[tex][1]; x=t.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(*col,1)
        t.links.new(u.outputs[0],k.inputs[0]); t.links.new(k.outputs[0],i.inputs[0]); t.links.new(i.outputs[0],x.inputs[6]); t.links.new(x.outputs[2],b.inputs['Base Color'])
    if glow: b.inputs['Emission Color'].default_value=(*col,1); b.inputs['Emission Strength'].default_value=0
    return m
mat('floor',(1.02,.97,.92),.5,tex='oak',nor=1); mat('desk',(1.22,1.12,1.0),.45,tex='oak',nor=.5); mat('joinery',(.95,.86,.76),.5,tex='oak',nor=.6); mat('brick',(.95,1.0,1.0),.9,tex='brick',nor=1.4); mat('plaster',(1.52,1.62,1.62),.9,tex='plaster',nor=.7); mat('ceiling',(1.9,2.0,2.35),.9,tex='concrete',nor=1); mat('white',(.8,.8,.78),.45); mat('steel',(.035,.037,.04),.45); mat('blacktop',(.02,.02,.022),.5); mat('screenback',(.05,.052,.056),.4); mat('alu',(.68,.69,.7),.32,1); mat('zinc',(.55,.57,.59),.42,1)
mat('chairfab',(.10,.115,.13),.95,tex='weave',nor=1); mat('chairfab2',(.36,.15,.09),.95,tex='weave',nor=1); mat('rug',(.44,.40,.34),1,tex='weave',nor=1.6); mat('rugedge',(.2,.19,.18),1); mat('pad',(.09,.1,.11),.9,tex='weave',nor=.6); mat('key',(.72,.72,.71),.55); mat('keydark',(.06,.06,.065),.5); mat('rubber',(.02,.02,.02),.8)
mat('cream',(.72,.66,.56),.35); mat('clay',(.5,.2,.12),.5); mat('navy',(.06,.1,.17),.4); mat('sage',(.24,.31,.24),.5); mat('paper',(.86,.84,.8),.85); mat('kitchen',(.115,.16,.155),.5); mat('stone',(.62,.6,.57),.3); mat('cable',(.025,.025,.027),.6); mat('red',(.5,.05,.035),.45); mat('coffee',(.03,.015,.01),.2); mat('p1',tex='p1',rough=.8); mat('p2',tex='p2',rough=.8); mat('p3',tex='p3',rough=.8); mat('board',(.9,.91,.91),.18); mat('cork',(.42,.27,.15),.95); mat('note1',(.85,.68,.2),.9); mat('note2',(.75,.38,.28),.9); mat('note3',(.38,.6,.62),.9)
MODE='A'; MOD='M'; OBJ={}
def reg(o): OBJ.setdefault((MOD,MODE),[]).append(o); return o
def link(me): o=bpy.data.objects.new('o',me); S.collection.objects.link(o); return o
def uvs(b,long=None):
    u=b.loops.layers.uv.new('uv'); lo=[min(v.co[i] for v in b.verts) for i in range(3)]; hi=[max(v.co[i] for v in b.verts) for i in range(3)]; ex=[hi[i]-lo[i] for i in range(3)]
    j=[random.random()*3 for _ in range(2)] if long is None else [0,0]
    for f in b.faces:
        n=[abs(c) for c in f.normal]; k=n.index(max(n)); a,c=[i for i in range(3) if i!=k]
        if long is None and ex[c]>ex[a]: a,c=c,a
        for l in f.loops: l[u].uv=(l.vert.co[a]+j[0],l.vert.co[c]+j[1])
def fin(b,m,loc=(0,0,0),rot=(0,0,0),par=None,smooth=False,uv=True,world=False):
    if uv: uvs(b,True if world else None)
    me=bpy.data.meshes.new('m'); b.to_mesh(me); b.free(); me.materials.append(MAT[m]); 
    if smooth: me.shade_smooth()
    o=link(me); o.matrix_world=(par or Matrix())@Matrix.Translation(loc)@Matrix.Rotation(rot[2],4,'Z')@Matrix.Rotation(rot[1],4,'Y')@Matrix.Rotation(rot[0],4,'X'); return reg(o)
def box(w,d,h,m,x,y,z,par=None,bev=.003,seg=2,rot=(0,0,0),world=False):
    b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(w,d,h),verts=b.verts)
    if world: bmesh.ops.translate(b,vec=(x,y,z),verts=b.verts); b.normal_update(); return fin(b,m,par=par,world=True)
    if bev: bmesh.ops.bevel(b,geom=b.edges[:],offset=min(bev,min(w,d,h)*.45),segments=seg,affect='EDGES',profile=.5)
    b.normal_update(); return fin(b,m,(x,y,z),rot,par,bev>.012)
def cyl(r1,r2,h,m,x,y,z,par=None,n=24,rot=(0,0,0),cap=True):
    b=bmesh.new(); bmesh.ops.create_cone(b,cap_ends=cap,segments=n,radius1=r1,radius2=r2,depth=h); b.normal_update(); o=fin(b,m,(x,y,z),rot,par,True); o.data.set_sharp_from_angle(angle=rad(38)); return o
def lathe(prof,m,x,y,z,par=None,n=32):
    b=bmesh.new(); V=[[b.verts.new((r*math.cos(2*pi*k/n),r*math.sin(2*pi*k/n),h)) for k in range(n)] for r,h in prof]
    for a,c in zip(V,V[1:]):
        for k in range(n): b.faces.new((a[k],a[(k+1)%n],c[(k+1)%n],c[k]))
    b.normal_update(); o=fin(b,m,(x,y,z),par=par,smooth=True); o.data.set_sharp_from_angle(angle=rad(45)); return o
def tube(pts,r,m,par=None,cyc=False,res=3,seg=8):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; c.resolution_u=seg; c.use_fill_caps=True; s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for q,v in zip(s.bezier_points,pts): q.co=v; q.handle_left_type=q.handle_right_type='AUTO'
    s.use_cyclic_u=cyc; o=link(c); me=bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o); b=bmesh.new(); b.from_mesh(me); 
    for l in b.loops.layers.uv[:]: b.loops.layers.uv.remove(l)
    b.normal_update(); return fin(b,m,par=par,smooth=True)
def sheet(f,nu,nv,m,par=None,thick=.0,uvk=1):  # a curved surface from a formula
    b=bmesh.new(); u=b.loops.layers.uv.new('uv'); V=[[b.verts.new(f(i/nu,j/nv)) for j in range(nv+1)] for i in range(nu+1)]
    for i in range(nu):
        for j in range(nv):
            q=b.faces.new((V[i][j],V[i+1][j],V[i+1][j+1],V[i][j+1]))
            for l,(a,c) in zip(q.loops,((i,j),(i+1,j),(i+1,j+1),(i,j+1))): l[u].uv=(a/nu*uvk,c/nv*uvk)
    b.normal_update(); o=fin(b,m,par=par,smooth=True,uv=False)
    if thick: q=o.modifiers.new('s','SOLIDIFY'); q.thickness=thick; q.offset=0; bake_mods(o)
    return o
def bake_mods(o):
    d=bpy.context.evaluated_depsgraph_get(); d.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(d)); o.modifiers.clear(); o.data=me
def at(x,y,z=0,yaw=0,k=1): return Matrix.Translation((x,y,z))@Matrix.Rotation(rad(yaw),4,'Z')@Matrix.Scale(k,4)
# ---- photographed models
LIB={}
def lib(n,ratio=1,parts=None,tag=''):
    key=n+tag
    if key in LIB: return LIB[key]
    f=glob.glob(f'{R}/dl/ph/{n}/*.gltf')[0]; g=json.load(open(f)); old=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new=[o for o in bpy.data.objects if o not in old]; bpy.context.view_layer.update(); out=[]
    im=lambda t:os.path.join(os.path.dirname(f),g['images'][g['textures'][t['index']].get('source',g['textures'][t['index']].get('extensions',{}).get('EXT_texture_webp',{}).get('source',0))]['uri']) if t else None
    for m in g['materials']:
        q=m.get('pbrMetallicRoughness',{}); nm=f"{n}:{m['name']}"
        for b in bpy.data.materials:
            if b.name.split('.')[0]==m['name'].split('.')[0] and b.name not in MAT and not b.name.startswith(n+':'): b.name=nm
        if nm in bpy.data.materials and nm not in MAT: MAT[nm]=bpy.data.materials[nm]; SPEC[nm]=dict(model=n,base=im(q.get('baseColorTexture')),mr=im(q.get('metallicRoughnessTexture')),normal=im(m.get('normalTexture')),col=q.get('baseColorFactor',[1,1,1,1])[:3],rough=q.get('roughnessFactor',1),metal=q.get('metallicFactor',1),alpha=m.get('alphaMode','OPAQUE')!='OPAQUE',tile=1,tex=None,nor=1,glow=0)
    for o in new:
        if o.type!='MESH' or (parts and not any(p in o.name for p in parts)): continue
        me=o.data.copy(); me.transform(o.matrix_world); 
        if ratio<1:
            t=link(me); q=t.modifiers.new('d','DECIMATE'); q.ratio=ratio; bake_mods(t); me=t.data; bpy.data.objects.remove(t)
        while len(me.uv_layers)>1: me.uv_layers.remove(me.uv_layers[-1])
        me.uv_layers[0].name='uv'; out.append(me)
    for o in new: bpy.data.objects.remove(o)
    lo=Vector([min(v.co[i] for me in out for v in me.vertices) for i in range(3)]); hi=Vector([max(v.co[i] for me in out for v in me.vertices) for i in range(3)]); c=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
    for me in out: me.transform(Matrix.Translation(-c))
    print('LIB',key,'tris',sum(len(me.polygons) for me in out)); LIB[key]=out; return out
def model(n,x,y,z=0,yaw=0,k=1,ratio=1,parts=None,tag='',par=None,M=None):
    for me in lib(n,ratio,parts,tag):
        o=link(me.copy()); o.matrix_world=(par or Matrix())@(M or at(x,y,z,yaw,k)); reg(o)

# ---------- pieces ----------
def chair(x,y,yaw,fab='chairfab',par=None):  # faces +y at yaw 0
    g=(par or Matrix())@at(x,y,0,yaw)
    for k in range(5):
        a=k*2*pi/5+.3; q=g@Matrix.Rotation(a,4,'Z'); sheet(lambda u,v:((.03+.27*u),(v-.5)*(.052-.022*u)*1.0,.108-.04*u+.012*math.sin(pi*v)),6,4,'alu',q,.014)
        for s in (-1,1): cyl(.027,.027,.017,'rubber',.3,s*.014,.027,q,14,(pi/2,0,0))
        box(.03,.02,.03,'blacktop',.3,0,.045,q,.006)
    cyl(.026,.026,.16,'blacktop',0,0,.17,g,16); cyl(.017,.017,.16,'alu',0,0,.32,g,14); box(.24,.2,.05,'blacktop',0,-.02,.405,g,.015,3); tube([(.1,-.02,.4),(.2,-.02,.395),(.24,-.02,.39)],.005,'alu',g)
    def seat(u,v): a,b=u*2-1,v*2-1; e=max(abs(a),abs(b)); r=1-.09*(a*a*b*b)*1.6; return (a*.25*r,b*.235*r+.02,.485-.045*max(0,(e-.72)/.28)**2-.02*max(0,b-.6)+.008*a*a)
    sheet(seat,16,16,fab,g,.0,1.3); 
    def under(u,v): a,b=u*2-1,1-v*2; r=1-.09*(a*a*b*b)*1.6; return (a*.25*r,b*.235*r+.02,.43+.012*max(abs(a),abs(b)))
    sheet(under,10,10,'blacktop',g)
    def back(u,v): a=u*2-1; w=.225-.03*v-.02*(1-v)**3; z=.56+.46*v; return (a*w,-.235-.05*math.sin(v*2.4)*.9-.06*v+.045*a*a,z)
    sheet(back,12,14,fab,g,.012,1.2)
    e=[back(0,v/6) for v in range(7)]+[back(u/4,1) for u in range(1,4)]+[back(1,1-v/6) for v in range(7)]+[back(1-u/4,0) for u in range(1,4)]; tube(e,.011,'blacktop',g,True,2,3)
    tube([(0,-.1,.4),(0,-.25,.42),(0,-.35,.55),(0,-.34,.78)],.019,'blacktop',g,res=3); tube([(-.17,-.285,.76),(0,-.335,.74),(.17,-.285,.76)],.011,'blacktop',g)
    for s in (-1,1): tube([(s*.14,-.05,.405),(s*.27,-.05,.42),(s*.285,-.04,.56),(s*.285,-.03,.665)],.013,'blacktop',g); box(.075,.25,.024,'blacktop',s*.285,.02,.675,g,.011,4)
SCREENS=[];SEATS=[];BULBS=[]
def monitor(x,y,yaw,par,w=.61,h=.352,z=1.115):
    g=par@at(x,y,0,yaw); box(w,.016,h,'screenback',0,.004,z,g,.004,2); box(w*.5,.03,h*.45,'screenback',0,.02,z-.02,g,.012,3); tube([(0,.035,z-.02),(0,.1,z-.05),(0,.13,z-.12),(0,.13,.76)],.013,'alu',g); box(.09,.11,.012,'alu',0,.12,.753,g,.004)
    p=g@Vector((0,-.0085,z)); n=(g.to_3x3()@Vector((0,-1,0))); SCREENS.append((MOD,[p.x,p.y,p.z],math.atan2(n.y,n.x),w-.012,h-.012)); tube([(0,.035,z-.05),(.02,.16,z-.2),(.03,.2,.8),(.02,.24,.7)],.0032,'cable',g,res=1,seg=5)
def keyboard(x,y,yaw,par,m='key',body='alu'):
    g=par@at(x,y,.7475,yaw); box(.30 if m=='key' else .44,.118 if m=='key' else .13,.008,body,0,0,.004,g,.003); n=15 if m=='key' else 21; w=(.29 if m=='key' else .43)/n
    for r in range(5):
        i=0
        while i<n:
            L=6 if r==0 and i==4 else 2 if (i in (0,n-2) and r in(1,2,3)) else 1; box(w*L-.0025,.0185,.0045,m,(i+L/2-n/2)*w,-.044+r*.0215,.0098,g,.0012,1); i+=L
def mouse(x,y,yaw,par,m='key'):
    b=bmesh.new(); bmesh.ops.create_uvsphere(b,u_segments=16,v_segments=10,radius=1); [setattr(v.co,'z',max(v.co.z,-.15)) for v in b.verts]; bmesh.ops.scale(b,vec=(.031,.055,.026),verts=b.verts); b.normal_update(); fin(b,m,(x,y,.753),(0,0,rad(yaw)),par,True)
def mug(x,y,m,par,z=.747,yaw=0):
    g=par@at(x,y,z,yaw); lathe([(0,.004),(.036,.0),(.039,.006),(.04,.09),(.0385,.093),(.0365,.09),(.0355,.012),(0,.01)],m,0,0,0,g,28); cyl(.0355,.0355,.001,'coffee',0,0,.074,g,24); tube([(.039,0,.073),(.066,0,.066),(.066,0,.032),(.039,0,.022)],.0052,m,g,seg=6)
def bottle(x,y,m,par,z=.747): lathe([(0,0),(.034,.002),(.036,.02),(.036,.17),(.03,.195),(.02,.205),(.02,.235),(.0,.237)],m,x,y,z,par,24)
def books(x,y,par,z=.747,n=3,yaw=10):
    h=z
    for k in range(n): t=random.uniform(.014,.028); w,d=random.uniform(.15,.19),random.uniform(.21,.25); g=par@at(x,y,h+t/2,yaw+random.uniform(-8,8)); c=random.choice(['clay','navy','sage','cream','blacktop']); box(w,d,.0022,c,0,0,t/2,g,.001,1); box(w,d,.0022,c,0,0,-t/2,g,.001,1); box(.003,d,t,c,-w/2,0,0,g,.001,1); box(w-.006,d-.007,t-.003,'paper',.001,0,0,g,.0,1); h+=t+.003
def phones(x,y,par,z=.747): g=par@at(x,y,z,random.uniform(0,360)); tube([(-.075,0,.03),(-.07,0,.1),(0,0,.155),(.07,0,.1),(.075,0,.03)],.007,'blacktop',g); [cyl(.036,.036,.028,'blacktop',s*.075,0,.04,g,20,(0,pi/2,0)) for s in (-1,1)]
def shelfbooks(x,y0,y1,z,par,axis='y'):
    y=y0
    while y<y1:
        w=random.uniform(.016,.042); h=random.uniform(.19,.27); d=random.uniform(.14,.19); c=random.choice(['clay','navy','sage','cream','blacktop','paper','chairfab2','cork','kitchen']); (box(d,w,h,c,x,y+w/2,z+h/2,par,.002,1) if axis=='y' else box(w,d,h,c,y+w/2,x,z+h/2,par,.002,1)); y+=w+.0012
def pendant(x,y,z=2.55):
    model('modern_ceiling_lamp_01',x,y,z,0,1,.5); cyl(.004,.004,H-z-.9,'blacktop',x,y,(H+z+.9)/2,n=8); BULBS.append((MOD,[x,y,z+.17]))

# ---------- the shell ----------
def shell(x0,w,wins):  # x0..x0+w; window middles
    global MODE; MODE='A'; X=x0+w/2
    box(w,2*D,.1,'floor',X,0,-.05,world=True)
    sill,top,ww=.42,3.55,3.3; pier=(BAY-ww)/2; y=D+.2
    box(w,.4,sill,'plaster',X,y,sill/2,world=True); box(w,.4,H-top,'plaster',X,y,(H+top)/2,world=True); box(w,.3,H,'plaster',X,-D-.15,H/2,world=True)
    e=x0
    for cx in wins+[None]:
        a=cx-ww/2 if cx else x0+w; box(a-e,.4,top-sill,'plaster',(a+e)/2,y,(top+sill)/2,world=True); e=cx+ww/2 if cx else e
    for cx in wins:
        MODE='A'; box(ww+.04,.5,.045,'joinery',cx,D+.08,sill+.022,bev=.006); h=top-sill; cz=(top+sill)/2; yy=D+.24
        for s in (-1,1): box(.07,.08,h,'steel',cx+s*(ww/2-.035),yy,cz); box(ww,.08,.07,'steel',cx,yy,cz+s*(h/2-.035))
        for k in (-1,0,1): box(.036,.065,h,'steel',cx+k*ww/4,yy,cz)
        for z in (.36,.7): box(ww,.065,.036,'steel',cx,yy,sill+h*z)
        for s in (-1,1): box(.02,.03,.12,'alu',cx+s*.05,yy-.05,sill+h*.5)
        MODE='B'
        for k in range(26): 
            xx=cx-1.25+k*.1; tube([(xx,D-.1,.07),(xx,D-.1,.2),(xx,D-.1,.33)],.02,'white',res=2,seg=2); tube([(xx,D-.045,.07),(xx,D-.045,.2),(xx,D-.045,.33)],.02,'white',res=2,seg=2)
        for z in (.07,.33): box(2.6,.09,.035,'white',cx,D-.072,z,bev=.014,seg=3)
        for s in (-1,1): tube([(cx+s*1.36,D-.07,.0),(cx+s*1.36,D-.07,.05),(cx+s*1.3,D-.07,.07)],.01,'alu')
    # ceiling with a skylight
    MODE='A'; sx=[c for c in wins]; sw,sd,sy=2.2,1.7,-3.9
    box(w,D+.0+(sy-sd/2),.35,'ceiling',X,(-D+sy-sd/2)/2,H+.175,world=True); box(w,D-(sy+sd/2),.35,'ceiling',X,(D+sy+sd/2)/2,H+.175,world=True); e=x0
    for cx in sx+[None]:
        a=cx-sw/2 if cx else x0+w; box(a-e,sd,.35,'ceiling',(a+e)/2,sy,H+.175,world=True); e=cx+sw/2 if cx else e
    for cx in sx:
        for s in (-1,1): box(.05,sd,.1,'steel',cx+s*(sw/2-.025),sy,H+.32); box(sw,.05,.1,'steel',cx,sy+s*(sd/2-.025),H+.32)
        for k in (-1,1): box(.035,sd,.07,'steel',cx+k*sw/6,sy,H+.32)
    # skirting, duct, cable tray, pipes
    box(w,.018,.13,'plaster',X,-D+.009,.065,bev=0); MODE='B'
    b=bmesh.new(); bmesh.ops.create_cone(b,cap_ends=False,segments=28,radius1=.19,radius2=.19,depth=w); b.normal_update(); fin(b,'zinc',(X,-1.95,H-.42),(0,pi/2,0),None,True)
    for k in range(int(w)): cyl(.2,.2,.025,'zinc',x0+.5+k,-1.95,H-.42,n=28,rot=(0,pi/2,0),cap=False); box(.03,.006,.24,'zinc',x0+.5+k,-1.95,H-.11,bev=0)
    for s in (-1,1): box(w,.012,.05,'zinc',X,-2.75+s*.13,H-.33,bev=0)
    for k in range(int(w*4)): box(.02,.26,.012,'zinc',x0+.125+k*.25,-2.75,H-.35,bev=0)
    for k in range(5): tube([(x0,-2.84+k*.045,H-.335+.012*(k%2)),(x0+w,-2.84+k*.045,H-.335+.012*(k%2))],.009,'cable',res=1,seg=1)
    for y,r,m in ((1.1,.021,'red'),(4.9,.014,'zinc')): tube([(x0,y,H-.12),(x0+w,y,H-.12)],r,m,res=2,seg=1)
    for cx in wins: cyl(.012,.02,.07,'alu',cx+1.2,1.1,H-.17,n=10)
def beam(x):  # a steel I beam across the floor
    global MODE; MODE='A'; box(.18,2*D,.016,'steel',x,0,H-.008,bev=0); box(.18,2*D,.018,'steel',x,0,H-.29,bev=0); box(.014,2*D,.28,'steel',x,0,H-.15,bev=0)
def frame(x,y,z,w,h,m,yaw):
    global MODE; q=MODE; MODE='B'; g=at(x,y,z,yaw)
    for s in (-1,1): box(.022,.03,h,'joinery',s*(w/2-.011),0,0,g,.002,1); box(w,.03,.022,'joinery',0,0,s*(h/2-.011),g,.002,1)
    b=bmesh.new(); u=b.loops.layers.uv.new('uv'); V=[b.verts.new(p) for p in ((-w/2,-.006,-h/2),(w/2,-.006,-h/2),(w/2,-.006,h/2),(-w/2,-.006,h/2))]; f=b.faces.new(V); [setattr(l[u],'uv',c) for l,c in zip(f.loops,((0,0),(1,0),(1,1),(0,1)))]; b.normal_update(); fin(b,m,par=g,uv=False); MODE=q

# ---------- M: ten desks ----------
MOD='M'; shell(0,BAY,[2.0]); beam(0)
YS=[4.35,2.9,1.45,0,-1.45]; G=at(2.0,0); MODE='A'
for y in YS:
    for s in (-1,1): box(.79,1.44,.028,'desk',s*.4,y,.733,G,.003,2)
for y in (5.0,3.62,2.17,.72,-.73,-2.1):
    for s in (-1,1): box(.05,.05,.69,'steel',s*.72,y,.36,G); 
    box(1.45,.05,.05,'steel',0,y,.69,G); box(1.5,.07,.02,'steel',0,y,.01,G)
box(.05,7.1,.04,'steel',.0,1.45,.7,G); MODE='B'; box(.3,6.9,.05,'zinc',0,1.45,.6,G,.004)
def desk(i,y,s,v):  # one place to work; s: side
    global MODE; g=G@at(0,y,0,-90 if s<0 else 90); MODE='B'  # local: person sits at -y side looking +y
    SEATS.append([2.0+s*1.06,y,s]); chair(0,-1.10,random.uniform(-7,7),'chairfab2' if v in(3,) else 'chairfab',g); monitor(0,-.2,0,g); 
    box(.8,.33,.003,'pad',.04,-.56,.7485,g,.001,1); keyboard(-.02,-.56,0,g,*(('key','alu') if v%2 else ('keydark','blacktop'))); mouse(.29,-.56,random.uniform(-10,10),g,'key' if v%2 else 'keydark')
    if v==0: mug(.42,-.36,'cream',g,yaw=70); model('office_notepads',-.42,-.5,.749,8,1,1,['a4_a','a4_stack'],'a',g@at(-.42,-.5,.749,8,.55)) if 0 else books(-.5,-.42,g,n=2); 
    if v==1: bottle(.5,-.33,'sage',g); model('potted_plant_04',0,0,M=g@at(-.52,-.28,.747,40,.8),ratio=.5); 
    if v==2: model('desk_lamp_arm_01',0,0,M=g@at(-.55,-.12,.745,150,.8),ratio=.16); mug(.45,-.45,'clay',g,yaw=20); box(.15,.21,.012,'blacktop',-.42,-.6,.754,g,.003)
    if v==3: phones(.5,-.38,g); books(-.52,-.45,g,n=3,yaw=-12)
    if v==4: model('stationery_supplies',0,0,M=g@at(.48,-.3,.747,20,1),parts=['cup','pen_blue','pencil_used'],tag='c') if 0 else mug(.5,-.36,'navy',g,yaw=130); box(.3,.21,.012,'alu',-.46,-.5,.753,g@at(0,0,0,0),.004); box(.3,.006,.2,'alu',-.46,-.39,.85,g,.003)
    if v in(0,3): box(.36,.5,.5,'white',.47,-.3,.36,g,.006); [box(.34,.004,.145,'white',.47,-.553,.2+k*.16,g,.002) for k in range(3)]
    tube([(.0,-.05,.72),(.1,-.02,.5),(.18,.0,.3),(.2,-.02,.02)],.005,'cable',g,res=1,seg=5)
for i,(y,(a,b)) in enumerate(zip(YS,((0,2),(3,1),(4,0),(1,3),(2,4)))): desk(i,y,-1,a); desk(i,y,1,b)
for y in (4.0,1.45,-1.1): pendant(2.0,y)
# the back: a long low cupboard, books, plants, prints
MODE='A'; box(3.5,.44,.04,'desk',2,-D+.25,.86,bev=.004); 
for k in range(6): box(.572,.42,.74,'joinery',2-1.445+k*.578,-D+.24,.47,bev=.003)
box(3.4,.36,.1,'blacktop',2,-D+.22,.05,bev=0); MODE='B'
for k in range(6): box(.012,.012,.12,'blacktop',2-1.445+k*.578+(.22 if k%2==0 else -.22),-D+.455,.7)
model('book_encyclopedia_set_01',1.05,-D+.24,.88,180,1,.05); model('potted_plant_02',2.9,-D+.27,.88,30,.62,.22); model('ceramic_vase_01',2.15,-D+.25,.88,0,.8,.3); books(1.75,-D+.27,Matrix(),.88,4)
MODE='A'; box(2.3,.03,1.15,'cork',2.0,-D+.02,1.95,bev=.003); MODE='B'
for s in (-1,1): box(.03,.045,1.2,'joinery',2+s*1.16,-D+.025,1.95); box(2.35,.045,.03,'joinery',2,-D+.025,1.95+s*.59)
for k in range(17): w=random.choice(((.076,.076),(.076,.076),(.15,.21),(.21,.15),(.1,.15))); box(w[0],.002,w[1],random.choice(('note1','note2','note3','paper','paper','p1')) if w[0]<.1 else 'paper',2+random.uniform(-.95,.95),-D+.038+k*.0002,1.95+random.uniform(-.42,.42),None,0,1,(0,rad(random.uniform(-5,5)),0))
for x in (.6,3.4): box(.15,.012,.085,'white',x,-D+.006,.3 if x<1 else 1.15,bev=.003)
lathe([(0,0),(.12,.0),(.14,.32),(.135,.32),(.116,.012),(0,.012)],'steel',3.72,-2.6,0)

# ---------- L: entrance, lounge, kitchen, table ----------
MOD='L'; shell(0,LW,[2.0,6.0]); beam(4.0); beam(8.0) if 0 else None
MODE='A'; dy=-1.0; dw=1.9; dh=2.45  # way in, on the left wall
box(.3,D-(dy+dw/2),H,'plaster',-.15,(D+dy+dw/2)/2,H/2,world=True); box(.3,D+(dy-dw/2),H,'plaster',-.15,(-D+dy-dw/2)/2,H/2,world=True); box(.3,dw,H-dh,'plaster',-.15,dy,(H+dh)/2,world=True)
for s in (-1,1): box(.12,.06,dh,'steel',-.08,dy+s*(dw/2-.03),dh/2)
box(.12,dw,.06,'steel',-.08,dy,dh-.03); box(.05,.06,dh,'steel',-.08,dy,dh/2)
for s in (-1,1):
    for z in (.05,1.0,1.72,dh-.08): box(.045,dw/2-.06,.045,'steel',-.08,dy+s*dw/4,z)
    tube([(-.05,dy+s*.09,.95),(0,dy+s*.09,.97),(0,dy+s*.09,1.33),(-.05,dy+s*.09,1.35)],.011,'alu')
box(2.6,dw+.9,.1,'floor',-1.6,dy,-.05,world=True); box(2.6,.1,2.9,'plaster',-1.6,dy-dw/2-.45,1.45,world=True); box(2.6,.1,2.9,'plaster',-1.6,dy+dw/2+.45,1.45,world=True); box(.1,dw+1,2.9,'brick',-2.95,dy,1.45,world=True); box(2.7,dw+1,.1,'ceiling',-1.6,dy,2.92,world=True); box(1.5,.9,.012,'rugedge',.95,dy,.006,bev=.002)
# lounge by the first window
box(3.3,2.5,.016,'rug',2.2,4.75,.008,bev=.004); MODE='B'; model('mid_century_lounge_chair',1.2,5.55,0,-140,1,.8); model('mid_century_lounge_chair',1.1,4.0,0,-55,1,.8); model('sofa_02',3.35,4.75,0,-90,1.08); model('modern_coffee_table_01',2.2,4.75,0,3,.95); books(2.25,4.95,Matrix(),.372,3); mug(2.1,4.5,'cream',Matrix(),.372); model('potted_plant_01',.55,6.35,0,20,1.25,.16); model('potted_plant_02',3.75,6.35,0,80,1.05,.3)
for x,y in ((2.2,4.75),): pendant(x,y,2.35)
frame(.02,4.8,1.75,1.25,.9,'p3',90); frame(.02,3.55,1.75,.62,.84,'p1',90); model('wall_clock',0,0,M=at(.03,-1.0,2.95,90,1.2))
WALL=[.075,1.55,1.5,2.0,1.12]; box(2.06,.05,1.18,'blacktop',.03,1.55,1.5,Matrix(),.008,3) if 0 else box(.05,2.06,1.18,'blacktop',.035,1.55,1.5,None,.008,3)
frame(.02,-3.3,1.75,.75,1.02,'p2',90); model('potted_plant_01',.55,-2.55,0,140,1.5,.16); model('mid_century_lounge_chair',.8,-4.2,0,-70,1,.8); model('drawer_cabinet',.32,-5.6,0,90,.95,.3); model('potted_plant_02',.4,.2,0,250,.95,.3)
# the meeting room: glass on three sides round the big table, steel frame, a door that stands open, a screen for notes
TY=4.25; WY=1.5; GX=(4.05,7.95); GH=3.72; GLASS=[]; MODE='A'
def post(x,y,z0=0,z1=GH,w=.045): box(w,w,z1-z0,'steel',x,y,(z0+z1)/2,bev=.004)
fx=[GX[0],4.42,5.52,6.33,7.14,GX[1]]; sy=[WY,2.6,3.7,4.8,5.9,6.96]
for x in fx: post(x,WY)
for x in GX:
    for y in sy[1:]: post(x,y)
    for z in (.03,2.5,GH-.02): box(.045,sy[-1]-WY,.05,'steel',x,(WY+sy[-1])/2,z,bev=.004)
for z in (2.5,GH-.02): box(GX[1]-GX[0],.045,.05,'steel',sum(GX)/2,WY,z,bev=.004)
for a,b_ in ((fx[0],fx[1]),(fx[2],fx[5])): box(b_-a,.045,.05,'steel',(a+b_)/2,WY,.03,bev=.004)
box(.035,1.06,.05,'steel',fx[1]+.01,WY+.56,.04,bev=.003); box(.035,1.06,.05,'steel',fx[1]+.01,WY+.56,2.45,bev=.003); [box(.035,.035,2.45,'steel',fx[1]+.01,WY+q,1.245,bev=.003) for q in (.04,1.08)]
tube([(fx[1]+.01,WY+1.0,.95),(fx[1]+.07,WY+1.0,.97),(fx[1]+.07,WY+1.0,1.38),(fx[1]+.01,WY+1.0,1.4)],.011,'alu')
for i in range(5):
    if i!=1: GLASS.append([fx[i],WY,fx[i+1],WY,.05,2.48])
    GLASS.append([fx[i],WY,fx[i+1],WY,2.52,GH-.04])
for x in GX:
    for a,b_ in zip(sy,sy[1:]): GLASS.append([x,a,x,b_,.05,2.48]); GLASS.append([x,a,x,b_,2.52,GH-.04])
GLASS.append([fx[1]+.01,WY+.05,fx[1]+.01,WY+1.07,.06,2.43])
box(3.3,4.7,.014,'rug',5.98,TY+.1,.007,bev=.004)
bq=at(7.28,6.12,0,-38); box(1.34,.035,.78,'blacktop',0,0,1.5,bq,.006,3); [box(.05,.05,1.5,'steel',q*.3,.06,.78,bq,.004) for q in (-1,1)]; [box(.05,.6,.03,'steel',q*.3,.06,.03,bq,.004) for q in (-1,1)]; box(.6,.03,.04,'steel',0,.06,.55,bq,.004)
_p=bq@Vector((0,-.0195,1.5)); _n=bq.to_3x3()@Vector((0,-1,0)); BOARD=[_p.x,_p.y,_p.z,math.atan2(_n.y,_n.x),1.3,.74]
# table for a group
T=at(5.95,TY); MODE='A'
def oval(u,v): a=u*2*pi; c,s=math.cos(a),math.sin(a); k=2.6; return (abs(c)**(2/k)*(1 if c>0 else -1)*.62*v,abs(s)**(2/k)*(1 if s>0 else -1)*1.45*v,.745)
b=bmesh.new(); ring=[b.verts.new(oval(i/64,1)) for i in range(64)]; f=b.faces.new(ring); e=bmesh.ops.extrude_face_region(b,geom=[f]); bmesh.ops.translate(b,vec=(0,0,-.035),verts=[v for v in e['geom'] if isinstance(v,bmesh.types.BMVert)]); b.normal_update(); bmesh.ops.recalc_face_normals(b,faces=b.faces); fin(b,'desk',par=T)
for s in (-1,1): 
    for q in (-1,1): tube([(q*.42,s*1.12,.71),(q*.46,s*1.2,.35),(q*.5,s*1.27,.0)],.02,'steel',T)
    box(.86,.05,.03,'steel',0,s*1.12,.695,T)
MODE='B'; TS=[]
for i,(x,y,a) in enumerate(((-.98,.8,-90),(.98,.8,90),(-.98,-.0,-90),(.98,-.0,90),(-.98,-.8,-90),(.98,-.8,90),(0,1.86,180),(0,-1.95,0))): chair(x,y,a,'chairfab2' if i%3==0 else 'chairfab',T); TS.append([5.95+x*1.0,TY+y,2 if y>1.5 else 0 if y<-1.5 else -1 if x<0 else 1])
mug(-.3,.62,'cream',T); mug(.32,-.3,'clay',T); model('potted_plant_04',0,0,M=T@at(0,.05,.745,0,1.1),ratio=.5); books(.1,-.7,T,n=2); pendant(5.95,TY-.6,2.3); pendant(5.95,TY+.6,2.3)
# kitchen on the back wall
MODE='A'; K=at(5.6,-D+.32); box(3.9,.64,.04,'stone',0,0,.92,K,.003); box(3.8,.54,.1,'blacktop',0,-.03,.05,K,0)
for k in range(6): box(.638,.6,.79,'kitchen',-1.62+k*.648,0,.5,K,.003)
box(3.9,.012,.55,'white',0,-.31,1.215,K,0); box(2.6,.24,.035,'joinery',.3,-.19,1.72,K,.003); box(2.6,.24,.035,'joinery',.3,-.19,2.1,K,.003); box(.7,.66,2.05,'kitchen',2.32,.02,1.025,K,.004)
MODE='B'
for k in range(6): box(.14,.012,.012,'alu',-1.62+k*.648,.31,.84,K)
box(.014,.02,.6,'alu',2.05,.36,1.3,K)
for i in range(9): mug(-.75+i*.2,-.17,('cream','white','clay','sage')[i%4],K,1.738,random.uniform(-40,40)); 
for i in range(7): bottle(-.6+i*.17,-.19,('cream','clay','stone','navy')[i%4],K,2.118) if i%2 else lathe([(0,0),(.05,.0),(.055,.13),(.05,.15),(0,.152)],('cream','sage','stone')[i%3],-.6+i*.17,-.19,2.118,K)
box(.46,.42,.36,'alu',-1.2,-.02,1.12,K,.02,4); box(.4,.02,.1,'blacktop',-1.2,.195,1.22,K,.004); box(.42,.24,.02,'blacktop',-1.2,.26,.955,K,.004); [cyl(.03,.026,.05,'blacktop',-1.2+s*.1,.25,1.11,K,20) for s in (-1,1)]; [tube([(-1.2+s*.1,.25,1.1),(-1.2+s*.1,.38,1.09)],.011,'blacktop',K) for s in (-1,1)]; [mug(-1.35+i*.1,-.02,'white',K,1.3) for i in range(4)]; cyl(.07,.05,.16,'blacktop',-.8,-.05,1.02,K); cyl(.06,.075,.18,'cream',-.8,-.05,1.19,K,28)
box(.5,.38,.01,'alu',.5,.02,.942,K,.004); tube([(.5,-.2,.94),(.5,-.2,1.2),(.5,-.12,1.27),(.5,-.03,1.2),(.5,-.03,1.17)],.012,'alu',K); model('potted_plant_02',0,0,M=K@at(1.45,-.03,.94,60,.5),ratio=.22); model('ceramic_vase_01',0,0,M=K@at(1.05,-.05,.94,0,.7),ratio=.3)
for x in (4.6,5.9,7.2): pendant(x,-5.6,2.4)
# coats and a bench by the door
MODE='A'; box(1.7,.36,.045,'desk',1.15,-D+.35,.45,bev=.005); 
for s in (-1,1): box(.04,.32,.43,'steel',1.15+s*.75,-D+.35,.215)
MODE='B'; box(1.7,.025,.1,'joinery',1.15,-D+.02,1.7)
for k in range(6): cyl(.012,.012,.08,'blacktop',.45+k*.28,-D+.06,1.7,n=12,rot=(pi/2,0,0))
def coat(x,m,L,w=.21,lean=0):
    """hangs from its loop: shoulders, folds that deepen towards the hem, two sleeves and a collar"""
    y0=-D+.135
    def body(u,v):
        a=-u*2*pi; k=min(1,v/.94); sh=min(1,k/.13); W=(.055+(w-.055)*math.sin(sh*pi/2))*(1+.16*k); d=(.045+.03*sh)*(1+.25*k); fo=1+(.05+.10*k)*math.sin(a*6+x*9)*k+.04*math.sin(a*11+x*5)*k; c,q=math.cos(a),math.sin(a)
        slit=1-.22*math.exp(-((a+pi*1.5)/.07)**2)*min(1,k*4)
        if v>.94: t=(v-.94)/.06; W*=1-t; d*=1-t
        z=1.69-.035*(1-abs(c))*(1-sh)-k*L-.05*abs(c)*sh*(1-k)
        return (x+c*W*fo+lean*k*.05,y0+q*d*fo*slit,z)
    sheet(body,72,34,m,uvk=3)
    for s in (-1,1):
        def arm(u,v):
            a=-u*2*pi; k=min(1,v/.95); r=(.062-.016*k)*(1+.06*math.sin(k*19+x*7)+.05*math.sin(a*3+k*6)); 
            if v>.95: r*=1-(v-.95)/.05
            if k<.1: r*=.55+.45*k/.1
            return (x+s*(w*(.60+.50*min(1,k/.2)**.6)+.02*k)+math.cos(a)*r*.86+lean*k*.04,y0+.012+.045*k+math.sin(a)*r*.92,1.645-.02*k-k*L*.66)
        sheet(arm,22,26,m,uvk=1.6)
    def collar(u,v): a=-u*2*pi; r=1+.35*v; return (x+math.cos(a)*.062*r,y0+.004+math.sin(a)*.046*r,1.70-.055*v+.02*math.sin(a)*-1)
    sheet(collar,28,5,m,thick=.012)
    for s in (-1,1):
        def lapel(u,v): t=v; return (x+s*(.012+u*.062*math.sin(pi*min(1,.25+t*.75))),y0+.088+.022*t-.018*u,1.655-.27*t-.03*u)
        sheet(lapel,5,10,m,thick=.007)
    for k in range(3): cyl(.0095,.0095,.005,'blacktop',x+.03,y0+.106+.004*k,1.36-k*.13,None,14,(pi/2,0,0))
    tube([(x+.002,y0+.098,1.40),(x+.004,y0+.112,1.2),(x+.002,y0+.118,1.70-L*.93)],.0028,'blacktop'); tube([(x-.012,y0-.03,1.69),(x,y0-.05,1.725),(x+.012,y0-.03,1.69)],.003,m)
coat(.73,'navy',.93,.2); coat(1.29,'cork',1.02,.215,.6); coat(1.85,'chairfab',.84,.195,-.4); box(.34,.14,.3,'chairfab2',1.5,-D+.35,.62,None,.05,4)

# a high table to stand round, between the kitchen and the desks
HT=at(5.2,-3.1); MODE='A'; box(2.8,.88,.045,'desk',0,0,1.0275,HT,.005)
for s in (-1,1):
    for q in (-1,1): box(.05,.05,1.0,'steel',s*1.22,q*.33,.5,HT,.004)
    box(.05,.66,.05,'steel',s*1.22,0,.98,HT,.004); box(.05,.66,.04,'steel',s*1.22,0,.22,HT,.004)
box(2.4,.05,.04,'steel',0,0,.22,HT,.004); box(2.4,.05,.05,'steel',0,0,.98,HT,.004)
MODE='B'
def stool(x,y,yaw,par):
    g=par@at(x,y,0,yaw); lathe([(0,.674),(.12,.674),(.17,.682),(.176,.698),(.172,.710),(.155,.712),(.09,.702),(0,.700)],'joinery',0,0,0,g,36); lathe([(0,.662),(.1,.662),(.1,.674),(0,.674)],'steel',0,0,0,g,24)
    for k in range(4): a=pi/4+k*pi/2; c,q=math.cos(a),math.sin(a); tube([(c*.09,q*.09,.668),(c*.14,q*.14,.4),(c*.2,q*.2,.008)],.0115,'steel',g); cyl(.016,.016,.012,'rubber',c*.2,q*.2,.006,g,12)
    tube([(math.cos(t*pi/4)*.166,math.sin(t*pi/4)*.166,.26) for t in range(8)],.009,'steel',g,True)
for x,y,a in ((-.9,.6,12),(.02,.66,40),(.88,.57,75),(1.72,.05,20)): stool(x,y,a,HT)
Z=1.05; lathe([(0,0),(.065,.0),(.12,.036),(.148,.084),(.142,.085),(.115,.045),(.06,.012),(0,.012)],'cream',-.12,.04,Z,HT,44)
for i,(x,y,z,m) in enumerate(((-.17,.02,.062,'red'),(-.08,-.01,.06,'sage'),(-.12,.10,.062,'red'),(-.11,.045,.112,'sage'))): lathe([(0,.008),(.014,.0),(.028,.012),(.036,.034),(.033,.052),(.018,.064),(.006,.058),(0,.055)],m,x,y,Z+z-.034,HT,22); cyl(.0016,.0016,.02,'blacktop',x,y,Z+z+.03,HT,6,(.2,.1*i,0))
model('potted_plant_04',0,0,M=HT@at(.62,.08,Z,30,1.25),ratio=.5); mug(-.72,-.2,'clay',HT,Z,30); mug(.3,.24,'cream',HT,Z,200); books(-.98,.18,HT,Z,3,12)
box(.29,.38,.006,'paper',1.05,-.12,Z+.003,HT@Matrix.Rotation(.0,4,'Z'),.001,1); box(.27,.36,.004,'paper',1.055,-.115,Z+.008,HT,.001,1)
pendant(4.5,-3.1,2.45); pendant(5.9,-3.1,2.45)

# ---------- R: brick end ----------
MOD='R'; shell(0,RW,[2.0]); beam(0); MODE='A'; box(.3,2*D,H,'brick',RW+.15,0,H/2,world=True)
MODE='B'
for i,(y,z0) in enumerate(((-3.6,0),(-1.2,0),(1.2,0))):
    g=at(RW-.21,y,0,90)
    MODE='A'
    for z in (.12,.55,.98,1.41,1.84,2.27): box(2.3,.34,.03,'joinery',0,0,z,g,.002)
    MODE='B'
    for x in (-1.14,0,1.14):
        for q in (-.15,.15): box(.022,.022,2.35,'steel',x,q,1.175,g,.001,1)
    for z in (.12,.55,.98,1.41,1.84):
        for x0,x1 in ((-1.1,-.05),(.05,1.1)):
            r=random.random()
            if r<.72: a=x0+random.uniform(0,.1); shelfbooks(0,a,a+random.uniform(.45,.98),z+.015,g,'x')
            elif r<.86: model('potted_plant_04',0,0,M=g@at((x0+x1)/2,0,z+.015,random.uniform(0,360),1.1),ratio=.5); lathe([(0,0),(.05,.0),(.09,.08),(.06,.17),(.035,.2),(0,.2)],random.choice(('cream','clay','sage')),(x0+x1)/2+.3,0,z+.015,g)
            else: books((x0+x1)/2,0,g,z+.015,5)
model('potted_plant_02',0,0,M=at(RW-.25,-1.7,2.285,10,.55),ratio=.22); model('ceramic_vase_01',0,0,M=at(RW-.22,1.9,2.285,0,.9),ratio=.3)
MODE='A'; box(2.4,2.6,.016,'rug',2.2,4.6,.008,bev=.004); MODE='B'; model('mid_century_lounge_chair',2.9,5.3,0,130,1,.8); model('mid_century_lounge_chair',3.0,3.8,0,60,1,.8); model('modern_coffee_table_01',1.8,4.6,0,0,.8); model('potted_plant_01',3.45,6.4,0,100,1.35,.16); books(1.8,4.75,Matrix(),.32,3); pendant(2.2,4.6,2.35)
MODE='A'; box(1.6,.03,1.1,'board',1.6,-D+.02,1.65,bev=.004); MODE='B'; [box(.02,.04,1.12,'alu',1.6+s*.81,-D+.02,1.65) for s in(-1,1)]; [box(1.64,.04,.02,'alu',1.6,-D+.02,1.65+s*.56) for s in(-1,1)]; model('drawer_cabinet',3.2,-D+.3,0,180,.95,.3); model('potted_plant_02',.5,-D+.4,0,200,1.1,.3)

# ---------- join and measure ----------
out={'bay':BAY,'lw':LW,'rw':RW,'h':H,'d':D,'seats':SEATS,'table':{'at':[5.95,TY],'seats':TS},'glass':GLASS,'board':BOARD,'door':[0,dy],'screens':SCREENS,'bulbs':BULBS,'wall':WALL,'mat':SPEC}
for (mod,mode),L in OBJ.items():
    bpy.ops.object.select_all(action='DESELECT'); 
    for o in L:
        if o.data.users>1: o.data=o.data.copy()
        if 'uv' not in o.data.uv_layers: o.data.uv_layers.new(name='uv')
        o.select_set(True)
    bpy.context.view_layer.objects.active=L[0]; bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; o.name=mod+mode; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    b=bmesh.new(); b.from_mesh(o.data); b.normal_update()
    hid=lambda c,n:(c.z>H+.34) or (c.z<-.001 and n.z<.5) or (abs(c.y)>D+.42) or (n.y<-.9 and c.y<-D-.2) or (c.y<-D-.01) or (n.z<-.9 and 0<=c.z<.012)
    if mode=='A': bmesh.ops.delete(b,geom=[f for f in b.faces if hid(f.calc_center_median(),f.normal) and f.calc_center_median().x>-.01],context='FACES')
    b.to_mesh(o.data); b.free()
    if mode=='A':
        o.data.uv_layers.new(name='lm'); o.data.uv_layers['lm'].active=True; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=rad(66),island_margin=.0012,area_weight=0,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    o.data.calc_loop_triangles(); print('MODULE',o.name,'tris',len(o.data.loop_triangles),'materials',len(o.data.materials))
json.dump(out,open(f'{R}/office.json','w')); bpy.ops.wm.save_as_mainfile(filepath=f'{R}/office.blend'); print('SAVED')
