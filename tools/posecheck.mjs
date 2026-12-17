import {fresh} from './capture.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const {tag='pose',id=null,n=51}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(512,288,'duel.html')
try{
 await p.waitForFunction(()=>window.ready,undefined,{timeout:90000})
 const data=await p.evaluate(async ({id,n})=>{
   const {CAST}=await import('/src/cast.js')
   const out={}
   const q=window.game.stage.cam.position.clone(),w=q.clone()
   function yMin(o){
      let min=99
      o.traverseVisible(k=>{
         if(!k.isMesh)return
         const a=k.geometry.attributes.position,f=k.matrixWorld.elements
         for(let j=0;j<a.count;j++){
            const y=a.getX(j)*f[1]+a.getY(j)*f[5]+a.getZ(j)*f[9]+f[13]
            if(y<min)min=y
         }
      })
      return +min.toFixed(3)
   }
   for(const h of game.heroes){
     if(id!==null&&h.id!==id)continue
     const idx=h.id,cast=CAST[idx]
     for(const state of ['idle','walk','run','side','light','heavy','roll','right','back','guard','down','dead']){
      const rows=[]
      const leg=h.legs[0]
      const tip=idx===2?1.38:.79
      const attack=['light','heavy'].includes(state)
      for(let j=0;j<=n;j++){
       const u=(j===n&&attack)?cast[state][1]/cast[state][0]:j/n
       const a={x:0,z:0,yaw:0,still:true,state,t:u*.67,u}
       const speed=cast.speed
       if(['walk','run','side','guard'].includes(state)){
          Object.assign(a,{state:'idle',guard:state==='guard',vel:state==='side'?{x:speed,z:0}:{x:0,z:state==='guard'?0:state==='walk'?speed*.49:speed},stride:2*Math.PI*u})
       }
       if(state==='right')Object.assign(a,{state:'roll',moveDir:{x:1,z:0}})
       if(state==='back')Object.assign(a,{state:'roll',moveDir:{x:0,z:-1}})
       h.pose(a)
       h.root.updateWorldMatrix(true,true)
       const end=q.set(0,tip,0).applyMatrix4(h.weapons[0].matrixWorld)
       const ankle=w.set(0,0,0).applyMatrix4(leg.tip.matrixWorld)
       rows.push({u:+u.toFixed(3),x:+end.x.toFixed(3),y:+end.y.toFixed(3),z:+end.z.toFixed(3),
         hand:yMin(h.arms[0].tip),other:yMin(h.arms[1].tip),head:yMin(h.helmet),body:yMin(h.chest.children[1]),
         foot:yMin(leg.tip),fo2:yMin(h.legs[1].tip),step:+ankle.z.toFixed(3),stride:+ankle.x.toFixed(3),hips:+h.rollRig.position.y.toFixed(3)})
      }
      out[idx+'-'+state]=rows
     }
   }
   return out
 },{id,n})
 const table={}
 for(const [key,rows] of Object.entries(data)){
    const attack=/heavy|light/.test(key)
    const k=table[key]={}
    for(const n of ['hand','other','head','body','foot','fo2'])k[n]=Math.min(...rows.map(r=>r[n]))
    k.fly=Math.max(...rows.map(r=>Math.min(r.foot,r.fo2)))
    if(attack){
       const end=rows.at(-1)
       k.tip=[end.x,end.y,end.z].join(' ')
       k.topz=Math.max(...rows.map(r=>r.z))
    }
 }
 console.table(table)
 assert.deepEqual(faults,[])
 await fs.mkdir('.cache',{recursive:true})
 await fs.writeFile('.cache/'+tag+'.json',JSON.stringify(data,null,2))
 if(id===null){
   const samples=Object.values(data).reduce((s,rows)=>s+rows.length,0)
   const floor=Math.min(...Object.values(table).flatMap(row=>['foot','fo2','hand','other','head','body'].map(k=>row[k])))
   await fs.writeFile('qa/pose.json',JSON.stringify({floor,samples,states:table},null,2)+'\n')
   console.log('Lowest rigid vertex (m)',floor,samples,'poses')
 }
}finally{await b.close()}
