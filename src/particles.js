import * as T from 'three'
import {V,group,col,mesh} from './mesh.js'
import {random,clamp,sin,cos,ease,mix,TAU,PI} from './math.js'

// One instanced quad per moving flake, flung rock, scrap of paper, tuft or spark.
// Project velocity before stretching the glint to preserve its direction on screen.
const shaderV=`
  attribute vec4 ori;
  attribute vec4 drift;
  attribute vec4 tint;
  attribute vec4 mode;
  varying vec2 uv0;
  varying vec4 pigment;
  varying float kind;
  void main(){
    vec4 origin=modelViewMatrix*vec4(ori.xyz,1.);
    vec3 speed=mat3(modelViewMatrix)*drift.xyz;
    vec2 direction=normalize(speed.xy+vec2(.0001));
    float a=mode.y;
    uv0=uv;
    vec2 scale=position.xy*ori.w;
    kind=drift.w;
    if(kind==1.||kind==4.){
      float stretch=kind==1.?min(.23,length(speed)*.019):.112;
      vec2 side=vec2(-direction.y,direction.x);
      scale=side*scale.x + direction*(scale.y+position.y*stretch);
    }else{
      if(kind==3.)scale.x*=sin(mode.z);
      if(kind==2.)scale.x*=.564;
      scale=mat2(cos(a),-sin(a),sin(a),cos(a))*scale;
    }
    origin.xy+=scale;
    gl_Position=projectionMatrix*origin;
    pigment=tint;
    pigment.a*=smoothstep(.21,1.42,-origin.z);
  }
`
const shaderF=`
 varying vec2 uv0;
 varying vec4 pigment;
 varying float kind;
 void main(){
   vec4 c=pigment;
   vec2 xy=uv0-.5;
   if(kind==1.){
     c.a*=1.-smoothstep(.04,.5,length(xy));
   }else if(kind==2.){
     c.a*=1.-smoothstep(.33,.51,length(xy));
     c.rgb*=.72+.65*abs(uv0.y);
   }else if(kind==3.){
     c.rgb*=.51+.6*uv0.x+.31*uv0.y;
   }else{
     c.a*=1.-smoothstep(.09,.5,abs(xy.x+.13*sin(uv0.y*6.28)));
   }
   gl_FragColor=c;
 }
`
class Quads{
 constructor(p,n,add=false){
   const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
   const m=new T.ShaderMaterial({vertexShader:shaderV,fragmentShader:shaderF,transparent:true,
     depthWrite:false,side:T.DoubleSide,
     blending:add?T.AdditiveBlending:T.NormalBlending})
   m.forceSinglePass=true
   this.rows=[]
   for(const name of ['ori','drift','tint','mode']){
     const a=new T.InstancedBufferAttribute(new Float32Array(n*4),4)
     a.setUsage(T.DynamicDrawUsage);g.setAttribute(name,a);this.rows.push(a)
   }
   this.capacity=n
   this.o=mesh(p,g,m);this.o.frustumCulled=false;this.o.castShadow=false;this.o.receiveShadow=false
   this.o.renderOrder=add?24:13
   this.g=g;g.instanceCount=0
 }
 reset(){this.g.instanceCount=0;this.o.visible=false}
 put(x,y,z,r,dx,dy,dz,k,c,a,rot){
   const i=this.g.instanceCount
   if(i>=this.capacity)return
   this.rows[0].setXYZW(i,x,y,z,r)
   this.rows[1].setXYZW(i,dx,dy,dz,k)
   this.rows[2].setXYZW(i,c.r,c.g,c.b,a)
   this.rows[3].setXYZW(i,0,rot,rot*.86,0)
   this.g.instanceCount++
 }
 upload(){
   for(const attr of this.rows){
     attr.clearUpdateRanges();attr.addUpdateRange(0,this.g.instanceCount*4);attr.needsUpdate=true
   }
   this.o.visible=this.g.instanceCount>0
 }
}

