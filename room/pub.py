# The pub, The Rubber Duck: one room at street level, always evening. blender -b --factory-startup -P pub.py
import os
_R=os.path.dirname(os.path.abspath(__file__)); _s=open(_R+'/office.py').read(); exec(compile(_s[:_s.index('# ---------- the shell ----------')],_R+'/office.py','exec'))
random.seed(7); W,D,H=6.4,4.2,3.05; MOD='P'; MODE='A'
for a in('a1','a2','a3','a4'): TEX[a]=(f'{R}/art/{a}.png',1); mat(a,tex=a,rough=.75)
mat('boards',(.52,.36,.26),.42,tex='oak',nor=1); mat('panel',(.50,.27,.165),.36,tex='oak',nor=.5); mat('dark',(.27,.145,.09),.34,tex='oak',nor=.5); mat('bartop',(.42,.20,.11),.16,tex='oak',nor=.25); mat('green',(.20,.37,.27),.8,tex='plaster',nor=.6); mat('nicotine',(1.35,1.12,.80),.9,tex='plaster',nor=.7); mat('leather',(.115,.03,.018),.34); mat('leather2',(.035,.075,.05),.34); mat('brass',(.80,.55,.22),.24,1); mat('mirror',(.62,.63,.62),.1,1); mat('iron',(.022,.022,.024),.55); mat('soot',(.02,.017,.015),.95); mat('redcloth',(.30,.035,.03),.95,tex='weave',nor=1.2); mat('carpet',(.26,.05,.045),1,tex='weave',nor=1.6); mat('carpetedge',(.09,.08,.03),1,tex='weave',nor=1.4)
mat('gl_green',(.018,.07,.025),.08); mat('gl_brown',(.10,.035,.01),.08); mat('gl_clear',(.42,.46,.45),.08); mat('gl_amber',(.42,.17,.03),.1); mat('label',(.78,.70,.52),.7); mat('duck',(.86,.52,.04),.3); mat('beak',(.72,.20,.03),.35); mat('porcelain',(.82,.80,.74),.14); mat('beer',(.46,.19,.03),.1); mat('foam',(.86,.80,.66),.8); mat('log',(.12,.07,.045),.95); mat('bulbglass',(1,.86,.66),.3,glow=1); mat('candle',(.86,.80,.66),.5)
_sheet=sheet
def sheet(f,nu,nv,m,par=None,uvk=1,want=(0,0,1)):  # the page draws one side only, so every surface must face the room
    e=1e-3; d=0; W_=Vector(want)
    for u in(.21,.52,.83):
        for v in(.3,.7): p=Vector(f(u,v)); d+=(Vector(f(u+e,v))-p).cross(Vector(f(u,v+e))-p).normalized().dot(W_)
    return _sheet(f if d>0 else (lambda u,v:f(1-u,v)),nu,nv,m,par,uvk=uvk)
def panelling(x0,x1,y,yaw,top=1.18):  # a run of framed panels along a wall; local x along the wall, facing -y
    L=x1-x0; n=max(1,round(L/.62)); g=yaw
    box(L,.03,top,'panel',(x0+x1)/2,y+.015,top/2,g,0); box(L,.055,.05,'dark',(x0+x1)/2,y-.02,top+.02,g,.012,3); box(L,.035,.16,'dark',(x0+x1)/2,y-.012,.08,g,.006); box(L,.02,.09,'dark',(x0+x1)/2,y-.008,top-.06,g,.003)
    for i in range(n+1): box(.085,.02,top-.2,'dark',min(max(x0+i*L/n,x0+.043),x1-.043),y-.008,top/2+.02,g,.003)
    for i in range(n): box(L/n-.2,.016,top-.44,'panel',x0+(i+.5)*L/n,y-.004,top/2+.01,g,.007,2)
