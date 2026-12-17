import * as T from 'three'
import {letter} from './letter.js'
import {group,V,mesh,orb,cord,patch,ring,col,bake} from './mesh.js'
import {clamp,sin,cos,ease,range,pulse,PI,TAU,angle,dir,pos,plus,along,mix,dist,decay,rotate} from './math.js'
import {std,basic,surf,glow,shaderPatch} from './surface.js'
import {createCoat,furUniforms,faceDepth} from './groom.js'

const sides=[-1,1]
const lidY=(u,i)=>i*.173*u
const mouthY=x=>-.323+.233*x*x+.016*x
const cheek=(x,y,d=.041)=>[x,y,faceDepth(x,y)+d]
function face(p,echo){
  const skin=std(0x430b0a,.65),line=std(0x1d0808,.49),cavity=std(0x120407,.76),tongue=std(0xdb7879,.38)
  const eye=std(0xfffcf0,.156,.055,{envMapIntensity:.42})
  shaderPatch(eye,'push-iris',s=>{
    s.vertexShader='varying vec2 iris;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n iris=uv;')
    s.fragmentShader='varying vec2 iris;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      float r=length((iris-vec2(.354,.596))*vec2(1.,.452));
      float irisMask=1.-smoothstep(.304,.324,r);
      vec3 irisCol=mix(vec3(.002,.001,.001),vec3(.049,.011,.003),smoothstep(.19,.331,r));
      irisCol*=1.-smoothstep(.29,.36,r);
      vec3 white=vec3(1.,.945,.84)*(.451+.468*sin(iris.y*3.14159))*(1.-smoothstep(.33,1.,iris.y)*.8);
      diffuseColor.rgb=mix(white,irisCol,irisMask);
      float shine=1.-smoothstep(.009,.036,length((iris-vec2(.541,.577))*vec2(1.,.45)));
      totalEmissiveRadiance+=shine*vec3(1.,1.24,1.56);
    `)
  })
  const cup=std(0x410a08,.85)
  const eyes=[]
  for(const s of sides){
    const e=group(p,s*.589,.123,2.036)
    e.rotation.order='YXZ'
    e.rotation.y=s*.245;e.rotation.z=s*.418
    const light=group(e)
    orb(light,cup,0,-.049,-.033,.268,.122,.093,20)
    const shape=patch(28,10,(u,v)=>{
       const q=u*2-1,w=Math.pow(Math.max(.001,1.-q*q),.69)
       return [q*.249,(-.131+.168*v)*w,.006+(.06+.021*sin(v*PI))*w,s===1?u:1-u,v]
    })
    mesh(light,shape,eye)
    const pts=Array.from({length:13},(_,i)=>i/6-1)
    cord(light,skin,pts.map(t=>[t*.274,-.14*(1-t*t)**.69,.035*(1-t*t)]),.031,6,24)
    cord(light,line,pts.map(t=>[t*.266,-.129*(1-t*t)**.69,.053*(1-t*t)]),.017,6,24)
    const top=group(e)
    cord(top,line,pts.map(t=>[t*.277,.037*(1-t*t),.013+.059*(1-t*t)]),.015,6,24)
    cord(top,skin,pts.map(t=>[t*.284,.073*(1-t*t),.052*(1-t*t)]),.022,6,24)
    eyes.push({e,light,top,s})
  }
  const mouth=group(p)
  mesh(mouth,patch(54,5,(u,v)=>{
    const t=u*2-1,x=t*.812,y=mouthY(t)+(.012-.057*(1-v))*(1-t*t)
    return [...cheek(x,y,.077),u,v]
  }),cavity)
  mesh(mouth,patch(22,5,(u,v)=>{
    let x=u*2-1,y=-.361-(1-v)*.069*(1-x*x)
    return [...cheek(x*.207+.026,y,.09+.041*(1-x*x)),u,v]
  }),tongue)
  const smile=Array.from({length:25},(_,i)=>i/12-1)
  cord(mouth,line,smile.map(t=>cheek(.824*t,mouthY(t)+.003,.083)),.012,6,36)
  cord(mouth,skin,smile.map(t=>cheek(.812*t,mouthY(t)-.046*(1-t*t),.061)),.013,6,36)
  for(const i of sides){
    const branch=Array.from({length:10},(_,k)=>{
      const x=k/9
      return cheek(i*(.716+.231*x),mouthY(.89*i)+.141*x+.076*x*x,.061)
    })
    cord(mouth,skin,branch,.021,5,16)
    cord(mouth,line,branch.slice(0,7).map(([x,y,z])=>[x,y+.01,z+.016]),.013)
  }
  if(echo){
    p.traverse(o=>{if(o.isMesh){o.material=basic(0xffb7a0);o.castShadow=false;o.material.transparent=true;o.material.opacity=.6}})
  }
  return {eyes,mouth}
}
export class Push{
 constructor(parent,phantom=false){
    this.echo=phantom
    this.root=group(parent)
    const body=this.body=group(this.root,0,2.43,0)
    this.uniforms=furUniforms(phantom)
    if(!phantom)this.letter=letter(this.root)
    const fur=createCoat(this.uniforms,phantom)
    fur(body,'body')
    const facePivot=this.facePivot=group(body)
    Object.assign(this,face(facePivot,phantom))
    this.ears=[];this.arms=[];this.feet=[]
    const pads=std(0x681b1b,.69),nails=std(0x400e0b,.58)
    for(const s of sides){
      const ear=group(body,s*1.43,1.55,.724)
      const shell=group(ear,0,.202,.16)
      shell.scale.set(.98,1.1,.9)
      fur(shell,'ear')
      this.ears.push(ear)
      const arm=group(body,s*1.86,.03,.35),paw=group(arm,s*.47,0,.23)
      paw.scale.set(1.13,1.02,1.08);fur(paw,'paw')
      const joint=group(body)
      if(!phantom)fur(joint,'joint')
      this.arms.push({arm,paw,joint})
      const leg=group(body,s*.88,-1.69,.23)
      const foot=group(leg,s*.04,-.31,.1)
      foot.scale.set(1.1,1.,1.34);fur(foot,'foot')
      if(!phantom){
        const pawPrint=group(foot)
        orb(pawPrint,pads,0,-.394,.108,.216,.058,.162)
        for(let i=-1;i<=1;i++)orb(pawPrint,nails,i*.142,-.338,.265-.045*Math.abs(i),.064,.063,.078,10)
        bake(pawPrint)
      }
      this.feet.push(leg)
    }
    this.energy=V();this.lastV=V();this.deltaV=V()
    this.height=800
    this.awake=1
 }
 // Use one point for the fur response, the emitted fragments and the
 // short-range light. Recalled seals without a physical blade arrive on
 // the near side of the body, even when Push is still in the air.
 struck(e,f){
   const b=f.b
   const where=dist(b,e)>.31?e:plus(b,dir(angle(b,f.h)),2.097)
   const y=b.y+(b.state==='flat'||b.state==='flip'?1.18:e.magic?1.973:e.heavy?1.528:1.338)
   const q=V(where.x,y,where.z)
   this.uniforms.strikeAxis.value.copy(this.body.worldToLocal(q)).normalize()
   this.uniforms.strikeWave.value.set(0,e.heavy?1.325:e.interrupt?1.1:.813)
   return {...e,x:where.x,y,z:where.z}
 }
 pose(a={},dt=.016){
   const {t=0,mode='idle',u=0,age=0,vel={x:0,z:0},yaw=0,x=0,z=0,y=0,scale=1,look=.14,phase=1,hitAge=50,
     stride=t*2,attack='',guard=0,alpha=1,wake=0,motion=1,skid=100}=a
   this.root.visible=true
   this.root.position.set(x,y,z);this.root.rotation.y=yaw
   this.root.scale.setScalar(scale)
   const un=this.uniforms
   const sleeping=mode==='sleep'
   const gift=mode==='win'?ease(age,2.33,3.19):0
   const tally=a.rateTime>0?sin(a.rateTime*TAU/.298)*ease(a.rateTime,0,.091)*(1-ease(a.rateTime,1.364,1.816)):0
   if(this.letter){
      const o=this.letter
      o.visible=gift>0
      if(o.visible){
        o.scale.setScalar(gift*1.14)
        o.position.set(.13,gift*1.58+.095*sin(t*4.74)+.087*tally,2.04+gift*.462)
        o.rotation.set(-.368,.123,.066*sin(t*4.74)+.083*tally)
      }
   }
   const charge=mode==='wind'?ease(u,0,.29):mode==='dash'?1:0
   const impact=mode==='flat'?1-ease(age,1.02,1.99):0
   const flip=mode==='flip'?ease(age,0,.5)*(1-ease(age,2.43,2.98)):0
   const slam=mode==='pounce'||mode==='jump'
   const guardBell=mode==='bell'?pulse(age,1.,1.56,2.2):0
   const fan=mode==='fan'?ease(age,.09,.79)*(1-ease(age,1.18,1.41)):0
   const rush=mode==='dash'
   const brace=mode==='wind'?ease(u,0,.68):slam?pulse(age,0,.19,.38):0
   const flight=slam?ease(age,.2,.6)*(1-ease(u,.92,1)):0
   const recoil=mode==='brake'||mode==='wait'||mode==='bind'||mode==='pounce'?sin(age*15)*Math.exp(-age*5.2):0
   const hurt=Math.exp(-hitAge*12)
   const sway=sin(t*2.7+.3),breath=sin(t*2.32)
   const step=clamp(Math.hypot(vel.x,vel.z)/2.5)*Number(!rush&&!slam&&mode!=='bell'&&mode!=='flip')
   const squash=brace*.208+impact*.415+recoil*.147+(sleeping?.162-.025*breath:0)-flight*.068+guard*.058
   const pivot=this.body
   pivot.scale.set(1+.36*squash-hurt*.046,1-squash+.015*breath-hurt*.044,1+squash*.29+hurt*.042)
   pivot.position.set(.051*sway*(1-flip),2.441-2.09*squash+.036*breath+step*.112*Math.abs(sin(stride))+
      .49*sin(flip*PI)-guard*.15,0)
   let tilt=sleeping?.057+.018*breath:look+(mode==='aim'?-.113*ease(u):0)+(rush?-.168+.11*u:0)+
      (slam?-.24*flight+.42*flight*ease(u,.47,.9):0)+recoil*.31+.25*impact+hurt*-.119-guardBell*.22
   if(mode==='pair')tilt+=pulse(age,.41,.76,1.)*.22+pulse(age,1.2,1.56,1.85)*.26
   if(mode==='dazed'||mode==='bind')tilt+=.16+.1*sin(age*12)
   if(mode==='win')tilt=-.238+.036*sin(t*9)+tally*.117
   pivot.rotation.set(tilt+.52*sin(flip*PI),mode==='pair'?.38*(sin(age*7.85-.24)):.027*sway,
     (sleeping?-.105:.036*sway+step*.071*sin(stride))+(rush?-.173*sin(u*PI):-.046*brace)+(mode==='aim'?.144*ease(u):0)+flip*(PI+.12*sin(age*14))+hurt*.081,'YXZ')
   this.facePivot.rotation.y=mode==='aim'?.047*sin(t*7):0
   const reflex=1-pulse((t+.2)%4.5,2.17,2.24,2.34)
   const eyes=sleeping?0:clamp((1-hurt*.8)*reflex*(1-.124*charge),.028,1)
   for(let j=0;j<2;j++){
     const s=sides[j]
     const {light,top,e}=this.eyes[j]
     const sharpen=sleeping&&j===0?wake:eyes
     light.scale.y=Math.max(.015,sharpen);light.visible=sharpen>.052
     top.scale.y=mix(-1.6,1,sharpen);top.position.y=-(1-sharpen)*.002
     e.rotation.z=s*mix(.068,.407+charge*.059,sharpen)
     const ear=this.ears[j]
     const flick=mode==='wind'?sin(age*42.)*Math.exp(-age*8.):0
     const pin=mode==='wind'?ease(age,0,.105):rush?1:1-ease(skid,0,.29)
     ear.rotation.set(-1.75*pin-.434*flick+.075*sin(t*4+s)+hurt*.4,.04*s,-s*(.47+pin*1.16+.082*sin(t*2.88+s)+(sleeping?.26:0)))
     ear.position.y=1.674-.383*pin+.152*flick+.046*sin(t*3+s)+.17*fan
     ear.position.x=s*(1.428+.15*pin+.075*fan)
     ear.scale.y=1-.33*pin
     const {arm,paw,joint}=this.arms[j]
     const raise=mode==='pair'?pulse(age,j*.8-.07,j*.8+.39,j*.8+.746):0
     const slap=mode==='pair'?pulse(age,j*.8+.43,j*.8+.719,j*.8+1.013):0
     const bell=j?0:guardBell
     const hiding=mode==='pair'&&j===1?1-ease(age,.75,1.06):0
     const spread=(sleeping?.13:0)+.16*fan
     arm.scale.setScalar(1-.12*flight)
     arm.position.set(s*(1.89+.15*raise-.55*flight-.33*hiding-.65*slap+.23*impact-.85*bell-(sleeping?.84:0)),.088+.143*sin(t*3+s)+1.55*raise-.69*slap+.18*flight-
        (sleeping?1.126:0)+(rush?-.29*s*sin(PI*u):0)+-.482*bell+.19*flip*sin(age*17+s)+.05*charge+.26*charge*s,
        .74+.42*charge+.49*raise+1.27*slap+(sleeping?.376:0)+bell*1.91-.69*flight)
     arm.rotation.y=-s*(.27+spread+slap*1.15+bell*.83)
     paw.position.x=s*(.47+.19*charge+.08*fan)
     paw.position.z=.23+.98*slap+.41*bell
     paw.scale.set(1.13+slap*.49,1.02+raise*.1+slap*.43,1.08+slap*.71)
     if(gift>0){
       arm.position.lerp(V(s*.787,-1.175+.108*sin(t*4.74)+tally*s*.386,1.814+.212*tally),gift)
       arm.rotation.y=mix(arm.rotation.y,-s*.49,gift)
     }
     // A short, fur-covered upper arm follows the wrist under the coat.
     const reach=paw.position.clone().applyQuaternion(arm.quaternion).multiplyScalar(arm.scale.x).add(arm.position)
     un.limbs.value[j].copy(reach)
     const distance=reach.length()
     joint.visible=distance>2.36
     if(joint.visible){
        const normal=reach.multiplyScalar(1/distance)
        joint.position.copy(normal).multiplyScalar(.5*(1.758+distance))
        joint.quaternion.setFromUnitVectors(V(0,0,1),normal)
        joint.scale.set(1.043,.984,Math.max(1,(distance-1.42)*1.234))
     }
     const foot=this.feet[j]
     foot.position.set(s*(.81+.34*impact-.15*flight),-1.747+(sleeping?.273:0)+(rush?.051-.131*s:0)+step*Math.max(0,s*sin(stride))*.31+flight*.29+.08*flip*sin(t*14+s), .47+(sleeping?.603:0)+(rush?.441-.338*s:0)+step*s*cos(stride)*.35)
     foot.rotation.x=-.17-(.67-.335*s)*rush-(sleeping?.59:0)-.19*s*sin(t*5)*flip-.26*flight
     un.limbs.value[2+j].copy(foot.children[0].position).applyQuaternion(foot.quaternion).add(foot.position)
   }
   const v=V(vel.x*cos(yaw)-vel.z*sin(yaw),0,vel.z*cos(yaw)+vel.x*sin(yaw)).multiplyScalar(.042)
   v.clampLength(0,1.5)
   this.deltaV.copy(this.lastV).sub(v)
   this.lastV.copy(v)
   this.energy.multiplyScalar(Math.exp(-dt*5.7)).addScaledVector(this.deltaV,.76).clampLength(0,1.31)
   un.gustLocal.value.copy(this.energy).addScaledVector(v,-.41).multiplyScalar(motion)
   un.gustLocal.value.y=-.11+.18*sin(t*4)+.47*recoil+flight*.28
   un.strikeWave.value.x=hitAge
   un.hiss.value=fan;un.hit.value=hurt;un.charge.value=charge;un.alpha.value=alpha
   un.width.value=1.05/this.height
   un.snowfall.value=phase===2?.73:1
 }
 sync(f,t,dt){
   const b=f.b,d=dist(b,f.h)
   const props={...b,t,age:b.t,mode:b.state,u:clamp(b.t/b.duration),look:Math.atan2(.95,d+1.83),skid:b.skid?f.time-b.skid:100}
   if(b.blockedY&&['brake','wait','pounce'].includes(b.state))props.y+=b.blockedY*(1-ease(b.t,0,.136))
   if(f.end==='won'){
     const a=f.endT,k=ease(a,.18,.72),target=plus(f.h,dir(f.h.yaw),1.21)
     const q=along(b.endOrigin,target,ease(a,.88,2.71))
     Object.assign(props,q,{mode:'win',yaw:angle(q,f.h)+.631*ease(a,2.21,3.055),age:a,vel:{x:0,z:0},hitAge:a,rateTime:f.ratedAt?a-f.ratedAt:0,
          scale:mix(1,.172,k),y:b.endHeight*(1-k)+1.12*sin(k*PI)+.137*Math.abs(sin(a*14))*pulse(a,.66,1.06,2.78)})
   }
   if(f.end==='lost'){
     const a=f.endT,k=ease(a,.04,.62),q=along(b.endOrigin,plus(f.h,dir(f.h.yaw),2.66),k)
     Object.assign(props,q,{mode:'pair',age:mix(.28,.733,k),yaw:angle(q,f.h),vel:{x:0,z:0},hitAge:a+.21,y:b.endHeight*(1-k)+1.25*sin(k*PI)-.211*k})
   }
   this.pose(props,dt)
 }
 phantom(f,t,dt){
   const e=f.echo,b=f.b
   this.root.visible=false
   if(f.end||!e&&b.state!=='bell')return
   if(e&&e.t<1.38)return
   if(e){
     if(e.crashed)return
     const u=clamp((e.t-2)/.6)
     this.pose({t,mode:'dash',u,x:e.x,z:e.z,y:sin(u*PI)*1.199,yaw:e.yaw,alpha:ease(e.t,1.38,1.98)*.69*(1-ease(e.t,2.52,2.6)),vel:e.active?{x:e.line.x*22,z:e.line.z*22}:{x:0,z:0}},dt)
   }else if(b.t>1.56&&b.t<3.12){
     const k=pulse(b.t,1.81,2.137,2.976)
     this.pose({t,x:b.x-3.434*k,z:b.z-1.176,y:b.y+1.11*k,yaw:b.yaw,alpha:.716*k},dt)
   }
 }
}

