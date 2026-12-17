// Count allocations/deletions on the shipping canvas through repeated returns
// from the courtyard. Covers GL handles; it does not estimate GPU memory bytes.
import {fresh} from './capture.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const engine=process.env.BROWSER||'chrome'
const {file,sha256}=JSON.parse(await readFile('qa/build.json'))
assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),sha256)
const {b,p,faults}=await fresh(1152,648,pathToFileURL('tools/empty.html').href,{offline:true},true)
try{
 await p.addInitScript(()=>{
   const live={},counts={},tracked=new WeakSet()
   const base=HTMLCanvasElement.prototype.getContext
   window.allocationStats=()=>({live:{...live},counts:{...counts}})
   HTMLCanvasElement.prototype.getContext=function(...args){
     const gl=base.apply(this,args)
     if(!gl||args[0]!=='webgl2'||this.id!=='frame'||tracked.has(gl))return gl
     tracked.add(gl)
     for(const kind of ['Texture','Framebuffer','Renderbuffer','Buffer','VertexArray','Program','Shader']){
        const add='create'+kind,free='delete'+kind
        const alloc=gl[add],del=gl[free],handles=new WeakSet()
        live[kind]=counts[kind]=0
        gl[add]=function(...args){
           const obj=alloc.apply(this,args)
           if(obj){handles.add(obj);live[kind]++;counts[kind]++}
           return obj
        }
        gl[free]=function(obj){
           const ret=del.call(this,obj)
           if(obj&&handles.delete(obj))live[kind]--
           return ret
        }
     }
     return gl
   }
 })
 await p.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded',timeout:60000})
 await p.waitForFunction(()=>document.body.dataset.view==='intro',null,{timeout:60000})
 await p.locator('#begin').click()
 await p.waitForFunction(()=>document.body.dataset.view==='choose')
 const result={sha256,version:b.version(),cycles:[],viewport:p.viewportSize()}
 for(let i=0;i<10;i++){
    const cycle=await p.evaluate(async i=>{
        const q=s=>document.querySelector(s)
        const wait=async n=>{while(n-->0)await new Promise(requestAnimationFrame)}
        const expect=v=>{if(document.body.dataset.view!==v)throw Error('wanted '+v)}
        const key=code=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code,bubbles:true,cancelable:true}))}
        const readings=[],modes=[]
        for(let hero=0;hero<3;hero++){
           expect('choose')
           q('[data-hero="'+hero+'"]').click()
           await wait(4)
           q('#choose [data-action="play"]').click()
           await wait(3)
           expect('fight')
           key('KeyJ')
           await wait(6)
           const sp=Number(q('#stamina').getAttribute('aria-valuenow'))
           if(sp>=100)throw Error('light attack rejected '+sp)
           key('Escape')
           await wait(2)
           expect('pause')
           if(hero===0)for(let j=0;j<5;j++){
              q('#pause [data-action="quality"]').click()
              await wait(3)
              modes.push(q('#level').textContent)
           }
           key('KeyR')
           await wait(5)
           expect('fight')
           const read=id=>Number(q('#'+id).getAttribute('aria-valuenow'))
           const stats=[read('hero-hp'),read('stamina'),read('boss-hp')]
           readings.push(stats)
           key('Escape')
           await wait(2)
           expect('pause')
           q('#pause [data-action="choose"]').click()
           await wait(4)
        }
        expect('choose')
        const gl=q('#frame').getContext('webgl2')
        return {cycle:i+1,modes,readings,...allocationStats(),error:gl.getError(),dom:document.querySelectorAll('*').length}
    },i)
    assert.deepEqual(cycle.readings,[[150,100,4400],[95,100,4400],[110,100,4400]])
    assert.deepEqual(cycle.modes,['Ультра','Высокая','Баланс','Производительность','Авто'])
    assert.equal(cycle.error,0)
    assert.ok(cycle.live.Texture>10&&cycle.live.Program>2)
    result.cycles.push(cycle)
    console.log(cycle.cycle,JSON.stringify(cycle.live),cycle.dom)
 }
 assert.deepEqual(faults,[])
 const fileName='qa/restart.json'
 const prev=await readFile(fileName,'utf8').then(JSON.parse).catch(()=>({}))
 await writeFile(fileName,JSON.stringify({...prev,[engine]:result},null,2)+'\n')
 const stable=result.cycles[2]
 for(const sample of result.cycles.slice(3)){
   assert.deepEqual(sample.live,stable.live)
   assert.equal(sample.dom,stable.dom)
 }
}finally{await b.close()}
