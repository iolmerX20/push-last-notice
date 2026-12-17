import {fresh} from './capture.mjs'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {file}=JSON.parse(await readFile('qa/build.json'))
const {p,b,faults}=await fresh(1280,720,pathToFileURL(file).href,{offline:true},true)
try{
 await p.waitForFunction(()=>document.body.dataset.view==='intro',null,{timeout:60000})
 await p.keyboard.press('Enter')
 await p.waitForFunction(()=>document.body.dataset.view==='choose')
 await p.keyboard.press('3')
 await p.keyboard.press('Enter')
 await p.waitForFunction(()=>document.body.dataset.view==='fight')
 await p.keyboard.press('p')
 await p.waitForFunction(()=>document.body.dataset.view==='pause')
 const status=()=>p.evaluate(()=>[document.fullscreenEnabled,!!document.fullscreenElement,document.getElementById('size').textContent,document.body.dataset.view])
 console.log('before',await status())
 await p.keyboard.press('f');await p.waitForTimeout(500)
 const mid=await status();console.log('on',mid)
 if(mid[1]){await p.keyboard.press('f');await p.waitForTimeout(400)}
 console.log('after',await status());assert(!(await status())[1])
 for(const [width,height] of [[1512,945],[1920,1080],[900,720],[1280,720]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(340)
   assert.equal(await p.locator('body').getAttribute('data-view'),'pause')
   assert(await p.locator('#pause [data-action="resume"]').isVisible())
 }
 await p.keyboard.press('p')
 await p.waitForFunction(()=>document.body.dataset.view==='fight')
 await p.keyboard.press('k')
 await p.waitForFunction(()=>Number(document.getElementById('stamina').getAttribute('aria-valuenow'))===65)
 assert.equal(await p.locator('#hero-hp').getAttribute('aria-valuenow'),'110')
 assert.deepEqual(faults,[])
 console.log('PASS')
}finally{await b.close()}
