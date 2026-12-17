import {fresh} from './capture.mjs'
import fs from 'node:fs/promises'
const {w=1280,h=720,q=1,n=36,tag='before',states=['base','fur','shadow','ao','ground','forest','multi','temple','puff','base2']}=JSON.parse(process.argv[2]||'{}')
const {p,b}=await fresh(w,h,'duel.html?q='+q)
try{
 await p.waitForFunction(()=>window.ready)
 const data=await p.evaluate(({n,states})=>{
   const s=game.stage,r=s.r,gl=r.getContext()
   const rgba=new Uint8Array(4)
   const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
   const results={}
   reset(0)
   while(d.elapsed<3.125)d.tick(1/60,{})
   const multi=s.lens.scene.samples,qual=s.lens.quality
   const change=setting=>{
     game.boss.root.traverse(o=>{if(o.geometry?.isInstancedBufferGeometry)o.visible=setting!=='fur'})
     s.lens.atmosphere=setting==='volume'?0:1
     s.lens.useHistory=setting!=='temporal'&&qual>0
     s.lens.tone.uniforms.wet.value=setting==='reflection'?0:1
     game.heroes[0].root.visible=setting!=='hero'
     game.fx.p.world.visible=setting!=='dust'
     game.temple.root.visible=setting!=='temple'
     game.weather.root.visible=setting!=='puff'
     game.temple.forest.visible=setting!=='forest'
     game.floor.floor.visible=setting!=='ground'
     r.shadowMap.enabled=setting!=='shadow'
     s.lens.quality=setting==='ao'?0:qual
     if(s.lens.scene.samples!==(setting==='multi'?0:multi)){
       s.lens.scene.samples=setting==='multi'?0:multi
       s.lens.scene.dispose()
     }
   }
   for(let q of states){
     change(q)
     for(let i=0;i<5;i++){d.elapsed+=1/60;d.draw()}flush()
     const runs=[]
     for(let i=0;i<3;i++){
       let t=performance.now()
       for(let j=0;j<n;j++){d.elapsed+=1/60;d.draw()}
       flush()
       runs.push(+((performance.now()-t)/n).toFixed(2))
     }
     results[q]={runs:runs.join(' '),med:runs.sort((a,b)=>a-b)[1],calls:r.info.render.calls,tris:r.info.render.triangles}
   }
   return results
 },{n,states})
 console.table(data);await fs.writeFile('.cache/profile-'+tag+'.json',JSON.stringify(data,null,2))
}finally{await b.close()}

