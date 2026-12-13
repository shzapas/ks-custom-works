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
