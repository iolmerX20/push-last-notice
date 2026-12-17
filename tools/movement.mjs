import {fresh} from './capture.mjs'
import sharp from 'sharp'
import fs from 'node:fs/promises'
const {modes=[['run',0],['roll',1],['light',1],['heavy',0],['recall',2],['down',1]],view=1.91,n=6,tag='an',size=302}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(458,458,'study.html')
try{
 await p.waitForFunction(()=>window.ready)
 for(const [state,id] of modes){
    const tiles=[]
    for(let i=0;i<n;i++){
      const buf=await p.evaluate(({i,view,state,id,n})=>{
         const u=(i+.41)/n
         const q={id,t:u*.67,x:0,z:0,yaw:0,still:true,state,u,combo:0,seals:2}
         if(state==='run')Object.assign(q,{state:'idle',vel:{x:0,z:5.1},stride:u*Math.PI*2})
         if(state==='guard')Object.assign(q,{state:'idle',guard:true,charge:u>.33,present:0})
         if(state==='step')Object.assign(q,{state:'idle',vel:{x:5,z:0},stride:u*Math.PI*2})
         if(state==='dead')q.u=Math.min(1,u*2)
         window.show({people:[q],boss:false,arena:true,pos:[Math.sin(view)*4.48,1.14,Math.cos(view)*4.48],at:[0,1.105,0],fov:36.55,t:q.t})
         return document.querySelector('canvas').toDataURL('image/jpeg',.952).split(',')[1]
      },{i,view,state,id,n})
      tiles.push({input:await sharp(Buffer.from(buf,'base64')).resize(size).png().toBuffer(),top:Math.floor(i/3)*size,left:(i%3)*size})
    }
    await sharp({create:{width:size*3,height:size*Math.ceil(n/3),channels:3,background:'#100f0f'}}).composite(tiles).jpeg({quality:94}).toFile('qa/tmp/'+tag+id+state+'.jpg')
    console.log(id,state)
 }
 if(faults.length)process.exitCode=1
}finally{await b.close()}

