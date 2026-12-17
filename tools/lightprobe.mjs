// Run with Vite active. The source HDR stays in the art directory.
// All four channels must exactly match a fresh floating point prefilter.
import {fresh} from './capture.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import {deflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {decodeProbe,width,height} from '../src/probe.js'
import assert from 'node:assert/strict'
const {p,b,faults}=await fresh(512,288,'tools/empty.html')
try{
 const chunks=[]
 await p.exposeFunction('probeChunk',data=>{chunks.push(Buffer.from(data,'base64'))})
 const meta=await p.evaluate(async()=>await (await import('/tools/probe.js')).bake())
 assert.equal(meta.w,width);assert.equal(meta.h,height);assert(meta.peak>1)
 const file=Buffer.concat(chunks)
 const raw=new Uint16Array(file.buffer,file.byteOffset,file.byteLength/2)
 const n=width*height
 assert.equal(raw.length,n*4)
 const planes=new Uint8Array(n*6)
 for(let c=0;c<3;c++){
   let left=0
   for(let i=0;i<n;i++){
     if(i%width===0)left=0
     const v=raw[4*i+c]-(c===1?0:raw[4*i+1])
     const d=((v-left)<<16)>>16,zig=(d<<1)^(d>>31)
     planes[(c*2)*n+i]=zig
     planes[(c*2+1)*n+i]=zig>>>8
     left=v
   }
 }
 const compressed=deflateSync(planes,{level:9})
 const restored=decodeProbe(compressed)
 assert(Buffer.from(restored.buffer).equals(file),'probe round trip differs')
 assert.deepEqual(faults,[])
 await mkdir('media/sky',{recursive:true})
 await writeFile('media/sky/dusk.zz',compressed)
 console.log(meta,compressed.length,'bytes, identical RGBA16F',createHash('sha256').update(file).digest('hex'))
}finally{await b.close()}
