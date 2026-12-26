# People and animals of the settlement, the work crews and the buildings of a growing town.
from builds import *
from units import *
from units import horse, person, head, hat, poncho, torso, feet, legs, arm, lerp
def V(*a): return Vector(a)
def cloth():
    M=bmats()
    M['ropa']=mat('ropa',(.44,.44,.44),.92,noise=.16,scale=24,bump=.4,mask='coat')
    M['panio']=mat('panio',(.46,.46,.46),.92,noise=.14,scale=26,bump=.4,mask='team')
    M['pelaje']=mat('pelaje',(.44,.44,.44),.8,noise=.12,scale=6,bump=.15,mask='coat')
    M['pluma']=mat('pluma_',(.46,.44,.41),.95,noise=.35,scale=30,bump=.8,mask='coat')
    M['asta']=mat('asta',(.5,.43,.32),.5,noise=.3); M['hocico']=mat('hocico',(.16,.1,.08),.6); M['cresta']=mat('cresta',(.5,.03,.02),.6); M['pico']=mat('pico',(.55,.32,.08),.5)
    M['lana']=mat('lana',(.62,.56,.46),1,noise=.28,scale=26,bump=1.4); M['sotana']=mat('sotana',(.03,.027,.03),.9,noise=.3); M['mimbre']=mat('mimbre',(.4,.27,.12),.9,noise=.4,scale=40)
    M['lienzo']=tex('lienzo','worn_plaster_wall',.6,(.9,.82,.66),.3,.95) ; M['agua']=mat('agua',(.05,.07,.07),.08,noise=.1,bump=0); return M
# ---------------------------------------------------------------- people
def skirt(m,G,pel,ph,swing,r0=.12,r1=.27,down=.66,seg=28):
    rows=[]
    for q,(u) in enumerate([0,.12,.3,.55,.8,1]):
        rr=r0+(r1-r0)*u**.7; z=.07-down*u
        rows.append([pel+V(rr*cos(a)*(1+.06*u*sin(9*a)),rr*sin(a)*(1+.06*u*sin(8*a+1))+swing*u*cos(a)*.5+.03*u*sin(ph*2)*(1 if sin(a)>0 else -1),z) for a in [2*pi*j/seg for j in range(seg)]])
    surf(m,G,rows,thick=.012)
