import sys,json,time; sys.path.insert(0,__file__.rsplit('/',1)[0])
from builds import *
from units import pose,ANIMS,clear
from pueblo import *
PPU=60; UP=math.sin(math.atan2(41,38)) # screen height of one world unit of altitude = cos(elev)
def maskmode(on):
    s=bpy.context.scene; s.cycles.use_denoising=not on; s.cycles.samples=6 if on else SAMPLES; s.view_settings.view_transform='Raw' if on else 'AgX'
    if not on: s.view_settings.look='AgX - Medium High Contrast'
    c=bpy.data.objects.get('catcher'); c.hide_render=on
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        n=m.node_tree.nodes; l=m.node_tree.links; o=next((x for x in n if x.type=='OUTPUT_MATERIAL' and x.is_active_output),None)
        if not o: continue
        e=n.get('MASK')
        if not e:
            e=n.new('ShaderNodeEmission'); e.name='MASK'; k=m.get('mask',''); e.inputs[0].default_value=(k=='team',k=='coat',0,1)
        if on:
            if o.inputs['Surface'].links and o.inputs['Surface'].links[0].from_node!=e: k=o.inputs['Surface'].links[0].from_socket; m['src']=k.node.name; m['sock']=k.name; l.new(e.outputs[0],o.inputs['Surface'])
        elif 'src' in m: l.new(n[m['src']].outputs[m['sock']],o.inputs['Surface'])
def shot(path,mask):
    render(path+'.png')
    if mask: maskmode(True); render(path+'_m.png'); maskmode(False)
def frame(w,h,z,ppu=PPU):
    px,py=round(w*ppu),round(h*ppu); camera(0,0,z,px/ppu,px,py); return [px/2,py/2+z*ppu*41/math.hypot(38,41)*0+z*ppu*(41/math.hypot(38,41)),ppu]
args=sys.argv[sys.argv.index('--')+1:]; mode=args[0]; SAMPLES=int(os.environ.get('SAMPLES',40)); OUT=os.environ.get('SALIDA',OUT)
if mode=='b':
    os.makedirs(OUT+'/w',exist_ok=True)
    for n in args[1:]:
        LOADED.clear(); MATS.clear(); rnd.seed(7); s=reset(SAMPLES); M=cloth(); catcher(80); build(n,M); _,a,w,h,z=SPR[n]; k=1.5 if False else 1
        s.view_settings.exposure=.5 if n[:4] in('arbo','mata','mont','frut') else .15; an=frame(w,h,z); bare=n[:5] in('arbol','mata1','mata2','mata3','pasto','seco1','seco2','corta','roca1','roca2','roca3','cerro') or n in('monte','veta','cantera','frutales','ruina','obra')
        shot(f'{OUT}/w/{n}',not bare); json.dump(an,open(f'{OUT}/w/{n}.json','w')); print('##',n,flush=True)
else:
    kind=args[1]; frames=[(a,i,n) for a,n in ANIMS for i in range(n)]; sel=[int(x) for x in args[2:]]; os.makedirs(OUT+'/s',exist_ok=True)
    s=reset(SAMPLES); s.cycles.samples=SAMPLES=20; M=bmats(); catcher(90); S=1.14 if kind!='jinete' else 1.1
    w,h,z=(5.0,4.2,.7) if kind=='jinete' else (4.8,3.8,.6) if kind=='lancero' else (3.8,3.2,.55)
    px,py=round(w*PPU),round(h*PPU); w,h=px/PPU,py/PPU; k=41/math.hypot(38,41); sn=38/math.hypot(38,41)
    json.dump([px/2,py/2+z*PPU*k,PPU,px,py],open(f'{OUT}/s/{kind}.json','w')); camera(0,0,z,w*4,px*4,py*4)
    for q in sel:
        a,i,n=frames[q]; f=f'{OUT}/s/{kind}_{a}{i}'
        if os.path.exists(f+'_m.png'): continue
        P=pose(M,kind,a,i,n); col=bpy.data.collections.new('pose'); items=[P]
        for o in items: items.extend(o.children)
        for o in items: s.collection.objects.unlink(o); col.objects.link(o)
        P.scale=(S,)*3; E=[]
        for d in range(16):
            e=bpy.data.objects.new('i',None); e.instance_type='COLLECTION'; e.instance_collection=col; s.collection.objects.link(e); E.append(e)
            e.location=((d%4-1.5)*w,(1.5-d//4)*h/sn,0); e.rotation_euler=(0,0,d*2*math.pi/16)
        shot(f,True); print('##',f,flush=True)
        for e in E: bpy.data.objects.remove(e)
        clear(P); bpy.data.collections.remove(col)
