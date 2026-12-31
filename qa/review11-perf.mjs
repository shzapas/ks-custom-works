/** Run locally with a loopback host, after functional tests and video export. No screenshot recording. */
import { chromium } from 'playwright'
import { once } from 'node:events'
import { writeFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const url=process.env.URL||'http://127.0.0.1:3811/'
assert.equal(new URL(url).hostname,'127.0.0.1')
const out='../reports/qa11-perf'+(process.env.TAG||'')+'.json'
const results=[]
if(existsSync('review11-pause')) throw Error('Paused to isolate from video recording')
const b=await chromium.launch()
const summarize=list=>{
  const arr=[...list].sort((a,b)=>a-b)
  return {n:arr.length,median:arr[Math.floor(arr.length*.5)],p95:arr[Math.ceil(arr.length*.95)-1],max:arr.at(-1)}
}
async function probe(page,cdp){
  const events=[]
  const trace=({value})=>{for(const e of value)if(/^(?:Display::DrawAndSwap|DroppedFrame|beginMovie|endMovie)$/.test(e.name))events.push(e)}
  cdp.on('Tracing.dataCollected',trace)
  await cdp.send('Tracing.start',{categories:'blink.user_timing,cc,viz,benchmark,disabled-by-default-devtools.timeline.frame',transferMode:'ReportEvents'})
  const state=await page.evaluate(async()=>{
    const host=document.querySelector('#film'),dy=host.offsetHeight-host.querySelector('canvas').clientHeight
    const t0=performance.now(),seen=new Set()
    performance.mark('beginMovie')
    while(performance.now()-t0<8000){
      const time=await new Promise(r=>requestAnimationFrame(r))
      seen.add(host.dataset.progress)
      scrollTo(0,dy*Math.min(1,(time-t0)/8000))
    }
    performance.mark('endMovie')
    return {seen:seen.size,...host.dataset}
  })
  const finished=once(cdp,'Tracing.tracingComplete')
  await cdp.send('Tracing.end')
  await finished
  cdp.off('Tracing.dataCollected',trace)
  const start=events.find(e=>e.name==='beginMovie').ts,end=events.find(e=>e.name==='endMovie').ts
  const counts={}
  for(const e of events)if(e.ts>=start&&e.ts<end&&!['E','e'].includes(e.ph))counts[e.name]=(counts[e.name]||0)+1
  const seconds=(end-start)/1e6
  return {state,seconds,counts,swapsPerSecond:(counts['Display::DrawAndSwap']||0)/seconds}
}
async function timing(page){
  const times=await page.evaluate(async()=>{
    const h=document.querySelector('#film'),dy=h.offsetHeight-h.querySelector('canvas').clientHeight
    const tick=()=>new Promise(r=>requestAnimationFrame(r))
    const times=[]
    let eventTime
    const onset=()=>eventTime??=performance.now()
    const result=x=>+x.toFixed(2)
    for(const p of [.9,.82,.74,.66,.58,.5,.42,.34,.26,.18,.1,0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1]){
      await tick()
      const origin=+h.dataset.progress, start=performance.now()
      eventTime=undefined
      window.addEventListener('scroll',onset,{passive:true})
      const first=await new Promise(resolve=>{
        const watcher=new MutationObserver(()=>{
          if(Math.abs(origin-h.dataset.progress)>.0001){
            watcher.disconnect()
            resolve(performance.now())
          }
        })
        watcher.observe(h,{attributes:true,attributeFilter:['data-progress']})
        scrollTo({top:p*dy,behavior:'instant'})
      })
      window.removeEventListener('scroll',onset)
      while(Math.abs(p-h.dataset.progress)>.001){
        await tick()
        if(performance.now()-start>2000)throw Error('Stale '+h.dataset.progress+' wanted '+p)
      }
      times.push({p,commandToDraw:result(first-start),eventToDraw:eventTime===undefined?null:result(first-eventTime),settle:result(performance.now()-start)})
    }
    return times
  })
  return {times,...Object.fromEntries(['commandToDraw','eventToDraw','settle'].map(k=>[k,summarize(times.map(e=>e[k]).filter(Number.isFinite))]))}
}
// Distinct run with forced pixel readback. This is a conservative canvas-latency probe,
// not a hardware presentation timestamp. Test changes in the first raster after each scroll.
async function pixelTiming(page){
  const times=await page.evaluate(async()=>{
    const h=document.querySelector('#film'), c=h.querySelector('canvas'),dy=h.offsetHeight-c.clientHeight
    const buf=document.createElement('canvas')
    buf.width=48;buf.height=32
    const ctx=buf.getContext('2d',{willReadFrequently:true})
    const capture=()=>{ctx.drawImage(c,0,0,48,32);return ctx.getImageData(0,0,48,32).data}
    const times=[]
    for(const p of [.88,.76,.64,.52,.44,.38,.28,.18,.09,0,.12,.23,.33,.41,.49,.59,.7,.82,.91,1]){
      await new Promise(r=>setTimeout(r,140))
      const old=capture()
      let start,actual
      const onset=()=>actual??=performance.now()
      addEventListener('scroll',onset,{passive:true})
      const hit=await new Promise(resolve=>{
        const watcher=new MutationObserver(()=>{
          const curr=capture()
          let delta=0
          for(let k=0;k<curr.length;k++)delta+=Math.abs(curr[k]-old[k])
          if(delta>curr.length*.2)finish(performance.now())
        })
        const cancel=setTimeout(()=>finish(null),1500)
        function finish(value){watcher.disconnect();clearTimeout(cancel);resolve(value)}
        watcher.observe(h,{attributes:true,attributeFilter:['data-progress']})
        start=performance.now()
        scrollTo({top:p*dy,behavior:'instant'})
      })
      removeEventListener('scroll',onset)
      times.push({p,commandToRGB:hit!=null?+(hit-start).toFixed(2):null,
        eventToRGB:hit!=null&&actual!=null?+(hit-actual).toFixed(2):null})
    }
    return times
  })
  return {times,...Object.fromEntries(['commandToRGB','eventToRGB'].map(k=>[k,summarize(times.map(e=>e[k]).filter(Number.isFinite))]))}
}
async function endurance(page,cdp){
  const history=[]
  // Always stop at the two ends of the story. Pixel sampling runs apart from the timings above.
  await page.evaluate(()=>{
    const h=document.querySelector('#film'),d=h.dataset,c=h.querySelector('canvas'),dy=h.offsetHeight-c.clientHeight
    const tick=()=>new Promise(r=>requestAnimationFrame(r))
    const buf=document.createElement('canvas')
    buf.width=48;buf.height=32
    const ctx=buf.getContext('2d',{willReadFrequently:true})
    const samples={count:0,blanks:0,minPeak:255,minMean:255,maxBuffer:0}
    function sample(){
      ctx.drawImage(c,0,0,48,32)
      const rgb=ctx.getImageData(0,0,48,32).data
      let peak=0,sum=0
      for(let j=0;j<rgb.length;j++)if(j%4!==3){peak=Math.max(peak,rgb[j]);sum+=rgb[j]}
      const mean=sum/(48*32*3)
      samples.minPeak=Math.min(samples.minPeak,peak)
      samples.minMean=Math.min(samples.minMean,mean)
      samples.maxBuffer=Math.max(samples.maxBuffer,+d.buffer||0)
      samples.count++
      if(peak<=16||mean<=.8)samples.blanks++
    }
    window.runCycles=async count=>{
      for(let i=0;i<count;i++)for(let to of [1,0]){
        for(let j=1;j<=16;j++){
          scrollTo({top:dy*(to?j/16:1-j/16),behavior:'instant'})
          await tick()
          if(j%2===0)sample()
        }
        const start=performance.now()
        while(Math.abs(d.progress-to)>.001){
          await tick()
          if(performance.now()-start>3000)throw Error('Failed to reach '+to)
        }
        sample()
      }
      return {...samples}
    }
    scrollTo({top:0,behavior:'instant'})
  })
  for(let n=0;n<=(process.env.EXTENDED?40:20);n+=5){
    const sample=await page.evaluate(count=>window.runCycles(count),n?5:0)
    await page.waitForTimeout(1000)
    await page.waitForFunction(()=>!(+document.querySelector('#film').dataset.pending))
    await cdp.send('HeapProfiler.collectGarbage')
    const {usedSize}=await cdp.send('Runtime.getHeapUsage')
    const counters=await cdp.send('Memory.getDOMCounters')
    const info=await page.evaluate(()=>({elements:document.getElementsByTagName('*').length,...document.querySelector('#film').dataset}))
    history.push({cycles:n,sample,js:usedSize,...counters,info})
  }
  return history
}
try{
  for(const [width,height,deviceScaleFactor] of [[1440,900,1],[390,844,3]]){
    if(process.env.EXTENDED&&width!==390)continue
    const page=await b.newPage({viewport:{width,height},deviceScaleFactor,isMobile:width<500})
    const cdp=await page.context().newCDPSession(page)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(url)
    await page.waitForFunction(()=>+document.querySelector('#film').dataset.progress>=0)
    await page.waitForTimeout(1900)
    const result={url,version:b.version(),width,height,deviceScaleFactor,errors}
    results.push(result)
    const save=()=>writeFileSync(out,JSON.stringify(results,null,2))
    if(!process.env.EXTENDED){
    result.compositor=await probe(page,cdp)
    await page.waitForTimeout(550)
    save()
    result.latency=await timing(page)
    console.log(width,'compositor',result.compositor.swapsPerSecond,'command',result.latency.commandToDraw,'event',result.latency.eventToDraw)
    save()
    result.canvas=await pixelTiming(page)
    save()
    }
    if(width===390&&!process.env.SKIP_CYCLES){
      result.memory=await endurance(page,cdp)
      console.log(width,'memory',result.memory.map(r=>[r.js,r.nodes,r.sample.blanks]))
      if(result.memory.at(-1).sample.blanks)process.exitCode=1
    }
    await page.close()
    if(errors.length)process.exitCode=1
    save()
  }
}finally{await b.close()}
