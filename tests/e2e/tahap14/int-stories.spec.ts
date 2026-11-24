/**
 * Tahap 14 · integrator: the Sapa Warga and Radar Isu stories (Mode Cerita, Tahap 13) in the Provinsi DIY pack. Meja
 * Pimpinan and Siaga Wilayah run in d-provinsi.spec.ts. Each plays the whole story (rate 3, e2e only) with 0 fallbacks,
 * shows the simulation chip on its photo card, keeps `?region=diy`, never names the Governor except as the desk a
 * summary is sent to, and gives the visitor's world back unchanged.
 */
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig } from '../tahap13/helpers'

test.describe.configure({ timeout: 300_000 })

const DONE = { id: 'Cerita selesai. Sandbox Anda sudah kembali seperti semula.', en: 'Story finished. Your sandbox is back as you left it.' }

for (const [slug, dur, lang] of [['sapa-warga', 90, 'id'], ['radar-isu', 85, 'en']] as const) {
  test(`${slug} story · DIY · ${lang.toUpperCase()}: full run, 0 fallbacks, SIMULASI photo, sandbox unchanged`, async ({ page, errors }) => {
    await openDemo(page, slug, { lang, extra: 'region=diy' })
    await closeGuide(page)
    expect(await page.evaluate(() => (window as unknown as { __gamada: { world: { get(): { regionId: string } } } }).__gamada.world.get().regionId)).toBe('diy')
    const sig = await worldSig(page)
    await play(page)
    await setRate(page, 3)
    await expect(page.locator('.dk-story-media .dk-simphoto').first()).toBeVisible({ timeout: 90_000 })
    await expect(page.locator('.dk-story-media').first()).toContainText(lang === 'en' ? 'SIMULATION' : 'SIMULASI')
    const t0 = Date.now()
    await expect.poll(async () => (await probe(page))?.phase, { timeout: 2 * dur * 1000, intervals: [500] }).toBe('done')
    expect(Date.now() - t0).toBeLessThanOrEqual(2 * dur * 1000)
    const p = (await probe(page))!
    expect(p.log.filter((l) => l.startsWith('fallback:'))).toEqual([])
    expect(p.fallbacks).toBe(0)
    expect(p.log.at(-1)).toBe('end:done')
    expect(p.listeners).toBe(0)
    await expect(page.locator('.dk-story-status')).toHaveText(DONE[lang])
    // the story text: the Governor only as the desk ("meja Gubernur" / "Governor's desk"), never Sultan
    const text = (await page.locator('.dk-story').first().innerText()).replace(/meja Gubernur|Governor[’']s desk/g, '')
    expect(text).not.toMatch(/Gubernur|Governor|Sultan/)
    expect(await worldSig(page)).toBe(sig)
    expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('diy')
    expect(errors.filter(notNoise)).toEqual([])
  })
}
