import {aperture,mix,ease,plate,iris,light,preload,direct} from './engine.mjs'
const $=s=>document.querySelector(s)
const host=$('#film'),canvas=$('canvas'),copy=$('.copy'),caption=$('.caption')
const stops=[0,.225,.38,.56,.755,.99]
const titles=['Пробуждение','Внутри света','Совмещение','Инженерия','Преображение','Финал']
let scene=-1
function jump(i){
  scrollTo({top:i===6?host.offsetHeight:stops[i]*(host.offsetHeight-canvas.clientHeight),behavior:'smooth'})
}
titles.forEach((title,i)=>{
  const button=document.createElement('button')
  button.ariaLabel=title
  button.onclick=()=>jump(i)
  $('.track').append(button)
})
$('.down').onclick=()=>jump(scene+1)
function header(){document.body.classList.toggle('past',scrollY>host.offsetHeight-canvas.clientHeight+1)}
addEventListener('scroll',header,{passive:true})
header()
function labels(p){
  const i=[.13,.31,.465,.675,.88].filter(t=>t<=p).length
  if(scene!==i){
    scene=i
    $('.chapter b').textContent='0'+(i+1)
    $('.chapter strong').textContent=titles[i]
    document.querySelectorAll('.track button').forEach((b,j)=>b.setAttribute('aria-current',j===i))
    $('.caption .label').textContent=['','','','Художественная модель','Кузов и покрытие','Братск • KS Custom Works'][i]
    $('.caption a').textContent=['','','','Восстановление геометрии','Покраска и полировка','Услуги и цены'][i]
  }
  copy.style.opacity=1-ease(.02,.12,p)
  const opacity=ease(.48,.53,p)-ease(.6,.65,p)+ease(.72,.76,p)-ease(.8,.85,p)+ease(.9,.96,p)
  caption.style.display=opacity?'block':'none'
  caption.style.opacity=opacity
}
let car,lens,bore,glass,steel
function render(c,w,h,p,intro){
  labels(p)
  const m=Math.min(w,h),edge=Math.hypot(w,h)/2
  const portrait=w/h<1.2
  const base=(portrait?Math.min(w/1100,h/900):w/1740)*(1-.05*ease(.83,1,p))
  const final=p>.6
  const approach=final?1-ease(.725,.984,p):ease(.045,.277,p)
  const [ax,ay]=final?[1176,605]:[1004,477]
  const zoom=base*(1-.045*(1-intro))*Math.pow(m/(base*(final?290:93)),approach)
  const X=mix(w/2+(ax-(portrait?928:776-27*ease(.83,1,p)))*base,w/2,approach)
  const Y=mix(h*(portrait?.61:.54)+(ay-495)*base,h/2,approach)
  c.fillStyle='#030404'
  c.fillRect(0,0,w,h)
  if(p<.32||p>=.675){
    c.save()
    c.translate(X,Y)
    c.scale(zoom,zoom)
    c.translate(-ax,-ay)
    c.globalAlpha=.32+.56*ease(0,.84,intro)+.12*ease(.74,.97,p)
    c.drawImage(car,0,0)
    c.globalAlpha=1
    const beam=ease(.19,.42,intro)*(1-ease(.44,.94,intro))+.21*ease(.02,.12,p)*(1-ease(.16,.24,p))+.32*ease(.82,.98,p)
    for(const [x,y] of [[1004,477],[526,470]])light(c,x,y,125,beam)
    const sweep=final?ease(.8,1,p):intro
    light(c,1900*sweep,476,310,.27*Math.sin(sweep*Math.PI),'205,240,229')
    c.restore()
    const veil=final?1-ease(.675,.76,p):ease(.207,.31,p)
    c.fillStyle='rgba(3,4,4,'+veil+')'
    c.fillRect(0,0,w,h)
    // Feather plate boundaries on vertical layouts
    for(const [y,dir] of [[Y-ay*zoom,1],[Y+(941-ay)*zoom,-1]]){
      const g=c.createLinearGradient(0,y,0,y+dir*zoom*140)
      g.addColorStop(0,'#030404');g.addColorStop(1,'#03040400')
      c.fillStyle=g;c.fillRect(0,y,w,dir*zoom*140)
    }
  }
  if(p<.15||p>=.755)return
  c.save()
  c.translate(w/2,h/2)
  const angle=.27*ease(.19,.56,p)-.5*ease(.56,.75,p)
  c.rotate(angle)
  const r=m*(1+(portrait?.26:0)*ease(.18,.31,p))*(.09+.35*ease(.15,.31,p)+.24*ease(.29,.48,p)-.29*ease(.48,.62,p)+.37*ease(.62,.735,p))
  function optic(){
    const focus=ease(.16,.27,p)
    c.globalAlpha=ease(.164,.237,p)*(1-ease(.395,.43,p))
    glass(c,r,focus,.31)
    c.globalAlpha=1
    light(c,0,0,r*.98,.71*ease(.15,.193,p)*(1-ease(.22,.38,p)))
  }
  function metal(open){
    steel(c,r,open)
    // The moving crown stays inside the cylinder rim.
    if(p>.445 && p<.67){
      const lift=ease(.445,.5,p)*(1-ease(.61,.67,p))*(1-Math.cos((p-.445)*55))*.116
      iris(c,r*(.733+lift),()=>plate(c,bore,[622-4*lift,606+24*lift,472,486],r*(1+lift/.733)))
    }
    light(c,r*.5,-r*.51,r*.8,.25*ease(.4,.8,open))
  }
  // Match the projected rim across both plates, sweeping out from the optical axis.
  if(p<.43){
    const t=ease(.15,.31,p)
    c.save()
    c.translate((X-w/2)*(1-t),(Y-h/2)*(1-t))
    c.rotate(-.53*(1-t))
    c.scale(1,.72+.28*t)
    optic()
    c.restore()
  }
  if(p>.33){
    const cut=ease(.33,.43,p),exit=ease(.675,.755,p)
    const radius=cut<1?cut*r*1.25:(1-exit)*r*1.25
    metal(cut*(1-exit))
    if(radius>1&&radius<edge*1.09){
      c.globalAlpha=ease(0,.1,radius/r)*(1-ease(1.02,1.24,radius/r))
      light(c,-.707*radius,.707*radius,m*.21,.32,'120,240,200')
      light(c,.707*radius,-.707*radius,m*.38,.7)
    }
  }
  c.restore()
}
host.classList.add('play')
const director=direct(host,canvas,(...args)=>{
  if(!car)return
  if(!bore)args[3]=0
  render(...args)
})
preload('car.webp').then(async image=>{
  car=image
  director.request()
  ;[lens,bore]=await Promise.all(['lens','bore'].map(key=>preload(key+'.webp')))
  glass=aperture(lens,[624,604,472,475])
  steel=aperture(bore,[622,606,472,486])
  lens=null
  director.request()
}).catch(()=>{director.dispose();host.className="fallback";canvas.hidden=true})
