"""Run over ../models/flat_six.blend using Blender 4.3."""
from pathlib import Path
import bpy,math,sys,json
from math import sin,cos,pi
from mathutils import Vector
D=Path(__file__).resolve().parent
sc=bpy.context.scene
def section(title):
    global col
    col=bpy.data.collections.new(title);sc.collection.children.link(col)
def mat(name,rgb,m=.7,r=.24,glow=0):
    a=bpy.data.materials.new(name);a.use_nodes=True;a.diffuse_color=(*rgb,1)
    bs=a.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',(*rgb,1)),('Roughness',r),('Metallic',m),('Emission Color',(*rgb,1)),('Emission Strength',glow)]:bs.inputs[k].default_value=v
    return a
nickel=mat('Bright machined aluminium',(.51,.55,.57),.92,.22)
iron=mat('Black PVD',(.048,.065,.076),.91,.28)
rubber=mat('Gasket',(.011,.013,.016),.06,.53)
brass=mat('Hot bronze',(.39,.159,.05),.86,.29)
wall=mat('Slate',(.022,.028,.034),.13,.53)
green=mat('Frame',(.009,.17,.082),.64,.21)
led=mat('Linear softbox',(.78,.93,1),.05,.2,6)
cyan=mat('Daylight LED',(.58,.82,1),.24,.15,18)
def obj(name,data,p):
    o=bpy.data.objects.new(name,data);col.objects.link(o);o.location=p;return o
def mesh(name,verts,faces,material,p=(0,0,0),smooth=False):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.materials.append(material)
    if smooth:data.polygons.foreach_set('use_smooth',[True]*len(faces))
    return obj(name,data,p)
