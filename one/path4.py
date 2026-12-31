"""Camera spline, in metres. Heading measured from +Y, pitch about camera right."""
import math,json
from pathlib import Path
# time, x,y,z, heading,pitch,horizontal field of view (degrees)
knots=[
(0,3.68,-5.89,1.22,-42,-6,48),
(.10,2.24,-4.73,1.15,-29,-7,50),
(.20,1.11,-3.22,1.09,-18,-16,54),
(.27,.747,-2.419,.962,-10,-29,60),
(.34,.655,-2.062,.779,-3,-34,70),
(.39,.65,-1.92,.68,-3,-35,81),
(.455,.613,-1.76,.564,-24,-32,88),
(.52,.477,-1.535,.428,-20,-12,88),
(.60,.38,-1.02,.35,-3,1,86),
(.68,.375,-.24,.354,3,3,82),
(.755,.457,.551,.412,10,6,79),
(.82,.566,1.082,.49,-12,5,74),
(.89,.592,1.475,.546,-57,-4,68),
(.94,.602,1.63,.547,-82,-6,64),
(1,.486,1.67,.51,-90,0,60)]
def pose(t):
    i=next((k for k in range(len(knots)-1) if t<=knots[k+1][0]),len(knots)-2)
    a,b,c,d=[knots[max(0,min(len(knots)-1,k))] for k in (i-1,i,i+1,i+2)]
    dt=c[0]-b[0];u=(t-b[0])/dt
    def interp(j):
        m=(c[j]-a[j])/(c[0]-a[0])*dt if i else 0
        n=(d[j]-b[j])/(d[0]-b[0])*dt if i<len(knots)-2 else 0
        return b[j]+(c[j]-b[j])*u*u*(3-2*u)+u*(1-u)*((1-u)*m-u*n)
    x,y,z,yaw,pitch,fov=map(interp,range(1,7))
    r,e=map(math.radians,(yaw,pitch))
    return dict(pos=[x,y,z],target=[x+math.sin(r)*math.cos(e),y+math.cos(r)*math.cos(e),z+math.sin(e)],fov=fov)
path=[pose(i/240) for i in range(241)]
Path(__file__).with_name('path.json').write_text(json.dumps(path,separators=(',',':')))
