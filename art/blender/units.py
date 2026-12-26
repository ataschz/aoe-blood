from shapes import *
sin,cos,pi=math.sin,math.cos,math.pi
def lerp(a,b,t): return a+(b-a)*t
def V(*a): return Vector(a)
def materials():
    M={}
    M['skin']=mat('skin',(.42,.235,.145),.6,noise=.08)
    M['shirt']=mat('shirt',(.56,.52,.44),.9,noise=.14)
    M['trouser']=mat('trouser',(.5,.475,.41),.9,noise=.16)
    M['dark']=mat('dark',(.045,.042,.045),.8,noise=.3)
    M['boot']=mat('boot',(.035,.024,.018),.5,noise=.3)
    M['hair']=mat('hair',(.02,.014,.01),.6,noise=.3)
    M['felt']=mat('felt',(.028,.024,.022),.9,noise=.3)
    M['straw']=mat('straw',(.56,.41,.2),.9,noise=.3,scale=40)
    M['wood']=mat('wood',(.21,.115,.055),.65,noise=.4)
    M['cane']=mat('cane',(.42,.28,.13),.65,noise=.3)
    M['steel']=mat('steel',(.62,.63,.65),.28,1,noise=.1,bump=0)
    M['brass']=mat('brass',(.7,.47,.17),.35,1,noise=.1,bump=0)
    M['belt']=mat('belt',(.8,.77,.7),.8,noise=.08)
    M['fleece']=mat('fleece',(.62,.55,.43),1,noise=.3,scale=30,bump=1)
    M['team']=mat('team',(.46,.46,.46),.92,noise=.14,scale=26,bump=.4,mask='team')
    M['teamd']=mat('teamd',(.27,.27,.27),.92,noise=.14,scale=26,mask='team')
    M['stripe']=mat('stripe',(.62,.56,.44),.92,noise=.15)
    M['guarda']=mat('guarda',(.035,.03,.032),.92,noise=.2)
    M['coat']=mat('coat',(.44,.44,.44),.5,noise=.1,scale=5,bump=.05,mask='coat')
    M['mane']=mat('mane',(.03,.022,.018),.7,noise=.4,scale=40)
    M['leather']=mat('leather',(.13,.062,.03),.55,noise=.3)
    M['hoof']=mat('hoof',(.06,.05,.045),.5)
    return M
def head(M,P,c,yaw=0,tilt=0,beard=True):
    e=(tilt,0,yaw); R=Euler(e).to_matrix(); f=lambda x,y,z: c+R@V(x,y,z)
    body(M['skin'],P,[(tuple(c),(.078,.09,.108),e),(tuple(f(0,-.03,-.06)),(.055,.06,.055),e),(tuple(f(0,-.095,-.012)),(.016,.022,.026),e),[(f(0,0,-.05),.047),(f(0,.02,-.15),.052)]],.012,3)
    body(M['hair'],P,[(tuple(f(0,.028,.014)),(.084,.083,.1),e),(tuple(f(0,.05,-.05)),(.072,.05,.06),e)]+([(tuple(f(0,-.092,-.047)),(.045,.02,.016),e),(tuple(f(0,-.066,-.1)),(.042,.036,.03),e)] if beard else []),.012,2)
    return f,e
def hat(M,P,f,e,kind):
    if kind=='straw' or kind=='felt':
        r=.205 if kind=='straw' else .2
        seg=24; R=Euler(e).to_matrix(); c=f(0,.01,.055)
        rows=[]
        for rr,z in [(r,.0),(r*.97,.012),(.13,.004),(.1,.012),(.098,.075),(.085,.11),(.045,.118),(.004,.112)]:
            rows.append([c+R@V(rr*cos(a),rr*1.06*sin(a),z+(.035*abs(cos(a))**2*(rr/r)**2 if kind=='felt' else .014*sin(3*a)*(rr/r)**3)) for a in [2*pi*i/seg for i in range(seg)]])
        surf(M[kind],P,rows,thick=.01)
        lathe(M['team'],P,f(0,.01,.07),[(.104,0),(.103,.03)],tilt=e,thick=.006,sub=0)
    elif kind=='shako':
        lathe(M['felt'],P,f(0,.012,.045),[(.098,0),(.098,.02),(.102,.1),(.113,.185),(.108,.192),(.01,.194)],tilt=e,sub=0)
        lathe(M['team'],P,f(0,.012,.045),[(.105,.008),(.1055,.034)],tilt=e,thick=.006,sub=0)
        lathe(M['belt'],P,f(0,.012,.045),[(.115,.165),(.117,.186)],tilt=e,thick=.006,sub=0)
        body(M['brass'],P,[(tuple(f(0,-.1,.12)),(.026,.008,.032),e)],.008,1)
        body(M['felt'],P,[(tuple(f(0,-.1,.05)),(.07,.05,.007),e)],.01,1)
        body(M['team'],P,[(tuple(f(0,-.085,.265)),(.026,.026,.045),e)],.012,1)
    else: # gorro de manga
        lathe(M['team'],P,f(0,.012,.03),[(.098,0),(.1,.05),(.094,.1),(.07,.15),(.03,.175),(.003,.18)],tilt=e,sub=1)
        lathe(M['guarda'],P,f(0,.012,.03),[(.1035,.004),(.104,.05)],tilt=e,thick=.006,sub=0)
        body(M['team'],P,[[(f(0,.03,.165),.052),(f(.05,.11,.13),.04),(f(.09,.14,.0),.026),(f(.1,.14,-.07),.018)]],.014,2)