def civil(M,P,kind,anim,t):
    G=P; walking=anim=='walk'; ph=t*2*pi; bob=.018*cos(2*ph) if walking else 0
    f=feet(t,.15 if kind in('mujer','cura') else .17,.07) if walking else [(.04,0),(-.04,0)]
    pel=V(0,0,.735+bob); chest=pel+V(0,-.02 if walking else 0,.29); neck=chest+V(0,0,.13); sw=sin(ph)*.14 if walking else 0
    shR,shL=chest+V(-.15,0,.05),chest+V(.15,0,.05)
    if kind=='vecino':
        legs(M,G,pel,f,'trouser','boot',.052); torso(M['shirt'],G,pel,chest,neck,.128); seg=24
        surf(M['ropa'],G,[[c+V(rr*1.14*cos(a),rr*.92*sin(a)-(.012 if sin(a)<0 else 0),dz) for a in [lerp(-pi/2+.22,1.5*pi-.22,j/seg) for j in range(seg+1)]] for c,rr,dz in [(neck,.075,-.03),(chest,.152,.075),(chest,.15,-.06),(pel,.135,.06),(pel,.15,-.04),(pel,.165,-.15)]],close=False,thick=.014)
        lathe(M['panio'],G,pel+V(0,0,.035),[(.126,0),(.13,.04),(.126,.075)],squash=1.1); hf,e=head(M,G,neck+V(0,-.012,.135)); hat(M,G,hf,e,'felt')
        body(M['panio'],G,[[(neck+V(-.055,-.03,-.01),.028),(neck+V(0,-.07,-.03),.032),(neck+V(.055,-.03,-.01),.028)]],.013,2)
        arm(M,G,shR,shR+V(-.05,-.03-sw,-.43),'ropa'); arm(M,G,shL,shL+V(.05,-.03+sw,-.43),'ropa')
    if kind=='paisano':
        legs(M,G,pel,f,'trouser','leather',.055); torso(M['shirt'],G,pel,chest,neck)
        poncho(M,G,neck+V(0,0,-.005),.5,.25,.2,.21,swing=.02*sin(ph) if walking else 0,flap=.03 if walking else 0,twist=.5*sin(ph) if walking else 0)
        hf,e=head(M,G,neck+V(0,-.012,.135)); hat(M,G,hf,e,'straw'); arm(M,G,shR,shR+V(-.06,-.03-sw,-.42),'shirt'); arm(M,G,shL,shL+V(.06,-.03+sw,-.42),'shirt')
    if kind=='mujer':
        body(M['boot'],G,[[(V(s*.07,y,.045+z),.036),(V(s*.07,y-.1,.035+z*.6),.03)] for s,(y,z) in zip((-1,1),f)],.014,2)
        skirt(M['ropa'],G,pel,ph,sw*.35); torso(M['shirt'],G,pel,chest,neck,.108); hf,e=head(M,G,neck+V(0,-.012,.13),beard=False)
        body(M['hair'],G,[(tuple(hf(0,.1,.0)),(.055,.05,.055),e),[(hf(0,.1,-.03),.03),(hf(.01,.1,-.2),.02)]],.012,2)
        seg=20; surf(M['panio'],G,[[neck+V(rr*1.25*cos(a),rr*.95*sin(a)+.01,dz-(.1*k*max(0,sin(a)))) for a in [2*pi*j/seg for j in range(seg)]] for rr,dz,k in [(.066,.03,0),(.12,-.02,.1),(.165,-.1,.6),(.178,-.19,1.4)]],thick=.012)
        arm(M,G,shL*1.0+V(-.02,0,0),shL+V(.05,-.03+sw,-.4),'shirt',r=.038); b=pel+V(-.27,-.05,.16); arm(M,G,shR+V(.02,0,0),b+V(-.04,-.03,.06),'shirt',(-1,.4,-.4),r=.038)
        lathe(M['mimbre'],G,b+V(0,0,-.08),[(.02,0),(.1,.0),(.135,.12),(.13,.125),(.09,.02)],seg=16); body(M['cane'],G,[(tuple(b+V(.02*i-.03,.03*(i%2)-.02,.04)),(.05,.05,.04),(0,0,0)) for i in range(4)],.014,1)
    if kind=='cura':
        body(M['boot'],G,[[(V(s*.07,y,.045+z),.036),(V(s*.07,y-.1,.035+z*.6),.03)] for s,(y,z) in zip((-1,1),f)],.014,2)
        skirt(M['sotana'],G,pel,ph,sw*.35,.13,.235,.67); torso(M['sotana'],G,pel,chest,neck,.13); lathe(M['shirt'],G,neck+V(0,0,-.03),[(.06,0),(.062,.035)],thick=.01,sub=0); lathe(M['belt'],G,pel+V(0,0,.05),[(.128,0),(.13,.03)],squash=1.1,thick=.008)
        hf,e=head(M,G,neck+V(0,-.012,.135),beard=False); lathe(M['felt'],G,hf(0,.01,.06),[(.21,.0),(.2,.012),(.1,.012),(.098,.07),(.06,.09),(.003,.092)],tilt=e,thick=.01)
        arm(M,G,shR,chest+V(-.05,-.2,-.12),'sotana',(-1,.3,-.6)); arm(M,G,shL,chest+V(.05,-.2,-.12),'sotana',(1,.3,-.6)); box(M['leather'],G,chest+V(0,-.22,-.1),(.13,.05,.16),(-.3,0,0))
# ---------------------------------------------------------------- animals
def quad(M,G,t,g,hip,yf,yb,h,l,r,m,hoof,x=.1,lift=.14):
    L=[];H=[]
    for i,(s,y0,off) in enumerate([(-1,yf,0),(1,yf,.5),(-1,yb,.75),(1,yb,.25)]):
        p=(t+off)%1; st=g
        if g==0: fy,fz=y0+[-.03,.03,.04,-.03][i]*h,0
        elif p<.62: fy=y0+lerp(-st,st,p/.62); fz=0
        else: q=(p-.62)/.38; fy=y0+lerp(st,-st,q); fz=lift*h*sin(q*pi)
        top=V(s*hip,y0,h); an=V(s*x,fy,.05*h+fz); k,an=ik(top,an,l,l,(0,-1,0) if i<2 else (0,1,0)); L.append([(top,r*1.9),(k,r*1.05),(lerp(k,an,.5),r*.8),(an,r*.85)]); H.append([(an,r*.95),(an+V(0,-.02,-.04*h),r*1.05)])
    return L,H
