import {chromium} from 'playwright'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
 const p=await b.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('http://test.local/**',route=>{
  const name=new URL(route.request().url()).pathname
  if(name==='/')return route.fulfill({contentType:'text/html',body:'<canvas width="240" height="135"></canvas>'})
  return route.fulfill({path:resolve('..'+name)})
 })
 await p.goto('http://test.local/')
 const result=await p.evaluate(async path=>{
   const canvas=document.querySelector('canvas'),api=await (await import('./one/live.mjs')).live(canvas,path)
   const gl=canvas.getContext('webgl2'),ext=gl.getExtension('WEBGL_lose_context')
   const read=()=>{
     api.draw(.25)
     const a=new Uint8Array(240*135*4)
     gl.readPixels(0,0,240,135,gl.RGBA,gl.UNSIGNED_BYTE,a)
     return a.reduce((sum,k,i)=>sum+(i%4===3?0:k),0)/(240*135*3)
   }
   const before=read()
   const event=name=>new Promise(resolve=>canvas.addEventListener(name,e=>{if(name==='webglcontextlost')e.preventDefault();resolve()},{once:true}))
   const lost=event('webglcontextlost');ext.loseContext();await lost
   const blocked=gl.isContextLost()
   await new Promise(resolve=>setTimeout(resolve,300))
   const restored=event('webglcontextrestored');ext.restoreContext();await restored
   const after=read()
   api.dispose()
   return {before,blocked,after,restored:!gl.isContextLost()}
 },JSON.parse(readFileSync('../one/path.json')))
 writeFileSync('../reports/context4.json',JSON.stringify({...result,errors},null,2))
 console.log(result,errors)
 assert(result.before>1&&result.blocked&&result.restored&&result.after>1)
 assert.deepEqual(errors,[])
} finally{await b.close()}
