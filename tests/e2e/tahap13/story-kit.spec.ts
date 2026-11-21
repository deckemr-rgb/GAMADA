/**
 * Tahap 13 · Mode Cerita kit (contract docs/build/tahap13-contract.md §1): the button exists only for a product with
 * a story.ts and loads nothing of the story before a click; ?cerita=1 starts it; Ambil alih / × stop it and give the
 * visitor's sandbox back (world, phone threads, URL); ID + EN; 375 px; pause freezes the story clock (0 ticker
 * listeners); no console errors.
 */
import { gzipSync } from 'node:zlib'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo, W } from '../tahap2/helpers'
import { play, probe, worldSig, expectRestored } from './helpers'

test.describe.configure({ timeout: 120_000 })

const jsCss = (page: import('@playwright/test').Page) =>
  page.evaluate(() => performance.getEntriesByType('resource').map((r) => new URL(r.name).pathname).filter((p) => /\.(js|css)$/.test(p)))

test('button only where a story exists; nothing of the story loads before the click', async ({ page, errors }) => {
  // since Tahap 13 part 2 every product ships a story.ts; the one top bar without a story is the tour stage
  // (mode="tour"), which must never offer the button
  await page.goto('/tur/2?e2e=1')
  await page.locator('[data-tour-ctl="play-chapter"]').click({ timeout: 30_000 })
  await expect(page.locator('.dk-topbar')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-story="play"]')).toHaveCount(0)
  await openDemo(page, 'meja-pimpinan')
  await expect(page.locator('[data-story="play"]')).toBeVisible()

  // the first load: every JS file and its body (to find the eager story code and to prove the lazy parts stay out)
  const first = new Map<string, Buffer>()
  const onResp = async (r: import('@playwright/test').Response) => {
    const u = new URL(r.url())
    if (u.pathname.endsWith('.js') && r.ok()) first.set(u.pathname, await r.body().catch(() => Buffer.alloc(0)))
  }
  page.on('response', onResp)
  await openDemo(page, 'sapa-warga')
  const btn = page.locator('[data-story="play"]')
  await expect(btn).toBeVisible()
  await expect(btn).toHaveText(/Putar cerita/)
  await page.waitForLoadState('networkidle')
  expect(await page.evaluate(() => 'speechSynthesis' in window && window.speechSynthesis.speaking)).toBe(false)
  expect(await page.evaluate(() => !!(window as unknown as { __gamadaStory?: unknown }).__gamadaStory)).toBe(false)
  const before = new Set(await jsCss(page))
  expect(await page.locator('.dk-story').count()).toBe(0)
  page.off('response', onResp)
  // budget (contract §1.1): the runner / player / strings / scripts are not part of the first load, and the eager
  // button + registry stay small (measured standalone, gzip -9; ≈ 0.8 KB with one story, ~60 B more per story)
  const texts = [...first.entries()].map(([p, b]) => ({ p, t: b.toString('utf8'), gz: gzipSync(b, { level: 9 }).length }))
  for (const lazyMark of ['Transkrip lengkap', 'sapa-warga-banjir', 'gamada:story:voice']) expect(texts.filter((x) => x.t.includes(lazyMark)).map((x) => x.p)).toEqual([])
  // the eager button is in exactly one first-load file: its own small chunk (bounded here) or the shared demo-core
  // group (vite.config.ts; then tools/budget.mjs bounds the whole first load)
  const withButton = texts.filter((x) => x.t.includes('Putar cerita'))
  expect(withButton.map((x) => x.p)).toHaveLength(1)
  const eager = withButton.filter((x) => x.t.length < 4000)
  for (const x of eager) expect(x.gz, `${x.p} (eager story chunk, gzip)`).toBeLessThanOrEqual(900)
  await play(page)
  const added = (await jsCss(page)).filter((p) => !before.has(p))
  // the story script, the runner + player (and its CSS) arrive only now
  expect(added.filter((p) => p.endsWith('.js')).length).toBeGreaterThanOrEqual(2)
  expect(added.some((p) => p.endsWith('.css'))).toBe(true)
  const p = await probe(page)
  expect(p?.log[0]).toBe('start:sapa-warga-banjir')
  expect(p?.voice).toBe(false)
  expect(errors.filter(notNoise)).toEqual([])
})

