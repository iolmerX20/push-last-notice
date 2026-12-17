// Single scattering in the court. Integrate extinction and incident light
// along the visible portion of a ray. Both the stationary eaves and moving
// silhouettes occlude it through the same depth map used for direct shadows.
export const scatter=`
 #include <packing>
 uniform sampler2D occluders;
 uniform highp sampler3D visibility;
 uniform mat4 shadowFromWorld,fromView;
 uniform vec3 sunlight;
 uniform vec4 beacon;
 uniform float storm,quality;
 float skyAt(vec3 x){
   vec3 grid=(x+vec3(24.,.75,24.))/vec3(48.,16.,48.);
   return texture(visibility,grid).r;
 }
 float directAt(vec3 uvz){
   if(any(greaterThan(abs(uvz.xy-.5),vec2(.5))))return 1.;
   float z=unpackRGBAToDepth(texture2D(occluders,uvz.xy));
   return smoothstep(-.0014,.0014,z-uvz.z+.0005);
 }
 float glow(vec3 a,vec3 ray,float distance,float r){
   float t=dot(a,ray);
   vec3 q=a-ray*t;
   float x=dot(q,q);
   float vis=smoothstep(-r,r,t)*(1.-smoothstep(distance-r*.33,distance+r*1.16,t));
   return vis*r*r/max(.01,r*r+x);
 }
 void main(){
   float z=distanceAt(vUV);
   vec3 start=fromView[3].xyz;
   vec3 direction=mat3(fromView)*vec3((vUV*2.-1.)*fov,-1.);
   float len=min(41.,length(direction)*z);
   vec3 ray=normalize(direction);
   float jitter=rand(gl_FragCoord.xy)-.5;
   float phase=pow(max(0.,dot(ray,sunlight)),4.);
   float gain=.00282+.00105*storm;
   int count=(quality>1.5)?20:10;
   float ds=len/float(count);
   vec3 stepWorld=ray*ds;
   vec3 p=start+stepWorld*(.5+.92*jitter);
   vec3 shadowP=(shadowFromWorld*vec4(p,1.)).xyz;
   vec3 delta=(shadowFromWorld*vec4(stepWorld,0.)).xyz;
   float trans=1.,incoming=0.;
   for(int i=0;i<20;i++){
     if(i>=count)break;
     float altitude=max(0.,p.y);
     float openness=skyAt(p);
     float layer=exp(-altitude*.356)*(.92+.56*storm);
     float daylight=smoothstep(.71,7.14,(float(i)+.51)*ds);
     float extinction=(.51+layer)*gain*ds*(.31+.64*openness)*(.075+.925*daylight);
     float sun=directAt(shadowP);
     incoming+=trans*extinction*sun;
     trans*=max(0.,1.-extinction);
     p+=stepWorld;
     shadowP+=delta;
   }
   vec3 bell=vec3(2.586,6.69,-19.456);
   vec3 vault=vec3(3.443,5.116,17.582);
   float lit=glow(bell-start,ray,len,.558)+glow(vault-start,ray,len,.672);
   bell.x=-bell.x;vault.x=-vault.x;
   lit+=glow(bell-start,ray,len,.558)+glow(vault-start,ray,len,.672);
   // Light the suspended snow right around weapon contacts.
   float burst=glow(beacon.xyz-start,ray,len,.64+.002*beacon.a);
   lit=lit*.103+burst*min(.32,beacon.w*.00125);
   gl_FragColor=vec4(1.-trans,incoming*(1.+3.4*phase),lit,z);
 }
`
export const composite=`
 uniform sampler2D veil;
 uniform float atmosphere;
 vec3 airLight(vec2 uv,float z){
   // Joint bilateral gather. Do not spread sunlit mist through a dark
   // foreground edge just because both fragments occupy one coarse cell.
   vec3 result=vec3(0.);
   float w=.0003;
   vec2 dims=vec2(textureSize(veil,0));
   vec2 pos=uv*dims-.5;
   vec2 base=floor(pos);
   for(int i=0;i<4;i++){
      vec2 at=base+vec2(float(i%2),float(i/2));
      vec4 v=texture2D(veil,(at+.5)/dims);
      vec2 f=1.-abs(at-pos);
      float dz=(v.a-z)/(1.+z*.055);
      float weight=(.021+f.x*f.y)/(1.+6.*dz*dz);
      result+=weight*v.rgb;
      w+=weight;
   }
   return result/w;
 }
`
export const applyAir=`
 if(atmosphere>.0){
    vec3 fields=airLight(uv,z)*atmosphere;
    c=c*(1.-fields.r)+fields.r*vec3(.143,.173,.235)+fields.g*vec3(.318,.352,.403);
    c+=fields.b*vec3(1.,.352,.097);
 }
`
