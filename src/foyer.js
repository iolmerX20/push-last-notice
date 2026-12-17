import * as T from 'three'
import {V,group,mesh,orb,cord,cyl,ring,patch,rod,box,tint,bake,col,loft} from './mesh.js'
import {surf,std,glow,shaderPatch,shared} from './surface.js'
import {bitmap,tile,maps} from './media.js'
import {PI,TAU,sin,cos,random,ease,clamp,mix,decay} from './math.js'
import {roof,lantern} from './temple.js'
import {fieldUniforms,clearView} from './daylight.js'

const signs=[-1,1]
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
const scarlet=0x791d17
function embroidery(){
  const damask=bitmap(1024,1024,(ctx,s)=>{
    ctx.fillStyle='#651319';ctx.fillRect(0,0,s,s)
    ctx.lineJoin='round'
    for(let i=-1;i<=5;i++)for(let j=-1;j<=5;j++){
      ctx.save()
      ctx.translate(i*256+(j%2===0?0:128),j*256)
      ctx.rotate(PI/4)
      for(let k=0;k<4;k++){
        ctx.strokeStyle='#9f372c';ctx.lineWidth=7
        ctx.beginPath();ctx.moveTo(-2,9);ctx.quadraticCurveTo(-31,40,-23,76);ctx.quadraticCurveTo(13,93,0,131)
        ctx.quadraticCurveTo(45,76,15,37);ctx.lineTo(-2,9);ctx.stroke()
        ctx.strokeStyle='#c56446';ctx.lineWidth=3
        ctx.beginPath();ctx.arc(0,60,8,0,TAU);ctx.stroke()
        ctx.beginPath();ctx.arc(60,40,22,0,PI*1.6);ctx.bezierCurveTo(72,28,97,35,111,12)
        ctx.quadraticCurveTo(119,28,125,33);ctx.stroke()
        ctx.rotate(PI/2)
      }
      ctx.restore()
    }
  })
  tile(damask,8)
  const m=surf('silk',0xad241f,{bump:.43,rough:.69,metal:.14,fiber:.083,side:T.DoubleSide})
  shaderPatch(m,'brocade',s=>{
    s.uniforms.satin={value:damask}
    s.fragmentShader='uniform sampler2D satin;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 brocade=texture2D(satin,vMapUv*1.08).rgb;
      diffuseColor.rgb*=mix(vec3(.81),brocade*vec3(3.2,19.,31.),.61);
    `)
  })
  return m
}
function cushion(parent,c,y){
 const p=group(parent,0,y,0),velvet=embroidery()
 p.rotation.y=-.088
 const gold=surf('silk',0xc39259,{fiber:.073,bump:.486,metal:.39,rough:.49,tile:5})
 const cordM=surf('silk',0x771b0e,{fiber:.078,bump:1.04,tile:2})
 const pewter=surf('iron',0xae7542,{metal:.75,rough:.364,bump:.38})
 const rnd=random(5367)
 function vertex(x,z,s=1){
   const u=1-x*x,v=1-z*z,l=Math.sqrt(Math.max(0,u*v))
   let h=.48*l**.64-.256*ease(l,.3,.97)
   let wrinkle=(sin(19*x+z*2)+.443*sin(43*x-6*z)+sin(z*22-4*x)+.47*cos(z*55+6*x))
   h+=.05*wrinkle*l*(1-l)+.033*sin(17*x+2*z)*Math.abs(x*z)
   const X=x*(2.722+.194*z*z-.173*z**12*x**20)
   const Z=z*(2.235+.183*x*x-.115*x**12*z**20)
   return [X,(s>0?h:.224*l)*s+.111*(x*z)**6,Z,x*1.29,z*1.051,.99-.76*ease(l,.388,.79)]
 }
 for(let s of signs){
   let body=mesh(p,patch(88,80,(u,v)=>vertex(u*2-1,v*2-1,s),s>0),velvet)
   body.userData.localUV=true
 }
 const rim=(u,q)=>{
   const a=TAU*u,t=Math.max(Math.abs(sin(a)),Math.abs(cos(a)))
   const x=sin(a)/t*q,z=cos(a)/t*q
   return vertex(x,z).slice(0,3)
 }
 const pts=seq(440,u=>rim(u,1)).slice(0,-1)
 cord(p,cordM,pts,.061,7,450,true)
 for(let j=0;j<2;j++){
   const line=pts.map(([x,y,z],i)=>{
     const a=TAU*94*i/pts.length+j*PI,dir=TAU*i/pts.length
     return [x+.051*cos(a)*sin(dir),y+.051*sin(a),z+.051*cos(a)*cos(dir)]
   })
   cord(p,gold,line,.023,5,826,true)
 }
 for(let [k,d] of [[.961,.018],[.89,.027],[.872,.011],[.86,.012]]){
   const path=seq(240,t=>rim(t,k)).slice(0,-1)
   cord(p,gold,path,d,5,366,true)
 }
 // Frost on the exposed windward corners. Each tassel is a bundle of
 // differently twisted dyed threads around a turned brass ferrule.
 for(let i of signs)for(let j of signs){
   const corner=vertex(i,j)
   const tassel=group(p,corner[0]+i*.055,corner[1]+.01,corner[2]+j*.039)
   cord(tassel,gold,[[0,0,0],[.157*i,-.039,.111*j],[.193*i,-.21,.161*j]],.027,6,12)
   const f=group(tassel,.193*i,-.208,.16*j)
   f.rotation.z=-i*.078
   loft(f,pewter,[[-.298,.115],[-.264,.098],[-.212,.092],[-.202,.109],[-.177,.102],[-.137,.07],[-.095,.055],[-.068,.086],[-.044,.092],[-.019,.063],[0,.027]],13)
   orb(f,cordM,0,-.116,0,.084,.096,.084)
   for(let h of [-.266,-.233,-.176,-.049])ring(f,gold,0,h,0,.098,.012,13,4).rotation.x=PI/2
   for(let k=0;k<58;k++){
     const a=k/58*TAU,r=.042+rnd()*.068,len=.423+rnd()*.201
     cord(f,k%11===0?gold:cordM,seq(3,u=>[sin(a+u*.631)*r*(.8+.55*u)+.088*u*u,-.28-u*len,cos(a+u*.631)*r*(.8+.55*u)]),.012+rnd()*.006,4,5)
   }
   for(let k=0;k<46;k++){
     const x=i*(.663+rnd()*.317),z=j*(.718+rnd()*.251),pt=vertex(x,z)
     const r=.022+.116*rnd()**2
     orb(p,c.drift,...pt.slice(0,3),r,r*.334,r*.812,6).rotation.z=i*-.117
   }
 }
 bake(p,{worldUV:.343})
 return p
}

function annex(parent,c){
 const root=group(parent,6.1,0,-4),p=group(root)
 const wall=glow(0xfe8437,.99)
 const brass=surf('iron',0xbc9459,{metal:.75,bump:.64,rough:.37})
 const lacquer=surf('wood',0x6a2c25,{bump:.88,snow:.33})
 box(p,c.base,0,.232,0,8.514,.562,5.471,.06)
 box(p,c.red,0,2.104,0,8.276,3.349,5.26)
 for(let s of signs){
   const frame=group(p,s*2.561,2.094,2.695)
   box(frame,c.cypress,0,0,0,2.428,2.578,.143,.022)
   for(let j=-1;j<=1;j++){
      box(frame,wall,j*.734,0,.084,.66,1.857,.022)
      for(let x=-1;x<=1;x++){
        box(frame,c.cypress,j*.734+x*.168,0,.112,.027,1.89,.044)
      }
      for(let k=-2;k<=2;k++)box(frame,c.cinnabar,j*.734,k*.338,.135,.693,.036,.054)
      ring(frame,c.cypress,j*.734,.035,.152,.298,.027,16,5)
      for(let k of signs)box(frame,c.gild,j*.734,k*.943,.11,.668,.047,.061)
   }
   for(let yy of [-1.216,1.179])box(frame,c.wood,0,yy,.168,2.543,.204,.293,.034)
   box(frame,c.frost,0,-1.082,.182,2.593,.073,.293,.03)
   for(let x of [1.207,3.91]){
     const column=group(p,s*x,1.96,2.936)
     cyl(column,lacquer,0,0,0,.17,.19,3.566,15)
     for(let head of [-1.472,-1.319,1.226,1.416]){
       cyl(column,c.bronze,0,head,0,.224,.228,.106,15)
       cyl(column,c.gild,0,head+.062,0,.219,.225,.027,15)
     }
   }
   box(p,c.cypress,s*.543,1.756,2.698,1.049,2.839,.143,.034)
   for(let ix=0;ix<6;ix++){
     const x=s*(.088+ix*.179)
     box(p,lacquer,x,1.667,2.775,.164,2.394,.116,.007)
     for(let y of [.663,1.237,2.197,2.761])orb(p,brass,x,y,2.87,.033,.033,.018,8)
   }
   for(let y of [.668,2.741])box(p,c.bronze,.531*s,y,2.851,1.028,.116,.023)
   cyl(p,brass,.247*s,1.853,2.854,.166,.162,.083,12).rotation.x=PI/2
   ring(p,c.gild,.247*s,1.737,2.92,.133,.026,17)
   lantern(p,c,1.354*s,2.738,3.34,1.236)
 }
 box(p,c.cypress,0,3.362,2.731,8.442,.358,.528)
 for(let x=-8;x<=8;x++)box(p,c.wood,x*.531,3.572,2.921,.187,.18,.851)
 box(p,c.wood,0,3.378,3.043,2.145,.546,.116,.016)
 for(let y of [-.224,.224])box(p,c.gild,0,3.378+y,3.117,2.039,.029,.035)
 for(let k=-1;k<=1;k++){
   let seal=group(p,k*.56,3.378,3.146)
   ring(seal,c.gild,0,0,0,.176,.022,16)
   box(seal,c.gild,0,0,0,.142,.142,.046).rotation.z=PI/4
 }
 for(let j=0;j<4;j++){
   box(p,c.stone,0,.445-.143*j,3.142+j*.271,4.417,.181,.559,.034)
   box(p,c.drift,0,.553-.143*j,3.139+j*.271,4.413,.068,.547,.03)
 }
 roof(p,c,3.79,11.06,7.143,1.049,6.52,1.006)
 box(p,c.cypress,0,4.65,0,6.124,.789,4.213,.096)
 for(let s of signs){
   box(p,c.wood,0,4.743,s*2.091,6.096,.28,.119,.022)
   for(let h of [4.57,4.912]){
     box(p,c.gild,0,h,s*2.118,6.148,.044,.061,.01)
   }
   for(let k=-13;k<=13;k++){
     const x=k*.218
     box(p,c.gild,x,4.735,s*2.162,.125,.125,.039).rotation.z=PI/4
     orb(p,c.bronze,x,4.735,s*2.191,.046,.046,.021,7)
   }
 }
 box(p,c.frost,0,5.068,0,6.221,.133,4.286,.062)
 bake(p,{worldUV:.289})
 cushion(root,c,5.303)
 return root
}

// The principal point moves independently of the lens so a wide layout
// does not stretch the subject at the screen edge.
function compose(cam,spot,dist,angle,lift,fov,screenX){
  cam.fov=fov
  const w=cam.aspect*1000
  cam.setViewOffset(w,1000,w*(.5-screenX),0,w,1000)
  cam.position.set(spot.x+sin(angle)*dist,spot.y+lift,spot.z+cos(angle)*dist)
  cam.lookAt(spot)
  cam.updateMatrixWorld(true)
}

function landing(parent,c){
 const o=group(parent)
 const r=random(7731)
 box(o,c.base,0,.227,16.381,8.489,.465,4.661)
 for(let i=-5;i<=5;i++)for(let j=-2;j<=2;j++){
    const x=(i+.5*(j%2))*.853
    const z=16.391+j*.897
    const slab=box(o,c.ash,x,.471+r()*.006,z,.845,.117,.891,.021)
    tint(slab,col(0xb8b8b8).multiplyScalar(.73+r()*.46))
    if(i===-5||i===5||j===-2||j===2||r()<.32){
      const size=(j===-2||j===2?.55:.234)*(.339+r())
      const drift=orb(o,c.drift,x+r()*.465,.504,z+.171*r(),size,.036+size*.041,size*.464,12)
      drift.rotation.y=-r()
    }
 }
 for(let x of [-2.629,2.629]){
   for(let v of [0,.061])box(o,c.bronze,x+v,.531,16.371,.026,.008,4.426)
 }
 for(let k=0;k<4;k++){
   const sl=box(o,c.stone,0,.42-k*.149,13.93-k*.319,8.391,.166,.381,.021)
 }
 let q=group(o,0,0,22.775)
 const light=glow(0xff9a47,.732)
 for(let i=-5;i<=5;i++){
   const slab=box(q,i%3===0?light:c.wood,i*.37,2.913,-.384,.305,4.539,.301,.01)
   for(let h=0;h<14;h++){
      box(q,c.cypress,i*.37,1+h*.28,-.568,.34,.087,.094)
   }
 }
 for(const s of signs){
   lantern(q,c,s*1.336,2.493,-1.24,1.22)
   cyl(q,c.bronze,s*1.874,2.661,-1.674,.197,.224,4.92,16)
 }
 bake(o,{worldUV:.347})
 return o
}

export class Foyer{
 constructor(game){
   this.game=game
   this.house=annex(game.stage.world,game.temple.c)
   this.house.visible=false
   this.deck=landing(game.stage.world,game.temple.c);this.deck.visible=false
   this.pose=[1,0,0];this.offset=0
   const occlusion=bitmap(128,128,(ctx,s)=>{
     const g=ctx.createRadialGradient(64,64,0,64,64,64)
     g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.33,'rgba(0,0,0,.81)')
     g.addColorStop(.72,'rgba(0,0,0,.225)');g.addColorStop(1,'rgba(0,0,0,0)')
     ctx.fillStyle=g;ctx.fillRect(0,0,s,s)
   })
   const ao=(rx,rz,a)=>{
     const m=new T.MeshBasicMaterial({map:occlusion,opacity:a,depthWrite:false,transparent:true,color:0x160d08})
     const b=mesh(this.deck,new T.PlaneGeometry(rx,rz),m)
     b.rotation.x=-PI/2;b.renderOrder=1;return b
   }
   this.shadow=game.heroes.map(()=>[ao(.429,.71,.915),ao(.429,.71,.915),ao(2.144,.946,.56)])
 }
 reset(){
   const {stage,temple,heroes,boss,ghost,fx,floor}=this.game
   stage.lens.invalidate()
   stage.cam.clearViewOffset()
   stage.sun.position.set(-16,31,-12);stage.sun.color.set(0xfff4e3);stage.rim.color.set(0xc9dcff)
   stage.sun.intensity=1.95;stage.hemi.intensity=.843;stage.rim.intensity=.834;stage.rim.position.set(6,4,-10)
   stage.world.fog.density=.0158
   stage.world.environmentIntensity=.285
   this.house.visible=this.deck.visible=boss.root.visible=ghost.root.visible=false
   for(const h of heroes)h.root.visible=false
   boss.energy.set(0,0,0);boss.lastV.set(0,0,0)
   boss.uniforms.flashOrigin.value.w=0
   fx.reset();floor.clear();temple.rang=-12
   for(const {sprite} of this.game.weather.mist)sprite.visible=true
   const values=floor.values
   for(const k of ['paw','boot','stamp','scar','mark','flashPos'])values[k].set(0,0,0,0)
   floor.uniforms.telegraph.value=0
   fieldUniforms.combat.value=0;clearView(stage.cam)
 }
 intro(t,dt,wake=0,parallax=[0,0]){
   const {stage:s,temple,weather,boss}=this.game,{cam}=s
   const rise=ease(t,.74,9.276)
   const k=rise*(1-.025*sin(t*.469))
   const root=this.house.position
   this.house.visible=true
   boss.height=s.pixH
   const look=-.265+.086*k
   const blink=ease(wake,.048,.161)
   boss.pose({x:root.x,y:5.242+blink*.061,z:root.z+.093,t,mode:'sleep',wake:blink,yaw:look+.131+.033*sin(t*1.4)-.081*blink,scale:1.018},dt)
   let aspect=cam.aspect
   const fit=Math.max(1,1.519/aspect)
   const target=V(root.x,7.31-k*2.285+.025*sin(t*.62),root.z+.543)
   const dist=mix(9.061,17.905,k)*fit-.107*blink+.056*cos(t*.728)
   compose(cam,target,dist,look+(1-k)*-.164+parallax[0]*.036,mix(1.543,-.824,k)+.159*parallax[1],mix(39.15,35.04,k),mix(.695,.665,k))
   s.world.fog.density=.01732;s.world.environmentIntensity=.25
   s.hemi.intensity=.72;s.rim.intensity=1.33;s.sun.intensity=2.27
   s.flash.color.set(0xffaa62);s.flash.intensity=12+.78*sin(t*7.37)+blink*8
   s.flash.position.set(root.x-2,6.46,root.z+3.26)
   temple.update(t)
   weather.update(t,dt,s.pixH,.16)
   return {focus:dist-1.304,iris:6.16-2.247*k,exposure:.929,vignette:.618,desat:.116,bloom:.228,injury:0,transition:1,flash:0}
 }
 select(t,dt,id,parallax=[0,0],instant=false){
   const {stage:s,temple,weather,heroes}=this.game,{cam}=s
   this.deck.visible=true
   const pos=[1.379,-.015,-1.581]
   const fit=Math.max(.944,1.76/cam.aspect)
   for(let i=0;i<3;i++){
     const h=heroes[i],k=Number(id===i)
     const prev=this.pose[i]
     const a=this.pose[i]=mix(prev,k,instant?1:decay(5.85,dt))
     const x=pos[i]-(1-i)*a*.117,z=16.48-a*.81
     const v=dt>0&&!instant?clamp((a-prev)/dt,-3,3):0
     h.pose({x,y:.515,z,t:t+i*1.41,yaw:PI+[.211,-.437,-.193][i]+.024*parallax[0],look:.17,still:instant,
        display:1,present:.709+.291*a,seals:i===2?3:0,stride:a*TAU,vel:{x:0,z:-v}},dt)
     const brushes=this.shadow[i]
     for(let j=0;j<2;j++){
       const pt=h.legs[j].tip.getWorldPosition(V());brushes[j].position.set(pt.x,.54,pt.z);brushes[j].material.opacity=clamp(1.59-pt.y,.08,.966)
     }
     brushes[2].position.set(x,.54,z)
   }
   this.offset=mix(this.offset,pos[id],instant?1:decay(6.149,dt))
   const target=V(-.137+this.offset*.025,1.701,16.16)
   const dist=6.871*fit
   compose(cam,target,dist,PI-.027+.023*parallax[0],.014*parallax[1]-.176,32.96,.324)
   s.world.fog.density=.0083;s.hemi.intensity=.23;s.rim.intensity=3.47;s.sun.intensity=2.72
   s.sun.position.set(13,17,14);s.sun.color.set(0xffc991);s.rim.color.set(0xb4ccff)
   s.world.environmentIntensity=.17
   s.rim.position.set(-8,4,10)
   s.flash.color.set(0xffc99d);s.flash.intensity=14.92+.43*sin(t*7.9)
   s.flash.position.set(this.offset-.569,2.926,14.296)
   temple.update(t,1.271)
   weather.update(t,dt,s.pixH,.091,'choose')
   return {focus:dist-.42,iris:8.951,exposure:.71,vignette:.728,bloom:.156,desat:.112,injury:0,transition:1,flash:0}
 }
}

