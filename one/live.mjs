// Real-time proof A, same Z-up world and camera samples as the Cycles route.
import * as T from '../cinematic/three.mjs'
import {studioLight} from '../cinematic/optics.mjs'

async function readScene() {
  const response=await fetch(new URL('./world.bin',import.meta.url))
  if(!response.ok)throw Error('World export unavailable '+response.status)
  const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const length=new DataView(data).getUint32(0,true)
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,length)))
  if(meta.version!==1)throw Error('Unsupported world format')
  return {meta,data,start:length+4}
}

const rgb=a=>new T.Color().fromArray(a)
function surface(d){
  const settings={color:rgb(d.color),metalness:d.metal,roughness:Math.max(d.rough,.055),
    emissive:rgb(d.glow),side:T.DoubleSide,transparent:d.opacity<1,opacity:d.opacity,depthWrite:d.opacity===1}
  if(d.coat>.01)return new T.MeshPhysicalMaterial({...settings,clearcoat:d.coat,clearcoatRoughness:.1})
  return new T.MeshStandardMaterial(settings)
}
function batch(b,data,start,material){
  const geometry=new T.BufferGeometry()
  const raw=new Uint16Array(data,start+b.pos,b.size*3)
  const xyz=new Float32Array(raw.length)
  for(let i=0;i<raw.length;i++)xyz[i]=b.origin[i%3]+b.span[i%3]*(raw[i]/65535)
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3))
  geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(data,start+b.normal,xyz.length),3,true))
  const Index=b.size<65536?Uint16Array:Uint32Array
  geometry.setIndex(new T.BufferAttribute(new Index(data,start+b.index,b.length),1))
  if(!b.count)return new T.Mesh(geometry,material)
  const mesh=new T.InstancedMesh(geometry,material,b.count)
  mesh.instanceMatrix.array.set(new Float32Array(data,start+b.copies,b.count*16))
  return mesh
}

// Keep the horizontal field of view of Blender's horizontal sensor fit.
function follow(camera,path,p,aspect){
  const t=Math.max(0,Math.min(p,1))*(path.length-1)
  const index=Math.floor(t),u=t-index
  const a=path[index],b=path[Math.min(index+1,path.length-1)]
  const lerp=(x,y)=>x+(y-x)*u
  camera.fov=2*Math.atan(Math.tan(lerp(a.fov,b.fov)*Math.PI/360)/aspect)*180/Math.PI
  camera.aspect=aspect
  camera.position.fromArray(a.pos)
  const target=new T.Vector3().fromArray(a.target)
  for(let i=0;i<3;i++){
    camera.position.setComponent(i,lerp(a.pos[i],b.pos[i]))
    target.setComponent(i,lerp(a.target[i],b.target[i]))
  }
  camera.lookAt(target)
  camera.updateProjectionMatrix()
}

export async function live(canvas,path){
  if(!path?.length)throw Error('Camera samples missing')
  const {meta,data,start}=await readScene()
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false})
  renderer.toneMapping=T.AgXToneMapping
  renderer.toneMappingExposure=.86
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.002,180)
  camera.up.set(0,0,1)
  scene.background=new T.Color(.007,.012,.018)
  const surfaces=meta.materials.map(surface)
  const parts=meta.batches.map(b=>batch(b,data,start,surfaces[b.mat]))
  scene.add(...parts)
  const rig=studioLight(scene,renderer)
  scene.environmentRotation.x=Math.PI/2
  // Approximate large sources with the brightest local lamps. The rest are
  // represented by the procedural strip boxes from Cinematic Web Engine 2.
  const sorted=meta.lights.filter(d=>d.kind!=='SUN').sort((a,b)=>b.energy-a.energy)
  const close=sorted.find(d=>Math.abs(d.pos[1]-1.67)<.45 && d.pos[2]<1.4)
  const selected=new Set([...sorted.slice(0,3),close].filter(Boolean))
  for(const d of selected){
    const light=new T.PointLight(rgb(d.color),Math.min(65,d.energy/(4*Math.PI)),0,2)
    light.position.fromArray(d.pos)
    scene.add(light)
  }
  let w=0,h=0
  function draw(p){
    if(w!==canvas.width||h!==canvas.height){
      w=canvas.width;h=canvas.height
      renderer.setSize(w,h,false)
    }
    follow(camera,path,p,w/h)
    renderer.render(scene,camera)
    const {calls,triangles}=renderer.info.render
    return {calls,triangles}
  }
  function dispose(){
    for(const obj of parts){obj.geometry.dispose();obj.dispose?.()}
    for(const mat of surfaces)mat.dispose()
    rig.dispose();scene.clear();renderer.dispose()
  }
  return {draw,dispose}
}
