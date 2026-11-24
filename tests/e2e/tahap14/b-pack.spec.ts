/**
 * Tahap 14 · lane B (docs/build/tahap14-contract.md §4, §7): the REAL DIY pack (tools/region/build-diy.mjs: HDX COD-AB
 * ID3401–3404 + ID3471, OSM) reaches the browser intact.
 *  - the world of `?region=diy` carries all 78 kapanewon/kemantren with their kalurahan/kelurahan (not the 19-unit stub),
 *    ids prefixed by their kabupaten/kota (bantul-jetis and yogyakarta-jetis side by side);
 *  - Siaga Wilayah frames the pack bbox and the map holds the province geometry (kabupaten, kecamatan, lahar);
 *  - Sapa Warga's sample voice note is one of the "contoh" Basa Jawa templates of the pack, with its translation.
 */
import { readFileSync } from 'node:fs'
import { test, expect } from '../fixtures'
import { notNoise, openDemo } from '../tahap2/helpers'

/* eslint-disable @typescript-eslint/no-explicit-any */
type G = any

test.describe.configure({ timeout: 120_000 })

const PACK = JSON.parse(readFileSync('src/demo-kit/region/packs/diy/pack.json', 'utf8')) as {
  bbox: [number, number, number, number]
  kecamatan: { id: string; desa: unknown[] }[]
  landmarks: { id: string; name: string; kind: string; kecamatanId?: string }[]
  languages: { samples: { complaintTemplates: { lang: string; text: string }[] } }
  sources: { layer: string; license: string }[]
}

test('DIY pack: 78 kapanewon/kemantren and 438 kalurahan/kelurahan from HDX, attributed', async ({ page, errors }) => {
  expect(PACK.kecamatan.length).toBe(78)
  expect(PACK.kecamatan.reduce((a, k) => a + k.desa.length, 0)).toBe(438)
  expect(PACK.sources.find((s) => s.layer === 'kecamatan')?.license).toBe('CC BY-IGO')
  expect(PACK.sources.find((s) => s.layer === 'rivers')?.license).toMatch(/ODbL/)
  expect(PACK.landmarks).toContainEqual(expect.objectContaining({ id: 'jalan-malioboro', name: 'Jalan Malioboro', kind: 'wisata', kecamatanId: expect.stringMatching(/^yogyakarta-/) }))
  await openDemo(page, 'sapa-warga', { extra: 'region=diy' })
  const region = await page.evaluate(() => {
    const r = (window as G).__gamada.world.get().region
    return { id: r.id, kec: r.kecamatan.map((k: { id: string }) => k.id), desa: r.kecamatan.reduce((a: number, k: { desa: unknown[] }) => a + k.desa.length, 0) }
  })
  expect(region.id).toBe('diy')
  expect(region.kec.length).toBe(78)
  expect(region.desa).toBe(438)
  expect(region.kec).toEqual(expect.arrayContaining(['bantul-jetis', 'yogyakarta-jetis', 'yogyakarta-kotagede', 'sleman-cangkringan', 'gunungkidul-wonosari', 'kulon-progo-temon']))
  expect(errors.filter(notNoise)).toEqual([])
})

test('DIY pack: Siaga Wilayah frames the province and the map holds its geometry', async ({ page, errors }) => {
  await openDemo(page, 'siaga-wilayah', { extra: 'region=diy&debug=fps' })
  const b = PACK.bbox
  await expect
    .poll(async () => page.evaluate((bb) => {
      const m = (window as G).__dkMap?.raw?.()
      if (!m) return false
      const c = m.getCenter()
      return c.lng >= bb[0] && c.lng <= bb[2] && c.lat >= bb[1] && c.lat <= bb[3]
    }, b), { timeout: 20_000 })
    .toBe(true)
  await expect.poll(() => page.evaluate(() => {
    const map = (window as G).__dkMap?.raw?.()
    const source = map?.getStyle()?.sources?.['dk-mk-src-landmarks']
    return source?.data?.features?.map((feature: { properties: { id: string } }) => feature.properties.id) ?? []
  })).toContain('jalan-malioboro')
  expect(errors.filter(notNoise)).toEqual([])
})

test('DIY pack: the Sapa Warga sample voice note is a contoh Basa Jawa template with its translation', async ({ page, errors }) => {
  const texts = PACK.languages.samples.complaintTemplates.filter((c) => c.lang === 'jv').map((c) => c.text)
  expect(texts.length).toBeGreaterThanOrEqual(12)
  await openDemo(page, 'sapa-warga', { extra: 'region=diy' })
  await page.locator('[data-sw="quick-voice"]').click()
  const voice = page.locator('.dk-sw-text').filter({ hasText: new RegExp(texts.map((t) => t.slice(0, 24).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')) })
  await expect(voice.first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.dk-sw-trans').first()).toBeVisible({ timeout: 20_000 })
  expect(errors.filter(notNoise)).toEqual([])
})
