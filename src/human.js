import * as T from 'three'
import {CAST} from './cast.js'
import {PI,TAU,sin,cos,ease,rollArc,pulse,clamp,mix,dir,angle,dist,plus,along,decay} from './math.js'
import {V,col,mesh,group,orb,rod,ring,cord,cyl,box,loft,bake} from './mesh.js'
import {plume,collar,tresses} from './tassels.js'
import * as tailor from './tailor.js'
import {relic} from './relics.js'
import {std,surf,basic,glow} from './surface.js'

const sides=[-1,1]
const localZ=V(0,0,1),localX=V(1,0,0),basis=new T.Matrix4()
function orient(o,a,b,twist){
 const y=V().subVectors(a,b).normalize(),x=V().crossVectors(y,twist)
 if(x.lengthSq()<1e-4)x.crossVectors(y,localX)
 x.normalize()
 const z=V().crossVectors(x,y).normalize()
 o.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z))
 o.position.copy(a)
}
function solve(pair,base,target,bend,l1,l2,legs=false){
 const step=V().subVectors(target,base)
 const d=clamp(step.length(),Math.abs(l1-l2)+.04,l1+l2-.001)
 step.normalize()
 const end=step.clone().multiplyScalar(d).add(base)
 const h=(l1*l1-l2*l2+d*d)/(2*d)
 const out=bend.addScaledVector(step,-bend.dot(step)).normalize()
 const elbow=base.clone().addScaledVector(step,h).addScaledVector(out,Math.sqrt(Math.max(0,l1*l1-h*h)))
 orient(pair.upper,base,elbow,legs?out:localZ)
 orient(pair.lower,elbow,end,legs?out:localZ)
 pair.tip.position.copy(end)
 return end
}
// The planted interval advances exactly as far in local space as the hips
// travel in world space. A cubic recovery eases through the toe-off.
function traverseStep(phi,period,gait){
 const x=Math.atan2(-sin(phi),-cos(phi))
 const a=Math.abs(x),half=PI*(.554-.188*gait)
 const u=clamp((a-half)/(PI-half))
 const offset=a<=half?a:half*(1-u*u*(3-2*u))+(PI-half)*u*(1-u)*(1-u)
 const lift=Math.pow(sin(PI*u*.5),1.36)
 return [-Math.sign(x)*offset/period,lift*(.143+.088*gait),lift*(x<0?-.26+.51*u:1.021-.77*u)]
}
const localY=V(0,1,0)
function steerGrip(q,axis,goal,k){
 if(k<=0)return
 const now=axis.clone().applyQuaternion(q)
 const turn=new T.Quaternion().setFromUnitVectors(now,goal.normalize()).multiply(q)
 q.slerp(turn,k)
}
// Use the lowest supporting point of the rigid parts during a tumble. The
// swivel axis changes with input, so a single fixed-height roll clips armour.
function contactFit(h,y,size){
 h.root.updateWorldMatrix(true,true)
 let min=Infinity
 for(const o of h.contacts){
   const f=o.matrixWorld.elements
   const g=o.geometry,att=g.attributes.position
   if(!g.boundingSphere)g.computeBoundingSphere()
   const {center:c,radius:r}=g.boundingSphere
   const k=f[1],l=f[5],m=f[9],b=f[13]
   if(k*c.x+l*c.y+m*c.z+b-r*Math.hypot(k,l,m)>min)continue
   const v=att.array
   for(let i=0;i<v.length;i+=3){
      const d=k*v[i]+l*v[i+1]+m*v[i+2]+b
      if(d<min)min=d
   }
 }
 return (y-min)/size
}

