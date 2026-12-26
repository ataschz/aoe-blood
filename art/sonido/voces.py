"""Voices of the town and the troop, made with Piper.  python voces.py <models dir> <out dir>"""
import sys, wave, warnings; warnings.filterwarnings("ignore")
import numpy as np
from scipy.signal import resample_poly, butter, sosfilt
from piper import PiperVoice, SynthesisConfig
import difflib, re, unicodedata
from faster_whisper import WhisperModel
M,O=sys.argv[1:3]; part=int(sys.argv[3]) if len(sys.argv)>3 else 0
ear=WhisperModel('small',device='cpu',compute_type='int8',cpu_threads=3)
A,B,C="es_AR-daniela-high","es_ES-davefx-medium","es_MX-ald-medium"
# name: voice, pitch (1 = as recorded), pace, text
L={
 'orden1':(C,.96,.95,"¡A la orden, mi jefe!"),'orden2':(B,.95,.9,"¡Sí, mi comandante!"),'orden3':(C,1.05,.9,"¡Lo que mande, jefe!"),'orden4':(B,1.03,.95,"¡Como usted diga!"),
 'marcha1':(C,1,.9,"¡En marcha!"),'marcha2':(B,.94,.9,"¡Vamos, muchachos!"),'marcha3':(C,.93,.95,"¡Ya vamos para allá!"),
 'ataque1':(C,.97,.9,"¡A la carga, muchachos!"),'ataque2':(B,.96,.9,"¡Al ataque, muchachos!"),'ataque3':(C,1.06,.9,"¡Viva la patria!"),
 'viva_u':(B,.98,1,"¡Viva la Unidad!"),'viva_f':(C,.97,1,"¡Viva la Federación!"),
 'obra1':(C,1.04,.95,"¡Arriba con ese tirante!"),'obra2':(B,1.02,.95,"¡Dale, que ya está!"),
 'pregon1':(A,1.02,1.15,"¡Mazamorra! ¡Mazamorra caliente!"),'pregon2':(C,.95,1.15,"¡Velas! ¡Velas de buen sebo!"),'pregon3':(A,1.1,1.1,"¡Empanadas! ¡Empanadas calientes!"),'pregon4':(B,.93,1.15,"¡Agua fresca! ¡Agua fresca del río!"),'pregon5':(A,.95,1.1,"¡Leche fresca, vecina!"),
 'saludo1':(A,1,1,"Buen día, vecino."),'saludo2':(C,.98,1,"¿Cómo anda, don?"),'saludo3':(B,.95,1,"Buenas y santas."),
 'chicos':(A,1.32,.85,"¡Dale, corré, corré!"),
 'sereno':(B,.9,1.25,"¡Las doce han dado, y sereno!"),
 'aviso_ataque':(B,.95,.95,"¡Se vienen! ¡A las armas!"),'aviso_obra':(C,.97,1,"¡Ya está la obra, patrón!"),
}
v={k:PiperVoice.load(f"{M}/{k}.onnx") for k in(A,B,C)}
def say(voice,text,pace):
    p=v[voice]; out=[]
    for s in p.phonemize(text):
        s=[{'θ':'s','ʎ':'ʝ'}.get(c,c) for c in s]
        a=p.phoneme_ids_to_audio(p.phonemes_to_ids(s),SynthesisConfig(length_scale=pace,noise_scale=.7,noise_w_scale=.7)); a=a[0] if isinstance(a,tuple) else a
        out+=[a.astype(float),np.zeros(int(.16*22050))]
    return np.concatenate(out)
plain=lambda t:re.sub(r'[^a-z ]','',unicodedata.normalize('NFD',t.lower()).encode('ascii','ignore').decode()).strip()
def heard(y,text):
    """How much of the phrase a speech recogniser understands, 0 to 1."""
    z=np.concatenate([np.zeros(6000),y,np.zeros(9000)]); z=resample_poly(z,320,441).astype(np.float32)
    t=" ".join(x.text for x in ear.transcribe(z,language="es",beam_size=2)[0]); return difflib.SequenceMatcher(None,plain(t),plain(text)).ratio(),t.strip()
def finish(name,x,pitch):
    if pitch!=1: x=resample_poly(x,1000,int(pitch*1000))
    x=sosfilt(butter(2,130,'high',fs=22050,output='sos'),x); x/=np.abs(x).max()
    on=np.flatnonzero(np.abs(x)>.015); x=x[max(0,on[0]-500):on[-1]+1600]
    x=np.tanh(x*1.35)/np.tanh(1.35)          # somebody calling out, not reading
    # Outdoors: a short answer from the walls around.
    r=np.random.default_rng(4); n=int(.34*22050); ir=r.normal(size=n)*np.exp(-np.arange(n)/22050*15); ir/=np.sqrt((ir**2).sum()); wet=.13 if name[:3] in('pre','ser','viv','ata','avi','chi') else .05
    y=np.concatenate([x,np.zeros(n)]); y+=wet*np.convolve(x,ir)[:len(y)] if len(x)+n-1>=len(y) else wet*np.pad(np.convolve(x,ir),(0,1))
    y*=.8/np.abs(y).max(); y[-400:]*=np.linspace(1,0,400); return y
only=sys.argv[4:]
for name,(voice,pitch,pace,text) in [i for n,i in enumerate(L.items()) if (i[0] in only if only else n%2==part)]:
    best=(-1,)
    for take in range(6):
        who=voice if take%2==0 or voice==A else (C if voice==B else B)
        y=finish(name,say(who,text,max(1.02,pace)*pitch*(1+.05*(take//2))),pitch); q,t=heard(y,text)
        if q>best[0]: best=(q,y,t,who)
        if q>.93: break
    q,y,t,who=best
    with wave.open(f"{O}/{name}.wav",'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(22050); f.writeframes((y*32767).astype('<i2').tobytes())
    print(name,who[:9],round(len(y)/22050,2),round(q,2),t,flush=True)
