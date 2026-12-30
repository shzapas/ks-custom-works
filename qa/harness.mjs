import { dirname } from 'node:path'
import { mkdirSync } from 'node:fs'
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'

export const url = 'http://127.0.0.1:3808/'
mkdirSync('artifacts', { recursive: true })

export function launch(engine) {
  if (engine === 'chromium') return chromium.launch()
  if (!process.env.WEBKIT_LIBS) return webkit.launch()
  // Playwright's Linux launcher resets LD_LIBRARY_PATH. Preserve private Debian libs.
  const w = dirname(webkit.executablePath()) + '/minibrowser-wpe'
  return webkit.launch({
    executablePath: w + '/bin/MiniBrowser',
    env: { ...process.env, WEBKIT_EXEC_PATH: w + '/bin', WEBKIT_INJECTED_BUNDLE_PATH: w + '/lib',
      WEBKIT_INSPECTOR_RESOURCES_PATH: w + '/share',
      LD_LIBRARY_PATH: [w + '/lib', w + '/sys/lib', process.env.WEBKIT_LIBS].join(':') }
  })
}

export async function visit(browser, [width, height, dpr], extra = {}) {
  const page = await browser.newPage({
    viewport: { width, height }, deviceScaleFactor: dpr, isMobile: dpr > 1,
    hasTouch: dpr > 1, serviceWorkers: 'block', ...extra
  })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) })
  await page.context().route('**/*', route => {
    const req = route.request()
    if (req.method() === 'GET' && req.url().startsWith(url) && !req.url().includes('?')) return route.continue()
    errors.push('Forbidden request ' + req.method() + ' ' + new URL(req.url()).origin)
    return route.abort()
  })
  await page.addInitScript(() => {
    // Don't write to the real clipboard even when the browser grants permission.
    Object.defineProperty(navigator, 'clipboard', {value: {writeText: async v => {window.copied = v}}})
  })
  return { page, errors }
}

export async function navigate(page) {
  const res = await page.goto(url, {timeout: 30000})
  assert.equal(res.status(), 200)
  await page.waitForSelector('#film')
  await page.evaluate(() => document.fonts.ready.then(() => true))
}

export async function seek(page, p) {
  await page.evaluate(progress => {
    const length = document.querySelector('#film').offsetHeight - innerHeight
    scrollTo({top: length * progress, behavior: 'instant'})
  }, p)
  await page.waitForFunction(t => Math.abs(Number(document.querySelector('#film').dataset.progress) - t) < .003, p)
}
