/**
 * Tahap 11 · Radar Isu source layer (spec §6.2, §12 row 11; contract docs/build/tahap11-contract.md).
 * Every story and the hoax alert have a linked source table ("Siapa yang memberitakan": ≥ 3 sources on ≥ 2 platforms,
 * one "Unggahan pertama", "Buka sumber" on every row), platform filter + sort, the spread timeline, the fact-check panel
 * (verdicts, "Perlu verifikasi" until the Comms Office reviewed it), the kecamatan choropleth in all 3 region packs
 * (with its table), source health in place of the old "dipindai N unggahan" figure. "Buka sumber" opens the in-demo
 * SIMULASI preview of a fictional `.example` address and never leaves the demo. ID + EN, 375 px, no console errors.
 */
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { FACT_HOST, REGIONS, SIM_URL, advance, allRows, guardSim, mentionAt, mentionReach, openHoaxSources, openOverview, platformsOf, triggerHoax } from './helpers'

test.describe.configure({ timeout: 150_000 })

test('every story: a linked source table (≥ 3 sources on ≥ 2 platforms), one first post, "Buka sumber" on every row (ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  await triggerHoax(page)
  // every burst post visible, the rest of the morning too
  await advance(page, 30)
  const ov = await openOverview(page)
  await expect(ov.getByText('Data simulasi').first()).toBeVisible()
  const stories = ov.locator('button[data-testid="ri-src-story-open"]')
  const n = await stories.count()
  expect(n, 'stories in circulation').toBeGreaterThanOrEqual(4)
  const ids = await ov.locator('li[data-story]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.story!))
  expect(ids).toContain('ST-waduk-jebol')
  for (const id of ids) {
    await page.locator(`li[data-story="${id}"] button[data-testid="ri-src-story-open"]`).click()
    const st = page.locator(`div[data-testid="ri-src-story"][data-story="${id}"]`)
    await expect(st, `story ${id} opens`).toBeVisible({ timeout: 10_000 })
    const table = st.locator('[data-testid="ri-src-table"]')
    await expect(table.getByRole('heading', { name: 'Siapa yang memberitakan' })).toBeVisible()
    const rows = await allRows(table, 'ri-src')
    const count = await rows.count()
    expect(count, `${id}: sources`).toBeGreaterThanOrEqual(3)
    expect((await platformsOf(rows)).length, `${id}: platforms`).toBeGreaterThanOrEqual(2)
    await expect(table.locator('[data-first="true"]'), `${id}: one first post`).toHaveCount(1)
    await expect(table.locator('[data-first="true"]')).toContainText('Unggahan pertama')
    await expect(table.locator('[data-testid="ri-src-open"]'), `${id}: Buka sumber on every row`).toHaveCount(count)
    // the first post is the oldest source of the story
    const firstId = (await table.locator('[data-first="true"]').getAttribute('data-id'))!
    const ats = await Promise.all((await rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id!))).map((x) => mentionAt(page, x)))
    expect(await mentionAt(page, firstId)).toBe(Math.min(...ats))
    // the per-platform breakdown adds up to the table
    const perPlatform = await st.locator('[data-testid="src-breakdown"] li[data-platform]').count()
    expect(perPlatform, `${id}: breakdown platforms`).toBe((await platformsOf(rows)).length)
    await page.locator('[data-testid="ri-src-back"]').click()
    await expect(ov).toBeVisible()
  }
  expect(errors.filter(notNoise)).toEqual([])
})

test('hoax sources: platform filter and newest / biggest sort (ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  await triggerHoax(page)
  const st = await openHoaxSources(page)
  await expect(st).toHaveAttribute('data-story', /^ST-/)
  const table = st.locator('[data-testid="ri-src-table"]')
  let rows = await allRows(table, 'ri-src')
  const total = await rows.count()
  expect(total).toBeGreaterThanOrEqual(3)
  const platforms = await platformsOf(rows)
  expect(platforms.length).toBeGreaterThanOrEqual(2)

  // filter: one platform chip ⇒ only its rows, as many as the chip says; "Semua" ⇒ all rows back
  for (const p of platforms.slice(0, 2)) {
    const chip = table.locator(`.dk-src-chip[data-filter="${p}"]`)
    const said = Number(((await chip.locator('.dk-num').textContent()) ?? '').trim())
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    rows = await allRows(table, 'ri-src')
    await expect(rows).toHaveCount(said)
    expect(await platformsOf(rows)).toEqual([p])
  }
  await table.locator('.dk-src-chip[data-filter="all"]').click()
  rows = await allRows(table, 'ri-src')
  await expect(rows).toHaveCount(total)

  // sort: newest first (world minute non-increasing), then biggest reach first (non-increasing)
  const order = async () => rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id!))
  await table.locator('.dk-src-chip[data-sort="newest"]').click()
  const ats = await Promise.all((await order()).map((id) => mentionAt(page, id)))
  expect(ats).toEqual([...ats].sort((a, b) => b - a))
  await table.locator('.dk-src-chip[data-sort="biggest"]').click()
  await expect(table.locator('.dk-src-chip[data-sort="biggest"]')).toHaveAttribute('aria-pressed', 'true')
  rows = await allRows(table, 'ri-src')
  const reach = await Promise.all((await order()).map((id) => mentionReach(page, id)))
  expect(reach).toEqual([...reach].sort((a, b) => b - a))
  expect(errors.filter(notNoise)).toEqual([])
})

