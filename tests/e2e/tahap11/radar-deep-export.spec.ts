/**
 * Tahap 11 · Analisis Mendalam, Laporan and exports with sources (spec §6.2).
 * Deep: sources per platform (not 3 ratio buckets) in the crawl list and a platform breakdown, quotes and media rows
 * linked to their source ("Buka sumber" → SIMULASI preview), no made-up "template" quotes (a keyword without a
 * monitored post says so instead). Report: the hoax's source posts with their fictional addresses, the fact checks and
 * the top stories with their sources. JSON + XLSX: every story / hoax source with its `.example` URL, platform
 * breakdowns, fact checks. ID and EN, phone 375, no console errors.
 */
import { readFileSync } from 'node:fs'
import { test, expect } from '../fixtures'
import { notNoise, openDemo } from '../tahap2/helpers'
import { FACT_HOST, SIM_URL, advance, guardSim, triggerHoax } from './helpers'

test.describe.configure({ timeout: 150_000 })

type Src = { url: string; platform: string; publisher: string; firstPost: boolean; time: string; reach: number }
type Exp = {
  meta: { note: string }
  stories: { id: string; posts: number; sources: Src[]; platformBreakdown: { platform: string; posts: number }[] }[]
  hoaxes: { id: string; reviewStatus: string; accounts: string[]; sources: Src[]; factChecks: { url: string; verdict: string; publisher: string }[]; evidenceTrail: { step: string }[] }[]
  mentions: { url: string | null; platform: string | null }[]
  deepAnalysis: null | { sources: { platform: string | null; posts: number }[]; platforms: { platform: string; posts: number }[]; quotes: { url: string; platform: string; publisher: string }[] }
}

async function runDeep(page: import('@playwright/test').Page, tab: string) {
  await page.getByRole('tab', { name: tab }).click()
  await page.locator('[data-testid="ri-deep-run"]').click()
  await expect(page.locator('.dk-ri-deep-res')).toBeVisible({ timeout: 20_000 })
}

test('Deep: sources per platform, linked quotes and media, no template quotes (ID)', async ({ page, errors }) => {
  const guard = guardSim(page)
  await openDemo(page, 'radar-isu', { extra: 'tab=analisis' })
  // a third keyword with no monitored post: no quote is invented for it
  await page.locator('#dk-ri-kw').fill('parkir')
  await page.locator('#dk-ri-kw').press('Enter')
  await runDeep(page, 'Analisis Mendalam')
  // the crawl progress lists platforms (+ the complaint channel), not the old 3 buckets
  const srcIds = await page.locator('ol.dk-ri-src li[data-source]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.source!))
  expect(srcIds).toContain('aduan')
  expect(srcIds.filter((x) => x !== 'aduan').length).toBeGreaterThanOrEqual(5)
  expect(srcIds).not.toContain('sosmed')
  // platform breakdown (shared component)
  const plat = page.locator('[data-testid="ri-deep-platforms"]')
  await expect(plat.getByRole('heading', { name: 'Sumber per platform' })).toBeVisible()
  expect(await plat.locator('[data-testid="src-breakdown"] li[data-platform]').count()).toBeGreaterThanOrEqual(5)
  // quotes: each from a monitored post with platform, publisher and a fictional link
  const quotes = page.locator('[data-testid="ri-deep-quote"]')
  expect(await quotes.count()).toBeGreaterThanOrEqual(1)
  for (const q of await quotes.all()) {
    expect(await q.getAttribute('data-url')).toMatch(SIM_URL)
    expect(await q.getAttribute('data-platform')).toBeTruthy()
    await expect(q.locator('.dk-ri-quote-pub')).not.toBeEmpty()
    await expect(q.getByRole('button', { name: /Buka sumber/ })).toBeVisible()
  }
  await expect(page.locator('.dk-ri-deep-res')).not.toContainText(/templat|template/i)
  await expect(page.locator('[data-testid="ri-deep-unquoted"]')).toContainText('parkir')
  // media & accounts rows are linked too
  const media = page.locator('[data-testid="ri-deep-media"]')
  expect(await media.count()).toBeGreaterThanOrEqual(1)
  for (const u of await media.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.url!))) expect(u).toMatch(SIM_URL)
  // "Buka sumber" on a quote → the in-demo preview
  await quotes.first().getByRole('button', { name: /Buka sumber/ }).click()
  const pv = page.locator('[data-testid="src-preview"]')
  await expect(pv).toBeVisible({ timeout: 10_000 })
  expect(await pv.getAttribute('data-url')).toBe(await quotes.first().getAttribute('data-url'))
  await expect(page.locator('[data-testid="src-preview-watermark"]')).toContainText('SIMULASI')
  await page.locator('[data-testid="src-preview-back"]').click()
  await expect(pv).toBeHidden()
  await guard.check()
  expect(errors.filter(notNoise)).toEqual([])
})

