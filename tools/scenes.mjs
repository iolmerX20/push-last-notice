// Replays originate in the game simulation. Apart from the title/selection
// scenes, every frame is indexed into an ordinary 60 Hz input recording.
// First-person inputs are the eight directions, hold shield, and action types.
import {attempt} from './balance.mjs'
const seeds=[15871,71249,54982]
export const tapes=()=>seeds.map((seed,id)=>{
 const {inputs,markers}=attempt(id,seed,{hz:60,trap:true,detail:false,error:.061,tape:true})
 return {id,seed,inputs,markers}
})
// [first game frame, last (exclusive), in/out for a half-speed accent]
export const scenes=[
  {name:'roof',duration:5.8},
  {name:'lineup',duration:6.6},
  {name:'incoming',id:2,manual:true,cut:[0,213,167,196]},
  {name:'counter',id:0,cut:[94,335,182,208]},
  {name:'paper',id:1,cut:[59,293,179,199]},
  {name:'fan',id:1,cut:[504,660]},
  {name:'return',id:2,cut:[409,635,523,588]},
  {name:'pair',id:0,cut:[642,855]},
  {name:'bell',id:0,cut:[5978,6622,6196,6241]},
  {name:'collision',id:0,cut:[6938,7323,7149,7189]},
  {name:'close',duration:3.86}
]
export function layout(fps=30,boards=scenes){
 let offset=0
 return boards.map(s=>{
   const [start,end,from=0,to=0]=s.cut||[0,0]
   const n=Math.round(fps*(s.duration||(end-start+to-from)/60))
   const schedule=Array.from({length:n},(_,i)=>{
      const frame=i*60/fps
      if(!s.cut)return i/fps
      let f=start+frame
      if(f>from)f-=Math.min(to-from,(f-from)/2)
      return Math.round(Math.min(end-1,f))
   })
   const board={...s,n,offset,schedule}
   offset+=n
   return board
 })
}
