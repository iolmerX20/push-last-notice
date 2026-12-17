import * as T from 'three'
import {V,group,orb,cyl,mesh,rod,ring,patch,geo,box,cord,col,bake} from './mesh.js'
import {random,PI,sin,cos,ease,clamp,TAU,mix,dir,scale,plus,range,angle,dist} from './math.js'
import {std,glow,surf,shaderPatch,shared,noiseGLSL} from './surface.js'
import {corona} from './weather.js'
import {Particles} from './particles.js'

function ribbon(parent,c){
 const n=26
 const g=patch(n,1,(u,v)=>[0,0,0,u,v])
 const m=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{c:{value:col(c)},intensity:{value:1}},
   vertexShader:`
    varying vec2 tex;
    void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
   `,
   fragmentShader:`
    uniform vec3 c;uniform float intensity;
    varying vec2 tex;
    void main(){
      // MSAA can cover the edge of a strip with the pixel centre outside.
      // Extrapolated negative U is undefined for the fractional power and
      // would contaminate the HDR pyramid with NaN.
      vec2 uv0=clamp(tex,0.,1.);
      // A bright leading filament and a dimmer fan, both soft at the tip.
      float rim=smoothstep(.65,.942,uv0.y)*(1.-smoothstep(.946,.997,uv0.y));
      float sweep=smoothstep(.043,.834,uv0.y)*(1.-smoothstep(.79,1.,uv0.y));
      float line=1.-smoothstep(.002,.009+fwidth(uv0.y),abs(uv0.y-.889));
      float fall=smoothstep(.065,.992,uv0.x);
      float streak=(.151*sweep+.248*rim+.376*line)*fall;
      gl_FragColor=vec4(c*(1.151+streak+.316*line),intensity*streak);
    }
   `})
 m.forceSinglePass=true
 const strip=mesh(parent,g,m)
 strip.castShadow=false;strip.frustumCulled=false;strip.visible=false;strip.renderOrder=18
 const path=[]
 return {
   clear(){path.length=0;strip.visible=false},
   setColor(c){m.uniforms.c.value.set(c)},
   add(from,to,t){
     const dt=path.length?t-path[path.length-1].t:.1
     if(dt>.134)path.length=0
     if(dt>.0001)path.push({from,to,t})
     if(path.length>n+1)path.shift()
   },
   update(t){
     if(!path.length)return
     const since=t-path[path.length-1].t
     const first=path[0].t,last=path[path.length-1].t
     strip.visible=since<.131&&path.length>1
     if(!strip.visible)return
     const velocity=path[path.length-2].to.distanceTo(path.at(-1).to)/Math.max(.001,last-path[path.length-2].t)
     m.uniforms.intensity.value=(1-ease(since,.014,.121))*(.261+.739*ease(velocity,1.4,15.7))
     let a=0
     for(let i=0;i<=n;i++){
       const sample=mix(Math.max(first,last-.112),last,i/n)
       while(a<path.length-2&&sample>path[a+1].t)a++
       const A=path[a],B=path[a+1],f=range(sample,A.t,B.t)
       const prev=path[Math.max(0,a-1)],next=path[Math.min(a+2,path.length-1)]
       const k0=(B.t-A.t)/(B.t-prev.t),k1=(B.t-A.t)/(next.t-A.t)
       const from=V(),to=V()
       // Interpolate both time and direction, then restore the length. This
       // avoids a polygonal ribbon on a wide swing with just three key poses.
       for(const name of ['from','to']){
          const out=name==='from'?from:to
          out.copy(A[name]).lerp(B[name],f*f*(3-2*f))
          out.addScaledVector(V().subVectors(B[name],prev[name]),k0*f*(1-f)*(1-f))
          out.addScaledVector(V().subVectors(next[name],A[name]),-k1*f*f*(1-f))
       }
       const len=mix(A.to.distanceTo(A.from),B.to.distanceTo(B.from),f)
       to.sub(from).setLength(len).add(from)
       from.lerp(to,(1-i/n)**2*.37)
       for(let j=0;j<2;j++){
         const v=j?to:from
         g.attributes.position.setXYZ(j*(n+1)+i,v.x,v.y,v.z)
       }
     }
     g.attributes.position.needsUpdate=true
   }
 }
}
function seal(p,rad=.224){
 const q=group(p)
 const m=glow(0xffbf57,3.8)
 for(let r of [.917,1.07])ring(q,m,0,0,0,rad*r,rad*.031,32,5)
 const n=16
 for(let j=0;j<n;j++){
    const a=TAU*j/n
    rod(q,m,[sin(a)*rad*.741,cos(a)*rad*.741,0],[sin(a)*rad*.929,cos(a)*rad*.929,0],rad*.021,rad*.028,4)
 }
 const pts=[[-1,-1],[1,-1],[1,1],[-1,1]]
 pts.forEach(([x,y],j)=>{
   const [u,v]=pts[(j+1)%4]
   rod(q,m,[x*rad*.279,y*rad*.279,0],[u*rad*.279,v*rad*.279,0],rad*.046)
 })
 bake(q)
 corona(q,0xfd982a,0,0,0,rad*6,.79)
 return q
}
function quills(root){
 const q=group(root)
 const m=glow(0xff4a19,1.39),s=std(0xab160a,.33,.32)
 const rng=random(12)
 for(let i=0;i<14;i++){
   const a=TAU*i/14,r=.024+.189*rng()
   const x=r*sin(a),y=r*cos(a)
   const o=cyl(q,i%3?s:m,x,y,-.132-rng()*.16,.004,.03,1.216+rng()*.811,5)
   o.rotation.set(PI/2+y,x,.018)
 }
 bake(q,{shadows:false})
 corona(q,0xf92e10,0,0,.391,.987,.78)
 return q
}
function strips(p){
 const m=surf('silk',0xf3dbb1,{side:T.DoubleSide,bump:.31})
 const q=group(p)
 for(let j=0;j<4;j++){
   const band=mesh(q,patch(66,2,(u,v)=>{
     const a=u*TAU*(j>1?1.15:1.55)+j*2.176
     const y=(u-.56)*(j%2?2.16:-1.99)+v*.144
     const r=2.591-.314*y*y
     return [sin(a)*r,y,cos(a)*r,u*1.467,v*.075]
   }),m)
   band.rotation.z=cos(j*3.114)*.521
   band.castShadow=false
 }
 return q
}

