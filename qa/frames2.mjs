import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
const browser=await chromium.launch()
const mode=process.argv[2]||'lite'
mkdirSync('artifacts/'+mode,{recursive:true})
try{
for(const [width,height] of [[1440,900],[390,844]]){
 const page=await browser.newPage({viewport:{width,height}})
 page.on('pageerror',console.error)
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await page.goto('http://127.0.0.1:3808/?quality='+mode)
 await page.waitForSelector('#film[data-settled=true]')
 await page.waitForTimeout(1700)
 console.log(await page.locator('#film').evaluate(h=>({...h.dataset})))
 for(const p of [0,.16,.21,.25,.29,.315,.35,.405,.45,.48,.52,.57,.60,.66,.72,.765,.8,.85,.91,1]){
   await page.evaluate(p=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*p),p)
   await page.waitForTimeout(200)
   await page.screenshot({path:'artifacts/'+mode+'/'+width+'-'+String(Math.round(p*1000)).padStart(4,'0')+'.jpg',quality:90})
 }
 await page.close()
}
}finally{await browser.close()}
