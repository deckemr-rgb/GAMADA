/**
 * Tahap 14 · lane C (docs/build/tahap14-contract.md §3, §5, §7): no Bojonegoro hard-code, and the region's own words.
 *  - Cek Berkas and Kenal Mitra in DIY: the document specimens are documents of a DIY kabupaten/kota (Kota Yogyakarta:
 *    PROVINSI DAERAH ISTIMEWA YOGYAKARTA, NIK 34.71.xx, Kemantren / Kelurahan / Lurah), never Bojonegoro or Jawa Timur.
 *  - Sapa Warga in DIY names its units Kemantren / Kapanewon, not "Kec.".
 *  - Naskah Pintar in DIY: the approving head is the Sekda DIY (the Governor is never a signer, honesty rule).
 *  - World texts: no "Pemkab" in a kota (Bandung) or in DIY, no provincial hoax handle, and in DIY no simulated warning
 *    or gauge data put in the name of the real BPBD DIY.
 */
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'

/* eslint-disable @typescript-eslint/no-explicit-any */
type G = any

test.describe.configure({ timeout: 120_000 })

const NOT_SPECIMEN_REGION = /Bojonegoro|BOJONEGORO|Jawa Timur|JAWA TIMUR|Kalitidu|KALITIDU|Trucuk|TRUCUK/

test('Cek Berkas diy: the specimen gallery is a Kota Yogyakarta set (DIY, NIK 34.71, kemantren words)', async ({ page, errors }) => {
  await openDemo(page, 'cek-berkas', { extra: 'region=diy' })
  expect(await page.evaluate(() => (window as G).__gamada.world.get().regionId)).toBe('diy')
  const cb = page.locator('.dk-cb').first()
  await expect(cb).toContainText('PROVINSI DAERAH ISTIMEWA YOGYAKARTA', { timeout: 20_000 })
  await expect(cb).toContainText('KOTA YOGYAKARTA')
  await expect(cb).toContainText(/(?<!\d)3471\d{12}(?!\d)/)
  const text = (await cb.textContent()) ?? ''
  expect(text).not.toMatch(NOT_SPECIMEN_REGION)
  // a document of a DIY unit never says "Kecamatan Jetis" / "Kepala Desa" (Kemantren, Lurah)
  expect(text).not.toMatch(/Kecamatan [A-Z][a-z]|Kec\. [A-Z]|Kepala Desa/)
  expect(errors.filter(notNoise)).toEqual([])
})

test('Cek Berkas dinsos diy: the KK and the house photo follow the region too', async ({ page, errors }) => {
  await openDemo(page, 'cek-berkas', { role: 'dinsos', extra: 'region=diy' })
  // the desk opens on the batch: the specimen gallery is the single-file mode
  await page.locator('.dk-cb').getByText('Satu Berkas', { exact: true }).first().click()
  const cb = page.locator('.dk-cb').first()
  await expect(cb).toContainText('YOGYAKARTA', { timeout: 20_000 })
  const text = (await cb.textContent()) ?? ''
  expect(text).not.toMatch(NOT_SPECIMEN_REGION)
  expect(text).not.toMatch(/PENCATATAN SIPIL KAB\. BOJONEGORO|62152/)
  expect(errors.filter(notNoise)).toEqual([])
})

test('Kenal Mitra diy: the KYC KTP specimen is a DIY card', async ({ page, errors }) => {
  await openDemo(page, 'kenal-mitra', { extra: 'region=diy' })
  await page.evaluate(async () => {
    const g = (window as G).__gamada
    g.clock.setTime(421)
    g.clock.pause()
    await g.settled()
  })
  await closeGuide(page).catch(() => undefined)
  await page.locator('.dk-km-tabs [role=tab][id$="-t-kyc"]').click()
  const view = page.locator('.dk-km-case.is-kyc').first()
  await expect(view).toBeVisible({ timeout: 20_000 })
  await expect(view).toContainText('YOGYAKARTA', { timeout: 20_000 })
  expect((await view.textContent()) ?? '').not.toMatch(NOT_SPECIMEN_REGION)
  expect(errors.filter(notNoise)).toEqual([])
})

test('Sapa Warga diy: units are Kemantren / Kapanewon, never "Kec."', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga', { role: 'petugas', extra: 'region=diy' })
  const canvas = page.locator('.dk-shell-canvas').first()
  await expect.poll(async () => /Kemantren |Kapanewon /.test((await canvas.innerText().catch(() => '')) ?? ''), { timeout: 15_000 }).toBe(true)
  expect(await canvas.innerText()).not.toMatch(/Kec\. (Jetis|Gondokusuman|Danurejan|Gondomanan|Gedongtengen|Depok|Cangkringan|Pakem)\b/)
  expect(errors.filter(notNoise)).toEqual([])
})

test('Naskah Pintar diy: dispositions are approved by the Sekda DIY, never the Governor', async ({ page, errors }) => {
  await openDemo(page, 'naskah-pintar', { extra: 'region=diy' })
  const hint = page.locator('.dk-guide-hint').filter({ hasText: 'Setujui sebagai Sekda' })
  await expect(hint).toContainText('Setujui sebagai Sekda DIY')
  const seen = [await hint.innerText(), await page.locator('.dk-shell-canvas').first().innerText()].join('\n')
  expect(seen).not.toMatch(/Gubernur|Governor|Sultan|Bupati/)
  expect(errors.filter(notNoise)).toEqual([])
})

for (const region of ['bandung', 'diy'] as const) {
  test(`world texts ${region}: no "Pemkab", no provincial hoax handle${region === 'diy' ? ', no simulated data in the name of BPBD DIY' : ''}`, async ({ page, errors }) => {
    await openDemo(page, 'radar-isu', { extra: `region=${region}` })
    // run the morning: the hoax burst starts at 10:00 (world/scenario-texts HOAX_SCENARIO)
    await page.evaluate(async () => {
      const g = (window as G).__gamada
      g.clock.setTime(10 * 60 + 30)
      await g.settled()
    })
    const texts = await page.evaluate(() => {
      const s = (window as G).__gamada.world.get()
      return s.mentions.ids.map((id: string) => s.mentions.byId[id]).map((m: { author: string; text: { id: string; en: string } }) => `${m.author} ${m.text.id} ${m.text.en}`)
    })
    expect(texts.length).toBeGreaterThan(0)
    const all = texts.join('\n')
    expect(all).not.toMatch(/Pemkab|pemkab|jatim/)
    if (region === 'diy') expect(all).not.toMatch(/BPBD DIY|DIY disaster agency/)
    expect(errors.filter(notNoise)).toEqual([])
  })
}
