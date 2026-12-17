import {cameraCut} from './daylight.js'
import {Sunprint} from './sunprint.js'
import {Stage} from './stage.js'
import {Snow} from './snow.js'
import {Weather} from './weather.js'
import {FX} from './effects.js'
import {Push} from './push.js'
import {Human} from './human.js'
import {Temple} from './temple.js'
import {loadRelics} from './relics.js'
import {Duel} from './duel.js'

export class World{
 constructor(canvas){
    this.stage=new Stage(canvas)
 }
 async load(fn=()=>{}){
    const stage=this.stage
    const next=async t=>{fn(t);await new Promise(resolve=>requestAnimationFrame(resolve))}
    await stage.load(t=>fn(.04+t*.442))
    await loadRelics()
    const root=stage.world
    this.floor=new Snow(root)
    await next(.534)
    this.boss=new Push(root)
    stage.lens.moving=this.boss.body
    this.ghost=new Push(root,true)
    this.ghost.root.visible=false
    await next(.612)
    this.temple=new Temple(root)
    this.weather=new Weather(root,this.temple.c)
    stage.lens.air.mist=this.weather.mist
    cameraCut([this.temple.root,this.weather.root])
    stage.print=new Sunprint(stage,this.temple)
    await next(.776)
    this.heroes=[]
    for(let i=0;i<3;i++){
      const hero=new Human(root,i)
      hero.root.visible=false;this.heroes.push(hero)
      await next(.794+i*.041)
    }
    this.fx=new FX(stage)
    this.fx.reset()
 }
 // Warm both character and special-effect materials behind the loading screen.
 // This stays independent of player progress, the audio stream and the RNG of a run.
 prime(){
    const d=this.start(1),{f}=d
    const {fx,heroes,ghost,boss}=this
    d.tick(0)
    fx.event({type:'paper',x:1.55,z:4.7},f,heroes[1])
    fx.event({type:'hit',x:.12,z:2},f)
    fx.p.advance(.034)
    for(const o of [...fx.seals,...fx.needles,fx.wraps])o.visible=true
    const r=fx.ribbons[0]
    r.add(boss.root.position,heroes[1].root.position,0)
    r.add(heroes[1].root.position,heroes[1].chest.position,.03)
    r.update(.03)
    for(const h of heroes){
       h.root.visible=true;h.cup.visible=true
       for(const item of [...h.glow,...h.jewels])item.visible=true
    }
    ghost.pose({x:-2.2,z:-1})
    boss.letter.visible=true
    d.draw()
    fx.reset()
 }
 start(id,seed=28){return this.duel=new Duel(this,id,seed)}
}
