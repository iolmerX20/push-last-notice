// Play the real UI with a prerecorded series of keyboard actions. Only the
// clock and the initial random seed are controlled. Shipping mode draws each frame.
import {fresh} from './capture.mjs'
import {attempt} from './balance.mjs'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import os from 'node:os'
import {createHash} from 'node:crypto'
const {hz=30,ship=false,w=1280,h=720,dpr=1,ids=[0,1,2],seeds=[15871,71249,54982],rates=[1,3,5],traps=[true,true,false],skip=20,abandon=1}=process.argv[2]==='--ship'?{ship:true}:JSON.parse(process.argv[2]||'{}')
const ledger=ship?JSON.parse(await fs.readFile('qa/build.json')):null
if(ledger)assert.equal(createHash('sha256').update(await fs.readFile(ledger.file)).digest('hex'),ledger.sha256)
const engine=process.env.BROWSER||'chrome'
const tag=engine+(ship?'-release':'-dev')
const origin=ship?pathToFileURL(path.resolve(ledger.file)).href:'?inspect=1'
const {b,p,faults}=await fresh(w,h,origin,{offline:ship,deviceScaleFactor:dpr},true)
const log={engine,browser:b.version(),hardware:os.cpus()[0].model,sha256:ledger?.sha256||null,simulationHz:hz,drawEvery:ship?1:skip,
   source:ship?'self-contained file with network off':'local development server',viewport:[w,h],ratio:dpr,tests:[]}
