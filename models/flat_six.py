"""Art-directed boxer cutaway. No CAD dimensions should be inferred.
Blender 4.3: blender -b --factory-startup --threads 2 -P flat_six.py -- both 1440 18
Use engine or exhaust instead of both to render just one view.
All authored coordinates below are millimetres around the common engine datum.
"""
import bpy, os, sys, json
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
from math import sin, cos, pi

path=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
task=args[0] if args else 'both'
width=int(args[1]) if len(args)>1 else 1440
samples=int(args[2]) if len(args)>2 else 18
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.cycles.samples=samples
sc.cycles.device='CPU'
sc.cycles.use_denoising=False
sc.cycles.max_bounces=3
sc.cycles.diffuse_bounces=1
sc.cycles.glossy_bounces=3
sc.cycles.sample_clamp_indirect=2
sc.cycles.use_adaptive_sampling=True
sc.cycles.adaptive_threshold=.03
sc.cycles.adaptive_min_samples=4
sc.render.resolution_x=width
sc.render.resolution_y=int(width*9/16)
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='WEBP'
sc.render.image_settings.quality=93
sc.render.image_settings.color_mode='RGB'
sc.view_settings.exposure=-1.32
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.world=bpy.data.worlds.new('Black booth')
sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.012,.017,.024,1)
sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.40
def section(title):
    global group
    group=bpy.data.collections.new(title)
    sc.collection.children.link(group)
section('01 Datum')
datum=Vector((0,1.67,.51))
def world(xyz):
    return datum+Vector(xyz)*.001

def material(name,color,met=.95,rough=.25,grain=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    link=m.node_tree.links.new
    bs=nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Metallic'].default_value=met
    bs.inputs['Roughness'].default_value=rough
    if grain:
        tex=nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=2200
        tex.inputs['Detail'].default_value=2
        coord=nodes.new('ShaderNodeTexCoord')
        link(coord.outputs['Object'],tex.inputs['Vector'])
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.35
        bump.inputs['Distance'].default_value=grain*.0001
        link(tex.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs['Normal'],bs.inputs['Normal'])
        loss=nodes.new('ShaderNodeMapRange')
        loss.inputs['To Min'].default_value=rough*.55
        loss.inputs['To Max'].default_value=rough*1.55
        link(tex.outputs['Fac'],loss.inputs[0])
        link(loss.outputs[0],bs.inputs['Roughness'])
    return m
machined=material('Diamond cut alloy',(.64,.68,.69),.91,.24,.14)
chrome=material('Polished edge',(.8,.82,.86),1,.135,.04)
cast=material('Sand cast aluminium',(.42,.46,.49),.8,.4,.88)
iron=material('Black oxide steel',(.075,.085,.089),.86,.34,.45)
pale=material('Satin forged crown',(.51,.55,.57),.88,.275,.08)
dark=material('Cold blued steel',(.026,.035,.038),.75,.28,.25)
rubber=material('Textured elastomer',(.008,.010,.012),.02,.52,.7)
brass=material('Bronze washer',(.52,.263,.083),.88,.26,.12)
copper=material('Heat-treated weld',(.28,.136,.07),.91,.27,.25)
blue=material('Annealed band',(.13,.122,.177),.8,.25,.16)
titanium=material('Stainless headers',(.485,.39,.306),.94,.235,.22)
red=material('Clip',(.28,.022,.006),.53,.32,.28)
X=(1,0,0);Y=(0,1,0);Z=(0,0,1)
cache={}
def link(name,data,p,axis=Z):
    o=bpy.data.objects.new(name,data)
    group.objects.link(o)
    o.location=world(p)
    if tuple(axis)!=Z:o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()
    return o
def mesh(name,verts,faces,m):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata([Vector(x)*.001 for x in verts],[],faces)
    geo.materials.append(m)
    geo.update()
    return geo
def box(p,d,m,b=2):
    key=('box',tuple(d),m.name,b)
    if key not in cache:
        verts=[(x*d[0]/2,y*d[1]/2,z*d[2]/2) for z in (-1,1) for y in (-1,1) for x in (-1,1)]
        faces=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)]
        cache[key]=mesh('Casting',verts,faces,m)
    o=link('Housing',cache[key],p)
    if b:
        mod=o.modifiers.new('Fillet','BEVEL')
        mod.width=min(b,min(d)*.46)*.001
        mod.segments=4
        mod.harden_normals=True
    return o
