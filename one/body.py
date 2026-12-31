"""KS one-shot: original sculpted coupe, SI metres, +Y aft, +X left, +Z up.
Custom silhouette study informed by the project's emerald 911 plate. No CAD.
Run once in Blender 4.3. No scene reset, file writes, imports or rendering.
"""
import bpy
from math import pi,cos,sin,sqrt,copysign
from mathutils import Vector as V

body=bpy.data.collections.new('KS | 911 bodywork')
bpy.context.scene.collection.children.link(body)
batches={}
def material(name,rgb,m,r,coat=0,emit=0):
    a=bpy.data.materials.new('911 / '+name)
    a.use_nodes=True
    a.diffuse_color=(*rgb,1)
    n=a.node_tree.nodes.get('Principled BSDF').inputs
    for k,v in [('Base Color',(*rgb,1)),('Roughness',r),('Metallic',m),('Coat Weight',coat),('Coat Roughness',.1),('Emission Color',(*rgb,1)),('Emission Strength',emit)]:n[k].default_value=v
    batches[a]=([],[],[])
    return a
paint=material('Malachite',(.006,.097,.045),.67,.22,1)
glass=material('Smoked glass',(.005,.011,.016),.48,.10,.9)
trim=material('Black chrome',(.024,.031,.034),.77,.27,.25)
black=material('Intake shadow',(.0015,.002,.003),.06,.85)
tire=material('Sidewall',(.018,.019,.022),.05,.59)
edge=material('Polished edge',(.35,.38,.4),.9,.19)
wheel=material('Graphite',(.065,.067,.071),.86,.22,.35)
disc=material('Carbon ceramic',(.21,.21,.205),.76,.36)
red=material('Caliper',(.64,.012,.007),.25,.25,.5)
brass=material('Brass',(.76,.38,.09),.82,.21)
tail=material('Ruby',(.83,.006,.003),.23,.16,.6,3)
led=material('Marker',(.69,.85,1),.26,.06,.12,4)
def grid(mat,rows,wrap=False,smooth=True,flip=False,skip=None):
    v,f,s=batches[mat]
    k=len(v);n=len(rows[0])
    for row in rows:v.extend(row)
    for i in range(len(rows)-1):
        for j in range(n if wrap else n-1):
            a=k+i*n+j;b=k+i*n+(j+1)%n
            if skip and skip(i,j):continue
            q=(a,b,b+n,a+n)
            f.append(q[::-1] if flip else q);s.append(smooth)
def pipe(mat,path,r,N=7):
    path=list(map(V,path)); rows=[];up=None
    for i,p in enumerate(path):
        t=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
        u=t.orthogonal().normalized() if up is None else (up-up.dot(t)*t).normalized()
        w=t.cross(u);up=u
        rows.append([p+r*(u*cos(j*2*pi/N)+w*sin(j*2*pi/N)) for j in range(N)])
    grid(mat,rows,True)
def slab(mat,P,A,B,C):
    v,f,s=batches[mat];k=len(v)
    P,A,B,C=map(V,[P,A,B,C])
    v.extend(P+a*A+b*B+c*C for c in (-1,1) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)])
    for q in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        f.append(tuple(k+x for x in q));s.append(False)
def box(m,P,a,b,c):slab(m,P,(a,0,0),(0,b,0),(0,0,c))
def sphere(m,P,a,b,c):
    x,y,z=P
    grid(m,[[(x+a*cos(i*pi/20)*cos(t*pi/16),y+b*cos(i*pi/20)*sin(t*pi/16),z+c*sin(i*pi/20)) for t in range(32)] for i in range(-10,11)],True)
