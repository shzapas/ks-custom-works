import {approach} from '../one/scrub.mjs'
import {firefox} from 'playwright'
import {launch} from './harness.mjs'
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'

// Deterministic input at 60 samples per second. It does not measure rendered FPS.
for (const tau of [0,16,32,55,90]) {
  const dt = 1000/60
  let p = 0, prev = 0, jump = 0, lag = 0
  for (let i=0;i<60;i++) {
    // 20 wheel pulses over 1 s, total travel 20% of the film.
    const goal = (Math.floor(i/3)+1)/100
    p = approach(p,goal,dt,tau)
    jump = Math.max(jump,Math.abs(p-prev))
    lag = Math.max(lag,Math.abs(goal-p))
    prev = p
  }
  let settle = 0
  while (p!==.2 && settle<2000) {
    p=approach(p,.2,dt,tau)
    settle += dt
  }
  let reverse = 0
  while (p!==.08 && reverse<2000) {
    p=approach(p,.08,dt,tau)
    assert(p>=.08 && p<=.2)
    reverse+=dt
  }
  console.log({tau,jumpPct:+(100*jump).toFixed(3),lagPct:+(100*lag).toFixed(3),settleMs:Math.round(settle),reverseMs:Math.round(reverse)})
}
if (process.argv.includes('--math')) process.exit()

const script = readFileSync(new URL('../one/scrub.mjs',import.meta.url))
const fixture = readFileSync(new URL('../cinematic/frames/brake0.webp',import.meta.url))
for (const engine of ['chromium','webkit','firefox']) {
  const browser = engine==='firefox' ? await firefox.launch() : await launch(engine)
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2})
    const errors = []
    const requests = []
    page.on('pageerror',e=> errors.push(e.message))
    await page.route('http://proof.test/**',async route=>{
      const path=new URL(route.request().url()).pathname
      if (path==='/scrub.mjs') return route.fulfill({contentType:'text/javascript',body:script})
      if (path.startsWith('/sequence/')) {
        const i=+path.slice(-8,-5)
        assert(Number.isInteger(i)&&i>=0&&i<=100)
        requests.push(i)
        if (i===45) return route.fulfill({status:404})
        return route.fulfill({contentType:'image/webp',body:fixture})
      }
      return route.fulfill({contentType:'text/html',body:`<!doctype html>
      <style>body{margin:0}main{height:800vh}canvas{position:sticky;top:0;width:100%;height:100vh;display:block}</style>
      <main data-count="101" data-mode="lite"><canvas></canvas></main><footer>Service</footer>
      <script type="module">
        import {scrub} from './scrub.mjs'
        window.h=document.querySelector('main')
        window.draws=0
        window.api=scrub(h,document.querySelector('canvas'),(ctx,w,height,p,img,i)=>{
          if(!img.width||!img.height)throw Error('Empty image')
          ctx.drawImage(img,0,0,w,height)
          window.draws++
        })
      </script>`})
    })
    await page.goto('http://proof.test/')
    const wait = n => page.waitForFunction(n=> h.dataset.ready==='true' &&
      Math.abs(+h.dataset.progress-n)<1e-5 &&
      Math.abs(+h.dataset.frame-Math.round(n*100)/100)<1e-5,n)
    const seek = async n=>{ await page.evaluate(n=>api.seek(n),n); await wait(n) }
    await wait(0)
    await page.waitForFunction(()=>+h.dataset.buffer===8)
    assert(requests.length<=8)
    await seek(.572)
    await page.setViewportSize({width:844,height:390})
    await page.waitForTimeout(140)
    await wait(.572)
    const ratio=await page.evaluate(()=>scrollY/(h.offsetHeight-innerHeight))
    assert(Math.abs(.572-ratio)<.001, 'Lost position '+ratio)
    for (const p of [.11,.9,.29,1,0,.33,.325,.31,.325]) await seek(p)
    await page.evaluate(()=>{h.dataset.mode='ultra'})
    await page.waitForFunction(()=>+h.dataset.buffer>8)
    await page.evaluate(()=>{h.dataset.mode='lite'})
    await page.waitForFunction(()=>+h.dataset.buffer<=8)
    await page.evaluate(()=>api.seek(.45))
    await page.waitForFunction(()=>+h.dataset.failures>=2&&Math.abs(+h.dataset.frame-.45)<.011)
    assert.equal(requests.filter(i=>i===45).length,2)
    await page.evaluate(()=>scrollTo(0,(h.offsetHeight-innerHeight)*.8))
    await wait(.8)
    await page.emulateMedia({reducedMotion:'reduce'})
    await wait(0)
    await page.waitForFunction(()=>+h.dataset.buffer===1)
    const result=await page.evaluate(()=>{
      const stats={...h.dataset,draws}
      api.dispose()
      return {stats,after:{buffer:h.dataset.buffer,pending:h.dataset.pending}}
    })
    assert.deepEqual(result.after,{buffer:'0',pending:'0'})
    assert.deepEqual(errors,[])
    console.log(engine,browser.version(),result)
  } finally {await browser.close()}
}
