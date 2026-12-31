import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
const root='artifacts/'+(process.argv[2]||'proof')
mkdirSync(root,{recursive:true})
const b=await chromium.launch()
try{
for(const [width,height,k] of [[1152,648,'d'],[390,844,'m'],[320,568,'s']]){
 const p=await b.newPage({viewport:{width,height}})
 p.on('pageerror',console.error)
 await p.goto('http://127.0.0.1:3808/')
 await p.waitForSelector('#film[data-ready=true]')
 await p.evaluate(()=>document.fonts.ready)
 for(let i=0;i<=12;i++){
   await p.evaluate(i=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*i/12),i)
   await p.waitForFunction(t=>Math.abs(+document.querySelector('#film').dataset.frame-t)<.0003&&Math.abs(+document.querySelector('#film').dataset.progress-t)<.0003,i/12)
   await p.screenshot({path:root+'/'+k+String(i).padStart(2,'0')+'.jpg',quality:92})
 }
 await p.close()
}
}finally{await b.close()}
