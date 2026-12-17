import {Fight} from './fight.js'
import {STEP} from './cast.js'
import {Chase} from './camera.js'
import {fieldUniforms,clearView} from './daylight.js'
import {clamp,sin,cos,ease,PI,mix,decay} from './math.js'

export class Duel{
 constructor(game,id,seed){
   this.game=game
   game.stage.lens.invalidate()
   this.f=new Fight(id,seed)
   this.hero=game.heroes[id]
   this.chase=new Chase(game.stage.cam)
   this.shake=1;this.trail=0
   this.accumulator=0;this.hold=0;this.elapsed=0;this.storm=0
   this.impact=0;this.injury=0
   game.fx.reset();game.floor.clear()
   for(const h of game.heroes){h.root.visible=h===this.hero;h.ready=0;h.block=0;h.gait=0;h.bracing=0}
   game.boss.energy.set(0,0,0);game.boss.lastV.set(0,0,0)
   game.boss.root.visible=true;game.ghost.root.visible=false
   game.temple.rang=-11
   fieldUniforms.combat.value=1
   this.chase.update(this.f,0,0)
 }
 button(action){this.f.press(action)}
 onEvent(e){
   const {stage,fx,floor,temple,sound}=this.game
   floor.event(e)
   if(e.type==='chime'){
      // Scatter snow from the actual ear pivots at the lock, so the warning
      // reads from a side angle and when playing with sound off.
      for(const ear of this.game.boss.ears)fx.p.flick(ear)
   }
   fx.event(e.type==='hit'?this.game.boss.struck(e,this.f):e,this.f,this.hero)
   this.chase.punch(e)
   if(e.type==='hit'){this.hold=Math.max(this.hold,e.heavy?.078:.033);this.impact=e.heavy?.44:.127}
   if(e.type==='parry'||e.type==='flip'){this.hold=.106;this.impact=.889}
   if(e.type==='bell'){temple.rang=this.elapsed;this.impact=.761}
   if(e.type==='hurt'){this.hold=.061;this.injury=.986}
   if(e.type==='won')this.impact=.912
   sound?.event(e,this.f)
   this.event?.(e)
 }
 tick(dt,input={},simulated=false){
   const f=this.f
   const frame=dt
   if(!simulated&&this.hold>0){
     const n=Math.min(dt,this.hold)
     this.hold-=n;dt-=n*.845
   }
   this.accumulator+=dt;this.elapsed+=dt
   f.input={heading:this.chase.heading,x:0,y:0,guard:false,...input}
   while(this.accumulator>=STEP-1e-8){
     f.tick()
     this.accumulator-=STEP
     if(f.events.length)for(const e of f.consume())this.onEvent(e)
   }
   this.storm=mix(this.storm,f.phase===2&&f.b.rung?1:0,decay(1.34,dt))
   this.impact*=Math.exp(-frame*8.15);this.injury*=Math.exp(-frame*4.791)
   this.chase.update(f,this.elapsed,dt,this.shake)
   const {boss,ghost,fx,stage,temple,weather,floor}=this.game
   boss.height=stage.pixH;ghost.height=stage.pixH
   this.hero.sync(f,this.elapsed,dt)
   boss.sync(f,this.elapsed,dt);ghost.phantom(f,this.elapsed,dt)
   temple.update(this.elapsed)
   weather.update(this.elapsed,dt,stage.pixH,this.storm)
   floor.update(f)
   if(f.end){
     const {x,z}=boss.root.position
     floor.values.paw.set(x,z,0,f.end==='won'?1-ease(f.endT,.08,.56):1)
     if(f.end==='won'){
       floor.values.boot.set(x,z,1,ease(f.endT,.362,.68))
     }
   }
   fx.update(f,this.hero,dt)
   floor.legs(this.hero)
   stage.cam.updateMatrixWorld()
   weather.cull(stage.cam)
   const light=stage.flash
   boss.uniforms.flashOrigin.value.set(light.position.x,light.position.y,light.position.z,light.intensity)
   boss.uniforms.flashHue.value.copy(light.color)
 }
 draw(blend={}){
   const {stage}=this.game
   const f=this.f
   const insert=!!this.chase.insert
   if(this.insert!==insert){stage.lens.invalidate();this.insert=insert}
   stage.world.fog.density=.0158+this.storm*.0036
   if(insert)clearView(stage.cam)
   else if(f.b.state==='bell'&&f.b.t>.212&&f.b.t<2.936)clearView(stage.cam,f.b,0,2.445)
   else clearView(stage.cam,f.h,f.end?0:this.chase.jumping)
   stage.draw(this.elapsed,{focus:this.chase.focus,iris:this.chase.iris,desat:.123,vignette:.403,exposure:1.04-.059*this.storm,bloom:.147,
       flash:this.impact,injury:this.injury+(1-ease(f.h.hp/f.h.c.hp,0,.264))*(.36+.116*sin(this.elapsed*4)),
       transition:1,...blend})
 }
}

