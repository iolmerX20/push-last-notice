import fs from 'node:fs/promises'
import {fresh} from './capture.mjs'
const {w=1280,h=720,q=2,id=2,ts=[.74,3.083,3.18],angles=[.47,.66,.82],tag='op'}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(w,h,'duel.html?q='+q)
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:25000})
 for(const a of angles){
   await p.evaluate(({a,id})=>{
     window.reset(id)
     const f=d.f
     for(const o of [f.h,f.b]){
       let {x,z,yaw}=o
       o.x=Math.cos(a)*x+Math.sin(a)*z
       o.z=-Math.sin(a)*x+Math.cos(a)*z
       o.yaw=yaw+a
     }
     d.chase.reset();d.chase.update(f,0,0)
   },{a,id})
   for(const time of ts){
    const res=await p.evaluate(time=>{
      while(d.elapsed<time-.00001)d.tick(1/60,{},true)
      d.draw()
      const {cam,r}=game.stage
      const xy=(o,y)=>cam.position.clone().set(o.x,y,o.z).project(cam).toArray().slice(0,2).map((u,i)=>+(i?(.5-.5*u):(.5+.5*u)).toFixed(2))
      const f=d.f
      let info=[xy(f.h,0),xy(f.b,4.85+f.b.y),xy({x:0,z:-22.3},6.12),+cam.fov.toFixed(1),+cam.position.y.toFixed(2)]
      return {image:r.domElement.toDataURL('image/jpeg',.962).split(',')[1],info}
    },time)
    console.log(a,time,JSON.stringify(res.info))
    await fs.writeFile('qa/tmp/'+tag+id+'-'+a+'-'+time+'.jpg',Buffer.from(res.image,'base64'))
   }
 }
 if(faults.length)process.exitCode=1
}finally{await b.close()}