const grab=(name)=>p.screenshot({path:'qa/tmp/'+tag+'-'+name+'.png'})
const visible=async(name)=>await p.waitForFunction(m=>document.body.dataset.view===m,name,{timeout:65000})
try{
 await visible('intro')
 if(!ship)await p.evaluate(()=>{window.shift.sound.start=()=>{}})
 await p.locator('#begin').click()
 await visible('choose')
 await p.waitForTimeout(475)
 const bound=await p.evaluate(async()=>{
    // Leave the native scheduler available to CSS, media and Playwright.
    const real=requestAnimationFrame.bind(window)
    await new Promise(resolve=>{
       window.requestAnimationFrame=cb=>{
         if(cb.name.startsWith('bound ')&&!window.turn){
            window.turn=cb
            window.requestAnimationFrame=real
            resolve()
            return 0
         }
         return real(cb)
       }
    })
    return window.turn.name
 })
 console.log('Frame loop',bound)
 await p.evaluate(({ship,hz,skip})=>{
    if(!ship){
      const stage=window.shift.game.stage,native=stage.draw.bind(stage)
      stage.draw=(...args)=>{if(window.present||window.tick%skip===0)native(...args)}
    }
    function key(code,pressed){
        window.dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
    }
    const dir=['KeyA','KeyD','KeyW','KeyS','KeyE']
    const mapping={roll:'Space',skill:'KeyE',drink:'KeyQ',light:'KeyJ',heavy:'KeyK'}
    window.control=[0,0,0,0,0]
    window.send=(x,y,g,k='')=>{
       const next=[+(x<0),+(x>0),+(y>0),+(y<0),+g]
       for(let j=0;j<next.length;j++)if(control[j]!==next[j])key(dir[j],!!next[j])
       window.control=next
       if(k){key(mapping[k],true);key(mapping[k],false)}
    }
    window.take=async (n,events=[],showLast=true)=>{
       // One browser timestamp per frame, identical for held and tapped keys.
       // Advance in bounded batches to let WebGL finish work between them.
       const normal=requestAnimationFrame
       let input=0
       let start=performance.now()
       for(let i=0;i<n;i++){
         window.present=showLast&&i===n-1
         const next=events[input]
         if(next&&next[0]===tick){
            send(...next.slice(1));input++
         }
         window.requestAnimationFrame=()=>0
         try{turn(startTime+(++window.tick)*1000/hz)}finally{window.requestAnimationFrame=normal}
         if(ship||i%120===119)await new Promise(normal)
       }
       if(input!==events.length)throw Error('missed controls '+input+'/'+events.length+' at '+tick)
       const read=id=>Number(document.getElementById(id).getAttribute('aria-valuenow'))
       return {tick,view:document.body.dataset.view,boss:read('boss-hp'),hp:read('hero-hp'),ms:Math.round(performance.now()-start)}
    }
    window.choose=id=>document.querySelector('[data-hero="'+id+'"]').click()
    window.beginFight=seed=>{
       window.tick=0
       window.present=true
       const rand=Math.random,t=performance.now.bind(performance)
       window.startTime=t()
       Object.defineProperty(performance,'now',{configurable:true,value:()=>startTime})
       Math.random=()=>{Math.random=rand;return (seed-.5)/0x7ffffffe}
       try{document.querySelector('#choose [data-action="play"]').click()}
       finally{Math.random=rand;delete performance.now}
    }
 },{hz,ship,skip})
 for(const id of ids){
    const t0=Date.now(),seed=seeds[id],trap=traps[id],vote=rates[id]
    const {inputs,stats,result}=attempt(id,seed,{tape:true,error:.061,hz,trap,aspect:w/h})
    assert.equal(result.end,'won')
    await p.evaluate(id=>choose(id),id)
    const again=abandon===id
    if(again)await p.evaluate(async seed=>{
       beginFight(seed)
       await take(14)
       window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}))
       document.querySelector('#pause [data-action="choose"]').click()
    },seed)
    await p.evaluate(seed=>beginFight(seed),seed)
    await visible('fight')
    const frames=stats.frame
    console.log(id,seed,trap,'target frames',frames,'commands',inputs.length)
    const marks=[]
    const batch=hz*(ship?5:21)
    for(let i=0;i<frames;i+=batch){
       const end=Math.min(frames,i+batch)
       const events=inputs.filter(e=>e[0]>=i&&e[0]<end)
       const state=await p.evaluate(({n,events})=>take(n,events),{n:end-i,events})
       if(end<frames)assert.equal(state.view,'fight','Ended early, seed '+seed+', frame '+end+' in '+state.view)
       marks.push(state)
       if(i===0||end===frames||marks.length%6===0)console.log(id,Math.round(end/hz)+'s',state)
    }
    await p.evaluate(()=>send(0,0,0))
    const resultScene=await p.evaluate(n=>take(n),Math.ceil(hz*3.86))
    assert.equal(resultScene.view,'won')
    await p.waitForTimeout(688)
    await grab('hero'+id+'-envelope')
    if(id===1)await p.keyboard.press('Digit'+vote)
    else await p.locator('[data-stars="'+vote+'"]').click()
    const before=await p.locator('#stars .lit').count()
    assert.equal(before,vote)
    await p.evaluate(n=>take(n),Math.ceil(hz*2.85))
    await p.waitForTimeout(734)
    const stars=await p.locator('#stars .added').count()
    const receipt=await p.locator('#receipt').isVisible()
    const elapsed=await p.locator('#elapsed').innerText()
    const tries=Number(await p.locator('#attempts').innerText())
    const prefs=await p.evaluate(()=>JSON.parse(localStorage.getItem('push.shift.v1')))
    assert.equal(stars,5);assert.equal(receipt,true)
    assert.equal(prefs.wins[id],1);assert.equal(prefs.tries[id],0)
    assert.equal(tries,again?2:1)
    const digits=elapsed.trim().split(':').map(Number)
    assert.ok(Math.abs((digits[0]*60+digits[1])-result.clock)<=1,'Unexpected time '+elapsed+' vs '+result.clock)
    await grab('hero'+id+'-receipt')
    const trial={id,seed,trap,frames,score:result,commands:inputs.length,rate:vote,stars,tries,elapsed,testMs:Date.now()-t0,marks}
    log.tests.push(trial)
    console.log('Verified',id,{elapsed,tries,vote,stars},trial.testMs+' ms')
    await p.locator('#won [data-action="choose"]').click()
    await visible('choose')
    await p.evaluate(n=>take(n),Math.ceil(hz*.9))
    const stamps=await p.locator('.lineup button svg').count()
    assert.equal(stamps,log.tests.length)
 }
 await p.waitForTimeout(665)
 await grab('all')
 assert.deepEqual(faults,[])
 await p.reload({waitUntil:'domcontentloaded',timeout:60000})
 await visible('choose')
 log.stampsAfterReload=await p.locator('.lineup button svg').count()
 assert.equal(log.stampsAfterReload,ids.length)
 assert.deepEqual(faults,[])
 await fs.writeFile('qa/'+tag+'-wins.json',JSON.stringify(log,null,2)+'\n')
 console.log('PASS',log.stampsAfterReload)
}catch(e){
 await grab('issue').catch(()=>{})
 throw e
}finally{await b.close()}
