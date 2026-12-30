import {preload,clamp} from './engine.mjs'
import {tracks,mask} from './transitions.mjs'

const surface=size=>{
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  return canvas.getContext('2d')
}
// Atlas is always seekable, while the last few full-resolution frames are refined on demand.
export function sequence(atlas,request,timeline=tracks,columns=10){
  const starts={},tile=atlas.width/columns
  let start=0,timer,closed=false,key=''
  for(const {kind,count} of timeline){starts[kind]=start;start+=count}
  const cache=new Map()
  function prepare(layers){
    const files=[]
    for(const {kind,count,t} of layers){
      const i=Math.floor(t*(count-1))
      for(const j of [i,i+1,i+2])if(j<count)files.push(kind+j)
    }
    const next=files.join()
    if(next===key)return
    key=next
    clearTimeout(timer)
    timer=setTimeout(async()=>{
      await Promise.all(files.map(async file=>{
        if(cache.has(file))return
        try{
          const img=await preload('frames/'+file+'.webp')
          if(closed||next!==key)return
          cache.set(file,img)
          if(cache.size>12)cache.delete([...cache.keys()].find(k=>!files.includes(k)))
        }catch{/* An atlas tile is already available. */}
      }))
      if(!closed&&key===next)request()
    },90)
  }
  function draw(ctx,{kind,count,t}){
    const side=ctx.canvas.width,x=t*(count-1),first=Math.floor(x)
    const full=cache.has(kind+first)&&cache.has(kind+Math.ceil(x))
    const frame=i=>{
      const n=starts[kind]+i
      if(full)ctx.drawImage(cache.get(kind+i),0,0,side,side)
      else ctx.drawImage(atlas,(n%columns)*tile,Math.floor(n/columns)*tile,tile,tile,0,0,side,side)
    }
    frame(first)
    if(x>first){ctx.globalAlpha=x-first;frame(first+1);ctx.globalAlpha=1}
    return full
  }
  function sharp({kind,t,count}){
    const x=t*(count-1)
    return cache.has(kind+Math.floor(x))&&cache.has(kind+Math.ceil(x))
  }
  return {draw,prepare,sharp,dispose(){closed=true;clearTimeout(timer);cache.clear()}}
}
// A real shader workload and readback measure render cost before loading Three.
export function probe(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false})
  if(!gl)return 'lite'
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,'void main(){gl_Position=vec4(vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.,0.,1.);}'],
    [gl.FRAGMENT_SHADER,'precision highp float;out vec4 outColor;void main(){vec3 v=gl_FragCoord.xyz;for(int i=0;i<24;i++) v=sin(v+v.yzx);outColor=vec4(v,1.);}']]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,'#version 300 es\n'+src);gl.compileShader(shader)
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return 'lite'}
  gl.useProgram(program)
  const pixel=new Uint8Array(4)
  const pass=()=>{
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  }
  pass()
  const then=performance.now()
  pass();pass()
  const cost=(performance.now()-then)/2
  gl.useProgram(null);gl.deleteProgram(program)
  canvas.dataset.ms=cost.toFixed(2)
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const software=info&&/swiftshader|llvmpipe|software renderer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  return software||cost>5?'lite':cost>1.8?'balanced':'ultra'
}

export async function adaptive(host,atlas,request,mode='auto'){
  const fallback=sequence(atlas,request)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=320
  canvas.className='gpu';canvas.hidden=true;host.append(canvas)
  const fullLayer=surface(704),previewLayer=surface(288)
  let live=null,lost=false,disposed=false,samples=[],resolution=768,prior=0
  host.dataset.quality='lite'
  const quality=()=>lost||!live?'lite':live.high?'ultra':'balanced'
  function redraw(){
    host.dataset.quality=quality()
    request()
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();lost=true;redraw()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;samples=[];redraw()
  })
  async function boot(){
    if(mode==='lite'||disposed)return
    const choice=mode==='auto'?probe(canvas):mode
    host.dataset.probe=canvas.dataset.ms||'manual'
    if(choice==='lite'||!canvas.getContext('webgl2',{alpha:false,antialias:false}))return
    const [{machine},image]=await Promise.all([import('./scene.mjs'),preload('lens.webp')])
    if(disposed||lost)return
    const high=choice==='ultra'
    resolution=high?1024:672
    live={...machine(canvas,image,high,resolution),high}
    redraw()
  }
  const task=boot().catch(()=>{host.dataset.gpuError='init';redraw()})
  function checkBudget(){
    const now=performance.now(),dt=now-prior
    prior=now
    if(!live||lost||dt<4||dt>3000)return
    samples.push(dt)
    if(samples.length<10)return
    const median=samples.sort((a,b)=>a-b)[5];samples=[]
    if(median>37 && resolution>420){
      resolution=Math.max(416,Math.round(resolution*.78));live.resize(resolution)
    }else if(median>50 && mode==='auto'){
      live.dispose();live=null;redraw()
    }else if(median<18 && resolution<640){resolution+=48;live.resize(resolution)}
  }
  function begin(layers){
    checkBudget()
    if(layers.length&&(!live||lost))fallback.prepare(layers)
    host.dataset.detail='full'
  }
  function sample(track,open){
    const layer=(live&&!lost)||fallback.sharp(track)?fullLayer:previewLayer
    const side=layer.canvas.width
    let done=false
    if(live&&!lost){
      try{
        const result=live.draw(track.kind,track.t)
        if(!live.renderer.getContext().isContextLost()){
          layer.drawImage(result,0,0,side,side);done=true
        }
      }catch{host.dataset.gpuError='draw';live.dispose();live=null;redraw()}
    }
    if(!done&&!fallback.draw(layer,track))host.dataset.detail='atlas'
    if(open<1)mask(layer,open,.25)
    return layer.canvas
  }
  return {begin,sample,task,dispose(){disposed=true;live?.dispose();fallback.dispose();canvas.remove();fullLayer.canvas.width=previewLayer.canvas.width=1}}
}
