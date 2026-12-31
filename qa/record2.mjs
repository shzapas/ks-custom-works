import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
mkdirSync('artifacts/v2',{recursive:true})
const browser=await chromium.launch()
for (const [width,height,name] of [[1152,648,'desktop'],[390,844,'mobile']]){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:width<500?1.25:1})
 await page.route('http://ks.test/**',r=>r.fulfill({path:resolve('../dist/'+(new URL(r.request().url()).pathname.slice(1)||'index.html'))}))
 const out=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','25','-i','-','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-pix_fmt','yuv420p','-preset','veryfast','-threads','2','-crf','17','-movflags','+faststart',resolve('artifacts/v2/'+name+'.mp4')],{stdio:['pipe','ignore','inherit']})
 await page.goto('http://ks.test/?quality=lite')
 await page.waitForFunction(()=>document.querySelector('#film').dataset.ready)
 await page.evaluate(()=>document.fonts.ready)
 for(let i=0;i<350;i++){
   const k=Math.max(0,Math.min(1,(i-31)/260))
   const p=k*k*(3-2*k)
   await page.evaluate(([p,i])=>{
     const h=document.querySelector('#film').offsetHeight-innerHeight
     scrollTo(0,h*p+innerHeight*Math.min(1,Math.max(0,(i-303)/33)))
   },[p,i])
   if(p>.133&&p<.838)await page.waitForFunction(t=>{
     const h=document.querySelector('#film')
     return Math.abs(+h.dataset.progress-t)<.00025&&h.dataset.detail==='full'
   },p)
   const data=await page.screenshot({type:'jpeg',quality:92})
   if(!out.stdin.write(data))await once(out.stdin,'drain')
 }
 out.stdin.end()
 if((await once(out,'exit'))[0])throw Error(name)
 await page.close()
}
await browser.close()
