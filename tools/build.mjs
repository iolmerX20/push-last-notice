import {build,transform} from 'esbuild'
import {createHash} from 'node:crypto'
import {extname} from 'node:path'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const checksum=data=>createHash('sha256').update(data).digest('hex')
const types={'webp':'image/webp','mp3':'audio/mpeg','mp4':'video/mp4','woff2':'font/woff2','glb':'model/gltf-binary','hdr':'application/octet-stream','zz':'application/octet-stream'}
const assets={},media={}
let css=await fs.readFile('src/main.css','utf8')
for(const file of (await fs.readdir('media',{recursive:true})).sort()){
 const mime=types[extname(file).slice(1)]
 if(!mime)continue
 const data=await fs.readFile('media/'+file)
 const uri='data:'+mime+';base64,'+data.toString('base64')
 media[file]={bytes:data.length,sha256:checksum(data)}
 if(file.startsWith('fonts/')){
    assert(css.includes('../media/'+file),'unreferenced '+file)
    css=css.replaceAll('../media/'+file,()=>uri)
 }else assets[file]=uri
}
let compiled=await build({entryPoints:['src/app.js'],bundle:true,minify:true,write:false,legalComments:'inline',format:'iife',charset:'utf8',define:{'import.meta.env.DEV':'false'},target:['chrome104','safari16','firefox106'],supported:{'inline-script':true}})
const js=compiled.outputFiles[0].text
const styles=(await transform(css,{loader:'css',minify:true,charset:'utf8',target:['chrome104','safari16','firefox106']})).code
assert.ok(!js.includes('</script>')&&!js.includes('window.shift=')&&!styles.includes('../media/'))
let notices=''
for(const file of (await fs.readdir('licenses')).filter(n=>n.endsWith('.txt')).sort()){
 notices+='\n----- '+file+' -----\n'+await fs.readFile('licenses/'+file,'utf8')+'\n'
}
assert(!notices.includes('</script>'))
const html=(await fs.readFile('index.html','utf8'))
  .replace('<link rel="stylesheet" href="./src/main.css">',()=>'<style>'+styles+'</style>')
  .replace('<script type="module" src="./src/app.js"></script>',()=>'<script type="text/plain" id="credits">'+notices+'</script>\n<script>window.PUSH_FILES='+JSON.stringify(assets)+'</script>\n<script>'+js+'</script>')
assert(!html.match(/<script[^>]+ src=|<link rel="stylesheet"/))
const file='dist/ПУШ.html'
await fs.mkdir('dist',{recursive:true})
await fs.mkdir('.cache',{recursive:true})
await fs.writeFile('.cache/push.html',html)
await fs.rename('.cache/push.html',file).catch(async e=>{if(e.code!=='EXDEV')throw e;await fs.writeFile(file,html);await fs.unlink('.cache/push.html')})
const {size}=await fs.stat(file),digest=checksum(html)
await fs.mkdir('qa',{recursive:true})
await fs.writeFile('qa/build.json',JSON.stringify({file,bytes:size,sha256:digest,media},null,2)+'\n')
console.log(file,Math.round(size/104857.6)/10+' MiB, '+Object.keys(media).length+' embedded resources, sha256',digest)

