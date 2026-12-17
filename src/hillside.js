import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {group,V,col,mesh,orb,cyl,ring,cord,rod,box,geo,patch,loft,bake,sectors,place,tint} from './mesh.js'
import {shared,std,surf,shaderPatch,noiseGLSL} from './surface.js'
import {maps} from './media.js'
import {random,clamp,sin,cos,ease,pulse,mix,TAU,PI} from './math.js'
const sides=[-1,1]
const UP=V(0,1,0)
const line=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
const pos=(x,y,z)=>[x,y,z]

function rubble(root,c,rnd){
 const p=group(root)
 const stone=surf('rock',0x575558,{snow:1.066,rough:.84,bump:1.22,tri:1})
 const dark=surf('rock',0x424042,{snow:.977,rough:.82,bump:1.29,tri:1})
 const white=surf('snow',0xb7bfcf,{rough:.85,bump:.59,tri:1})
 const plain=new T.IcosahedronGeometry(1,5)
 plain.deleteAttribute('normal');plain.deleteAttribute('uv')
 const granite=mergeVertices(plain,.0001)
 granite.setAttribute('uv',new T.BufferAttribute(new Float32Array(granite.attributes.position.count*2),2))
 const blocks=[]
 for(let j=0;j<11;j++){
   const shape=granite.clone(),a=shape.attributes.position
   const h=rnd()*27.6
   for(let i=0;i<a.count;i++){
     let x=a.getX(i),y=a.getY(i),z=a.getZ(i)
     const detail=.94+.112*sin(3*x+2*z+h)*cos(3*y-h)+.059*cos(8*x+h)*sin(11*z+y*5)*cos(y*8+h)+.057*sin(z*17-y*3+h)
     const cube=x=>Math.sign(x)*Math.abs(x)**.753
     a.setXYZ(i,cube(x)*detail+.17*y*sin(h),cube(y)*detail*.93+.159*x*cos(h)-.069*Math.abs(z),cube(z)*detail+.14*y)
   }
   shape.computeVertexNormals()
   blocks.push(shape)
 }
 const rock=(x,y,z,w,h,d,m=null)=>{
   const o=mesh(p,blocks[Math.floor(rnd()*blocks.length)],m||(rnd()>.52?stone:dark),x,y,z)
   o.scale.set(w,h,d)
   o.rotation.set(.166*(rnd()-.5),rnd()*6.28,(rnd()-.5)*.352)
   tint(o,col(0xffffff).multiplyScalar(.71+rnd()*.51))
 }
 const banks=[
  // The exposed faces point toward the centre. No collision props enter the ring.
  [10.96,-13.92,1.81,2.23], [13.11,-11.27,1.67,1.39],[14.79,-7.38,1.89,1.68],[15.4,-3.16,1.31,.84],
  [16.12,3.98,1.73,1.18],[15.473,10.64,1.597,1.684],[13.31,13.72,2.37,2.083],[8.83,15.2,1.526,1.28],
  [-9.36,16.17,1.51,.74],[-13.55,13.85,2.63,2.33],[-14.385,9.91,2.449,1.234],[-15.17,5.51,1.656,.996],
  [-15.68,-1.34,1.487,.596],[-16.141,-9.474,1.89,1.16],[-13.081,-14.079,1.53,1.86],[-8.23,-15.581,1.59,1.14]
 ]
 for(const [x,z,r,h] of banks){
   rock(x,h*.166-.12,z,r*1.14,h,r)
   for(let i=0;i<9;i++){
     const a=i/9*TAU+rnd()*.32,d=r*(.82+rnd()*.77)
     let X=x+d*sin(a),Z=z+d*cos(a)
     const w=Math.min(r*(.243+rnd()*.539),Math.hypot(X,Z)-13.044)
     if(w<.18)continue
     rock(X,-.044,Z,w,h*w/r*(.44+rnd()*.5),w*.84)
     if(i%2===0)rock(X,.023,Z,w*1.11,w*.34,w*.978,white)
   }
 }
 // Fill behind the halls, including the angled views from the vault.
 for(let s of sides){
    box(p,c.base,s*13.9,.27,-25,16.28,3.51,7.209)
    box(p,c.base,s*15.3,.77,25,17.33,4.466,8.146)
    box(p,c.base,s*11.87,1.287,20.56,12.266,2.691,2.016)
    box(p,c.base,s*18.816,1.341,-22.795,2.14,3.36,8.39)
    box(p,c.red,s*18.864,3.599,-22.691,.788,3.095,7.85)
    for(let i=0;i<14;i++){
      const r=2.892+rnd()*3,h=2+rnd()*5
      // The ridge sits behind the inner wall. No peak pierces the plaster.
      const x=s*(26.31+rnd()*9.7),z=-33+rnd()*67
      rock(x,.472,z,r,h,r*1.222)
    }
    for(let i=0;i<10;i++){
      const r=rnd()*4+3
      rock(s*(15+rnd()*28),-.2,-31-rnd()*7,r,r+rnd()*11,r*.86)
    }
 }
 for(let j=0;j<130;j++){
    const a=TAU*rnd(),r=13.322+rnd()*4.69
    const x=r*sin(a),z=r*cos(a)
    if(Math.abs(x)<4.356)continue
    rock(x,.012,z,.36+rnd()*.861,.086+rnd()*.343,.48+rnd()*.972,white)
 }
 sectors(p,9,{worldUV:.335,shadows:false})
 const small=group(root)
 for(let i=0;i<690;i++){
    const a=TAU*rnd(),r=10.382+rnd()*6.872
    const w=.018+rnd()**3*.139
    const o=mesh(small,new T.DodecahedronGeometry(w),i%4?stone:white,sin(a)*r,-.017+(r>14?.14*rnd():0),cos(a)*r)
    o.scale.set(1.38,.49,1.11)
    o.rotation.y=a
 }
 bake(small,{worldUV:.796,shadows:false})
 return p
}

