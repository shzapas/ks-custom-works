import * as T from './three.mjs'

// Art-directed cutaways. Scale is relative to the outside radius, front face at Z=0.
const tau = Math.PI * 2
const axis = new T.Vector3(1,0,0)
const vec = (x,y,z)=>new T.Vector3(x,y,z)

// Revolve a section clockwise from its inner wall. Split the bevel normals at
// each machined edge while interpolating the circumference continuously.
function turn(section, n, gap=0){
  const pos=[], normals=[], index=[], colors=[]
  for(let i=0;i<section.length-1;i++){
    const [r,z,c=1]=section[i], [R,Z,C=1]=section[i+1]
    const len=Math.hypot(r-R,z-Z)
    const off=pos.length/3
    for(let j=0;j<=n;j++){
      const a=gap+j*(tau-2*gap)/n, x=Math.cos(a),y=Math.sin(a)
      pos.push(r*x,r*y,z,R*x,R*y,Z)
      colors.push(c,c,c,C,C,C)
      for(let k=0;k<2;k++)normals.push((z-Z)*x/len,(z-Z)*y/len,(R-r)/len)
      const l=off+j*2
      if(j<n)index.push(l,l+1,l+2,l+2,l+1,l+3)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(index)
  return geo
}

// Taper the vane and wrap it around the hub. Alternate full blades and splitters.
function vane(n,split){
  const pos=[],index=[],colors=[],steps=split?5:9
  for(let i=0;i<=n;i++){
    const u=i/n, r=.148+.665*u
    for(let j=0;j<=steps;j++){
      const v=j/steps
      const a=.46*u*u-.82*u+v*(.55-.22*u)
      const z=-.43+(.48-.33*u**.65)*(split?.58:1)*v+.043*u*u
      const tint=.22+.78*v
      pos.push(r*Math.cos(a),r*Math.sin(a),z)
      colors.push(tint,tint,tint)
      const k=i*(steps+1)+j
      if(i<n && j<steps)index.push(k,k+steps+1,k+1,k+1,k+steps+1,k+steps+2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function mechanics(kind,high=false){
  const group=new T.Group(),n=high?128:72
  const pbr=(color,metalness=.88,roughness=.29)=>new T.MeshStandardMaterial({color,metalness,roughness})
  // Fine turning marks. Derivatives attenuate detail below one screen pixel.
  function brushing(shader){
    shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPos=position;')
    shader.fragmentShader='varying vec3 localPos;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float cut=length(localPos.xy)*590.0+localPos.z*440.0;
      float grain=sin(cut)*.04/(1.+fwidth(cut))+.035*fract(sin(dot(floor(localPos*680.),vec3(15.7,34.4,14.2)))*4413.);
      roughnessFactor+=grain;
      diffuseColor.rgb*=.91+grain*3.;`)
  }
  const alloy=pbr(0xc9d2d7), iron=pbr(0x616a70,.86,.37), chrome=pbr(0xf2f6f7,.94,.18)
  const black=pbr(0x15191c,.54,.48),brass=pbr(0xc29056,.83,.3)
  const voidMat=new T.MeshBasicMaterial({color:0x07090b})
  const shaded=new Map()
  function sectionMaterial(m){
    if(!shaded.has(m)){
      const clone=m.clone()
      clone.vertexColors=true
      shaded.set(m,clone)
    }
    return shaded.get(m)
  }
  function mesh(parent,g,m,x=0,y=0,z=0){
    const obj=new T.Mesh(g,m)
    parent.add(obj)
    obj.position.set(x,y,z)
    return obj
  }
  function lathe(parent,m,profile,gap){
    return mesh(parent,turn(profile,n,gap),sectionMaterial(m))
  }
  function cylinder(parent,m,r,d,x,y,z,segments=32){
    const g=new T.CylinderGeometry(r,r,d,segments).rotateX(Math.PI/2)
    return mesh(parent,g,m,x,y,z)
  }
  function ring(parent,m,r,t,z){
    return mesh(parent,new T.TorusGeometry(r,t,high?8:5,n),m,0,0,z)
  }
  function repeat(parent,g,m,count,place){
    const obj=new T.InstancedMesh(g,m,count)
    for(let i=0;i<count;i++){
      const unit=new T.Object3D()
      place(unit,i,tau*i/count)
      unit.updateMatrix()
      obj.setMatrixAt(i,unit.matrix)
    }
    obj.instanceMatrix.needsUpdate=true
    parent.add(obj)
    return obj
  }
  function screws(parent,count,r,z,s,offset=0){
    const put=(u,i,a)=>u.position.set(r*Math.cos(a+offset),r*Math.sin(a+offset),z)
    repeat(parent,new T.CylinderGeometry(s*1.35,s*1.35,.007,18).rotateX(Math.PI/2),black,count,put)
    repeat(parent,new T.CylinderGeometry(s,s,.017,6).rotateX(Math.PI/2),alloy,count,put)
    repeat(parent,new T.CircleGeometry(s*.53,6).translate(0,0,.009),voidMat,count,put)
  }
  const rotor=new T.Group()
  group.add(rotor)
  let pose
  if(kind==='piston'){
    // Liner and head mating surface. Open a 150-degree inspection window.
    const gap=1.31
    lathe(group,alloy,[[.756,-.14,.36],[.756,-.026,.65],[.777,-.005],[.818,-.005],
      [.819,-.012,.21],[.827,-.012,.21],[.83,-.004],[.975,-.004],[1,-.027],[1,-.119],[.955,-.14,.4],[.756,-.14,.3]])
    lathe(group,iron,[[.756,-1.27,.15],[.756,-.14,.62],[.898,-.14],[.898,-1.27,.52],[.756,-1.27,.15]],gap)
    for(const a of [-gap,gap]){
      const face=mesh(group,new T.BoxGeometry(.143,.008,1.13),alloy,.827*Math.cos(a),.827*Math.sin(a),-.705)
      face.rotation.z=a
    }
    const fins=turn([[.896,0,.32],[.96,0],[.967,-.015],[.957,-.036],[.896,-.036,.32]],n,gap)
    repeat(group,fins,sectionMaterial(iron),8,(u,i)=>u.position.z=-.22-i*.14)
    screws(group,10,.91,-.007,.043)
    ring(group,chrome,.792,.006,-.003)
    const piston=new T.Group(),rod=new T.Group()
    group.add(piston,rod)
    const crown=[[.0001,-.048],[.37,-.048],[.41,-.042],[.466,-.008],[.49,0],
      [.685,0],[.707,-.012],[.737,-.034],[.737,-.065,.6]]
    for(let i=0;i<3;i++){
      const z=-.07-.065*i
      crown.push([.715,z,.15],[.715,z-.032,.15],[.737,z-.037],[.737,z-.061,.58])
      ring(piston,i===0?brass:iron,.732,.012,z-.016)
    }
    crown.push([.734,-.29],[.724,-.49],[.71,-.515],[.668,-.515,.51],[.67,-.29,.21])
    lathe(piston,alloy,crown)
    ring(piston,chrome,.48,.006,-.002)
    ring(piston,iron,.656,.003,0)
    // Paired crescent-shaped valve pockets.
    for(const a of [.36,Math.PI+.36,Math.PI-.36,-.36]){
      const o=mesh(piston,new T.SphereGeometry(1,24,10),iron,.58*Math.cos(a),.58*Math.sin(a),-.005)
      o.scale.set(.071,.155,.018)
      o.rotation.z=a
    }
    function shaft(parent,m,r,d,x,y,z){
      const o=cylinder(parent,m,r,d,x,y,z)
      o.rotation.y=Math.PI/2
      return o
    }
    shaft(piston,iron,.118,1.48,0,0,-.339)
    shaft(piston,chrome,.079,1.495,0,0,-.339)
    shaft(piston,black,.056,1.5,0,0,-.339)
    const stroke=.294,L=1.19
    rotor.position.z=-1.98
    for(const side of [-1,1]){
      shaft(rotor,iron,.23,.49,side*.71,0,0)
      shaft(rotor,chrome,.24,.086,side*.514,0,0)
      shaft(rotor,iron,.399,.212,side*.339,0,-.126)
      shaft(rotor,alloy,.26,.226,side*.339,0,.195)
      shaft(rotor,black,.055,.23,side*.339,0,.28)
      shaft(rotor,chrome,.21,.093,side*.24,0,.294)
      shaft(rotor,iron,.254,.05,side*.948,0,0)
    }
    shaft(rotor,chrome,.151,.48,0,0,stroke)
    // I-beam with two bright ridges and a darker recessed web.
    shaft(rod,iron,.221,.342,0,0,0)
    shaft(rod,alloy,.16,.359,0,0,0)
    shaft(rod,chrome,.14,.376,0,0,0)
    shaft(rod,iron,.115,.382,0,0,0)
    shaft(rod,iron,.15,.25,0,0,L)
    mesh(rod,new T.BoxGeometry(.137,.174,L),iron,0,0,L/2)
    for(const y of [-.099,.099]){
      mesh(rod,new T.BoxGeometry(.232,.04,L-.13),alloy,0,y,L/2)
      cylinder(rod,chrome,.046,.2,0,y*2,.03,6)
    }
    pose=t=>{
      const a=t*tau*1.65+.54
      const y=-Math.sin(a)*stroke,z=-1.98+Math.cos(a)*stroke
      rotor.rotation.x=a
      rod.position.set(0,y,z)
      rod.rotation.x=Math.asin(y/L)
      piston.position.z=z+Math.sqrt(L*L-y*y)+.339
    }
  }else if(kind==='turbo'){
    lathe(group,alloy,[[.823,-.46,.17],[.824,-.18,.52],[.842,-.092],[.874,-.04],
      [.903,-.012],[.927,0],[.95,-.002],[.972,-.012],[1,-.044],[1,-.36,.71],[.823,-.46,.2]])
    ring(group,iron,.945,.009,-.002)
    ring(group,chrome,.871,.007,-.036)
    cylinder(rotor,black,.83,.028,0,0,-.433,n)
    lathe(rotor,chrome,[[.048,.09],[.074,.089],[.131,.047],[.147,.009],
      [.153,-.175],[.195,-.314],[.283,-.41,.4],[.813,-.421,.2]])
    cylinder(rotor,iron,.089,.057,0,0,.094,6)
    cylinder(rotor,chrome,.054,.062,0,0,.095,24)
    cylinder(rotor,black,.03,.063,0,0,.095,6)
    const blades=sectionMaterial(alloy)
    blades.side=T.DoubleSide
    for(let split=0;split<2;split++){
      const blade=vane(high?24:14,split)
      repeat(rotor,blade,blades,10,(u,i,a)=>u.rotation.z=a+split*Math.PI/10)
      const points=[]
      const attr=blade.getAttribute('position')
      const stride=split?6:10
      for(let i=stride-1;i<attr.count;i+=stride)points.push(new T.Vector3().fromBufferAttribute(attr,i))
      const rim=new T.TubeGeometry(new T.CatmullRomCurve3(points),high?24:14,.0048,5,false)
      repeat(rotor,rim,chrome,10,(u,i,a)=>u.rotation.z=a+split*Math.PI/10)
    }
    pose=t=>rotor.rotation.z=-tau*(t*1.7)
  }else if(kind==='brake'){
    // Bore actual holes in a sector, instance it around the hat.
    const step=tau/28
    const s=new T.Shape()
    s.absarc(0,0,.984,0,step,false)
    s.absarc(0,0,.508,step,0,true)
    s.closePath()
    for(let i=0;i<4;i++){
      const r=.581+i*.115,a=.048+i*.041
      const hole=new T.Path()
      hole.absarc(r*Math.cos(a),r*Math.sin(a),.021,0,tau,true)
      s.holes.push(hole)
    }
    const face=new T.ExtrudeGeometry(s,{depth:.038,curveSegments:high?7:4,bevelEnabled:false})
    repeat(rotor,face,alloy,56,(u,i)=>{u.rotation.z=step*(i%28);u.position.z=i>=28?-.156:-.041})
    lathe(rotor,iron,[[.984,-.002],[1,-.012],[1,-.036],[.984,-.045],[.984,-.116],[1,-.126],[1,-.151],[.98,-.161]])
    cylinder(rotor,black,.981,.054,0,0,-.078,n)
    for(const r of [.521,.547,.624,.76,.884,.965,.977])ring(rotor,iron,r,.0015,-.003)
    lathe(rotor,iron,[[.144,-.172,.22],[.144,.052,.44],[.168,.072],[.337,.072],[.36,.06],
      [.401,.011],[.489,.011],[.508,-.004],[.508,-.15,.42],[.144,-.172,.35]])
    ring(rotor,chrome,.176,.007,.072)
    screws(rotor,5,.254,.074,.052)
    screws(rotor,12,.452,.012,.026)
    const red=pbr(0xe41f12,.34,.23)
    const angle=.515
    const body=new T.Shape()
    body.absarc(0,0,1.098,-angle,angle,false)
    body.absarc(0,0,.715,angle,-angle,true)
    body.closePath()
    const shell=new T.ExtrudeGeometry(body,{depth:.232,curveSegments:20,bevelSize:.038,bevelThickness:.038,bevelSegments:4})
    mesh(group,shell,red,0,0,-.082)
    for(const y of [-.31,0,.31]){
      const x=Math.sqrt(.88**2-y*y)
      cylinder(group,red,.143,.066,x,y,.169)
      cylinder(group,iron,.034,.075,x,y,.169,6)
      cylinder(group,black,.022,.077,x,y,.169,6)
    }
    const cable=[-.43,-.3,0,.3,.43].map(y=>vec(Math.sqrt(1.05**2-y*y),y,.205))
    mesh(group,new T.TubeGeometry(new T.CatmullRomCurve3(cable),22,.014,7,false),chrome)
    pose=t=>rotor.rotation.z=-tau*.67*t
  }else throw new RangeError('Unknown component '+kind)
  if(high)group.traverse(o=>{if(o.material?.isMeshStandardMaterial && o.material.metalness>.55)o.material.onBeforeCompile=brushing})
  pose(0)
  return {group,pose,dispose(){
    const assets=new Set()
    group.traverse(o=>{
      if(!o.isMesh)return
      assets.add(o.geometry)
      assets.add(o.material)
      if(o.isInstancedMesh)assets.add(o)
    })
    for(const asset of assets)asset.dispose()
    group.clear()
  }}
}
