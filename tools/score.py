"""Original score for the courtyard. All instruments are generated from oscillators,
resonant noise, inharmonic modes and excitation envelopes. No sample library."""
from pathlib import Path
import math
import os
import subprocess
import sys
import numpy as np
from scipy import signal
from scipy.fft import rfft, irfft
from scipy.ndimage import gaussian_filter1d
import soundfile as sf
from functools import lru_cache

R = 44100
TAU = np.pi*2
OUT = Path('media/music')
TMP = Path('.cache/score')
TMP.mkdir(exist_ok=True, parents=True)
OUT.mkdir(exist_ok=True, parents=True)
ffmpeg = os.environ.get('FFMPEG') or (Path('.cache/ffmpeg-path').read_text().strip() if Path('.cache/ffmpeg-path').exists() else 'ffmpeg')
rng = np.random.default_rng(1168)
def clock(d):
    return np.arange(round(d*R))/R
def smooth(x):
    p = np.clip(x,0,1)
    return p*p*(3-2*p)
def norm(x,s=1):
    return x * s/max(np.max(abs(x)), 1.e-6)
def hz(n):
    return 440*2**((n-69)/12)
def bp(x,l,h,n=2):
    return signal.sosfilt(signal.butter(n,[l,h],fs=R,btype='bandpass',output='sos'),x)
def noise(t,l,h,q=2):
    return norm(bp(rng.normal(size=len(t)), l, h,q))
def drift(t,speed):
    z=np.arange(0,t[-1]+1/speed,1/speed)
    return np.interp(t,z,rng.normal(size=len(z)))
def oscillator(t,freq):
    return np.cumsum(freq)*(TAU/R)
def normal(x):
    return x/np.sqrt(np.mean(x*x)+1.e-14)
@lru_cache(maxsize=80)
def silk(n,v=0):
    f=hz(n)
    t=clock(4.44 if v==0 else 3.08)
    s=np.zeros_like(t)
    pitch=f*t+.017*np.sin(t*23.5+v)*smooth(t/.54)+.011*drift(t,6)+.029*(1-np.exp(-58*t))
    for k in range(1,30):
        if k*f>14400: break
        gain=(.46+.76*abs(np.sin(k*1.324)))*(.91 if k!=2 else 1.21)/k**.96
        a=np.sin(TAU*pitch*k*(1+.000018*k*k)+rng.random()*.38)
        s+=a*gain*np.exp(-t*(.96+.451*k**.69)*(1+.63*v))
    s+=noise(t,800,7460)*np.exp(-91*t)*.618
    s+=noise(t,229,546)*np.exp(-16*t)*.32
    s+=noise(t,1765,2107)*np.exp(-28*t)*.199
    return norm(s*smooth(t/.0018)*smooth((t[-1]-t)/.23))
@lru_cache(maxsize=92)
def drum(n,variant=0):
    t=clock(2.94)
    f=hz(n)*(1+rng.normal()*.009)
    angle=TAU*f*(t+(.018-.001*variant)*(1-np.exp(-t*28)))
    x=np.zeros_like(t)
    for k,(ratio,a,dec) in enumerate([(1,1,3.8),(1.524,.41,5.9),(1.813,.16,9.3),(2.078,.244,7.44),(2.996,.261,13),(4.173,.13,19),(5.77,.102,37),(7.13,.14,46),(11.09,.075,61)]):
        x+=np.sin(angle*ratio+rng.random()*.41)*np.exp(-dec*t)*a
    x+=noise(t,118,447)*.52*np.exp(-22*t)+noise(t,756,4641)*.92*np.exp(-85*t)
    x+=noise(t,230,3657)*np.exp(-27*t)*.315
    x+=noise(t,55,123)*np.exp(-3.64*t)*.419
    x=np.tanh(1.02*x)
    return norm(x*smooth(t/.00213))
@lru_cache(maxsize=26)
def metal(n,v=1):
    t=clock(6.182);f=hz(n)
    x=0
    for i,m in enumerate([.497,1,1.005,1.4997,2.035,2.49,2.985,3.227,4.102,5.216,6.278,9.632]):
        if f*m>15300: break
        x+=np.sin(TAU*f*m*t+np.exp(-14*t)*.278*i+rng.random())*np.exp(-t*(.59+.097*i**1.25))*(1 if i==1 else .27+.34*rng.random())/max(1,m)**.8
    return norm(x*smooth(t/.011)*smooth((t[-1]-t)/.47))
