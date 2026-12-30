import * as T from './three.mjs'
export function finish(color,metalness=.88,roughness=.24){
  return new T.MeshStandardMaterial({color,metalness,roughness})
}
export function materials(){
  const carbon=finish(0x353942,.6,.35)
  const data=new Uint8Array(16*16*4)
  for(let i=0;i<256;i++){
    const x=i%16,y=i>>4,v=(((x>>2)+(y>>2))%2?x:y)%4
    data.set([80+v*48,80+v*48,86+v*48,255],i*4)
  }
  const weave=new T.DataTexture(data,16,16)
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(28,28);weave.needsUpdate=true
  carbon.map=weave
  return {carbon,rubber:finish(0x111315,.04,.68),steel:finish(0xbcc4cc,.94,.18),
    paint:new T.MeshPhysicalMaterial({color:0x035134,roughness:.27,metalness:.64,clearcoat:1,clearcoatRoughness:.1}),
    glass:new T.MeshPhysicalMaterial({color:0xb5deff,transparent:true,opacity:.065,roughness:.035,metalness:.3,clearcoat:1,depthWrite:false})}
}
// Procedural linear HDR strip boxes. Angles expressed as panorama UV.
export function studioLight(scene,renderer){
  const w=256,h=128,pixels=new Float32Array(w*h*4)
  const boxes=[[.21,.68,.105,.055,12,.94,1],[.56,.54,.021,.25,7,1,1],[.82,.38,.16,.022,5,.95,.98],[.95,.58,.02,.22,4,1.52,1.28],[.39,.24,.065,.09,1,.86,.75]]
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const k=4*(j*w+i)
    let r=.048,g=.058,b=.07
    for(const [x,y,a,d,s,gg,bb] of boxes){
      const f=s*Math.exp(-(((i/w-x)/a)**8+((j/h-y)/d)**8))
      r+=f;g+=f*gg;b+=f*bb
    }
    pixels.set([r,g,b,1],k)
  }
  const env=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true
  scene.environment=env;scene.environmentIntensity=.58
  const key=new T.DirectionalLight(0xfffaf1,1.35),rim=new T.DirectionalLight(0xb7dcff,1.65)
  rim.position.set(-4,1,-1)
  scene.add(key,rim)
  return {pose(t){key.position.set(3*Math.cos(t*4),4,3);scene.environmentRotation.y=.5+t*1.6},
    dispose(){scene.remove(key,rim);scene.environment=null;env.dispose()}}
}
export function lamp(image,high){
  const group=new T.Group(),m=materials(),steps=high?128:72
  const add=(geometry,mat,z)=>{
    const mesh=new T.Mesh(geometry,mat);mesh.position.z=z;group.add(mesh);return mesh
  }
  const map=new T.Texture(image);map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  map.repeat.set(.75,.75);map.offset.set(.122,.144)
  add(new T.CircleGeometry(.84,steps),new T.MeshBasicMaterial({map,toneMapped:false}),-.04)
  for(const [r,t,z,mat] of [[.958,.042,0,m.paint],[.90,.032,.02,m.rubber],[.85,.042,.03,m.steel],[.79,.018,.02,m.carbon],[.75,.008,.03,m.steel],[.66,.009,-.018,m.steel],[.34,.009,-.01,m.steel]])
    add(new T.TorusGeometry(r,t,12,steps),mat,z)
  const dome=add(new T.SphereGeometry(.80,steps,32,0,Math.PI*2,0,Math.PI/2),m.glass,.04)
  dome.rotation.x=Math.PI/2;dome.scale.y=.35
  const fins=new T.InstancedMesh(new T.BoxGeometry(.012,.065,.035),m.steel,96)
  for(let i=0;i<96;i++){
    const a=2*Math.PI*i/96
    fins.setMatrixAt(i,new T.Matrix4().makeRotationZ(a).setPosition(-.904*Math.sin(a),.904*Math.cos(a),.045))
  }
  group.add(fins)
  return {group,pose(t){group.rotation.z=.12*t},dispose(){
    group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    fins.dispose();map.dispose();m.carbon.map.dispose()
  }}
}