def poncho(M,P,neck,down,span,front,back,swing=0,flap=0,twist=0):
    """Rectangular wool blanket draped over the shoulders."""
    seg=32; rows=[]
    for i,t in enumerate([0,.06,.16,.34,.55,.76,.9,1]):
        row=[]
        for j in range(seg):
            a=2*pi*j/seg; sx,sy=cos(a),sin(a)
            sq=1/max(abs(sx),abs(sy))**.45
            w=lerp(.065,span,min(1,t*1.25)**.72)*sq; d=lerp(.065,(front if sy<0 else back),t**.62)*sq
            fold=(1+.075*t*sin(a*7+twist)+.05*t*sin(a*11+2+twist))
            z=-down*(t**1.35)*(1+.17*abs(sy)**2*t-.1*abs(sx)*t)
            z-=.018*(1-abs(sx))*0
            p=V(w*sx*fold+swing*t*t,d*sy*fold+(flap*t*t*(1+.3*sin(a*3)) if sy>0 else flap*.35*t*t),z+(max(0,flap)*.55*t*t if sy>0 else 0))
            row.append(neck+p)
        rows.append(row)
    surf(M['team'],P,rows[:6],thick=.012)
    surf(M['guarda'],P,rows[5:7],thick=.013,sub=1); surf(M['team'],P,rows[6:],thick=.012)
def torso(m,P,pel,chest,neck,w=.135,lean=0):
    return body(m,P,[(tuple(pel),(w*.93,.092,.095),(0,0,0)),[(pel,.1),(lerp(pel,chest,.5),.1),(chest,.105)],(tuple(chest),(w*1.2,.1,.115),(0,0,0)),[(chest+V(-.13,0,.05),.05),(neck+V(0,.005,-.035),.055),(chest+V(.13,0,.05),.05)]],.018,4)
def feet(phase,stride=.17,lift=.09):
    out=[]
    for s in (0,.5):
        p=(phase+s)%1
        if p<.5: y=lerp(-stride,stride,p*2); z=0
        else: y=lerp(stride,-stride,(p-.5)*2); z=lift*sin((p-.5)*2*pi)
        out.append((y,z))
    return out
def legs(M,P,pel,f,cloth='trouser',boots='boot',r=.062):
    L=[];B=[]
    for s,(y,z) in zip((-1,1),f):
        hip=pel+V(s*.075,0,-.03); ank=V(s*.085,y,.075+z)
        k,ank=ik(hip,ank,.33,.33,(s*.1,-1,0)); L.append([(hip,.078),(k,r),(lerp(k,ank,.62),r*.86)])
        pitch=min(.9,z*5)
        B.append([(lerp(k,ank,.55),.056),(ank,.045),(ank+V(0,.012,-.03),.044)]); B.append([(ank+V(0,.01,-.035),.04),(ank+V(0,-.11*cos(pitch),-.045-.1*sin(pitch)),.034)])
    body(M[cloth],P,L,.016,3); body(M[boots],P,B,.014,3)
def arm(M,P,sh,hand,sleeve,pole=(0,.6,-1),r=.045,cuff=None):
    e,h=ik(sh,hand,.23,.23,pole); body(M[sleeve],P,[[(sh,r*1.15),(e,r),(lerp(e,h,.8),r*.82)]],.014,3)
    if cuff: body(M[cuff],P,[[(lerp(e,h,.62),r*1.02),(lerp(e,h,.84),r*1.0)]],.013,1)
    body(M['skin'],P,[[(lerp(e,h,.78),.03),(h,.036)],(tuple(h+(h-e).normalized()*.025),(.032,.032,.034),(0,0,0))],.012,2)
    return h