def lathe(p,axis,profile,m,n=72,name='Turned surface'):
    key=(tuple(profile),m.name,n)
    if key not in cache:
        verts=[];faces=[]
        for r,z in profile:
            for i in range(n):
                a=i*2*pi/n
                verts.append((r*cos(a),r*sin(a),z))
        for ring in range(len(profile)):
            start=ring*n
            end=((ring+1)%len(profile))*n
            for i in range(n):
                j=(i+1)%n
                faces.append((start+i,start+j,end+j,end+i))
        g=mesh(name,verts,faces,m)
        if n>8:
            for f in g.polygons: f.use_smooth=True
            for e in g.edges:
                a,b=e.vertices
                if a//n==b//n:e.use_edge_sharp=True
        cache[key]=g
    return link(name,cache[key],p,axis)
def tube(p,axis,r,d,m,b=.5,ri=.001,n=56):
    b=min(r*.15,b,d*.29,(r-ri)*.29)
    h=d/2
    return lathe(p,axis,[(r-b,-h),(r,-h+b),(r,h-b),(r-b,h),(ri+b,h),(ri,h-b),(ri,-h+b),(ri+b,-h)],m,n)
def band(p,axis,r,t,m,n=64):
    key=('round',r,t,m.name,n)
    if key not in cache:
        verts=[];faces=[]
        for i in range(n):
            a=2*pi*i/n
            for j in range(10):
                b=2*pi*j/10
                verts.append(((r+t*cos(b))*cos(a),(r+t*cos(b))*sin(a),t*sin(b)))
                v=i*10+j;w=((i+1)%n)*10+j
                faces.append((v,w,w-j+(j+1)%10,v-j+(j+1)%10))
        g=mesh('Round bead',verts,faces,m)
        for f in g.polygons:f.use_smooth=True
        cache[key]=g
    return link('O-ring',cache[key],p,axis)
def stud(p,axis,r=5):
    p=Vector(p);a=Vector(axis)
    tube(p+a*r*.10,a,r*1.32,r*.22,iron,.25,n=20)
    tube(p+a*r*.36,a,r*1.17,r*.25,chrome,.25,n=20)
    tube(p+a*r*.79,a,r,r*.79,machined,.33,r*.46,6)
    tube(p+a*r*.61,a,r*.45,r*.15,rubber,.05,n=6)
def pipe(points,r,m):
    curve=bpy.data.curves.new('Formed tube','CURVE')
    curve.dimensions='3D';curve.resolution_u=12
    curve.bevel_depth=r*.001;curve.bevel_resolution=5;curve.use_fill_caps=True
    spline=curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for pt,xyz in zip(spline.bezier_points,points):
        pt.co=Vector(xyz)*.001
        pt.handle_left_type=pt.handle_right_type='AUTO'
    curve.materials.append(m)
    return link('Bent tube',curve,(0,0,0))
def coupling(p,axis,r,m=iron):
    v=Vector(p);a=Vector(axis).normalized()
    tube(v,a,r+2.6,17,m,.9)
    for sign in (-1,1):
        tube(v+a*sign*6,a,r+3.1,2.4,chrome,.35,n=40)
        tube(v+a*sign*10,a,r+1.6,2.3,dark,.3,n=32)
def weld(p,axis,r):
    a=Vector(axis).normalized();v=Vector(p)
    tube(v,a,r+.09,14,blue,.12,n=40)
    tube(v,a,r+.24,9,copper,.21,n=40)
    band(v,a,r,1.48,titanium)
    for d in (-2.4,2.4):band(v+a*d,a,r,.7,copper)

