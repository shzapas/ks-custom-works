/** Isolated initial-load test. Run on loopback. Never scroll until the first LCP snapshot. */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const url=process.env.URL||'http://127.0.0.1:3811/'
assert.equal(new URL(url).hostname,'127.0.0.1')
const out='../reports/qa11-cold'+(process.env.TAG||'')+'.json'
const results=[]
function observe() {
  const stats = window.stats = {lcp:null, cls:0, events:[]}
  const proto = CanvasRenderingContext2D.prototype
  const draw = proto.drawImage
  proto.drawImage = function(...args) {
    const result = draw.apply(this,args)
    if (this.canvas.closest('#film')) {
      stats.firstDraw = Math.round(performance.now())
      proto.drawImage = draw
    }
    return result
  }
  let first = -Infinity, last = -Infinity, value = 0
  for (const type of ['largest-contentful-paint','layout-shift','event']) {
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) {
        if (type === 'largest-contentful-paint') {
          stats.lcp = e.startTime
          stats.element = e.element?.tagName
        } else if (type === 'layout-shift' && !e.hadRecentInput) {
          if (e.startTime - last >= 1000 || e.startTime - first >= 5000) {
            first = e.startTime
            value = 0
          }
          value += e.value
          last = e.startTime
          stats.cls = Math.max(stats.cls,value)
        } else if (type === 'event' && e.interactionId) stats.events.push(e.duration)
      }
    }).observe({type,buffered:true,durationThreshold:16})
  }
}
const browser=await chromium.launch()
try{
  for(let n=1;n<=3;n++){
    for(const [width,height,deviceScaleFactor] of [[1440,900,1],[390,844,3]]){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor,isMobile:width<500,hasTouch:width<500})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
      await page.addInitScript(observe)
      const cdp=await page.context().newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:500000,uploadThroughput:125000})
      await page.goto(url)
      await page.waitForFunction(()=>window.stats.firstDraw!=null)
      await page.waitForTimeout(1850)
      const initial=await page.evaluate(()=>({...window.stats,bytes:performance.getEntries().reduce((s,e)=>s+(e.transferSize||0),0)}))
      const result={url,n,width,height,deviceScaleFactor,version:browser.version(),initial,errors}
      console.log(n,width,initial)
      await page.close()
      results.push(result)
      writeFileSync(out,JSON.stringify(results,null,2))
      if(errors.length)process.exitCode=1
    }
  }
}finally{await browser.close()}
