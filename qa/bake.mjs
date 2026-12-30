import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
const check=process.argv.includes('--check'),size=check?512:704
const folder=check?'artifacts/lab':'../cinematic/frames'
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  page.on('pageerror',console.error)
  await page.goto('http://127.0.0.1:3809/lab.html?high&size='+size)
  await page.waitForFunction(()=>window.rig)
  for(const [kind,count] of Object.entries({lamp:9,piston:33,turbo:24,brake:20})){
    for(let i=0;i<(check?3:count);i++){
      const data=await page.evaluate(([k,t])=>rig.draw(k,t).toDataURL('image/webp',.89).split(',')[1],[kind,i/(check?2:count-1)])
      writeFileSync(folder+'/'+kind+i+'.webp',Buffer.from(data,'base64'))
    }
    console.log(kind,'OK')
  }
}finally{await browser.close()}
