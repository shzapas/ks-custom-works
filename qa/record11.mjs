/** Deterministic storyboard export. One screenshot per pose, no optical flow. */
import {chromium} from 'playwright'
import {mkdirSync,existsSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const browser=await chromium.launch()
try{
for(const [width,height,name] of [[1152,648,'desktop'],[390,844,'mobile']]){
  if(process.argv[2]&&process.argv[2]!==name)continue
  const root='artifacts/video11/'+name
  mkdirSync(root,{recursive:true})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:width<500?1.5:1})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.goto('http://127.0.0.1:3811/?qa=1')
  await page.waitForSelector('#film[data-ready=true]')
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(1700)
  if(existsSync(root+'/0000.jpg')){
    await page.evaluate(()=>window.seekFilm(.72))
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(500)
  }
  // 20 seconds at 24 fps. Start on the title and end on the catalogue.
  const path=[[0,0],[20,0],[64,.11],[108,.23],[158,.35],[166,.36],[213,.56],[266,.684],[308,.738],[339,.806],[425,.962],[439,1],[453,1],[479,1]]
  for(let i=0;i<480;i++){
    const dest=resolve(root,String(i).padStart(4,'0')+'.jpg')
    if(existsSync(dest))continue
    let j=1
    while(path[j][0]<i)j++
    const [a,x]=path[j-1],[b,y]=path[j]
    const p=x+(y-x)*(i-a)/(b-a)
    if(i<=453){
      await page.evaluate(t=>window.seekFilm(t),p)
      await page.waitForFunction(t=>{
        const d=document.querySelector('#film').dataset
        return Math.abs(+d.progress-t)<.00001&&(t<.35||t>.568||+d.index===Math.round(Math.max(0,Math.min(1,(t-.36)/.2))*47))
      },p)
    }else{
      await page.evaluate(r=>scrollTo(0,document.querySelector('#film').offsetHeight-innerHeight+innerHeight*r*r*(3-2*r)),(i-453)/26)
    }
    const data=await page.screenshot({type:'jpeg',quality:92,caret:'initial'})
    if(errors.length)throw Error(errors.join(','))
    writeFileSync(dest,data)
    if(i%100===0)console.log(name,i)
  }
  await page.close()
}
}finally{await browser.close()}
