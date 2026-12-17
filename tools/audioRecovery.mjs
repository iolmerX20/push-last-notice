// Exercise a stopped clock in an otherwise working Chrome audio process.
// Suspend the real audio context. No sound device or system volume changes.
import {fresh} from './capture.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dev=process.argv.includes('--dev')
const {sha256,file}=JSON.parse(await readFile('qa/build.json'))
if(!dev)assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),sha256)
const {b,p,faults}=await fresh(1280,720,dev?'?inspect=1':pathToFileURL(file).href,{offline:!dev},true)
const report={sha256:dev?null:sha256,browser:b.version(),sink:'Chrome virtual output'}
const pause=async()=>{
 await p.keyboard.press('Escape')
 await p.waitForFunction(()=>document.body.dataset.view==='pause')
}
const retry=p.locator('#retry-audio')
try{
 await p.waitForFunction(()=>document.body.dataset.view==='intro',null,{timeout:76000})
 await p.evaluate(()=>{
   const Native=window.AudioContext
   window.mixers=[]
   window.AudioContext=function(settings){
      const ctx=new Native(settings)
      window.mixers.push(ctx)
      return ctx
   }
 })
 await p.keyboard.press('Enter')
 await p.waitForFunction(()=>document.body.dataset.view==='choose')
 await p.keyboard.press('Enter')
 await p.waitForFunction(()=>document.body.dataset.view==='fight'&&mixers[0].currentTime>.711)
 await pause()
 assert(!await retry.isVisible())
 await p.evaluate(()=>mixers[0].suspend())
 await retry.waitFor({state:'visible',timeout:5700})
 await p.waitForTimeout(244)
 await p.screenshot({path:'qa/tmp/stalled-menu.png'})
 report.warning=true
 await p.evaluate(()=>mixers[0].resume())
 await retry.waitFor({state:'hidden',timeout:3500})
 report.automaticResume=true
 await p.evaluate(()=>mixers[0].suspend())
 await retry.waitFor({state:'visible',timeout:5700})
 const elapsed=await p.locator('#boss-hp').getAttribute('aria-valuenow')
 await retry.click()
 await p.waitForFunction(()=>mixers.length===2&&mixers[0].state==='closed'&&mixers[1].currentTime>.47)
 assert(!await retry.isVisible())
 assert.equal(await p.locator('#boss-hp').getAttribute('aria-valuenow'),elapsed)
 assert.equal(await p.locator('body').getAttribute('data-view'),'pause')
 report.retry=true
 await p.evaluate(()=>mixers[1].suspend())
 await retry.waitFor({state:'visible',timeout:5700})
 await p.keyboard.press('m')
 await retry.waitFor({state:'hidden',timeout:2000})
 assert.equal(await p.locator('#audio').textContent(),'Выкл')
 await p.keyboard.press('m')
 await p.waitForFunction(()=>document.getElementById('audio').textContent==='Вкл'&&mixers.at(-1).currentTime>.4)
 await p.keyboard.press('Escape')
 await p.waitForFunction(()=>document.body.dataset.view==='fight')
 report.muteAndResume=true
 report.last=await p.evaluate(()=>mixers.map(m=>[m.state,m.currentTime]))
 assert.deepEqual(faults,[])
 if(!dev)await writeFile('qa/recovery.json',JSON.stringify(report,null,2)+'\n')
 console.log(report)
}finally{await b.close()}
