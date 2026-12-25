import sys; sys.path.insert(0,__file__.rsplit('/',1)[0])
from builds import *
from units import pose
ARGS=sys.argv[sys.argv.index('--')+1:]; W,H,SP=int(ARGS[0]),int(ARGS[1]),int(ARGS[2])
s=reset(SP,sun=4.4,sky=1,transparent=False); s.view_settings.exposure=-.42; s.cycles.transparent_max_bounces=10
M=bmats(); R=random.Random(11)
n=s.world.node_tree; e=n.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(PH+'/sky.hdr'); mp=n.nodes.new('ShaderNodeMapping'); tc=n.nodes.new('ShaderNodeTexCoord'); n.links.new(tc.outputs['Generated'],mp.inputs[0]); n.links.new(mp.outputs[0],e.inputs[0]); mp.inputs['Rotation'].default_value=(0,0,math.radians(float(ARGS[4]) if len(ARGS)>4 else 128)); warm=n.nodes.new('ShaderNodeMixRGB'); warm.blend_type='MULTIPLY'; warm.inputs[0].default_value=1; warm.inputs[2].default_value=(1.08,.93,.74,1); n.links.new(e.outputs[0],warm.inputs[1]); n.links.new(warm.outputs[0],n.nodes['Background'].inputs[0]); n.nodes['Background'].inputs[1].default_value=.62
for o in bpy.data.objects:
    if o.type=='LIGHT': o.data.color=(1,.58,.28); o.data.energy*=1.35; o.data.angle=.02; o.rotation_euler=Vector((-2.6,12,2.5)).to_track_quat('Z','Y').to_euler()
# ground: broad swells, dry pasture
G=tex('campo','withered_grass',.16,(.34,.29,.13),.8,1)
N=90; vs=[];fs=[]
hz=lambda x,y: .22*math.sin(x*.13+1)*math.cos(y*.09)+.1*math.sin(x*.4+y*.27)+max(0,y-90)*.012
for j in range(N+1):
    for i in range(N+1): x=(i/N-.5)*320; y=-18+(j/N)**2*330; vs.append((x,y,hz(x,y)))
for j in range(N):
    for i in range(N): k=j*(N+1)+i; fs.append((k,k+1,k+N+2,k+N+1))
pydata(G,None,vs,fs,True)
def tufts(kind,variants,count,smin,smax,dens):
    src=[]
    for v in range(variants):
        P=bpy.data.objects.new('t',None); s.collection.objects.link(P); tuft(P,M,kind,1); c=bpy.data.collections.new(kind+str(v))
        for o in list(P.children): o.parent=None; s.collection.objects.unlink(o); c.objects.link(o)
        src.append(c)
    for i in range(count):
        d=3+90*R.random()**dens; ang=R.uniform(-.62,.62); x,y=d*math.sin(ang),-12+d*math.cos(ang)
        if kind=='cortadera' and (d<13 or abs(x-6)<4 and y<12): continue
        if abs(x-8.5)<5.5 and abs(y-16.5)<4.5 or (abs(x-(1+(y-2)*.16))<1.0 and y<14): continue
        o=bpy.data.objects.new('i',None); o.instance_type='COLLECTION'; o.instance_collection=R.choice(src); s.collection.objects.link(o); o.location=(x,y,hz(x,y)-.02); k=R.uniform(smin,smax); o.scale=(k,k,k*R.uniform(.8,1.25)); o.rotation_euler=(R.uniform(-.1,.1),R.uniform(.02,.2),R.uniform(0,6.3))
tufts('seco',5,5200,.9,1.9,1.5); tufts('pasto',4,1500,.7,1.4,1.4); tufts('cortadera',3,46,1.0,1.6,1.0)
def put(f,x,y,r,k=1.0):
    P=bpy.data.objects.new('p',None); s.collection.objects.link(P); f(P,M); P.location=(x,y,hz(x,y)); P.rotation_euler=(0,0,r); P.scale=(k,)*3; return P
