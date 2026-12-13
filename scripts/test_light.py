from pathlib import Path
import cv2, numpy as np, hashlib
from playwright.sync_api import sync_playwright, expect
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread

assets=Path('dist/assets')
clips=sorted(assets.glob('cinema-*'))
assert len(clips)==20
for clip in clips:
    assert clip.stem.rsplit('.',1)[1]==hashlib.sha256(clip.read_bytes()).hexdigest()[:16]
    cap=cv2.VideoCapture(str(clip))
    low='-low.' in clip.name
    fps=30 if low else 60
    assert abs(cap.get(cv2.CAP_PROP_FPS)-fps)<0.1
    assert int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))==(640 if low else 1280)
    means=[]
    while True:
        ok,frame=cap.read()
        if not ok: break
        gray=cv2.cvtColor(frame,cv2.COLOR_BGR2GRAY)
        means.append(float(gray.mean()))
        assert gray.mean()>2 and np.mean(gray>16)>.01, (clip,len(means))
    cap.release()
    intro=clip.name.startswith('cinema-intro')
    assert len(means)==(5 if intro else 4)*fps, (clip,len(means))
    if intro:
        assert means[4*fps]>means[0]*3
        assert all(means[i+fps]>means[i] for i in (0,fps,2*fps))
    print(clip.name,len(means),min(means),max(means),flush=True)

server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        for engine in (p.chromium,p.webkit):
            browser=engine.launch(channel='chromium') if engine.name=='chromium' else engine.launch()
            page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='no-preference')
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.on('console',lambda m: print(engine.name,m.text,flush=True) if m.type=='warning' else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            cinema=page.locator('#cinema-toggle')
            cinema.click()
            page.wait_for_function("Array.from(document.querySelectorAll('#garage-view video')).some(v=>!v.paused&&v.currentTime>1)",timeout=20000)
            page.keyboard.press('Escape')
            expect(cinema).to_have_attribute('aria-pressed','false',timeout=20000)
            assert not errors,errors
            print(engine.name,'playback PASS',flush=True)
            result=page.evaluate("window.ksImmersiveMetrics")
            assert result['frames']>0 and result['meanFps']>0 and result['p95Ms']>0,result
            assert result['totalVideoFrames']>=result['droppedVideoFrames']>=0,result
            print(engine.name,'immersive metrics',result,flush=True)
            assert page.locator('#immersive-light').count()==1
            page.close()
            page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='no-preference')
            page.add_init_script("Object.defineProperty(navigator,'connection',{value:{saveData:true}})")
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            cinema=page.locator('#cinema-toggle')
            cinema.click()
            page.wait_for_function("Array.from(document.querySelectorAll('#garage-view video')).some(v=>v.currentSrc.includes('-low.')&&v.currentTime>0.5)")
            page.wait_for_function("document.querySelectorAll('#garage-view video').length===2")
            page.keyboard.press('Escape')
            expect(cinema).to_have_attribute('aria-pressed','false',timeout=20000)
            assert page.locator('#garage-view video').count()==0
            assert page.locator('#immersive-light').evaluate('e=>e.getAnimations().length')==0
            print(engine.name,'adaptive and preload PASS',flush=True)
            browser.close()
finally:
    server.shutdown()
