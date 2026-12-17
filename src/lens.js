import * as T from 'three'
import {scatter,composite,applyAir} from './scattering.js'
import {maps} from './media.js'
import {shared} from './surface.js'
import {Air} from './air.js'
import {clamp} from './math.js'

// Linear, half-float scene → view-space obscurance + soft highlight pyramid →
// depth-aware resolve → film curve, edge antialiasing and sensor grain.
const vs=`varying vec2 vUV;
void main(){
 vUV=position.xy*.5+.5;
 gl_Position=vec4(position.xy,0.,1.);
}`
const common=`varying vec2 vUV;
uniform sampler2D source;
uniform vec2 pixel;
uniform vec2 clipRange;
uniform vec2 fov;
uniform sampler2D depth;
uniform float time;
float distanceAt(vec2 uv) {
 float z=texture2D(depth,uv).r;
 return clipRange.x*clipRange.y/max(.00001,clipRange.y+z*(clipRange.x-clipRange.y));
}
vec3 viewP(vec2 uv) {
 float z=distanceAt(uv);
 return vec3((2.*uv-1.)*z*fov,-z);
}
float rand(vec2 p){return fract(52.982*.999937*fract(dot(p,vec2(.06711056,.00583715))));}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`
const horizons=common+`
uniform float quality;
void main(){
  // Snap to the sampled texel. At half resolution vUV otherwise lands
  // on a nearest-neighbour boundary and the derivatives oscillate.
  vec2 center=(2.*floor(gl_FragCoord.xy)+.5)*pixel;
  vec3 p=viewP(center);
  float z=-p.z;
  if(z>54.||quality<.5){gl_FragColor=vec4(1.,z,0.,1.);return;}
  vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
  vec3 a=p-viewP(center-dx),b=viewP(center+dx)-p,c=p-viewP(center-dy),d=viewP(center+dy)-p;
  vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
  float seed=rand(gl_FragCoord.xy),ang=seed*6.2831853;
  vec2 h=vec2(cos(ang),sin(ang));
  float blocked=0.;
  float radius=clamp(.17+z*.051,.19,.92);
  vec2 scaleUV=radius/(2.*fov*z);
  for(int k=0;k<14;k++){
    h=mat2(-.73737,-.67549,.67549,-.73737)*h;
    float r=(float(k)+.53+seed)/14.;
    vec2 ss=center+h*(scaleUV*(.026+.93*r*r)+pixel*1.3);
    ss=(floor(ss/pixel)+.5)*pixel;
    vec3 v=viewP(ss)-p;
    float len=length(v);
    float cosine=dot(n,v)/max(.0001,len);
    float falloff=max(0.,1.-len/radius);
    blocked+=max(0.,cosine-.074)*falloff;
  }
  float ambient=pow(clamp(1.-blocked*.121,.28,1.),2.1);
  gl_FragColor=vec4(ambient,z,0.,1.);
}`
const down=common+`
uniform float highlights;
vec3 tap(vec2 p){return texture2D(source,p).rgb;}
void main(){
 vec2 d=pixel;
 vec3 c=tap(vUV)*.25;
 c+=.125*(tap(vUV+d*.71)+tap(vUV-d*.71)+tap(vUV+vec2(-d.x,d.y)*.71)+tap(vUV+vec2(d.x,-d.y)*.71));
 c+=.0625*(tap(vUV+vec2(d.x*1.88,0.))+tap(vUV-vec2(d.x*1.88,0.))+tap(vUV+vec2(0.,d.y*1.88))+tap(vUV-vec2(0.,d.y*1.88)));
 if(highlights>0.)c*=smoothstep(.41,1.67,lum(c));
 gl_FragColor=vec4(c,1.);
}`
// Trace a deliberately short reflection on exposed ice and the central
// brass dial. Material alpha here encodes the exposed fraction. The rough
// environment map remains the fallback for screen edges and occluded hits.
const wetSurface=`
 uniform vec3 upInView;
 uniform mat4 worldFromEye;
 uniform float wet;
 vec2 projectView(vec3 p){
   return .5-.5*p.xy/(p.z*fov);
 }
 vec3 reflectedCourt(vec3 c,vec2 uv,float z){
   float mask=1.-texture2D(source,uv).a;
   if(mask<.047||z>22.)return c;
   vec3 p=viewP(uv);
   vec3 incoming=normalize(p);
   float graze=clamp(1.+dot(incoming,upInView),0.,1.);
   if(graze<.173)return c;
   vec3 w=(worldFromEye*vec4(p,1.)).xyz;
   vec3 ref=reflect(incoming,upInView);
   float brass=1.-smoothstep(3.28,3.54,length(w.xz));
   float ripple=sin(w.x*37.+w.z*22.)*.26+sin(w.z*109.-w.x*19.)*.18;
   float t=.112+.055*rand(gl_FragCoord.xy),prev=0.;
   vec3 start=p+upInView*.079;
   for(int i=0;i<19;i++){
      vec3 r=start+t*ref;
      vec2 q=projectView(r);
      if(r.z>-.09||any(greaterThan(abs(q-.5),vec2(.499))))break;
      float delta=-r.z-distanceAt(q);
      if(delta>0.){
        if(delta>.269+t*.328)break;
        float lo=prev,hi=t;
        for(int j=0;j<3;j++){
          float r0=.5*(lo+hi);
          vec3 a=start+r0*ref;
          if(-a.z>distanceAt(projectView(a)))hi=r0;
          else lo=r0;
        }
        vec2 hit=projectView(start+hi*ref);
        float edge=1.-smoothstep(.331,.5,max(abs(hit.x-.5),abs(hit.y-.5)));
        float fade=(1.-smoothstep(8.,18.,t))*edge;
        float scale=(1.+.47*t)*mix(1.34,.9,brass);
        hit+=ripple*scale*pixel;
        vec2 dr=vec2(.924,.3827)*pixel*scale;
        vec2 cr=vec2(-.3827,.924)*pixel*scale;
        vec3 reflection=texture2D(source,hit).rgb*.25;
        reflection+=.1875*(texture2D(source,hit+dr).rgb+texture2D(source,hit-dr).rgb
                          +texture2D(source,hit+cr).rgb+texture2D(source,hit-cr).rgb);
        float amount=mix(.125+.33*graze*graze,.219+.267*graze,brass);
        vec3 tint=mix(vec3(.82,.92,1.),vec3(.814,.61,.388),brass);
        return mix(c,reflection*tint,fade*mask*amount*wet);
      }
      prev=t;t=t*1.251+.066;
      if(t>18.)break;
   }
   return c;
 }
`
const tone=common+composite+wetSurface+`
uniform sampler2D occ,softOne,softTwo,softThree,powder;
uniform float focus,iris,bloom,exposure,vignette,injury,flash,transition,desat,quality;
uniform vec2 shake;
float ao(vec2 uv,float z){
 float sum=0.,w=.001;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   if(x!=0&&y!=0)continue;
   vec2 s=texture2D(occ,uv+vec2(float(x),float(y))*pixel*1.95).rg;
   float weight=1./(1.+abs(s.g-z)*13./max(.7,z*.1));
   sum+=weight*s.r;w+=weight;
 }
 return clamp((sum+.001)/w,.19,1.);
}
vec3 sampleCoC(vec2 uv,float z){
 vec3 color=texture2D(source,uv).rgb;
 float aperture=iris*min(1.35,abs((z-focus)/max(.02,z)));
 if(aperture<.5)return color;
 float ang=rand(gl_FragCoord.xy)*6.283185;
 vec2 v=vec2(cos(ang),sin(ang));
 float weights=1.;
 for(int i=1;i<=16;i++){
   v=mat2(-.73737,-.67549,.67549,-.73737)*v;
   vec2 q=uv+v*(aperture*sqrt(float(i)/16.))*vec2(pixel.x/pixel.y,1.)/820.;
   float zz=distanceAt(q);
   float w=clamp(abs((zz-focus)/max(.02,zz))*iris+.2,.08,1.);
   w*=zz<z*.74?.15:1.;
   vec3 s=texture2D(source,q).rgb;
   w*=1.+min(4.,lum(s))*.65;
   weights+=w;color+=s*w;
 }
 return color/weights;
}
vec3 film(vec3 x){
 // Smooth toe and a desaturated shoulder, preserving red midtones.
 vec3 y=(x*(2.45*x+.13))/(x*(2.36*x+1.23)+.14);
 return clamp(y,0.,1.);
}
void main(){
 vec2 uv=vUV;
 float z=distanceAt(uv);
 vec2 center=uv-.5;
 float l2=dot(center,center);
 vec3 c=sampleCoC(uv,z);
 if(quality>1.5&&wet>.0)c=reflectedCourt(c,uv,z);
 if(quality>.5)c*=mix(.97*vec3(1.),vec3(ao(uv,z)),.93);
 vec3 halo=.25*texture2D(softOne,uv).rgb+.35*texture2D(softTwo,uv).rgb+.4*texture2D(softThree,uv).rgb;
 // Resolve the half-resolution field before the film curve. Suppress
 // bright rims on thin objects that cross a snow cloud.
 vec4 air=texture2D(powder,uv);
 float depthGradient=fwidth(z);
 if(air.a>.035&&depthGradient>.17){
   vec4 layer=vec4(0.);
   float total=.0001;
   for(int j=0;j<4;j++){
     vec2 qt=uv+vec2(float(j%2)-.5,float(j/2)-.5)*pixel*1.694;
     float w=1./(.089+abs(distanceAt(qt)-z));
     layer+=texture2D(powder,qt)*w;
     total+=w;
   }
   air=layer/total;
 }
 ${applyAir}
 c=c*(1.-air.a)+air.rgb;
 c+=halo*bloom;
 c*=exposure*(1.-smoothstep(.015,.6,l2)*vignette);
 c=film(max(vec3(0.),c));
 c=mix(c,vec3(lum(c)),desat);
 c=pow(max(c,vec3(0.)),vec3(1.044,1.037,1.035))*vec3(1.016,1.007,.996)+vec3(.0045,.006,.0095);
 c+=vec3(.26,.011,.003)*injury*smoothstep(.07,.55,l2);
 c*=1.-injury*.58*smoothstep(.05,.46,l2);
 c+=vec3(1.,.79,.56)*flash*.095;
 c*=transition;
 gl_FragColor=vec4(c,z);
 #include <colorspace_fragment>
}`
// Stabilise the sub-pixel coat strands, the narrow eave ribs and the glints
// on the snow. The previous frame stores its camera-space depth in alpha.
// Keep the history unjittered so only camera motion enters reprojection.
const temporal=common+`
uniform sampler2D history;
uniform mat4 previousFromView,localFromView,previousCoat;
uniform float tracking;
uniform float retention;
vec3 ycocg(vec3 c){
   return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,.5*c.g-.25*(c.r+c.b));
}
vec3 unpackColor(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
void main(){
  vec4 cur=texture2D(source,vUV);
  float z=cur.a;
  if(retention<.01){gl_FragColor=cur;return;}
  vec4 view=vec4((2.*vUV-1.)*z*fov,-z,1.);
  vec4 h=previousFromView*view;
  // Recover the previous position of the moving coat in its local frame,
  // including its rotation, stretch, and compression on landing.
  if(tracking>.5){
     vec4 local=localFromView*view;
     if(dot(local.xyz,local.xyz)<8.7)h=previousCoat*local;
  }
  vec2 uv=.5+h.xy*(.5/max(.001,h.w));
  if(h.w<0.||any(greaterThan(abs(uv-.5),vec2(.5)))){gl_FragColor=cur;return;}
  vec4 old=texture2D(history,uv);
  // A foreground reveal, swinging weapon, or newly exposed foot must not
  // inherit the snow's history. Compare depths in the *previous* camera.
  float gap=abs(old.a-h.w)/max(.074,.0115*h.w);
  if(gap>2.65){gl_FragColor=cur;return;}
  vec3 c=ycocg(cur.rgb),o=ycocg(old.rgb);
  vec3 mean=c,m2=c*c,minc=c,maxc=c;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
     if(i==0&&j==0)continue;
     vec3 k=ycocg(texture2D(source,vUV+vec2(float(i),float(j))*pixel).rgb);
     minc=min(minc,k);maxc=max(maxc,k);
     mean+=k;m2+=k*k;
  }
  mean*=1./9.;
  vec3 sigma=sqrt(abs(m2/9.-mean*mean));
  float motion=length((uv-vUV)/pixel);
  float speed=smoothstep(.22,8.,motion);
  vec3 radius=sigma*(1.46-.49*speed)+.0018;
  // Clip along the line to the statistical box to prevent red/white
  // chroma trails around the moving fur and the translucent second Push.
  vec3 lo=max(minc,mean-radius),hi=min(maxc,mean+radius);
  vec3 mid=.5*(lo+hi),width=.5*(hi-lo)+.00031;
  vec3 a=abs(o-mid)/width;
  vec3 clamped=mid+(o-mid)/max(1.,max(max(a.x,a.y),a.z));
  float change=smoothstep(.021,.116,abs(c.x-o.x)+.62*length(c.yz-o.yz));
  float weight=retention*(.747-.516*speed)*(1.-smoothstep(.76,2.65,gap))*(1.-change*.695);
  gl_FragColor=vec4(clamp(unpackColor(mix(c,clamped,weight)),0.,1.5),z);
}`
const jitter=[[.125,.375],[.375,-.125],[-.125,-.375],[-.375,.125]]
const finish=common+`
uniform float sharpness,upscale;
// Five bilinear samples approximate a separable Catmull–Rom reconstruction.
// Bound the high-frequency residual by the contrast of the local texels to
// avoid the light outline of a sharpened sword against dark cloth.
vec3 resolveAt(vec2 uv,vec3 base,vec3 low,vec3 high){
  vec2 i=uv/pixel-.5;
  vec2 f=fract(i),o=floor(i)+.5;
  vec2 a=f*(-.5+f*(1.-.5*f));
  vec2 b=1.+f*f*(1.5*f-2.5);
  vec2 c=f*(.5+f*(2.-1.5*f));
  vec2 d=f*f*(-.5+.5*f);
  vec2 w=b+c,t=(o+c/w)*pixel;
  vec2 q0=(o-1.)*pixel,q3=(o+2.)*pixel;
  vec3 v=texture2D(source,t).rgb*w.x*w.y;
  v+=texture2D(source,vec2(q0.x,t.y)).rgb*a.x*w.y;
  v+=texture2D(source,vec2(q3.x,t.y)).rgb*d.x*w.y;
  v+=texture2D(source,vec2(t.x,q0.y)).rgb*w.x*a.y;
  v+=texture2D(source,vec2(t.x,q3.y)).rgb*w.x*d.y;
  v/=max(.1,w.x+w.y-w.x*w.y);
  vec3 guard=(high-low)*.094+.0035;
  return mix(base,clamp(v,low-guard,high+guard),.92);
}
void main(){
  vec3 m=texture2D(source,vUV).rgb;
  vec3 n=texture2D(source,vUV+vec2(0.,pixel.y)).rgb;
  vec3 s=texture2D(source,vUV-vec2(0.,pixel.y)).rgb;
  vec3 e=texture2D(source,vUV+vec2(pixel.x,0.)).rgb;
  vec3 w=texture2D(source,vUV-vec2(pixel.x,0.)).rgb;
  vec3 avg=(n+s+e+w)*.25;
  if(upscale>1.003){
    m=resolveAt(vUV,m,min(m,min(min(n,s),min(e,w))),max(m,max(max(n,s),max(e,w))));
  }
  float ln=lum(n),ls=lum(s),le=lum(e),lw=lum(w),lm=lum(m);
  float lo=min(lm,min(min(ln,ls),min(le,lw))),hi=max(lm,max(max(ln,ls),max(le,lw)));
  vec2 edgeDir=vec2(ls-ln,le-lw);
  vec3 col=m+(m-avg)*(sharpness+min(.099,(upscale-1.)*.311));
  if(hi-lo>max(.058,.125*hi)){
    vec2 q=pixel*edgeDir/(max(abs(edgeDir.x),abs(edgeDir.y))+.00001)*.68;
    vec3 aa=(texture2D(source,vUV+q).rgb+texture2D(source,vUV-q).rgb)*.5;
    col=mix(m,aa,.61-.34*smoothstep(1.,1.293,upscale));
  }
  vec3 pg=fract(vec3(gl_FragCoord.xyz+vec3(0.,0.,fract(time*5.)*579.))*.1031);
  pg+=dot(pg,pg.yzx+33.33);
  float grain=fract((pg.x+pg.y)*pg.z)-.5;
  col+=grain*(.012+(.5-lm)*.005);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`
