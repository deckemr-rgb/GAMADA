/**
 * Tahap 10 · every redirect of docs/build/tahap10-plan.md (spec §5.2 "Redirect" + owner decisions 1 and 7).
 * Retired URLs are a silent history.replace (router.tsx `moved()`): the request's query is kept (params already in
 * the target win), the target's hash is applied, ?lang=en survives, Back skips the retired address, and no landing
 * page explains the old name (DOM crawl against the term list of tools/gate-t10.mjs).
 * This is the only test whose retired item paths (karya/<x>, tools/<x>, panel/<x>) are exempt from tools/gate-t10.mjs;
 * bare /karya and /proses also appear in tahap6/{links,site}.spec.ts, which the gate allows because they are not old names.
 */
import type { Page } from '@playwright/test'
import { test, expect, settle } from '../fixtures'
import { describeHits, oldNameHits } from './helpers'

interface Redirect {
  from: string
  path: string
  hash?: string
  q?: Record<string, string>
}

/** The plan's redirect table (+ the two kept from Tahap 6) and the legacy hash links of the old Karya menu. */
const REDIRECTS: Redirect[] = [
  { from: '/karya', path: '/ekosistem' },
  { from: '/karya#apk', path: '/ekosistem' },
  { from: '/karya/gymkuy', path: '/ekosistem' },
  { from: '/karya/apa-saja', path: '/ekosistem' },
  { from: '/karya/kasirku', path: '/produk/toko-autopilot', hash: 'kasir' },
  { from: '/karya/scrappulse', path: '/demo/radar-isu', q: { tab: 'analisis' } },
  { from: '/tools/scrappulse', path: '/demo/radar-isu', q: { tab: 'analisis' } },
  { from: '/proses', path: '/faq' },
  { from: '/panel/phonefarm', path: '/ekosistem' },
  { from: '/produk/inti', path: '/ekosistem/inti' },
  { from: '/tools', path: '/lab' },
]

/** Wait until the landing page has rendered the part a visitor came for. */
async function landed(page: Page, path: string, hash?: string): Promise<void> {
  await settle(page)
  if (path.startsWith('/produk/')) await page.locator('[data-copy="ready"]').waitFor({ state: 'attached', timeout: 15_000 })
  if (path === '/demo/radar-isu') await expect(page.locator('[data-testid="ri-deep-run"]')).toBeVisible({ timeout: 20_000 })
  else await expect(page.locator('main h1, [role="main"] h1').first()).toBeAttached({ timeout: 15_000 })
  if (hash) await expect(page.locator(`#${hash}`)).toBeAttached({ timeout: 15_000 })
}

const withQuery = (from: string, q: string) => {
  const [p, h] = from.split('#')
  return `${p}${p!.includes('?') ? '&' : '?'}${q}${h ? `#${h}` : ''}`
}

for (const r of REDIRECTS) {
  const to = `${r.path}${r.q ? `?${new URLSearchParams(r.q)}` : ''}${r.hash ? `#${r.hash}` : ''}`
  test(`${r.from} → ${to}: lands, no 404, no console errors, no old name explained`, async ({ page, errors }) => {
    await page.goto(withQuery(r.from, 'off=preloader'))
    await expect(page).toHaveURL(
      (u) =>
        u.pathname === r.path &&
        (!r.hash || u.hash === `#${r.hash}`) &&
        Object.entries(r.q ?? {}).every(([k, v]) => u.searchParams.get(k) === v) &&
        u.searchParams.get('off') === 'preloader',
    )
    await landed(page, r.path, r.hash)
    await expect(page).not.toHaveTitle(/^404/)
    const hits = await oldNameHits(page)
    expect(hits, describeHits(r.from, hits).join('\n')).toEqual([])
    expect(errors).toEqual([])
  })
}

