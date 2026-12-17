// Baku / Blender 5.3. All profiles use metres, Y up. Converted to Blender Z on upload.
import {Vector} from 'mathutils'
const {cos,sin,PI}=Math, TAU=2*PI
const M={
 Verdigris:[0x636451,.81,.41],Orichalcum:[0xc79558,.82,.33],Fillet:[0xe2be7e,.77,.31],
 Sumi:[0x302a2a,.69,.34],Gunmetal:[0x60616a,.81,.37],Burnished:[0xb2ac9d,.86,.27],
 Blade:[0xd8d9d5,.84,.21],OxBlood:[0x6f221b,.25,.5],Cord:[0x4c3021,.16,.71],
 Lacquer:[0x183036,.35,.33],Coin:[0xe6b55b,.68,.23]
}
const matLib={},collections={}
for(const ob of Array.from(D.objects))D.objects.remove(ob,{do_unlink:true})
for(const m of Array.from(D.materials))if(!m.users)D.materials.remove(m)
for(const [name,[c,metal,rough]] of Object.entries(M)){
 const m=D.materials.new(name)
 m.use_nodes=true
 const shader=m.node_tree.nodes.get('Principled BSDF'),v=[16,8,0].map(n=>Math.pow(((c>>n)&255)/255,2.2)).concat([1])
 shader.inputs.get('Base Color').default_value=v
 shader.inputs.get('Metallic').default_value=metal
 shader.inputs.get('Roughness').default_value=rough
 m.diffuse_color=v
 matLib[name]=m
}
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k)
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const norm=v=>mul(v,1/(Math.sqrt(dot(v,v))||1))
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0]
const polar=(a,r,y=0)=>[sin(a)*r,y,cos(a)*r]
const dial=(a,r,z=0)=>[sin(a)*r,cos(a)*r,z]
let lumps={},title='',xf=v=>v
let totals=0,triangles=0,files=[]
function begin(k){title=k;lumps={};xf=v=>v}
function part(m,vs,faces){
 const p=lumps[m]||(lumps[m]={vs:[],id:[],counts:[]}),offset=p.vs.length/3
 for(const v of vs){const [x,y,z]=xf(v);p.vs.push(x,-z,y)}
 for(const f of faces){p.counts.push(f.length);for(const i of f)p.id.push(offset+i);triangles+=f.length-2}
}
function surface(m,n,k,fn,rev=false){
 const v=[],f=[]
 for(let j=0;j<=k;j++)for(let i=0;i<n;i++)v.push(fn(i/n*TAU,j/k,j,i))
 for(let j=0;j<k;j++)for(let i=0;i<n;i++){
   const a=j*n+i,b=j*n+(i+1)%n,face=[a,b,b+n,a+n]
   f.push(rev?face.reverse():face)
 }
 part(m,v,f)
}
function turn(m,rows,n=48,warp=null){
 surface(m,n,rows.length-1,(a,f,j)=>{
   const [y,r,d=0]=rows[j],t=warp?warp(a,f,j):0
   return polar(a+d,Math.max(.00001,r+t),y)
 })
}
function band(m,y,r,h,bev=.01,n=48){
 const a=Math.min(bev,h*.36)
 turn(m,[[y-h/2,r-a*1.63],[y-h/2+a*.14,r-a*.53],[y-h/2+a,r],[y+h/2-a,r],[y+h/2-.14*a,r-a*.53],[y+h/2,r-a*1.63]],n)
}
function pose(fn,doit){
 const prev=xf;xf=v=>prev(fn(v));doit();xf=prev
}
function sphere(m,c,rx,ry=rx,rz=rx,n=10){
 surface(m,n,Math.round(n*.61),(a,b)=>{
  const t=(b-.5)*PI
  return add(c,[rx*sin(a)*cos(t),ry*sin(t),rz*cos(a)*cos(t)])
 })
}
function torus(m,c,r,s,n=40,k=7){
 surface(m,n,k,(a,b)=>add(c,polar(a,r+cos(TAU*b)*s,sin(TAU*b)*s)))
}
function tube(m,points,r,n=6){
 let base=[0,0,1],p=[],f=[]
 for(let j=0;j<points.length;j++){
  const t=norm(sub(points[Math.min(j+1,points.length-1)],points[Math.max(0,j-1)]))
  if(Math.abs(dot(base,t))>.99)base=Math.abs(t[0])<.9?X:Y
  const side=norm(cross(base,t));base=norm(cross(t,side))
  const rho=typeof r==='number'?r:r(j/(points.length-1))
  for(let i=0;i<n;i++){
    const a=TAU*i/n
    p.push(add(points[j],add(mul(side,sin(a)*rho),mul(base,cos(a)*rho))))
    const k=j*n+i,l=j*n+(i+1)%n
    if(j)f.push([k,l,l-n,k-n])
  }
 }
 part(m,p,f)
}
function line(m,a,b,r1,r2=r1,n=9){
 const d=sub(b,a)
 tube(m,[a,add(a,mul(d,.035)),add(a,mul(d,.955)),b],u=>(r1+(r2-r1)*u)*((u===0||u===1)?.74:1),n)
}
function many(n,fn){for(let i=0;i<n;i++)fn(i*TAU/n,i)}
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i))
function wheel(doit){pose(([x,y,z])=>[x,-z,y],doit)}
function raised(m,z,pts,r=.005){
 tube(m,pts.map(([x,y])=>[x,y,z]),r,5)
}
function prism(m,pts,z,d,shrink=.94){
 let v=[],f=[],w=pts.length
 const c=pts.reduce((a,p)=>[a[0]+p[0]/w,a[1]+p[1]/w],[0,0])
 for(const [h,s] of [[-1,shrink],[-.65,1],[.65,1],[1,shrink]]){
   for(const [x,y] of pts)v.push([c[0]+(x-c[0])*s,c[1]+(y-c[1])*s,z+h*d*.5])
 }
 for(let j=0;j<3;j++)for(let i=0;i<w;i++){
   const a=j*w+i,b=j*w+(i+1)%w;f.push([a,b,b+w,a+w])
 }
 f.push(pts.map((_,i)=>i).reverse(),pts.map((_,i)=>i+w*3))
 part(m,v,f)
}
async function pour(loc){
 const objs=[]
 for(const [name,o] of Object.entries(lumps)){
   const data=D.meshes.new(title+'_'+name)
   const obj=D.objects.new(title+'_'+name,data)
   C.scene.collection.objects.link(obj)
   await bulk.mesh_upload({object:obj.name,positions:new Float32Array(o.vs),face_vertices:new Int32Array(o.id),face_sizes:new Int32Array(o.counts),smooth:true})
   data.materials.append(matLib[name])
   totals+=data.vertices.length
   objs.push(obj)
 }
 C.view_layer.update()
 const names=objs.map(o=>o.name)
 const result=await ba.asset.export({path:params.root+'/media/models/'+title+'.glb',format:'GLB',objects:names,export_animations:false})
 files.push([title,result.bytes,objs.length])
 for(const ob of objs)ob.location=[loc[0],-loc[2],loc[1]]
}

