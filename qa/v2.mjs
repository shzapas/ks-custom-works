import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {firefox} from 'playwright'
import {launch, visit, seek, url} from './harness.mjs'

const viewports = [
  [1440,900,1], [390,844,3], [375,667,2], [428,926,3],
  [360,800,3], [412,915,2.625], [768,1024,2], [320,568,2], [844,390,3]
]
const points = [0,.21,.27,.32,.38,.43,.53,.59,.62,.73,.85,1]
const cases = new RegExp(process.env.CASES || '.*')
const results = []
const signature = Object.fromEntries(['index.html','film.css','engine.mjs','runtime.mjs','film.mjs','transitions.mjs','atlas.webp'].map(file=>[file,createHash('sha256').update(readFileSync('../dist/'+file)).digest('hex')]))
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

// The same sampled RGB comparison as v1. Keep pixels in the browser so that
// WebKit does not have to serialize millions of byte values to the test process.
async function installProbe(page) {
  await page.evaluate(()=>{
    const target = document.createElement('canvas')
    target.width = 64
    target.height = 40
    const ctx = target.getContext('2d',{willReadFrequently:true})
    const frames = new Map()
    window.probe = (reference,store=false) => {
      ctx.clearRect(0,0,64,40)
      ctx.drawImage(document.querySelector('#film canvas'),0,0,64,40)
      const pixels=ctx.getImageData(0,0,64,40).data
      const old=frames.get(reference)
      let peak=0, sum=0, delta=0
      for(let i=0;i<pixels.length;i++){
        if((i&3)===3)continue
        peak=Math.max(peak,pixels[i])
        sum+=pixels[i]
        if(old)delta+=Math.abs(pixels[i]-old[i])
      }
      if(store)frames.set(reference,pixels)
      const n=pixels.length*.75
      const chapter=document.querySelector('.chapter b').textContent
      return {peak,detail:document.querySelector('#film').dataset.detail,mean:+(sum/n).toFixed(2),mae:old?+(delta/n).toFixed(3):null,chapter}
    }
  })
}

async function shot(page,p,store=true){
  await seek(page,p)
  if(page.settle&&p>=.133&&p<=.838)await page.waitForFunction(()=>document.querySelector('#film').dataset.detail==='full')
  const frame=await page.evaluate(([key,save])=>window.probe(key,save),[p,store])
  assert(frame.peak>40 && frame.mean>1,'Blank at '+p+' '+JSON.stringify(frame))
  if(!store)assert(frame.mae!==null && frame.mae<8,'Reverse mismatch '+p+' '+frame.mae)
  return frame
}

