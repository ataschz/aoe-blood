# People and animals: blender -b -P bakev.py -- <kind> <frame numbers…>
import sys; ARG=sys.argv[sys.argv.index('--')+1:]; sys.argv=sys.argv[:sys.argv.index('--')+1]+['none']
import os,json; sys.path.insert(0,__file__.rsplit('/',1)[0])
src=open(__file__.rsplit('/',1)[0]+'/bake.py').read().replace("from pueblo import *","").split("args=sys.argv")[0]; exec(src)
from vida import *
kind=ARG[0]; fn,anims,S,w,h,z=LIVE[kind]; frames=[(a,i,n) for a,n in anims for i in range(n)]; sel=[int(x) for x in ARG[1:]] or range(len(frames)); os.makedirs(OUT+'/v',exist_ok=True)
SAMPLES=20; s=reset(SAMPLES); M=cloth(); catcher(140); px,py=round(w*PPU),round(h*PPU); w,h=px/PPU,py/PPU; k=41/math.hypot(38,41); sn=38/math.hypot(38,41)
json.dump([px/2,py/2+z*PPU*k,PPU,px,py,anims],open(f'{OUT}/v/{kind}.json','w')); camera(0,0,z,w*4,px*4,py*4)
for q in sel:
    a,i,n=frames[q]; f=f'{OUT}/v/{kind}_{a}{i}'
    if os.path.exists(f+'_m.png'): continue
    P=bpy.data.objects.new('root',None); s.collection.objects.link(P); fn(M,P,a,i/n if a=='walk' else 0)
    col=bpy.data.collections.new('pose'); items=[P]
    for o in items: items.extend(o.children)
    for o in items: s.collection.objects.unlink(o); col.objects.link(o)
    P.scale=(S,)*3; E=[]
    for d in range(16):
        e=bpy.data.objects.new('i',None); e.instance_type='COLLECTION'; e.instance_collection=col; s.collection.objects.link(e); E.append(e)
        e.location=((d%4-1.5)*w,(1.5-d//4)*h/sn,0); e.rotation_euler=(0,0,d*2*math.pi/16)
    shot(f,True); print('##',f,flush=True)
    for e in E: bpy.data.objects.remove(e)
    clear(P); bpy.data.collections.remove(col)
