import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { launch, visit, navigate, seek } from './harness.mjs'

const viewports = [
  [1440,900,1], [390,844,3], [375,667,2], [428,926,3],
  [360,800,3], [412,915,2.625], [768,1024,2], [320,568,2], [844,390,3]
]
const points = [0,.18,.31,.38,.44,.55,.7,.83,1]
const cases = new RegExp(process.env.CASES || '.*')
const results = []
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

// Downsample the film itself, independent of titles, nav and controls.
async function sample(page) {
  return page.evaluate(() => {
    const target = document.createElement('canvas')
    target.width = 64
    target.height = 40
    const ctx = target.getContext('2d')
    ctx.drawImage(document.querySelector('#film canvas'), 0, 0, 64, 40)
    return Array.from(ctx.getImageData(0,0,64,40).data).filter((_,i) => i % 4 !== 3)
  })
}

async function loss(page) {
  // Synthetic 2D lifecycle, plus a separate real WebGL probe if the host offers one.
  await page.evaluate(() => document.querySelector('#film canvas').dispatchEvent(new Event('contextlost')))
  assert.equal(await page.locator('#film canvas').isVisible(),false)
  await page.evaluate(() => document.querySelector('#film canvas').dispatchEvent(new Event('contextrestored')))
  await page.waitForSelector('#film canvas')
  const outcome = await page.evaluate(async () => {
    const probe = document.createElement('canvas')
    const gl = probe.getContext('webgl')
    const ext = gl?.getExtension('WEBGL_lose_context')
    if (!ext) return 'unavailable'
    const lost = new Promise(resolve => probe.addEventListener('webglcontextlost', e=>{e.preventDefault(); resolve()}))
    const restored = new Promise(resolve => probe.addEventListener('webglcontextrestored', resolve))
    ext.loseContext()
    await Promise.race([lost,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Loss timeout")),3000))])
    await new Promise(resolve => setTimeout(resolve,150))
    ext.restoreContext()
    await Promise.race([restored,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Restore timeout")),3000))])
    return gl.isContextLost() ? 'failed' : 'restored'
  })
  await seek(page,.55)
  assert(Math.max(...await sample(page)) > 40)
  return outcome
}

async function movie(page, result, capture) {
  await page.waitForTimeout(500)
  const frames = new Map()
  result.peaks = []
  for (const p of points) {
    await seek(page,p)
    const rgb = await sample(page)
    result.peaks.push(Math.max(...rgb))
    assert(Math.max(...rgb) > 40, 'Blank frame at ' + p)
    frames.set(p,rgb)
    // WebKit Playwright screenshots inject an inline "body {}" sheet blocked by CSP.
    // Export only Canvas there, so real CSP violations remain observable.
    if (capture && result.id.startsWith('webkit')) {
      const jpeg = await page.evaluate(()=>document.querySelector('#film canvas').toDataURL('image/jpeg',.87))
      writeFileSync('artifacts/' + result.id + '-' + Math.round(p*100) + '.jpg', Buffer.from(jpeg.split(',')[1],'base64'))
    } else if (capture) await page.screenshot({path:'artifacts/' + result.id + '-' + Math.round(p*100) + '.jpg', quality:87, caret:'initial',scale:'css'})
  }
  result.reverseMAE = []
  for (const p of points.slice(1,-1).reverse()) {
    await seek(page,p)
    const rgb = await sample(page)
    const expected = frames.get(p)
    const mae = rgb.reduce((s,n,i) => s + Math.abs(n - expected[i]),0) / rgb.length
    result.reverseMAE.push(+mae.toFixed(3))
    assert(mae < 8, 'Reverse mismatch ' + p + ' ' + mae)
  }
  await page.evaluate(() => {
    const length = document.querySelector('#film').offsetHeight - innerHeight
    for (let i=0; i<100; i++) scrollTo(0,length*(i%2))
  })
  await seek(page,.38)
  if (capture) {
    await page.waitForTimeout(500) // WebKit commits scroll history asynchronously
    await page.reload({timeout:15000})
    // Progress is set even before decode finishes. Wait for the scene itself,
    // then compare it with the original .38 frame, not with the CSS poster.
    await page.waitForFunction(() => Math.abs(Number(document.querySelector('#film').dataset.progress)-.38) < .003
      && document.querySelector('.chapter b').textContent === '03')
    const after = await sample(page)
    const expected = frames.get(.38)
    const diff = after.reduce((sum,n,i)=>sum + Math.abs(n-expected[i]),0) / after.length
    result.reloadMAE = +diff.toFixed(3)
    assert(diff < 8, 'Reload mismatch ' + diff)
    result.reload = true
    if (result.width === 1440 && result.id.startsWith('chromium')) result.probe = await loss(page)
  }
}

for (const engine of ['chromium','webkit']) {
  const browser = await launch(engine)
  try {
    for (const [profile,mode] of [...viewports.map(v=>[v,'film']), [viewports[1],'reduced'], [viewports[0],'noGL'], [viewports[1],'noJS']]) {
      const [width,height,dpr] = profile
      if (!cases.test([engine,width,mode].join('-'))) continue
      const {page,errors} = await visit(browser, profile, {
        javaScriptEnabled:mode !== 'noJS', reducedMotion: mode === 'reduced' ? 'reduce' : 'no-preference'
      })
      const result = {id:[engine,width,mode].join('-'), version:browser.version(), width,height,dpr,errors}
      try {
        if (mode === 'noGL') await page.addInitScript(() => {
          const get = HTMLCanvasElement.prototype.getContext
          window.glRequests = 0
          HTMLCanvasElement.prototype.getContext = function(type,...args) {
            if (type.includes('webgl')) { window.glRequests++; return null }
            return get.call(this,type,...args)
          }
        })
        await navigate(page)
        await layout(page)
        if (mode === 'film' || mode === 'noGL') await movie(page,result,mode==='film' && [1440,390].includes(width))
        if (mode === 'noGL') assert.equal(await page.evaluate(()=>window.glRequests),0)
        if (mode === 'reduced') {
          result.travel = await page.evaluate(()=> document.querySelector('#film').offsetHeight - innerHeight)
          assert(result.travel <= 2, 'Reduced motion travel ' + result.travel)
        }
        if (mode !== 'noJS') await booking(page,dpr>1)
      } catch (e) {
        errors.push(e.message)
        await page.screenshot({path:'artifacts/' + result.id + '-error.jpg',caret:'initial',scale:'css'}).catch(()=>{})
      } finally {
        await page.close()
        if (errors.length) process.exitCode = 1
        results.push(result)
        writeFileSync(process.env.CASES ? 'artifacts/retest.json' : 'artifacts/tests.json', JSON.stringify(results,null,2))
        console.log(result.id,errors.length ? errors : 'OK')
      }
    }
  } finally { await browser.close() }
}
