import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch()
try{
 const page=await b.newPage({viewport:{width:320,height:568},hasTouch:true})
 await page.goto('http://127.0.0.1:3811/?qa=1')
 await page.waitForSelector('#film[data-ready=true]')
 await page.tap('nav [href="#contacts"]')
 await page.waitForFunction(()=>location.hash==='#contacts'&&document.getElementById('contacts').getBoundingClientRect().top<innerHeight)
 await page.tap('[data-price-filter=body]')
 assert.equal(await page.locator('#service-optics').isVisible(),false)
 await page.evaluate(()=>window.seekFilm(.18))
 await page.waitForSelector('.caption a[href="#service-optics"]',{state:'visible'})
 await page.tap('.caption a')
 await page.waitForFunction(()=>location.hash==='#service-optics'&&document.getElementById('service-optics').getBoundingClientRect().top<innerHeight)
 assert.equal(await page.locator('#service-optics').isVisible(),true)
 assert.equal(await page.locator('[data-price-category]:visible').count(),15)
 await page.tap('#service-optics a')
 assert.equal(await page.inputValue('[name=service]'),'optics')
 const coords=await page.locator('header').evaluate(el=>[...el.children].map(c=>{const r=c.getBoundingClientRect();return [r.left,r.right]}))
 assert(coords[0][1]<=coords[1][0]&&coords[1][1]<=coords[2][0])
 console.log('320 contact, filter reset, optics draft, header OK',coords)
}finally{await b.close()}
