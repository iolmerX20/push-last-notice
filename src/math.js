export const TAU=Math.PI*2, PI=Math.PI, sin=Math.sin, cos=Math.cos
export const clamp=(n,min=0,max=1)=>Math.max(min, Math.min(n,max))
export const mix=(a,b,f)=>a+(b-a)*f
export const smooth=(x)=>{x=clamp(x);return x*x*(3-2*x)}
// Faster push off, then a short settling motion. This drives translation
// and rotation together, preserving the total distance and roll duration.
export const rollArc=u=>u+.588*u*(1-u)
export const range=(x,a,b)=>clamp((x-a)/(b-a))
export const ease=(x,a=0,b=1)=>smooth(range(x,a,b))
export const pulse=(x,a,b,c)=>ease(x,a,b)*(1-ease(x,b,c))
export const decay=(k,dt)=>1-Math.exp(-k*dt)
export const delta=(a,b)=>Math.atan2(sin(b-a),cos(b-a))
export const rotate=(a,b,f)=>a+delta(a,b)*f
export const point=(x=0,z=0)=>({x,z})
export const pos=a=>point(a.x,a.z)
export const dir=a=>point(sin(a),cos(a))
export const angle=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
export const len=v=>Math.hypot(v.x,v.z)
export const unit=(v,f=point(0,1))=>len(v)>1e-5?scale(v,1/len(v)):f
export const plus=(a,b,k=1)=>point(a.x+b.x*k,a.z+b.z*k)
export const scale=(v,k)=>point(v.x*k,v.z*k)
export const diff=(a,b)=>plus(a,b,-1)
export const dot=(a,b)=>a.x*b.x+a.z*b.z
export const along=(a,b,u)=>point(mix(a.x,b.x,u),mix(a.z,b.z,u))
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export const move=(a,b)=>{a.x=b.x;a.z=b.z;return a}
export const limit=(v,r)=>len(v)>r?scale(v,r/len(v)):pos(v)
export const moveBy=(v,d,s,r)=>move(v,limit(plus(v,d,s),r))
export function nearest(a,b,v){
  const u=diff(b,a)
  return plus(a,u,clamp(dot(diff(v,a),u)/Math.max(1e-6,dot(u,u))))
}
export const segmentDist=(a,b,v)=>dist(nearest(a,b,v),v)
export function rayToRim(a,d,r){
  const t=dot(a,d)
  return Math.sqrt(Math.max(0,t*t+r*r-dot(a,a)))-t
}
export function random(seed=123){
  let x=seed|0
  return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}
}
