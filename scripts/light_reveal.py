import numpy as np, cv2, subprocess, sys
src=cv2.imread(sys.argv[1]); w,h=1280,720
src=cv2.resize(src,(w,h),interpolation=cv2.INTER_AREA).astype(np.float32)/255
Y,X=np.mgrid[0:h,0:w].astype(np.float32); X/=w;Y/=h
def smooth(a,b,t):
    u=np.clip((t-a)/(b-a),0,1);return u*u*(3-2*u)
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','1280x720','-r','60','-i','-','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',sys.argv[2]],stdin=subprocess.PIPE)
for i in range(300):
    t=i/60
    ceiling=smooth(.15,1.05,t)*np.exp(-((Y-.10)/.22)**2)*smooth(.0,.65,t-X*.65)
    sides=smooth(.7,1.65,t)*np.exp(-((np.minimum(X,1-X))/.19)**2)
    body=smooth(1.05,3.0,t-X*.55)*np.exp(-((Y-.55)/.43)**2)
    gain=np.clip(.22+.65*ceiling+.40*sides+.78*body,0,1)
    gain=gain+(1-gain)*smooth(2.5,4.0,t)
    frame=np.uint8(np.clip(src*gain[:,:,None]*255,0,255))
    z=1+.045*smooth(0,5,t)
    frame=cv2.warpAffine(frame,cv2.getRotationMatrix2D((w/2,h/2),0,z),(w,h),flags=cv2.INTER_LINEAR)
    p.stdin.write(frame.tobytes())
p.stdin.close()
assert p.wait()==0
