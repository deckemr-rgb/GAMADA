/**
 * Tahap 13 · the Cek Berkas story end to end (contract §1.7, §9.1 #6): from the button (1440, ID) and from
 * ?cerita=1 (375, EN, Bandung), 0 fallbacks, the run ends within 2 × duration, the visitor's world and session are
 * the same before and after, Ulangi plays it again and Ambil alih restores. Plus the realism item: the galleries hold
 * more kinds of documents (a business permit file at the licensing desk, a second household member at Social
 * Affairs), each read field by field, and they follow the region. Rate 3 (e2e only).
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 240_000 })

const DURATION_S = 80
const ID = 'cek-berkas-loket'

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

test('Cek Berkas story · full run, 0 fallbacks, sandbox + session unchanged, Ulangi + Ambil alih (1440, ID)', async ({ page, errors }) => {
  await openDemo(page, 'cek-berkas')
  await closeGuide(page)
  // the visitor checks one file first: the session log must survive the story untouched
  await page.locator('[data-doc="ktp-joko"]').click()
  await expect(page.locator('.dk-cb-verdict')).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(800)
  const session = await page.evaluate(() => sessionStorage.getItem('gamada:cb:session'))
  expect(session).toContain('ktp-joko')
  const sig = await worldSig(page)
  await play(page)
  await setRate(page, 3)
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText('Cerita selesai. Sandbox Anda sudah kembali seperti semula.')
  expect(await worldSig(page)).toBe(sig)
  expect(await page.evaluate(() => sessionStorage.getItem('gamada:cb:session'))).toBe(session)
  // back on the visitor's desk: the licensing role, the visitor's own check in the history, no story check
  await expect(page.locator('.dk-cb-gallery [data-doc="ktp-joko"]')).toBeVisible({ timeout: 15_000 })
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(8)

  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe(`start:${ID}`)
  await expect.poll(async () => (await probe(page))?.log.some((l) => l === 'run:edited'), { timeout: 90_000 }).toBe(true)
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect(await page.evaluate(() => sessionStorage.getItem('gamada:cb:session'))).toBe(session)
  expect((await probe(page))?.log.at(-1)).toBe('end:takeover')
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test('Cek Berkas story · ?cerita=1 in Bandung (EN): full run on the phone layout, region kept, sandbox back', async ({ page, errors }) => {
    await openDemo(page, 'cek-berkas', { lang: 'en', extra: 'region=bandung&cerita=1' })
    await expect(page.locator('.dk-story')).toBeVisible({ timeout: 30_000 })
    await expect.poll(async () => (await probe(page))?.phase, { timeout: 30_000 }).toBe('playing')
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText('Story finished. Your sandbox is back as you left it.')
    await expect.poll(() => worldSig(page), { timeout: 20_000 }).toMatch(/"scope":"default","status":"ready"/)
    expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('bandung')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.locator('.dk-story-ctrl button').last().click()
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test('Cek Berkas · the permit file (NPWP card, deed of establishment) and a second household ID card, in the region', async ({ page, errors }) => {
  await openDemo(page, 'cek-berkas', { extra: 'region=bandung' })
  await closeGuide(page)
  for (const doc of ['npwp-cv-tirta-karya', 'akta-cv-tirta-karya']) {
    await page.locator(`.dk-cb-gallery [data-doc="${doc}"]`).click()
    await expect(page.locator(`.dk-cb-gallery [data-doc="${doc}"]`)).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.dk-cb-verdict')).toBeVisible({ timeout: 15_000 })
    expect(await page.locator('.dk-xp-row').count()).toBeGreaterThanOrEqual(3)
  }
  const cb = page.locator('.dk-cb').first()
  await expect(cb).toContainText('SPESIMEN')
  expect(await cb.textContent()).not.toMatch(/Bojonegoro|BOJONEGORO|Trucuk|Sranak/)
  // Social Affairs: the head of the family's own ID card
  await page.goto(page.url().replace('role=perizinan', '') + '&role=dinsos')
  await expect(page.locator('[data-tour="cb-bulk"]')).toBeVisible({ timeout: 20_000 })
  await page.locator('.dk-cb-head [role="radio"]').first().click()
  await expect(page.locator('.dk-cb-gallery [data-doc="ktp-bambang"]')).toBeVisible({ timeout: 15_000 })
  expect(errors.filter(notNoise)).toEqual([])
})
