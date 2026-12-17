import {chromium,webkit} from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'
const engine=process.env.BROWSER||'chrome'
export async function fresh(w=1280,h=720,uri='study.html',opts={},audioSink=false){
 await fs.mkdir('qa/tmp',{recursive:true})
 const b=engine==='webkit'?await webkit.launch({headless:true}):await chromium.launch({channel:engine,headless:true,args:[...(audioSink?['--disable-audio-output']:[]),'--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const p=await b.newPage({viewport:{width:w,height:h},...opts})
 const faults=[]
 p.on('console',m=>{if(['warning','error'].includes(m.type())){if(m.type()==='error')faults.push(m.text());console.log(m.type(),m.text().slice(-3400))}})
 p.on('pageerror',e=>{faults.push(e.message);console.error(e)})
 p.on('requestfailed',r=>console.error('request failed:',r.url().slice(0,120),r.failure().errorText))
 const glReady=Date.now()
 await p.goto(uri.includes('://')?uri:'http://127.0.0.1:5179/'+uri,{waitUntil:'domcontentloaded',timeout:60000})
 return {b,p,faults,glReady}
}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname){
 const {w,h,shots=[{file:'view'}],bench=false}=JSON.parse(process.argv[2]||'{}')
 const {b,p,faults,glReady}=await fresh(w,h)
 try{
   await p.waitForFunction(()=>window.ready,{},{timeout:20000})
   console.log('ready',Date.now()-glReady)
   for(let q of shots){
     const result=await p.evaluate(async q=>{
       await new Promise(requestAnimationFrame)
       let meta=window.show(q)
       return {meta,image:document.querySelector('canvas').toDataURL('image/png').split(',')[1]}
     },q)
     await fs.writeFile('qa/tmp/'+q.file+'.png',Buffer.from(result.image,'base64'))
     console.log(q.file,result.meta)
   }
   if(bench)console.log(await p.evaluate(async q=>{
     const frames=[]
     let last=performance.now()
     for(let i=0;i<80;i++){q.t=4+i/60;window.show(q);await new Promise(requestAnimationFrame);const now=performance.now();frames.push(now-last);last=now}
     const v=frames.slice(12).sort((a,b)=>a-b)
     return {mean:v.reduce((s,n)=>s+n,0)/v.length,p50:v[34],p90:v[61]}
   },shots[0]))
   if(faults.length)process.exitCode=1
 } finally {await b.close()}
}
