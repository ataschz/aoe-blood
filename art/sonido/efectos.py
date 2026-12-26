"""Noises of the town: free recordings, trimmed, and others made from scratch.
python -I efectos.py <recordings dir> <out dir>"""
import sys, wave, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR=32000; D,O=sys.argv[1:3]; R=np.random.default_rng(12)
def load(name,a,b,ext='ogg'):
    raw=subprocess.run(['ffmpeg','-v','error','-ss',str(a),'-t',str(b-a),'-i',f'{D}/{name}/a.{ext}','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,'<f4').astype(float)
def band(x,lo,hi,n=2): return sosfilt(butter(n,[lo,hi],'band',fs=SR,output='sos'),x)
def high(x,f,n=3): return sosfilt(butter(n,f,'high',fs=SR,output='sos'),x)
def low(x,f,n=2): return sosfilt(butter(n,f,'low',fs=SR,output='sos'),x)
def fade(x,a=.02,b=.12):
    x=x.copy(); i,j=int(a*SR),int(b*SR); x[:i]*=np.linspace(0,1,i); x[-j:]*=np.linspace(1,0,j)**1.5; return x
def loop(x,s=1.5):
    """Folds the end over the start, with equal power, so that it repeats."""
    k=int(s*SR); u=np.linspace(0,np.pi/2,k); y=x[:-k].copy(); y[:k]=y[:k]*np.sin(u)+x[-k:]*np.cos(u); return y
def save(name,x,peak=.8,rms=None):
    x=x/np.abs(x).max()*peak
    if rms:
        x=x*rms/np.sqrt((x**2).mean()); x=np.tanh(x/peak)*peak
    with wave.open(f'{O}/{name}.wav','wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
    print(name,round(len(x)/SR,2),end='  ')
n=lambda s:int(s*SR); t=lambda s:np.arange(n(s))/SR
def outdoors(x,wet=.12,tail=.5,k=9):
    ir=R.normal(size=n(tail))*np.exp(-t(tail)*k); ir=band(ir,200,5000); ir/=np.sqrt((ir**2).sum()); y=np.concatenate([x,np.zeros(n(tail))]); return y+wet*fftconvolve(y,ir)[:len(y)]
# Animals, recorded.
save('gallo1',fade(high(load('gallo',2.85,5.5),300))); save('gallo2',fade(high(load('gallo2',2.6,4.2),350)))
save('oveja1',fade(high(load('oveja',.5,1.8),250))); save('oveja2',fade(high(load('oveja',5.55,7.25),250)))
save('oveja3',fade(high(load('oveja2',10.0,11.4),250)))
save('vaca',fade(high(load('vaca2',.1,2.15),70),.1,.2))
save('caballo',fade(high(load('caballo',.02,2.2),200),.02,.4))
g=high(load('gallina2',2,58),500); e=low(np.abs(band(g,500,1500)),12); picks=[]
for _ in range(3):
    k=int(e.argmax()); picks.append(k); e[max(0,k-n(3)):k+n(3)]=0
for i,k in enumerate(picks): save(f'gallina{i+1}',fade(g[max(0,k-n(.45)):k+n(.75)],.04,.2))
p=high(load('perro',0,5.4),250); e=low(np.abs(p),14); k=int(e.argmax()); save('perro',fade(p[max(0,k-n(.35)):k+n(.8)],.02,.25))
save('campana',fade(load('campana',.75,8.6,'wav'),.005,2.5))
y=load('yunque',1.0,9.2); save('yunque',fade(high(y,250),.01,.3))
save('gente',loop(band(load('gente2',12,29.5,'flac'),140,4200)),rms=.13); save('fuego',loop(high(load('fuego',4,13.5,'wav'),60)),rms=.09)
# Works, from scratch: iron on rock, mallets, a frame saw, hammers.
def ring(fs,ds,amps,s): return sum(a*np.sin(2*np.pi*f*t(s)+R.random()*6)*np.exp(-t(s)*d) for f,d,a in zip(fs,ds,amps))
def pick():
    k=R.uniform(.92,1.08); x=ring([k*2150,k*3420,k*5230,k*7100],[34,46,60,80],[1,.7,.5,.3],.4); c=R.normal(size=n(.4))*np.exp(-t(.4)*130); d=low(R.normal(size=n(.4)),300)*np.exp(-t(.4)*45)*4; return outdoors(x*.5+c*.9+d*.5+gravel(),.16)
def gravel():
    x=np.zeros(n(.4))
    for _ in range(9):
        i=n(R.uniform(.05,.3)); m=n(.012); x[i:i+m]+=band(R.normal(size=m),1500,7000,1)*np.exp(-np.arange(m)/90)*R.uniform(.05,.22)
    return x
def chisel():
    k=R.uniform(.93,1.07); return outdoors(ring([k*3900,k*5600,k*8200],[55,70,90],[1,.6,.4],.22)*.5+R.normal(size=n(.22))*np.exp(-t(.22)*210)*.7,.14)
def hammer():
    k=R.uniform(.9,1.1); return outdoors(ring([k*330,k*610,k*1240,k*2300],[38,50,70,100],[1,.8,.5,.25],.25)+R.normal(size=n(.25))*np.exp(-t(.25)*170)*.8,.16)
for i in(1,2,3): save(f'pico{i}',fade(pick(),.001,.1)); save(f'cincel{i}',fade(chisel(),.001,.08)); save(f'martillo{i}',fade(hammer(),.001,.08))
def stroke(s,up):
    x=t(s)/s; env=np.sin(np.pi*x)**.6; teeth=.55+.45*np.sin(2*np.pi*np.cumsum((26+30*np.sin(np.pi*x)))/SR); y=band(R.normal(size=n(s)),700 if up else 480,5200 if up else 3400); wood=band(R.normal(size=n(s)),180,420)*1.2; return (y+wood)*env*teeth
save('sierra',np.concatenate([np.concatenate([stroke(.40,0),np.zeros(n(.03)),stroke(.36,1)*.75,np.zeros(n(.035))]) for _ in range(6)]),rms=.12)
# A field in the open: wind, crickets far away.
w=np.zeros(n(19)); m=len(w); g=low(R.normal(size=m),.35,1); g/=g.std(); w=band(R.normal(size=m),90,700,1)*(1+.45*g)+.25*band(R.normal(size=m),1500,5000,1)*(1+.8*np.roll(g,900)); save('viento',loop(w,2.5),rms=.07)
c=np.zeros(n(9))
for f,rate,ph in((4300,2.1,0),(4650,1.7,.3),(3950,2.4,.55)):
    x=t(9); on=((x*rate+ph)%1)<.42; c+=np.sin(2*np.pi*f*x)*np.clip(np.sin(2*np.pi*33*x),0,1)*low(on.astype(float),30)*R.uniform(.5,1)
save('grillos',loop(c,1),rms=.06)
# Birds of the pampa, whistled by a machine: chingolo, tero, hornero, benteveo.
def whistle(notes,harm=(1,.12,.04)):
    out=[]; ph=0
    for f0,f1,s,a in notes:
        if a==0: out.append(np.zeros(n(s))); continue
        x=np.linspace(0,1,n(s)); f=f0+(f1-f0)*x; p=ph+2*np.pi*np.cumsum(f)/SR; ph=p[-1]; e=np.clip(np.minimum(x/.14,(1-x)/.2),0,1)**.8; out.append(a*e*sum(h*np.sin(p*(i+1)) for i,h in enumerate(harm)))
    return outdoors(np.concatenate(out),.22,.7,7)
save('chingolo1',whistle([(3900,3850,.28,.8),(1,1,.05,0),(4700,4500,.3,1),(1,1,.05,0),(3600,4200,.26,.9),(1,1,.04,0)]+[(5200,3700,.035,.7),(1,1,.02,0)]*9))
save('chingolo2',whistle([(4300,4250,.32,.9),(1,1,.06,0),(3700,3650,.3,1),(1,1,.05,0)]+[(4900,3600,.045,.7),(1,1,.03,0)]*6))
tero=[(1500,2350,.07,.9),(2350,1750,.11,1),(1,1,.07,0)]; save('tero',whistle(tero*2+[(1,1,.18,0)]+tero*3+[(1,1,.12,0)]+tero*2,(1,.55,.4,.25,.12)))
h=[]
for i in range(34): f=3300+500*np.sin(i/34*np.pi)-i*9; h+=[(f*1.12,f*.86,.042-.014*np.sin(i/34*np.pi),.5+.5*np.sin((i+4)/38*np.pi)),(1,1,.032-.013*np.sin(i/34*np.pi),0)]
save('hornero',whistle(h,(1,.4,.2,.08)))
save('benteveo',whistle([(2300,3300,.13,.8),(3300,2500,.14,1),(1,1,.05,0),(2500,3200,.1,.7),(3200,2300,.12,.8),(1,1,.06,0),(2700,3500,.16,1),(3500,1900,.24,1)],(1,.5,.35,.15)))
# Cart wheel complaining, and hooves on earth.
x=t(1.5); f=620+70*np.sin(2*np.pi*.9*x)+25*np.sin(2*np.pi*3.1*x); ph=2*np.pi*np.cumsum(f)/SR; sq=(np.sin(ph)+.5*np.sin(2*ph)+.3*np.sin(3.01*ph))*np.clip(np.sin(2*np.pi*.95*x),0,1)**2; rum=low(R.normal(size=len(x)),160)*3*(1+.5*np.sin(2*np.pi*2.2*x)); save('carro',fade(outdoors(sq*.22+rum*.6,.1),.2,.5))
def hoof(): s=.12; return ring([190,310],[55,70],[1,.5],s)+low(R.normal(size=n(s)),900)*np.exp(-t(s)*70)*1.4
x=np.zeros(n(1.7))
for i in range(4):
    for a,b in((0,1),(.11,.7),(.2,.85)): k=n(.05+i*.38+a); y=hoof()*b; x[k:k+len(y)]+=y
save('galope',fade(outdoors(x,.08),.01,.3))