section('02 Crankcase')
box((0,0,-13),(316,524,238),cast,28)
for h,m,w in [(-127,iron,25),(-140,machined,6),(-157,dark,31),(-179,cast,17)]:
    box((0,0,h),(305,478,w),m,6)
for i in range(-9,10):box((0,22*i,-192),(290,11,15),iron,3)
for j in (-1,1):
    for x in (-102,102):
        tube((x,261*j,25),Y,57,38,iron,3)
        tube((x,281*j,25),Y,49,12,chrome,2)
        tube((x,287*j,25),Y,35,15,dark,3)
        for k in range(12):
            a=pi*k/6
            stud((x+43*cos(a),287*j,25+43*sin(a)),(0,j,0),3.7)
for side in [-1,1]:
    section('03 Left bank, head section' if side==1 else '04 Right bank')
    s=side
    axis=(s,0,0)
    y0=0 if s==1 else -24
    box((168*s,y0,0),(68,460,201),cast,18)
    for k in (-1,1):
        box((241*s,y0,k*80),(149,451,26),iron,10)
        for i in range(3):
            box(((205+i*39)*s,y0,k*104),(13,449,7),machined,3)
        for j in range(7):
            y=(j-3)*71+y0
            box((272*s,y,k*91),(80,20,30),cast,8)
            stud((310*s,y,k*91),axis,5.3)
    for j in [-1,0,1]:
        y=y0+145*j
        tube((244*s,y,0),axis,66,100,iron,3,54)
        for f in range(11):
            tube(((201+8*f)*s,y,0),axis,71.5,4.35,cast,.7,63)
        tube((289*s,y,0),axis,67.3,18,machined,1,51,100)
        tube((298*s,y,0),axis,66.8,1.9,dark,.31,51,120)
        tube((304*s,y,0),axis,67,11,machined,1.34,51,128)
        tube((309.25*s,y,0),axis,64.9,.8,pale,.1,55.25,144)
        tube((310*s,y,0),axis,54,1.1,chrome,.28,51,128)
        band((309.77*s,y,0),axis,54.95,.49,dark,128)
        for g in range(9):band((309.71*s,y,0),axis,55.65+g*1.1,.059,iron,96)
        # Recessed cylinder wall and machined piston crown
        tube((251*s,y,0),axis,54,105,chrome,.2,50.75,128)
        depth=24 if j==0 else (66 if j>0 else 52)
        x=310-depth
        tube(((x-21)*s,y,0),axis,50.25,42,pale,1,n=120)
        tube((x*s,y,0),axis,49.5,3.8,machined,.8,31,100)
        band(((x+2)*s,y,0),axis,47,.31,iron,128)
        band(((x+1.84)*s,y,0),axis,32.2,.33,chrome,120)
        for k in range(15):band(((x+.015)*s,y,0),axis,7+k*1.54,.034,iron,100)
        for a in [.36,-.36,pi+.36,pi-.36]:
            o=tube(((x+2.01)*s,y+39*cos(a),39*sin(a)),axis,9.7,.45,iron,.07,n=44)
            o.rotation_euler=(a,pi/2*s,0)
            o.scale=(.45,1,1)
        for i in range(10):
            a=2*pi*i/10+.18
            stud((309.66*s,y+60.65*cos(a),60.65*sin(a)),axis,3.08)
        # Three inlet runners per side
        pipe([(250*s,y,83),(243*s,y,145),(193*s,y,194),(140*s,y,211),(54*s,y*.77,216)],31,machined)
        coupling((250*s,y,109),Z,32,dark)
        for n in range(6):
            band(((248-n*1.05)*s,y,125+n*4),(-.21*s,0,1),30.9,1.6,iron,40)
        coupling((145*s,y,209),(-1*s,-j*.12,.16),32,dark)
        for sign in (-1,1):
            box((274*s,y+sign*44,113),(34,22,32),cast,5)
            stud((291*s,y+sign*44,113),axis,5.4)
            pipe([(260*s,y+sign*44,123),(271*s,y+sign*44,153),(245*s,y+sign*34,184),(144*s,y+sign*22,194)],4.4,rubber)
        tube((271*s,y+39,143),Z,8,24,dark,1.4)
        tube((271*s,y+39,152),Z,8.7,4,brass,.3)
        box((281*s,y+39,153),(19,12,10),red,1.5)
        for k in (-1,1):
            pipe([(239*s,y+k*32,-90),(255*s,y+k*38,-118),(294*s,y+k*42,-115),(305*s,y+k*40,-92)],3.3,chrome)
    # Rail and multi-pin harness
    tube((284*s,y0,132),Y,6.6,453,chrome,.8)
    for j in range(-3,4):
        coupling((284*s,y0+69*j,132),Y,6.9,dark if j%2==0 else brass)
        box((267*s,y0+69*j,129),(25,16,19),dark,2)
    pipe([(289*s,-206,124),(298*s,-256,107),(298*s,-249,-66),(310*s,-230,-90),(319*s,-115,-90),(317*s,175,-90),(282*s,234,-61),(238*s,250,101)],8,dark)
    for j in range(-7,8):
        y=j*25
        coupling((319*s,y,-90),Y,8,rubber if j%3 else chrome)
    for i in range(2):
        pipe([(156*s,-225,133+i*12),(233*s,-228,165+i*12),(283*s,-191,186+i*12),(268*s,-128,176+i*12),(227*s,-22,188+i*12),(182*s,85,220+i*12)],4+i,rubber if i else chrome)
    for k in [-1,1]:
        box((245*s,y0+222*k,0),(134,23,180),cast,8)
        for i in range(5):stud((310*s,y0+222*k,i*34-68),axis,6)
    if s<0:box((-326,y0,0),(50,457,173),dark,16)