function pass(fragmentShader,extra={}){
  const uniforms={}
  for(const [k,v] of Object.entries({source:null,depth:null,clipRange:new T.Vector2(),fov:new T.Vector2(),pixel:new T.Vector2(),time:0,...extra}))uniforms[k]={value:v}
  return new T.ShaderMaterial({vertexShader:vs,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped:false})
}
export class Lens{
 constructor(r){
  this.r=r
  const gl=r.getContext()
  this.half=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float')
  const type=this.half?T.HalfFloatType:T.UnsignedByteType
  const rt=(depthBuffer=false,t=type)=>new T.WebGLRenderTarget(1,1,{depthBuffer,type:t,stencilBuffer:false})
  this.air=new Air()
  this.scene=rt(true)
  this.scene.samples=4
  this.scene.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  this.ao=rt()
  this.ao.texture.minFilter=this.ao.texture.magFilter=T.NearestFilter
  this.pyramid=[rt(),rt(),rt()]
  this.atmosphere=1
  this.veil=rt(false)
  this.veil.texture.minFilter=this.veil.texture.magFilter=T.NearestFilter
  this.integrate=pass(common+scatter,{occluders:null,visibility:null,shadowFromWorld:new T.Matrix4(),fromView:new T.Matrix4(),sunlight:new T.Vector3(),beacon:new T.Vector4(),storm:0,quality:2})
  this.graded=rt(false)
  this.history=[rt(),rt()]
  this.accumulate=pass(temporal,{history:null,previousFromView:new T.Matrix4(),localFromView:new T.Matrix4(),previousCoat:new T.Matrix4(),tracking:0,retention:0})
  this.previous=new T.Matrix4()
  this.lastMoving=new T.Matrix4()
  this.tracked=false
  this.temporal=true
  this.invalidate()
  this.occ=pass(horizons,{quality:1})
  this.down=pass(down,{highlights:1})
  this.tone=pass(tone,{upInView:new T.Vector3(),worldFromEye:new T.Matrix4(),wet:1,veil:this.veil.texture,atmosphere:0,powder:this.air.target.texture,occ:this.ao.texture,softOne:this.pyramid[0].texture,softTwo:this.pyramid[1].texture,softThree:this.pyramid[2].texture,
    focus:6,iris:0,bloom:.18,exposure:1.04,vignette:.39,injury:0,flash:0,transition:1,desat:.1,quality:1})
  this.finish=pass(finish,{sharpness:.19,upscale:1})
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  this.tri=new T.Mesh(g,this.down);this.tri.frustumCulled=false
  this.cam=new T.OrthographicCamera(-1,1,1,-1,.1,2)
  this.quality=1
 }
 invalidate(){this.stamp=-10;this.cursor=0}
 size(w,h,q,upscale=1){
  this.finish.uniforms.upscale.value=upscale
  this.invalidate()
  this.quality=q
  this.useHistory=this.half&&q>0&&this.temporal
  const samples=q===0?0:4
  if(samples!==this.scene.samples){
    this.scene.dispose()
    this.scene.samples=samples
  }
  this.scene.setSize(w,h)
  this.veil.setSize(Math.ceil(w/4),Math.ceil(h/4))
  this.air.target.setSize(Math.ceil(w/2),Math.ceil(h/2))
  this.ao.setSize(Math.ceil(w/2),Math.ceil(h/2))
  this.graded.setSize(w,h)
  for(const item of this.history)item.setSize(w,h)
  this.pyramid.forEach((v,i)=>v.setSize(Math.ceil(w/2**(i+1)),Math.ceil(h/2**(i+1))))
 }
 draw(world,cam,time,props){
   const r=this.r,scene=this.scene
   r.info.reset()
   const resolve=this.useHistory,dt=time-this.stamp
   const stable=resolve&&dt>0&&dt<.103
   const proj=cam.projectionMatrix.elements,x=proj[8],y=proj[9]
   if(stable){
     const j=jitter[this.cursor%4]
     proj[8]=x+j[0]*.19/scene.width
     proj[9]=y+j[1]*.19/scene.height
     cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
   }
   r.setRenderTarget(scene);r.render(world,cam)
   this.air.draw(r,cam,scene.depthTexture)
   if(stable){
     proj[8]=x;proj[9]=y
     cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
   }
   const run=(target,mat,input)=>{
     const u=mat.uniforms
     u.pixel.value.set(1/input.width,1/input.height)
     u.source.value=input.texture
     u.depth.value=scene.depthTexture;u.time.value=time
     u.clipRange.value.set(cam.near,cam.far)
     u.fov.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5])
     this.tri.material=mat
     r.setRenderTarget(target);r.render(this.tri,this.cam)
   }
   this.tone.uniforms.upInView.value.set(0,1,0).transformDirection(cam.matrixWorldInverse)
   this.tone.uniforms.worldFromEye.value.copy(cam.matrixWorld)
   this.tone.uniforms.atmosphere.value=0
   if(this.half&&this.quality>0&&this.sun?.shadow.map&&this.atmosphere>0){
     const u=this.integrate.uniforms,light=this.sun,shadow=light.shadow
     u.occluders.value=shadow.map.texture;u.visibility.value=maps.skyField
     u.shadowFromWorld.value.copy(shadow.matrix)
     u.sunlight.value.copy(light.position).normalize()
     u.fromView.value.copy(cam.matrixWorld)
     u.beacon.value.copy(this.flash.position).setW(this.flash.intensity)
     u.storm.value=shared.gust.value;u.quality.value=this.quality
     this.tone.uniforms.atmosphere.value=this.atmosphere*(world.fog.density<.011?.26:1.)
     run(this.veil,this.integrate,scene)
   }
   this.occ.uniforms.quality.value=this.tone.uniforms.quality.value=this.half?this.quality:0
   if(this.half&&this.quality>0)run(this.ao,this.occ,scene)
   for(let i=0;i<3;i++){this.down.uniforms.highlights.value=i===0?1:0;run(this.pyramid[i],this.down,i?this.pyramid[i-1]:scene)}
   for(let key in props)if(this.tone.uniforms[key])this.tone.uniforms[key].value=props[key]
   run(this.graded,this.tone,scene)
   let image=this.graded
   this.finish.uniforms.sharpness.value=.19
   if(resolve){
      const params=this.accumulate.uniforms
      params.previousFromView.value.multiplyMatrices(this.previous,cam.matrixWorld)
      const actor=this.moving,active=actor?.parent?.visible
      params.tracking.value=active&&this.tracked?1:0
      if(active){
         params.localFromView.value.copy(actor.matrixWorld).invert().multiply(cam.matrixWorld)
         params.previousCoat.value.multiplyMatrices(this.previous,this.lastMoving)
         this.lastMoving.copy(actor.matrixWorld)
      }
      this.tracked=active
      params.retention.value=stable?1-clamp((dt-.05)/.054):0
      params.history.value=this.history[1-this.cursor%2].texture
      image=this.history[this.cursor%2]
      run(image,this.accumulate,this.graded)
      this.previous.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
      this.stamp=time;this.cursor=(this.cursor+1)%4
      this.finish.uniforms.sharpness.value=stable?.196:.19
   }
   run(null,this.finish,image)
 }
}

