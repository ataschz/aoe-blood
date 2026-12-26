from shapes import *
from units import materials
rnd=random.Random(7); sin,cos,pi=math.sin,math.cos,math.pi
def V(*a): return Vector(a)
def island(name,cols,rough=.85,bump=.3,trans=0):
    """Colour varies per disconnected piece: tiles, straw, bricks, leaves."""
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.2
    g=n.new('ShaderNodeNewGeometry'); r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements
    while len(e)<len(cols): e.new(.5)
    for i,c in enumerate(cols): e[i].position=i/(len(cols)-1); e[i].color=(*c,1)
    t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=9; t.inputs['Detail'].default_value=8; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs['Vector'])
    x=n.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs['Factor'].default_value=.75
    mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.3; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=.45; mr.inputs[4].default_value=1.25
    l.new(g.outputs['Random Per Island'],r.inputs['Fac']); l.new(r.outputs['Color'],x.inputs['A']); l.new(t.outputs['Fac'],mr.inputs[0]); l.new(mr.outputs[0],x.inputs['B']); l.new(x.outputs['Result'],b.inputs['Base Color'])
    m['mask']=''; MATS[name]=m; return m
def dirty(m,h=.45,col=(.2,.13,.075),amt=.8):
    """Rising damp and splashed mud at the foot of walls."""
    n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; src=b.inputs['Base Color'].links[0].from_socket
    g=n.new('ShaderNodeNewGeometry'); s=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],s.inputs[0]); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=3.2; t.inputs['Detail'].default_value=8; l.new(g.outputs['Position'],t.inputs['Vector'])
    a=n.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=-1/h; l.new(s.outputs['Z'],a.inputs[0]); q=n.new('ShaderNodeMath'); q.operation='MULTIPLY_ADD'; q.inputs[1].default_value=2.2; q.inputs[2].default_value=-.25; l.new(t.outputs['Fac'],q.inputs[0]); l.new(q.outputs[0],a.inputs[2])
    c=n.new('ShaderNodeClamp'); l.new(a.outputs[0],c.inputs[0]); k=n.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=amt; l.new(c.outputs[0],k.inputs[0])
    x=n.new('ShaderNodeMix'); x.data_type='RGBA'; l.new(k.outputs[0],x.inputs['Factor']); l.new(src,x.inputs['A']); x.inputs['B'].default_value=(*col,1); l.new(x.outputs['Result'],b.inputs['Base Color']); return m
def bmats():
    M=materials()
    M['cal']=dirty(tex('cal','white_rough_plaster',.55,(.80,.76,.68),.5,.9)); M['cal2']=dirty(tex('cal2','worn_plaster_wall',.5,(.88,.84,.76),.5,.9),.35)
    M['adobe']=dirty(tex('adobe','clay_plaster',.6,(.95,.78,.6),.9,.95,val=.8),.3,(.12,.075,.04))
    M['plank']=tex('plank','weathered_planks',.9,(.62,.5,.38),.6); M['beam']=tex('beam','rough_wood',1.3,(.6,.46,.34),.6); M['old']=tex('old','medieval_wood',.8,(.7,.55,.42),.6)
    M['tile']=island('tile',[(.13,.05,.028),(.27,.105,.052),(.34,.14,.07),(.2,.075,.04),(.38,.18,.1)]); M['tilebed']=mat('tilebed',(.14,.06,.035),.9)
    M['straw2']=island('straw2',[(.11,.075,.035),(.23,.165,.08),(.31,.235,.12),(.17,.125,.07),(.36,.29,.17)]); M['thatchbed']=tex('thatchbed','thatch_roof_angled',.5,(.62,.52,.4),1)
    M['brick']=island('brick',[(.2,.075,.045),(.33,.13,.075),(.26,.11,.07),(.38,.19,.12)]); M['void']=mat('void',(.012,.009,.008),1,bump=0)
    M['piso']=tex('piso','brick_wall_001',.8,(.95,.8,.7),.6)
    M['iron']=mat('iron',(.03,.03,.032),.5,.6,bump=.1); M['soil']=tex('soil','farm_soil',.45,(.72,.62,.52),1); M['stone']=tex('stone','rock_face_03',.45,(.95,.93,.9),1,sat=.5)
    M['clay']=mat('clay',(.3,.13,.07),.8); M['rope']=mat('rope',(.35,.27,.16),.95); M['paint']=mat('paint',(.09,.13,.1),.6,noise=.3); return M
def pydata(m,P,vs,fs,sm=False):
    me=bpy.data.meshes.new('p'); me.from_pydata(vs,[],fs); me.update(); 
    if sm: smooth(me)
    return link(me,m,P)
def cut(o,tools):
    for t in tools:
        b=o.modifiers.new('b','BOOLEAN'); b.object=t; b.operation='DIFFERENCE'; b.solver='EXACT'; t.hide_render=True; t.hide_viewport=False; t.display_type='WIRE'
def archtool(P,x,y,z,r,h,d,axis='y'):
    prof=[(-r,0),(r,0)]+[(r*cos(a),h+r*sin(a)) for a in [pi*i/14 for i in range(15)]]
    n=len(prof); vs=[]
    for s in (-1,1): vs+=[(x+u,y+s*d,z+v) if axis=='y' else (x+s*d,y+u,z+v) for u,v in prof]
    fs=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
    o=pydata(None,P,vs,fs); import bmesh as B; b=B.new(); b.from_mesh(o.data); B.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(o.data); b.free(); return o
