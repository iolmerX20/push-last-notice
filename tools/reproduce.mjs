// Install into an empty scratch folder and compare the HTML byte for byte.
import {unzipSync} from 'fflate'
import {readFile,writeFile,mkdtemp,mkdir,rm} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {resolve,dirname,join,sep} from 'node:path'
import assert from 'node:assert/strict'
const from=process.argv.includes('--draft')?'.cache/sources.zip':'dist/ПУШ — исходники.zip'
const data=unzipSync(await readFile(from))
await mkdir('.cache',{recursive:true})
const root=await mkdtemp(resolve('.cache','repro-'))
const dest=join(root,'PUSH')
try{
 for(const [name,bytes] of Object.entries(data)){
    const file=resolve(root,name)
    assert(file.startsWith(dest+sep))
    await mkdir(dirname(file),{recursive:true})
    await writeFile(file,bytes)
 }
 const run=(...args)=>execFileSync('npm',args,{cwd:dest,stdio:'inherit'})
 const opts=['ci','--no-fund','--no-audit']
 if(process.argv.includes('--offline'))opts.push('--offline')
 run(...opts)
 run('test')
 run('run','build')
 const original=await readFile('dist/ПУШ.html')
 const next=await readFile(join(dest,'dist','ПУШ.html'))
 assert(original.equals(next),'rebuild differs')
 console.log('IDENTICAL',next.length,createHash('sha256').update(next).digest('hex'))
}finally{
 await rm(root,{recursive:true,force:true})
}
