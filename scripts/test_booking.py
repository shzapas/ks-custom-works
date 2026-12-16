"""Run against the static build. Never contact VK with test data."""
import os
from playwright.sync_api import sync_playwright

URL = os.getenv('SITE_URL', 'http://127.0.0.1:8769/')
CHAT = 'https://vk.me/ks_custom_works'


def check(engine, width, deny):
    browser = engine.launch()
    ctx = browser.new_context(ignore_https_errors=os.getenv('TEST_PROXY') == '1', viewport=dict(width=width, height=820), has_touch=width < 600)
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
    page.evaluate("document.querySelector('#comparison').scrollIntoView({behavior:'instant'})")
    page.locator('#comparison img[src]').nth(1).wait_for(state='attached',timeout=15000)
    for photo in page.locator('#comparison img').all():
        photo.evaluate('''async img => {
                if (!img.complete) await new Promise((resolve, reject) => {
                    img.onload = resolve;
                    img.onerror = reject;
                });
                await img.decode();
            }''')
        assert photo.evaluate('img => img.naturalWidth > 0')
    page.locator('#compare').press('ArrowRight')
    assert page.locator('#comparison').evaluate("el=>el.style.getPropertyValue('--position')") != ''
    cards = page.locator('.service')
    assert cards.count() == 15
    for card in cards.all():
        card.locator('.service-foot a').evaluate('a=>a.click()')
        assert page.locator('select[name=service] option:checked').inner_text() == card.locator('h3').inner_text()
    page.locator('#service-body a').click()
    form = page.locator('#booking-form')
    calls = []
    def respond(route):
        if route.request.method == "OPTIONS":
            return route.fulfill(status=204, headers={"Access-Control-Allow-Origin":"http://127.0.0.1:8769","Access-Control-Allow-Methods":"POST","Access-Control-Allow-Headers":"content-type"})
        data = route.request.post_data_json
        calls.append(data)
        if len(calls) == 1:
            route.fulfill(headers={'Access-Control-Allow-Origin':URL.rstrip('/')}, status=502, json={'delivered':False})
        else:
            route.fulfill(headers={'Access-Control-Allow-Origin':URL.rstrip('/')}, json={'delivered':True, 'id':'123ABC4567'})
    page.route('**/api/booking', respond)
    submit = form.locator('[type=submit]')
    submit.click()
    assert not calls
    form.locator('[name=vehicle]').select_option('Легковой')
    draft = page.locator('#vk-draft')
    assert not page.is_visible('#vk-fields')
    page.click('#choose-vk')
    assert 'Имя:' not in draft.input_value()
    page.fill('#vk-name', 'Тест')
    page.fill('#vk-phone', '+70000000000')
    page.press('#vk-phone', 'Enter')
    page.fill('#vk-notes', 'Вмятина')
    text = draft.input_value()
    assert all(value in text for value in ['Ремонт вмятин','Легковой','В любое время',
                                           'Имя: Тест','Телефон: +70000000000','Описание: Вмятина'])
    page.evaluate('v=>window.deny=v', deny)
    page.click('#copy-booking')
    if deny:
        assert draft.evaluate('e=>e.selectionStart===0 && e.selectionEnd===e.value.length')
    else:
        assert page.evaluate('window.copied') == text
    with page.expect_popup() as popup:
        page.click('#vk-chat')
    popup.value.wait_for_url(CHAT)
    popup.value.close()
    assert not requests and not calls
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    submit.click()
    page.get_by_text('Доставка не подтверждена.', exact=False).wait_for()
    draft = page.locator('#vk-draft')
    assert draft.is_hidden()
    submit.click()
    page.get_by_text('Заявка успешно отправлена', exact=True).wait_for()
    assert submit.is_disabled() and draft.is_visible()
    assert calls == [dict(vehicle='Легковой',service='service-body',slot='В любое время')]*2
    text = draft.input_value()
    assert '123ABC4567' in text
    assert not page.is_visible('#vk-fields') and 'Тест' not in text
    assert not errors and requests == ['https://kscustomworks-stability.netlify.app/api/booking']*2, (errors, requests)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    browser.close()
    print(engine.name, width, 'manual' if deny else 'clipboard', 'OK', flush=True)


with sync_playwright() as pw:
    for browser_type in (pw.chromium, pw.webkit):
        check(browser_type, 1366, False)
        check(browser_type, 375, True)
