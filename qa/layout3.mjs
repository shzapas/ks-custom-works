import { writeFileSync } from 'node:fs'
import { launch, visit, navigate, seek } from './harness.mjs'
import assert from 'node:assert/strict'

function observe() {
  const stats = window.stats = {lcp:null, cls:0, shifts:[], events:[]}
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
          stats.shifts.push([e.startTime,e.value,e.sources.map(s=>s.node?.className||s.node?.tagName)])
          last = e.startTime
          stats.cls = Math.max(stats.cls,value)
        } else if (type === 'event' && e.interactionId) stats.events.push(e.duration)
      }
    }).observe({type,buffered:true,durationThreshold:16})
  }
}

async function sweep(page, duration) {
  return page.evaluate(async duration => {
    const host = document.querySelector('#film')
    const range = host.offsetHeight - innerHeight
    const canvas = host.querySelector('canvas')
    const times = []
    const frames = new Set()
    const tick = () => new Promise(resolve => requestAnimationFrame(resolve))
    const start = await tick()
    let last = start
    do {
      const t = await tick()
      const p = Math.min(1,(t-start)/duration)
      times.push(t-last)
      last=t
      frames.add(host.dataset.progress)
      scrollTo(0,range * (1-Math.abs(2*p-1)))
    } while(last-start < duration)
    times.sort((a,b) => a-b)
    return {
      ms: Math.round(last-start), callbacks:times.length, positions:frames.size,
      rafHz: +(times.length*1000/(last-start)).toFixed(1), p95ms:+times[Math.floor(.95*times.length)].toFixed(1),
      buffer:[canvas.width,canvas.height]
    }
  }, duration)
}

async function memory(cdp) {
  await cdp.send('HeapProfiler.collectGarbage')
  const {usedSize} = await cdp.send('Runtime.getHeapUsage')
  return {js:usedSize, ...await cdp.send('Memory.getDOMCounters')}
}

const browser = await launch('chromium')
const results = []
try {
  for (const [profile,slow] of [[[390,844,3],false]]) {
    const {page,errors} = await visit(browser,profile)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
    if (slow) await cdp.send('Network.emulateNetworkConditions',{
      offline:false,latency:150,downloadThroughput:500000,uploadThroughput:125000
    })
    await page.addInitScript(observe)
    await navigate(page)
    await page.waitForFunction(()=>window.stats.firstDraw != null,null,{timeout:30000})
    await page.waitForTimeout(2000)
    const result = {
      version:browser.version(), profile, slow, errors,
      initial: await page.evaluate(()=>({
        ...window.stats,
        load:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),
        bytes: performance.getEntries().reduce((s,e)=>s+(e.transferSize||0),0)
      }))
    }
    await page.waitForSelector("#film[data-settled=true]",{timeout:20000}); result.mode=await page.locator("#film").getAttribute("data-quality"); await seek(page,.21)
    assert(await page.locator('#film .screen canvas').isVisible())
    if (!slow) {
      await sweep(page,1300)
      result.motion = await sweep(page,6000)
      result.memory = [await memory(cdp)]
      for(let i=1;i<=15;i++) {
        await sweep(page,400)
        if(i%5===0) result.memory.push(await memory(cdp))
      }
    }
    await page.click('header .book')
    await page.waitForSelector('#booking-form')
    await page.fill('[name=vehicle]','QA')
    await page.click('#copy-contact')
    await page.waitForTimeout(300)
    result.end = await page.evaluate(()=>window.stats)
    await page.close()
    if (errors.length) process.exitCode = 1
    results.push(result)
    writeFileSync('../reports/layout3.json',JSON.stringify(results,null,2))
    console.log(JSON.stringify(result))
  }
} finally { await browser.close() }
