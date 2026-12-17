import {CAST,OPENING,R,BR,STEP,MAX_HP,COST} from './cast.js'
import {PI,clamp,sin,cos,ease,rollArc,range,mix,decay,rotate,angle,dir,pos,point,unit,dot,dist,len,along,diff,plus,scale,move,moveBy,limit,segmentDist,rayToRim,random} from './math.js'

// The combat clock is fixed. The renderer and sound system consume events independently.
const due=(t,end)=>t+1e-7>=end
const staggered=s=>s==='down'||s==='hurt'||s==='break'
const charging=s=>s==='aim'||s==='wind'||s==='pair'||s==='jump'||s==='fan'
const guardable={dash:28,echo:30,swipe:20,needle:13}
const start=(o,state,duration=0)=>{o.state=state;o.t=0;o.duration=duration}
const identity=()=>({x:0,z:0})
const zero=point()
export class Fight{
  constructor(id=0,seed=28){
    this.rng=random(seed)
    this.time=0
    this.end='';this.endT=0
    this.events=[]
    this.phase=1
    this.echoCount=0
    this.echo=null
    this.decoy=null
    this.shots=[]
    this.queue=[]
    this.score={dmg:0,taken:0,parries:0,flips:0,binds:0,returns:0,dodges:0}
    const c=CAST[id]
    this.h={...point(0,7.55),yaw:PI,id,c,hp:c.hp,sp:100,coffee:2,cd:0,guard:false,guardTime:-100,charge:false,seals:0,
      costTime:-10,v:point(),vel:point(),inv:0,hitAge:50,step:0,stride:0,combo:0,attackTime:-10,shieldLock:0,moveDir:dir(PI),knock:zero}
    this.b={...point(-.85,-5.35),yaw:.06,hp:MAX_HP,y:0,phase:1,hitAge:50,attack:'',last:'',count:0,target:null,
      stride:0,locked:false,stun:0,skid:0,vel:point(),combo:false,shock:0}
    // The opening axis puts the bell on the far shoulder of the charging boss.
    for(const o of [this.h,this.b]){
       const {x,z}=o
       o.x=cos(OPENING)*x+sin(OPENING)*z
       o.z=-sin(OPENING)*x+cos(OPENING)*z
       o.yaw+=OPENING
    }
    this.h.moveDir=dir(this.h.yaw)
    start(this.h,'idle')
    start(this.b,'idle',1.45)
    this.input={x:0,y:0,heading:this.h.yaw,guard:false}
  }
  emit(type,at=this.h,data={}){
    this.events.push({type,x:at.x,z:at.z,time:this.time,...data})
  }
  consume(){const e=this.events;this.events=[];return e}
  press(action){
    if(this.end)return
    if(action==='roll')this.queue.length=0
    if(!this.queue.some(q=>q.action===action))this.queue.push({action,expiry:this.time+.21})
  }
  tick(dt=STEP){
    if(this.end){this.endT+=dt;return}
    const h=this.h,b=this.b,old=pos(h),last=pos(b)
    this.time+=dt
    h.t+=dt;b.t+=dt;b.hitAge+=dt;h.hitAge+=dt;b.shock=Math.max(0,b.shock-dt)
    if(this.decoy&&(this.decoy.t+=dt)>this.decoy.duration)this.removeDecoy(false)
    this.player(dt)
    if(!this.end)this.boss(dt)
    if(!this.end)this.projectiles(dt)
    if(!this.end)this.repeat(dt)
    if(this.end)return
    this.separate()
    h.vel=scale(diff(h,old),1/dt)
    b.vel=scale(diff(b,last),1/dt)
    let step=dist(old,h)
    if(h.state==='idle'&&step>0){
      h.stride+=step*(h.guard?5.4:3.88)
      if(h.stride>(h.step+1)*PI){h.step++;this.emit('step',h,{yaw:h.yaw,side:h.step%2===0?1:-1})}
    }
    b.stride+=dist(b,last)*1.48
  }
  separate(){
    const b=this.b,h=this.h
    const returning=b.state==='bell'
    if(h.state==='blink'||(returning?b.t<2.334:b.y>1.3||['dash','jump','pounce'].includes(b.state)))return
    // Restore collision progressively as Push lands. A player at the foot
    // of the stairs should be nudged away, not teleported when control returns.
    const radius=returning?2.55*ease(b.t,2.334,2.957):b.state==='flat'||b.state==='flip'?2.78:2.55
    const d=dist(h,b)
    if(d>=radius)return
    let n=unit(diff(h,b),dir(b.yaw))
    move(h,limit(plus(b,n,radius),R))
    // At the rim the only escape can be tangent to the boss.
    if(dist(h,b)<radius-.03){
      const theta=Math.acos(clamp((len(b)**2+R**2-radius**2)/(2*R*len(b)),-1,1))
      const sign=h.x*b.z-b.x*h.z<0?-1:1
      move(h,scale(dir(angle(zero,b)+sign*theta),R))
    }
  }
  pay(amount){
    this.h.sp=clamp(this.h.sp-amount,0,100);this.h.costTime=this.time
  }
  player(dt){
    const h=this.h,b=this.b,i=this.input
    for(const k of ['inv','cd','shieldLock'])h[k]=Math.max(0,h[k]-dt)
    const forward=dir(i.heading),right=point(-forward.z,forward.x)
    const wish=unit(plus(scale(forward,i.y),right,i.x),zero)
    const facing=angle(h,b)
    const target=h.state==='roll'||h.state==='blink'?h.yaw:facing
    h.yaw=rotate(h.yaw,target,decay(staggered(h.state)?4:16,dt))
    if(this.time-h.costTime>.6&&!staggered(h.state))h.sp=Math.min(100,h.sp+dt*(h.guard?11:27))
    const a=h.state
    if(a==='light'||a==='heavy'){
      const [duration,hit]=h.c[a]
      const lunge=h.id===2?.2:(a==='light'?.74:1.04)
      if(!h.didHit){
        const d=(ease(h.t,.045,hit+.015)-ease(h.t-dt,.045,hit+.015))*lunge
        if(dist(b,h)>2.65)moveBy(h,dir(h.yaw),d,R)
      }
      if(!h.sounded&&due(h.t,hit-.115)){h.sounded=true;this.emit('swing',h,{yaw:h.yaw,heavy:a==='heavy',combo:h.combo,id:h.id})}
      if(!h.didHit&&due(h.t,hit)){h.didHit=true;this.strike(a)}
      if(due(h.t,duration))start(h,'idle')
    }else if(a==='roll'||a==='blink'){
      const u=ease(h.t,0,h.duration),v=ease(h.t-dt,0,h.duration)
      const stride=a==='roll'?h.c.roll*(rollArc(u)-rollArc(v)):4.7*(u-v)
      let travel=h.moveDir
      if(a==='roll'&&b.y<1.17&&dist(h,b)<3.15&&!['dash','jump','pounce','bell'].includes(b.state)){
        // A roll glances off a grounded body instead of tunnelling under it.
        const axis=unit(diff(b,h)),perp=point(-axis.z,axis.x)
        const inside=dot(axis,travel)
        if(inside>.036){
          const sign=dot(perp,travel)<0?-1:1
          travel=unit(plus(travel,perp,sign*inside*.86))
        }
      }
      moveBy(h,travel,stride,R)
      if(due(h.t,h.duration))start(h,'idle')
    }else if(a==='drink'){
      if(due(h.t,h.duration)){
        h.hp=Math.min(h.c.hp,h.hp+.4*h.c.hp)
        this.emit('heal')
        start(h,'idle')
      }
    }else if(a==='recall'){
      if(due(h.t,h.duration)){
        const n=h.seals
        this.score.returns+=n
        h.seals=0
        this.bossHit(13*n+3*n*n,{magic:true,interrupt:n===3})
        this.emit('collected',h,{count:n})
        start(h,'idle')
      }
    }else if(staggered(a)){
      moveBy(h,h.knock,dt*4.85*Math.exp(-h.t*6.6),R)
      if(due(h.t,h.duration))start(h,'idle')
    }
    if(this.end)return
    this.queue=this.queue.filter(q=>q.expiry>=this.time)
    const canCancel=(h.state==='heavy'||h.state==='light')&&h.didHit&&h.t>=h.duration*.73
    if(this.queue.length&&(h.state==='idle'||(canCancel&&this.queue[0].action==='roll'))){
      const q=this.queue.shift().action
      this.action(q,wish)
    }
    const guard=h.id===0&&i.guard&&h.state==='idle'&&!h.shieldLock&&h.sp>.01
    if(guard&&!h.guard){h.guardTime=this.time;this.emit('guard')}
    h.guard=guard
    const speed=h.state==='idle'?h.c.speed*(h.guard?.49:1):0
    h.v=along(h.v,scale(wish,speed),decay(speed?16:36,dt))
    if(speed)moveBy(h,h.v,dt,R)
  }
  action(q,wish){
    const h=this.h
    if(COST[q]&&h.sp<COST[q]){this.emit('tired');return}
    if(q==='light'||q==='heavy'){
      this.pay(COST[q])
      h.combo=this.time-h.attackTime<1.38?(h.combo+1)%3:0;h.attackTime=this.time
      h.didHit=false;h.sounded=false;h.charged=q==='heavy'&&h.charge
      if(h.charged)h.charge=false
      start(h,q,h.c[q][0])
    }else if(q==='roll'){
      this.pay(COST[q])
      h.moveDir=unit(wish,dir(h.yaw+PI))
      h.inv=.35;h.v=zero
      start(h,'roll',.56)
      this.emit('roll',h,{d:h.moveDir})
    }else if(q==='skill'){
      if(h.id===1&&!h.cd){
        this.decoy={...pos(h),yaw:h.yaw,t:0,duration:3.8}
        h.moveDir=unit(wish,dir(h.yaw-PI/2))
        h.cd=10;h.inv=.34
        start(h,'blink',.41)
        this.emit('paper',h,{d:h.moveDir})
      }else if(h.id===2&&h.seals&&this.b.state!=='bell'){
        start(h,'recall',.6);h.v=zero
        this.emit('recall',this.b,{count:h.seals})
      }
    }else if(q==='drink'&&h.coffee>0&&h.hp<h.c.hp-.01){
      h.coffee--;start(h,'drink',1.2);this.emit('drink')
    }
  }
  strike(q){
    const h=this.h,b=this.b
    const [, ,base,reach]=h.c[q],heavy=q==='heavy'
    const d=dist(b,h),n=unit(diff(h,b))
    const behind=dot(n,dir(b.yaw))<-.42
    const spot=plus(b,n,Math.min(2.15,d))
    if(h.id===2)this.emit('bolt',h,{tx:spot.x,tz:spot.z,hit:d<=reach,heavy})
    if(d>reach||b.y>2.65||b.state==='bell'||dot(dir(h.yaw),n)>-.08)return
    const power=(behind&&h.id===1?1.35:1)*(h.charged?1.65:1)
    if(h.id===2&&h.seals<3){h.seals++;this.emit('seal',spot,{count:h.seals})}
    this.bossHit(base*power,{at:spot,heavy,charged:h.charged,magic:h.id===2})
  }
  bossHit(damage,opts={}){
    const b=this.b
    if(this.end||b.state==='bell')return
    const crit=b.state==='flip'
    const dmg=Math.min(b.hp,Math.round(damage*(crit?1.62:1)))
    b.hp-=dmg;this.score.dmg+=dmg;b.hitAge=0
    this.emit('hit',opts.at||b,{dmg,crit,...opts})
    if(b.hp<=0){this.finish('won');return}
    if(b.hp<=MAX_HP*.5&&this.phase===1){
      this.toBell()
      return
    }
    if(b.state==='flip'||b.state==='bind'||b.combo)return
    if((opts.charged||opts.interrupt&&charging(b.state))&&b.state!=='dash'){
      b.locked=false;b.y=0;b.target=null
      start(b,'dazed',opts.charged?1.9:1.22)
      this.emit('dazed',b)
    }
  }
  hurt(amount,kind,from=this.b,direction){
    const h=this.h,b=this.b
    if(this.end||h.inv>1e-5||h.state==='down'){
      if(h.state==='roll'||h.state==='blink')this.score.dodges++
      return false
    }
    const n=direction||unit(diff(h,from),dir(b.yaw))
    if(h.guard&&guardable[kind]){
      const perfect=this.time-h.guardTime<=.25+1e-6
      const cost=guardable[kind]*(perfect?.48:1)
      this.pay(cost)
      if(h.sp>0){
        if(perfect){this.score.parries++;h.charge=true}
        this.emit(perfect?'parry':'block',h,{n,kind})
        moveBy(h,n,perfect?.12:.42,R)
        h.inv=.16
        return true
      }
      h.shieldLock=1.1;h.guard=false;this.emit('shatter')
    }
    const down=kind==='slam'
    const broken=h.shieldLock>1
    h.hp=Math.max(0,h.hp-amount);this.score.taken+=amount
    h.hitAge=0;h.seals=Math.max(0,h.seals-1)
    h.knock=scale(n,h.id===0?.8:1.25)
    this.emit('hurt',h,{n,kind,amount})
    if(h.hp<=0){this.finish('lost');return true}
    h.inv=down?1.14:broken?.58:.45
    start(h,down?'down':broken?'break':'hurt',down?1.1:broken?.86:.33)
    h.guard=false
    return true
  }
  finish(end){
    this.end=end;this.endT=0
    this.h.guard=false
    this.echo=null;this.decoy=null;this.shots=[]
    this.b.endOrigin=pos(this.b)
    this.b.endHeight=this.b.y
    this.emit(end,end==='lost'?this.h:this.b)
  }

