/**
 * Tahap 14 · fix round (verifier findings): DIY honesty and unit words on the screens the first round did not cover.
 *  - Siaga Wilayah DIY: the simulated early warning is never sent in the name of the real BPBD DIY, says "Kemantren /
 *    Kapanewon" (never "Kec."), tells the two "Jetis" apart, names shelters by kalurahan / kelurahan; after the send the
 *    lahar card shows the Kali Code flood warning and the upstream Gendol and Boyong lahar warnings.
 *  - Siaga Wilayah Bojonegoro keeps its BPBD line (old packs unchanged).
 *  - Meja Pimpinan DIY: the leader role reads "Sekda DIY", the AI insight never covers the province panel's buttons,
 *    the Ask chips say "wilayah".
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { closeGuide, openDemo } from '../tahap2/helpers'

/* eslint-disable @typescript-eslint/no-explicit-any */
test.describe.configure({ timeout: 150_000 })

async function forecastAndOpenBroadcast(page: Page): Promise<void> {
  const cta = page.locator('[data-sw="cta"]')
  await cta.click()
  await expect(cta).toHaveText(/peringatan/i, { timeout: 30_000 })
  await expect(cta).toBeEnabled()
  await cta.click()
  await expect(page.locator('[data-sw="bc-send"]')).toBeEnabled({ timeout: 20_000 })
}

test('Siaga Wilayah · DIY: a simulated Code flood broadcast issues the upstream lahar warnings and Geo-AI uses DIY unit words', async ({ page, errors }) => {
  await openDemo(page, 'siaga-wilayah', { extra: 'region=diy' })
  await closeGuide(page)
  await expect(page.locator('.dk-sg-tagline')).not.toContainText(/camat|kades/)
  await forecastAndOpenBroadcast(page)
  const dlg = page.locator('.dk-ov').last()
  const bubble = await dlg.locator('.dk-sg-wa-bubble').innerText()
  expect(bubble).toContain('Tim siaga DIY (simulasi)')
  expect(bubble).not.toMatch(/BPBD (DIY|Daerah Istimewa)/)
  expect(bubble).not.toMatch(/\bKec\.\s/)
  expect(bubble).toMatch(/Kemantren|Kapanewon/)
  expect(bubble).not.toMatch(/Balai Desa/)
  const from = await dlg.locator('.dk-sg-wa-from').innerText()
  expect(from).not.toMatch(/BPBD/)
  const dialogText = await dlg.innerText()
  expect(dialogText).not.toMatch(/\bcamat\b|kepala desa|Sirine desa|Seluruh desa/i)
  // the two "Jetis" (Bantul, Kota Yogyakarta) are never shown bare side by side
  const chips = await dlg.locator('.dk-sg-chips').first().innerText()
  expect((chips.match(/\bJetis\b(?! \()/g) ?? []).length).toBeLessThan(2)

  await page.locator('[data-sw="bc-send"]').click()
  await page.locator('[data-sw="bc-done"]').click({ timeout: 15_000 })
  const titles = await page.evaluate(() => Object.values((window as any).__gamada.world.get().alerts.byId).filter((a: any) => a.kind === 'banjir' && !a.variant).map((a: any) => a.title.id as string))
  expect(titles.length).toBeGreaterThan(0)
  for (const t of titles) expect(t).not.toMatch(/\bKec\.\s/)
  // the lahar card: rain on the Merapi slope from the forecast, and the Kali Code row shows its flood warning
  const card = page.locator('[data-sw="lahar"]')
  await expect(card.locator('[data-sw="lahar-rain"]')).not.toContainText('Belum ada sel hujan')
  await expect(card.locator('[data-river="kali-code"]')).not.toContainText('Tidak ada peringatan')
  await expect(card.locator('[data-river="kali-gendol"]')).toContainText('Peringatan lahar level 3')
  await expect(card.locator('[data-river="kali-boyong"]')).toContainText('Peringatan lahar level 2')

  await page.locator('[data-sw="ask-ai"]').click()
  await page.getByRole('button', { name: 'Bagaimana situasi banjir sekarang?' }).click()
  const answer = page.locator('.dk-sg-ai-msg.is-ai').last()
  await expect(answer).toContainText(/\d+ kalurahan\/kelurahan di \d+ kapanewon\/kemantren/i)
  await page.getByRole('button', { name: 'Wilayah mana yang paling cepat tergenang?' }).click()
  await expect(answer).toContainText(/paling cepat tergenang.*Total \d+ kalurahan\/kelurahan/is)
  await page.keyboard.press('Escape')

  const gendol = page.locator('li[data-variant="lahar"]').filter({ hasText: 'Kali Gendol' })
  await gendol.getByRole('button', { name: 'Siarkan', exact: true }).click()
  const laharDialog = page.getByRole('dialog', { name: 'Kirim peringatan lahar dingin' })
  await expect(laharDialog).toContainText('Kapanewon Cangkringan')
  await laharDialog.locator('[data-sw="bc-send"]').click()
  await page.locator('[data-sw="bc-done"]').click({ timeout: 20_000 })
  await expect(gendol).toHaveCount(1)
  await expect(gendol).toContainText('WA, SMS')
  // the citizen phone message (Sapa Warga) carries the same sender
  const msg = await page.evaluate(() => Object.values((window as any).__gamada.world.get().messages.byId).filter((m: any) => m.kind === 'peringatan').map((m: any) => m.text.id as string))
  for (const m of msg) expect(m).not.toMatch(/BPBD (DIY|Daerah Istimewa)/)
  expect(errors).toEqual([])
})

test('Siaga Wilayah · Bojonegoro keeps its BPBD warning line', async ({ page, errors }) => {
  await openDemo(page, 'siaga-wilayah')
  await closeGuide(page)
  await forecastAndOpenBroadcast(page)
  const bubble = await page.locator('.dk-ov').last().locator('.dk-sg-wa-bubble').innerText()
  expect(bubble).toContain('BPBD Kabupaten Bojonegoro')
  expect(bubble).toContain('Kec. ')
  expect(errors).toEqual([])
})

test('Meja Pimpinan · DIY (1440): leader role reads Sekda DIY, the insight never covers the province panel, Ask chips say wilayah', async ({ page, errors }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openDemo(page, 'meja-pimpinan', { extra: 'region=diy' })
  await closeGuide(page)
  await expect(page.locator('.dk-topbar')).toContainText('Sekda DIY')
  await expect(page.locator('.dk-topbar')).not.toContainText('Kepala Daerah')
  const prov = page.locator('[data-mpv="province"]')
  await expect(prov).toBeVisible({ timeout: 15_000 })
  const hit = (sel: string) =>
    page.evaluate((s) => {
      const el = document.querySelector<HTMLElement>(s)
      if (!el) return 'missing'
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return top && (el === top || el.contains(top)) ? 'ok' : (top?.className?.toString() ?? 'none')
    }, sel)
  await expect.poll(() => hit('.dk-mpv-x')).toBe('ok')
  await prov.locator('[data-kab="sleman"]').click()
  await expect.poll(() => hit('.dk-mpv-back')).toBe('ok')
  await expect(page.locator('.dk-mp-chips').first()).not.toContainText('Kecamatan')
  expect(errors).toEqual([])
})
