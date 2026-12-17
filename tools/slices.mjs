// Compare the cost of a repeatable, continuously moving opening sequence.
// These timings diagnose individual passes. Use bench.mjs for gameplay FPS.
import {fresh} from './capture.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const {profile='slices',w=1920,h=1080,q=2,states=['base','fur','hero','multisample','ground','lens','reflection','bloom','temple','weather','base2'],n=133}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(w,h,'?inspect=1')
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:58000})
 await p.evaluate(async q=>{
   const g=window.shift
   cancelAnimationFrame(g.raf);g.prefs.quality=q;g.resize()
   const s=g.game.stage
   window.render=s.r.render.bind(s.r)
   window.lens=s.lens.draw.bind(s.lens)
   g.id=2;g.go('fight')
 },q)
 const tests=[]
 for(const mode of states){
   const rec=await p.evaluate(async ({mode,q,n})=>{
     const g=window.shift,game=g.game,s=game.stage,cam=s.cam,r=s.r,l=s.lens
     const next=()=>new Promise(requestAnimationFrame)
     g.prefs.quality=q;g.resize();g.go('fight')
     l.tone.uniforms.wet.value=mode==='reflection'?0:1
     l.atmosphere=mode==='volume'?0:1
     l.useHistory=mode!=='temporal'&&q>0
     if(mode==='multisample'){l.scene.samples=0;l.scene.dispose()}
     game.temple.root.visible=mode!=='temple'
     game.weather.root.visible=mode!=='weather'
     game.floor.floor.visible=mode!=='ground'
     game.hero=game.heroes[g.id]
     game.boss.root.traverse(o=>{if(o.geometry?.isInstancedBufferGeometry)o.visible=mode!=='fur'})
     r.render=(obj,cam)=>{
       if((mode==='lens'||mode==='bloom')&&obj===l.tri&&l.tri.material===l.down)return
       if(mode==='lens'&&obj===l.tri)return
       if(mode==='lens'&&obj===l.air.world)return
       return window.render(obj,cam)
     }
     let last=0,samples=[],sum=0
     for(let j=0;j<=n+15;j++){
        const t=await next(),step=(j+27)/n
        const elapsed=2.14+step*1.14
        while(g.d.elapsed<elapsed)g.d.tick(1/120,{})
        if(mode==='hero')game.hero.root.visible=false
        if(mode==='short'){
          game.boss.root.traverse(o=>{if(o.geometry?.isInstancedBufferGeometry)o.onBeforeRender=function(){this.geometry.instanceCount=Math.floor(this.geometry.userData.maxCount*.685)}})
        }
        g.d.draw()
        if(j>15){samples.push(t-last);sum+=t-last}
        last=t
     }
     samples.sort((a,b)=>a-b)
     r.render=window.render
     return {mode,fps:+(n*1000/sum).toFixed(2),mean:+(sum/n).toFixed(2),median:+samples[n>>1].toFixed(1),p90:+samples[Math.floor(n*.9)].toFixed(1),calls:r.info.render.calls,tris:r.info.render.triangles}
   },{mode,q,n})
   tests.push(rec);console.log(JSON.stringify(rec))
 }
 await fs.writeFile('.cache/'+profile+'.json',JSON.stringify(tests,null,2))
 assert.deepEqual(faults,[])
}finally{await b.close()}
