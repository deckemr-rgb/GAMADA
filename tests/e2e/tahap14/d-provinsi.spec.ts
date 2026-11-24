/**
 * Tahap 14 · lane D (docs/build/tahap14-contract.md §7): the province UX of Meja Pimpinan and Siaga Wilayah.
 *  - Meja Pimpinan in DIY: the kabupaten/kota summary (lazy chunk) with its drill-down (unit words and head titles from
 *    region/gov.ts, the map frames the kabupaten), the briefing prepared for the Sekda DIY and sent only "ke meja
 *    Gubernur" (honesty: the Governor's title appears nowhere else), provincial vs kabupaten/kota routing in the
 *    instruction dialog; the old regions keep their head (Bupati / Wali Kota) and never load the province chunk.
 *  - Siaga Wilayah in DIY: the lahar-dingin card (Gendol, Boyong, Code from the pack), the corridor layer switch, the
 *    warning in Javanese krama / ngoko ("contoh"), Indonesian and English, handed to the early-warning dialog; lahar
 *    warnings (Alert kind 'banjir', variant 'lahar') carry the "Lahar dingin" mark; other regions show no lahar card.
 *  - Both stories still run end to end in DIY (0 fallbacks, sandbox unchanged).
 */
import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, notNoise, openDemo } from '../tahap2/helpers'
import { play, probe, setRate, worldSig } from '../tahap13/helpers'

/* eslint-disable @typescript-eslint/no-explicit-any */
type G = any

test.describe.configure({ timeout: 120_000 })

interface Kab { id: string; name: string; shortName: string; kind: 'kabupaten' | 'kota' }
const DIY = JSON.parse(readFileSync('src/demo-kit/region/packs/diy/pack.json', 'utf8')) as {
  kabupaten: Kab[]
  rivers: { id: string; name: string }[]
  scenario: { lahar: { riverIds: string[]; volcanoLandmarkId: string } }
  landmarks: { id: string; name: string }[]
}
const RIVER = (id: string) => DIY.rivers.find((r) => r.id === id)!.name

/** every "Gubernur" / "Governor" in a text is the destination of a summary, nothing else (contract §5) */
function governorOnlyAsDesk(text: string): string[] {
  const bad: string[] = []
  for (const m of text.matchAll(/Gubernur|Governor|Sultan/g)) {
    const before = text.slice(Math.max(0, m.index! - 12), m.index!)
    if (!/meja $|the $/.test(before)) bad.push(text.slice(Math.max(0, m.index! - 40), m.index! + 20))
  }
  return bad
}

const mapState = (page: Page) => page.locator('.dk-mp-mapview, .dk-sg-mapview').first()

