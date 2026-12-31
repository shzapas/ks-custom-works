import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const url=process.argv[2]||'http://127.0.0.1:3808/'
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
try{
 await page.goto(url)
 await page.waitForSelector('#film[data-ready=true]')
 assert.equal(await page.locator('[data-price-category]').count(),15)
 assert.equal(await page.locator('form[action], [type=submit]').count(),0)
 const state=()=>page.evaluate(()=>({...document.querySelector('#film').dataset}))
 const initial=await state()
 await page.tap('#play')
 await page.waitForFunction(()=>+document.querySelector('#film').dataset.frame>.1)
 await page.tap('#play')
 await page.waitForTimeout(300)
 const held=await state()
 await page.waitForTimeout(200)
 assert.equal((await state()).progress,held.progress)
 const probes=[]
 for(const [mode,frame] of [['ultra',30],['balanced',70],['lite',120]]){
  await page.selectOption('select[aria-label="Качество графики"]',mode)
  await page.fill('#seek',String(frame))
  await page.waitForFunction(t=>Math.abs(+document.querySelector('#film').dataset.frame-t)<.00001,frame/120)
  const d=await state()
  assert.equal(d.mode,mode)
  assert(+d.buffer<=+d.capacity)
  probes.push(d)
 }
 await page.fill('#seek','30')
 await page.waitForSelector('.notes a[href="#service-optics"]')
 await page.tap('.notes a')
 await page.waitForFunction(()=>location.hash==='#service-optics')
 await page.tap('header .book')
 await page.waitForFunction(()=>location.hash==='#booking')
 assert.deepEqual(errors,[])
 const out={url,initial,held,probes,errors}
 console.log(out)
 writeFileSync('../reports/'+(process.argv[2]?'public':'transport')+'4.json',JSON.stringify(out,null,2))
}finally{await browser.close()}
