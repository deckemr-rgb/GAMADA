/**
 * Tahap 14 (lane E) — the tour "Satu Hari di DIY" (spec §9.3, docs/build/tahap14-contract.md §5/§7): picked in the
 * opener (Bojonegoro stays the default), played start to end at 1440 (ID, then EN: same audit trail = deterministic)
 * and at 390 (EN), every chapter done with 0 fallbacks, no placeholder left, narration numbers = the stage's numbers
 * (ch. 3 briefing "N butir dari P produk", ch. 5 follow-ups never "6 → 0"), the night's lahar warnings named, the
 * summary "Dikirim ke meja Gubernur" and the Governor never named, quoted or greeting. Plus the DIY chapter titles
 * (drawer, cold poster), the site's separate DIY tour card and the narration data (node).
 */
import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import NDIY_ID, { TITLES as TID } from '../../../src/demo-kit/tour/narration.diy.id'
import NDIY_EN, { TITLES as TEN } from '../../../src/demo-kit/tour/narration.diy.en'
import NID from '../../../src/demo-kit/tour/narration.id'

/* eslint-disable @typescript-eslint/no-explicit-any */
type G = any
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } as const
const T = <R>(page: Page, body: string): Promise<R> => page.evaluate(`(async () => { const g = window.__gamadaTour; ${body} })()`) as Promise<R>
const noHScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
const normFp = (text: string) =>
  text
    .split('\n')
    .map((l) => l.split('|').slice(1).join('|').replace(/verifications:VF-E\d+/g, 'verifications:*'))
    .sort()
    .join('\n')

/** per chapter: the narration as it read when the chapter ended (engine fillsLog + the DIY narration), the ch. 3 stage
 * line read at that moment, the ch. 5 follow-up counts seen on screen while it played, the audit trail */
interface Run {
  texts: Record<number, string>
  ch3Stage: string
  ch5Tasks: number[]
  audit: string
}
const fillText = (s: string, f: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_m, k: string) => (f[k] != null && f[k] !== '' ? String(f[k]) : '…'))

async function autoplay(page: Page, lang: 'id' | 'en', phone = false): Promise<Run> {
  await page.goto(`/tur?e2e=1&rate=8${lang === 'en' ? '&lang=en' : ''}`)
  await page.waitForFunction(() => !!(window as G).__gamadaTour, null, { timeout: 30_000 })
  // the default region first; the picker switches to DIY without a navigation and keeps it in the address bar
  await expect(page.locator('h1')).toContainText(lang === 'id' ? 'Satu Hari di Bojonegoro' : 'A Day in Bojonegoro')
  const pick = page.locator('[data-tour-ctl="region"]')
  await expect(pick).toHaveValue('bojonegoro')
  await pick.selectOption('diy')
  await expect(page).toHaveURL(/[?&]region=diy/)
  await expect(page.locator('h1')).toContainText(lang === 'id' ? 'Satu Hari di DIY' : 'A Day in DIY')
  await page.locator('[data-tour-ctl="start"]').click()
  // the narration: the left column at 1440, the bottom sheet on a phone
  const col = phone ? '.dk-tour-sheet' : '.dk-tour-col'
  const ch5Tasks: number[] = []
  const leaks: string[] = []
  let ch3Stage = ''
  let wide = 0
  let last = 0
  const t0 = Date.now()
  for (;;) {
    const s = await T<{ n: number; phase: string } | null>(page, 'return g ? { n: g.state.n, phase: g.state.phase } : null')
    if (s?.phase === 'summary') break
    if (phone && !(await noHScroll(page))) wide++
    if (s?.phase === 'player') {
      if (s.n !== last) {
        last = s.n
        console.log(`${lang}${phone ? ' 390' : ''} ch ${s.n} at ${Math.round((Date.now() - t0) / 1000)} s`)
        await page.waitForTimeout(400)
        const txt = await page.locator(col).first().innerText({ timeout: 1_000 }).catch(() => '')
        if (/\{\w+\}/.test(txt)) leaks.push(`ch ${s.n}: ${txt.match(/\{\w+\}/)![0]}`)
      }
      if (s.n === 3 && !phone && !ch3Stage) {
        // the stage line at the moment chapter 3 ends (the narration's numbers of that moment are in fillsLog[3])
        await page.waitForFunction(() => (window as G).__gamadaTour.doneLog[3] !== undefined, null, { timeout: 60_000, polling: 50 })
        ch3Stage = await page.locator('.dk-mp-meta').first().innerText({ timeout: 2_000 }).catch(() => '')
      }
      if (s.n === 5) {
        const txt5 = await page.locator(col).first().innerText({ timeout: 1_000 }).catch(() => '')
        const m = (lang === 'id' ? /(\d+) tindak lanjut/ : /(\d+) follow-ups/).exec(txt5)
        if (m) ch5Tasks.push(Number(m[1]))
      }
    }
    await page.waitForTimeout(200)
  }
  expect(leaks).toEqual([])
  expect(wide, 'no horizontal scroll during the tour').toBe(0)
  const r = await T<{ done: Record<string, boolean>; fb: string[]; fills: Record<string, Record<string, string | number>> }>(page, 'return { done: { ...g.doneLog }, fb: g.fallbackLog.slice(), fills: JSON.parse(JSON.stringify(g.fillsLog)) }')
  for (let n = 1; n <= 20; n++) expect(r.done[n], `chapter ${n} done`).toBe(true)
  expect(r.fb).toEqual([])
  const N = lang === 'id' ? NDIY_ID : NDIY_EN
  const texts: Record<number, string> = {}
  for (let n = 1; n <= 20; n++) {
    const e = N[n]!
    texts[n] = [e.title, e.body, ...e.happened, ...e.caps].map((x) => fillText(x, r.fills[n] ?? {})).join(' | ')
  }
  const audit = await T<{ text: string }>(page, 'return await g.audit()')
  return { texts, ch3Stage, ch5Tasks, audit: audit.text }
}