test('Meja Pimpinan · DIY (ID): province summary of the 5 kabupaten/kota, drill-down with local unit words, briefing for the Sekda, sent to the Governor\'s desk only', async ({ page, errors }) => {
  await openDemo(page, 'meja-pimpinan', { extra: 'region=diy' })
  await closeGuide(page)
  const prov = page.locator('[data-mpv="province"]')
  await expect(prov).toBeVisible({ timeout: 15_000 })
  await expect(prov.locator('[data-kab]')).toHaveCount(DIY.kabupaten.length)
  await expect(page.locator('.dk-mp-sub')).toContainText('untuk Sekda DIY')
  await expect(page.locator('.dk-mp-sub')).not.toContainText('Bupati')
  await expect(prov.locator('[data-mpv="desk"]')).toContainText('Dikirim ke meja Gubernur')

  // drill-down: a kabupaten (Kapanewon, Pemkab, Bupati)
  await prov.locator('[data-kab="sleman"]').click()
  const drill = page.locator('[data-mpv="drill"]')
  await expect(drill).toHaveAttribute('data-kab', 'sleman')
  await expect(drill).toContainText('Kabupaten Sleman')
  await expect(drill).toContainText('Pemkab Sleman · Bupati')
  await expect(drill).toContainText(/kapanewon/i)
  await expect(drill).toContainText('Dinas PUPESDM DIY')
  await expect(drill).toContainText('Disdukcapil & DPMPTSP Pemkab Sleman')
  const unit = drill.locator('[data-kec]').first()
  if (await unit.count()) {
    await expect(unit).toContainText(/^Kapanewon /)
    await unit.click()
  }
  // back, then the city (Kemantren, Pemkot, Wali Kota)
  await page.locator('.dk-mpv-back').click()
  await expect(prov.locator('[data-kab]')).toHaveCount(DIY.kabupaten.length)
  await prov.locator('[data-kab="yogyakarta"]').click()
  await expect(drill).toContainText('Kota Yogyakarta')
  await expect(drill).toContainText('Pemkot Yogyakarta · Wali Kota')
  await expect(drill).toContainText(/kemantren/i)
  await expect(drill).toContainText('mantri pamong praja')

  // compose the briefing: the desk line follows it; the Governor is never named, quoted or greeted
  await page.locator('[data-mp="compose"]').click()
  await expect(prov.locator('[data-mpv="desk"]')).toContainText(/Briefing \d\d\.\d\d untuk Sekda DIY · dikirim ke meja Gubernur/, { timeout: 15_000 })
  expect(governorOnlyAsDesk(await page.locator('.dk-mp').innerText())).toEqual([])
  // fold to a chip and back
  await prov.getByRole('button', { name: 'Ringkas' }).click()
  await page.locator('[data-mpv="unfold"]').click()
  await expect(prov).toBeVisible()
  await expect(mapState(page)).toBeVisible()
  expect(errors.filter(notNoise)).toEqual([])
})

test('Meja Pimpinan · DIY (EN): Special Region of Yogyakarta, the DIY Regional Secretary, "Sent to the Governor\'s desk"; instruction routing tags regency/city units', async ({ page, errors }) => {
  await openDemo(page, 'meja-pimpinan', { lang: 'en', extra: 'region=diy' })
  await closeGuide(page)
  await expect(page.locator('.dk-mp-eyebrow')).toContainText('Special Region of Yogyakarta')
  await expect(page.locator('.dk-mp-sub')).toContainText('for the DIY Regional Secretary')
  const prov = page.locator('[data-mpv="province"]')
  await expect(prov.locator('[data-mpv="desk"]')).toContainText("Sent to the Governor's desk")
  await prov.locator('[data-kab="kulon-progo"]').click()
  await expect(page.locator('[data-mpv="drill"]')).toContainText('Kulon Progo Regency')
  await expect(page.locator('[data-mpv="drill"]')).toContainText('Kulon Progo Regency Government · Regent')

  await page.locator('[data-mp="instruct"]').click()
  const dlg = page.getByRole('dialog')
  await expect(dlg).toBeVisible({ timeout: 15_000 })
  await expect(dlg.locator('[data-mp="prov-route"]')).toContainText('DIY Regional Government agencies handle provincial matters')
  await expect(dlg.getByText('regency/city').first()).toBeVisible()
  expect(governorOnlyAsDesk(await page.locator('.dk-mp').innerText())).toEqual([])
  expect(errors.filter(notNoise)).toEqual([])
})

for (const [region, head] of [['bojonegoro', 'untuk Bupati'], ['bandung', 'untuk Wali Kota'], ['padang', 'untuk Wali Kota']] as const) {
  test(`Meja Pimpinan · ${region}: the head stays "${head}", no province summary, no Governor anywhere`, async ({ page, errors }) => {
    const chunks: string[] = []
    page.on('request', (r) => chunks.push(r.url()))
    await openDemo(page, 'meja-pimpinan', { extra: `region=${region}` })
    await closeGuide(page)
    await expect(page.locator('.dk-mp-sub')).toContainText(head)
    await page.waitForTimeout(1500)
    await expect(page.locator('[data-mpv]')).toHaveCount(0)
    expect(chunks.filter((u) => /\/province[-.]/.test(u))).toEqual([])
    expect(await page.locator('.dk-mp').innerText()).not.toMatch(/Gubernur|Sekda DIY/)
    expect(errors.filter(notNoise)).toEqual([])
  })
}

