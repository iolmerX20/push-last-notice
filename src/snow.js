import * as T from 'three'
import {lightWorld,filterShadow} from './daylight.js'
import {maps,bitmap} from './media.js'
import {shaderPatch,noiseGLSL,shared} from './surface.js'
import {mesh} from './mesh.js'
import {sin,cos,PI,clamp,ease,range,dist} from './math.js'

const surface=`
uniform sampler2D crust,crustN,hard,hardN,pit,pitN,tracks,softSnow,softN,slates,slatesN;
uniform float clock,detail;
varying vec3 field;
${noiseGLSL}
float perimeter(vec2 x){
 return smoothstep(11.9,17.3,length(x)+(noise(.54*x)-.48)*1.64);
}
float coverage(vec2 p,float h,float grit){
 float patchiness=fbm(p*.43+7.13)*.563+noise(p*1.83)*.161+noise(p*.121)*.156+noise(p*8.15)*.086;
 float center=1.-smoothstep(2.85,3.8,length(p));
 return smoothstep(.397,.493,patchiness*.84+(h-.4)*.27+grit*.133+perimeter(p)*.49-center*.075);
}
`
const code=`
uniform vec4 paw,boot,stamp,fan,soleA,soleB;
uniform vec4 scar;
uniform vec4 mark;
uniform vec4 flashPos;
uniform float telegraph;
// Trace the top layer in the texel gradients of the projected footprint. The
// underlying mesh carries the long wavelengths (drifts, hollows and footprints).
vec2 snowRelief(vec2 p,float weight){
 vec3 ray=cameraPosition-field;
 vec2 dFdx0=dFdx(p)*.228,dFdy0=dFdy(p)*.228;
 float span=length(ray.xz);
 float fade=weight*(1.-smoothstep(6.7,14.4,span));
 if(fade<.01||detail<.5)return p;
 vec2 offset=ray.xz*min(.052/max(1.42,ray.y),.225/max(.08,span))*fade;
 float steps=detail>1.5?11.:6.;
 vec2 march=p+offset*.496;
 float z=.994;
 float a=1.;
 for(int i=0;i<12;i++){
   float hill=textureGrad(crustN,march*.228,dFdx0,dFdy0).b;
   float gap=z-hill;
   if(gap<=0.)return march+offset*(min(1.,-gap/max(.0001,a-gap))/steps);
   march-=offset/steps;
   z-=1./steps;a=gap;
 }
 return march;
}
float lineSeg(vec2 p,vec2 a,vec2 b){
 vec2 v=b-a;return length((p-a)-v*clamp(dot(p-a,v)/max(dot(v,v),.001),0.,1.));
}
float diskPattern(vec2 p){
 float r=length(p);
 float a=atan(p.y,p.x);
 float h=0.;
 // Cast concentric lips, 96 divisions and an eightfold bank seal.
 h+=.65*step(abs(r-3.15),.066)+.33*step(abs(r-3.33),.023);
 h+=.6*step(abs(r-2.55),.042)+.54*step(abs(r-2.43),.012);
 h+=.64*step(abs(r-1.08),.063)+.51*step(abs(r-1.27),.019);
 float sector=abs(fract(a*15.2788745+.5)-.5);
 float line=step(sector,.056);
 float longTick=step(abs(fract(a*3.819718+.5)-.5),.03);
 h+=line*step(abs(r-2.956),.082+.092*longTick)*.74;
 float angle=mod(a+.392699,.785398)-.392699;
 vec2 q=vec2(cos(angle),sin(angle))*r;
 float rune=max(abs(q.x-1.82),abs(q.y)*.86);
 h+=step(abs(rune-.36),.033)*.55+step(abs(rune-.24),.03)*.35;
 h+=step(abs(max(abs(p.x),abs(p.y))-.46),.055)*.62;
 return h;
}
`
const groundColor=`
 vec2 p=field.xz;
 vec2 micro=snowRelief(p,smoothstep(2.91,3.8,length(p)));
 vec2 uv0=micro*.228;
 vec2 uv1=micro*.55+vec2(.132,.17);
 vec2 uv2=mat2(.964,.266,-.266,.964)*p*.24;
 vec2 uv3=mat2(.912,-.411,.411,.912)*micro*.284;
 vec3 tp=texture2D(pit,uv3).rgb;
 vec3 tn=texture2D(pitN,uv3).rgb;
 float trample=smoothstep(.305,.768,fbm(p*.471+.516));
 vec3 cs=texture2D(crust,uv0).rgb;
 vec3 cn=texture2D(crustN,uv0).rgb;
 vec3 ps=texture2D(softSnow,uv1).rgb;
 vec3 pn=texture2D(softN,uv1).rgb;
 vec3 sn=texture2D(slatesN,uv2).rgb;
 vec3 ss=texture2D(slates,uv2).rgb;
 vec3 inorm=texture2D(hardN,p*.414).rgb;
 vec3 isnow=texture2D(hard,p*.414).rgb;
 vec2 walkUV=p/32.+.5;
 float path=texture2D(tracks,walkUV).r;
 vec2 offset=vec2(.0013,0.);
 vec2 trailN=vec2(texture2D(tracks,walkUV+offset.xy).r-texture2D(tracks,walkUV-offset.xy).r,
                  texture2D(tracks,walkUV+offset.yx).r-texture2D(tracks,walkUV-offset.yx).r);
 float mixSnow=clamp(.86*noise(p*.21+1.)+.38*noise(p*.55)+perimeter(p)*.34,.0,1.);
 float cover=coverage(p,cn.b,pn.b);
 vec2 shardsUV=mat2(.743,.669,-.669,.743)*micro*1.17+.31;
 vec3 splinters=texture2D(pitN,shardsUV).xyz;
 float chipped=smoothstep(.096,.561,splinters.z);
 float shell=smoothstep(.04,.44,cn.z);
 float hammered=clamp(path+.314*trample+.29*(1.-shell),0.,1.);
 float compacted=path*(.64+.35*pn.b);
 float rim=smoothstep(.015,.24,path)*(1.-smoothstep(.17,.55,path));
 // A ridge of displaced powder rolls up on the outside of each footprint.
 cover=clamp(cover*(1.-.84*compacted)+.27*rim+(chipped-.68)*(.159+.128*hammered),0.,1.);
 vec3 snowTex=mix(cs*vec3(1.,1.04,1.14),ps*vec3(1.38,1.43,1.53),mixSnow*.63);
 snowTex=mix(snowTex,vec3(.943,1.,1.161)*max(.036,tp.g)*1.28,.611*trample);
 snowTex*=vec3(.886,.913,1.)*(.871+.224*noise(p*1.55));
 snowTex*=.594+.62*cn.b+.147*pn.b;
 snowTex*=.774+.364*chipped+.249*rim;
 float scoured=(1.-smoothstep(.173,.341,splinters.z))*hammered;
 float wetSlush=smoothstep(.03,.242,path+(1.-chipped)*.19);
 snowTex=mix(snowTex,snowTex*vec3(.497,.431,.393),scoured*.64);
 float marble=clamp(.34+noise(p*1.21)*.51+path*.38,0.,1.);
 vec3 paving=mix(ss*vec3(.607,.646,.752),isnow*vec3(.85,.892,1.136),marble*.575);
 paving*=.708+.442*chipped+.119*tn.z;
 paving=mix(paving,paving*vec3(.649,.524,.436),scoured);
 float r=length(p),relief=diskPattern(p);
 float brass=1.-smoothstep(3.36,3.4,r);
 vec3 antique=mix(vec3(.155,.084,.035),vec3(.52,.335,.12),relief)*(.68+sn.b*.5+ss.g*.22);
 antique*=.67+cn.b*.53+noise(p*8.15)*.29;
 paving=mix(paving,antique,brass);
 vec3 ground=mix(paving,snowTex,cover);
 vec2 stoneSlope=mat2(.964,-.266,.266,.964)*(sn.xy-.5);
 vec2 tilt=mix(mix(stoneSlope,inorm.xy-.5,marble*.482)*(1.-brass*.839)*1.43,
               mix(cn.xy-vec2(.584,.594),pn.xy-.576,.253)*1.495,cover);
 vec2 exposed=mat2(.912,.411,-.411,.912)*(tn.xy-vec2(.611,.618));
 tilt=mix(tilt,exposed*1.236,.628*trample*cover);
 tilt+=trailN*.58;
 vec2 microSlope=mat2(.743,-.669,.669,.743)*(splinters.xy-vec2(.617,.618));
 tilt+=microSlope*(.359+.124*trample-.199*path)*(1.-brass*.68);
 // Local occlusion cast by broken snow crust. Ray samples use explicit
 // gradients so the branch for near views has a stable mip at its border.
 vec2 du=dFdx(uv0),dv=dFdy(uv0);
 float ridgeShadow=0.;
 if(detail>1.5&&cover>.1&&dot(p-cameraPosition.xz,p-cameraPosition.xz)<142.){
   vec2 uphill=vec2(-.5161,-.3871)*.228;
   for(int j=0;j<4;j++){
     float rise=.048+.078*float(j);
     float profile=textureGrad(crustN,uv0+uphill*(.148*rise),du,dv).z;
     ridgeShadow=max(ridgeShadow,profile-cn.z-rise);
   }
   ridgeShadow=smoothstep(.009,.17,ridgeShadow)*cover;
 }
 tilt+=clamp(vec2(relief-diskPattern(p+vec2(.018,0.)),relief-diskPattern(p+vec2(0.,.018))),-.58,.58)*brass*(1.-cover);
 float recess=1.-smoothstep(.2,.48,cn.b);
 ground*=1.-.404*recess*cover;
 ground*=1.-.297*ridgeShadow;
 ground*=1.-path*.28;
 vec2 bp=p-paw.xy;
 float reach=2.312+paw.z*.312;
 float soft=exp(-dot(bp,bp)/(reach*reach));
 float under=exp(-dot(bp,bp)/(3.11+.69*paw.z));
 float foot=distance(p,boot.xy);
 float contact=(1.-(.64*soft+.355*under)*paw.w/(1.+paw.z*.164));
 float sole=foot*foot*(1.+boot.z*2.56);
 contact*=1.-(.37*exp(-sole*1.79)+.53*exp(-sole*6.))*boot.w;
 vec2 sa=p-soleA.xz,sb=p-soleB.xz;
 float boots=soleA.w*exp(-dot(sa,sa)*24.)+soleB.w*exp(-dot(sb,sb)*24.);
 contact*=1.-.632*min(1.,boots);
 contact*=1.-.26*smoothstep(12.7,16.3,r);
 diffuseColor.rgb=ground*mix(vec3(.078,.132,.23),vec3(1.),contact);
 float grain=noise(p*33.)-.5;
 float fluff=.5+noise(p*4.)*.28+cs.r*.24+grain*.14;
 if(stamp.z>0.){
   float ds=length(p-stamp.xy);
   float line=exp(-abs(ds-3.+.16*grain)*7.);
   float wash=1.-smoothstep(2.65,3.12,ds+.14*grain);
   diffuseColor.rgb*=1.-wash*.826*stamp.z;
   totalEmissiveRadiance+=vec3(.93,.73,.38)*exp(-abs(ds-2.8)*32.)*stamp.z;
   totalEmissiveRadiance+=vec3(1.25,.182,.056)*stamp.z*fluff*(line*(.74+stamp.w*1.62)+.061*wash);
   totalEmissiveRadiance+=vec3(1.,.51,.19)*fluff*exp(-abs(ds-stamp.w*3.)*13.)*stamp.w;
 }
 if(mark.z>0.){
    vec2 ba=scar.zw-scar.xy;
    float d=lineSeg(p,scar.xy,scar.zw);
    float u=clamp(dot(p-scar.xy,ba)/max(.001,dot(ba,ba)),0.,1.);
    float stripe=exp(-abs(d-1.31+grain*.21)*9.)+exp(-d*2.)*.43;
    float ripple=exp(-abs(u-mark.x)*36.)*(1.-smoothstep(1.19,1.52,d));
    float glimmer=.26+.68*mark.x+.24*sin(u*51.-clock*10.);
    totalEmissiveRadiance+=(vec3(1.18,.047,.018)*(stripe*glimmer+.16*exp(-d*d*.78))+
                            vec3(1.56,.54,.24)*ripple)*fluff*mark.z;
 }
 if(telegraph>0.){
   float lines=50.;
   for(int k=-2;k<=2;k++){
     float a=fan.z+float(k)*.348;
     lines=min(lines,lineSeg(p,fan.xy,fan.xy+vec2(sin(a),cos(a))*fan.w));
   }
   totalEmissiveRadiance+=vec3(1.18,.091,.032)*exp(-lines*10.)*telegraph*fluff;
 }
 if(flashPos.z>0.){
   float d=distance(p,flashPos.xy);
   totalEmissiveRadiance+=vec3(1.,.48,.13)*exp(-abs(d-flashPos.z)*5.)*flashPos.w*fluff;
 }
`


