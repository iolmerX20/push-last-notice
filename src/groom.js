import * as T from 'three'
import {PI,TAU,random,clamp,mix,ease,smooth,sin,cos} from './math.js'
import {V,col,mesh,patch} from './mesh.js'
import {maps} from './media.js'
import {noiseGLSL,shared,shaderPatch,std} from './surface.js'

const table=new Float32Array(65536)
const rng=random(12928214)
for(let i=0;i<table.length;i++)table[i]=rng()
function noise(x,y,z){
  const u=Math.floor(x),v=Math.floor(y),w=Math.floor(z)
  const a=smooth(x-u),b=smooth(y-v),c=smooth(z-w),i=u+v*263+w*3761+12355
  const p=j=>mix(table[j&65535],table[(j+1)&65535],a)
  return mix(mix(p(i),p(i+263),b),mix(p(i+3761),p(i+4024),b),c)
}
const cache=new Map()
export const kinds={
  body:{r:2.16,length:.371,width:.0117,amount:172000},
  ear:{r:.415,length:.094,width:.0069,amount:8400},
  paw:{r:.444,length:.106,width:.0068,amount:10240},
  foot:{r:.407,length:.089,width:.0067,amount:8140},
  joint:{r:.412,length:.126,width:.009,amount:3600},
}
function skin(kind,x,y,z){
 if(kind==='body'){
   const wobble=(noise(x*5,y*6,z*4)-.53)*.028
   const mass=1+.082*y-.038*y*y+wobble
   return [x*2.235*mass,y*(2.118+wobble),z*2.05*mass]
 }
 const r=kinds[kind].r
 return [x*r,y*r,z*r]
}
export function faceDepth(x,y){return 2.05*(1+.082*y/2.1-.01*y*y)*Math.sqrt(Math.max(.01,1-(x/2.235)**2-(y/2.118)**2))}
export function coat(kind){
 if(cache.has(kind))return cache.get(kind)
 const {amount:N,r,length,width}=kinds[kind],main=kind==='body'
 const base=patch(main?96:32,main?64:20,(u,v)=>{
   const a=u*TAU,b=(v-.5)*PI
   const x=sin(a)*cos(b),y=sin(b),z=cos(a)*cos(b)
   let p=skin(kind,x,y,z)
   return [...p,u,v]
 },false,true)
 const rand=random(7203+N)
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-.56,0,0,.56,0,0,-.55,.29,0,.55,.29,0,-.31,.68,0,.31,.68,0,.02,1,0,-.478,.481,0,.478,.481,0],3))
 const curved=new T.Uint16BufferAttribute([0,1,2,2,1,3,2,3,4,4,3,5,4,5,6],1)
 const short=new T.Uint16BufferAttribute([0,1,7,7,1,8,7,8,6],1)
 g.setIndex(curved)
 const roots=new Float32Array(N*3),bend=new Float32Array(N*3),data=new Float32Array(N*4)
 for(let i=0;i<N;i++){
   const a=rand()*TAU
   const y=rand()*2-1,t=Math.sqrt(1-y*y),x=sin(a)*t,z=cos(a)*t
   const [px,py,pz]=skin(kind,x,y,z)
   const mask=main&&z>.5?1-ease(Math.hypot(x*1.1,(y+.04)*1.6),.25,.68):0
   const freq=main?11.2:5.5
   const A=noise(x*freq,y*freq,z*freq)
   const B=noise(z*freq*.84,x*freq*.84,y*freq*.84)
   const C=noise(x*41,y*41,z*41)
   const curl=noise(y*6,z*6,x*6)
   const side=x<0?-1:1
   const plume=(A-.5)*.84+(B-.5)*.68+(C-.5)*.61
   const top=ease(y,.47,.94)
   const snow=noise(x*7,y*8,z*7)*.49+noise(z*22,x*22,y*22)*.34+noise(y*52,x*52,z*52)*.17
   let frost=ease(snow+y*.77+(rand()-.5)*.26,.934,1.179)*ease(y,.384,.776)
   if(!main)frost*=kind==='ear'?.89:.39
   const stray=rand()<.066
   let l=length*(.51+rand()*.65+plume*.38+(stray?.92:0))*(1-.81*mask)*(1-.29*frost)
   if(main&&z>.64){
     const dist=Math.min(Math.hypot((Math.abs(px)-.585)*.72,(py-.095)),Math.hypot(Math.max(0,Math.abs(px)-.39),py+.343))
     l*=.407+.593*ease(dist,.165,.54)
   }
   const variance=(stray?.64:.29)+.17*top
   const swing=side*(.14+mask*.94+y*.09)+(A-.5)*1.25+(C-.5)*.49+(rand()-.5)*variance*2
   const down=-.95+.58*top+mask*(y>.034?1.26:.12)+(B-.5)*1.2+(rand()-.5)*variance*2
   const depth=.34*(curl-.42)-.1-.23*top+(rand()-.5)*variance*1.6
   const d=swing*x+down*y+depth*z
   const radial=.51+plume*.24+rand()*.29+.08*top
   roots[i*3]=px;roots[i*3+1]=py;roots[i*3+2]=pz
   bend[i*3]=(swing+x*(radial-d))*l
   bend[i*3+1]=(down+y*(radial-d))*l
   bend[i*3+2]=(depth+z*(radial-d))*l
   data[i*4]=(rand()*.36+A*.28+B*.14+C*.14+curl*.08)*.97+.03
   data[i*4+1]=l
   data[i*4+2]=frost
   data[i*4+3]=width*(stray?.47:1)*(.46+rand()*.87)*(1+frost*.69)
 }
 for(const [name,arr,size] of [['root',roots,3],['bend',bend,3],['groom',data,4]])g.setAttribute(name,new T.InstancedBufferAttribute(arr,size))
 if(maps.coatLight){
   let offset=0
   for(const [name,params] of Object.entries(kinds)){
     if(name===kind)break
     offset+=params.amount
   }
   const data=maps.coatLight.subarray(offset*4,(offset+N)*4)
   if(data.length!==4*N)throw Error('Missing coat transfer for '+kind)
   g.setAttribute('optical',new T.InstancedBufferAttribute(data,4,true))
 }
 g.instanceCount=N
 g.boundingSphere=new T.Sphere(V(),r+1.1)
 g.userData.maxCount=N
 cache.set(kind,{base,g,curved,short})
 return {base,g}
}

