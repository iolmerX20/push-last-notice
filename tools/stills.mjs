// Play the same inputs as the movie at 60 Hz. Copy full-resolution
// JPEGs unaltered. "-ui" includes the actual browser HUD and menu layer.
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const picks=[
 ['Входящий','incoming',213,false],
 ['На крыше','roof',100,true],
 ['Выбор сотрудника','lineup',105,true],
 ['Инкассация','counter',123,true],
 ['Ложная цель','paper',154,true],
 ['Вклад','return',76,true],
 ['Рассылка','fan',70,true],
 ['Колокол','bell',276,false],
 ['Пробуждение эха','bell',337,false],
 ['Повторная отправка','bell',641,true],
 ['Ловушка','collision',173,true],
 ['Пуш сбит с лап','collision',330,true]
]
const dir='dist/Кадры'
const game=JSON.parse(await readFile('qa/build.json'))
const shots={}
for(const [,clip,i] of picks)(shots[clip]??=[]).push(i)
const options={w:1920,h:1080,q:4,folder:'qa/tmp/courtyard',shots}
if(!process.argv.includes('--copy')){
 execFileSync(process.execPath,['tools/gallery.mjs',JSON.stringify(options)],{stdio:'inherit'})
}
await mkdir(dir,{recursive:true})
const report={source:game.sha256,width:options.w,height:options.h,frames:[]}
for(const [i,[title,scene,key,hud]] of picks.entries()){
 const name=String(i+1).padStart(2,'0')+' — '+title+'.jpg'
 const src=options.folder+'/'+scene+'-'+key+(hud?'-ui':'')+'.jpg'
 const img=await readFile(src)
 const {width,height}=await sharp(img).metadata()
 assert.equal(width,options.w);assert.equal(height,options.h)
 await writeFile(dir+'/'+name,img)
 const sha256=createHash('sha256').update(img).digest('hex')
 report.frames.push({name,scene,key,hud,sha256,bytes:img.length})
 console.log(name,Math.round(img.length/1024)+' KiB')
}
await writeFile('qa/stills.json',JSON.stringify(report,null,2)+'\n')
