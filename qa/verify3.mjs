import {chromium} from 'playwright'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const browser=await chromium.launch()
const page=await browser.newPage()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await page.route('http://lab.test/**',r=>r.fulfill({path:resolve('../../studio/engine/creative/cinematic/'+new URL(r.request().url()).pathname.slice(1))}))
try {
  await page.goto('http://lab.test/examples.html')
  for(let i=0;i<3;i++){
    await page.selectOption('select',{index:i})
    const frames=new Set()
    for(let v of [0,500,1000]){
      await page.fill('input',String(v))
      await page.waitForTimeout(70)
      frames.add(await page.evaluate(()=>document.querySelector('canvas').toDataURL().length))
    }
    assert.equal(frames.size,3)
  }
  console.log('Lab examples passed')
  await page.goto('https://ks-custom-works-film-30.candidcity129.chatgpt.site/')
  await page.waitForFunction(()=>document.querySelector('#film').dataset.progress)
  await page.locator('.track button').nth(2).click()
  await page.waitForFunction(()=>Math.abs(Number(document.querySelector('#film').dataset.progress)-2.5/12)<.002)
  await page.click('header .book')
  assert(await page.locator('#booking-form').isVisible())
  assert.equal(await page.locator('[data-price-category]').count(),15)
  console.log('Public demo passed')
} finally { await browser.close();console.log(errors);assert.deepEqual(errors,[]) }
