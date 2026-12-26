"""Original score of Caudillos: a milonga for the country, a zamba for the town,
an estilo for the evening and a malambo for battle. Composed as code and played
with the MuseScore_General soundfont (MIT).   python musica.py <soundfont> <out dir>"""
import sys, wave, random
import numpy as np, tinysoundfont
from scipy.signal import fftconvolve, butter, sosfilt
SR=44100
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def n(s):
    """'F#4' -> midi"""
    k=N[s[0]]; i=1
    while s[i] in '#b': k+=1 if s[i]=='#' else -1; i+=1
    return k+12*(int(s[i:])+1)
class Score:
    def __init__(s,bpm,seed): s.q=60/bpm; s.ev=[]; s.r=random.Random(seed)
    def note(s,ch,p,beat,dur,vel,loose=.012):
        p=n(p) if isinstance(p,str) else p; t=max(0,beat*s.q+s.r.gauss(0,loose)); v=max(12,min(127,int(vel+s.r.gauss(0,5)))); s.ev+= [(t,1,ch,p,v),(t+dur*s.q,0,ch,p,0)]
    def line(s,ch,beat,seq,vel,oct=0,swell=0):
        """'E5:1 D5:.5 -:1' notes with lengths in beats"""
        t=0; items=seq.split(); 
        for i,x in enumerate(items):
            p,d=x.split(':'); d=float(d)
            if p!='-':
                grace=p[0]=='~'; p=p.strip('~'); k=n(p)+12*oct; u=i/len(items)
                if grace: s.note(ch,k-1 if s.r.random()<.5 else k-2,beat+t-.09,.1,vel*.7)
                s.note(ch,k,beat+t,d*.95,vel+swell*np.sin(u*np.pi)+(6 if t%1==0 else 0))
            t+=d
        return t
    def strum(s,ch,ps,beat,dur,vel,up=False,gap=.016):
        for i,p in enumerate(sorted(map(lambda x:n(x) if isinstance(x,str) else x,ps),reverse=up)): s.note(ch,p,beat+i*gap/s.q,dur,vel-(i*2 if up else 0),.003)
def play(score,sf,length,pro,gains,pans,tail=4):
    """Each channel is rendered alone, then mixed with its own place in the room."""
    out=np.zeros((int((length*score.q+tail)*SR),2),np.float32)
    for ch,(bank,preset) in pro.items():
        sy=tinysoundfont.Synth(samplerate=SR,gain=-3); f=sy.sfload(sf); sy.program_select(0,f,bank,preset,ch==9)
        ev=sorted((e for e in score.ev if e[2]==ch),key=lambda e:(e[0],e[1])); buf=[]; pos=0
        def go(to):
            nonlocal pos
            k=to-pos
            if k>0: buf.append(np.frombuffer(bytes(sy.generate(k)),np.float32).reshape(-1,2).copy()); pos=to
        for t,on,_,p,v in ev:
            go(int(t*SR)); (sy.noteon(0,p,v) if on else sy.noteoff(0,p))
        go(len(out)); x=np.concatenate(buf)[:len(out)]; m=x.mean(1); w=.35; a=(pans[ch]+1)*np.pi/4
        out+= gains[ch]*np.stack([(m*(1-w)+x[:,0]*w)*np.cos(a),(m*(1-w)+x[:,1]*w)*np.sin(a)],1)*1.3
    return out
def room(x,wet=.2,size=1.5,seed=3):
    r=np.random.default_rng(seed); L=int(size*SR); t=np.arange(L)/SR; ir=r.normal(size=(L,2))*np.exp(-t*4.6/size)[:,None]; sos=butter(2,[180,5200],'band',fs=SR,output='sos'); ir=sosfilt(sos,ir,axis=0); ir/=np.sqrt((ir**2).sum(0)); pre=int(.018*SR)
    y=np.stack([fftconvolve(x[:,k],ir[:,k])[:len(x)] for k in(0,1)],1); y=np.concatenate([np.zeros((pre,2)),y])[:len(x)]; return x+wet*y