function checkTexts(run: Run, lang: 'id' | 'en'): void {
  const all = Object.values(run.texts).join('\n')
  for (const [n, txt] of Object.entries(run.texts)) {
    expect(txt, `ch ${n}: no {placeholder}`).not.toMatch(/\{\w+\}/)
    expect(txt, `ch ${n}: no empty fill (…)`).not.toContain('…')
  }
  // the DIY story: Merapi rain (ch. 1), lahar warnings + the Kali Code flood to Kemantren units (ch. 2), Sermo hoax (ch. 6)
  expect(run.texts[1]).toContain('Merapi')
  expect(run.texts[2]).toMatch(/Kali Gendol/)
  expect(run.texts[2]).toMatch(/Kapanewon (Cangkringan|Pakem)/)
  expect(run.texts[2]).toMatch(/Kemantren/)
  expect(run.texts[2]).toMatch(/Mantri Pamong Praja/i)
  expect(run.texts[2]).not.toMatch(lang === 'id' ? /\bcamat\b|kepala desa/i : /district head|village heads/i)
  expect(run.texts[6]).toContain('Waduk Sermo')
  // the rebuttal is simulated data from the product itself; no real agency is quoted (contract §5)
  expect(run.texts[6]).toContain(lang === 'id' ? '(simulasi)' : '(simulated)')
  expect(run.texts[6]).not.toMatch(/BPBD|BPPTKG|Pemda DIY|DIY Regional Government/)
  // honesty: no Bupati in a province, the Governor only as the summary's desk, never by name
  expect(all).not.toMatch(/Bupati|Regent\b/)
  expect(all).not.toMatch(/Sultan|Hamengku/i)
  for (const m of all.match(/[^\n]{0,24}(Gubernur|Governor)[^\n]{0,8}/g) ?? []) expect(m).toMatch(/meja Gubernur|Governor.s desk/)
  // ch. 3: the briefing numbers in the narration = the ones Meja Pimpinan shows (Tahap 13 persona: "0 butir dari 0 produk")
  if (run.ch3Stage) {
    const re = lang === 'id' ? /(\d+) butir dari (\d+) produk/ : /(\d+) items from (\d+) products/
    const st = re.exec(run.ch3Stage)
    const na = re.exec(run.texts[3] ?? '')
    expect(st, `stage: ${run.ch3Stage}`).toBeTruthy()
    expect(na?.slice(1), 'ch 3 narration = stage').toEqual(st?.slice(1))
    expect(Number(na?.[1])).toBeGreaterThan(0)
  }
  // ch. 5: the follow-up count never drops while the chapter plays ("6 → 0")
  const tasks = Number((lang === 'id' ? /(\d+) tindak lanjut/ : /(\d+) follow-ups/).exec(run.texts[5] ?? '')?.[1] ?? 0)
  expect(tasks, 'ch 5 follow-ups at the end').toBeGreaterThan(0)
  // every count the screen showed while chapter 5 played = the final one (a fast phone run may sample none)
  for (const c of run.ch5Tasks) expect(c, `ch 5 counts ${run.ch5Tasks.join(',')}`).toBe(tasks)
}

