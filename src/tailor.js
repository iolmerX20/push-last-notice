import * as T from 'three'
import {damask,lapels,cuff,bindings,greaves} from './brocade.js'
import {PI,TAU,sin,cos,ease,clamp,mix,random} from './math.js'
import {mesh,group,orb,cyl,ring,rod,panel,cord,loft,patch,bake,col,box,V} from './mesh.js'
import {std,surf,basic,shared,shaderPatch,noiseGLSL} from './surface.js'

const sides=[-1,1]
const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*TAU/n,i))
const list=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
const trim=(p,m,y,a,b,h=.004,z0=0,x0=0,n=24)=>{
 const o=ring(p,m,x0,y,z0,a,h,n,5)
 o.rotation.x=-PI/2;o.scale.y=b;return o
}
function ink(m,c){
 // A lightweight paint swatch used only while joining one rigid mesh.
 const q=Object.create(m)
 q.userData={base:m,tint:col(c)}
 return q
}
export function palette(id){
 const brocade=damask()
 const leather=surf('hide',0xffffff,{tile:1.05,rough:.57,bump:.82,wear:1})
 const steel=surf('iron',0xffffff,{metal:.75,rough:.449,env:1.26,bump:.71,patina:.31,wear:1})
 const inlay=surf('iron',0xffffff,{metal:.76,rough:.37,env:1.39,bump:.53,patina:.34,wear:1})
 const hair=std(0x191414,.61,.08),eye=std(0x9e8261,.39,.04)
 return {
   id,steel,hair,eye,
   cloth:ink(brocade,[0x342d32,0x211e2a,0x22343a][id]),
   under:ink(brocade,[0x29272a,0x151419,0x323340][id]),
   inner:ink(brocade,[0x72231d,0x451421,0x85402b][id]),
   sash:ink(brocade,[0x763027,0x652327,0xab5a2c][id]),
   light:ink(brocade,[0x978370,0x797070,0xb8a084][id]),
   black:ink(leather,0x191716),hide:ink(leather,[0x4c372e,0x302a2a,0x4d3023][id]),strap:ink(leather,[0x6a4833,0x413431,0x7d5633][id]),
   armor:ink(steel,[0x555056,0x343338,0x536468][id]),
   scale:ink(steel,[0x3c393d,0x333139,0x5e4937][id]),
   iron:ink(steel,0x28272a),ridge:ink(inlay,[0xb19c80,0x9b8780,0xd39847][id]),
   gold:ink(inlay,[0xb29262,0x926b58,0xb88b4a][id]),
   pale:ink(inlay,[0xe0cfa6,0xb79982,0xdfb363][id]),
   trim:ink(steel,[0x7c6246,0x5d4741,0xa46e38][id]),enamel:ink(steel,[0x4c1920,0x831122,0x295454][id])
 }
}
function fret(p,m,c,x,y,z,r,detail=8){
 const q=group(p,x,y,z)
 ring(q,m,0,0,0,r,.059*r,24)
 ring(q,m,0,0,0,r*.76,.043*r,20)
 orb(q,c,0,0,.03*r,.35*r,.35*r,.13*r,10)
 loop(detail,(a,i)=>{
   const d=i%2?.54:.64
   const o=orb(q,m,sin(a)*r*d,cos(a)*r*d,.03*r,r*.098,r*.211,r*.072,7)
   o.rotation.z=-a
 })
 return q
}
function quilt(p,m,rows,n,folds,strength=.004){
 return loft(p,m,rows,n,(pt,a,t,j)=>{
    const pull=sin(a*folds+.65*sin(6*t))*.57+sin(a*(folds+4)+2.5*t)*.27+sin(a*3+12*t)*.25
    pt[0]+=strength*pull*sin(a);pt[2]+=strength*pull*cos(a)
    pt[1]+=.006*sin(a*3-j*.17)
    return pt
 })
}
const flush=(p,scale=3.24)=>bake(p,{worldUV:scale})
function lacing(p,k,rx,rz,y,count,n=3){
 for(let j=0;j<n;j++){
   let base=y+j*.031
   loop(count,(a,i)=>{
     const x=sin(a),z=cos(a)
     const bar=group(p,x*rx,base,z*rz)
     bar.rotation.y=a
     box(bar,(i+j)%3===0?k.armor:k.scale,0,0,0,.039,.037,.007)
     if((i+j)%2===0)orb(bar,k.ridge,0,.005,.005,.004,.004,.0028,5)
   })
 }
}
export function torso(p,k){
 const {id}=k,heavy=!id,slim=id===1,mage=id===2
 const w=heavy?1.062:slim?.959:.936
 const q=group(p)
 q.scale.x=w
 quilt(q,k.under,[[-.064,.152,.108],[.04,.156,.121],[.124,.142,.112],[.238,.155,.115],[.352,.184,.131],[.465,.204,.128],[.526,.162,.09],[.556,.082,.084]],36,14,.01)
 if(!mage){
   for(let j=0;j<4;j++){
     let y=.107+j*.056,rx=.168+.007*j,rz=.129+.005*j
     loft(q,j%2?k.scale:k.armor,[[y,rx,rz],[y+.008,rx+.002,rz+.004],[y+.047,rx-.004,rz],[y+.061,rx-.003,rz-.003]],30,(pt,a,t)=>{
       pt[1]+=.028*Math.abs(sin(a))+.013*sin(2*a)*t;return pt
     })
     cord(q,k.trim,list(28,t=>{
       const a=t*TAU
       return [rx*sin(a),y+.004+.028*Math.abs(sin(a)),rz*cos(a)]
     }),.0037,5,28)
   }
 }else{
   quilt(q,k.cloth,[[.071,.153,.134],[.173,.167,.134],[.293,.193,.145],[.419,.202,.149],[.502,.186,.126],[.549,.096,.105]],32,14,.013)
   lapels(q,k)
 }
 if(!mage){
    loft(q,k.armor,[[.282,.178,.14],[.332,.204,.152],[.396,.222,.164],[.453,.218,.153],[.511,.185,.102],[.552,.092,.093]],36,(pt,a,t)=>{
      pt[1]+=.035*Math.abs(sin(a))*(1-t);pt[2]+=.014*cos(2*a)*sin(PI*t)*cos(a);return pt
    })
    for(let i=0;i<2;i++){
      const sign=i===0?1:-1
      const x=group(q);x.rotation.y=i*PI
      fret(x,k.gold,k.enamel,0,.407,.174,.071,10)
      for(let s of sides){
        for(let l=0;l<3;l++)cord(x,l===2?k.trim:k.ridge,[[s*.015,.33+l*.009,.161],[s*.122,.359+l*.012,.141],[s*.174,.392+l*.014,.106],[s*.19,.45+l*.01,.07]],.0048-l*.00055,5,13)
        cord(x,k.trim,[[s*.013,.463,.159],[s*.074,.499,.129],[s*.161,.511,.083]],.0063)
      }
    }
 }
 // Crossed belts, bronze catches and scarf neck.
 const belts=heavy?[-1,1]:[-1]
 for(const s of belts){
   for(let side of [-1,1]){
    if(mage&&side<0)continue
    const a=group(q);if(side===1)a.rotation.y=PI
    const points=[[s*.164,.534,.043],[s*.157,.47,.105],[s*.09,.38,.162],[0,.302,.163],[-s*.141,.166,.101],[-s*.159,.138,.047]]
    cord(a,k.hide,points,.024,8,18)
    for(let t of [-1,1])cord(a,k.strap,points.map(([x,y,z])=>[x+t*.013,y-s*t*.013,z+.013]),.0041,5,18)
    box(a,k.ridge,s*.078,.373,.185,.058,.061,.012).rotation.z=s*.762
    box(a,k.black,s*.078,.373,.192,.032,.039,.007).rotation.z=s*.762
   }
 }
 cyl(q,k.black,0,.56,.0,.078,.084,.162,18)
 for(let i=0;i<(id===1?6:4);i++){
   const h=.494+.018*i
   const o=trim(q,i%2?k.inner:k.sash,h,.139-i*.006,.126-i*.006,.026)
   o.rotation.z=.08*sin(i);o.rotation.y=.18*cos(i*4)
 }
 if(heavy){
   // Russet fur mantle.
   const rand=random(894)
   loop(34,(a,i)=>{
     const z=.099*cos(a),x=.146*sin(a)
     const t=.011+rand()*.012
     const o=orb(q,i%4?k.hide:k.strap,x,.517+rand()*.026,z,t,.044+rand()*.026,t*.85,6)
     o.rotation.z=-.81*sin(a);o.rotation.x=1.04*cos(a)
   })
 }
 return flush(p)
}
export function waist(p,k){
 const q=group(p),{id}=k
 quilt(q,k.under,[[-.11,.171,.12],[-.058,.18,.141],[.047,.168,.125],[.098,.154,.122]],32,10)
 for(let j=0;j<5;j++){
   let r=trim(q,j%2?k.sash:k.inner,.025+j*.022,.18-.002*j,.14-j*.0007,.024)
   r.rotation.y=-.12+.05*j;r.rotation.z=.095*sin(j*3.2)
 }
 loft(q,k.hide,[[.022,.19,.158],[.056,.191,.157],[.095,.182,.153]],32)
 for(let y of [.023,.09])trim(q,k.trim,y,.19,.157,.004)
 loop(22,a=>{
   const o=group(q,.191*sin(a),.056,.158*cos(a));o.rotation.y=a
   box(o,k.scale,0,0,0,.037,.055,.01)
   orb(o,k.gold,0,0,.008,.006,.007,.004,6)
 })
 for(let z of [1,-1]){
   const o=group(q,0,.063,z*.167);o.rotation.y=z>0?0:PI
   box(o,k.trim,0,0,0,.121,.094,.015,.006)
   box(o,k.iron,0,0,.009,.108,.082,.012)
   fret(o,k.pale,k.enamel,0,0,.016,.042)
 }
 // Flask and leather dispatch case.
 const flask=group(q,.159,-.048,-.118);flask.rotation.set(.03,0,-.329)
 loft(flask,k.trim,[[-.099,0],[-.087,.041],[-.072,.053],[-.051,.059],[-.013,.051],[.01,.028],[.03,.039],[.05,.038],[.065,.017],[.089,.017],[.089,.001]],20)
 for(const [y,r] of [[-.058,.059],[.01,.031],[.084,.019]])trim(flask,k.ridge,y,r,r,.004)
 cyl(flask,k.strap,0,.099,0,.024,.021,.024)
 const pouch=group(q,-.154,-.027,-.123)
 pouch.rotation.set(.096,.69,.147)
 box(pouch,k.hide,0,0,0,.154,.146,.069,.021)
 box(pouch,k.strap,0,.029,-.028,.154,.068,.024,.009)
 orb(pouch,k.gold,0,.007,-.047,.013,.013,.006,9)
 return flush(p)
}
export function leg(p,k,lower=false){
 const mage=k.id===2,light=k.id===1
 if(lower){
   quilt(p,k.hide,[[-.449,.062,.074],[-.401,.062,.059],[-.276,.057,.058],[-.17,.076,.084],[-.085,.087,.078],[-.008,.073,.078],[.022,.069,.079]],22,8,.009)
   bindings(p,k)
   greaves(p,k)
   orb(p,k.scale,0,-.008,.053,.098,.107,.079,14)
   fret(p,k.gold,k.armor,0,-.005,.129,.054,6)
 }else{
   quilt(p,k.cloth,[[-.467,.063,.071],[-.429,.088,.097],[-.392,.103,.101],[-.36,.097,.097],[-.321,.111,.125],[-.298,.096,.107],[-.216,.12,.128],[-.183,.103,.121],[-.064,.112,.116],[0,.09,.102],[.056,.052,.054]],24,8,.016)
   for(let j=0;j<3;j++){
     const a=trim(p,j===0?k.trim:k.hide,-.346+j*.024,.107,.115,.011,0,0,15);a.rotation.y=.07*j
   }
   if(!mage&&!light)lacing(p,k,.118,.123,-.27,16,5)
 }
 return flush(p)
}
export function boot(p,k){
 loft(p,k.hide,[[-.097,0],[-.095,.076,.15,0,.060],[-.063,.078,.152,0,.054],[-.02,.079,.151,0,.057],[.01,.076,.129,0,.034],[.057,.069,.083],[.129,.065,.077]],19)
 loft(p,k.iron,[[-.111,.063,.146,0,.061],[-.109,.079,.161,0,.065],[-.082,.08,.157,0,.065]],18)
 orb(p,k.armor,0,-.036,.135,.079,.046,.091,14)
 // Folded leather binding, welt and two crossing straps.
 loft(p,k.strap,[[.043,.078,.085],[.06,.078,.089],[.096,.081,.088],[.117,.076,.082],[.12,.068,.065]],25,(pt,a)=>{
   pt[1]+=.008*sin(4*a);pt[2]+=.003*cos(6*a);return pt
 })
 for(let s of sides){
   mesh(p,patch(26,5,(u,v)=>{
      const a=u*TAU,h=.045+.04*sin(a+s*.5)*s-.033*cos(a)+(v-.5)*.025
      const ankle=ease(h,-.017,.068)
      return [sin(a)*(.083+.003*sin(PI*v)),h,.025-.024*ankle+cos(a)*(.119-.025*ankle),u,v,.53+.49*sin(PI*v)]
   },false,true),s===-1?k.black:k.hide)
   box(p,k.trim,s*.084,.046,.007,.011,.035,.05,.004)
   orb(p,k.ridge,s*.091,.046,.007,.004,.008,.009,6)
 }
 for(let i=0;i<2;i++)trim(p,i?k.hide:k.trim,-.078+i*.006,.079,.155,.0027,.064,0,26)
 cord(p,k.trim,list(14,t=>[.079*sin((t-.5)*PI),-.008+.006*sin(t*PI),.134+.077*cos((t-.5)*PI)]),.0032,5,14)
 return flush(p)
}


