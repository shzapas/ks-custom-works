import {chromium} from 'playwright'
import {readFileSync,writeFileSync,mkdirSync,statSync} from 'node:fs'
import {resolve} from 'node:path'
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const path=JSON.parse(readFileSync('../one/path.json')),results=[]
mkdirSync('artifacts/abc4',{recursive:true})
try{
for(const [width,height] of [[480,270],[320,568]])for(const variant of ['A','B','C']){
 const page=await b.newPage({viewport:{width,height},isMobile:width<400})
 await page.route('http://real.test/**',r=>{
   const name=new URL(r.request().url()).pathname
   return name==='/'?r.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><style>body{margin:0}canvas{display:block}</style><canvas></canvas>'}):r.fulfill({path:resolve('..'+name)})
 })
 await page.goto('http://real.test/')
 const init=await page.evaluate(async({width,height,variant,path})=>{
   const canvas=document.querySelector('canvas');canvas.width=width;canvas.height=height
   const t=performance.now()
   if(variant==='A'){
     const play=await (await import('./one/live.mjs')).live(canvas,path)
     const gl=canvas.getContext('webgl2')
     window.draw=i=>{const r=play.draw(i/120);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));return r}
   }else{
     const c=canvas.getContext('2d')
     const glass=variant==='C'?(await import('./one/hybrid.mjs')).glass:null
     const cache={}
     window.draw=async i=>{
       if(!cache[i]){
         const a=new Image();a.src='./one/sequence/'+String(i).padStart(3,'0')+'.webp';await a.decode();cache[i]=a
       }
       const w=width,h=w*9/16;c.fillStyle='#030506';c.fillRect(0,0,width,height)
       c.save();c.translate(0,(height-h)/2);c.drawImage(cache[i],0,0,w,h)
       glass?.(c,w,h,i/120,path[2*i]);c.restore()
       c.getImageData(0,0,1,1)
     }
   }
   return performance.now()-t
 },{variant,width,height,path})
 const samples=[]
 for(const i of [0,30,60,100,120,60,0]){
   const res=await page.evaluate(async i=>{const t=performance.now();const info=await draw(i);return {i,ms:performance.now()-t,...info}},i)
   samples.push(res)
   await page.screenshot({path:'artifacts/abc4/'+variant+width+'-'+i+'.jpg',quality:92})
 }
 const bytes=(await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname))).reduce((n,f)=>n+statSync(resolve('..'+f)).size,0)
 results.push({variant,width,height,bytes,init,samples})
 console.log(variant,width,init,samples.map(s=>Math.round(s.ms)))
 writeFileSync('../reports/abc4.json',JSON.stringify(results,null,2))
 await page.close()
}
}finally{await b.close()}
