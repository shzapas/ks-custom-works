"""Run against the static build. Never contact VK with test data."""
import os
from playwright.sync_api import sync_playwright

URL = os.getenv('SITE_URL', 'http://127.0.0.1:8765/')
CHAT = 'https://vk.me/ks_custom_works'


def check(engine, width, deny):
    browser = engine.launch()
    ctx = browser.new_context(viewport=dict(width=width, height=820), has_touch=width < 600)
    ctx.route('https://vk.me/**', lambda route: route.fulfill(body='VK'))
    ctx.add_init_script("""Object.defineProperty(navigator, 'clipboard', {value:{
        writeText: async text => { if (window.deny) throw Error(); window.copied=text; }
    }});""")
    page = ctx.new_page()
    page.set_default_timeout(6500)
    errors, requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda req: requests.append(req.url) if req.method != 'GET'
            or req.resource_type in ('xhr', 'fetch') else None)
    page.goto(URL)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert page.locator('#garage-photo').evaluate('img=>img.naturalWidth>0')
    cards = page.locator('.service')
    assert cards.count() == 15
    for card in cards.all():
        card.locator('.service-foot a').evaluate('a=>a.click()')
        assert page.locator('select[name=service] option:checked').inner_text() == card.locator('h3').inner_text()
    page.locator('#service-body a').click()
    form = page.locator('#booking-form')
    form.locator('[name=vehicle]').fill('Porsche 911')
    form.locator('[name=notes]').fill('Дверь <test>')
    form.locator('[name=consent]').check()
    submit = form.locator('[type=submit]')
    submit.click()
    draft = page.locator('#vk-draft')
    assert draft.is_visible() and 'Телефон' not in draft.input_value()
    phone = form.locator('[name=phone]')
    phone.fill('123')
    assert draft.is_hidden()
    submit.click()
    assert draft.is_hidden() and phone.evaluate('el=>!el.validity.valid')
    phone.fill('+7 (000) 000-00-00')
    submit.click()
    text = draft.input_value()
    assert all(v in text for v in ['Ремонт вмятин', 'Porsche 911', '+70000000000', 'Дверь <test>'])
    page.evaluate('v=>window.deny=v', deny)
    page.click('#copy-booking')
    if deny:
        assert draft.evaluate('e=>e.selectionStart===0 && e.selectionEnd===e.value.length')
    else:
        assert page.evaluate('window.copied') == text
    with page.expect_popup() as popup:
        page.click('#vk-chat')
    popup.value.wait_for_url(CHAT)
    assert not errors and not requests, (errors, requests)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    browser.close()
    print(engine.name, width, 'manual' if deny else 'clipboard', 'OK', flush=True)


with sync_playwright() as pw:
    for browser_type in (pw.chromium, pw.webkit):
        check(browser_type, 1366, False)
        check(browser_type, 375, True)