section('05 Intake plenum')
box((0,-15,219),(204,396,113),iron,51)
for i in range(18):box((0,i*20-185,218),(207,8,118),dark,4)
for s in [-1,1]:
    tube((0,225*s,192),Y,60,54,dark,3)
    coupling((0,245*s,192),Y,59)
    for i in range(5):
        tube((s*57,-120+i*60,267),Z,7,9,chrome,1)
    pipe([(47*s,204,232),(100*s,256,173),(152*s,234,116),(151*s,194,88)],12,rubber)

section('06 Equal length study, heat-tinted steel')
for side in (-1,1):
    s=side
    for j in (-1,0,1):
        y=j*145+(0 if s==1 else -24)
        x=s*246
        box((x,y,-109),(82,85,14),cast,6)
        for k in [-1,1]:stud((x+28*s,y+25*k,-116),(0,0,-1),5)
        tube((x,y,-129),Z,26,34,iron,2)
        band((x,y,-146),Z,22,2.4,copper)
        end=238+j*43
        pipe([(x,y,-135),(x,y,-174),(s*end,y+35,-214+18*j),(s*end,y+78,-229+22*j),(s*end,236,-229+22*j),(s*(223+20*j),315,-233+11*j),(s*199,355,-233)],20.6,titanium)
        weld((x,y,-157),Z,20.8)
        for d in [0,1]:
            weld((s*end,229-26*d,-229+22*j),Y,20.8)
    # Tapered collectors feed the rear muffler
    lathe((s*199,347,-233),Y,[(61,-19),(62,-12),(48,26),(35,46),(35,72),(32,72),(32,46),(45,24),(58,-14)],titanium,96)
    weld((s*199,396,-233),Y,35)
    weld((s*199,415,-233),Y,35)
    coupling((s*199,437,-233),Y,35,dark)
    pipe([(s*199,420,-233),(s*199,464,-233),(s*162,502,-226),(s*131,506,-205),(s*82,506,-198)],34,titanium)
    for f in range(2):
        weld((s*(181+f*10),490-13*f,-231),(-s,.9,.16),34)
    # Circumferential support bands
    for x in [s*47,s*72]:
        band((x,515,-185),X,73,4,chrome)
