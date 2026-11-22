/**
 * Tahap 13 · the Pajak Beres story end to end (contract §1.7, §9.1 #6): from the top-bar button, every step finds its hook
 * (0 fallbacks), the run ends within 2 × duration, the visitor's world is the same before and after, Ulangi plays it
 * again and "Ambil alih" restores; ID at 1440 (Bojonegoro), EN on a 375 phone (Padang), and `?cerita=1` in Bandung
 * taken over midway. Rate 3 (e2e only) keeps the suite short; real-time waits are not sped up.
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored, expectRestoredToSnapshot } from './helpers'

test.describe.configure({ timeout: 240_000 })

const SLUG = 'pajak-beres'
const STORY_ID = 'pajak-beres-tutup-bulan'
const DURATION_S = 85
const PHONE375 = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } as const

/** the product starts its clock once per session on a first visit: mark it done so the sandbox stays put */
async function noAutoplay(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      for (const k of ['gamada:ta:autoplay', 'gamada:pb:autoplay', 'gamada:kl:autoplay']) sessionStorage.setItem(k, '1')
    } catch {
      /* ignore */
    }
  })
}

/** the ecosystems the story's chain reaches are attached before the "before" signature (attaching one seeds its
 *  deterministic data into the open world once per session, story or not) */
async function attach(page: Page): Promise<void> {
  await page.evaluate(async (ecos) => {
    const g = (window as unknown as { __gamada: { ensure(e: string): Promise<void>; settled(): Promise<void> } }).__gamada
    for (const e of ecos) await g.ensure(e)
    await g.settled()
  }, ['usaha-pintar', 'pasar-daerah'])
}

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

test(`${SLUG} story · full run, 0 fallbacks, sandbox unchanged, Ulangi + Ambil alih (1440, ID)`, async ({ page, errors }) => {
  await noAutoplay(page)
  await openDemo(page, SLUG)
  await closeGuide(page)
  await attach(page)
  const sig = await worldSig(page)
  // the review queue's hand-over button lives only a moment at rate 3 (the story clicks it at once): record that it
  // appeared instead of polling for it
  await page.evaluate(() => {
    const w = window as unknown as { __pbReviewDone?: boolean }
    w.__pbReviewDone = false
    new MutationObserver(() => {
      if (document.querySelector('[data-pb="review-done"]')) w.__pbReviewDone = true
    }).observe(document.body, { childList: true, subtree: true })
  })
  await play(page)
  await setRate(page, 3)
  // the supplier's nota as a labelled phone photo, then the review queue handing over to Jurnal
  await expect(page.locator('.dk-pb-thumb.is-photo')).toContainText('SIMULASI', { timeout: 30_000 })
  await runToEnd(page)
  expect(await page.evaluate(() => (window as unknown as { __pbReviewDone?: boolean }).__pbReviewDone)).toBe(true)
  await expect(page.locator('.dk-story-status')).toHaveText('Cerita selesai. Sandbox Anda sudah kembali seperti semula.')
  expect(await worldSig(page)).toBe(sig)
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(8)

  // Ulangi: a second clean run starts from the beginning; Ambil alih gives the sandbox back
  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe(`start:${STORY_ID}`)
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use(PHONE375)
  test(`${SLUG} story · full run on the phone layout (EN, Padang), 0 fallbacks, sandbox unchanged`, async ({ page, errors }) => {
    await noAutoplay(page)
    await openDemo(page, SLUG, { lang: 'en', extra: 'region=padang' })
    await closeGuide(page)
    await attach(page)
    const sig = await worldSig(page)
    await play(page)
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText('Story finished. Your sandbox is back as you left it.')
    expect(await worldSig(page)).toBe(sig)
    expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('padang')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.locator('.dk-story-ctrl button').last().click()
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test(`${SLUG} story · ?cerita=1 starts it (Bandung, ID); Ambil alih midway restores the sandbox`, async ({ page, errors }) => {
  await noAutoplay(page)
  await openDemo(page, SLUG, { extra: 'region=bandung' })
  await closeGuide(page)
  // no attach() here: the story attaches its ecosystems itself before its snapshot (the reload is a fresh page)
  const sig = await worldSig(page)
  await page.goto(page.url() + '&cerita=1')
  await expect(page.locator('.dk-story')).toBeVisible({ timeout: 30_000 })
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 30_000 }).toBe('playing')
  await setRate(page, 3)
  await expect.poll(async () => (await probe(page))?.step ?? 0, { timeout: 60_000 }).toBeGreaterThanOrEqual(8)
  expect((await probe(page))!.fallbacks).toBe(0)
  await page.locator('[data-story="takeover"]').click()
  await expectRestoredToSnapshot(page, sig)
  expect(await page.evaluate(() => new URL(location.href).searchParams.get('cerita'))).toBeNull()
  expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('bandung')
  expect(errors.filter(notNoise)).toEqual([])
})

test(`${SLUG} · the review queue after a bank import hands over to Jurnal (onReview)`, async ({ page, errors }) => {
  await noAutoplay(page)
  await openDemo(page, SLUG)
  await closeGuide(page)
  await page.locator('[data-doc="pb-mutasi"]').click()
  await page.locator('[data-pb="import"]').click()
  await page.locator('[data-pb="review-open"]').click()
  await page.locator('[data-pb="approve-all"]').click()
  await page.locator('[data-pb="review-done"]').click()
  await expect(page.locator('.dk-pb-tabs [role="tab"][aria-selected="true"]')).toHaveText(/Jurnal/)
  await expect(page.locator('.dk-pb-journal')).toBeVisible()
  expect(await page.evaluate(() => new URL(location.href).searchParams.get('tab'))).toBe('jurnal')
  expect(errors.filter(notNoise)).toEqual([])
})
