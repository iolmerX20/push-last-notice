// Woven floral repeat. R stores the silk weft, G the thin gilt thread.
// A texture repeat keeps the tiny leaves filtered through the mip chain.
import * as T from 'three'
import {bitmap,tile} from './media.js'
import {surf,shaderPatch} from './surface.js'
import {V,mesh,group,cord,orb,patch,ring,rod} from './mesh.js'
import {PI,TAU,sin,cos,ease} from './math.js'

let fabric
export function damask(){
 if(fabric)return fabric
 const weave=tile(bitmap(512,512,(ctx,d)=>{
   ctx.fillStyle='black';ctx.fillRect(0,0,d,d)
   ctx.lineCap='round';ctx.lineJoin='round'
   ctx.globalCompositeOperation='lighter'
   for(let j=-1;j<=4;j++)for(let i=-1;i<=2;i++){
     ctx.save()
     ctx.translate(i*256+(j%2?128:0),j*128)
     for(let l=0;l<4;l++){
       ctx.strokeStyle='#d51100';ctx.lineWidth=9
       ctx.beginPath()
       ctx.moveTo(2,14);ctx.bezierCurveTo(19,20,31,13,28,48)
       ctx.bezierCurveTo(24,75,5,66,0,91)
       ctx.bezierCurveTo(-1,57,-28,78,-28,43)
       ctx.quadraticCurveTo(-29,11,2,14);ctx.stroke()
       ctx.beginPath();ctx.arc(0,38,12,0,TAU)
       ctx.strokeStyle='#547700';ctx.lineWidth=6;ctx.stroke()
       ctx.beginPath()
       ctx.moveTo(0,86);ctx.bezierCurveTo(14,49,71,109,89,68)
       ctx.bezierCurveTo(113,23,41,18,56,57)
       ctx.bezierCurveTo(60,70,84,57,70,49)
       ctx.strokeStyle='#b12a00';ctx.stroke()
       ctx.beginPath();ctx.moveTo(0,101);ctx.quadraticCurveTo(71,99,85,120)
       ctx.lineWidth=5;ctx.strokeStyle='#937300';ctx.stroke()
       ctx.rotate(PI/2)
     }
     ctx.beginPath();ctx.arc(0,0,11,0,TAU)
     ctx.fillStyle='#599b00';ctx.fill()
     ctx.restore()
   }
 },true),6)
 fabric=surf('silk',0xffffff,{tile:1.24,fiber:.044,bump:.86,rough:.79,wear:1})
 shaderPatch(fabric,'silk-warp',s=>{
   s.uniforms.flower={value:weave}
   s.fragmentShader='uniform sampler2D flower;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 jacquard=texture2D(flower,vMapUv*.873+vec2(.136,.477)).rg;
     float thread=jacquard.y*clamp(.32+.86*coarse+plate*.55,.38,1.);
     diffuseColor.rgb*=.828+.593*jacquard.x;
     diffuseColor.rgb+=thread*vec3(.102,.058,.024)*(.64+.419*gr);
   `).replace('#include <normal_fragment_begin>',`
     roughnessFactor=clamp(roughnessFactor-.126*jacquard.x-.25*thread,.285,1.);
     metalnessFactor+=thread*.313;
     #include <normal_fragment_begin>
   `)
 })
 return fabric
}

// The two woven facings sit one above the other across the ribs. Give them
// a convex fold, shadowed selvages, narrow piping and overcast stitches.
export function lapels(p,k){
 for(const side of [-1,1]){
   const top=side===1
   const path=new T.CatmullRomCurve3([
     V(side*.083,.566,-.011),V(side*.13,.509,.071),V(side*.117,.45,.137),
     V(side*.082,.382,.161),V(0,.304,top?.195:.17),V(-side*.077,.215,.145),
     V(-side*.127,.149,.098),V(-side*.154,.105,.029)
   ])
   const surface=(u,v)=>{
     const t=u*2-1
     const a=path.getPoint(v),b=path.getTangent(v)
     const normal=V(a.x*4.86,.32*ease(a.y,.435,.53),.951).normalize()
     const cross=V().crossVectors(normal,b).normalize()
     const w=.029+.007*sin(PI*v)
     return a.addScaledVector(cross,w*t).addScaledVector(normal,.012*(1-t*t)+.0019*cos(11*t+.8*sin(v*18))).toArray()
   }
   const fabric=mesh(p,patch(14,34,(u,v)=>{
      const t=u*2-1
      const shade=.522+.257*cos(2.898*t)+.081*cos(12*t)
      return [...surface(u,v),u*.239,v*1.986,shade]
   },true),top?k.strap:k.light)
   fabric.userData.localUV=true
   const piping=(u,m,r)=>{
      const path=Array.from({length:35},(_,i)=>surface(u,i/34))
      cord(p,m,path,r,5,35)
   }
   piping(.025,k.trim,.0049)
   piping(.102,top?k.light:k.sash,.00221)
   piping(.92,k.gold,.00267)
   piping(.995,k.hide,.00531)
   for(let i=3;i<26;i++){
      const v=i/29
      rod(p,k.light,surface(.77,v),surface(.84,v+.018),.00165,.00147,4)
   }
 }
 // A toggle at each throat fastening and a pierced coin crossing the lapels.
 for(let j=0;j<3;j++){
    const h=.433-j*.028,a=.062-.014*j
    const t=group(p,0,h,.162)
    for(const s of [-1,1]){
       cord(t,j%2?k.gold:k.trim,[[s*a,.005,-.021],[s*.026,.011,-.003],[s*.011,0,0],[s*.021,-.008,0],[s*a,-.002,-.016]],.0037,5,12)
    }
    orb(t,k.enamel,0,0,0,.009,.008,.007,9)
 }
 const badge=group(p,0,.291,.203)
 orb(badge,k.iron,0,0,0,.052,.052,.014,16)
 ring(badge,k.ridge,0,0,.007,.049,.0042,25,5)
 ring(badge,k.gold,0,0,.013,.031,.003,16,5)
 for(let i=0;i<8;i++){
   const a=i*TAU/8
   const gem=orb(badge,i%2?k.pale:k.enamel,sin(a)*.038,cos(a)*.038,.011,.0052,.011,.004,6)
   gem.rotation.z=-a
 }
 for(let s of [-1,1]){
    rod(badge,k.gold,[s*.015,-.018,.013],[s*.015,.018,.013],.0036,.0036,6)
    rod(badge,k.gold,[-.015,s*.015,.013],[.015,s*.015,.013],.0036,.0036,6)
 }
}

// Cuffs follow the taper and the folds of the sleeve. Two rows of couching
// make the hem readable from the rear as the staff is lifted over the head.
export function cuff(p,k){
 const at=(t,u,r=0)=>{
    const a=t*TAU
    const d=(.004+.003*sin(u*PI))*sin(a*7-.91*u)+.003*sin(a*4+1.9)
    return [
      (.149-.021*u+d+r)*sin(a),
      -.352+u*.093+.004*sin(a*6+.818),
      (.166-.021*u+d+r)*cos(a)-.039+.019*u
    ]
 }
 const band=mesh(p,patch(68,8,(u,v)=>{
    const f=sin(PI*v)
    return [...at(u,v,.004*f),u*2.99,v*.302,.71+.44*f]
 },false,true),k.scale)
 band.userData.localUV=true
 const loop=(m,h,r,width=0,count=68)=>{
   const pts=Array.from({length:count},(_,i)=>{
      const t=i/count
      return at(t,h+width*cos(t*TAU*14),.0071)
   })
   cord(p,m,pts,r,5,count,true)
 }
 loop(k.ridge,.04,.005)
 loop(k.trim,.217,.0033)
 loop(k.gold,.57,.0038,.206,98)
 loop(k.ridge,.92,.0049)
 for(let i=0;i<14;i++){
   const t=i/14
   const stud=orb(p,i%2?k.gold:k.enamel,...at(t,.441,.008),.009,.011,.006,7)
   stud.rotation.y=t*TAU
 }
}


// A strip crosses the preceding turn at a shallow angle. The lip follows
// the skin's taper. Its underside and compressed upper edge take less light.
function wrapProfile(y,arm){
 if(arm){
   const t=ease(y,-.287,-.078)
   return [.065+.027*t,.064+.02*t]
 }
 const t=ease(y,-.29,-.089)
 return [.069+.026*t,.069+.021*t+.005*sin(PI*t)]
}
export function bindings(p,k,arm=false){
 const n=arm?6:9,m=arm?.033:.0328,base=arm?-.271:-.397
 for(let j=0;j<n;j++){
    const surface=(u,v)=>{
       const a=TAU*u
       const y=base+m*j+m*1.4*v+.013*sin(a+.104*j)+.0055*sin(a*2+j*.317)+.002*sin(5*a+j*.73)
       const [rx,rz]=wrapProfile(y,arm)
       const lip=.0024+.006*(1-ease(v,.065,.356))-.006*ease(v,.7,.99)-.004*(1-ease(v,0,.057))
       const d=lip+.0017*sin(3.*a+j*.634)+.00146*cos(8.*a-5.*v-j*.07)
       const shadow=(.644+.144*cos(j*2.97)+.051*sin(j+4*a))*(.24+.826*ease(v,0,.144)-.677*ease(v,.414,.864))
       return [sin(a)*(rx+d),y,cos(a)*(rz+d),u*1.678+.199*j,v*.154+.71*j,shadow]
    }
    const strip=mesh(p,patch(32,7,surface,false,true),j===(arm?4:6)||!arm&&j===1?k.strap:k.light)
    strip.userData.localUV=true
 }
 // Flat leather tie runs back over the spiral near each end.
 for(let j of [0,1]){
    const y=base+(j?n-1.67:.94)*m
    const tie=(u,v)=>{
       const a=TAU*u
       const h=y+(v-.5)*.017+.019*sin(a+.743-j*1.64)
       const [rx,rz]=wrapProfile(h,arm)
       const d=.011+.003*sin(v*PI)
       return [sin(a)*(rx+d),h,cos(a)*(rz+d),u*1.67,v*.068,.64+.41*sin(v*PI)]
    }
    mesh(p,patch(30,4,tie,false,true),k.hide).userData.localUV=true
    const x=j?1:-1
    const radius=wrapProfile(y,arm)[0]
    const strap=group(p,(radius+.014)*x,y+(j?.012:-.014),0)
    strap.rotation.y=x*PI/2
    orb(strap,k.iron,0,0,0,.027,.013,.004,8)
    orb(strap,k.ridge,0,0,.004,.008,.008,.004,7)
 }
}
export function greaves(p,k){
 const heavy=k.id===0
 const at=(u,v)=>{
    const w=u*2-1
    const a=w*(heavy?.936:.804)*(.789+.211*v)
    const y=-.368+v*.288+.041*Math.abs(w)*(1-v)-.014*w*w*v
    const [x,z]=wrapProfile(y,false)
    const d=.014+.011*(1-Math.abs(w))*sin(v*PI*.878)+.00187*cos(9.424*w)
    return [sin(a)*(x+d),y,cos(a)*(z+d)]
 }
 mesh(p,patch(16,10,at),k.armor)
 for(const s of [-1,1]){
    for(let i=0;i<2;i++){
       const x=i?.073:.001
       cord(p,i?k.trim:k.ridge,Array.from({length:12},(_,j)=>at(s<0?x:1-x,j/11)),i?.0022:.00355,5,12)
    }
    for(let j=1;j<=3;j++){
       const a=at(.5+.316*s,j*.204+.08)
       orb(p,k.gold,...a,.004,.005,.004,5)
    }
 }
 cord(p,k.gold,Array.from({length:13},(_,i)=>at(i/12,0)),.004,5,12)
 cord(p,k.trim,Array.from({length:13},(_,i)=>at(.5,i/12)),.0066,6,14)
}