export function arm(p,k,lower=false){
 const heavy=k.id===0,mage=k.id===2,light=k.id===1
 const q=group(p)
 if(lower){
   quilt(q,k.under,[[-.323,.04,.039],[-.268,.053,.05],[-.179,.07,.07],[-.094,.083,.074],[-.039,.078,.073],[.014,.064,.076],[.051,.042,.044]],24,9,.006)
   if(!mage){
     for(let j=0;j<4;j++){
       const y=-.257+j*.05,r=.058+j*.0074
       loft(q,j%2?k.armor:k.scale,[[y-.011,r,r],[y,r+.006,r+.006],[y+.048,r+.008,r+.01],[y+.071,r+.007,r+.009]],18)
       trim(q,k.trim,y+.003,r+.009,r+.008,.005,0,0,18)
     }
     for(const s of sides){
       const o=group(q,s*.074,-.15,0);o.rotation.y=s*PI*.5;o.rotation.x=s*.131
       box(o,k.armor,0,0,0,.082,.189,.012,.005)
       fret(o,k.ridge,k.enamel,0,.012,.008,.036,5)
     }
   }else{
     bindings(q,k,true)
   }
   for(let j=0;j<3;j++)trim(q,j===1?k.ridge:k.hide,-.291+j*.017,.055,.057,.011,0,0,16)
   orb(q,k.scale,0,0,-.045,.079,.081,.05)
 }else{
   quilt(q,k.cloth,[[-.361,.053,.067],[-.32,.074,.082],[-.288,.085,.081],[-.249,.097,.083],[-.218,.078,.079],[-.16,.101,.099],[-.083,.112,.11],[.005,.093,.094],[.051,.084,.085],[.085,.024,.027]],25,9,.014)
   if(!mage)for(let i=0;i<4;i++){
     let r=.087+.004*i
     let q1=trim(q,i%2?k.inner:k.strap,-.27+.024*i,r,r,.013)
     q1.rotation.y=i*.057
   }
   if(heavy)lacing(q,k,.107,.105,-.18,13,3)
   if(mage){
     quilt(q,k.cloth,[[-.356,.142,.159,0,-.039],[-.306,.133,.151,0,-.033],[-.168,.108,.115],[-.087,.097,.113],[.02,.108,.109],[.08,.063,.078]],26,7,.011)
     trim(q,k.inner,-.349,.142,.155,.013,-.039);cuff(q,k)
   }
 }
 return flush(p)
}
export function shoulder(p,k,s){
 const heavy=k.id===0,mage=k.id===2
 const q=group(p)
 q.rotation.z=s*(heavy?.079:.13);q.scale.setScalar(heavy?1:mage?.751:.757)
 for(let j=0;j<(heavy?4:3);j++){
   const r=.137-j*.006,y=-.157+.053*j
   let o=group(q,s*(.014+.012*j),y,0)
   loft(o,j%2?k.scale:k.armor,[[-.002,r,r+.006],[.012,r+.006,r+.012],[.064,r-.011,r],[.079,r-.02,r-.018]],26,(pt,a,t)=>{pt[1]+=.011*cos(2*a);return pt})
   cord(o,k.trim,list(26,t=>[(r+.006)*sin(TAU*t),.013+.011*cos(2*TAU*t),(r+.012)*cos(TAU*t)]),.0042,5,26)
   loop(18,(a,i)=>orb(o,i%2?k.ridge:k.sash,sin(a)*r,.026,cos(a)*(r+.013),.006,.007,.006,6))
 }
 const guard=group(q,s*.035,heavy?.026:.012,0)
 loft(guard,k.armor,[[.001,.151,.167],[.027,.149,.17],[.051,.132,.155],[.088,.096,.119],[.11,.049,.059],[.112,.001,.001]],30)
 trim(guard,k.ridge,.024,.149,.17,.0071)
 for(let sign of sides){
   const deco=fret(guard,k.gold,k.enamel,0,-.026,sign*.154,heavy?.079:.065)
   deco.rotation.y=sign<0?PI:0
   deco.rotation.x=sign*-.09
 }
 const crest=fret(guard,k.gold,k.armor,s*.138,.008,0,.061)
 crest.rotation.y=s*PI*.5;crest.rotation.x=-s*.18
 for(let j=0;j<3;j++)rod(guard,k.trim,[s*.066,.078,-.08+j*.08],[s*(.138-j*.006),.059+j*.008,-.11+j*.105],.016,.005,6)
 return flush(p)
}
export function gauntlet(p,k,s){
 const q=group(p)
 // The grip is centred on the shaft at the hand's origin.
 orb(q,k.hide,s*.027,0,-.036,.054,.071,.04,12)
 orb(q,k.armor,s*.041,0,-.053,.046,.054,.027,10)
 for(let j=0;j<4;j++){
   const y=.042-j*.027
   rod(q,k.hide,[s*.055,y,-.03],[s*.043,y,.022],.015,.014,7)
   rod(q,k.black,[s*.044,y,.023],[-s*.018,y,.039],.015,.013,8)
   rod(q,k.hide,[-s*.016,y,.037],[-s*.032,y,.008],.013,.011,7)
   orb(q,k.scale,s*.048,y,.012,.015,.014,.017,7)
 }
 rod(q,k.hide,[-s*.008,.028,-.043],[-s*.054,.05,-.012],.024,.019)
 rod(q,k.black,[-s*.054,.05,-.012],[-s*.036,.008,.034],.019,.015)
 return flush(p)
}
export function head(p,k){
 const heavy=k.id===0,mage=k.id===2,hood=k.id===1
 const cranium=group(p)
 // Fitted liner, recessed eye grooves, visor folded about its centre ridge.
 quilt(cranium,k.black,[[-.065,.047,.068,0,.02],[-.018,.079,.095,0,.016],[.029,.085,.106,0,.008],[.102,.088,.103],[.158,.077,.083],[.188,.042,.048],[.19,0,0]],28,11,.003)
 for(let s of sides){
   const g=group(cranium,s*.038,.061,.103)
   g.rotation.y=s*.37;g.rotation.z=s*.158
   orb(g,k.eye,0,0,0,.022,.005,.009,14)
   orb(g,k.black,-s*.005,.0004,.007,.0085,.005,.0035,10)
   rod(g,k.iron,[-s*.026,.008,.014],[s*.029,.013,.004],.006,.009,7)
 }
 const jaw=group(cranium)
 for(let s of sides){
   const cheek=mesh(jaw,patch(8,6,(u,v)=>{
     const width=.069+.031*v
     return [s*width*u,-.065+.107*v+.03*u*u,.104+.039*v-.069*u*u-.006*u,.5+u*.48,v]
   },s<0),hood?k.cloth:mage?k.trim:k.scale)
   cord(jaw,k.ridge,[[0,.047,.142],[s*.056,.045,.112],[s*.096,.077,.061]],.0033)
   cord(jaw,k.iron,[[0,-.064,.108],[s*.057,-.054,.073],[s*.078,-.02,.025]],.0067)
   if(heavy||mage){
     for(let j=0;j<4;j++){
       const y=-.039+.016*j,x=.012+.005*j,z=.114+j*.005
       rod(jaw,j%2?k.trim:k.gold,[s*x,y,z],[s*(x+.04),y+.025,z-.027],.003,.002,5)
     }
   }
 }
 cord(jaw,k.gold,[[0,-.063,.11],[0,.02,.139],[0,.088,.12]],.0048)
 if(heavy){
   const cap=group(cranium)
   loft(cap,k.armor,[[.086,.125,.139],[.098,.124,.14],[.109,.114,.132],[.16,.104,.116],[.2,.073,.083],[.218,.027,.029],[.223,.012,.018]],36,(pt,a,v)=>{
     pt[1]+=.011*cos(a*3)*(1-v);pt[2]-=.014*v;return pt
   })
   for(const step of [0,.013])cord(cap,step?k.trim:k.ridge,list(32,t=>[sin(t*TAU)*.126,.087+step+.011*cos(t*TAU*3),cos(t*TAU)*.14]),.0047,6,34)
   loop(10,a=>{
     cord(cap,k.trim,[[.123*sin(a),.101,.139*cos(a)],[.104*sin(a),.161,.118*cos(a)-.006],[.078*sin(a),.194,.092*cos(a)-.012],[.024*sin(a),.22,.024*cos(a)-.014]],.0044,5,10)
   })
   for(let j=0;j<4;j++){
     let r=.137-.009*j,y=-.08+.041*j
     loft(cap,j%2?k.armor:k.scale,[[y,r,r+.019],[y+.044,r-.006,r+.013],[y+.059,r-.007,r+.012]],28,null,PI*1.478,PI*.261)
     cord(cap,k.trim,list(26,t=>[sin(PI*(.261+t*1.478))*r,y,cos(PI*(.261+t*1.478))*(r+.019)]),.0041,5,29)
   }
   fret(cap,k.pale,k.enamel,0,.119,.133,.045)
   for(let s of sides){
     const wing=panel(cap,k.trim,[[0,.11],[.01,.094],[.129,.159],[.157,.237],[.104,.181],[.043,.164]],.012,.003)
     wing.scale.x=s;wing.position.z=.133;wing.rotation.y=s*.34
     cord(cap,k.ridge,[[s*.034,.133,.131],[s*.105,.165,.099],[s*.15,.233,.08]],.0036)
   }
   cyl(cap,k.gold,0,.229,-.019,.031,.039,.037)
   orb(cap,k.inner,0,.259,-.021,.038,.036,.034)
 }else if(hood){
   const hoodMesh=patch(42,22,(u,v)=>{
     const a=TAU*u,gather=Math.pow(.5+.5*cos(a),3),y=mix(-.127,.233,v)
     const fullness=1+.1*sin(6*v+14*a)
     const r=(.134-.023*v+.046*(1-v)**3)*Math.sqrt(1-v**6)*fullness
     const z=-.047+.017*v+.024*sin(v*PI)
     return [sin(a)*r,y+.25*gather*(1-v)**1.37,z+r*cos(a)*1.28+.07*gather*(1-v),u,v]
   },false,true)
   mesh(cranium,hoodMesh,k.cloth)
   const v=hoodMesh.attributes.position
   const edge=list(42,(_,i)=>V().fromBufferAttribute(v,i).toArray())
   cord(cranium,k.trim,edge,.0062,5,48)
   cord(cranium,k.inner,edge.map(([x,y,z])=>[x,y-.009,z+.004]),.0045,5,48)
   for(let s of sides){
    cord(cranium,k.strap,[[0,.207,-.116],[s*.105,.103,-.113],[s*.124,-.01,-.079],[s*.119,-.058,-.134]],.011)
    trim(cranium,k.inner,-.039,.106,.133,.015)
   }
 }else{
   const rand=random(294)
   orb(cranium,k.hair,0,.124,-.024,.108,.106,.126,26)
   orb(cranium,k.hair,0,.238,-.061,.083,.077,.076,21)
   // Coiled hair over the knot and a clasp that holds the tail.
   loop(57,(a,j)=>{
      const r=.08+.004*sin(7*a)+.003*rand()
      const lock=list(11,t=>{
         const f=a+.922*t,arc=mix(-1.295,1.63,t)
         return [r*cos(arc)*sin(f),.238+.081*sin(arc),-.061+r*.93*cos(arc)*cos(f)]
      })
      cord(cranium,j%6?k.hair:k.black,lock,.0032,4,11)
   })
   for(let i=0;i<3;i++)trim(cranium,i%2?k.pale:k.trim,.192+i*.012,.076,.065,.006,-.048)
   const tail=group(cranium,-.008,.176,-.126)
   tail.rotation.x=.471
   loft(tail,k.enamel,[[-.019,.079,.063],[-.01,.081,.067],[.012,.081,.066],[.02,.079,.064]],24)
   for(let s of sides)trim(tail,k.ridge,s*.017,.081,.067,.0042)
   fret(tail,k.pale,k.enamel,0,.001,-.067,.021).rotation.y=PI
   for(let s of sides){
     rod(cranium,k.pale,[s*.04,.225,-.067],[s*.171,.311,-.077],.004,.003)
     orb(cranium,k.enamel,s*.169,.311,-.076,.012,.012,.014,8)
     ring(cranium,k.trim,s*.171,.31,-.078,.017,.0024,14,4)
     rod(cranium,k.gold,[s*.17,.298,-.078],[s*.179,.234,-.074],.002,.0018,6)
     orb(cranium,k.enamel,s*.178,.228,-.074,.007,.012,.008,8)
     orb(cranium,k.pale,s*.177,.241,-.073,.005,.006,.006,7)
     for(let i=0;i<13;i++){
       let a=s*(.096+rand()*.02)
       cord(cranium,i%7?k.hair:k.hide,[[a*.4,.195,.034],[a,.091,rand()*.054],[a+rand()*.012,.003,-.017],[a*1.27,-.11-rand()*.08,.027]],.0043,5,10)
     }
     for(let i=0;i<3;i++){
       const x=s*(.082+.014*i)
       rod(cranium,k.ridge,[x,.122,.067],[x,-.014-.028*i,.069],.003,.002,5)
       orb(cranium,i%2?k.enamel:k.pale,x,-.021-.028*i,.069,.009,.019,.01,8)
     }
   }
   loft(cranium,k.trim,[[.084,.119,.125],[.111,.118,.126],[.134,.109,.115]],32)
   for(let i=-5;i<=5;i++){
     const a=i*.267
     const jewel=group(cranium,sin(a)*.118,.111,cos(a)*.131)
     jewel.rotation.y=a
     const y=.07+.039*cos(a*4)
     panel(jewel,k.gold,[[-.018,.001],[0,-.028],[.018,.001],[.009,.045],[0,y],[-.01,.048]],.008,.002)
     orb(jewel,k.enamel,0,.018,.009,.009,.021,.005,8)
   }
   fret(cranium,k.pale,k.enamel,0,.11,.14,.032)
 }
 return flush(p,6)
}