begin('Bell')
turn('Verdigris',[
 [0,1.08],[.042,1.105],[.112,1.103],[.153,1.062],[.228,1.04],[.29,1.048],[.37,1.02],
 [.485,.959],[.558,.928],[.696,.9],[.925,.883],[1.235,.869],[1.71,.835],[1.84,.821],
 [1.971,.79],[2.095,.69],[2.135,.546],[2.19,.41],[2.207,.307],[2.209,0]
],84)
turn('Sumi',[[2.1,0],[2.048,.41],[1.79,.74],[.63,.812],[.19,.949],[.008,1.008],[0,1.08]],60)
for(const [y,r,h] of [[.105,1.119,.043],[.23,1.07,.043],[.344,1.048,.034],[.64,.934,.052],[.762,.914,.025],[1.362,.876,.045],[1.715,.86,.042],[1.842,.854,.064],[1.96,.824,.02],[2.19,.426,.057]])
 band('Orichalcum',y,r,h,.012,64)
for(const [y,r] of [[.047,1.108],[.277,1.049],[.602,.925],[.696,.905],[.81,.893],[1.322,.861],[1.4,.858],[1.66,.855],[1.77,.835],[2.13,.575]])
 torus('Fillet',[0,y,0],r,.012,60,5)
many(36,(a,i)=>{
 tube('Orichalcum',seq(12,t=>{
    const f=Math.sin(PI*t)
    return polar(a+.15*t,.995-.085*f,.423+.164*f)
 }),.0155,5)
 if(i%2===0)sphere('Fillet',polar(a,.846,1.54),.053,.052,.054,8)
 if(i%3===0)tube('Orichalcum',seq(5,t=>polar(a,.894-.031*t,.77+.564*t)),.016,6)
})
many(12,(a,i)=>{
 for(let j=0;j<2;j++)sphere('Orichalcum',polar(a+.165+j*.216,.852,1.466+j*.14),.049,.049,.049,8)
 sphere('Orichalcum',polar(a+.264,.894,1.067),.048,.052,.059,10)
 tube('Orichalcum',seq(20,t=>polar(a+.264+.18*cos(t*TAU),.887-.016*sin(t*TAU),1.061+.203*sin(t*TAU))),.0123,5)
 for(let s of [-1,1]){
    tube('Orichalcum',seq(14,t=>polar(a+.264+s*.108*sin(t*PI)*(.94-t*.25),.89-.016*cos(t*PI),1.066+.152*cos(t*PI))),t=>.022*(1.12-.65*t),5)
 }
})
many(8,a=>{
 tube('Verdigris',seq(9,t=>polar(a,.23+.39*t,2.088+.181*sin(t*PI))),.056,8)
})
for(let i=0;i<2;i++)pose(([x,y,z])=>i?[z,y,-x]:[x,y,z],()=>wheel(()=>{
  torus('Orichalcum',[0,0,-2.36],.324,.074,32,8)
}))
turn('Gunmetal',[[.06,.002],[.11,.16],[.27,.14],[.41,.054],[2.1,.035]],22)
await pour([0,.27,0])


