import * as T from 'three'
import {mesh,group,V,col} from './mesh.js'
import {maps,loadResources} from './media.js'
import {fieldUniforms} from './daylight.js'
import {shared,noiseGLSL} from './surface.js'
import {Lens} from './lens.js'
import {PI,clamp} from './math.js'
import {setGroomDetail} from './groom.js'

function panorama(world){
 const m=new T.ShaderMaterial({
  uniforms:{rangeMap:{value:maps.range},...shared},
  vertexShader:`
    varying vec3 eyeRay;
    void main(){
      eyeRay=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w*.9999;
    }`,
  fragmentShader:`
    varying vec3 eyeRay;
    uniform sampler2D rangeMap;uniform float clock,gust;
    ${noiseGLSL}
    void main(){
      vec3 d=normalize(eyeRay);
      float a=atan(d.x,-d.z)/6.2831853;
      float v=.122+asin(clamp(d.y,-1.,1.))*1.233;
      vec2 uv=vec2(1.-abs(fract(a+.286)*2.-1.),v);
      vec3 col=texture2D(rangeMap,uv).rgb;
      float vapor=fbm(d.xz*4.1+d.y*6.2+clock*vec2(.0075,.0001));
      vec3 fog=vec3(.445,.498,.606);
      vec3 sky=fog*(.87+.51*vapor);
      col=mix(col*vec3(.89,.936,1.04),sky,.04+.96*smoothstep(.839,1.02,v));
      col=mix(col,fog,(1.-smoothstep(-.07,.35,v))*.57);
      col=mix(col,fog,(.26*gust+.16*vapor));
      gl_FragColor=vec4(col,1.);
    }`,side:T.BackSide,depthWrite:false
 })
 const bg=mesh(world,new T.SphereGeometry(3,80,48),m)
 bg.castShadow=bg.receiveShadow=bg.frustumCulled=false;bg.renderOrder=50
 return bg
}
export class Stage{
 constructor(canvas){
  const renderer=this.r=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false,stencil:false})
  renderer.info.autoReset=false
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.toneMapping=T.NoToneMapping
  this.lens=new Lens(renderer)
  this.world=new T.Scene()
  this.cam=new T.PerspectiveCamera(42,1,.088,141)
  this.world.fog=new T.FogExp2(0x959eb5,.0153)
  this.world.background=col(0x9ca8bb)
  this.time=0;this.opts={}
  // Free dependent framebuffer objects while the old GL is still current.
  // Disposing them after restoration would address the wrong context.
  canvas.addEventListener('webglcontextlost',()=>{
    this.sun?.shadow.map?.dispose()
    const {scene,graded,ao,pyramid,history}=this.lens
    for(const target of [scene,graded,ao,...pyramid,...history,this.lens.air.target,this.lens.veil])target.dispose()
  })
 }
 async load(fn){
   await loadResources(fn)
   const {world}=this
   world.environment=maps.env
   world.environmentIntensity=.285
   world.environmentRotation.y=1.27
   this.sky=panorama(world)
   const hemi=this.hemi=new T.HemisphereLight(0xd3e0ff,0x9392a1,.843)
   world.add(hemi)
   const sun=this.sun=new T.DirectionalLight(0xfff4e3,1.95)
   sun.position.set(-16,31,-12)
   sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
   Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.5,far:83})
   sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.023;sun.shadow.bias=-.000225
   world.add(sun,sun.target)
   this.rim=new T.DirectionalLight(0xc9dcff,.834)
   this.rim.position.set(6,4,-10)
   world.add(this.rim)
   this.flash=new T.PointLight(0xffca74,0,8,2)
   world.add(this.flash)
   this.lens.flash=this.flash;this.lens.sun=this.sun
 }
 restore(){
   this.r.info.autoReset=false
   // The prefiltered sky has a CPU copy. Three re-uploads ordinary
   // texture data when the GL context returns.
   this.world.environment=maps.env
 }
 resize(w=innerWidth,h=innerHeight,q=1,fixed=false,budget=0){
   this.width=w;this.height=h;this.quality=q;shared.detail.value=q
   const target=budget||[1060,1352,1440][q]
   const scale=fixed?1:Math.min(devicePixelRatio||1,target/Math.sqrt(w*h*1.7778))
   const W=Math.round(w*scale),H=Math.round(h*scale)
   // Keep UI and drawing output independent of the shading resolution.
   const display=fixed?1:Math.max(scale,Math.min(devicePixelRatio||1,[1216,1632,2120][q]/Math.sqrt(w*h*1.7778)))
   const width=Math.round(w*display),height=Math.round(h*display)
   this.r.setSize(width,height,false)
   this.cam.aspect=w/h;this.cam.updateProjectionMatrix()
   this.lens.size(W,H,q,width/W)
   setGroomDetail([.36,.71,fixed||budget>2000?1:.886][q])
   this.pixH=H
 }
 draw(t,props={}){
   shared.clock.value=t;this.time=t;fieldUniforms.timeOfDay.value=t
   this.print?.prepare()
   this.lens.draw(this.world,this.cam,t,props)
 }
}

