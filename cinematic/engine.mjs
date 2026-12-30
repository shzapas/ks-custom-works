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
export function direct(host,canvas,render){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const events=new AbortController()
  let id=0, start, last, scale=1, slow=0
  function frame(time){
    id=0
    if(document.hidden)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    const range=host.offsetHeight-h
    const y=-host.getBoundingClientRect().top
    const p=reduce.matches||range<=0?0:clamp(y/range)
    if(y>range+h)return
    start??=time
    const intro=reduce.matches||p>0?1:clamp((time-start)/1650)
    if(intro===1)start=-2000
    // Creative Web Lab quality policy adapted for a demand-driven 2D surface.
    if(time-last<120 && time-last>40 && ++slow>=8){
      scale=Math.max(.65,scale-.15)
      slow=0
    }
    last=time
    const dpr=scale*Math.min(devicePixelRatio,1.8,Math.sqrt((w<760?1000000:2200000)/(w*h)))
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr)
      canvas.height=Math.round(h*dpr)
    }
    const ctx=canvas.getContext('2d')
    if(!ctx || ctx.isContextLost?.())return
    ctx.setTransform(dpr,0,0,dpr,0,0)
    render(ctx,w,h,p,intro)
    canvas.style.visibility='visible'
    host.dataset.progress=p.toFixed(5)
    if(intro<1)request()
  }
  function request(){if(!id)id=requestAnimationFrame(frame)}
  for(const [target,key] of [[window,'scroll'],[window,'resize'],[window,'pageshow'],[document,'visibilitychange'],[reduce,'change'],[canvas,'contextrestored']])
    target.addEventListener(key,request,{signal:events.signal,passive:true})
  canvas.addEventListener('contextlost',()=>canvas.style.visibility='hidden',{signal:events.signal})
  request()
  return {request,dispose(){events.abort();cancelAnimationFrame(id)}}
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
  master.translate(half,half)
  plate(master,image,anchor,ring)
  const vignette=master.createRadialGradient(0,0,ring,0,0,half)
  vignette.addColorStop(0,'#0000')
  vignette.addColorStop(1,'#000')
  master.globalCompositeOperation='destination-out'
  master.fillStyle=vignette
  master.fillRect(-half,-half,size,size)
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
