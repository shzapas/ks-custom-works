import {ease,light,preload} from './engine.mjs'

// Camera centred on the workshop axis. Horizontal vanishing line and survey
// points in the source plate. Rear tyres touch y=996 in the car cutout.
const horizon=483, threshold=557, top=117, left=411, gateWidth=850
const gateHeight=threshold-top
function buffer(w,h){
  const node=document.createElement('canvas')
  node.width=w;node.height=h
  return node.getContext('2d')
}
function gradient(c,x1,y1,x2,y2,stops){
  const g=c.createLinearGradient(x1,y1,x2,y2)
  for(const [p,color] of stops)g.addColorStop(p,color)
  return g
}

// All fluting, brushing and irregularities move with the slatted door.
function shutter(){
  const g=buffer(gateWidth,gateHeight)
  const panel=gateHeight/8
  for(let i=0;i<8;i++){
    const y=panel*i
    g.fillStyle=gradient(g,0,y,0,y+panel,[
      [0,'#000'],[.025,'#000'],[.05,'#495259'],[.075,'#181c1e'],
      [.16,'#282e33'],[.92,'#21262b'],[.965,'#3b4347'],[1,'#060607']])
    g.fillRect(0,y,gateWidth,panel)
    for(let j=12;j<51;j+=4){
      g.fillStyle='#15191c66';g.fillRect(0,y+j,gateWidth,1.3)
      g.fillStyle='#ffffff0a';g.fillRect(0,y+j+1.3,gateWidth,1)
    }
  }
  g.fillStyle=gradient(g,0,0,gateWidth,0,[
    [0,'#000'],[.01,'#0001'],[.03,'#fff1'],[.12,'#0004'],[.29,'#0007'],
    [.57,'#0009'],[.84,'#0003'],[.97,'#fff1'],[1,'#0009']])
  g.fillRect(0,0,gateWidth,gateHeight)
  g.fillStyle='#050608';g.fillRect(0,gateHeight-9,gateWidth,8)
  g.fillStyle='#70808c';g.fillRect(0,gateHeight-9,gateWidth,1)
  return g.canvas
}

