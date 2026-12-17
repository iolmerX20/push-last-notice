// Diagnostic outside the game. A zero-filled buffer lets us compare clock
// advance on the default output with Chromium's virtual output, silently.
import {fresh} from './capture.mjs'
import {pathToFileURL} from 'node:url'
import {writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const engine=process.env.BROWSER||'chrome'
const samples=[]
for(const virtual of engine==='chrome'?[false,true]:[false]){
 const {b,p,faults}=await fresh(512,288,pathToFileURL('tools/empty.html').href,{offline:true},virtual)
 try{
   await p.evaluate(()=>{
     const btn=document.createElement('button')
     btn.textContent='Start silent buffer'
     document.body.append(btn)
     btn.addEventListener('click',()=>{
       const ctx=new AudioContext({latencyHint:'interactive'})
       const src=ctx.createBufferSource()
       src.buffer=ctx.createBuffer(2,ctx.sampleRate,ctx.sampleRate)
       src.loop=true
       src.connect(ctx.destination)
       src.start();ctx.resume().catch(()=>{})
       window.clockProbe={ctx,src}
     },{once:true})
   })
   await p.locator('button').click()
   const result=await p.evaluate(async()=>{
     const {ctx,src}=window.clockProbe
     const stamps=[],start=performance.now()
     for(let i=0;i<5;i++){
       await new Promise(resolve=>setTimeout(resolve,480))
       stamps.push({ms:Math.round(performance.now()-start),clock:ctx.currentTime,state:ctx.state})
     }
     src.stop()
     const rate=ctx.sampleRate
     ctx.close().catch(()=>{})
     return {rate,stamps}
   })
   assert.deepEqual(faults,[])
   const {stamps}=result
   const elapsed=stamps.at(-1).clock-stamps[0].clock
   const test={version:b.version(),sink:virtual?'virtual':'default',elapsed,...result}
   console.log(engine,test.sink,elapsed,stamps.map(v=>v.clock))
   samples.push(test)
   if(virtual)assert(elapsed>1.3)
 }finally{await b.close()}
}
const filename='qa/device-clock.json'
const past=await readFile(filename,'utf8').then(JSON.parse).catch(()=>({}))
await writeFile(filename,JSON.stringify({...past,[engine]:samples},null,2)+'\n')
