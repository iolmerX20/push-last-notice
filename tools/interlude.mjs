// Exercise the camera from arbitrary positions where a hit can ring the bell.
// Geometry bounds include the boss's central coat. The side shot instead
// tracks the bell and paw, and the return must show the second silhouette.
import * as T from 'three'
import {Chase} from '../src/camera.js'
import {Fight} from '../src/fight.js'
import {random,plus,scale,dir,len,angle,TAU} from '../src/math.js'
import {MAX_HP} from '../src/cast.js'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const n=+process.argv[2]||1400
const r=random(671109)
const point=new T.Vector3(),old=new T.Quaternion()
let fail={},worst={},frames=0
for(let i=0;i<n;i++){
  const f=new Fight(i%3,67110+i)
  const {b,h}=f
  const cam=new T.PerspectiveCamera(45,[1.25,1.6,16/9,21/9][i%4],.088,140)
  const chase=new Chase(cam)
  const bp=scale(dir(r()*TAU),Math.sqrt(r())*10.42)
  let hp
  do{hp=plus(bp,dir(r()*TAU),2.71+r()*(i%3===2?5.24:.96))}while(len(hp)>12.66)
  Object.assign(h,hp,{yaw:angle(hp,bp)})
  Object.assign(b,bp,{yaw:angle(bp,hp),y:i%7===0?r()*2.45:0})
  chase.update(f,0,0)
  f.bossHit(MAX_HP*.5)
  let insert=false
  const steps=[1,2,4][Math.floor(i/13)%3]
  const axis=r()*TAU
  for(let j=0;j<396;j+=steps){
     const t=j/120
     const m=i%5===0?1:0
     f.input={x:Math.cos(axis)*m,y:Math.sin(axis)*m,heading:chase.heading}
     for(let k=0;k<steps;k++)f.tick()
     old.copy(cam.quaternion)
     chase.update(f,t,steps/120,1)
     const measure=(key,value,limit)=>{
         if(!Number.isFinite(value))throw Error(key+' failed in run '+i)
         if(value>limit){const name=key+(t<1.12?'Out':'Back');fail[name]=(fail[name]||0)+1}
         if(!worst[key]||value>worst[key].value)worst[key]={value:+value.toFixed(4),run:i,t:+t.toFixed(4)}
     }
     if(j&&insert===chase.insert)measure('pan',old.angleTo(cam.quaternion)*120/steps,10)
     const body=point.set(b.x,b.y+2.445,b.z)
     measure('clearance',-cam.position.distanceTo(body),-2.6)
     if(!chase.insert){
       const p=body.project(cam)
       measure('centre',p.z>1||p.z<0?2:Math.max(Math.abs(p.x),Math.abs(p.y)),1)
     }else{
       const p=point.set(.663,4.908,-19.8).project(cam)
       measure('bell',Math.max(Math.abs(p.x),Math.abs(p.y)),.86)
     }
     if(t>2.076&&t<2.233){
       const p=point.set(b.x-3.434,b.y+3.55,b.z-1.176).project(cam)
       measure('ghost',Math.max(Math.abs(p.x),Math.abs(p.y)),.87)
     }
     insert=chase.insert
     frames++
  }
}
const minimumCentreDistance=-worst.clearance.value
delete worst.clearance
const result={runs:n,frames,aspect:[1.25,1.6,16/9,21/9],rates:[120,60,30],minimumCentreDistance,worst,fail}
console.log(result)
if(process.argv.includes('--save')){
  assert.deepEqual(fail,{})
  await writeFile('qa/interlude.json',JSON.stringify(result,null,2)+'\n')
}
