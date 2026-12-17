import * as T from 'three'
import {lightWorld} from './daylight.js'
import {maps} from './media.js'
import {col} from './mesh.js'
const cache=new Map()
const channels={
  iron:[.14,.36, .86],wood:[.127,.62,.9],hide:[.049,.47,.69],silk:[.075,.73,.6],bark:[.047,.79,1.05],
  rock:[.08,.88,1.25],wall:[.19,.86,1.07],red:[.174,.82,.95],powder:[.38,.93,.6],snow:[.47,.86,.53],flagstone:[.2,.72,1.1],ice:[.157,.5,.5]
}
export const shared={detail:{value:1},clock:{value:0},gust:{value:0},breeze:{value:1}}
export const noiseGLSL=`
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  mat2 r=mat2(1.6,1.2,-1.2,1.6);
  return .54*noise(p)+.275*noise(r*p+1.6)+.13*noise(r*r*p*1.12)+.055*noise(8.7*p);
}
`
export function shaderPatch(mat,key,f){
  const before=mat.onBeforeCompile
  const hash=mat.customProgramCacheKey()
  mat.onBeforeCompile=function(s,r){before.call(this,s,r);f(s,r)}
  mat.customProgramCacheKey=()=>hash+'|'+key
  return mat
}
export function basic(c){return new T.MeshBasicMaterial({color:c})}
export function std(c,roughness=.65,metalness=.1,opt={}){
  return new T.MeshStandardMaterial({color:c,roughness,metalness,...opt})
}
export function glow(c,k=1){
  return new T.MeshBasicMaterial({color:col(c).multiplyScalar(k),toneMapped:false})
}
export function surf(key,c,opts={}){
  const id=key+c+JSON.stringify(opts)
  if(cache.has(id))return cache.get(id)
  const [mid,r,n]=channels[key]
  const {rough=r,metal=key==='iron'?.79:.01,bump=n,tile=1,snow=0,side=0,fiber=0,env=1,patina=0,vertex=false,wear=0,tri=0}=opts
  const isSnow=key==='snow'||key==='powder'
  const m=std(c,rough,metal,{
    side,map:maps[key],normalMap:maps[key+'N'],normalScale:new T.Vector2(bump,bump),
    envMapIntensity:env,vertexColors:vertex
  })
  shaderPatch(m,'detail:'+key+';'+Number(snow>0)+';'+Number(fiber>0)+';'+Number(isSnow)+';'+wear+';'+tri,s=>{
    Object.assign(s.uniforms,{
      patina:{value:patina},samplesPerUV:{value:tile},cover:{value:snow},weave:{value:fiber},filmSnow:{value:maps.snow},iceGrain:{value:maps.tracksN},scaleAvg:{value:mid}
    })
    s.vertexShader='varying vec3 worldP; varying vec3 worldN; uniform float samplesPerUV;\n'+s.vertexShader
    s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vMapUv*=samplesPerUV;
      vNormalMapUv*=samplesPerUV;
    `).replace('#include <project_vertex>',`
      #include <project_vertex>
      worldP=(modelMatrix*vec4(transformed,1.)).xyz;
      worldN=inverseTransformDirection(transformedNormal,viewMatrix);
    `)
    s.fragmentShader=`
      varying vec3 worldP;
      varying vec3 worldN;
      uniform float cover,weave,scaleAvg,patina;
      uniform sampler2D filmSnow,iceGrain;
      ${noiseGLSL}
    `+s.fragmentShader
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      ${tri?`
      vec3 triplane=pow(abs(normalize(worldN)),vec3(3.));
      triplane/=max(.01,dot(vec3(1.),triplane));
      vec3 uv3=worldP*.53;
      vec3 texel=texture2D(map,uv3.zy).rgb*triplane.x+texture2D(map,uv3.xz).rgb*triplane.y+texture2D(map,uv3.xy).rgb*triplane.z;
      `:'vec3 texel=texture2D(map,vMapUv).rgb;'} 
      float luma=dot(texel,vec3(.28,.61,.11));
      float gr=clamp(luma/scaleAvg,.12,3.8);
      float worn=smoothstep(.55,2.,gr);
      diffuseColor.rgb*=mix(vec3(mix(.44+.56*gr,gr,.48)),texel/max(luma,.012)*gr,.14);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.032,.068,.064),patina*smoothstep(1.12,1.78,gr)*.54);
      ${wear?`
        vec2 st=vMapUv;
        // Stable in the garment's UV space, even when it flaps or rolls.
        float coarse=fbm(st*3.94);
        float plate=texture2D(filmSnow,st*.83).r;
        vec3 flecks=texture2D(iceGrain,st*${wear===2?'.689':'.278'}+vec2(.237,.319)).rgb;
        float fiberGrain=flecks.z;
        float scuff=smoothstep(.35,.693,coarse*.58+.49*fiberGrain);
        float splatter=noise(st*33.)*.31+noise(st*103.)*.135;
        float abrasion=smoothstep(.436,.69,plate*.72+.42*fiberGrain+splatter*.19-.114*coarse);
        float nick=smoothstep(.524,.647,plate)*smoothstep(.52,.79,coarse);
        float low=1.-smoothstep(.039,.436,worldP.y);
        float cling=max(0.,worldN.y)*.27+low*.238;
        float winter=.346*coarse+.65*fiberGrain+.236*plate+.36*splatter;
        float crusting=smoothstep(.948,1.176,winter+cling)*(.43+.49*combat);
        diffuseColor.rgb*=clamp(.321+.7*coarse+.49*fiberGrain+.44*plate,.436,1.428);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.143,.126,.112),nick*.664+scuff*.086);
        diffuseColor.rgb+=vec3(.082,.083,.086)*abrasion*(.13+.817*scuff);
        diffuseColor.rgb+=vec3(.043,.046,.048)*smoothstep(.56,.77,winter)*(.31+max(0.,worldN.y));
      `:''}
      ${key==='bark'?`
        float burl=fbm(vMapUv*vec2(12.,3.4));
        float knot=texture2D(map,vMapUv*vec2(1.863,.736)+vec2(.037,burl*.058)).r;
        float scar=clamp(10.43*knot+.71*burl+.521*(gr-.89)-.27,0.,1.45);
        diffuseColor.rgb*=.72+scar*1.71;
        vec3 lichen=vec3(.135,.138,.091);
        diffuseColor.rgb=mix(diffuseColor.rgb,lichen,smoothstep(.69,.86,burl*.68+knot*3.87)*.76);
        float windSide=clamp(.44+worldN.y*.52-.366*worldN.x,0.,1.);
        float snowflakes=texture2D(iceGrain,vMapUv*.54).z;
        float caught=smoothstep(.931,1.112,windSide*.494+.336*scar+.727*snowflakes);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.456,.503,.596),caught);
      `:''}
      ${snow>0?`
        vec2 puv=worldP.xz+worldP.y*vec2(.17,.55);
        float ns=fbm(puv*1.65)+.139*(noise(puv*21.)-.51);
        float build=worldN.y+(ns-.5)*.924+(gr-.91)*.17+(cover-1.)*.65;
        float frost=smoothstep(.664,.836,build);
        float dust=texture2D(iceGrain,puv*.43).b;
        // Wind-driven icy fragments lodging in cracks and at the base of walls.
        float base=(1.-smoothstep(.12,1.,worldP.y))*.27;
        float windward=dot(worldN,vec3(-.25,.46,.17));
        float rime=smoothstep(.915,1.091,dust*.841+ns*.431+clamp(windward,0.,1.)*.592+.74*base+.31*(gr-1.));
        frost=max(frost,rime*.763);
        vec3 ice=texture2D(filmSnow,puv*.48).rgb;
        diffuseColor.rgb=mix(diffuseColor.rgb,ice*vec3(1.17,1.26,1.44),frost);
      `:''}
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(roughness + (1.-gr)*.17, .18,1.);
      ${wear?`
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.526,.593,.68),crusting*.853);
        roughnessFactor=clamp(roughnessFactor+crusting*.43+.086*(scuff-.43)-.069*abrasion,.197,1.);
      `:''}
      ${snow>0?'roughnessFactor=mix(roughnessFactor,.88,frost);':''}
    `).replace('#include <metalnessmap_fragment>',`
      float metalnessFactor=metalness*(1.-patina*worn*.37)${wear?'*(1.-crusting)':''}${snow>0?'*(1.-frost)':''};
    `).replace('#include <normal_fragment_maps>',`
      vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
      ${['powder','snow','ice','flagstone'].includes(key)?'mapN.z=sqrt(max(.05,1.-dot(mapN.xy,mapN.xy)));':''}
      ${wear?'mapN.xy+=.358*(flecks.xy-vec2(.617,.618))+.024*(scuff-.54);':''}
      mapN.xy*=normalScale${snow>0?'*(1.-frost*.68)':''};
      ${tri?`
        vec2 tx=texture2D(normalMap,uv3.zy).xy-.5;
        vec2 ty=texture2D(normalMap,uv3.xz).xy-.5;
        vec2 tz=texture2D(normalMap,uv3.xy).xy-.5;
        vec3 triN=vec3(0.,tx.y,tx.x)*triplane.x+vec3(ty.x,0.,ty.y)*triplane.y+vec3(tz.x,tz.y,0.)*triplane.z;
        normal=normalize(normal+mat3(viewMatrix)*triN*normalScale.x*1.71);
      `:'normal=normalize(tbn*mapN);'} 
    `).replace('#include <opaque_fragment>',`
      ${fiber? 'outgoingLight+=vec3(.58,.68,.85)*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.)*weave;':''}
      ${isSnow?'outgoingLight+=.034*diffuseColor.rgb;':''}
      #include <opaque_fragment>
    `)
    lightWorld(s)
  })
  cache.set(id,m)
  return m
}

