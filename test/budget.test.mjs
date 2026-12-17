import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameBudget,quietFrame} from '../src/budget.js'
function feed(g,start,seconds,rate,quiet=true,small=false){
 let q=start
 for(let n=0;n<seconds*rate;n++)q=g.step(q,1/rate,quiet,small)
 return q
}
test('An isolated long frame or a momentary snow cloud keeps the current target',()=>{
 const g=new FrameBudget()
 assert.equal(feed(g,2,6,51),2)
 assert.equal(g.step(2,2.25,true),2)
 assert.equal(feed(g,2,7,49),2)
 assert.equal(feed(g,2,1.3,25),2)
 assert.equal(feed(g,2,5,50),2)
})
test('During a long overload, wait for a break. Restore full quality if there is headroom',()=>{
 const g=new FrameBudget()
 assert.equal(feed(g,2,5,21,false),2)
 assert.equal(g.step(2,1/30,true),1)
 assert.equal(feed(g,1,6,28),0)
 assert.equal(feed(g,0,9,60),0)
 assert.equal(feed(g,0,8,60),1)
 assert.equal(feed(g,1,16,60),2)
})
test('Rollbacks increase the delay before trying a higher level again',()=>{
 const g=new FrameBudget()
 assert.equal(feed(g,1,11,60),2)
 assert.equal(feed(g,2,6,38),1)
 assert.equal(feed(g,1,19,60),1)
 assert.equal(feed(g,1,23,60),2)
})
test('Small canvases skip physically identical budgets',()=>{
 const g=new FrameBudget()
 assert.equal(feed(g,2,9,38,true,true),2)
 assert.equal(feed(g,2,5.6,29,true,true),0)
 assert.equal(feed(g,0,19,60,true,true),2)
})
test('Target swaps avoid dash, echo, vault strike, hurt, roll and active projectiles',()=>{
 const f={h:{state:'idle'},b:{state:'idle',t:.23,duration:1}}
 assert(quietFrame(f))
 for(const s of ['wind','aim','dash','jump','pounce','pair','fan','bell','wait']){
    f.b.state=s
    assert(!quietFrame(f))
 }
 f.b={state:'flat',t:.45,duration:2}
 assert(quietFrame(f))
 for(const extra of [{shots:[1]},{end:'won'},{echo:{}},{h:{state:'roll'}},{h:{state:'hurt'}},{h:{state:'light'}},{h:{state:'heavy'}}])assert(!quietFrame({...f,...extra}))
})