tube((0,515,-185),X,73,175,iron,7)
# Section outlet, left of the pair at the junction with the tail trim
for side in [-1,1]:
    x=side*49
    tube((x,590,-200),Y,42,90,titanium,1,39,128)
    weld((x,600,-200),Y,42)
    tube((x,617,-200),Y,44,12,iron,.5,41,108)
    tube((x,622,-200),Y,44.4,2,chrome,.4,42,108)
    band((x,635,-200),Y,40.5,1.5,chrome,128)
    tube((x,559,-200),Y,39,2,rubber,1,n=96)
    for n in range(8):band((x,627-n*8,-200),Y,39,.63,dark,72)

section('07 Soft boxes')
def point(o,target):
    o.rotation_euler=(world(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,p,target,w,h,power,color):
    lamp=bpy.data.lights.new(name,'AREA');lamp.shape='RECTANGLE'
    lamp.size=w*.001;lamp.size_y=h*.001
    lamp.energy=power;lamp.color=color
    obj=link(name,lamp,p);point(obj,target)
lamp('Silver edge',(260,-300,690),(180,0,10),620,82,16,(.85,.94,1))
lamp('Upper right strip',(600,390,410),(255,0,70),580,146,11,(1,.86,.66))
lamp('Emerald rim',(-150,-460,250),(100,0,50),840,120,23,(.19,.95,.62))
lamp('Cool key',(540,-460,60),(200,0,10),480,120,8,(.68,.82,1))
lamp('Collector floor',(334,160,-555),(190,260,-170),920,100,10,(.63,.78,1))
lamp('Long specular',(-328,604,145),(-65,410,-92),645,85,11,(.48,.9,1))
lamp('Outlet rim',(390,770,11),(0,440,-166),640,92,9,(1,.69,.36))
lamp('Rear fill',(-160,791,-422),(70,465,-181),420,42,4,(.66,.84,1))

lamp('Crown highlight',(769,47,18),(289,0,0),314,103,1.9,(.85,.94,1))
section('08 Match cameras')
data={}
def camera(name,p,target,lens,aperture,outer):
    lensdata=bpy.data.cameras.new(name)
    cam=link(name,lensdata,p)
    point(cam,target)
    lensdata.lens=lens
    lensdata.clip_start=.01
    lensdata.dof.use_dof=True
    lensdata.dof.aperture_fstop=aperture
    lensdata.dof.focus_distance=(world(target)-world(p)).length
    bpy.context.view_layer.update()
    def screen(pt):
        v=world_to_camera_view(sc,cam,world(pt))
        return [round(v[0]*sc.render.resolution_x,3),round((1-v[1])*sc.render.resolution_y,3)]
    mark=bpy.data.objects.new(name+' target',None)
    group.objects.link(mark);mark.location=world(target);mark.empty_display_size=.01
    data[name]=dict(center=screen(target),camera=list(world(p)),target=list(world(target)),outer=[screen(Vector(target)+Vector(delta)*outer) for delta in ([Y,Z] if name=='engine' else [X,Z])])
    return cam
eng=camera('engine',(1360,-326,246),(310,0,0),68,4,67)
ex=camera('exhaust',(334,1155,-346),(49,635,-200),73,7,40.5)
print('ANCHORS',json.dumps(data),flush=True)
sc.camera=eng
if width>=1440:
    sc.render.filepath='//output/'
    sc.render.use_file_extension=True
    sc.render.image_settings.file_format='WEBP'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(path/'flat_six.blend'),compress=True)
    (path/'anchors.json').write_text(json.dumps(data,indent=2))
for shot,cam in [('engine',eng),('exhaust',ex)]:
    if task not in ('both',shot): continue
    sc.camera=cam
    sc.render.image_settings.file_format='PNG'
    sc.render.image_settings.color_depth='16'
    sc.render.filepath=str(Path(os.getenv('KS_RENDER_DIR','/tmp'))/(shot+'.png'))
    bpy.ops.render.render(write_still=True)
