export const clamp=x=>Math.min(1,Math.max(0,x))
export const mix=(a,b,t)=>a+(b-a)*t
export function ease(a,b,p){
  const u=clamp((p-a)/(b-a))
  return u*u*(3-2*u)
}
// Register a source ellipse to one camera-space circle.
export function match([x,y,rx,ry=rx],radius){
  return [-radius*x/rx,-radius*y/ry,radius/rx,radius/ry]
}
export function plate(ctx,image,anchor,radius){
  const [x,y,s,t]=match(anchor,radius)
  ctx.drawImage(image,x,y,image.width*s,image.height*t)
}
export function iris(ctx,r,draw){
  if(r<=0)return
  ctx.save()
  ctx.beginPath()
  ctx.arc(0,0,r,0,Math.PI*2)
  ctx.clip()
  draw()
  ctx.restore()
}
// Cache only a bounded set of radial falloffs. Intensity remains dynamic.
const lights=new Map()
export function light(ctx,x,y,r,power,color='206,232,255'){
  if(power<.001||r<=0)return
  if(!lights.has(color)){
    const map=document.createElement('canvas')
    map.width=map.height=192
    const c=map.getContext('2d')
    const gradient=c.createRadialGradient(96,96,0,96,96,96)
    for(const [a,b] of [[0,1],[.12,.52],[.35,.17],[1,0]])
      gradient.addColorStop(a,'rgba('+color+','+b+')')
    c.fillStyle=gradient;c.fillRect(0,0,192,192)
    if(lights.size>=12)lights.delete(lights.keys().next().value)
    map.addEventListener('contextrestored',()=>lights.delete(color))
    lights.set(color,map)
  }
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  ctx.globalAlpha*=Math.min(power,1)
  ctx.drawImage(lights.get(color),x-r,y-r,2*r,2*r)
  ctx.restore()
}
export async function preload(src){
  const img=new Image()
  img.src=src
  await img.decode()
  return img
}
// Creative Web Lab 1.0 API. Interpolate the camera, never the pixels.
// A wider gap shortens the tail of a fling. Snap only at subpixel precision.
export function approach(p,goal,dt,tau=23,epsilon=.0001){
  const gap=Math.abs(goal-p)
  if(gap<=epsilon||tau<=0)return goal
  const boost=1+1.6*clamp((gap-.012)/.095)
  const next=goal+(p-goal)*Math.exp(-dt*boost/tau)
  return Math.abs(next-goal)<epsilon?goal:next
}

