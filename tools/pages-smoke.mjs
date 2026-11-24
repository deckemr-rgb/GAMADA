import assert from 'node:assert/strict'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { chromium } from '@playwright/test'

const out = resolve(process.argv[2] ?? '.e2e/tahap16-pages')
const prefix = '/GAMADA/'
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.avif': 'image/avif', '.xml': 'application/xml' }

const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname
  if (!path.startsWith(prefix)) { res.writeHead(404).end(); return }
  let file = resolve(out, path.slice(prefix.length))
  if (file !== out && !file.startsWith(out + sep)) { res.writeHead(404).end(); return }
  if (existsSync(file) && statSync(file).isDirectory()) file = resolve(file, 'index.html')
  const missing = !existsSync(file)
  if (missing) file = resolve(out, '404.html')
  res.writeHead(missing ? 404 : 200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
let browser
try {
  const canonical = 'https://deckemr-rgb.github.io/GAMADA/'
  for (const path of ['ekosistem/', 'lab/', 'tur/', 'produk/radar-isu/']) {
    const response = await fetch(origin + prefix + path)
    assert.equal(response.status, 200)
    const html = await response.text()
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}${path}"`), path)
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}${path}"`), path)
  }
  const sitemap = await (await fetch(origin + prefix + 'sitemap.xml')).text()
  assert.ok(sitemap.includes(`<loc>${canonical}produk/radar-isu/</loc>`))
  const alias = await fetch(origin + prefix + 'demo?lang=en&eco=usaha-pintar')
  assert.equal(alias.status, 200)
  assert.ok((await alias.text()).includes(`<link rel="canonical" href="${canonical}lab/"`))
  const fallback = await fetch(origin + prefix + 'tur/6?region=diy')
  assert.equal(fallback.status, 404)
  assert.ok((await fallback.text()).includes('name="robots" content="noindex"'))

  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  await page.goto(origin + prefix + 'tur/6?region=diy')
  const heading = page.locator('#dk-tour-poster-h')
  await heading.waitFor()
  await page.waitForFunction(() => document.querySelector('#dk-tour-poster-h')?.textContent.includes('Waduk Sermo'))
  await page.goto(origin + prefix + 'demo?lang=en&eco=usaha-pintar')
  await page.waitForURL((url) => url.pathname === `${prefix}lab` && url.searchParams.get('lang') === 'en' && url.searchParams.get('eco') === 'usaha-pintar')
  await page.locator('.es-lab-card').first().waitFor()
  console.log('Pages /GAMADA/: metadata statis, sitemap, fallback tur DIY, dan alias demo lulus.')
} finally {
  await browser?.close()
  await new Promise((done) => server.close(done))
}
