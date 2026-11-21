/**
 * Tahap 13 · the Sapa Warga story end to end (contract §1.7): from the button, every step finds its hook (0
 * fallbacks), the run ends within 2 × duration, the visitor's world is the same before and after, Ulangi plays it
 * again; on the phone layout too. Rate 3 (e2e only) keeps the suite short; real-time waits (AI reply, voice sample,
 * world events) are not sped up.
 */
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo, PHONE } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 240_000 })

const DURATION_S = 90

async function runToEnd(page: import('@playwright/test').Page): Promise<void> {
  const t0 = Date.now()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 2 * DURATION_S * 1000, intervals: [500] }).toBe('done')
  expect(Date.now() - t0).toBeLessThanOrEqual(2 * DURATION_S * 1000)
  const p = (await probe(page))!
  expect(p.log.filter((l) => l.startsWith('fallback:'))).toEqual([])
  expect(p.fallbacks).toBe(0)
  expect(p.log.at(-1)).toBe('end:done')
  expect(p.listeners).toBe(0)
}

test('Sapa Warga story · full run, 0 fallbacks, sandbox unchanged, Ulangi (1440, ID)', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga')
  await closeGuide(page)
  const sig = await worldSig(page)
  await play(page)
  await setRate(page, 3)
  // the photo card shows (manifest photo or the SVG scene) with its simulation chips
  await expect(page.locator('.dk-story-media .dk-simphoto')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.dk-story-media')).toContainText('SIMULASI')
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText('Cerita selesai. Sandbox Anda sudah kembali seperti semula.')
  expect(await worldSig(page)).toBe(sig)
  const lines = await page.locator('.dk-story-full .dk-story-line').count()
  expect(lines).toBeGreaterThanOrEqual(10)

  // Ulangi: a second clean run starts from the beginning
  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe('start:sapa-warga-banjir')
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 390', () => {
  test.use(PHONE)
  test('Sapa Warga story · full run on the phone layout (EN), 0 fallbacks, sandbox unchanged', async ({ page, errors }) => {
    await openDemo(page, 'sapa-warga', { lang: 'en' })
    await closeGuide(page)
    const sig = await worldSig(page)
    await play(page)
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText('Story finished. Your sandbox is back as you left it.')
    expect(await worldSig(page)).toBe(sig)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.locator('.dk-story-ctrl button').last().click()
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})
