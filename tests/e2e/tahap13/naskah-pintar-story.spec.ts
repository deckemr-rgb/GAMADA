/**
 * Tahap 13 · the Naskah Pintar story end to end (contract §1.7, §9.1 #6): from the button (1440, ID) and from
 * ?cerita=1 (375, EN, Bandung), every step finds its hook (0 fallbacks), the run ends within 2 × duration, the
 * visitor's world is the same before and after, Ulangi plays it again and Ambil alih restores. Plus the realism item:
 * the incoming scans follow the region (a Bandung visitor never reads a Bojonegoro letter) and every stamp is a
 * SPESIMEN stamp. Rate 3 (e2e only); real-time waits (meeting playback, AI reading) are not sped up.
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 240_000 })

const DURATION_S = 85
const ID = 'naskah-pintar-pagi'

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

test('Naskah Pintar story · full run, 0 fallbacks, sandbox unchanged, Ulangi + Ambil alih (1440, ID)', async ({ page, errors }) => {
  await openDemo(page, 'naskah-pintar')
  await closeGuide(page)
  const sig = await worldSig(page)
  await play(page)
  await setRate(page, 3)
  // the scan shows its specimen stamp while the story reads it
  await expect(page.locator('.dk-np-lpane .dk-doc')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('.dk-np-lpane .dk-doc-page svg').first()).toContainText('SPESIMEN')
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText('Cerita selesai. Sandbox Anda sudah kembali seperti semula.')
  expect(await worldSig(page)).toBe(sig)
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(10)
  await expect(page.locator('.dk-story')).toContainText('simulasi')

  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe(`start:${ID}`)
  // take over in the middle (after the meeting played): the visitor's sandbox comes back
  await expect.poll(async () => (await probe(page))?.log.some((l) => l === 'run:tab-surat'), { timeout: 90_000 }).toBe(true)
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect((await probe(page))?.log.at(-1)).toBe('end:takeover')
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test('Naskah Pintar story · ?cerita=1 in Bandung (EN): full run on the phone layout, region kept, sandbox back', async ({ page, errors }) => {
    // ?cerita=1 starts the story on mount, before the visitor touched anything
    await openDemo(page, 'naskah-pintar', { lang: 'en', extra: 'region=bandung&cerita=1' })
    await expect(page.locator('.dk-story')).toBeVisible({ timeout: 30_000 })
    await expect.poll(async () => (await probe(page))?.phase, { timeout: 30_000 }).toBe('playing')
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText('Story finished. Your sandbox is back as you left it.')
    await expect.poll(() => worldSig(page), { timeout: 20_000 }).toMatch(/"scope":"default","status":"ready"/)
    expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('bandung')
    expect(await page.evaluate(() => new URL(location.href).searchParams.get('cerita'))).toBeNull()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.locator('.dk-story-ctrl button').last().click()
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test('Naskah Pintar · the scans follow the region (Bandung) and carry specimen stamps', async ({ page, errors }) => {
  await openDemo(page, 'naskah-pintar', { extra: 'region=bandung' })
  await closeGuide(page)
  await page.locator('.dk-np-tabs [role="tab"][id$="-t-surat"]').click()
  const svg = page.locator('.dk-np-lpane .dk-doc-page svg').first()
  await expect(svg).toBeVisible({ timeout: 20_000 })
  const text = await svg.textContent()
  expect(text).toContain('SPESIMEN')
  expect(text).toMatch(/BANDUNG|Bandung/)
  expect(text).not.toMatch(/Bojonegoro|BOJONEGORO|Kalitidu|KALITIDU|Ngujo|NGUJO/)
  // the inbox lists the same region (sender lines)
  const inbox = await page.locator('.dk-np-lbox').innerText()
  expect(inbox).not.toMatch(/Kalitidu|Ngujo|Bojonegoro/)
  expect(errors.filter(notNoise)).toEqual([])
})
