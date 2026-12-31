import {path,portal,timeline} from '../cinematic/journey.mjs'
import {camera} from '../cinematic/route.mjs'
import assert from 'node:assert/strict'
for(const [w,h] of [[320,568],[390,844],[1920,1080]]){
 for(const [x,y] of [[w/2,h/2],[.6*w,.5*h]]){
  const r=portal(x,y,0,w,h,1)
  assert(r>=Math.hypot(x,y))
  for(let i=0;i<=1200;i++){
   const p=i/1200,pts=path(camera,p)
   assert(pts.every(Number.isFinite))
   assert(Math.abs(portal(x,y,0,w,h,p)-portal(x,y,0,w,h,1-(1-p)))<1e-8)
   if(i%100===0)assert.deepEqual(pts,camera[i/100])
   assert(timeline(p).index<12)
  }
 }
}
console.log('7206 forward/reverse samples OK')
