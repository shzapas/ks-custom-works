import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch()
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true})
 const cdp=await page.context().newCDPSession(page)
 await page.goto('http://127.0.0.1:3808/')
 await page.waitForSelector('#film[data-ready=true]')
 const readings=[]
 for(let i=0;i<=30;i++){
  if(i)await page.evaluate(async()=>{
    const dy=document.querySelector('#film').offsetHeight-innerHeight
    for(let n=0;n<=20;n++){
      scrollTo(0,dy*(1-Math.abs(1-n/10)))
      await new Promise(f=>requestAnimationFrame(f))
    }
  })
  if(i%5===0){
   await page.waitForTimeout(900)
   await page.waitForFunction(()=>+document.querySelector('#film').dataset.pending===0)
   await cdp.send('HeapProfiler.collectGarbage')
   const info=await page.evaluate(()=>({elements:document.getElementsByTagName('*').length,...document.querySelector('#film').dataset}))
   readings.push({cycles:i,...info,...await cdp.send('Memory.getDOMCounters'),js:(await cdp.send('Runtime.getHeapUsage')).usedSize})
   console.log(readings.at(-1))
   writeFileSync('../reports/memory4.json',JSON.stringify(readings,null,2))
  }
 }
}finally{await browser.close()}
