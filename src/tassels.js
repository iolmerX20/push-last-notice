import * as T from 'three'
import {V,mesh,geo,col} from './mesh.js'
import {random,PI,sin,cos,ease,TAU,mix} from './math.js'
import {shaderPatch,shared,std} from './surface.js'

// Tapered, double-sided fibres with colour variation from the roots to the snow line.
function tasselMesh(p,uniforms,n,steps,fn,amount,hair=false){
 const points=[],indices=[],normals=[],uv=[],rgb=[],strand=[]
 let start=0
 for(let i=0;i<n;i++){
   const {w,path,side,c,fall}=fn(i)
   const bit=V(...side).normalize()
   for(let j=0;j<=steps;j++){
      const u=j/steps,pos=path(u),wide=(1-u*u)*w
      const shade=c.clone().multiplyScalar(.27+u*1.04)
      if(fall)shade.lerp(col(0xbbcadb),ease(u,.56,1)*fall)
      const tan=V(...path(u+.014)).sub(V(...pos)).normalize()
      const normal=V().crossVectors(bit,tan).normalize()
      for(const s of [-1,1]){
        points.push(...V(...pos).addScaledVector(bit,wide*s).toArray());uv.push(u,s)
        normals.push(...normal.toArray())
        rgb.push(...shade.toArray())
        if(hair)strand.push(tan.x,tan.y,tan.z,u)
      }
      const q=start+j*2
      if(j<steps)indices.push(q,q+1,q+3,q,q+3,q+2)
   }
   start+=(steps+1)*2
 }
 const g=geo(points,indices,uv,rgb,normals)
 const m=std(0xffffff,.82,.04,{vertexColors:true,side:T.DoubleSide})
 if(hair)g.setAttribute('strand',new T.Float32BufferAttribute(strand,4))
 shaderPatch(m,hair?'tresses':'fibrils',s=>{
    Object.assign(s.uniforms,uniforms,shared,{flutter:{value:amount}})
    s.vertexShader='uniform float clock,speed,turning,flutter;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float move=uv.x*uv.x*flutter;
      transformed.x+=(sin(clock*4.85+position.x*26.+position.y*12.)*.012+.044*turning+speed*.04+.013)*move;
      transformed.y+=speed*.039*move;
      transformed.z+=(-speed*.062+sin(clock*4.14+position.y*7.9)*.01)*move;
    `)
    if(hair){
       s.vertexShader='attribute vec4 strand;varying vec4 filament;\n'+s.vertexShader.replace('#include <project_vertex>',`
         filament=vec4(normalize(mat3(modelViewMatrix)*strand.xyz),strand.w);
         #include <project_vertex>
       `)
       // The two specular streaks have different shifts along the strand.
       s.fragmentShader='varying vec4 filament;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 tangentF=filament.xyz/max(.01,length(filament.xyz));
          vec3 halfF=normalize(normalize(vViewPosition)+vec3(.28,.71,.175));
          float alongF=dot(halfF,tangentF);
          float light1=exp(-35.*pow(abs(alongF+.12),2.));
          float light2=exp(-13.*pow(abs(alongF-.097),2.));
          float strandLuma=.371+.29*sin(filament.w*4.83)+.072*normal.y;
          outgoingLight+=(vec3(.083,.093,.116)*light1+vec3(.061,.034,.024)*light2)*strandLuma;
          #include <opaque_fragment>
       `)
    }
 })
 const o=mesh(p,g,m);o.castShadow=false
 return o
}
export function plume(p,u){
 const rng=random(115)
 return tasselMesh(p,u,1460,7,i=>{
   const dx=rng()-.5,dy=rng()-.5,dz=rng()-.5
   const alpha=rng()*TAU
   const bias=.5+Math.pow(rng(),2)*1.48
   const endpoint=.13+rng()*.135
   const path=t=>[
     .012*t+dx*(.037+t*.092)+.013*t*sin(t*4.64+alpha),
     .249+t*.176-.311*t*t+dy*(.013+.09*t*t)+.014*t*cos(t*4+alpha),
     -.021-dz*.021-endpoint*Math.sin(t*1.74)+t*t*.069+.022*sin(3*t+dx*3)*t
   ]
   return {w:.00073+rng()*.00136,c:col(i%7?0x70191b:0x471213).multiplyScalar(bias),
     path,side:[cos(alpha),sin(alpha),dz],fall:rng()<.04?.29:0}
 },.99)
}
export function collar(p,u,id){
 const rng=random(2631)
 const big=id===0
 return tasselMesh(p,u,big?7210:3510,3,i=>{
    const a=TAU*rng(),b=rng()*TAU,k=rng(),drift=rng()-.5
    let x=sin(a),z=cos(a)
    const length=(big?1:.74)*(.033+k*.058)*(.87+sin(11*a)*.09+.13*k)
    const y=.516+rng()*.049
    const spread=.45+rng()*.54, lean=.092+drift*.36
    return {w:.001+rng()*.0022,side:[cos(b),sin(b),sin(3*b)],fall:rng()<.14?rng()*.76:0,
     c:col(big?(i%4?0x50443c:0x867363):0x242126).multiplyScalar(.26+.99*rng()),
     path:t=>[(.149+t*length)*x+z*(.031*t+.021*sin(a*22)*t*t),
       y+length*(t*spread-.78*t*t)+.011*sin(t*4+a*21+drift*4),
       (.117+t*length*.93)*z-.018*t*x+.006*sin(a*17+t*4)]}
 },.231)
}
export function tresses(p,u){
 const rng=random(1890)
 return tasselMesh(p,u,1664,7,i=>{
   const s=i%2?1:-1
   const lock=i%13,f=lock/12-.5
   const length=.417+.165*cos(f*6.13)+rng()*.095
   const r=rng()-.5,a=rng()*TAU,x=f*.132+r*.024,b=sin(lock*17.923)
   return {w:.001+rng()*.001,path:v=>[
      x*(1+.53*v)-.019*sin(v*5.2)+v*r*.04+v*.027*cos(7*v+lock*5),
      .214-v*length*(.7+.3*v),
      -.104-.11*sin(1.7*v)-.062*sin(3*v)+r*.031+.016*sin(v*6+a)+.022*b*sin(v*2.51)],
      c:col(i%8?0x1c181e:0x59382d),side:[sin(a),cos(a),r],fall:rng()<.094?.347:0}
 },.78,true)
}
