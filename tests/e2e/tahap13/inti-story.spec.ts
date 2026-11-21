/**
 * Tahap 13 · the GAMADA Inti story end to end (contract §1.7, §9.1 #6): from the button and from ?cerita=1, every
 * step finds its hook (0 fallbacks), the run ends within 2 × duration, the visitor's world is the same before and
 * after (the story's role previews do not land in the visitor's Inti ID history), Ulangi plays it again, Ambil alih
 * in the middle restores; ID and EN, 1440 / 375 / 390, Bojonegoro / Bandung / Padang. Rate 3 (e2e only); real-time
 * waits (the day story, the AI answer) are not sped up.
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo, PHONE } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 240_000 })

const DURATION_S = 75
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

const roleHistory = (page: Page) => page.evaluate(() => sessionStorage.getItem('gamada:in:roles'))

test('Inti story · full run, 0 fallbacks, sandbox unchanged, Ulangi (1440, ID)', async ({ page, errors }) => {
  await openDemo(page, 'inti')
  await closeGuide(page)
  const sig = await worldSig(page)
  const hist = await roleHistory(page)
  await play(page)
  await setRate(page, 3)
  // the integrity check of the audit chain reports an intact chain in the story world
  await expect(page.locator('[data-in="verify-result"][data-ok="1"]')).toBeVisible({ timeout: 90_000 })
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText(DONE.id)
  expect(await worldSig(page)).toBe(sig)
  expect(await roleHistory(page)).toBe(hist)
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(6)
  // the visitor lands back on Inti Data, the trail of an untouched world
  await expect(page.locator('#dk-in-tab-data')).toHaveAttribute('aria-selected', 'true')

  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe('start:inti-jejak')
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  // Inti ID of the visitor: no previews of the story in the history row
  await page.locator('#dk-in-tab-id').click()
  await expect(page.locator('[data-in="as-count"]')).toBeVisible()
  await expect(page.locator('.dk-in-histlist')).toHaveCount(0)
  expect(errors.filter(notNoise)).toEqual([])
})

test('Inti story · ?cerita=1 starts it; Ambil alih mid-run restores the sandbox', async ({ page, errors }) => {
  await openDemo(page, 'inti', { extra: 'cerita=1' })
  await expect(page.locator('.dk-story')).toBeVisible({ timeout: 20_000 })
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  await setRate(page, 3)
  await expect(page.locator('[data-in="trail-status"][data-complete="1"]')).toBeVisible({ timeout: 60_000 })
  await page.locator('[data-story="takeover"]').click()
  await expect(page.locator('.dk-story')).toHaveCount(0, { timeout: 20_000 })
  expect(await page.evaluate(() => new URL(location.href).searchParams.get('cerita'))).toBeNull()
  expect((await probe(page))?.log.at(-1)).toBe('end:takeover')
  await expect.poll(() => page.evaluate(() => (window as unknown as { __gamada: { world: { scope(): string } } }).__gamada.world.scope())).not.toBe('story')
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 390', () => {
  test.use(PHONE)
  test('Inti story · full run on the phone layout (EN), 0 fallbacks, sandbox unchanged', async ({ page, errors }) => {
    await openDemo(page, 'inti', { lang: 'en' })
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

type Case = { region: 'bandung' | 'padang'; lang: 'id' | 'en'; width: 1440 | 375 }
const CASES: Case[] = [
  { region: 'bandung', lang: 'en', width: 1440 },
  { region: 'padang', lang: 'id', width: 375 },
]
for (const c of CASES) {
  test.describe(`${c.region} ${c.lang} ${c.width}`, () => {
    test.use(c.width === 375 ? { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: c.width, height: 900 } })
    test(`Inti story · ${c.region} · ${c.lang.toUpperCase()} · ${c.width}: full run, sandbox unchanged`, async ({ page, errors }) => {
      await openDemo(page, 'inti', { lang: c.lang, extra: `region=${c.region}` })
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
