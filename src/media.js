import * as T from 'three'
import {unzlibSync} from 'three/addons/libs/fflate.module.js'
import {skyProbe} from './probe.js'

// URLs work in the dev server and in the self-contained HTML edition.
export const url=path=>window.PUSH_FILES?.[path]||'./media/'+path
export const maps={}
export function bitmap(w,h,paint,linear=false){
  const c=document.createElement('canvas');c.width=w;c.height=h
  paint(c.getContext('2d',{willReadFrequently:false}),w,h)
  const t=new T.CanvasTexture(c)
  if(!linear)t.colorSpace=T.SRGBColorSpace
  return t
}
export function tile(t,n=4){
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=n
  return t
}
export function loadResources(advance=()=>{}){
  const loader=new T.TextureLoader()
  let done=0
  const queue=[]
  function texture(k,path,linear=false,repeat=true){
    queue.push(loader.loadAsync(url(path)).then(t=>{
      if(!linear)t.colorSpace=T.SRGBColorSpace
      if(repeat)tile(t)
      maps[k]=t;advance(++done/queue.length)
    }))
  }
  for(const key of ['snow','powder','tracks','flagstone','ice','red','rock','wall','bark','wood','iron','hide','silk']){
    const h=['snow','powder','tracks','flagstone','ice'].includes(key)
    texture(key,'surface/'+key+'.webp')
    texture(key+'N','surface/'+key+(h?'-nh':'-n')+'.webp',true)
  }
  texture('pine','sky/pine.webp',false,false)
  texture('range','sky/range.webp',false,false)
  queue.push(fetch(url('models/coat.zz')).then(q=>q.arrayBuffer()).then(buf=>{
    maps.coatLight=unzlibSync(new Uint8Array(buf));advance(++done/queue.length)
  }))
  queue.push(fetch(url('sky/skyfield.zz')).then(q=>q.arrayBuffer()).then(buf=>{
    const data=unzlibSync(new Uint8Array(buf))
    const t=new T.Data3DTexture(data,288,96,288)
    t.format=T.RedFormat;t.type=T.UnsignedByteType;t.minFilter=t.magFilter=T.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true
    maps.skyField=t;advance(++done/queue.length)
  }))
  queue.push(fetch(url('sky/dusk.zz')).then(q=>q.arrayBuffer()).then(buf=>{
    maps.env=skyProbe(new Uint8Array(buf))
    advance(++done/queue.length)
  }))
  return Promise.all(queue)
}

