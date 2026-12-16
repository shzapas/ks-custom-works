"""Navigation smoke tests. All outbound booking requests are aborted."""
import os
from playwright.sync_api import sync_playwright, expect
url = os.getenv('SITE_URL','http://127.0.0.1:8769/')
with sync_playwright() as pw:
 for engine in (pw.chromium, pw.webkit):
  browser=engine.launch()
  for width in (390,1440):
   page=browser.new_page(viewport=dict(width=width,height=850),has_touch=width<600,
                         ignore_https_errors=os.getenv('TEST_PROXY')=='1')
   page.set_default_timeout(12000)
   errors=[]
   page.on('pageerror',lambda e: errors.append(str(e)))
   page.route('**/api/booking',lambda r:r.abort())
   page.goto(url)
   assert page.locator('video,#cinema-toggle').count()==0
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
   for shot in page.locator('.shot-button[data-shot]').all():
    shot.click()
    expect(shot).to_have_attribute('aria-pressed','true',timeout=16000)
    for state in ('after','before'):
     btn=page.locator('[data-condition='+state+']')
     btn.click()
     expect(btn).to_have_attribute('aria-pressed','true',timeout=12000)
    page.click('[data-inquiry]')
    assert 'Фото' in page.input_value('#inquiry-draft')
    page.wait_for_function('document.activeElement.id === "photo-inquiry"')
    page.wait_for_timeout(900)
    page.click('#photo-reset')
    expect(shot).to_have_attribute('aria-pressed','false',timeout=15000)
   for name in ['body','paint','noise','finish','all']:
    page.click('[data-price-filter='+name+']')
    assert page.locator('.service:visible').count()==page.locator('.service'+('' if name=='all' else '[data-price-category='+name+']')).count()
   for case in ('front','toyota'):
    page.click('[data-case='+case+']')
    expect(page.locator('#case-'+case)).to_be_visible()
   page.select_option('select[name=vehicle]','Легковой')
   page.select_option('select[name=service]','paint')
   page.click('#booking-form [type=submit]')
   expect(page.locator('#booking-status')).to_contain_text('не подтверждена')
   page.click('#choose-vk')
   assert 'Покраска' in page.input_value('#vk-draft')
   assert not errors,errors
   print(engine.name,width,'OK',flush=True)
   page.close()
  browser.close()