begin('Vault')
wheel(()=>{
 turn('Gunmetal',[[-.064,0],[-.064,.44],[-.05,.488],[-.035,.513],[.035,.513],[.06,.495],[.06,.416],[.044,.387],[.041,.349],[.042,.002]],64)
 turn('Sumi',[[.04,.39],[.043,.39],[.044,.37],[.043,.074],[.046,0]],64)
 turn('Burnished',[[.014,.51],[.022,.524],[.041,.523],[.058,.506],[.071,.482],[.069,.463]],64)
 for(const [r,y,d] of [[.512,-.029,.009],[.473,.067,.006],[.417,.058,.009],[.388,.049,.004],[.353,.047,.003],[.256,.046,.006],[.218,.044,.009],[.162,.077,.009]] )
 torus('Orichalcum',[0,y,0],r,d,64,5)
 turn('Burnished',[[.038,.226],[.063,.215],[.065,.194],[.051,.176],[.055,.166],[.087,.151],[.092,.131],[.073,.003]],48)
})
many(32,(a,i)=>{
 sphere(i%4===0?'Fillet':'Sumi',dial(a,.445,.059),.015,.015,.013,8)
 if(i%2===0)sphere('Burnished',dial(a,.193,.065),.009,.009,.009,7)
})
many(8,(a,i)=>{
 pose(([x,y,z])=>[x*cos(a)+y*sin(a),y*cos(a)-x*sin(a),z],()=>{
  prism('Gunmetal',[[-.052,.239],[.052,.239],[.089,.347],[.087,.39],[-.087,.39],[-.089,.347]],.052,.019)
  prism('Orichalcum',[[-.031,.277],[.031,.277],[.048,.37],[-.048,.37]],.062,.007)
  prism('Sumi',[[-.022,.295],[.022,.295],[.024,.36],[-.024,.36]],.065,.006)
  sphere('Fillet',[0,.329,.069],.013,.013,.008,8)
  for(const s of [-1,1]){
    raised('Fillet',.056,[[s*.063,.271],[s*.078,.241],[s*.1,.242],[s*.112,.309],[s*.093,.308]],.0033)
  }
  prism('Burnished',[[-.074,.47],[.074,.47],[.077,.515],[.051,.53],[-.051,.53],[-.077,.515]],0,.114)
 })
})
many(96,(a,i)=>line(i%8===0?'Fillet':'Burnished',dial(a,.16,.069),dial(a,i%4===0?.178:.171,.067),i%4===0?.0032:.0018,undefined,4))
for(let s of [-1,1]){
 line('Cord',[s*.172,-.127,-.112],[s*.172,.127,-.112],.021)
 for(let t of [-1,1])line('Gunmetal',[s*.172,t*.127,-.039],[s*.172,t*.127,-.113],.024)
}
await pour([-1.83,1.56,0])
begin('Wheel')
wheel(()=>{
 turn('Orichalcum',[[.082,.057],[.109,.091],[.146,.092],[.162,.085],[.17,.063],[.177,.059],[.177,.001]],32)
 torus('Fillet',[0,.155,0],.086,.008,32)
 torus('Orichalcum',[0,.156,0],.266,.019,56)
 torus('Fillet',[0,.165,0],.256,.006,48)
})
many(6,(a,i)=>{
 line('Burnished',dial(a,.057,.118),dial(a,.262,.154),.021,.014)
 sphere('Orichalcum',dial(a,.263,.155),.03,.03,.028)
 sphere('Sumi',dial(a,.073,.166),.009,.009,.01,8)
})
prism('Sumi',[[-.035,-.035],[.035,-.035],[.035,.035],[-.035,.035]],.177,.008)
prism('Coin',[[0,-.029],[.029,0],[0,.029],[-.029,0]],.182,.005)
await pour([-1.83,1.56,0])