export class FX{
 constructor(stage){
   const parent=this.root=group(stage.world)
   this.p=new Particles(parent,stage.lens.air)
   this.glints=[corona(parent,0xffc05d,0,0,0,.414,.39),corona(parent,0xffae42,0,0,0,.36,.49)]
   this.flash=stage.flash
   this.cam=stage.cam
   this.ribbons=[ribbon(parent,0xffcb71),ribbon(parent,0xecc285)]
   this.seals=Array.from({length:3},()=>seal(parent))
   this.needles=Array.from({length:5},()=>quills(parent))
   this.wraps=strips(parent)
   this.decoy=null
   this.paper=std(0xe5d6b7,.868,.01,{emissive:0x9d5522,emissiveIntensity:.39})
   shaderPatch(this.paper,'paper',s=>{
     s.vertexShader='varying vec3 paperPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       paperPos=(modelMatrix*vec4(transformed,1.)).xyz;
     `)
     s.fragmentShader='varying vec3 paperPos;\n'+noiseGLSL+s.fragmentShader.replace('#include <color_fragment>',`
       #include <color_fragment>
       vec2 p=paperPos.xz+paperPos.y*vec2(.1,.51);
       float n=noise(p*57.);
       float writing=step(.51,noise(floor(p*139.)))*step(.36,fract(p.x*11.))*step(.3,fract(p.y*8.15));
       diffuseColor.rgb*=.71+.28*n-writing*.62;
     `)
   })
   this.reset()
 }
 reset(){
   this.p.reset()
   this.exhale=-1
   for(const g of this.glints)g.visible=false
   this.clock=0;this.flash.intensity=0;this.last=null;this.energy=0;this.bolt=null;this.crest=null
   for(const r of this.ribbons)r.clear()
   if(this.decoy){this.root.remove(this.decoy);this.decoy=null}
   for(const o of this.seals.concat(this.needles,[this.wraps]))o.visible=false
 }
 event(e,f,hero){
   if((e.type==='parry'||e.type==='block'||e.type==='shatter')&&hero?.shield){
      const o=hero.shield.localToWorld(V(0,0,.199))
      e={...e,x:o.x,y:o.y,z:o.z}
   }
   this.p.event(e)
   if(e.type==='paper'&&hero){
     if(this.decoy)this.root.remove(this.decoy)
     this.decoy=hero.root.clone(true)
     this.decoy.traverse(o=>{if(o.isMesh){o.material=this.paper;o.renderOrder=0}})
     this.root.add(this.decoy)
     this.decoy.position.set(e.x,0,e.z)
   }
   if(e.type==='bolt')this.bolt={...e,t:this.clock}
   const flash={hit:18,parry:65,block:19,shatter:26,heal:7,seal:8,flip:122,slam:38,bell:256,won:42,launch:8,recall:31,bind:21,hurt:6,collected:65}[e.type]||0
   if(flash>this.energy){
      this.energy=flash
      this.flash.color.set(['hit','parry','block','won','collected','bell'].includes(e.type)?0xffbe64:0xff5132)
      this.flash.position.set(e.x,e.y??(e.type==='bell'?4.954:1.367),e.z)
   }
 }
 update(f,hero,dt){
   const b=f.b,h=f.h,e=f.echo,t=this.clock+=dt
   this.energy*=Math.exp(-dt*12.7)
   this.flash.intensity=this.energy
   if(this.decoy&&!f.decoy){this.root.remove(this.decoy);this.decoy=null}
   this.wraps.visible=b.state==='bind'&&!f.end
   if(this.wraps.visible){
     this.wraps.position.set(b.x,2.38,b.z);this.wraps.rotation.y=t*1.9
     this.wraps.scale.setScalar(1+(.177+.114*sin(t*16.))*ease(b.t,1.25,1.5))
   }
   f.shots.forEach((s,i)=>{
     const p=this.needles[i]
     p.rotation.set(0,s.yaw,t*8,'YXZ')
     p.position.set(s.x,.646+.13*sin(t*8.+i),s.z)
     if(dt>0)this.p.sparksAt(s,2,.48,.089,true,.279)
   })
   this.needles.forEach((q,i)=>q.visible=i<f.shots.length)
   hero.root.updateWorldMatrix(true,true)
   const wand=hero.weapons[0].matrixWorld
   const tip=V(0,1.158,0).applyMatrix4(wand)
   // Breath condenses at the actual mask position on exhalation.
   if(!f.end&&dt>0&&h.state==='idle'){
      const phase=(t*2.445+h.id)%TAU
      if(phase>1.61&&phase<2.761&&t>this.exhale){
        const x=V(0,.027,.149).applyMatrix4(hero.helmet.matrixWorld)
        const aim=V(0,0,1).transformDirection(hero.helmet.matrixWorld)
        this.p.spawn(0,x.x,x.y,x.z,.251,0xe8eefc,.276,.741,aim.x*.89+.419,.263,aim.z*.89,-.264,1.494)
        this.exhale=t+.053
      }
   }
   for(let i=0;i<2;i++){
     const glow=this.glints[i]
     const glint=h.id===2&&!f.end&&h.state==='idle'?(b.state==='wind'?ease(b.t,.32,.69):b.state==='dash'?1:0):0
     glow.visible=glint>.01
     if(glow.visible){
       glow.position.set(0,i?-1.004:1.423,0).applyMatrix4(wand)
       glow.position.lerp(this.cam.position,.009)
       glow.material.opacity=(.607+.174*sin(t*19.477+i))*(i?.724:1)*glint
       if(dt>0&&Math.trunc(t*46)!==Math.trunc((t-dt)*46)){
          const {x,y,z}=glow.position
          const a=19.66*t+i*3.14
          this.p.spawn(1,x,y,z,.026,col(0xffc175).multiplyScalar(6),glint,.211,.67*sin(a),.78*cos(a),.47*cos(a*.87),1.1,1.51,true)
       }
     }
   }
   for(let j=0;j<2;j++){
     const r=this.ribbons[j]
     const isBlade=h.id===1
     const u=h.t/(h.duration||1)
     const moment=h.c[h.state]?.[1]/(h.duration||1)
     const inArc=(h.state==='light'||h.state==='heavy')&&u>moment-.192&&u<moment+.217
     if(inArc&&(!j&&!isBlade||isBlade&&(h.state==='heavy'||h.combo%2===j))){
       const m=hero.weapons[j].matrixWorld
       r.setColor(isBlade?0xffd6b2:h.id===0?0xf2c697:0xffc865)
       r.add(V(0,[.302,.157,.466][h.id],0).applyMatrix4(m),V(0,[.845,.819,1.421][h.id],0).applyMatrix4(m),t)
     }
     r.update(t)
   }
   if(this.bolt&&t-this.bolt.t<.19){
     const j=this.bolt,u=range(t-j.t,0,.196),end=V(j.tx,1.891,j.tz)
     const spots=10
     for(let i=0;i<spots;i++){
       const p=V().lerpVectors(tip,end,mix(u*.25,1,i/spots))
       p.y+=.15*sin(i/spots*PI)
       if(dt>0)this.p.spawn(1,p.x,p.y,p.z,.063,col(0xffc553).multiplyScalar(5),1-u,.084,0,.7,0,0,4,true)
     }
   }
   for(let i=0;i<3;i++){
     const mark=this.seals[i]
     mark.visible=i<h.seals&&!f.end
     if(!mark.visible)continue
     const a=angle(b,h)+[-.697,.72,-.285][i]+.117*sin(t*2.61+i)
     mark.position.set(b.x+sin(a)*2.527,b.y+[2.61,2.293,1.389][i]+.141*cos(t*3+i),b.z+cos(a)*2.527)
     let u=h.state==='recall'?ease(h.t,.115,.59):0
     mark.position.lerp(tip,u)
     if(u>.02&&dt>0)this.p.sparksAt(mark.position,3,mark.position.y,.069,false,.36)
     mark.quaternion.copy(this.cam.quaternion);mark.rotateZ(t*.854+i)
   }
   if(!f.end){
     if(b.state==='dash'||b.state==='brake'&&b.t<.23){
       if(dt>0)this.p.wake(b,b.line,1.41,Math.ceil(dt*(b.state==='dash'?3168:741)))
     }
     if(e?.active&&!e.crashed&&dt>0)this.p.wake(e,e.line,1.27,Math.ceil(dt*1230),true)
     if(e&&!e.active){
       const g=range(e.t,0,2),q={x:mix(e.from.x,e.to.x,g),z:mix(e.from.z,e.to.z,g)}
       if(dt>0){
         this.p.spray(q,1.48,2.11,4)
         this.p.sparksAt(q,3,.043,.125,true,.278)
       }
     }
     if(h.state==='drink'&&dt>0)this.p.spawn(0,h.x,1.59,h.z,.39,0xfaeee2,.38,.72,.24,.68,0,.1,.7)
     if(b.state==='jump'||b.state==='pounce'){
        if(b.target&&dt>0){
          const a=t*24.062
          this.p.spray(plus(b.target,dir(a),2.886),.214,1.7,5)
        }
     }
   }
   this.p.advance(dt)
 }
}

