// Compare the preconvolved texture with the live Three PMREM in the same
// scene. A dark probe provides a negative control for the render test.
import {fresh} from './capture.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const engine=process.env.BROWSER||'chrome'
const {p,b,faults}=await fresh(1152,648,'?inspect=1')
try{
 await p.waitForFunction(()=>window.ready,null,{timeout:60000})
 const images=await p.evaluate(async()=>{
    const app=window.shift
    cancelAnimationFrame(app.raf)
    const s=app.game.stage,r=s.r,sky=s.world.environment
    const gl=r.getContext()
    const {convolve}=await import('/tools/probe.js')
    const original=await convolve(r)
    const black=sky.clone()
    // A clone shares its Source. Install a distinct texture image.
    black.source=new sky.source.constructor({...sky.image,data:new Uint16Array(sky.image.data.length)})
    black.needsUpdate=true
    const snap=env=>{
       s.world.environment=env
       s.lens.invalidate()
       app.d.draw()
       const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
       const data=new Uint8Array(w*h*4)
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
       if(gl.getError()!==0)throw Error('GL error reading image')
       return data
    }
    function diff(a,b){
      let sum=0,differ=0,max=0
      for(let j=0;j<a.length;j++){
        const d=Math.abs(a[j]-b[j]);if(d)differ++
        max=Math.max(max,d);sum+=d
      }
      return {mean:+(sum/a.length).toFixed(7),max,differ}
    }
    const result=[]
    for(const id of [0,1,2]){
       app.id=id;app.go('fight')
       let i=0
       for(const [frame,q] of [[62,1],[190,2],[253,0]]){
           s.resize(1152,648,q,true)
           while(i<frame){app.d.tick(1/60,{x:0,y:0,guard:id===0});i++}
           const ref=snap(original.texture),map=snap(sky),control=snap(black)
           s.world.environment=sky
           result.push({id,frame,q,prefilter:diff(ref,map),black:diff(ref,control)})
       }
    }
    original.dispose();black.dispose()
    return result
 })
 assert.deepEqual(faults,[])
 const file='qa/probe.json',prior=await readFile(file,'utf8').then(JSON.parse).catch(()=>({}))
 const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex')
 const record={engine,version:b.version(),source:await hash('art/dusk.hdr'),output:await hash('media/sky/dusk.zz'),width:1152,height:648,images}
 await writeFile(file,JSON.stringify({...prior,[engine]:record},null,2)+'\n')
 console.log(engine,images.map(k=>[k.prefilter.mean,k.prefilter.max,k.black.mean]))
 assert(images.every(k=>k.prefilter.mean<.5&&k.black.mean>.5))
}finally{await b.close()}