export class Snow {
 constructor(root){
   this.trail=bitmap(1024,1024,(ctx,w,h)=>{ctx.fillStyle='#000';ctx.fillRect(0,0,w,h)},true)
   this.trail.flipY=false
   this.trail.generateMipmaps=false
   this.trail.minFilter=T.LinearFilter
   this.ctx=this.trail.image.getContext('2d')
   const u=this.uniforms={...shared}
   const params={crust:maps.snow,crustN:maps.snowN,softSnow:maps.powder,softN:maps.powderN,slates:maps.flagstone,slatesN:maps.flagstoneN,
    hard:maps.ice,hardN:maps.iceN,pit:maps.tracks,pitN:maps.tracksN,tracks:this.trail,paw:new T.Vector4(100,100,2,0),boot:new T.Vector4(100,100,0,0),stamp:new T.Vector4(0,0,0,0),
    soleA:new T.Vector4(),soleB:new T.Vector4(),scar:new T.Vector4(),mark:new T.Vector4(),flashPos:new T.Vector4(0,0,0,0),fan:new T.Vector4(),telegraph:0}
   for(const [key,value] of Object.entries(params))u[key]={value}
   this.values=params
   const m=this.mat=new T.MeshStandardMaterial({roughness:.74,metalness:0})
   shaderPatch(m,'ground-v4',s=>{
     Object.assign(s.uniforms,u)
     s.vertexShader=surface+s.vertexShader.replace('#include <begin_vertex>',`
       vec3 transformed=position;
       vec2 p=position.xz;
       float h=textureLod(crustN,p*.228,4.).z;
       float f=textureLod(softN,p*.55,4.).z;
       float path=texture2D(tracks,p/32.+.5).r;
       float cover=coverage(p,h,f);
       float edge=perimeter(p);
       transformed.y+=cover*((h-.423)*.169+(f-.54)*.084+.044)+(noise(p*.55)-.47)*.069;
       transformed.y+=edge*(.07+.45*noise(p*.53));
       transformed.y+=.023*(1.-smoothstep(3.21,3.42,length(p)));
       transformed.y-=path*.058;
       field=transformed;
     `)
     s.fragmentShader=surface+code+s.fragmentShader
     s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',groundColor)
     .replace('#include <normal_fragment_maps>',`
       float lenTilt=clamp(length(tilt)*1.496,0.,.891);
       vec3 surfaceN=normalize(vec3(tilt.x*1.5,sqrt(1.-lenTilt*lenTilt),tilt.y*1.5));
       // Couple the broad displacement normal with the meso-scale surface.
       vec3 meshN=normalize(cross(dFdx(field),dFdy(field)));
       surfaceN=normalize(surfaceN+vec3(meshN.x,0.,meshN.z)*.393);
       normal=normalize((viewMatrix*vec4(surfaceN,0.)).xyz);
     `).replace('#include <roughnessmap_fragment>',`
       float roughnessFactor=mix(mix(.364,.367,brass),.727,cover)+.171*(sn.b-.5);
       roughnessFactor=clamp(roughnessFactor+.162*(.445-chipped)-.121*wetSlush,.193,.927);
     `).replace('#include <metalnessmap_fragment>',`
       float metalnessFactor=mix(.02,.81,brass*(1.-cover));
     `).replace('#include <opaque_fragment>',`
       float spin=hash(floor(p*720.));
       float flake=smoothstep(.991,1.,spin)*pow(max(0.,dot(normal,normalize(vViewPosition))),1.2);
       outgoingLight*=mix(.71,1.,contact);
       outgoingLight+=vec3(.62,.68,.83)*flake*cover*contact*.65;
       #include <opaque_fragment>
       // The post effect needs only an exposed mask. Opaque meshes fully
       // cover it, naturally attenuating it under transparent particles.
       float wet=(1.-cover)*contact*mix(.46+.313*isnow.g,1.-.33*relief,brass);
       gl_FragColor.a=1.-clamp(wet,0.,1.);
     `)
     lightWorld(s,true);filterShadow(s)
   })
   const geom=new T.PlaneGeometry(43,43,284,284)
   geom.rotateX(-PI*.5)
   this.floor=mesh(root,geom,m,0,-.045,0)
   this.floor.receiveShadow=true;this.floor.castShadow=false
   this.clear()
 }
 clear(){
   const c=this.ctx
   c.fillStyle='#000';c.fillRect(0,0,1024,1024)
   this.trail.needsUpdate=true
   this.previous=null;this.lastFade=0;this.pulse=null
   this.values.soleA.w=this.values.soleB.w=0
 }
 legs(hero){
   for(let j=0;j<2;j++){
      const m=hero.legs[j].tip.matrixWorld.elements
      const p=j?this.values.soleB:this.values.soleA
      p.set(m[12]+m[8]*.043,m[13],m[14]+m[10]*.043,1-ease(m[13],.116,.476))
   }
 }
 bruise(x,z,yaw,rx,rz,a=1){
   const c=this.ctx
   c.save();c.translate(512+32*x,512+32*z);c.rotate(-yaw);c.scale(rx*32,rz*32)
   let g=c.createRadialGradient(0,0,.1,0,0,1)
   g.addColorStop(0,'rgba(250,250,250,'+a+')');g.addColorStop(.64,'rgba(213,213,213,'+(a*.87)+')');g.addColorStop(1,'rgba(160,160,160,0)')
   c.fillStyle=g;c.fillRect(-1,-1,2,2)
   c.restore();this.trail.needsUpdate=true
 }
 event(e){
   if(e.type==='step'){
     let x=e.x+cos(e.yaw)*.16*e.side,z=e.z-sin(e.yaw)*.16*e.side
     this.bruise(x,z,e.yaw,.132,.22,.85)
     this.bruise(x-.146*sin(e.yaw),z-.146*cos(e.yaw),e.yaw,.083,.086,.79)
   }
   if(e.type==='slam'||e.type==='flip')this.bruise(e.x,e.z,0,2.38,2.19,.86)
   if(e.type==='brake')this.bruise(e.x,e.z,0,1.46,1.67,.68)
   if(['slam','flip','parry','bell'].includes(e.type))this.pulse=e
 }
 update(f){
   const {b,h,echo:e}=f, p=this.values
   if(f.time-this.lastFade>.88&&!f.end){
     this.ctx.fillStyle='rgba(0,0,0,.046)';this.ctx.fillRect(0,0,1024,1024);this.trail.needsUpdate=true;this.lastFade=f.time
   }
   if(b.state==='dash'&&!f.end){
     const n=Math.max(1,Math.ceil(dist(b,this.previous||b.origin)/.32)),q=this.previous||b.origin
     for(let i=1;i<=n;i++)this.bruise(q.x+(b.x-q.x)*i/n,q.z+(b.z-q.z)*i/n,b.yaw,1.53,.61,.58)
     this.previous={x:b.x,z:b.z}
   }else this.previous=null
   p.paw.set(b.x,b.z,b.y,f.end==='won'?1-ease(f.endT,.08,.56):1)
   p.boot.set(h.x,h.z,0,1)
   p.stamp.z=0;p.mark.z=0
   if(b.target&&!f.end){
     p.stamp.set(b.target.x,b.target.z,ease(b.t,.05,.38)*(b.locked?1:.6),b.locked?range(b.t,b.duration-.65,b.duration):0)
   }
   if(e){
     p.scar.set(e.from.x,e.from.z,e.to.x,e.to.z);p.mark.set(clamp(e.t/2),e.t,1-ease(e.t,2.36,2.6),0)
   }
   this.uniforms.telegraph.value=b.state==='fan'&&!f.end?ease(b.t,.24,.64)*(1-ease(b.t,1.14,1.43)):0
   p.fan.set(b.x,b.z,b.yaw,ease(b.t,.27,1.08)*27.)
   let j=this.pulse,t=j?f.time-j.time:99
   if(t>=0&&t<.53)p.flashPos.set(j.x,j.z,.66+t*9.3,(1-t/.53)*.94)
   else p.flashPos.z=0
 }
}

