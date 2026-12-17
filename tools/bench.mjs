import {fresh} from './capture.mjs'
import os from 'node:os'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const {profile='baseline',w=1280,h=720,dpr=1,duration=15,mode='play',q=1,frames=[],conditions=[0,1,2],sound=true}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults,glReady}=await fresh(w,h,'?inspect=1',{deviceScaleFactor:dpr},sound)
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:58000})
 const startup=Date.now()-glReady
 if(sound)await p.mouse.click(15,35)
 const info=await p.evaluate(async ({q,mode})=>{
   const g=window.shift
   cancelAnimationFrame(g.raf)
   const {Pilot}=await import('/tools/pilot.mjs')
   window.Pilot=Pilot
   g.prefs.quality=q;g.resize()
   const gl=g.game.stage.r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
   return {engine:navigator.userAgent,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
     initial:[gl.drawingBufferWidth,gl.drawingBufferHeight],target:q,viewport:[innerWidth,innerHeight],ratio:devicePixelRatio}
 },{q,mode})
 const result={profile,mode,hardware:os.cpus()[0].model,os:os.platform()+' '+os.release(),memoryGiB:Math.round(os.totalmem()/2**30),sound,sink:sound?'virtual':'off',info,startup,tests:[]}
 console.log('Initialised',info, startup,'ms')
 for(let f of conditions){
    const summary=await p.evaluate(async({f,mode,duration,sound})=>{
       const next=()=>new Promise(requestAnimationFrame)
       const g=window.shift,s=g.game.stage
       g.id=typeof f==='number'?f:f.id||0
       const phase=f.phase||2
       let pilot=new Pilot({trap:f.trap??true,error:.056}),counts={}
       g.go(f.view||'fight')
       let i=0,total=0
       if(g.mode==='fight'){
          g.d.f.rng=(await import('/src/math.js')).random(f.seed||74982)
          if(phase===2){
            g.d.f.phase=2;g.d.f.b.phase=2;g.d.f.b.rung=true;g.d.f.b.hp=2121;g.d.f.echoCount=1
            if(sound)g.sound.play('echo',1.33)
          }
          g.input=()=>{
            const cmd=pilot.read(g.d.f,g.d.chase.heading)
            if(cmd.key)g.d.button(cmd.key)
            return cmd
          }
          g.d.event=e=>{
             g.ui.event(e,g.d.f)
             counts[e.type]=(counts[e.type]||0)+1
          }
       }
       if(mode==='nogroom')g.game.boss.root.traverse(o=>{if(o.geometry?.isInstancedBufferGeometry)o.visible=false})
       if(mode==='noshadow')s.r.shadowMap.enabled=false
       if(mode==='nomulti'){s.lens.scene.samples=0;s.lens.scene.dispose()}
       if(mode==='notemple')g.game.temple.root.visible=false
       const samples=[],adaptive=[]
       let last=await next()
       let start=last,origin=g.sound.ctx?.currentTime||0
       while(last-start<duration*1000){
          const ts=await next(),dt=(ts-last)/1000
          last=ts
          if(dt<=0)continue
          const old=g.auto
          g.adaptive(dt)
          if(old!==g.auto)adaptive.push({at:+((ts-start)/1000).toFixed(3),level:g.auto,state:g.d.f.b.state,echo:!!g.d.f.echo,attack:g.d.f.h.state})
          const t0=performance.now()
          g.step(Math.min(.063,dt))
          const cpu=performance.now()-t0
          if(ts-start<500)continue
          const a=s.r.info.render
          const which=g.mode==='fight'?g.d.f.b.state:g.mode
          samples.push({cpu,d:dt*1000,calls:a.calls,tri:a.triangles,state:which})
       }
       const stats=data=>{
         const entries=data.slice().sort((a,b)=>a-b),n=entries.length
         const q=p=>+(entries[Math.min(n-1,Math.floor(p*n))]||0).toFixed(2)
         return {avg:+(entries.reduce((a,b)=>a+b,0)/n).toFixed(3),p50:q(.5),p90:q(.9),p95:q(.95),p99:q(.99),max:q(1)}
       }
       const frame=stats(samples.map(s=>s.d))
       const byState={}
       for(let n of new Set(samples.map(x=>x.state))){
          const arr=samples.filter(x=>x.state===n).map(x=>x.d)
          byState[n]={frames:arr.length,...stats(arr)}
       }
       return {pilot:f,phase,track:g.sound.current?.name||null,audioElapsed:+((g.sound.ctx?.currentTime||0)-origin).toFixed(3),audioStalled:!!g.sound.stalled,avgFPS:+(1000/frame.avg).toFixed(2),frames:samples.length,sec:+((last-start)/1000).toFixed(2),frame,cpu:stats(samples.map(x=>x.cpu)),
          calls:stats(samples.map(x=>x.calls)),triangles:stats(samples.map(x=>x.tri)),counts,byState,quality:g.quality,adaptive,rendered:[s.lens.scene.width,s.lens.scene.height],final:[s.r.domElement.width,s.r.domElement.height]}
    },{f,mode,duration,sound})
    console.log(JSON.stringify({hero:f,track:summary.track,audioSec:summary.audioElapsed,fps:summary.avgFPS,frame:summary.frame,cpu:summary.cpu,calls:summary.calls.p50,tri:summary.triangles.p50,quality:summary.quality,res:summary.final,internal:summary.rendered,auto:summary.adaptive,flips:summary.counts.flip}))
    result.tests.push(summary)
 }
 assert.deepEqual(faults,[])
 await fs.writeFile('qa/bench-'+profile+'.json',JSON.stringify(result,null,2)+'\n')
}finally{await b.close()}