test('?cerita=1 starts the story; pause freezes it; × restores the sandbox and drops ?cerita', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga', { extra: 'cerita=1' })
  await expect(page.locator('.dk-story')).toBeVisible({ timeout: 15_000 })
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
  expect(await page.evaluate(() => (window as unknown as { __gamada: { world: { scope(): string } } }).__gamada.world.scope())).toBe('story')
  expect((await probe(page))?.listeners).toBe(1)

  // pause: the story clock stops (no ticker listener), the step does not move
  await page.locator('[data-story="toggle"]').click()
  await expect(page.locator('.dk-story')).toHaveAttribute('data-story-phase', 'paused')
  const step = (await probe(page))!.step
  expect((await probe(page))?.listeners).toBe(0)
  await page.waitForTimeout(2500)
  expect((await probe(page))!.step).toBe(step)
  await page.locator('[data-story="toggle"]').click()
  await expect(page.locator('.dk-story')).toHaveAttribute('data-story-phase', 'playing')

  // speed toggle 1× ↔ 1,5×
  await page.locator('[data-story="rate"]').click()
  expect((await probe(page))?.rate).toBe(1.5)
  await expect(page.locator('[data-story="rate"]')).toHaveText('1,5×')

  await page.locator('[data-story="close"]').click()
  await expect(page.locator('.dk-story')).toHaveCount(0, { timeout: 20_000 })
  await expect.poll(() => page.evaluate(() => (window as unknown as { __gamada: { world: { scope(): string; status(): string } } }).__gamada.world.scope())).toBe('default')
  expect(new URL(page.url()).searchParams.get('cerita')).toBeNull()
  expect((await probe(page))?.log.at(-1)).toBe('end:takeover')
  expect((await probe(page))?.listeners).toBe(0)
  await expect(page.locator('[data-story="play"]')).toBeVisible()
  expect(errors.filter(notNoise)).toEqual([])
})

test('Ambil alih mid-story gives back the visitor world, phone thread and URL', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga')
  await closeGuide(page)
  // the visitor's own report first: a ticket in the world + a thread in sessionStorage
  await page.locator('[data-sw="quick-photo"]').click()
  await page.locator('[data-sw="send"]').click()
  await expect.poll(() => W<number>(page, `Object.values(s.complaints.byId).filter((c) => c.citizenId === s.meta.personas.siti).length`), { timeout: 15_000 }).toBe(1)
  const mine = await W<string>(page, `Object.values(s.complaints.byId).find((c) => c.citizenId === s.meta.personas.siti).code`)
  await expect(page.locator('.dk-sw-card.is-ticket').first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(800)
  const convs = await page.evaluate(() => Object.fromEntries(Object.keys(sessionStorage).filter((k) => k.startsWith('gamada:sw-convs:')).map((k) => [k, sessionStorage.getItem(k)])))
  expect(Object.keys(convs).length).toBe(1)
  const url = page.url()
  const sig = await worldSig(page)

  await play(page)
  // the story starts clean: none of the visitor's thread on the story phone
  await expect(page.locator('.dk-sw').getByText(mine)).toHaveCount(0)
  // let it act on the story world (the story's own photo report), then take over
  await expect.poll(() => W<number>(page, `Object.values(s.complaints.byId).filter((c) => c.citizenId === s.meta.personas.siti).length`), { timeout: 30_000 }).toBe(1)
  await expect.poll(() => W<string>(page, `Object.values(s.complaints.byId).find((c) => c.citizenId === s.meta.personas.siti)?.code ?? ''`), { timeout: 30_000 }).not.toBe('')
  await page.locator('[data-story="takeover"]').click()
  await expectRestored(page, sig)
  expect(page.url()).toBe(url)
  await expect(page.locator('.dk-sw').getByText(mine).first()).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(1500)
  const after = await page.evaluate(() => Object.fromEntries(Object.keys(sessionStorage).filter((k) => k.startsWith('gamada:sw-convs:')).map((k) => [k, sessionStorage.getItem(k)])))
  expect(after).toEqual(convs)
  expect((await probe(page))?.log.at(-1)).toBe('end:takeover')
  expect(errors.filter(notNoise)).toEqual([])
})

test('a touch on the demo pauses with the choice; Esc closes and restores (EN)', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga', { lang: 'en' })
  await closeGuide(page)
  const sig = await worldSig(page)
  await expect(page.locator('[data-story="play"]')).toHaveText(/Play story/)
  await play(page)
  await expect(page.locator('.dk-story')).toContainText('Story mode')
  await expect(page.locator('.dk-story-who').first()).toHaveText(/Guide/i)
  await expect(page.locator('.dk-story')).toContainText('All data and photos in this story are simulated.')
  await page.locator('.dk-sw-lead').click()
  await expect(page.locator('.dk-story')).toHaveAttribute('data-story-phase', 'paused')
  await expect(page.locator('.dk-story-status')).toHaveText('Story paused because you touched the demo.')
  await expect(page.locator('[data-story="toggle"]')).toHaveText(/Resume story/)
  await page.keyboard.press('Escape')
  await expectRestored(page, sig)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  test('icon button, dock inside the viewport, no horizontal scroll, Ambil alih restores', async ({ page, errors }) => {
    await openDemo(page, 'sapa-warga')
    await closeGuide(page)
    const sig = await worldSig(page)
    const btn = page.locator('[data-story="play"]')
    await expect(btn).toBeVisible()
    await expect(btn).toHaveAttribute('aria-label', 'Putar cerita')
    await play(page)
    const box = (await page.locator('.dk-story').boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.waitForTimeout(3000)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.locator('[data-story="takeover"]').click()
    await expectRestored(page, sig)
    expect(errors.filter(notNoise)).toEqual([])
  })
})
