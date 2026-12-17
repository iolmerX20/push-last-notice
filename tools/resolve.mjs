// Compare the same camera rig and state over a rapid approach. Optional
// reference renders at twice the linear resolution to quantify thin detail.
import {fresh} from './capture.mjs'
import sharp from 'sharp'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const {w=1280,h=720,q=1,dir='qa/tmp',reference=true,full=false,runs=['msaa','temporal'],at=[143,185,190,196,202,209]}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(w,h,'duel.html?q='+q)
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:58000})
 const stats={}
 await fs.mkdir(dir,{recursive:true})
 for(const method of [...runs,...(reference?['super']:[])]){
    const scale=method==='super'?2:1
    await p.evaluate(({method,w,h,q,scale})=>{
       const {lens}=game.stage
       lens.temporal=method==='temporal'
       game.stage.resize(w*scale,h*scale,q,true)
       window.reset(2)
       if(method==='single'){lens.scene.dispose();lens.scene.samples=0}
       window.frame=0
    },{method,w,h,q,scale})
    for(const n of at){
       const raw=await p.evaluate(({n,full})=>{
          while(frame<n){
             d.tick(1/60,{},true)
             frame++
             if(frame===n||game.stage.lens.useHistory&&(full||frame>=n-11))d.draw()
          }
          return game.stage.r.domElement.toDataURL('image/png').split(',')[1]
       },{n,full})
       await sharp(Buffer.from(raw,'base64')).resize(w,h).png().toFile(dir+'/aa-'+method+'-'+n+'.png')
    }
    console.log(method)
 }
 assert.deepEqual(faults,[])
 if(reference){
   for(const n of at){
     const read=method=>sharp(dir+'/aa-'+method+'-'+n+'.png').removeAlpha().raw().toBuffer()
     const ref=await read('super')
     const r=stats[n]={}
     for(const m of runs){
       const frame=await read(m)
       let sum=0,squares=0,large=0
       for(let i=0;i<ref.length;i++){
          const err=Math.abs(ref[i]-frame[i])
          sum+=err;squares+=err*err;if(err>20)large++
       }
       r[m]={mae:+(sum/ref.length).toFixed(3),rmse:+Math.sqrt(squares/ref.length).toFixed(3),over20:large}
     }
   }
   console.log(stats)
 }
}finally{await b.close()}
