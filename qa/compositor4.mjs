import {chromium} from 'playwright'
import {once} from 'node:events'
import {writeFileSync} from 'node:fs'
const b=await chromium.launch()
const results=[]
try{
 for(const [width,height,deviceScaleFactor] of [[1440,900,1],[390,844,3]]){
  const page=await b.newPage({viewport:{width,height},deviceScaleFactor,isMobile:width<500})
  const client=await page.context().newCDPSession(page)
  await page.goto('http://127.0.0.1:3808/')
  await page.waitForSelector('#film[data-ready=true]')
  await page.waitForTimeout(1750)
  const events=[]
  client.on('Tracing.dataCollected',({value})=>{for(const e of value)if(/DrawFrame$|SubmitCompositorFrame$|FramePresented$|Display::DrawAndSwap$|DroppedFrame$|^beginMovie$|^endMovie$/.test(e.name))events.push(e)})
  await client.send('Tracing.start',{categories:'blink.user_timing,cc,viz,benchmark,disabled-by-default-devtools.timeline.frame',transferMode:'ReportEvents'})
  const state=await page.evaluate(async()=>{
    const dy=document.querySelector('#film').offsetHeight-innerHeight
    const t0=performance.now(), seen=new Set()
    const host=document.querySelector('#film')
    performance.mark('beginMovie')
    while(performance.now()-t0<10000){
      const time=await new Promise(r=>requestAnimationFrame(r))
      seen.add(host.dataset.frame)
      scrollTo(0,dy*Math.min(1,(time-t0)/10000))
    }
    performance.mark('endMovie')
    return {seen:seen.size,...host.dataset}
  })
  const finished=once(client,'Tracing.tracingComplete')
  await client.send('Tracing.end')
  await finished
  const start=events.find(e=>e.name==='beginMovie').ts,end=events.find(e=>e.name==='endMovie').ts
  const counts={}
  for(const e of events)if(e.ts>=start&&e.ts<end&&!['E','e'].includes(e.ph)){
    counts[e.name]=(counts[e.name]||0)+1
  }
  const seconds=(end-start)/1e6
  results.push({state,width,height,deviceScaleFactor,seconds,counts,swapsPerSecond:(counts['Display::DrawAndSwap']||0)/seconds})
  console.log(results.at(-1))
  await page.close()
 }
 writeFileSync('../reports/compositor4.json',JSON.stringify(results,null,2))
}finally{await b.close()}