def face(x,y,yaw): return at(x,y,0,yaw)
# shell. the windows look onto the street (+y); the way in is beside them
box(2*W,2*D,.1,'boards',0,0,-.05,world=True); box(2*W,2*D+.8,.2,'nicotine',0,.2,H+.1,world=True)
WINS=[-1.75,.95,3.75]; ww=2.05; sill,top=.93,2.62; DX,dw,dh=-4.75,1.1,2.25; y=D+.15; e=-W
for cx in WINS+[None]:
    a=cx-ww/2 if cx is not None else W
    if e<DX<a: box(DX-dw/2-e,.3,top,'green',(e+DX-dw/2)/2,y,top/2,world=True); box(a-DX-dw/2,.3,top,'green',(a+DX+dw/2)/2,y,top/2,world=True); box(dw,.3,top-dh,'green',DX,y,(top+dh)/2,world=True)
    else: box(a-e,.3,top-sill,'green',(a+e)/2,y,(top+sill)/2,world=True)
    e=cx+ww/2 if cx is not None else e
box(W-(WINS[0]-ww/2),.3,sill,'green',(W+WINS[0]-ww/2)/2,y,sill/2,world=True); box(2*W,.3,H-top,'green',0,y,(H+top)/2,world=True)
box(2*W,.3,H,'green',0,-D-.15,H/2,world=True); box(.3,2*D,H,'green',-W-.15,0,H/2,world=True); box(.3,2*D,H,'green',W+.15,0,H/2,world=True)
for cx in WINS:
    MODE='A'; box(ww+.1,.27,.045,'dark',cx,D+.095,sill+.02,bev=.008,seg=3); h=top-sill; yy=D+.2
    for s in(-1,1): box(.09,.1,h,'dark',cx+s*(ww/2-.045),yy,(top+sill)/2); box(ww,.1,.08,'dark',cx,yy,(top+sill)/2+s*(h/2-.04)); box(.12,.04,h+.2,'dark',cx+s*(ww/2+.05),D-.01,(top+sill)/2,bev=.008)
    box(ww+.3,.05,.15,'dark',cx,D-.015,top+.06,bev=.01); box(ww,.07,.06,'dark',cx,yy,2.08)
    for k in(-1,1): box(.04,.06,2.08-sill,'dark',cx+k*ww/6,yy,(2.08+sill)/2)
    for k in range(-3,4): box(.022,.035,top-2.08,'dark',cx+k*ww/8,yy,(top+2.08)/2,bev=0)
    box(ww,.035,.022,'dark',cx,yy,2.33,bev=0); MODE='B'
    for s in(-1,1):  # curtains, tied back
        def f(u,v,s=s,cx=cx): z=top-.02-v*(top-.5); t=math.exp(-((z-1.25)/.42)**2); w=.34*(1-.52*t); x0=cx+s*(ww/2+.17); return (x0-s*(u*w)+s*.04*t,D-.075-.05*min(1,max(0,(1.22-z)/.25))-.028*math.sin(u*math.pi*9)*(1-.35*t)-.02*t,z)
        sheet(f,54,26,'redcloth',uvk=2.2,want=(0,-1,0)); sheet(lambda u,v,f=f:(lambda p:(p[0],p[1]+.006,p[2]))(f(u,v)),54,26,'redcloth',uvk=2.2,want=(0,1,0)); tube([(cx+s*(ww/2+.18),D-.03,1.27),(cx+s*(ww/2+.05),D-.13,1.23),(cx+s*(ww/2-.0),D-.05,1.26)],.013,'brass')
    tube([(cx-ww/2-.26,D-.08,top+.0),(cx+ww/2+.26,D-.08,top+.0)],.014,'brass',seg=1); [lathe([(0,-.03),(.022,-.02),(.03,0),(.02,.022),(0,.03)],'brass',cx+s*(ww/2+.28),D-.08,top,n=14) for s in(-1,1)]
