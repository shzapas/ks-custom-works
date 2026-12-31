import {ease,preload,direct} from './engine.mjs'
import {path,stream,timeline} from './journey.mjs'
import {camera} from './route.mjs'
import {shot} from './shots.mjs'
import {adaptive} from './runtime.mjs'
const $=s=>document.querySelector(s)
const host=$('#film'),canvas=$('canvas'),copy=$('.copy'),caption=$('.caption'),mode=$('.mode select')
const titles=['Мастерская','Пробуждение','Оптика','За стеклом','Вдоль днища','Двигатель','Механизм','Коллектор','Выпуск','Линия кузова','Готовый автомобиль','Выезд']
const stops=titles.map((_,i)=>i===0?0:i===11?.987:(i+.5)/12)
const end=document.createElement('div')
end.className='endmark'
end.append($('.brand').cloneNode(true),$('.book').cloneNode(true))
$('.screen').append(end)
const debug=document.createElement('output')
debug.className='debug'
if(location.search.includes('debug=1'))$('.screen').append(debug)
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let scene=-1,car,player,atlas,revision=0
function jump(i){
  scrollTo({top:i===12?host.offsetHeight:stops[i]*(host.offsetHeight-canvas.clientHeight),behavior:reduce.matches?'instant':'smooth'})
}
titles.forEach((title,i)=>{
  const button=document.createElement('button')
  button.ariaLabel=title;button.onclick=()=>jump(i)
  $('.track').append(button)
})
$('.down').onclick=()=>jump(scene+1)
function header(){document.body.classList.toggle('past',scrollY>host.offsetHeight-canvas.clientHeight+1)}
addEventListener('scroll',header,{passive:true})
header()
function labels(p){
  const {index:i,t}=timeline(p)
  if(scene!==i){
    scene=i
    $('.chapter b').textContent=String(i+1).padStart(2,'0')
    $('.chapter strong').textContent=titles[i]
    document.querySelectorAll('.track button').forEach((b,j)=>b.setAttribute('aria-current',j===i))
    const [label='',link='']={
      2:['Оптика','Полировка и восстановление оптики'],
      4:['Технический разрез','Комплексная шумоизоляция'],
      5:['Двигатель • художественная модель'],
      6:['Механика • художественная модель'],
      9:['Кузов','Ремонт вмятин'],
      10:['Покрытие','Покраска автомобиля в круг']
    }[i]||[]
    $('.caption .label').textContent=label
    $('.caption a').textContent=link
    caption.style.display=label?'block':'none'
  }
  copy.style.opacity=1-ease(.25,1,p*12)
  caption.style.opacity=ease(0,.24,t)*(1-ease(.81,1,t))
  end.style.visibility=p>.983?'visible':'hidden'
  end.style.opacity=ease(.983,.996,p)
}
function render(c,w,h,p,intro){
  if(!car)return
  if(!player)p=0
  if(p>.25&&!assets.bank.side){
    const limit=assets.bank.garage?8.82:assets.bank.exhaust?7.73:assets.bank.engine?6.77:assets.bank.floor?4.65:3.01
    p=Math.min(p,limit/12)
  }
  labels(p)
  const position=path(camera,p)
  host.dataset.detail='full'
  if(debug.isConnected)debug.textContent='XYZ '+position.map(x=>x.toFixed(2)).join(' / ')+' m · '+(p*100).toFixed(2)+'% · '+host.dataset.quality
  shot(c,w,h,p*12,intro,assets.bank,player,position)
}
const director=direct(host,canvas,render)
const assets=stream(['floor','engine','exhaust','rear','garage','side'],director.request)
const query=new URLSearchParams(location.search).get('quality')
if(['ultra','balanced','lite'].includes(query))mode.value=query
async function start(){
  const rev=++revision
  if(!car)return
  if(reduce.matches){
    player?.dispose();player=null;director.request();return
  }
  atlas??=await preload('atlas.webp')
  const warm=assets.warm()
  warm.catch(()=>{host.dataset.incomplete='true'})
  if(rev!==revision)return
  const previous=player
  const next=await adaptive(host,atlas,director.request,mode.value)
  if(rev!==revision){next.dispose();return}
  player=next
  previous?.dispose()
  director.request()
  await warm
  if(rev!==revision)return
  host.dataset.ready='true'
  await player.task
  if(rev===revision)host.dataset.settled='true'
}
mode.onchange=()=>{host.dataset.settled='false';start()}
reduce.addEventListener('change',start)
preload('car.webp').then(image=>{
  assets.bank.car=car=image;host.classList.add('play');director.request();return start()
}).catch(()=>{director.dispose();host.className='fallback';canvas.hidden=true})
addEventListener('pagehide',e=>{if(!e.persisted){player?.dispose();director.dispose()}})
