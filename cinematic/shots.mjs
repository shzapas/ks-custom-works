import {mix,ease,light,iris,clamp} from './engine.mjs'
import {macro,reflection,glass,register} from './transitions.mjs'
import {pass,portal} from './journey.mjs'

const counts={lamp:9,piston:33,brake:20}
export function shot(c,w,h,u,intro,a,player,position){
  const m=Math.min(w,h),cx=w/2,cy=h/2,vertical=w/h<1.2
  const E=(a,b)=>ease(a,b,u)
  const bg=()=>{c.fillStyle='#030506';c.fillRect(0,0,w,h)}
  const center=(img,z,x=img.width/2,y=img.height/2,X=cx,Y=cy)=>{
    c.drawImage(img,X-x*z,Y-y*z,img.width*z,img.height*z)
  }
  function detail(kind,t,r,amount=1,angle=0,ratio=1){
    const track={kind,t,count:counts[kind]}
    player.begin([track])
    const img=player.sample(track,amount)
    c.save()
    c.rotate(angle)
    c.globalCompositeOperation='screen'
    register(c,img,r,ratio)
    c.restore()
  }
  function shade(r){
    if(!r)return
    const g=c.createRadialGradient(0,0,r*.58,0,0,r)
    g.addColorStop(0,'#000');g.addColorStop(.8,'#020507ed');g.addColorStop(1,'#02050700')
    c.fillStyle=g;c.fillRect(-r,-r,r*2,r*2)
  }
  function soften(z,img){
    const y=img.height*z/2
    for(const d of [1,-1]){
      const g=c.createLinearGradient(0,cy+y*d,0,cy+(y*.76)*d)
      g.addColorStop(0,'#030506');g.addColorStop(1,'#03050600')
      c.fillStyle=g;c.fillRect(0,cy+y*d,w,-d*y*.24)
    }
  }
  function front(){
    const t=E(.75,2.55),f=E(1.67,2.54)
    const base=vertical?Math.min(w/1100,h/900):w/1740
    const z=macro(base*(.955+.045*intro),m/112,t)
    const X=cx+(1010-(vertical?928:776))*base*(1-t)
    const Y=mix(h*(vertical?.61:.54)-22*base,cy,t)
    c.save();c.translate(X,Y);c.scale(z,z);c.translate(-1010,-473)
    c.globalAlpha=.21+.71*intro+.08*E(0,1)
    c.drawImage(a.car,0,0)
    const beam=E(.79,1.29)*(1-E(1.85,2.56))
    for(const x of [526,1010])light(c,x,x===526?470:473,152,beam*.88)
    const sweep=(intro+E(0,.92))/2
    light(c,1880*sweep,476,310,.27*Math.sin(sweep*Math.PI),'205,240,229')
    c.restore()
    for(const [y,d] of [[Y-473*z,1],[Y+468*z,-1]]){
      const g=c.createLinearGradient(0,y,0,y+d*z*130)
      g.addColorStop(0,'#030506');g.addColorStop(1,'#03050600')
      c.fillStyle=g;c.fillRect(0,y,w,d*z*130)
    }
    if(u<1.67)return
    c.save();c.translate(X,Y)
    const r=mix(z*61,m*(.41+.34*E(2.45,3.8)),f)
    const outer=portal(cx,cy,0,w,h,E(1.86,2.57))
    shade(outer*1.72)
    detail('lamp',E(1.74,3.48),r,Math.min(1,f*2.7),.94*(1-E(2.07,2.55)),.55+.45*E(2.06,2.55))
    light(c,0,0,r*1.25,1.1*(1-f))
    reflection(c,r,E(2.08,3.25),.8)
    glass(c,r,E(2.45,3.42))
    c.restore()
  }
  function floor(){
    const t=clamp((position[1]+1.92)/3.48)
    const z=Math.max(w/1774,h/887)*macro(1,2.95,t)
    center(a.floor,z,887,444,cx,cy-36*z*t)
    light(c,cx+.39*m,cy-.29*m,m,.27*Math.sin(t*Math.PI))
  }
  function motor(){
    const z=Math.max(w/1380,Math.min(w/898,h/850))*(1.04+.1*E(4.65,5.6)+.76*E(5.58,6.45))
    bg();center(a.engine,z*1440/a.engine.width);soften(z*1440/a.engine.width,a.engine)
    if(u<5.68)return
    const t=E(5.68,6.44)
    c.save();c.translate(cx,cy)
    const r=mix(120*z,m*.443,t)
    shade(portal(cx,cy,0,w,h,t)*1.77)
    detail('piston',E(5.85,7.17),r,t)
    glass(c,r*1.05,t)
    light(c,r*.67,-r*.52,r,.18*t)
    reflection(c,r,t,.41);c.restore()
  }
  function exhaust(){
    bg()
    const z=Math.max(w/1410,Math.min(w/680,h/815))*macro(1,3,E(7.23,8.17))
    center(a.exhaust,z*1440/a.exhaust.width);soften(z*1440/a.exhaust.width,a.exhaust)
    light(c,cx,cy,m,.22*E(7.46,8.11),'255,115,53')
  }
  function rear(final=false){
    bg()
    const retreat=final?1:E(7.89,8.85),leave=final?clamp((u-11)/.66):0
    const close=final?E(11.62,11.91):0
    const units=Math.min(w/1600,h/1610)
    const scale=final?units/(1+33*leave**3):macro(m/83,units,retreat)
    const ground=cy+.045*h
    const X=cx+45*scale*(1-retreat)+.1*w*E(8.7,9.24)*(final?0:1)
    const Y=mix(cy-746*scale,ground-468*scale,retreat)
    const z=Math.max(w/1672,h/875)*(1+.09*(1-retreat))
    c.save();c.translate(cx,ground);c.scale(z,z);c.translate(-836,-492)
    c.drawImage(a.garage,0,0)
    if(close){
      const end=155+435*close
      c.fillStyle='#0c1015';c.fillRect(402,145,868,end-145)
      for(let y=end;y>150;y-=26){
        c.fillStyle='#030506';c.fillRect(402,y-4,868,4)
        c.fillStyle='#293038';c.fillRect(402,y-6,868,2)
      }
      c.fillStyle='rgba(2,5,7,'+close*.89+')';c.fillRect(0,0,1672,941)
    }
    c.restore()
    if(leave>=1)return
    c.save();c.translate(X,Y);c.scale(scale,scale);c.translate(-887,0)
    c.globalAlpha=1-ease(.75,1,leave)
    c.save();c.translate(0,1748);c.scale(1,-1);c.globalAlpha*=.26;c.drawImage(a.rear,0,0);c.restore()
    c.save();c.translate(887,855);c.scale(1,.15)
    c.fillStyle='#000c';c.beginPath();c.arc(0,0,701,0,Math.PI*2);c.fill();c.restore()
    c.drawImage(a.rear,0,0)
    for(const x of [452,1318]){
      light(c,x,370,244,.46+.5*E(10.98,11.17),'255,28,8')
      c.save();c.translate(x,1220);c.scale(.37,1);light(c,0,0,465,.37,'255,31,9');c.restore()
    }
    c.restore()
  }
  function side(){
    bg()
    const t=E(9.46,10.64),pan=E(9.45,10.41)
    const z=macro(m/363,Math.min(w/1660,h/1030),t)
    const X=mix(1322,836,pan)-145*Math.sin(Math.PI*pan),Y=mix(595,473,t)
    center(a.side,z,X,Y)
    if(t>.8)soften(z,a.side)
    const focus=E(9.06,9.33)*(1-E(9.52,9.79))
    if(focus){
      c.save();c.translate(cx+(1322-X)*z,cy+(595-Y)*z)
      c.rotate(Math.PI)
      c.fillStyle='#020305'
      iris(c,z*101*focus,()=>c.fillRect(-w,-h,w*2,h*2))
      detail('brake',E(9.06,9.79),105*z,focus*.57)
      c.restore()
    }
    light(c,cx+(1450-1100*E(9.54,10.66)-X)*z,cy+(420-Y)*z,325*z,.32,'177,255,242')
  }
  function open(t,first,second){
    if(t<1)first()
    if(t<=0)return
    if(t>=1)return second()
    const r=portal(cx,cy,0,w,h,t)
    c.save();c.translate(cx,cy)
    iris(c,r,()=>{c.translate(-cx,-cy);second()})
    glass(c,r*1.05,t);c.restore()
  }
  bg()
  if(u<4.66)open((u-3.02)/.96,front,floor)
  else if(u<6.78)pass(c,w,h,(u-4.66)/.58,floor,motor,.36)
  else if(u<7.74)pass(c,w,h,(u-6.78)/.56,motor,exhaust,-.18)
  else if(u<8.83)open((u-7.74)/.51,exhaust,rear)
  else if(u<10.64)pass(c,w,h,(u-8.83)/.43,rear,side,.08)
  else pass(c,w,h,(u-10.64)/.43,side,()=>rear(true),.08)
}
