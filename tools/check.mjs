import {fresh} from './capture.mjs'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import os from 'node:os'
const engine=process.env.BROWSER||'chrome'
const quick=process.argv.includes('--quick')
const {file,bytes,sha256,media}=JSON.parse(await fs.readFile('qa/build.json'))
const sum=d=>createHash('sha256').update(d).digest('hex')
const output=await fs.readFile(file)
assert.equal(sum(output),sha256);assert.equal(output.length,bytes)
for(const [name,info] of Object.entries(media))assert.equal(sum(await fs.readFile('media/'+name)),info.sha256)
const {p,b,faults,glReady}=await fresh(1280,720,pathToFileURL(path.resolve(file)).href,{offline:true},true)
const measurements={engine,version:b.version(),hardware:os.cpus()[0].model,os:os.platform()+' '+os.release(),memoryGiB:Math.round(os.totalmem()/2**30),mode:quick?'quick':'play',sha256,checks:[]}
const msg=(tag,output=true)=>{console.log(tag,output);measurements.checks.push({tag,result:output})}
const shot=name=>p.screenshot({path:'qa/tmp/offline-'+engine+'-'+name+'.png'})
const scene=async(name,timeout=24000)=>{
 await p.waitForFunction(m=>document.body.dataset.view===m,name,{timeout})
 if(name!=='ending')assert.ok(await p.locator('#'+name).isVisible())
}
const hold=async(key,ms)=>{await p.keyboard.down(key);await p.waitForTimeout(ms);await p.keyboard.up(key)}
const video=async expected=>{
 const v=await p.waitForFunction(id=>{
   const player=document.querySelector('video')
   if(player.error)throw Error('preview '+id+': '+player.error.message)
   if(player.paused||player.readyState<2||player.currentTime<.16)return null
   return [player.videoWidth,player.videoHeight,player.duration]
 },expected,{timeout:12300})
 const [w,h,d]=await v.jsonValue()
 assert.equal(w,640);assert.equal(h,360);assert.ok(d>=4.37)
 msg(expected+' loop',[w,h,d])
}
try{
 await scene('intro',90000)
 const loaded=Date.now()-glReady
 const info=await p.evaluate(async()=>{
    await document.fonts.ready
    const c=document.querySelector('canvas'),gl=c.getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),canvas:[c.width,c.height],
      dpr:devicePixelRatio,title:document.getElementById('title').naturalWidth,
      fonts:[...document.fonts].filter(f=>f.status==='loaded').length,
      standalone:typeof window.shift==='undefined'&&typeof window.ready==='undefined',
      files:Object.keys(window.PUSH_FILES).length}
 })
 assert.equal(info.title,1250);assert(info.standalone);assert.ok(info.fonts>=3)
 measurements.gl=info;measurements.initMs=loaded
 msg('offline load',{loaded,...info})
 await p.waitForTimeout(678);await shot('intro')
 await p.locator('#sound').click()
 assert.equal(await p.locator('#sound').getAttribute('aria-label'),'Включить звук')
 await p.keyboard.press('m')
 assert.equal(await p.locator('#sound').getAttribute('aria-label'),'Выключить звук')
 await p.locator('#begin').click()
 await scene('choose')
 await video('Вера')
 await p.keyboard.press('ArrowRight')
 assert.equal(await p.locator('#who').textContent(),'Ян')
 await video('Ян')
 await p.locator('button[data-hero="2"]').click()
 assert.equal(await p.locator('#who').textContent(),'Майя')
 await video('Майя')
 await p.keyboard.press('Digit1')
 await video('Вера')
 await p.waitForTimeout(440);await shot('choose')
 await p.locator('[data-action="play"]').click()
 await scene('fight')
 await p.evaluate(()=>{
   window.activeFrames=[]
   let last=null
   requestAnimationFrame(function stamp(st){
      if(document.body.dataset.view!=='fight')return
      if(last)window.activeFrames.push(st-last)
      last=st;requestAnimationFrame(stamp)
   })
 })
 await p.waitForTimeout(350);await shot('fight')
 assert.equal(Number(await p.locator('#hero-hp').getAttribute('aria-valuenow')),150)
 await p.keyboard.down('e')
 await p.waitForFunction(()=>Number(document.getElementById('stamina').getAttribute('aria-valuenow'))<97)
 await p.keyboard.up('e')
 assert.equal(Number(await p.locator('#hero-hp').getAttribute('aria-valuenow')),150)
 msg('incoming dash blocked via E')
 await p.mouse.click(737,415,{button:'right'})
 await p.waitForFunction(()=>Number(document.getElementById('boss-hp').getAttribute('aria-valuenow'))<4400)
 await p.mouse.click(548,375,{button:'left'})
 await hold('a',245);await p.keyboard.press('Space')
 await p.waitForTimeout(578)
 await p.keyboard.press('Escape')
 await scene('pause')
 const speed=await p.evaluate(()=>{
   const arr=window.activeFrames.slice(6)
   const avg=arr.reduce((s,n)=>s+n,0)/arr.length
   arr.sort((a,b)=>a-b)
   return {frames:arr.length,meanFPS:1000/avg,medianMs:arr[Math.floor(arr.length*.5)],p95ms:arr[Math.floor(arr.length*.95)]}
 })
 msg('keyboard and mouse at 1280 × 720',speed)
 await shot('pause')
 for(const name of ['Ультра','Высокая','Баланс','Производительность','Авто']){
   await p.locator('[data-action="quality"]').click()
   assert.equal(await p.locator('#level').textContent(),name)
 }
 msg('all five quality settings')
 assert.equal(await p.locator('#level').textContent(),'Авто')
 await p.locator('[data-action="shake"]').click()
 await p.locator('[data-action="resume"]').click()
 await scene('fight')
 if(!quick){
    await scene('lost',110000);await p.waitForTimeout(800);await shot('lost')
    const start=Date.now()
    await p.locator('#lost [data-action="again"]').click()
    await scene('fight')
    await p.keyboard.press('j')
    await p.waitForFunction(()=>Number(document.getElementById('stamina').getAttribute('aria-valuenow'))===85)
    const latency=Date.now()-start
    msg('loss to first attack, ms',latency);assert(latency<2000)
 }
 await p.keyboard.press('Escape');await scene('pause')
 for(const [id,max] of [[1,95],[2,110]]){
    await p.locator('#pause [data-action="choose"]').click()
    await scene('choose')
    await p.locator('button[data-hero="'+id+'"]').click()
    await p.keyboard.press('Enter')
    await scene('fight')
    assert.equal(Number(await p.locator('#hero-hp').getAttribute('aria-valuemax')),max)
    if(id===1){
       await p.keyboard.press('e')
       await p.waitForFunction(()=>document.getElementById('cooldown-text').textContent.includes(' с'))
    }else{
       await hold('w',1365)
       await p.keyboard.press('j')
       await p.waitForFunction(()=>!!document.querySelector('#beads .full'))
       await p.keyboard.press('e')
       await p.waitForFunction(()=>!document.querySelector('#beads .full'))
    }
    await p.keyboard.press('Escape')
    await scene('pause')
    msg('skill and pause '+id)
 }
 await p.locator('#pause [data-action="choose"]').click()
 await scene('choose')
 let network=await p.evaluate(()=>performance.getEntriesByType('resource').filter(a=>/^(https?:|wss?:)/.test(a.name)).map(a=>a.name.slice(0,200)))
 assert.deepEqual(network,[])
 msg('external requests',network.length)
 await p.reload({waitUntil:'domcontentloaded',timeout:90000})
 await scene('choose',90000)
 assert.equal(await p.locator('#who').textContent(),'Майя')
 await p.locator('[data-action="back"]').click();await scene('intro')
 msg('re-entry and return to title')
 assert.deepEqual(faults,[])
 await fs.writeFile('qa/'+engine+'-'+(quick?'quick':'offline')+'.json',JSON.stringify(measurements,null,2)+'\n')
 console.log('PASS')
}catch(e){
 console.error('stage',await p.evaluate(()=>({view:document.body?.dataset.view,error:document.getElementById('load-error')?.textContent})).catch(()=>null))
 await shot('issue').catch(()=>{})
 throw e
}finally{await b.close()}

