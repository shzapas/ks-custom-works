from playwright.sync_api import sync_playwright, expect
import json
with sync_playwright() as p:
    for engine in (p.chromium,p.webkit):
        browser=engine.launch()
        page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/api/appointments',lambda route: route.fulfill(status=202,json={'accepted':True,'id':route.request.post_data_json['id']}))
        page.goto('http://127.0.0.1:8765/')
        form=page.locator('#booking-form')
        for name,value in [('name','Synthetic'),('phone','+70000000000'),('vehicle','Test car'),('notes','Synthetic only')]:
            form.locator('[name='+name+']').fill(value)
        form.locator('[name=service]').select_option('body')
        form.locator('[name=consent]').check()
        form.locator('[type=submit]').click()
        draft=page.get_by_role('textbox',name='Текст заявки для ВК')
        expect(draft).to_have_value(__import__('re').compile('Synthetic'), timeout=10000)
        expect(draft).to_be_visible()
        link=page.get_by_role('link',name='Скопировать заявку и открыть ВК')
        assert link.get_attribute('href')=='https://vk.me/ks_custom_works'
        assert form.locator('.form-pair').first.evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length")==1
        assert not errors,errors
        print(engine.name,'mobile booking and VK draft PASS',flush=True)
        browser.close()
