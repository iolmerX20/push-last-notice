import {World} from './world.js'
import {Foyer} from './foyer.js'
import {UI,$,$$,node} from './ui.js'
import {CAST,COST} from './cast.js'
import {clamp,ease,mix,decay} from './math.js'
import {FrameBudget,quietFrame} from './budget.js'
import {Sound} from './sound.js'

const next=()=>new Promise(requestAnimationFrame)
const STORE='push.shift.v1'
function read(){
 let data={}
 try{data=JSON.parse(localStorage.getItem(STORE)||'{}')||{}}catch{}
 const list=k=>CAST.map(({id})=>Math.max(0,Number(data[k]?.[id])||0))
 return {
   quality:[0,1,2,3,4].includes(data.quality)?data.quality:3,
   shake:typeof data.shake==='boolean'?data.shake:!matchMedia('(prefers-reduced-motion: reduce)').matches,
   mute:!!data.mute,seen:!!data.seen,id:CAST[data.id]?.id||0,
   wins:list('wins'),tries:list('tries')
 }
}
const keys={Space:'roll',KeyQ:'drink',KeyJ:'light',KeyK:'heavy',KeyE:'skill'}
const left=new Set(['ArrowLeft','KeyA']),right=new Set(['ArrowRight','KeyD'])
class Shift{
 constructor(){
   this.ui=new UI()
   this.prefs=read()
   this.id=this.prefs.id
   this.sound=new Sound(this.prefs.mute)
   this.mode='load';this.t=0;this.loading=true
   this.keys=new Set();this.mouse=new Set()
   this.wake=0;this.fade=0
   this.camera=[0,0];this.cursor=[0,0]
   this.auto=2;this.governor=new FrameBudget()
   this.frames=0;this.clock=0;this.quality=1
   this.last=0;this.fpsSamples=[];this.resizeDue=0
   this.dirty=false
   this.loop=this.loop.bind(this)
 }
 persist(){try{localStorage.setItem(STORE,JSON.stringify(this.prefs))}catch{}}
 resize(){
   const w=node('screen').clientWidth,h=node('screen').clientHeight
   const adaptive=this.prefs.quality===3
   this.quality=adaptive?Math.min(1,this.auto):Math.min(2,this.prefs.quality)
   // Budget in equivalent 16:9 pixels so vertical and ultrawide layouts cost the same.
   const budget=adaptive?[1060,1184,1344][this.auto]:this.prefs.quality===4?2280:0
   this.game.stage.resize(w,h,this.quality,false,budget)
   this.governor.clear();this.resizeDue=0;this.dirty=true
 }
 async load(){
   const {ui}=this
   ui.progress(.029)
   this.game=new World(node('frame'))
   this.game.sound=this.sound
   await this.game.load(v=>ui.progress(.053+v*.824))
   this.foyer=new Foyer(this.game)
   const {foyer,game}=this
   ui.progress(.84)
   await next()
   // Cache material programs, render targets, shadows and static buffers before input.
   game.stage.resize(704,396,1,true)
   game.prime()
   ui.progress(.89);await next()
   foyer.reset();game.stage.draw(0,foyer.select(0,0,this.id,undefined,true))
   ui.progress(.933);await next()
   foyer.reset();game.stage.draw(0,foyer.intro(0,0))
   await next()
   this.resize()
   ui.progress(.985);ui.updateOptions(this.prefs)
   document.fonts.ready.catch(()=>{})
   await Promise.race([Promise.all([document.fonts.load('500 16px Title','Пуш'),document.fonts.load('500 16px Text','Выбор'),node('title').decode()]).catch(()=>{}),new Promise(resolve=>setTimeout(resolve,560))])
   ui.progress(1)
   await next()
   this.register()
   this.loading=false
   this.go(this.prefs.seen?'choose':'intro',true)
   this.last=performance.now()
   this.raf=requestAnimationFrame(this.loop)
 }
 clear(){
   this.keys.clear();this.mouse.clear()
   if(this.d){this.d.f.queue.length=0;this.d.hold=0}
 }
 go(mode,initial=false){
   const {ui,game,foyer}=this
   this.clear()
   this.mode=mode;this.t=0;this.wake=0;this.fade=initial?.585:.357
   this.governor.clear()
   this.last=performance.now()
   this.camera.fill(0);this.cursor.fill(0)
   foyer.reset()
   if(mode==='choose'){
     ui.show(mode);ui.select(this.id,this.prefs.wins)
     this.lighted=this.id
     const props=foyer.select(0,0,this.id,this.camera,true)
     game.stage.draw(0,props)
   }else if(mode==='intro'){
     ui.show(mode)
     game.stage.draw(0,foyer.intro(0,0))
   }else if(mode==='fight'){
     this.prefs.tries[this.id]++
     this.tries=this.prefs.tries[this.id];this.persist()
     const d=this.d=game.start(this.id,(Math.random()*0x7ffffffe|0)+1)
     d.shake=Number(this.prefs.shake)
     d.event=e=>ui.event(e,d.f)
     d.tick(0);d.draw()
     ui.begin(d.f.h);ui.hud(d.f);ui.show(mode)
     this.fade=.265
   }
   this.sound.scene(mode,this.id)
 }
 select(id){
   if(id===this.id)return
   this.id=(id+3)%3;this.prefs.id=this.id
   this.persist()
   this.sound.ui('select',this.id)
   this.ui.select(this.id,this.prefs.wins)
 }
 pause(on=true){
   if((on&&this.mode!=='fight')||(!on&&this.mode!=='pause'))return
   this.clear()
   this.mode=on?'pause':'fight'
   if(on){
     // Esc or blur can arrive before the first fight frame has faded in.
     node('curtain').style.opacity=0
     this.fade=.001
     this.ui.pause(this.d.f);this.ui.updateOptions(this.prefs)
     this.dirty=true
   }else{
     this.ui.show('fight')
     this.dirty=false;this.last=performance.now()
   }
   this.sound.pause(on)
   this.governor.clear()
 }
 input(){
   const held=(...codes)=>Number(codes.some(code=>this.keys.has(code)))
   const {d}=this,h=d.f.h
   if(h.state==='idle'&&!d.f.queue.length&&!held('KeyE')){
     const a=held('KeyK')||this.mouse.has('heavy')?'heavy':held('KeyJ')||this.mouse.has('light')?'light':''
     if(a&&h.sp>=COST[a])d.button(a)
   }
   return {x:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),y:held('KeyW','ArrowUp')-held('KeyS','ArrowDown'),guard:!!held('KeyE')}
 }
 action(a){
   this.sound.start()
   const {ui,mode,prefs,sound}=this
   if(a==='audio'){
      prefs.mute=!prefs.mute;sound.mute(prefs.mute)
      if(!prefs.mute)sound.ui('tap')
   }else if(a==='reconnect'){
      sound.reconnect()
   }else if(a==='shake'){
      prefs.shake=!prefs.shake
      if(this.d)this.d.shake=+prefs.shake
   }else if(a==='quality'){
      prefs.quality=[3,0,1,4,2][prefs.quality]
      if(prefs.quality===3){this.auto=2;this.governor.reset()}
      this.resize()
   }else if(a==='fullscreen'){
      if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})
      else document.documentElement.requestFullscreen?.().catch(()=>{})
   }else if(a==='begin'&&mode==='intro'&&!this.wake){
      this.wake=.001
      prefs.seen=true
      sound.chime()
      node('intro').classList.add('waking')
   }else if(a==='back'&&mode==='choose'){
      this.go('intro')
   }else if(a==='play'&&mode==='choose'){
      this.go('fight')
   }else if(a==='again'&&(mode==='lost'||mode==='pause')){
      this.go('fight')
   }else if(a==='choose'&&['pause','lost','won'].includes(mode)){
      this.go('choose')
   }else if(a==='resume'&&mode==='pause'){
      this.pause(false)
   }
   if(a!=='audio'&&a!=='begin')sound.ui(a)
   ui.updateOptions(prefs)
   this.persist()
 }
 key(e){
   const c=e.code,m=this.mode
   if(e.type==='keyup'){this.keys.delete(c);return}
   if(e.altKey||e.metaKey||e.ctrlKey)return
   if(c==='Tab')return
   if((c==='Enter'||c==='Space')&&document.activeElement?.tagName==='BUTTON'&&document.activeElement.matches(':focus-visible')&&m!=='fight'){
     if(e.repeat)e.preventDefault()
     return
   }
   if(c==='Space'||c.startsWith('Arrow')||c==='Escape')e.preventDefault()
   if(e.repeat)return
   this.sound.start()
   if(c==='KeyM')return this.action('audio')
   if(c==='KeyF')return this.action('fullscreen')
   const ok=c==='Space'||c==='Enter'||c==='NumpadEnter'
   if(m==='fight'){
      if(c==='Escape'||c==='KeyP'){this.pause(true);return}
      this.keys.add(c)
      if(keys[c]&&!(c==='KeyE'&&this.id===0))this.d.button(keys[c])
   }else if(m==='intro'&&ok)this.action('begin')
   else if(m==='choose'){
     if(left.has(c)||right.has(c))this.select(this.id+(left.has(c)?-1:1))
     if(/^Digit[123]$/.test(c))this.select(Number(c.slice(-1))-1)
     if(ok)this.action('play')
     if(c==='Escape')this.action('back')
   }else if(m==='pause'){
     if(c==='Escape'||c==='KeyP'||ok)this.pause(false)
     if(c==='KeyR')this.action('again')
   }else if(m==='lost'){
     if(ok||c==='KeyR')this.action('again')
     if(c==='Escape')this.action('choose')
   }else if(m==='won'){
     if(!this.ui.voted){
        if(/^Digit[12345]$/.test(c))this.ui.vote(Number(c.slice(-1)),this.d.f)
        else if(left.has(c)||right.has(c)){
          this.rating=clamp(this.rating+(left.has(c)?-1:1),1,5)
          this.ui.highlight(this.rating)
        }else if(ok)this.ui.vote(this.rating,this.d.f)
     }else if((c==='Escape'||ok)&&!node('receipt').hidden)this.action('choose')
   }
 }
 register(){
   const key=e=>this.key(e)
   window.addEventListener('keydown',key);window.addEventListener('keyup',key)
   window.addEventListener('resize',()=>{this.resizeDue=performance.now()+96})
   document.addEventListener('fullscreenchange',()=>this.ui.updateOptions(this.prefs))
   const blur=()=>{this.clear();this.pause(true)}
   window.addEventListener('blur',blur)
   document.addEventListener('visibilitychange',()=>{
     if(document.hidden)blur()
     this.last=performance.now();this.sound.hidden(document.hidden)
   })
   document.addEventListener('pointermove',ev=>{
     this.cursor[0]=(ev.clientX/innerWidth-.5)*2
     this.cursor[1]=(ev.clientY/innerHeight-.5)*-2
   })
   document.addEventListener('pointerdown',ev=>{
      this.sound.start()
      if(this.mode!=='fight'||(ev.button!==0&&ev.button!==2))return
      ev.preventDefault()
      const a=ev.button===2||ev.ctrlKey||ev.shiftKey?'heavy':'light'
      this.mouse.add(a)
      this.d.button(a)
   })
   window.addEventListener('pointerup',()=>this.mouse.clear())
   window.addEventListener('pointercancel',()=>this.mouse.clear())
   document.addEventListener('contextmenu',ev=>{if(['fight','ending'].includes(this.mode)||ev.target.tagName==='VIDEO')ev.preventDefault()})
   document.addEventListener('click',ev=>{
      const b=ev.target.closest('button')
      if(!b||b.disabled)return
      if(b.dataset.action)this.action(b.dataset.action)
      if(b.dataset.hero!==undefined&&this.mode==='choose')this.select(+b.dataset.hero)
      if(b.dataset.stars&&this.mode==='won')this.ui.vote(Number(b.dataset.stars),this.d.f)
      if(ev.detail)b.blur()
   })
   node('frame').addEventListener('webglcontextlost',ev=>{
     ev.preventDefault();this.pause(true)
     this.lostContext=true
   })
   node('frame').addEventListener('webglcontextrestored',()=>{
     this.game.stage.restore()
     this.lostContext=false;this.resize()
   })
 }
 adaptive(dt){
   if(this.prefs.quality!==3||this.mode!=='fight'||this.t<.51)return
   const s=this.game.stage
   const small=s.width*s.height*(devicePixelRatio||1)**2<1184*1184/1.7778+512
   const dest=this.governor.step(this.auto,dt,quietFrame(this.d.f),small)
   if(this.auto!==dest){
     this.auto=dest
     this.resize()
   }
 }
 step(dt){
   const {game,mode,ui,foyer,sound}=this
   sound.update()
   const unavailable=!!(sound.broken||sound.stalled)&&!this.prefs.mute
   if(unavailable!==this.unavailable){
      node('retry-audio').hidden=!unavailable
      this.unavailable=unavailable
   }
   if(mode==='pause'){
      if(this.dirty){this.d.draw({iris:6.4,desat:.57,exposure:.67,vignette:.73});this.dirty=false}
      return
   }
   this.t+=dt;this.clock+=dt
   this.frames++
   let opacity=1-ease(this.t,0,this.fade)
   if(mode==='intro'||mode==='choose'){
     for(let i=0;i<2;i++)this.camera[i]=mix(this.camera[i],this.cursor[i]*Number(this.prefs.shake),decay(3.38,dt))
     if(this.wake){
       this.wake+=dt
       opacity=ease(this.wake,.414,.773)
       if(this.wake>.776){this.go('choose');return}
     }
     let props=mode==='intro'?foyer.intro(this.t,dt,this.wake,this.camera):foyer.select(this.t,dt,this.id,this.camera)
     game.stage.draw(this.t,props)
   }else{
     const d=this.d,f=d.f
     d.tick(dt,this.input())
     if(f.end){
       if(mode==='fight'){
         this.clear();this.mode='ending';ui.show('ending')
         if(f.end==='won'){
           this.prefs.wins[this.id]++
           this.prefs.tries[this.id]=0;this.persist()
         }
       }
       if(mode==='ending'&&f.endT>(f.end==='won'?3.348:1.168)){
          this.mode=f.end;this.rating=5
          ui.show(f.end)
       }
       if(mode==='won')ui.rating(f,this.tries,sound)
       const lost=f.end==='lost'?ease(f.endT,.69,1.678):0
       d.draw({desat:.108+.49*lost,exposure:.969-.13*lost,vignette:.46+.27*lost,injury:.74*(1-ease(f.endT,0,.98))*Number(f.end==='lost')})
     }else{
       d.draw();ui.hud(f)
     }
   }
   node('curtain').style.opacity=opacity
 }
 loop(now){
   this.raf=requestAnimationFrame(this.loop)
   if(document.hidden||this.lostContext)return
   if(this.resizeDue&&performance.now()>this.resizeDue)this.resize()
   const dt=(now-this.last)*.001
   if(dt<=0)return
   this.last=now
   this.adaptive(dt)
   this.step(Math.min(.063,dt))
 }
}
const shift=new Shift()
shift.load().then(()=>{
 if(import.meta.env.DEV&&new URLSearchParams(location.search).has('inspect')){
    window.shift=shift;window.ready=true
 }
}).catch(e=>{
  console.error(e)
  node('load-error').hidden=false
  node('load-error').textContent='Не удалось открыть хранилище. Нужен браузер с WebGL 2 и аппаратным ускорением. Попробуйте перезагрузить страницу.'
})

