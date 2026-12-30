import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const tests=[]
try{
for(const quality of ['auto','balanced','ultra']){
 const page=await browser.newPage({viewport:{width:1024,height:640}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const f=page.locator('#film')
 await page.goto('http://127.0.0.1:3808/?quality='+quality)
 await page.waitForSelector('#film[data-settled=true]')
 const state=()=>f.evaluate(h=>({...h.dataset}))
 const start=await state()
 const seek=async p=>{
  await page.evaluate(p=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*p),p)
  await page.waitForFunction(p=>Math.abs(Number(document.querySelector('#film').dataset.progress)-p)<.002,p)
  return page.evaluate(()=>{
    const c=document.createElement('canvas'),x=c.getContext('2d')
    x.drawImage(document.querySelector('canvas'),0,0,96,60)
    const rgb=x.getImageData(0,0,96,60).data
    return rgb.reduce((a,v,i)=>a+(i%4===3?0:v),0)/17280
  })
 }
 console.log(quality,start)
 const samples=[]
 for(const t of quality==='auto'?[.32]:[.22,.32,.43,.58,.72,.32]){
   const mean=await seek(t)
   assert(mean>4)
   samples.push({t,mean})
   if(t===.43||t===.32)await page.screenshot({path:'artifacts/'+quality+t+'.jpg',quality:90})
 }
 const result={quality,start,samples,errors}
 if(quality!=='auto'){
  assert.equal((await state()).quality,quality)
  await page.evaluate(()=>{
    const gl=document.querySelector('.gpu').getContext('webgl2')
    window.ext=gl.getExtension('WEBGL_lose_context')
    ext.loseContext()
  })
  await page.waitForSelector('#film[data-quality=lite]')
  result.lost=await seek(.435)
  await page.waitForTimeout(300)
  await page.evaluate(()=>ext.restoreContext())
  await page.waitForSelector('#film[data-quality='+quality+']')
  result.restored=await seek(.58)
  assert(result.lost>4&&result.restored>4)
 }
 result.end=await state()
 tests.push(result)
 writeFileSync('../reports/gpu2.json',JSON.stringify(tests,null,2))
 console.log(result.end,errors)
 await page.close()
 assert.deepEqual(errors,[])
}
}finally{await browser.close()}
