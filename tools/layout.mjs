// Measure rendered DOM hit targets, real fonts, and the shared alert slot.
// No production state or screenshot is needed to switch panels in this test.
import {fresh} from './capture.mjs'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
const engine=process.env.BROWSER||'chrome'
const cases=[[1280,720],[1512,945],[1024,768],[1152,720],[900,720],[1920,810],[2560,1440],[2200,880],[820,880],[3440,1440],[1280,480]]
const {p,b,faults}=await fresh(1280,720,'?inspect=1')
const out={version:b.version(),checks:[]}
try{
 await p.waitForFunction(()=>window.ready,undefined,{timeout:76000})
 await p.evaluate(async()=>{
    const g=window.shift
    cancelAnimationFrame(g.raf)
    window.Fight=(await import('/src/fight.js')).Fight
    await document.fonts.ready
 })
 for(const [width,height] of cases){
    await p.setViewportSize({width,height})
    const res=await p.evaluate(async()=>{
       const {ui}=window.shift
       const el=q=>document.querySelector(q)
       const faults=[],size=el('#screen').getBoundingClientRect()
       let views=0,hits=0,tag=''
       const rect=q=>(typeof q==='string'?el(q):q).getBoundingClientRect()
       const measure=async (name,blocks)=>{
          views++;tag=name;await document.fonts.ready
          for(const a of document.getAnimations()){
            if(a.effect.getTiming().iterations!==Infinity)a.finish()
          }
          const boxes=[]
          for(const q of blocks){
              const box=rect(q)
              if(box.width<=1||box.height<=1){faults.push([tag,'missing',q]);continue}
              for(const [id,k] of boxes){
                const w=Math.min(k.right,box.right)-Math.max(k.left,box.left)
                const h=Math.min(k.bottom,box.bottom)-Math.max(k.top,box.top)
                if(w>2&&h>2)faults.push([tag,'overlap',id,q,w,h])
              }
              boxes.push([q,box])
          }
          for(const q of document.querySelectorAll('#screen button')){
             const box=rect(q)
             if(!box.width||q.disabled)continue
             const {x,y,width,height}=box
             boxes.push([q.textContent.trim()||q.getAttribute('aria-label'),box])
             const hit=document.elementFromPoint(x+width*.5,y+height*.5)
             if(hit?.closest('button')!==q)faults.push([tag,'hit',q.dataset.action||q.dataset.hero||q.textContent])
             hits++
          }
          for(const [id,box] of boxes)if(box.left<size.left-1||box.top<size.top-1||box.right>size.right+1||box.bottom>size.bottom+1)faults.push([tag,'outside',id])
       }
       ui.show('intro')
       await measure('intro',['#title','.caption','#begin','#sound'])
       for(let id=0;id<3;id++){
          ui.show('choose');ui.select(id,[1,1,1])
          await measure('cast'+id,['.choose-title','#details','.example','.ability','[data-action=play]','.lineup'])
          const f=new window.Fight(id)
          ui.begin(f.h);ui.hud(f);ui.show('fight')
          if(el('#keys').hidden||el('#action-note').textContent)faults.push([id,'stale alert at start'])
          await measure('fight'+id,['#enemy','.vital','#keys','.ability-state'])
          ui.event({type:['parry','bind','seal'][id],count:3},f)
          ui.hud(f)
          if(rect('#keys').width>0||!el('#action-note').classList.contains('lit'))faults.push([id,'alert and controls share a slot'])
          await measure('action'+id,['#enemy','.vital','#action-note','.ability-state'])
          f.phase=id===1?2:1
          ui.updateOptions({quality:0,mute:false,shake:true})
          ui.pause(f)
          el('#retry-audio').hidden=id!==1
          await measure('pause'+id,['.actions','.options','.commands'])
       }
       ui.show('lost');await measure('lost',['.fallen h2','#lost .brush','#lost .ghost'])
       ui.show('won');await measure('rating',['.review h2','#stars'])
       const f={time:301,endT:5}
       ui.vote(1,f)
       for(let i=0;i<7;i++){f.endT+=.35;ui.rating(f,19,null)}
       await measure('receipt',['.review h2','#stars','#receipt'])
       return {screen:[size.width,size.height],views,hits,faults}
    })
    console.log(width,height,res.views,res.hits,JSON.stringify(res.faults))
    out.checks.push({width,height,...res})
 }
 assert.deepEqual(faults,[])
 assert.deepEqual(out.checks.flatMap(k=>k.faults),[])
 const file='qa/sizes.json',previous=await readFile(file,'utf8').then(JSON.parse).catch(()=>({}))
 await writeFile(file,JSON.stringify({...previous,[engine]:out},null,2)+'\n')
}finally{await b.close()}
