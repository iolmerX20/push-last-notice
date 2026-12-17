import fs from 'node:fs/promises'
import path from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {fresh} from './capture.mjs'
import {layout,tapes} from './scenes.mjs'
import {renderMix} from './mix.mjs'
import {video,encoder} from './movie.mjs'
const {preview=false,w=preview?960:1920,h=preview?540:1080,fps=preview?10:30,tag=preview?'boards':'cut',crf=21.5,only=null,stop=false,dir='qa/tmp'}=JSON.parse(process.argv[2]||'{}')
const run=promisify(execFile)
const timeline=layout(fps),replays=tapes()
const panels=timeline.filter(k=>!only||only.includes(k.name))
const total=panels.reduce((s,j)=>s+j.n,0)
const name='dist/ПУШ — фрагменты игры.mp4',part='.cache/'+tag+'-silent.mp4',audio='.cache/'+tag+'.wav'
const synopsis={w,h,fps,frames:total,seconds:total/fps,replays:replays.map(t=>t.seed),clips:[]}
const {p,b,faults}=await fresh(w,h,'?inspect=1')
const clips=preview?null:await video(part,{fps,preset:'slow',crf})
const accents={roof:[2.07,5.27],lineup:[1.62,3.8,6.11],incoming:[2.51,3.55],counter:[1.78,2.939],paper:[1.124,2.28],fan:[1.071],return:[1.869,2.826],pair:[1.273],bell:[1.12,4.244,4.596,10.64],collision:[2.923,4.172,5.717],close:[2.]}
let offset=0
try{
 await fs.mkdir(dir,{recursive:true})
 await p.waitForFunction(()=>window.ready,{},{timeout:90000})
 await p.evaluate(async ({tapes,fps})=>{window.movie=(await import('/tools/footage.js')).makePlayer(tapes,fps)},{tapes:replays,fps})
 for(const sheet of panels){
   const times=(accents[sheet.name]||[]).map(t=>Math.round(t*fps))
   const log={name:sheet.name,sec:+(offset/fps).toFixed(3),length:sheet.n,keys:[]}
   sheet.offset=offset
   await p.evaluate(async s=>await movie.open(s),sheet)
   const tiles=[],columns=3,wide=400,tall=Math.round(wide*h/w)
   let status
   for(let j=0;j<sheet.n;j++){
     status=await p.evaluate(async j=>await movie.show(j),j)
     const key=times.includes(j)
     const board=preview&&j%Math.max(1,Math.round(sheet.n/9))===Math.round(sheet.n/24)&&tiles.length<9
     if(key)log.keys.push([j,status])
     if(!key&&!board&&preview)continue
     const bytes=await p.screenshot({type:'jpeg',quality:preview?92:96,timeout:14000})
     if(!preview)await clips.put(bytes)
     if(key)await fs.writeFile(path.join(dir,tag+'-'+sheet.name+'-'+j+'.jpg'),bytes)
     if(board){
         const thumb=await sharp(bytes).resize(wide,tall).png().toBuffer()
         tiles.push({input:thumb,left:tiles.length%columns*wide,top:Math.floor(tiles.length/columns)*tall})
     }
   }
   if(preview&&tiles.length){
      const file=path.join(dir,tag+'-'+sheet.name+'.jpg')
      await sharp({create:{width:wide*columns,height:tall*Math.ceil(tiles.length/columns),channels:3,background:'#100f0f'}})
        .composite(tiles).jpeg({quality:93}).toFile(file)
   }
   offset+=sheet.n
   console.log(sheet.name,offset+'/'+total,JSON.stringify(status))
   log.last=status
   synopsis.clips.push(log)
   if(stop)break
 }
 if(clips)await clips.end()
 const {cues,tags}=await p.evaluate(()=>({cues:movie.cues,tags:movie.tags}))
 synopsis.markers=tags
 await fs.writeFile('.cache/'+tag+'-sound.json',JSON.stringify(cues))
 await fs.writeFile('.cache/'+tag+'.json',JSON.stringify(synopsis,null,2))
 if(!only&&!stop){
   for(const event of ['parry','bind','volley','seal','collected','dazed','swipe','slam','bell','scar','echo','flip'])assert(tags.some(t=>t[3]===event),'missing '+event)
   for(const [clip,frame,time,key] of tags){
       const item=timeline.find(s=>s.name===clip)
       if(!item.cut||item.manual)continue
       const ok=replays[item.id].markers.some(t=>t[0]===frame&&t[1]===key)
       assert(ok,'Replay deviated: '+[clip,frame,time,key].join(' '))
   }
 }
 assert.deepEqual(faults,[])
 if(!stop){
   synopsis.sound=await renderMix(p,cues,total/fps,audio)
   console.log('sound',synopsis.sound)
 }
 if(!preview&&!stop){
    const target=only?'.cache/'+tag+'.mp4':name
    await run(encoder,['-hide_banner','-loglevel','error','-y','-i',part,'-i',audio,
      '-map','0:v:0','-map','1:a:0','-c:v','copy','-af','afade=t=out:st='+(total/fps-1.42)+':d=1.377',
      '-c:a','aac','-b:a','224k','-movflags','+faststart','-shortest',target])
    const data=await fs.readFile(target)
    synopsis.bytes=data.length
    synopsis.sha256=createHash('sha256').update(data).digest('hex')
    await fs.writeFile(only?'.cache/'+tag+'.json':'qa/film.json',JSON.stringify(synopsis,null,2)+'\n')
    console.log('Ready',target,data.length,synopsis.sha256)
 }
}finally{if(clips)await clips.stop();await b.close()}
