import {loadRelics} from '../src/relics.js'
import {Human} from '../src/human.js'
import {Weather} from '../src/weather.js'
import {Temple} from '../src/temple.js'
import {Stage} from '../src/stage.js'
import {Snow} from '../src/snow.js'
import {Push} from '../src/push.js'
import {Fight} from '../src/fight.js'
import {V} from '../src/mesh.js'
import {shared} from '../src/surface.js'
import * as T from 'three'
const stage=window.st=new Stage(document.querySelector('canvas'))
await stage.load()
await loadRelics()
const heroes=window.heroes=[]
const floor=new Snow(stage.world),boss=window.boss=new Push(stage.world)
const sim=new Fight()
let temple,weather
stage.resize(innerWidth,innerHeight,2,true)
window.show=(q={})=>{
  const {pos=[0,2.31,9.25],at=[0,2.68,0],fov=41,b={},t=2.3,lens={},fog=.0153,env=.285,sun=1.95,hemi=.843,rim=.834}=q
  const p={t,look:.055,mode:'idle',x:0,z:0,...b}
  boss.height=stage.pixH;boss.pose(p)
  sim.b={...sim.b,...p};floor.update(sim)
  boss.root.visible=q.boss!==false
  for(const hero of heroes)if(hero)hero.root.visible=false
  for(const m of q.people||[]){
    let id=m.id||0
    const hero=heroes[id]||=new Human(stage.world,id)
    hero.pose({t,still:true,...m})
    if(m.cape===false)hero.mantle.visible=false;else hero.mantle.visible=true
    if(id===0){sim.h.x=hero.root.position.x;sim.h.z=hero.root.position.z;floor.update(sim)}
  }
  stage.cam.position.set(...pos);stage.cam.lookAt(...at);stage.cam.fov=fov;stage.cam.updateProjectionMatrix()
  stage.world.fog.density=fog;stage.world.environmentIntensity=env;stage.sun.intensity=sun;stage.hemi.intensity=hemi;stage.rim.intensity=rim
  if(q.arena){temple||=new Temple(stage.world);temple.root.visible=true;temple.update(t,q.open||0);weather||=new Weather(temple.root,temple.c);weather.update(t,.016,stage.pixH,q.storm||0)}else if(temple)temple.root.visible=false
  stage.lens.quality=q.ao??2;stage.r.shadowMap.enabled=q.shadow??true
  stage.draw(t,{focus:5,iris:0,exposure:1.04,desat:.1,vignette:.39,bloom:.18,...lens})
  return stage.r.info.render
}
window.show()
window.ready=true