async function resume(page,r){
  const before=await page.evaluate(()=>document.querySelector('#film').dataset.progress)
  await page.evaluate(()=>{
    const film=document.querySelector('#film')
    for(const [key,value] of [['hidden',true],['visibilityState','hidden']])
      Object.defineProperty(document,key,{value,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
    scrollTo(0,(film.offsetHeight-innerHeight)*.53)
  })
  await page.waitForTimeout(100)
  const paused=await page.evaluate(()=>document.querySelector('#film').dataset.progress)
  await page.evaluate(()=>{
    delete document.hidden
    delete document.visibilityState
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#film').dataset.progress)-.53)<.003)
  if(page.settle)await page.waitForFunction(()=>document.querySelector('#film').dataset.detail==='full')
  r.resume={held:before===paused, ...await page.evaluate(()=>window.probe(.53))}
  assert(r.resume.held && r.resume.mae<8,'Visibility mismatch '+JSON.stringify(r.resume))
}

async function orientation(page,r){
  const changes=[]
  for(const [width,height] of [[r.height,r.width],[r.width,r.height]]){
    await page.setViewportSize({width,height})
    await page.waitForFunction(w=>innerWidth===w,width)
    await layout(page)
    const p=width>height?.62:.32
    changes.push(await shot(page,p))
  }
  r.orientation=changes
}

async function movie(page,r,extended){
  page.setDefaultTimeout(10000)
  await page.waitForSelector('#film[data-ready=true][data-quality=lite]',{timeout:25000})
  await installProbe(page)
  assert.equal(await page.locator('.track button').count(),8)
  page.settle=extended
  r.frames={}
  for(const p of points)r.frames[p]=await shot(page,p)
  const chapters=[...new Set(points.map(p=>r.frames[p].chapter))]
  assert.equal(chapters.length,8,'Missing chapter '+chapters)
  r.reverseMAE=[]
  for(const p of points.slice(1,-1).reverse())r.reverseMAE.push((await shot(page,p,false)).mae)
  await page.evaluate(()=>{
    const length=document.querySelector('#film').offsetHeight-innerHeight
    for(let i=0;i<100;i++)scrollTo(0,length*(i%2))
  })
  r.burst=await shot(page,.32,false)
  if(!extended)return

  // One complete second pass and a denser sample across the optical cut.
  for(const p of points.slice(1,-1))await shot(page,p,false)
  page.settle=false
  for(let i=25;i<=38;i++)await shot(page,i/100)
  page.settle=true
  await resume(page,r)
  if(r.width===390)await orientation(page,r)
  if(r.width===1440){
    await page.locator('.track button').nth(2).click()
    await page.waitForFunction(()=>document.querySelector('.chapter b').textContent==='03')
    r.navigation=true
    await page.waitForTimeout(800)
  }
  await seek(page,.32)
  await page.waitForTimeout(500)
  const pixels=()=>page.evaluate(()=>{
    const c=document.createElement('canvas')
    c.width=64;c.height=40
    const ctx=c.getContext('2d')
    ctx.drawImage(document.querySelector('#film canvas'),0,0,64,40)
    return Array.from(ctx.getImageData(0,0,64,40).data).filter((_,i)=>i%4!==3)
  })
  const before=await pixels()
  await page.reload({timeout:30000})
  await page.waitForSelector('#film[data-ready=true][data-quality=lite]',{timeout:25000})
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#film').dataset.progress)-.32)<.003
    && document.querySelector('.chapter b').textContent==='03')
  await page.waitForFunction(()=>document.querySelector('#film').dataset.detail==='full')
  const after=await pixels()
  r.reloadMAE=+(after.reduce((s,n,i)=>s+Math.abs(n-before[i]),0)/after.length).toFixed(3)
  assert(r.reloadMAE<8,'Reload mismatch '+r.reloadMAE)
}

for(const engine of ['chromium','webkit','firefox']){
  const profiles=[...viewports.map(v=>[v,'film']),[viewports[1],'reduced'],[viewports[0],'noGL'],[viewports[1],'noJS']]
    .filter(([[width],mode])=>cases.test([engine,width,mode].join('-')))
  if(!profiles.length)continue
  const browser=engine==='firefox'?await firefox.launch():await launch(engine)
  try {
    for(const [profile,mode] of profiles){
      const [width,height,dpr]=profile
      const {page,errors}=await visit(browser,profile,{
        javaScriptEnabled:mode!=='noJS', reducedMotion:mode==='reduced'?'reduce':'no-preference',
        isMobile:dpr>1 && engine!=='firefox'
      })
      // Only public demo assets. No request may leave localhost or send a draft.
      const href=mode==='noGL'?url:url+'?quality=lite'
      await page.route(href,route=>route.request().method()==='GET'?route.continue():route.fallback())
      const result={id:[engine,width,mode].join('-'),version:browser.version(),width,height,dpr,errors}
      page.setDefaultTimeout(10000)
      try {
        if(mode==='noGL')await page.addInitScript(()=>{
          const get=HTMLCanvasElement.prototype.getContext
          window.glRequests=0
          HTMLCanvasElement.prototype.getContext=function(type,...args){
            if(type.includes('webgl')){window.glRequests++;return null}
            return get.call(this,type,...args)
          }
        })
        const res=await page.goto(href,{timeout:30000})
        assert.equal(res.status(),200)
        if(mode!=='noJS')await page.evaluate(()=>document.fonts.ready.then(()=>true))
        await layout(page)
        if(mode==='film'||mode==='noGL')await movie(page,result,mode==='film'&&[1440,390].includes(width))
        if(mode==='noGL')result.blocked=await page.evaluate(()=>window.glRequests)
        if(mode==='reduced'){
          result.travel=await page.evaluate(()=>document.querySelector('#film').offsetHeight-innerHeight)
          assert(result.travel<=2,'Reduced motion travel '+result.travel)
        }
        if(mode!=='noJS')await booking(page,dpr>1)
      } catch(e) {
        errors.push(e.message)
      } finally {
        await page.close()
        if(errors.length)process.exitCode=1
        results.push(result)
        writeFileSync('artifacts/'+(process.env.OUT||'v2')+'.json',JSON.stringify({signature,points,results},null,2))
        console.log(result.id,errors.length?errors:'OK')
      }
    }
  } finally {await browser.close()}
}
assert(results.length,'No tests selected')
