/**
 * Tahap 11 helpers (Radar Isu source layer, Pantau Merek sources). Built on the tahap-2 helpers: `openDemo` pauses the
 * world clock, so every number is deterministic; the hoax is triggered by hand and its posts are replayed, then the
 * clock is moved forward explicitly where fact checks / the clarification must be visible.
 *
 * Honesty rules the specs check everywhere (contract docs/build/tahap11-contract.md §5): every simulated link is a
 * fictional `.example` address shown in the in-demo preview with a SIMULASI watermark; nothing navigates, opens a
 * window or requests such an address; no `<a href>` points at a sim URL.
 */
import type { Locator, Page } from '@playwright/test'
import { expect } from '../fixtures'
import { W, settled } from '../tahap2/helpers'

/** a simulated source address: https, host under the reserved .example TLD */
export const SIM_URL = /^https:\/\/[a-z0-9.-]+\.example\//
/** the fictional fact-check organisations' hosts (SIM_FACT_CHECKERS) */
export const FACT_HOST = /^https:\/\/(periksadulu|lumbungcekfakta|wartajernih)\.example\//
export const REGIONS = ['bojonegoro', 'bandung', 'padang', 'diy'] as const

type Clock = { get(): { minutes: number }; setTime(t: number): void }
const clockOf = (page: Page) => page.evaluate(() => (window as unknown as { __gamada: { clock: Clock } }).__gamada.clock.get().minutes)

/** move the (paused) world clock forward by `min` world minutes */
export async function advance(page: Page, min: number): Promise<number> {
  const to = (await clockOf(page)) + min
  await page.evaluate((t) => (window as unknown as { __gamada: { clock: Clock } }).__gamada.clock.setTime(t), to)
  await settled(page)
  return to
}

/** press "Picu hoaks" and wait until the alert is up and every burst post has landed (≥ 8 rumour posts ≤ now) */
export async function triggerHoax(page: Page): Promise<void> {
  await page.locator('.dk-ri-hoax-cta').click()
  await expect(page.locator('.dk-ri-hoax.is-active')).toBeVisible({ timeout: 15_000 })
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const g = (window as unknown as { __gamada: { world: { get(): { mentions: { byId: Record<string, { rumor?: string; at: number }> } } }; clock: Clock } }).__gamada
          const now = g.clock.get().minutes
          return Object.values(g.world.get().mentions.byId).filter((m) => m.rumor && m.at <= now).length
        }),
      { timeout: 20_000 },
    )
    .toBeGreaterThanOrEqual(8)
}

/** "Sumber & kesehatan" on the Live tab: the source overview drawer */
export async function openOverview(page: Page): Promise<Locator> {
  await page.locator('[data-testid="ri-sources"]').click()
  const ov = page.locator('[data-testid="ri-src-overview"]')
  await expect(ov).toBeVisible({ timeout: 15_000 })
  return ov
}

/** "Lihat sumber dan sebaran" on the hoax card: the story view of the narrative */
export async function openHoaxSources(page: Page): Promise<Locator> {
  await page.locator('[data-testid="ri-hoax-sources"]:visible').first().click()
  const st = page.locator('div[data-testid="ri-src-story"]')
  await expect(st).toBeVisible({ timeout: 15_000 })
  return st
}

/** show every row of a source table ("Tampilkan N lagi"), then return its rows */
export async function allRows(table: Locator, prefix: string): Promise<Locator> {
  const more = table.locator('.dk-src-more')
  if ((await more.count()) && /lagi|more/i.test((await more.first().textContent()) ?? '')) await more.first().click()
  return table.locator(`[data-testid="${prefix}-row"]`)
}

/** distinct data-platform values of some rows */
export async function platformsOf(rows: Locator): Promise<string[]> {
  return [...new Set(await rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.platform ?? '')))].filter(Boolean)
}

/**
 * Watch the page for anything that would leave the demo: a popup / new window, a top-level navigation away from the
 * demo, or a request to a simulated address. `check()` asserts none happened.
 */
export function guardSim(page: Page) {
  const popups: string[] = []
  const simRequests: string[] = []
  const navs: string[] = []
  page.on('popup', (p) => popups.push(p.url()))
  page.on('request', (r) => {
    if (/\.example(\/|:|$)/.test(new URL(r.url()).hostname + '/')) simRequests.push(r.url())
  })
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame() && !/\/demo\//.test(f.url())) navs.push(f.url())
  })
  return {
    async check() {
      expect(popups, 'no popup / new window').toEqual([])
      expect(simRequests, 'no request to a simulated address').toEqual([])
      expect(navs, 'never navigates away from the demo').toEqual([])
      expect(await page.locator('a[href*=".example"]').count(), 'no <a href> to a simulated address').toBe(0)
    },
  }
}

/** world minute of a mention / its reach (enrichment never changes either) */
export const mentionAt = (page: Page, id: string) => W<number>(page, `s.mentions.byId[${JSON.stringify(id)}]?.at ?? -1`)
export const mentionReach = (page: Page, id: string) => W<number>(page, `s.mentions.byId[${JSON.stringify(id)}]?.reach ?? -1`)
