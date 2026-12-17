import * as T from 'three'
import {group,V,mesh,orb,rod,ring,cyl,box,cord,bake,patch,col} from './mesh.js'
import {maps,bitmap} from './media.js'
import {shared,surf,std,basic,glow,noiseGLSL,shaderPatch} from './surface.js'
import {fieldUniforms} from './daylight.js'
import {random,PI,sin,cos,ease,clamp,mix,TAU} from './math.js'

// The large drifts are lit vapour. Individual flakes are projected in world space.
export function flurry(parent){
 const rnd=random(633962)
 const count=21800,fl=new Float32Array(count*3),info=new Float32Array(count*3)
 for(let i=0;i<count;i++){
   fl[i*3]=rnd()*47-23.5;fl[i*3+1]=rnd()*21;fl[i*3+2]=rnd()*47-23.5
   info[3*i]=.57+1.23*rnd();info[3*i+1]=rnd();info[3*i+2]=rnd()
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(fl,3));g.setAttribute('snow',new T.BufferAttribute(info,3))
 const uniforms={...shared,height:{value:900},thick:{value:1},windTravel:{value:0}}
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
  vertexShader:`
    attribute vec3 snow;
    uniform float clock,gust,height,thick,windTravel;
    varying float alpha,size,lean,flakeLight;
    void main(){
      vec3 p=position;
      float time=clock*snow.x;
      float a=position.x*2.7+position.z+time*1.56;
      p.x+=.386*sin(a)+(clock*.681+windTravel*2.4)*(.55+snow.y*.7);
      p.x=mod(p.x+23.5,47.)-23.5;
      p.z+=.522*sin(.91*a)+.24*sin(position.x+time*1.4);
      p.y=mod(p.y-time*.891-.2*cos(a*1.52)-windTravel*.94,21.);
      vec4 view=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      float nearFade=smoothstep(.72,2.14,-view.z);
      float ff=1.-smoothstep(22.,39.,-view.z);
      float individual=1.-smoothstep(.529+gust*.326,.73+gust*.252,snow.z);
      float scale=(.841+pow(snow.y,4.)*2.721);
      size=clamp(height*scale*.0167/max(1.,-view.z),1.2,15.);
      gl_PointSize=size*(1.+.47*gust);
      lean=.271+.246*cos(a)+gust*.32;
      flakeLight=.751+.41*snow.y;
      alpha=nearFade*ff*(.288+.573*snow.y)*individual*thick*smoothstep(0.,.27,p.y);
    }
  `,
  fragmentShader:`
   varying float alpha,size,lean,flakeLight;
   void main(){
     vec2 q=gl_PointCoord*2.-1.;
     q.x=(q.x-lean*q.y)*1.32;
     float f=1.-smoothstep(.119,1.,dot(q,q));
     gl_FragColor=vec4(vec3(.941,.955,1.)*flakeLight,alpha*f);
   }
  `
 })
 const o=new T.Points(g,m);o.frustumCulled=false;parent.add(o);o.renderOrder=31
 return uniforms
}
export function hazeTexture(){
 if(maps.haze)return maps.haze
 const rand=random(3289)
 const t=bitmap(256,256,(c,w,h)=>{
    const data=c.createImageData(w,h)
    const randoms=Float32Array.from({length:65536},()=>rand())
    const at=(x,y)=>randoms[(y&255)*256+(x&255)]
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y),a=ease(x-i),b=ease(y-j)
      return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b)
    }
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      const u=i/w,v=j/h
      const x=u-.5,y=v-.5
      const d=Math.hypot(x,y)
      let n=0,f=4,k=.64
      for(let j=0;j<7;j++){n+=noise(u*f+54,v*f+6)*k;k*=.552;f*=2.02}
      const h1=1-ease(d+n*.096,.054,.507)
      const off=4*(i+j*w)
      data.data.set([245,249,255,255*clamp(h1*n*.89)],off)
    }
    c.putImageData(data,0,0)
 },true)
 maps.haze=t;return t
}
export function sparkleTexture(){
 if(!maps.glow)maps.glow=bitmap(128,128,(c,w,h)=>{
   const g=c.createRadialGradient(64,64,0,64,64,64)
   for(const [x,a] of [[0,1],[.08,.621],[.178,.353],[.32,.161],[.553,.071],[.84,.022],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')')
   c.fillStyle=g;c.fillRect(0,0,w,h)
 },true)
 return maps.glow
}
export function corona(p,color,x=0,y=0,z=0,r=.6,strength=1){
 const s=new T.Sprite(new T.SpriteMaterial({map:sparkleTexture(),blending:T.AdditiveBlending,opacity:strength,color,transparent:true,depthWrite:false,fog:false}))
 s.position.set(x,y,z);s.scale.setScalar(r);s.renderOrder=15
 p.add(s);return s
}
const cut=(v)=>Math.max(0,1-Math.abs(v))
export function banner(parent,x,y,z,width,height,rot,seed,large=true){
 const rng=random(seed)
 const sh=group(parent,x,y,z)
 sh.rotation.y=rot
 const m=surf('silk',large?0x77221c:0x842422,{side:T.DoubleSide,tile:.641,fiber:.045,rough:.93})
 const cloth=m.clone()
 cloth.customProgramCacheKey=m.customProgramCacheKey
 cloth.onBeforeCompile=m.onBeforeCompile
 shaderPatch(cloth,'sail'+Number(large),s=>{
   Object.assign(s.uniforms,shared,{seed:{value:seed*.89}})
   s.vertexShader='uniform float clock,gust,seed;varying vec2 cloth;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     cloth=uv;
     float tm=clock*2.+seed, free=1.-uv.y;
     float wind=sin(free*9.41+tm*2.16+sin(tm+position.x*2.2))+sin(tm*3.1+free*15.+position.x*1.5)*.24;
     transformed.x+=free*(.15+.09*sin(tm*1.6)+.28*gust)+free*free*wind*.068;
     transformed.z+=free*free*wind*(.129+.16*gust);
     transformed.y+=free*(.026*sin(tm+position.x*11.)+.084*gust);
   `)
   s.fragmentShader='varying vec2 cloth;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float u=cloth.x,v=cloth.y;
     float r=length(vec2(u-.5,(v-.694)*3.11));
     float border=abs(u-.5);
     float n=noise(cloth*vec2(54.,114.));
     ${large?`
       float ink=1.-smoothstep(.009,.021,abs(r-.299));
       ink+=1.-smoothstep(.018,.034,abs(r-.22));
       ink+=1.-smoothstep(.007,.026,abs(max(abs(u-.5),abs(v-.694)*3.11)-.115));
       ink+=1.-smoothstep(.003,.013,abs(border-.383));
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.219,.111),ink*(.16+.42*n));
     `:''}
     diffuseColor.rgb*=.66+.48*n;
     if(v<.246&&n>.66+v*1.42)discard;
   `)
 })
 const N=large?31:9
 const ends=Array.from({length:N+1},(_,i)=>rng()**2*.143+((i%5)===0?.077:0))
 const g=patch(N,large?24:12,(u,v,i)=>{
   const wind=sin(u*24+seed+v*4.8)
   const f=1-v
   const x=(u-.5)*width+.064*sin(v*5.7+seed)*f
   const y=-height*f+height*ends[i]*f*f*f
   const z=.066*width*wind+sin(v*4+seed)*f*.126
   return [x,y,z,u,v]
 })
 const o=mesh(sh,g,cloth);o.castShadow=false
 return sh
}

