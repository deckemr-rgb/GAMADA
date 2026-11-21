/**
 * Tahap 13 · Sapa Warga §8.1 realism (docs/build/tahap13-contract.md, lane B): the citizen's flood report as a messenger
 * conversation and its chain.
 *  - messenger look: agency header "via WhatsApp" (no WhatsApp logo), time + ticks under each bubble;
 *  - citizen sends: evidence photo (SimPhoto: SIMULASI + label chip, EXIF-style time · place chip; SVG scene until the
 *    realistic file exists), the shared location as a pin on the real region map, the world complaint carries a PhotoRef;
 *  - system replies: ticket card + AI classification (category, level, kecamatan/desa), forwarded to the agency,
 *    field crew with ETA + route on the phone and the console, the "after" photo (Ticket.afterPhoto) + rating;
 *  - chain: the photo is evidence in Siaga Wilayah (picked report), Meja Pimpinan (cluster drill-down) and Radar Isu
 *    (comparison next to the calm dam);
 *  - per region: the photo ref and the voice note follow the region (Bandung: Basa Sunda, Padang: Baso Minang); EN; 390 px.
 */
import { test, expect } from '../fixtures'
import { PHONE, W, notNoise, openDemo, spaGo, waitWorld } from '../tahap2/helpers'

test.describe.configure({ timeout: 150_000 })

type Cmp = { id: string; ticketId: string; code: string; photo: unknown; coord: [number, number] }
const sitiPhotoComplaint = `(() => { const p = s.meta.personas.siti; const c = s.complaints.ids.map((i) => s.complaints.byId[i]).find((x) => x.citizenId === p && x.channel === 'wa' && x.photo); return c ? { id: c.id, ticketId: c.ticketId, code: c.code, photo: c.photo, coord: c.coord } : null })()`

async function sendFloodPhoto(page: import('@playwright/test').Page): Promise<Cmp> {
  await page.locator('[data-sw="quick-photo"]').click()
  await page.locator('[data-sw="send"]').click()
  await expect.poll(() => W<Cmp | null>(page, sitiPhotoComplaint), { timeout: 15_000 }).not.toBeNull()
  return (await W<Cmp>(page, sitiPhotoComplaint))!
}