def vaca(M,P,anim,t,ox=False,G=None):
    G=G or P; g=.2 if anim=='walk' else 0; low=anim=='pasta'; ph=t*2*pi; nod=.03*sin(2*ph)*(g>0); lie=anim=='echada'; dz=-.42 if lie else 0
    f=lambda x,y,z: V(x,y,z+dz)
    if lie: L=[[(V(s*.2,-.42,.2),.09),(V(s*.24,-.72,.09),.055),(V(s*.2,-.5,.06),.045)] for s in(-1,1)]+[[(V(s*.22,.5,.2),.12),(V(s*.36,.3,.09),.06),(V(s*.34,.6,.06),.045)] for s in(-1,1)]; H=[]
    else: L,H=quad(M,G,t,g,.17,-.5,.56,.66,.312,.054,None,None,.15)
    poll=f(0,-1.02,1.02-nod) if not low else f(.06,-1.0,.5); muz=f(0,-1.36,.78-nod) if not low else f(.1,-1.12,.1)
    L+=[(tuple(f(0,-.42,.86)),(.235,.32,.31),(0,0,0)),(tuple(f(0,.05,.82)),(.275,.5,.31),(0,0,0)),(tuple(f(0,.5,.88)),(.245,.27,.28),(0,0,0)),(tuple(f(0,-.35,1.1)),(.1,.22,.12),(0,0,0)),
      [(f(0,-.6,.92),.21),(f(0,-.82,.98 if not low else .74),.15),(poll,.115)],[(poll,.12),(lerp(poll,muz,.5),.1),(muz,.075)],[(f(0,-.62,.72),.09),(f(0,-.84,.78 if not low else .5),.05)]]
    for s in(-1,1): L.append([(poll+V(s*.1,.03,.02),.045),(poll+V(s*.24,.05,-.02),.022)])
    body(M['pelaje'],G,L,.024,5); body(M['hocico'],G,[(tuple(muz+V(0,-.02,-.01)),(.078,.06,.062),(0,0,0))]+H,.016,2)
    k=1.5 if ox else 1; body(M['asta'],G,[[(poll+V(s*.08,.02,.07),.03),(poll+V(s*.2*k,-.0,.12),.024),(poll+V(s*.27*k,-.05,.12+.12*k),.01)] for s in(-1,1)],.012,2)
    body(M['mane'],G,[[(f(0,.77,1.0),.03),(f(.02*sin(ph),.83,.7),.022),(f(.03*sin(ph),.84,.42 if not lie else .5),.045),(f(.03*sin(ph),.84,.32 if not lie else .46),.015)]],.014,2)
    if not ox and not lie: body(M['hocico'],G,[(tuple(f(0,.38,.52)),(.09,.11,.07),(0,0,0))],.02,2)
def oveja(M,P,anim,t):
    g=.1 if anim=='walk' else 0; low=anim=='pasta'; L,H=quad(M,P,t,g,.09,-.22,.24,.34,.165,.026,None,None,.08)
    r2=random.Random(3); c=[(tuple(V(r2.gauss(0,.05),lerp(-.3,.32,i/13),.43+r2.gauss(0,.025))),(.155+r2.uniform(-.02,.03),.14,.15+r2.uniform(-.02,.02)),(r2.random(),r2.random(),0)) for i in range(14)]
    body(M['lana'],P,c,.02,2); poll=V(0,-.44,.56) if not low else V(.02,-.46,.27); muz=V(0,-.6,.47) if not low else V(.03,-.53,.08)
    body(M['lana'],P,[[(V(0,-.3,.47),.12),(lerp(V(0,-.3,.47),poll,.75),.085)]],.018,2)
    body(M['hocico'],P,[[(poll,.062),(lerp(poll,muz,.5),.055),(muz,.038)]]+[[(poll+V(s*.05,.01,.01),.02),(poll+V(s*.13,.03,-.02),.012)] for s in(-1,1)]+L+H,.012,2)
