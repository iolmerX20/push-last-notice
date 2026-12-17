import test from 'node:test'
import assert from 'node:assert/strict'
import {Fight} from '../src/fight.js'
import {STEP,MAX_HP} from '../src/cast.js'
import {angle,dist,PI,pos,move,point,along,dir,plus} from '../src/math.js'
function play(f,s){
  for(let i=0;i<Math.round(s/STEP);i++)f.tick()
}
function until(f,c){
  for(let i=0;i<1500&&!f.end;i++){if(c())return; f.tick()}
  assert.fail('timeout '+f.b.state+' '+f.time)
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<STEP*1.1,x+' vs '+y)
test('first dash locks exactly at the chime',()=>{
 const f=new Fight()
 until(f,()=>f.b.state==='wind');const line=pos(f.b.line)
 f.input.x=1;play(f,.7)
 assert.deepEqual(line,f.b.line);assert.equal(f.b.state,'dash');play(f,1)
 assert.equal(f.h.hp,150)
})
test('perfect guard window and heavy spend a single charge',()=>{
 for(const late of [false,true]){
   const f=new Fight()
   play(f,late?3.13:2.99);f.input.guard=true;play(f,.81)
   assert.equal(f.h.hp,150);assert.equal(f.h.charge,late)
   f.input.guard=false;f.press('heavy');play(f,.8)
   assert.equal(f.h.charge,false);assert.equal(f.b.state==='dazed',late)
 }
})
test('an empty guard breaks and a landing ignores a full shield',()=>{
 const f=new Fight();f.input.guard=true;f.tick()
 f.h.sp=10;f.hurt(26,'dash');assert.equal(f.h.state,'break');assert.equal(f.h.hp,124)
 const g=new Fight();g.input.guard=true;g.b.attack='jump';g.jump(false);play(g,2)
 assert.equal(g.h.state,'down');assert.equal(g.h.hp,112)
 g.hurt(26,'echo');assert.equal(g.h.hp,112)
})
test('costs, restoration delay, coffee and its interruption',()=>{
 for(const [a,sp] of [['roll',75],['light',85],['heavy',65]]){
   const f=new Fight();f.press(a);play(f,.6);assert.equal(f.h.sp,sp)
   play(f,.1);assert.ok(f.h.sp>sp)
 }
 const f=new Fight();f.h.hp=20;f.press('drink');play(f,1.2);assert.equal(f.h.hp,20)
 f.tick();near(f.h.hp,80);f.press('drink');play(f,.5);f.hurt(21,'swipe');play(f,.8)
 assert.equal(f.h.hp,59);assert.equal(f.h.coffee,0)
})
test('paper lures the boss and binds for 1.5 s',()=>{
 const f=new Fight(1)
 play(f,1.72);f.input.x=1;f.press('skill');f.tick()
 const d=pos(f.decoy);until(f,()=>f.b.state==='wind')
 near(angle(f.b,d),f.b.yaw);until(f,()=>f.b.state==='bind')
 assert.equal(f.h.hp,95);assert.equal(f.decoy,null);assert.ok(f.h.cd>8)
 play(f,1.49);assert.equal(f.b.state,'bind');play(f,.02);assert.equal(f.b.state,'idle')
})
test('three seals interrupt a normal cast, getting hit removes one',()=>{
 const f=new Fight(2);move(f.h,plus(f.b,dir(angle(f.b,f.h)),6.1));f.b.duration=10
 for(let i=0;i<3;i++){f.press('light');play(f,.65)}
 assert.equal(f.h.seals,3)
 f.attack('fan');f.press('skill');play(f,.62)
 assert.equal(f.h.seals,0);assert.equal(f.b.state,'dazed');assert.equal(f.score.returns,3)
 f.h.seals=2;f.hurt(5,'swipe');assert.equal(f.h.seals,1)
})
test('bell at 50%, demonstration echo, and deliberate perpendicular roll',()=>{
 for(let id=0;id<3;id++){
   const f=new Fight(id);f.bossHit(MAX_HP/2);assert.equal(f.phase,2)
   until(f,()=>f.echo);assert.ok(f.echo.teach)
   const teach=f.echo;play(f,2);assert.ok(teach.active);play(f,.6)
   near(dist(teach,teach.to),0);assert.equal(f.score.flips,0)
   assert.equal(f.echo,null)
 }
})
test('the echo trap is reproducible with directional input for each class',()=>{
 for(let id=0;id<3;id++){
   const f=new Fight(id);f.phase=2;f.echoCount=1
   // Intentionally roll along the incoming line during the dash, then across after lock.
   f.input.heading=angle(f.h,f.b);f.input.y=1
   f.input.y=0;play(f,3.21);f.input.y=1;f.press('roll')
   until(f,()=>f.echo)
   f.input.y=0;assert.equal(f.b.state,'pounce')
   const e=f.echo
   until(f,()=>f.b.locked)
   near(f.time-e.start,1)
   const target=pos(f.b.target)
   f.input.x=1;f.press('roll');play(f,.65)
   assert.equal(f.b.state,'flat');assert.equal(f.h.hp,f.h.c.hp);assert.ok(dist(target,f.h)>3)
   play(f,.95);assert.equal(f.score.flips,1);assert.equal(f.b.state,'flip')
   assert.equal(f.h.hp,f.h.c.hp)
 }
})
test('range and positioning matter, the fan has five separate lanes',()=>{
 let f=new Fight();f.attack('fan');play(f,1.2)
 assert.equal(f.shots.length,5);const rays=f.shots.map(p=>p.yaw)
 for(let i=1;i<rays.length;i++)near(rays[i]-rays[i-1],.348)
})
test('defeat and victory freeze the combat clock',()=>{
 for(let end of ['won','lost']){
  let f=new Fight()
  if(end==='lost')f.hurt(222,'slam')
  else f.bossHit(MAX_HP)
  assert.equal(f.end,end);let time=f.time;play(f,2);near(f.endT,2);assert.equal(f.time,time)
 }
})