test('Sapa Warga realism · flood photo → ticket → crew → after photo → chain (1440, ID, Bojonegoro)', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga')
  const phone = page.locator('.dk-sw-phone').first()

  // messenger header: agency account, "via WhatsApp" as text only, generic verified mark, no WhatsApp logo anywhere
  await expect(phone.locator('.dk-sw-ph-head')).toContainText('via WhatsApp')
  await expect(phone.locator('.dk-sw-ph-head .dk-sw-tick')).toBeVisible()
  expect(await page.locator('img[src*="whatsapp" i], img[alt*="whatsapp" i], [class*="whatsapp" i]').count()).toBe(0)

  const c = await sendFloodPhoto(page)
  // the world complaint carries a PhotoRef (manifest id per region + SVG scene + EXIF minute + coord)
  expect(c.photo).toMatchObject({ id: 'sw-genangan-bojonegoro', scene: 'genangan' })
  expect(typeof (c.photo as { takenAt?: number }).takenAt).toBe('number')

  // the photo bubble: SimPhoto with the SIMULASI + label chips and the EXIF-style chip (time · place)
  const photo = phone.locator('[data-sw="photo-bubble"] .dk-simphoto').last()
  await expect(photo).toBeVisible({ timeout: 10_000 })
  await expect(photo.locator('.dk-simphoto-chip.is-sim')).toHaveText('SIMULASI')
  await expect(photo.locator('.dk-simphoto-chip').nth(1)).toHaveText(/Ilustrasi/)
  await expect(photo.locator('.dk-simphoto-exif')).toContainText(/\d{2}\.\d{2} · .+/)
  // the image or its SVG fallback fills the box (no empty frame)
  expect(await photo.locator('img, svg').count()).toBeGreaterThan(0)

  // the shared location: a pin on the real region map (MapLibre), same point as the complaint
  const pin = phone.locator('[data-sw="loc-pin"]').last()
  await expect(pin).toBeVisible()
  await expect(pin.locator('.dk-map')).toBeAttached({ timeout: 15_000 })
  await expect(phone.locator('.dk-sw-loc em').last()).toContainText(c.coord[1].toFixed(4))

  // the system reply: ticket card + AI classification
  const card = phone.locator('[data-sw="ticket-card"]').last()
  await expect(card).toBeVisible({ timeout: 15_000 })
  await expect(card).toContainText(c.code)
  const cls = card.locator('[data-sw="ai-class"]')
  await expect(cls).toContainText('Klasifikasi AI')
  await expect(cls).toContainText(/Banjir/)
  await expect(cls).toContainText('Tingkat Tinggi')
  await expect(cls).toContainText('Kec.')

  // time under each bubble, ticks read once answered
  await expect(phone.locator('.dk-sw-row.is-me .dk-chat-meta time').last()).toHaveText(/^\d{2}\.\d{2}$/)
  await expect(phone.locator('.dk-sw-row.is-me .dk-chat-tick.is-read').first()).toBeAttached({ timeout: 10_000 })
  await expect(phone.locator('.dk-sw-row.is-ai .dk-chat-meta time').last()).toHaveText(/^\d{2}\.\d{2}$/)

  // officer: verify → forward → the field crew appears on the citizen phone (ETA + route) and in the console
  await page.locator('.dk-sw-console .dk-seg button').first().click()
  await page.locator(`.dk-sw-console .dk-inbox-li[data-id="${c.ticketId}"] button`).click()
  await expect(page.locator('.dk-sw-detail')).toBeVisible()
  await expect(page.locator('.dk-sw-detail [data-sw="photo-before"] .dk-simphoto')).toBeVisible()
  await page.locator('[data-sw="verify"]').click()
  await page.locator('[data-sw="forward"]').click()
  await expect(cls).toContainText(/Diteruskan ke/, { timeout: 10_000 })
  const crew = phone.locator('[data-sw="officer-eta"]')
  await expect(crew).toBeVisible({ timeout: 10_000 })
  await expect(crew).toHaveAttribute('data-phase', /menuju|tiba/)
  await expect(crew).toContainText('Petugas lapangan')
  await expect(crew).toContainText(/km dari posko/)
  await expect(crew.locator('.dk-map')).toBeAttached({ timeout: 15_000 })
  await expect(page.locator('[data-sw="officer-route"]')).toContainText(/Petugas/)

  await page.locator('[data-sw="process"]').click()
  await expect(crew).toHaveAttribute('data-phase', 'menangani', { timeout: 10_000 })

  // after photo (Ticket.afterPhoto) → the citizen sees it with the rating request
  await page.locator('[data-sw="after-photo"]').click()
  await expect(page.locator('.dk-sw-detail [data-sw="photo-after"] .dk-simphoto')).toBeVisible()
  await page.locator('[data-sw="finish"]').click()
  await expect.poll(() => W<string | null>(page, `s.tickets.byId['${c.ticketId}'].afterPhoto?.id ?? null`)).toBe('sw-surut-bojonegoro')
  const after = phone.locator('[data-sw="after-bubble"]')
  await expect(after).toBeVisible({ timeout: 10_000 })
  await expect(after.locator('.dk-simphoto-chip.is-sim')).toHaveText('SIMULASI')
  await expect(after.locator('.dk-simphoto-exif')).toBeVisible()
  await expect(crew).toHaveCount(0)
  // the drawer goes first (its scrim covers the phone below 1280 px of free width), then the citizen rates
  await page.keyboard.press('Escape')
  await expect(page.locator('.dk-sw-detail')).toHaveCount(0)
  await phone.locator('[data-sw="rate-5"]').last().click()
  await expect.poll(() => W<number | null>(page, `s.tickets.byId['${c.ticketId}'].rating`)).toBe(5)

  // a cluster for the drill-down: neighbours report the same flood (half of them with photos)
  await page.locator('[data-sw-view="cluster"], .dk-sw-console .dk-seg button').last().click()
  for (let i = 0; i < 6 && (await W<number>(page, 's.clusters.ids.length')) === 0; i++) {
    const n = page.locator('[data-sw="neighbour"]')
    if (await n.isVisible().catch(() => false)) await n.click()
    await page.waitForTimeout(500)
  }
  await expect.poll(() => W<number>(page, 's.clusters.ids.length'), { timeout: 10_000 }).toBeGreaterThan(0)
  const clusterId = await W<string>(page, 's.clusters.ids[0]')

  // chain 1 · Siaga Wilayah: the report is marked "berfoto" and the picked report shows the photo
  await spaGo(page, '/demo/siaga-wilayah?off=preloader&e2e=1')
  await waitWorld(page)
  await expect(page.locator('.dk-sg').first()).toBeVisible({ timeout: 20_000 })
  const row = page.locator(`.dk-sg-reports li[data-id="${c.id}"]`)
  if (!(await row.isVisible().catch(() => false))) await page.getByRole('tab', { name: /Peringatan|Alerts/ }).first().click().catch(() => undefined)
  await expect(row).toBeVisible({ timeout: 10_000 })
  await expect(row.locator('[data-sg-photo]')).toBeVisible()
  await row.locator('button').click()
  await expect(page.locator(`.dk-sg-picked [data-evidence="${c.id}"] .dk-simphoto`)).toBeVisible({ timeout: 10_000 })

  // chain 2 · Meja Pimpinan: arriving with the cluster opens its photo evidence (drill-down)
  await spaGo(page, `/demo/meja-pimpinan?off=preloader&e2e=1&focus=${clusterId}`)
  await waitWorld(page)
  const ev = page.locator(`.dk-mp-evidence [data-evidence-cluster="${clusterId}"]`)
  await expect(ev).toBeVisible({ timeout: 20_000 })
  await expect(ev.locator('.dk-simphoto').first()).toBeVisible()
  await expect(ev.locator('a.dk-ev-link')).toHaveAttribute('href', /sapa-warga/)
  await ev.getByRole('button', { name: /Tutup bukti foto/ }).click()
  await expect(ev).toHaveCount(0)

  // chain 3 · Radar Isu: the dam rumour; the citizen photo sits next to the calm dam as comparison evidence
  await spaGo(page, '/demo/radar-isu?off=preloader&e2e=1')
  await waitWorld(page)
  await page.locator('.dk-ri-hoax-cta').click()
  await expect(page.locator('.dk-ri-hoax.is-active')).toBeVisible({ timeout: 15_000 })
  const cmp = page.locator('[data-evidence-compare]').first()
  await expect(cmp).toBeVisible({ timeout: 10_000 })
  expect(await cmp.locator('.dk-simphoto').count()).toBeGreaterThanOrEqual(2)
  await expect(cmp).toContainText('Bukti pembanding')

  expect(errors.filter(notNoise)).toEqual([])
})