# --- poses: anim in idle/walk/act/die, t in 0..1
def person(M,P,kind,anim,t):
    G=P
    if anim=='die':
        G=bpy.data.objects.new('fall',None); bpy.context.scene.collection.objects.link(G); G.parent=P
        u=[.35,.8,1][round(t*2)]; G.rotation_euler=(-u*pi/2*.98,0,.25*u); G.location=(0,.12*u,.1*u)
    walking=anim=='walk'; ph=t*2*pi
    bob=.022*cos(2*ph) if walking else 0; f=feet(t) if walking else [(.05,0),(-.05,0)]
    lean=-.03 if walking else 0; act=anim=='act'
    if act: f=[(-.13,0),(.12,0)]
    pel=V(0,0,.735+bob-(.03 if act else 0)); chest=pel+V(0,lean,.29); neck=chest+V(0,lean*.5,.13)
    sw=sin(ph)*.16 if walking else 0
    shR,shL=chest+V(-.155,0,.05),chest+V(.155,0,.05)
    if kind=='peon':
        up=(.5-.5*cos(min(1,t/.55)*pi)) if t<.55 else 1-((t-.55)/.45)**.6 if act else 0
        if act: chest=pel+V(0,lerp(-.12,.02,up),.28); neck=chest+V(0,lerp(-.05,0,up),.13); shR,shL=chest+V(-.15,-.02,.05),chest+V(.15,-.02,.05)
        legs(M,G,pel,f,'trouser','leather',.05)
        # chiripá
        seg=24;rows=[]
        for q,(rr,dz) in enumerate([(.112,.05),(.135,-.03),(.15,-.13),(.155,-.24),(.15,-.31)]):
            rows.append([pel+V(rr*1.08*cos(a)*(1+.05*q*.25*sin(6*a)),rr*sin(a)*(1+.05*q*.25*sin(5*a+1))+(.35*sw*(q/4)*cos(a)),dz+(.05*abs(cos(a))*q/4)) for a in [2*pi*j/seg for j in range(seg)]])
        surf(M['team'],G,rows,thick=.01)
        torso(M['shirt'],G,pel,chest,neck,.128); lathe(M['leather'],G,pel+V(0,0,.045),[(.122,0),(.126,.03),(.122,.06)],squash=1.12)
        hf,e=head(M,G,neck+V(0,-.012,.135),0,.25 if act else 0); hat(M,G,hf,e,'straw')
        body(M['team'],G,[[(neck+V(-.06,-.03,-.01),.03),(neck+V(0,-.075,-.03),.034),(neck+V(.06,-.03,-.01),.03)]],.013,2)
        if act:
            a=lerp(-.55,1.75,up); c=chest+V(0,-.12,.0); dr=V(0,-cos(a),sin(a)); h1=c+dr*.3; h2=c+dr*.12+V(0,0,-.03)
            arm(M,G,shR,h1,'shirt',(-1,0,-.4)); arm(M,G,shL,h2,'shirt',(1,0,-.4)); q=h2-dr*.1; tip=h1+dr*.36
            rod(M['wood'],G,q,tip,.017); nrm=V(0,-dr.z,dr.y)*-1; box(M['steel'],G,tip-dr*.03+nrm*.05,(.03,.16,.1),(math.atan2(dr.z,-dr.y)*-1+pi/2*0,0,0),.008)
        else:
            hR=arm(M,G,shR,shR+V(.02,-.2,-.13),'shirt',(-.6,.5,-1)); arm(M,G,shL,shL+V(.04,-.03+sw,-.43),'shirt')
            q=hR+V(0,-.12,-.2); tip=hR+V(.03,.26,.42); rod(M['wood'],G,q,tip,.017); box(M['steel'],G,tip+V(0,.03,.0),(.03,.13,.1),(-.55,0,0),.008)
    if kind=='lancero':
        thrust=sin(min(1,t*1.6)*pi)**1.5 if act else 0
        legs(M,G,pel,f,'dark','boot'); torso(M['shirt'],G,pel,chest,neck)
        poncho(M,G,neck+V(0,0,-.005),.46,.25,.2,.21,swing=.02*sin(ph) if walking else 0,flap=.03 if walking else 0,twist=.5*sin(ph) if walking else 0)
        hf,e=head(M,G,neck+V(0,-.012,.135)); hat(M,G,hf,e,'manga')
        if act: g=V(-.2,-.2-.3*thrust,.98); d=V(.03,-1,.02).normalized()
        else: g=V(-.27,-.1-sw*.2,.98); d=V(.02,-.1,1).normalized()
        arm(M,G,shR,g,'shirt',(-1,.3,-.6)); 
        if act: arm(M,G,shL,g+d*.32+V(.05,0,0),'shirt',(1,.2,-.5))
        else: arm(M,G,shL,shL+V(.05,-.05+sw,-.4),'shirt')
        a,b=g-d*(.8 if not act else .75),g+d*1.12; rod(M['cane'],G,a,b,.014,.012); rod(M['steel'],G,b,b+d*.17,.024,.001,6)
        s=V(0,1,0) if not act else V(0,0,-1); w=V(.25,.96,0) if not act else V(.2,0,-.97)
        rows=[[b-d*(.03+.2*v)+w*(.27*u*(1-.35*abs(v-.5)*u))+V(.03*sin(u*6+ph),0,0) for u in [0,.25,.5,.75,1]] for v in [0,.33,.66,1]]
        surf(M['team'],G,rows,close=False,thick=.005)
    if kind=='fusilero':
        legs(M,G,pel,f,'trouser','boot'); torso(M['team'],G,pel,chest,neck,.13)
        seg=20; surf(M['team'],G,[[pel+V(rr*1.1*cos(a),rr*sin(a),dz-(.14*max(0,sin(a))*k)) for a in [2*pi*j/seg for j in range(seg)]] for rr,dz,k in [(.115,.05,0),(.135,-.05,.5),(.14,-.09,1)]],thick=.01)
        for s in (-1,1): surf(M['belt'],G,[[lerp(chest+V(s*.12,y0,.13),pel+V(-s*.12,y0,.03),u)+V(o*.022,(y1)*sin(u*pi)*1,o*.012) for u in [0,.2,.4,.6,.8,1]] for o in (-1,1) for y0,y1 in [(-.055,-.085)]],close=False,thick=.012)
        surf(M['belt'],G,[[pel+V(.128*1.1*cos(a),.118*sin(a),dz) for a in [2*pi*j/seg for j in range(seg)]] for dz in (.025,.058)],thick=.01)
        box(M['boot'],G,pel+V(-.11,.09,-.03),(.11,.05,.09),bevel=.01); box(M['leather'],G,chest+V(0,.135,.02),(.22,.085,.2),bevel=.02); rod(M['stripe'],G,chest+V(-.12,.14,.16),chest+V(.12,.14,.16),.045)
        lathe(M['teamd'],G,neck+V(0,0,-.05),[(.062,0),(.064,.05)],thick=.012,sub=0)
        for s in (-1,1): body(M['brass'],G,[(tuple(chest+V(s*.165,0,.1)),(.05,.055,.016),(0,s*.3,0))],.01,1)
        hf,e=head(M,G,neck+V(0,-.012,.135)); hat(M,G,hf,e,'shako')
        if act:
            rec=max(0,1-abs(t-.45)*5)*.06; b=chest+V(-.085,-.08+rec,.14); d=V(.02,-1,.015).normalized()
            arm(M,G,shR,b+d*.1+V(0,0,-.04),'team',(-1,.1,-.3),cuff='teamd'); arm(M,G,shL,b+d*.42+V(0,0,-.04),'team',(.6,0,-1),cuff='teamd')
        else:
            b=V(-.23,.03-sw*.12,.63); d=V(.1,.12,1).normalized(); arm(M,G,shR,b+d*.1,'team',(-.6,.8,-.3),cuff='teamd'); arm(M,G,shL,shL+V(.05,-.03+sw,-.43),'team',cuff='teamd')
        body(M['wood'],G,[[(b-d*.1+V(0,.0,-.025),.034),(b+d*.12,.024),(b+d*.72,.018)]],.012,1); rod(M['steel'],G,b+d*.1+V(0,0,.018),b+d*.98+V(0,0,.018),.013); rod(M['steel'],G,b+d*.96+V(0,0,-.005),b+d*1.24+V(0,0,-.005),.009,.001,5)
