/** Run from qa/. REVIEW=baseline|matrix|public. Public reviews require URL except for 1.0.
 * Local matrix accepts CASES as regex. WEBKIT_LIBS is the local unpacked Debian library directory. */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { firefox } from 'playwright'
import { launch } from './harness.mjs'
const run=process.env.REVIEW||'matrix'
const remote=['baseline','public'].includes(run)
const baseurl=run==='baseline'?'https://ks-custom-works-film-10.candidcity129.chatgpt.site/':process.env.URL||'http://127.0.0.1:3811/'
if(run==='public')assert(baseurl.startsWith('https://'))
const out='../reports/qa11-'+run+(process.env.TAG||'')
const cases=new RegExp(process.env.CASES||'.*')
const results=[]
mkdirSync('review11-artifacts',{recursive:true})
writeFileSync('review11-artifacts/.gitignore','*\n')
const baseline = readFileSync('../index.html','utf8')
const prices = [...baseline.matchAll(/<article id="(service-[^"]+)" class="service" data-price-category="([^"]+)">.*?<h3>(.*?)<\/h3><p>(.*?)<\/p>.*?<span>(.*?)<\/span>/g)].map(m=>m.slice(1))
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
  await press('.book')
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

async function film(page,result,capture) {
  const shot=async label=>{if(capture)await page.screenshot({path:'review11-artifacts/'+run+'-'+result.width+'-'+label+'.jpg',quality:90,scale:'css',caret:'initial'})}
  await page.waitForFunction(()=>+document.querySelector('#film').dataset.progress>=0)
  await page.waitForTimeout(capture?1800:350)
  await shot('start')
  // Read only post-draw pixels at stable positions. Track navigation and canvas bounds separately.
  await page.evaluate(()=>{
    const host=document.querySelector('#film'), c=host.querySelector('canvas'), d=host.dataset
    const small=document.createElement('canvas')
    small.width=48;small.height=32
    const ctx=small.getContext('2d',{willReadFrequently:true})
    const snapshots=new Map(), samples=[]
    const tick=()=>new Promise(r=>requestAnimationFrame(r))
    const require=(ok,msg)=>{if(!ok)throw Error(msg)}
    const move=p=>scrollTo({top:scrollY+host.getBoundingClientRect().top+(host.offsetHeight-c.clientHeight)*p,behavior:'instant'})
    function sample(p){
      ctx.drawImage(c,0,0,48,32)
      const rgb=ctx.getImageData(0,0,48,32).data
      const old=snapshots.get(p)
      let delta=0, peak=0, sum=0
      for(let i=0;i<rgb.length;i++)if(i%4!==3){
        if(old)delta+=Math.abs(rgb[i]-old[i])
        peak=Math.max(peak,rgb[i]);sum+=rgb[i]
      }
      const n=48*32*3
      if(p!=null)snapshots.set(p,rgb)
      const round=n=>+n.toFixed(3)
      samples.push({p:+d.progress,peak,mean:round(sum/n),mae:old?round(delta/n):undefined,index:d.index})
      require(peak>16&&sum/n>.8,'Blank canvas '+JSON.stringify(samples.at(-1)))
      require(!d.capacity||+d.buffer<=+d.capacity,'Excess buffer')
      require(document.documentElement.scrollWidth<=innerWidth,'Overflow')
    }
    async function stop(p){
      move(p)
      const start=performance.now()
      do{
        await tick()
        require(performance.now()-start<8000,'Settle '+p+' '+JSON.stringify({...d}))
      }while(Math.abs(+d.progress-p)>.002)
      for(let i=0;i<25&&+d.pending>0;i++)await tick()
      sample(p)
    }
    window.qa={tick,d,samples,move,sample,stop}
  })
  const stops=remote?[.12,.2,.29,.38,.45,.5,.56,.62,.7,.76,.83,.88,.92,.96,1,.62,.38,0]:[.2,.38,.5,.62,.75,.9,1,.62,.38,0]
  for(const p of stops){
    await page.evaluate(p=>window.qa.stop(p),p)
    if(capture&&p!==0)await shot(Math.round(p*100))
  }
  result.film=await page.evaluate(async extended=>{
    const {tick,d,samples,move,sample,stop}=window.qa
    if(extended){
      for(let i=1;i<=38;i++){move(i/100);await tick();if(i%4===0)sample()}
      await stop(.38)
      const anchor=+d.progress
      await new Promise(r=>setTimeout(r,300))
      if(Math.abs(anchor-d.progress)>.002)throw Error('Drift')
      for(let i=0;i<14;i++){move(i%2?.02:.94);await tick();sample()}
      await stop(.62)
    }
    return {samples,state:{...d}}
  },result.width===390)
  if(result.width===390&&!remote){
    result.orientation=[]
    for(let [width,height] of [[844,390],[390,844]]){
      await page.setViewportSize({width,height})
      await page.waitForTimeout(500)
      const p=await page.evaluate(()=>+window.qa.d.progress)
      result.orientation.push(p)
      assert(Math.abs(.62-p)<.01,'Rotation drift '+p)
    }
    result.context=await page.evaluate(async()=>{
      const c=document.querySelector('#film canvas'), {d,sample,tick}=window.qa
      c.dispatchEvent(new Event('contextlost',{cancelable:true}))
      const lost={state:d.context,hidden:getComputedStyle(c).visibility==='hidden'}
      c.dispatchEvent(new Event('contextrestored'))
      for(let i=0;i<5;i++)await tick()
      sample()
      if(getComputedStyle(c).visibility!=='visible')throw Error('Canvas restoration failed')
      return {synthetic:true,lost,restored:d.context}
    })
    await page.reload()
    await page.waitForFunction(()=>Math.abs(+document.querySelector('#film').dataset.progress-.62)<.01)
    result.reload=true
  }
  if(capture){
    for(const id of ['services','booking','contacts']){
      await page.evaluate(id=>document.getElementById(id).scrollIntoView({behavior:'instant'}),id)
      await page.waitForTimeout(180)
      await shot(id)
    }
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
  }
}