// Split cloth strips follow the character's gait and the same gusts as the banners.
export function mantle(parent,id,uniforms,skirt=false){
 const short=!id,mage=id===2,light=id===1
 const main=group(parent)
 const panels=skirt?6:1
 const coat=surf('silk',skirt?[0x493436,0x231e28,0x513039][id]:[0x332c31,0x1e1b21,0x28353b][id],{tile:skirt?1.09:2.1,side:T.DoubleSide,bump:.964,fiber:.083,rough:.76,wear:2})
 const material=coat.clone()
 material.onBeforeCompile=coat.onBeforeCompile
 material.customProgramCacheKey=coat.customProgramCacheKey
 shaderPatch(material,'windCloak'+id+Number(skirt),s=>{
   Object.assign(s.uniforms,shared,uniforms)
   s.vertexShader='uniform float clock,gust,speed,stride,roll,turning,pressure; varying vec2 sewing;\n'+s.vertexShader
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    sewing=uv;
    float f=1.-uv.y;
    float wave=sin(clock*3.1+f*6.2+uv.x*4.3);
    float chop=sin(clock*5.7+f*8.46+uv.x*13.9);
    float wind=(wave*.045+chop*.019)*(1.+speed*.47+gust*.61);
    ${skirt?`
      float side=sign(position.x);
      float sway=sin(stride)*side*speed;
      transformed.z+=f*f*(wind*.61+.286*sway-.124*speed-.071*roll);
      transformed.x+=f*f*side*(.071*speed+.09*roll+.086*pressure);
      transformed.z-=f*f*pressure*.183;
      transformed.y+=f*f*(.142*speed*abs(sway)+.3*roll+pressure*(.4+wind+.13*side*side));
    `:`
      transformed.x+=f*f*(wind*1.35+.061+.128*turning+.154*roll);
      transformed.z+=f*f*(wind*.78-.32*speed-.278*roll);
      transformed.y+=f*f*(.105*speed+.29*roll+.049*wave);
      float snap=sin(clock*12.+f*7.+uv.x*3.23);
      // Pressure bends the train from the shoulders, with the loose
      // lower half lifting clear of the legs before it flutters back down.
      float bend=f*(.39+.61*f)*pressure;
      transformed.y+=bend*(${short?'.49':mage?'.953':'.827'}+.109*wave+.067*snap);
      transformed.x+=f*f*pressure*(.059+wind*1.72+.065*snap);
      transformed.z-=f*f*pressure*(.58+.093*chop);
    `}
    // Floor contact for dragging cloth, including the rotated mantle in a roll.
    vec3 floorY=vec3(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y);
    float below=max(0.,.025-dot(transformed,floorY)-modelMatrix[3].y);
    transformed+=floorY*(below/max(.0001,dot(floorY,floorY)));
   `)
   s.fragmentShader='varying vec2 sewing;\n'+s.fragmentShader
   s.vertexShader=s.vertexShader.replace('vMapUv*=samplesPerUV;',`
      vMapUv*=samplesPerUV;
      vMapUv+=vec2(${(.46+id*.414).toFixed(3)},${(.086+id*.42).toFixed(3)})+position.xz*.617;
   `)
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float x=abs(sewing.x-.5),y=sewing.y;
     float border=min(.5-x,y);
     float sel=1.-smoothstep(.007,.012,abs(border-.044));
     float seam=1.-smoothstep(.003,.005,abs(border-.082));
     float braid=1.-smoothstep(.005,.009,abs(border-.121-.014*cos((x+y)*116.)));
     float thread=(sel+.65*seam+braid*.48)*(.44+.42*gr);
     vec2 qr=vec2(x,(y-.623)*1.44);
     float rr=length(qr);
     float a=atan(qr.y,qr.x);
     float stamp=smoothstep(.017,.0+ .018,.018-abs(rr-.206));
     stamp+=1.-smoothstep(.002,.006,abs(rr-.193));
     stamp+=1.-smoothstep(.004,.008,abs(rr-.137-.019*cos(a*8.)));
     stamp+=1.-smoothstep(.003,.008,abs(max(abs(qr.x),abs(qr.y))-.062));
     ${light?`
       float channel=abs(x-.143-.062*floor(y*4.)+.037*sin(y*6.2));
       float route=1.-smoothstep(.002,.006,channel);
       route+=1.-smoothstep(.001,.004,abs(x-.06-.05*sewing.y-.039*sin(y*9.)));
       diffuseColor.rgb+=vec3(.39,.012,.007)*route*gr;
       totalEmissiveRadiance+=vec3(.106,.002,.001)*route;
     `:''}
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.157,.092,.047)*gr,clamp(thread+stamp*${skirt?'.19':'.73'},0.,1.));
     float stitched=sin((sewing.x-.27*y)*1270.)*sin(y*875.);
     float weaveF=1.-smoothstep(.0008,.0032,fwidth(sewing.y));
     diffuseColor.rgb*=(.766+noise(sewing*vec2(33.,8.))*.44)*(1.+stitched*weaveF*.19);
     float unravel=1.-smoothstep(.001,.006,abs(border-.04));
     float fringe=1.-smoothstep(0.,.062,border);
     float wornEdge=smoothstep(.21,.76,fbm(sewing*vec2(86.,41.))+.07*unravel);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.144,.085),fringe*wornEdge*.597);
     float rimBreak=texture2D(iceGrain,sewing*vec2(.36,.547)).b;
     if(border<.032&&border<.035*smoothstep(.284,.755,rimBreak))discard;
   `)
 })
 for(let j=0;j<panels;j++){
   const rand=random(300+j*775+id)
   const nx=skirt?12:46
   const gap=list(nx,()=>rand()**3)
   const g=patch(nx,20,(u,v,i)=>{
     const f=1-v,t=u*2-1,wave=sin(u*TAU*(skirt?2:6)+.61*v)+.45*sin(u*TAU*(skirt?4:11)-v)
     const fray=(gap[i]*.091+.014*sin(u*41))*f*f*f
     if(skirt){
       const a=(j+.06+u*.88)*TAU/panels
       const radius=(.179+.13*f+.043*f*f)+.015*f*wave
       const l=short?.455:light?.512:.79
       const y=.051-l*f+Math.abs(sin(a))*.055*f+fray
       return [sin(a)*radius,y,cos(a)*(radius*.817+.045*f*Math.abs(cos(a)))-.047*f,u,v]
     }
     const w=short?.163:light?.186:.242
     const l=short?.863:light?1.281:1.231
     const y=.521-f*l-.056*Math.abs(t)+fray*(light?2.16:1)+f*.092*sin(u*PI*1.5)
     const x=t*(w+f*.076+f*f*.077)-(short?.134:.042)*f+.019*sin(u*21+v)*f
     const z=-.171-.064*f-.216*f*f+.019*t*t*(1-f)+wave*(.012+.023*f)
     return [x,y,z,u,v]
   })
   const model=mesh(main,g,material)
   model.castShadow=false
 }
 return main
}

