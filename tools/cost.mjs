// Matched camera/clock passes. Draw repeatedly under RAF, avoiding readPixels stalls.
import {fresh} from './capture.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const {profile='cost',w=1280,h=720,dpr=1,duration=2.7,q=1,states=['base','fur','shadow','ao','ground','multi','temple','puff','base2','low','sim']}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(w,h,'?inspect=1',{deviceScaleFactor:dpr})
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:58000})
 const info=await p.evaluate(q=>{
   const g=window.shift
   cancelAnimationFrame(g.raf)
   g.prefs.quality=q;g.resize()
   const gl=g.game.stage.r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
   g.id=0;g.go('fight')
   const d=g.d
   while(d.elapsed<3.116)d.tick(1/60,{})
   window.draw=g.game.stage.draw.bind(g.game.stage)
   return {engine:navigator.userAgent,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
     initial:[gl.drawingBufferWidth,gl.drawingBufferHeight],target:q,viewport:[innerWidth,innerHeight],ratio:devicePixelRatio,
     query:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')}
 },q)
 console.log(info)
 const data={}
 for(const state of states){
    const summary=await p.evaluate(async({state,duration,q})=>{
       const next=()=>new Promise(requestAnimationFrame)
       const g=window.shift,s=g.game.stage,d=g.d,game=g.game
       g.prefs.quality=state==='low'?0:q;g.resize()
       const r=s.r,gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
       const queries=[],times=[]
       const useQuery=ext&&gl.getQuery(ext.TIME_ELAPSED_EXT,ext.QUERY_COUNTER_BITS_EXT)>0
       game.boss.root.traverse(o=>{if(o.geometry?.isInstancedBufferGeometry)o.visible=state!=='fur'})
       game.temple.root.visible=state!=='temple';game.weather.root.visible=state!=='puff'
       game.temple.forest.visible=state!=='forest';game.floor.floor.visible=state!=='ground'
       s.print.enabled=state!=='live'
       s.r.shadowMap.enabled=state!=='shadow'
       if(state==='ao')s.lens.quality=0
       if(state==='multi'){s.lens.scene.dispose();s.lens.scene.samples=0}
       s.draw=state==='sim'?()=>{}:window.draw
       const samples=[]
       let last=await next(),start=last
       const offset=d.elapsed
       while(last-start<duration*1000){
          const ts=await next(),dt=ts-last
          last=ts
          if(dt<=0)continue
          d.elapsed=offset+(last-start)*.001
          const t0=performance.now()
          if(useQuery){
            while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
              const q=queries.shift(),t=gl.getQueryParameter(q,gl.QUERY_RESULT)
              if(!gl.getParameter(ext.GPU_DISJOINT_EXT)&&ts-start>500)times.push(t/1e6)
              gl.deleteQuery(q)
            }
            const query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query);queries.push(query)
          }
          d.draw()
          if(useQuery)gl.endQuery(ext.TIME_ELAPSED_EXT)
          const cpu=performance.now()-t0
          if(ts-start<500)continue
          const a=s.r.info.render
          samples.push({cpu,d:dt,calls:a.calls,tri:a.triangles})
       }
       for(const q of queries)gl.deleteQuery(q)
       const stats=data=>{
         const entries=data.slice().sort((a,b)=>a-b),n=entries.length
         const q=p=>+(entries[Math.min(n-1,Math.floor(p*n))]||0).toFixed(2)
         return {avg:+(entries.reduce((a,b)=>a+b,0)/n).toFixed(3),p50:q(.5),p90:q(.9),p99:q(.99)}
       }
       const frame=stats(samples.map(s=>s.d))
       return {fps:+(1000/frame.avg).toFixed(2),frames:samples.length,ms90:frame.p90,cpu:stats(samples.map(x=>x.cpu)).avg,
          gpu:times.length?stats(times).p50:'',calls:stats(samples.map(x=>x.calls)).p50,tri:stats(samples.map(x=>x.tri)).p50,quality:g.quality,final:s.r.domElement.width}
    },{state,duration,q})
    data[state]=summary
 }
 console.table(data)
 assert.deepEqual(faults,[])
 await fs.writeFile('.cache/'+profile+'.json',JSON.stringify({info,data},null,2)+'\n')
}finally{await b.close()}
