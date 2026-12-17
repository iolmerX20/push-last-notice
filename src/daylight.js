import * as T from 'three'
import {maps} from './media.js'

const field=`
uniform highp sampler3D skyField;
uniform float timeOfDay, combat;
float probe(vec3 p){
  vec3 coord=(p+vec3(24.,.75,24.))/vec3(48.,16.,48.);
  vec3 edges=smoothstep(vec3(.443,.436,.443),vec3(.5),abs(coord-.5));
  return mix(texture(skyField,coord).r,1.,max(max(edges.x,edges.y),edges.z));
}
float lamps(vec3 p){
  vec2 q=vec2(abs(p.x),p.z);
  vec3 b=vec3(q.x-2.586,p.y-6.69,q.y+19.814);
  vec3 v=vec3(q.x-3.443,p.y-5.116,q.y-17.912);
  return min(1.34,.91/(.48+dot(b,b))+1.32/(.47+dot(v,v)))*(.946+.051*sin(timeOfDay*9.));
}
`

export const fieldUniforms={timeOfDay:{value:0},combat:{value:0}}
// These meshes share one diffuse visibility volume. Sample off the geometry to
// account for sub-voxel details near masonry, under the eaves and in the vault.
export function lightWorld(s,ground=false){
  Object.assign(s.uniforms,fieldUniforms,{skyField:{value:maps.skyField}})
  s.fragmentShader=field+s.fragmentShader.replace('#include <aomap_fragment>',`
    #include <aomap_fragment>
    vec3 surfacePoint=${ground?'field':'worldP'};
    vec3 axisN=${ground?'vec3(0.,1.,0.)':'normalize(worldN)'};
    vec3 sampleOrigin=surfacePoint+axisN*.204;
    float occ=probe(sampleOrigin+vec3(0.,.062,0.))*.65+probe(sampleOrigin+axisN*.298+vec3(0.,.127,0.))*.35;
    float sky=clamp(.24+1.04*occ,0.,1.);
    float indirect=sky*(.52+.48*sky);
    reflectedLight.indirectDiffuse*=indirect;
    reflectedLight.indirectSpecular*=indirect;
    reflectedLight.directDiffuse*=.46+.54*sky;
    reflectedLight.directSpecular*=.42+.58*sky;
    vec3 reflectedFire=vec3(1.,.345,.087)*lamps(surfacePoint);
    totalEmissiveRadiance+=(.65*diffuseColor.rgb+.021)*reflectedFire;
  `)
}

// Camera-facing cut for scenery only. A high jump can place the boom inside
// a pine even when the actor and marker are perfectly framed. Keep foreground
// geometry in the normal and cached shadow maps while clearing the sightline.
const depth={value:new T.Vector2(-2,-2)}
export function clearView(cam,h,wide=0,coatRadius=0){
  if(!h){depth.value.set(-2,-2);return}
  cam.updateMatrixWorld(true)
  const v=cam.matrixWorldInverse.elements
  const y=coatRadius?h.y+coatRadius:1.18
  const z=-(v[2]*h.x+v[6]*y+v[10]*h.z+v[14])-coatRadius
  depth.value.set(Math.max(3.61,z+.395),Math.max(4.14,z+1.17+wide*3.1))
}
export function cameraCut(roots){
  const variants=new Map()
  for(const root of roots)root.traverse(o=>{
    if(!o.isMesh||o.material.isShaderMaterial)return
    const base=o.material
    if(!variants.has(base)){
       const m=base.clone()
       m.onBeforeCompile=function(s,r){
          base.onBeforeCompile.call(this,s,r)
          s.uniforms.sightDepth=depth
          s.fragmentShader='uniform vec2 sightDepth;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
            #include <clipping_planes_fragment>
            float front=1./gl_FragCoord.w;
            float limit=${base.isMeshLambertMaterial?'sightDepth.y':'sightDepth.x'};
            if(front<limit){
               float noiseCut=fract(52.982*.999937*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
               if(front<limit-.523*noiseCut)discard;
            }
          `)
       }
       const code=base.customProgramCacheKey()+'-cut'
       m.customProgramCacheKey=()=>code
       variants.set(base,m)
    }
    o.material=variants.get(base)
  })
}

// Percentage closer soft shadows on the snow. An eight-point blocker search
// estimates the occluder's height. The projected penumbra widens during a leap.
const softShadow=`
  vec2 texel=vec2(1.)/shadowMapSize;
  float noisePhi=fract(52.982*.999937*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283185;
  vec2 dv=vec2(sin(noisePhi),cos(noisePhi));
  mat2 rotatePoisson=mat2(-.73737,-.67549,.67549,-.73737);
  float occluder=0.,nOcc=0.;
  for(int i=0;i<8;i++){
    float z=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+dv*texel*float(i)*1.12));
    if(z<shadowCoord.z-.0005){occluder+=shadowCoord.z-z;nOcc+=1.;}
    dv=rotatePoisson*dv;
  }
  shadow=1.;
  if(nOcc>.5){
     float penumbra=clamp(.75+occluder/nOcc*178.,1.02,14.);
     float sum=0.;
     for(int i=0;i<19;i++){
       dv=rotatePoisson*dv;
       float r=sqrt((float(i)+.33)/19.);
       vec2 p=shadowCoord.xy+dv*texel*penumbra*r;
       sum+=texture2DCompare(shadowMap,p,shadowCoord.z-.00036-.00015*penumbra*r);
     }
     shadow=.069+.931*sum/19.;
  }
`
const shadowCode=T.ShaderChunk.shadowmap_pars_fragment.replace(/(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))[^]*?(#elif defined\( SHADOWMAP_TYPE_VSM \))/, '$1\n'+softShadow+'\n$2')
export function filterShadow(s){
 s.fragmentShader=s.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowCode)
}