begin('Mace')
turn('Sumi',[[-.242,.003],[-.222,.041],[-.183,.031],[.176,.031],[.283,.041],[.495,.044],[.712,.061],[.731,.001]],20)
for(let i=0;i<16;i++){
 const h=-.174+.019*i
 tube(i%3?'Cord':'OxBlood',seq(13,t=>polar(t*TAU,.029,h+.019*t)),.0056,5)
}
for(const h of [-.213,-.174,.135,.17,.239,.362])band('Orichalcum',h,.045,.03,.009,18)
turn('Gunmetal',[[.394,.053],[.415,.082],[.442,.101],[.464,.093],[.636,.124],[.7,.109],[.729,.052],[.734,.002]],8)
many(8,a=>{
 pose(([x,y,z])=>[x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a)],()=>{
   pose(([x,y,z])=>[z,y,-x],()=>{
     prism('Burnished',[[-.083,.424],[-.071,.668],[-.132,.703],[-.189,.652],[-.156,.602],[-.158,.512],[-.121,.482],[-.131,.457]],0,.034,.89)
     prism('Sumi',[[-.094,.469],[-.101,.645],[-.13,.677],[-.165,.648],[-.137,.615],[-.137,.518]],.019,.005)
     raised('Fillet',.023,[[-.118,.53],[-.118,.624],[-.14,.646]],.003)
   })
 })
})
for(const y of [.425,.47,.698])torus('Orichalcum',[0,y,0],y>.5?.116:.1,.012,16)
turn('Orichalcum',[[.699,.067],[.733,.103],[.757,.107],[.765,.093],[.766,.003]],8)
await pour([-1.62,.293,.19])