test('Report + JSON + XLSX carry every source with its .example URL, platform breakdowns and fact checks (ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  await triggerHoax(page)
  await advance(page, 45)
  await runDeep(page, 'Analisis Mendalam')
  await page.getByRole('tab', { name: 'Laporan' }).click()
  await expect(page.locator('.dk-ri-paper')).toBeVisible({ timeout: 15_000 })

  // the printed report: hoax sources, fact checks, stories with their sources, addresses as text (never links)
  const hoaxSrc = page.locator('[data-testid="ri-rep-hoax-src"] tbody tr')
  expect(await hoaxSrc.count()).toBeGreaterThanOrEqual(3)
  for (const u of await hoaxSrc.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.url!))) expect(u).toMatch(SIM_URL)
  expect(new Set(await hoaxSrc.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.platform))).size).toBeGreaterThanOrEqual(2)
  await expect(page.locator('[data-testid="ri-rep-hoax"]')).toContainText('perlu verifikasi')
  expect(await page.locator('[data-testid="ri-rep-fc"] li[data-verdict]').count()).toBeGreaterThanOrEqual(1)
  expect(await page.locator('[data-testid="ri-rep-stories"] [data-story]').count()).toBeGreaterThanOrEqual(1)
  expect(await page.locator('.dk-ri-paper a[href*=".example"]').count()).toBe(0)
  await expect(page.locator('[data-testid="ri-rep-quotes"] li').first()).toHaveAttribute('data-url', SIM_URL)

  // JSON
  const [js] = await Promise.all([page.waitForEvent('download'), page.locator('[data-testid="ri-rep-json"]').click()])
  const raw = readFileSync((await js.path())!, 'utf8')
  const x = JSON.parse(raw) as Exp
  expect(x.meta.note).toContain('.example')
  expect(x.stories.length).toBeGreaterThanOrEqual(4)
  for (const st of x.stories) {
    expect(st.sources.length, st.id).toBe(st.posts)
    expect(st.sources.every((r) => SIM_URL.test(r.url) && !!r.platform && !!r.publisher), `${st.id}: linked sources`).toBe(true)
    expect(st.sources.filter((r) => r.firstPost), `${st.id}: one first post`).toHaveLength(1)
    expect(st.platformBreakdown.reduce((a, p) => a + p.posts, 0), `${st.id}: breakdown adds up`).toBe(st.posts)
  }
  const h = x.hoaxes[0]!
  expect(h.sources.length).toBeGreaterThanOrEqual(3)
  expect(new Set(h.sources.map((r) => r.platform)).size).toBeGreaterThanOrEqual(2)
  expect(h.sources.filter((r) => r.firstPost)).toHaveLength(1)
  expect(h.factChecks.length).toBeGreaterThanOrEqual(1)
  for (const c of h.factChecks) expect(c.url).toMatch(FACT_HOST)
  expect(h.reviewStatus).toBe('perlu-verifikasi')
  expect(h.evidenceTrail.map((e) => e.step)).toEqual(expect.arrayContaining(['klaim', 'sebaran', 'cek-fakta']))
  // the first spreaders and citizen publishers are masked as on screen
  expect(h.accounts.every((a) => a.includes('***'))).toBe(true)
  expect(x.mentions.length).toBeGreaterThan(0)
  expect(x.mentions.every((m) => m.url !== null && SIM_URL.test(m.url) && !!m.platform)).toBe(true)
  expect(x.deepAnalysis?.platforms.length).toBeGreaterThanOrEqual(5)
  expect(x.deepAnalysis!.quotes.every((q) => SIM_URL.test(q.url))).toBe(true)
  // no address outside the reserved .example TLD anywhere in the export
  expect(raw.match(/https?:\/\/[^\s"]+/g)?.filter((u) => !/^https:\/\/[a-z0-9.-]+\.example\//.test(u)) ?? []).toEqual([])

  // XLSX: store-only zip, the source + fact-check sheets carry the addresses
  const [xl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-testid="ri-rep-xlsx"]').click()])
  const xbuf = readFileSync((await xl.path())!)
  expect(xbuf.subarray(0, 2).toString('latin1')).toBe('PK')
  const text = xbuf.toString('utf8')
  for (const sheet of ['Sumber', 'Platform per cerita', 'Cek fakta', 'Jejak bukti', 'Analisis platform']) expect(text).toContain(`name="${sheet}"`)
  expect(text).toMatch(/https:\/\/[a-z0-9.-]+\.example\//)
  expect(text).toMatch(/https:\/\/(periksadulu|lumbungcekfakta|wartajernih)\.example\//)
  expect(errors.filter(notNoise)).toEqual([])
})

test('EN: Deep platforms + linked quotes, English export sheets', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu', { lang: 'en', extra: 'tab=analisis' })
  await runDeep(page, 'Deep Analysis')
  await expect(page.locator('[data-testid="ri-deep-platforms"]').getByRole('heading', { name: 'Sources per platform' })).toBeVisible()
  await expect(page.locator('[data-testid="ri-deep-quote"]').first().getByRole('button', { name: /Open source/ })).toBeVisible()
  await expect(page.locator('.dk-ri-deep-res')).not.toContainText(/Buka sumber|Sumber per platform/)
  const [xl] = await Promise.all([page.waitForEvent('download'), page.locator('[data-testid="ri-xlsx"]').click()])
  const text = readFileSync((await xl.path())!).toString('utf8')
  for (const sheet of ['Sources', 'Platforms per story', 'Fact checks', 'Analysis platforms']) expect(text).toContain(`name="${sheet}"`)
  const [js] = await Promise.all([page.waitForEvent('download'), page.locator('[data-testid="ri-json"]').click()])
  const x = JSON.parse(readFileSync((await js.path())!, 'utf8')) as Exp
  expect(x.meta.note).toMatch(/fictional \.example/)
  expect(x.stories.every((st) => st.sources.every((r) => SIM_URL.test(r.url)))).toBe(true)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test('Deep results and the report fit 375 px (no horizontal page scroll)', async ({ page, errors }) => {
    await openDemo(page, 'radar-isu', { extra: 'tab=analisis' })
    await page.locator('[data-testid="ri-deep-run"]').click()
    await expect(page.locator('.dk-ri-deep-res')).toBeVisible({ timeout: 20_000 })
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(await fits()).toBe(true)
    const q = await page.locator('[data-testid="ri-deep-quote"]').first().boundingBox()
    expect(q!.x + q!.width).toBeLessThanOrEqual(376)
    await page.getByRole('tab', { name: /Laporan|Lap/ }).click()
    await expect(page.locator('.dk-ri-paper')).toBeVisible({ timeout: 15_000 })
    expect(await fits()).toBe(true)
    expect(errors.filter(notNoise)).toEqual([])
  })
})
