import {match,ease} from './engine.mjs'
import assert from 'node:assert/strict'
for(let i=0;i<=2000;i++){
  const p=Math.min(i,2000-i)/1000,r=360+140*ease(.28,.5,p)
  for(const [x,y,a,b] of [[624,604,472,475],[622,606,472,486]]){
    const [left,top,s,t]=match([x,y,a,b],r)
    assert(Math.max(Math.abs(left+x*s),Math.abs(top+y*t),Math.abs(a*s-r),Math.abs(b*t-r))<1e-9)
  }
}
console.log('2001 bidirectional optical registrations OK')