def horse(M,P,anim,t,tack=True):
    G=P; ph=t*2*pi; w=anim=='walk' or anim=='act'; g=1 if anim=='walk' else .35 if anim=='act' else .5 if anim=='paso' else 0; low=anim=='pasta'
    if anim=='die':
        u=[.35,.8,1][round(t*2)]; G=bpy.data.objects.new('hf',None); bpy.context.scene.collection.objects.link(G); G.parent=P; G.rotation_euler=(0,u*pi/2*.95,.1); G.location=(0,0,.22*u)
    bz=.045*sin(ph)*g; pit=.055*sin(ph+.9)*g
    R=Euler((pit,0,0)).to_matrix(); o=V(0,0,.92+bz); f=lambda x,y,z:o+R@V(x,y,z)
    nod=.05*sin(ph+.4)*g; poll=f(0,-.80,.44-nod) if not low else f(.05,-.98,-.42); muz=f(0,-1.06,.16-nod) if not low else f(.08,-1.02,-.78)
    L=[(tuple(f(0,-.3,-.01)),(.185,.27,.235),(pit,0,0)),(tuple(f(0,.05,-.03)),(.2,.38,.22),(pit,0,0)),(tuple(f(0,.42,.035)),(.195,.25,.225),(pit,0,0)),
       ([(f(0,-.42,.06),.165),(f(0,-.56,.22),.125),(f(0,-.72,.37),.092),(poll,.078)] if not low else [(f(0,-.42,.04),.165),(f(.01,-.66,-.03),.125),(f(.03,-.86,-.22),.095),(poll,.08)]),[(poll,.082),(lerp(poll,muz,.45),.073),(lerp(poll,muz,.85),.05),(muz,.05)],(tuple(lerp(poll,muz,.28)+R@V(0,.035,-.03)),(.05,.075,.075),(.7,0,0))]
    for s in (-1,1): L.append([(poll+V(s*.042,.02,.05),.026),(poll+V(s*.052,.02,.125),.009)])
    # gallop: hind pair then fore pair
    feetp=[]
    for i,(s,y0,off) in enumerate([(-1,-.36,.0),(1,-.36,.12),(-1,.5,.5),(1,.5,.62)]):
        p=(t+off)%1
        if g==0: fy,fz=y0+[-.03,.04,.05,-.04][i],0
        else:
            st=.36*g
            if p<.42: fy=y0+lerp(-st,st*.9,p/.42); fz=0
            else: q=(p-.42)/.58; fy=y0+lerp(st*.9,-st,q); fz=.26*g*sin(q*pi)
        top=f(s*.115,y0+(.02 if i<2 else -.02),-.06 if i<2 else 0); fet=V(s*.105,fy+.02,.13+fz)
        k,an=ik(top,fet,.42,.42,(0,-1,0) if i<2 else (0,-1,.15))
        if i<2: L.append([(top,.1),(lerp(top,k,.55),.075),(k,.052),(lerp(k,an,.4),.038),(an,.04)])
        else:
            st_,an=ik(top,fet,.4,.46,(0,-1,.0)); hock=lerp(st_,an,.52)+V(0,.075,0); L.append([(top,.145),(st_,.105),(hock,.05),(lerp(hock,an,.5),.036),(an,.04)])
        fold=-fz*1.4; toe=an+V(0,-.035-fold*.1,-.075); feetp.append((an,toe))
        L.append([(an,.04),(toe,.037)])
    body(M['coat'],G,L,.02,6)
    body(M['hoof'],G,[[(b,.042),(b+(b-a).normalized()*.035,.05)] for a,b in feetp],.014,1)
    # mane, tail, ears tips
    crest=[f(0,-.40,.24),f(0,-.52,.36),f(0,-.64,.46),f(0,-.76,.54-nod)] if not low else [f(0,-.42,.2),f(.01,-.6,.14),f(.02,-.78,.02),f(.03,-.92,-.16)]
    body(M['mane'],G,[[(c+V(.028,.02,0),.036),(c+V(.075,.045,-.12),.02)] for c in crest+[lerp(a,b,.5) for a,b in zip(crest,crest[1:])]]+[[(poll+V(0,.02,.07),.032),(lerp(poll,muz,.3)+V(0,-.05,.05),.016)]],.014,2)
    tl=.16*g; body(M['mane'],G,[[(f(0,.64,.12),.036),(f(.01,.74+tl*.5,.02+.05*g),.055),(f(.02*sin(ph),.80+tl*1.4,-.2+.16*g),.06),(f(.04*sin(ph),.80+tl*2.2,-.46+.3*g),.022)]],.016,3)
    if not tack: return G,f,muz
    # tack
    seg=16
    for nm,c0,rx,rz,y,wid in [('leather',0,.212,.236,-.06,.035)]:
        surf(M[nm],G,[[f(rx*cos(a),y+dy,-.02+rz*sin(a)) for a in [2*pi*j/seg for j in range(seg)]] for dy in (-wid,wid)],thick=.01)
    surf(M['team'],G,[[f(.235*sin(a)*(1+.03*sin(q*2)),y,-.03+.262*cos(a)) for a in [lerp(-1.75,1.75,j/12) for j in range(13)]] for q,y in enumerate([-.24,-.1,.1,.29,.36])],close=False,thick=.014)
    body(M['fleece'],G,[(tuple(f(0,.03,.2)),(.17,.24,.07),(pit,0,0))],.02,2)
    for s in (-1,1): surf(M['leather'],G,[[lerp(poll+V(s*.074,0,-.02),muz+V(s*.05,.03,.05),u)+V(s*.006,0,o*.012) for u in (0,.5,1)] for o in (-1,1)],close=False,thick=.008)
    lathe(M['leather'],G,lerp(poll,muz,.78),[(.064,-.012),(.064,.012)],tilt=(-.75,0,0),thick=.008,sub=0)
    return G,f,muz
