/**
 * Tahap 13 · Mode Cerita helpers (contract docs/build/tahap13-contract.md §1.7). `?e2e=1` exposes
 * window.__gamadaStory = { state, log, listeners(), runner } once the player mounted (after the first play).
 */
import type { Page } from '@playwright/test'
import { expect } from '../fixtures'

export interface StoryProbe {
  phase: string
  step: number
  total: number
  fallbacks: number
  rate: number
  voice: boolean
  log: string[]
  listeners: number
}

export async function probe(page: Page): Promise<StoryProbe | null> {
  return page.evaluate(() => {
    const g = (window as unknown as { __gamadaStory?: { state: { phase: string; step: number; total: number; fallbacks: number; rate: number; voice: boolean }; log: string[]; listeners(): number } }).__gamadaStory
    if (!g) return null
    const s = g.state
    return { phase: s.phase, step: s.step, total: s.total, fallbacks: s.fallbacks, rate: s.rate, voice: s.voice, log: [...g.log], listeners: g.listeners() }
  })
}

/** the visitor's world as a comparable signature (seq + table sizes + scope) */
export async function worldSig(page: Page): Promise<string> {
  return page.evaluate(() => {
    const g = (window as unknown as { __gamada: { world: { get(): Record<string, unknown> & { meta: { seq: unknown } }; scope(): string; status(): string } } }).__gamada
    const s = g.world.get()
    const n = (t: unknown) => ((t as { ids?: unknown[] } | undefined)?.ids?.length ?? -1)
    // seq keys sorted: a lazily attached world module adds its counter at a different place in the object, the
    // values are what must match
    const seq = s.meta.seq as Record<string, unknown>
    const sorted = Object.fromEntries(Object.keys(seq).sort().map((k) => [k, seq[k]]))
    return JSON.stringify({ scope: g.world.scope(), status: g.world.status(), seq: sorted, complaints: n(s.complaints), tickets: n(s.tickets), clusters: n(s.clusters), events: (s.events as unknown[] | undefined)?.length ?? -1 })
  })
}

/** start the story from the top-bar button and wait until it plays */
export async function play(page: Page): Promise<void> {
  await page.locator('[data-story="play"]').click()
  await expect(page.locator('.dk-story')).toBeVisible({ timeout: 15_000 })
  await expect.poll(async () => (await probe(page))?.phase, { timeout: 20_000 }).toBe('playing')
}

export async function setRate(page: Page, rate: number): Promise<void> {
  await page.evaluate((r) => (window as unknown as { __gamadaStory: { runner: { setRate(n: number): void } } }).__gamadaStory.runner.setRate(r), rate)
}

/** the player is gone and the visitor's own world is back */
export async function expectRestored(page: Page, sig: string): Promise<void> {
  await expect(page.locator('.dk-story')).toHaveCount(0, { timeout: 20_000 })
  await expect.poll(() => worldSig(page), { timeout: 20_000 }).toBe(sig)
}