const poses=[
  // Wrist centres in torso space. Angles describe the held item's local axes.
  [[-.425,.213,.254,.32,.085,.342],[.374,.283,.399,.017,.463,-.055]],
  [[-.382,.11,.292,1.08,-.13,.77],[.385,.145,.284,1.36,.41,-.741]],
  [[-.431,.206,.323,.119,-.042,.212],[.372,.177,.177,.557,.36,-.31]]
]
// The rear face carries the synchronised dial and shows a stored parry even
// in the over-the-shoulder view, where the safe's handle faces the enemy.
function vaultInterior(h,k,light){
  const guard=group(h.shield),drive=group(h.wheel)
  const disc=(p,m,r,z,d,n=56)=>{
     const o=cyl(p,m,0,0,z,r,r,d,n)
     o.rotation.x=-PI/2
  }
  disc(guard,k.iron,.411,-.065,.008)
  disc(guard,k.scale,.273,-.071,.012)
  for(const [r,z,d,m] of [[.462,-.055,.009,k.trim],[.415,-.062,.015,k.gold],[.384,-.068,.005,k.pale],
    [.293,-.071,.008,k.trim],[.259,-.076,.007,k.ridge],[.143,-.081,.014,k.trim],[.103,-.081,.006,k.gold]]){
    ring(guard,m,0,0,z,r,d,52,5)
  }
  for(let i=0;i<48;i++){
    const a=TAU*i/48,major=i%4===0
    const radius=major?.344:.361
    box(guard,major?k.pale:k.trim,sin(a)*radius,cos(a)*radius,-.071,major?.012:.006,major?.066:.032,.007).rotation.z=-a
    if(major){
       orb(guard,k.ridge,.437*sin(a),.437*cos(a),-.065,.017,.017,.012,8)
       const t=a+PI/12
       box(guard,k.trim,.333*sin(t),.333*cos(t),-.073,.023,.023,.01).rotation.z=PI/4-t
    }
  }
  for(const side of sides){
    for(const sy of sides){
       box(guard,k.strap,side*.174,sy*.176,-.081,.069,.118,.023,.007).rotation.z=.22*sy*side
       box(guard,k.gold,side*.172,sy*.143,-.098,.089,.023,.044,.008)
       orb(guard,k.ridge,side*.167,sy*.204,-.096,.013,.013,.011,7)
    }
  }
  for(let i=0;i<6;i++){
     const a=TAU*i/6
     box(drive,k.gold,.225*sin(a),.225*cos(a),-.08,.022,.038,.008).rotation.z=PI/4-a
  }
  // An asymmetrical zero marker makes a one-sixth turn legible.
  const mark=group(drive)
  mark.rotation.z=.523599
  box(mark,k.pale,0,.33,-.086,.034,.121,.013,.005)
  box(mark,k.enamel,0,.327,-.097,.052,.052,.014,.006).rotation.z=PI/4
  bake(guard,{worldUV:2.55,shadows:false})
  bake(drive,{worldUV:2.55,shadows:false})
  h.glow.push(ring(h.shield,light,0,0,-.078,.390,.0055,54,5))
  const jewel=box(h.wheel,light,-.164,.284,-.11,.031,.031,.013)
  jewel.rotation.z=PI*5/12
  h.glow.push(jewel)
}
export class Human{
 constructor(parent,id){
  this.id=id;this.k=tailor.palette(id)
  const k=this.k,root=this.root=group(parent)
  this.rollRig=group(root)
  this.hips=group(this.rollRig)
  this.chest=group(this.hips)
  this.gorget=group(this.chest,0,.554,0)
  this.helmet=group(this.gorget,0,.019,0)
  this.gorget.scale.setScalar(1.046)
  tailor.torso(group(this.chest),k)
  tailor.head(this.helmet,k)
  tailor.waist(group(this.hips),k)
  this.uniforms={pressure:{value:0},speed:{value:0},stride:{value:0},roll:{value:0},turning:{value:0}}
  if(id===0){plume(this.helmet,this.uniforms);collar(this.chest,this.uniforms,id)}
  if(id===1)collar(this.chest,this.uniforms,id)
  if(id===2)tresses(this.helmet,this.uniforms)
  this.mantle=tailor.mantle(this.chest,id,this.uniforms)
  this.skirts=tailor.mantle(this.hips,id,this.uniforms,true)
  this.arms=[];this.legs=[]
  this.weapons=[];this.jewels=[];this.glow=[]
  for(const s of sides){
    const arm={upper:group(this.chest),lower:group(this.chest),tip:group(this.chest),pauldron:group(this.chest)}
    tailor.arm(arm.upper,k)
    tailor.arm(arm.lower,k,true)
    tailor.gauntlet(group(arm.tip),k,s)
    tailor.shoulder(arm.pauldron,k,s)
    this.arms.push(arm)
    const leg={upper:group(this.hips),lower:group(this.hips),tip:group(this.hips)}
    tailor.leg(leg.upper,k)
    tailor.leg(leg.lower,k,true)
    tailor.boot(leg.tip,k)
    this.legs.push(leg)
    const mount=group(arm.tip)
    this.weapons.push(mount)
    if(id===0&&s===1){
      this.shield=group(mount,0,.023,.129)
      this.shieldBody=relic(this.shield,'Vault')
      this.wheel=relic(this.shield,'Wheel')
      const gold=this.lit=glow(0xffbf73,2)
      vaultInterior(this,k,gold)
      const glowBand=ring(this.shield,gold,0,0,.055,.366,.007,52)
      this.glow.push(glowBand)
      for(let j=0;j<6;j++){
        const a=TAU*j/6
        this.glow.push(orb(this.wheel,gold,.265*sin(a),.265*cos(a),.172,.017,.017,.012,8))
      }
    }else if(id===0)relic(mount,'Mace',0,0,0,1.086)
    if(id===1){
      const o=relic(mount,'Shard',0,0,0,1.095)
      if(s>0)o.rotation.y=PI
    }
    if(id===2&&s===-1){
      relic(mount,'Staff',0,.055,0,1.05)
      this.coinRig=group(mount,0,1.159,.006)
      for(let i=0;i<3;i++){
        const coin=group(this.coinRig)
        const m=surf('iron',0xf3bd59,{rough:.24,metal:.75,env:1.75})
        ring(coin,m,0,0,0,.063,.024,21,6)
        ring(coin,glow(0xffb93c,1.58),0,0,.017,.069,.0057,24)
        this.jewels.push(coin)
      }
    }
  }
  this.cup=group(this.arms[0].tip)
  const brass=surf('iron',0xb08a4d)
  loft(this.cup,brass,[[-.072,0],[-.068,.057],[.08,.079],[.089,.081],[.087,.068],[.063,.059],[.062,0]],28)
  ring(this.cup,brass,-.071,.01,0,.052,.009)
  this.cup.visible=false
  this.ready=0;this.block=0;this.charge=0;this.gait=0
  this.scale=[1.036,.972,.978][id]
  this.tip=V()
  this.contacts=[]
  const parts=[this.helmet,...this.legs.flatMap(l=>[l.lower,l.tip]),...this.arms.flatMap(l=>[l.tip,l.lower,l.pauldron]),this.chest.children[1],this.hips.children[1]]
  for(const p of parts)p.traverse(o=>{if(o.isMesh)this.contacts.push(o)})
  this.pose({t:.4})
 }
 pose(a={},dt=.016){
   let {x=0,z=0,y=0,yaw=0,t=0,state='idle',u=0,id=this.id,vel={x:0,z:0},guard=false,charge=false,stride=0,moveDir=dir(yaw),
     combo=0,hitAge=50,seals=0,pose=0,size=1,look=0,present=0,display=0,alert=0,still=false,alive=1}=a
   this.root.position.set(x,y,z);this.root.rotation.y=yaw
   this.root.scale.setScalar(this.scale*size)
   this.root.visible=true
   const aim=dir(yaw)
   const vx=(vel.x*aim.z-vel.z*aim.x)/5,vz=(vel.z*aim.z+vel.x*aim.x)/5
   const wish=state==='idle'?clamp(Math.hypot(vx,vz)):0
   this.gait=mix(this.gait,wish,still?1:decay(14,dt))
   const speed=this.gait,phase=stride
   const gait=clamp(speed/.409),norm=Math.max(.08,Math.hypot(vx,vz))
   const stepX=vx/norm,stepZ=vz/norm
   const heavy=id===0,slim=id===1,mage=id===2
   const attack=state==='light'||state==='heavy',power=state==='heavy'
   const dodge=state==='roll',dash=state==='blink',roll=dodge?ease(u,0,.216)*(1-ease(u,.774,1)):0
   const cast=state==='recall'?sin(PI*u):0,drink=state==='drink'?pulse(u,0,.46,1):0
   const stagger=state==='hurt'||state==='break'?sin(u*PI):0
   const down=state==='down'?ease(u,0,.17)*(1-ease(u,.54,1)):state==='dead'?ease(u,0,.49):0
   const hurt=Math.exp(-hitAge*12)
   const breath=sin(t*2.445+id),sway=sin(t*1.704+.3*id)
   const ready=this.ready=mix(this.ready,present,still?1:decay(6,dt))
   const block=this.block=mix(this.block,guard?1:0,still?1:decay(29,dt))
   const turn=this.charge=mix(this.charge,charge?1:0,still?1:decay(9,dt))
   const bracing=this.bracing=mix(this.bracing||0,alert,still?1:decay(16,dt))
   const brace=bracing*(1-ready)*(1-gait)*(1-down)*(1-roll)*(1-block)*(1-cast)*(1-drink)*(1-stagger)*(1-Number(attack))
   const hold=brace*(mage?1:.61)
   const hand=slim&&combo%2===1?1:-1
   let prep=0,cut=0,finish=0,arc=0,reach=0
   if(attack){
     const track=CAST[id][state],key=track[1]/track[0]
     const wind=power?.205:.186
     prep=ease(u,0,key-wind+.018)*(1-ease(u,key-wind,key+.016))
     cut=ease(u,key-wind,key-.004)*(1-ease(u,key+.083,1))
     reach=ease(u,key-.146,key-.018)*(1-ease(u,key+.066,key+.253))
     finish=ease(u,key-.026,key+.187)*(1-ease(u,key+.187,1))
     arc=ease(u,key-wind,key+wind)
   }
   const twist=hand*(prep*(power?1.014:.721)-cut*.275-finish*(power?.987:.671))
   const lean=heavy?.09:slim?.19:.061
   let pelvis=.937-.077*(1-ready)+.011*breath-.074*block-.074*prep-.074*cut+.021*finish-.041*stagger
   pelvis+=speed*(.057*Math.abs(sin(phase))-.054)-.28*roll-.159*dash-.627*down
   pelvis+=down*([.318,.284,.28][id]-(.86+.011*breath-.627))-.217*hold
   this.rollRig.position.y=pelvis
   const axis=V(moveDir.z*aim.z+moveDir.x*aim.x,0,-moveDir.x*aim.z+moveDir.z*aim.x).normalize()
   this.rollRig.quaternion.setFromAxisAngle(axis,dodge?TAU*rollArc(ease(u,.031,.982)):0)
   this.hips.rotation.set(.311*roll-.25*stagger-1.397*down,.096*sin(phase)*speed+twist*.243,.07*speed*cos(phase)+down*.087)
   const c=this.chest
   const readyLean=(lean+.024*breath)*(1-ready*.79)+display*(slim?.096:heavy?.033:-.019)
   c.rotation.order='YXZ'
   c.rotation.set(readyLean+speed*(.14*vz+.075)-.146*hold+roll*.699+cast*.13+.118*block-.239*prep+.321*cut-stagger*.321+.456*dash-.236*drink-.095*down,
    -(heavy?.3:slim?.32:-.245)*(1-ready*.81)-.14*speed*sin(phase)+twist*.798-.12*block+sway*.04-.221*hold+display*(heavy?-.146:slim?.239:-.138),
     -.108*vx*speed+.017*sway+hand*(.19*prep-.135*finish)+.086*hurt+.443*dash+.471*roll+.061*down)
   c.position.z=.044*cut
   const invChest=this.hips.quaternion.clone().multiply(c.quaternion).invert()
   const staff=mage?(1-ready)*(1-display)*(1-roll)*(1-drink)*(1-down):0
   const fold=axis.clone().multiplyScalar(axis.x<0?-1:1).applyQuaternion(invChest)
   this.gorget.rotation.set(-readyLean*.71-look*.25+roll*.759+.045*breath+.082*drink+.112*block,-c.rotation.y*.667-.034*sway+display*(heavy?-.093:slim?.18:-.125),-c.rotation.z*.43)
   this.uniforms.speed.value=speed;this.uniforms.stride.value=phase;this.uniforms.roll.value=roll
   this.uniforms.turning.value=twist-vx*speed
   this.uniforms.pressure.value=bracing*(1-ready)*(1-roll)*(1-down)
   this.cup.visible=state==='drink'
   if(heavy){
     this.wheel.rotation.z=turn*PI/3
     for(const g of this.glow)g.visible=charge
     this.lit.color.copy(col(0xffb949)).multiplyScalar(2.42+.82*sin(t*9))
   }
   if(mage)for(let j=0;j<3;j++){
     const coin=this.jewels[j],angle=t*2.48+j*TAU/3,r=.269+.047*sin(t*4+j)
     coin.position.set(sin(angle)*r,.047+.154*sin(angle*2),cos(angle)*r)
     coin.rotation.set(cos(angle)*.58,angle*2.2,sin(angle)*.63)
     coin.visible=j<seals
   }
   for(let j=0;j<2;j++){
    const s=sides[j]
    const g=phase+(j?PI:0),sine=sin(g)
    const [footstep,lift,flex]=traverseStep(g,guard?5.4:3.88,speed)
    const left=s===1
    const leg=this.legs[j]
    const start=V(s*.099,-.003,.005)
    let spread=heavy?.279:slim?.303:.262
    spread-=.088*ready-.349*hold
    spread=mix(spread,heavy?.144:.124,gait*(1-.41*Math.abs(stepX)))
    let x=s*(spread+.045*block+.043*cut)+footstep*stepX*gait
    let z=s*(.134+.106*hold)*(1-gait)*(1-ready*.59)+footstep*stepZ*gait+display*(heavy?.091:slim?-.214:.053)*s
    let y=.109-pelvis+lift*gait
    if(attack){
       const inside=s===hand
       z=mix(z,inside?.338:-.337,cut)
       y+=(inside?.059*prep:.08*finish)
    }
    if(display)x+=display*(heavy?.031*s:slim?.005:.056)
    if(dodge){
       x=mix(x,s*.164,roll)
       z=mix(z,.142+.081*s,roll)
       y=mix(y,-.339-.086*s,roll)
    }
    if(down){
       x=mix(x,s*.192,down)
       z=mix(z,.703+s*.087,down)
       y+=.026*down
    }
    if(dash){z+=s*.25;y+=j?.2:0}
    const stepTarget=V(x,y,z).applyQuaternion(this.hips.quaternion.clone().invert())
    solve(leg,start,stepTarget,V(s*(.374-.225*gait+.218*roll+.214*hold),0,1),.43,.414,true)
    leg.tip.quaternion.copy(this.hips.quaternion).invert()
    leg.tip.rotateY(s*(.226+.19*(1-ready)-.263*gait+.191*down+.188*hold)+vx*speed*.27)
    leg.tip.rotateX(flex*gait*stepZ+roll*.41-down*1.126)
    const shoulder=this.arms[j],joint=V(s*(heavy?.235:.206),.452,.002)
    const base=poses[id][j]
    let [wx,wy,wz,rx,ry,rz]=base
    const swingArm=speed*sine*(heavy?.74:1)
    wy+=.018*breath+.014*swingArm;wz-=.122*swingArm
    wx+=s*.026*sway
    rx+=.086*sin(t*2.33+j)-swingArm*.22
    const doer=s===hand||slim&&power
    if(!left&&staff){
      wx=mix(wx,-.247-.076*hold,staff);wy=mix(wy,.502+.024*breath+.512*hold,staff);wz=mix(wz,.426-.121*hold,staff)
      rx=mix(rx,.362-.281*hold,staff);ry=mix(ry,-.136+.093*hold,staff);rz=mix(rz,1.02+.231*hold,staff)
    }
    if(!mage&&hold){
       wy+=hold*(heavy?.174:.276);wz+=.089*hold
       if(heavy&&left){wx-=.139*hold;ry-=.182*hold}
       if(slim)rz+=s*.451*hold
    }
    if(doer&&attack){
      const wind=power?.704:.422
      wx=mix(wx,s*(mage?.352:.622),prep)
      wy=mix(wy,.531+wind*.47,prep)
      wz=mix(wz,mage?.258:-.164,prep)
      rx=mix(rx,power?-1.31:-.651,prep)
      rz=mix(rz,-s*.59,prep)
      const reachHand=V(s*(slim&&power?.232:.09),mage?.512:.34,.845).applyQuaternion(invChest)
      wx=mix(wx,reachHand.x,cut)
      wy=mix(wy,reachHand.y,cut)
      wz=mix(wz,reachHand.z,cut)
      rx=mix(rx,1.313,cut)
      ry=mix(ry,-s*.08,cut)
      rz=mix(rz,-s*.124,cut)
      wx=mix(wx,-.283*s,finish)
      wy=mix(wy,power?.142:.244,finish)
      wz=mix(wz,.38,finish)
      rx=mix(rx,1.928,finish)
      ry=mix(ry,-s*.972,finish)
      rz=mix(rz,s*.977,finish)
    }else if(attack){
      wy-=.146*prep;wx+=.081*s*cut;wz-=.211*cut
    }
    if(heavy&&left){
      wx=mix(wx,.138,block);wy=mix(wy,.216,block);wz=mix(wz,.537,block)
      rx=mix(rx,-.17,block);ry=mix(ry,.286,block);rz=mix(rz,.048,block)
      if(ready){wx+=.112*ready;wz-=.181*ready;wy-=.176*ready;ry+=.216*ready}
    }else if(ready){
      wy-=ready*(mage&&j===0?.146:.211)
      wz-=ready*.193
      wx+=s*(mage?.028:0)*ready
      rx+=ready*(mage?-.011:slim?.864:.248)
      rz+=s*ready*(slim?.27:.21)
    }
    if(display){
      // Resting stances use the same articulated wrists as combat.
      let form
      if(heavy){
        form=left?[.46,-.076,.268,-.192,.692,-.136]:[-.339,-.068,.217,2.955,-.19,-.133]
      }else if(slim){
        form=left?[.219,.071,.32,2.03,-.57,-1.72]:[-.37,-.061,.122,2.634,.032,.395]
      }else{
        form=left?[.197,.126,.246,.95,-.547,.887]:[-.442,.159,.285,-.092,-.16,.093]
      }
      if(a.acknowledge){
         // Yield space for the envelope, drawing the weapons back to rest on
         // either side of the hips instead of pointing steel at the courier.
         if(heavy)form=left?[.476,-.092,-.008,-.099,1.311,.018]:[-.368,-.027,-.06,3.319,.046,-.091]
         if(slim)form=[s*.388,-.044,-.026,3.897,.1*s,-.053*s]
      }
      wx=mix(wx,form[0]+sway*.018,display)
      wy=mix(wy,form[1]+breath*.017,display)
      wz=mix(wz,form[2]+sway*.019,display)
      rx=mix(rx,form[3]+breath*.037,display)
      ry=mix(ry,form[4],display)
      rz=mix(rz,form[5]+.058*sway,display)
    }
    if(!left&&drink){
      wx=mix(wx,-.054,drink);wy=mix(wy,.594,drink);wz=mix(wz,.224,drink);rx=mix(rx,-.83,drink)
    }
    if(roll||dash){
      const r=roll+.84*dash
      wx=mix(wx,s*(.291+.091*Math.abs(axis.z)),r);wy=mix(wy,.176,r);wz=mix(wz,.21,r)
      rx=mix(rx,1.42,r);rz=mix(rz,.75*s,r)
    }
    if(cast){
      wx=mix(wx,-.125*Number(!left),cast);wy=mix(wy,left?.297:.156,cast);wz=mix(wz,.491,cast)
      rz*=1-cast
    }
    if(stagger||down){
      wx+=s*stagger*.13
      wx=mix(wx,s*.507,down);wy=mix(wy,-.042,down);wz=mix(wz,.059,down)
    }
    if(left&&staff){
      const rightHand=this.arms[0].tip
      const grip=V(0,-.418-.235*hold,0).applyQuaternion(rightHand.quaternion).add(rightHand.position)
      wx=mix(wx,grip.x,staff);wy=mix(wy,grip.y,staff);wz=mix(wz,grip.z,staff)
    }
    this.weapons[j].visible=left||state!=='drink'
    const elbowHint=V(s*.87,-.81,-.95)
    solve(shoulder,joint,V(wx,wy,wz),elbowHint,.335,.339)
    shoulder.tip.rotation.set(rx,ry,rz,'YXZ')
    const wrist=shoulder.tip.quaternion
    if(attack&&doer){
       const sweep=(1-2*arc)
       const aim=V(s*(sweep*1.291+(slim&&power?.116:.02)),(mage?.254:.113)+sweep*(power?.941:.392),1-.594*sweep*sweep)
       steerGrip(wrist,localY,aim.applyQuaternion(invChest),reach)
    }
    if(left&&staff)wrist.slerp(this.arms[0].tip.quaternion,staff)
    if((!left||slim)&&down)steerGrip(wrist,localY,V(.791*s,.064,-.422).applyQuaternion(invChest),down)
    if((!left||slim)&&roll)steerGrip(wrist,localY,fold.clone().multiplyScalar(s),roll)
    if(heavy&&left&&roll)steerGrip(wrist,localZ,fold.clone(),roll)
    shoulder.pauldron.position.copy(joint)
    shoulder.pauldron.quaternion.identity().slerp(shoulder.upper.quaternion,.35)
    shoulder.pauldron.rotateZ(s*.069)
   }
   if(dodge||down){
      const fix=contactFit(this,y,this.scale*size)
      const tumbling=ease(u,.067,.22)*(1-ease(u,.769,.968))
      const weight=dodge?tumbling:down
      this.rollRig.position.y+=Math.max(-.398,fix)*(fix<0?weight:1)+.035*roll
   }
 }
 sync(f,t,dt){
   const h=f.h,b=f.b
   const alert=!f.end&&h.state==='idle'?(b.state==='wind'?ease(b.t,0,.61):b.state==='dash'?1:0):0
   const props={...h,t,alert,u:clamp(h.t/(h.duration||1)),look:clamp((1.1+b.y)/dist(h,b))}
   if(f.end==='lost')Object.assign(props,{state:'dead',guard:false,vel:{x:0,z:0},u:clamp(f.endT/.88)})
   if(f.end==='won')Object.assign(props,{state:'idle',present:ease(f.endT,0,1.48),display:ease(f.endT,.17,1.98),acknowledge:true,guard:false,charge:false,seals:0,vel:{x:0,z:0},look:-.56})
   this.pose(props,dt)
 }
}