test.describe.serial('tour DIY · full autoplay', () => {
  test.describe.configure({ timeout: 480_000 })
  let first: Run | null = null

  test('1440 ID: picker → DIY, 20 chapters done, numbers = stage, lahar, Sermo, meja Gubernur', async ({ page, errors }) => {
    const run = await autoplay(page, 'id')
    checkTexts(run, 'id')
    await expect(page.locator('[data-tour="summary-desk"]')).toContainText('Dikirim ke meja Gubernur')
    await expect(page.locator('h1')).toContainText('Hari ini di DIY')
    const shown = await page.locator('[data-tour="summary-numbers"] .dk-tour-num-v').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-value'))))
    const sum = await T<Record<string, number>>(page, 'return await g.summary()')
    expect(shown).toEqual([sum.complaintsHandled, sum.warningsSent, sum.hoaxesCountered, sum.savingsRp, sum.umkmOrders, sum.pricesStabilised])
    for (const v of shown) expect(v).toBeGreaterThan(0)
    const wa = await page.locator('[data-tour-ctl="wa"]').getAttribute('href')
    expect(decodeURIComponent(wa ?? '')).toContain('Satu Hari di DIY')
    first = run
    expect(errors).toEqual([])
  })

  test('1440 EN: same DIY day, English words, same audit trail as the Indonesian run (deterministic)', async ({ page, errors }) => {
    const run = await autoplay(page, 'en')
    checkTexts(run, 'en')
    await expect(page.locator('[data-tour="summary-desk"]')).toContainText("Sent to the Governor's desk")
    const ID_WORDS = /\b(yang|dan|dengan|dari|untuk|Pukul|berkas|aduan|warga menerima)\b/
    for (let n = 1; n <= 5; n++) expect(run.texts[n], `ch ${n} English`).not.toMatch(ID_WORDS)
    if (first) {
      const a = normFp(first.audit).split('\n')
      const b = normFp(run.audit).split('\n')
      const only = (x: string[], y: string[]) => {
        const m = new Map<string, number>()
        for (const l of y) m.set(l, (m.get(l) ?? 0) + 1)
        return x.filter((l) => {
          const c = m.get(l) ?? 0
          if (c > 0) {
            m.set(l, c - 1)
            return false
          }
          return true
        })
      }
      // the same tolerance as tahap5 test 6: real-time product noise (sales, calls, prices, brand mentions)
      const noise = /^(call\.scored|sale\.created|ledger\.posted|price\.updated|brand\.mentioned)\|/
      expect([...only(a, b), ...only(b, a)].filter((l) => !noise.test(l))).toEqual([])
    }
    expect(errors).toEqual([])
  })

  test('390 EN: the DIY tour on a phone, no horizontal scroll, summary reached', async ({ browser }) => {
    test.setTimeout(900_000)
    const ctx = await browser.newContext(PHONE)
    const page = await ctx.newPage()
    const errors: string[] = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/api/ai/health', (r) => r.fulfill({ json: { ok: true, live: false, mock: false, reason: 'no_api_key' } }))
    await page.route('**/api/radar/health', (r) => r.fulfill({ json: { radar: false, mode: 'off', version: 1, presenter: false, publicCache: false, regions: [], sources: { total: 0, live: 0 }, lastCollectedAt: null, retentionDays: 30, serverTime: new Date().toISOString(), reason: 'serverless' } }))
    const run = await autoplay(page, 'en', true)
    checkTexts(run, 'en')
    await expect(page.locator('[data-tour="summary-desk"]')).toContainText("Sent to the Governor's desk")
    expect(await noHScroll(page)).toBe(true)
    expect(errors).toEqual([])
    await ctx.close()
  })
})