export class Particles{
 constructor(parent,air){
   this.air=air
   this.world=group(parent)
   this.powder=new Quads(this.world,3460)
   this.sparks=new Quads(this.world,1360,true)
   this.rand=random(29)
   this.reset()
 }
 reset(){
   this.active=[];this.air.reset()
   this.powder.reset();this.sparks.reset()
 }
 spawn(k,x,y,z,size,c,alpha,life,dx,dy,dz,gravity=0,drag=0,lit=false){
   if(this.active.length>=4690)return
   const rand=this.rand
   this.active.push({x,y,z,dx,dy,dz,size,c:typeof c==='number'?col(c):c,alpha,life,k,age:0,gravity,drag,lit,spin:(rand()-.5)*(k===0?2:24),angle:rand()*TAU})
 }
 advance(dt){
   const active=this.active
   this.sparks.reset();this.powder.reset();this.air.reset()
   for(let i=active.length-1;i>=0;i--){
      const v=active[i]
      v.age+=dt
      const u=v.age/v.life
      if(u>=1||v.y<-.2&&v.k!==0){
        active[i]=active[active.length-1];active.pop()
        continue
      }
      const damp=Math.exp(-dt*v.drag)
      v.dx*=damp;v.dy=v.dy*damp-v.gravity*dt;v.dz*=damp
      v.x+=v.dx*dt;v.y+=v.dy*dt;v.z+=v.dz*dt
      if(v.k===3&&v.y<.092){v.y=.092;v.dy*=.11;v.spin*=.3}
      let a=v.alpha*(1-ease(u,.49,1)),w=v.size
      if(v.k===0){a*=ease(u,0,.088)*(1-u*.48);w*=.41+1.12*ease(u,0,1)}
      if(v.k===1)w*=1-u*.81
      if(v.k===4)w*=1-u*.58
      if(v.k===0)this.air.put(v.x,v.y,v.z,w,w,v.angle+v.spin*v.age,v.c,a,Math.max(.093,w*.27))
      else (v.lit?this.sparks:this.powder).put(v.x,v.y,v.z,w,v.dx,v.dy,v.dz,v.k,v.c,a,v.angle+v.spin*v.age)
   }
   this.sparks.upload();this.powder.upload()
 }
 cloud(q,strength=.5,r=1,n=36,y=.18,up=1.6){
    const rand=this.rand
    for(let i=0;i<n;i++){
      const a=rand()*TAU,k=rand(),ux=cos(a),uz=sin(a),d=k*r
      const v=(.41+rand()*1.14)*r
      const tone=.79+rand()*.28
      this.spawn(0,q.x+ux*d,y+rand()*.37,q.z+uz*d,r*(1.15+1.89*rand()),col(0xd1d8e6).multiplyScalar(tone),
                 (.19+rand()*.636)*strength,.87+rand()*.91,ux*v+.71,up*rand(),uz*v,.25,1.738)
    }
 }
 flick(ear){
   const q=ear.localToWorld(V(0,.35,.21)),rand=this.rand
   const v=V(Math.sign(ear.position.x),0,-.8).transformDirection(ear.parent.matrixWorld)
   for(let i=0;i<68;i++){
     const a=TAU*rand(),kick=rand(),speed=.7+3.1*rand()
     const x=.29*cos(a),z=.29*sin(a)
     this.spawn(2,q.x+x,q.y+rand()*.21,q.z+z,.012+rand()**3*.068,rand()<.64?0xf9fcff:0xbfcade,
       1,.23+rand()*.639,x*6+v.x*speed,1.3+kick*3.26,z*6+v.z*speed,11.43,1.43)
   }
   this.cloud(q,.477,.385,13,q.y-.24,1.26)
 }
 spray(q,r,force,count,y=0,bias=0){
   const rand=this.rand
   for(let i=0;i<count;i++){
     const a=rand()*TAU,k=rand(),d=r*rand(),ux=cos(a),uz=sin(a)
     const speed=force*(.31+.8*rand())
     const rock=rand()<.16
     const size=(rock?.093:.076)*(.19+rand()**3)*clamp(force*.24,.273,1.36)
     const color=rock?0x574d4a:rand()>.33?0xd4e1f4:0xffffff
     const dy=speed*(.18+.891*k)
     this.spawn(2,q.x+d*ux,y+.09+rand()*.12,q.z+d*uz,size,color,1,.421+rand()*1.17,ux*speed+bias,dy,uz*speed,12.4,.861)
   }
 }
 wake(q,d,r=1.2,n=18,ghost=false){
   const rand=this.rand
   for(let i=0;i<n;i++){
     const side=rand()<.5?1:-1
     const off=side*r*(.338+.789*rand())
     const t=rand()*.6
     const x=q.x+off*d.z-t*d.x,z=q.z-off*d.x-t*d.z
     let k=rand()
     const v=side*(2.18+k*6.66),drag=.53+k*1.31
     const dx=v*d.z-3.177*d.x,dz=-v*d.x-3.177*d.z
     if(i%8===0){
        this.spawn(0,x,.114,z,.846+k*2.35,ghost?0xda5433:0xc2c9dc,ghost?.174:.278,.774+rand()*.741,dx*.774,1.401+rand()*5.28,dz*.774,1.328,1.663)
     }else{
        const grit=rand()<.197
        this.spawn(2,x,.064,z,.017+rand()**3*(grit?.113:.078),ghost?0xff492b:grit?0x443f3d:0xf7fbff,1,.676+rand()*.73,dx,.976+rand()**1.19*11.87,dz,15.2,drag)
     }
   }
 }
 sparksAt(q,n=33,y=1,r=.33,red=false,scale=1){
    const rand=this.rand
    for(let i=0;i<n;i++){
      const a=rand()*TAU,k=rand(),d=r*rand(),speed=(1+rand()*8.5)*scale
      const c=col(red?(rand()<.26?0xffad6e:0xf82e10):(rand()<.415?0xffeda1:0xff9a34)).multiplyScalar(3.21+rand()*3.22)
      this.spawn(1,q.x+d*cos(a),y+rand()*r,q.z+d*sin(a),.019+.061*rand()**3,c,1,.204+rand()*.554,speed*cos(a),speed*(rand()*1.47-.521),speed*sin(a),8.6,2.4,true)
    }
 }
 fur(q,n=55,y=1,r=1){
   const rand=this.rand
   for(let i=0;i<n;i++){
     const a=rand()*TAU,d=rand()*r,k=rand()
     const c=col(rand()>.74?0xca2718:0x781210)
     this.spawn(4,q.x+cos(a)*d,y+rand()*.6,q.z+sin(a)*d,.021+rand()*.022,c,.85,.85+rand()*.79,cos(a)*(2+k*5),.71+rand()*4.21,sin(a)*(2+k*5),4.21,1.6)
   }
 }
 papers(q,n=42,y=1){
   const rand=this.rand
   for(let i=0;i<n;i++){
     const a=rand()*TAU,k=rand(),d=.55*rand()
     this.spawn(3,q.x+cos(a)*d,y+rand()*.91,q.z+sin(a)*d,.081+.13*k,rand()>.26?0xffefc9:0xb34227,.88,.71+rand()*1.63,
       (1.43+k*3)*cos(a),.73+rand()*3.2,(1.43+k*3)*sin(a),3.1,1.14)
   }
 }
 event(e){
   switch(e.type){
    case 'step': this.spray(e,.14,1.4,8);break
    case 'roll':this.spray(e,.291,3,44);this.cloud(e,.27,.68,9,.087,.58);break
    case 'launch':this.spray(e,1.81,10.01,733);this.cloud(e,.488,2.164,45,.163,7.248);break
    case 'brake':this.cloud(e,.59,1.963,38,.22,1.95);this.spray(e,1.6,5.46,351);break
    case 'slam':case 'flip':
      this.spray(e,2.3,9.86,591);this.cloud(e,e.type==='flip'?.398:.61,2.69,52,.29,2.25);this.fur(e,83,1.31,2.1)
      if(e.type==='flip')this.sparksAt(e,149,1.05,1.977,true)
      break
    case 'hit':
      this.sparksAt(e,e.heavy?62:28,e.y??1.28,.298,!!e.magic)
      this.fur(e,e.heavy?49:17,(e.y??1.28)-.176,.31)
      break
    case 'hurt':this.sparksAt(e,26,1.21,.43,true);this.spray(e,.26,2.8,43);break
    case 'block':case 'parry':case 'shatter':this.sparksAt(e,e.type==='parry'?124:46,e.y||1.07,.142);this.spray(e,.42,3.54,39);break
    case 'paper':case 'bind':case 'scatter':this.papers(e,e.type==='bind'?103:43);break
    case 'heal':this.sparksAt(e,31,.31,.47,false,.394);break
    case 'lock':this.spray(e,2.8,1.74,141);break
    case 'volley':this.fur(e,71,2.25,2.24);break
    case 'splinter':this.fur(e,14,.34,.15);break
    case 'bell':
      for(let j=0;j<15;j++){
        const point={x:(j/14-.5)*11.74,z:-17.73}
        this.spray(point,.7,2.141,48,10.36)
        this.cloud(point,.91,1.312,7,9.637,-7.723)
      }
      this.sparksAt(e,122,4.815,.4,false,1.3);break
    case 'lost':this.cloud(e,.587,1.273,32);this.spray(e,1.19,3.847,126);break
    case 'won':this.cloud(e,.93,2.421,61,1.2,2.2);this.fur(e,1629,1.2,2.493);this.sparksAt(e,94,1.04,1.93);break
   }
 }
}

