/**
 * Tahap 13 · the Sapa Warga story across regions, languages and widths (part 1 gate): Bojonegoro / Bandung / Padang,
 * ID and EN, 1440 / 768 / 375. Each case plays the whole story (rate 3, e2e only) with 0 fallbacks, shows the
 * region's own flood photo id in the card, keeps the page free of horizontal scroll and gives the visitor's world
 * back unchanged. The 1440 ID Bojonegoro and 390 EN Bojonegoro runs live in sapa-warga-story.spec.ts.
 */
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig } from './helpers'

test.describe.configure({ timeout: 240_000 })

const DURATION_S = 90
type Case = { region: 'bojonegoro' | 'bandung' | 'padang'; lang: 'id' | 'en'; width: 1440 | 768 | 375 }
const CASES: Case[] = [
  { region: 'bandung', lang: 'id', width: 768 },
  { region: 'padang', lang: 'en', width: 1440 },
  { region: 'bandung', lang: 'en', width: 375 },
  { region: 'padang', lang: 'id', width: 375 },
  { region: 'bojonegoro', lang: 'en', width: 768 },
]

for (const c of CASES) {
  test.describe(`${c.region} ${c.lang} ${c.width}`, () => {
    test.use(c.width === 375 ? { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: c.width, height: c.width === 768 ? 1024 : 900 } })
    test(`Sapa Warga story · ${c.region} · ${c.lang.toUpperCase()} · ${c.width}: full run, regional photo, sandbox unchanged`, async ({ page, errors }) => {
      await openDemo(page, 'sapa-warga', { lang: c.lang, extra: `region=${c.region}` })
      await closeGuide(page)
      const sig = await worldSig(page)
      await play(page)
      await setRate(page, 3)
      // the card shows this region's flood photo (or its SVG fallback) with the simulation chip
      await expect(page.locator('.dk-story-media .dk-simphoto')).toBeVisible({ timeout: 30_000 })
      await expect(page.locator('.dk-story-media')).toContainText(c.lang === 'en' ? 'SIMULATION' : 'SIMULASI')
      await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.dk-story-media img')].map((i) => (i as HTMLImageElement).currentSrc || (i as HTMLImageElement).src).join(' ')), { timeout: 30_000 }).toContain(`-${c.region}-`)
      const t0 = Date.now()
      await expect.poll(async () => (await probe(page))?.phase, { timeout: 2 * DURATION_S * 1000, intervals: [500] }).toBe('done')
      expect(Date.now() - t0).toBeLessThanOrEqual(2 * DURATION_S * 1000)
      const p = (await probe(page))!
      expect(p.log.filter((l) => l.startsWith('fallback:'))).toEqual([])
      expect(p.fallbacks).toBe(0)
      expect(p.log.at(-1)).toBe('end:done')
      expect(p.listeners).toBe(0)
      await expect(page.locator('.dk-story-status')).toHaveText(c.lang === 'id' ? 'Cerita selesai. Sandbox Anda sudah kembali seperti semula.' : 'Story finished. Your sandbox is back as you left it.')
      expect(await worldSig(page)).toBe(sig)
      expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe(c.region)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      expect(errors.filter(notNoise)).toEqual([])
    })
  })
}
