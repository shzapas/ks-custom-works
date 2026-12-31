import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
const root='artifacts/premium'
mkdirSync(root,{recursive:true})
const b=await chromium.launch()
try{
 for (const [width,height] of [[1440,900],[390,844],[320,568],[768,1024]]){
  const page=await b.newPage({viewport:{width,height}})
  page.on('pageerror',err=>console.error(err))
  await page.goto('http://127.0.0.1:3811/?qa=1')
  await page.waitForSelector('#film[data-ready=true]')
  await page.waitForTimeout(1700)
  const list=process.argv[2]==='early'?[0,9,18,27,34,61,72,77,82,88,100]:[0,9,18,27,32,38,44,47,52,55,59,61,66,72,77,82,88,93,100]
  for(const n of list){
   if(width!==390&&width!==1440&&![0,18,47,72,82,100].includes(n))continue
   await page.evaluate(p=>window.seekFilm(p),n/100)
   await page.waitForFunction(t=>Math.abs(+document.querySelector('#film').dataset.progress-t)<.0001,n/100)
   if(n>=36&&n<=56)await page.waitForFunction(n=>+document.querySelector('#film').dataset.index===Math.round((n-36)/20*47),n)
   await page.waitForTimeout(n===61||n===82?550:75)
   await page.screenshot({path:root+'/'+width+'-'+n+'.jpg',quality:90})
  }
  for(const pageId of ['services','booking','contacts']){
   await page.locator('#'+pageId).evaluate(el=>el.scrollIntoView())
   await page.waitForTimeout(150)
   await page.screenshot({path:root+'/'+width+'-'+pageId+'.jpg',quality:90})
  }
  console.log(width)
  await page.close()
 }
}finally{await b.close()}
