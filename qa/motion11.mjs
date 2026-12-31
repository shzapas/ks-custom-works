import {approach} from '../cinematic/engine.mjs'
import {firefox} from 'playwright'
import {launch} from './harness.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Input samples at 60 Hz. This test makes no claims about display refresh.
for(const tau of [0,16,23,32,55]){
  const dt=1000/60
  let p=0,jump=0,lag=0,settle=0,reverse=0
  for(let i=0;i<60;i++){
    const goal=(Math.floor(i/3)+1)/100
    const next=approach(p,goal,dt,tau)
    assert(next>=p&&next<=goal)
    jump=Math.max(jump,next-p)
    lag=Math.max(lag,goal-next)
    p=next
  }
  while(p!==.2&&settle<2000){
    p=approach(p,.2,dt,tau)
    settle+=dt
  }
  while(p!==.08&&reverse<2000){
    p=approach(p,.08,dt,tau)
    assert(p>=.08&&p<=.2)
    reverse+=dt
  }
  assert.equal(p,.08)
  console.log(tau,(100*jump).toFixed(3),(100*lag).toFixed(3),Math.round(settle),Math.round(reverse))
}
if(process.argv.includes('--math'))process.exit()
const script=readFileSync(new URL('../cinematic/engine.mjs',import.meta.url))
const fixture=readFileSync(new URL('../cinematic/car.webp',import.meta.url))
for(const engine of ['chromium','webkit','firefox']){
  if(process.env.ENGINE&&!process.env.ENGINE.split(',').includes(engine))continue
  const browser=engine==='firefox'?await firefox.launch():await launch(engine)
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2})
    const errors=[],requests=[]
    page.setDefaultTimeout(7500)
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('http://premium.test/**',async route=>{
      const path=new URL(route.request().url()).pathname
      if(path==='/engine.mjs')return route.fulfill({contentType:'text/javascript',body:script})
      if(path.startsWith('/seq/')){
        const i=+path.slice(5,-5)
        assert(Number.isInteger(i)&&i>=0&&i<=100)
        requests.push(i)
        if(i===45)return route.fulfill({status:404,headers:{'Cache-Control':'no-store'}})
        return route.fulfill({contentType:'image/webp',body:fixture})
      }
      return route.fulfill({contentType:'text/html',body:`<!doctype html>
        <style>body{margin:0}main{height:800vh}canvas{position:sticky;top:0;width:100%;height:100vh;display:block}
        @media(prefers-reduced-motion:reduce){main{height:100vh}}</style>
        <main><canvas></canvas></main><footer style="height:140vh">Service</footer>
        <script type="module">
          import {frameBank,direct} from './engine.mjs'
          window.h=document.querySelector('main')
          window.c=document.querySelector('canvas')
          window.created=0
          const Image=window.Image
          window.Image=class extends Image{constructor(){super();created++}}
          window.bank=frameBank({host:h,count:101,url:i=>'/seq/'+i+'.webp',limit:8,request:()=>api.request()})
          window.api=direct(h,c,(ctx,w,height,p)=>{
            const img=bank.get(p)
            ctx.fillStyle='#272525'
            ctx.fillRect(0,0,w,height)
            if(img){
              if(!img.complete||!img.naturalWidth)throw Error('Empty image')
              ctx.drawImage(img,0,0,w,height)
              h.dataset.drawn=img.src.split('/').pop().split('.')[0]
            }
          })
        </script>`})
    })
    await page.goto('http://premium.test/')
    const wait=n=>page.waitForFunction(n=>h.dataset.ready==='true'&&
      Math.abs(+h.dataset.progress-n)<1e-5&&
      +h.dataset.index===Math.round(n*100)&&+h.dataset.drawn===Math.round(n*100),n)
    const seek=async n=>{await page.evaluate(n=>api.seek(n),n);await wait(n)}
    await wait(0)
    await page.waitForFunction(()=>+h.dataset.buffer===4)
    assert(requests.length<=4)
    await seek(.572)
    await page.setViewportSize({width:844,height:390})
    await page.waitForTimeout(140)
    await wait(.572)
    const ratio=await page.evaluate(()=>scrollY/(h.offsetHeight-innerHeight))
    assert(Math.abs(.572-ratio)<.001,'Lost position '+ratio)
    for(const p of [.11,.9,.29,1,0,.33,.325,.31,.325])await seek(p)
    await page.evaluate(()=>api.seek(.45))
    await page.waitForFunction(()=>+h.dataset.failures>=2&&Math.abs(+h.dataset.index-45)===1)
    const attempts=requests.filter(i=>i===45).length
    // WebKit can satisfy a second decode of a failed URL from its negative cache.
    assert(attempts>=1&&attempts<=2)
    assert.equal(await page.evaluate(()=>+h.dataset.failures),2)
    await page.evaluate(async()=>{
      for(let j=0;j<20;j++){
        api.seek(j%2?.1:.9)
        await new Promise(resolve=>requestAnimationFrame(resolve))
      }
      scrollTo(0,(h.offsetHeight-innerHeight)*.8)
    })
    await wait(.8)
    await page.waitForFunction(()=>+h.dataset.pending===0)
    const stable=await page.evaluate(()=>+h.dataset.frames)
    await page.waitForTimeout(150)
    assert.equal(await page.evaluate(()=>+h.dataset.frames),stable)
    await page.evaluate(()=>c.dispatchEvent(new Event('contextlost')))
    assert(await page.evaluate(()=>h.dataset.context==='lost'&&c.style.visibility==='hidden'))
    await page.evaluate(()=>c.dispatchEvent(new Event('contextrestored')))
    await wait(.8)
    assert(await page.evaluate(()=>h.dataset.context==='active'&&c.style.visibility==='visible'))
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.waitForFunction(()=>+h.dataset.progress===0&&+h.dataset.buffer===0&&+h.dataset.pending===0)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&h.offsetHeight===innerHeight*8)
    await seek(.1)
    const result=await page.evaluate(()=>{
      const stats={...h.dataset,created}
      bank.dispose();api.dispose()
      return {stats,after:{buffer:h.dataset.buffer,pending:h.dataset.pending}}
    })
    assert.deepEqual(result.after,{buffer:'0',pending:'0'})
    assert(result.stats.created<=4)
    assert.deepEqual(errors,[])
    console.log(engine,browser.version(),{attempts,...result})
  }finally{await browser.close()}
}
