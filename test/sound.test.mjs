import assert from 'node:assert/strict'
import test from 'node:test'
import {Sound} from '../src/sound.js'
function audio(){
 const s=new Sound(false),log=[]
 s.ctx={currentTime:.053,state:'running'}
 s.master={gain:{
    cancelScheduledValues(){},
    setValueAtTime(v){log.push(v)},
    setTargetAtTime(v){log.push(v)}
 }}
 s.play=name=>log.push(name)
 s.update(5)
 return {s,log}
}
test('An output with a stopped clock drops pending voices once, then restarts only the current score',()=>{
 const {s,log}=audio()
 for(let id=0;id<3;id++)s.voices.add({stop(t){log.push(t)}})
 s.update(724);assert(!s.stalled)
 s.update(1371);s.update(3028)
 assert(s.stalled);assert.equal(s.voices.size,0)
 assert.deepEqual(log,[.053,.053,.053,0])
 for(const type of ['launch','bell','slam','hurt'])s.event({type},{})
 s.chime();s.ui('play');s.star(0,true)
 assert.equal(s.wanted,'echo')
 s.ctx.currentTime+=.027
 s.update(3058)
 assert(!s.stalled);assert.deepEqual(log.slice(4),[.811,'echo'])
})
test('Muting persists after a stopped clock resumes and the score stays stopped at the ending',()=>{
 const {s,log}=audio()
 s.update(1320);s.mute(true);s.event({type:'won'},{})
 s.ctx.currentTime+=.016;s.update(1600)
 assert(!s.stalled);assert.deepEqual(log.slice(-2),[0,null])
})
test('A hidden page or the offline mixer does not count as a device stall',()=>{
 const {s}=audio()
 s.hiddenPage=true;s.update(23705)
 assert(!s.stalled)
 s.hiddenPage=false;s.offline=true;s.update(26489)
 assert(!s.stalled)
})
