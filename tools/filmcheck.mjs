// Full decode of the two tracks, then random access in the desktop player.
// Compare each encoded still with the JPEG submitted by the capture pass.
import {fresh} from './capture.mjs'
import {encoder} from './movie.mjs'
import {execFile} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFile,writeFile,unlink} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {promisify} from 'node:util'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const engine=process.env.BROWSER||'chrome'
const summary=JSON.parse(await readFile('qa/film.json','utf8'))
const file='ПУШ — фрагменты игры.mp4'
const sha256=createHash('sha256').update(await readFile('dist/'+file)).digest('hex')
assert.equal(summary.sha256,sha256)
const name='qa/film-check.json'
const prior=await readFile(name,'utf8').then(JSON.parse).catch(()=>({}))
const result=prior.sha256===sha256?prior:{sha256}
if(!result.decode){
 const {stdout,stderr}=await promisify(execFile)(encoder,['-hide_banner','-nostats','-progress','pipe:1','-xerror','-i','dist/'+file,
  '-map','0:v:0','-map','0:a:0','-vf','blackdetect=d=.31:pix_th=.033','-af','volumedetect','-f','null','-'])
 const frames=Number([...stdout.matchAll(/frame=(\d+)/g)].at(-1)[1])
 const peak=Number(/max_volume: ([-\d.]+) dB/.exec(stderr)?.[1])
 const mean=Number(/mean_volume: ([-\d.]+) dB/.exec(stderr)?.[1])
 assert.ok(stderr.includes('Video: h264')&&stderr.includes('Audio: aac')&&stderr.includes('stereo'))
 assert.equal(frames,summary.frames)
 assert(!stderr.includes('black_start:'),'extended blackout in the film')
 assert(peak<=0&&mean>-47&&peak>-13)
 result.decode={frames,peak,mean,extendedDarkness:false,codecs:['H.264','AAC Stereo']}
 console.log('Decoded',result.decode)
}
const wrapper='dist/.check-'+process.pid+'.html'
await writeFile(wrapper,'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>body{background:black;margin:0}video{width:100%;display:block}</style><video preload="auto" muted playsinline src="./'+file+'"></video>',{flag:'wx'})
let browser
try{
 const {b,p,faults}=await fresh(960,540,pathToFileURL(wrapper).href,{offline:true})
 browser=b
 await p.waitForFunction(()=>{
    const v=document.querySelector('video')
    if(v.error)throw Error(v.error.message)
    return v.readyState>=2&&v.videoWidth&&!v.seeking
 },null,{timeout:24000})
 const report=await p.evaluate(async()=>{
   const v=document.querySelector('video')
   await v.play()
   return {width:v.videoWidth,height:v.videoHeight,duration:v.duration}
 })
 report.version=b.version()
 await p.waitForFunction(()=>document.querySelector('video').currentTime>.24)
 await p.evaluate(()=>document.querySelector('video').pause())
 assert.equal(report.width,summary.w);assert.equal(report.height,summary.h)
 assert(Math.abs(report.duration-summary.seconds)<.11)
 report.frames=[]
 const thumb=bytes=>sharp(bytes).resize(320,180).removeAlpha().raw().toBuffer()
 let base=0
 for(const clip of summary.clips){
   for(const [relative] of clip.keys){
     const target=(base+relative+.4)/summary.fps
     const original=await thumb('qa/tmp/cut-'+clip.name+'-'+relative+'.jpg')
     const seeked=await p.evaluate(async t=>{
        const v=document.querySelector('video')
        if(v.error)throw Error(v.error.message)
        const seek=new Promise((ok,no)=>{
          const id=setTimeout(()=>no(new Error('seek '+t)),12000)
          v.addEventListener('seeked',()=>{clearTimeout(id);ok()},{once:true})
        })
        // A seeked event advances the playhead before the new video layer
        // is necessarily composited. Wait for the requested media timestamp.
        const first=performance.now()
        const frame=new Promise((ok,no)=>{
           const seen=[]
           const id=setTimeout(()=>no(Error('presentation at '+t+' got '+seen)),5200)
           function step(now,meta){
             seen.push(meta.mediaTime)
             if(Math.abs(meta.mediaTime-t)<.032){
               clearTimeout(id);ok({mediaTime:meta.mediaTime,wait:Math.round(now-first)})
             }else v.requestVideoFrameCallback(step)
           }
           v.requestVideoFrameCallback(step)
        })
        v.currentTime=t
        const [,presented]=await Promise.all([seek,frame])
        for(let j=0;j<3;j++)await new Promise(requestAnimationFrame)
        return {position:v.currentTime,...presented}
     },target)
     assert(Math.abs(seeked.position-target)<.09)
     const visible=await thumb(await p.screenshot({type:'png'}))
     assert.equal(original.length,visible.length)
     let e=0,sum=0
     for(let j=0;j<original.length;j++){e+=Math.abs(original[j]-visible[j]);sum+=visible[j]}
     const sample={scene:clip.name,frame:base+relative,presented:+seeked.mediaTime.toFixed(5),waitMs:seeked.wait,meanRGBError:+(e/original.length).toFixed(3),brightness:+(sum/original.length).toFixed(1)}
     report.frames.push(sample)
     if(sample.meanRGBError>8||sample.brightness<15)console.log(sample)
   }
   base+=clip.length
 }
 report.maxError=Math.max(...report.frames.map(s=>s.meanRGBError))
 assert.deepEqual(faults,[])
 console.log(engine,report.frames.length,'seeks',report.maxError,'max mean RGB difference')
 assert(report.maxError<12&&report.frames.every(k=>k.brightness>10))
 result[engine]=report
 await writeFile(name,JSON.stringify(result,null,2)+'\n')
}finally{
 await browser?.close()
 await unlink(wrapper)
}
