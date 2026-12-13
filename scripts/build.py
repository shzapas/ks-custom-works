from pathlib import Path
import base64, shutil
out=Path('dist'); out.mkdir(exist_ok=True)
shutil.copyfile('index.html',out/'index.html')
(out/'assets').mkdir(exist_ok=True)
for p in Path('assets').glob('*.b64'):
    (out/'assets'/p.stem).write_bytes(base64.b64decode(p.read_text(),validate=True))
assert len(list((out/'assets').iterdir())) == 29

# Deterministic five-second optical film from the original, no AI or network.
import subprocess
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(out/'assets/frame-3.webp'),'-vf',"scale=3840:-2,zoompan=z='1.02+0.06*(1-cos(PI*on/149))/2':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=150:s=1280x720:fps=30,fade=in:0:24,format=yuv420p",'-frames:v','150','-c:v','libx264','-crf','21','-movflags','+faststart',str(out/'assets/cinema-intro.mp4')],check=True)
