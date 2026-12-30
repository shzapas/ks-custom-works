import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const tests=[]
try{
 for(const [width,height,deviceScaleFactor] of [[1440,900,1],[390,844,3]]){
  for(const [version,mode,start,end] of [['A','v1',.33,.43],['B','balanced',.273,.351],['C','lite',.273,.351]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor,isMobile:width<500})
    const errors=[]
    const files=new Map()
    const base=version==='A'?process.env.V1_DIST:'../dist'
    assert(base,'Set V1_DIST to the built 6ee8e4b directory')
    page.on('pageerror',err=>errors.push(err.message))
    await page.route('**/*',route=>{
      const u=new URL(route.request().url())
      assert.equal(u.origin,'http://film.test')
      const name=u.pathname.slice(1)||'index.html'
      const path=resolve(base,name)
      files.set(name,readFileSync(path).length)
      return route.fulfill({path})
    })
    await page.addInitScript(()=>{
      let ready=false
      const draw=CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage=function(...args){
        const result=draw.apply(this,args)
        if(this.canvas.closest('#film')&&!ready){ready=true;window.first=performance.now()}
        return result
      }
    })
    const session=await page.context().newCDPSession(page)
    await page.goto('http://film.test/?quality='+mode)
    await page.waitForFunction(()=>window.first)
    if(version!=='A')await page.waitForSelector('#film[data-settled=true]')
    await page.waitForTimeout(600)
    const result={version,width,mode,errors,firstDraw:Math.round(await page.evaluate(()=>window.first)),initialBytes:[...files.values()].reduce((a,b)=>a+b,0)}
    result.ms=await page.evaluate(async([start,end])=>{
      const host=document.querySelector('#film'),canvas=host.querySelector('canvas'),len=host.offsetHeight-innerHeight
      const out=[],sample=document.createElement('canvas')
      sample.width=80;sample.height=50
      const ctx=sample.getContext('2d',{willReadFrequently:true})
      for(const t of [0,.15,.3,.45,.6,.75,.9,1,.75,.5,.25,0]){
        const p=start+(end-start)*t
        const begin=performance.now()
        scrollTo(0,len*p)
        do{await new Promise(r=>requestAnimationFrame(r))}while(Math.abs(+host.dataset.progress-p)>.002)
        ctx.drawImage(canvas,0,0,80,50)
        const pixels=ctx.getImageData(0,0,80,50).data
        if(!pixels.some((v,i)=>i%4!==3&&v>45))throw Error('blank')
        out.push(Math.round(performance.now()-begin))
      }
      return out
    },[start,end])
    await page.waitForTimeout(400)
    result.bytes=[...files.values()].reduce((a,b)=>a+b,0)
    await session.send('HeapProfiler.collectGarbage')
    result.heap=(await session.send('Runtime.getHeapUsage')).usedSize
    const sorted=result.ms.slice().sort((a,b)=>a-b)
    result.median=(sorted[5]+sorted[6])/2
    tests.push(result)
    console.log(JSON.stringify(result))
    writeFileSync('../reports/abc.json',JSON.stringify(tests,null,2))
    await page.close()
  }
 }
}finally{await browser.close()}
