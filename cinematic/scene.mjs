import * as T from './three.mjs'
import {lamp,studioLight} from './optics.mjs'
import {mechanics} from './mechanics.mjs'
import {orbit} from './transitions.mjs'
import {ease} from './engine.mjs'

export function cameraPath(camera,kind,t){
  const turn=ease(.19,.62,t)*(1-ease(.7,.99,t))
  const lane=Math.sin(t*Math.PI)
  let a=0,d=4,z=0,e=0,roll=0
  if(kind==='lamp'){a=-.32*(1-ease(0,.66,t));e=.16*(1-t)}
  if(kind==='piston'){a=1.31*turn;d+=2.05*turn;z=-1.24*turn;e=.15*turn;roll=-.95*turn}
  if(kind==='turbo'){a=-.49*lane;e=.21*lane;roll=-.14*lane}
  if(kind==='brake'){a=.68*ease(0,1,t);e=.12*lane;roll=.08*lane}
  orbit(camera,a,d,z,e)
  camera.rotateZ(roll)
}
function highlights(size){
  const target=new T.WebGLRenderTarget(size,size,{samples:2})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const mat=new T.ShaderMaterial({
    uniforms:{image:{value:target.texture}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;
    uniform sampler2D image;
    void main(){
      vec3 rgb=texture2D(image,v).rgb;
      vec3 glow=vec3(0.);
      for(int i=0;i<12;i++){
        float a=float(i)*2.39996;
        vec2 delta=vec2(cos(a),sin(a))*(.001+float(i)*.0014);
        glow+=max(vec3(0.),texture2D(image,v+delta).rgb-.61);
      }
      gl_FragColor=vec4(rgb+glow*.038,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  })
  const panel=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  scene.add(panel)
  return {target,apply(renderer){renderer.setRenderTarget(null);renderer.render(scene,camera)},
    dispose(){panel.geometry.dispose();mat.dispose();target.dispose()}}
}
export function machine(canvas,image,high=false,size=768){
  const renderer=new T.WebGLRenderer({canvas,antialias:!high,alpha:false,powerPreference:'high-performance'})
  renderer.setSize(size,size,false)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.84
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34.708,1,.05,30)
  scene.background=new T.Color(0x000000)
  const rig=studioLight(scene,renderer)
  const post=high?highlights(size):null
  const models=new Map()
  function model(kind){
    if(!models.has(kind)){
      const part=kind==='lamp'?lamp(image,high):mechanics(kind,high)
      scene.add(part.group)
      models.set(kind,part)
    }
    return models.get(kind)
  }
  function draw(kind,t){
    const part=model(kind)
    for(const obj of models.values())obj.group.visible=obj===part
    part.pose(t)
    cameraPath(camera,kind,t)
    rig.pose(({lamp:0,piston:.21,turbo:.5,brake:.76})[kind]+t*.225)
    if(post)renderer.setRenderTarget(post.target)
    renderer.render(scene,camera)
    post?.apply(renderer)
    return canvas
  }
  function resize(s){
    if(canvas.width===s)return
    renderer.setSize(s,s,false);post?.target.setSize(s,s)
  }
  function dispose(){
    for(const part of models.values())part.dispose()
    models.clear();rig.dispose();post?.dispose();renderer.dispose()
  }
  return {draw,resize,dispose,renderer}
}
