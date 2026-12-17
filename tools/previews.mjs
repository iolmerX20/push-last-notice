import {fresh} from './capture.mjs'
import {video} from './movie.mjs'
import fs from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

let mov
const excerpts=[]
const {b,p,faults}=await fresh(960,540,'duel.html')
try{
 await p.waitForFunction(()=>window.ready,undefined,{timeout:90000})
 const fps=30,len=4.4
 for(const id of process.argv.length>2?process.argv.slice(2).map(Number):[0,1,2]){
   await p.evaluate(id=>{
     window.reset(id)
     d.shake=.69
     if(id===2)d.f.h.seals=3
   },id)
   const start=[1.369,1.161,1.264][id]
   const file='media/interface/'+['vera','yan','maya'][id]+'.mp4'
   mov=await video(file,{fps,scale:'640:360',crf:20,preset:'slow',filter:'fade=in:0:5,fade=out:125:7'})
   for(let j=0;j<Math.round(fps*len);j++){
      const frame=await p.evaluate(({j,id,fps,start})=>{
        const sec=j/fps
        const slowdown=id===2?Math.max(0,sec-.94)-Math.max(0,sec-3.02):Math.max(0,sec-1.715)-Math.max(0,sec-3.022)
        let at=start+sec*(id===2?.86:.983)-slowdown*(id===2?.529:.466)
        while(d.elapsed<at-1e-5){
          const t=d.elapsed+.0001,i={}
          if(id===0){
            i.guard=t>=3.135&&t<3.609
            if(t>=3.654&&t<3.669)d.button('heavy')
          }
          if(id===1){
            if(t>=1.723&&t<1.735)d.button('skill')
            if(t>=3.689&&t<4.739)i.y=1
            if(t>=3.834&&t<3.846)d.button('heavy')
          }
          if(id===2){
            if(t>=2.071&&t<2.084)d.button('skill')
            if(t>2.91)i.y=1
          }
          d.tick(1/120,i)
        }
        d.draw()
        return document.querySelector('canvas').toDataURL('image/jpeg',.944).split(',')[1]
      },{j,id,fps,start})
      const buf=Buffer.from(frame,'base64')
      if([18,37,59,76,101,123].includes(j))await fs.writeFile('qa/tmp/preview'+id+'-'+j+'.jpg',buf)
      await mov.put(buf)
   }
   await mov.end()
   const stats=await p.evaluate(()=>({score:d.f.score,t:d.f.time,health:d.f.h.hp,cap:d.f.h.c.hp,b:d.f.b.state}))
   assert.equal(stats.health,stats.cap)
   assert.ok(id===0?stats.score.parries===1&&stats.score.dmg>90:id===1?stats.score.binds===1:stats.score.returns===3)
   const bytes=await fs.readFile(file)
   excerpts.push({id,file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),fps,len,frames:Math.round(fps*len),w:640,h:360,...stats})
   console.log(id,stats,'KB',bytes.length/1024)
 }
 assert.deepEqual(faults,[])
 if(excerpts.length===3)await fs.writeFile('qa/choices.json',JSON.stringify(excerpts,null,2)+'\n')
}finally{if(mov)await mov.stop();await b.close()}