def box(p,d,material,bevel=0):
    v=[(i*d[0]/2,j*d[1]/2,k*d[2]/2) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    o=mesh('Form',v,[(3,2,1,0),(4,5,6,7)]+[(j,(j+1)%4,(j+1)%4+4,j+4) for j in range(4)],material,p)
    if bevel:
        b=o.modifiers.new('Radius','BEVEL');b.width=bevel;b.segments=3;b.harden_normals=True
    return o
def tube(pts,r,material):
    curve=bpy.data.curves.new('Line','CURVE');curve.dimensions='3D';curve.resolution_u=5;curve.bevel_depth=r;curve.bevel_resolution=3
    sp=curve.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for pt,p in zip(sp.bezier_points,pts):
        pt.co=p;pt.handle_left_type=pt.handle_right_type='AUTO'
    curve.materials.append(material);return obj('Line',curve,(0,0,0))
def rectlight(p,aim,w,h,power,color=(.79,.9,1)):
    l=bpy.data.lights.new('Softbox','AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=power;l.color=color
    o=obj('Softbox',l,p);o.rotation_euler=(Vector(aim)-o.location).to_track_quat('-Z','Y').to_euler()
def ring(p,normal,r,s,material,n=80,start=0,end=2*pi):
    v=[];faces=[]
    for i in range(n+1):
        a=start+(end-start)*i/n
        for j in range(10):
            t=2*pi*j/10
            v.append(((r+s*cos(t))*cos(a),(r+s*cos(t))*sin(a),s*sin(t)))
            if i:
                k=10*(i-1);q=(j+1)%10
                faces.append((k+j,k+j+10,k+q+10,k+q))
    o=mesh('Turned ring',v,faces,material,p,True)
    o.rotation_euler=Vector(normal).to_track_quat('Z','Y').to_euler()
section('Bay / wet composite floor')
floor=mat('Wet microcement',(.037,.042,.049),.62,.185)
nodes=floor.node_tree.nodes;links=floor.node_tree.links
noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=155
bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.21;bump.inputs['Distance'].default_value=.016
links.new(noise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs['Normal'],nodes['Principled BSDF'].inputs['Normal'])
box((0,0,-.055),(16,17,.10),floor)
box((0,0,4.14),(16,17,.2),wall);box((0,7.5,2),(16,.2,4),wall)
box((0,-20,-.11),(22,28,.2),wall)
for i in [-1,1]:
    box((i*6.8,0,2),(.2,17,4),wall)
    box((i*4.6,-7.2,2),(4.2,.25,4),wall)
    box((i*2.52,-7.08,1.9),(.057,.03,3.8),led)
    for y in range(-6,8,2):
        box((i*6.61,y,2),(.24,.18,4),iron,.018)
        box((i*6.47,y,2),(.02,.036,2.7),led)
    for y in (-2.8,2.8):
        box((i*2,y,4),(3.75,.09,.04),led)
    for y in range(-11,-28,-2):box((i*4.6,y,1.3),(.11,.12,2.6),iron)
for j in range(13):box((0,-7.22,3.9-.298*j),(5,.12,.29),iron,.01).name='Shutter'
for x in (-5.5,-4,4,5.5):box((x,7.34,2),(.044,.045,2.1),led)
rectlight((1,1,3.91),(0,0,0),5,.42,750)
rectlight((-2.8,-1.7,2.8),(0,0,.4),.45,4.8,640)
rectlight((3,.1,2.9),(0,0,0),.35,5,550)
rectlight((-.1,-4,1.4),(0,-1,.3),3.7,.32,220)
section('Optics / left and right')
for side in [-1,1]:
    origin=Vector((.65*side,-1.92,.68));normal=Vector((0,-.8,.6))
    for j,(d,r,s,material) in enumerate([(0,.12,.006,nickel),(.002,.113,.003,cyan),(-.012,.108,.007,iron),(-.027,.108,.008,nickel),(-.035,.10,.003,iron),(-.053,.104,.007,nickel),(-.08,.095,.006,iron),(-.102,.088,.004,brass),(-.114,.088,.002,led)]):
        ring(origin+normal*d,normal,r,s,material)
    for i in range(48):
        t=i*2*pi/48
        p=origin-normal*.043+Vector((cos(t),.6*sin(t),.8*sin(t)))*.11
        o=box(p,(.007,.014,.021),nickel if i%4 else iron)
        o.rotation_euler=normal.to_track_quat('Z','Y').to_euler()
    for i in range(4):
        t=i*pi/2
        ring(origin-normal*.016,normal,.087,.006,cyan,16,t+.48,t+1.09)
    glass=mat('AR glass '+str(side),(.08,.15,.22),.25,.08)
    tree=glass.node_tree;mix=tree.nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value=.07
    tree.links.new(tree.nodes.new('ShaderNodeBsdfTransparent').outputs[0],mix.inputs[1])
    tree.links.new(tree.nodes['Principled BSDF'].outputs[0],mix.inputs[2])
    tree.links.new(mix.outputs[0],tree.nodes['Material Output'].inputs[0])
    o=mesh('AR window',[(.119*cos(t*pi/48),.119*sin(t*pi/48),0) for t in range(96)],[list(range(96))],glass,origin+normal*.004)
    o.rotation_euler=normal.to_track_quat('Z','Y').to_euler()
section('Longitudinal section / service channel')
# An open-sided structural channel leads the eye to the rear axle.
for side in (-1,1):
    for j in range(4):
        x=.385+side*(.161+.014*(j%2));z=.265+.053*j
        pts=[(.651+side*.096,-1.84,.61+.014*(j-2)),(.58+side*.11,-1.695,.5+.026*(j-2)),(x+.035,-1.36,z+.036),(x,-.89,z),(x,.34,z),(x+.09,.81,z+.055),(x+.128,1.15,z+.08)]
        tube(pts,[.018,.011,.014,.012][j],[iron,nickel,brass,iron][j])
        for k in range(10):
            y=-1.05+k*.144
            ring((x,y,z),(0,1,0),[.018,.011,.014,.012][j],.0025,nickel,24)
    box((.385+.206*side,-.42,.352),(.021,1.92,.29),green,.009)
    for i in range(8):
        y=-1.22+i*.237
        box((.385+.19*side,y,.353),(.018,.032,.29),iron,.004)
        box((.385+.174*side,y,.46),(.01,.012,.046),led)
        for z in [.232,.463]:
            ring((.385+.17*side,y,z),(1,0,0),.011,.003,nickel,16)
for z in [.203,.503]:
    box((.385,-.4,z),(.46,1.92,.014),iron,.006)
    for j in range(24):
        box((.385,-1.29+j*.076,z),(.36,.028,.032),iron,.006)
    for x in [.278,.49]:
        box((x,-.413,z),(.009,1.85,.022),nickel)
for y in [-1.17,-.55,.16,.78]:
    rectlight((.415,y,.47),(.35,y,.21),.19,.065,5.5)
rectlight((.53,-1.73,.59),(.59,-1.63,.43),.12,.06,4.2)
rectlight((.71,1.16,.65),(.3,1.4,.32),.25,.14,4)
tube([(-.73,1.228,.34),(.08,1.228,.34),(.37,1.228,.34)],.041,iron)
for i in range(8):ring((.145+.024*i,1.228,.34),(1,0,0),.042,.008,rubber,28)
if (D/'body.py').exists(): exec((D/'body.py').read_text(),{'__file__':str(D/'body.py')})
section('Single shot / 24fps')
path=json.loads((D/'path.json').read_text())
cam=obj('Dolly',bpy.data.cameras.new('Dolly'),(0,0,0));sc.camera=cam
cam.data.clip_start=.002;cam.data.clip_end=90;cam.data.sensor_fit='HORIZONTAL'
sc.frame_start=1;sc.frame_end=len(path);sc.render.fps=24
for i,k in enumerate(path,1):
    cam.location=k['pos'];cam.rotation_euler=(Vector(k['target'])-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.angle=math.radians(k['fov'])
    cam.keyframe_insert('location',frame=i);cam.keyframe_insert('rotation_euler',frame=i);cam.data.keyframe_insert('lens',frame=i)
# Small travelling inspection source, lateral offset for grazing highlights.
l=bpy.data.lights.new("Inspection","POINT");l.shadow_soft_size=.046;l.energy=1.6;l.color=(.74,.87,1)
o=obj("Inspection",l,(.02,.022,.03));o.parent=cam
for i in [-1,1]:
    rectlight((.388+i*.115,-.59,.437),(.39-i*.19,-.59,.291),.08,1.48,4.8,(.94,.97,1))
    rectlight((.388+i*.134,-.46,.259),(.39-i*.12,-.46,.4),.065,1.28,2.4,(.45,.76,1))
sc.view_settings.exposure=-.48
l.energy=4.8
sc.frame_set(1)
sc.cycles.max_bounces=2;sc.cycles.glossy_bounces=2;sc.cycles.diffuse_bounces=1
sc.render.use_persistent_data=True
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(D/'world.blend'),compress=True)
