/**
 * Tahap 16 · DIY leftovers of docs/build/tahap14-laporan.md §8 (lane L1):
 *  - Radar Isu · DIY: the second spec hoax "Merapi erupsi besar, segera mengungsi" appears once the day's hoax is in
 *    play, is set against SIMULATED volcano status and sensor readings (no real agency as the source), and its
 *    clarification preview carries a SIMULASI watermark (ID + EN, 390 px without sideways scroll). Other regions: none.
 *  - Sapa Warga · DIY: Pak Darmo's "Contoh aduan (Basa Jawa)" chip sends the pack's non-flood complaint samples one
 *    per tap, and every one becomes a ticket of its own category with the sample's translation (no chip elsewhere).
 *  - Tour: a chapter's narration never shows a 0 or "…" for a number the stage has not produced yet (Bojonegoro and
 *    DIY, the chapters whose facts used to default to 0), and the numbers are there once the chapter is done.
 */
import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { PHONE, W, closeGuide, openDemo } from '../tahap2/helpers'
import { triggerHoax } from '../tahap11/helpers'

test.describe.configure({ timeout: 150_000 })

test('Radar Isu · DIY: the "Merapi erupsi besar" hoax is rebutted with simulated status/sensor data, SIMULASI preview (ID)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu', { extra: 'region=diy' })
  // not before the day's hoax is in play
  await expect(page.locator('[data-testid="ri-merapi"]')).toHaveCount(0)
  await triggerHoax(page)
  const card = page.locator('[data-testid="ri-merapi"]')
  await expect(card).toBeVisible({ timeout: 15_000 })
  await expect(card).toContainText('“Merapi erupsi besar, segera mengungsi”')
  await expect(card).toContainText('SIMULASI')
  await expect(card).toContainText('@kabar.kilat.88')
  const data = card.locator('[data-testid="ri-merapi-data"]')
  await expect(data).toContainText('(simulasi)')
  await expect(data).toContainText('Siaga (Level III)')
  await expect(data).toContainText('44 mm/jam')
  await expect(card.locator('[data-testid="ri-merapi-verdict"]')).toContainText('Tidak sesuai data')
  await expect(card.locator('[data-testid="ri-merapi-verdict"]')).toContainText('Kali Gendol dan Kali Boyong')
  // a real agency is never the source of the simulated readings (contract §5)
  expect(await card.innerText()).not.toMatch(/BPPTKG|BPBD|Sultan|Gubernur/)
  // the preview: watermark + the clarification text; the copy button works (no dead button)
  await expect(card.locator('[data-testid="ri-merapi-preview"]')).toHaveCount(0)
  await card.locator('[data-testid="ri-merapi-preview-btn"]').click()
  const pv = card.locator('[data-testid="ri-merapi-preview"]')
  await expect(pv).toBeVisible()
  await expect(pv.locator('.dk-ri-merapi-wm')).toHaveText('SIMULASI')
  await expect(pv).toContainText('[HOAKS] Merapi TIDAK erupsi besar')
  await expect(pv).toContainText('Akun demo Humas (fiktif)')
  await card.locator('[data-testid="ri-merapi-copy"]').click()
  await expect(card.locator('[data-testid="ri-merapi-copy"]').or(card.getByText('Salin gagal', { exact: false })).first()).toBeVisible()
  await card.locator('[data-testid="ri-merapi-preview-btn"]').click()
  await expect(pv).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Radar Isu · DIY EN at 390 px: the second hoax card in English, no sideways scroll', async ({ browser }) => {
  const ctx = await browser.newContext(PHONE)
  const page = await ctx.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await openDemo(page, 'radar-isu', { lang: 'en', extra: 'region=diy' })
  await triggerHoax(page)
  const card = page.locator('[data-testid="ri-merapi"]')
  await expect(card).toBeVisible({ timeout: 15_000 })
  await expect(card).toContainText('“Merapi has erupted big, evacuate now”')
  await expect(card).toContainText('SIMULATION')
  await expect(card.locator('[data-testid="ri-merapi-data"]')).toContainText('Alert (Level III)')
  await card.locator('[data-testid="ri-merapi-preview-btn"]').click()
  await expect(card.locator('[data-testid="ri-merapi-preview"]')).toContainText('Merapi has NOT erupted big')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  expect(errors).toEqual([])
  await ctx.close()
})