export function direct(host,canvas,render){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const events=new AbortController()
  const ctx=canvas.getContext('2d'),d=host.dataset
  let id=0, start, last, scale=1, slow=0, fast=0
  let goal,forced,p,range,closed=false,lost=false,continuing=false,frames=0
  d.ready='false'
  d.context=ctx?'active':'unavailable'
  function request(){
    if(!closed&&!document.hidden&&!lost&&ctx&&!id)id=requestAnimationFrame(frame)
  }
  function position(value,travel){
    forced=clamp(value)
    scrollTo({top:scrollY+host.getBoundingClientRect().top+forced*travel,behavior:'instant'})
  }
  function frame(time){
    id=0
    if(document.hidden||closed||lost||ctx.isContextLost?.())return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const travel=Math.max(0,host.offsetHeight-h)
    const y=-host.getBoundingClientRect().top
    const reduced=reduce.matches||!travel
    const resized=travel!==range
    if(reduced)forced=undefined
    else if(resized&&range>0&&goal>0&&goal<1)position(goal,travel)
    else if(forced!==undefined&&Math.abs(y-forced*travel)>1.1)forced=undefined
    range=travel
    goal=reduced?0:forced??clamp(y/range)
    d.target=goal.toFixed(7)
    if((y>=range+h||y<=-h)&&!(reduced&&p!==0)){
      p=goal
      continuing=false
      return
    }
    const dt=last===undefined?16:time-last
    // Only measure sustained work, not the delay between gestures.
    if(continuing&&dt>0&&dt<160){
      slow=dt>38?slow+1:Math.max(0,slow-1)
      fast=dt<21?fast+1:0
      if(slow>=8){scale=Math.max(.68,scale-.12);slow=0}
      if(fast>=90){scale=Math.min(1,scale+.08);fast=0}
    }
    last=time
    const tau=Number(d.inertia??23)
    p=p===undefined||forced!==undefined||reduced?goal:
      approach(p,goal,Math.min(48,Math.max(1,dt)),Number.isFinite(tau)?tau:23,.45/range)
    start??=time
    const intro=reduced||p>0?1:clamp((time-start)/1650)
    if(intro===1)start=-2000
    const dpr=scale*Math.min(devicePixelRatio,1.8,Math.sqrt((w<760?1000000:2200000)/(w*h)))
    const cw=Math.max(1,Math.round(w*dpr)),ch=Math.max(1,Math.round(h*dpr))
    if(canvas.width!==cw)canvas.width=cw
    if(canvas.height!==ch)canvas.height=ch
    ctx.setTransform(cw/w,0,0,ch/h,0,0)
    ctx.save()
    let painted
    try{painted=render(ctx,w,h,p,intro)!==false}finally{ctx.restore()}
    if(!painted){
      if(!frames)start=undefined
      continuing=false
      return // the loader calls request() when ready
    }
    canvas.style.visibility='visible'
    d.progress=p.toFixed(7)
    d.frames=++frames
    if(d.ready!=='true')d.ready='true'
    continuing=intro<1||p!==goal
    if(continuing)request()
  }
  function pause(){
    cancelAnimationFrame(id)
    id=0
    continuing=false
    request()
  }
  function onLoss(){
    lost=true
    d.ready='false'
    d.context='lost'
    canvas.style.visibility='hidden' // reveal CSS poster
    pause()
  }
  function onRestore(){
    lost=false
    d.context='active'
    request()
  }
  for(const [target,key,fn] of [[window,'scroll',request],[window,'resize',request],
    [window,'pageshow',pause],[document,'visibilitychange',pause],[reduce,'change',request],
    [canvas,'contextlost',onLoss],[canvas,'contextrestored',onRestore]])
    target.addEventListener(key,fn,{signal:events.signal,passive:true})
  const observer=new ResizeObserver(request)
  observer.observe(canvas)
  observer.observe(host)
  request()
  return {
    request,
    get progress(){return p??0},
    seek(value){
      if(closed||reduce.matches||!Number.isFinite(value))return
      position(value,Math.max(0,host.offsetHeight-canvas.clientHeight))
      request()
    },
    dispose(){
      closed=true
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(id)
    }
  }
}

