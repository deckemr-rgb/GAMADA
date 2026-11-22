/**
 * Tahap 13 · the Awas Belanja story end to end (contract §1.7, §9.1 #6): from the button (1440, ID) and from
 * ?cerita=1 (375, EN, Padang), 0 fallbacks, the run ends within 2 × duration, the visitor's world is the same before
 * and after, Ulangi plays it again and Ambil alih restores. Plus the realism items: every market median lists five
 * dated sources (the median is the table's market price) and the HPS document scan is read with every number equal to
 * the table. Rate 3 (e2e only).
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { W, closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 240_000 })

const DURATION_S = 80
const ID = 'awas-belanja-pompa'

/**
 * The story's flood warning loads the Usaha Pintar + Pasar Daerah world modules, which attach their seeded extension
 * tables to every world from then on (world/eco.ts), the visitor's included; a visitor who presses the flood
 * shortcut gets the same. Load them before the "before" signature: the comparison still covers every table and event
 * of the visitor's world, but not the platform loading a module.
 */
async function ecoLoaded(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const g = (window as unknown as { __gamada: { ensure(eco: string): Promise<void>; settled(): Promise<void> } }).__gamada
    await g.ensure('usaha-pintar')
    await g.ensure('pasar-daerah')
    await g.settled()
  })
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

test('Awas Belanja story · full run, 0 fallbacks, sandbox unchanged, Ulangi + Ambil alih (1440, ID)', async ({ page, errors }) => {
  await openDemo(page, 'awas-belanja')
  await closeGuide(page)
  await ecoLoaded(page)
  const sig = await worldSig(page)
  await play(page)
  await setRate(page, 3)
  // the HPS document scan shows while the story reads it
  await expect(page.locator('[data-ab="hps-doc-view"] .dk-doc')).toBeVisible({ timeout: 60_000 })
  await runToEnd(page)
  await expect(page.locator('.dk-story-status')).toHaveText('Cerita selesai. Sandbox Anda sudah kembali seperti semula.')
  expect(await worldSig(page)).toBe(sig)
  // the visitor's list is back: no pump package in the visitor's world (it was the story's)
  expect(await W<boolean>(page, `Object.values(s.procurements.byId).some((p) => p.key === 'pompa-darurat')`)).toBe(false)
  expect(await page.locator('.dk-story-full .dk-story-line').count()).toBeGreaterThanOrEqual(9)

  await page.locator('[data-story="replay"]').click()
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect((await probe(page))?.log[0]).toBe(`start:${ID}`)
  await expect.poll(async () => (await probe(page))?.log.some((l) => l === 'run:close-doc'), { timeout: 90_000 }).toBe(true)
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect((await probe(page))?.log.at(-1)).toBe('end:takeover')
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test('Awas Belanja story · ?cerita=1 in Padang (EN): full run on the phone layout, region kept, sandbox back', async ({ page, errors }) => {
    await openDemo(page, 'awas-belanja', { lang: 'en', extra: 'region=padang&cerita=1' })
    await expect(page.locator('.dk-story')).toBeVisible({ timeout: 30_000 })
    await expect.poll(async () => (await probe(page))?.phase, { timeout: 30_000 }).toBe('playing')
    await setRate(page, 3)
    await runToEnd(page)
    await expect(page.locator('.dk-story-status')).toHaveText('Story finished. Your sandbox is back as you left it.')
    await expect.poll(() => worldSig(page), { timeout: 20_000 }).toMatch(/"scope":"default","status":"ready"/)
    expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('padang')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    // the chain toast of the story's memo (→ Katalog Lokal) can sit over the dock on a phone for a few seconds
    // (kit handoff): close with Esc, the dock's keyboard equivalent of ×
    await page.keyboard.press('Escape')
    await expect(page.locator('.dk-story')).toHaveCount(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test('Awas Belanja · market medians with five dated sources; the HPS document reads back the table numbers', async ({ page, errors }) => {
  await openDemo(page, 'awas-belanja')
  await closeGuide(page)
  await page.locator('[data-ab="flood-shortcut"]').first().click()
  await expect(page.locator('.dk-ab-dtitle')).toContainText('Pompa', { timeout: 15_000 })
  const src = page.locator('[data-ab="sources"]')
  await expect(src).toBeVisible()
  const items = await W<number>(page, `Object.values(s.procurements.byId).find((p) => p.key === 'pompa-darurat').items.length`)
  await expect(src.locator('.dk-ab-src-list > li')).toHaveCount(items)
  // the first item is open: 5 dated points + the HPS row, exactly one median, equal to the item's market price
  const first = src.locator('.dk-ab-src-list > li').first()
  await expect(first.locator('.dk-ab-src-pts > li:not(.is-hps)')).toHaveCount(5)
  await expect(first.locator('.dk-ab-src-pts > li.is-med')).toHaveCount(1)
  const market = await W<number>(page, `Object.values(s.procurements.byId).find((p) => p.key === 'pompa-darurat').items[0].marketPrice`)
  const medTxt = (await first.locator('.dk-ab-src-pts > li.is-med .dk-ab-src-p').innerText()).replace(/\D/g, '')
  expect(Number(medTxt.replace(/^0+/, ''))).toBe(market)
  await expect(first).toContainText('2026')

  // the HPS document: read → every unit price + total boxed, the side note matches the header HPS
  // (the header counts up to the package HPS: read it once it has landed on the world's value, not mid-tween)
  const hps = await W<number>(page, `Object.values(s.procurements.byId).find((p) => p.key === 'pompa-darurat').hps`)
  await expect.poll(async () => (await page.locator('[data-ab="head-hps"]').innerText()).replace(/\D/g, ''), { timeout: 10_000 }).toBe(String(hps))
  const head = await page.locator('[data-ab="head-hps"]').innerText()
  await page.locator('[data-ab="hps-doc"]').click()
  await expect(page.locator('[data-ab="hps-doc-view"] .dk-doc-page svg').first()).toContainText('SPESIMEN')
  await expect(page.locator('[data-ab="hps-doc-view"] .dk-doc-page svg').first()).toContainText('SIMULASI')
  await page.locator('[data-ab="hps-doc-read"]').click()
  await expect(page.locator('[data-ab="hps-doc-ok"]')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('[data-ab="hps-doc-ok"]')).toContainText(head.trim())
  await page.locator('.dk-drawer .dk-ov-head .dk-ibtn').click()
  await expect(page.locator('.dk-drawer')).toHaveCount(0)
  expect(errors.filter(notNoise)).toEqual([])
})
