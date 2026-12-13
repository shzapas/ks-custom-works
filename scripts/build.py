from pathlib import Path
import base64, shutil
out=Path('dist'); shutil.rmtree(out,ignore_errors=True); out.mkdir()
shutil.copyfile('index.html',out/'index.html')
(out/'assets').mkdir(exist_ok=True)
for p in Path('assets').glob('*.b64'):
    (out/'assets'/p.stem).write_bytes(base64.b64decode(p.read_text(),validate=True))
assert len(list(Path('assets').glob('*.b64'))) == 29

# Render optical shots without changing the source geometry.
import subprocess
shots=[('intro',3,5,0.06),('light',19,4,0.10),('hood',11,4,0.08),('side',22,4,0.05),('final',3,4,0.04)]
for name,frame,seconds,zoom in shots:
    n=seconds*60
    source=out/'assets'/f'frame-{frame}.webp'
    # Fit the original aspect ratio before zooming; never stretch the car.
    vf=("scale=3840:2160:force_original_aspect_ratio=decrease,pad=3840:2160:(ow-iw)/2:(oh-ih)/2:color=0x101611,"
        f"zoompan=z='1.02+{zoom}*(1-cos(PI*on/{n-1}))/2':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={n}:s=1280x720:fps=60,"
        "format=yuv444p,geq=lum='clip(lum(X,Y)+9*exp(-pow((X-W*(0.1+0.8*T/5)+0.22*(Y-H/2))/(W*0.12),2))*lum(X,Y)/255,0,255)':cb='cb(X,Y)':cr='cr(X,Y)',format=yuv420p")
    if name=='intro':
        subprocess.run(['python','scripts/light_reveal.py',str(source),str(out/'assets'/'cinema-intro.mp4')],check=True)
    else:
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(source),'-vf',vf,'-frames:v',str(n),'-c:v','libx264','-threads','2','-crf','21','-movflags','+faststart',str(out/'assets'/f'cinema-{name}.mp4')],check=True)

    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(out/'assets'/f'cinema-{name}.mp4'),'-c:v','libvpx-vp9','-b:v','0','-crf','32','-deadline','good','-cpu-used','4','-an',str(out/'assets'/f'cinema-{name}.webm')],check=True)

    subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/'assets'/f'cinema-{name}.mp4'),'-vf','scale=640:360,fps=30','-c:v','libx264','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'assets'/f'cinema-{name}-low.mp4')],check=True)

    subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/'assets'/f'cinema-{name}-low.mp4'),'-c:v','libvpx-vp9','-b:v','0','-crf','35','-deadline','good','-cpu-used','4','-an',str(out/'assets'/f'cinema-{name}-low.webm')],check=True)

# Version video URLs by their actual content, not by build time.
import hashlib
html=(out/'index.html').read_text()
for video in sorted((out/'assets').glob('cinema-*')):
    digest=hashlib.sha256(video.read_bytes()).hexdigest()[:16]
    versioned=video.with_name(f'{video.stem}.{digest}{video.suffix}')
    assert 'assets/'+video.name in html
    html=html.replace('assets/'+video.name,'assets/'+versioned.name)
    video.rename(versioned)
(out/'index.html').write_text(html)
