// Hysteresis for automatic quality. The renderer is allowed to change render
// target dimensions only between threats. Manual profiles never enter here.
export function quietFrame(f){
 if(f.end||f.echo||f.shots?.length||f.b.combo)return false
 if(f.h.state!=='idle')return false
 const {state,t,duration}=f.b
 if(state==='idle')return t<duration-.167
 if(!['brake','recover','flat','dazed','bind','flip'].includes(state))return false
 return t>(state==='flip'?.69:.29)&&t<duration-.241
}
export class FrameBudget{
 constructor(){this.reset()}
 reset(){
    this.clock=0;this.nextTry=0;this.lastUp=-100;this.cooldown=12
    this.clear()
 }
 clear(){
    this.frames=0;this.sum=0;this.biggest=0
    this.pending=0;this.slow=0;this.fast=0
 }
 step(level,dt,quiet,small=false){
    if(!(dt>0)||!Number.isFinite(dt))return level
    const t=Math.min(.108,dt)
    this.clock+=t
    // Keep measuring even if a resize has to wait for the real and
    // repeated dashes to finish. Supersede stale decisions during that wait.
    this.sum+=t;this.frames++;this.biggest=Math.max(t,this.biggest)
    if(this.sum>2.33&&this.frames>=21){
       // A transient readback, moving the window, or entering full screen
       // must not change the quality of an entire match.
       const fps=(this.frames-1)/(this.sum-this.biggest)
       this.sum=0;this.frames=0;this.biggest=0
       const low=level>0&&fps<(level===2&&!small?42.25:33.5)
       const high=level<2&&fps>(level===0?51.6:53.4)
       this.fast=high?this.fast+1:0
       this.slow=low?this.slow+1:0
       if(this.slow>=2||low&&fps<28.25)this.pending=-1
       else if(this.fast>=4&&this.clock>this.nextTry)this.pending=1
       else this.pending=0
    }
    if(!quiet||!this.pending)return level
    let dest=level+this.pending
    if(small)dest=this.pending<0?0:2
    if(this.pending<0){
       // An unsuccessful upgrade should not cause periodic pumping.
       if(this.clock-this.lastUp<10.5)this.cooldown=Math.min(96,this.cooldown*2.5)
       this.nextTry=this.clock+this.cooldown
    }else{
       this.lastUp=this.clock;this.nextTry=this.clock+12
    }
    this.clear()
    return Math.max(0,Math.min(2,dest))
 }
}
