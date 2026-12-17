// Validate playback in the standalone file without a microphone or loopback.
// A read-only analyzer samples the mix at the game's final gain before output.
import {fresh} from './capture.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const engine=process.env.BROWSER||'chrome'
const {file,sha256}=JSON.parse(await readFile('qa/build.json'))
assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),sha256)
const {b,p,faults}=await fresh(1280,720,pathToFileURL(file).href,{offline:true},true)
const result={sha256,version:b.version(),sink:engine==='webkit'?'offline render':'virtual device'}
const view=name=>p.waitForFunction(m=>document.body?.dataset.view===m,name,{timeout:55000})
try{
 await view('intro')
 const software=engine==='webkit'
 await p.evaluate(software=>{
    // Where a real-time output is absent, keep the game's own nodes,
    // decoding and UI events, then render the graph in three intervals.
    if(software){
      window.AudioContext=function(){
         const c=new OfflineAudioContext(2,48000*5,48000)
         const resume=c.resume.bind(c)
         const a=c.suspend(1.47),b=c.suspend(2.97)
         c.resume=async()=>{}
         window.renderStep=async which=>{
           if(which===0){window.finished=c.startRendering();await a}
           if(which===1){await resume();await b}
           if(which===2){
              await resume()
              const buf=await window.finished
              const range=(from,to)=>{
                 let n=0,s=0,peak=0
                 for(let j=0;j<2;j++){
                    const samples=buf.getChannelData(j)
                    for(let i=from*48000;i<to*48000;i++){
                        const v=samples[i]
                        peak=Math.max(peak,Math.abs(v));s+=v*v;n++
                    }
                 }
                 return {rms:Math.sqrt(s/n),peak,from,to}
              }
              return {selection:range(1,1.375),muted:range(2.5,2.875),fight:range(4.125,4.75)}
           }
         }
         return c
      }
    }
    let analyzer
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination&&!analyzer){
         analyzer=this.context.createAnalyser()
         analyzer.fftSize=4096
         connect.call(this,analyzer)
         window.out=analyzer;window.master=this
         connect.call(analyzer,node)
         return node
      }
      return connect.call(this,node,...args)
    }
    const start=AudioBufferSourceNode.prototype.start
    window.music=[]
    AudioBufferSourceNode.prototype.start=function(...args){
       const src=this.buffer
       if(this.loop&&src?.duration>5)music.push({sec:src.duration,channels:src.numberOfChannels,rate:src.sampleRate})
       return start.apply(this,args)
    }
 },software)
 await p.keyboard.press('Enter')
 await view('choose')
 await p.waitForFunction(off=>window.music.length&&window.out&&(off||out.context.state==='running'),software,{timeout:20000})
 const snapshot=()=>p.evaluate(async()=>{
    const buf=new Float32Array(out.fftSize)
    let sum=0,peak=0,n=0
    for(let i=0;i<14;i++){
       await new Promise(requestAnimationFrame)
       out.getFloatTimeDomainData(buf)
       for(let v of buf){sum+=v*v;peak=Math.max(peak,Math.abs(v))}
       n+=buf.length
    }
    return {rms:Math.sqrt(sum/n),peak,t:out.context.currentTime,gain:master.gain.value,state:out.context.state}
 })
 if(!software)await p.waitForTimeout(472)
 if(software)await p.evaluate(()=>renderStep(0))
 else result.selection=await snapshot()
 await p.keyboard.press('m')
 if(software)await p.evaluate(()=>renderStep(1))
 else {
    await p.waitForTimeout(830)
    result.muted=await snapshot()
 }
 await p.keyboard.press('m')
 await p.keyboard.press('Enter');await view('fight')
 await p.waitForFunction(()=>music.length>=2)
 if(software)Object.assign(result,await p.evaluate(()=>renderStep(2)))
 else {
    await p.waitForTimeout(1054)
    result.fight=await snapshot()
 }
 result.music=await p.evaluate(()=>music)
 console.log(result)
 assert(result.selection.rms>.00015&&result.fight.rms>.00015)
 assert(result.muted.peak<.00005)
 assert(result.music.every(m=>m.channels===2&&m.sec>11))
 assert.deepEqual(faults,[])
 const log='qa/audio.json',prev=await readFile(log,'utf8').then(JSON.parse).catch(()=>({}))
 await writeFile(log,JSON.stringify({...prev,[engine]:result},null,2)+'\n')
}finally{await b.close()}