  removeDecoy(bind){
    const d=this.decoy
    if(!d)return
    this.decoy=null
    if(bind){
      this.score.binds++
      this.emit('bind',d)
      this.b.y=0;this.b.locked=false;this.b.target=null
      start(this.b,'bind',1.5)
    }else this.emit('scatter',d)
  }
  aimAt(){
    return this.decoy||this.h
  }
  toBell(){
    const b=this.b
    this.phase=2;b.phase=2;b.origin=pos(b);b.fromY=b.y;b.locked=false;b.target=null
    b.rung=false;b.combo=false;b.last='';this.shots=[];this.echo=null
    start(b,'bell',3.3)
    this.emit('transition',b)
  }
  choose(){
    const b=this.b,d=dist(this.h,b)
    if(!b.last||this.phase===2&&b.last!=='rush')return 'rush'
    const options=d<4.6?['pair','pair','pair','jump','rush','fan']:d<8.5?['rush','jump','jump','fan','pair']:['rush','rush','fan','jump']
    const valid=options.filter(a=>a!==b.last)
    return valid[Math.floor(this.rng()*valid.length)]
  }
  attack(a){
    const b=this.b
    b.count++;b.last=a;b.attack=a;b.locked=false;b.combo=false;b.target=null
    b.blockedY=0;b.swipe=0;b.fired=false;b.didHit=false;b.slammed=false
    if(a==='rush'){
      b.retreat=clamp(7.46-dist(b,this.aimAt()),0,5.04)
      b.back=dir(angle(b,this.aimAt())+PI)
      start(b,'aim',.77)
    }
    else if(a==='jump')this.jump(false)
    else if(a==='pair')start(b,'pair',1.63)
    else if(a==='fan')start(b,'fan',1.43)
    this.emit('prepare',b,{attack:a})
  }
  lockDash(){
    const b=this.b,h=this.aimAt()
    b.yaw=angle(b,h);b.locked=true;b.line=dir(b.yaw)
    b.origin=pos(b)
    // Keep an exact pair of endpoints, including for short dashes along a wall.
    const d=Math.min(rayToRim(b,b.line,BR),Math.max(7,dist(b,h)+3.6))
    b.to=plus(b,b.line,d);b.travel=clamp(d/24,.33,.79)
    start(b,'wind',.7)
    this.emit('chime',b)
  }
  jump(combo){
    const b=this.b
    b.combo=combo;b.origin=pos(b);b.locked=false;b.target=pos(this.aimAt());b.slammed=false
    start(b,combo?'pounce':'jump',combo?1.65:1.93)
    this.emit('leap',b,{combo})
  }
  land(){
    const b=this.b,h=this.h,d=this.decoy
    b.y=0;b.slammed=true;b.locked=false
    const here=b.target
    move(b,limit(here,BR))
    b.target=null
    this.emit('slam',here)
    if(d&&dist(d,here)<=3){this.removeDecoy(true);return}
    if(dist(h,here)<=3)this.hurt(38,'slam',here)
    start(b,'flat',2)
  }
  dashDone(bound){
    const b=this.b
    b.locked=false;b.skid=this.time
    this.emit('brake',b,{d:b.line})
    if(this.phase===2){
      const teach=this.echoCount===0
      this.echoCount++
      this.echo={from:pos(b.origin),to:pos(b),line:pos(b.line),yaw:b.yaw,start:this.time,teach,t:0,active:false,didHit:false,crashed:false,...pos(b.origin)}
      this.emit('scar',b,{teach})
      if(!bound){
        if(teach)start(b,'wait',2.68)
        else this.jump(true)
      }
    }else if(!bound)start(b,'brake',1.6)
  }
  repeat(){
    const e=this.echo,b=this.b,h=this.h
    if(!e)return
    e.t=this.time-e.start
    if(e.crashed){if(due(e.t,2.6))this.echo=null;return}
    if(!due(e.t,2))return
    if(!e.active){e.active=true;this.emit('echo',e.from,{d:e.line})}
    const old=pos(e)
    move(e,along(e.from,e.to,range(e.t,2,2.6)))
    if(!e.didHit&&segmentDist(old,e,h)<1.76){
      e.didHit=true;this.hurt(26,'echo',e,e.line)
    }
    if(!e.teach&&!e.crashed&&b.slammed&&(b.state==='flat'||b.state==='bind')&&segmentDist(old,e,b)<2.16){
      e.crashed=true;e.crashAt=e.t
      b.combo=false
      this.score.flips++
      start(b,'flip',3)
      this.emit('flip',b)
    }
    if(due(e.t,2.6))this.echo=null
  }
  boss(dt){
    const b=this.b,h=this.h,t=b.t,state=b.state,f=t/b.duration,target=this.aimAt()
    const face=k=>{b.yaw=rotate(b.yaw,angle(b,target),decay(k,dt))}
    const walk=(speed,until)=>moveBy(b,dir(b.yaw),clamp(dist(b,target)-until,0,speed*dt),BR)
    const rest=(duration=.44)=>{b.attack='';b.locked=false;b.combo=false;b.target=null;start(b,'idle',duration)}
    switch(state){
      case 'idle':
        face(4.85)
        if(b.count&&dist(b,target)>5)walk(2.23,4.4)
        if(due(t,b.duration)&&!this.echo)this.attack(this.choose())
        break
      case 'bell': {
        const u=ease(t,.08,1.35)
        move(b,along(b.origin,point(0,-16.08),u))
        b.y=mix(b.fromY,2.3,u)+sin(PI*u)*3.65
        b.yaw=rotate(b.yaw,t<1.85?PI:angle(b,h),decay(5,dt))
        if(!b.rung&&due(t,1.55)){b.rung=true;this.emit('bell',point(.586,-19.406))}
        if(t>2.12){
          const v=ease(t,2.12,3.08)
          b.z=mix(-16.08,-10,v);b.y=2.3*(1-v)+sin(v*PI)*.72
        }
        if(due(t,b.duration)){b.y=0;rest(.32)}
        break
      }
      case 'aim':
        if(b.retreat>.05){
          let k=ease(t,.014,.61),prev=ease(t-dt,.014,.61)
          moveBy(b,b.back,(k-prev)*b.retreat,BR)
          b.y=Math.min(.57,b.retreat*.2)*sin(k*PI)
        }
        face(9)
        if(due(t,b.duration))this.lockDash()
        break
      case 'wind':
        if(due(t,b.duration)){
          this.emit('launch',b,{d:b.line})
          start(b,'dash',b.travel)
        }
        break
      case 'dash': {
        const old=pos(b),u=clamp(f)
        move(b,along(b.origin,b.to,u*(1+.12*sin(PI*u))))
        b.y=sin(u*PI)*1.199
        if(this.decoy&&segmentDist(old,b,this.decoy)<1.8){
          this.removeDecoy(true);this.dashDone(true);return
        }
        if(!b.didHit&&segmentDist(old,b,h)<(h.guard?2.73:1.93)){
          const braced=h.guard
          b.didHit=true
          const hit=this.hurt(26,'dash',b,b.line)
          if(braced&&hit&&h.guard){
             // The vault door catches the momentum. Stop at contact instead
             // of travelling through the shield, keeping the real echo endpoints.
             b.blockedY=b.y;b.y=0
             this.dashDone(false)
             return
          }
        }
        if(due(t,b.duration)){b.y=0;move(b,b.to);this.dashDone(false)}
        break
      }
      case 'pair':{
        if(t<.5||t>.94&&t<1.27){face(6);walk(t<.51?5.8:3.85,3.4)}
        if(b.swipe<2&&due(t,.72+b.swipe*.8)){
          const side=b.swipe===0?-1:1
          b.swipe++
          const origin=plus(b,dir(b.yaw),1.85)
          this.emit('swipe',origin,{yaw:b.yaw,side})
          const cone=o=>dist(b,o)<5.35&&dot(dir(b.yaw),unit(diff(o,b)))>.06
          if(this.decoy&&cone(this.decoy)){this.removeDecoy(true);return}
          if(cone(h))this.hurt(21,'swipe',b)
        }
        if(due(t,b.duration))start(b,'recover',1.19)
        break
      }
      case 'fan': {
        if(t<.61)face(5)
        else b.locked=true
        if(!b.fired&&due(t,1.18)){
          b.fired=true;this.emit('volley',b)
          for(let k=-2;k<=2;k++){
            const yaw=b.yaw+k*.348,d=dir(yaw)
            this.shots.push({...plus(b,d,1.48),d,yaw,t:0})
          }
        }
        if(due(t,b.duration)){start(b,'recover',1.25);b.locked=false}
        break
      }
      case 'pounce':
      case 'jump':{
        const lock=b.duration-.65
        if(!b.locked){
          face(5.5)
          move(b.target,target)
          if(due(t,lock)){
            b.locked=true;this.emit('lock',b.target)
          }
        }
        const u=ease(t,b.combo?.18:.31,b.duration-.13),a=range(t,b.combo?.17:.32,lock),fall=range(t,lock+.09,b.duration)
        move(b,along(b.origin,limit(b.target,BR),u))
        b.y=4.78*(1-(1-a)**2)*(1-fall**2.75)
        if(due(t,b.duration))this.land()
        break
      }
      case 'wait':case 'brake':case 'recover':case 'flat':case 'dazed':case 'bind':case 'flip':
        if(state==='flip'&&t<.62)face(8)
        if(state==='wait'||state==='brake'&&t>.68||state==='recover'||state==='flat'&&t>1.3)face(3.2)
        if(state==='bind'&&due(t,b.duration)&&this.echo){
           start(b,'wait',Math.max(STEP,2.6-this.echo.t))
           this.emit('scatter',b)
        }else if(due(t,b.duration)&&!this.echo)rest(this.phase===2?.29:.46)
        break
    }
  }
  projectiles(dt){
    this.shots=this.shots.filter(p=>{
      p.t+=dt
      const old=pos(p)
      move(p,plus(p,p.d,13.85*dt))
      if(this.decoy&&segmentDist(old,p,this.decoy)<.65){
        this.removeDecoy(true);return false
      }
      if(segmentDist(old,p,this.h)<.54){this.hurt(17,'needle',p,p.d);return false}
      if(len(p)>13.75||p.t>2.1){this.emit('splinter',p);return false}
      return true
    })
  }
}