def slope(P,M,a,b,c,d,kind):
    """Roof plane: a-b is the eave, d-c the ridge."""
    a,b,c,d=map(V_,(a,b,c,d)); nrm=(b-a).cross(d-a).normalized(); 
    if nrm.z<0: nrm=-nrm
    W=(b-a).length; H=(d-a).length
    pt=lambda u,v:(a.lerp(b,u)).lerp(d.lerp(c,u),v)
    if kind=='tile':
        box_=[pt(0,0),pt(1,0),pt(1,1),pt(0,1)]; pydata(M['tilebed'],P,box_+[p-nrm*.06 for p in box_],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
        vs=[];fs=[]; cols=int(W/.105); rows=max(2,int(H/.2)); ux=(b-a).normalized(); uy=(d-a).normalized()
        for i in range(cols+1):
            for j in range(rows):
                u=i/cols; v=(j-.12+rnd.uniform(-.03,.03))/rows; p=pt(u,v)+ux*rnd.uniform(-.008,.008); L=H/rows*1.22; k=len(vs); lift=nrm*(.012+rnd.uniform(0,.008)); w=rnd.uniform(-.05,.05)
                for q,(s,rr) in enumerate([(0,.05),(1,.04)]):
                    for t in range(6):
                        an=pi*t/5; vs.append(tuple(p+uy*(L*s)+ux*(cos(an)*rr+w*s*.1)+nrm*(sin(an)*rr*.95)+lift*(1.6-s)))
                fs+=[(k+t,k+t+1,k+t+7,k+t+6) for t in range(5)]
        o=pydata(M['tile'],P,vs,fs,True); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.012
    else:
        th=.13; q=[pt(0,0),pt(1,0),pt(1,1),pt(0,1)]; pydata(M['thatchbed'],P,[p+nrm*th for p in q]+q,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
        vs=[];fs=[]; ux=(b-a).normalized(); uy=(a-d).normalized(); n=int(W*H*950)
        for i in range(n):
            v=rnd.random(); u=rnd.uniform(-.012,1.012); lay=math.floor(v*7)/7; v2=(lay+(v*7%1)*.1/1)+.14
            p=pt(u,min(1.02,v2))+nrm*(th+.012+rnd.random()*.022); L=rnd.uniform(.16,.34); dr=(uy+ux*rnd.uniform(-.16,.16)-nrm*rnd.uniform(-.01,.12)).normalized(); w=rnd.uniform(.004,.009); k=len(vs)
            vs+=[tuple(p-ux*w),tuple(p+ux*w),tuple(p+dr*L+ux*w*.4-nrm*.012),tuple(p+dr*L-ux*w*.4-nrm*.012)]; fs.append((k,k+1,k+2,k+3))
        pydata(M['straw2'],P,vs,fs)
V_=lambda p: Vector(p)
def gable(P,M,cx,cy,w,df,db,ze,zr,kind,walls=None,zb=None):
    """Ridge along x. df/db front/back eave distance."""
    zb=ze if zb is None else zb
    slope(P,M,(cx-w,cy-df,ze),(cx+w,cy-df,ze),(cx+w,cy,zr),(cx-w,cy,zr),kind); slope(P,M,(cx+w,cy+db,zb),(cx-w,cy+db,zb),(cx-w,cy,zr),(cx+w,cy,zr),kind)
    if kind=='tile':
        for i in range(int(2*w/.19)): x=cx-w+.1+i*.19; rod(M['tile'],P,(x-.11,cy,zr+.035),(x+.11,cy,zr+.045),.056,.05,8)
    else: body(mat('cumbrera',(.24,.18,.095),.95,noise=.45,scale=22,bump=1),P,[[(V(cx-w,cy,zr+.09),.085),(V(cx,cy,zr+.105),.09),(V(cx+w,cy,zr+.09),.085)]],.03,2)
def prism(m,P,x0,x1,pts):
    n=len(pts); vs=[(x0,y,z) for y,z in pts]+[(x1,y,z) for y,z in pts]; o=pydata(m,P,vs,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
    b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(o.data); b.free(); return o
def door(P,M,x,y,z,w,h,m='plank'):
    box(M['void'],P,(x,y,z+h/2),(w,.03,h)); box(M[m],P,(x-w*.27,y-.02,z+h/2),(w*.44,.03,h*.97)); box(M[m],P,(x+w*.27,y-.02,z+h/2),(w*.44,.03,h*.97)); box(M['beam'],P,(x,y-.01,z+h+.035),(w*1.35,.09,.08))
def window(P,M,x,y,z,w,h,ax='y',s=1):
    if ax=='y':
        box(M['void'],P,(x,y,z),(w,.03,h)); box(M['beam'],P,(x,y,z+h/2+.03),(w*1.3,.07,.06))
        for i in range(4): rod(M['iron'],P,(x-w/2+w*(i+.5)/4,y-.03*s,z-h/2),(x-w/2+w*(i+.5)/4,y-.03*s,z+h/2),.011)
    else:
        box(M['void'],P,(x,y,z),(.03,w,h)); box(M['beam'],P,(x,y,z+h/2+.03),(.07,w*1.3,.06))
        for i in range(4): rod(M['iron'],P,(x+.03*s,y-w/2+w*(i+.5)/4,z-h/2),(x+.03*s,y-w/2+w*(i+.5)/4,z+h/2),.011)
def flag(P,M,x,y,z,h,s=1):
    rod(M['cane'],P,(x,y,z),(x,y,z+h),.022,.015); body(M['brass'],P,[((x,y,z+h),(.03,.03,.04),(0,0,0))],.01,1)
    rows=[[V(x+u*.82*s,y+.07*sin(u*7+v)*u-.05*u,z+h-.05-v*.46*s-.1*u*u+.03*sin(u*8)*u) for u in [i/10 for i in range(11)]] for v in (0,.33,.66,1)]
    surf(M['team'],P,rows,close=False,thick=.006)
def props(P,name,loc,s,rot=0,only=None):
    obs=[o for o in ph(name) if o.data and len(o.data.polygons) and (only(o.name) if only else ('LOD' not in o.name or 'LOD0' in o.name)) and not o.name.startswith('wdg')]
    assert obs,name
    e=group(obs,loc,s,rot)
    if len(obs)==1: c=e.children[0]; c.location=(0,0,c.location.z); e.parent=P; return e
def rail(P,M,a,b,n=4,h=.42):
    a,b=V_(a),V_(b)
    for i in range(n+1):
        p=a.lerp(b,i/n); rod(M['beam'],P,p,p+V(rnd.uniform(-.03,.03),rnd.uniform(-.03,.03),h*rnd.uniform(.95,1.15)),.034,.028)
    for z in (.45,.85):
        for i in range(n): rod(M['beam'],P,a.lerp(b,(i-.08)/n)+V(0,0,h*z+rnd.uniform(-.02,.02)),a.lerp(b,(i+1.08)/n)+V(0,0,h*z+rnd.uniform(-.02,.02)),.02,.017)
def comandancia(P,M):
    # Low estancia-cabildo: arcaded gallery, tile roof and one bell tower.
    o=box(M['cal'],P,(.35,.72,.8),(4.5,1.9,1.6)); prism(M['cal'],P,-1.9,2.6,[(-1.28,1.42),(1.67,1.5),(.35,2.3)])
    arc=box(M['cal'],P,(.35,-1.2,.75),(4.5,.2,1.5)); cut(arc,[archtool(P,-1.45+i*.9,-1.2,-.1,.31,.86,.3) for i in range(5)])
    side=box(M['cal'],P,(2.5,-.72,.75),(.2,1.0,1.5)); cut(side,[archtool(P,2.5,-.7,-.1,.3,.86,.3,'x')])
    for i in range(6): box(M['cal2'],P,(-1.9+i*.9,-1.2,.93),(.36,.27,.07),bevel=.015); box(M['cal2'],P,(-1.9+i*.9,-1.2,.07),(.36,.27,.14),bevel=.015)
    box(M['piso'],P,(.35,-.75,.03),(4.7,1.25,.08)); 
    for x,k in [(-1.45,0),(-.55,1),(.35,0),(1.25,1),(2.0,0)]: (door if k==0 else (lambda P,M,x,y,z,w,h: window(P,M,x,y,z+.62,w,h*.55)))(P,M,x,-.25,.07,.4,.95)
    for y in (.1,1.05): window(P,M,2.61,y,.9,.36,.5,'x',1)
    gable(P,M,.35,.35,2.4,1.85,1.55,1.44,2.36,'tile',zb=1.5)
    box(M['cal'],P,(1.75,.95,2.35),(.34,.34,.75)); box(M['cal2'],P,(1.75,.95,2.74),(.44,.44,.07))
    # tower
    x,y=-2.28,-.55; box(M['cal'],P,(x,y,1.25),(1.05,1.05,2.5)); 
    for z,w in [(1.72,1.17),(2.46,1.2),(2.54,1.12)]: box(M['cal2'],P,(x,y,z),(w,w,.09),bevel=.02)
    b=box(M['cal'],P,(x,y,2.98),(.92,.92,.85)); cut(b,[archtool(P,x,y,2.66,.21,.32,.7),archtool(P,x,y,2.66,.21,.32,.7,'x')]); 
    for z,w in [(3.42,1.06),(3.49,.96)]: box(M['cal2'],P,(x,y,z),(w,w,.08),bevel=.02)
    lathe(M['cal2'],P,(x,y,3.52),[(.42,0),(.41,.12),(.33,.28),(.18,.39),(.05,.43),(.04,.56),(.002,.6)],seg=24,sub=1)
    for sx in(-1,1):
        for sy in(-1,1): lathe(M['cal2'],P,(x+sx*.42,y+sy*.42,3.53),[(.06,0),(.07,.06),(.03,.13),(.002,.2)],seg=10,sub=0)
    lathe(M['brass'],P,(x,y,2.86),[(.13,0),(.11,.06),(.08,.18),(.02,.22)],seg=14); door(P,M,x,y-.535,0,.42,.95); window(P,M,x,y-.535,2.08,.24,.36)
    rod(M['iron'],P,(x,y,4.1),(x,y,4.4),.014); rod(M['iron'],P,(x-.09,y,4.3),(x+.09,y,4.3),.014)
    flag(P,M,.35,-1.75,0,2.9,1.25)
    # aljibe, palenque, barrels
    lathe(M['cal2'],P,(1.55,-2.2,0),[(.3,0),(.29,.36),(.33,.38),(.33,.44),(.24,.44),(.23,.1),(.0,.1)],seg=20,sub=0)
    pts=[V(1.55+.29*cos(a),-2.2,.42+.5*sin(a)) for a in [pi*i/10 for i in range(11)]]; [rod(M['iron'],P,a,b,.014) for a,b in zip(pts,pts[1:])]; rod(M['rope'],P,(1.55,-2.2,.9),(1.55,-2.2,.45),.008); 
    for s in (-.45,.45): rod(M['beam'],P,(-.85+s,-2.15,0),(-.85+s,-2.15,.46),.035)
    rod(M['beam'],P,(-1.42,-2.15,.44),(-.28,-2.15,.45),.03); props(P,'wine_barrel_01',(2.75,-1.5,0),.42)
def rancho(P,M):
    w,d,h=.98,.62,.92; box(M['adobe'],P,(0,.1,h/2),(2*w,2*d,h),bevel=.03); prism(M['adobe'],P,-w+.02,w-.02,[(.1-d,h-.02),(.1+d,h-.02),(.1,h+.55)])
    gable(P,M,0,.1,w+.2,d+.36,d+.2,h-.14,h+.58,'thatch',zb=h-.04)
    door(P,M,-.12,.1-d-.012,0,.36,.72,'old'); window(P,M,.58,.1-d-.012,.55,.22,.24)
    for x in (-1.02,-.35,.35,1.02): rod(M['beam'],P,(x,-.82,0),(x+rnd.uniform(-.03,.03),-.82,.8),.034,.028)
    rod(M['beam'],P,(-1.15,-.82,.79),(1.15,-.82,.8),.028)
    # horno de barro
    body(M['adobe'],P,[((1.42,-.75,.12),(.32,.32,.36),(0,0,0))],.03,3); o=archtool(P,1.40,-1.07,.12,.085,.08,.03); o.data.materials.append(M['void']); box(M['brick'],P,(1.42,-.75,.05),(.62,.62,.1)); 
    lathe(M['clay'],P,(-.72,-.92,0),[(.05,0),(.12,.08),(.13,.17),(.07,.25),(.08,.29)],seg=14); props(P,'wooden_bucket_01',(-1.25,-.7,0),.7); 
    rows=[[V(-.95+u*.44+.0,-.86-.035*sin(v*3),.82-.36*v+.02*sin(u*9)) for u in [i/6 for i in range(7)]] for v in (0,.12,.5,1)]; surf(M['team'],P,rows,close=False,thick=.02)
    rail(P,M,(-1.5,.9,0),(-1.5,-.6,0),3,.36)
def cuartel(P,M,kind='tile'):
    wall=M['cal'] if kind=='tile' else M['adobe']; W=1.72; box(wall,P,(0,.4,.6),(2*W,1.35,1.2),bevel=.02); prism(wall,P,-W+.01,W-.01,[(-.275,1.18),(1.075,1.18),(.4,1.78)])
    gable(P,M,0,.4,W+.16,1.42,.86,1.02,1.86,kind,zb=1.12)
    for i in range(6): 
        x=-W+.02+i*(2*W-.04)/5; rod(M['beam'],P,(x,-.92,0),(x,-.92,1.0),.045,.04); rod(M['beam'],P,(x,-.92,.82),(x+.16,-.92,1.0),.022)
    box(M['beam'],P,(0,-.92,1.02),(2*W+.2,.08,.08)); box(M['piso'],P,(0,-.62,.03),(2*W+.1,.75,.07))
    for x,k in [(-1.2,1),(-.4,0),(.45,0),(1.25,1)]: (door(P,M,x,-.29,.05,.44,.85,'paint' if kind=='tile' else 'old') if k==0 else window(P,M,x,-.29,.72,.32,.38))
    # sentry box striped in faction colours
    x,y=-1.98,-1.05; 
    for i in range(6): box(M['team' if i%2 else 'stripe'],P,(x,y+.0,.09+i*.17),(.42,.42,.17))
    box(M['void'],P,(x,y-.212,.42),(.24,.01,.72)); o=pydata(M['tile'] if kind=='tile' else M['thatchbed'],P,[(x-.29,y-.29,1.02),(x+.29,y-.29,1.02),(x+.29,y+.29,1.02),(x-.29,y+.29,1.02),(x,y,1.4)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(3,2,1,0)])
    flag(P,M,1.98,-.98,0,2.35,1.05); props(P,'cannon_01',(1.02,-1.62,0),.62,-.7)
    for i in range(3): a=i*2.1; rod(M['wood'],P,(-.72+.17*cos(a),-1.5+.17*sin(a),0),(-.72-.03*cos(a),-1.5-.03*sin(a),.62),.016); rod(M['steel'],P,(-.72-.03*cos(a),-1.5-.03*sin(a),.62),(-.72-.08*cos(a),-1.5-.08*sin(a),.78),.009)
    props(P,'wooden_barrels_01',(1.78,-.35,0),.3) if kind=='tile' else rail(P,M,(-1.0,1.45,0),(1.6,1.45,0),4,.4)
def mangrullo(P,M):
    H=2.75
    for sx in(-1,1):
        for sy in(-1,1): rod(M['beam'],P,(sx*.66,sy*.66,0),(sx*.44,sy*.44,H+1.0),.062,.045)
        for a,b in [((sx*.62,-.62,.35),(sx*.5,.5,1.9)),((sx*.62,.62,.35),(sx*.5,-.5,1.9))]: rod(M['beam'],P,a,b,.034)
    for sy in(-1,1):
        for a,b in [((-.62,sy*.62,.35),(.5,sy*.5,1.9)),((.62,sy*.62,.35),(-.5,sy*.5,1.9))]: rod(M['beam'],P,a,b,.034)
    for i in range(9): box(M['plank'],P,(-.6+i*.15,0,H),(.14,1.36,.05),(0,0,rnd.uniform(-.02,.02)))
    for z in (.27,.48):
        for s in(-1,1): rod(M['beam'],P,(-.68,s*.6,H+z),(.68,s*.6,H+z),.026); rod(M['beam'],P,(s*.6,-.68,H+z),(s*.6,.68,H+z),.026)
    for i in range(7):
        for s in (-1,1): rod(M['beam'],P,(-.55+i*.18,s*.61,H),(-.55+i*.18,s*.61,H+.5),.017)
    e=.84;t=.0; z0,z1=H+.95,H+1.52
    for a,b in [((-e,-e),(e,-e)),((e,-e),(e,e)),((e,e),(-e,e)),((-e,e),(-e,-e))]: slope(P,M,(*a,z0),(*b,z0),(b[0]*.06,b[1]*.06,z1),(a[0]*.06,a[1]*.06,z1),'thatch')
    for s in(-1,1): rod(M['beam'],P,(.2*s+.12,-1.16,0),(.2*s+.12,-.62,H+.1),.03)
    for i in range(12): u=(i+.5)/12; rod(M['beam'],P,(-.1,-1.16+.52*u,H*u),(.34,-1.16+.52*u,H*u),.017)
    flag(P,M,.5,-.5,H+.9,1.15,.9)
def cultivo(P,M):
    n=26; W,D=1.6,1.32; vs=[];fs=[]
    for j in range(n+1):
        for i in range(n+1):
            u,v=i/n*2-1,j/n*2-1; e=max(abs(u),abs(v)); vs.append((u*W*(1+.03*sin(v*9)),v*D*(1+.03*sin(u*7)),(.055+.035*sin(v*D*2*pi/.3))*(1 if e<.97 else 0)-.005))
    for j in range(n):
        for i in range(n): k=j*(n+1)+i; fs.append((k,k+1,k+n+2,k+n+1))
    pydata(M['soil'],P,vs,fs,True); G=island('wheat',[(.2,.16,.05),(.46,.32,.1),(.56,.41,.15),(.33,.3,.09),(.62,.49,.22)]); vs=[];fs=[]
    for r in range(9):
        y=-1.2+r*.3
        for i in range(330):
            x=rnd.uniform(-1.53,1.53); yy=y+rnd.gauss(0,.045); h=rnd.uniform(.3,.5); lx,ly=rnd.gauss(.06,.05),rnd.gauss(0,.05); w=.007; k=len(vs)
            vs+=[(x-w,yy,.05),(x+w,yy,.05),(x+lx*.5+w*.7,yy+ly*.5,.05+h*.62),(x+lx*.5-w*.7,yy+ly*.5,.05+h*.62)]; fs.append((k,k+1,k+2,k+3))
            c=V(x+lx,yy+ly,.05+h*.98); a=rnd.uniform(0,pi); dx,dy=.021*cos(a),.021*sin(a); b=V(x+lx*.5,yy+ly*.5,.05+h*.6); k=len(vs)
            vs+=[tuple(b),(c.x+dx,c.y+dy,c.z-.05),(c.x+.02,c.y,c.z+.07),(c.x-dx,c.y-dy,c.z-.05)]; fs.append((k,k+1,k+2,k+3))
    pydata(G,P,vs,fs); rail(P,M,(-1.7,-1.42,0),(1.7,-1.42,0),6,.34); rail(P,M,(1.72,-1.42,0),(1.72,1.42,0),5,.34); rail(P,M,(-1.7,1.42,0),(1.7,1.42,0),6,.34); rail(P,M,(-1.72,-.4,0),(-1.72,1.42,0),3,.34)
    # espantapájaros
    rod(M['beam'],P,(.5,.3,0),(.5,.3,1.0),.022); rod(M['beam'],P,(.2,.3,.76),(.8,.3,.78),.018); lathe(M['team'],P,(.5,.3,.42),[(.15,0),(.13,.2),(.1,.36),(.04,.4)],seg=12); body(M['rope'],P,[((.5,.3,.92),(.07,.07,.085),(0,0,0))],.014,2); lathe(M['felt'],P,(.5,.3,.98),[(.17,0),(.09,.01),(.075,.1),(.003,.11)],seg=16)
def leafy(name,lod=None): 
    pick={'tree_small_02':['tree_small_02_LOD1'],'jacaranda_tree':['jacaranda_tree_LOD1'],'island_tree_01':['island_tree_01_LOD1'],'island_tree_02':['island_tree_02_LOD1'],'searsia_burchellii':[lod or 'searsia_burchellii_large_LOD1'],'searsia_lucida':[lod or 'searsia_lucida_e_LOD1']}[name]
    return lambda n: n in pick
def frutales(P,M):
    F=mat('naranja',(.78,.24,.02),.5,noise=.15,bump=.05); 
    for i,(x,y,s) in enumerate([(-.75,.5,.6),(.8,.35,.55),(.0,-.45,.5)]):
        e=props(P,'tree_small_02',(x,y,-.03),s,i*2.1,leafy('tree_small_02')); c=e.children[0]; R=Matrix.LocRotScale(V(x,y,-.03),Euler((0,0,i*2.1)),V(s,s,s))@c.matrix_basis; vv=c.data.vertices; bm=bmesh.new(); k=0
        while k<46:
            q=R@vv[rnd.randrange(len(vv))].co
            if q.z<1.0*s*1.6: continue
            bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.043,matrix=Matrix.Translation(q+V(0,-.03,-.02))); k+=1
        me=bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free(); smooth(me); link(me,F,P)
    lathe(M['cane'],P,(.75,-1.2,0),[(.13,0),(.2,.2),(.19,.21),(.12,.02)],seg=16); bm=bmesh.new()
    for k in range(16): bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.05,matrix=Matrix.Translation((.75+rnd.gauss(0,.06),-1.2+rnd.gauss(0,.06),.2+rnd.uniform(0,.05))))
    me=bpy.data.meshes.new('f'); bm.to_mesh(me); bm.free(); smooth(me); link(me,F,P)
def logs(P,M,x,y,n=3,L=1.0):
    B=tex('bark','bark_willow',1.2,(.7,.6,.5),1)
    k=0
    for r in range(n):
        for i in range(n-r): a=(x-L/2,y+(i-(n-r-1)/2)*.2,.1+r*.17); b=(x+L/2+rnd.uniform(-.06,.06),a[1]+rnd.uniform(-.02,.02),a[2]); rod(B,P,a,b,.1,.092,14); rod(M['cane'],P,(b[0]-.002,b[1],b[2]),(b[0]+.004,b[1],b[2]),.082,.08,14); rod(M['cane'],P,(a[0]-.004,a[1],a[2]),(a[0]+.002,a[1],a[2]),.085,.085,14)
def monte(P,M):
    for x,y,s,n,r in [(-1.1,.6,.72,'tree_small_02',.3),(.3,1.15,.8,'tree_small_02',2.2),(1.3,.25,.7,'tree_small_02',4.0),(-.3,-.2,.62,'tree_small_02',5.1),(.85,-.65,.5,'tree_small_02',1.2),(-1.35,-.35,.42,'island_tree_01',1)]: props(P,n,(x,y,-.03),s,r,leafy(n))
    logs(P,M,-.75,-1.35,3,.95); props(P,'tree_stump_01',(.35,-1.35,0),.3,.4)
def boulders(P,m,specs):
    for n,x,y,z,s,r in specs:
        e=props(P,n,(x,y,z),s,r)
        if m:
            for c in e.children:
                for sl in c.material_slots: sl.link='OBJECT'; sl.material=m
def veined():
    if 'veined' in MATS: return MATS['veined']
    m=tex('veined','rock_face_03',.5,(.80,.70,.56),1,.8); n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; src=b.inputs['Base Color'].links[0].from_socket
    g=n.new('ShaderNodeNewGeometry'); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.5; t.inputs['Detail'].default_value=9; t.inputs['Roughness'].default_value=.62; l.new(g.outputs['Position'],t.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.487; e[1].position=.513; e[0].color=e[1].color=(0,0,0,1); [setattr(e.new(p),'color',(v,v,v,1)) for p,v in ((.496,1),(.504,1))]; l.new(t.outputs['Fac'],r.inputs['Fac'])
    t2=n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value=1.1; l.new(g.outputs['Position'],t2.inputs['Vector']); mr=n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=.47; mr.inputs['From Max'].default_value=.56; l.new(t2.outputs['Fac'],mr.inputs['Value']); mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; l.new(r.outputs['Color'],mu.inputs[0]); l.new(mr.outputs[0],mu.inputs[1])
    x=n.new('ShaderNodeMix'); x.data_type='RGBA'; l.new(mu.outputs[0],x.inputs['Factor']); l.new(src,x.inputs['A']); x.inputs['B'].default_value=(.95,.55,.1,1); l.new(x.outputs['Result'],b.inputs['Base Color'])
    k=n.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=.75; l.new(mu.outputs[0],k.inputs[0]); l.new(k.outputs[0],b.inputs['Metallic']); return m
def nuggets(P,c,n,sp,s):
    G=mat('oro',(.85,.5,.09),.32,1,noise=.35,scale=30,bump=.6); bm=bmesh.new()
    for i in range(n):
        for v in bmesh.ops.create_icosphere(bm,subdivisions=1,radius=s*rnd.uniform(.6,1.2),matrix=Matrix.LocRotScale(V(c[0]+rnd.gauss(0,sp),c[1]+rnd.gauss(0,sp),c[2]+rnd.uniform(0,.05)),Euler((rnd.random()*6,rnd.random()*6,0)),V(1,.75,.8)))['verts']: v.co+=V(rnd.gauss(0,1),rnd.gauss(0,1),rnd.gauss(0,1))*s*.16
    me=bpy.data.meshes.new('q'); bm.to_mesh(me); bm.free(); link(me,G,P)
def veta(P,M):
    boulders(P,veined(),[('namaqualand_boulder_05',-.1,.5,-.05,.98,.4),('namaqualand_boulder_03',.85,.2,-.05,.62,2),('namaqualand_boulder_05',.3,-.4,-.05,.55,2.4),('namaqualand_boulder_03',-.95,.35,-.05,.42,4)])
    x,y=-.75,-.7
    for s in(-.27,.27): rod(M['beam'],P,(x+s,y,0),(x+s*.85,y+.05,.7),.05,.045)
    rod(M['beam'],P,(x-.37,y+.04,.7),(x+.37,y+.05,.72),.05); box(M['void'],P,(x,y+.12,.33),(.5,.2,.66)); box(M['plank'],P,(x,y+.3,.77),(.8,.6,.05),(.15,0,0)); props(P,'wooden_crate_02',(.75,-1.0,0),.5,.5); nuggets(P,(.75,-1.0,.14),16,.055,.045); nuggets(P,(.1,-1.0,.02),7,.16,.04); props(P,'wooden_axe_02',(-.2,-1.15,.02),.8,1)
def cantera(P,M):
    boulders(P,M['stone'],[('namaqualand_boulder_05',-.45,.5,-.05,1.0,.2),('namaqualand_boulder_03',.75,.45,-.05,.75,1),('namaqualand_boulder_02',.0,-.1,-.1,.45,2.7),('namaqualand_boulder_05',-1.05,-.2,-.05,.55,2)])
    for x,y,z,r in [(.55,-.75,.13,.2),(.95,-.7,.13,.3),(.72,-.72,.38,.1),(-.2,-1.0,.13,-.4),(.3,-1.25,.13,.7)]: box(M['stone'],P,(x,y,z),(.38,.28,.25),(0,0,r),.025)
    props(P,'wooden_axe_02',(-.55,-.9,.02),.8,1)
def obra(P,M):
    for sx in(-1,1):
        for sy in(-1,1): rod(M['cane'],P,(sx*1.2,sy*.95,0),(sx*1.2,sy*.95,.5),.025)
    for a,b in [((-1.2,-.95),(1.2,-.95)),((1.2,-.95),(1.2,.95)),((1.2,.95),(-1.2,.95)),((-1.2,.95),(-1.2,-.95))]: rod(M['rope'],P,(*a,.36),(*b,.36),.007)
    
    def bricks(x0,y0,nx,ny,nz,ax=0,rag=0):
        for k in range(nz):
            for j in range(ny):
                for i in range(nx-(rnd.randint(0,rag) if rag and k>nz-4 else 0)):
                    c=(x0+(i+.5*(k%2))*.13,y0+j*.075,.035+k*.055); c=c if not ax else (x0+j*.075,y0+(i+.5*(k%2))*.13,c[2]); box(M['brick'],P,c,(.12,.066,.048) if not ax else (.066,.12,.048),(0,0,rnd.uniform(-.04,.04)))
    bricks(-1.0,.72,14,1,8,0,5); bricks(-1.0,-.6,9,1,6,1,3); bricks(.35,-.55,4,4,5); logs(P,M,-.2,-.35,2,1.1)
    for x in(-.6,.6): rod(M['beam'],P,(x,.92,0),(x,.92,1.25),.032)
    rod(M['beam'],P,(-.9,.92,1.0),(.95,.92,1.02),.028); box(M['plank'],P,(0,.88,1.05),(1.6,.2,.035))
def ruina(P,M):
    for i in range(170):
        a=rnd.uniform(0,2*pi); r=abs(rnd.gauss(0,.62)); box(M['brick'] if i%3 else M['cal2'],P,(r*cos(a)*1.4,r*sin(a),max(.03,.3-r*.3)*rnd.random()+.03),(.15,.09,.07) if i%3 else (rnd.uniform(.12,.4),.14,rnd.uniform(.1,.25)),(rnd.random()*3,rnd.random()*3,rnd.random()*3))
    C=mat('char',(.018,.015,.013),.9,noise=.5)
    for i in range(9): a=rnd.uniform(0,2*pi); x,y=rnd.gauss(0,.5),rnd.gauss(0,.4); rod(C,P,(x,y,.05),(x+cos(a)*rnd.uniform(.5,1),y+sin(a)*.6,rnd.uniform(.1,.6)),.045,.035)
def tuft(P,M,kind,s=1):
    cols={'pasto':[(.12,.14,.035),(.2,.21,.06),(.3,.28,.1),(.17,.19,.05)],'seco':[(.25,.19,.08),(.4,.31,.14),(.5,.4,.2),(.3,.26,.1)],'cortadera':[(.13,.16,.05),(.24,.26,.09),(.34,.32,.14)]}[kind]
    G=island('g_'+kind,cols,.8); vs=[];fs=[]; n,h,sp=(260,1.15,.75) if kind=='cortadera' else (110,.42,.34)
    for i in range(n):
        a=rnd.uniform(0,2*pi); r=rnd.random()**.5*(.16 if kind=='cortadera' else .2)*s; L=h*rnd.uniform(.55,1)*s; o=V(r*cos(a),r*sin(a),0); d=V(cos(a),sin(a),0)*sp*s*rnd.uniform(.3,1); w=.011*(1.4 if kind=='cortadera' else 1); t=V(-sin(a),cos(a),0)*w; k=len(vs)
        for u in (0,.35,.7,1): p=o+d*u**1.7+V(0,0,L*(u*1.5-.75*u*u if kind=='cortadera' else u*(1.15-.25*u))); vs+=[tuple(p-t*(1-u*.92)),tuple(p+t*(1-u*.92))]
        fs+=[(k+j*2,k+j*2+1,k+j*2+3,k+j*2+2) for j in range(3)]
    pydata(G,P,vs,fs)
    if kind=='cortadera':
        F=island('pluma',[(.5,.42,.29),(.66,.59,.46),(.42,.34,.22),(.6,.52,.38)],1); vs=[];fs=[]
        for i in range(11):
            a=i*2.4; lean=V(cos(a),sin(a),0)*rnd.uniform(.12,.34)*s; top=1.0+rnd.uniform(0,.4); sp=lambda u: lean*(u**2)*(1.5)+V(0,0,(top*u-.12*max(0,u-.75)*4*u)*s)
            for q in range(4): rod(M['cane'],P,sp(q/4),sp((q+1)/4),.006*s)
            for q in range(150):
                u=.62+.42*rnd.random(); c=sp(u); g=rnd.uniform(0,2*pi); L=rnd.uniform(.06,.13)*s*(1.15-abs(u-.8)*1.9); d=V(cos(g)*.5,sin(g)*.5,.75).normalized()*L; t=V(-sin(g),cos(g),0)*.0055*s; k=len(vs)
                vs+=[tuple(c-t),tuple(c+t),tuple(c+d+t*.3-V(0,0,.012*s)),tuple(c+d-t*.3-V(0,0,.012*s))]; fs.append((k,k+1,k+2,k+3))
        pydata(F,P,vs,fs)
def tree1(n,s,r,lod=None): return lambda P,M: props(P,n,(0,0,-.04),s,r,leafy(n,lod))
def rock1(specs,m=None): return lambda P,M: boulders(P,M[m] if m else None,specs)
# name: (builder, heading, frame width u, frame height u, look height)
SPR={'comandancia':(comandancia,.3,9.5,8.5,1.5),'casa':(rancho,.45,5.4,4.4,.5),'cuartel':(lambda P,M:cuartel(P,M,'tile'),-.3,8.8,6,.9),'cuartel_b':(lambda P,M:cuartel(P,M,'thatch'),-.3,8.8,6,.9),'mangrullo':(mangrullo,.4,10.6,7.4,2.2),'granja':(cultivo,-.3,5.6,4.6,.2),
'frutales':(frutales,0,7.6,6.4,.9),'monte':(monte,0,9.6,8,1.4),'veta':(veta,.2,5.2,4.2,.3),'cantera':(cantera,-.2,5.2,4.2,.3),'obra':(obra,.3,4.8,4,.3),'ruina':(ruina,.2,5,4,.1),
'arbol1':(tree1('tree_small_02',.95,.5),0,9.6,8.4,1.7),'arbol2':(tree1('tree_small_02',.8,2.6),0,8.4,7.4,1.5),'arbol3':(tree1('jacaranda_tree',.2,.4),0,11,9,1.8),'arbol4':(tree1('island_tree_01',.72,1.2),0,8,7,1.4),'arbol5':(tree1('searsia_burchellii',.55,2.2),0,5.2,4.4,.7),'arbol6':(tree1('island_tree_02',.85,3),0,7.8,6.4,1.2),
'mata1':(tree1('searsia_burchellii',.42,1,'searsia_burchellii_medium_LOD1'),0,3,2.6,.4),'mata2':(tree1('searsia_burchellii',.45,3,'searsia_burchellii_small_LOD1'),0,2.6,2.2,.3),'mata3':(tree1('searsia_lucida',.7,1),0,2.4,2,.3),
'pasto1':(lambda P,M:tuft(P,M,'pasto',.8),0,1.8,1.5,.1),'pasto2':(lambda P,M:tuft(P,M,'pasto',1.1),0,2,1.6,.1),'seco1':(lambda P,M:tuft(P,M,'seco',.85),0,1.8,1.5,.1),'seco2':(lambda P,M:tuft(P,M,'seco',1.15),0,2,1.6,.1),'cortadera1':(lambda P,M:tuft(P,M,'cortadera',.8),0,3.6,3.2,.5),'cortadera2':(lambda P,M:tuft(P,M,'cortadera',.62),1,3,2.6,.4),
'roca1':(rock1([('namaqualand_boulder_05',0,0,-.05,.55,.3)]),0,2,1.6,.1),'roca2':(rock1([('namaqualand_boulder_03',0,0,-.05,.5,1.3)]),0,2.4,2,.2),'roca3':(rock1([('namaqualand_boulders_01',0,0,0,1.1,.2)]),0,2.4,1.8,.1),
'cerro1':(rock1([('namaqualand_cliff_02',0,.3,-.25,.27,.1)]),0,10,7,.8),'cerro2':(rock1([('namaqualand_cliff_02',0,.2,-.3,.21,-.35),('namaqualand_boulder_02',.4,-.9,-.05,.55,.4)]),0,8,6,.6),'cerro3':(rock1([('namaqualand_boulder_02',0,0,-.1,1.1,.5),('namaqualand_boulder_03',1.3,-.4,-.1,.9,2),('namaqualand_boulder_05',-1.2,-.5,-.05,.9,1)]),0,6.4,5,.5)}
def build(name,M):
    P=bpy.data.objects.new('root',None); bpy.context.scene.collection.objects.link(P); f,a,*_=SPR[name]; f(P,M); P.rotation_euler=(0,0,a); return P
def puente(P,M):
    n=36
    for i in range(n): x=-4.3+i*8.6/(n-1); box(M['plank'],P,(x,rnd.uniform(-.05,.05),.12),(.225,3.4+rnd.uniform(-.1,.1),.07),(rnd.uniform(-.01,.01),0,rnd.uniform(-.015,.015)))
    for s in(-1,1):
        for i in range(8): x=-4.1+i*8.2/7; rod(M['beam'],P,(x,s*1.72,-.4),(x,s*1.72,.72),.075,.065)
        for z in(.42,.68): rod(M['beam'],P,(-4.35,s*1.72,z),(4.35,s*1.72,z),.045)
        box(M['beam'],P,(0,s*1.62,.05),(8.7,.14,.12))
SPR['puente']=(puente,0,11,5.6,.1)
def zapallo(P,c,r,M):
    seg=40; rows=[]
    for i in range(13):
        t=pi*i/12; rows.append([V(*c)+V(r*sin(t)*cos(a)*(1+.09*abs(cos(a*5))-.05),r*sin(t)*sin(a)*(1+.09*abs(cos(a*5))-.05),-r*.72*cos(t)*(1-.16*(sin(t)<.35)))for a in [2*pi*j/seg for j in range(seg)]])
    surf(mat('zapallo',(.62,.2,.03),.5,noise=.25,scale=6),P,rows,thick=0); rod(mat('tallo',(.17,.17,.06),.8),P,V(*c)+V(0,0,r*.55),V(*c)+V(.05,-.02,r*.95),r*.14,r*.09)
def i_alimento(P,M):
    zapallo(P,(-.16,.08,.21),.3,M); zapallo(P,(.27,.2,.16),.22,M); W=mat('choclo',(.82,.55,.12),.55,noise=.3,scale=40,bump=1); C=mat('chala',(.42,.45,.14),.8)
    for x,a in((.16,.25),(.38,-.15)): body(W,P,[[(V(x,-.34,.07),.07),(V(x+a*.5,-.06,.1),.062),(V(x+a*.8,.1,.1),.03)]],.012,1); body(C,P,[[(V(x-a*.1,-.42,.06),.075),(V(x+.06+a*.2,-.22,.05),.05)]],.014,1)
def i_madera(P,M): logs(P,M,0,0,3,.85)
def i_oro(P,M):
    G=mat('onza',(.83,.52,.13),.3,1,noise=.12,scale=20,bump=.2)
    for x,y,n in[(-.2,.1,9),(.14,.16,6),(.0,-.2,4),(.36,-.1,3)]:
        for k in range(n): lathe(G,P,(x+rnd.uniform(-.012,.012),y+rnd.uniform(-.012,.012),k*.042),[(.002,.0),(.15,0),(.158,.008),(.158,.03),(.15,.038),(.135,.034),(.002,.034)],seg=26,sub=0,thick=0)
    lathe(G,P,(.3,-.34,.05),[(.002,.0),(.15,0),(.158,.008),(.158,.03),(.15,.038),(.002,.034)],seg=26,sub=0,tilt=(.35,.25,0),thick=0)
def i_piedra(P,M):
    for x,y,z,r in[(-.2,.05,.13,.2),(.24,.1,.13,-.15),(.03,.07,.385,.35)]: box(M['stone'],P,(x,y,z),(.4,.3,.25),(0,0,r),.03)

def galpon(P,M):
    # Barraca: long whitewashed store with a wide gate, hides and sacks outside.
    W=1.75; box(M['cal'],P,(0,.3,.68),(2*W,1.7,1.36),bevel=.02); prism(M['cal'],P,-W+.01,W-.01,[(-.55,1.34),(1.15,1.34),(.3,2.08)])
    gable(P,M,0,.3,W+.14,1.05,1.05,1.24,2.12,'tile'); door(P,M,-.1,-.56,0,.95,1.05); window(P,M,1.15,-.56,.95,.3,.28); window(P,M,-1.25,-.56,.95,.3,.28)
    for y in(-.1,.7): window(P,M,W+.01,y,.95,.3,.28,'x',1)
    S=mat('arpillera',(.42,.33,.2),.95,noise=.5,scale=40,bump=.9)
    for x,y,z,a in[(.75,-.95,.13,.1),(1.05,-.98,.13,-.3),(.9,-.93,.35,.5),(1.36,-.9,.13,.7)]: body(S,P,[((x,y,z),(.2,.14,.13),(0,0,a))],.03,3)
    props(P,'wooden_barrels_01',(-1.35,-1.05,0),.34,.4); props(P,'wooden_crate_02',(-.85,-.98,0),.5,.3); props(P,'wooden_crate_02',(-.86,-.97,.27),.42,1.0)
    for i in range(4): x=1.95+i*.02; 
    rod(M['beam'],P,(2.05,-.6,0),(2.05,-.6,.95),.03); rod(M['beam'],P,(2.05,.75,0),(2.05,.75,.95),.03); rod(M['beam'],P,(2.05,-.68,.93),(2.05,.83,.95),.022)
    H=mat('cuero',(.27,.13,.065),.75,noise=.6,scale=6,bump=.4)
    for i in range(3): y=-.4+i*.42; surf(H,P,[[V(2.05+.06*sin(v*3)+.02,y+u*.34+.02*sin(v*9),.95-v*.62*(1-.18*abs(u-.5))) for u in [k/6 for k in range(7)]] for v in (0,.3,.65,1)],close=False,thick=.012)
def carreta(P,M,x=0,y=0,r=0,s=1):
    # Tucumán ox cart: two tall wheels, straw body, hide roof.
    Q=bpy.data.objects.new('carreta',None); bpy.context.scene.collection.objects.link(Q); Q.parent=P
    for sy in(-1,1):
        for k in range(12):
            a=k*2*pi/12; b=a+2*pi/12; c=lambda t,rr:(rr*cos(t),sy*.5,.62+rr*sin(t))
            rod(M['beam'],Q,c(a,.58),c(b,.58),.045,.045,8); rod(M['beam'],Q,(0,sy*.5,.62),c(a,.56),.022,.02,6)
        rod(M['old'],Q,(0,sy*.4,.62),(0,sy*.62,.62),.09,.08,12)
    rod(M['beam'],Q,(0,-.6,.62),(0,.6,.62),.04); box(M['plank'],Q,(0,0,.74),(1.9,.74,.06)); rod(M['beam'],Q,(.8,0,.7),(2.35,0,.55),.045,.035); rod(M['beam'],Q,(2.2,-.4,.6),(2.2,.4,.6),.035)
    for i in range(7):
        x0=-.9+i*.3
        for sy in(-1,1): rod(M['cane'],Q,(x0,sy*.36,.76),(x0,sy*.38,1.25),.018)
    T=[V(0,.4*cos(a),1.22+.42*sin(a)) for a in [pi*k/10 for k in range(11)]]
    surf(mat('toldo',(.46,.36,.23),.9,noise=.5,scale=5,bump=.5),Q,[[t+V(-.98+u*.49,0,.012*sin(u*5+k)) for k,t in enumerate(T)] for u in range(5)],close=False,thick=.025)
    for sy in(-1,1): box(M['thatchbed'],Q,(0,sy*.37,1.0),(1.86,.04,.46))
    Q.location=(x,y,0); Q.rotation_euler=(0,0,r); Q.scale=(s,)*3; return Q
def pulperia(P,M):
    # Corner store: wall with a barred counter window, straw awning, benches and a cart.
    w,d,h=1.3,.72,1.12; box(M['cal2'],P,(-.35,.35,h/2),(2*w,2*d,h),bevel=.02); prism(M['cal2'],P,-.35-w+.01,-.35+w-.01,[(.35-d,h-.02),(.35+d,h-.02),(.35,h+.62)])
    gable(P,M,-.35,.35,w+.18,d+.18,d+.2,h-.05,h+.66,'thatch'); window(P,M,.25,.35-d-.012,.68,.62,.46); door(P,M,-.85,.35-d-.012,0,.42,.86,'paint')
    slope(P,M,(-1.75,-1.25,.86),(1.05,-1.25,.86),(1.05,-.33,1.1),(-1.75,-.33,1.1),'thatch')
    for x in(-1.65,-.75,.15,.95): rod(M['beam'],P,(x,-1.18,0),(x,-1.18,.9),.035,.03)
    box(M['plank'],P,(.25,-.62,.44),(.95,.28,.04)); 
    for x in(-.12,.62): box(M['plank'],P,(x,-.62,.22),(.05,.24,.44))
    for k in range(5): lathe(M['clay'] if k%2 else M['brass'],P,(-.05+k*.15,-.62,.46),[(.03,0),(.045,.05),(.02,.11),(.024,.14)],seg=10)
    props(P,'wine_barrel_01',(-1.55,-.85,0),.4); props(P,'wine_barrel_01',(-1.25,-1.02,0),.36,1); flag(P,M,1.0,-1.2,0,2.0,.7); carreta(P,M,1.75,.25,-1.2,.62)
def i_carreta(P,M): carreta(P,M)
SPR['galpon']=(galpon,.35,7.2,6,.9); SPR['pulperia']=(pulperia,-.25,7.2,6,.8); SPR['carreta']=(carreta,.35,5.6,4.2,.8)
