/**
 * P4 Radar Isu (spec §11): every GuidePanel mission by script, plus the "Cek lulus" checks:
 * the hoax raises ONE toast to Meja Pimpinan · the clarification moves the sentiment line · XLSX + JSON downloads
 * with valid content. `?tab=analisis` (the target of the legacy Analisis redirects, tahap10/redirects.spec.ts) opens
 * Analisis Mendalam. Tahap 11: the exports carry every source with its fictional `.example` address (detail suites in
 * tests/e2e/tahap11/), and the Live tab shows the source line instead of a made-up "dipindai N unggahan" figure.
 */
import { readFileSync } from 'node:fs'
import { test, expect } from '../fixtures'
import { PHONE, W, closeGuide, expectGuideComplete, missionsDone, notNoise, openDemo } from './helpers'

test.describe.configure({ timeout: 150_000 })

test('Radar Isu · all 4 missions + hoax toast + sentiment recovery + valid exports (1440, ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  // Tahap 11: source health replaces the made-up scan counter
  await expect(page.locator('.dk-ri')).not.toContainText(/dipindai|scanned/i)
  await expect(page.locator('[data-testid="ri-sources"]')).toBeVisible()

  // 1 · the biggest topic cluster
  await page.locator('.dk-ri-topicrow button').first().click()
  await expect(page.locator('.dk-drawer')).toBeVisible()
  await expect.poll(() => missionsDone(page, 'radar-isu')).toContain('topik')
  await page.keyboard.press('Escape')

  // 2 · trigger the dam hoax: ONE hoax.detected → ONE toast to Meja Pimpinan
  await page.locator('.dk-ri-hoax-cta').click()
  await expect(page.locator('.dk-ri-hoax.is-active')).toBeVisible({ timeout: 15_000 })
  expect(await W<number>(page, 's.hoaxAlerts.ids.length')).toBe(1)
  await expect(page.locator('.dk-toast').filter({ hasText: 'Meja Pimpinan' })).toHaveCount(1)

  // clarification → publish → recovery mentions; "see 30 minutes ahead" moves the clock so the line recovers now
  await page.locator('.dk-ri-hoax-act .dk-btn--primary').click()
  const publish = page.locator('[data-testid="ri-publish"]')
  await expect(publish).toBeEnabled({ timeout: 20_000 })
  await publish.click()
  await expect(page.locator('.dk-ri-hoax.is-done')).toBeVisible()
  await expect.poll(() => missionsDone(page, 'radar-isu')).toContain('hoaks')
  const kpi0 = await page.locator('.dk-kpi.is-hero .dk-kpi-val').innerText()
  await page.locator('.dk-ri-hoax.is-done .dk-ri-hoax-act .dk-btn').first().click()
  await expect.poll(() => page.locator('.dk-kpi.is-hero .dk-kpi-val').innerText(), { timeout: 10_000 }).not.toBe(kpi0)

  // 3 · Analisis Mendalam (2 preset keywords) + exports (XLSX zip with a workbook, JSON with the mentions)
  await page.getByRole('tab', { name: 'Analisis Mendalam' }).click()
  await page.locator('[data-testid="ri-deep-run"]').click()
  await expect(page.locator('.dk-ri-deep-res')).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => missionsDone(page, 'radar-isu')).toContain('analisis')
  const [xl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-testid="ri-xlsx"]').click()])
  const xbuf = readFileSync((await xl.path())!)
  expect(xl.suggestedFilename()).toMatch(/\.xlsx$/)
  expect(xbuf.subarray(0, 2).toString('latin1')).toBe('PK')
  expect(xbuf.toString('latin1')).toContain('xl/workbook.xml')
  // Tahap 11: the workbook lists the sources with their (fictional) addresses
  expect(xbuf.toString('utf8')).toContain('name="Sumber"')
  expect(xbuf.toString('utf8')).toMatch(/https:\/\/[a-z0-9.-]+\.example\//)
  const [js] = await Promise.all([page.waitForEvent('download'), page.locator('[data-testid="ri-json"]').click()])
  const json = JSON.parse(readFileSync((await js.path())!, 'utf8')) as {
    mentions: { url: string | null }[]
    hoaxes: { sources: { url: string }[] }[]
    stories: { sources: { url: string }[] }[]
  }
  expect(json.mentions.length).toBeGreaterThan(0)
  expect(json.hoaxes.length).toBe(1)
  // Tahap 11: every mention, hoax source and story source carries its .example URL
  const sim = /^https:\/\/[a-z0-9.-]+\.example\//
  expect(json.mentions.every((m) => !!m.url && sim.test(m.url))).toBe(true)
  expect(json.hoaxes[0]!.sources.length).toBeGreaterThanOrEqual(1)
  expect(json.hoaxes[0]!.sources.every((r) => sim.test(r.url))).toBe(true)
  expect(json.stories.length).toBeGreaterThan(0)
  expect(json.stories.every((st) => st.sources.length > 0 && st.sources.every((r) => sim.test(r.url)))).toBe(true)
  await expect.poll(() => missionsDone(page, 'radar-isu')).toContain('ekspor')

  // 4 · Laporan (paper) + its JSON
  await page.getByRole('tab', { name: 'Laporan' }).click()
  await expect(page.locator('.dk-ri-paper')).toBeVisible({ timeout: 15_000 })
  await expectGuideComplete(page, 4)
  expect(errors.filter(notNoise)).toEqual([])
})

