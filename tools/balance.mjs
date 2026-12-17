import * as T from 'three'
import {Fight} from '../src/fight.js'
import {Chase} from '../src/camera.js'
import {Pilot} from './pilot.mjs'
import {STEP} from '../src/cast.js'
import {dist,len,clamp} from '../src/math.js'
import {writeFile} from 'node:fs/promises'
import path from 'node:path'
export function attempt(id,seed=154,options={}){
   const f=new Fight(id,seed),pilot=new Pilot(options)
   const {h,b}=f
   const cam=new T.PerspectiveCamera(42,options.aspect||16/9,.088,141),chase=new Chase(cam)
   const traces=[],actions=[],states={},bad=[],inputs=[],markers=[]
   const stats={edges:0,edgeMiss:0,worstEdge:0,rimY:0,rimX:0,lastFail:0,occluded:0,occlusionMax:0,covered:0,duration:0,frame:0,seconds:0,wrong:0,hero:0,jump:0,target:0,phantom:0,flips:0}
   const hz=options.hz||60,step=1/hz
   let accumulator=0,snapshot='',hp2=0,first=true,top=0,maxd=0,charges=0
   let simTime=0,hitStop=0
   const screen=(p,y)=>new T.Vector3(p.x,y,p.z).project(cam)
   const outside=(p,m=.992)=>Math.abs(p.x)>m||Math.abs(p.y)>m||p.z>1||p.z<0
   chase.update(f,0,0)
   while(!f.end&&f.time<495){
     const choice=pilot.read(f,chase.heading)
     const action=[choice.x,choice.y,Number(choice.guard),choice.key||'']
     if(action.join('|')!==snapshot||choice.key){
        actions.push([+f.time.toFixed(5),...action])
        if(options.tape)inputs.push([stats.frame,...action])
        snapshot=action.join('|')
     }
     f.input={heading:chase.heading,...choice}
     if(choice.key)f.press(choice.key)
     let delta=step
     if(options.hitStop!==false&&hitStop>0){
        const hold=Math.min(delta,hitStop)
        hitStop-=hold;delta-=hold*.845
     }
     simTime+=delta;accumulator+=delta
     while(accumulator>=STEP-1e-8){
       f.tick()
       accumulator-=STEP
       for(let e of f.consume()){
         if(e.type==='hit')hitStop=Math.max(hitStop,e.heavy?.078:.033)
         if(e.type==='flip'||e.type==='parry')hitStop=.106
         if(e.type==='hurt')hitStop=.061
         if(e.type==='transition')hp2=f.time
         const key=e.attack||e.type
         if(options.tape)markers.push([stats.frame,key,+f.time.toFixed(5)])
         states[key]=(states[key]||0)+1
         if(options.detail||['hurt','lost','won'].includes(e.type)){
           traces.push([+f.time.toFixed(2),key,e.kind||'',h.state,b.state,+(b.t).toFixed(2),h.hp,Math.round(h.sp),b.hp,+dist(b,h).toFixed(2),+len(h).toFixed(2)])
         }
       }
     }
     chase.update(f,simTime,delta,0)
     stats.frame++;stats.seconds+=step
     if(options.onLock&&f.echo&&b.state==='pounce'&&b.locked&&b.t<1+step-1e-6)options.onLock(f,chase,simTime)
     const hero=screen(h,0)
     const body=new T.Vector3(b.x,b.y+(b.state==='flat'?1.57:2.41),b.z)
     const head=new T.Vector3(h.x,h.state==='roll'?.811:1.324,h.z)
     const focus=cam.position.clone().sub(head)
     const ray=body.clone().sub(head)
     const k=clamp(focus.dot(ray)/focus.lengthSq())
     const inter=head.clone().addScaledVector(focus,k)
     const hidden=k>0&&inter.distanceTo(body)<(b.state==='flat'?1.56:2.03)&&b.state!=='bell'&&b.state!=='dash'
     if(hidden){
       stats.occluded++;stats.covered++;stats.occlusionMax=Math.max(stats.covered,stats.occlusionMax)
     }else stats.covered=0
     if(options.inspect){
       const echo=f.echo
       const e=echo&&echo.t>=1.38&&!echo.crashed?screen(echo,2.38):null
       const a=screen(b,b.y+2.35)
       const target=b.target?screen(b.target,0):null
       if(b.state!=='bell'&&(
           hidden||outside(hero)||outside(a,.975)||target&&outside(target)||e&&outside(e))){
         const xy=p=>p&&[p.x,p.z].map(a=>Math.round(a*10)/10)
         const uv=p=>p&&[p.x,p.y].map(a=>Math.round(a*100)/100)
         bad.push([+f.time.toFixed(2),b.state,+b.t.toFixed(2),echo&&+echo.t.toFixed(2),h.state,xy(h),xy(b),xy(cam.position),+cam.position.y.toFixed(1),Math.round(cam.fov),uv(hero),uv(a),uv(target),uv(e)])
       }
     }
     if(!Number.isFinite(hero.x+hero.y+hero.z)||!Number.isFinite(cam.fov))throw new Error('invalid camera')
     if(b.state!=='bell'&&outside(hero))stats.hero++
     if(b.state==='jump'||b.state==='pounce'){
       stats.jump++
       if(outside(screen(b.target,0)))stats.target++
       if(b.t>=.386&&b.t<b.duration-.043){
           stats.edges++
           let exceed=false,x=0,y=0
           for(let j=0;j<12;j++){
             const a=j*Math.PI/6,pt=screen({x:b.target.x+3*Math.sin(a),z:b.target.z+3*Math.cos(a)},0)
             x=Math.max(x,Math.abs(pt.x));y=Math.max(y,Math.abs(pt.y))
             if(outside(pt))exceed=true
           }
           if(exceed){
             stats.edgeMiss++
             stats.rimX=Math.max(x,stats.rimX);stats.rimY=Math.max(y,stats.rimY)
             if(Math.max(x,y)>stats.worstEdge){
                stats.worstEdge=Math.max(x,y)
                stats.lastFail=[b.state,Math.round(f.time*10)/10,Math.round(b.t*100)/100,Math.round(cam.fov),[h.x,h.z,b.x,b.z,b.target.x,b.target.z,cam.position.x,cam.position.y,cam.position.z].map(x=>+x.toFixed(2))]
             }
           }
       }
       if(outside(screen(b,b.y+2.8)))stats.wrong++
     }
     const e=f.echo
     if(e&&e.t>1.642&&!e.crashed){
       stats.duration++
       if(outside(screen(e,2.4)))stats.phantom++
     }
   }
   const result={id,seed,end:f.end||'timeout',clock:Math.round(f.time),seconds:Math.round(stats.seconds),phase:Math.round(hp2),
     hp:Math.round(h.hp),boss:b.hp,sips:2-h.coffee,taken:f.score.taken,par:f.score.parries,bind:f.score.binds,seals:f.score.returns,flips:f.score.flips,
     off:+(stats.hero/stats.frame*100).toFixed(2),jump:stats.wrong,miss:stats.target,ghost:stats.phantom,total:stats.duration,hidden:stats.occluded,long:stats.occlusionMax}
   return {result,stats,traces,actions,states,bad,inputs,markers}
}
if(path.resolve(process.argv[1]||'')===new URL(import.meta.url).pathname){
 const {mark='balance',ids=[0,1,2],seeds=[15871,71249,54982],...options}=JSON.parse(process.argv[2]||'{}')
 const entries=seeds.flatMap(seed=>ids.map(id=>attempt(id,seed,options)))
 await writeFile('qa/tmp/'+mark+'.json',JSON.stringify(entries))
 console.table(entries.map(e=>e.result))
}

