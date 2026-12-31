"""Static proof. Launch: blender -b world.blend -t 2 -P export.py [-- output.bin].
The source stays Z up, in metres. Shared meshes remain instanced. All other
parts are baked together in material batches. No external runtime add-ons.
"""
from pathlib import Path
import gzip
import json
import struct
import sys
import bpy
import numpy as np

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
dest = Path(args[0]) if args else Path(__file__).with_name('world.bin')
meta = dict(version=1, materials=[], batches=[], lights=[])
material_ids = {}
payload = bytearray()


def material(m):
    if m in material_ids:
        return material_ids[m]
    data = dict(name=m.name if m else 'Neutral', color=list(m.diffuse_color[:3]) if m else [.16]*3,
                rough=m.roughness if m else .4, metal=m.metallic if m else .4,
                glow=[0]*3, coat=0, opacity=1)
    if m and m.use_nodes:
        for node in m.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED':
                s=node.inputs
                trans=s['Transmission Weight'].default_value
                emission=s['Emission Strength'].default_value
                data.update(color=list(s['Base Color'].default_value[:3]),
                            glow=[v*emission for v in s['Emission Color'].default_value[:3]],
                            metal=s['Metallic'].default_value, rough=s['Roughness'].default_value,
                            coat=s['Coat Weight'].default_value,
                            opacity=min(1-.9*trans,s['Alpha'].default_value))
            if node.type == 'EMISSION':
                data['glow']=[v*node.inputs['Strength'].default_value
                              for v in node.inputs['Color'].default_value[:3]]
            if node.type in ('BSDF_GLASS','BSDF_TRANSPARENT'):
                data['opacity']=.1
        for node in m.node_tree.nodes:
            if node.type == 'MIX_SHADER' and node.inputs[1].is_linked and node.inputs[1].links[0].from_node.type=='BSDF_TRANSPARENT':
                data['opacity']=node.inputs[0].default_value
    material_ids[m]=len(meta['materials'])
    meta['materials'].append(data)
    return material_ids[m]


def read(items, key, size=1, dtype=np.float32):
    arr=np.empty(len(items)*size,dtype=dtype)
    items.foreach_get(key,arr)
    return arr.reshape((-1,size)) if size>1 else arr


def surfaces(obj):
    mesh=obj.to_mesh()
    try:
        if not mesh or not mesh.polygons:
            return
        mesh.calc_loop_triangles()
        points=read(mesh.vertices,'co',3)
        loops=read(mesh.loops,'vertex_index',1,np.int32)
        normals=read(mesh.corner_normals,'vector',3)
        faces=read(mesh.loop_triangles,'loops',3,np.int32)
        slots=read(mesh.loop_triangles,'material_index',1,np.int32)
        # Reuse vertices except at sharp edges, keeping Blender split normals.
        packed=np.round(normals*127).astype(np.int64)&255
        keys=(loops.astype(np.int64)<<24)+(packed[:,0]<<16)+(packed[:,1]<<8)+packed[:,2]
        for slot in np.unique(slots):
            tri=faces[slots==slot].reshape(-1)
            _,first,remap=np.unique(keys[tri],return_index=True,return_inverse=True)
            selected=tri[first]
            m=obj.material_slots[slot].material if slot<len(obj.material_slots) else None
            yield material(m),points[loops[selected]],normals[selected],remap.reshape((-1,3))
    finally:
        obj.to_mesh_clear()


def buffer(arr):
    payload.extend(bytes(-len(payload)%4))
    offset=len(payload)
    payload.extend(arr.tobytes())
    return offset


def store(mat, p, n, idx, copies=None):
    vmin=p.min(axis=0)
    span=np.maximum(p.max(axis=0)-vmin,1e-8)
    pos=np.rint((p-vmin)/span*65535).astype('<u2')
    normals=np.rint(np.clip(n,-1,1)*127).astype(np.int8)
    data=dict(mat=mat,origin=vmin.tolist(),span=span.tolist(),size=len(p),
              pos=buffer(pos),normal=buffer(normals),length=idx.size,
              index=buffer(idx.astype('<u2' if len(p)<65536 else '<u4')))
    if copies is not None:
        data.update(copies=buffer(np.array(copies,dtype='<f4').transpose(0,2,1)),count=len(copies))
    meta['batches'].append(data)


shared={}
graph=bpy.context.evaluated_depsgraph_get()
for inst in graph.object_instances:
    obj=inst.object
    if obj.hide_render or not obj.visible_camera:
        continue
    matrix=np.asarray(inst.matrix_world,np.float32)
    if obj.type=='LIGHT':
        d=obj.data
        meta['lights'].append(dict(pos=list(inst.matrix_world.translation),color=list(d.color),
                                   energy=d.energy,kind=d.type))
    elif obj.type in ('MESH','CURVE','FONT','SURFACE'):
        key=(obj.data.as_pointer(), tuple(slot.material for slot in obj.material_slots))
        shared.setdefault(key,(graph.objects[obj.name],[]))[1].append(matrix)

combined={}
for obj,copies in shared.values():
    for mat,p,n,f in surfaces(obj):
        if len(copies)>3 and np.all(np.linalg.det(np.array(copies)[:,:3,:3])>0):
            store(mat,p,n,f,copies)
            continue
        chunks=combined.setdefault(mat,[])
        for transform in copies:
            mat3=transform[:3,:3]
            if abs(np.linalg.det(mat3))<1e-15:
                continue
            xyz=p@mat3.T+transform[:3,3]
            normal=n@np.linalg.inv(mat3)
            normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-9)
            chunks.append((xyz,normal,f[:,::-1] if np.linalg.det(mat3)<0 else f))

for mat,chunks in combined.items():
    if not chunks:
        continue
    positions,normals,faces=zip(*chunks)
    start=np.cumsum([0]+[len(v) for v in positions[:-1]])
    store(mat,np.concatenate(positions),np.concatenate(normals),
          np.concatenate([f+s for f,s in zip(faces,start)]))

header=json.dumps(meta,separators=(',',':'),allow_nan=False).encode()
header+=b' '*(-len(header)%4)
with gzip.open(dest,'wb',compresslevel=5) as out:
    out.write(struct.pack('<I',len(header)))
    out.write(header)
    out.write(payload)
print('Exported',dest,dict(bytes=dest.stat().st_size,
      batches=len(meta['batches']),materials=len(meta['materials']),
      triangles=sum(b['length']*b.get('count',1)//3 for b in meta['batches'])))
