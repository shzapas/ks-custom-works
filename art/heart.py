"""Blender 4.3 Cycles. Artistic crank cutaway, one revolution in 48 steps."""
import bpy as b, sys, os, math
from math import sin,cos,pi,sqrt
from mathutils import Vector
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
out=Path(args[0]);out.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
S.render.engine='CYCLES';S.cycles.samples=int(args[2]);S.cycles.use_denoising=False
S.cycles.max_bounces=3;S.cycles.sample_clamp_indirect=3
S.render.use_persistent_data=True
S.render.resolution_x=int(args[1]);S.render.resolution_y=int(args[1])*3//4
S.render.resolution_percentage=100;S.render.image_settings.color_depth='16'
S.world=b.data.worlds.new('Studio');S.world.color=(.012,.015,.017)
S.view_settings.look='AgX - Medium High Contrast'
def mat(name,c,r):
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=.94;p.inputs['Roughness'].default_value=r
 return m
steel=mat('Billet',(.44,.48,.5),.23);dark=mat('Forged',(.09,.11,.14),.3)
silver=mat('Turned',(.78,.8,.82),.16);cu=mat('Bronze',(.57,.24,.085),.24)
black=mat('Oil',(.017,.02,.021),.29)
def link(o,m,parent,bevel):
 o.data.materials.append(m)
 if bevel:
  mod=o.modifiers.new('Machined edges','BEVEL');mod.width=bevel;mod.segments=3
  o.modifiers.new('Polish','WEIGHTED_NORMAL')
 o.parent=parent
 return o
def cyl(pos,r,d,m,parent=None,axis=0,n=80):
 b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=d,location=pos,rotation=[(0,0,0),(0,pi/2,0),(pi/2,0,0)][axis])
 o=b.context.object
 for p in o.data.polygons:p.use_smooth=len(p.vertices)==4 and n>10
 return link(o,m,parent,min(.02,d*.23,r*.12))
def block(pos,d,m,parent=None,edge=.035):
 b.ops.mesh.primitive_cube_add(size=1,location=pos)
 o=b.context.object;o.dimensions=d
 b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return link(o,m,parent,edge)
def group(name,pos):
 o=b.data.objects.new(name,None);S.collection.objects.link(o);o.location=pos;return o
for i in range(-2,3):
 x=i*1.72
 crown=group('Piston',(x,0,0));rod=group('Connecting rod',(x,0,0));shaft=group('Crank',(x,0,0))
 cyl((0,0,.03),.73,.97,steel,crown)
 for z in [.10,.24,.4,.48]:
  cyl((0,0,z),.737,.06,black,crown)
  cyl((0,0,z+.01),.743,.024,cu if z==.1 else silver,crown)
 for k in range(-4,5):cyl((0,0,-.32+.019*k),.732,.007,dark,crown)
 for r,d,m in [(.22,1.465,black),(.184,1.48,silver),(.133,1.49,dark),(.095,1.50,black)]:cyl((0,0,-.12),r,d,m,crown,2)
 cyl((0,0,.52),.69,.035,silver,crown);cyl((0,0,.54),.59,.015,steel,crown)
 for side in (-1,1):
  cyl((side*.67,0,0),.285,.4,steel,shaft,1)
  block((side*.445,0,.03),(.28,.65,1.29),dark,shaft,.11)
  cyl((side*.445,0,-.415),.461,.29,steel,shaft,1)
  cyl((side*.445,0,.486),.33,.29,steel,shaft,1)
  block((side*.218,0,1.17),(.063,.22,1.85),silver,rod,.026)
  block((side*.247,0,0),(.108,.85,.218),steel,rod)
  cyl((side*.247,-.46,0),.092,.1,silver,rod,2,6)
  cyl((side*.247,-.511,0),.048,.01,black,rod,2,6)
 block((0,0,1.18),(.4,.126,1.82),steel,rod)
 block((0,0,1.18),(.345,.135,1.54),dark,rod)
 cyl((0,0,0),.38,.58,steel,rod,1);cyl((0,0,0),.297,.61,cu,rod,1)
 cyl((0,0,.49),.25,.84,silver,shaft,1)
 for f in range(49):
  a=f*pi/24+i*2*pi/3
  shaft.rotation_euler.x=a
  rod.location=(x,-.49*sin(a),.49*cos(a))
  rod.rotation_euler.x=-math.asin(.49*sin(a)/2.14)
  crown.location.z=rod.location.z+sqrt(2.14**2-rod.location.y**2)+.12
  for obj,key in [(crown,'location'),(shaft,'rotation_euler'),(rod,'location'),(rod,'rotation_euler')]:obj.keyframe_insert(data_path=key,frame=f+1)
 for z in [-.7,.1,1.8,2,2.2,3.8]:cyl((x,1.5,z),.095,1.72,steel,None,1)
 for z in [-.55,3.43]:
  cyl((x+.85,1,z),.16,.65,silver,None,2,6)
  cyl((x+.85,1,z),.075,.67,black,None,2,6)
 block((x+.85,1.4,1.45),(.28,.63,5.1),dark)
block((0,2,1.4),(11,.3,7),black)
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
for pos,w,h,power,col in [((-3,-3,6),4,.72,560,(.84,.93,1)),((4,1,3),.52,6,800,(1,.97,.86)),((-4,1,1),.7,5,530,(.32,1,.76)),((1,-4,.2),.28,5,240,(.84,.92,1)),((0,-2,-2),5,.3,210,(.65,.8,1)),((0,1,6),5,1,500,(1,1,1))]:
 b.ops.object.light_add(type='AREA',location=pos);o=b.context.object;aim(o,(0,0,1.5));l=o.data;l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=power;l.color=col
b.ops.object.camera_add(location=(4.5,-9,4.35));cam=S.camera=b.context.object;aim(cam,(0,0,1.32));cam.data.lens=57
cam.data.dof.use_dof=True;cam.data.dof.focus_distance=10.05;cam.data.dof.aperture_fstop=.32
S.frame_end=49
b.ops.wm.save_as_mainfile(filepath=str(out/'heart.blend'))
for f in map(int,args[3:]):
 path=out/f'{f}.png'
 if path.exists():continue
 S.frame_set(f+1);S.render.filepath=str(path)
 b.ops.render.render(write_still=True)