// Precompute reflected strips only once. The direct rear view stays rigid.
function reflection(car){
  const g=buffer(768,500)
  for(let y=0;y<490;y+=2){
    g.globalAlpha=(.28+.18*Math.cos(21.3*y))*(1-y/490)
    g.drawImage(car,0,992-y*2,1536,4,5*Math.sin(13*y),y,768,2)
  }
  return g.canvas
}
function silhouette(car){
  const g=buffer(384,256)
  g.drawImage(car,0,0,384,256)
  g.globalCompositeOperation='source-in'
  g.fillStyle='#0c131d'
  g.fillRect(0,0,384,256)
  return g.canvas
}
function spill(c,x,y,width,height,a,rgb){
  c.save()
  c.translate(x,y)
  c.scale(width,height)
  light(c,0,0,1,a,rgb)
  c.restore()
}
const red='255,18,6'
export async function loadDeparture(){
  const [car,bay]=await Promise.all(['depart-rear.webp','depart-bay.webp'].map(preload))
  let door=shutter(),mirror=reflection(car),shade=silhouette(car)
  function depart(c,w,h,t){
    if(door.getContext('2d').isContextLost?.())door=shutter()
    if(mirror.getContext('2d').isContextLost?.())mirror=reflection(car)
    if(shade.getContext('2d').isContextLost?.())shade=silhouette(car)
    c.save()
    const portrait=w/h<1.1
    const scale=portrait?w/1135:Math.max(h/1035,w/1672)
    c.fillStyle='#030404'
    c.fillRect(0,0,w,h)
    c.translate(w*.5,h*(portrait?.53:.52))
    c.scale(scale,scale)
    c.translate(-836,-horizon)
    c.drawImage(bay,0,0)
    // Keep portrait negative space dark for navigation and captions.
    for(const [y,dir] of [[0,1],[941,-1]]){
      c.fillStyle=gradient(c,0,y,0,y+dir*148,[[0,'#030404'],[1,'#03040400']])
      c.fillRect(0,y-dir*2,1672,dir*151)
    }
    const lift=ease(.03,.34,t)-ease(.77,1,t)
    const brake=ease(.015,.12,t)*(1-ease(.22,.32,t))
    const travel=Math.max(0,(t-.255)/.595)
    const z=1+25*travel*travel*travel/(1+travel*.65)
    const s=(portrait?.66:.588)/z
    const contact=horizon+472*s
    const distance=ease(1.75,7,z)
    const intensity=(.42+.4*brake)*(1-ease(.72,.925,t))
    const shut=1-lift
    // Block external highlights from the floor as the door closes.
    c.fillStyle=gradient(c,0,threshold,0,1010,[
      [0,'rgba(2,4,6,'+shut*.85+')'],[1,'rgba(2,4,6,0)']])
    c.fillRect(left,threshold,gateWidth,384)
    function drawDoor(){
      if(lift>=1)return
      c.drawImage(door,0,lift*gateHeight,gateWidth,shut*gateHeight,left,top,gateWidth,shut*gateHeight)
      c.fillStyle=gradient(c,0,top,0,threshold,[[0,'#000b'],[.43,'#0001'],[1,'#0007']])
      c.fillRect(left,top,gateWidth,shut*gateHeight)
    }
    if(contact>=threshold)drawDoor()
    c.save()
    c.translate(836,contact)
    c.scale(s,s)
    c.globalAlpha=1-.76*distance
    c.drawImage(mirror,-768,0,1536,1000)
    c.globalAlpha=1
    const shadow=c.createRadialGradient(0,0,0,0,0,825)
    shadow.addColorStop(0,'#000');shadow.addColorStop(.7,'#000f');shadow.addColorStop(1,'#0000')
    c.save();c.globalAlpha=1-.77*distance;c.scale(1,.129)
    c.fillStyle=shadow;c.fillRect(-825,-825,1650,1650)
    c.restore()
    for(const sign of [-1,1]){
      spill(c,sign*488,430,256,592,intensity*.84,red)
      spill(c,sign*495,195,70,335,intensity*.6,red)
    }
    // Same focal length throughout. Lose workshop speculars beyond the sill.
    c.drawImage(car,-768,-996)
    if(distance>0){
      c.globalAlpha=.95*distance
      c.drawImage(shade,-768,-996,1536,1024)
      c.globalAlpha=1
    }
    spill(c,0,-538,872,99,intensity*.71,red)
    for(const sign of [-1,1]){
      spill(c,sign*483,-538,347,221,intensity,red)
      spill(c,sign*504,-538,98,28,intensity,'255,55,18')
    }
    if(distance>0){
      c.fillStyle='rgba(255,24,8,'+distance*intensity*1.95+')'
      c.fillRect(-557,-550,1114,26)
      for(const sign of [-1,1])spill(c,sign*494,-538,221,162,intensity*distance*1.65,red)
    }
    c.restore()
    if(contact<threshold)drawDoor()
    c.restore()
  }

  // Move past the real left jamb of the same bay. At the camera switch
  // its opaque core covers the whole viewport, including the wet floor.
  depart.jamb=(c,w,h,u)=>{
    const span=w*1.04, x=(w*1.18+span)*u-span-w*.09
    const scale=Math.max(span/388,h/456)
    const sw=span/scale, sh=h/scale
    c.save()
    c.drawImage(bay,388-sw,320-sh/2,sw,sh,x,0,span,h)
    const edge=gradient(c,x,0,x+span,0,[[0,'#000e'],[.3,'#02080a22'],[.86,'#00141633'],[1,'#000d']])
    c.fillStyle=edge
    c.fillRect(x,0,span,h)
    for(const dir of [-1,1]){
      const a=x+(dir===1?span:0)
      c.fillStyle=gradient(c,a,0,a+dir*w*.086,0,[[0,'#030508fa'],[1,'#0000']])
      c.fillRect(a,0,dir*w*.086,h)
    }
    c.restore()
  }
  return depart
}
