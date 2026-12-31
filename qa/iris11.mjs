import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
const root=resolve(process.argv[2]||'/tmp/ctrl11')
const b=await chromium.launch()
const p=await b.newPage({viewport:{width:480,height:320}})
await p.route('http://ks.test/**',r=>{
 const file=new URL(r.request().url()).pathname.slice(1)
 return file?r.fulfill({path:resolve(/png$/.test(file)?root:'../cinematic',file)}):r.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas width="480" height="320"></canvas>'})
})
await p.goto('http://ks.test/')
for(const [i,t] of [0,.28,.58,.86,1].entries()){
 await p.evaluate(async t=>{
 const {iris,plate,preload,light}=await import('/engine.mjs')
 const [img,f]=await Promise.all([preload('bore.webp'),preload((t<.65?0:t<1?12:24)+'.png')])
 const c=document.querySelector('canvas').getContext('2d')
 c.setTransform(1,0,0,1,240,160)
 c.fillStyle='#040505';c.fillRect(-240,-160,480,320)
 plate(c,img,[622,606,472,486],215+t*70)
 iris(c,t*300,()=>c.drawImage(f,-240,-180,480,360))
 light(c,0,-300*t,105,.25)
 },t)
 await p.screenshot({path:root+'/proof'+i+'.jpg'})
}
await b.close()
