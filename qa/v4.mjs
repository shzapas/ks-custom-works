/**
 * From ks/qa, with the demo on http://127.0.0.1:3808/:
 * WEBKIT_LIBS=$(tail -1 /tmp/ks-webkit.log) node v4.mjs
 * CASES='^webkit-390-film$' writes a separate diagnostic report.
 *
 * Scroll targets use the real document. No access to scrub.seek or the scene.
 * A sampled pixel and scroll contract test, not a physical frame rate test.
 */
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {firefox} from 'playwright'
import {launch, visit, navigate} from './harness.mjs'

const profiles=[
  [390,844,3,'film'], [1440,900,1,'film'], [320,568,2,'film'],
  [375,667,2,'film'],[428,926,3,'film'],[430,932,3,'film'],
  [360,800,3,'film'],[390,844,3,'noGL'],[390,844,3,'reduced']
]
const filter=new RegExp(process.env.CASES||'.*')
const report=process.env.CASES?'../reports/browser4-subset.json':'../reports/browser4.json'
const results=[]
const baseline=readFileSync('../index.html','utf8')
const prices=[...baseline.matchAll(/<article id="(service-[^"]+)" class="service" data-price-category="([^"]+)">.*?<h3>(.*?)<\/h3><p>(.*?)<\/p>.*?<span>(.*?)<\/span>/g)].map(m=>m.slice(1))
assert.equal(prices.length,15)
async function layout(page) {
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  assert(size[0] <= size[1], 'Overflow ' + size)
  for (const id of ['services', 'booking', 'contacts']) assert(await page.locator('#' + id).isVisible(), id)
  const items = await page.locator('[data-price-category]').evaluateAll(rows => rows.map(row=>[
    row.id, row.dataset.priceCategory, ...['strong','span','b'].map(s=>row.querySelector(s).textContent)
  ]))
  assert.deepEqual(items,prices)
  const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a =>
    a.hash && document.getElementById(a.hash.slice(1)) ? 'internal' : a.href))
  const allowed = ['tel:+79836903746','https://vk.me/ks_custom_works','https://vk.ru/ks_custom_works']
  for (const link of allowed) assert(links.includes(link), link)
  for (const link of links) assert(link === 'internal' || allowed.includes(link), link)
}

async function booking(page, mobile) {
  const press = async selector => mobile ? page.tap(selector) : page.click(selector)
  for(const anchor of ['services','contacts']){
    const link='header a[href="#'+anchor+'"]'
    if(anchor==='contacts' && !await page.locator(link).isVisible())continue
    await press(link)
    await page.waitForFunction(id=>location.hash==='#'+id && document.getElementById(id).getBoundingClientRect().top < innerHeight,anchor)
  }
  await press('header .book')
  await page.waitForFunction(()=> location.hash === '#booking' && document.querySelector('#booking').getBoundingClientRect().top < innerHeight)
  for (const [category, count] of Object.entries({body:4, paint:3, noise:5, all:15, finish:3})) {
    await press('[data-price-filter=' + category + ']')
    assert.equal(await page.locator('[data-price-category]:visible').count(), count, category)
  }
  await press('[data-book=optics]')
  assert.equal(await page.inputValue('[name=service]'), 'optics')
  for (const name of ['vehicle','phone','notes','name']) await page.fill('#booking-form [name=' + name + ']', 'TEST-' + name)
  const draft = await page.inputValue('#contact-text')
  assert(draft.includes('TEST-vehicle') && draft.includes('TEST-phone') && draft.includes('оптики'))
  await page.focus('#copy-contact')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(() => window.copied), draft)
  assert.equal(await page.locator('form[action], [type=submit]').count(), 0)
  await layout(page)
}