test('"Buka sumber" opens the SIMULASI preview on a .example address and never leaves the demo (ID)', async ({ page, errors }) => {
  const guard = guardSim(page)
  await openDemo(page, 'radar-isu')
  await triggerHoax(page)
  await advance(page, 45)
  const url0 = page.url()
  const st = await openHoaxSources(page)
  // table row
  await st.locator('[data-testid="ri-src-open"]').first().click()
  const pv = page.locator('[data-testid="src-preview"]')
  await expect(pv).toBeVisible({ timeout: 10_000 })
  expect(await pv.getAttribute('data-url')).toMatch(SIM_URL)
  await expect(pv).toHaveAttribute('data-sim', 'true')
  await expect(page.locator('[data-testid="src-preview-url"]')).toContainText('.example')
  await expect(page.locator('[data-testid="src-preview-watermark"]')).toContainText('SIMULASI')
  await page.locator('[data-testid="src-preview-back"]').click()
  await expect(pv).toBeHidden()
  // the first-post card
  const card = st.locator('[data-testid="src-card-open"]').first()
  if (await card.count()) {
    await card.click()
    await expect(pv).toBeVisible()
    expect(await pv.getAttribute('data-url')).toMatch(SIM_URL)
    await page.locator('[data-testid="src-preview-back"]').click()
    await expect(pv).toBeHidden()
  }
  // a fact check of a fictional organisation
  await st.locator('[data-testid="src-factcheck-open"]').first().click()
  await expect(pv).toBeVisible()
  expect(await pv.getAttribute('data-url')).toMatch(FACT_HOST)
  await expect(page.locator('[data-testid="src-preview-watermark"]')).toContainText('SIMULASI')
  await page.keyboard.press('Escape')
  await expect(pv).toBeHidden()
  expect(page.url()).toBe(url0)
  await guard.check()
  expect(errors.filter(notNoise)).toEqual([])
})

test('spread timeline + fact checks: "Perlu verifikasi" with verdicts, then "Ditinjau Humas" after the clarification (ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  await triggerHoax(page)
  let st = await openHoaxSources(page)
  const steps = () => st.locator('[data-testid="src-timeline-steps"] [data-step]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.step!))
  await expect(st.locator('[data-testid="src-timeline"]')).toBeVisible()
  expect(await steps()).toEqual(expect.arrayContaining(['klaim', 'sebaran']))
  await expect(st.locator('[data-testid="src-factcheck"]')).toHaveAttribute('data-review', 'perlu-verifikasi')
  await expect(st.locator('[data-testid="src-factcheck"]')).toContainText('Perlu verifikasi')
  await page.keyboard.press('Escape')

  // the fictional fact checks land 18 and 41 world minutes after detection
  await advance(page, 45)
  st = await openHoaxSources(page)
  const items = st.locator('[data-testid="src-factcheck-item"]')
  expect(await items.count()).toBeGreaterThanOrEqual(1)
  for (const v of await items.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.verdict!))) expect(['salah', 'menyesatkan', 'sebagian-benar', 'benar', 'belum-terbukti']).toContain(v)
  await expect(items.first()).toContainText(/Salah|Menyesatkan|Sebagian benar|Benar|Belum terbukti/)
  expect(await steps()).toEqual(expect.arrayContaining(['klaim', 'sebaran', 'cek-fakta']))
  // still not called a hoax: no human review yet
  await expect(st.locator('[data-testid="src-factcheck"]')).toHaveAttribute('data-review', 'perlu-verifikasi')
  await page.keyboard.press('Escape')

  // clarification published by the Comms Office ⇒ reviewed; the trail gains clarification + recovery
  await page.locator('.dk-ri-hoax-act .dk-btn--primary').click()
  const publish = page.locator('[data-testid="ri-publish"]')
  await expect(publish).toBeEnabled({ timeout: 20_000 })
  await publish.click()
  await expect(page.locator('.dk-ri-hoax.is-done')).toBeVisible()
  await advance(page, 40)
  st = await openHoaxSources(page)
  await expect(st.locator('[data-testid="src-factcheck"]')).toHaveAttribute('data-review', 'ditinjau-humas')
  await expect(st.locator('[data-testid="src-factcheck"]')).toContainText('Ditinjau Humas')
  expect(await steps()).toEqual(expect.arrayContaining(['klaim', 'sebaran', 'cek-fakta', 'klarifikasi', 'pemulihan']))
  expect(errors.filter(notNoise)).toEqual([])
})

