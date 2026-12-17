// Branch only at a visible cue. Give up control inputs until the requested
// delay, tap a direction and Space for one frame, then release through the echo.
// The main run, audio, animation, GPU and browser clocks are not modified.
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {attempt} from './balance.mjs'
import {Fight} from '../src/fight.js'
import {Chase} from '../src/camera.js'
import {dir,point,unit,dot,dist,nearest,plus,len,random} from '../src/math.js'
import {STEP} from '../src/cast.js'
const dirs={W:[0,1],WD:[1,1],D:[1,0],SD:[1,-1],S:[0,-1],SA:[-1,-1],A:[-1,0],WA:[-1,1]}
const seeds=[15871,71249,54982,87263,82279]
const report={seeds,groups:[],step:STEP,aspect:16/9}
const clone=f=>{
 const {rng,...data}=f
 // No decisions are drawn during the committed jump or its echo.
 return Object.assign(Object.create(Fight.prototype),structuredClone(data),{rng:random(237)})
}
const advance=(f,steps)=>{for(let i=0;i<steps;i++){f.tick();f.consume()}}
const neutral=heading=>({x:0,y:0,guard:false,heading})
for(const hz of [60,30])for(let id=0;id<3;id++){
 const dt=1/hz,steps=Math.round(dt/STEP)
 assert.equal(steps*STEP,dt)
 const group={id,hz,samples:0,seedCounts:[],empty:{safe:0,flips:0},delays:[],minSP:100,maxOffset:0,maxAge:0}
 for(let frame=0;frame<=Math.ceil(hz*.7);frame++){
    group.delays.push({frame,ms:Math.round(1000*frame/hz),any:0,perpendicular:0,openSide:0,bothSides:0,outside:0,all:0})
 }
 function onLock(src,source,t){
   assert(src.echo&&!src.echo.teach&&src.b.locked)
   const f=clone(src)
   const cam=source.cam.clone()
   const camera=Object.assign(new Chase(cam),source,{cam,currentEcho:f.echo})
   const before=f.h.hp,flips=f.score.flips
   group.samples++
   group.minSP=Math.min(group.minSP,+f.h.sp.toFixed(2))
   group.maxOffset=Math.max(group.maxOffset,+dist(f.h,nearest(f.echo.from,f.echo.to,f.h)).toFixed(3))
   group.maxAge=Math.max(group.maxAge,+((f.echo.t-1)*1000).toFixed(2))
   const idle=clone(f)
   idle.input=neutral(camera.heading)
   while(idle.echo&&!idle.end)advance(idle,1)
   if(idle.h.hp===before)group.empty.safe++
   if(idle.score.flips>flips)group.empty.flips++
   for(const test of group.delays){
      const fw=dir(camera.heading)
      const candidates=[]
      for(const [key,[x,y]] of Object.entries(dirs)){
         const move=unit(point(y*fw.x-x*fw.z,y*fw.z+x*fw.x))
         const rad=len(plus(f.h,move,f.h.c.roll))
         const g=clone(f)
         g.input={x,y,heading:camera.heading,guard:false}
         g.press('roll')
         let far=false
         const land=g.land.bind(g)
         g.land=()=>{
            far=dist(g.h,g.b.target)>3
            land()
         }
         advance(g,steps)
         g.input=neutral(camera.heading)
         while(g.echo&&!g.end)advance(g,1)
         const win=g.score.flips>flips&&g.h.hp===before
         const angle=Math.abs(dot(move,f.echo.line))
         candidates.push({key,angle,win,rad,far})
         if(win)test.all++
      }
      if(candidates.some(c=>c.win))test.any++
      const pair=candidates.sort((x,y)=>x.angle-y.angle).slice(0,2).sort((x,y)=>x.rad-y.rad)
      assert(Math.abs(pair[0].angle-pair[1].angle)<1e-6)
      if(pair.some(c=>c.win))test.perpendicular++
      if(pair.every(c=>c.win))test.bothSides++
      if(pair.some(c=>c.win&&c.far))test.outside++
      if(pair[0].win)test.openSide++
      f.input=neutral(camera.heading)
      advance(f,steps)
      camera.update(f,t+=dt,dt,0)
   }
 }
 for(const seed of seeds){
   const start=group.samples
   const {result}=attempt(id,seed,{hz,aspect:report.aspect,trap:true,error:.061,onLock})
   assert.equal(result.end,'won')
   group.seedCounts.push(group.samples-start)
 }
 assert(group.samples>0)
 assert.equal(group.empty.safe,0)
 assert.equal(group.empty.flips,group.samples)
 for(const d of group.delays)if(d.ms<=600)assert.equal(d.openSide,group.samples,'gap at '+d.ms+'ms for hero '+id)
 console.log(id,hz,group.samples,group.empty,group.minSP,group.maxOffset,group.maxAge)
 for(const col of ['any','perpendicular','openSide','bothSides','outside']){
    console.log(col,group.delays.filter(d=>d.frame%Math.round(hz/10)===0).map(d=>d[col]).join('/'))
 }
 report.groups.push(group)
}
await mkdir('qa',{recursive:true})
await writeFile('qa/reaction.json',JSON.stringify(report,null,2)+'\n')