MODE='A'  # the door
for s in(-1,1): box(.1,.2,dh,'dark',DX+s*(dw/2-.05),D+.1,dh/2)
box(dw,.2,.1,'dark',DX,D+.1,dh-.05); box(dw-.2,.05,.95,'panel',DX,D+.13,.5); box(dw-.2,.05,.12,'dark',DX,D+.13,2.09); [box(.12,.055,2.1,'dark',DX+s*(dw/2-.16),D+.13,1.07) for s in(-1,1)]; box(.55,.03,.55,'panel',DX,D+.1,.52,bev=.012,seg=3); box(.03,.05,1.05,'dark',DX,D+.13,1.5); box(dw-.2,.05,.03,'dark',DX,D+.13,1.5)
tube([(DX+.33,D+.1,.92),(DX+.33,D+.03,.96),(DX+.33,D+.03,1.3),(DX+.33,D+.1,1.34)],.014,'brass'); box(1.2,.8,.02,'carpetedge',DX,D-.5,.01,bev=.004); box(dw+.6,.3,.1,'boards',DX,D+.35,-.05)
for a,b_ in((-W,DX-dw/2-.02),(DX+dw/2+.02,WINS[0]-ww/2-.14)): panelling(a,b_,D-.03,None)
panelling(WINS[0]-ww/2-.14,W,D-.03,None,.86)
panelling(-D,D,W-.03,Matrix.Rotation(rad(-90),4,'Z')) ; panelling(-D,D,W-.03,Matrix.Rotation(rad(90),4,'Z')); panelling(-W,W,D-.03,Matrix.Rotation(pi,4,'Z'))
for k in range(-2,3): box(.2,2*D,.2,'dark',k*2.55,0,H-.09,bev=.012,seg=2)
box(2*W,.24,.24,'dark',0,-1.35,H-.11,bev=.014,seg=2)
for s in(-1,1): box(2*W,.05,.09,'dark',0,s*(D-.025),H-.045,bev=.01)
# the bar
BX0,BX1,BY=-3.1,3.5,-2.35; L=BX1-BX0; cx=(BX0+BX1)/2
box(L,.62,.055,'bartop',cx,BY,1.095,bev=.02,seg=4); box(L-.12,.5,1.0,'panel',cx,BY-.02,.56,bev=0); box(L-.06,.06,.12,'dark',cx,BY+.25,.06); box(L-.06,.05,.1,'dark',cx,BY+.25,1.0,bev=.01)
for i in range(12): box(L/12-.16,.02,.66,'dark',BX0+(i+.5)*L/12,BY+.24,.54,bev=.008); box(L/12-.26,.02,.54,'panel',BX0+(i+.5)*L/12,BY+.25,.54,bev=.008)
box(.55,.06,1.05,'panel',BX1-.03,BY-.55,.53,Matrix(),.004) if 0 else None
MODE='B'; tube([(BX0+.05,BY+.42,.2),(BX1-.05,BY+.42,.2)],.024,'brass',seg=1)
for i in range(8): x=BX0+.25+i*(L-.5)/7; tube([(x,BY+.27,.2),(x,BY+.42,.2)],.014,'brass',seg=1); lathe([(.0,-.03),(.03,-.026),(.036,0),(.03,.026),(0,.03)],'brass',x,BY+.42,.2,n=16)
def pump(x,m='porcelain'):
    g=at(x,BY+.02,1.122); lathe([(0,0),(.06,0),(.055,.02),(.034,.045),(.03,.16),(.036,.175),(.024,.19),(0,.192)],'brass',0,0,0,g,24); lathe([(0,.19),(.013,.19),(.017,.27),(.024,.36),(.021,.44),(.013,.462),(0,.465)],m,0,0,0,g,20); box(.09,.012,.12,'label',0,.05,.12,g,.004); tube([(0,.03,.1),(0,.13,.115),(0,.15,.07)],.009,'brass',g)
