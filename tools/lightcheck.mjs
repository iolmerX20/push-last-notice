import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {fresh} from './capture.mjs'
import {layout,tapes} from './scenes.mjs'
const {w=960,h=540,fps=10,q=4,only=['return','collision'],inspect={return:[19],collision:[42]},through=false,scan=false,tag='hdr',overrides=[]}=process.argv[2]==='--scan'?{through:true,only:null,scan:true}:JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(w,h,'?inspect=1')
const summary={w,h,fps,q,scan,frames:0,texels:0,samples:[],errors:[],history:{},overrides}
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:90000})
 await p.evaluate(async ({tapes,fps,q,overrides})=>{
   window.movie=(await import('/tools/footage.js')).makePlayer(tapes,fps)
   const g=window.shift
   g.prefs.quality=q;g.resize()
   const lens=g.game.stage.lens,r=lens.r,gl=r.getContext()
   const sources={surface:lens.scene,low:lens.pyramid[2],graded:lens.graded}
   if(lens.quality>0){sources.ao=lens.ao;sources.veil=lens.veil}
   const buffer=new Float32Array(lens.scene.width*lens.scene.height*4)
   window.checkLight=(name,frame,full=false)=>{
      const types=full?Object.keys(sources):['low']
      const items=[]
      for(const key of types){
        const src=sources[key],w=src.width,h=src.height
        r.setRenderTarget(src)
        // The resolver MSAA FBO is surface[0], the render FBO is multisample.
        if(src.samples>0)gl.bindFramebuffer(gl.READ_FRAMEBUFFER,r.properties.get(src).__webglFramebuffer)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,buffer)
        const err=gl.getError()
        if(err)throw Error('gl '+err+' '+key)
        let count=0,x0=w,y0=h,x1=0,y1=0,detail=[],bright=0,negative=0
        for(let i=0;i<w*h*4;i+=4){
           const a=buffer[i],b=buffer[i+1],c=buffer[i+2],d=buffer[i+3]
           if(Number.isFinite(a+b+c+d)){
             bright=Math.max(a,b,c,bright)
             negative=Math.min(negative,a,b,c)
             continue
           }
           const x=(i/4)%w,y=h-1-Math.floor(i/4/w)
           x0=Math.min(x,x0);x1=Math.max(x,x1)
           y0=Math.min(y,y0);y1=Math.max(y,y1)
           if(!count)detail=[x,y,...[a,b,c,d].map(String)]
           count++
        }
        items.push({key,w,h,frame,count,bounds:count?[x0,y0,x1,y1]:[],bright,negative,detail})
        r.setRenderTarget(null)
      }
      return items
   }
   window.setOverrides=()=>{
      const f=g.game
      if(overrides.includes('noTrail'))for(const strip of f.fx.ribbons)strip.update=strip.clear
      if(overrides.includes('noSparks'))f.fx.p.world.visible=false
      if(overrides.includes('noGhost'))g.game.ghost?.root.removeFromParent()
      if(overrides.includes('noSnow'))g.game.stage.world.traverse(o=>{if(o.isPoints)o.visible=false})
   }
 },{tapes:tapes(),fps,q,overrides})
 for(const s of layout(fps).filter(s=>!only||only.includes(s.name))){
    await p.evaluate(async s=>{await movie.open(s);setOverrides()},s)
    const keys=inspect?.[s.name]||[]
    const n=through?s.n:keys.length?Math.max(...keys)+1:0
    const history=summary.history[s.name]={frames:0,bad:0}
    for(let i=0;i<n;i++){
      const full=keys.includes(i)
      const [status,low,other]=await p.evaluate(async ({i,full,through,scan})=>{
         const status=await movie.show(i)
         if(scan||full){
           const all=checkLight('',i,true)
           return [status,all.find(k=>k.key==='low'),all]
         }
         const low=through?checkLight('',i,false)[0]:null
         return [status,low,low?.count?checkLight('',i,true):null]
      },{i,full,through,scan})
      summary.frames++;history.frames++
      for(const src of other||[low])if(src)summary.texels+=src.w*src.h
      if(low?.count||other?.some(t=>t.count)){
         history.bad++
         summary.errors.push({scene:s.name,frame:i,status,other})
         if(history.bad<=2||full)console.log('problem',s.name,i,JSON.stringify(other))
      }
      if(full){
         summary.samples.push({scene:s.name,frame:i,status,other})
         if(!low?.count)console.log('inspect',s.name,i,JSON.stringify(other))
      }
    }
    console.log(s.name,history)
 }
 assert.deepEqual(faults,[])
 await fs.writeFile('qa/'+tag+'.json',JSON.stringify(summary,null,2)+'\n')
 assert.equal(summary.errors.length,0,'Frames with non-finite pixels')
}finally{await b.close()}
