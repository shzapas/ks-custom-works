import {aperture,mix,ease,plate,iris,light,preload,direct,frameBank,clamp} from './engine.mjs'
import {loadDeparture} from './depart.mjs'
const $=s=>document.querySelector(s)
const host=$('#film'),canvas=$('canvas'),copy=$('.copy'),caption=$('.caption')
const stops=[0,.18,.318,.455,.611,.724,.857,1]
const titles=['Пробуждение','Внутри света','Инженерия','Сердце Porsche','Динамика','Преображение','Выезд','Ваша очередь']
const breaks=[.105,.244,.367,.554,.674,.77,.951]
const ending=$('.ending'),track=$('.track')
let scene=-1
function jump(i){
  scrollTo({top:i===8?host.offsetHeight:stops[i]*(host.offsetHeight-canvas.clientHeight),behavior:'smooth'})
}
titles.forEach((title,i)=>{
  const button=document.createElement('button')
  button.ariaLabel=button.title=title
  button.onclick=()=>jump(i)
  $('.track').append(button)
})
$('.down').onclick=()=>jump(scene+1)
// Respect the current filter for ordinary browsing. A direct film link may
// reference a row hidden by an earlier selection.
$('.caption a').addEventListener('click',e=>{
  const row=document.getElementById(e.currentTarget.hash.slice(1))
  if(row?.hidden)document.querySelector('[data-price-filter=all]').click()
})
function header(){document.body.classList.toggle('past',scrollY>host.offsetHeight-canvas.clientHeight+1)}
addEventListener('scroll',header,{passive:true})
header()
const notes=[
  null,['Оптика','Полировка фар','optics'],null,['Художественная визуализация','Услуги мастерской',''],
  ['Колёсные арки','Шумоизоляция арок','noise-single'],['Кузов и покрытие','Полировка кузова','polish']
]
function labels(p){
  const i=breaks.filter(t=>t<=p).length
  if(scene!==i){
    scene=i
    $('.chapter b').textContent='0'+(i+1)
    $('.chapter strong').textContent=titles[i]
    track.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-current',j===i))
    if(notes[i]){
      const [tag,title,id]=notes[i]
      $('.caption .label').textContent=tag
      $('.caption a').textContent=title
      $('.caption a').href=id?'#service-'+id:'#services'
    }
    ending.hidden=i!==7
    copy.hidden=i!==0
  }
  track.style.setProperty('--pos',p*100+'%')
  copy.style.opacity=1-ease(.015,.097,p)
  const opacity=notes[i]?ease(breaks[i-1]+.005,stops[i]-.006,p)*(1-ease(stops[i]+.01,breaks[i]-.005,p)):0
  caption.style.display=opacity>.05?'block':'none'
  caption.style.opacity=opacity
  if(i===7)ending.style.opacity=ease(.951,.987,p)
}
let car,bore,glass,steel,side,depart,loadingSide,loadingBay
function prepare(p){
  if(p>.25&&!loadingSide)loadingSide=preload('side.webp').then(img=>{side=img;director.request()}).catch(()=>{host.dataset.side='failed'})
  if(p>.5&&!loadingBay)loadingBay=loadDeparture().then(fn=>{depart=fn;director.request()}).catch(()=>{host.dataset.bay='failed'})
}
function profile(c,w,h,p){
  const t=ease(.558,.724,p), portrait=w<h
  const base=(portrait?w/1640:Math.min(w/1700,h/890))
  const z=base*Math.pow(Math.min(w,h)*.318/(base*129),1-t)*(1+.047*ease(.726,.809,p))
  const x=mix(w/2,w/2+(454-836)*base,t)
  const y=mix(h/2,h*(portrait?.535:.49)+95*base,t)
  c.save()
  c.translate(x,y);c.scale(z,z);c.translate(-454,-590)
  c.drawImage(side,0,0)
  light(c,300+1320*t,410,262,.22*Math.sin(t*Math.PI),'198,246,236')
  for(const [a,d] of [[0,1],[941,-1]]){
    const g=c.createLinearGradient(0,a,0,a+d*132)
    g.addColorStop(0,'#030404');g.addColorStop(1,'#03040400')
    c.fillStyle=g;c.fillRect(0,a,1672,d*132)
  }
  c.restore()
}
function render(c,w,h,path,intro){
  labels(path)
  prepare(path)
  const phase=clamp((path-.36)/.2)
  const image=path>.26&&path<.65?bank.get(phase):bank.clear()
  const p=path/.72
  const m=Math.min(w,h),edge=Math.hypot(w,h)/2
  const portrait=w/h<1.2
  const base=portrait?Math.min(w/1290,h/940):Math.min(w/1740,h/744)
  const approach=ease(.045,.277,p)
  const [ax,ay]=[1004,477]
  const zoom=base*(1-.036*(1-intro))*Math.pow(m/(base*93),approach)
  const X=mix(w/2+(ax-(portrait?1012:762))*base,w/2,approach)
  const Y=mix(h*(portrait?.61:.54)+(ay-495)*base,h/2,approach)
  c.fillStyle='#030404'
  c.fillRect(0,0,w,h)
  if(path>=.46&&side){
    c.save()
    c.globalAlpha=ease(.46,.538,path)
    profile(c,w,h,path)
    c.restore()
  }
  if(path>.738&&depart){
    // A passing workshop pillar conceals the change to the rear camera.
    const u=ease(.738,.806,path),x=(w+m*.48)*u-m*.24
    c.save()
    c.beginPath();c.rect(0,0,Math.max(0,x),h);c.clip()
    depart(c,w,h,clamp((path-.785)/.177))
    c.restore()
    if(u<1){
      const g=c.createLinearGradient(x-m*.24,0,x+m*.24,0)
      for(const [a,b] of [[0,'#04070600'],[.38,'#050807'],[.48,'#121b1a'],[.5,'#030505'],[.64,'#020403'],[1,'#02040300']])g.addColorStop(a,b)
      c.fillStyle=g;c.fillRect(x-m*.24,0,m*.48,h)
    }
    c.fillStyle='rgba(1,4,4,'+.72*ease(.921,.988,path)+')'
    c.fillRect(0,0,w,h)
  }
  if(path>=.595&&(side||depart&&path>=.806))return
  if(p<.32||(path>.492&&!side)){
    c.save()
    c.translate(X,Y)
    c.scale(zoom,zoom)
    c.translate(-ax,-ay)
    c.globalAlpha=.32+.56*ease(0,.84,intro)+.12*ease(.01,.14,p)
    c.drawImage(car,0,0)
    c.globalAlpha=1
    const beam=ease(.19,.42,intro)*(1-ease(.44,.94,intro))+.21*ease(.02,.12,p)*(1-ease(.16,.24,p))+.32*ease(.82,.98,p)
    for(const [x,y] of [[1004,477],[526,470]])light(c,x,y,125,beam)
    const sweep=.38*intro+.62*ease(0,.15,p)
    light(c,1900*sweep,476,310,.27*Math.sin(sweep*Math.PI),'205,240,229')
    c.restore()
    const veil=p>.32?0:ease(.166,.255,p)
    c.fillStyle='rgba(3,4,4,'+veil+')'
    c.fillRect(0,0,w,h)
    // Feather plate boundaries on vertical layouts
    for(const [y,dir] of [[Y-ay*zoom,1],[Y+(941-ay)*zoom,-1]]){
      const g=c.createLinearGradient(0,y,0,y+dir*zoom*140)
      g.addColorStop(0,'#030404');g.addColorStop(1,'#03040400')
      c.fillStyle=g;c.fillRect(0,y,w,dir*zoom*140)
    }
  }
  if(p<.15||path>=.595)return
  c.save()
  c.translate(w/2,h/2)
  const angle=.27*ease(.19,.56,p)-.27*ease(.49,.68,p)
  c.rotate(angle)
  const r=m*(1+(portrait?.26:0)*ease(.18,.31,p))*(.09+.35*ease(.15,.31,p)+.24*ease(.29,.48,p)+.14*ease(.48,.58,p)-.50*ease(.674,.805,p))
  function optic(){
    const focus=ease(.16,.27,p)
    c.globalAlpha=ease(.164,.237,p)*(1-ease(.395,.43,p))
    glass(c,r,focus,.31)
    c.globalAlpha=1
    light(c,0,0,r*.98,.71*ease(.15,.193,p)*(1-ease(.22,.38,p)))
  }
  function metal(open){
    steel(c,r,open)
    const cutaway=ease(.35,.419,path)*(1-ease(.498,.569,path))
    if(image&&cutaway>0){
      const radius=cutaway*Math.min(edge*1.04,r*1.22)
      const width=Math.max(w*1.04,h*1.34)*(1.025+.055*phase)
      iris(c,radius,()=>{
        c.rotate(-angle)
        c.drawImage(image,-width*(.49+.02*phase),-width*.375,width,width*.75)
      })
      if(cutaway<1)light(c,0,-radius,m*.22,.28)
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
    const cut=ease(.33,.43,p),exit=ease(.526,.595,path)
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
const bank=frameBank({host,count:48,limit:10,url:i=>'heart/'+i+'.webp',request:()=>director.request()})
const director=direct(host,canvas,(c,w,h,p,intro)=>{
  if(!car)return false
  render(c,w,h,bore?p:0,intro)
})
if(new URLSearchParams(location.search).has('qa'))window.seekFilm=p=>director.seek(p)
preload('car.webp').then(async image=>{
  car=image
  director.request()
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){
    await new Promise(resolve=>matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',resolve,{once:true}))
  }
  const [lens,metal]=await Promise.all(['lens','bore'].map(key=>preload(key+'.webp')))
  glass=aperture(lens,[624,604,472,475])
  steel=aperture(metal,[622,606,472,486])
  bore=metal
  director.request()
}).catch(()=>{director.dispose();host.className='fallback';canvas.hidden=true})
