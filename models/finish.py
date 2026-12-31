"""Optional OIDN pass for Blender builds without a built-in Cycles denoiser."""
import subprocess, sys, os
import numpy as np
from pathlib import Path
if 'OIDN_PATH' in os.environ:
    sys.path.insert(0,os.environ['OIDN_PATH'])
import oidn

dest=Path(__file__).resolve().parent.parent/'cinematic'

def finish(shot):
    staging=Path(os.getenv('KS_RENDER_DIR','/tmp'))
    source=str(staging/(shot+'.png'))
    width,height=map(int,subprocess.check_output(['identify','-format','%w %h',source]).split())
    raw=subprocess.check_output(['convert',source,'-colorspace','RGB','-depth','16','rgb:-'])
    rgb=np.frombuffer(raw,dtype=np.uint16).reshape(height,width,3).astype(np.float32)/65535
    output=np.empty_like(rgb)
    device=oidn.NewDevice()
    oidn.CommitDevice(device)
    filt=oidn.NewFilter(device,'RT')
    for key,buffer in [('color',rgb),('output',output)]:
        oidn.SetSharedFilterImage(filt,key,buffer,oidn.FORMAT_FLOAT3,width,height)
    oidn.CommitFilter(filt)
    oidn.ExecuteFilter(filt)
    error=oidn.GetDeviceError(device)
    oidn.ReleaseFilter(filt)
    oidn.ReleaseDevice(device)
    if error:
        raise RuntimeError('Open Image Denoise error '+str(error))
    frame=(np.clip(output*.976+rgb*.024,0,1)*65535).astype(np.uint16)
    folder=dest if width>=1440 else staging
    subprocess.run(['convert','-size',f'{width}x{height}','-depth','16','rgb:-','-set','colorspace','RGB','-colorspace','sRGB','-quality','93',str(folder/(shot+'.webp'))],input=frame.tobytes(),check=True)

for name in sys.argv[sys.argv.index('--')+1:]:
    if name not in ('engine','exhaust'):
        raise ValueError(name)
    finish(name)
