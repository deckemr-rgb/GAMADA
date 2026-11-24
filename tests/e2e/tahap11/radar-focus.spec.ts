/**
 * Tahap 11 · Radar Isu: the §12 completion criterion for EVERY story (source table, platform breakdown, spread timeline,
 * fact-check panel, kecamatan map) and the `?focus=` arrival on a Story id (spec plan item 7), ID + EN.
 */
import { test, expect } from '../fixtures'
import { notNoise, openDemo } from '../tahap2/helpers'
import { advance, openOverview, triggerHoax } from './helpers'

const PARTS = ['ri-src-table', 'src-breakdown', 'src-timeline', 'src-factcheck', 'src-choropleth'] as const

test.describe.configure({ timeout: 150_000 })

test('every story and the hoax: source table, platform breakdown, spread timeline and fact-check panel (ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  await triggerHoax(page)
  await advance(page, 30)
  const ov = await openOverview(page)
  const ids = await ov.locator('li[data-story]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.story!))
  expect(ids.length).toBeGreaterThanOrEqual(4)
  for (const id of ids) {
    await page.locator(`li[data-story="${id}"] button[data-testid="ri-src-story-open"]`).click()
    const st = page.locator(`div[data-testid="ri-src-story"][data-story="${id}"]`)
    await expect(st, `story ${id} opens`).toBeVisible({ timeout: 10_000 })
    for (const part of ['ri-src-table', 'src-breakdown', 'src-timeline', 'src-factcheck', 'src-choropleth']) {
      await expect(st.locator(`[data-testid="${part}"]`), `${id}: ${part}`).toHaveCount(1)
    }
    await expect(st.locator('[data-testid="src-timeline-steps"] [data-step]').first()).toBeVisible()
    await page.locator('[data-testid="ri-src-back"]').click()
    await expect(ov).toBeVisible()
  }
  // the hoax card's own entry point shows the same four panels
  await page.keyboard.press('Escape')
  await page.locator('[data-testid="ri-hoax-sources"]:visible').first().click()
  const hx = page.locator('div[data-testid="ri-src-story"]')
  await expect(hx).toBeVisible({ timeout: 15_000 })
  for (const part of ['ri-src-table', 'src-breakdown', 'src-timeline', 'src-factcheck']) await expect(hx.locator(`[data-testid="${part}"]`), `hoax: ${part}`).toHaveCount(1)
  expect(errors.filter(notNoise)).toEqual([])
})

for (const lang of ['id', 'en'] as const) {
  test(`?focus=<Story id> opens that story's sources directly (${lang.toUpperCase()})`, async ({ page, errors }) => {
    await openDemo(page, 'radar-isu', { lang })
    const ov = await openOverview(page)
    const id = (await ov.locator('li[data-story]').first().getAttribute('data-story'))!
    expect(id).toMatch(/^ST-[a-z0-9-]+$/)
    await openDemo(page, 'radar-isu', { lang, extra: `focus=${id}` })
    const st = page.locator(`div[data-testid="ri-src-story"][data-story="${id}"]`)
    await expect(st).toBeVisible({ timeout: 15_000 })
    await expect(st.locator('[data-testid="ri-src-table"]')).toBeVisible()
    await expect(st).toContainText(lang === 'id' ? 'Siapa yang memberitakan' : 'Who is reporting it')
    expect(errors.filter(notNoise)).toEqual([])
  })
}

test('?focus= on a story with no post yet says so instead of failing (ID)', async ({ page, errors }) => {
  // the dam rumour only starts at 10.00 world time; the demo opens at 07.00
  await openDemo(page, 'radar-isu', { extra: 'focus=ST-waduk-jebol' })
  await expect(page.getByText(/Cerita ini belum punya unggahan sampai pukul/)).toBeVisible({ timeout: 15_000 })
  expect(errors.filter(notNoise)).toEqual([])
})

