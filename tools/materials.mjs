// Offline processing only. Source scans and lighting by Poly Haven, CC0.
// https://polyhaven.com/license
import fs from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const exec=promisify(execFile);
const get=async(url,path,hash)=>{
  for(let tries=0;tries<3;tries++){
    try {
      if(tries || !await fs.stat(path).catch(()=>false))await exec('curl',['--max-time','90','--silent','--show-error','--fail','--location','-A','Push-last-notice/1.0 (local game asset prep)',url,'-o',path]);
      const buf=await fs.readFile(path);
      if(hash&&createHash('md5').update(buf).digest('hex')!==hash)throw Error('wrong digest');
      return buf;
    } catch(e){if(tries===2)throw e;}
  }
};
const scans={
  tracks:['snow_03',2048,'hd'],snow:['snow_01',2048,'hd'], powder:['snow_02',1024,'hd'], flagstone:['stone_tiles_02',2048,'hd'],
  wall:['japanese_stone_wall',1024,'d'], red:['red_plaster_weathered',1024,'d'],
  rock:['rock_wall_02',1024,'d'], wood:['rough_wood',1024,'d'], bark:['japanese_cedar_bark',1024,'d'],
  iron:['rusty_metal_03',1024,'d'],hide:['brown_leather',1024,'d'],silk:['quatrefoil_jacquard_fabric',1024,'d'], 
  ice:['snow_floor',1024,'hd'],env:['snow_field',1024,'env']
};
await fs.mkdir('.cache',{recursive:true});await fs.mkdir('media/surface',{recursive:true}); await fs.mkdir('media/sky',{recursive:true});
await sharp('art/pine.png').resize(768).webp({quality:87,alphaQuality:96}).toFile('media/sky/pine.webp');
await sharp('art/range.png').webp({quality:95}).toFile('media/sky/range.webp');
const scan=async([name,[id,sz,kind]])=>{
 const path='.cache/'+id+'.json', info=JSON.parse(await get('https://api.polyhaven.com/files/'+id,path));
 const fetchMap=async(k,ext='jpg')=>{let rec=info[k]?.[sz/1024+'k']?.[ext];if(!rec)throw Error(id+' missing '+k);return get(rec.url,'.cache/'+rec.url.split('/').pop(),rec.md5)};
 if(kind==='env'){return fs.writeFile('art/dusk.hdr',await fetchMap('hdri','hdr'));}
 const base='media/surface/'+name;
 let color=sharp(await fetchMap('Diffuse')).resize(sz,sz);
 const rgb=await color.removeAlpha().toColourspace('srgb').raw().toBuffer();
 const mean=[0,0,0],lo=[255,255,255],hi=[0,0,0];
 for(let i=0;i<rgb.length;i++){mean[i%3]+=rgb[i]/sz/sz;lo[i%3]=Math.min(lo[i%3],rgb[i]);hi[i%3]=Math.max(hi[i%3],rgb[i]);}
 await color.webp({quality:sz===2048?90:84}).toFile(base+'.webp');
 const normals=sharp(await fetchMap('nor_gl')).resize(sz,sz).removeAlpha();
 if(kind.includes('h')){
   const disp=await sharp(await fetchMap('Displacement')).resize(sz,sz).greyscale().raw().toBuffer();
   let data=await normals.raw().toBuffer();
   let avg=0;
   for(let p=0;p<disp.length;p++){data[3*p+2]=disp[p];avg+=disp[p]/disp.length;}
   console.log(id, 'mean height',avg);
   await sharp(data,{raw:{width:sz,height:sz,channels:3}}).webp({quality:94,smartSubsample:true}).toFile(base+'-nh.webp');
 }else await normals.webp({quality:89,smartSubsample:true}).toFile(base+'-n.webp');
 console.log(id,name,'mean', mean.map(Math.round),'min',lo,'max',hi);
};
const queue=Object.entries(scans).filter(([k])=>!process.argv[2]||process.argv[2]===k);
async function worker(){while(queue.length)try{await scan(queue.shift())} catch(e){console.error(e.message);process.exitCode=1;}}
await Promise.all([worker(),worker(),worker()]);