test.describe('query, hash and language survive the redirect', () => {
  test('/karya?lang=en → /ekosistem?lang=en (English page, clean)', async ({ page, errors }) => {
    await page.goto('/karya?lang=en&off=preloader')
    await expect(page).toHaveURL((u) => u.pathname === '/ekosistem' && u.searchParams.get('lang') === 'en')
    await landed(page, '/ekosistem')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    const hits = await oldNameHits(page)
    expect(hits, describeHits('/karya?lang=en', hits).join('\n')).toEqual([])
    expect(errors).toEqual([])
  })

  test('/karya/kasirku?lang=en&utm_source=wa → /produk/toko-autopilot?lang=en&utm_source=wa#kasir', async ({ page, errors }) => {
    await page.goto('/karya/kasirku?lang=en&utm_source=wa&off=preloader')
    await expect(page).toHaveURL(
      (u) => u.pathname === '/produk/toko-autopilot' && u.hash === '#kasir' && u.searchParams.get('lang') === 'en' && u.searchParams.get('utm_source') === 'wa',
    )
    await landed(page, '/produk/toko-autopilot', 'kasir')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    const hits = await oldNameHits(page)
    expect(hits, describeHits('/karya/kasirku?lang=en', hits).join('\n')).toEqual([])
    expect(errors).toEqual([])
  })

  test('/karya/scrappulse?lang=en → /demo/radar-isu?tab=analisis&lang=en (Analisis tab selected)', async ({ page, errors }) => {
    await page.goto('/karya/scrappulse?lang=en&off=preloader')
    await expect(page).toHaveURL((u) => u.pathname === '/demo/radar-isu' && u.searchParams.get('tab') === 'analisis' && u.searchParams.get('lang') === 'en')
    await landed(page, '/demo/radar-isu')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.getByRole('tab', { name: 'Deep Analysis' })).toHaveAttribute('aria-selected', 'true')
    const hits = await oldNameHits(page)
    expect(hits, describeHits('/karya/scrappulse?lang=en', hits).join('\n')).toEqual([])
    expect(errors).toEqual([])
  })

  test('/tools/scrappulse?tab=laporan: the target tab wins (params already in the target are kept)', async ({ page, errors }) => {
    await page.goto('/tools/scrappulse?tab=laporan&off=preloader')
    await expect(page).toHaveURL((u) => u.pathname === '/demo/radar-isu' && u.searchParams.getAll('tab').join(',') === 'analisis')
    await landed(page, '/demo/radar-isu')
    await expect(page.getByRole('tab', { name: 'Analisis Mendalam' })).toHaveAttribute('aria-selected', 'true')
    expect(errors).toEqual([])
  })

  test('/proses?lang=en → /faq?lang=en', async ({ page, errors }) => {
    await page.goto('/proses?lang=en&off=preloader')
    await expect(page).toHaveURL((u) => u.pathname === '/faq' && u.searchParams.get('lang') === 'en')
    await landed(page, '/faq')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    expect(errors).toEqual([])
  })

  test('/panel/phonefarm?lang=en → /ekosistem?lang=en', async ({ page, errors }) => {
    await page.goto('/panel/phonefarm?lang=en&off=preloader')
    await expect(page).toHaveURL((u) => u.pathname === '/ekosistem' && u.searchParams.get('lang') === 'en')
    await landed(page, '/ekosistem')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    expect(errors).toEqual([])
  })
})

test.describe('the landing anchors carry today\'s names', () => {
  test('/karya/kasirku → #kasir is titled "Modul Kasir" and lands in the viewport below the navbar', async ({ page, errors }) => {
    await page.goto('/karya/kasirku?off=preloader')
    await landed(page, '/produk/toko-autopilot', 'kasir')
    const kasir = page.locator('#kasir')
    await expect(kasir.getByRole('heading').first()).toContainText('Modul Kasir')
    await expect(kasir).toBeInViewport({ timeout: 15_000 })
    await expect
      .poll(async () => {
        const top = (await kasir.boundingBox())?.y ?? -1
        const nav = await page.evaluate(() => document.querySelector('header')?.getBoundingClientRect().bottom ?? 0)
        return top >= nav - 2
      }, { timeout: 8_000 })
      .toBe(true)
    expect(errors).toEqual([])
  })

  test('/karya/scrappulse → the Analisis Mendalam tab is selected with its run button', async ({ page, errors }) => {
    await page.goto('/karya/scrappulse?off=preloader')
    await landed(page, '/demo/radar-isu')
    await expect(page.getByRole('tab', { name: 'Analisis Mendalam' })).toHaveAttribute('aria-selected', 'true')
    expect(errors).toEqual([])
  })
})

test('the redirect replaces history: Back returns to the page before the retired URL', async ({ page, errors }) => {
  await page.goto('/faq?off=preloader')
  await settle(page)
  await page.goto('/karya?off=preloader')
  await expect(page).toHaveURL((u) => u.pathname === '/ekosistem')
  await settle(page)
  await page.goBack()
  await expect(page).toHaveURL((u) => u.pathname === '/faq')
  expect(errors).toEqual([])
})

test('in-app navigation to a retired URL also redirects (client-side loader, no full reload)', async ({ page, errors }) => {
  await page.goto('/faq?off=preloader')
  await settle(page)
  const marker = await page.evaluate(() => ((window as unknown as { __t10?: number }).__t10 = Date.now()))
  // a client-side navigation through the data router, as a stale in-app link would do
  await page.evaluate(() => {
    history.pushState(null, '', `${location.pathname.replace(/faq\/?$/, '')}proses`)
    dispatchEvent(new PopStateEvent('popstate'))
  })
  await expect(page).toHaveURL((u) => u.pathname.endsWith('/faq'))
  expect(await page.evaluate(() => (window as unknown as { __t10?: number }).__t10)).toBe(marker)
  expect(errors).toEqual([])
})