export function furUniforms(phantom){
 return {...shared,
    strikeAxis:{value:V(0,0,1)},strikeWave:{value:new T.Vector2(100,0)},limbs:{value:Array.from({length:4},()=>V(50,50,50))},flashOrigin:{value:new T.Vector4(0,0,0,0)},flashHue:{value:col(0xffcc98)},gustLocal:{value:V()},charge:{value:0},hiss:{value:0},hit:{value:0},width:{value:1/900},phase:{value:phantom?1:0},alpha:{value:1},
    rimDir:{value:V(-.41,.84,-.35).normalize()},snowfall:{value:1}}
}
function velvet(uniforms,phantom){
 const m=std(0x641114,.91,0,{transparent:phantom,depthWrite:!phantom})
 shaderPatch(m,'richVelvet'+Number(phantom),s=>{
  Object.assign(s.uniforms,uniforms)
  s.vertexShader='varying vec3 rest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n rest=position;')
  s.fragmentShader=`varying vec3 rest;
   uniform float phase,hit,charge,alpha,snowfall;
   uniform vec3 strikeAxis;
   uniform vec2 strikeWave;
   ${noiseGLSL}
  `+s.fragmentShader.replace('#include <map_fragment>',`
    vec3 n=normalize(rest);
    vec2 p=rest.xy+.32*rest.z;
    float tufts=fbm(p*14.);
    float hairs=noise(p*vec2(288.,63.)+tufts*6.);
    float white=smoothstep(.922,1.257,tufts+n.y*.71)*snowfall;
    vec3 hair=mix(vec3(.045,.002,.003),vec3(.317,.012,.007),tufts*(.36+hairs*.64));
    hair*=.63+.37*max(0.,n.y)+.18*charge;
    diffuseColor.rgb=mix(hair,vec3(.73,.77,.85),white);
    float warmth=max(0.,dot(n,strikeAxis));
    warmth*=warmth;warmth*=warmth;
    totalEmissiveRadiance+=(vec3(.043,.004,.002)+vec3(.356,.087,.019)*warmth*warmth*strikeWave.y)*hit;
    totalEmissiveRadiance+=vec3(.65,.023,.009)*phase;
    diffuseColor.a=alpha*mix(1.,.291,phase);
  `)
 })
 return m
}
const vs=`
 attribute vec3 root;
 attribute vec3 bend;
 attribute vec4 groom;
 // x and y store transmittance in the lower and upper coat. zw is the
 // octahedrally packed direction from which the fibres receive most light.
 attribute vec4 optical;
 vec3 bentNormal(vec2 code){
    vec2 p=code*2.-1.;
    vec3 n=vec3(p,1.-abs(p.x)-abs(p.y));
    n.xy+=mix(vec2(1.),vec2(-1.),step(vec2(0.),n.xy))*max(0.,-n.z);
    return normalize(n);
 }
 uniform float clock,charge,hiss,hit,width,phase,snowfall;
 uniform vec3 gustLocal,rimDir,flashHue,strikeAxis;
 uniform vec2 strikeWave;
 uniform vec4 flashOrigin;
 uniform vec3 limbs[4];
 float contact(vec3 v){return 1.-smoothstep(.162,.838,dot(v,v));}
 varying vec3 dye;
 varying float zFog;
 void main(){
   float f=position.y;
   float r=groom.x;
   float len=groom.y;
   vec3 norm=normalize(root);
   vec3 centreEye=(modelViewMatrix*vec4(root,1.)).xyz;
   // Back hemisphere: only skip strands too short to reach the silhouette.
   float away=dot(normalize(mat3(modelViewMatrix)*norm),normalize(-centreEye));
   if(phase<.5&&away<-.496-len*.85-hiss*.19){
      gl_Position=vec4(0.,0.,2.,1.);zFog=0.;dye=vec3(0.);return;
   }
   vec3 flutter=vec3(.76,-.07,.27)*sin(clock*2.85+root.y*6.2+root.x*2.7+r*1.1);
   vec3 fly=(gustLocal+flutter*.123)*len;
   vec3 fur=mix(bend,norm*len*2.15,hiss);
   vec3 split=vec3(sin(r*43.+root.y*6.7),cos(r*27.3),sin(r*5.7+root.x*6.67));
   vec3 kink=split*len*.36;
   vec3 a=root-norm*.0025;
   vec3 b=norm*len*.58+fur*.15+kink+fly*.09;
   vec3 c=fur+fly;
   float flare=0.,bristle=0.;
   if(strikeWave.x<.482&&dot(root,root)>2.){
      // Keep the disturbance attached to the moving body, even through a flip.
      float delay=strikeWave.x;
      float distanceToHit=2.17*length(norm-strikeAxis);
      float radius=delay*6.82+.077;
      float inner=1.-smoothstep(.14,.989,distanceToHit);
      float band=(distanceToHit-radius)/(.231+.17*delay);
      bristle=exp(-band*band-delay*5.77)*strikeWave.y;
      flare=inner*strikeWave.y;
      vec3 lateral=norm*dot(norm,strikeAxis)-strikeAxis;
      c+=len*(norm*(bristle*.597-flare*hit*.782)+lateral*flare*hit*1.67);
      b+=len*.111*norm*bristle;
   }
   vec3 point=a+2.*f*(1.-f)*b+c*f*f;
   vec3 tangent=normalize(2.*mix(b,c-b,f)+.0001);
   vec4 view=modelViewMatrix*vec4(point,1.);
   vec3 viewDir=normalize(-view.xyz);
   vec3 viewT=normalize(mat3(modelViewMatrix)*tangent);
   vec3 side=cross(viewDir,viewT);
   float pixels=width*abs(view.z)/projectionMatrix[1][1];
   float strand=max(groom.w*length(modelViewMatrix[1].xyz),pixels*1.22);
   view.xyz+=normalize(side+.0001)*strand*position.x;
   gl_Position=projectionMatrix*view;
   zFog=-view.z;
   vec3 n=normalize(mat3(modelMatrix)*norm);
   vec3 T=normalize(mat3(modelMatrix)*tangent);
   vec3 V=normalize(viewDir*mat3(viewMatrix));
   vec3 H=normalize(V+rimDir);
   float facing=clamp(dot(n,V),0.,1.);
   float rim=pow(1.-facing,2.7);
   float loose=clamp(2.35*(f-.365),0.,1.);
   float escape=mix(optical.x,optical.y,loose);
   escape=mix(escape,1.,smoothstep(.764,1.08,f)*.657);
   vec3 bent=normalize(mat3(modelMatrix)*bentNormal(optical.zw));
   float soft=clamp(dot(bent,rimDir)*.565+.459,0.,1.);
   float deep=1.-smoothstep(-.77,.193,n.y);
   float ambient=mix(.606,1.312,escape)*(.73+.303*soft);
   float occlusion=mix(ambient,1.,.276+.261*hiss);
   // Two shifted cylindrical reflection lobes. The blue skylight catches
   // stray fibres and the warmer return is strongest near the silhouette.
   float v=dot(T,H);
   float spec=pow(max(0.,1.-(v+.089)*(v+.089)),46.);
   float glancing=dot(T,normalize(V+vec3(.39,.73,-.52)));
   float scatter=pow(max(0.,1.-glancing*glancing),19.);
   float fleck=smoothstep(.536,.811,r);
   float canopy=smoothstep(-.123,1.,n.y);
   float light=(.347+.552*soft+.155*n.y)+.124*rim;
   float sheath=.493+.751*f;
   float specular=(spec*(.055+.246*rim)*(.064+soft)+scatter*(.026+.167*rim)*(.24+.79*canopy))*sheath;
   float tip=clamp(.533+r*.46+f*.23,0.,1.5);
   vec3 red=mix(vec3(.061,.002,.003),vec3(.377,.016,.009),r)*tip;
   red*=vec3(1.+charge*.246,1.,1.);
   vec3 pigment=red*light*sheath*(1.+.214*fleck);
   pigment*=occlusion*(1.-vec3(.244,.083,.061)*deep);
   pigment+=vec3(.006,.005,.006)*(.47+deep)*sheath;
   float lustre=(.292+fleck*2.087)*(.49+.996*escape)*(.74+.402*soft);
   pigment+=vec3(.941,.742,.732)*specular*lustre;
   float halo=smoothstep(.362,.824,rim)*soft;
   pigment+=vec3(.427,.254,.258)*halo*f*escape;
   pigment+=vec3(.213,.095,.086)*rim*soft*(.239+r);
   float ice=clamp(groom.z*snowfall*(.772+f*.611),0.,1.);
   float sparkle=smoothstep(.74,.97,r)*smoothstep(.34,.72,soft)*f*f;
   vec3 snowLight=vec3(.714,.79,.951)*(.186+.796*soft+.214*r)*sheath*(.54+.638*escape);
   dye=mix(pigment,snowLight+sparkle*1.52,ice);
   if(phase<.5&&dot(root,root)>2.){
      // Soft self-occlusion where paws fold against the larger moving coat.
      float joints=contact(point-limbs[0])+contact(point-limbs[1])+contact(point-limbs[2])+contact(point-limbs[3]);
      dye*=1.-min(.51,joints*.454);
   }
   if(flashOrigin.w>.03){
      vec3 toLamp=flashOrigin.xyz-(modelMatrix*vec4(point,1.)).xyz;
      float k=flashOrigin.w*max(0.,.16+.84*dot(n,normalize(toLamp)))/(.963+dot(toLamp,toLamp));
      dye+=min(3.,k)*flashHue*(pigment+.107)*(.105+.099*f);
   }
   float heat=flare*(.521+.648*r);
   dye+=hit*(vec3(.049,.004,.002)+heat*vec3(.648,.166,.042))*(1.-f*.54);
   dye+=bristle*vec3(.223,.086,.037)*(.16+.85*fleck)*sheath;
   dye+=phase*vec3(.654,.014,.006)*(.16+rim+f*.14);
 }
`
const fs=`
 uniform float alpha,phase,shroud;
 uniform vec3 mist;
 varying vec3 dye;
 varying float zFog;
 void main(){
   float fog=1.-exp(-shroud*shroud*zFog*zFog);
   gl_FragColor=vec4(mix(dye,mist,fog),alpha*mix(1.,.18,phase));
 }
`
export function createCoat(uniforms,phantom=false){
 const baseMat=velvet(uniforms,phantom)
 const hairMat=new T.ShaderMaterial({uniforms:{...uniforms,shroud:{value:.024},mist:{value:col(0xa6afc0)}},
    vertexShader:vs,fragmentShader:fs,side:T.DoubleSide,transparent:phantom,depthWrite:!phantom})
 hairMat.forceSinglePass=true
 return function coatMesh(parent,kind){
    const {base,g}=coat(kind)
    const m=mesh(parent,base,baseMat)
    m.castShadow=!phantom
    let shape=g
    if(phantom){
      shape=new T.InstancedBufferGeometry()
      shape.attributes=g.attributes;shape.index=cache.get(kind).short;shape.boundingSphere=g.boundingSphere;shape.instanceCount=Math.floor(g.instanceCount*.18)
    }
    const layers=mesh(parent,shape,hairMat)
    layers.castShadow=false;layers.receiveShadow=false
    layers.renderOrder=phantom?6:1
    const center=V()
    const baseCount=phantom?shape.instanceCount:g.userData.maxCount
    layers.onBeforeRender=(renderer,scene,camera)=>{
      if(currentDetail<.99){
         center.setFromMatrixPosition(layers.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
         const scale=camera.projectionMatrix.elements[5]*layers.matrixWorld.getMaxScaleOnAxis()
         const estimate=scale*2.198/Math.max(.001,uniforms.width.value*-center.z)
         // The same deterministic prefix is used on the way in and out,
         // so increasing density does not rearrange hairs already visible.
         const k=phantom?Math.sqrt(currentDetail)*.83:currentDetail
         const coverage=.235+.765*ease(estimate,88,currentDetail>.8?519:414)
         shape.instanceCount=Math.floor(baseCount*k*coverage)
      }else shape.instanceCount=baseCount
      if(scene.fog){
        hairMat.uniforms.shroud.value=scene.fog.density
        hairMat.uniforms.mist.value=scene.fog.color
      }
    }
    return m
 }
}
let currentDetail=1
export function setGroomDetail(k=1){
  currentDetail=k
  for(const {g,short,curved} of cache.values()){
   g.instanceCount=Math.floor(g.userData.maxCount*k)
   g.setIndex(k>.8?curved:short)
 }
}

