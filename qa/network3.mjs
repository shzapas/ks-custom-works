import { chromium } from 'playwright'
import { readFile,writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
// Browser-local response budget. Deliver complete objects serially, never exceed 4 Mbit/s.
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:3})
 let queue=Promise.resolve(),bytes=0
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.route('**/*',async route=>{
   const u=new URL(route.request().url())
   assert.equal(u.origin,'http://film.test')
   const path=u.pathname==='/'?'index.html':u.pathname.slice(1)
   const file=await readFile('../dist/'+path)
   await wait(150)
   queue=queue.then(async()=>{
     await wait(Math.ceil(file.length/500))
     bytes+=file.length
     await route.fulfill({path:'../dist/'+path})
   })
   await queue
 })
 await page.addInitScript(()=>{
   window.lcp=0
   new PerformanceObserver(list=>{for(const e of list.getEntries())window.lcp=e.startTime})
    .observe({type:'largest-contentful-paint',buffered:true})
 })
 await page.goto('http://film.test/')
 await page.waitForFunction(()=>document.querySelector('.track button').getAttribute('aria-current')==='true')
 const ready=await page.evaluate(()=>performance.now())
 await page.evaluate(()=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*.21))
 await page.waitForSelector('.gpu',{state:'attached'})
 await page.waitForFunction(()=>document.querySelector('.chapter b').textContent==='03'&&Math.abs(Number(document.querySelector('#film').dataset.progress)-.21)<.003)
 const cut=await page.evaluate(()=>performance.now())
 await page.waitForSelector("#film[data-ready=true]")
 await page.waitForTimeout(500)
 const lcp=await page.evaluate(()=>window.lcp)
 await page.click('header .book')
 assert(await page.locator('#booking-form').isVisible())
 assert.deepEqual(errors,[])
 const result={bytes,ready,cut,lcp,errors}
 console.log(result)
 await writeFile('../reports/network3.json',JSON.stringify(result,null,2))
}finally{await browser.close()}