def save(x,path,loop=None):
    """With loop (seconds), the ringing tail is folded onto the start so it repeats without a seam."""
    if loop:
        k=int(loop*SR); y=x[:k].copy(); t=x[k:2*k]; y[:len(t)]+=t; x=y
    x=x/np.abs(x).max()*.86; x=np.tanh(x*1.15)/np.tanh(1.15*.86)*.86
    with wave.open(path,'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
    print(path,round(len(x)/SR,1),'s')
GUI,GUI2,BAS,FLU,VIO,PER,ACC,CHE=0,1,2,3,4,5,6,7
CH={'Em':['E2','B2','E3','G3','B3','E4'],'Am':['A2','E3','A3','C4','E4'],'B7':['B2','D#3','A3','B3','F#4'],'C':['C3','E3','G3','C4','E4'],'G':['G2','D3','G3','B3','D4','G4'],'D':['D3','A3','D4','F#4'],'D7':['D3','A3','C4','F#4'],'Dm':['D3','A3','D4','F4'],'E7':['E2','B2','E3','G#3','D4','E4'],'F':['F2','C3','F3','A3','C4'],'A':['A2','E3','A3','C#4','E4'],'A7':['A2','E3','G3','C#4','E4'],'Bm':['B2','F#3','B3','D4','F#4'],'F#7':['F#2','C#3','F#3','A#3','E4'],'Gm':['G2','D3','G3','A#3','D4'],'Bb':['A#2','F3','A#3','D4','F4']}
def milonga(sf,out):
    # Milonga campera in E minor, 2/4, 3-3-2 bass under a singing guitar.
    s=Score(76,11); prog='Em Em Am Em Am Em B7 Em C G Am Em C B7 Em Em'.split(); bars=len(prog)*3
    mel=["-:.5 B4:.5 E5:.75 F#5:.25 | G5:1 F#5:.5 E5:.5 | ~C5:.75 B4:.25 A4:1 | -:.5 B4:.5 G4:.5 E4:.5 | -:.5 A4:.5 C5:.5 E5:.5 | ~G5:.75 F#5:.25 E5:1 | D#5:.5 F#5:.5 A5:.5 F#5:.5 | E5:1.5 -:.5 | -:.5 G5:.5 E5:.5 C5:.5 | B4:.75 D5:.25 G5:1 | F#5:.5 E5:.5 C5:.5 A4:.5 | G4:.5 B4:.5 E5:1 | ~E5:.75 D5:.25 C5:.5 G4:.5 | A4:.5 B4:.5 D#5:.5 F#5:.5 | E5:2 | -:2",
         "-:2 | -:.5 E5:.25 F#5:.25 G5:.5 A5:.5 | ~B5:1 A5:.5 G5:.5 | F#5:.5 E5:.5 B4:1 | C5:.5 E5:.5 A5:.75 G5:.25 | F#5:.5 G5:.5 E5:1 | A5:.5 F#5:.5 D#5:.5 B4:.5 | E5:1.5 -:.5 | G5:.75 A5:.25 G5:.5 E5:.5 | D5:.5 B4:.5 G4:1 | ~A4:.5 C5:.5 E5:.5 A5:.5 | G5:1 E5:1 | C5:.5 E5:.5 G5:.5 E5:.5 | D#5:.5 F#5:.5 B4:1 | E4:2 | -:2"]
    for r in range(3):
        for i,c in enumerate(prog):
            b=(r*16+i)*2; ch=CH[c]; lo=ch[0]; hi=ch[-3:]; fifth=ch[1]
            for t,p,v in((0,lo,74),(.75,fifth,58),(1.5,ch[2],62)): s.note(BAS,p,b+t,.9,v)
            for t,p in((.25,hi[0]),(.5,hi[1]),(1,hi[2]),(1.25,hi[1]),(1.75,hi[0])): s.note(BAS,p,b+t,.6,44+(8 if t==1 else 0))
            if i in(7,15): s.strum(GUI2,ch,b+1,1,40)
        if r<2:
            for i,m in enumerate(mel[r].split('|')): s.line(GUI,(r*16+i)*2,m,74,swell=10)
        else:
            for i,m in enumerate(mel[0].split('|')): s.line(FLU,(r*16+i)*2,m,58,0,swell=14)
            for i,m in enumerate(mel[1].split('|')):
                if i%4>1: s.line(GUI,(r*16+i)*2,m,50)
    L=bars*2; save(room(play(s,sf,L,{GUI:(0,24),GUI2:(0,24),BAS:(0,24),FLU:(0,75)},{GUI:1,GUI2:.6,BAS:.72,FLU:.5},{GUI:.18,GUI2:-.3,BAS:-.22,FLU:.35}),.2),out+'/milonga.wav',L*s.q)
def zamba(sf,out):
    # Zamba in A minor. 6/8 against 3/4, guitar strums, bombo, violin answering.
    s=Score(100,23) # beat = quarter of a 3/4 bar
    A='Am Am E7 E7 E7 E7 Am Am Dm Am E7 Am'.split(); B='C C G G F E7 Dm Am Dm Am E7 Am'.split()
    ma="E4:1 A4:.5 C5:1 B4:.5 | A4:2 -:1 | B4:1 D5:.5 F5:1 E5:.5 | D5:2 -:1 | E5:1 D5:.5 C5:1 B4:.5 | ~B4:1.5 G#4:1.5 | A4:1 C5:.5 E5:1.5 | -:3 | F5:1 E5:.5 D5:1 F5:.5 | E5:1 C5:.5 A4:1.5 | B4:.5 C5:.5 D5:.5 B4:.5 G#4:1 | A4:3"
    mb="G5:1 E5:.5 G5:1.5 | ~A5:1 G5:.5 E5:1.5 | D5:1 G5:.5 F5:1 D5:.5 | B4:2 -:1 | A5:1 G5:.5 F5:1 E5:.5 | E5:1 D5:.5 B4:1.5 | F5:1 E5:.5 D5:1 A4:.5 | C5:1.5 E5:1.5 | F5:1 E5:.5 D5:1 F5:.5 | E5:1 C5:.5 A4:1.5 | B4:.5 C5:.5 D5:.5 B4:.5 G#4:1 | A4:3"
    form=[(A,None),(A,ma),(A,ma),(B,mb),(A,None),(B,mb)]; bar=0
    for q,(pr,m) in enumerate(form):
        pr=pr if q else pr[:4]+pr[-4:]
        for i,c in enumerate(pr):
            b=(bar+i)*3; ch=CH[c]; s.note(BAS,ch[0],b,1.4,72); s.note(BAS,ch[1],b+2,.9,58)
            s.strum(GUI2,ch[1:],b+.5,.4,44,True); s.strum(GUI2,ch[1:],b+1,.45,58); s.strum(GUI2,ch[2:],b+1.5,.4,42,True); s.strum(GUI2,ch[1:],b+2,.45,54); s.strum(GUI2,ch[2:],b+2.5,.4,40,True)
            if q: # bombo legüero: rim on the 6/8, skin on 2 and 3
                for t,p,v in((0,37,34),(.5,37,26),(1,35,64),(1.5,37,28),(2,35,78),(2.5,37,24)): s.note(9,p,b+t,.4,v)
        if m:
            lead=GUI if q in(1,3) else VIO
            for i,x in enumerate(m.split('|')):
                s.line(lead,(bar+i)*3,x,76 if lead==GUI else 60,swell=12)
                if lead==GUI and q==3:
                    s.line(VIO,(bar+i)*3,CH[pr[i]][-1].replace('4','5' if i%2 else '4')+':2.9',38)
        elif q:
            for i,c in enumerate(pr):
                for k,p in enumerate(CH[c][1:]+CH[c][-2:0:-1]):
                    if k<6: s.note(GUI,n(p)+12,(bar+i)*3+k*.5,.8,52+8*(k==0))
        bar+=len(pr)
    L=bar*3; save(room(play(s,sf,L,{GUI:(0,24),GUI2:(0,24),BAS:(0,24),VIO:(8,40),9:(128,48)},{GUI:1,GUI2:.5,BAS:.7,VIO:.42,9:.7},{GUI:.15,GUI2:-.35,BAS:-.1,VIO:.4,9:-.05}),.24,1.8),out+'/zamba.wav',L*s.q)
def estilo(sf,out):
    # Estilo in D major: free arpeggios, slow, for the early morning.
    s=Score(58,5); pr='D D A7 D G D A7 D Bm F#7 Bm G D A7 D D'.split()
    m=["-:1 F#4:.5 A4:.5 D5:1 | F#5:1.5 E5:.5 D5:1 | ~C#5:1 E5:.5 G5:.5 F#5:.5 E5:.5 | D5:2 -:1 | B4:.5 D5:.5 G5:1 F#5:.5 E5:.5 | F#5:1 D5:1 A4:1 | G4:.5 A4:.5 C#5:.5 E5:.5 G5:.5 E5:.5 | F#5:2 -:1 | D5:1 F#5:.5 B5:1 A5:.5 | ~A#4:1 C#5:.5 F#5:1.5 | F#5:.5 E5:.5 D5:1 B4:1 | G4:1 B4:.5 D5:1 G5:.5 | F#5:1.5 A4:.5 D5:1 | E5:.5 F#5:.5 E5:.5 C#5:.5 A4:1 | D5:3 | -:3"]
    for r in range(2):
        for i,c in enumerate(pr):
            b=(r*16+i)*3; ch=CH[c]; up=ch+[x for x in ch[-2:0:-1]]; s.note(BAS,ch[0],b,2.8,60)
            for k in range(6): s.note(BAS,up[(k+1)%len(up)],b+k*.5,1.3,40+6*(k==3),.02)
        for i,x in enumerate(m[0].split('|')): s.line(FLU if r else GUI,(r*16+i)*3,x,56 if r else 72,swell=12)
        if r:
            for i,c in enumerate(pr): 
                if i%2: s.note(VIO,n(CH[c][-1])+0,(16+i)*3,2.9,34)
    L=32*3; save(room(play(s,sf,L,{GUI:(0,24),BAS:(0,24),FLU:(0,73),VIO:(0,49)},{GUI:1,BAS:.7,FLU:.45,VIO:.35},{GUI:.2,BAS:-.2,FLU:.3,VIO:-.3}),.3,2.2),out+'/estilo.wav',L*s.q)
def malambo(sf,out):
    # Battle: malambo norteño, 6/8 and 3/4 at once, drums first and guitars like whips.
    s=Score(178,7); pr='Em Am B7 Em'.split(); bars=48
    for i in range(bars):
        b=i*3; c=CH[pr[i%4]]; lev=min(1,.55+i/40)
        for t,p,v in((0,35,96),(1,35,60),(1.5,35,84),(2,35,92),(.5,37,46),(1,37,52),(2.5,37,50)): s.note(9,p,b+t,.4,v*lev,.004)
        if i%4==3:
            for k in range(6): s.note(9,38,b+k*.5,.2,40+k*7,.004)
        if i%8>3 or i>23:
            for t in(0,1.5,2,2.5): s.note(9,41,b+t,.4,70*lev,.004)
        for t,v,up in((0,92,0),(.5,56,1),(1,74,0),(1.5,88,0),(2,82,0),(2.5,60,1)): s.strum(GUI2,c if not up else c[2:],b+t,.42,v*.8*lev,up,.008)
        s.note(BAS,c[0],b,.9,88*lev); s.note(BAS,c[1],b+1.5,.5,74*lev); s.note(BAS,c[0],b+2,.9,82*lev)
        if i>=16: 
            for k,p in enumerate(c[-3:]): s.note(VIO,p,b,2.8,48+14*(i%4==0))
    mel="B4:.5 E5:.5 G5:.5 F#5:.5 E5:.5 D5:.5 | C5:1.5 A4:1.5 | B4:.5 D#5:.5 F#5:.5 A5:.5 F#5:.5 D#5:.5 | E5:3 | E5:.5 G5:.5 B5:.5 A5:.5 G5:.5 F#5:.5 | E5:.5 C5:.5 A4:.5 C5:.5 E5:.5 A5:.5 | F#5:1.5 D#5:.5 B4:1 | E5:3"
    for start,ch,v,o in((8,GUI,84,0),(16,GUI,88,0),(24,CHE,78,-1),(32,GUI,92,0),(32,CHE,70,-1),(40,CHE,84,-1)):
        for i,x in enumerate(mel.split('|')): s.line(ch,(start+i)*3,x,v,o,8)
    L=bars*3; save(room(play(s,sf,L,{GUI:(0,24),GUI2:(0,24),BAS:(0,43),VIO:(0,44),CHE:(0,48),9:(128,48)},{GUI:.8,GUI2:.55,BAS:.7,VIO:.4,CHE:.55,9:1.15},{GUI:.2,GUI2:-.3,BAS:0,VIO:-.4,CHE:.35,9:0}),.18),out+'/malambo.wav',L*s.q)
if __name__=='__main__':
    sf,out=sys.argv[1:3]; which=sys.argv[3:] or ['milonga','zamba','estilo','malambo']
    for w in which: globals()[w](sf,out)