test('tour DIY · cold chapter and drawer use the DIY titles; Bojonegoro keeps its own', async ({ page, errors }) => {
  await page.goto('/tur/6?e2e=1&region=diy')
  await expect(page.locator('#dk-tour-poster-h')).toContainText('Hoaks')
  await expect(page.locator('[data-tour-ctl="to-opener"]')).toContainText('Satu Hari di DIY')
  await page.locator('[data-tour-ctl="to-opener"]').click()
  await expect(page.locator('[data-tour-ctl="region"]')).toHaveValue('diy')
  await page.locator('[data-tour-ctl="pick"]').click()
  await expect(page.locator('.dk-tour-chrow-title').first()).toContainText('Merapi')
  await page.keyboard.press('Escape')
  // back to the default region: the param goes, the shared titles come back
  await page.locator('[data-tour-ctl="region"]').selectOption('bojonegoro')
  await expect(page).not.toHaveURL(/region=/)
  await expect(page.locator('h1')).toContainText('Satu Hari di Bojonegoro')
  await page.locator('[data-tour-ctl="pick"]').click()
  await expect(page.locator('.dk-tour-chrow-title').first()).not.toContainText('Merapi')
  expect(errors).toEqual([])
})

test('tour DIY · the site shows the DIY tour as its own card (ID + EN), the main tour stays Bojonegoro', async ({ page, errors }) => {
  await page.goto('/ekosistem?off=preloader')
  const card = page.locator('section[aria-labelledby="eco-tour-diy"]')
  await expect(card).toContainText('Satu Hari di DIY')
  await expect(card).toContainText('meja Gubernur')
  await expect(page.locator('section[aria-labelledby="eco-tour"] a[href$="/tur"]').first()).toBeVisible()
  await card.locator('a').first().click()
  await expect(page).toHaveURL(/\/tur\?region=diy/)
  await expect(page.locator('h1')).toContainText('Satu Hari di DIY')
  await page.goto('/ekosistem?off=preloader&lang=en')
  await expect(page.locator('section[aria-labelledby="eco-tour-diy"]')).toContainText('A Day in DIY')
  expect(errors).toEqual([])
})

test.describe('tour DIY · narration data (node)', () => {
  test('20 chapters ID + EN, ≤ 60 words, captions match the shared chapters, titles, no Governor quote', () => {
    for (const [N, TT] of [[NDIY_ID, TID], [NDIY_EN, TEN]] as const) {
      for (let n = 1; n <= 20; n++) {
        const e = N[n]
        expect(e, `narration ${n}`).toBeTruthy()
        expect(TT[n], `title ${n}`).toBeTruthy()
        expect(e!.body.split(/\s+/).filter(Boolean).length, `narration ${n} words`).toBeLessThanOrEqual(60)
        // the chapter scripts index captions by position: the DIY narration has the same number per chapter
        expect(e!.caps.length, `chapter ${n} captions`).toBe(NID[n]!.caps.length)
        if (n < 20) expect(e!.happened.length).toBeGreaterThanOrEqual(1)
        expect(e!.happened.length).toBeLessThanOrEqual(3)
        const t = [e!.title, e!.body, ...e!.caps, ...e!.happened, TT[n]!].join(' ')
        expect(t).not.toMatch(/Sultan|Hamengku|Bupati/i)
        for (const m of t.match(/.{0,24}(Gubernur|Governor).{0,8}/g) ?? []) expect(m).toMatch(/meja Gubernur|Governor.s desk/)
      }
    }
  })
})
