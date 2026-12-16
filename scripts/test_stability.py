"""Browser fault injection. No requests to the real booking service."""
import asyncio
import os
from playwright.async_api import async_playwright

URL = os.environ.get('SITE_URL', 'http://127.0.0.1:8765/')


async def check(browser, mode):
    mobile = mode != 'wide'
    context = await browser.new_context(
        viewport=dict(width=390 if mobile else 1366, height=844),
        is_mobile=mobile, has_touch=mobile, java_script_enabled=mode not in ('noscript','wide'),
        ignore_https_errors=os.environ.get('TEST_PROXY') == '1')
    page = await context.new_page()
    page.set_default_timeout(12000)
    errors, frames, posts = [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))

    async def route_request(route):
        req = route.request
        if req.method != 'GET':
            posts.append(req.url)
            return await route.fulfill(json={'delivered':True,'id':'0123456789'})
        if '/assets/frame-2.webp' in req.url or '/assets/frame-3.webp' in req.url:
            frames.append(req.url)
            if mode == 'stall':
                await asyncio.sleep(30)
            if mode == 'corrupt' or (mode == 'recover' and len(frames) == 1):
                return await route.fulfill(content_type='image/webp', body='broken')
            if mode in ('fail','stall'):
                return await route.abort()
        if mode in ('noscript','wide') and '/assets/' in req.url:
            return await route.abort()
        await route.continue_()

    await context.route('**/*', route_request)
    try:
        await page.goto(URL, wait_until='domcontentloaded',timeout=30000)
        fallback = page.locator('#garage-photo')
        original = page.locator('#garage-original')
        await fallback.evaluate('img=>img.decode()')
        assert await fallback.evaluate("img=>img.currentSrc.startsWith('data:image/webp') && img.naturalWidth>0")
        if mode in ('normal','recover'):
            await original.wait_for()
            assert await original.evaluate('img=>img.complete && img.naturalWidth===1024')
            assert await fallback.is_hidden()
        else:
            assert await fallback.is_visible()
        if mode in ('stall','fail'):
            await page.select_option('[name=vehicle]', 'Легковой')
            await page.select_option('[name=service]', 'paint')
            await page.click('#choose-vk')
            assert 'Покраска' in await page.input_value('#vk-draft') and not posts
            await page.click('#booking-form [type=submit]')
            await page.get_by_text('Заявка успешно отправлена',exact=True).wait_for()
            assert posts == [URL+'api/booking']
        if mode in ('stall','fail','corrupt'):
            await page.wait_for_timeout(31000 if mode == 'stall' else 3500)
            assert await fallback.is_visible() and not await original.count()
        expected = 0 if mode in ('noscript','wide') else 1 if mode == 'normal' else 2
        assert len(frames)==expected, (mode,len(frames))
        assert not errors, errors
        print(browser.browser_type.name, mode, 'OK', len(frames), flush=True)
    finally:
        await context.close()


async def run():
    async with async_playwright() as pw:
        for engine in [pw.chromium,pw.webkit]:
            browser = await engine.launch()
            # WebKit throttles animation frames on background pages.
            for mode in ('stall','fail','corrupt','recover','normal','noscript','wide'):
                await check(browser, mode)
            await browser.close()


asyncio.run(run())