test('a paper lure planted on the furrow leads into the same trap',()=>{
 const f=new Fight(1)
 f.phase=2;f.echoCount=1
 f.input.heading=angle(f.h,f.b);play(f,3.2)
 f.input.y=1;f.press('roll');play(f,.1);f.input.y=0
 until(f,()=>f.b.state==='pounce'&&f.h.state==='idle')
 f.input.x=1;f.press('skill');f.tick()
 const paper=pos(f.decoy)
 f.input.x=0;until(f,()=>f.b.locked)
 near(dist(f.b.target,paper),0)
 until(f,()=>f.b.state==='bind')
 until(f,()=>f.b.state==='flip')
 assert.equal(f.h.hp,95);assert.equal(f.score.binds,1);assert.equal(f.score.flips,1)
 play(f,2.99);assert.equal(f.b.state,'flip')
 play(f,.02);assert.equal(f.b.state,'idle')
})
test('a lure after the chime cannot change a dash lane',()=>{
 const f=new Fight(1);until(f,()=>f.b.state==='wind')
 const h=pos(f.b.line)
 f.input.x=-1;play(f,.38)
 f.press('skill');play(f,.19)
 assert.ok(f.decoy)
 assert.deepEqual(f.b.line,h)
 play(f,1.3);assert.equal(f.score.binds,0);assert.equal(f.h.hp,95)
})
test('paper wrapping ends after 1.5 s even while a repeat is pending',()=>{
 const f=new Fight(1)
 f.phase=2;f.echoCount=1
 play(f,1.74);f.input.x=1;f.press('skill')
 until(f,()=>f.b.state==='bind')
 assert.ok(f.echo)
 play(f,1.49);assert.equal(f.b.state,'bind')
 play(f,.025);assert.equal(f.b.state,'wait')
 assert.ok(f.echo)
})
test('three seals leave a launched repeat and its jump intact',()=>{
 const f=new Fight(2)
 f.phase=2;f.echoCount=1
 until(f,()=>f.b.state==='wind')
 f.input.x=1;play(f,.74);f.input.x=0
 until(f,()=>f.b.state==='pounce')
 assert.equal(f.h.state,'idle')
 f.h.seals=3;f.press('skill');play(f,.646)
 assert.equal(f.b.state,'pounce')
 assert.equal(f.h.seals,0)
 assert.ok(f.echo)
 until(f,()=>f.echo?.active)
 assert.ok(f.b.slammed)
})
test('coffee at full health and a recall while ringing do not consume resources',()=>{
 const f=new Fight(2)
 f.press('drink');play(f,.2)
 assert.equal(f.h.coffee,2);assert.equal(f.h.state,'idle')
 f.h.seals=3;f.bossHit(MAX_HP/2);f.press('skill');play(f,.65)
 assert.equal(f.h.seals,3)
})


