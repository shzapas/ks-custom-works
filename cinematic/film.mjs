import {mix,ease,light,preload,direct} from './engine.mjs'
import {compose,reflection,glass,register,macro,morph} from './transitions.mjs'
import {adaptive} from './runtime.mjs'
const $=s=>document.querySelector(s)
const host=$('#film'),canvas=$('canvas'),copy=$('.copy'),caption=$('.caption'),mode=$('.mode select')
const stops=[0,.21,.32,.43,.59,.73,.85,1]
const titles=['Пробуждение','Оптика','Совмещение','Сердце','Энергия','Контроль','Возвращение','Мастерская']
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let scene=-1,car,player,atlas,revision=0
function jump(i){
  scrollTo({top:i===8?host.offsetHeight:stops[i]*(host.offsetHeight-canvas.clientHeight),behavior:reduce.matches?'instant':'smooth'})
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
  const i=[.115,.26,.36,.52,.65,.79,.925].filter(t=>t<=p).length
  if(scene!==i){
    scene=i
    $('.chapter b').textContent='0'+(i+1)
    $('.chapter strong').textContent=titles[i]
    document.querySelectorAll('.track button').forEach((b,j)=>b.setAttribute('aria-current',j===i))
    $('.caption .label').textContent=['','','','Механика • художественная модель','Турбина','Тормозной диск','Кузов и покрытие','Братск • KS Custom Works'][i]
    $('.caption a').textContent=['','','','Точность геометрии','','','Покраска и полировка','Услуги и цены'][i]
  }
  copy.style.opacity=1-ease(.014,.092,p)
  const opacity=ease(.37,.399,p)-ease(.461,.493,p)+ease(.807,.838,p)-ease(.879,.914,p)+ease(.929,.975,p)
  caption.style.display=opacity?'block':'none'
  caption.style.opacity=opacity
}
function air(c,r,p){
  const amount=ease(.53,.57,p)*(1-ease(.605,.655,p))
  if(!amount)return
  c.save();c.globalAlpha=.52*amount;c.lineWidth=.85
  for(let i=0;i<42;i++){
    const a=2.4*i-31*p,dist=r*(.45+(i%13)*.062)
    c.strokeStyle=i%3?'#8fdfda':'#f3ffff'
    c.beginPath();c.arc(0,0,dist,a,a+.036+(i%5)*.021);c.stroke()
  }
  c.restore()
}
function render(c,w,h,p,intro){
  if(!car)return
  if(!player)p=0
  labels(p)
  const m=Math.min(w,h),portrait=w/h<1.2,final=p>.6
  const base=(portrait?Math.min(w/1100,h/900):w/1740)*(1-.05*ease(.83,1,p))
  const approach=final?1-ease(.788,.968,p):ease(.035,.232,p)
  const [ax,ay]=final?[1176,605]:[1004,477]
  const zoom=macro(base*(1-.045*(1-intro)),m/(final?285:104),approach)
  const X=mix(w/2+(ax-(portrait?928:776-27*ease(.83,1,p)))*base,w/2,approach)
  const Y=mix(h*(portrait?.61:.54)+(ay-495)*base,h/2,approach)
  const veil=final?1-ease(.746,.827,p):ease(.164,.236,p)
  c.fillStyle='#000';c.fillRect(0,0,w,h)
  if(veil<1){
    c.save();c.translate(X,Y);c.scale(zoom,zoom);c.translate(-ax,-ay)
    c.globalAlpha=(.28+.64*ease(0,.84,intro)+.08*ease(.74,.97,p))*(1-veil)
    c.drawImage(car,0,0)
    const beam=ease(.19,.42,intro)*(1-ease(.44,.94,intro))+.21*ease(.02,.12,p)*(1-ease(.16,.24,p))+.32*ease(.82,.98,p)
    for(const [x,y] of [[1004,477],[526,470]])light(c,x,y,125,beam)
    const sweep=final?ease(.8,1,p):intro
    light(c,1880*sweep,476,310,.27*Math.sin(sweep*Math.PI),'205,240,229')
    c.restore()
    for(const [y,dir] of [[Y-ay*zoom,1],[Y+(941-ay)*zoom,-1]]){
      const g=c.createLinearGradient(0,y,0,y+dir*zoom*140)
      g.addColorStop(0,'#030404');g.addColorStop(1,'#03040400')
      c.fillStyle=g;c.fillRect(0,y,w,dir*zoom*140)
    }
  }
  const layers=compose(p)
  if(!layers.length)return
  player.begin(layers)
  const margin=ease(.35,.404,p)*(1-ease(.49,.53,p))+.56*ease(.675,.727,p)*(1-ease(.755,.82,p))
  const rad=m*(portrait?1.18-.26*margin:1)*(.055+.352*ease(.157,.263,p)+.162*ease(.249,.358,p)-.156*ease(.36,.44,p)+.099*ease(.444,.516,p)-.097*ease(.526,.608,p)+.109*ease(.62,.67,p)-.128*ease(.68,.75,p))
  c.save()
  c.translate(X,Y)
  // The lens and bore share a projected radius. Both stay on the same axis during the reveal.
  for(const {kind,enter,exit,t,count} of layers){
    const lens=kind==='lamp',wheel=kind==='brake'
    const focus=ease(.196,.258,p)
    const open=wheel?Math.min(ease(.635,.679,p),1-ease(.752,.813,p)):lens?.24*enter+.76*focus:enter
    const img=player.sample({kind,t,count},open)
    c.save()
    if(lens){
      c.rotate(-.59*(1-focus));c.scale(1,morph(.62,focus))
      c.globalAlpha=ease(.158,.217,p)
    }
    // The photographed caliper is 40 source pixels right of the hub.
    const dock=ease(.716,.781,p)
    const ratio=wheel?1-.33*dock:1
    if(wheel)c.rotate(-.07*dock)
    if(kind==='turbo'&&p>.655)c.globalAlpha=1-ease(.655,.682,p)
    if(veil<1)c.globalCompositeOperation='screen'
    const projected=wheel?mix(rad,zoom*79,dock):rad
    register(c,img,projected,ratio,.12*ease(.22,.48,p)-.12*ease(.62,.8,p))
    if(lens){
      glass(c,rad,focus)
      light(c,0,0,rad*1.14,.91*ease(.155,.205,p)*(1-ease(.21,.272,p)))
      reflection(c,rad*.91,focus,.6)
    }
    c.restore()
    if(!lens&&enter<1){
      reflection(c,rad,wheel?ease(.642,.683,p):enter,wheel?.58:.39)
      glass(c,rad*enter*1.65,enter)
    }
  }
  // One moving strip reflection across the shared axis, outside both source rectangles.
  if(veil>0){
    const haze=.16*veil
    light(c,m*(.52-.07*Math.sin(p*15)),-m*.31,m*.89,haze,'123,164,186')
    light(c,-m*.48,m*.19,m*.68,haze,'36,141,114')
  }
  if(veil>0){
    // Cool spill behind the open housing, warm rim on the returning brake.
    const cutaway=ease(.373,.42,p)*(1-ease(.462,.51,p))
    if(cutaway){
      // A soft contact shadow and rim track the crank as the camera passes the cutaway.
      const x=.29*rad,y=-.21*rad
      const shade=c.createRadialGradient(x,y,0,x,y,rad*.66)
      shade.addColorStop(0,'rgba(1,8,11,'+.46*cutaway+')');shade.addColorStop(1,'rgba(0,0,0,0)')
      c.fillStyle=shade;c.fillRect(x-rad,y-rad,rad*2,rad*2)
      light(c,.58*rad,-.86*rad,.58*rad,.20*cutaway,'213,231,236')
    }
    const sweep=ease(.30,.75,p)
    light(c,m*(.51-.95*sweep),-.43*m,.55*m,.12*veil,'165,190,202')
  }
  air(c,rad,p)
  c.restore()
}
const director=direct(host,canvas,render)
const query=new URLSearchParams(location.search).get('quality')
if(['ultra','balanced','lite'].includes(query))mode.value=query
async function start(){
  const rev=++revision
  if(!car)return
  if(reduce.matches){
    player?.dispose();player=null;director.request();return
  }
  atlas??=await preload('atlas.webp')
  if(rev!==revision)return
  const previous=player
  const next=await adaptive(host,atlas,director.request,mode.value)
  if(rev!==revision){next.dispose();return}
  player=next
  previous?.dispose()
  host.dataset.ready='true'
  director.request()
  await player.task
  if(rev===revision)host.dataset.settled='true'
}
mode.onchange=()=>{host.dataset.settled='false';start()}
reduce.addEventListener('change',start)
preload('car.webp').then(image=>{
  car=image;host.classList.add('play');director.request();return start()
}).catch(()=>{director.dispose();host.className='fallback';canvas.hidden=true})
addEventListener('pagehide',e=>{if(!e.persisted){player?.dispose();director.dispose()}})
