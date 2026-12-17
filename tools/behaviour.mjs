// Extra offline interaction checks. Simulate denied storage and focus loss in
// an isolated browser context, leaving the machine's real preferences alone.
import {fresh} from './capture.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const engine=process.env.BROWSER||'chrome'
const {file,sha256}=JSON.parse(await readFile('qa/build.json'))
assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),sha256)
const url=pathToFileURL(file).href
const {b,p,faults}=await fresh(1920,800,url,{offline:true,reducedMotion:'reduce'})
const out={browser:b.version(),sha256}
const view=name=>p.waitForFunction(q=>document.body?.dataset.view===q,name,{timeout:70000})
const ready=async()=>{
  await view('intro')
  await p.keyboard.press('Enter')
  await view('choose')
}
const play=async()=>{
  await p.keyboard.press('Enter')
  await view('fight')
}
try{
 await ready()
 await p.locator('.back').click()
 await view('intro')
 out.backButton=true
 await ready()
 await p.keyboard.press('Digit2')
 // Send a blur within the first animation frame. The pause panel must
 // remain visible and input held across a blur must not execute on resume.
 const pause=await p.evaluate(()=>{
    document.querySelector('[data-action=play]').click()
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyK'}))
    window.dispatchEvent(new Event('blur'))
    return {view:document.body.dataset.view,opacity:document.querySelector('#curtain').style.opacity,
       motion:document.getElementById('motion').textContent}
 })
 assert.deepEqual(pause,{view:'pause',opacity:'0',motion:'Выкл'})
 // Reduced-motion CSS still has a 20 ms transition.
 await p.waitForFunction(()=>getComputedStyle(document.querySelector('#curtain')).opacity==='0',null,{timeout:850})
 out.instantPause=pause
 await p.setViewportSize({width:1112,height:834})
 await p.keyboard.press('p')
 await view('fight')
 await p.waitForTimeout(447)
 assert.equal(await p.locator('#stamina').getAttribute('aria-valuenow'),'100')
 await p.keyboard.down('Shift')
 await p.mouse.click(400,500)
 await p.keyboard.up('Shift')
 await p.waitForFunction(()=>Number(document.querySelector('#stamina').getAttribute('aria-valuenow'))===65,null,{timeout:2600})
 out.shiftClick=true
 await p.keyboard.press('Escape')
 await view('pause')
 await p.keyboard.press('r')
 await view('fight')
 assert.equal(await p.locator('#hero-hp').getAttribute('aria-valuemax'),'95')
 assert.equal(await p.locator('#stamina').getAttribute('aria-valuenow'),'100')
 out.pauseRetry=true
 await p.keyboard.press('Escape');await view('pause')
 // Save a preference, then confirm it takes effect on re-entry.
 await p.locator('[data-action=quality]').click()
 await p.locator('#pause [data-action=audio]').click()
 await p.locator('[data-action=shake]').click()
 await p.reload({waitUntil:'domcontentloaded'})
 await view('choose')
 assert.equal(await p.locator('#who').textContent(),'Ян')
 await play()
 await p.keyboard.press('Escape')
 await view('pause')
 const read=async id=>p.locator('#'+id).textContent()
 out.preferences=await Promise.all(['level','motion','audio'].map(read))
 assert.deepEqual(out.preferences,['Ультра','Вкл','Выкл'])
 await p.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}})
 })
 await p.reload({waitUntil:'domcontentloaded'})
 await ready()
 await p.keyboard.press('Digit3')
 await play()
 assert.equal(await p.locator('#hero-hp').getAttribute('aria-valuemax'),'110')
 out.noStorage=true
 assert.deepEqual(faults,[])
 console.log(out)
 const log='qa/behaviour.json',prev=await readFile(log,'utf8').then(JSON.parse).catch(()=>({}))
 await writeFile(log,JSON.stringify({...prev,[engine]:out},null,2)+'\n')
}catch(e){await p.screenshot({path:'qa/tmp/input-issue-'+engine+'.png'}).catch(()=>{});throw e}
finally{await b.close()}