test('the last quarter second includes the boundary, but not one tick more',()=>{
 for(const delta of [29,30,31]){
    const f=new Fight(0)
    f.input.guard=true;f.tick()
    for(let i=0;i<delta;i++)f.tick()
    f.hurt(26,'dash')
    assert.equal(f.h.charge,delta<=30)
    assert.equal(f.h.hp,150)
 }
})
test('pair telegraphs exactly two swipes and fan locks into a five-way pattern',()=>{
 const f=new Fight(0);f.attack('pair');play(f,1.66)
 const swipes=f.consume().filter(e=>e.type==='swipe')
 assert.equal(swipes.length,2)
 near(swipes[1].time-swipes[0].time,.8)
 assert.equal(swipes[0].side,-swipes[1].side)
 const g=new Fight(1)
 g.attack('fan');play(g,.72);assert.equal(g.b.locked,true)
 g.input.x=1;const a=g.b.yaw
 play(g,.47)
 assert.equal(g.shots.length,5)
 g.shots.forEach((s,i)=>near(s.yaw,a+(i-2)*.348))
})
test('neither phase can repeat the last move for any distance band',()=>{
 for(let phase of [1,2])for(const d of [2.4,6.1,13.2]){
   const f=new Fight(0,12344);f.phase=phase
   move(f.h,plus(f.b,dir(f.b.yaw),d))
   assert.equal(f.choose(),'rush')
   for(const last of ['rush','jump','pair','fan']){
     f.b.last=last
     for(let j=0;j<90;j++)assert.notEqual(f.choose(),last)
   }
 }
})
test('the knifeman earns the flank bonus and the treasurer cannot seal beyond eight metres',()=>{
 const attack=(id,meters,back)=>{
   const f=new Fight(id);move(f.b,point(0,0));move(f.h,point(0,meters))
   f.b.yaw=back?PI:0;f.h.yaw=PI
   f.strike('heavy');return f
 }
 assert(attack(1,3,true).score.dmg>attack(1,3,false).score.dmg)
 assert.equal(attack(2,8,false).h.seals,1)
 assert.equal(attack(2,8.001,false).h.seals,0)
})


test('landing at the tower nudges a hero below Push gradually without a snap or a hit',()=>{
 for(const z of [-12.7,-11,-10,-8.3]){
   const f=new Fight(0)
   move(f.h,point(0,z))
   f.bossHit(MAX_HP*.5)
   let jump=0
   while(f.b.state==='bell'){
     const last=pos(f.h)
     f.tick()
     jump=Math.max(jump,dist(f.h,last))
   }
   assert(jump<.16,'largest displacement per tick '+jump)
   near(dist(f.h,f.b),2.55)
   assert.equal(f.h.hp,150)
 }
})

test('rolling sideways on open ground never has a gap between immunity and leaving a locked circle',()=>{
 for(let id=0;id<3;id++)for(const side of [-1,1])for(let delay=0;delay<78;delay++){
   const f=new Fight(id)
   f.input.heading=angle(f.h,f.b)
   f.jump(false)
   until(f,()=>f.b.locked)
   const target=pos(f.b.target)
   for(let j=0;j<delay;j++)f.tick()
   f.input.x=side
   f.press('roll')
   f.tick()
   f.input.x=0
   until(f,()=>f.b.slammed)
   assert.equal(f.h.hp,f.h.c.hp,'hero '+id+', side '+side+', delay '+delay+' ticks')
   assert.ok(f.h.inv>0||dist(f.h,target)>3)
 }
})
test('roll displacement, duration and cost are preserved through the settling frames',()=>{
 for(let id=0;id<3;id++){
   const f=new Fight(id),start=pos(f.h)
   f.input.x=1;f.press('roll');f.tick()
   f.input.x=0
   assert.equal(f.h.duration,.56)
   assert.equal(f.h.sp,75)
   play(f,.35)
   assert.ok(f.h.inv<1e-5)
   assert.ok(dist(start,f.h)>3)
   until(f,()=>f.h.state==='idle')
   near(dist(f.h,start),f.h.c.roll)
   assert.equal(f.h.sp,75)
 }
})
