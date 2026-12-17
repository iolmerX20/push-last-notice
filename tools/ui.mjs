import {fresh} from './capture.mjs'
import fs from 'node:fs/promises'
const {w=1280,h=720,dpr=1,dir='qa/tmp',quality=2,frames=['intro','far','choose','yan','maya','play','pause','lost','won','receipt']}=JSON.parse(process.argv[2]||'{}')
const {b,p,faults,glReady}=await fresh(w,h,'?inspect=1',{deviceScaleFactor:dpr})
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:20000})
 console.log('loaded in',Date.now()-glReady)
 await p.evaluate(q=>{const s=window.shift;cancelAnimationFrame(s.raf);s.prefs.quality=q;s.resize();return true},quality)
 for(const shot of frames){
   const out=await p.evaluate(async frame=>{
     const g=window.shift
     function go(m){g.go(m);g.t=.5}
     if(['intro','far','wake'].includes(frame)){go('intro');g.t=frame==='intro'?.128:frame==='far'?10.47:1.75;g.wake=frame==='wake'?.324:0;g.fade=0}
     if(['choose','yan','maya'].includes(frame)){g.id=['choose','yan','maya'].indexOf(frame);go('choose')}
     if(['play','attack','pause','lost','won','receipt','pounce','lock','hit','parry','bell'].includes(frame)){
       const trap=frame==='pounce'||frame==='lock'
       g.id=trap?2:0
       go('fight')
       const f=g.d.f
       if(trap){f.phase=2;f.b.phase=2;f.b.rung=true;f.echoCount=1;f.b.hp=1908}
       if(frame==='pause')g.pause(true)
       if(frame==='lost')f.hurt(999,'slam')
       if(frame==='won'||frame==='receipt')f.bossHit(99999)
       if(frame==='bell')f.bossHit(2201)
       const end=({play:.57,attack:3.083,pounce:5.63,lock:4.694,hit:3.31,parry:3.36,bell:1.65,lost:1.985,won:3.811,receipt:6.14})[frame]||.01
       while(g.d.elapsed<end-1/60){
         const t=g.d.elapsed+.0001,i={}
         if(trap){
           i.heading=f.input.heading===undefined?Math.PI:f.input.heading
           if(t>=3.2&&t<3.22){i.y=1;g.d.button('roll')}
           if(t>=4.628&&t<4.65){i.x=1;g.d.button('roll')}
         }
         if(frame==='parry')i.guard=t>3.113
         g.d.tick(1/60,i,true)
       }
       if(frame==='parry')g.keys.add('KeyE')
       if(f.end){g.mode='ending';g.ui.show('ending');g.tries=3;f.time=237.11}
     }
     g.step(1/60)
     if(frame==='receipt'){
       g.ui.vote(2,g.d.f)
       for(let j=0;j<7;j++){g.d.f.endT+=.304;g.step(.016)}
     }
     await document.fonts.ready
     for(const a of document.getAnimations()){if(a.effect.getTiming().iterations!==Infinity)a.finish()}
     const video=document.querySelector('video')
     if(g.mode==='choose'){
       if(video.readyState<2)await Promise.race([new Promise(res=>video.addEventListener('loadeddata',res,{once:true})),new Promise(res=>setTimeout(res,1200))])
       video.pause()
       video.currentTime=[1.761,1.365,1.593][g.id]
       await new Promise(res=>video.addEventListener('seeked',res,{once:true}))
     }
     await new Promise(requestAnimationFrame)
     return g.mode
   },shot)
   await p.screenshot({path:dir+'/'+shot+'.png'})
   console.log(shot,out)
 }
 if(faults.length)process.exitCode=1
}finally{await b.close()}

