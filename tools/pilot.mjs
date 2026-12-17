import {angle,plus,point,unit,dir,rotate,along,len,dot,dist,diff,nearest,clamp,scale,random,delta,PI,TAU} from '../src/math.js'

// Test controller. It only supplies the same eight directions and named actions
// the keyboard provides. No access to the random seed, no state writes.
const recoveries=['flat','bind','brake','recover','flip','dazed']
const towards=(a,b)=>unit(diff(b,a))
function best(v,w){
 const dot1=dot(v,w)
 return dot1<0?scale(v,-1):v
}
const travel=(t,heading)=>{
 const a=Math.round(delta(heading,angle(point(),t))/(PI/4))
 return {x:-Math.round(Math.sin(a*PI/4)),y:Math.round(Math.cos(a*PI/4))}
}
export class Pilot{
 constructor({trap=false,error=0,style=0}={}){
    this.trap=trap;this.style=style;this.error=error;this.rng=random(871261)
    this.name='';this.lock=null;this.delay=0;this.jitter=0;this.last=null
 }
 read(f,heading){
    const {b,h,echo:e}=f,cd=h.cd,d=dist(b,h),s=b.state,t=b.t,sp=h.sp
    const vera=h.id===0,yan=h.id===1,maya=h.id===2,parry=vera&&h.sp>16
    let move=null,key='',guard=false,reason=s
    let forward=towards(h,b),center=towards(h,point()),side=best(point(-forward.z,forward.x),center)
    if(this.last!==s){
       this.jitter=this.error*(this.rng()-.5)
       this.delay=0;this.lock=null
       this.last=s
    }
    const cut=(v=forward)=>{move=v;if(sp>=25)key='roll'}
    const dodge=(v=side)=>{this.lock||=v;move=this.lock}
    const seal=()=>{if(maya&&h.seals===3&&h.state==='idle')key='skill'}
    const strike=(canHeavy=true)=>{
      if(h.state!=='idle')return
      if(h.charge&&sp>=35&&d<4.8){key='heavy';return}
      if(maya&&h.seals===3){key='skill';return}
      if(h.coffee>0&&h.hp<h.c.hp*.542&&b.duration-b.t>=.854){key='drink';return}
      const r=h.c.light[3]
      if(d>r-.24){move=forward;return}
      if(yan&&sp<28&&f.phase===1&&b.t>.49)return
      const allow=canHeavy&&sp>=(yan&&f.phase===1?52:39)&&(vera||yan||this.style===1)
      if(allow)key='heavy'
      else if(sp>=15)key='light'
    }
    const safeSide=(n,here=point())=>{
      const a=point(-n.z,n.x)
      const xr=dot(a,diff(h,here))
      let sign=Math.abs(xr)>.38?Math.sign(xr):(dot(a,center)>0?1:-1)
      if(len(plus(h,a,3.575*sign))>13.45&&Math.abs(xr)<1.17)sign=-sign
      return scale(a,sign)
    }
    if(f.end)return {x:0,y:0,guard:false}
    if(h.state==='idle'){
      if(s==='idle'){
        if(!b.count){
          if(maya||yan)move=d>(maya?6.7:5.88)?forward:null
          if(maya&&d<7.9&&h.sp>=58)key='light'
        }else if(d>(maya?6.8:3.26))move=forward
        else if((sp>39||h.charge)&&b.t<.214){
          if(h.charge)key='heavy'
          else if(maya&&h.seals===3)seal()
          else if(!vera||sp>52)key='light'
        }
      }else if(s==='bell'){
        if(h.hp<h.c.hp*.703&&h.coffee&&t<1.6)key='drink'
        else if(t<1.6&&len(h)>5.5)move=center
      }else if(s==='aim'){
        if(yan&&cd<=0&&t>.151&&d>3.44){
           move=side;key='skill'
        }else if(maya&&h.seals===3&&t<.597)key='skill'
        else if(d>6.15&&t<.57)move=forward
      }else if(s==='wind'||s==='dash'){
        const avoid=safeSide(b.line,b.origin),cross=dist(h,nearest(b.origin,b.to,h))
        const lead=dot(diff(h,b),b.line)
        const prepared=!!f.decoy&&dot(b.line,towards(b,f.decoy))>.94
        if(maya&&h.seals===3&&s==='wind'&&t<.08)seal()
        if(prepared||cross>2.65){
          if(s==='dash'&&lead<1&&d>4.5)move=forward
        }else if(vera&&sp>17&&(f.phase===1||!this.trap)){
          const speed=dist(b.origin,b.to)/b.travel
          const time=(s==='wind'?.7-t:0)+Math.max(0,(lead-2.73)/Math.max(1,speed))
          guard=time<.207+this.jitter
        }else if(f.phase===2&&this.trap&&f.echoCount>0&&sp>=25){
          const speed=dist(b.origin,b.to)/b.travel
          const time=(s==='wind'?.7-t:0)+Math.max(0,(lead-1.9)/Math.max(1,speed))
          if(time<.109+this.jitter)cut(scale(b.line,-1))
        }else if(lead>0&&!b.didHit){
          if(s==='wind'&&t>.091+this.jitter||s==='dash'){
             dodge(avoid)
             if(s==='dash'&&cross<=2.05&&lead<4.28&&sp>=25)cut(avoid)
          }
        }
      }else if(s==='pair'){
         let next=b.swipe===0?.72:b.swipe===1?1.52:9
         if(maya&&h.seals===3&&next-t>.638)key='skill'
         else if(vera&&sp>=13){
            guard=next-t<.176+this.jitter
            if(d>3.53&&next-t>.29)move=forward
         }else if(yan&&!cd&&t<.43&&sp<33){
           move=side;key='skill'
         }else if(d<5.604&&next-t<.167+this.jitter&&sp>=25){
           const back=scale(forward,-1)
           if(len(plus(h,back,h.c.roll))<13.64)cut(back)
           else cut(side)
         }else if(d<6.16){
           const back=scale(forward,-1)
           move=len(plus(h,back,1.426))<12.93?back:side
         }
      }else if(s==='fan'){
        if(maya&&h.seals===3&&t<.461)key='skill'
        else if(vera&&sp>13)guard=t>1.104+this.jitter
        else if(t>.595){
          if(t>1.014+Math.max(0,(d-2)/14)+this.jitter&&t<1.357&&sp>=25)cut(forward)
          else dodge(side)
        }
      }else if(s==='jump'||s==='pounce'){
        if(s==='jump'&&maya&&h.seals===3&&t<.66){key='skill'}
        else if(!b.locked){
           if(s==='pounce'&&e){
             const offset=dist(h,nearest(e.from,e.to,h))
             if(this.trap){
               if(offset>.68)move=towards(h,nearest(e.from,e.to,h))
             }else if(offset<3.167)dodge(safeSide(e.line,e.from))
           }else if(d>5.33&&t<.76)move=forward
        }else{
           if(!this.lock||t<b.duration-.523){
             this.lock=s==='pounce'&&e?safeSide(e.line,e.from):center
             if(len(plus(h,this.lock,3.9))>=13.254)this.lock=center
           }
           move=this.lock
           if(t>b.duration-.551+this.jitter&&dist(b.target,h)<2.78&&sp>=25)key='roll'
        }
      }else if(s==='wait'&&e){
         const q=nearest(e.from,e.to,h)
         if(dist(q,h)<2.463)dodge(safeSide(e.line,e.from))
         else if(d<3.973&&t<1.218)strike()
         else if(h.hp<h.c.hp*.62&&h.coffee&&t<1.21)key='drink'
      }else if(recoveries.includes(s)){
         if(e&&!e.crashed&&e.t<2.6&&dist(nearest(e.from,e.to,h),h)<=2.23)dodge(safeSide(e.line,e.from))
         else strike(b.duration-t>.365)
      }
    }
    const buttons=move?travel(move,heading):{x:0,y:0}
    return {...buttons,guard,key,reason}
 }
}

