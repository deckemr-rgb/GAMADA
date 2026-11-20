/**
 * Tahap 10 · DOM crawl for retired names (spec §5.2, rencana §H: grep cannot see strings assembled at runtime).
 * In ID and EN: home (lazy sections mounted), /ekosistem + the 4 eco pages, the 17 /produk/:slug pages, /lab, /faq,
 * all 18 demos (3 shards per language) and the /tur opener. On every page the rendered text, document.title, meta / Open Graph and the
 * accessible names (aria-label, title, alt, placeholder) contain none of the retired names or "explaining" phrases of
 * tools/gate-t10.mjs (case-insensitive), and no link points at a retired URL. Navbar has no Karya / Proses entry,
 * the footer has 4 columns. Today's names are in place: "Modul Kasir" (#kasir) and "Analisis Mendalam" (#analisis).
 */
import type { Page } from '@playwright/test'
import { test, expect, settle } from '../fixtures'
import { PRODUCT_SLUGS } from '../../../src/content/products'
import { SLUGS, notNoise, openDemo } from '../tahap2/helpers'
import { describeHits, oldNameHits } from './helpers'

test.describe.configure({ timeout: 300_000 })

type Lang = 'id' | 'en'
const ECOS = ['satu-daerah', 'usaha-pintar', 'pasar-daerah', 'inti'] as const
const PRODUCTS = PRODUCT_SLUGS.filter((s) => s !== 'inti')
/** Every demo (critic C7: stage / old-name wording was edited in many of them), in 3 shards per language. */
const DEMO_SHARDS = [0, 1, 2].map((i) => SLUGS.filter((_, j) => j % 3 === i))
/** A same-origin path that only exists as a redirect now (no page may link to it). */
const RETIRED_HREF = /^\/(?:karya|proses|panel|tools)(?:[/?#]|$)/

function url(path: string, lang: Lang): string {
  const u = new URL(path, 'http://x')
  u.searchParams.set('off', 'preloader')
  if (lang === 'en') u.searchParams.set('lang', 'en')
  return u.pathname + u.search + u.hash
}

async function openSite(page: Page, path: string, lang: Lang): Promise<void> {
  await page.goto(url(path, lang))
  await settle(page)
  if (path.startsWith('/produk/')) await page.locator('[data-copy="ready"]').waitFor({ state: 'attached', timeout: 15_000 })
  if (path === '/') {
    // the content sections are a lazy chunk below the pinned scenes; the footer closes the page
    for (const id of ['layanan', 'testimoni']) await expect(page.locator(`#${id}`)).toBeAttached({ timeout: 15_000 })
  }
  if (lang === 'en') await expect(page.locator('html')).toHaveAttribute('lang', 'en')
}

/** Old names on the page + links to retired URLs, as "page: problem" lines. */
async function problems(page: Page, label: string): Promise<string[]> {
  const out = describeHits(label, await oldNameHits(page))
  const hrefs = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLAnchorElement>('a[href]')]
      .map((a) => new URL(a.href, location.href))
      .filter((u) => u.origin === location.origin)
      .map((u) => u.pathname + u.search + u.hash),
  )
  for (const h of new Set(hrefs)) if (RETIRED_HREF.test(h)) out.push(`${label}: link to the retired URL ${h}`)
  return out
}

for (const lang of ['id', 'en'] as const) {
  test(`site pages (${lang}): home, /ekosistem, eco pages, /lab, /faq carry no retired name`, async ({ page, errors }) => {
    const found: string[] = []
    for (const p of ['/', '/ekosistem', ...ECOS.map((e) => `/ekosistem/${e}`), '/lab', '/faq']) {
      await openSite(page, p, lang)
      found.push(...(await problems(page, `${p} (${lang})`)))
    }
    expect(found, found.join('\n')).toEqual([])
    expect(errors).toEqual([])
  })

  const half = Math.ceil(PRODUCTS.length / 2)
  for (const [i, group] of [PRODUCTS.slice(0, half), PRODUCTS.slice(half)].entries()) {
    test(`product pages ${i + 1}/2 (${lang}): no retired name`, async ({ page, errors }) => {
      const found: string[] = []
      for (const slug of group) {
        await openSite(page, `/produk/${slug}`, lang)
        found.push(...(await problems(page, `/produk/${slug} (${lang})`)))
      }
      expect(found, found.join('\n')).toEqual([])
      expect(errors).toEqual([])
    })
  }

  for (const [i, shard] of DEMO_SHARDS.entries()) {
    test(`demos ${i + 1}/3 (${lang}): no retired name`, async ({ page, errors }) => {
      const found: string[] = []
      for (const slug of shard) {
        await openDemo(page, slug, { lang })
        await page.waitForLoadState('networkidle')
        found.push(...(await problems(page, `/demo/${slug} (${lang})`)))
      }
      expect(found, found.join('\n')).toEqual([])
      expect(errors.filter(notNoise)).toEqual([])
    })
  }

  test(`radar-isu Analisis tab + tour opener (${lang}): no retired name`, async ({ page, errors }) => {
    const found: string[] = []
    // the radar-isu Analisis tab and the toko-autopilot Kasir tab (where the retired names used to live)
    await openDemo(page, 'radar-isu', { lang, extra: 'tab=analisis' })
    await expect(page.locator('[data-testid="ri-deep-run"]')).toBeVisible({ timeout: 20_000 })
    found.push(...(await problems(page, `/demo/radar-isu?tab=analisis (${lang})`)))
    await page.goto(`/tur?e2e=1${lang === 'en' ? '&lang=en' : ''}`)
    await expect(page.locator('h1')).toContainText(lang === 'en' ? 'A Day in' : 'Satu Hari di', { timeout: 20_000 })
    found.push(...(await problems(page, `/tur (${lang})`)))
    expect(found, found.join('\n')).toEqual([])
    expect(errors.filter(notNoise)).toEqual([])
  })
}

