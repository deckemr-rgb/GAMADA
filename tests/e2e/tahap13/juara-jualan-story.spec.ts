/**
 * Tahap 13 · the Juara Jualan story end to end (contract docs/build/tahap13-contract.md §1.7, §9.1): from the top-bar button,
 * every step finds its hook (0 fallbacks), the run ends within 2 × duration, the visitor's world and URL are the same
 * before and after, Ulangi starts a clean second run; ID at 1440 (Bojonegoro), EN at 375 (Padang), and "Ambil alih" in the
 * middle of a run (EN, Bandung, 1440) restores the sandbox. Rate 3 (e2e only) keeps the suite short; real-time waits
 * (product timers, world events) are not sped up.
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 300_000 })

const SLUG = 'juara-jualan'
const ID = 'juara-jualan-coaching'
const DURATION_S = 85
const PHOTO = false

async function runToEnd(page: Page): Promise<void> {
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
const query = (page: Page) => page.evaluate(() => new URL(location.href).search)
const noHScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test(`${SLUG} story · full run, 0 fallbacks, sandbox unchanged, Ulangi (1440, ID, Bojonegoro)`, async ({ page, errors }) => {
  await openDemo(page, SLUG)
  await closeGuide(page)
  const sig = await worldSig(page)
  const q0 = await query(page)
  await play(page)
  await setRate(page, 3)
  if (PHOTO) {
    // the photo card shows (manifest photo or its stand-in) with the simulation chip
    await expect(page.locator('.dk-story-media .dk-simphoto')).toBeVisible({ timeout: 2 * DURATION_S * 1000 })
    await expect(page.locator('.dk-story-media')).toContainText('SIMULASI')
  }
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText('Cerita selesai. Sandbox Anda sudah kembali seperti semula.')
  expect(await worldSig(page)).toBe(sig)
  expect(await query(page)).toBe(q0)
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(8)

  // Ulangi: a second clean run starts from the beginning; Ambil alih stops it and gives the sandbox back
  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe(`start:${ID}`)
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect(await query(page)).toBe(q0)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test(`${SLUG} story · full run on the phone layout (EN, Padang), 0 fallbacks, sandbox unchanged`, async ({ page, errors }) => {
    await openDemo(page, SLUG, { lang: 'en', extra: 'region=padang' })
    await closeGuide(page)
    const sig = await worldSig(page)
    const q0 = await query(page)
    await play(page)
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText('Story finished. Your sandbox is back as you left it.')
    expect(await worldSig(page)).toBe(sig)
    expect(await query(page)).toBe(q0)
    expect(await noHScroll(page)).toBe(true)
    await page.locator('.dk-story-ctrl button').last().click()
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test(`${SLUG} story · Ambil alih mid-run restores the sandbox (EN, Bandung, 1440, from ?cerita=1)`, async ({ page, errors }) => {
  await openDemo(page, SLUG, { lang: 'en', extra: 'region=bandung' })
  await closeGuide(page)
  const sig = await worldSig(page)
  const q0 = await query(page)
  // ?cerita=1 = a click on the button at mount (the same visitor world comes back from storage or the same seed)
  await page.goto(`/demo/${SLUG}${q0}&cerita=1`)
  await expect(page.locator('.dk-story')).toBeVisible({ timeout: 30_000 })
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 30_000 }).toBe('playing')
  await setRate(page, 3)
  // well into the run: the story world has moved on, the visitor's must not have
  await expect.poll(async () => (await probe(page))?.step ?? 0, { timeout: 120_000, intervals: [500] }).toBeGreaterThanOrEqual(18)
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect(await query(page)).toBe(q0)
  const p = (await probe(page))!
  expect(p.log.at(-1)).toBe('end:takeover')
  expect(p.fallbacks).toBe(0)
  expect(errors.filter(notNoise)).toEqual([])
})