test('Siaga Wilayah · DIY: lahar card from the pack (Gendol, Boyong, Code, Merapi), corridor switch, warning in krama / ngoko ("contoh") / ID / EN handed to the early warning', async ({ page, errors }) => {
  await openDemo(page, 'siaga-wilayah', { extra: 'region=diy' })
  await closeGuide(page)
  const card = page.locator('[data-sw="lahar"]')
  await expect(card).toBeVisible({ timeout: 15_000 })
  const volcano = DIY.landmarks.find((l) => l.id === DIY.scenario.lahar.volcanoLandmarkId)!.name
  await expect(card.locator('h3')).toContainText(`Lahar dingin · ${volcano}`)
  await expect(card.locator('[data-river]')).toHaveCount(DIY.scenario.lahar.riverIds.length)
  for (const id of DIY.scenario.lahar.riverIds) await expect(card.locator(`[data-river="${id}"]`)).toContainText(RIVER(id))
  await expect(card).toContainText('bukan peta resmi')
  await expect(card).toContainText('simulasi')

  // corridor layer off / on (the store switch, pressed state follows)
  const sw = card.locator('[data-sw="lahar-layer"]')
  await expect(sw).toHaveAttribute('aria-pressed', 'true')
  await sw.click()
  await expect(sw).toHaveAttribute('aria-pressed', 'false')
  await sw.click()
  await expect(sw).toHaveAttribute('aria-pressed', 'true')
  // fly to the first corridor (no error)
  await card.locator(`[data-river="${DIY.scenario.lahar.riverIds[0]}"] button`).click()

  // the four registers: Javanese labelled "contoh"
  await expect(card.locator('[data-msg="jvK"]')).toContainText('contoh')
  await expect(card.locator('[data-msg="jvN"]')).toContainText('contoh')
  await expect(card.locator('[data-sw="lahar-text"]')).toHaveAttribute('lang', 'jv')
  await expect(card.locator('[data-sw="lahar-text"]')).toContainText('lahar adhem')
  await card.locator('[data-msg="idL"]').click()
  await expect(card.locator('[data-sw="lahar-text"]')).toContainText('lahar dingin dapat datang')
  await card.locator('[data-msg="enL"]').click()
  await expect(card.locator('[data-sw="lahar-text"]')).toContainText('cold lahar may arrive')
  await card.locator('[data-msg="jvK"]').click()

  // hand it to the early-warning dialog (BPBD role)
  await card.locator('[data-sw="lahar-use"]').click()
  const dlg = page.getByRole('dialog')
  await expect(dlg).toBeVisible({ timeout: 15_000 })
  await expect(dlg).toContainText('Kapanewon Cangkringan')
  await expect(dlg.locator('.dk-sg-wa-bubble')).toContainText('[SIMULASI DEMO]')
  await dlg.locator('[data-sw="bc-send"]').click()
  await dlg.locator('[data-sw="bc-done"]').click({ timeout: 20_000 })
  const result = await page.evaluate(() => {
    const s = (window as G).__gamada.world.get()
    const alert = s.alerts.byId[s.alerts.ids[0]]
    const root = Object.values(s.auditLog.byId).find((a: G) => a.type === 'flood.alert' && a.entityRefs.includes(`alerts:${alert.id}`)) as G
    return { alert, summary: root.summary.id, reactions: Object.values(s.auditLog.byId).filter((a: G) => a.causeId === root.eventId).length }
  })
  expect(result.alert).toMatchObject({ variant: 'lahar', riverId: 'kali-gendol', kecamatanIds: ['sleman-cangkringan'], broadcast: { channels: ['wa', 'sms'] } })
  expect(result.summary).toContain('Peringatan lahar dingin')
  expect(result.reactions).toBe(0)
  expect(errors.filter(notNoise)).toEqual([])
})

