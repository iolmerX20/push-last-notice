// Director for the local recorder only. Neither this module nor the keyboard
// tapes are included in a release build. All hits are resolved by Fight.
export function makePlayer(tapes,fps){
 const g=window.shift
 cancelAnimationFrame(g.raf)
 g.prefs.quality=4;g.prefs.shake=true;g.resize()
 const game=g.game,stage=game.stage
 const draw=stage.draw.bind(stage)
 const cues=[],tags=[]
 let current=0,local=0,audible=false,frame=0,clip,tape,head=0,selectionTime=0
 const state={x:0,y:0,guard:false}
 const cue=(fn,...args)=>{if(audible)cues.push([+current.toFixed(5),fn,...args])}
 const proxy={
    start(){},update(){},pause(){},mute(){},star(){},
    scene(mode,id){if(mode!=='fight'||clip.manual)cue('scene',mode,id)},
    ui(...args){cue('ui',...args)},
    chime(){cue('chime')},
    event(e,f){
      if(audible){
        cue('event',e,{h:{x:f.h.x,z:f.h.z}})
        const key=e.attack||e.type
        tags.push([clip.name,frame,+current.toFixed(4),key,f.h.hp,Math.round(f.b.hp)])
      }
    }
 }
 game.sound=g.sound=proxy
 let stamps=new WeakMap()
 const stillCSS=(first=false)=>{
   for(const a of document.getAnimations()){
     if(!stamps.has(a))stamps.set(a,current-(first?2:0))
     a.pause()
     const goal=(current-stamps.get(a))*1000
     if(a.effect)a.currentTime=Math.max(0,Math.min(goal,a.effect.getComputedTiming().endTime))
   }
 }
 const video=document.querySelector('#preview')
 const setVideo=async(t)=>{
   video.pause()
   if(video.readyState<2)await bounded(video,'loadeddata')
   if(Math.abs(video.currentTime-t)>.0005){
      video.currentTime=t
      if(video.seeking)await bounded(video,'seeked')
   }
 }
 async function bounded(el,name){
   if(el.error)throw new Error(el.error.message)
   return new Promise((ok,no)=>{
     const timer=setTimeout(()=>no(Error('video '+name)),14000)
     el.addEventListener(name,()=>{clearTimeout(timer);ok()},{once:true})
   })
 }
 g.input=()=>{
    if(clip.manual){
       if(frame===192)g.d.button('roll')
       return {x:frame>=192&&frame<202?1:0,y:0}
    }
    while(head<tape.inputs.length&&tape.inputs[head][0]===frame){
       const [,x,y,block,key]=tape.inputs[head++]
       state.x=x;state.y=y;state.guard=!!block
       if(key)g.d.button(key)
    }
    return state
 }
 async function open(spec){
   clip=spec;current=clip.offset/fps;local=0;frame=0
   audible=true
   if(clip.name==='roof'||clip.name==='close'){
     g.go('intro',true)
     if(clip.name==='close'){
        cue('chime')
        g.t=.221
        g.fade=.854
     }
   }else if(clip.name==='lineup'){
     g.id=0;g.go('choose',true);selectionTime=0
     await setVideo(.12)
   }else{
      tape=tapes[clip.id];head=0
      state.x=state.y=0;state.guard=false
      const old=Math.random
      Math.random=()=> (tape.seed-.5)/0x7ffffffe
      g.id=clip.id
      try{g.go('fight')}finally{Math.random=old}
      if(clip.manual)cue('ui','play')
      audible=false
      const n=spec.cut[0]
      while(frame<n){
         g.d.tick(1/60,g.input())
         frame++
      }
      g.t=frame/60
      g.ui.hud(g.d.f)
      stage.lens.invalidate()
   }
   await document.fonts.ready
   stillCSS(!!clip.cut&&clip.cut[0]>0)
 }
 async function show(index){
    const was=local
    local=index/fps;current=(clip.offset+index)/fps
    const dt=local-was
    audible=true
    const name=clip.name,t=clip.schedule[index]
    if(name==='roof'||name==='close'){
       const closing=name==='close'
       if(!closing&&t>=clip.duration-.766&&!g.wake)g.action('begin')
       g.step(Math.max(.00001,dt*(closing||g.wake?1:1.75)))
       if(closing&&t>clip.duration-1.024)curtain((t-clip.duration+1.024)/1.024)
    }else if(name==='lineup'){
       const id=Math.min(2,Math.floor(t/2.2+1e-6))
       if(id!==g.id){g.select(id);selectionTime=local}
       await setVideo(.382+(local-selectionTime)*1.62)
       g.step(Math.max(.00001,dt))
       if(t>clip.duration-.22)curtain(1-(clip.duration-t)/.22)
    }else{
       // The clock of the original recording is 60 Hz. Skip only GPU draws
       // between output frames, preserving simulation, camera and hit stop.
       if(frame===t){
          g.d.draw()
          document.querySelector('#curtain').style.opacity=frame===0?1:0
       }
       while(frame<t){
          stage.draw=frame===t-1?draw:()=>{}
          g.step(1/60)
          frame++
       }
       stage.draw=draw
       if(name==='collision'&&index>clip.n-.433*fps)curtain(1-(clip.n-index)/(.433*fps))
    }
    stillCSS()
    if(!clip.cut)return {view:g.mode,hero:g.id}
    const {b,h,score}=g.d.f
    return {view:g.mode,hero:g.id,frame,at:+g.d.f.time.toFixed(3),state:b.state,action:h.state,hp:h.hp,push:b.hp,flips:score.flips}
 }
 function curtain(x){document.querySelector('#curtain').style.opacity=Math.min(1,Math.max(0,x))}
 return {show,open,cues,tags}
}
