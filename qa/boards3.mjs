import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
const root='artifacts/'+(process.argv[2]||'boards')
mkdirSync(root,{recursive:true})
const b=await chromium.launch()
for(const [width,height,k] of [[960,540,'d'],[390,844,'m']]){
 const p=await b.newPage({viewport:{width,height}})
 p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:3808/?quality=lite')
 await p.waitForSelector('#film[data-ready=true]')
 await p.waitForTimeout(1400)
 let n=0
 const frames=[0,1.42,2.52,3.54,4.35,5.46,6.51,7.47,8.73,9.42,10.5,11.31,11.55,11.79,12]
 if(process.argv[3]&&k==='d')for(const v of [1,2,3.5,4.95,6.1,7.06,8,9.04,9.77,10.86,11.79])frames.push(v-.12,v,v+.12)
 for(const u of frames){
   await p.evaluate(u=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*u/12),u)
   await p.waitForFunction(t=>Math.abs(+document.querySelector('#film').dataset.progress-t)<.0003&&document.querySelector('#film').dataset.detail==='full',u/12)
   await p.screenshot({path:root+'/'+k+String(++n).padStart(2,'0')+'.jpg',quality:90})
 }
 await p.close()
}
await b.close()