def fe(k,t):return copysign(abs(t)**k,t)
def steps(a,b,n=40):return [a+i*(b-a)/n for i in range(n+1)]
def interp(keys,y):
    i=0
    while i<len(keys)-2 and keys[i+1][0]<y:i+=1
    a,b,c,d=keys[max(i-1,0)],keys[i],keys[i+1],keys[min(len(keys)-1,i+2)]
    span=c[0]-b[0];t=max(0,min(1,(y-b[0])/span))
    return [b[j]+(c[j]-b[j])*t*t*(3-2*t)+span*t*(1-t)*((1-t)*(c[j]-a[j])/(c[0]-a[0])-t*(d[j]-b[j])/(d[0]-b[0])) for j in range(1,len(a))]
# stations: longitudinal, half breadth, centre deck height, shoulder height
line=[(-2.255,.694,.392,.397),(-2.214,.757,.442,.442),(-2.115,.835,.493,.498),(-2.027,.861,.519,.553),(-1.92,.88,.554,.674),(-1.815,.886,.594,.797),(-1.66,.894,.644,.866),(-1.31,.902,.736,.914),(-1.05,.89,.803,.904),(-.78,.866,.865,.877),(-.49,.847,.881,.868),(.24,.854,.893,.891),(.72,.901,.91,.934),(1.22,.933,.928,.98),(1.60,.924,.941,.963),(1.96,.901,.899,.91),(2.20,.84,.83,.816),(2.265,.75,.739,.737)]
def bottom(y):
    d=min(abs(y-1.228),abs(y+1.228))
    if d<.374:return .34+sqrt(.374**2-d*d)
    return max(.132,.34-6*(d-.374))
def section(y):
    w,z,h=interp(line,y)
    low=bottom(y);k=h-low
    return [(x*w,y,l) for x,l in [(0,z),(.23,z-.004),(.42,z-.012),(.49,z-.018),(.55,z-.017),(.62,z+.44*(h-z)-.008),(.683,h-.003),(.745,h),(.796,h-.003),(.855,h-.014),(.902,h-.035),(.945,h-.061),(.979,h-k*.22),(.997,h-k*.30),(1,h-k*.36),(.998,h-k*.39),(.982,h-k*.52),(.963,h-k*.68),(.958,h-k*.79),(.962,h-k*.87),(.985,h-k*.936),(.988,h-k*.978),(.965,low)]]
def surface(y,x):
    seq=section(y)
    for a,b in zip(seq,seq[1:]):
        if b[0]>=x:return a[2]+(x-a[0])/(b[0]-a[0])*(b[2]-a[2])
    return seq[12][2]
ys=sorted(set(steps(-2.255,2.265,152)+steps(-2.055,-1.785,55)+[q+s*.374*cos(t) for q in (-1.228,1.228) for s in (-1,1) for t in steps(0,pi/2,36)]))
def row(y):
    s=section(y)
    return [(a[0]+(b[0]-a[0])*t,y,a[2]+(b[2]-a[2])*t) for i,(a,b) in enumerate(zip(s,s[1:])) for t in [j/(7 if 3<=i<=10 else 1) for j in range(7 if 3<=i<=10 else 1)]]+[s[-1]]
base=[row(y) for y in ys]
# Two open circular tunnels around the optics. Project on local tangent plane.
def hole(i,j):
    a,b=base[i][j],base[i+1][j+1]
    if not -2.07<a[1]<-1.75 or a[2]<.49:return False
    x=(a[0]+b[0])/2-.65
    h=.6*((a[1]+b[1])/2+1.92)+.8*((a[2]+b[2])/2-.68)
    return x*x+h*h<.135**2
