// Offline voxelisation of the same static meshes used by the renderer.
import * as T from 'three'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
import {loadRelics} from '../src/relics.js'
import {maps} from '../src/media.js'
import {Temple} from '../src/temple.js'
globalThis.window={PUSH_FILES:{}}
globalThis.ProgressEvent??=class ProgressEvent {constructor(type,values){Object.assign(this,values,{type})}}
for(const name of ['Bell','Vault','Wheel','Mace','Shard','Staff']){
 const key='models/'+name+'.glb'
 window.PUSH_FILES[key]='data:model/gltf-binary;base64,'+readFileSync('media/'+key).toString('base64')
}
for(const k of ['red','wall','rock','wood','iron','snow','powder','bark','pine','hide']){
 maps[k]=new T.Texture();maps[k+'N']=new T.Texture()
}
await loadRelics()
const scene=new T.Scene(),v=new Temple(scene)
const W=288,H=96,D=288,pitch=6,volume=new Uint8Array(W*H*D)
let count=0
scene.updateMatrixWorld(true)
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
function triangle(a,b,c){
  if(Math.abs(a.x)>35&&Math.abs(b.x)>35&&Math.abs(c.x)>35)return
  const nu=Math.max(1,Math.ceil(Math.max(a.distanceTo(b),a.distanceTo(c),b.distanceTo(c))*pitch*1.72))
  for(let i=0;i<=nu;i++){
    const u=i/nu
    for(let j=0;j<=nu-i;j++){
      const v=j/nu,w=1-u-v
      const x=Math.floor((u*a.x+v*b.x+w*c.x+24)*pitch)
      const z=Math.floor((u*a.z+v*b.z+w*c.z+24)*pitch)
      const y=Math.floor((u*a.y+v*b.y+w*c.y+.75)*pitch)
      if(x>=0&&x<W&&z>=0&&z<D&&y>=0&&y<H)volume[x+W*(y+H*z)]=1
    }
  }
  count++
}
v.vault.door.visible=false
v.tower.bell.visible=false
scene.traverseVisible(o=>{
  if(!o.isMesh||o.material?.transparent||o.material?.alphaTest>.05||o.material?.isMeshBasicMaterial)return
  const g=o.geometry,idx=g.index?.array,vertices=g.attributes.position
  for(let i=0;i<(idx?idx.length:vertices.count);i+=3){
    a.fromBufferAttribute(vertices,idx?idx[i]:i).applyMatrix4(o.matrixWorld)
    b.fromBufferAttribute(vertices,idx?idx[i+1]:i+1).applyMatrix4(o.matrixWorld)
    c.fromBufferAttribute(vertices,idx?idx[i+2]:i+2).applyMatrix4(o.matrixWorld)
    triangle(a,b,c)
  }
})
console.log('Occluding triangles',count,'voxels',volume.reduce((a,b)=>a+b,0))
mkdirSync('.cache',{recursive:true})
writeFileSync('.cache/occ.vox',volume)
execFileSync('clang++',['-std=c++17','-O3','tools/skyfield.cpp','-o','.cache/skyfield'])
execFileSync('.cache/skyfield',[],{stdio:'inherit'})
const data=deflateSync(readFileSync('.cache/diffuse.vox'),{level:9})
writeFileSync('media/sky/skyfield.zz',data)
console.log('Compressed volume',data.byteLength)

