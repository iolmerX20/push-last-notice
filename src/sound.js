import {url} from './media.js'
import {random,clamp,sin,cos,TAU,dist} from './math.js'

// Diegetic cues use the AudioContext clock. All variants of the warning share
// one score, so neither the state of the music nor FPS changes its rhythm.
const EPS=.00001
const gain=(ctx,amount,out)=>{
 const g=ctx.createGain();g.gain.value=amount
 if(out)g.connect(out)
 return g
}
function near(param,value,at,fade=.06){
 param.cancelScheduledValues(at)
 param.setTargetAtTime(value,at,fade)
}
function low(ctx,f,out){
 const n=ctx.createBiquadFilter();n.type='lowpass';n.frequency.value=f;n.Q.value=.644;n.connect(out);return n
}
const scores=['vigil','snow','echo']
export class Sound{
 constructor(mute=false){
   this.silent=mute;this.ctx=null;this.mode='intro'
   this.rand=random(48694)
   this.tracks={};this.current=null;this.wanted='vigil'
   this.headroom=.811;this.hiddenPage=false;this.paused=false;this.broken=false
   this.recordAt=0;this.offline=false
   this.stalled=false;this.pulse=-1;this.heard=-1;this.voices=new Set()
 }
 get now(){return this.offline?this.recordAt:this.ctx.currentTime}
 start(){
   if(this.broken)return
   if(!this.ctx){
     try{
       const C=window.AudioContext||window.webkitAudioContext
       const ac=new C({latencyHint:'interactive'})
       this.setup(ac)
       this.tracksReady=this.load()
     }catch(e){this.broken=true;this.ctx=null;return}
   }
   if(!this.hiddenPage&&!this.offline&&['suspended','interrupted'].includes(this.ctx.state))this.ctx.resume().catch(()=>{})
 }
 reconnect(){
   // Reopen only this game's output, at the user's request. Keep the
   // system device, mute switch, selected score and pause state.
   if(this.offline)return
   const old=this.ctx
   this.master?.disconnect()
   if(old&&old.state!=='closed')old.close().catch(()=>{})
   this.voices.clear();this.ctx=null;this.current=null
   this.stalled=false;this.broken=false;this.pulse=-1;this.heard=-1
   this.start()
   if(this.ctx){
      this.play(this.wanted,.46)
      this.pause(this.paused)
   }
 }
 async load(){
   const ctx=this.ctx
   await Promise.all(scores.map(async name=>{
      try{
        if(this.tracks[name])return
        const data=await fetch(url('music/'+name+'.mp3')).then(r=>r.arrayBuffer())
        const decoded=await ctx.decodeAudioData(data)
        if(this.ctx!==ctx)return
        this.tracks[name]=decoded
        if(this.wanted===name&&!this.offline)this.play(name)
      }catch(e){console.warn('Music unavailable',name,e.message)}
   }))
 }
 setup(ctx,offline=false){
   this.ctx=ctx;this.offline=offline
   const dest=this.master=gain(ctx,this.silent?0:this.headroom,ctx.destination)
   const comp=ctx.createDynamicsCompressor()
   comp.threshold.value=-12;comp.knee.value=9;comp.ratio.value=5.5;comp.attack.value=.003;comp.release.value=.227
   comp.connect(dest)
   const floor=ctx.createBiquadFilter();floor.type='highpass';floor.frequency.value=29;floor.Q.value=.68;floor.connect(comp)
   const master=this.listener=low(ctx,18500,floor)
   this.music=gain(ctx,.391,master)
   this.duck=gain(ctx,1,this.music)
   this.sfx=gain(ctx,.769,master)
   const echo=ctx.createConvolver()
   echo.normalize=true
   const sr=ctx.sampleRate
   const noise=this.noise=ctx.createBuffer(1,Math.floor(sr*3.952),sr)
   const white=noise.getChannelData(0)
   for(let i=0;i<white.length;i++)white[i]=this.rand()*2-1
   const room=ctx.createBuffer(2,Math.floor(sr*3.291),sr)
   for(let j=0;j<2;j++){
     let data=room.getChannelData(j),m=0
     for(let i=0;i<data.length;i++){
       let t=i/sr
       m+=.31*(this.rand()*2-1-m)
       data[i]=m*(t<.033?0:Math.min(1,(t-.033)*22))*Math.exp(-2.39*t)
     }
     for(const [ms,v] of [[49,2.52],[88,-1.91],[161,2.08],[319,.947],[486,-.95]])data[Math.floor((ms+this.rand()*26)*.001*sr)]=v
   }
   echo.buffer=room
   echo.connect(low(ctx,6260,this.sfx))
   const wet=gain(ctx,.237,echo)
   this.close=gain(ctx,1,this.sfx);this.close.connect(wet)
   this.far=gain(ctx,1,this.sfx);this.far.connect(gain(ctx,.538,echo))
   const delay=ctx.createDelay(1);delay.delayTime.value=.2539
   const softened=low(ctx,3690,gain(ctx,.182,this.sfx))
   delay.connect(softened);softened.connect(gain(ctx,.158,delay))
   this.far.connect(delay)
   this.wind=gain(ctx,.356,master)
   this.windbed()
 }
 windbed(){
   const c=this.ctx
   for(let j=0;j<4;j++){
     const source=c.createBufferSource(),bp=c.createBiquadFilter(),pan=c.createStereoPanner()
     source.buffer=this.noise;source.loop=true;source.playbackRate.value=.631+j*.118
     bp.type='bandpass'
     const freq=[127,306,938,1811][j]
     bp.frequency.value=freq;bp.Q.value=1.69+j*.45
     pan.pan.value=j%2===0?-.653:.667
     const vol=gain(c,[.694,.31,.069,.056][j],this.wind)
     const sway=c.createOscillator(),breath=c.createOscillator()
     sway.frequency.value=.077+j*.0184
     breath.frequency.value=.148-j*.018
     sway.connect(gain(c,freq*.481,bp.frequency))
     breath.connect(gain(c,vol.gain.value*.58,vol.gain))
     source.connect(bp);bp.connect(pan);pan.connect(vol)
     source.start(0,j*.84);sway.start();breath.start()
   }
 }
 play(name,ramp=.977){
   this.wanted=name
   const ctx=this.ctx
   if(!ctx||this.stalled||name===this.current?.name)return
   if(name&&!this.tracks[name])return
   let t=this.now
   if(this.current){
     const old=this.current
     near(old.v.gain,0,t,ramp/4.28)
     old.src.stop(t+1.24*ramp)
     this.current=null
   }
   if(name){
     const v=gain(ctx,EPS,this.duck),src=ctx.createBufferSource()
     src.buffer=this.tracks[name];src.loop=true
     src.connect(v);src.start(t)
     v.gain.setValueAtTime(EPS,t);v.gain.linearRampToValueAtTime(1,t+ramp)
     this.current={src,v,name}
   }
 }
 mute(v){
   this.silent=v
   if(!v&&(this.stalled||this.broken)){this.reconnect();return}
   if(this.ctx)near(this.master.gain,v?0:this.headroom,this.now,.042)
 }
 hidden(value){
   this.hiddenPage=value;this.pulse=-1
   if(!this.ctx||this.offline)return
   if(value)this.ctx.suspend().catch(()=>{})
   else this.ctx.resume().catch(()=>{})
 }
 pause(on){
   this.paused=on
   if(!this.ctx)return
   const t=this.now
   near(this.music.gain,on?.193:.391,t,.081)
   near(this.wind.gain,on?.194:this.mode==='fight'?.418:.316,t,.116)
   near(this.listener.frequency,on?924:18600,t,on?.075:.03)
 }
 scene(mode,id){
   this.mode=mode;this.id=id
   this.play(mode==='fight'?'snow':'vigil',mode==='fight'?.467:1.027)
   this.pause(false)
 }
 duckScore(depth=.441,hold=.118,recover=.295){
   if(!this.ctx)return
   const t=this.now,v=this.duck.gain
   near(v,depth,t,.017)
   v.setTargetAtTime(1,t+hold,recover)
 }
 pan(source,p,out){
   const ctx=this.ctx
   if(!p){source.connect(out);return}
   let q=ctx.createStereoPanner()
   if(Array.isArray(p)){
     q.pan.setValueAtTime(p[0],this.now);q.pan.linearRampToValueAtTime(p[1],this.now+p[2])
   }else q.pan.value=clamp(p,-1,1)
   q.connect(out);source.connect(q)
 }
 envelope(src,dt,level,attack,fade,pan,far=false,plateau=0){
   const ctx=this.ctx,start=this.now+dt,vol=gain(ctx,0),t=start+attack
   if(!this.offline){
     this.voices.add(src)
     src.onended=()=>this.voices.delete(src)
   }
   this.pan(vol,pan,far?this.far:this.close)
   src.connect(vol)
   vol.gain.setValueAtTime(0,start)
   vol.gain.linearRampToValueAtTime(level,t)
   if(plateau)vol.gain.setValueAtTime(level,t+plateau)
   vol.gain.exponentialRampToValueAtTime(EPS,t+plateau+fade)
   return t+plateau+fade+.013
 }
 note(f,duration,amplitude,delay=0,{wave='sine',pan=0,to=f,sweep=.136,attack=.004,far=false,hold=0}={}){
   const c=this.ctx,t=this.now+delay
   const s=c.createOscillator();s.type=wave
   s.frequency.setValueAtTime(f,t)
   if(to!==f)s.frequency.exponentialRampToValueAtTime(to,t+sweep)
   const end=this.envelope(s,delay,amplitude,attack,duration,pan,far,hold)
   s.start(t);s.stop(end)
 }
 hiss(f,duration,amplitude,delay=0,{q=.841,pan=0,to=f,sweep=.287,attack=.004,far=false,hold=0,type='bandpass'}={}){
   const c=this.ctx,t=this.now+delay
   const source=c.createBufferSource(),filter=c.createBiquadFilter()
   source.buffer=this.noise;source.loop=true
   source.connect(filter);filter.type=type;filter.Q.value=q
   filter.frequency.setValueAtTime(f,t)
   if(to!==f)filter.frequency.exponentialRampToValueAtTime(to,t+sweep)
   const end=this.envelope(filter,delay,amplitude,attack,duration,pan,far,hold)
   source.start(t,this.rand()*2.741);source.stop(end)
 }
 bell(pitch,amp,duration,lag=0,pan=0){
   const low=pitch<215
   const parts=low?[[.5,.436,.953],[1,.987,1],[1.007,.619,.764],[1.189,.246,.849],[1.537,.463,.796],[2.102,.367,.938],[2.56,.183,.741],[2.997,.236,.51],[3.29,.19,.516],[4.01,.167,.529],[5.415,.141,.557],[6.879,.083,.32],[7.267,.093,.43],[8.614,.054,.285],[11.3,.049,.294],[13.954,.041,.217]]:
     [[1,1,1],[1.0038,.29,.873],[1.497,.342,.713],[2.328,.227,.597],[2.68,.176,.71],[3.925,.13,.22],[4.93,.107,.301],[6.148,.079,.162]]
   for(const [ratio,a,time] of parts){
     const base=pitch*ratio
     this.note(base*(low?1.013:1.009),duration*time,amp*a,lag,{pan,far:true,to:base,sweep:.138,attack:low?.016:.002})
   }
   this.hiss(low?341:5037,low?.79:.13,amp*2.7,lag,{pan,far:true})
 }
 chime(){
   if(!this.ctx||this.stalled)return
   this.duckScore(.456,.222,.231)
   this.bell(1174.66,.111,1.836,0,-.076)
   this.bell(1760,.044,.98,.088,.153)
   this.note(591,.503,.048,0,{to:587,sweep:.184,far:true})
 }
 kick(g=1,lag=0){
   this.note(126,.756,.356*g,lag,{to:39,sweep:.129,far:true})
   this.note(53,1.41,.181*g,lag+.018,{to:36,sweep:.613,far:true,attack:.033})
   this.hiss(169,1.385,1.61*g,lag,{to:95,far:true})
   this.hiss(789,.476,.58*g,lag,{to:249,far:true})
 }
 scatter(scale=1,lag=0,pan=0,n=7){
   for(let j=0;j<n;j++){
     const t=lag+.163*this.rand(),f=1246+this.rand()*4600
     this.hiss(f,.041+this.rand()*.066,scale*(.053+.066*this.rand()),t,{q:1.73,pan:pan+(this.rand()-.5)*.81})
   }
 }
 scrape(level=1,pan=0,lag=0){
   let n=this.rand()
   this.hiss(476+n*436,.326,.27*level,lag,{to:168,pan})
   this.hiss(2673+n*1172,.381,.139*level,lag,{to:1244,attack:.017,pan})
   this.hiss(173,.437,.29*level,lag,{to:97,pan})
   this.scatter(level*.46,lag,pan,4)
 }
 blade(g,lag=0,pan=0){
   for(const [f,d,a] of [[589,.742,.07],[967,1.02,.049],[1675,.813,.061],[2238,.621,.043],[3997,.42,.028],[6112,.717,.021]]){
      const p=f*(1+.024*this.rand())
      this.note(p,d,g*a,lag,{to:p*.986,sweep:.173,pan,far:true})
   }
   this.hiss(2028,.33,.442*g,lag,{q:.5,pan})
 }
 woosh(v=1,direction=1,lag=0){
   this.hiss(286,.595,.924*v,lag,{attack:.123,to:139,pan:[-direction*.334,direction*.479,.239]})
   this.hiss(963,.344,.364*v,lag+.031,{attack:.061,to:338,pan:[-direction*.526,direction*.62,.244]})
   this.hiss(2049,.327,.137*v,lag+.086,{q:1.89,to:829})
 }
 ui(kind,i=0){
   if(!this.ctx||this.stalled)return
   if(kind==='play'||kind==='again'){
      this.kick(.499);this.blade(.38,.09)
      this.woosh(.73,-1)
   }else if(kind==='select'){
      this.hiss(1734,.146,.084)
      this.note([293.66,349.23,440][i],.918,.076,0,{wave:'triangle',far:true})
      this.blade(.147,.022)
   }else{
      this.note(390,.342,.071,0,{to:176,sweep:.056})
      this.hiss(3815,.135,.064)
   }
 }
 star(i,extra){
   if(!this.ctx||this.stalled)return
   this.bell([587,698.46,784,880,1174.66][i],extra?.084:.057,1.73,0,-.392+.196*i)
   if(extra)this.hiss(3631,.317,.082,.046,{to:948})
 }
 // A disconnected display can leave the context 'running' at a fixed
 // timestamp. Cancel queued one-shots instead of releasing them together
 // into the first buffer when sound returns.
 update(wall=performance.now()){
   if(!this.ctx||this.hiddenPage||this.offline)return
   const t=this.ctx.currentTime
   if(this.pulse<0){this.pulse=wall;this.heard=t;return}
   if(t!==this.heard){
     this.heard=t;this.pulse=wall
     if(this.stalled){
        this.stalled=false
        near(this.master.gain,this.silent?0:this.headroom,t,.134)
        this.play(this.wanted,.37)
     }
   }else if(!this.stalled&&wall-this.pulse>1250){
     this.stalled=true
     for(const src of this.voices){
       try{src.stop(t)}catch{}
     }
     this.voices.clear()
     this.master.gain.cancelScheduledValues(t)
     this.master.gain.setValueAtTime(0,t)
   }
 }
 event(e,f){
   if(this.stalled){
      if(e.type==='bell')this.wanted='echo'
      if(e.type==='won'||e.type==='lost')this.wanted=null
      return
   }
   if(!this.ctx||this.silent&&e.type!=='bell'&&e.type!=='won'&&e.type!=='lost')return
   const pan=clamp((e.x-f.h.x)*.033,-.611,.611),power=e.heavy?1:.66
   switch(e.type){
    case 'step':
      this.scrape(.532,e.side*.138)
      this.note(110+this.rand()*22,.234,.056,0,{to:63,sweep:.08})
      if(this.rand()>.46)this.blade(.044,.067,e.side*.168)
      break
    case 'roll':this.woosh(.447);this.scrape(.783);this.scrape(.81,.125,.318);this.blade(.107,.21);break
    case 'guard':this.blade(.356);this.hiss(232,.316,.291);break
    case 'swing':
      this.woosh(e.heavy?.982:.648,e.combo%2===0?1:-1)
      if(e.id===1)this.blade(.274,.055)
      if(e.id===2)this.note(191,.381,.076,0,{to:1197,sweep:.137,far:true})
      break
    case 'bolt':this.hiss(1697,.43,.183,0,{to:317});break
    case 'hit':
      this.kick(power*(e.crit?1.13:.76))
      this.scrape(.89*power,pan)
      this.hiss(1217,.364,.552*power,0,{pan,to:478})
      if(!e.magic)this.blade(.451*power,.011,pan)
      if(e.heavy)this.duckScore(.65,.097)
      break
    case 'hurt':
      this.duckScore(.367,.237,.28);this.kick(.989)
      this.hiss(406,.937,.89,0,{q:.479,to:130})
      this.blade(.348,.143,pan)
      break
    case 'block':this.kick(.72);this.blade(.932,.012);this.duckScore(.61);break
    case 'parry':
      this.duckScore(.386);this.kick(.93);this.blade(1,.019);this.bell(698.457,.093,1.613,.061)
      this.note(246,.616,.14,.014,{wave:'triangle',to:69,sweep:.254})
      break
    case 'shatter':this.blade(1,.046);this.scatter(1,.05,0,13);break
    case 'drink':this.note(526,.229,.059,0,{to:317,sweep:.065});this.scrape(.45,-.08,.081);break
    case 'heal':this.bell(587.33,.047,1.35);this.bell(880,.032,1.64,.18);this.hiss(981,.46,.081,0,{attack:.241,to:1816});break
    case 'paper':case 'scatter':
      this.woosh(.379,-1)
      for(let j=0;j<6;j++)this.hiss(1429+240*j,.154,.191,.043*j,{q:.51,pan})
      break
    case 'bind':
      this.hiss(3256,.81,.253,0,{to:1401,pan})
      this.note(373,.671,.113,.064,{wave:'triangle',to:63,pan})
      this.scatter(.86,0,pan,11)
      break
    case 'seal':
      this.bell([440,587.33,880][e.count-1],.049,1.402,.047,pan)
      break
    case 'recall':
      for(let i=0;i<e.count;i++){
       this.note(164+63*i,.451,.086,.084*i,{attack:.124,far:true,to:660+82*i,sweep:.46})
       this.hiss(211+i*147,.559,.254,.101*i,{attack:.14,q:3.72,to:2048,sweep:.337})
      }
      break
    case 'collected':this.blade(.493);this.bell(e.count===3?1108.7:830,.048,1.76,.021);break
    case 'prepare':
      if(e.attack==='rush'){
         this.note(73,1.115,.098,0,{wave:'triangle',far:true,to:96,sweep:.617,attack:.337})
         this.hiss(318,.722,.261,.041,{q:.56,attack:.347,to:169})
      }
      if(e.attack==='fan'){
         this.hiss(439,.83,.183,0,{attack:.869,to:2709,q:1.739,sweep:.968,far:true})
         this.scatter(.626,.391,pan,13)
      }
      if(e.attack==='pair')this.scrape(.812,pan,.154)
      break
    case 'chime':this.chime();break
    case 'launch':
      this.kick(.681)
      this.woosh(.894,1,.04)
      this.hiss(94,.711,1.177,0,{q:.69,to:262,sweep:.388,attack:.292,far:true})
      this.hiss(1111,.634,.22,0,{q:1.084,attack:.218,to:3366,pan:[pan,-pan,.424]})
      break
    case 'brake':
      this.kick(.62)
      this.scrape(1.634,pan)
      this.hiss(419,1.469,.46,.029,{q:.66,attack:.041,to:1297,far:true})
      this.scatter(.73,.112,pan,9)
      break
    case 'leap':
      this.note(74,.92,.116,.01,{to:172,sweep:.559,attack:.18,far:true})
      this.hiss(196,1.059,.673,.118,{to:724,sweep:.735,attack:.173,pan})
      this.scrape(1.071,pan,.193)
      break
    case 'lock':
      this.note(118,.48,.21,0,{to:68,sweep:.23,far:true})
      this.hiss(716,.44,.459,.043,{attack:.538,to:182,sweep:.638,far:true})
      this.hiss(1683,.331,.274,.14,{attack:.397,to:441,sweep:.399})
      break
    case 'slam':case 'flip':
      this.duckScore(.339,.214)
      this.kick(1.36)
      this.hiss(232,1.757,1.382,.025,{to:97,far:true})
      this.hiss(771,.959,.62,.042,{to:2138,attack:.051,far:true})
      this.scrape(1.16,-.453,.098);this.scrape(1.05,.42,.173)
      if(e.type==='flip'){
        this.blade(.515,.21)
        this.note(323,1.054,.129,.15,{wave:'triangle',to:67,sweep:.384,far:true})
      }
      break
    case 'swipe':this.woosh(1.097,e.side);this.kick(.339,.147);break
    case 'volley':
      this.scatter(.9,.061,pan)
      for(let i=-2;i<=2;i++)this.hiss(2284-i*125,.539,.199,.028*(i+2),{q:3.65,pan:i*.47,to:516})
      break
    case 'splinter':if(dist(e,f.h)<7)this.hiss(2471,.215,.131,0,{pan});break
    case 'transition':
      this.duckScore(.224,.81,.42)
      this.woosh(1);this.kick(.813)
      this.hiss(127,1.019,.764,.07,{q:1.11,attack:1.354,sweep:1.4,to:688,far:true})
      break
    case 'bell':
      this.play('echo',1.33);this.duckScore(.17,.447,.64)
      this.bell(146.832,.21,8.361,.052);this.kick(.91)
      this.hiss(256,2.691,.949,.218,{attack:.62,to:1046,sweep:1.28,far:true})
      break
    case 'scar':
      this.hiss(442,.759,.204,.128,{attack:1.438,to:1257,far:true,sweep:1.727})
      this.note(293.66,.77,.049,.15,{attack:1.438,to:581,sweep:1.71,far:true})
      this.note(295.73,.69,.038,.15,{attack:1.48,to:587.33,sweep:1.74,far:true})
      break
    case 'echo':
      this.duckScore(.625);this.woosh(.928,-1)
      this.hiss(2496,.586,.263,0,{q:4.7,attack:.159,to:298,far:true,sweep:.493})
      this.note(588,.871,.119,0,{far:true,attack:.109,to:71,sweep:.471})
      break
    case 'lost':
      this.play(null,.44);this.kick(.77,.572)
      this.scrape(1.51,0,.653)
      this.bell(73.416,.162,5.614,.73)
      break
    case 'won':
      this.play(null,.409)
      this.woosh(1);this.bell(293.66,.113,4.972,.197)
      for(let i=0;i<7;i++)this.scrape(.346,i*.112-.349,.971+i*.239)
      this.bell(440,.058,3.124,2.311);this.bell(587.33,.036,2.337,2.883)
      this.hiss(2761,.334,.11,2.78,{attack:.082})
      break
   }
 }
}