for sign in [1,-1]:
    def M(p):return (sign*p[0],p[1],p[2])
    grid(paint,[[M(p) for p in s] for s in base],flip=sign<0,skip=hole)
    for y in [-2.255,2.265]:
        grid(paint,[[M((x,y,z*t+.133*(1-t))) for x,_,z in section(y)[:15]] for t in [0,1]],flip=sign*y>0)
    for y0 in (-1.228,1.228):
        coords=[y for y in ys if abs(y-y0)<.405]
        pipe(paint,[M(section(y)[-1]) for y in coords],.008)
        grid(black,[[M((section(y)[-1][0]-t,y,bottom(y))) for y in coords] for t in [0,.205]])
    for i in [3]:
        pipe(black,[M(section(y)[i]) for y in steps(-2.145,-.742)],.003)
    # polished tapered collar binds the lamp to the free-form shoulder
    def collar(r,t,d=0):
        x=.65+r*cos(t)
        y=-1.92+.6*r*sin(t)
        z=.68+.8*r*sin(t)
        return M((x,y-.8*d,z+.6*d))
    angles=steps(0,2*pi,96)
    pipe(trim,[collar(.13,t,.002) for t in angles],.005)
    pipe(edge,[collar(.126,t,.004) for t in angles],.0017)
    grid(black,[[collar(.125,t,d) for t in angles] for d in [0,-.076]],flip=sign<0)
    skirt=[]
    for t in angles:
        lo,hi=-.09,.09
        for _ in range(13):
            d=(lo+hi)*.5
            x,y,z=collar(.155,t,d)
            if z<surface(y,abs(x)):lo=d
            else:hi=d
        skirt.append(collar(.155,t,d-.004))
    grid(paint,[[collar(.13,t,.002) for t in angles],skirt],flip=sign>0)
    # lower side sills
    grid(trim,[[M((x,y,z)) for x,z in [( .81,.18),(.88,.143),(.88,.106),(.795,.10)]] for y in steps(-.831,.831)],flip=sign<0)
# Greenhouse and screen, strips follow the actual window boundaries.
cabin=[(-.861,.703,.835),(-.66,.70,.944),(-.425,.676,1.09),(-.146,.649,1.239),(.059,.63,1.291),(.38,.622,1.309),(.668,.626,1.278),(.984,.64,1.201),(1.34,.677,1.087),(1.692,.708,.949),(1.81,.718,.91)]
def canopy(y):
    w,h=interp(cabin,y);z=surface(y,.72)
    return [(0,y,h),(.27,y,h-.006),(.76*w,y,h-.017),(.913*w,y,h-.038),(.97*w,y,h-.057),(w,y,h-.082),(w+.024,y,h-.11),(.756,y,z-.013)]
cy=steps(-.861,1.81,75)
for s in [-1,1]:
    def R(v):return (s*v[0],v[1],v[2])
    for a,b,m in [(-.861,-.096,glass),(-.096,.76,paint),(.76,1.81,glass)]:
        grid(m,[[R(v) for v in canopy(y)[:5]] for y in steps(a,b,24)],flip=s<0)
    grid(paint,[[R(v) for v in canopy(y)[4:7]] for y in cy],flip=s<0)
    for a,b,m in [(-.861,-.64,paint),(-.64,.473,glass),(.473,.519,trim),(.519,1.177,glass),(1.177,1.81,paint)]:
        grid(m,[[R(v) for v in canopy(y)[6:]] for y in steps(a,b,25)],flip=s<0)
    for i in [4,6,7]:pipe(trim if i==7 else paint,[R(canopy(y)[i]) for y in cy],.009)
    pipe(paint,[R((.8,-.52,.849)),R((.935,-.531,.915))],.023)
    sphere(trim,R((.971,-.53,.929)),.109,.074,.047)
    sphere(paint,R((.971,-.534,.944)),.11,.073,.043)
    sphere(glass,R((.971,-.481,.934)),.09,.024,.038)
    sphere(trim,R((.847,.442,.78)),.021,.096,.018)
    sphere(paint,R((.853,.442,.787)),.021,.089,.014)
