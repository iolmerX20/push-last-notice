import fs from 'node:fs/promises'
import {fresh} from './capture.mjs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const {w=1120,h=630,q=2,side=451,cols=3,tag='ch',series=[
 [2,'duel','still',[.6,2.14,2.68,3.126,3.314,3.58]],
 [0,'pair','guard',[.23,.57,.72,1.14,1.51,1.62]],
 [1,'fan','still',[.29,.87,1.23,1.43,1.71,1.911]],
 [2,'jump','dodge',[.155,.651,1.298,1.631,1.93,2.39]],
 [1,'pounce','trap',[3.54,4.612,4.838,5.389,5.72,5.951,6.17,6.528,7.73]],
 [1,'pounce','lure',[3.52,4.533,5.31,5.731,6.15,7.05]],
 [1,'duel','paper',[1.77,2.368,3.028,3.43,3.83,4.563]]
]}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(w,h,'duel.html?q='+q)
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:42000})
 for(let [id,m,act,ts] of series){
    await p.evaluate(([id,m])=>{
      reset(id,m)
      const {b,h}=d.f
      window.heading=Math.atan2(b.x-h.x,b.z-h.z)
    },[id,m])
    const marks=[]
    const tiles=[]
    const height=Math.round(side*h/w)
    for(const [j,time] of ts.entries()){
       const res=await p.evaluate(([time,act])=>{
         const hz=60
         const step=1/hz
         while(d.elapsed<time-.00001){
           const f=d.f,b=f.b,h=f.h
           let t=d.elapsed+.0001,i={}
           if(act==='guard')i.guard=b.state==='pair'?t>.542&&t<.85||t>1.335:t>3.109
           if(act==='paper'&&t>=1.717&&t<1.735)d.button('skill')
           if(act==='dodge'&&t>1.36&&t<1.383){i.x=1;d.button('roll')}
           if(act==='trap'||act==='lure'){
             i.heading=heading
             if(t>=3.2&&t<3.216){i.y=1;d.button('roll')}
             if(act==='trap'&&t>=4.628&&t<4.649){i.x=1;d.button('roll')}
             if(act==='lure'&&t>=4.15&&t<4.166){i.x=1;d.button('skill')}
           }
           d.tick(step,i,true)
         }
         d.draw()
         const {cam,r}=game.stage,f=d.f
         return {image:r.domElement.toDataURL('image/jpeg',.952).split(',')[1],state:[f.b.state,f.h.state,f.h.hp,f.score.flips,f.score.binds]}
       },[time,act])
       marks.push([time,...res.state])
       const frame=Buffer.from(res.image,'base64')
       if(process.argv.includes('--save'))await fs.writeFile('qa/tmp/'+tag+m+id+act+'-'+time+'.jpg',frame)
       tiles.push({input:await sharp(frame).resize(side,height).png().toBuffer(),top:Math.floor(j/cols)*height,left:j%cols*side})
    }
    const key=tag+m+id+act
    console.log(key,JSON.stringify(marks))
    await sharp({create:{width:side*cols,height:height*Math.ceil(ts.length/cols),channels:3,background:'#100f0f'}}).composite(tiles).jpeg({quality:95}).toFile('qa/tmp/'+key+'.jpg')
 }
 assert.deepEqual(faults,[])
}finally{await b.close()}
