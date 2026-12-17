import fs from 'node:fs/promises'
import {fresh} from './capture.mjs'
const {m='duel',w=1280,h=720,q=2,id=0,ts=[.75,2.1,2.53,3.01,3.32,3.61,4.41,5.21],act=''}=JSON.parse(process.argv[2]||'{}')
const {p,b,faults}=await fresh(w,h,'duel.html?q='+q)
try{
 await p.waitForFunction(()=>window.ready,{},{timeout:25000});await p.evaluate(([id,m])=>window.reset(id,m),[id,m])
 const metrics=[]
 for(const time of ts){
  const res=await p.evaluate(([time,act])=>{
    let {f}=d
    const hz=60
    const step=1/hz
    while(d.elapsed<time-.00001){
      let t=d.elapsed+.0001,i={}
      if(act==='guard')i.guard=t>2.91
      if(act==='paper'&&t>=1.8&&t<1.817)d.button('skill')
      if(act==='interrupt'){
        i.y=t<1.18?1:0
        if(t>1.17&&t<3.51&&Math.round(d.elapsed*hz)%36===0)d.button('light')
        if(t>3.5&&t<3.52)d.button('skill')
      }
      if(act==='trap'){
        i.heading=f.input.heading===undefined?Math.PI:f.input.heading
        if(t>=3.2&&t<3.22){i.y=1;d.button('roll')}
        if(t>=4.628&&t<4.65){i.x=1;d.button('roll')}
      }
      if(act==='rush')i.x=1
      d.tick(step,i,true)
    }
    d.draw()
    const {cam,r}=game.stage
    const xy=(o,y)=>cam.position.clone().set(o.x,y,o.z).project(cam).toArray().slice(0,2).map((u,i)=>+(i?(.5-.5*u):(.5+.5*u)).toFixed(2))
    let obj={t:+d.elapsed.toFixed(2),boss:f.b.state,hero:f.h.state,health:f.h.hp,feet:xy(f.h,0),btop:xy(f.b,4.8+f.b.y),goal:f.b.target?xy(f.b.target,0):null,echo:f.echo?xy(f.echo,2):null,flip:f.score.flips,fov:cam.fov.toFixed(1),draw:r.info.render.calls}
    return {image:r.domElement.toDataURL('image/jpeg',.962).split(',')[1],obj}
  },[time,act])
  metrics.push(res.obj)
  await fs.writeFile('qa/tmp/'+m+id+'-'+time+'.jpg',Buffer.from(res.image,'base64'))
 }
 console.table(metrics)
 if(faults.length)process.exitCode=1
}finally{await b.close()}