for i in range(4): pump(-.55+i*.24,'porcelain' if i%2==0 else 'dark')
box(1.3,.2,.02,'brass',-.19,BY+.16,1.128,bev=.004); box(.46,.24,.012,'redcloth',1.0,BY+.12,1.128,bev=.004); box(.46,.24,.012,'redcloth',-1.7,BY+.12,1.128,bev=.004)
def pint(x,y,z,fill=.85,par=None,m='beer'):
    g=par@at(x,y,z) if par else at(x,y,z); h=.15*fill; lathe([(0,.002),(.029,.0),(.031,.01),(.031+.012*fill,h),(0,h)],m,0,0,0,g,20); lathe([(0,h),(.0315+.012*fill,h),(.0325+.012*fill,h+.012),(0,h+.013)],'foam',0,0,0,g,20) if fill>.15 else None; b_=lathe([(.0425,.15),(.044,.151),(.0445,.148),(.0435,.142)],'gl_clear',0,0,0,g,20)
def glass(x,y,z,par=None): lathe([(0,.002),(.028,0),(.03,.006),(.043,.148),(.041,.148),(.028,.01),(0,.012)],'gl_clear',x,y,z,par,16)
def ducky(x,y,z,yaw=0,k=1,par=None):
    g=(par or Matrix())@at(x,y,z,yaw,k)
    def ball(rx,ry,rz,px,py,pz,m,sg=20):
        b=bmesh.new(); bmesh.ops.create_uvsphere(b,u_segments=sg,v_segments=sg//2+2,radius=1); bmesh.ops.scale(b,vec=(rx,ry,rz),verts=b.verts); b.normal_update(); fin(b,m,(px,py,pz),par=g,smooth=True)
    ball(.036,.046,.03,0,0,.029,'duck'); ball(.026,.026,.026,0,.026,.071,'duck'); ball(.013,.016,.006,0,.056,.068,'beak',12); ball(.014,.02,.014,0,-.046,.045,'duck',12); [ball(.0035,.0035,.0045,s*.0165,.0435,.079,'iron',8) for s in(-1,1)]; [ball(.008,.024,.016,s*.034,-.004,.034,'duck',12) for s in(-1,1)]
for x in(1.55,1.68,1.81,-2.35,-2.48): glass(x,BY-.1,1.123)
pint(2.35,BY+.14,1.123,.6); pint(-2.6,BY+.12,1.123,.9); ducky(.62,BY+.06,1.123,20,1.5)
box(.36,.32,.03,'iron',2.75,BY-.1,1.14,bev=.008); box(.34,.06,.24,'iron',2.75,BY-.16,1.3,None,.012,3,(rad(-18),0,0)); 
# behind the bar: cupboards, mirror, three shelves of bottles, the name
MODE='A'; box(L,.42,.9,'panel',cx,-D+.24,.47,bev=.004); box(L+.04,.46,.045,'bartop',cx,-D+.25,.93,bev=.01,seg=3); box(L-.1,.012,1.12,'mirror',cx,-D+.045,1.6,bev=0)
for i in range(8): box(L/8-.05,.012,.7,'dark',BX0+(i+.5)*L/8,-D+.455,.5,bev=.006)
for x in(BX0-.04,cx-1.1,cx+1.1,BX1+.04): box(.13,.3,1.5,'dark',x,-D+.16,1.68,bev=.012,seg=2)
for z in(1.32,1.68): box(L,.2,.028,'dark',cx,-D+.14,z,bev=.004)
box(L+.3,.36,.34,'dark',cx,-D+.18,2.42,bev=.012,seg=2); box(L+.44,.44,.07,'dark',cx,-D+.2,2.62,bev=.02,seg=3)
def pic(x,y,z,w,h,m,yaw,edge='dark',t=.045):
    global MODE; q=MODE; MODE='B'; g=at(x,y,z,yaw)
    if t:
        for s in(-1,1): box(t,.035,h+t,edge,s*(w/2),0,0,g,.008,2); box(w+t,.035,t,edge,0,0,s*(h/2),g,.008,2)
    _sheet(lambda a,c:((a-.5)*w*.985,-.006,(c-.5)*h*.985),12,12,m,g); MODE=q
pic(cx,-D+.375,2.42,2.4,.3,'a4',180,'brass',.0); MODE='B'
def spirit(x,y,z):
    m=random.choice(['gl_green','gl_brown','gl_clear','gl_amber','gl_amber','gl_clear','gl_brown']); r=random.uniform(.031,.042); h=random.uniform(.17,.225); n=random.uniform(.05,.08); s=random.choice([.6,1,.8]); lathe([(0,0),(r,.002),(r,h*.86),(r*.75*s+.006,h),(.0135,h+.02),(.0125,h+n),(.016,h+n+.002),(.016,h+n+.012),(0,h+n+.013)],m,x,y,z,n=14); lathe([(r+.0006,h*.22),(r+.0006,h*.7)],random.choice(['label','porcelain','label','clay','navy']),x,y,z,n=14); cyl(.0155,.0155,.024,random.choice(['iron','brass','clay']),x,y,z+h+n+.012,n=10)
for z in(1.334,1.694):
    x=BX0+.12
    while x<BX1-.1:
        if min(abs(x-(cx-1.1)),abs(x-(cx+1.1)))>.11: spirit(x,-D+.14+random.uniform(-.02,.03),z)
        x+=random.uniform(.088,.125)
x=BX0+.15
while x<BX1-.15:
    r=random.random(); 
    if min(abs(x-(cx-1.1)),abs(x-(cx+1.1)))>.13:
        if r<.55: glass(x,-D+.28,.953)
        elif r<.9: spirit(x,-D+.26,.953)
        else: ducky(x,-D+.3,.953,random.uniform(-30,30),1.2)
    x+=.115
for x in(-2.4,-1.3,1.45,2.45): model('bar_chair_round_01',x,BY+.78,0,random.uniform(0,360),1.0,.5)
# fire
MODE='A'; FX,FY=W-.31,.35; box(.62,2.3,H,'brick',FX,FY,H/2+.0) if 0 else None
for s in(-1,1): box(.62,.52,1.02,'brick',FX,FY+s*.84,.51,world=True)
box(.62,2.2,H-1.02,'brick',FX,FY,(H+1.02)/2,world=True); box(.05,1.16,1.02,'soot',W-.04,FY,.51,bev=0); box(.6,1.16,.03,'soot',FX,FY,1.02,bev=0); [box(.5,.02,1.0,'soot',FX+.06,FY+s*.585,.5,bev=0) for s in(-1,1)]
box(.95,2.0,.05,'stone',FX-.3,FY,.025,bev=.01,seg=3); box(.32,2.45,.09,'dark',FX-.4,FY,1.33,bev=.014,seg=3); [box(.2,.13,.2,'dark',FX-.36,FY+s*.95,1.19,bev=.012) for s in(-1,1)]; MODE='B'
for k in range(9): box(.018,.018,.13,'iron',FX-.18,FY-.36+k*.09,.17); 
box(.03,.8,.022,'iron',FX-.18,FY,.235); box(.03,.8,.022,'iron',FX-.18,FY,.11); [box(.36,.02,.022,'iron',FX-.02,FY-.3+k*.15,.12) for k in range(5)]
for i,(a,b_,z,r) in enumerate(((-.0,.0,.19,.055),(.09,.06,.2,.05),(.03,-.1,.29,.048),(.05,.13,.30,.042))): cyl(r,r*.86,.62,'log',FX+a-.02,FY+b_*.4,z,None,14,(rad(90),0,rad((-8,14,28,-22)[i])))
tube([(FX-.42,FY-.98,.05),(FX-.42,FY-.98,.62),(FX-.42,FY-.92,.66)],.009,'brass'); cyl(.055,.07,.02,'brass',FX-.42,FY-.98,.06)
model('wall_clock',0,0,M=at(FX-.33,FY,2.1,-90,1.35)); [ducky(FX-.42,FY+q,1.376,90+w_,k) for q,w_,k in((.72,-15,1.7),(.9,10,1.2),(1.02,-5,1.0))]; [ (cyl(.02,.02,h_,'candle',FX-.44,FY-q,1.376+h_/2+.02,n=16),lathe([(0,0),(.045,0),(.045,.008),(.024,.014),(.022,.04),(0,.04)],'brass',FX-.44,FY-q,1.376,n=20)) for q,h_ in((.82,.16),(.98,.11))]; model('ceramic_vase_01',FX-.42,FY+.36,1.376,0,.6,.3); books(FX-.42,FY-.45,Matrix(),1.376,3)
# furniture
def pubchair(x,y,yaw,par=None):
    g=(par or Matrix())@at(x,y,0,yaw)
    def seat(u,v): a=u*2*pi; r=v; c,s=math.cos(a),math.sin(a); return (c*.205*r*(1+.06*(s>0)*s),s*.2*r+.01,.462-.014*(1-r*r)*1.2)
    sheet(seat,28,7,'panel',g); sheet(lambda u,v:(math.cos(-u*2*pi)*.205*v,math.sin(-u*2*pi)*.2*v+.01,.43),28,2,'panel',g,want=(0,0,-1)); lathe([(.205,.43),(.212,.445),(.206,.462)],'panel',0,.01,0,g,28)
    for sx in(-1,1):
        for sy_ in(-1,1): tube([(sx*.13,sy_*.12+.01,.44),(sx*.165,sy_*.155+.01,.23),(sx*.2,sy_*.19+.01,.0)],.0165,'panel',g,seg=3)
        tube([(sx*.17,.165,.2),(sx*.17,-.145,.2)],.011,'panel',g,seg=1)
    tube([(-.17,.01,.2),(.17,.01,.2)],.011,'panel',g,seg=1)
    tube([(-.19,-.13,.45),(-.205,-.2,.68),(-.15,-.25,.9),(0,-.275,.955),(.15,-.25,.9),(.205,-.2,.68),(.19,-.13,.45)],.0145,'panel',g,seg=6)
    for k in range(5): a=(k-2)*.066; tube([(a*.95,-.165,.45),(a*1.1,-.225,.7),(a*1.25,-.27+abs(a)*.18,.935-abs(a)*.32)],.0085,'panel',g,seg=3)
def table(x,y,w,d,yaw=0):
    global MODE; g=at(x,y,0,yaw); MODE='A'; box(w,d,.04,'bartop',0,0,.725,g,.012,4); box(w-.16,d-.16,.07,'dark',0,0,.672,g,.004); MODE='B'
    for sx in(-1,1):
        for sy_ in(-1,1): lathe([(.0,0),(.026,0),(.03,.05),(.022,.1),(.034,.2),(.036,.42),(.022,.5),(.036,.54),(.036,.66),(0,.66)],'dark',sx*(w/2-.11),sy_*(d/2-.11),0,g,18)
    return g
SE=[]; TX,TYY=3.0,1.45; T=table(TX,TYY,1.75,.92)
for x,y,a,q in((-.44,.80,180,pi),(.44,.80,180,pi),(-.44,-.80,0,0),(.44,-.80,0,0),(1.24,0,90,pi/2),(-1.26,0,-90,-pi/2)): pubchair(x,y,a+random.uniform(-3,3) if x>-1 else a,T); SE.append([TX+x*1.015,TYY+y*1.02,q])
ducky(.12,.05,.746,200,1.25,T); cyl(.03,.03,.09,'candle',-.16,-.02,.79,T,20); lathe([(0,0),(.055,0),(.058,.012),(.034,.016),(0,.016)],'clay',-.16,-.02,.746,T,24)
for x,y in((-.44,.3),(.44,.3),(-.44,-.3),(.44,-.3),(.7,0),(-.7,0)): cyl(.046,.046,.0035,'cork',x+.13*(1 if y==0 else 1)*(0 if y==0 else 1),y if y else .13,.7475,T,20)
# locals' corner: a leather bench along the left wall, a small table, two chairs
MODE='B'
def bench(x,y,L,yaw,m):
    g=at(x,y,0,yaw); box(L,.5,.3,'dark',0,.0,.15,g,.006)
    n=round(L/.22)
    def seat(u,v): a=u*n; return ((u-.5)*L,.25-.52*v,.455+.022*math.sin(pi*min(1,max(0,v)))**.35-.012*(abs(math.cos(a*pi))**14)-.05*max(0,(.07-v)/.07)**2)
    sheet(seat,n*8,14,m,g,uvk=1); box(L,.02,.17,m,0,.255,.375,g,.009,3)
    def back(u,v): a=u*n; b_=v*3; q=abs(math.sin(a*pi))*abs(math.sin((b_+.5*(int(a)%2))*pi)); return ((u-.5)*L,-.25+.035*q**.5-.06*v,.47+.52*v)
    sheet(back,n*8,24,m,g,uvk=1,want=(0,1,0)); tube([(-L/2,-.3,1.0),(L/2,-.3,1.0)],.035,m,g,seg=1); box(L+.06,.1,1.02,'dark',0,-.36,.51,g,.008); box(L+.1,.13,.035,'dark',0,-.36,1.045,g,.01,3); [box(.05,.62,.62,'dark',s*(L/2+.03),-.05,.31,g,.01) for s in(-1,1)]
bench(-W+.52,-.2,3.4,-90,'leather'); LX=-W+1.35; table(LX,.55,.7,.72); table(LX,-1.15,.7,.72); pubchair(LX+.78,.55,90); pubchair(LX+.78,-1.15,82); LS=[[LX+.79,.55,pi/2],[-W+.62+.02,.55,-pi/2],[-W+.62+.02,-1.15,-pi/2]]
pint(LX-.12,.62,.746,.7); pint(LX+.16,.42,.746,.35); pint(LX-.14,-1.1,.746,.95); ducky(LX+.05,-1.3,.746,60,1.2)
T2=table(-1.75,2.0,.95,.8); [pubchair(-1.75+x,2.0+y,a) for x,y,a in((0,.76,180),(0,-.76,4),(.8,0,90))]; LS+=[[-1.75,2.0+.775,pi],[-1.75,2.0-.775,0]]; pint(-.12,.16,.746,.8,T2); pint(.1,-.2,.746,.55,T2)
MODE='A'; box(3.4,2.5,.014,'carpet',TX+.1,TYY-.0,.007,bev=.004); [box(3.4,.1,.016,'carpetedge',TX+.1,TYY+s*1.2,.008,bev=.004) for s in(-1,1)]; [box(.1,2.5,.016,'carpetedge',TX+.1+s*1.65,TYY,.008,bev=.004) for s in(-1,1)]
# walls
pic(-W+.02,2.1,1.98,.62,.83,'a1',90); pic(FX-.0,-2.3,1.95,.66,.82,'a3',-90,'brass',.05) if 0 else pic(W-.02,-2.05,1.95,.66,.82,'a3',-90,'brass',.055)
pic(-W+.02,-.9,1.95,.5,.68,'p1',90); pic(-W+.02,.1,2.0,.72,.52,'p3',90); pic(-W+.02,.95,1.95,.45,.62,'p2',90); pic(W-.02,2.6,1.95,.6,.44,'p3',-90); pic(W-.02,3.4,1.95,.42,.58,'p1',-90)
MODE='B'; g=at(-W+.03,-2.75,1.72,90)  # darts
cyl(.36,.36,.03,'dark',0,0,0,g,48,(pi/2,0,0)); b=bmesh.new(); u=b.loops.layers.uv.new('uv'); V=[b.verts.new((math.cos(t*2*pi/64)*.31,-.022,math.sin(t*2*pi/64)*.31)) for t in range(64)]; f=b.faces.new(V); [setattr(l[u],'uv',(.5+l.vert.co.x/.31*.47,.5+l.vert.co.z/.31*.47)) for l in f.loops]; b.normal_update(); fin(b,'a2',par=g,uv=False)
for a_,c_ in((.03,.05),(-.06,.02),(.1,-.12)): tube([(a_,-.02,c_),(a_,-.1,c_+.01)],.0035,'brass',g,seg=1); tube([(a_,-.1,c_+.01),(a_,-.15,c_+.014)],.007,'clay',g,seg=1)
model('potted_plant_02',WINS[0]-.7,D+.03,sill+.045,40,.42,.22); model('potted_plant_04',WINS[1]+.8,D+.03,sill+.045,40,.9,.5); ducky(WINS[2]-.6,D+.045,sill+.045,170,1.8); model('potted_plant_01',-W+.5,3.55,0,20,1.1,.16); model('potted_plant_02',W-.5,3.7,0,200,1.05,.3)
# lamps
BL_=[]
def globe(x,y,z,r):
    b=bmesh.new(); bmesh.ops.create_uvsphere(b,u_segments=24,v_segments=14,radius=r); b.normal_update(); fin(b,'bulbglass',(x,y,z),smooth=True); BL_.append(['P',[x,y,z],r])
def hang(x,y,z,m='green'):
    lathe([(.03,.16),(.045,.15),(.06,.11),(.155,.03),(.165,.0),(.158,.0),(.145,.026),(.05,.1),(.03,.11)],m,x,y,z,n=32); cyl(.028,.028,.06,'brass',x,y,z+.18); tube([(x,y,z+.2),(x,y,H)],.006,'brass',seg=1); globe(x,y,z+.03,.045); cyl(.05,.05,.02,'brass',x,y,H-.02)
for x in(-2.3,-.8,.9,2.6): hang(x,BY+.02,1.98,'leather2')
hang(TX,TYY,2.02,'leather2'); hang(-1.75,2.0,2.02,'leather2'); hang(LX,-.3,1.95,'leather2')
def sconce(x,y,z,yaw): g=at(x,y,z,yaw); cyl(.05,.05,.02,'brass',0,-.01,0,g,24,(pi/2,0,0)); tube([(0,-.01,0),(0,-.09,-.03),(0,-.13,.03)],.008,'brass',g); lathe([(.02,.03),(.03,.035),(.012,.05)],'brass',0,-.13,0,g,16); p=g@Vector((0,-.13,.095)); globe(p.x,p.y,p.z,.05)
sconce(W-.02,-3.2,1.75,-90); sconce(W-.02,1.95,1.75,-90) if 0 else None; sconce(-W+.02,2.75,1.78,90); sconce(-W+.02,1.52,1.78,90); sconce(-3.55,D-.0,1.85,0) ; sconce(-3.75,-D+.02,1.8,180); sconce(4.4,-D+.02,1.8,180)
# a coat stand by the door
g=at(-5.85,3.35) if 0 else at(-3.35,3.72); cyl(.17,.2,.03,'iron',0,0,.015,g,28); cyl(.018,.018,1.75,'dark',0,0,.88,g,16); [tube([(0,0,1.62),(math.cos(a)*.12,math.sin(a)*.12,1.63),(math.cos(a)*.17,math.sin(a)*.17,1.72)],.01,'dark',g) for a in(0,1.57,3.14,4.71)]
_i=_s.index('# ---------- join and measure'); _j=_s[_i:]; _j=_j[_j.index('for (mod,mode)'):_j.index('json.dump(out')]
out={'w':W,'d':D,'h':H,'seats':SE,'locals':LS,'you':SE[5],'table':[TX,TYY,1.75,.92,.746],'bulbs':BL_,'fire':[FX-.05,FY,.2],'door':[DX,D],'bar':[BX0,BX1,BY],'barman':[.35,-3.35,0],'mat':SPEC}
_j=_j.replace("n.y<-.9 and c.y<-D-.2","n.y<-.9 and c.y<-D-.12").replace("(c.y<-D-.01)","(c.y<-D-.01) or abs(c.x)>W+.01").replace("H+.34","H+.01").replace("and f.calc_center_median().x>-.01",""); exec(compile(_j,'join','exec'))
json.dump(out,open(f'{R}/pub.json','w')); bpy.ops.wm.save_as_mainfile(filepath=f'{R}/pub.blend'); print('SAVED')
