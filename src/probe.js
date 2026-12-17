// Static radiance in Three's cubeUV layout. All roughness levels are
// already convolved. WebGL 2 can sample RGBA16F even without a renderable
// floating-point attachment. The binary contains half-float bits, not RGB8.
import * as T from 'three'
import {unzlibSync} from 'three/addons/libs/fflate.module.js'
export const width=768,height=1024
export function decodeProbe(bytes){
  const packed=unzlibSync(bytes)
  const n=width*height
  if(packed.length!==n*6)throw Error('Incorrect probe dimensions')
  // Horizontal differences in R-G, G and B-G. Undo zigzag and re-add G.
  const bits=new Uint16Array(n*4)
  for(let c=0;c<3;c++){
    const lo=2*c*n,hi=lo+n
    let v=0
    for(let i=0;i<n;i++){
      if(i%width===0)v=0
      const d=packed[lo+i]|(packed[hi+i]<<8)
      v+=(d>>>1)^-(d&1)
      bits[4*i+c]=v
    }
  }
  for(let i=0;i<bits.length;i+=4){
    bits[i]+=bits[i+1];bits[i+2]+=bits[i+1]
    if(bits[i]||bits[i+1]||bits[i+2])bits[i+3]=0x3c00
  }
  return bits
}
export function skyProbe(bytes){
  const map=new T.DataTexture(decodeProbe(bytes),width,height,T.RGBAFormat,T.HalfFloatType)
  map.mapping=T.CubeUVReflectionMapping
  map.minFilter=map.magFilter=T.LinearFilter
  map.colorSpace=T.LinearSRGBColorSpace
  map.needsUpdate=true
  return map
}
