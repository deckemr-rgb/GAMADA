/**
 * Tahap 10 · /faq is no longer a stub (spec §5.2 "Stub", plan decision 1): it lists every entry of src/content/faq.ts
 * in ID and EN, deep links (/faq#<id>) open that answer, the ask-us card opens a prefilled WhatsApp chat, and /proses
 * (redirected here) is not offered anywhere in the navigation, the footer or the sitemap.
 */
import { readFileSync } from 'node:fs'
import { test, expect, settle } from '../fixtures'
import { faqFor } from '../../../src/content/faq'

for (const lang of ['id', 'en'] as const) {
  test(`/faq (${lang}): one h1, every faq.ts entry as a closed accordion item, no console errors`, async ({ page, errors }) => {
    await page.goto(`/faq?off=preloader${lang === 'en' ? '&lang=en' : ''}`)
    await settle(page)
    await expect(page.locator('main h1')).toHaveCount(1)
    const entries = faqFor(lang)
    expect(entries.length).toBeGreaterThanOrEqual(5)
    const items = page.locator('main .acc-item')
    await expect(items).toHaveCount(entries.length)
    for (const [i, e] of entries.entries()) {
      const item = items.nth(i)
      await expect(item).toHaveAttribute('id', e.id)
      await expect(item.locator('.acc-btn')).toContainText(e.q)
      await expect(item.locator('.acc-btn')).toHaveAttribute('aria-expanded', 'false')
    }
    // opening one shows its first paragraph
    await items.first().locator('.acc-btn').click()
    await expect(items.first().locator('.acc-btn')).toHaveAttribute('aria-expanded', 'true')
    await expect(items.first().locator('.acc-panel')).toContainText(entries[0]!.a[0]!)
    // ask card: WhatsApp with a prefilled text
    const wa = page.locator('main a[href^="https://wa.me/"]')
    await expect(wa.first()).toBeVisible()
    expect(new URL((await wa.first().getAttribute('href'))!).searchParams.get('text')).toBeTruthy()
    expect(errors).toEqual([])
  })
}

test('/faq#biaya deep link opens that answer', async ({ page, errors }) => {
  const e = faqFor('id').find((x) => x.id === 'biaya')!
  await page.goto('/faq?off=preloader#biaya')
  await settle(page)
  const item = page.locator('#biaya')
  await expect(item.locator('.acc-btn')).toHaveAttribute('aria-expanded', 'true', { timeout: 15_000 })
  await expect(item.locator('.acc-panel')).toContainText(e.a[0]!)
  expect(errors).toEqual([])
})

test('/proses is offered nowhere: navbar, mobile menu and footer link /faq instead; sitemap lists /faq only', async ({ page, errors }) => {
  await page.goto('/ekosistem?off=preloader')
  await settle(page)
  await expect(page.locator('a[href="/proses"], a[href^="/proses?"], a[href^="/proses#"]')).toHaveCount(0)
  await expect(page.locator('.gnav-nav a[href="/faq"]')).toHaveCount(1)
  await expect(page.locator('.gnav-menu a[href="/faq"]')).toHaveCount(1)
  const sitemap = readFileSync('public/sitemap.xml', 'utf8')
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname)
  expect(locs).toContain('/faq')
  expect(locs.filter((p) => /^\/(?:karya|proses|panel|tools)(?:\/|$)/.test(p))).toEqual([])
  expect(errors).toEqual([])
})
