import fs from 'node:fs/promises'
import {fresh} from './capture.mjs'
import {Fight} from '../src/fight.js'
import {STEP} from '../src/cast.js'
import assert from 'node:assert/strict'
export async function renderMix(p,events,length,file,rate=44100){
 let chunks=[]
 await p.exposeFunction('pcm',data=>{chunks.push(Buffer.from(data,'base64'))})
 const data=await p.evaluate(async ({length,rate,events})=>{
   const {Sound}=await import('/src/sound.js')
   const ctx=new OfflineAudioContext(2,Math.ceil(length*rate),rate)
   const music=new Sound(false)
   music.setup(ctx,true);await music.load()
   for(const [stamp,fn,...args] of events){
     music.recordAt=stamp
     music[fn](...args)
   }
   const audio=await ctx.startRendering()
   const left=audio.getChannelData(0),right=audio.getChannelData(1)
   let max=0,rms=0
   const frames=8192
   for(let i=0;i<left.length;i+=frames){
     const n=Math.min(frames,left.length-i)
     const raw=new Int16Array(n*2)
     for(let j=0;j<n;j++){
       const l=left[i+j],r=right[i+j]
       max=Math.max(max,Math.abs(l),Math.abs(r));rms+=l*l+r*r
       raw[j*2]=Math.max(-32767,Math.min(32767,Math.round(l*32767)))
       raw[j*2+1]=Math.max(-32767,Math.min(32767,Math.round(r*32767)))
     }
     await window.pcm(btoa(String.fromCharCode(...new Uint8Array(raw.buffer))))
   }
   return {rate,duration:audio.duration,rms:Math.sqrt(rms/(left.length*2)),max,tracks:Object.keys(music.tracks)}
 },{length,rate,events})
 const raw=Buffer.concat(chunks)
 const wave=Buffer.alloc(44)
 wave.write('RIFF');wave.writeUInt32LE(raw.length+36,4);wave.write('WAVEfmt ',8)
 wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(2,22)
 wave.writeUInt32LE(rate,24);wave.writeUInt32LE(4*rate,28)
 wave.writeUInt16LE(4,32);wave.writeUInt16LE(16,34)
 wave.write('data',36);wave.writeUInt32LE(raw.length,40)
 await fs.writeFile(file,Buffer.concat([wave,raw]))
 assert.equal(data.tracks.length,3);assert.ok(data.max<1&&data.rms>.011)
 return data
}
if(process.argv[1]===new URL(import.meta.url).pathname){
 const {p,b,faults}=await fresh(512,288,'tools/empty.html')
 try{
    const events=[[0,'scene','intro',0],[.5,'chime'],[1.46,'scene','choose',0],[2.12,'ui','select',1],[2.71,'ui','select',0],[3.3,'ui','play'],[3.32,'scene','fight',0]]
    let f=new Fight(0)
    for(let i=0;i<18*120;i++){
       f.input.guard=f.time>3.113&&f.time<3.61
       if(i===449)f.press('heavy')
       if(i===720)f.bossHit(2211)
       f.tick()
       for(const e of f.consume())events.push([3.32+f.time,'event',e,{h:{x:f.h.x,z:f.h.z}}])
    }
    console.log(await renderMix(p,events,21.6,'.cache/test.wav'))
    assert.deepEqual(faults,[])
 }finally{await b.close()}
}