async function film(page,result,extended) {
  await page.waitForSelector('#film[data-ready=true]',{timeout:30000})
  const trace=await page.evaluate(async extended=>{
    const host=document.querySelector('#film'), c=host.querySelector('canvas'), d=host.dataset
    const frames=+d.count
    const require=(ok,msg)=>{if(!ok)throw new Error(msg)}
    require(frames>1,'Missing sequence')
    const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    const travel=()=>host.offsetHeight-c.clientHeight
    const pos=()=>-host.getBoundingClientRect().top/travel()
    const move=p=>scrollTo({top:scrollY+host.getBoundingClientRect().top+travel()*p,behavior:'instant'})
    const buf=document.createElement('canvas')
    buf.width=48;buf.height=32
    const ctx=buf.getContext('2d',{willReadFrequently:true})
    const refs=new Map()
    let minPeak=255, minMean=255, maxMAE=0, sampled=0, maxBuffer=0, repeats=0
    const observed=new Set()
    function inspect(label){
      const size=+d.buffer, limit=+d.capacity
      require(size>0&&size<=limit,'Buffer '+size+'/'+limit)
      maxBuffer=Math.max(maxBuffer,size)
      require(document.documentElement.scrollWidth<=innerWidth,'Horizontal overflow')
      require(+d.frame>=0&&+d.frame<=1,'Invalid frame')
      observed.add(+d.frame)
      ctx.clearRect(0,0,48,32)
      ctx.drawImage(c,0,0,48,32)
      const rgb=ctx.getImageData(0,0,48,32).data
      const old=refs.get(label)
      let sum=0, peak=0, delta=0
      for(let i=0;i<rgb.length;i++)if(i%4!==3){
        sum+=rgb[i];peak=Math.max(peak,rgb[i])
        if(old)delta+=Math.abs(rgb[i]-old[i])
      }
      const n=48*32*3
      sampled++
      minPeak=Math.min(minPeak,peak)
      minMean=Math.min(minMean,sum/n)
      require(peak>16&&sum/n>0.8,'Empty sampled image at '+d.frame+' mean '+sum/n)
      if(label!==undefined){
        if(!old)refs.set(label,rgb)
        else{
          maxMAE=Math.max(maxMAE,delta/n)
          repeats++
          require(delta/n<8,'Reverse MAE '+delta/n+' at '+label)
        }
      }
    }
    const tol=()=>Math.max(.00025,1.2/travel())
    async function settle(p){
      const start=performance.now()
      const idx=Math.round(p*(frames-1))
      while(true){
        await tick()
        if(Math.abs(pos()-p)<tol()&&Math.abs(+d.progress-p)<tol()&&Math.round(+d.frame*(frames-1))===idx)break
        require(performance.now()-start<10000,'Settle timeout at '+p+' '+JSON.stringify({...d}))
      }
      inspect(p)
      return +(performance.now()-start).toFixed(1)
    }
    async function stop(p){move(p);return settle(p)}
    require(travel()>0,'No scroll range')
    await stop(0)
    const stops=[], cycles=[]
    if(extended){
      // A slow sweep through the optical assembly with a hold near the glass.
      for(let i=0;i<=48;i++){
        move(.4*i/48)
        await tick()
        if(i%4===0)inspect()
      }
      stops.push(await settle(.4))
      const anchor=+d.frame
      await new Promise(resolve=>setTimeout(resolve,300))
      inspect(.4)
      require(anchor===+d.frame&&Math.abs(+d.progress-.4)<tol(),'Drift after a hold')
      await stop(0)
      for(let round=0;round<10;round++){
        const samples=round===0?36:8
        const elapsed=[]
        for(const direction of [1,-1]){
          for(let j=1;j<=samples;j++){
            const t=direction===1?j/samples:1-j/samples
            move(t)
            await tick()
            if(j===samples/2||j===samples)inspect()
          }
          elapsed.push(await settle(direction===1?1:0))
        }
        cycles.push({round:round+1,settleMs:elapsed,buffer:+d.buffer,capacity:+d.capacity,
          skipped:+d.skipped,misses:+d.misses,failures:+d.failures})
      }
      for(let i=0;i<16;i++){
        move(i%2?.1:.9)
        await tick()
        inspect()
      }
    }
    for(const t of [.4,.5,.75,1,.75,.5,.4,0])stops.push(await stop(t))
    require(observed.size>=5,'Insufficient distinct samples')
    require(!+d.failures,'Frame load/decode failures '+d.failures)
    return {frames,mode:d.mode,cycles,stopsMs:stops,uniqueFrameIndices:observed.size,sampled,
      minPeak,minMean,maxBuffer,maxMAE,repeats,failures:+d.failures,skipped:+d.skipped,misses:+d.misses}
  },extended)
  result.trace=trace
  assert.equal(trace.frames,121)
  if(!extended)return
  await page.evaluate(()=>{
    const h=document.querySelector('#film')
    scrollTo(0,(h.offsetHeight-h.querySelector('canvas').clientHeight)*.5)
  })
  const atMiddle=()=>page.waitForFunction(()=>{
    const h=document.querySelector('#film'),d=h.dataset
    const range=h.offsetHeight-h.querySelector('canvas').clientHeight
    return Math.abs(-h.getBoundingClientRect().top/range-.5)<.003 &&
      Math.abs(+d.progress-.5)<.003 && Math.abs(+d.frame-.5)<.00001
  })
  await atMiddle()
  result.orientation=[]
  for(const [width,height] of [[844,390],[390,844]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(w=>innerWidth===w,width)
    await page.waitForTimeout(250)
    await atMiddle()
    result.orientation.push(await page.evaluate(()=>{
      const {progress,frame,buffer,capacity}=document.querySelector('#film').dataset
      return {width:innerWidth,height:innerHeight,progress,frame,buffer,capacity}
    }))
    await layout(page)
  }
}

for(const engine of ['chromium','webkit','firefox']){
  const selected=profiles.filter(([w,,,mode])=>filter.test([engine,w,mode].join('-')))
  if(!selected.length)continue
  const browser=engine==='firefox'?await firefox.launch():await launch(engine)
  try {
    for(const [width,height,dpr,mode] of selected){
      const {page,errors}=await visit(browser,[width,height,dpr],{
        isMobile:dpr>1&&engine!=='firefox',reducedMotion:mode==='reduced'?'reduce':'no-preference'
      })
      const result={id:[engine,width,mode].join('-'),version:browser.version(),width,height,dpr,errors}
      page.setDefaultTimeout(15000)
      try{
        if(mode==='noGL')await page.addInitScript(()=>{
          const get=HTMLCanvasElement.prototype.getContext
          window.blockedGL=0
          HTMLCanvasElement.prototype.getContext=function(kind,...args){
            if(String(kind).includes('webgl')){window.blockedGL++;return null}
            return get.call(this,kind,...args)
          }
        })
        await navigate(page)
        await layout(page)
        if(mode==='reduced'){
          result.travel=await page.evaluate(()=>document.querySelector('#film').offsetHeight-innerHeight)
          assert(result.travel<=2,'Reduced motion travel '+result.travel)
        }else await film(page,result,width===390&&mode==='film')
        // A Canvas-only implementation legitimately asks for zero WebGL contexts.
        if(mode==='noGL')result.blockedGL=await page.evaluate(()=>window.blockedGL)
        if([390,1440,320].includes(width)){
          await booking(page,dpr>1)
          result.booking=true
        }
      }catch(e){
        errors.push(e.message,...String(e.stack).split('\n').filter(l=>l.includes('v4.mjs')).slice(0,2))
      }finally{
        await page.close()
        if(errors.length)process.exitCode=1
        results.push(result)
        writeFileSync(report,JSON.stringify({results},null,2))
        console.log(result.id, errors.length?errors:'OK')
      }
    }
  }finally{await browser.close()}
}
assert(results.length,'No matching profiles')
