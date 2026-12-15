from playwright.sync_api import sync_playwright, expect
with sync_playwright() as p:
    for engine in (p.chromium,p.webkit):
        browser=engine.launch()
        page=browser.new_page(viewport={'width':390,'height':844})
        secret='synthetic-test-token-not-a-real-secret-123'
        def api(route):
            if route.request.headers.get('authorization')!='Bearer '+secret:
                route.fulfill(status=401,json={'error':'unauthorized'})
            else:
                route.fulfill(status=200,json={'appointments':[{'id':'synthetic','status':'pending','details':{'name':'<img src=x onerror=alert(1)>','phone':'000'}}]})
        page.route('**/api/admin/appointments',api)
        page.goto('http://127.0.0.1:8765/admin/')
        page.locator('#token').fill('x'*32)
        page.get_by_role('button',name='Загрузить заявки').click()
        expect(page.locator('#status')).to_have_text('Доступ запрещён')
        expect(page.locator('#records article')).to_have_count(0)
        page.locator('#token').fill(secret)
        page.get_by_role('button',name='Загрузить заявки').click()
        expect(page.locator('#records article')).to_have_count(1)
        expect(page.locator('#records')).to_contain_text('<img src=x onerror=alert(1)>')
        expect(page.locator('#records img')).to_have_count(0)
        expect(page.locator('#token')).to_have_value('')
        page.locator('#logout').click()
        expect(page.locator('#records article')).to_have_count(0)
        print(engine.name,'admin access and logout PASS',flush=True)
        browser.close()