// the per-story stack in the other regions (Bojonegoro is covered above)
for (const region of ['bandung', 'padang', 'diy'] as const) {
  test(`the first story shows the whole source stack (${region}, EN)`, async ({ page, errors }) => {
    await openDemo(page, 'radar-isu', { lang: 'en', extra: `region=${region}` })
    const ov = await openOverview(page)
    const id = (await ov.locator('li[data-story]').first().getAttribute('data-story'))!
    await page.locator(`li[data-story="${id}"] button[data-testid="ri-src-story-open"]`).click()
    const st = page.locator(`div[data-testid="ri-src-story"][data-story="${id}"]`)
    await expect(st).toBeVisible({ timeout: 10_000 })
    for (const part of PARTS) await expect(st.locator(`[data-testid="${part}"]`), `${region} ${id}: ${part}`).toHaveCount(1)
    await expect(st.locator('[data-testid="src-choropleth"]')).toHaveAttribute('data-region', region)
    expect(errors.filter(notNoise)).toEqual([])
  })
}

test('keyboard focus follows the source drawer: story heading on open, the opened story on "Back" (ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  const ov = await openOverview(page)
  const id = (await ov.locator('li[data-story]').first().getAttribute('data-story'))!
  await page.locator(`li[data-story="${id}"] button[data-testid="ri-src-story-open"]`).focus()
  await page.keyboard.press('Enter')
  const st = page.locator(`div[data-testid="ri-src-story"][data-story="${id}"]`)
  await expect(st).toBeVisible({ timeout: 10_000 })
  // focus is on the story's heading, not lost to <body>
  await expect.poll(() => page.evaluate(() => document.activeElement?.tagName ?? '')).toBe('H3')
  await page.locator('[data-testid="ri-src-back"]').click()
  await expect(ov).toBeVisible()
  await expect.poll(() => page.evaluate(() => (document.activeElement?.closest('li[data-story]') as HTMLElement | null)?.dataset.story ?? '')).toBe(id)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('tablet 768', () => {
  test.use({ viewport: { width: 768, height: 1024 } })
  test('a story at 768 px (EN): every panel, no horizontal page scroll, no Indonesian table title', async ({ page, errors }) => {
    await openDemo(page, 'radar-isu', { lang: 'en' })
    const ov = await openOverview(page)
    const id = (await ov.locator('li[data-story]').first().getAttribute('data-story'))!
    await page.locator(`li[data-story="${id}"] button[data-testid="ri-src-story-open"]`).click()
    const st = page.locator(`div[data-testid="ri-src-story"][data-story="${id}"]`)
    await expect(st).toBeVisible({ timeout: 10_000 })
    for (const part of PARTS) await expect(st.locator(`[data-testid="${part}"]`), part).toHaveCount(1)
    await expect(st).toContainText('Who is reporting it')
    await expect(st).not.toContainText('Siapa yang memberitakan')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test.describe('phone 375 report', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test('every report section stays inside the screen after the hoax (source tables scroll in their own box)', async ({ page, errors }) => {
    await openDemo(page, 'radar-isu')
    await triggerHoax(page)
    await advance(page, 30)
    await page.getByRole('tab', { name: /Laporan|Lap/ }).click()
    await expect(page.locator('[data-testid="ri-rep-hoax-src"]')).toBeVisible({ timeout: 15_000 })
    // every report section, and the box each source table scrolls in, ends inside the viewport
    const over = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('section[data-testid^="ri-rep-"], .dk-ri-paper section, .dk-ri-doc-scroll')]
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 0.5)
        .map((el) => el.dataset.testid ?? el.className),
    )
    expect(over, 'report parts past the right edge').toEqual([])
    const paper = await page.locator('.dk-ri-paper').boundingBox()
    expect(paper!.x + paper!.width).toBeLessThanOrEqual(376)
    expect(errors.filter(notNoise)).toEqual([])
  })
})