for (const r of [
  { region: 'bandung', lang: 'su', name: /Sunda/ },
  { region: 'padang', lang: 'min', name: /Minang/ },
] as const)
  test(`Sapa Warga realism · ${r.region}: regional photo ref + voice note transcript and translation`, async ({ page, errors }) => {
    await openDemo(page, 'sapa-warga', { extra: `region=${r.region}` })
    const phone = page.locator('.dk-sw-phone').first()
    // the voice note in the region's language: badge, automatic transcript, translation
    await page.locator('[data-sw="quick-voice"]').click()
    const sample = page.locator('[data-sw="voice-sample"], [data-sw="voice-skip"]').first()
    if (await sample.isVisible({ timeout: 3_000 }).catch(() => false)) await sample.click()
    const voice = phone.locator('.dk-sw-voice').last()
    await expect(voice).toBeVisible({ timeout: 15_000 })
    await expect(voice.locator('.dk-sw-badge')).toContainText(r.name)
    await expect(voice.locator('.dk-sw-tlabel')).toHaveText('Transkrip otomatis')
    await expect(voice.locator('.dk-sw-trans')).toContainText('Terjemahan')
    expect(await W<string>(page, `s.complaints.byId[s.complaints.ids[0]].lang`)).toBe(r.lang)
    // the flood photo carries the region's ref
    const c = await sendFloodPhoto(page)
    expect((c.photo as { id: string }).id).toBe(`sw-genangan-${r.region}`)
    await expect(phone.locator('[data-sw="photo-bubble"] .dk-simphoto').last()).toBeVisible()
    expect(errors.filter(notNoise)).toEqual([])
  })

test('Sapa Warga realism · EN labels (1440)', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga', { lang: 'en' })
  const phone = page.locator('.dk-sw-phone').first()
  await expect(phone.locator('.dk-sw-ph-head')).toContainText('via WhatsApp')
  await sendFloodPhoto(page)
  const cls = phone.locator('[data-sw="ai-class"]').last()
  await expect(cls).toContainText('AI classification', { timeout: 15_000 })
  await expect(cls).toContainText('High level')
  await expect(phone.locator('[data-sw="photo-bubble"] .dk-simphoto-chip').nth(1)).toHaveText(/illustration/i)
  await expect(phone.locator('.dk-sw-row.is-me .dk-chat-meta time').last()).toHaveText(/^\d{2}:\d{2}$/)
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('390 px', () => {
  test.use(PHONE)
  test('Sapa Warga realism · phone layout: photo + pin fit, no horizontal scroll', async ({ page, errors }) => {
    await openDemo(page, 'sapa-warga')
    await sendFloodPhoto(page)
    const phone = page.locator('.dk-sw-phone').first()
    const photo = phone.locator('[data-sw="photo-bubble"] .dk-simphoto').last()
    await expect(photo).toBeVisible({ timeout: 10_000 })
    await expect(phone.locator('[data-sw="loc-pin"]').last()).toBeVisible()
    const box = await photo.boundingBox()
    expect(box!.width).toBeLessThanOrEqual(260)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})
