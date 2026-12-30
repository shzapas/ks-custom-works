import {compose,macro,morph,tracks,orbit} from './transitions.mjs'
import {cameraPath} from './scene.mjs'
import {mechanics} from './mechanics.mjs'
import * as T from './three.mjs'
import assert from 'node:assert/strict'
const camera=new T.PerspectiveCamera()
for(let i=0;i<=2000;i++){
  const p=i/2000,layers=compose(p)
  if(p>.14&&p<.83)assert(layers.length>=1&&layers.length<=2)
  for(const {kind,t,enter,exit} of layers){
    assert([t,enter,exit].every(v=>v>=0&&v<=1))
    cameraPath(camera,kind,t)
    assert(camera.position.toArray().every(Number.isFinite))
  }
}
for(const {kind} of tracks.slice(1)){
  for(const quality of [true,false]){
    const part=mechanics(kind,quality)
    function sample(t){
      part.pose(t);part.group.updateMatrixWorld()
      const a=[];part.group.traverse(o=>a.push(...o.matrixWorld.elements))
      assert(a.every(Number.isFinite));return a
    }
    const a=sample(.46);sample(1);sample(0);assert.deepEqual(a,sample(.46));part.dispose()
  }
}
orbit(camera,0,4)
assert.equal(camera.position.z,4)
assert.equal(morph(.4,1),1)
assert.equal(macro(1,4,.5),2)
console.log('2001 camera samples and 6 reversible model poses passed')
