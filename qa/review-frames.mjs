import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
const browser=await chromium.launch()
const mode=process.argv[2]||'lite'
mkdirSync('artifacts/'+mode,{recursive:true})
try{
for(const [width,height] of [[1440,900],[390,844]]){
 const page=await browser.newPage({viewport:{width,height}})
 await page.route('http://ksreview.test/**',r=>r.fulfill({path:resolve(process.env.DIST||'../dist',new URL(r.request().url()).pathname.slice(1)||'index.html')}))
 page.on('pageerror',console.error)
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await page.goto('http://ksreview.test/?quality=lite')
 await page.waitForSelector('#film[data-settled=true]')
 await page.waitForTimeout(1700)
 console.log(await page.locator('#film').evaluate(h=>({...h.dataset})))
 for(const p of [0,.188,.207,.219,.23,.245,.295,.32,.405,.445,.55,.66,.74,.766,.78,.8]){
   await page.evaluate(p=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*p),p)
   if(p)await page.waitForFunction(t=>Math.abs(+document.querySelector('#film').dataset.progress-t)<.002&&document.querySelector('#film').dataset.detail==='full',p)
   await page.screenshot({path:'artifacts/'+mode+'/'+width+'-'+String(Math.round(p*1000)).padStart(4,'0')+'.jpg',quality:90})
 }
 await page.close()
}
}finally{await browser.close()}
