"""Check the static page and intercept every outgoing link locally."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path('dist').resolve()
base = 'https://shzapas.github.io/ks-custom-works/'
links = {'vk':'https://vk.me/ks_custom_works'}
with sync_playwright() as pw:
    for engine in (pw.chromium, pw.webkit):
        browser = engine.launch()
        for width in (375, 1440):
            ctx = browser.new_context(viewport={'width': width, 'height': 850},
                                      reduced_motion='reduce', has_touch=width < 600)
            ctx.set_default_timeout(9000)
            errors, opened = [], []
            def route(r):
                url = r.request.url
                if url in links.values() and r.request.method == 'GET':
                    opened.append(url)
                    return r.fulfill(body='test')
                if url.startswith(base) and r.request.method == 'GET':
                    file = root / (url[len(base):] or 'index.html')
                    if file.is_file() and root in file.resolve().parents:
                        return r.fulfill(path=file)
                errors.append(url)
                r.abort()
            ctx.route('**/*', route)
            ctx.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{
                writeText:async text=>{if(window.deny)throw Error();window.clip=text}
            }})""")
            p = ctx.new_page()
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.goto(base)
            assets = sorted((root / 'assets').iterdir())
            assert len(assets) == 29
            for asset in assets:
                assert p.evaluate("""async url => {
                    const image = new Image(); image.src = url;
                    await image.decode(); return image.naturalWidth > 0;
                }""", base + 'assets/' + asset.name), asset.name
            assert p.locator('.service').count() == 15
            for category in ('body', 'paint', 'finish', 'noise', 'all'):
                btn = p.locator('[data-price-filter=' + category + ']')
                btn.click()
                expect(btn).to_have_attribute('aria-pressed', 'true')
                assert p.locator('.service:visible').count() == (15 if category == 'all' else p.locator('.service[data-price-category=' + category + ']').count())
            print(engine.name, width, '29 images and price filters OK', flush=True)
            assert p.locator('#garage-photo').evaluate('e=>e.naturalWidth>0')
            for shot in p.locator('.shot-button[data-shot]').all():
                shot.click()
                expect(shot).to_have_attribute('aria-pressed','true')
                for state in ('after','before'):
                    btn = p.locator('[data-condition='+state+']')
                    btn.click()
                    expect(btn).to_have_attribute('aria-pressed','true')
                p.click('#photo-reset')
                expect(shot).to_have_attribute('aria-pressed','false')
            p.click('[data-shot=hood].shot-button')
            p.click('[data-inquiry]')
            p.click('#copy-inquiry')
            assert 'Фото' in p.evaluate('window.clip')
            assert p.input_value('[name=notes]') in p.input_value('#contact-text')
            p.click('[data-book=tuning]')
            assert 'Тюнинг' in p.input_value('#contact-text')
            p.select_option('[name=service]', 'paint')
            for key, value in [('name','Тест'),('phone','+70000000000'),('vehicle','Авто'),('notes','Дверь')]:
                p.fill('[name='+key+']',value)
            p.press('[name=phone]', 'Enter')
            p.click('#copy-contact')
            text = p.evaluate('window.clip')
            assert all(v in text for v in ['Тест','+70000000000','Авто','Дверь','Покраска'])
            assert not opened and p.url.split('#')[0] == base
            p.evaluate('window.deny=true')
            p.click('#copy-contact')
            assert p.locator('#contact-text').evaluate('e=>e.selectionEnd===e.value.length && !e.selectionStart')
            assert p.locator('#contact-tg').count() == 0
            for key in links:
                with p.expect_popup() as popup:
                    p.click('#contact-'+key)
                popup.value.wait_for_url(links[key])
                popup.value.close()
            assert opened == list(links.values())
            assert p.evaluate('!localStorage.length && !sessionStorage.length && !document.forms.length')
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not errors, errors
            print(engine.name, width, 'OK', flush=True)
            ctx.close()
        browser.close()
