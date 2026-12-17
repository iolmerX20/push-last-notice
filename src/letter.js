import * as T from 'three'
import {V,group,mesh,cord,cyl,ring,patch,box,bake,orb,rod,tint} from './mesh.js'
import {surf,std} from './surface.js'
import {PI,TAU,sin,cos,ease,mix,random} from './math.js'

// The seal is on the outside of an actual folded sheet. The flap and seams
// follow the same shallow arc as the letter, including the corners.
export function letter(parent){
 const p=group(parent),gold=surf('iron',0xbc8b48,{metal:.75,bump:.28,rough:.36})
 const paper=c=>surf('silk',c,{side:T.DoubleSide,rough:.844,bump:.21,tile:.724})
 const m=paper(0xefdbaf),line=std(0x75391d,.762),border=paper(0xb77b4c)
 const wax=std(0x9a160c,.307,.077),sun=std(0xd33619,.36,.15)
 const height=(x,y)=>.066*(1.-x*x)+.021*sin(4*x-1.42*y)
 const pt=(x,y,z=0)=>[x,y,height(x,y)+z]
 const sheet=(mat,fn)=>mesh(p,patch(34,12,(u,v)=>[...fn(2*u-1,v),u,v]),mat)
 sheet(m,(x,v)=>pt(1.115*x,(2*v-1)*.674))
 sheet(paper(0xd9b47e),(x,v)=>pt(1.115*x,mix(-.674,.179-.842*Math.abs(x),v),.017))
 sheet(paper(0xffe6bc),(x,v)=>pt(1.115*x,mix(-.164+.757*Math.abs(x),.672,v),.032))
 const path=(mat,fn,w=.008)=>cord(p,mat,Array.from({length:35},(_,i)=>fn(i/34)),w,5,40)
 for(let s of [-1,1]){
    path(line,t=>pt(s*t*1.115,mix(-.164,.591,t),.039),.012)
    path(border,t=>pt(s*t*1.115,mix(-.079,.637,t),.039))
    path(border,t=>pt(s*t*1.115,mix(.179,-.663,t),.022))
    for(let i=0;i<2;i++){
      const d=.058+.026*i
      path(gold,t=>pt((t*2-1)*(1.115-d),s*(.674-d),.063),.008)
      path(gold,t=>pt(s*(1.115-d),(t*2-1)*(.675-d),.063),.008)
    }
 }
 const pos=group(p,0,-.076,.134)
 const rand=random(489)
 for(let i=0;i<23;i++){
   let a=i/23*TAU,r=.18+rand()*.046
   orb(pos,wax,sin(a)*r,cos(a)*r,.01,.067,.067,.034,8)
 }
 cyl(pos,wax,0,0,.043,.206,.211,.09,32).rotation.x=PI/2
 ring(pos,sun,0,0,.072,.202,.03,34,6)
 ring(pos,gold,0,0,.086,.164,.009,30,4)
 for(let j=0;j<4;j++){
   let q=group(pos,0,0,.096);q.rotation.z=j*PI*.5
   box(q,gold,.021,.094,0,.146,.018,.019,.005)
   box(q,gold,.093,.041,0,.018,.12,.019,.005)
   box(q,gold,.05,.043,0,.017,.065,.019,.005)
 }
 box(pos,gold,0,0,.104,.049,.049,.021,.004).rotation.z=PI*.25
 bake(p)
 p.visible=false
 return p
}

