from lib import *
import bmesh
MATS={}
def mat(name,color,rough=.75,metal=0,noise=.25,scale=14,bump=.25,mask=None,emit=None):
    """Simple cloth/leather/metal material with subtle procedural breakup. mask: 'team' | 'coat'."""
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Specular IOR Level'].default_value=.25
    t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=6
    c=n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'],t.inputs['Vector'])
    r=n.new('ShaderNodeValToRGB'); lo=[x*(1-noise) for x in color]; hi=[min(1,x*(1+noise)) for x in color]
    r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7
    r.color_ramp.elements[0].color=(*lo,1); r.color_ramp.elements[1].color=(*hi,1)
    l.new(t.outputs['Fac'],r.inputs['Fac']); l.new(r.outputs['Color'],b.inputs['Base Color'])
    if bump:
        u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.02
        l.new(t.outputs['Fac'],u.inputs['Height']); l.new(u.outputs['Normal'],b.inputs['Normal'])
    m['mask']=mask or ''; MATS[name]=m; return m
def tex(name,folder,scale=1.0,tint=(1,1,1),bump=.6,rough=None,mask=None,sat=1,val=1,rot=0):
    """Box-projected photographic material; scale = repeats per world unit."""
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    c=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(scale,)*3; mp.inputs['Rotation'].default_value=(0,0,rot)
    l.new(c.outputs['Object'],mp.inputs['Vector'])
    def img(k,cs):
        p=f'{PH}/tex/{folder}/{k}.jpg'
        if not os.path.exists(p): return None
        i=n.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(p,check_existing=True); i.image.colorspace_settings.name=cs
        i.projection='BOX'; i.projection_blend=.15; l.new(mp.outputs['Vector'],i.inputs['Vector']); return i
    d=img('Diffuse','sRGB'); hs=n.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=sat; hs.inputs['Value'].default_value=val
    mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs['Factor'].default_value=1; mx.inputs['B'].default_value=(*tint,1)
    l.new(d.outputs['Color'],hs.inputs['Color']); l.new(hs.outputs['Color'],mx.inputs['A']); l.new(mx.outputs['Result'],b.inputs['Base Color'])
    r=img('Rough','Non-Color')
    if r and rough is None: l.new(r.outputs['Color'],b.inputs['Roughness'])
    else: b.inputs['Roughness'].default_value=rough or .85
    b.inputs['Specular IOR Level'].default_value=.25
    h=img('Displacement','Non-Color')
    if h:
        u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.06
        l.new(h.outputs['Color'],u.inputs['Height']); l.new(u.outputs['Normal'],b.inputs['Normal'])
    m['mask']=mask or ''; MATS[name]=m; return m
def link(me,m,parent=None,name='o'):
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    if parent: o.parent=parent
    return o
def smooth(me,flag=True):
    for p in me.polygons: p.use_smooth=flag
def body(m,parent,limbs,voxel=.018,it=4,seg=10):
    """limbs: list of [(point,radius),...] chains or (centre,(rx,ry,rz),rot) ellipsoids, fused into one organic mesh."""
    bm=bmesh.new()
    for L in limbs:
        if isinstance(L,tuple):
            c,r,e=L; M=Matrix.LocRotScale(Vector(c),Euler(e),Vector(r)); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1,matrix=M); continue
        for (p,r) in L: bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r,matrix=Matrix.Translation(Vector(p)))
        for (p,r),(q,s) in zip(L,L[1:]):
            p,q=Vector(p),Vector(q); d=q-p
            if d.length<1e-5: continue
            M=Matrix.Translation((p+q)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4()
            bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=s,depth=d.length,matrix=M)
    me=bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o=link(me,m,parent)
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=voxel; r.use_smooth_shade=True
    s=o.modifiers.new('s','SMOOTH'); s.iterations=it; s.factor=.5
    return o
def rod(m,parent,a,b,r,r2=None,seg=8):
    a,b=Vector(a),Vector(b); d=b-a; bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=d.length,matrix=Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4())
    me=bpy.data.meshes.new('rod'); bm.to_mesh(me); bm.free(); smooth(me); return link(me,m,parent)
def box(m,parent,c,s,rot=(0,0,0),bevel=.0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1,matrix=Matrix.LocRotScale(Vector(c),Euler(rot),Vector(s)))
    me=bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free(); o=link(me,m,parent)
    if bevel: v=o.modifiers.new('v','BEVEL'); v.width=bevel; v.segments=2
    return o
def surf(m,parent,rows,close=True,thick=.012,sub=1):
    """Lofted surface through rings of points."""
    n=len(rows[0]); V=[tuple(p) for r in rows for p in r]; F=[]
    for i in range(len(rows)-1):
        for j in range(n if close else n-1):
            k=(j+1)%n; F.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j))
    me=bpy.data.meshes.new('surf'); me.from_pydata(V,[],F); me.update(); smooth(me); o=link(me,m,parent)
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    if thick: t=o.modifiers.new('t','SOLIDIFY'); t.thickness=thick
    return o
def lathe(m,parent,c,prof,seg=20,tilt=(0,0,0),squash=1,sub=1,thick=.01):
    M=Matrix.LocRotScale(Vector(c),Euler(tilt),Vector((1,1,1)))
    return surf(m,parent,[[M@Vector((r*math.cos(a)*squash,r*math.sin(a),z)) for a in [2*math.pi*i/seg for i in range(seg)]] for r,z in prof],thick=thick,sub=sub)
def ik(a,b,l1,l2,pole):
    a,b=Vector(a),Vector(b); d=b-a; L=min(d.length,(l1+l2)*.999); d.normalize(); x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(0,l1*l1-x*x))
    p=Vector(pole); p=(p-d*p.dot(d)).normalized(); return a+d*x+p*h, a+d*L
