import assert from 'node:assert/strict'
import {sequence} from '../cinematic/runtime.mjs'
import {compose} from '../cinematic/transitions.mjs'

// Simulate successful image decoding to isolate cache eviction from network speed.
globalThis.Image=class { async decode() {} }
const context={canvas:{width:200},drawImage(){}}
const stops=[.21,.27,.32,.38,.43,.53,.59,.62,.73]
let repaint, layersChecked=0
const player=sequence({width:200},()=>repaint())
try {
  for(const p of [...stops,...stops.slice(0,-1).reverse()]){
    const layers=compose(p)
    const ready=new Promise(resolve=>{repaint=resolve})
    player.prepare(layers)
    await ready
    for(const layer of layers){
      assert.equal(player.draw(context,layer),true,'Missing full frame '+layer.kind+' at '+p)
      layersChecked++
    }
  }
  console.log('Full detail for all '+layersChecked+' layers across 17 positions')
} finally {player.dispose()}