def perro(M,P,anim,t):
    g=.13 if anim=='walk' else 0; ph=t*2*pi; sit=anim=='idle'
    if sit:
        L=[[(V(s*.06,-.16,.34),.045),(V(s*.06,-.2,.02),.022),(V(s*.06,-.25,.02),.02)] for s in(-1,1)]+[[(V(s*.08,.14,.13),.075),(V(s*.1,.0,.05),.035),(V(s*.1,-.08,.02),.02)] for s in(-1,1)]; L+=[[(V(0,-.12,.37),.095),(V(0,.05,.25),.1),(V(0,.16,.13),.1)]]; poll=V(0,-.2,.56); muz=V(0,-.36,.5); tail=[(V(0,.24,.08),.025),(V(.1,.36,.04),.018),(V(.2,.38,.04),.01)]
    else:
        L,_=quad(M,P,t,g,.055,-.19,.2,.32,.158,.022,None,None,.055); L+=[(tuple(V(0,-.14,.35)),(.085,.14,.1),(0,0,0)),[(V(0,-.16,.36),.09),(V(0,.05,.36),.07),(V(0,.2,.36),.078)]]; poll=V(0,-.34,.5+.015*sin(2*ph)); muz=poll+V(0,-.17,-.05); tail=[(V(0,.27,.38),.024),(V(.03*sin(ph),.37,.47),.018),(V(.05*sin(ph),.4,.56),.008)]
    L+=[[(V(0,-.2,.42),.065),(poll,.06)],[(poll,.066),(lerp(poll,muz,.5),.045),(muz,.03)],tail]+[[(poll+V(s*.045,.02,.03),.026),(poll+V(s*.06,.03,.1),.008)] for s in(-1,1)]
    body(M['pelaje'],P,L,.013,3); body(M['boot'],P,[(tuple(muz+V(0,-.025,.008)),(.018,.016,.015),(0,0,0))],.007,1)
def gallina(M,P,anim,t):
    k=1.15; a=sin(t*2*pi)*.05; peck=anim=='pasta'; hd=V(0,-.16,.33) if not peck else V(.01,-.24,.07); q=lambda v:tuple(V(*v)*k)
    body(M['pluma'],P,[(q((0,0,.19)),(.088,.13,.088),(.15,0,0)),[(V(0,.09,.22)*k,.06),(V(0,.17,.32)*k,.035),(V(0,.2,.36)*k,.012)],[(V(0,-.08,.21)*k,.062),(lerp(V(0,-.08,.21),hd,.6)*k,.04),(hd*k,.034)]],.012,2)
    body(M['cresta'],P,[(tuple((hd+V(0,-.005,.035))*k),(.008,.03,.022),(0,0,0)),(tuple((hd+V(0,-.03,-.025))*k),(.01,.01,.018),(0,0,0))],.006,1); rod(M['pico'],P,(hd+V(0,-.025,0))*k,(hd+V(0,-.065,-.01))*k,.012,.002)
    for s in(-1,1): rod(M['pico'],P,V(s*.035,0,.12)*k,V(s*.035,s*a,.01)*k,.009); rod(M['pico'],P,V(s*.035,s*a+.02,.01)*k,V(s*.035,s*a-.045,.006)*k,.009)
def nandu(M,P,anim,t):
    g=.2 if anim=='walk' else 0; ph=t*2*pi; low=anim=='pasta'; L=[]
    for s,o in((-1,0),(1,.5)):
        p=(t+o)%1; st=g; fy,fz=(lerp(-st,st,p*2),0) if p<.5 else (lerp(st,-st,p*2-1),.16*sin((p*2-1)*pi)*(g>0)); 
        if g==0: fy,fz=s*.03,0
        k,an=ik(V(s*.07,.03,.72),V(s*.06,fy,.05+fz),.36,.36,(0,1,0)); L.append([(V(s*.07,.03,.74),.075),(k,.032),(an,.02),(an+V(0,-.1,-.03),.014)])
    body(M['hocico'],P,L,.014,2); hd=V(0,-.42,1.4+.02*sin(2*ph)) if not low else V(.04,-.62,.2); mid=V(0,-.36,1.08) if not low else V(.02,-.55,.6)
    body(M['pluma'],P,[(tuple(V(0,.04,.82)),(.19,.32,.2),(.1,0,0)),(tuple(V(0,.24,.78)),(.17,.2,.17),(.4,0,0)),[(V(0,-.2,.86),.1),(mid,.04),(lerp(mid,hd,.85),.03),(hd,.044)]],.02,3); rod(M['pico'],P,hd+V(0,-.03,0),hd+V(0,-.14,-.015),.02,.004)