async function test(browser,engine,width,height,dpr,mode){
  const id=engine+'-'+width+'-'+mode
  if(!cases.test(id))return
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:dpr>1,
    isMobile:engine!=='firefox'&&dpr>1,serviceWorkers:'block',reducedMotion:mode==='reduce'?'reduce':'no-preference'})
  page.setDefaultTimeout(11000)
  const errors=[]
  const result={id,version:browser.version(),url:baseurl,width,height,dpr,errors}
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>{window.copied=v}}})
    const native=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(t,...a){
      return /webgl/i.test(t)?null:native.call(this,t,...a)
    }
  })
  await page.context().route('**/*',route=>{
    const req=route.request()
    if(req.method()==='GET'&&new URL(req.url()).origin===new URL(baseurl).origin)return route.continue()
    errors.push('Forbidden '+req.method()+' '+new URL(req.url()).origin)
    return route.abort()
  })
  try{
    if(engine==='chromium')await page.addInitScript(observe)
    if(mode==='slow'){
      const cdp=await page.context().newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:500000,uploadThroughput:125000})
    }
    const response=await page.goto(baseurl,{timeout:45000})
    assert.equal(response.status(),200)
    await page.evaluate(()=>document.fonts.ready.then(()=>true))
    await layout(page)
    assert.equal(await page.locator('.track button').count(),run==='baseline'?6:8)
    if(mode==='reduce'){
      const travel=await page.evaluate(()=>document.querySelector('#film').offsetHeight-innerHeight)
      assert(travel<=2,'Reduced motion '+travel)
    }else if(mode==='slow'){
      await page.waitForFunction(()=>window.stats.firstDraw!=null)
      await page.waitForTimeout(1600)
    }else await film(page,result,remote)
    if([320,390,1440].includes(width)){
      await booking(page,dpr>1)
      result.booking=true
    }
    if(engine==='chromium')result.metrics=await page.evaluate(()=>({...window.stats,bytes:performance.getEntries().reduce((s,e)=>s+(e.transferSize||0),0)}))
  }catch(e){errors.push(e.message,...String(e.stack).split('\n').filter(l=>l.includes('review11.mjs')).slice(0,2))}
  finally{
    await page.close()
    if(errors.length)process.exitCode=1
    results.push(result)
    writeFileSync(out+'.json',JSON.stringify(results,null,2))
    console.log(id,errors.length?errors.slice(0,2):'OK')
  }
}

const profiles=remote?[[1440,900,1],[390,844,3]]:[[390,844,3],[1440,900,1],[320,568,2],[375,667,2],[428,926,3],[360,800,3],[430,932,3],[768,1024,2],[390,844,3,'reduce']]
for(const engine of remote?['chromium']:['chromium','webkit','firefox']){
  const browser=engine==='firefox'?await firefox.launch():await launch(engine)
  try {
    for(const [w,h,dpr,mode='film'] of profiles)await test(browser,engine,w,h,dpr,mode)
    if(engine==='chromium'&&!remote)await test(browser,engine,390,844,3,'slow')
  }finally{await browser.close()}
}
assert(results.length,'No profiles selected')
