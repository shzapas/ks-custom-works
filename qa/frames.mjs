import {chromium} from 'playwright'
import {resolve} from 'node:path'
const browser=await chromium.launch()
for (const [width,height,name] of [[1440,900,'desk'],[390,844,'mob']]){
 const page=await browser.newPage({viewport:{width,height}})
 page.on('pageerror',console.error)
 await page.route('http://ks.test/**',r=>r.fulfill({path:resolve('../dist/'+(new URL(r.request().url()).pathname.slice(1)||'index.html'))}))
 await page.goto('http://ks.test/')
 await page.waitForTimeout(1850)
 for(const p of [0,.14,.18,.21,.25,.28,.31,.36,.38,.4,.44,.55,.63,.7,.74,.79,.87,1]){
 await page.evaluate(p=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*p),p)
 await page.waitForTimeout(60)
 await page.screenshot({path:'/tmp/'+name+p+'.jpg',quality:88})
 }
}
await browser.close()
