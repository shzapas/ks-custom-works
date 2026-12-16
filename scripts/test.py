from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
    b=p.chromium.launch()
    for w in [360,390,768,1440]:
        page=b.new_page(viewport={'width':w,'height':900},reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(Path('dist/index.html').resolve().as_uri())
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.evaluate("document.querySelector('#comparison').scrollIntoView({behavior:'instant'})")
        page.locator('#comparison img[src]').nth(1).wait_for(state='attached',timeout=15000)
        for image in page.locator('#comparison img').all():
            image.evaluate('''async img => {
                if (!img.complete) await new Promise((resolve, reject) => {
                    img.onload = resolve;
                    img.onerror = reject;
                });
                await img.decode();
            }''')
            assert image.evaluate('img => img.naturalWidth > 0')
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        assert page.evaluate('[...document.images].every(i=>!i.complete||i.naturalWidth>0)')
        btn=page.locator('button[data-shot]:visible').first
        btn.click()
        from playwright.sync_api import expect
        expect(btn).to_have_attribute('aria-pressed','true')
        page.locator('#photo-reset').click()
        expect(page.locator('#garage-view')).to_have_attribute('data-view','overview')
        cinema=page.locator('#cinema-toggle')
        cinema.click()
        expect(cinema).to_have_attribute('aria-pressed','false',timeout=15000)
        expect(page.locator('#garage-view')).to_have_attribute('data-frame','overview')
        assert not errors,errors
        page.close()
    b.close()

# Exercise real animation and cancellation, not only reduced-motion mode.
with sync_playwright() as p:
    b=p.chromium.launch()
    page=b.new_page(viewport={'width':390,'height':844},reduced_motion='no-preference')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(Path('dist/index.html').resolve().as_uri())
    cinema=page.locator('#cinema-toggle')
    cinema.click()
    expect(cinema).to_have_attribute('aria-pressed','true')
    page.keyboard.press('Escape')
    expect(cinema).to_have_attribute('aria-pressed','false',timeout=15000)
    expect(page.locator('#garage-view')).to_have_attribute('data-frame','overview')
    assert not errors,errors
    b.close()

# Verify the generated media and real browser playback, including failure fallback.
import subprocess, json
clip=next(Path('dist/assets').glob('cinema-intro.*.mp4'))
meta=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(clip)]))
assert abs(float(meta['format']['duration'])-5)<0.1
assert meta['streams'][0]['codec_name']=='h264'
for name,seconds in [('intro',5),('light',4),('hood',4),('side',4),('final',4)]:
    m=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(next(Path('dist/assets').glob(f'cinema-{name}.*.mp4')))]))
    assert abs(float(m['format']['duration'])-seconds)<0.1
    assert (m['streams'][0]['width'],m['streams'][0]['height'])==(1280,720)
    webm=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(next(Path('dist/assets').glob(f'cinema-{name}.*.webm')))]))
    assert webm['streams'][0]['codec_name']=='vp9'
    assert abs(float(webm['format']['duration'])-seconds)<0.1
with sync_playwright() as p:
    b=p.chromium.launch()
    page=b.new_page(viewport={'width':390,'height':844},reduced_motion='no-preference')
    page.goto(Path('dist/index.html').resolve().as_uri())
    cinema=page.locator('#cinema-toggle')
    cinema.click()
    page.wait_for_function("document.querySelector('#garage-view video')?.currentTime > 0.1",timeout=15000)
    page.keyboard.press('Escape')
    expect(cinema).to_have_attribute('aria-pressed','false',timeout=15000)
    expect(page.locator('#garage-view video')).to_have_count(0)
    page.route('**/cinema-intro.*',lambda route:route.abort())
    cinema.click()
    expect(cinema).to_have_attribute('aria-pressed','true')
    expect(cinema).to_have_attribute('aria-pressed','false',timeout=60000)
    expect(page.locator('#garage-view')).to_have_attribute('data-frame','overview')
    b.close()