def flute(n,d,var):
    f=hz(n);t=clock(d+.19)
    vib=(.0076+.0017*var)*np.sin(t*31.37+var+drift(t,1.352)*.7+np.sin(t*4.3))*smooth(t/.41)
    phi=oscillator(t,f*(1+vib+.002*drift(t,11)-.037*np.exp(-t*46)))
    mod=.673+.18*drift(t,3.11)
    x=np.sin(phi)+.216*np.sin(phi*2.013+1.733)+mod*(.137*np.sin(phi*3-.49)+.039*np.sin(phi*5))
    air=noise(t,831,3591)+noise(t,3876,6776)*.66
    x+=air*(.24+.42*np.exp(-11*t))
    env=smooth(t/.117)*smooth((t[-1]-t)/.273)*(.72+.12*drift(t,4.1)+.016*drift(t,18))
    return norm(x*env,.945)
@lru_cache(maxsize=54)
def bow(n,d,style=0):
    t=clock(d+.25)
    f=hz(n);x=0
    for j in range(5 if style==0 else 3):
        v=.0047*np.sin(t*(28+rng.normal()*3.2)+drift(t,2.38)+rng.random()*TAU)
        phi=oscillator(t,f*(1+.0041*rng.normal()+v+.0022*drift(t,7)+.00031*drift(t,36)-.012*np.exp(-t*30)))+rng.random()*TAU
        wave=0
        for k in range(1,min(19,int(6330/f))):
            a=.57+.83*np.exp(-((f*k-319)/164)**2)+.996*np.exp(-((f*k-641)/193)**2)+.43*np.exp(-((f*k-1489)/321)**2)
            wave+=np.sin(k*phi+j*.17)*a/k**(1.34 if not style else 1.11)
        x+=wave*(.72+.146*drift(t,3.44))
    x+=noise(t,526,3459)*.26+noise(t,112,1753)*.51
    env=smooth(t/(.425 if not style else .093))*smooth((t[-1]-t)/(.598 if not style else .266))
    env*=.65+.27*np.sin(t*math.pi/d)+.1*drift(t,3)
    return norm(x*env)
