import {ease,light} from '../cinematic/engine.mjs'
// Project the AR cover and its concentric optical coating onto the Blender sensor.
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
const unit=a=>a.map(x=>x/Math.hypot(...a))
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
export function project(pose,w,h){
  const forward=unit(pose.target.map((x,i)=>x-pose.pos[i]))
  const right=unit(cross(forward,[0,0,1])),up=cross(right,forward)
  const lens=w/(2*Math.tan(pose.fov*Math.PI/360))
  return pt=>{
    const v=pt.map((x,i)=>x-pose.pos[i]),z=dot(v,forward)
    return z<.003?null:[w/2+lens*dot(v,right)/z,h/2-lens*dot(v,up)/z,z]
  }
}
export function glass(c,w,h,p,pose,aim=0){
  if(p>.389)return
  const to=project(pose,w,h)
  for(const x of [-.65,.65]){
    const center=to([x,-1.92,.68])
    if(!center||center[0]<-w*.35)continue
    const [X,Y,depth]=center
    const r=w*.118/(2*depth*Math.tan(pose.fov*Math.PI/360))
    const f=1-ease(.31,.389,p)
    light(c,X,Y,2*r,.34*f,'157,210,255')
    if(x<0||r<9||!f)continue
    c.save()
    function ring(radius){
      c.beginPath()
      for(let j=0;j<=96;j++){
        const a=j*Math.PI/48,b=radius*Math.sin(a)
        const point=to([x+radius*Math.cos(a),-1.92+.6*b,.68+.8*b])
        if(!point)return false
        c.lineTo(point[0],point[1])
      }
      c.closePath()
      return true
    }
    if(!ring(.106)){c.restore();continue}
    c.clip()
    c.globalAlpha=f
    const tint=c.createRadialGradient(X,Y,0,X,Y,r)
    tint.addColorStop(0,'#1c344939');tint.addColorStop(.58,'#162a4888');tint.addColorStop(.82,'#a8cdd34d');tint.addColorStop(1,'#19354218')
    c.fillStyle=tint;c.fillRect(X-2*r,Y-2*r,4*r,4*r)
    c.globalCompositeOperation='screen'
    c.lineWidth=Math.max(.4,r*.005)
    for(const k of [.046,.051,.056,.072,.089]){
      if(ring(k)){c.strokeStyle='#c2e9ff59';c.stroke()}
    }
    c.translate(X,Y);c.rotate(-.43)
    const v=r*(.25-p*2+aim*.08),g=c.createLinearGradient(0,v-.25*r,0,v+.25*r)
    ;['#bde6ff00','#d6f1ff88','#d2f3ff18','#d0f7ff6a','#eafaff00'].forEach((value,i)=>g.addColorStop([0,.31,.39,.45,1][i],value))
    c.fillStyle=g;c.fillRect(-2*r,-2*r,4*r,4*r)
    c.restore()
  }
}
