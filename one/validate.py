import bpy,json,math,sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sc=bpy.context.scene
path=json.load(open(__import__('pathlib').Path(__file__).with_name('path.json')))
dg=bpy.context.evaluated_depsgraph_get()
scene=bpy.context.scene
pts=[Vector(k['pos']) for k in path]
for i,(a,b) in enumerate(zip(pts,pts[1:])):
    hit,p,n,j,obj,m=scene.ray_cast(dg,a,(b-a).normalized(),distance=(b-a).length)
    if hit:print('COLLIDE',i,obj.name,obj.users_collection[0].name,p)
for i,k in enumerate(path):
    p=pts[i];d=Vector(k['target'])-p
    hit,q,n,j,obj,m=scene.ray_cast(dg,p,d)
    if hit and (i%10==0 or (p-q).length<.06):print(i,obj.name,round((p-q).length,3))
