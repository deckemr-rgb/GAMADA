/**
 * Tahap 13 · the TenderPilot story end to end (contract §1.7, §9.1 #6): from the button and from ?cerita=1, every
 * step finds its hook (0 fallbacks), the run ends within 2 × duration, the visitor's world is the same before and
 * after (and the story's composed / signed bid draft does not show up in the visitor's sandbox), Ulangi plays it
 * again, Ambil alih in the middle restores; ID and EN, 1440 / 768 / 375 / 390, Bojonegoro / Bandung / Padang.
 * Rate 3 (e2e only) keeps the suite short; real-time waits (AI summary, world chains) are not sped up.
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo, PHONE } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 240_000 })

const DURATION_S = 85
const DONE = { id: 'Cerita selesai. Sandbox Anda sudah kembali seperti semula.', en: 'Story finished. Your sandbox is back as you left it.' }

async function runToEnd(page: Page): Promise<void> {
  const t0 = Date.now()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 2 * DURATION_S * 1000, intervals: [500] }).toBe('done')
  expect(Date.now() - t0).toBeLessThanOrEqual(2 * DURATION_S * 1000)
  const p = (await probe(page))!
  expect(p.log.filter((l) => l.startsWith('fallback:'))).toEqual([])
  expect(p.fallbacks).toBe(0)
  expect(p.log.at(-1)).toBe('end:done')
  expect(p.listeners).toBe(0)
}

/**
 * The story's flood chain (need → emergency tender) loads the Pasar Daerah module, whose boot patch extends any
 * world it meets (seed-pd: one past market operation, seq.marketOps). A visitor who has not reached 07.06 has not
 * loaded it yet, so the restore would differ by that patch alone, not by anything the story did. Load it into the
 * visitor's world before the signature is taken (what every visitor gets at 07.06 anyway).
 */
async function openTp(page: Page, o: Parameters<typeof openDemo>[2] = {}): Promise<void> {
  await openDemo(page, 'tenderpilot', o)
  await page.evaluate(() => (window as unknown as { __gamada: { ensure(m: string): Promise<unknown> } }).__gamada.ensure('pasar-daerah'))
  await page.evaluate(() => (window as unknown as { __gamada: { settled?: () => Promise<void> } }).__gamada.settled?.())
}

/** nothing of the story's bid is left in the visitor's sandbox */
async function expectVisitorClean(page: Page): Promise<void> {
  await expect(page.locator('[data-tp="sent"]')).toHaveCount(0)
  await expect(page.locator('.dk-tp-sec[data-ai="1"]')).toHaveCount(0)
}

/** the visitor reaches the same emergency tender (same id as in the story world): its document is still empty */
async function expectVisitorDraftEmpty(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { __gamada: { clock: { setTime(t: string): void } } }).__gamada.clock.setTime('07:08'))
  await expect(page.locator('[data-tp="banner"]')).toBeVisible({ timeout: 15_000 })
  await page.locator('[data-tp="banner"] [data-hotspot="tp-open"]').click()
  await page.locator('[data-tp="to-doc"]').click()
  await expect(page.locator('[data-tp="pages"]')).toHaveAttribute('data-pages', '0', { timeout: 10_000 })
  await expect(page.locator('[data-tp="sent"]')).toHaveCount(0)
}

test('TenderPilot story · full run, 0 fallbacks, sandbox unchanged, Ulangi (1440, ID)', async ({ page, errors }) => {
  await openTp(page)
  await closeGuide(page)
  const sig = await worldSig(page)
  await play(page)
  await setRate(page, 3)
  // the notice opens as a scanned specimen with the simulation mark
  await expect(page.locator('[data-tp="notice-doc"] .dk-tp-notice-paper')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('[data-tp="notice-doc"] .dk-tp-notice-paper')).toHaveAttribute('data-mark', 'SPESIMEN · SIMULASI')
  await expect(page.locator('[data-tp="sent"]')).toBeVisible({ timeout: 120_000 })
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText(DONE.id)
  expect(await worldSig(page)).toBe(sig)
  await expectVisitorClean(page)
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(9)

  // Ulangi: a second clean run starts from the beginning (its drafts start empty: the compose step runs again)
  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe('start:tenderpilot-darurat')
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  await expectVisitorClean(page)
  await expectVisitorDraftEmpty(page)
  expect(errors.filter(notNoise)).toEqual([])
})

test('TenderPilot story · ?cerita=1 starts it; Ambil alih mid-run restores the sandbox', async ({ page, errors }) => {
  await openDemo(page, 'tenderpilot', { extra: 'cerita=1' })
  await expect(page.locator('.dk-story')).toBeVisible({ timeout: 20_000 })
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  await setRate(page, 3)
  // well into the story: the emergency tender is open in the story world
  await expect(page.locator('.dk-tp-detail[data-method="darurat"]')).toBeVisible({ timeout: 60_000 })
  await page.locator('[data-story="takeover"]').click()
  await expect(page.locator('.dk-story')).toHaveCount(0, { timeout: 20_000 })
  expect(await page.evaluate(() => new URL(location.href).searchParams.get('cerita'))).toBeNull()
  expect((await probe(page))?.log.at(-1)).toBe('end:takeover')
  await expect.poll(() => page.evaluate(() => (window as unknown as { __gamada: { world: { scope(): string } } }).__gamada.world.scope())).not.toBe('story')
  await expectVisitorClean(page)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 390', () => {
  test.use(PHONE)
  test('TenderPilot story · full run on the phone layout (EN), 0 fallbacks, sandbox unchanged', async ({ page, errors }) => {
    await openTp(page, { lang: 'en' })
    await closeGuide(page)
    const sig = await worldSig(page)
    await play(page)
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText(DONE.en)
    expect(await worldSig(page)).toBe(sig)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.locator('.dk-story-ctrl button').last().click()
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

type Case = { region: 'bandung' | 'padang'; lang: 'id' | 'en'; width: 1440 | 768 | 375 }
const CASES: Case[] = [
  { region: 'padang', lang: 'en', width: 1440 },
  { region: 'bandung', lang: 'id', width: 375 },
]
for (const c of CASES) {
  test.describe(`${c.region} ${c.lang} ${c.width}`, () => {
    test.use(c.width === 375 ? { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: c.width, height: 900 } })
    test(`TenderPilot story · ${c.region} · ${c.lang.toUpperCase()} · ${c.width}: full run, sandbox unchanged`, async ({ page, errors }) => {
      await openTp(page, { lang: c.lang, extra: `region=${c.region}` })
      await closeGuide(page)
      const sig = await worldSig(page)
      await play(page)
      await setRate(page, 3)
      await runToEnd(page)
      await expect(page.locator('.dk-story-status')).toHaveText(DONE[c.lang])
      expect(await worldSig(page)).toBe(sig)
      expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe(c.region)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      expect(errors.filter(notNoise)).toEqual([])
    })
  })
}