def rider(M,P,anim,t):
    G,f,muz=horse(M,P,anim,t); ph=t*2*pi; g=1 if anim=='walk' else 0; act=anim=='act'
    pel=f(0,.04,.33)+V(0,0,.02*sin(ph+1)*g); chest=pel+V(0,-.05 if g else -.02,.27); neck=chest+V(0,-.02,.13); shR,shL=chest+V(-.155,0,.05),chest+V(.155,0,.05)
    L=[];B=[]
    for s in (-1,1):
        foot=f(s*.285,-.1,-.27); k,an=ik(pel+V(s*.08,0,-.02),foot,.33,.33,(s*.6,-1,.4)); L.append([(pel+V(s*.08,0,-.02),.08),(k,.066),(lerp(k,an,.4),.056)]); B.append([(lerp(k,an,.25),.058),(an,.045)]); B.append([(an,.04),(an+V(s*.015,-.12,-.02),.033)])
    body(M['trouser'],G,L,.016,3); body(M['boot'],G,B,.014,3); torso(M['shirt'],G,pel,chest,neck)
    poncho(M,G,neck,.44,.27,.21,.24,flap=.2*g+(.05 if act else 0),swing=.02*sin(ph)*g,twist=.6*sin(ph)*g)
    hf,e=head(M,G,neck+V(0,-.012,.135)); hat(M,G,hf,e,'felt')
    arm(M,G,shL,f(.05,-.3,.36),'shirt',(1,.4,-.5))
    if act:
        a=lerp(2.3,-.5,min(1,max(0,(t-.15)/.5))**1.3 if t>.15 else 0); d=V(-.25,-cos(a),sin(a)).normalized(); h=shR+V(-.12,-.1*cos(a)-.1,.28*sin(a)+.05)
    else: d=V(-.12,-.35,.9).normalized(); h=shR+V(-.12,-.2,-.16)
    h=arm(M,G,shR,h,'shirt',(-1,.4,-.4)); up=d.cross(V(1,0,0)).normalized()
    rows=[[h+d*(u*.62)+up*(.05*sin(u*pi*.9)*-1+o*(.02*(1-u*.8)))for u in (0,.25,.5,.75,1)] for o in (-1,1)]; surf(M['steel'],G,rows,close=False,thick=.009); rod(M['brass'],G,h-d*.06,h+d*.04,.022); 
    for s in (1,): rod(M['leather'],G,f(.05,-.3,.36),muz+V(s*.05,.03,0),.007)
BUILD={'peon':lambda M,P,a,t:person(M,P,'peon',a,t),'lancero':lambda M,P,a,t:person(M,P,'lancero',a,t),'fusilero':lambda M,P,a,t:person(M,P,'fusilero',a,t),'jinete':rider}
ANIMS=[('idle',1),('walk',8),('act',6),('die',3)]
def clear(root):
    k=[root]; 
    for o in k: k.extend(o.children)
    for o in k:
        d=o.data; bpy.data.objects.remove(o)
        if d and d.users==0: bpy.data.meshes.remove(d)
def pose(M,kind,anim,i,n):
    P=bpy.data.objects.new('root',None); bpy.context.scene.collection.objects.link(P)
    t=i/n if anim=='walk' else (i/(n-1) if n>1 else 0); BUILD[kind](M,P,anim,t); return P
