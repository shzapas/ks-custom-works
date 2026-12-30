import {mix,ease,clamp} from './engine.mjs'
// All transitions are seekable. Angles in radians, positive Z toward the viewer.
export function orbit(camera,angle,distance,depth=0,elevation=0){
  const d=distance*Math.cos(elevation)
  camera.position.set(d*Math.sin(angle),distance*Math.sin(elevation),depth+d*Math.cos(angle))
  camera.lookAt(0,0,depth)
}
export const macro=(from,to,t)=>from*Math.pow(to/from,clamp(t))
export const morph=(ellipse,t)=>mix(ellipse,1,ease(0,1,t))
export function tunnel(ctx,r,t,draw){
  if(t<=0)return
  ctx.save()
  ctx.beginPath();ctx.arc(0,0,r*Math.sqrt(clamp(t)),0,Math.PI*2);ctx.clip()
  draw();ctx.restore()
}
export function reflection(c,r,t,power=1){
  if(t<=0||t>=1)return
  c.save()
  c.rotate(-.64)
  const x=mix(-r,r,t)
  c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.clip()
  const g=c.createLinearGradient(x-r*.28,0,x+r*.28,0)
  ;['#bdeaff00','#a1dfff35','#e5fbffbe','#a1dfff25','#bdeaff00'].forEach((v,i)=>g.addColorStop(i/4,v))
  c.globalAlpha=power*Math.sin(t*Math.PI)
  c.globalCompositeOperation='lighter'
  c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2)
  c.restore()
}
export function glass(c,r,t){
  if(t<=0||t>=1)return
  c.save()
  c.globalAlpha=Math.sin(t*Math.PI)*.8
  const g=c.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,'#83cbff00');g.addColorStop(.82,'#a8d7ff10')
  g.addColorStop(.95,'#a3d8ff8a');g.addColorStop(1,'#fafcff00')
  c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r)
  c.restore()
}
// Match two images in projected space using normalized source radius.
export function register(c,img,r,aspect=1,roll=0,sourceRadius=.4){
  const half=r/(2*sourceRadius)
  c.save();c.rotate(roll);c.scale(aspect,1)
  c.drawImage(img,-half,-half,2*half,2*half);c.restore()
}

// Driver for coaxial products. The next surface advances behind a travelling reflection.
export const tracks=[
  {kind:'lamp',start:.133,end:.351,count:9},
  {kind:'piston',start:.273,end:.552,count:33},
  {kind:'turbo',start:.489,end:.693,count:24},
  {kind:'brake',start:.635,end:.838,count:20}
]
export function compose(p,timeline=tracks){
  return timeline.flatMap(({kind,start,end,count},index)=>{
    if(p<start||p>end)return []
    const prev=timeline[index-1],next=timeline[index+1]
    return [{kind,count,t:clamp((p-start)/(end-start)),
      enter:prev?ease(start,prev.end,p):ease(start,start+.109,p),
      exit:next?ease(next.start,end,p):ease(end-.102,end,p)}]
  })
}
// Multiplication of alpha replaces a global scene fade with a travelling aperture.
export function mask(ctx,open,feather=.2){
  const half=ctx.canvas.width/2
  const outer=Math.max(.001,open)*half*(1+feather)*1.44
  const g=ctx.createRadialGradient(half,half,outer*(1-feather),half,half,outer)
  g.addColorStop(0,'black');g.addColorStop(.5,'#0008');g.addColorStop(1,'#0000')
  ctx.save()
  ctx.globalCompositeOperation='destination-in'
  ctx.fillStyle=g;ctx.fillRect(0,0,half*2,half*2)
  ctx.restore()
}
