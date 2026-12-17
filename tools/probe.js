// Use a floating-point capable build machine to prefilter the static sky.
// The game then only needs the core half-float sampling feature of WebGL 2.
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'

export async function convolve(r){
  const hdri=await new HDRLoader().loadAsync('/art/dusk.hdr')
  hdri.mapping=T.EquirectangularReflectionMapping
  const filter=new T.PMREMGenerator(r)
  const target=filter.fromEquirectangular(hdri)
  filter.dispose()
  hdri.dispose()
  return target
}
export async function bake(){
  const renderer=new T.WebGLRenderer({powerPreference:'high-performance'})
  const gl=renderer.getContext()
  if(!gl.getExtension('EXT_color_buffer_float'))throw Error('Requires EXT_color_buffer_float during preparation')
  const target=await convolve(renderer)
  const {width:w,height:h}=target
  const pixels=new Float32Array(w*h*4)
  renderer.setRenderTarget(target)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,pixels)
  const err=gl.getError()
  if(err)throw Error('probe read '+err)
  const raw=new Uint16Array(w*h*4)
  let peak=0
  for(let k=0;k<pixels.length;k++){
    const n=pixels[k],v=T.DataUtils.toHalfFloat(n)
    if(!Number.isFinite(n)||T.DataUtils.fromHalfFloat(v)!==n)throw Error('readback at '+k+' far from half '+n)
    raw[k]=v;peak=Math.max(peak,n)
  }
  for(let start=0;start<raw.byteLength;start+=49152){
    const data=new Uint8Array(raw.buffer,start,Math.min(49152,raw.byteLength-start))
    await window.probeChunk(btoa(String.fromCharCode(...data)))
  }
  renderer.setRenderTarget(null)
  target.dispose()
  renderer.dispose()
  return {w,h,peak}
}