test.describe('navigation and footer', () => {
  for (const [lang, labels, cols] of [
    ['id', ['Layanan & Produk', 'Ekosistem', 'FAQ'], ['Layanan', 'Ekosistem', 'Kontak']],
    ['en', ['Services & Products', 'Ecosystem', 'FAQ'], ['Services', 'Ecosystem', 'Contact']],
  ] as const) {
    test(`navbar has no Karya / Proses entry, footer has 4 columns (${lang})`, async ({ page, errors }) => {
      await openSite(page, '/ekosistem', lang)
      const nav = page.locator('.gnav-nav')
      const got = await nav.locator('.gnav-links > li').evaluateAll((lis) => lis.map((li) => (li.firstElementChild?.textContent ?? '').trim()))
      expect(got).toEqual([...labels])
      await expect(nav.locator('[data-drop="work"]')).toHaveCount(0)
      // the footer: brand + Layanan + Ekosistem + Kontak (the Portofolio column is gone)
      await expect(page.locator('.sfoot-grid > *')).toHaveCount(4)
      expect(await page.locator('.sfoot-col h2').allTextContents()).toEqual([...cols])
      expect(errors).toEqual([])
    })
  }

  test.describe('mobile menu (390 px)', () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
    for (const lang of ['id', 'en'] as const) {
      test(`the open mobile menu lists Layanan, Ekosistem (+ 4 ecos + tour), FAQ and nothing retired (${lang})`, async ({ page, errors }) => {
        await openSite(page, '/faq', lang)
        await page.locator('.gnav-toggle').click()
        const menu = page.locator('.gnav-menu')
        await expect(menu).toHaveAttribute('data-open', 'true')
        const top = await menu.locator('.gnav-menu-link').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
        expect(top).toEqual(['/#layanan', '/ekosistem', '/faq'])
        expect(await problems(page, `/faq mobile menu (${lang})`)).toEqual([])
        expect(errors).toEqual([])
      })
    }
  })
})

test.describe('home speaks of the ecosystem, not the retired studio products', () => {
  for (const [lang, badge, figure] of [
    ['id', 'Ekosistem produk AI', ['Toko Autopilot', 'Siaga Wilayah', 'Sapa Warga']],
    ['en', 'AI product ecosystem', ['Toko Autopilot', 'Siaga Wilayah', 'Sapa Warga']],
  ] as const) {
    test(`hero badge + About illustration name the ecosystem products (${lang})`, async ({ page, errors }) => {
      await openSite(page, '/', lang)
      await expect(page.locator('body')).toContainText(badge)
      // the About figure (#tentang) shows three ecosystem mocks: no device-farm grid, no automation queue
      const fig = page.locator('#tentang .ab-stage')
      const label = (await fig.getAttribute('aria-label')) ?? ''
      for (const name of figure) expect(label).toContain(name)
      await expect(fig.locator('.ab-win')).toHaveCount(3)
      await expect(fig.locator('.ab-win--region .mk-tile')).toHaveCount(20)
      await expect(fig.locator('.ab-win--tickets .mk-job')).toHaveCount(4)
      await expect(fig.locator('.mk-slot, .ab-win--farm, .ab-win--queue')).toHaveCount(0)
      expect(errors).toEqual([])
    })
  }
})

test.describe("today's names on the product anchors", () => {
  test('/produk/toko-autopilot#kasir is "Modul Kasir"; /produk/radar-isu#analisis is "Analisis Mendalam"', async ({ page, errors }) => {
    await openSite(page, '/produk/toko-autopilot#kasir', 'id')
    await expect(page.locator('#kasir').getByRole('heading').first()).toContainText('Modul Kasir', { timeout: 15_000 })
    await openSite(page, '/produk/radar-isu#analisis', 'id')
    await expect(page.locator('#analisis').getByRole('heading').first()).toContainText('Analisis Mendalam', { timeout: 15_000 })
    expect(errors).toEqual([])
  })
})