function votive(p,c,x,z,rot,seed){
 const pole=group(p,x,0,z)
 pole.rotation.y=rot
 const st=group(pole)
 const height=5.81
 box(st,c.ash,0,.371,0,.724,.747,.652,.044)
 box(st,c.stone,0,.746,0,.567,.154,.523,.038)
 cyl(st,c.bronze,0,.954,0,.165,.266,.387,12)
 cyl(st,c.wood,0,height*.5,0,.054,.112,height,12)
 for(let h of [1.32,1.56,4.99,5.287,5.528,5.739])cyl(st,c.gild,0,h,0,.089,.092,.063,10)
 cyl(st,c.gild,0,6.102,0,.006,.087,.646,6)
 ring(st,c.bronze,0,5.898,0,.236,.024,16)
 rod(st,c.wood,[-.398,5.467,.012],[1.551,5.467,.012],.059,.052,9)
 rod(st,c.frost,[-.407,5.523,.012],[1.572,5.519,.012],.043,.037,8)
 rod(st,c.bronze,[0,4.614,.02],[.437,5.477,.012],.02,.02,6)
 for(let j=0;j<5;j++)rod(st,c.gild,[.262+.236*j,5.51,0],[.262+.236*j,5.319,0],.022,.022,6)
 banner(pole,.724,5.426,.034,1.056,3.349,0,seed)
 banner(pole,1.434,5.433,.103,.119,2.984,-.27,seed+21,false)
 bake(st,{worldUV:.526,shadows:false})
}
export class Weather{
 constructor(parent,c){
   const root=this.root=group(parent)
   this.snow=flurry(root)
   this.mist=[]
   this.fires=[]
   this.wind=0;this.last=null
   const rand=random(18339)
   for(let j=0;j<39;j++){
     let a=j/39*TAU
     const r=14+rand()*12
     const sprite={material:{color:col(0xbbc5d8),opacity:.187},position:V(),scale:V(),visible:true}
     const w=12+rand()*16
     const y=j%3===0?2.871+rand()*4:.42+rand()*1.938
     sprite.scale.set(w,w*(.148+rand()*.133),1)
     this.mist.push({sprite,x:r*sin(a),z:r*cos(a),y,phase:rand()*8})
   }
   for(let s of [-1,1]){
     for(let [x,z,h] of [[2.585,-19.413,6.66],[3.443,17.425,5.141]])this.fires.push(corona(root,0xff8841,s*x,h,z,4.88,.41))
     votive(root,c,s*6.546,-15.149,s===1?.147:.609,s+47)
     votive(root,c,s*13.837,.328,-s*.728,s+59)
     votive(root,c,s*7.962,15.137,PI-.251*s,s+82)
   }
   let j=0
   for(const [x,y,z] of [[9.86,5.218,-10.709],[10.1,5.341,-10.744],[8.468,5.254,-9.972],[-15.418,4.756,4.157],[15.641,3.533,8.885]]){
     banner(root,x,y,z,.105+rand()*.138,.82+rand()*1.531,rand(),j+++.516,false)
   }
 }
 cull(cam){
   const f=cam.matrixWorldInverse.elements
   for(const {sprite} of this.mist){
      const o=sprite.position,z=-(f[2]*o.x+f[6]*o.y+f[10]*o.z+f[14])
      sprite.visible=z>3.1
      if(sprite.visible)sprite.material.opacity*=ease(z,3.1,10.7)
   }
 }
 update(t,dt,height,storm=0,mode='duel'){
   shared.gust.value=storm
   this.wind+=storm*dt
   this.snow.windTravel.value=this.wind;this.snow.height.value=height
   this.snow.thick.value=mode==='choose'?.53:1
   for(const {sprite,x,y,z,phase} of this.mist){
     sprite.position.set(x+4.235*sin(t*.126+phase),y+.51*cos(t*.545+phase),z+.686*sin(t*.14+phase))
     sprite.material.opacity=(mode==='choose'?.175:1)*(.193+.171*storm+.066*sin(t*.47+phase))*ease(Math.hypot(x,z),8,16)
   }
   this.fires.forEach((f,i)=>{f.material.opacity=.427+.056*sin(t*9+i*1.2)+.022*sin(t*14.19+i)})
 }
}

