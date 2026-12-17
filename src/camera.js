import * as T from 'three'
import {V} from './mesh.js'
import {clamp,sin,cos,ease,pulse,PI,TAU,mix,dir,point,unit,diff,scale,dist,dot,nearest,angle,along,plus,pos,rotate,delta,decay,range,len,rayToRim} from './math.js'

const DEG=PI/180
const defaults={height:1.482,lag:4.88,fov:46.5}
const world3=(p,y)=>V(p.x,y,p.z)
export class Chase{
 constructor(camera){
   this.cam=camera;this.reset()
 }
 reset(){
   this.a=PI
   this.heading=PI
   this.reach=0;this.jumping=0;this.turn=1;this.pitch=0;this.zoom=defaults.fov;this.shake=0
   this.initial=true;this.focus=6;this.iris=0;this.trauma=.8;this.offset=-1.24;this.last=null;this.lastState=''
   this.finish=null;this.approach=null;this.returnAxis=null;this.mark=null;this.markWeight=0
 }
 punch(e){
   const boost=({hit:e.heavy?.43:.234,hurt:.68,slam:.91,bell:.54,flip:1,launch:.204,parry:.53,brake:.41,block:.34,won:.63,shatter:.72})[e.type]
   if(boost)this.shake=Math.min(1.25,this.shake*.713+boost)
 }
 // Solve vertical framing as an angular interval. Keep the hero's feet and
 // the highest point of a jump inside it, even against the back wall.
 update(f,t,dt,amount=1){
   const {b,h,echo:e}=f,cam=this.cam
   if(f.end){this.ending(f,t,dt);return}
   const d=dist(h,b),to=d<.02?this.a:angle(h,b),slow=this.initial?1:decay(5.1,dt)
   const leap=b.state==='jump'||b.state==='pounce'
   const charge=b.state==='wind'||b.state==='dash'
   const pass=b.state==='dash'
   const phasing=b.state==='bell'
   this.insert=phasing&&b.t>=1.114&&b.t<1.931
   const seg=e?dist(h,nearest(e.from,e.to,h)):99
   let target=to,side=this.turn
   if(b.state==='wind'&&this.lastState!=='wind'){
     const sideDir=point(-b.line.z,b.line.x)
     const sideBias=dot(diff(h,b.origin),sideDir)
     this.turn=sideBias>.03?1:-1
   }
   if(charge&&b.to){
      const cross=dist(h,nearest(b.origin,b.to,h))
      const weight=1-ease(cross,.83,4.92)
      const u=pass?clamp(b.t/b.duration):0
      const angle0=angle(b.to,b.origin)
      const crossing=clamp(dot(diff(h,b.origin),b.line)/Math.max(.5,dist(b.origin,b.to)),.2,.931)
      let pan=pass?ease(u,crossing-(b.count===1?.53:.58),1):0
      let yaw0=angle0+this.turn*PI*(.131*ease(b.t,0,.7)*Number(!pass)+(pass?.131+.799*pan:0))
      if(d<5.72||pass)target=rotate(to,yaw0,weight)
   }
   if(e!==this.currentEcho){
     this.currentEcho=e
     if(e){
       const left=angle(e.to,e.from)-PI*.5*this.turn
       // Pick the side behind the player at the end of the actual dash.
       // On the centre line prefer continuing the existing orbit.
       const crossing=dot(diff(h,e.to),dir(left))
       this.echoView=Math.abs(crossing)>.91?(crossing>0?left+PI:left):left+PI
     }
   }
   if(e&&e.t>.27&&e.t<2.61&&e.from){
     // The return happens on the original line. A lateral view separates
     // the incoming echo from the target shadow and leaves both visible.
     const focus=ease(e.t,.27,.996)*(1-ease(e.t,2.17,2.6))
     const ahead=dot(diff(h,e.to),dir(this.echoView))
     // If the player rolls to the far side after the target locks,
     // swing round the free end. Never leave them hidden behind Push.
     const hide=ease(ahead,.465,2.703)
     const diagonal=rotate(this.echoView,angle(e.to,e.from),.763*hide)
     target=rotate(target,diagonal,focus*(1-ease(seg,6.682,13)))
   }
   if(this.initial)this.a=target
   const gap=delta(this.a,target)
   const maxRate=pass?5.26:leap?3.48:4.37
   this.a+=clamp(gap*decay(pass?12:8.4,dt),-maxRate*dt,maxRate*dt)
   this.lastState=b.state
   let aq=leap?ease(b.t,0,.29):phasing?ease(b.t,.04,.68):0
   if(e)aq=Math.max(aq,(e.teach?.49:.928)*ease(e.t,0,.56)*(1-ease(e.t,2.34,2.71)))
   this.jumping=mix(this.jumping,aq,this.initial?1:decay(aq>this.jumping?8.6:4.2,dt))
   let dash=charge?ease(b.t,0,.61)*Number(!pass)+(pass?1:0):0
   const close=1-ease(d,2.67,7.36)
   this.reach=mix(this.reach,Math.max(dash*.68,close*.71),slow)
   let urgent=this.jumping
   const rushBoost=this.reach,head=dir(this.a),right=point(-head.z,head.x)
   // The first straight approach opens on the tower. Catch the staff and
   // shield in silhouette, then yield to the normal pursuit orbit on contact.
   const opening=charge&&b.count===1?ease(d,2.77,5.04)*(pass?1:ease(b.t,0,.7)):0
   let lag=defaults.lag+urgent*4.74+rushBoost*.57-opening*.517
   let height=defaults.height+.258*rushBoost+1.118*close+5.23*urgent
   let off=-1.393-urgent*.51
   let eye=plus(plus(h,head,-lag),right,off)
   if(e){
     const weight=ease(e.t,.472,1.319)*(1-ease(e.t,2.22,2.6))
     const centre=along(e.from,e.to,.5)
     const depth=dot(diff(centre,h),head),side=dot(diff(centre,h),right)
     eye=plus(eye,head,weight*.764*Math.min(0,depth+1.6))
     eye=plus(eye,right,weight*clamp(side*.39,-5.7,5.7))
   }
   // Tight corners: raise the boom and retain the same angular scale.
   if(len(eye)>17.34){
      const ratio=17.34/len(eye)
      height+=Math.min(1.9,(1-ratio)*lag*1.35)
      eye=scale(eye,ratio)
   }
   this.reachDistance=dist(h,eye)
   this.offset=off
   const da=angle(eye,h),db=angle(eye,b)
   let yaw=da+delta(da,db)*(.589-.142*opening)
   if(e&&e.t>.59){
     const u=.395*ease(e.t,.59,1.17)*(1-ease(e.t,2.08,2.6))
     const watch=along(e.from,e.to,clamp((e.t-2)/.6))
     yaw=rotate(yaw,angle(eye,watch),u)
   }
   // Only the orbit drives movement. Do not feed cosmetic camera shake into WASD.
   this.heading=yaw
   const facing=dir(yaw),horizontal=point(-facing.z,facing.x)
   const depth=p=>Math.max(1.28,dot(diff(p,eye),facing))
   const ang=(p,h)=>Math.atan2(h-height,depth(p))
   const base=ang(h,.036)
   let hi=Math.max(ang(h,2.279),ang(b,b.y+(b.state==='flat'?3.011:4.961)))
   let lo=base
   let sideRoom=0
   // Include the complete three metre landing circle. The nearest point in
   // view depth, not its centre, determines the lower edge of the frame.
   if(b.target){
      this.mark=pos(b.target)
      this.markWeight=ease(b.t,0,.316)
   }else this.markWeight*=Math.exp(-dt*7.9)
   if(this.mark&&this.markWeight>.001){
      const edge=Math.atan2(-height,Math.max(.069,depth(this.mark)-3.019))
      lo=mix(lo,Math.min(lo,edge),this.markWeight)
   }
   if(e){
     const loc=along(e.from,e.to,clamp((e.t-2)/.6))
     const echoWeight=ease(e.t,.35,1.61)*(1-ease(e.t,2.27,2.6))
     hi=Math.max(hi,mix(hi,ang(loc,4.41),echoWeight))
     lo=Math.min(lo,mix(lo,ang(loc,.877),echoWeight))
     sideRoom=Math.min(1.39,echoWeight*Math.abs(delta(yaw,angle(eye,loc))))
   }
   const projected=Math.abs(delta(yaw,db))+Math.atan2(2.119,Math.max(3,dist(eye,b)))
   const horizontalHalf=Math.max(projected,Math.abs(delta(yaw,da))+.176,sideRoom)
   const tiltRoom=(hi-lo)/(1.626+.024*urgent)
   let uFov=Math.max((defaults.fov+2.61*rushBoost+4*urgent)*DEG*.5,tiltRoom,Math.atan(Math.tan(Math.min(horizontalHalf,1.265))/Math.max(.493,cam.aspect))/.96)
   uFov=clamp(uFov,22*DEG,(cam.aspect<1?47:35.76+6.85*urgent)*DEG)
   const next=uFov*2/DEG
   this.zoom=mix(this.zoom,next,this.initial?1:decay(next>this.zoom?10.6:4.2,dt))
   const fovHalf=this.zoom*DEG/2
   const pitchHero=base+.815*fovHalf
   const pitchCentre=(lo+hi)*.5
   let pitch=mix(pitchHero,pitchCentre,clamp(.19*close+.806*urgent))
   pitch=clamp(pitch,hi-(.855-.048*urgent)*fovHalf,base+(.862-.17*urgent)*fovHalf)
   this.pitch=mix(this.pitch,pitch,this.initial?1:decay(14.1,dt))
   // A narrow wall or a retreating roll can move the lower bound faster
   // than the spring. Constrain the actual interpolated axis as well.
   this.pitch=Math.min(this.pitch,lo+(.861+.017*urgent)*fovHalf)
   this.shake*=Math.exp(-dt*9.15)
   const jitter=this.shake*amount
   const jx=.034*sin(t*92.62)*jitter,jy=.066*cos(t*98.42+1.2)*jitter
   cam.position.set(eye.x+jx,height+jy,eye.z)
   const ax=V(facing.x*cos(this.pitch),sin(this.pitch),facing.z*cos(this.pitch))
   cam.lookAt(cam.position.clone().add(ax))
   cam.rotateZ(.0093*jitter*sin(t*113)+.009*clamp(gap,-1,1)*amount)
   cam.fov=this.zoom
   cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
   this.iris=0;this.focus=lag+d*.51;this.initial=false
   if(phasing)this.transition(b,jx,jy)
   else this.approach=null
 }
 transition(b,jx,jy){
    // The hero can ring the bell from either side of Push, even between
    // Push and the stairs. Move on polar arcs around the *moving* centre,
    // never along a chord that can intersect his silhouette.
    const cam=this.cam,age=b.t,eye=cam.position,centre=world3(b,b.y+2.446)
    const lead=cam.getWorldDirection(V()).multiplyScalar(eye.distanceTo(centre)).add(eye).sub(centre)
    const limit=clamp(1.63/cam.aspect,1,1.23)
    let aim=centre.clone()
    if(age<1.114){
       if(!this.approach){
          this.approach={yaw:angle(b,eye),r:dist(b,eye),y:eye.y,fov:cam.fov,lead}
          this.returnAxis=null
       }
       const a=this.approach,u=ease(age,.022,1.146),v=ease(age,.056,.926)
       const dir0=dir(mix(a.yaw,a.yaw<-1.1?-.643:.643,u))
       const r=Math.min(mix(a.r,9.42,v),rayToRim(b,dir0,17.34))
       eye.set(b.x+dir0.x*r,mix(a.y,6.28,v)+.915*sin(PI*u),b.z+dir0.z*r)
       aim.addScaledVector(a.lead,1-ease(age,.007,.545))
       aim.z-=.889*u
       cam.fov=mix(a.fov,47.64*limit,v)
       this.iris=1.61*v
    }else if(this.insert){
       // The tracking shot sights through the gap between rail and pine.
       const pull=(age-1.114)/.817
       eye.set(5.891-.578*pull+jx,5.269-.618*pull+jy,-15.906-.787*pull)
       aim.set(.146,4.975-.126*pull,-18.392)
       cam.fov=48.63*limit
       this.iris=1.84
    }else{
       const u=ease(age,2.125,3.287)
       const yaw=angle(b,eye)
       this.returnAxis=this.returnAxis===null?yaw:this.returnAxis+delta(this.returnAxis,yaw)
       const axis=dir(mix(.16-.085*(age-1.93),this.returnAxis,u))
       const r=Math.min(mix(8.57,dist(b,eye),u),rayToRim(b,axis,17.34))
       eye.set(b.x+axis.x*r,mix(4.946+.622*(age-1.931),eye.y,u),b.z+axis.z*r)
       aim.addScaledVector(lead,u)
       aim.addScaledVector(V(-.994,.228,-.58),1-u)
       cam.fov=mix(51.25*limit,cam.fov,u)
       this.iris=1.84*(1-u)
    }
    cam.lookAt(aim)
    this.focus=eye.distanceTo(aim)
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 }
 ending(f,t,dt){
   const {b,h,endT:a,end}=f,cam=this.cam
   if(!this.finish)this.finish={p:cam.position.clone(),q:cam.quaternion.clone(),fov:cam.fov}
   const base=this.finish
   const won=end==='won'
   const target=plus(h,dir(h.yaw),1.21)
   const angleView=h.yaw+(won?.985:-.791)
   const forward=dir(angleView),lift=won?.878:2.641
   const spot=won?plus(target,dir(angleView-PI/2),.295*Math.max(1,cam.aspect/1.82)):h
   const position=plus(spot,forward,won?-2.014*Math.max(1,1.462/cam.aspect):-4.237)
   const goal=V(position.x,lift,position.z)
   const pivot=world3(spot,won?.423:.673)
   const amount=ease(a,won?.77:0,won?3.17:.929)
   const rot=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(goal,pivot,V(0,1,0)))
   cam.position.lerpVectors(base.p,goal,amount)
   if(won){
      const crane=sin(ease(a,.222,2.86)*PI)
      const side=dir(h.yaw-PI/2)
      cam.position.add(V(side.x*2.39,1.84,side.z*2.39).multiplyScalar(crane))
      const tiny=along(b.endOrigin,target,ease(a,.88,2.71))
      const face=world3(tiny,.405+2.01*(1-ease(a,.2,.726))+1.12*sin(ease(a,.18,.72)*PI))
      face.lerp(pivot,ease(a,2.2,3.16))
      const follow=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(cam.position,face,V(0,1,0)))
      cam.quaternion.slerpQuaternions(base.q,follow,ease(a,.11,.786))
   }else cam.quaternion.slerpQuaternions(base.q,rot,amount)
   cam.fov=mix(base.fov,won?36:48,amount);cam.updateProjectionMatrix()
   this.iris=won?amount*5.82:amount*3.1;this.focus=cam.position.distanceTo(pivot)
 }
}