# Forged centre-lock wheels, radial brake vents and callipers.
for s in [-1,1]:
    for y0 in [-1.228,1.228]:
        x0=.872 if y0<0 else .904
        def at(d,r,t):return V((s*(x0+d),y0+r*cos(t),.34+r*sin(t)))
        def turn(m,path,N=60):
            grid(m,[[at(d,r,t) for t in steps(0,2*pi,N)[:-1]] for d,r in path],True,flip=s<0)
        turn(tire,[(-.225,.249),(-.234,.29),(-.222,.33),(-.197,.34),(-.146,.34),(-.143,.331),(-.14,.34),(-.06,.34),(-.057,.331),(-.054,.34),(-.024,.34),(-.003,.329),(.009,.31),(.014,.288),(.014,.27),(.009,.251)])
        turn(wheel,[(-.206,.241),(-.206,.248),(.008,.257),(.014,.255),(.014,.248),(.005,.243),(-.206,.241)])
        turn(edge,[(.014,.254),(.015,.251)])
        turn(disc,[(-.067,.01),(-.067,.206),(-.044,.206),(-.044,.026)])
        turn(trim,[(-.044,.084),(-.024,.085),(-.024,.01)])
        turn(wheel,[(-.022,.001),(-.022,.069),(.012,.062),(.017,.041),(.017,.001)])
        turn(brass,[(.016,.031),(.02,.031),(.02,.001)],12)
        for t in steps(0,2*pi,10)[:-1]:
            for delta in [-1,1]:
                a=at(.005,.052,t+delta*.075);b=at(.003,.25,t+delta*.145)
                slab(wheel,(a+b)*.5,(b-a)*.53,(0,-.007*sin(t),.007*cos(t)),(.011,0,0))
            for i in range(8):
                r=.114+.023*(i%4);p=t+pi*.09*(i//4)+i%4*.03
                v=at(-.043,r,p)
                slab(black,v,(.0012,0,0),(0,.003,0),(0,0,.003))
        p=at(-.043,.18,0 if y0<0 else pi)
        sphere(red,p,.04,.055,.118)
        box(red,p,.035,.038,.086)
# Three-dimensional air dam
def aperture(x,z,w,h,y,s):
    ts=steps(0,2*pi,48)
    def loop(r,d):return [(x+w*r*fe(.42,cos(t)),y+s*d,z+h*r*fe(.42,sin(t))) for t in ts]
    grid(paint,[loop(1.09,-.02),loop(1.045,.014),loop(1,.018)],flip=s>0)
    grid(trim,[loop(1,.018),loop(.955,.012)],flip=s>0)
    grid(black,[loop(.956,.012),loop(.001,.009)],flip=s>0)
    for k in [-.54,-.27,0,.27,.54]:box(trim,(x,y+s*.013,z+k*h),w*.919,.006,.003)
for s in [-1,1]:
    aperture(s*.588,.257,.174,.11,-2.257,-1)
    box(led,(s*.59,-2.27,.392),.128,.01,.006)
    box(trim,(s*.578,2.255,.647),.238,.034,.057)
    pipe(tail,[(s*(.355+.448*t),2.294,.655+.013*t) for t in steps(0,1,16)],.014)
    slab(trim,(s*.519,1.829,1.035),(.021,0,0),(0,.043,0),(0,.096,.162))
    box(paint,(s*.849,1.914,1.205),.014,.132,.052)
aperture(0,.248,.373,.108,-2.259,-1)
box(trim,(0,-2.225,.117),.799,.108,.019)
box(trim,(0,-2.272,.398),.264,.017,.065)
box(trim,(0,2.27,.307),.776,.023,.104)
for x in steps(-.76,.76,9):box(trim,(x,2.244,.185),.007,.066,.059)
grid(paint,[[(x,1.935+.122*cos(t),1.2+.013*sin(t)+.029*cos(t)+.02*x*x) for t in steps(0,2*pi,24)[:-1]] for x in steps(-.853,.853,22)],True)
for m,(v,f,s) in batches.items():
    if not f:continue
    mesh=bpy.data.meshes.new(m.name)
    mesh.from_pydata(v,[],f)
    mesh.materials.append(m)
    mesh.polygons.foreach_set('use_smooth',s)
    mesh.update()
    body.objects.link(bpy.data.objects.new(m.name,mesh))
