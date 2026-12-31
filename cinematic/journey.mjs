import {clamp,mix,ease,preload} from './engine.mjs'
export function timeline(p,count=12){
  const u=clamp(p)*count,index=Math.min(count-1,Math.floor(u))
  return {index,t:u-index}
}
export function path(points,p){
  if(points.length<2)throw RangeError('Two anchors required')
  const {index:i,t}=timeline(p,points.length-1)
  const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)]
  return b.map((x,j)=>mix(x,c[j],ease(0,1,t))+t*(1-t)*((1-t)*(c[j]-a[j])-t*(d[j]-x))/2)
}
export function portal(x,y,r,width,height,t){
  const radius=Math.hypot(Math.max(x,width-x),Math.max(y,height-y))
  return mix(r,radius+2,ease(0,1,t))
}
// A near field occluder. Render both views only for the duration of the crossing.
export function pass(c,w,h,t,left,right,tilt=.12){
  if(t<=0)return left()
  if(t>=1)return right()
  const b=.10*w,s=tilt*h,x=mix(-Math.abs(s)-b,w+Math.abs(s)+b,ease(0,1,t))
  left()
  c.save();c.beginPath();c.moveTo(0,0);c.lineTo(x+s,0);c.lineTo(x,h);c.lineTo(0,h);c.clip();right();c.restore()
  c.save();c.transform(1,0,-tilt,1,x+s,0)
  const g=c.createLinearGradient(-b,0,b,0)
  ;['#02050500','#141b1e','#030505','#0d1315','#657075','#02050700'].forEach((v,i)=>g.addColorStop([0,.14,.29,.84,.86,1][i],v))
  c.fillStyle=g;c.fillRect(-b,0,2*b,h);c.restore()
}
export function stream(keys,request){
  const bank={},tasks={}
  function load(k){
    return tasks[k]??=preload(k+'.webp').then(img=>{bank[k]=img;request()})
  }
  async function warm(){for(const key of keys)await load(key)}
  return {bank,warm,load}
}
