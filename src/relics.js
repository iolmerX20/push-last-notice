import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {group,bake,col,mesh,place} from './mesh.js'
import {surf} from './surface.js'
import {url} from './media.js'

const library={}
const metal={
  Verdigris:0x565645,Orichalcum:0xa97840,Fillet:0xdfb66f,
  Sumi:0x362e2f,Gunmetal:0x66636a,Burnished:0xa4a09a,Blade:0xe6e1d7,
  OxBlood:0x701810,Cord:0x673e2c,Lacquer:0x163032,Coin:0xefbd5c
}
export async function loadRelics(){
  const loader=new GLTFLoader()
  await Promise.all(['Bell','Vault','Wheel','Mace','Shard','Staff'].map(async name=>{
   const {scene}=await loader.loadAsync(url('models/'+name+'.glb'))
   const draw=group()
   scene.updateMatrixWorld(true)
   scene.traverse(o=>{
     if(!o.isMesh)return
     const key=o.name.split('_')[1]?.split('.')[0]||o.material.name.split('.')[0]
     const isBell=name==='Bell',cold=key==='Blade'||key==='Burnished',fabric=['OxBlood','Cord','Lacquer'].includes(key)
     const mat=fabric?surf('hide',0xffffff,{bump:.38}):surf('iron',0xffffff,{rough:isBell?.52:cold?.265:.377,metal:.79,bump:isBell?.59:.31,patina:isBell?.65:.27,env:isBell?.78:1.55})
     const g=o.geometry.clone()
     g.applyMatrix4(o.matrixWorld)
     const ob=mesh(draw,g,mat)
     ob.userData.tint=col(metal[key]||0x999799)
     if(isBell&&key!=='Verdigris')ob.userData.tint.multiplyScalar(.57)
   })
   library[name]=bake(draw,{worldUV:name==='Bell'?.64:2.55})
  }))
}
export function relic(p,name,x=0,y=0,z=0,scale=1){
 const instance=library[name].clone()
 instance.name=name;instance.scale.setScalar(scale)
 return place(p,instance,x,y,z)
}
