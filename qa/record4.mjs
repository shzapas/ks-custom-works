import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
mkdirSync('artifacts/v4',{recursive:true})
const browser=await chromium.launch()
try{
for(const [width,height,name,reverse] of [[1152,648,'desktop',false],[390,844,'mobile',false],[960,540,'return',true]]){
 if(process.argv[2]&&process.argv[2]!==name)continue
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:width<500?1.5:1})
 await page.route('http://ks.test/**',r=>r.fulfill({path:resolve('../dist4/'+(new URL(r.request().url()).pathname.slice(1)||'index.html'))}))
 const out=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate','24','-i','-','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-pix_fmt','yuv420p','-preset','veryfast','-threads','2','-crf','16','-movflags','+faststart',resolve('artifacts/v4/'+name+'.mp4')],{stdio:['pipe','ignore','inherit']})
 try {
  await page.goto('http://ks.test/')
  await page.waitForSelector('#film[data-ready=true]')
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(()=>{document.querySelector('#film').dataset.inertia=0})
  for(let i=0;i<(reverse?480:240);i++){
    const p=(reverse?Math.min(i,480-i):i)/240
    await page.evaluate(p=>scrollTo(0,(document.querySelector('#film').offsetHeight-innerHeight)*p),p)
    await page.waitForFunction(t=>{
      const d=document.querySelector('#film').dataset
      return Math.abs(+d.progress-t)<.00025&&Math.abs(+d.frame-t)<.0044&&+d.pending===0
    },p)
    if(!out.stdin.write(await page.screenshot({type:'jpeg',quality:94})))await once(out.stdin,'drain')
  }
 }finally{out.stdin.end()}
 if((await once(out,'exit'))[0])throw Error(name)
 await page.close()
 console.log('Encoded '+name)
}
}finally{await browser.close()}
