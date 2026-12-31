import {scrub} from './scrub.mjs'
import {glass} from './hybrid.mjs'
import path from './positions.mjs'
import {ease,mix} from './engine.mjs'
const $=s=>document.querySelector(s)
const host=$('#film'),canvas=$('canvas'),range=$('#seek'),mode=$('select'),play=$('#play'),intro=$('.intro')
const query=new URLSearchParams(location.search)
const diagnostic=query.has('debug'),hybrid=query.get('variant')!=='b'
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const poster=new Image()
poster.src='poster.webp'
let aim=0,controller,playing=0,active=-1
function quality(){
  const auto=navigator.connection?.saveData||navigator.deviceMemory<4?'lite':devicePixelRatio>1.8?'balanced':'ultra'
  host.dataset.mode=mode.value==='auto'?auto:mode.value
}
if(['balanced','lite','ultra'].includes(query.get('quality')))mode.value=query.get('quality')
mode.onchange=quality;quality()
function display(c,w,h,p,img,frame,{neighbor,weight}){
  const portrait=w/h<1.2
  const t=neighbor?p:frame
  const depart=ease(.01,.21,t)
  const wide=Math.max(w*1.01,h*1.35)
  const width=portrait?mix(w*1.25,Math.max(w*1.58,h*1.19),depart):mix(w*.94,wide,depart)
  const height=width*9/16
  const x=(w-width)/2+(portrait?-w*.16:w*.025)*(1-depart)
  const y=(h-height)/2+h*(portrait?.066:.018)*(1-depart)
  c.fillStyle='#030507';c.fillRect(0,0,w,h)
  c.save();c.translate(x,y)
  const draw=(a,k)=>{
    c.globalAlpha=k;c.drawImage(a,0,0,width,height);c.globalAlpha=1
  }
  draw(img,1)
  if(neighbor)draw(neighbor,weight)
  if(t<.012&&poster.naturalWidth)draw(poster,1-ease(.001,.012,t))
  if(hybrid)glass(c,width,height,t,path[Math.round(t*240)],aim)
  // Feather the physical edges of the sensor into the letterbox on tall screens.
  for(const [edge,d] of [[0,1],[height,-1]]){
    const g=c.createLinearGradient(0,edge,0,edge+d*height*.18)
    g.addColorStop(0,'#030507');g.addColorStop(1,'#03050700')
    c.fillStyle=g;c.fillRect(0,edge-d,width,d*(height*.18+1))
  }
  c.restore()
  if(!portrait&&depart<1){
    const grad=c.createLinearGradient(Math.max(0,x),0,w*.45,0)
    grad.addColorStop(0,'#030507');grad.addColorStop(.51,'#030507cf');grad.addColorStop(1,'#03050700')
    c.fillStyle=grad;c.globalAlpha=1-depart;c.fillRect(0,0,w*.45,h);c.globalAlpha=1
  }
  intro.style.opacity=1-ease(.012,.077,t)
  const part=t<.157?0:t<.396?1:t<.791?2:3
  if(part!==active){
    active=part
    $('.ruler label').textContent=['Листайте вниз','Передняя оптика','Сквозь кузов','Задний двигатель'][part]
    $('.notes span').textContent=['','Оптика','Технический разрез','Художественная модель'][part]
    const note=$('.notes a')
    note.textContent=['','Полировка оптики','Комплексная шумоизоляция','Услуги и цены'][part]
    note.href=['#services','#service-optics','#service-noise-full','#services'][part]
    $('.notes').style.visibility=part?'visible':'hidden'
  }
  const fade=[0,ease(.16,.21,t)-ease(.31,.39,t),ease(.46,.52,t)-ease(.70,.784,t),ease(.86,.95,t)][part]
  $('.notes').style.opacity=fade
  $('.notes a').inert=fade<.2
  const code='00:'+String(Math.floor(10*t+.0001)).padStart(2,'0')
  if ($('time').textContent!==code) $('time').firstChild.data=code
  range.value=Math.round(t*120);range.style.setProperty('--at',t*100+'%')
  if(diagnostic){
    const d=host.dataset
    $('.diagnose').textContent='XYZ '+path[Math.round(t*240)].pos.map(x=>x.toFixed(2)).join(' ')+' m\n'+d.mode+'  '+Math.round(120*frame)+'/120  buffer '+d.buffer+'/'+d.capacity+'\nmiss '+d.misses+'  skipped '+d.skipped+'  failed '+d.failures
  }
}
controller=scrub(host,canvas,display)
poster.decode().then(controller.request).catch(()=>{})
const triangle=play.innerHTML
function stop(){
  if(playing)cancelAnimationFrame(playing)
  playing=0;play.innerHTML=triangle;play.title='Воспроизвести';play.ariaLabel='Воспроизвести 10 секунд'
}
play.onclick=()=>{
  if(playing)return stop()
  const at=Number(host.dataset.progress)||0
  const from=performance.now()-(at>.999?0:at*10000)
  play.title='Пауза';play.ariaLabel='Пауза'
  play.innerHTML='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1H7V15H3ZM10 1H14V15H10Z"/></svg>'
  function step(now){
    const p=Math.min(1,(now-from)/10000)
    controller.seek(p)
    if(p===1)stop()
    else playing=requestAnimationFrame(step)
  }
  playing=requestAnimationFrame(step)
}
for(const event of ['wheel','touchstart','keydown','pointerdown'])addEventListener(event,e=>{
  if(playing&&!play.contains(e.target))stop()
},{passive:true})
range.oninput=()=>{stop();controller.seek(range.value/120)}
canvas.onpointermove=e=>{
  if(e.pointerType==='mouse'&&host.dataset.progress<.39&&!reduce.matches){aim=e.clientX/innerWidth-.5;controller.request()}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
reduce.addEventListener('change',stop)
function header(){document.body.classList.toggle('past',scrollY>host.offsetHeight-canvas.clientHeight+1)}
addEventListener('scroll',header,{passive:true});header()
addEventListener('pagehide',e=>{stop();if(!e.persisted)controller.dispose()})
$('.notes a').addEventListener('click',e=>{
  const target=document.getElementById(e.currentTarget.hash.slice(1))
  if(target?.hidden)$('[data-price-filter=all]')?.click()
})
