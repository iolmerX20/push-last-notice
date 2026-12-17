// Reproduce depth cache and reset tests against the actual game in development.
import {fresh} from './capture.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const {p,b,faults}=await fresh(1024,576,'?inspect=1')
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:90000})
 const report=await p.evaluate(async()=>{
    const app=window.shift
    cancelAnimationFrame(app.raf)
    app.prefs.quality=1
    app.resize();app.go('fight')
    const {game,d}=app,s=game.stage,r=s.r,print=s.print,gl=r.getContext()
    const snap=use=>{
      print.enabled=use
      d.draw()
      const z=r.info.render
      const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      return {calls:z.calls,tri:z.triangles,pixels}
    }
    const compare=(one,two)=>{
       let error=0,differ=0,max=0
       const p=one.pixels,w=two.pixels
       if(p.length!==w.length)throw Error('Size changed')
       for(let i=0;i<p.length;i++){
         const e=Math.abs(p[i]-w[i]);error+=e;max=Math.max(e,max);if(e>4)differ++
       }
       return {max,differ,mean:error/p.length,calls:[one.calls,two.calls],tri:[one.tri,two.tri]}
    }
    const depth=[]
    for(const [q,ss] of [[1,1.33],[1,1.82],[2,1.825],[0,2.1],[2,1.05],[1,1.2]]){
      s.resize(1024,576,q,true)
      for(let i=0;i<ss*60;i++)d.tick(1/60,{x:.61,y:.43})
      depth.push({q,...compare(snap(false),snap(true))})
    }
    const ext=gl.getExtension('WEBGL_lose_context')
    if(!ext)return {depth,restore:null}
    const before=snap(true),state=d.f.time
    const event=type=>new Promise(resolve=>r.domElement.addEventListener(type,resolve,{once:true}))
    const lost=event('webglcontextlost')
    ext.loseContext()
    await lost
    const paused=app.mode==='pause'
    const restored=event('webglcontextrestored')
    await new Promise(resolve=>setTimeout(resolve,300))
    ext.restoreContext()
    await restored
    const after=snap(true)
    const restore={...compare(before,after),paused,preserved:state===d.f.time,status:gl.getError()}
    return {depth,restore}
 })
 console.log(report)
 await fs.writeFile('qa/pipeline-'+(process.env.BROWSER||'chrome')+'.json',JSON.stringify(report,null,2)+'\n')
 assert.deepEqual(faults,[])
 assert(report.depth.every(d=>!d.differ&&d.tri[1]<d.tri[0]))
 if(report.restore)assert(report.restore.preserved&&report.restore.paused&&report.restore.mean<.3&&!report.restore.status)
}finally{await b.close()}
