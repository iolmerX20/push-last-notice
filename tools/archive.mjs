// Keep sources independent of the platform binaries, captures, HTML bundle
// and working caches. The already-baked assets are sufficient for npm run build.
import {zipSync,unzipSync} from 'fflate'
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const draft=process.argv.includes('--draft')
const flags=await readFile('qa/build.json','utf8').then(JSON.parse)
const game=await readFile(flags.file)
assert.equal(digest(game),flags.sha256,'rebuild the HTML')
const all=['.gitignore','package.json','package-lock.json','index.html','study.html','duel.html','vite.config.mjs','README.md']
const reports=new Set([
  'README.md','build.json','chrome-offline.json','webkit-offline.json','chrome-release-wins.json','webkit-release-wins.json',
  'trials.json','reaction.json','hdr.json','film.json','film-check.json','pipeline-chrome.json','pipeline-webkit.json','behaviour.json',
  'bench-auto-final.json','bench-high-final.json','bench-ultra-final.json','pose.json','interlude.json','sizes.json','restart.json','probe.json','ldr.json','device-clock.json','audio.json','recovery.json','choices.json','stills.json'
])
for(const dir of ['design','art','licenses','src','media','test','tools','qa']){
 const names=await readdir(dir,{recursive:dir!=='qa'})
 for(const file of names){
   if(file.includes('..')||file.startsWith('.')||file.includes('/.')||file.includes('__pycache__')||file.endsWith('.pyc'))continue
   if(dir==='qa'&&!reports.has(file))continue
   if(!/\.[a-zA-Z0-9]+$/.test(file.split('/').at(-1))||/\.blend[0-9]+$/.test(file))continue
   all.push(dir+'/'+file)
 }
}
if(!draft){
 for(const name of reports){
    assert(all.includes('qa/'+name),name+' is missing')
 }
 for(const file of all.filter(k=>/^qa\/(chrome|webkit)-(release-wins|offline)\.json$/.test(k))){
    const results=JSON.parse(await readFile(file,'utf8'))
    assert.equal(results.sha256,flags.sha256,'outdated check '+file)
 }
 const timing=JSON.parse(await readFile('qa/reaction.json','utf8'))
 assert.equal(timing.groups.length,6)
 for(const g of timing.groups){
   assert(g.samples>0&&g.delays.filter(d=>d.ms<=600).every(d=>d.openSide===g.samples))
 }
 const movie=JSON.parse(await readFile('qa/film.json','utf8'))
 assert.equal(movie.sha256,digest(await readFile('dist/ПУШ — фрагменты игры.mp4')))
 const verify=JSON.parse(await readFile('qa/film-check.json','utf8'))
 assert.equal(verify.sha256,movie.sha256)
 const input=JSON.parse(await readFile('qa/behaviour.json','utf8'))
 const restart=JSON.parse(await readFile('qa/restart.json','utf8'))
 const probes=JSON.parse(await readFile('qa/probe.json','utf8'))
 const ldr=JSON.parse(await readFile('qa/ldr.json','utf8'))
 const radiance=digest(await readFile('art/dusk.hdr'))
 for(const profile of ['auto','high','ultra']){
    const report=JSON.parse(await readFile('qa/bench-'+profile+'-final.json','utf8'))
    assert.equal(report.sink,'virtual')
    for(const run of report.tests){
       assert(!run.audioStalled&&Math.abs(run.audioElapsed-run.sec)<.75)
       assert.equal(run.track,run.phase===2?'echo':'snow')
    }
 }
 for(const engine of ['chrome','webkit']){
   assert.equal(input[engine].sha256,flags.sha256)
   assert.equal(ldr[engine].sha256,flags.sha256)
   assert.equal(ldr[engine].gl,0)
   assert.equal(probes[engine].source,radiance)
   assert.equal(probes[engine].output,flags.media['sky/dusk.zz'].sha256)
   assert.equal(restart[engine].sha256,flags.sha256)
   assert.equal(restart[engine].cycles.length,10)
   for(const c of restart[engine].cycles.slice(3))assert.deepEqual(c.live,restart[engine].cycles[2].live)
   assert.equal(verify[engine].frames.length,movie.clips.reduce((n,k)=>n+k.keys.length,0))
 }
 const recovery=JSON.parse(await readFile('qa/recovery.json','utf8'))
 assert.equal(recovery.sha256,flags.sha256)
 assert.ok(recovery.warning&&recovery.automaticResume&&recovery.retry&&recovery.muteAndResume)
 const audio=JSON.parse(await readFile('qa/audio.json','utf8'))
 for(const profile of Object.values(audio))assert.equal(profile.sha256,flags.sha256)
 const plates=JSON.parse(await readFile('qa/stills.json','utf8'))
 assert.equal(plates.source,flags.sha256)
 for(const frame of plates.frames)assert.equal(frame.sha256,digest(await readFile('dist/Кадры/'+frame.name)))
 const choices=JSON.parse(await readFile('qa/choices.json','utf8'))
 assert.equal(choices.length,3)
 for(const track of choices)assert.equal(flags.media[track.file.slice(6)].sha256,track.sha256)
}
const files={},evidence={}
const stamp=new Date(2026,11,17,12,0,0)
for(const file of all.sort()){
 const bytes=await readFile(file)
 const compressed=/\.(png|webp|mp3|mp4|woff2|zz|hdr)$/.test(file)
 if(/\.(js|mjs|css|md|txt|json|html|cpp|sh|py)$/.test(file)){
    assert(!/\/Users\/[A-Za-z0-9_.-]+\//.test(bytes.toString('utf8')),file+' contains a local path')
 }
 const key='PUSH/'+file
 files[key]=[bytes,{level:compressed?0:7,mtime:stamp}]
 evidence[key]=digest(bytes)
 if(file.startsWith('media/'))assert.equal(flags.media[file.slice(6)]?.sha256,evidence[key],file)
}
const zip=zipSync(files),check=unzipSync(zip)
assert.equal(Object.keys(check).length,all.length)
for(const [path,hash] of Object.entries(evidence))assert.equal(digest(check[path]),hash,path)
const name=draft?'.cache/sources.zip':'dist/ПУШ — исходники.zip'
await mkdir('.cache',{recursive:true})
await writeFile(name,zip)
console.log(name,zip.length,'bytes',all.length,'files',digest(zip))
