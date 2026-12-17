import * as T from 'three'
import {mesh,orb,rod,ring,cyl,group,box,geo,patch,cord,loft,bake,sectors,tint,V,col,place} from './mesh.js'
import {shared,surf,std,basic,glow,shaderPatch,noiseGLSL} from './surface.js'
import {hillside} from './hillside.js'
import {relic} from './relics.js'
import {maps,bitmap} from './media.js'
import {random,clamp,sin,cos,mix,PI,TAU,ease} from './math.js'

const sides=[-1,1]
const rng=random(12)
const series=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
const line=(p,m,a,b,w,h=w)=>{
  const d=V(...b).sub(V(...a))
  const o=box(p,m,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,h,d.length())
  o.quaternion.setFromUnitVectors(V(0,0,1),d.normalize());return o
}
const join=(p,k=.262,shadows=true)=>bake(p,{worldUV:k,shadows})
export function ashlar(){
  let c={
    red:surf('red',0xa0523f,{snow:.88,bump:1.6}),
    base:surf('wall',0x656361,{snow:.67,rough:.89}),
    stone:surf('rock',0x787777,{snow:1.017,bump:.75,rough:.786}),
    ash:surf('rock',0x53525a,{snow:.93,bump:.66}),
    wood:surf('wood',0x4b3631,{snow:.77,bump:1.42}),
    cypress:surf('wood',0x332a28,{snow:.28,bump:.94}),
    cinnabar:surf('wood',0x67332b,{bump:.76,snow:.94}),
    tile:surf('rock',0x3e4148,{snow:.83,bump:.66,side:T.DoubleSide}),
    gild:surf('iron',0x957049,{rough:.47,metal:.64,patina:.61,bump:.51}),
    bronze:surf('iron',0x52493a,{rough:.51,metal:.72,patina:.59,bump:.39,snow:.64}),
    frost:surf('powder',0xc6cede,{side:T.DoubleSide,bump:.54}),
    drift:surf('snow',0xcdd1dc,{side:T.DoubleSide,bump:.57}),
    dark:std(0x161518,.87),ice:std(0xbcc5d2,.215,.38),ink:std(0x26222a,.85,.11),
    candle:glow(0xff9f4f,3.54),lantern:glow(0xff7041,1.96)
  }
  shaderPatch(c.red,'peeling',s=>{
    s.uniforms.slate={value:maps.wall}
    s.fragmentShader='uniform sampler2D slate;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Vermilion limewash. Large islands of plaster flake off in sheets,
      // with exposed pale lime at their edges and dark seepage under eaves.
      vec2 tex=vMapUv;
      vec3 granite=texture2D(slate,tex).rgb;
      float lime=texture2D(iceGrain,tex*.86+vec2(.2,.7)).b;
      float medium=fbm(tex*6.4);
      float grain=noise(tex*57.)*.14+noise(tex*241.)*.093;
      float cracks=abs(texture2D(map,tex*1.77+.12).r-.331);
      float drip=fbm(tex*vec2(28.,2.6));
      float damp=.154*(1.-smoothstep(.9,2.38,worldP.y))+.079*smoothstep(3.21,4.7,worldP.y);
      float erosion=medium*.348+grain+cracks*1.369+.339*lime+damp+drip*.101;
      float chip=smoothstep(.611,.711,erosion);
      float edge=smoothstep(.574,.626,erosion)*(1.-smoothstep(.641,.701,erosion));
      float masonry=smoothstep(.737,.798,erosion);
      vec3 stucco=mix(vec3(.298,.27,.249)*(.703+lime*.96),granite*.55,masonry);
      diffuseColor.rgb=mix(diffuseColor.rgb,stucco,chip);
      diffuseColor.rgb+=vec3(.193,.167,.129)*edge;
      diffuseColor.rgb*=.546+.76*drip+.233*lime-.42*smoothstep(3.78,4.67,worldP.y);
    `)
  })
  return c
}

function taperedIcicle(p,c,x,y,z,len){
 const r=Math.min(.058,len*.103)
 cyl(p,c.ice,x,y-len*.5,z,r,.0031,len,5)
}
function bracket(p,c,x,y,z,axis=0,lod=false){
 const q=group(p,x,y,z)
 q.rotation.y=axis
 const n=lod?2:4
 for(let j=0;j<n;j++){
   const h=j*.142,r=.43+j*.17,d=j*.16
   box(q,c.wood,0,h,d,r,.115,.22)
   if(!lod)box(q,j===1?c.gild:c.cypress,0,h+.053,d,r+.04,.031,.24)
   box(q,c.cinnabar,0,h+.031,d+.148,.153,.134,.57+j*.102)
   if(!lod)for(const s of sides){
     box(q,c.cinnabar,s*(r*.5-.056),h+.096,d+.027,.138,.119,.297)
     box(q,c.gild,s*(r*.5-.056),h+.115,d+.178,.076,.064,.017)
   }
 }
}
function ridgeEnd(p,c,x,y,z,dir,sc=1,lod=false){
 const q=group(p,x,y,z)
 q.rotation.y=dir;q.scale.setScalar(sc)
 const pts=[[0,.022,-.36],[0,.141,.064],[0,.426,.323],[0,.612,.441],[0,.648,.612]]
 cord(q,c.tile,pts,.117,7,10)
 cord(q,c.frost,pts.map(([x,y,z])=>[x,y+.091,z-.045]),.065,6,9)
 if(lod)return
 for(let s of sides){
    const chain=series(14,u=>[s*.113,.375+.138*sin(u*TAU)*(1.-u*.73),.223+.191*cos(u*TAU)*(1.-u*.73)])
    cord(q,c.gild,chain,.035,5,16)
    rod(q,c.tile,[s*.069,.391,.349],[s*.14,.707,.297],.047,.015,6)
    orb(q,c.gild,s*.081,.642,.499,.058,.043,.074,7)
 }
 for(let j=0;j<3;j++){
   const k=j*.17
   cyl(q,c.tile,0,.219-k*.55,-.34-k,.049,.09,.19,7)
   orb(q,c.frost,0,.331-k*.55,-.346-k,.078,.073,.093,6)
 }
}
export function roof(p,c,y,width,depth,rise,length=width*.47,lift=.96,lod=false){
 const root=group(p,0,y,0),w=width*.5,d=depth*.5
 // Four intersecting curved roof planes. Eaves kick up towards each corner.
 for(let face=0;face<4;face++){
   const side=face%2!==0
   const q=group(root)
   q.rotation.y=face*PI*.5
   const half=side?d:w,h=side?w:d,ridge=side?length*.5:0
   const point=(u,v,offset=0)=>{
     let a=u*2.-1
     let x=a*mix(half,side?.006:length/2,v)
     const z=mix(h,ridge,v)
     const edge=lift*Math.pow(Math.abs(a),3.29)*Math.pow(1.-v,2.6)
     return [x,rise*v*(.172+.828*v)+edge+offset,z]
   }
   const tiles=Math.ceil(half*(lod?4.6:8.33))
   const deck=mesh(q,patch(tiles,lod?6:14,(u,v)=>{
      const [x,y,z]=point(u,v,-.081)
      return [x,y,z,x*.41,v*1.27]
   }),c.tile)
   deck.userData.localUV=true
   const ice=mesh(q,patch(tiles*(lod?1:3),lod?8:18,(u,v,i,j)=>{
     const wav=sin(u*tiles*TAU-.56)
     const [x,y,z]=point(u,v,.045+wav*.034*(1-v*.69)+sin(u*26+v*7)*.03+rng()*.042)
     return [x,y,z+(j===0?(rng()-.59)*.095:0),x*.4,v*1.43,.93+.089*wav-.15*v]
   }),c.drift)
   ice.userData.localUV=true
   for(let j=0;j<=tiles;j++){
     let u=j/tiles
     const [x,y,z]=point(u,0)
     const r=half/tiles
     const tile=cyl(q,c.tile,x,y-.062,z-.084,r*.815,r*.891,.323,lod?5:9)
     tile.rotation.x=1.706
     if(!lod){
       const end=cyl(q,c.ash,x,y-.085,z+.079,r*.788,r*.812,.035,10)
       end.rotation.x=PI*.5
       if(j%2===0)orb(q,c.gild,x,y-.081,z+.105,r*.368,.042,.018,6)
       if(rng()<.5)taperedIcicle(q,c,x,y-.14,z+.041,.112+rng()**2*.48)
       if(rng()<.21)orb(q,c.frost,x,y+.017,z+.031,.167,.078,.088,7)
     }
     if(j===0)continue
     const a=point(u-1/tiles,0,-.203),b=point(u,0,-.203)
     line(q,c.cypress,a,b,.186,.197)
     if(!lod){
       line(q,c.wood,[a[0],a[1]-.106,a[2]],[b[0],b[1]-.106,b[2]],.228,.06)
       if(j%2===1){
         const a1=point(u,.38,-.248)
         line(q,c.wood,b,a1,.126,.136)
       }
     }
   }
   const edge=series(12,t=>point(1,t,.096))
   cord(q,c.tile,edge,lod?.136:.177,8,12)
   cord(q,c.frost,edge.map(([x,y,z])=>[x,y+.129,z]),.099,6,13)
   ridgeEnd(q,c,half,lift+.018,h,Math.atan2(half,h),lod?.706:.791,lod)
   if(!lod){
     const x=half-.225,z=h-.156
     rod(q,c.bronze,[x,lift-.167,z],[x,lift-.741,z],.011,.012,5)
     cyl(q,c.gild,x,lift-.837,z,.061,.129,.247,10)
     orb(q,c.bronze,x,lift-.997,z,.057,.063,.071,7)
   }
 }
 const ridge=series(18,t=>[(t-.5)*length,rise+.155+.37*Math.pow(Math.abs(t*2-1),3.3),0])
 cord(root,c.tile,ridge,.251,8,24)
 cord(root,c.frost,ridge.map(([x,y,z])=>[x,y+.177,z]),.139,8,24)
 for(const s of sides)ridgeEnd(root,c,s*length*.5,rise+.37,0,s*PI*.5,1.23,lod)
 return root
}
function rail(p,c,x,y,z,length,rot=0,count=5,dip=0){
 const q=group(p,x,y,z);q.rotation.y=rot
 for(let i=0;i<=count;i++){
   const x=i/count*length,h=i/count*dip
   box(q,c.ash,x,h+.414,0,.246,.883,.248)
   box(q,c.stone,x,h+.842,0,.311,.117,.309)
   cyl(q,c.stone,x,h+.946,0,.123,.173,.129,8)
   orb(q,c.frost,x,h+1.016,0,.151,.078,.14,8)
   if(i===count)continue
   const w=length/count,d=dip/count
   for(let j=0;j<3;j++){
     const a=.167+j*.251
     line(q,j===1?c.ash:c.stone,[x,h+a,0],[x+w,h+a+d,0],.133,j===1?.323:.134)
   }
 }
}
function steps(p,c,x,y,z,width,count=15,run=.267,rise=.184){
 const q=group(p,x,y,z)
 for(let j=0;j<count;j++){
    const parts=3+(j%2)
    for(let i=0;i<parts;i++){
      const xx=-width*.5+width/parts*(i+.5),yy=rise*j
      const step=box(q,c.ash,xx,yy+rise*.47,-run*j,width/parts-.006,rise*1.029,run+.026,.019)
      tint(step,col(0xffffff).multiplyScalar(.69+rng()*.48))
      if(rng()<.38)orb(q,c.frost,xx+rng()*.34,yy+rise,-run*j,.164+rng()*.37,.021+rng()*.023,.113,6)
    }
 }
 for(const s of sides){
    let xx=(width*.5+.159)*s
    line(q,c.stone,[xx,.021,run*.51],[xx,count*rise+.026,-run*(count-.5)],.32,.37)
    line(q,c.frost,[xx,.258,run*.51],[xx,count*rise+.257,-run*(count-.5)],.269,.056)
    rail(q,c,xx,.22,run*.5,run*count,PI/2,4,rise*count)
 }
 return q
}
export function lantern(p,c,x,y,z,scale=1){
 const q=group(p,x,y,z);q.scale.setScalar(scale)
 rod(q,c.bronze,[0,.63,0],[0,.32,0],.017,.017,6)
 loft(q,c.lantern,[[-.297,.113],[-.256,.169],[-.172,.202],[.03,.22],[.19,.202],[.26,.162],[.305,.118]],16)
 for(let i=0;i<8;i++){
   const a=i/8*TAU
   cord(q,c.cinnabar,[[-.29,.135],[-.17,.211],[.017,.224],[.19,.212],[.293,.153]].map(([h,r])=>[sin(a)*r,h,cos(a)*r]),.0095,4,6)
 }
 for(let s of sides)cyl(q,c.gild,0,s*.318,0,.145,.145,.074,10)
 cyl(q,c.cinnabar,0,-.49,0,.032,.054,.271,6)
 return q
}
export function shrine(p,c,x,z,width=9.9,lod=true,lit=false){
 const q=group(p,x,0,z),h=4.96,w=width
 box(q,c.base,0,.537,0,w+1,.994,6.11)
 box(q,c.red,0,2.96,0,w-.32,3.81,4.92)
 const n=Math.max(3,Math.floor(w/2.42))
 for(let i=0;i<=n;i++){
   const x=(i/n-.5)*w
   cyl(q,c.cinnabar,x,2.86,2.81,.172,.181,3.99,10)
   bracket(q,c,x,4.26,2.735,0,true)
   if(i===n)continue
   const panel=group(q,x+w/n*.5,2.91,2.536)
   box(panel,lit?c.lantern:c.dark,0,0,0,w/n-.42,2.84,.113)
   for(let j=0;j<8;j++){
    const xx=(j/7-.5)*(w/n-.343)
    box(panel,c.wood,xx,0,.065,.044,2.883,.083)
   }
   for(let j=-1;j<2;j++)box(panel,c.wood,0,j*.995,.068,w/n-.32,.069,.074)
 }
 for(const h0 of [1.124,4.32,4.57])box(q,c.cypress,0,h0,0,w+.54,.171,5.86)
 roof(q,c,h,w+2.86,8.33,2.85,w-.27,.882,lod)
 return q
}


export function bellTower(parent,c){
 const main=group(parent,0,0,-22.3),p=group(main)
 box(p,c.base,0,1.18,0,10.45,2.7,8.65)
 for(let s of sides){
    box(p,c.base,s*7.72,.572,-.277,5.94,1.35,7.862)
    rail(p,c,s*7.72-2.85,1.259,3.575,5.7,0,5)
    box(p,c.ash,s*6.92,.687,3.4,5.1,1.43,.969)
    for(let i=0;i<5;i++){
      const x=s*(2.63+i*.545)
      box(p,c.stone,x,1.199,4.114,.487,2.434,.487)
      box(p,c.ash,x,1.435,4.386,.315,1.614,.054,.021)
    }
 }
 for(const [h,w,r] of [[.135,10.99,.28],[.531,10.78,.103],[2.343,10.79,.226],[2.62,10.974,.241]])
  box(p,c.stone,0,h,0,w,r,8.976,.037)
 steps(p,c,0,0,8.446,4.27,15,.271,.182)
 for(let s of sides){
   rail(p,c,s*3.811-1.42,2.745,4.211,2.84,0,3)
   rail(p,c,s*5.11,2.745,4.18,8.3,PI/2,6)
 }
 rail(p,c,-5.11,2.745,-4.142,10.22,0,8)
 // Mortise and tenon capitals, doubled beams and an open belfry.
 for(let sx of sides)for(let sz of sides){
   const x=sx*3.046,z=sz*2.486
   for(let j=0;j<2;j++){
    const xx=j?sx*2.521:x,zz=j?sz*1.943:z
    const radius=j?.168:.256
    box(p,c.stone,xx,2.971,zz,radius*2+.27,.429,radius*2+.27,.038)
    cyl(p,c.ash,xx,3.25,zz,radius+.058,radius+.17,.273,10)
    cyl(p,c.wood,xx,5.719,zz,radius*.92,radius,5.238,14)
    for(const y of [3.39,3.64,6.206,6.356,7.218,7.431])
       cyl(p,y===6.356?c.gild:c.bronze,xx,y,zz,radius+.034,radius+.034,.104,16)
   }
   for(let j=0;j<2;j++)bracket(p,c,x,7.392,z,(sz>0?0:PI)+sx*sz*j*PI/2)
   for(let l=0;l<2;l++){
     const a=sz*(2.421-l*.299)
     line(p,c.wood,[x,6.529,a],[x-sx*1.21,7.39,a],.193,.219)
   }
   lantern(p,c,x-sx*.46,6.69,z,1.24)
 }
 for(let f=0;f<4;f++){
   const q=group(p)
   q.rotation.y=f*PI/2
   const d=f%2?3.046:2.486,w=f%2?5.352:6.372
   for(const [y,size,width] of [[7.257,.36,w+.91],[7.54,.21,w+1.23],[7.873,.38,w+1.43],[8.156,.22,w+1.79]]){
     box(q,c.cypress,0,y,d,width,size,.432)
     box(q,c.cinnabar,0,y-.039,d+.208,width+.051,.079,.094)
   }
   for(let i=-2;i<=2;i++)bracket(q,c,i*(w-.61)/5,7.495,d,0,true)
   for(let i=-5;i<=5;i++){
      const a=i*w/11
      box(q,c.wood,a,7.247,d+.232,.317,.291,.053)
      box(q,c.gild,a,7.239,d+.279,.163,.148,.029).rotation.z=PI*.25
      box(q,c.bronze,a,7.239,d+.297,.109,.106,.023).rotation.z=PI*.25
   }
   rail(q,c,-w*.5-.155,8.176,d+.714,w+.313,0,7)
   for(let j=0;j<=10;j++){
     const x=(j/10-.5)*(w-.658)
     box(q,c.cinnabar,x,9.122,d-.499,.121,2.38,.158)
     if(j%2===0)bracket(q,c,x,9.668,d-.499,0,false)
   }
 }
 box(p,c.wood,0,8.199,0,8.27,.291,7.527)
 box(p,c.dark,0,9.173,0,5.93,2.031,4.274)
 for(const h of [9.136,9.642,9.919])box(p,c.wood,0,h,0,6.872,.283,5.247)
 roof(p,c,10.462,11.488,9.55,2.683,5.64,1.267)
 const bell=group(main,0,7.441,1.441)
 const artifact=relic(bell,'Bell',0,-3.59,0,1.29)
 cyl(bell,c.wood,0,-.331,0,.108,.107,1.036,12)
 for(let s of sides){
   box(p,c.cypress,0,7.394,s*1.15,6.584,.511,.354)
   box(p,c.wood,s*1.87,7.396,0,.53,.425,5.361)
 }
 join(p)
 return {main,bell}
}

function perimeter(p,c){
 const segment=group()
 const w=10.4
 box(segment,c.red,0,2.461,0,w,4.951,.761)
 for(let j=0;j<3;j++){
   const r=.53*(j%2)
   for(let i=-5;i<=4;i++){
    let x=i*1.04+r
    let o=box(segment,c.ash,x,j*.415+.181,.02,1.01,.418,1.038,.029)
    tint(o,col(0xffffff).multiplyScalar(.743+rng()*.49))
   }
 }
 for(const y of [1.215,4.49,4.717]){
   box(segment,c.stone,0,y,0,w,.143,1.117)
   box(segment,c.ash,0,y-.111,0,w,.124,.894)
 }
 box(segment,c.tile,0,4.868,0,w,.184,1.479)
 for(let s of sides){
   const o=box(segment,c.ash,0,5.132,.431*s,w,.117,.923);o.rotation.x=s*.503
   const n=40
   for(let i=0;i<n;i++){
     const x=(i/n-.5)*w
     const tube=cyl(segment,c.tile,x,5.144,s*.407,.131,.121,1.164,7)
     tube.rotation.x=PI*.5+s*.492
     const ro=cyl(segment,c.ash,x,4.88,s*.908,.118,.123,.062,9)
     ro.rotation.x=PI*.5
     if(s>0&&rng()<.61)taperedIcicle(segment,c,x,4.787,s*.884,.28+rng()**2*.688)
   }
   mesh(segment,patch(142,6,(u,v)=>{
     const x=(u-.5)*w,drift=.05*rng()+.052*sin(u*n*TAU)
     return [x,5.088+v*.439+drift,s*(.949-v*.922),x*.451,v*.47,.917+rng()*.141]
   },s<0),c.drift).userData.localUV=true
 }
 box(segment,c.tile,0,5.543,0,w,.238,.295)
 box(segment,c.frost,0,5.705,0,w,.105,.341)
 for(let i=-1;i<=1;i++){
   const x=i*w*.37
   cyl(segment,c.cinnabar,x,2.822,.441,.112,.156,3.389,9)
   bracket(segment,c,x,4.325,.394,0,true)
 }
 join(segment,.248)
 for(let s of sides){
    for(let z of [-15.57,-5.19,5.19,15.57]){
      const q=place(p,segment.clone(),s*19.28,0,z)
      q.rotation.y=-s*PI/2
    }
    for(let x of [-14.95,-4.91,4.91,14.95]){
      if(s>0&&Math.abs(x)<6)continue
      const q=place(p,segment.clone(),x,0,s*(s>0?20.46:27.18))
      q.rotation.y=s>0?PI:0
    }
 }
}

// The cylindrical vault is open on the selection stage and shut in combat.
export function vaultGate(parent,c){
 const root=group(parent,0,0,20.44)
 root.rotation.y=PI
 const p=group(root)
 const m=surf('iron',0x474140,{rough:.42,metal:.64,bump:.49,patina:.36})
 const center=group(p,0,2.764,0)
 const r=2.642
 for(const s of sides){
    box(p,c.base,4.778*s,3.422,-.32,4.36,6.944,3.76)
    box(p,c.cinnabar,6.248*s,3.479,1.523,.629,6.993,.822)
    cyl(p,c.wood,s*4.169,3.614,2.258,.343,.369,6.913,14)
    for(const y of [.443,.832,1.219,4.996,5.535,5.854,6.178])
      cyl(p,c.bronze,s*4.169,y,2.258,.4,.4,.137,18)
    bracket(p,c,s*4.169,5.834,2.258)
    lantern(p,c,s*3.443,5.116,2.528,1.624)
    box(p,c.cypress,s*3.68,2.441,1.402,.916,4.761,.662)
    for(let i=0;i<6;i++)box(p,c.wood,s*(4.994+i*.176),3.037,1.691,.089,5.054,.151)
 }
 box(p,c.base,0,6.182,-.466,6.461,1.634,4.199)
 // Fan out from a circle to a square through the masonry, leaving a true opening.
 mesh(center,patch(96,2,(u,v)=>{
   const a=u*TAU,t=Math.max(Math.abs(sin(a)),Math.abs(cos(a)))
   const scale=mix(r,3.625/t,v)
   return [sin(a)*scale,cos(a)*scale,1.27,u*4,v]
 }),c.stone)
 for(const [radius,z,t,mat] of [[2.531,1.298,.122,m],[2.675,1.371,.077,c.gild],[2.833,1.341,.106,c.bronze],[3.011,1.198,.161,c.stone]]){
   ring(center,mat,0,0,z,radius,t,74,7)
 }
 for(let i=0;i<60;i++){
    const a=TAU*i/60
    orb(center,i%5===0?c.gild:c.ash,2.843*sin(a),2.843*cos(a),1.458,.065,.065,.059,7)
    if(i%5===0)box(center,m,2.584*sin(a),2.584*cos(a),1.433,.224,.233,.21).rotation.z=-a
 }
 const bore=cyl(center,m,0,0,-.476,2.536,2.536,3.577,56,true);bore.rotation.x=PI/2
 bore.scale.x*=-1
 for(let i=0;i<6;i++)ring(center,c.bronze,0,0,1.033-i*.59,2.49,.082,48,6)
 box(p,c.dark,0,2.74,-2.662,7,6,.47)
 for(let j=0;j<3;j++){
    box(p,c.cypress,0,5.797+j*.432,1.841,14.742,.23,.744)
    for(let i=-7;i<=7;i++)bracket(p,c,i,.21*j+6.11,2.241,0,true)
 }
 roof(p,c,7.121,16.638,8.822,3.426,9.74,1.206)
 for(let j=0;j<4;j++)box(p,c.stone,0,j*.103-.125,2.866-j*.246,10.484-j*.16,.214,2.046,.026)
 const door=group(root,-2.548,2.766,1.621)
 relic(door,'Vault',2.548,0,0,4.926)
 const lock=group(door,2.548,0,0)
 relic(lock,'Wheel',0,0,0,4.926)
 for(const h of [-1.57,1.57]){
   cyl(door,m,-.213,h,0,.277,.28,1.238,12)
   for(let j=-1;j<2;j++)cyl(door,c.gild,-.213,h+j*.389,0,.32,.32,.102,12)
 }
 join(p)
 return {root,door,lock}
}


export class Temple{
 constructor(world){
   this.root=group(world)
   const p=this.root,c=this.c=ashlar()
   this.tower=bellTower(p,c)
   this.vault=vaultGate(p,c)
   perimeter(p,c)
   const halls=group(p)
   for(let s of sides){
     const q=shrine(halls,c,12.46*s,-24.86,10.05,true)
     q.position.y=1.317
     q.rotation.y=-s*.131
     const distant=shrine(halls,c,22.26*s,-39.63,18.693,true)
     distant.position.y=6.47
     distant.rotation.y=-s*.351
     const side=shrine(halls,c,26.38*s,s*1.884,15.137,true)
     side.position.y=3.085;side.rotation.y=-s*PI/2
     box(halls,c.base,26.38*s,1.31,s*1.884,6,3.54,16.527)
     const high=shrine(halls,c,s*14.77,25.39,10,true);high.rotation.y=PI
     high.position.y=2.833
   }
   sectors(halls,6,{worldUV:.231,shadows:false})
   const roofs=group(p)
   for(let j=0;j<4;j++){
     let w=16.48-j*2.381
     box(roofs,c.red,0,2.1+j*3.65,0,w-4,5.08,w-4)
     roof(roofs,c,4.48+j*3.65,w,w,2.881,w*.18,1.287,true)
   }
   join(roofs,.233,false)
   roofs.position.set(1.69,1.981,-48.055)
   const tower=place(p,roofs.clone(),-41.043,3.29,-4.279)
   tower.scale.setScalar(1.396)
   const shrineB=place(p,roofs.clone(),29.731,3.6,27.389)
   shrineB.scale.setScalar(.81)
   this.forest=hillside(p,c)
   this.rang=-10
 }
 update(t,open=0){
   const dt=t-this.rang
   const swing=dt>0?Math.exp(-dt*.846)*.362*sin(dt*5.337):0
   this.tower.bell.rotation.set(swing,0,-swing*.178)
   this.vault.door.rotation.y=-1.482*open
   this.vault.lock.rotation.z=open*PI*.791
 }
}
