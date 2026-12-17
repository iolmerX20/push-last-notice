import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import sharp from 'sharp'
import {kinds} from '../src/groom.js'

test('Six Blender assets are self-contained indexed meshes with finite positions and in-range indices',async()=>{
 const sizes={Bell:34264,Mace:5280,Shard:2136,Staff:9280,Vault:16612,Wheel:3868}
 for(const [name,faces] of Object.entries(sizes)){
    const data=await fs.readFile('media/models/'+name+'.glb')
    assert.equal(data.readUInt32LE(0),0x46546c67)
    assert.equal(data.readUInt32LE(4),2)
    assert.equal(data.readUInt32LE(8),data.length)
    const end=data.readUInt32LE(12)+20
    const gltf=JSON.parse(data.subarray(20,end).toString())
    assert.equal(gltf.asset.version,'2.0')
    assert(!gltf.buffers.some(o=>o.uri))
    const base=end+8
    const values=(id,n)=>{
      const a=gltf.accessors[id],v=gltf.bufferViews[a.bufferView]
      const type={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
      assert.ok(!v.byteStride||v.byteStride===n*type.BYTES_PER_ELEMENT)
      assert.ok(a.count*n*type.BYTES_PER_ELEMENT+(a.byteOffset||0)<=v.byteLength)
      return new type(data.buffer,data.byteOffset+base+(v.byteOffset||0)+(a.byteOffset||0),n*a.count)
    }
    let count=0
    for(const s of gltf.meshes.flatMap(m=>m.primitives)){
      const pos=values(s.attributes.POSITION,3),n=values(s.attributes.NORMAL,3),ids=values(s.indices,1)
      assert(pos.every(Number.isFinite)&&n.every(Number.isFinite))
      assert.equal(pos.length,n.length)
      assert(ids.every(i=>i<pos.length/3))
      count+=ids.length/3
    }
    assert.equal(count,faces,name)
 }
})
test('Light fields cover the courtyard and all guide strands',async()=>{
 const sky=inflateSync(await fs.readFile('media/sky/skyfield.zz'))
 assert.equal(sky.length,288*96*288)
 assert.ok(sky.includes(255)&&sky.includes(0))
 const fur=inflateSync(await fs.readFile('media/models/coat.zz'))
 let offset=0
 for(const {amount} of Object.values(kinds)){
    const samples=fur.subarray(offset,offset+amount*4)
    const sum=[0,0]
    for(let i=0;i<samples.length;i+=4){sum[0]+=samples[i];sum[1]+=samples[i+1]}
    assert.ok(sum[0]>0&&sum[1]>sum[0])
    offset+=4*amount
 }
 assert.equal(offset,fur.length)
})
test('Every scanned surface has a normal map with matching dimensions',async()=>{
 for(const id of ['snow','powder','tracks','flagstone','ice','red','rock','wall','bark','wood','iron','hide','silk']){
    const suffix=['snow','powder','tracks','flagstone','ice'].includes(id)?'-nh':'-n'
    const [a,b]=await Promise.all(['',suffix].map(tag=>sharp('media/surface/'+id+tag+'.webp').metadata()))
    assert.equal(a.width,b.width);assert.equal(a.height,b.height)
    assert.equal(a.format,'webp');assert(a.width>=1024&&a.height>=1024)
    assert(b.channels>=3)
 }
})
test('Latin and Cyrillic font subsets match their published WOFF2 files',async()=>{
 const css=await fs.readFile('src/main.css','utf8')
 for(const name of await fs.readdir('media/fonts')){
   if(!name.endsWith('.woff2'))continue
   assert(css.includes('../media/fonts/'+name))
   const [,family,weight,lang]=name.match(/^(.+)-(\d+)-(\w+)\.woff2$/)
   const file='node_modules/@fontsource/'+family+'/files/'+family+'-'+lang+'-'+weight+'-normal.woff2'
   const local=await fs.readFile('media/fonts/'+name)
   assert.equal(local.toString('ascii',0,4),'wOF2')
   assert(local.equals(await fs.readFile(file)),name)
 }
})

test('The prefiltered sky has finite half-float illumination across eleven roughness levels',async()=>{
 const {skyProbe,width,height}=await import('../src/probe.js')
 const {DataUtils,HalfFloatType,CubeUVReflectionMapping,LinearFilter}=await import('three')
 const sky=skyProbe(await fs.readFile('media/sky/dusk.zz'))
 assert.equal(sky.type,HalfFloatType)
 assert.equal(sky.mapping,CubeUVReflectionMapping)
 assert.equal(sky.flipY,false)
 assert.equal(sky.generateMipmaps,false)
 assert.equal(sky.minFilter,LinearFilter)
 assert.equal(width,768);assert.equal(height,1024)
 const {data}=sky.image
 assert.equal(data.length,width*height*4)
 let amount=0,peak=0
 for(let i=0;i<data.length;i+=4){
    if(data[i+3])amount++
    for(let k=0;k<3;k++){
      const n=DataUtils.fromHalfFloat(data[i+k])
      assert(n>=0&&Number.isFinite(n))
      peak=Math.max(peak,n)
    }
 }
 assert.equal(amount,6*(256**2+128**2+64**2+32**2+7*16**2))
 assert.ok(peak>1)
 sky.dispose()
})
