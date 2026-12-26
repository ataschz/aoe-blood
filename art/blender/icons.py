import sys; sys.argv=[a for a in sys.argv]; exec(open(__file__.rsplit('/',1)[0]+'/bake.py').read().split("args=sys.argv")[0].replace('__file__',repr(__file__)))
SAMPLES=64; os.makedirs(OUT+'/i',exist_ok=True)
U={'peon':('peon','idle',.95,1.22,1.18,.35),'lancero':('lancero','idle',1.05,1.2,1.3,.5),'fusilero':('fusilero','idle',1.0,1.26,1.2,.5),'jinete':('jinete','walk',2.5,1.2,2.2,.75)}
B={'comandancia':(5.7,1.5),'casa':(3.5,.6),'cuartel':(5.0,.8),'cuartel_b':(5.0,.8),'mangrullo':(5.0,2.1),'granja':(4.0,.1),'frutales':(4.6,1.1),'monte':(5.4,1.4),'veta':(3.3,.4),'cantera':(3.4,.4),'galpon':(4.7,.9),'pulperia':(4.9,.75),'carreta':(3.5,.75)}
R={'alimento':(i_alimento,1.15,.16),'madera':(i_madera,1.1,.2),'oro':(i_oro,1.0,.12),'piedra':(i_piedra,1.0,.22)}
def cam(w,z,el,px=176,x=0):
    s=bpy.context.scene; c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=w; o=bpy.data.objects.new('c',c); s.collection.objects.link(o); d=Vector((0,-math.cos(el),math.sin(el))); o.location=Vector((x,0,z))+d*60; o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); s.camera=o; s.render.resolution_x=s.render.resolution_y=px
for n in sys.argv[sys.argv.index('--')+1:]:
    LOADED.clear(); MATS.clear(); s=reset(SAMPLES,sun=3.6,sky=1.0); M=bmats(); catcher(60)
    for o in bpy.data.objects:
        if o.type=='LIGHT': o.rotation_euler=Vector((-20,-26,26)).to_track_quat('Z','Y').to_euler()
    if n in U: k,a,w,z,_,ang=U[n]; P=pose(M,k,a,3 if a=='walk' else 0,8 if a=='walk' else 1); P.rotation_euler=(0,0,ang); bpy.data.objects['catcher'].hide_render=True; cam(w,z,.16,x=.1 if n=='jinete' else 0)
    elif n in B:
        w,z=B[n]; build(n,M); s.view_settings.exposure=.5 if n in('monte','frutales') else .15; cam(w,z,.52)
    else: f,w,z=R[n]; P=bpy.data.objects.new('r',None); s.collection.objects.link(P); f(P,M); P.rotation_euler=(0,0,-.35); s.view_settings.exposure=.2; cam(w,z,.62)
    shot(f'{OUT}/i/{n}',n in U or n in list(B)[:6] or n=='pulperia'); print('##',n,flush=True)
