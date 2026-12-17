// Scenario tests for the design's four core questions. A virtual controller
// sends eight-direction inputs; it is not evidence of human comprehension.
import {attempt} from './balance.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {seeds=[15871,71249,54982,87263,82279],sets=[[60,16/9],[30,16/10],[60,5/4],[30,21/9]],error=.061,tag='trials'}=JSON.parse(process.argv[2]||'{}')
await mkdir('qa',{recursive:true})
const runs=[]
for(const [hz,aspect] of sets)for(const trap of [false,true])for(const id of [0,1,2])for(const seed of seeds){
  const {result,stats}=attempt(id,seed,{hz,aspect,trap,error})
  runs.push({hz,aspect,trap,...result,frames:stats.frame,hero:stats.hero,air:stats.jump,edges:stats.edges,edgeMiss:stats.edgeMiss,worstEdge:stats.worstEdge,fail:stats.lastFail})
}
const group=(key,filter)=>{
 const r=runs.filter(filter)
 const rng=k=>{const numbers=r.map(o=>o[k]);return [Math.min(...numbers),Math.max(...numbers)]}
 const sum=k=>r.reduce((n,x)=>n+x[k],0)
 const duration=rng('clock')
 return {key,n:r.length,wins:r.filter(k=>k.end==='won').length,clock:duration.join('–'),mean:Math.round(sum('clock')/r.length),flips:rng('flips').join('–'),
         hero:sum('hero'),jump:sum('jump'),target:sum('miss'),echo:sum('ghost'),rim:sum('edgeMiss'),count:sum('edges'),occMax:rng('long')[1]}
}
const sections=[...['Vera','Yan','Maya'].flatMap((name,id)=>[false,true].map(t=>group(name+(t?' echo':' basic'),v=>v.id===id&&v.trap===t))),
 ...sets.map(([hz,aspect])=>group(hz+' '+aspect.toFixed(2),r=>r.hz===hz&&r.aspect===aspect))]
const total=group('Total',()=>true)
console.table([...sections,total])
const misses=runs.filter(k=>k.end!=='won'||k.hero||k.jump||k.miss||k.ghost||k.edgeMiss||(k.trap?k.flips<2:k.flips>0))
if(misses.length)console.log('Exceptions',misses.length,misses.slice(0,2))
await writeFile('qa/'+tag+'.json',JSON.stringify({error,seeds,sets,total,sections,runs},null,2)+'\n')
assert.deepEqual(misses.length,0,'Inspect exceptions in qa/'+tag+'.json')
