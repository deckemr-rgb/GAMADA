/**
 * Tahap 13 · the Pantau Merek story end to end (contract docs/build/tahap13-contract.md §1.7, §9.1 #6): from the button
 * (1440, ID, Bojonegoro) and on the phone layout (375, EN, Bandung) every step finds its hook (0 fallbacks), the run
 * ends within 2 × duration, the visitor's world and view are the same before and after, Ulangi plays it again;
 * ?cerita=1 (1440, ID, Padang) starts it and Ambil alih in the middle gives the sandbox back. Rate 3 (e2e only) keeps
 * the suite short; real-time waits (AI answers, world events) are not sped up.
 */
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 300_000 })

const SLUG = 'pantau-merek'
const ID = 'pantau-merek-banjir'
const DURATION_S = 90
const DONE_ID = 'Cerita selesai. Sandbox Anda sudah kembali seperti semula.'
const DONE_EN = 'Story finished. Your sandbox is back as you left it.'
const scope = (page: import('@playwright/test').Page) => page.evaluate(() => (window as unknown as { __gamada: { world: { scope(): string } } }).__gamada.world.scope())

/** the ecosystems the story touches are loaded into the visitor's world before its signature is read: loading a module
 *  seeds that module's tables (deterministic, not a change made by the story), and the story's role switches load them */
async function loadModules(page: import('@playwright/test').Page): Promise<void> {
  await page.evaluate(async () => {
    const g = (window as unknown as { __gamada: { ensure(e: string): Promise<void>; settled(): Promise<void> } }).__gamada
    await g.ensure('usaha-pintar')
    await g.ensure('pasar-daerah')
    await g.settled()
  })
}

async function runToEnd(page: import('@playwright/test').Page): Promise<void> {
  const t0 = Date.now()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 2 * DURATION_S * 1000, intervals: [500] }).toBe('done')
  expect(Date.now() - t0).toBeLessThanOrEqual(2 * DURATION_S * 1000)
  const p = (await probe(page))!
  expect(p.log.filter((l) => l.startsWith('fallback:'))).toEqual([])
  expect(p.fallbacks).toBe(0)
  expect(p.log[0]).toBe(`start:${ID}`)
  expect(p.log.at(-1)).toBe('end:done')
  expect(p.listeners).toBe(0)
}

/** the visitor's own view after the story (role, tab, no story drawer left open) */
async function expectVisitorView(page: import('@playwright/test').Page): Promise<void> {
  expect(await scope(page)).toBe('default')
  expect(new URL(page.url()).searchParams.get('cerita')).toBeNull()
  // brand manager again (the story switched to the owner), back on Pantauan, no sheet and no pending owner draft
  await expect(page.locator('.dk-pm-pantauan')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('[data-pm="owner-band"]')).toHaveCount(0)
  await expect(page.locator('[role="dialog"]')).toHaveCount(0)
}

test(`${SLUG} story · full run, 0 fallbacks, sandbox unchanged, Ulangi (1440, ID)`, async ({ page, errors }) => {
  await openDemo(page, SLUG)
  await closeGuide(page)
  await loadModules(page)
  const sig = await worldSig(page)
  await play(page)
  await setRate(page, 3)
  // the photo card shows (manifest photo or the SVG stand-in) with its simulation chip
  await expect(page.locator('.dk-story-media .dk-simphoto')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('.dk-story-media')).toContainText('SIMULASI')
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText(DONE_ID)
  expect(await worldSig(page)).toBe(sig)
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(10)
  await expectVisitorView(page)

  // Ulangi: a second clean run starts from the beginning; Ambil alih restores
  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe(`start:${ID}`)
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  await expectVisitorView(page)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test(`${SLUG} story · full run on the phone layout (EN, Bandung), 0 fallbacks, sandbox unchanged`, async ({ page, errors }) => {
    await openDemo(page, SLUG, { lang: 'en', extra: 'region=bandung' })
    await closeGuide(page)
    await loadModules(page)
    const sig = await worldSig(page)
    await play(page)
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText(DONE_EN)
    expect(await worldSig(page)).toBe(sig)
    expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('bandung')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await expectVisitorView(page)
    await page.locator('.dk-story-ctrl button').last().click()
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test(`${SLUG} story · ?cerita=1 starts it (Padang, ID); Ambil alih in the middle gives the sandbox back`, async ({ page, errors }) => {
  await openDemo(page, SLUG, { extra: 'region=padang&cerita=1' })
  await expect(page.locator('.dk-story')).toBeVisible({ timeout: 15_000 })
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect(await scope(page)).toBe('story')
  await setRate(page, 3)
  // well into the story (past its first beats), then take over
  await expect.poll(async () => (await probe(page))?.step ?? 0, { timeout: 90_000, intervals: [500] }).toBeGreaterThanOrEqual(16)
  expect((await probe(page))!.fallbacks).toBe(0)
  await page.locator('[data-story="takeover"]').click()
  await expect(page.locator('.dk-story')).toHaveCount(0, { timeout: 20_000 })
  await expect.poll(() => scope(page), { timeout: 20_000 }).toBe('default')
  expect((await probe(page))?.log.at(-1)).toBe('end:takeover')
  expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('padang')
  await expectVisitorView(page)
  expect(errors.filter(notNoise)).toEqual([])
})