begin('Staff')
turn('Sumi',[[-.96,.002],[-.81,.024],[.71,.022],[.81,.031],[.9,.024]],18)
turn('Orichalcum',[[-1.02,0],[-.952,.032],[-.91,.039],[-.89,.029],[-.66,.018]],12)
for(const y of [-.89,-.75,-.71,-.26,-.197,.02,.098,.64,.74,.767,.799,.862])band('Fillet',y,.031,.023,.005,16)
for(let j=0;j<2;j++)tube(j?'Lacquer':'OxBlood',seq(104,t=>polar(t*TAU*8+j*PI,.022,.105+t*.525)),.007,5)
turn('Orichalcum',[[.77,.018],[.811,.051],[.836,.052],[.875,.075],[.913,.049],[.926,.002]],18)
wheel(()=>{
 for(const [k,r,th] of [['Sumi',.198,.013],['Orichalcum',.17,.022],['Fillet',.122,.008]])torus(k,[0,0,-1.053],r,th,40,7)
})
many(12,(a,i)=>{
 const p=[0,1.053,0]
 line('Fillet',add(dial(a,.132),p),add(dial(a,.202),p),.006,.009,6)
 sphere('Orichalcum',add(dial(a,.203),p),.013,.014,.013)
 if(i%3===0){
    line('Orichalcum',add(dial(a,.172),p),add(dial(a,.269),p),.022,.002,6)
    line('Fillet',add(dial(a,.026),p),add(dial(a,.14),p),.004,.003,6)
 }
})
for(let s of [-1,1]){
 tube('Orichalcum',seq(24,t=>[s*(.026+.224*sin(t*PI)*(.6+t*.43)),.792+t*.381,.018*sin(t*10)]),u=>.017*(1.15-u),7)
 line('OxBlood',[s*.129,.94,0],[s*.145,.696,.027],.006,.009)
 sphere('Fillet',[s*.145,.705,.027],.018,.025,.02)
}
await pour([1.62,1.23,0])

begin('Shard')
turn('Sumi',[[-.163,.006],[-.143,.031],[.149,.028],[.166,.021]],12)
for(let j=0;j<12;j++)band(j%3?'Cord':'OxBlood',-.126+.019*j,.033,.014,.003,10)
for(let y of [-.141,.088,.126])band('Orichalcum',y,.043,.022,.004,12)
prism('Gunmetal',[[-.135,.098],[.097,.097],[.125,.148],[.051,.166],[-.065,.154],[-.149,.123]],0,.052)
const edge=[[-.055,.146],[.061,.144],[.086,.53],[.089,.733],[-.072,.593],[-.032,.553],[-.076,.487],[-.047,.424],[-.071,.376]]
prism('Blade',edge,0,.034,.72)
for(let s of [-1,1]){
  prism('Lacquer',[[-.043,.152],[.034,.153],[.057,.487],[.065,.684],[-.049,.596],[-.014,.549],[-.058,.478],[-.031,.426],[-.055,.37]],s*.017,.003)
  raised('Fillet',s*.02,[[-.016,.158],[-.003,.341],[.028,.393],[.035,.586]],.0028)
  raised('Burnished',s*.02,[[.004,.16],[.019,.332],[.04,.357],[.046,.511]],.002)
  prism('Orichalcum',[[-.033,.209],[.033,.209],[.033,.27],[-.033,.27]],s*.021,.004)
  for(let i=0;i<3;i++)raised('Sumi',s*.024,[[-.032,.224+i*.015],[.031,.224+i*.015]],.0019)
  raised('Sumi',s*.024,[[.006,.209],[.006,.267]],.0024)
}
await pour([2.077,1.12,0])

function aim(ob,at){ob.rotation_euler=Vector(at).sub(ob.location).to_track_quat('-Z','Y').to_euler()}
const world=D.worlds.new('Studio');world.use_nodes=true
world.node_tree.nodes.get('Background').inputs.get('Color').default_value=[.13,.15,.19,1]
C.scene.world=world
const cam=D.objects.new('Portrait',D.cameras.new('Portrait'))
C.scene.collection.objects.link(cam);cam.location=[2.6,-10,3.98];cam.data.lens=64;aim(cam,[0,0,1.62])
C.scene.camera=cam
for(const [name,loc,k,r,color] of [['Key',[-3,-4,5],730,3,[1,.83,.66]],['Bounce',[4,-3,2],500,3,[.73,.8,1]],['Rim',[1,3,5],970,2,[.87,.93,1]]]){
 const l=D.lights.new(name,'AREA');l.energy=k;l.size=r;l.color=color
 const ob=D.objects.new(name,l);C.scene.collection.objects.link(ob);ob.location=loc;aim(ob,[0,0,1.4])
}
C.scene.render.engine='CYCLES';C.scene.cycles.samples=10
const check=await ba.scene.validate({})
await ba.session.save({path:params.root+'/art/Foundry.blend'})
await ba.render.frame({path:params.root+'/art/Foundry.png',device:'GPU'})
return {totals,triangles,files,check};