K=1.32
put(comandancia,9.0,17,-.32,K); put(rancho,17.5,21,-.5,K); put(rancho,1.2,25,.35,K); put(mangrullo,15.5,12.0,.3,1.15)
for x,y,k,r in [(3.6,21.5,1.75,1),(14.2,24,2.1,2.5),(20.5,16,1.6,4),(-15,44,2.2,1),(-9,52,2.4,3),(25,46,2.6,.4),(-26,60,2.6,2),(4,60,2.4,5),(-20,58,2.3,.3)]: props(None,'tree_small_02',(x,y,hz(x,y)-.05),k,r,leafy('tree_small_02'))
TE=[(.40,.045,.035),(.46,.46,.46)]
for nm,c in (('team',(.36,.03,.022)),('teamd',(.2,.02,.016)),('coat',(.17,.075,.035))):
    b=M[nm].node_tree.nodes; ra=[x for x in b if x.type=='VALTORGB'][0].color_ramp.elements; ra[0].color=(*[v*.8 for v in c],1); ra[1].color=(*[min(1,v*1.2) for v in c],1)
def man(k,x,y,r,a='idle',i=0,n=1,S=1.14): P=pose(M,k,a,i,n); P.location=(x,y,hz(x,y)); P.rotation_euler=(0,0,r); P.scale=(S,)*3; return P
for q,(x,y,r,a,i) in enumerate([(4.0,8.8,.75,'walk',1),(6.0,10.0,.7,'walk',3),(4.9,12.6,.8,'walk',5),(7.1,13.2,.75,'walk',7),(2.6,14.6,.8,'walk',2)]): man('jinete',x,y,r,a,i,8,1.12)
for i in range(7): man('lancero',9.6+i*.85,11.2+i*.33,-.15+.12*math.sin(i*3),'idle')
man('peon',14.2,9.4,-1.2,'walk',2,8); man('peon',2.2,21.6,.6)
c=bpy.data.cameras.new('c'); c.lens=40; c.sensor_width=36; o=bpy.data.objects.new('c',c); s.collection.objects.link(o); o.location=(2.2,-9.5,2.2); o.rotation_euler=(Vector((3.4,16,3.5))-o.location).to_track_quat('-Z','Y').to_euler(); s.camera=o

# evening haze by distance
s.view_layers[0].use_pass_mist=True; s.world.mist_settings.start=14; s.world.mist_settings.depth=190; s.world.mist_settings.falloff='LINEAR'
s.use_nodes=True; t=s.node_tree; t.nodes.clear(); rl=t.nodes.new('CompositorNodeRLayers'); mx=t.nodes.new('CompositorNodeMixRGB'); cv=t.nodes.new('CompositorNodeMath'); cv.operation='MULTIPLY'; cv.inputs[1].default_value=.62
al=t.nodes.new('CompositorNodeMath'); al.operation='LESS_THAN'; al.inputs[1].default_value=.995; am=t.nodes.new('CompositorNodeMath'); am.operation='MULTIPLY'
t.links.new(rl.outputs['Mist'],al.inputs[0]); t.links.new(rl.outputs['Mist'],cv.inputs[0]); t.links.new(cv.outputs[0],am.inputs[0]); t.links.new(al.outputs[0],am.inputs[1]); t.links.new(am.outputs[0],mx.inputs[0])
t.links.new(rl.outputs['Image'],mx.inputs[1]); mx.inputs[2].default_value=(.78,.44,.21,1)
gl=t.nodes.new('CompositorNodeGlare'); gl.glare_type='FOG_GLOW'
co=t.nodes.new('CompositorNodeComposite'); t.links.new(mx.outputs[0],gl.inputs[0]); t.links.new(gl.outputs[0],co.inputs[0])
s.render.resolution_x,s.render.resolution_y=W,H; s.render.image_settings.color_mode='RGB'; render(ARGS[3]); print('## scene')