function trunk(q,c,pts,radii,n,rng,facets=9){
 const curve=new T.CatmullRomCurve3(pts.map(a=>V(...a)),false,'centripetal')
 const frames=curve.computeFrenetFrames(n,false)
 const tube=patch(facets,n,(u,t,i,j)=>{
   const center=curve.getPointAt(t),a=u*TAU
   const w=frames.normals[j].clone().multiplyScalar(cos(a)).addScaledVector(frames.binormals[j],sin(a))
   const f=t*(radii.length-1)
   const gnarl=.965+.129*sin(a*4.+t*8.+sin(t*19.))+.065*cos(a*8-t*13.)+.096*sin(a*3.+t*25)
   const r=mix(radii[Math.floor(f)],radii[Math.ceil(f)],f%1)*(.94+.064*sin(a*7+j*.45)+.117*rng())*gnarl
   const xyz=center.addScaledVector(w,r)
   return [...xyz.toArray(),u*radii[0]*2.59,t*curve.getLength()*.58,.64+.34*w.y+rng()*.16]
 },false,true)
 const bark=mesh(q,tube,c.bark)
 bark.userData.localUV=true
 if(radii[0]>.093){
   const snow=mesh(q,patch(6,n,(u,t,i,j)=>{
     const center=curve.getPointAt(t)
     const tangent=curve.getTangentAt(t)
     const b=V().crossVectors(tangent,UP).normalize()
     const up=V().crossVectors(b,tangent)
     const f=t*(radii.length-1),h=mix(radii[Math.floor(f)],radii[Math.ceil(f)],f%1)
     const slope=1.-Math.abs(tangent.y)
     const depth=ease(slope,.033,.49)
     const flakes=rng()
     const tilt=.21*sin(t*19)+.132*cos(t*41)+.171*(flakes-.5)
     const span=.69+.41*depth+.216*sin(t*28)+.184*cos(t*11)
     const a=(u-.5)*2*span+tilt
     const settle=clamp(sin(PI*u)*1.21,.01,1)
     const rime=(.814+.382*depth+.098*sin(t*51+u*5)+.163*(flakes-.5))*h
     center.addScaledVector(b,sin(a)*rime).addScaledVector(up,cos(a)*rime)
     center.y+=(.014+Math.min(.147,h*.64))*(.23+depth)*settle*(.78+.54*flakes)
     return [...center.toArray(),u,t*4]
   }),c.frost)
   snow.castShadow=false
 }
 return curve
}
function branchFan(q,c,rng,x,y,z,w,rot,pitch){
 const o=mesh(q,patch(5,3,(u,v)=>{
   return [(u-.48)*w,v*w*.661,w*(sin(u*PI)*.121-.059)*v+.028*sin(u*6+v),u,v,.77+.28*v]
 }),c.foliage,x,y,z)
 o.rotation.order='YXZ'
 o.rotation.set(pitch,rot,(rng()-.5)*.592)
 o.userData.localUV=true
 o.castShadow=false
 return o
}
function pine(c,seed){
 const p=group(),rng=random(seed)
 const roll=rng(),knot=random(seed+928)
 const main=trunk(p,c,[[0,-.441,0],[.259,.37,.036],[-.016,1.452,.092],[-.421,2.37,.054],[-.241,3.19,.056],
  [-.726,3.851,.152],[-.67,4.351,.185],[-1.11,4.984,-.014],[-1.362,5.813,.074],[-1.933,6.37,-.078],[-2.799,6.53,-.115]],
   [.568,.428,.369,.31,.248,.197,.167,.122,.084,.043,.005],32,rng,19)
 // Torn burls and the stubs of old branches break the outline.
 for(let i=0;i<24;i++){
   const u=.042+knot()*.584,pt=main.getPointAt(u),a=17.411*i
   const r=.447-.435*u
   const dx=sin(a)*r,dz=cos(a)*r
   const chip=orb(p,c.bark,pt.x+dx*.836,pt.y,pt.z+dz*.808,r*(.264+.189*knot()),r*(.39+knot()*.32),r*.348,7)
   chip.rotation.set(knot()*.761,a,knot()*.671)
   if(i%5===1){
      const x=pt.x+dx*1.564,y=pt.y+r*1.017,z=pt.z+dz*1.56
      rod(p,c.bark,pt.toArray(),[x,y,z],r*.574,r*.218,8)
      orb(p,c.frost,x,y+r*.063,z,r*.214,.042,r*.213,6)
   }
 }
 for(let i=0;i<8;i++){
   const a=i/8*TAU
   trunk(p,c,[[.207,.635,0],[.13+.44*sin(a),.362,.397*cos(a)],[.885*sin(a),-.32,.91*cos(a)],[1.13*sin(a),-.775,1.21*cos(a)]],
    [.21,.158,.096,.008],7,rng,7)
 }
 for(let j=0;j<13;j++){
   const f=.371+.61*(j/13),v=main.getPointAt(f)
   const [x,y,z]=v.toArray(),a=j===1?-PI*.5+.334*(roll-.5):j*2.381+1.436+roll*TAU
   const d=(j===1?3.799+roll:1.68+rng()*1.421)*(1.37-.677*f)
   const dx=sin(a)*d,dz=cos(a)*d,h=.073+rng()*.827
   const branch=trunk(p,c,[[x,y,z],[x+.217*dx,y+.356,z+.199*dz],[x+.382*dx,y+.158,z+.477*dz],[x+.738*dx,y+h*.526,z+.69*dz],[x+dx,y+h,z+dz]],
     [.146*(1.391-f),.104*(1.435-f),.079,.054,.009],12,rng,8)
   for(let i=0;i<6;i++){
     const u=.186+i*.153,pt=branch.getPointAt(u),aa=a+(i%2?-1:1)*(.679+.721*rng())
     const qx=pt.x+sin(aa)*(.338+rng()*.732),qz=pt.z+cos(aa)*(.338+rng()*.741),qy=pt.y+.059+rng()*.42
     trunk(p,c,[pt.toArray(),[mix(pt.x,qx,.47),pt.y-.08,mix(pt.z,qz,.48)],[qx,qy,qz]],
       [.044,.025,.004],5,rng,5)
     const size=(.86+rng()*1.183)*(j<3?(.58+.28*knot()):.92+.19*knot())
     branchFan(p,c,rng,qx,qy,qz,size,aa+.591,(-.22+rng()*.794))
     branchFan(p,c,rng,qx,qy,qz,size*.847,aa+1.915,-.653+rng()*.547)
     if(i===5||i===2)branchFan(p,c,rng,pt.x,pt.y,pt.z,size*1.11,aa,.057)
   }
 }
 bake(p,{worldUV:.375})
 return p
}

