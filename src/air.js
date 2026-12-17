import * as T from 'three'
import {hazeTexture} from './weather.js'

// Mist and kicked-up powder have little high-frequency information but very high
// overlap. Draw them to their own smaller premultiplied buffer. Use the actual
// view depths from the opaque pass to soften every intersection with the world.
const LIMIT=648
const vert=`
 attribute vec4 ori;
 attribute vec4 tint;
 attribute vec4 axes;
 varying vec2 uv0;
 varying float reach,depthZ;
 varying vec4 pigment;
 void main(){
   vec4 center=modelViewMatrix*vec4(ori.xyz,1.);
   vec2 offset=position.xy*axes.xy;
   float t=ori.w;
   center.xy+=mat2(cos(t),-sin(t),sin(t),cos(t))*offset;
   uv0=uv;
   depthZ=-center.z;
   pigment=tint;
   float fade=smoothstep(.57,2.25,depthZ);
   pigment.a*=fade;
   reach=axes.z;
   gl_Position=depthZ<.57?vec4(0.,0.,2.,1.):projectionMatrix*center;
 }
`
const frag=`
 uniform sampler2D fleeces;
 uniform sampler2D sceneZ;
 uniform vec2 inverseSize;
 uniform vec2 clips;
 varying vec2 uv0;
 varying vec4 pigment;
 varying float depthZ,reach;
 void main(){
    float opacity=texture2D(fleeces,uv0).a*pigment.a;
    if(opacity<.0019)discard;
    float z=texture2D(sceneZ,gl_FragCoord.xy*inverseSize).r;
    float dist=clips.x*clips.y/max(.00001,clips.y+z*(clips.x-clips.y));
    opacity*=smoothstep(-.035,reach,dist-depthZ);
    gl_FragColor=vec4(pigment.rgb,opacity);
 }
`
export class Air{
 constructor(){
   this.world=new T.Scene()
   this.target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false})
   this.g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
   for(const name of ['ori','tint','axes']){
     const a=this[name]=new T.InstancedBufferAttribute(new Float32Array(LIMIT*4),4)
     a.setUsage(T.DynamicDrawUsage);this.g.setAttribute(name,a)
   }
   this.attributes=[this.ori,this.tint,this.axes]
   this.u={fleeces:{value:hazeTexture()},sceneZ:{value:null},clips:{value:new T.Vector2()},inverseSize:{value:new T.Vector2()}}
   const m=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:this.u,
         depthWrite:false,depthTest:false,transparent:true,toneMapped:false})
   const o=new T.Mesh(this.g,m);o.frustumCulled=false
   this.world.add(o)
   this.black=new T.Color()
   this.mist=[]
   this.reset()
 }
 reset(){this.g.instanceCount=0}
 put(x,y,z,w,h,rotation,c,a,reach){
   const i=this.g.instanceCount
   if(i>=LIMIT||a<.006)return
   this.ori.setXYZW(i,x,y,z,rotation)
   this.tint.setXYZW(i,c.r,c.g,c.b,a)
   this.axes.setXYZW(i,w,h,reach,0)
   this.g.instanceCount++
 }
 draw(r,cam,depth){
   const n=this.g.instanceCount
   for(const {sprite:s} of this.mist){
     if(!s.visible)continue
     const {x,y,z}=s.position
     this.put(x,y,z,s.scale.x,s.scale.y,0,s.material.color,s.material.opacity,1.67)
   }
   for(const a of this.attributes){
     a.clearUpdateRanges();a.addUpdateRange(0,this.g.instanceCount*4);a.needsUpdate=true
   }
   this.u.clips.value.set(cam.near,cam.far)
   this.u.sceneZ.value=depth
   this.u.inverseSize.value.set(1/this.target.width,1/this.target.height)
   const alpha=r.getClearAlpha()
   r.getClearColor(this.black)
   r.setClearColor(0,0)
   r.setRenderTarget(this.target)
   r.render(this.world,cam)
   r.setClearColor(this.black,alpha)
   this.g.instanceCount=n
 }
}