def caballo(M,P,anim,t): horse(M,P,'paso' if anim=='walk' else 'pasta' if anim=='pasta' else 'idle',t,False)
def sub(P,loc,rot=0,s=1):
    e=bpy.data.objects.new('s',None); bpy.context.scene.collection.objects.link(e); e.parent=P; e.location=loc; e.rotation_euler=(0,0,rot); e.scale=(s,)*3; return e
def yugo(M,P,anim,t,y=0,ox=.42):
    for s in(-1,1): vaca(M,sub(P,(s*ox,y,0)),anim,(t+(.5 if s>0 else 0))%1,True)
    rod(M['beam'],P,(-ox-.25,y-.88,1.2),(ox+.25,y-.88,1.2),.05)
def carro(M,P,anim,t):
    yugo(M,P,anim,t,-1.75); Q=sub(P,(0,1.0,0),-pi/2,.92); C=carreta(Q,M)
    for c in list(C.children):
        c.rotation_mode='XYZ'
    a=t*2*pi/12*3
    # wheels: everything built around the axle turns with the step
    W=sub(C,(0,0,.62)); 
    for c in list(C.children):
        if c.type!='MESH': continue
        v=[c.matrix_basis@x.co for x in c.data.vertices]; ys=[x.y for x in v]
        if min(abs(min(ys)),abs(max(ys)))>.38 and max(x.z for x in v)<1.3 and max(math.hypot(x.x,x.z-.62) for x in v)<.68 and max(abs(y) for y in ys)<.64: c.parent=W; c.location=c.location-V(0,0,.62)
    W.rotation_euler=(0,a,0)
def arado(M,P,anim,t):
    yugo(M,P,anim,t,-1.7); rod(M['beam'],P,(0,-2.5,1.1),(0,-.2,.35),.035); rod(M['beam'],P,(0,-.3,.4),(.03,.62,.95),.032); rod(M['beam'],P,(0,-.05,.45),(0,-.32,.02),.05,.03); box(M['iron'],P,(0,-.3,.04),(.14,.3,.05),(.3,0,0))
    H=sub(P,(.0,1.0,0)); G=H; ph=t*2*pi; f=feet(t); pel=V(0,0,.735); chest=pel+V(0,-.1,.28); neck=chest+V(0,-.03,.13); legs(M,G,pel,f,'trouser','leather',.05); torso(M['shirt'],G,pel,chest,neck,.128); hf,e=head(M,G,neck+V(0,-.012,.135),0,.12); hat(M,G,hf,e,'straw')
    seg=24; surf(M['team'],G,[[pel+V(rr*1.08*cos(a),rr*sin(a),dz) for a in [2*pi*j/seg for j in range(seg)]] for rr,dz in [(.112,.05),(.135,-.03),(.15,-.13),(.15,-.3)]],thick=.01)
    arm(M,G,chest+V(-.15,0,.05),V(.02,-.42,.98),'shirt',(-1,.4,-.4)); arm(M,G,chest+V(.15,0,.05),V(.05,-.3,1.0),'shirt',(1,.4,-.4))
LIVE={ # builder, frames, scale, frame w, h, look height
'vecino':(lambda M,P,a,t:civil(M,P,'vecino',a,t),[('idle',1),('walk',8)],1.14,3.7,2.9,.7),'paisano':(lambda M,P,a,t:civil(M,P,'paisano',a,t),[('idle',1),('walk',8)],1.14,3.7,2.9,.7),
'mujer':(lambda M,P,a,t:civil(M,P,'mujer',a,t),[('idle',1),('walk',8)],1.1,3.7,2.9,.7),'cura':(lambda M,P,a,t:civil(M,P,'cura',a,t),[('idle',1),('walk',6)],1.14,3.7,2.9,.7),
'vaca':(vaca,[('idle',1),('walk',6),('pasta',1),('echada',1)],1,5.2,3.8,.5),'oveja':(oveja,[('idle',1),('walk',4),('pasta',1)],1.1,2.9,2.1,.3),'perro':(perro,[('idle',1),('walk',6)],1.1,2.6,1.9,.25),'gallina':(gallina,[('idle',1),('walk',2),('pasta',1)],1.15,1.5,1.1,.15),
'nandu':(nandu,[('idle',1),('walk',6),('pasta',1)],1,4,3,.6),'caballo':(caballo,[('idle',1),('walk',6),('pasta',1)],1.02,5.2,3.9,.6),'carro':(carro,[('walk',6)],.92,8.6,6.4,.6),'arado':(arado,[('walk',6)],.98,8.4,5.8,.5)}