test('Radar Isu · ?tab=analisis opens Analisis Mendalam (target of the legacy Analisis redirects)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu', { extra: 'tab=analisis' })
  await expect(page.getByRole('tab', { name: 'Analisis Mendalam' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('[data-testid="ri-deep-run"]')).toBeVisible()
  expect(errors.filter(notNoise)).toEqual([])
})

test('Radar Isu · the counter-evidence link lands on the dam gauge in Siaga Wilayah (?focus=<gaugeId>)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  await page.locator('.dk-ri-hoax-cta').click()
  await expect(page.locator('.dk-ri-hoax.is-active')).toBeVisible({ timeout: 15_000 })
  const gaugeId = await W<string>(page, 's.meta.facts.hoax.gaugeId')
  const nav = page.waitForURL(new RegExp(`/demo/siaga-wilayah\\?.*focus=${gaugeId}`), { timeout: 15_000 })
  await page.locator('.dk-ri-evid-link').click()
  await nav
  await expect(page).toHaveURL(/\/demo\/siaga-wilayah/)
  await expect(page.getByText('Radar Isu memakai data ini', { exact: false })).toBeVisible({ timeout: 20_000 })
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 390', () => {
  test.use(PHONE)
  test('Radar Isu · stream first, the hoax card works on a phone (EN)', async ({ page, errors }) => {
    await openDemo(page, 'radar-isu', { lang: 'en' })
    await closeGuide(page)
    await page.locator('.dk-ri-hoax-cta').click()
    await expect(page.locator('.dk-ri-hoax.is-active')).toBeVisible({ timeout: 15_000 })
    await expect(page.locator('.dk-toast').filter({ hasText: 'Meja Pimpinan' })).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(errors.filter(notNoise)).toEqual([])
  })

  test('Radar Isu · mission 2 by touch: a tap on the biggest bubble opens its cluster', async ({ page, errors }) => {
    await openDemo(page, 'radar-isu')
    await closeGuide(page)
    const svg = page.locator('.dk-ri-bubbles svg').first()
    await svg.scrollIntoViewIfNeeded()
    // the biggest bubble's centre (no hover before the tap: a finger sends no pointermove)
    const c = await page.evaluate(() => {
      let best: { w: number; x: number; y: number } | null = null
      for (const g of document.querySelectorAll('.dk-ri-bubbles svg .dk-viz-bubble')) {
        const r = g.getBoundingClientRect()
        if (!best || r.width > best.w) best = { w: r.width, x: r.x + r.width / 2, y: r.y + r.height / 2 }
      }
      return best
    })
    expect(c).not.toBeNull()
    await page.touchscreen.tap(c!.x, c!.y)
    await expect(page.locator('.dk-drawer')).toBeVisible()
    await expect.poll(() => missionsDone(page, 'radar-isu')).toContain('topik')
    expect(errors.filter(notNoise)).toEqual([])
  })
})
