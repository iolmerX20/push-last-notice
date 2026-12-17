// Simulate actual input sequences at 60 Hz. HUD plates are from the DOM.
// The art stills are framebuffer captures at the same poses with no overlays.
import fs from 'node:fs/promises'
import path from 'node:path'
import {fresh} from './capture.mjs'
import {layout,tapes} from './scenes.mjs'
import assert from 'node:assert/strict'
const {w=1600,h=900,q=4,tail=8,folder='qa/tmp/main',shots={roof:[124,316],lineup:[101,236,362],incoming:[56,186,213],counter:[227,244],paper:[155,221],fan:[68],return:[53,76,151],bell:[190,285,641],collision:[173,224,269]},hud=true,clean=true,cam={}}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(w,h,'?inspect=1')
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:58000})
 await fs.mkdir(folder,{recursive:true})
 await p.evaluate(async ({tapes,q})=>{
   window.player=(await import('/tools/footage.js')).makePlayer(tapes,60)
   const g=window.shift
   g.prefs.quality=q;g.resize()
   const s=g.game.stage
   window.pass=s.draw.bind(s)
 },{tapes:tapes(),q})
 for(const s of layout(60)){
    let keys=shots[s.name]
    if(!keys?.length)continue
    await p.evaluate(async s=>await player.open(s),s)
    const n=Math.max(...keys)
    assert(n<s.n,s.name+' has only '+s.n+' frames')
    let i=0
    for(const k of keys){
       const {image,status}=await p.evaluate(async ({i,k,tail,clean,cam})=>{
          const g=window.shift,s=g.game.stage
          let status
          while(i<=k){
             s.draw=i>k-tail?pass:()=>{}
             status=await player.show(i++)
          }
          s.draw=pass
          if(cam?.eye){
            s.cam.position.set(...cam.eye)
            s.cam.lookAt(...cam.aim)
            if(cam.fov)s.cam.fov=cam.fov
            s.cam.updateProjectionMatrix();s.lens.invalidate()
            g.d.draw()
          }
          return {image:clean?s.r.domElement.toDataURL('image/jpeg',.98).split(',')[1]:null,status}
       },{i,k,tail,clean,cam:cam[s.name]})
       const file=path.join(folder,s.name+'-'+k)
       if(clean)await fs.writeFile(file+'.jpg',Buffer.from(image,'base64'))
       if(hud)await p.screenshot({path:file+'-ui.jpg',type:'jpeg',quality:98,timeout:14000})
       console.log(file,JSON.stringify(status))
       i=k+1
    }
 }
 assert.deepEqual(faults,[])
}finally{await b.close()}
