// Bake two optical transmittance samples and a bent normal per guide strand.
import {kinds,coat} from '../src/groom.js'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {deflateSync} from 'node:zlib'
import {execFileSync} from 'node:child_process'
mkdirSync('.cache',{recursive:true})
const raw=[]
for(const k of Object.keys(kinds)){
   const a=coat(k).g.attributes
   const header=new Float32Array([kinds[k].amount,kinds[k].r,kinds[k].length])
   raw.push(...[header,a.root.array,a.bend.array,a.groom.array].map(x=>Buffer.from(x.buffer)))
}
writeFileSync('.cache/coats.bin',Buffer.concat(raw))
execFileSync('clang++',['-std=c++17','-O3','tools/coatlight.cpp','-o','.cache/coatlight'])
execFileSync('.cache/coatlight',[],{stdio:'inherit'})
const light=readFileSync('.cache/transmittance.bin')
const packed=deflateSync(light,{level:9})
let offset=0
for(const k of Object.keys(kinds)){
   const n=kinds[k].amount
   const stats=[0,1].map(j=>{
     const v=Array.from({length:n},(_,i)=>light[4*(offset+i)+j]).sort((a,b)=>a-b)
     return [.02,.15,.25,.5,.75,.9,.98].map(f=>v[Math.floor(f*n)])
   })
   console.log(k,n,JSON.stringify(stats));offset+=n
}
if(light.length!==offset*4)throw Error('short bake')
writeFileSync('media/models/coat.zz',packed)
console.log('Transfer bytes',packed.byteLength)
