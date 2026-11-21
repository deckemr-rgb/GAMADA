/**
 * Tahap 13 · the Radar Isu story end to end (contract §1.7, §9.1 #6): from the button and from ?cerita=1, every step
 * finds its hook (0 fallbacks), the run ends within 2 × duration, the visitor's world is the same before and after,
 * Ulangi replays it and Ambil alih restores the sandbox; ID and EN, 1440 and 375, one other region. Rate 3 (e2e only)
 * keeps the suite short; real-time waits (the post burst, the AI draft, the simulated approval) are not sped up.
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 240_000 })

const SLUG = 'radar-isu'
const ID = 'radar-isu-bendungan'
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

test(`Radar Isu story · full run, 0 fallbacks, comparison photo attached to the counter-message, sandbox unchanged, Ulangi + Ambil alih (1440, ID)`, async ({ page, errors }) => {
  await openDemo(page, SLUG)
  await closeGuide(page)
  const sig = await worldSig(page)
  await play(page)
  expect((await probe(page))?.log[0]).toBe(`start:${ID}`)
  await setRate(page, 3)
  // the product's own realism moment shows inside the demo while the story plays
  await expect(page.locator('[data-ri="attach"] .dk-simphoto').first()).toBeVisible({ timeout: 90_000 })
  // the player's photo card (manifest photo or its stand-in) with the simulation chip
  await expect(page.locator('.dk-story-media .dk-simphoto')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('.dk-story-media')).toContainText('SIMULASI')
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText(DONE.id)
  expect(await worldSig(page)).toBe(sig)
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(8)

  // Ulangi: a clean second run; Ambil alih midway gives the sandbox back
  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe(`start:${ID}`)
  await expect.poll(async () => (await probe(page))?.step ?? 0, { timeout: 30_000 }).toBeGreaterThanOrEqual(4)
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect(await page.evaluate(() => (window as unknown as { __gamada: { world: { scope(): string } } }).__gamada.world.scope())).toBe('default')
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test(`Radar Isu story · ?cerita=1 on the phone layout (EN): full run, 0 fallbacks, sandbox unchanged, ?cerita dropped`, async ({ page, errors }) => {
    await openDemo(page, SLUG, { lang: 'en' })
    await closeGuide(page)
    const sig = await worldSig(page)
    await openDemo(page, SLUG, { lang: 'en', extra: 'cerita=1' })
    await expect(page.locator('.dk-story')).toBeVisible({ timeout: 15_000 })
    await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText(DONE.en)
    expect(await worldSig(page)).toBe(sig)
    expect(await page.evaluate(() => new URL(location.href).searchParams.has('cerita'))).toBe(false)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.locator('.dk-story-ctrl button').last().click()
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test.describe('padang id 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test(`Radar Isu story · padang · ID · 1440: full run, this region's photo, sandbox unchanged`, async ({ page, errors }) => {
    await openDemo(page, SLUG, { lang: 'id', extra: 'region=padang' })
    await closeGuide(page)
    const sig = await worldSig(page)
    await play(page)
    await setRate(page, 3)
    // the comparison evidence in the card: the dam still next to this region's citizen flood photo
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-evidence-compare] img')].map((i) => (i as HTMLImageElement).currentSrc || (i as HTMLImageElement).src).join(' ')), { timeout: 90_000 }).toContain('-padang-')
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.dk-story-media img')].map((i) => (i as HTMLImageElement).currentSrc || (i as HTMLImageElement).src).join(' ')), { timeout: 30_000 }).toContain('ri-bendungan-normal')
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText(DONE.id)
    expect(await worldSig(page)).toBe(sig)
    expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('padang')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    expect(errors.filter(notNoise)).toEqual([])
  })
})
