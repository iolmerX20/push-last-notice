import fs from 'node:fs/promises'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
export const encoder=process.env.FFMPEG||(await fs.readFile('.cache/ffmpeg-path','utf-8').catch(()=> 'ffmpeg')).trim()
export async function video(file,options={}){
 const {fps=30,crf=20,preset='medium',audio=null,scale='',filter=''}=options
 await fs.mkdir(path.dirname(file),{recursive:true})
 const vf=[scale&&'scale='+scale+':flags=lanczos',filter].filter(Boolean).join(',')
 const ff=spawn(encoder,['-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-r',String(fps),'-i','pipe:0',...(audio?['-i',audio,'-c:a','aac','-b:a','224k','-shortest']:['-an']),
   ...vf?['-vf',vf]:[],'-vcodec','libx264','-preset',preset,'-crf',String(crf),'-pix_fmt','yuv420p','-movflags','+faststart',file],
   {stdio:['pipe','ignore','inherit']})
 const done=once(ff,'exit')
 return {async stop(){if(ff.exitCode!==null||ff.signalCode)return;ff.stdin.destroy();ff.kill();await done},async put(buf){if(!ff.stdin.write(buf))await once(ff.stdin,'drain')},async end(){ff.stdin.end();const [code]=await done;if(code)throw new Error('ffmpeg '+code)}}
}