// Reuse a fixed collection of decoders. Each slot contains either a live
// request or a decoded frame. A stale completion cannot publish into a new slot.
export function frameBank({count,url,request,host,limit=10,megabytes=28}){
  if(!Number.isInteger(count)||count<1||!Number.isInteger(limit)||limit<2||megabytes<=0)
    throw RangeError('Invalid frame cache settings')
  const slots=[],errors=new Map(),d=host?.dataset??{}
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let capacity=Math.min(count,limit),want=-1,dir=1,queue=[],pin=null
  let misses=0,failures=0,closed=false
  function report(){
    d.buffer=slots.filter(s=>s.ready).length
    d.pending=slots.filter(s=>s.pending).length
    d.index=pin?.index??-1
    d.capacity=capacity
    d.misses=misses
    d.failures=failures
  }
  function release(s){
    s.pending=s.ready=false
    ++s.ticket
    s.cancel?.()
    s.index=-1
    s.img.removeAttribute('src')
  }
  async function decode(s,i){
    s.index=i
    s.ready=false
    s.pending=true
    const ticket=++s.ticket
    try{
      // A reused Image in Firefox can resolve decode() for the previous
      // request. Require the new URL's load event before publishing a slot.
      await new Promise((resolve,reject)=>{
        const done=fn=>{
          s.cancel=s.img.onload=s.img.onerror=null
          fn()
        }
        s.cancel=()=>done(reject)
        s.img.onload=()=>{if(s.img.complete&&s.img.currentSrc===s.img.src)done(resolve)}
        s.img.onerror=()=>{if(s.img.complete&&!s.img.naturalWidth)done(reject)}
        s.img.src=url(i)
      })
      if(ticket!==s.ticket)return
      await s.img.decode()
      if(ticket!==s.ticket)return
      const bytes=s.img.naturalWidth*s.img.naturalHeight*4
      if(!bytes)throw Error('Empty frame')
      // The first decode precedes all prefetches. Use uniform frame dimensions.
      capacity=Math.min(capacity,Math.max(2,Math.floor(megabytes*1048576/bytes)))
      s.ready=true
    }catch{
      if(ticket!==s.ticket)return
      errors.set(i,(errors.get(i)||0)+1)
      ++failures
      s.index=-1
    }
    s.pending=false
    if(s.ready&&(!pin||Math.abs(i-want)<Math.abs(pin.index-want)))request()
    pump()
  }
  function pump(){
    if(closed||want<0||document.hidden||reduce.matches)return
    const targets=queue.filter(i=>!(errors.get(i)>=2)).slice(0,capacity)
    if(pin&&!targets.includes(pin.index))targets.length=Math.min(targets.length,capacity-1)
    const streams=slots.some(s=>s.ready)?2:1
    for(const i of targets){
      if(slots.some(s=>s.index===i))continue
      if(slots.filter(s=>s.pending).length>=streams)break
      let s=slots.find(s=>s.index<0)
      if(!s&&slots.length<capacity){
        s={img:new Image(),ticket:0,index:-1}
        s.img.decoding='async'
        slots.push(s)
      }
      if(!s)s=slots.find(s=>s!==pin&&!s.pending&&!targets.includes(s.index))
      if(!s)break
      decode(s,i)
    }
    report()
  }
  function clear(){
    if(want<0)return
    pin=null
    want=-1
    queue=[]
    for(const s of slots)release(s)
    report()
  }
  function pause(){
    if(document.hidden||reduce.matches)clear()
    else if(!closed)request()
  }
  document.addEventListener('visibilitychange',pause)
  reduce.addEventListener('change',pause)
  report()
  return {
    get(value){
      if(closed||document.hidden||reduce.matches||!Number.isFinite(value))return null
      const i=Math.round(clamp(value)*(count-1))
      const changed=i!==want
      if(changed){
        if(want>=0)dir=Math.sign(i-want)
        want=i
        queue=[i]
        function add(k){
          if(k>=0&&k<count&&!queue.includes(k))queue.push(k)
        }
        add(i+dir);add(i-dir)
        for(let k=2;k<count&&queue.length<capacity+2;k++){
          add(i+dir*k)
          if(k%3===0)add(i-dir*(1+k/3))
        }
        // Fill from the trailing side when the leading end is exhausted.
        for(let k=2;k<count&&queue.length<capacity+2;k++)add(i-dir*k)
        // Keep one in-flight request alive so even sustained flings make progress.
        const pending=slots.filter(s=>s.pending)
        if(pending.length>1&&!pending.some(s=>s.index===want)){
          const stale=pending.find(s=>!queue.includes(s.index))
          if(stale)release(stale)
        }
      }
      for(const s of slots)if(s.ready&&(!pin||Math.abs(s.index-i)<Math.abs(pin.index-i)))pin=s
      if(changed&&pin?.index!==want)++misses
      pump()
      return pin?.img??null
    },
    clear,
    dispose(){
      closed=true
      document.removeEventListener('visibilitychange',pause)
      reduce.removeEventListener('change',pause)
      clear()
      slots.length=0
    }
  }
}

// Cache a shaded surface. Mask a copy only while the edge crosses it.
export function aperture(image,anchor,size=1152){
  const half=size/2,ring=half/1.245
  function buffer(){
    const el=document.createElement('canvas')
    el.width=el.height=size
    return el.getContext('2d')
  }
  const master=buffer(),work=buffer()
  function paintMaster(){
    master.setTransform(1,0,0,1,half,half)
    plate(master,image,anchor,ring)
    const vignette=master.createRadialGradient(0,0,ring,0,0,half)
    vignette.addColorStop(0,'#0000')
    vignette.addColorStop(1,'#000')
    master.globalCompositeOperation='destination-out'
    master.fillStyle=vignette
    master.fillRect(-half,-half,size,size)
  }
  paintMaster()
  master.canvas.addEventListener('contextrestored',paintMaster)
  return (ctx,radius,open=1,softness=.18)=>{
    if(open<=0)return
    let texture=master.canvas
    if(open<1){
      const outer=half*open*(1+softness)
      const gradient=work.createRadialGradient(half,half,outer*(1-softness),half,half,outer)
      gradient.addColorStop(0,'black')
      gradient.addColorStop(.5,'rgba(0,0,0,.5)')
      gradient.addColorStop(1,'transparent')
      work.globalCompositeOperation='copy'
      work.drawImage(texture,0,0)
      work.globalCompositeOperation='destination-in'
      work.fillStyle=gradient
      work.fillRect(0,0,size,size)
      texture=work.canvas
    }
    const a=radius*half/ring
    ctx.drawImage(texture,-a,-a,a*2,a*2)
  }
}
