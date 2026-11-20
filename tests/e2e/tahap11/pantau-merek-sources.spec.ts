/**
 * Tahap 11 · Pantau Merek uses the shared source UI (demo-kit/sources) of Radar Isu: Instagram, X and TikTok are named
 * as channel types (never "Medsos foto" / "Medsos singkat" / "Video pendek"); "Lihat sumber media sosial" opens the
 * shop's social mentions with the platform breakdown, the "Siapa yang memberitakan" table (masked customer handles,
 * one first post, filter) and "Buka sumber" → the SIMULASI preview on a fictional `.example` address. ID + EN, 375 px,
 * no console errors.
 */
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { allRows, guardSim, platformsOf } from './helpers'

test.describe.configure({ timeout: 120_000 })

const OLD = /Medsos foto|Medsos singkat|Video pendek|Photo social|Short-post social|Short video/

async function jump(page: import('@playwright/test').Page) {
  if (await page.locator('[data-pm="alert"]').isVisible()) return
  await page.locator('[data-pm="jump-spike"]').click()
  await expect(page.locator('[data-pm="alert"]')).toBeVisible({ timeout: 10_000 })
}

test('channel types instead of generic labels; social sources with the shared table and the SIMULASI preview (ID)', async ({ page, errors }) => {
  const guard = guardSim(page)
  await openDemo(page, 'pantau-merek')
  await closeGuide(page)
  await jump(page)
  const root = page.locator('.dk-pm')
  await expect(root).not.toContainText(OLD)
  // the channel card names the platforms
  for (const [ch, name] of [['instagram', 'Instagram'], ['x', 'X'], ['tiktok', 'TikTok']] as const) {
    const row = page.locator(`.dk-pm-chan li[data-channel="${ch}"] .dk-pm-stack-l`)
    if (await row.count()) await expect(row).toHaveText(name)
  }
  await expect(page.locator('.dk-pm-chan li[data-channel="marketplace"] .dk-pm-stack-l')).toHaveText('Marketplace')
  // the stream's channel tags use the same names
  const tags = await page.locator('.dk-pm-mlist .dk-pm-m-ch').allTextContents()
  expect(tags.length).toBeGreaterThan(0)
  for (const tg of tags) expect(['Marketplace', 'Instagram', 'X', 'TikTok', 'Ulasan peta']).toContain(tg.trim())

  // the sources sheet (lazy)
  await page.locator('[data-pm="sources-open"]').click()
  const sheet = page.locator('[data-pm="sources"]')
  await expect(sheet).toBeVisible({ timeout: 10_000 })
  await expect(sheet.locator('[data-testid="src-breakdown"]')).toBeVisible()
  const table = sheet.locator('[data-testid="pm-src-table"]')
  await expect(table.getByRole('heading', { name: 'Siapa yang memberitakan' })).toBeVisible()
  await expect(table).toContainText('Data simulasi')
  const rows = await allRows(table, 'pm-src')
  const n = await rows.count()
  expect(n).toBeGreaterThanOrEqual(3)
  const pfs = await platformsOf(rows)
  expect(pfs.length).toBeGreaterThanOrEqual(2)
  for (const p of pfs) expect(['instagram', 'x', 'tiktok']).toContain(p)
  await expect(table.locator('[data-first="true"]')).toHaveCount(1)
  // customer handles are masked (fictional accounts, ordinary customers)
  for (const pub of await table.locator('.dk-src-pub').allTextContents()) expect(pub).toContain('***')
  // filter on one platform
  const p0 = pfs[0]!
  await table.locator(`.dk-src-chip[data-filter="${p0}"]`).click()
  expect(await platformsOf(await allRows(table, 'pm-src'))).toEqual([p0])
  await table.locator('.dk-src-chip[data-filter="all"]').click()

  // "Buka sumber" → the in-demo preview, a fictional address, never a real site
  await table.locator('[data-testid="pm-src-open"]').first().click()
  const pv = page.locator('[data-testid="src-preview"]')
  await expect(pv).toBeVisible({ timeout: 10_000 })
  expect(await pv.getAttribute('data-url')).toMatch(/^https:\/\/(instagram|x|tiktok)\.sim\.example\//)
  await expect(page.locator('[data-testid="src-preview-watermark"]')).toContainText('SIMULASI')
  await page.keyboard.press('Escape')
  await expect(pv).toBeHidden()
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await guard.check()
  expect(errors.filter(notNoise)).toEqual([])
})

test('EN: platform names and the sources sheet in English', async ({ page, errors }) => {
  await openDemo(page, 'pantau-merek', { lang: 'en' })
  await closeGuide(page)
  await jump(page)
  await expect(page.locator('.dk-pm')).not.toContainText(OLD)
  await expect(page.locator('.dk-pm-chan li[data-channel="ulasan-peta"] .dk-pm-stack-l')).toHaveText('Map reviews')
  await page.locator('[data-pm="sources-open"]').click()
  const sheet = page.locator('[data-pm="sources"]')
  await expect(sheet).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('dialog').getByText('Social media sources')).toBeVisible()
  await expect(sheet.locator('[data-testid="pm-src-table"]').getByRole('heading', { name: 'Who is reporting it' })).toBeVisible()
  await sheet.locator('[data-testid="pm-src-open"]').first().click()
  await expect(page.locator('[data-testid="src-preview-watermark"]')).toContainText('SIMULATION')
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test('the sources sheet fits 375 px; the opener is a 44 px target', async ({ page, errors }) => {
    await openDemo(page, 'pantau-merek')
    await closeGuide(page)
    await jump(page)
    const btn = page.locator('[data-pm="sources-open"]')
    await btn.scrollIntoViewIfNeeded()
    expect((await btn.boundingBox())!.height).toBeGreaterThanOrEqual(43.5)
    await btn.click()
    const sheet = page.locator('[data-pm="sources"]')
    await expect(sheet).toBeVisible({ timeout: 10_000 })
    const b = await sheet.boundingBox()
    expect(b!.x + b!.width).toBeLessThanOrEqual(376)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(errors.filter(notNoise)).toEqual([])
  })
})