test('Siaga Wilayah · DIY: a lahar warning (flood variant) is marked "Lahar dingin" in the list; plain flood warnings are not', async ({ page, errors }) => {
  await openDemo(page, 'siaga-wilayah', { extra: 'region=diy' })
  await closeGuide(page)
  await expect(page.locator('[data-sw="lahar"]')).toBeVisible({ timeout: 15_000 })
  const river = DIY.scenario.lahar.riverIds[0]!
  await page.evaluate((riverId) => {
    const g = (window as G).__gamada
    const s = g.world.get()
    const kec = s.region.kecamatan.find((k: { id: string }) => k.id.startsWith('sleman-'))?.id ?? s.region.kecamatan[0].id
    g.emit('flood.alert', { level: 2, kecamatanIds: [kec], desaIds: [], riverId, variant: 'lahar', title: { id: 'Peringatan lahar dingin', en: 'Cold lahar warning' } }, 'siaga-wilayah')
    // and a plain flood warning (no variant) on the scenario's flood unit: the list must tell the two apart
    g.emit('flood.alert', { level: 1, kecamatanIds: [s.region.floodKecamatanIds[0]], desaIds: [] }, 'siaga-wilayah')
  }, river)
  await page.evaluate(() => (window as G).__gamada.settled?.())
  const variants = await page.evaluate(() => Object.values((window as G).__gamada.world.get().alerts.byId).filter((a: G) => a.variant === 'lahar' && a.status === 'aktif').length)
  // the UI marks exactly the world's lahar alerts (the world sets `variant` once the lahar scenario is in, lane E)
  await expect(page.locator('.dk-sg-alert[data-variant="lahar"]')).toHaveCount(variants as number)
  await expect(page.locator('.dk-sg-alert:not([data-variant])').first()).toBeVisible()
  if ((variants as number) > 0) {
    await expect(page.locator('.dk-sg-alert[data-variant="lahar"] .dk-sg-lv').first()).toContainText('Lahar dingin')
    await expect(page.locator(`[data-sw="lahar"] [data-river="${river}"]`)).toContainText('Peringatan lahar level 2')
  }
  expect(errors.filter(notNoise)).toEqual([])
})

for (const region of ['bojonegoro', 'bandung', 'padang'] as const) {
  test(`Siaga Wilayah · ${region}: no lahar card, no lahar chunk`, async ({ page, errors }) => {
    const chunks: string[] = []
    page.on('request', (r) => chunks.push(r.url()))
    await openDemo(page, 'siaga-wilayah', { extra: `region=${region}` })
    await closeGuide(page)
    await page.waitForTimeout(1500)
    await expect(page.locator('[data-sw="lahar"]')).toHaveCount(0)
    expect(chunks.filter((u) => /\/lahar[-.]/.test(u))).toEqual([])
    expect(errors.filter(notNoise)).toEqual([])
  })
}

test.describe('stories in DIY', () => {
  test.describe.configure({ timeout: 300_000 })
  for (const [slug, dur] of [['meja-pimpinan', 85], ['siaga-wilayah', 90]] as const) {
    test(`${slug} story · DIY · full run, 0 fallbacks, sandbox unchanged`, async ({ page, errors }) => {
      await openDemo(page, slug, { extra: 'region=diy' })
      await closeGuide(page)
      // the Siaga story's warning loads the Usaha Pintar + Pasar Daerah world modules (as in tahap13/siaga-wilayah-story):
      // load them before the 'before' signature, so it covers the visitor's world, not the platform loading a module
      if (slug === 'siaga-wilayah') {
        await page.evaluate(async () => {
          const g = (window as unknown as { __gamada: { ensure(eco: string): Promise<void>; settled(): Promise<void> } }).__gamada
          await g.ensure('usaha-pintar')
          await g.ensure('pasar-daerah')
          await g.settled()
        })
      }
      const sig = await worldSig(page)
      await play(page)
      await setRate(page, 3)
      await expect.poll(async () => (await probe(page))?.phase, { timeout: 2 * dur * 1000, intervals: [500] }).toBe('done')
      const p = (await probe(page))!
      expect(p.log.filter((l) => l.startsWith('fallback:'))).toEqual([])
      expect(p.fallbacks).toBe(0)
      expect(await worldSig(page)).toBe(sig)
      expect(await page.evaluate(() => new URL(location.href).searchParams.get('region'))).toBe('diy')
      expect(errors.filter(notNoise)).toEqual([])
    })
  }
})