function underwood(root,c,rng){
 const groupA=group(root)
 const soil=std(0x453731,.95,.05,{side:T.DoubleSide})
 const V0=[],C=[],UV=[],I=[]
 const branch=(start,end,w)=>{
   const [x,y,z]=start,[X,Y,Z]=end
   const i=V0.length/3
   V0.push(x-w,y,z,x+w,y,z,X+w*.39,Y,Z,X-w*.39,Y,Z,x,y,z-w,x,y,z+w,X,Y,Z+w*.39,X,Y,Z-w*.39)
   I.push(i,i+1,i+2,i,i+2,i+3,i+4,i+5,i+6,i+4,i+6,i+7)
 }
 for(let i=0;i<118;i++){
   const a=rng()*TAU,r=12.866+3.79*rng(),x=r*sin(a),z=r*cos(a),h=.14+.502*rng()
   if(Math.abs(x)<3.9)continue
   const big=i%4===0
   for(let j=0;j<(big?11:25);j++){
     const sign=rng()*TAU,k=rng(),width=big?.017:.0064
     const w=(.5+rng()*.83)*h,X=sin(sign)*w,Z=cos(sign)*w,Y=big?h*(1.13+rng()*.894):h*(.28+rng()*.632)
     const first=[x+X*(.14+rng()*.44),Y*.507,z+Z*.392]
     const end=[x+X,Y,z+Z]
     branch([x+X*.163,.017,z+Z*.149],first,width);branch(first,end,width*.72)
     if(big){
       branch(first,[x+X*.119,Y*(.62+rng()*.73),z+Z*.859],width*.471)
       branch(first,[x-X*.64,Y*.771,z-Z*.31],width*.481)
       branch(end,[end[0]+sin(sign)*.169,end[1]+rng()*.356,end[2]+cos(sign)*.054],width*.417)
     }
   }
 }
 mesh(groupA,geo(V0,I),soil).castShadow=false
}
export function hillside(parent,c){
 const root=group(parent)
 const rng=random(827492)
 c.bark=surf('bark',0x51433b,{bump:1.258,snow:.92,side:T.DoubleSide})
 c.foliage=new T.MeshLambertMaterial({map:maps.pine,color:0xe5eaff,emissiveMap:maps.pine,emissive:0xd9e4ff,emissiveIntensity:.414,
     side:T.DoubleSide,alphaTest:.199,alphaToCoverage:true})
 const rock=rubble(root,c,rng)
 const trees=[pine(c,341),pine(c,536)]
 const positions=[
   [11.217,-12.372,1.181,-.392,.722],
   [16.164,-5.66,1.165,-.582,.108],
   [15.954,10.479,1.286,.431,1.15],
   [9.891,16.477,.892,-.531,.32],
   [-14.632,11.497,1.293,2.626,1.19],
   [-16.327,2.426,.889,-1.873,-.111],
   [-17.18,-15.149,1.323,1.269,-.24],
   [-24.062,-19.941,1.642,.161,3.361],[23.386,-19.744,1.621,-.223,3.661],
   [18.863,21.164,1.58,2.641,3.31],[-22.181,16.469,1.941,-.848,3.082]
 ]
 for(let j=0;j<positions.length;j++){
    const [x,z,s,a,y]=positions[j]
    const q=place(root,j<2?trees[j]:trees[j%2].clone(),x,y,z)
    q.rotation.y=a;q.rotation.z=sin(j*3.097+2.7)*.244;q.scale.set(s*(j%3===0?1.13:.986),s*(1+.132*sin(j*1.74)),s)
 }
 underwood(root,c,rng)
 return root
}