@lru_cache(maxsize=32)
def section(n,d,form=0):
    # A detuned cloud of sustained strings, shaped by resonances of the body.
    f=hz(n);t=clock(d+.652)
    size=len(t)
    bins=np.arange(size//2+1)*R/size
    base=np.zeros_like(bins)
    for k in range(1,int(4756/f)):
        v=f*k
        at=int(v*size/R)
        spread=(.26+v*.0087)
        w=int(spread*5*size/R)
        a=1 / k**1.31
        if form:
           a=(.043+1.18*np.exp(-((v-551)/137)**2)+.79*np.exp(-((v-847)/137)**2)+.197*np.exp(-((v-2453)/398)**2))/k**.667
        region=slice(max(0,at-w),at+w)
        base[region]+=np.exp(-.5*((bins[region]-v)/spread)**2)*a/math.sqrt(spread)
    d=np.exp(rng.random(len(base))*1j*TAU)
    x=irfft(base*d,n=size)
    return norm(x*smooth(t/.97)*smooth((t[-1]-t)/1.34))
@lru_cache(maxsize=16)
def air(d,pitch,flip):
    t=clock(d)
    x=noise(t,pitch*.68,pitch*1.14)+.49*noise(t,pitch*1.74,pitch*3.1)
    x*=smooth(t/(d*.026))*np.exp(-t/d*4.9)*smooth((d-t)/.221)
    return norm(x[::-1] if flip else x)

class Scroll:
 def __init__(self,name,bpm,bars):
    self.name=name
    self.beat=60/bpm
    self.l=round(self.beat*4*bars*R)
    self.main=np.zeros((self.l,2))
    self.send=np.zeros((self.l,2))
 def put(self,bar,x,gain,pan=0,send=.42,timing=.0):
    i=round((bar*4*self.beat+timing)*R)%self.l
    theta=(pan+1)*math.pi/4
    for channel,balance in enumerate([math.cos(theta),math.sin(theta)]):
      data=x*gain*balance
      begin=i
      if (pan>0 and channel==0) or (pan<0 and channel==1):
        begin=(i+round(abs(pan)*R*.00057))%self.l
      end=min(self.l,begin+len(x))
      self.main[begin:end,channel]+=data[:end-begin]
      self.send[begin:end,channel]+=data[:end-begin]*send
      if len(data)>end-begin:
        self.main[:len(data)-end+begin,channel]+=data[end-begin:]
        self.send[:len(data)-end+begin,channel]+=data[end-begin:]*send
 def room(self):
    a=clock(5.58)
    for ch in range(2):
      impulse=(bp(rng.normal(size=len(a)),78,5907,1)*np.exp(-1.85*a)+bp(rng.normal(size=len(a)),76,1043,2)*np.exp(-1.29*a)*2)*smooth((a-.021)/.089)
      impulse=impulse/np.sqrt(np.sum(impulse**2))*.41
      for tap,amt in [(.056,.179),(.088,.098),(.126,.143),(.196,.087),(.268,.061),(.448,.039)]:
        impulse[int(R*(tap+rng.uniform(-.012,.012)))]+=amt
      rev=signal.fftconvolve(self.send[:,ch]+.613*self.send[:,1-ch],impulse)
      self.main[:,ch]+=rev[:self.l]
      self.main[:len(rev)-self.l,ch]+=rev[self.l:]
 def finish(self):
    self.room()
    # Slow linked stereo gain control, with the envelope crossing the seam.
    x=signal.sosfilt(signal.butter(2,34,btype='highpass',fs=R,output='sos'),self.main,axis=0)
    peak=np.max(abs(x),axis=1).reshape(-1,150).max(axis=1)
    env=gaussian_filter1d(peak,47,mode='wrap')
    gain=.68/np.maximum(.05,np.sqrt(env*np.mean(env)))
    x*=np.interp(np.arange(len(x))/150,np.arange(len(gain)),gain)[:,None]
    x=normal(x)*.198
    x=np.tanh(x*1.36)*.846
    print(self.name,round(len(x)/R,2),'s, peak',abs(x).max(),'rms',np.mean(x**2)**.5,flush=True)
    file=TMP/(self.name+'.wav')
    sf.write(file,x,R,subtype='PCM_24')
    subprocess.run([ffmpeg,'-y','-loglevel','error','-i',str(file),'-codec:a','libmp3lame','-b:a','160k','-map_metadata','-1',str(OUT/(self.name+'.mp3'))],check=True)
 def item(self,bar,beat,arr,gain,pan=0,send=.56,human=.012):
    self.put(bar+beat*.25,arr,gain*rng.uniform(.91,1.04),pan,send,rng.normal() * human)

def vigil():
 song=Scroll('vigil',60,12)
 for bar,root in enumerate([38,38,34,36,31,34,36,38,41,36,34,33]):
    song.item(bar,0,section(root-12,5.9),.256,-.18,.52)
    song.item(bar,0,section(root,5.59),.126,.31,.581)
    song.item(bar,.26,section(root+7,5.498),.106,-.33,.735)
    if bar%2==0:
      song.put(bar,section(50 if bar%4==0 else 45,9.41,1),.093,.24,.71)
      song.item(bar,.1,drum(29,2),.129,0,.51)
    if bar%3==0:
      song.item(bar,0,metal(root+12),.132,.33,.79)
    if bar in [2,6,9,11]:song.item(bar,2,air(2.,438,True),.125,-.61,.62)
 for beat,n,d in [(2.63,69,1.92),(4.55,67,.536),(5.19,65,1.29),(6.63,62,2.27),(13.14,57,.58),(13.79,62,2.97),(21,65,1.26),(22.44,67,.55),(23,69,1.32),(24.4,72,1.55),(26.42,69,.55),(27.17,67,.72),(28,62,3.477),(37,57,1.69),(39.16,60,.644),(39.78,62,3.669)]:
    song.item(0,beat,flute(n,d,.21),.116,.218,.818)
 notes=[(0,38),(1,57),(1.544,62),(4,50),(5.5,45),(8,46),(8.33,53),(10.05,62),(10.77,65),(11.56,67),(12.48,62),(14,57),(16,43),(16.33,50),(17,57),(17.752,62),(18.519,65),(19.77,62),(20.49,57),(23.43,50),(24.02,48),(25.611,60),(28,38),(29,45),(30.19,50),(32.312,53),(34.12,57),(35.04,65),(35.412,67),(36.19,62),(38.67,57),(40,46),(41.049,53),(42.673,62),(44.193,57),(46.048,50),(47.001,45)]
 for j,(b,n) in enumerate(notes):song.item(0,b,silk(n),.226 if n<51 else .168,-.29+sin1(j)*.235,.87)
 song.finish()
def sin1(x):return math.sin(x)

def snow(name,bpm,echo=False):
 song=Scroll(name,bpm,24)
 q=song.beat
 roots=[38,38,34,36,38,34,31,33,38,41,36,31,34,36,38,33,34,36,38,41,31,34,33,33]
 for bar,n in enumerate(roots):
    voice=(bar//4)%3
    live=bar%8
    intens=(.65 if bar<4 else .94 if 8<=bar<12 or bar>=16 else .79)
    song.item(bar,0,section(n-12,round(5.51*q,3)),.33,-.087,.39)
    song.item(bar,-.09,section(n+7,round(5.62*q,3)),.105,.62,.44)
    if bar%2==0:
       song.item(bar,0,section(50 if bar%4==0 else 45,8.295*q,1),.129 if echo else .097,-.191,.57)
    if bar in [0,4,8,11,15,16,20,23]:
       song.item(bar,.019,metal(n),.179 if echo else .121,.326,.78)
    if bar%4==3:
       song.item(bar,2,air(2*q,385,True),.28,.39,.538)
       song.item(bar,3,air(q,2770,True),.066,-.637,.56)
    if bar%4==0:
       song.item(bar,0,air(4*q,348,False),.211,-.47,.537)
       song.item(bar,0,air(4*q,2861,False),.066,.385,.56)
    song.item(bar,0,drum(29,bar%4),.746*intens,0,.278,.003)
    song.item(bar,.072,drum(41,bar%3),.196*intens,.442,.442)
    if bar%4!=3:song.item(bar,2.53 if live%2 else 2,drum(33,bar%2),.459*intens,-.148,.367)
    else:
       for j,g in enumerate([.274,.372,.469]):song.item(bar,2.5+j*.52,drum(35+j*2,j),g*intens,(j-1)*.4,.478)
    if voice or echo:
       offs=[.751,1.5,2.79,3.631] if echo else [1.5,3.5]
       for j,b in enumerate(offs):song.item(bar,b,drum(47+j%2*4,j),(.241 if j%2 else .158)*intens,(-1)**j*.48,.583)
    if echo:
       for j in range(4):
          if (j+bar)%3:song.item(bar,.5+j,air(.35,3639,False),.071,.341,.31)
       for j in range(4):
          if j!=2 or live%2==0:
             song.item(bar,j+.11,drum(56,j),.057,-.39,.623)
    shape=[n,n+7,n+12,n+7] if bar%2==0 else [n,n+12,n+7,n+12]
    if live!=7:
       for j,nn in enumerate(shape):
          if j==2 and bar%3: continue
          song.item(bar,j if j!=1 else 1.529,bow(nn,.44,1),(.114 if j else .193)*(1.12 if echo else 1),.54,.369)
          if (bar>=4 or echo) and j%2==0:song.item(bar,j+.489,silk(nn+12,1),.099,-.58,.74)
    if live>=4 or echo:
       song.item(bar,.11,section(n+12,4.13*q),.136,-.36,.41)
       song.item(bar,.021,section(n+19,4.33*q),.064,.45,.77)
    if bar%4==1:song.item(bar,3.69,drum(44,4),.145,.73,.663)
    if bar%4==2:song.item(bar,1,drum(48,3),.121,-.62,.63)
    if bar in [3,7,10,15,19,23]:
       for j in range(8):
          song.item(bar,2.044+j*.246,drum(50-(j%3)*3,j%3),.076+j*.019,(-1)**j*.61,.591,.015)
 for i,(start,phrase) in enumerate([
    (1,[(.5,57,1.25),(2,62,3.6),(6,60,1.),(7.5,57,2.)]),
    (5,[(.5,50,1.68),(2.5,53,.81),(3.5,57,1.18),(5,55,1.64),(7.5,52,2.1)]),
    (8,[(0,62,3.45),(3.5,65,1.2),(5,67,1),(6.5,69,2.9),(10.5,67,1.17),(12,65,1.66)]),
    (12,[(.5,62,2.),(3,60,2.),(5.71,57,1.716),(8,50,4.5)]),
    (16,[(1.5,57,1.779),(3.5,62,2.614),(6,65,1.624),(8,67,2.553),(11.56,65,.848),(12.5,62,3.)]),
    (20,[(.5,55,1.85),(2.5,57,1.33),(4,62,2.864),(7.051,60,1.7),(9,57,2.769)])]):
    for j,(beat,n,d) in enumerate(phrase):
       if i in (0,2,4):song.item(start,beat,flute(n,q*d,.492),.13,.182,.66)
       song.item(start,beat,bow(n-12,round(q*d,3)),.144 if (i%2 or echo) else .101,-.29,.716)
       if i>=2 or echo:song.item(start,beat+.038,silk(n),.114,-.34,.631)
       if echo and i>=2:song.item(start,beat+.783,silk(n+12,1),.072,.446,.72)
 song.finish()

if __name__=='__main__':
    tracks=sys.argv[1:] or ['vigil','snow','echo']
    for track in tracks:
       rng=np.random.default_rng({'vigil':1168,'snow':192,'echo':423}[track])
       for fn in [drum,bow,section,metal,silk,air]:fn.cache_clear()
       if track=='vigil':vigil()
       else:snow(track,120 if track=='echo' else 96,track=='echo')