for (const region of REGIONS) {
  test(`choropleth: kecamatan geometry drawn + table fallback (${region})`, async ({ page, errors }) => {
    await openDemo(page, 'radar-isu', { extra: `region=${region}` })
    const ov = await openOverview(page)
    const map = ov.locator('[data-testid="src-choropleth"]')
    await expect(map).toHaveAttribute('data-region', region)
    // the geometry is loaded when the panel opens (region pack), then drawn
    const svg = map.locator('[data-testid="src-choropleth-svg"]')
    await expect(svg).toBeVisible({ timeout: 25_000 })
    expect(await svg.locator('path[data-kec]').count()).toBeGreaterThanOrEqual(5)
    expect(await svg.locator('path.has-n').count()).toBeGreaterThanOrEqual(1)
    // the accessible table carries the same numbers (also the fallback while / if the geometry is missing)
    const trs = map.locator('table tbody tr')
    expect(await trs.count()).toBeGreaterThanOrEqual(1)
    expect(errors.filter(notNoise)).toEqual([])
  })
}

test('citizen handles are masked in the stream as in the source table, before and after the source layer loads (ID)', async ({ page, errors }) => {
  // the simulation's ordinary citizens' accounts (world/texts SOCIAL_HANDLES minus the community accounts)
  const citizens = ['@sobat.lintas', '@jalan.kampung', '@ceritawarga', '@anak.pasar']
  await openDemo(page, 'radar-isu')
  const stream = page.locator('.dk-ri-stream')
  await expect(stream.locator('.dk-ri-m').first()).toBeVisible()
  const check = async () => {
    const text = (await page.locator('.dk-ri').textContent()) ?? ''
    for (const h of citizens) expect(text, `${h} shown in full`).not.toContain(h)
  }
  await check()
  const ov = await openOverview(page)
  await expect(ov.locator('[data-testid="ri-src-all-table"]')).toBeVisible()
  const pubs = await ov.locator('.dk-src-pub').allTextContents()
  for (const h of citizens) expect(pubs.join(' | ')).not.toContain(h)
  await check()
  expect(errors.filter(notNoise)).toEqual([])
})

test('source health replaces the made-up "dipindai N unggahan" figure (ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  await expect(page.locator('.dk-ri')).not.toContainText(/dipindai|scanned/i)
  await expect(page.locator('[data-testid="ri-sources"]')).toBeVisible()
  const ov = await openOverview(page)
  const health = ov.locator('[data-testid="src-health"]')
  await expect(health).toBeVisible()
  await expect(health).toContainText('Kesehatan sumber')
  await expect(health).toContainText('Data simulasi')
  const rows = health.locator('[data-testid="src-health-row"]')
  // nine channel types + the fact-check source
  await expect(rows).toHaveCount(10)
  for (const s of await rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.status!))) expect(['ok', 'lambat', 'gangguan', 'mati']).toContain(s)
  expect(errors.filter(notNoise)).toEqual([])
})

test('EN: source drawer, table, health and preview speak English', async ({ page, errors }) => {
  const guard = guardSim(page)
  await openDemo(page, 'radar-isu', { lang: 'en' })
  await triggerHoax(page)
  const st = await openHoaxSources(page)
  const table = st.locator('[data-testid="ri-src-table"]')
  await expect(table.getByRole('heading', { name: 'Who is reporting it' })).toBeVisible()
  await expect(table.locator('[data-first="true"]')).toContainText('First post')
  await expect(st.locator('[data-testid="src-factcheck"]')).toContainText('Needs verification')
  await table.locator('[data-testid="ri-src-open"]').first().click()
  await expect(page.locator('[data-testid="src-preview-watermark"]')).toContainText('SIMULATION')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  const ov = await openOverview(page)
  await expect(ov.locator('[data-testid="src-health"]')).toContainText('Source health')
  await expect(ov).not.toContainText(/Siapa yang memberitakan|Kesehatan sumber|Data simulasi/)
  await guard.check()
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test('source drawer and preview fit a 375 px screen, no horizontal page scroll', async ({ page, errors }) => {
    await openDemo(page, 'radar-isu')
    await closeGuide(page)
    await triggerHoax(page)
    const st = await openHoaxSources(page)
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(await fits()).toBe(true)
    const box = await page.locator('.dk-drawer').first().boundingBox()
    expect(box && box.x >= -1 && box.x + box.width <= 376).toBe(true)
    // every panel stays inside the drawer (wide tables scroll inside their own box)
    for (const id of ['ri-src-table', 'src-breakdown', 'src-timeline', 'src-factcheck', 'src-choropleth']) {
      const b = await st.locator(`[data-testid="${id}"]`).first().boundingBox()
      expect(b, id).not.toBeNull()
      expect(b!.x + b!.width, `${id} inside 375`).toBeLessThanOrEqual(376)
    }
    await st.locator('[data-testid="ri-src-open"]').first().click()
    const pv = page.locator('[data-testid="src-preview"]')
    await expect(pv).toBeVisible()
    const pb = await pv.boundingBox()
    expect(pb!.x + pb!.width).toBeLessThanOrEqual(376)
    expect(await fits()).toBe(true)
    expect(errors.filter(notNoise)).toEqual([])
  })
})
