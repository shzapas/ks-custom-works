import {firefox} from 'playwright'
import {launch} from './harness.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const url=process.env.URL||'http://127.0.0.1:3811/'
const rows=[]
mkdirSync('artifacts/jamb',{recursive:true})
for(const type of ['firefox','chromium','webkit']){
 const b=type==='firefox'?await firefox.launch():await launch(type)
 try{
 for(const width of (type==='firefox'?[375,390]:[390,1440])){
 const page=await b.newPage({viewport:{width,height:width===1440?900:844}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url)
 await page.waitForSelector('#film[data-ready=true]')
 const pcts=[38,62,38,62,38,76,77,77.2,78,79,82,79,78,77.2,77,76,62,38]
 const data=[]
 for(const pct of pcts){
 await page.evaluate(p=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*p),pct/100)
 await page.waitForFunction(p=>{
  const d=document.querySelector('#film').dataset
  return Math.abs(+d.progress-p)<.00025&&(p!==.38||+d.index===5)
 },pct/100,{timeout:12000})
 await page.waitForTimeout(140)
 const d=await page.evaluate(()=>({...document.querySelector('#film').dataset}))
 data.push([pct,d.progress,d.index,d.failures])
 if(pct===38)assert.equal(+d.index,5)
 assert.equal(+d.failures,0)
 if(type==='chromium'&&pct>=76)await page.screenshot({path:'artifacts/jamb/'+width+'-'+data.length+'-'+pct+'.jpg'})
 }
 rows.push({type,width,errors,data,url})
 assert.equal(errors.length,0)
 writeFileSync('../reports/return11.json',JSON.stringify(rows,null,2))
 await page.close()
 console.log(type,width,'OK')
 }
 }finally{await b.close()}
}