test('Radar Isu · Bojonegoro: no Merapi card (a pack without lahar rivers)', async ({ page, errors }) => {
  await openDemo(page, 'radar-isu')
  await triggerHoax(page)
  await page.waitForTimeout(1500)
  await expect(page.locator('[data-testid="ri-merapi"]')).toHaveCount(0)
  expect(errors).toEqual([])
})

type Tpl = { id: string; category: string; text: string; translation: { id: string; en: string } }
const DIY = JSON.parse(readFileSync('src/demo-kit/region/packs/diy/pack.json', 'utf8')) as { languages: { samples: { complaintTemplates: Tpl[] } } }
const SAMPLES = DIY.languages.samples.complaintTemplates.filter((t) => t.category !== 'banjir' && t.category !== 'adminduk')

test('Sapa Warga · DIY: every non-flood Basa Jawa sample ("contoh") becomes a ticket of its own category with its translation', async ({ page, errors }) => {
  test.setTimeout(240_000)
  await openDemo(page, 'sapa-warga', { extra: 'region=diy' })
  await closeGuide(page)
  await page.locator('[data-sw="persona-darmo"]').click()
  const chip = page.locator('[data-sw="quick-tpl"]')
  await expect(chip).toHaveText('Contoh aduan (Basa Jawa)')
  expect(SAMPLES.length).toBeGreaterThanOrEqual(8)
  for (const t of SAMPLES) {
    await chip.click()
    await expect
      .poll(() => W<{ category: string; summary?: { id: string } } | null>(page, `(() => { const c = Object.values(s.complaints.byId).find((x) => x.templateId === ${JSON.stringify(t.id)}); return c ? { category: c.category, summary: c.summary } : null })()`), {
        timeout: 20_000,
        message: `sample ${t.id} → ticket`,
      })
      .toMatchObject({ category: t.category })
    const c = await W<{ summary?: { id: string } }>(page, `Object.values(s.complaints.byId).find((x) => x.templateId === ${JSON.stringify(t.id)})`)
    expect(c.summary?.id, `${t.id}: the officer reads the sample's translation`).toContain(t.translation.id.slice(0, 24))
  }
  expect(errors).toEqual([])
})

test('Sapa Warga · Bojonegoro: no sample-complaint chip (DIY only)', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga')
  await closeGuide(page)
  await page.locator('[data-sw="persona-darmo"]').click()
  await expect(page.locator('[data-sw="quick-ktp-rl"], .dk-sw-quick button').first()).toBeVisible()
  await expect(page.locator('[data-sw="quick-tpl"]')).toHaveCount(0)
  expect(errors).toEqual([])
})

/* ------------------------------------------------------------------ tour: no 0 / … before the stage has the number */

/** a standalone 0 (not part of 06.20, 10, 0,5 …) or an unfilled "…" */
const PREMATURE = /(?<![\d.,])0(?![\d.,])|…/
const CHAPTERS = [8, 10, 11, 15, 17, 18, 19]

async function playChapter(page: Page, region: string, n: number): Promise<{ seen: string[]; end: string }> {
  await page.goto(`/tur/${n}?region=${region}&e2e=1&rate=8&off=dubbing`)
  await page.locator('[data-tour-ctl="play-chapter"]').click()
  const seen = new Set<string>()
  const t0 = Date.now()
  for (;;) {
    const txt = await page.locator('.dk-tour-col .dk-tour-narr').first().innerText({ timeout: 2_000 }).catch(() => '')
    if (txt) seen.add(txt)
    const done = await page.evaluate((k) => (window as unknown as { __gamadaTour?: { doneLog: Record<number, boolean> } }).__gamadaTour?.doneLog[k] !== undefined, n)
    if (done || Date.now() - t0 > 150_000) break
    await page.waitForTimeout(150)
  }
  const end = await page.locator('.dk-tour-col .dk-tour-narr').first().innerText()
  return { seen: [...seen], end }
}

for (const region of ['bojonegoro', 'diy'] as const) {
  test(`tour ${region}: chapters ${CHAPTERS.join(', ')} never show a 0 or "…" before the stage has the number`, async ({ page, errors }) => {
    test.setTimeout(600_000)
    for (const n of CHAPTERS) {
      const r = await playChapter(page, region, n)
      for (const txt of r.seen) expect(txt.match(PREMATURE)?.[0], `${region} ch ${n}: ${txt.slice(0, 200)}`).toBeUndefined()
      // once the chapter is done its numbers are in the body
      expect(r.end, `${region} ch ${n} at the end`).toMatch(/[1-9]/)
      expect(r.end).not.toMatch(PREMATURE)
    }
    expect(errors).toEqual([])
  })
}
