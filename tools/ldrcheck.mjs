// Limit the API in a test instance only. This is a fallback test on
// the same GPU, not a measurement on an older device.
import {fresh} from './capture.mjs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
const engine=process.env.BROWSER||'chrome'
const {file,sha256}=JSON.parse(await readFile('qa/build.json'))
assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'),sha256)
const {b,p,faults}=await fresh(1280,720,pathToFileURL('tools/empty.html').href,{offline:true},true)
try{
 await p.addInitScript(()=>{
    const gl=WebGL2RenderingContext.prototype,ext=gl.getExtension,get=gl.getSupportedExtensions
    const hide=n=>n.toLowerCase().includes("color_buffer_")
    window.hiddenExt=new Set()
    gl.getExtension=function(n){if(hide(n)){window.hiddenExt.add(n);return null}return ext.call(this,n)}
    gl.getSupportedExtensions=function(){return get.call(this).filter(x=>!hide(x))}
 })
 await p.goto(pathToFileURL(file).href,{waitUntil:'domcontentloaded',timeout:60000})
 await p.waitForFunction(()=>document.body.dataset.view==='intro',null,{timeout:50000})
 await p.locator('#begin').click()
 await p.waitForFunction(()=>document.body.dataset.view==='choose')
 await p.locator('#choose [data-action="play"]').click()
 await p.waitForFunction(()=>document.body.dataset.view==='fight')
 await p.keyboard.down('e')
 await p.waitForTimeout(1407)
 await p.screenshot({path:'qa/tmp/ldr-'+engine+'.jpg',type:'jpeg',quality:94})
 await p.waitForFunction(()=>Number(document.getElementById('stamina').getAttribute('aria-valuenow'))<97)
 await p.keyboard.up('e')
 await p.mouse.click(815,467,{button:'right'})
 await p.waitForFunction(()=>Number(document.getElementById('boss-hp').getAttribute('aria-valuenow'))<4400)
 const out=await p.evaluate(()=>({ext:Array.from(hiddenExt),gl:document.querySelector('#frame').getContext('webgl2').getError(),hero:document.querySelector('#hero-hp').getAttribute('aria-valuenow')}))
 console.log(out)
 assert(out.ext.length>=2&&out.gl===0)
 assert.equal(out.hero,'150')
 assert.deepEqual(faults,[])
 const fileName='qa/ldr.json'
 const prior=await readFile(fileName,'utf8').then(JSON.parse).catch(()=>({}))
 await writeFile(fileName,JSON.stringify({...prior,[engine]:{...out,version:b.version(),sha256}},null,2)+'\n')
}finally{await b.close()}
