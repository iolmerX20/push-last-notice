import {CAST,MAX_HP} from './cast.js'
import {random,PI,TAU,sin,cos,ease,clamp} from './math.js'
import {url} from './media.js'

export const $=sel=>document.querySelector(sel)
export const $$=sel=>[...document.querySelectorAll(sel)]
export const node=id=>document.getElementById(id)
export function clock(seconds){
 const t=Math.floor(seconds)
 return Math.floor(t/60).toString().padStart(2,'0')+':'+(t%60).toString().padStart(2,'0')
}
// A dry brush mask, built from bundles of bristle impressions on paper.
// It remains independent of text length, browser scale and button state.
function brush(){
 const canvas=document.createElement('canvas'),s=canvas.width=1080,h=canvas.height=212
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const r=random(934784)
 for(let i=0;i<420;i++){
   let f=r(),y=21+f*165
   let tip=1-ease(Math.abs(f-.5),.37,.5)
   let x=Math.pow(r(),2)*135+39*(1-tip)+14,t=s-34-102*r()**2
   ctx.beginPath();ctx.moveTo(x,y+17*(f-.5)+r()*11)
   ctx.bezierCurveTo(202,y-21*r()+11,733,y+(r()-.5)*16,t,y-15+19*r())
   ctx.lineWidth=.85+5.25*r()
   ctx.strokeStyle='rgba(255,255,255,'+(.177+.817*r())+')';ctx.stroke()
 }
 for(let i=0;i<2400;i++){
   const x=r()*s,y=r()*h
   if(x>161&&x<s-169&&y>35&&y<h-39)continue
   ctx.fillStyle='rgba(255,255,255,'+(.288+.712*r())+')'
   ctx.fillRect(x,y,1+r()*5,r()*2.15)
 }
 const pixels=ctx.getImageData(0,0,s,h)
 for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]*(1-.236*r()**4)
 ctx.putImageData(pixels,0,0)
 return canvas.toDataURL()
}
function w(x,d=0){return x.toFixed(d)}
function set(id,t){const o=node(id);if(o.textContent!==t)o.textContent=t}
function updateBar(el,value,cap){
  if(el.amount===value&&el.max===cap)return
  el.style.setProperty('--ratio',w(clamp(value/cap),5))
  if(cap!==el.max)el.setAttribute('aria-valuemax',w(cap))
  if(Math.round(el.amount)!==Math.round(value))el.setAttribute('aria-valuenow',w(value))
  el.amount=value;el.max=cap
}
const controls=[
  'Удерживай E для блока. Подними щит в последние 0,25 с и ударь ПКМ. При пустой выносливости Пуш пробьёт защиту.',
  'Нажми E с направлением, пока Пуш не прижал уши. Двойник свяжет лапы на 1,5 с. Заходи со спины. Повторно навык доступен через 10 с.',
  'Попадания с расстояния до 8 м ставят печати. Нажми E, чтобы вернуть их. Три печати прервут замах или прыжок. На возврат нужно 0,6 с.'
]
export class UI{
 constructor(){
   this.mode='load';this.showId=-1
   const css=document.documentElement.style
   css.setProperty('--streak','url("'+brush()+'")')
   this.icons=new Image()
   this.icons.src=url('interface/hud.webp')
   css.setProperty('--icons','url("'+this.icons.src+'")')
   node('title').src=url('interface/title.webp')
   const stars=node('stars')
   for(let j=0;j<5;j++){
     const star=document.createElement('button')
     star.setAttribute('aria-label',(j+1)+' из 5');star.dataset.stars=j+1
     star.innerHTML='<svg><use href="#star"/></svg>'
     star.onmouseenter=star.onfocus=()=>{if(!this.voted)this.highlight(j+1)}
     stars.append(star)
   }
   this.stars=$$('#stars button')
   stars.onmouseleave=()=>{if(!this.voted)this.highlight(0)}
   this.bars=['boss-hp','hero-hp','stamina'].map(node)
   this.sips=$$('#sips i');this.beads=$$('#beads i');this.medal=node('medal')
   this.note=node('action-note')
   this.keys=node('keys')
   this.positions=$$('.lineup button')
 }
 progress(t){
   $('#progress span').style.transform='scaleX('+t+')'
   node('progress').setAttribute('aria-valuenow',w(100*t))
 }
 show(view){
   const el=node(view)
   if(this.mode==='choose'&&view!=='choose')node('preview').pause()
   for(const scene of $$('.scene'))scene.hidden=scene!==el
   document.body.dataset.view=view
   node('sound').hidden=!['intro','choose'].includes(view)
   if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
   if(view==='intro')node('intro').classList.remove('waking')
   if(view==='won'){
     this.voted=0;this.nextCount=0;this.count=0
     for(let star of this.stars){star.disabled=false;star.className=''}
     node('receipt').hidden=true
   }
   this.mode=view
 }
 updateOptions({mute,shake,quality}){
    set('level',['Производительность','Баланс','Высокая','Авто','Ультра'][quality])
    set('motion',shake?'Вкл':'Выкл')
    set('audio',mute?'Выкл':'Вкл')
    set('size',document.fullscreenElement?'Вкл':'Выкл')
    node('sound').setAttribute('aria-label',mute?'Включить звук':'Выключить звук')
    node('sound').title=(mute?'Включить звук':'Выключить звук')+' · M'
    $('#speaker use').setAttribute('href',mute?'#silence':'#music')
    $('[data-action=fullscreen]').hidden=!document.fullscreenEnabled
 }
 select(id,wins){
   const c=CAST[id]
   this.positions.forEach((b,i)=>{
     b.setAttribute('aria-pressed',String(i===id))
     b.setAttribute('aria-label',CAST[i].name+(wins[i]?' · Смена закрыта':''))
     if(wins[i]&&!b.querySelector('svg'))b.insertAdjacentHTML('beforeend','<svg class="crest" aria-hidden="true"><use href="#seal"/></svg>')
   })
   set('job',c.job);set('who',c.name);set('arm',c.weapon);set('motto',c.motto);set('power',c.skill);set('skill-tip',c.tip)
   const video=node('preview')
   video.muted=true
   if(this.showId!==id){
     this.showId=id
     video.src=url('interface/'+['vera','yan','maya'][id]+'.mp4')
     for(const el of [node('details'),$('.ability')]){
       el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap')
     }
   }else if(video.paused)video.currentTime=0
   video.play().catch(()=>{})
 }
 begin(h){
   this.medal.dataset.kind=h.id
   set('ability-name',h.c.skill)
   set('pause-skill',h.c.skill)
   this.hintEnd=4.52;this.noteEnd=-1;this.beads[0].parentNode.hidden=h.id!==2
   this.beads.forEach(b=>b.classList.remove('full'))
   node('second').classList.remove('reveal')
   node('enemy').classList.remove('changed')
   this.keys.hidden=false;this.keys.style.opacity=1
   this.note.textContent='';this.note.classList.remove('lit')
   const panel=node('fight')
   panel.classList.remove('tired')
   this.tired=0
   for(const el of this.bars){
     el.style.setProperty('--ratio',1);el.amount=null;el.max=0
   }
 }
 alert(text,time,duration=1.45){
   this.noteEnd=time+duration
   this.note.textContent=text;this.note.classList.add('lit')
   // A skill notification occupies the tip's exact slot, even on its first frame.
   this.hintEnd=-1;this.keys.hidden=true
 }
 event(e,f){
   switch(e.type){
    case 'tired':
     if(this.tired<f.time){
       node('fight').classList.remove('tired');void node('stamina').offsetWidth
       node('fight').classList.add('tired')
       this.tired=f.time+.411
     }
     break
    case 'shatter':this.alert('Защита пробита',f.time);break
    case 'parry':this.alert('Заряд готов  ·  ПКМ',f.time,1.66);break
    case 'seal':if(e.count===3)this.alert('Три печати  ·  E',f.time,1.36);break
    case 'bell':node('enemy').classList.add('changed');node('second').classList.add('reveal');break
    case 'flip':this.alert('Пуш сбит с лап',f.time,1.44);break
    case 'bind':this.alert('Пуш связан',f.time,1.15);break
    case 'dazed':this.alert('Пуш оглушён',f.time,1.15);break
   }
 }
 hud(f){
   const {h,b}=f
   updateBar(this.bars[0],b.hp,MAX_HP)
   updateBar(this.bars[1],h.hp,h.c.hp)
   updateBar(this.bars[2],h.sp,100)
   this.bars[1].classList.toggle('danger',h.hp<h.c.hp*.26)
   this.sips.forEach((el,i)=>el.classList.toggle('full',i<h.coffee))
   node('coffee').classList.toggle('empty',!h.coffee)
   if(this.tired&&this.tired<=f.time){
     node('fight').classList.remove('tired');this.tired=0
   }
   const active=h.id===0?h.charge:h.id===1?!!f.decoy:h.seals===3
   this.medal.classList.toggle('charged',active)
   this.medal.classList.toggle('wait',!active&&(h.cd>0||h.shieldLock>0||h.id===2&&!h.seals))
   if(h.id===2)this.beads.forEach((el,i)=>el.classList.toggle('full',i<h.seals))
   const text=h.id===0?(h.shieldLock?'Защита пробита':h.charge?'Тяжёлый удар':h.guard?'Блок':'Удерживать'):
    h.id===1?(h.cd>0?Math.ceil(h.cd)+' с':'Готово'):''
   set('cooldown-text',text)
   const v=h.id===1?100-h.cd*10:100
   if(v!==this.wait){
     node('cooldown').style.setProperty('--wait',w(v,2)+'%')
     this.wait=v
   }
   this.keys.style.opacity=f.time<this.hintEnd?1:0
   if(f.time>this.noteEnd)this.note.classList.remove('lit')
   if(b.rung&&b.state!=='bell'&&f.echoCount>0)node('second').classList.remove('reveal')
 }
 pause(f){
   set('phase-label',f.phase===1?'Доставка':'Повторная отправка')
   set('pause-tip',f.phase===2?'Эхо пройдёт по светящейся борозде через две секунды. Встань на след, дождись фиксации тени и перекатись поперёк, чтобы подставить Пуша.':controls[f.h.id])
   this.show('pause')
 }
 highlight(n){this.stars.forEach((b,i)=>b.classList.toggle('lit',i<n))}
 vote(n,f){
   if(this.voted)return
   this.voted=n;this.highlight(n);f.ratedAt=f.endT
   this.stars.forEach(b=>b.disabled=true)
 }
 rating(f,tries,sound){
   if(!this.voted||this.count===6)return
   let t=f.endT-f.ratedAt
   if(t>.174+this.count*.298){
      if(this.count<5){
        const index=this.count,star=this.stars[index]
        star.classList.add('added')
        this.count++
        sound?.star(index,this.count>this.voted)
      }else{
        this.count++
        set('elapsed',clock(f.time));set('attempts',String(tries))
        node('receipt').hidden=false
      }
   }
 }
}

