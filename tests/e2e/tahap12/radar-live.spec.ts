/**
 * Tahap 12 · Radar Isu Live, client side (spec §7.3–7.4; contract docs/build/tahap12-contract.md §7). Every collector
 * answer comes from mock-collector.ts (a page.route stand-in): no real network, no real collector.
 * Covered: the frame-bar badge in both states ("Data simulasi" / "Data live · diperbarui N menit lalu", "Data uji"
 * in mock mode, the same text on every live panel); no collector / radar:false / refused → one health probe and nothing else, the live layer
 * never loads; live rows in the SAME Tahap 11 source table, opened through "Buka di situs asli" (a real external link)
 * instead of the SIMULASI preview; one source failing → honest health row, the view keeps running; every source
 * failing or the stream refusing → back to Simulasi with a notice; a live story stays "Perlu verifikasi" until the
 * presenter reviews it against a matching fact check; presenter token (wrong → refused and forgotten, right → search,
 * review), never in a URL; public visitors never search; ID + EN; 375 px; 0 console errors.
 */
import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { notNoise, openDemo } from '../tahap2/helpers'
import { TOKEN, mockCollector, type Call } from './mock-collector'

test.describe.configure({ timeout: 90_000 })

const badge = (page: Page) => page.locator('[data-testid="ri-data-badge"]')
const toggle = (page: Page) => page.locator('[data-testid="ri-live-toggle"]')
const view = (page: Page) => page.locator('[data-testid="ri-live-view"]')
const paths = (calls: Call[]) => calls.map((c) => c.path.replace(/\?.*$/, ''))

/** the lazy live screen chunk (LiveView, which pulls the live client in) requested by the page */
function liveChunks(page: Page): string[] {
  const seen: string[] = []
  page.on('request', (r) => {
    if (/\/assets\/LiveView-[\w-]+\.js$/.test(new URL(r.url()).pathname)) seen.push(r.url())
  })
  return seen
}

async function openLive(page: Page): Promise<void> {
  await expect(toggle(page)).toBeVisible({ timeout: 15_000 })
  await toggle(page).click()
  await expect(view(page)).toBeVisible({ timeout: 15_000 })
  await expect(view(page)).toHaveAttribute('data-status', 'live', { timeout: 15_000 })
}

test.describe('no collector: Simulasi only', () => {
  for (const collector of ['html', 'off', 'down'] as const) {
    test(`collector ${collector}: badge "Data simulasi", one health probe, no live layer`, async ({ page, errors }) => {
      const { calls } = await mockCollector(page, { collector })
      const chunks = liveChunks(page)
      await openDemo(page, 'radar-isu')
      await expect(badge(page)).toHaveAttribute('data-origin', 'sim')
      await expect(badge(page)).toContainText('Data simulasi')
      await expect(page.locator('.dk-ri-live')).toBeVisible()
      await page.waitForTimeout(1500)
      await expect(toggle(page)).toHaveCount(0)
      expect(paths(calls)).toEqual(['/api/radar/health'])
      expect(chunks, 'the live screens are never loaded').toEqual([])
      expect(errors.filter(notNoise)).toEqual([])
    })
  }
})

test('live (public cache): badge, the same source table with live rows, "Buka di situs asli", no search by a visitor (ID)', async ({ page, errors }) => {
  const { calls } = await mockCollector(page, { publicCache: true })
  const chunks = liveChunks(page)
  await openDemo(page, 'radar-isu')
  await expect(toggle(page)).toContainText('Lihat data live')
  // nothing but the probe before the visitor asks for live data; the live chunk is not loaded either
  await page.waitForTimeout(800)
  expect(paths(calls)).toEqual(['/api/radar/health'])
  expect(chunks).toEqual([])
  await openLive(page)
  await expect(badge(page)).toHaveAttribute('data-origin', 'live')
  await expect(badge(page)).toContainText(/Data live · diperbarui (baru saja|\d+ menit lalu)/)
  const table = view(page).locator('[data-testid="lv-src-table"]')
  await expect(table.getByRole('heading', { name: 'Siapa yang memberitakan' })).toBeVisible()
  await expect(table).toContainText('Data live')
  // 4 posts of the snapshot + 1 from the stream; every row is a live record
  await expect(table.locator('.dk-src-more')).toHaveCount(0)
  const rows = table.locator('[data-testid="lv-src-row"]')
  await expect(rows).toHaveCount(5)
  const ids = await rows.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id ?? ''))
  expect(ids.every((id) => id.startsWith('LV-'))).toBe(true)
  // the citizen's video: pseudonym, masked in the table
  await expect(table.locator('tr[data-id="LV-uji3"]')).toContainText('wa***')
  await expect(table.locator('tr[data-id="LV-uji3"]')).not.toContainText('warga-k3f9qa')
  // "Buka sumber" on a live row: the live preview with ONE explicit external link, no SIMULASI page
  await table.locator('tr[data-id="LV-uji1"] [data-testid="lv-src-open"]').click()
  const prev = page.locator('[data-testid="lv-preview"]')
  await expect(prev).toBeVisible()
  await expect(page.locator('[data-testid="src-preview-watermark"]')).toHaveCount(0)
  const out = prev.locator('[data-testid="lv-preview-open"]')
  await expect(out).toHaveAttribute('href', 'https://berita.example.org/bojonegoro/1')
  await expect(out).toHaveAttribute('target', '_blank')
  expect((await out.getAttribute('rel'))?.split(' ')).toEqual(expect.arrayContaining(['noopener', 'noreferrer']))
  await expect(out).toContainText('Buka di situs asli')
  await expect(prev.locator('[data-testid="lv-preview-erase"]'), 'no erasure control for a visitor').toHaveCount(0)
  await page.keyboard.press('Escape')
  // the health panel: live rows, the sources that are not live with their reasons
  const healthPanel = view(page).locator('[data-testid="src-health"]')
  await expect(healthPanel).toContainText('Data live')
  await expect(healthPanel.locator('[data-testid="src-health-row"]')).toHaveCount(14)
  // every live panel labels live data as live, never "Data simulasi" (spec §7.3: the badge says what the screen shows)
  for (const id of ['src-breakdown', 'src-choropleth']) await expect(view(page).locator(`[data-testid="${id}"] .dk-src-head .dk-badge`).first()).toContainText('Data live')
  await expect(view(page).locator('.dk-src-head .dk-badge', { hasText: 'Data simulasi' })).toHaveCount(0)
  await expect(view(page).locator('[data-testid="lv-avail"] li[data-adapter="tiktok"]')).toContainText('Tidak tersedia')
  await expect(view(page).locator('[data-testid="lv-avail"] li[data-adapter="threads"]')).toContainText('threads_keyword_search')
  // a visitor has no presenter controls and never searches
  await expect(page.locator('[data-testid="lv-presenter-bar"], [data-testid="lv-presenter-signin"]')).toHaveCount(0)
  expect(calls.some((c) => c.path.startsWith('/api/radar/search'))).toBe(false)
  expect(calls.some((c) => c.auth)).toBe(false)
  // the other tabs keep simulated data and say so
  await page.getByRole('tab', { name: /Analisis Mendalam/ }).click()
  await expect(badge(page)).toHaveAttribute('data-origin', 'sim')
  await expect(badge(page)).toContainText('Data simulasi')
  await page.getByRole('tab', { name: /Pantauan Live/ }).click()
  await expect(view(page)).toBeVisible()
  // back to the simulation by choice: no notice
  await toggle(page).click()
  await expect(page.locator('.dk-ri-live')).toBeVisible()
  await expect(badge(page)).toContainText('Data simulasi')
  await expect(page.locator('[data-testid="ri-live-notice"]')).toHaveCount(0)
  expect(errors.filter(notNoise)).toEqual([])
})

test('a live story: same panels, "Perlu verifikasi" (the AI never rules), the real fact check without the "fictional" tag', async ({ page, errors }) => {
  await mockCollector(page)
  await openDemo(page, 'radar-isu')
  await openLive(page)
  const alert = view(page).locator('[data-testid="lv-alert"]').first()
  await expect(alert).toHaveAttribute('data-review', 'perlu-verifikasi')
  await expect(alert).toContainText('Perlu verifikasi')
  await expect(alert).toContainText('72%')
  await view(page).locator('[data-testid="lv-story-open"]').first().click()
  const st = page.locator('[data-testid="lv-story"]')
  await expect(st).toBeVisible()
  await expect(st).toHaveAttribute('data-review', 'perlu-verifikasi')
  await expect(st).not.toContainText(/Hoaks · ditinjau/)
  const table = st.locator('[data-testid="lv-story-src-table"]')
  await expect(table.locator('[data-testid="lv-story-src-row"]')).toHaveCount(4)
  await expect(table.locator('[data-first="true"]')).toHaveCount(1)
  await expect(table.locator('[data-first="true"]')).toHaveAttribute('data-id', 'LV-uji1')
  const fact = st.locator('[data-testid="src-factcheck"]')
  await expect(fact).toContainText('Pemeriksa Uji')
  await expect(fact).toContainText('Perlu verifikasi')
  await expect(fact.locator('.dk-src-fict')).toBeHidden()
  await expect(st.locator('[data-testid="src-breakdown"] li[data-platform]')).toHaveCount(2)
  // the fact check opens the live preview too (its real address as the one external link)
  await fact.locator('[data-testid="src-factcheck-open"]').first().click()
  await expect(page.locator('[data-testid="lv-preview-open"]')).toHaveAttribute('href', 'https://pemeriksa-uji.example.org/tanggul-balen')
  expect(errors.filter(notNoise)).toEqual([])
})

test('one source failing: its row says so honestly, the rest keeps running', async ({ page, errors }) => {
  await mockCollector(page, { fail: 'one' })
  await openDemo(page, 'radar-isu')
  await openLive(page)
  const gd = view(page).locator('[data-testid="src-health-row"][data-status="gangguan"]')
  await expect(gd).toHaveCount(1)
  await expect(gd).toContainText('GDELT membatasi permintaan')
  await expect(view(page).locator('[data-testid="lv-src-row"]')).toHaveCount(5)
  await expect(badge(page)).toHaveAttribute('data-origin', 'live')
  await expect(page.locator('[data-testid="ri-live-notice"]')).toHaveCount(0)
  expect(errors.filter(notNoise)).toEqual([])
})

for (const c of [
  { name: 'every live source failing', opts: { fail: 'all' as const }, notice: 'sources' },
  { name: 'the stream refusing', opts: { streamDown: true }, notice: 'down' },
]) {
  test(`${c.name}: back to Simulasi with a visible notice`, async ({ page, errors }) => {
    await mockCollector(page, c.opts)
    await openDemo(page, 'radar-isu')
    await expect(toggle(page)).toBeVisible({ timeout: 15_000 })
    await toggle(page).click()
    const notice = page.locator('[data-testid="ri-live-notice"]')
    await expect(notice).toBeVisible({ timeout: 15_000 })
    await expect(notice).toHaveAttribute('data-notice', c.notice)
    await expect(notice).toContainText('Kembali ke data simulasi')
    await expect(page.locator('.dk-ri-live')).toBeVisible()
    await expect(view(page)).toHaveCount(0)
    await expect(badge(page)).toHaveAttribute('data-origin', 'sim')
    await notice.getByRole('button', { name: 'Tutup' }).click()
    await expect(notice).toHaveCount(0)
    // the visitor may try again
    await expect(toggle(page)).toBeVisible()
    expect(errors.filter((e) => notNoise(e) && !/status of 503/.test(e))).toEqual([])
  })
}

test('mock mode: badge "Data uji", never "rekaman" (part of the mock data is synthetic)', async ({ page, errors }) => {
  await mockCollector(page, { mode: 'mock' })
  await openDemo(page, 'radar-isu')
  await openLive(page)
  await expect(badge(page)).toHaveAttribute('data-origin', 'mock')
  await expect(badge(page).locator('.dk-badge')).toHaveText('Data uji')
  // every panel of the live view says test data too, never "Data simulasi" or "Data live"
  for (const id of ['src-breakdown', 'src-health', 'src-choropleth', 'lv-src-table']) await expect(view(page).locator(`[data-testid="${id}"] .dk-src-head .dk-badge`).first()).toHaveText('Data uji')
  await expect(view(page)).toContainText('Mode uji')
  expect(errors.filter(notNoise)).toEqual([])
})

test('presenter: no control without ?presenter=1; wrong token refused and forgotten; search, review; token never in a URL', async ({ page, errors }) => {
  const { calls } = await mockCollector(page, { publicCache: false, presenter: true })
  // a normal visitor: no public cache, so no live switch at all (no dead control)
  await openDemo(page, 'radar-isu')
  await page.waitForTimeout(1500)
  await expect(toggle(page)).toHaveCount(0)
  await openDemo(page, 'radar-isu', { extra: 'presenter=1' })
  await toggle(page).click()
  const signin = page.locator('[data-testid="lv-presenter-signin"]')
  await expect(signin).toBeVisible({ timeout: 15_000 })
  await page.locator('[data-testid="lv-presenter-token"]').fill('salah-token-salah-token-salah')
  await page.locator('[data-testid="lv-presenter-submit"]').click()
  await expect(signin).toContainText('Token ditolak')
  expect(await page.evaluate(() => sessionStorage.getItem('gamada.radar.presenter'))).toBeNull()
  await page.locator('[data-testid="lv-presenter-token"]').fill(TOKEN)
  await page.locator('[data-testid="lv-presenter-submit"]').click()
  const bar = page.locator('[data-testid="lv-presenter-bar"]')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await expect(view(page)).toHaveAttribute('data-status', 'live')
  expect(await page.evaluate(() => sessionStorage.getItem('gamada.radar.presenter'))).toBe(TOKEN)
  // live search
  await page.locator('[data-testid="lv-search-input"]').fill('jalan rusak, Dander')
  await page.locator('[data-testid="lv-search-run"]').click()
  await expect(page.locator('[data-testid="lv-search-status"]')).toHaveAttribute('data-job', 'done', { timeout: 15_000 })
  await expect(page.locator('[data-testid="lv-search-status"]')).toContainText('1 unggahan baru')
  await expect(view(page).locator('tr[data-id="LV-ujicari1"]')).toHaveCount(1)
  // human review: the only path to the label, and only with a matching false / misleading fact check
  await view(page).locator('[data-testid="lv-story-open"]').first().click()
  const st = page.locator('[data-testid="lv-story"]')
  await expect(st).toHaveAttribute('data-review', 'perlu-verifikasi')
  await st.locator('[data-testid="lv-review-mark"]').click()
  await expect(st).toHaveAttribute('data-review', 'hoaks')
  await expect(st).toContainText('Hoaks · ditinjau Humas')
  await page.keyboard.press('Escape')
  // erasure request from the preview (presenter only)
  await view(page).locator('tr[data-id="LV-uji2"] [data-testid="lv-src-open"]').click()
  await page.locator('[data-testid="lv-preview-erase"]').click()
  await expect(page.locator('[data-testid="lv-preview"]')).toContainText('Unggahan dihapus dari Radar')
  await page.keyboard.press('Escape')
  await expect(view(page).locator('tr[data-id="LV-uji2"]')).toHaveCount(0)
  // the token travels only as a header
  for (const c of calls) expect(c.path).not.toContain(TOKEN)
  expect(page.url()).not.toContain(TOKEN)
  expect(calls.filter((c) => c.path.startsWith('/api/radar/search')).every((c) => c.auth)).toBe(true)
  // leave presenter mode: the token is forgotten, the radar returns to Simulasi (no public cache)
  await page.locator('[data-testid="lv-presenter-signout"]').click()
  expect(await page.evaluate(() => sessionStorage.getItem('gamada.radar.presenter'))).toBeNull()
  await expect(badge(page)).toHaveAttribute('data-origin', 'sim')
  expect(errors.filter((e) => notNoise(e) && !/status of 40[13]/.test(e))).toEqual([])
})

test('EN: badge, switch and live screen in English', async ({ page, errors }) => {
  await mockCollector(page)
  await openDemo(page, 'radar-isu', { lang: 'en' })
  await expect(badge(page)).toContainText('Simulated data')
  await expect(toggle(page)).toContainText('See live data')
  await openLive(page)
  await expect(badge(page)).toContainText(/Live data · updated (just now|1 minute ago|\d+ minutes ago)/)
  await expect(view(page)).toContainText('Live monitoring from open sources')
  await expect(view(page).locator('[data-testid="lv-src-table"]').getByRole('heading', { name: 'Who is reporting it' })).toBeVisible()
  await expect(view(page)).toContainText('original language')
  await expect(view(page).locator('[data-testid="lv-alert"]').first()).toContainText('Needs verification')
  await toggle(page).click()
  await expect(badge(page)).toContainText('Simulated data')
  expect(errors.filter(notNoise)).toEqual([])
})

test('tour world (?world=tour): no /api/radar request at all, no live switch, badge "Data simulasi"', async ({ page, errors }) => {
  const { calls } = await mockCollector(page, { publicCache: true })
  await openDemo(page, 'radar-isu', { extra: 'world=tour' })
  await page.waitForTimeout(1500)
  expect(calls, 'the tour never probes the collector').toEqual([])
  await expect(toggle(page)).toHaveCount(0)
  await expect(badge(page)).toHaveAttribute('data-origin', 'sim')
  await expect(badge(page)).toContainText('Data simulasi')
  expect(errors.filter(notNoise)).toEqual([])
})

test.describe('tablet 768', () => {
  test.use({ viewport: { width: 768, height: 1024 } })
  for (const lang of ['id', 'en'] as const) {
    test(`${lang.toUpperCase()}: the live screen has no horizontal scroll, the badges fit`, async ({ page, errors }) => {
      await mockCollector(page, { fail: 'one' })
      await openDemo(page, 'radar-isu', { lang })
      await openLive(page)
      await expect(view(page).locator('[data-testid="lv-src-row"]').first()).toBeVisible()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(over, 'no horizontal page scroll').toBeLessThanOrEqual(1)
      expect(await badge(page).locator('.dk-badge').evaluate((el) => el.scrollWidth - el.clientWidth), 'frame badge not clipped').toBeLessThanOrEqual(0)
      await expect(badge(page)).toContainText(lang === 'id' ? 'Data live' : 'Live data')
      expect(errors.filter(notNoise)).toEqual([])
    })
  }
})

test.describe('phone 375', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true })
  test('badge and switch fit, the live screen has no horizontal scroll', async ({ page, errors }) => {
    await mockCollector(page, { fail: 'one' })
    await openDemo(page, 'radar-isu')
    await expect(badge(page)).toBeVisible()
    await expect(toggle(page)).toContainText('Live')
    // the badge text is readable in full, not clipped to a few letters (scrollWidth ≤ clientWidth)
    const clipped = () => badge(page).locator('.dk-badge').evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(await clipped(), 'badge "Data simulasi" not clipped').toBeLessThanOrEqual(0)
    await openLive(page)
    await expect(toggle(page)).toContainText('Simulasi')
    await expect(view(page).locator('[data-testid="lv-src-row"]').first()).toBeVisible()
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(over, 'no horizontal page scroll').toBeLessThanOrEqual(1)
    const box = await badge(page).boundingBox()
    expect(box && box.x + box.width).toBeLessThanOrEqual(376)
    await expect(badge(page)).toContainText('Data live')
    expect(await clipped(), 'live badge not clipped').toBeLessThanOrEqual(0)
    expect(errors.filter(notNoise)).toEqual([])
  })
})

test('product page: "Keamanan & Data" of Radar Isu Live in ID and EN, other products unchanged', async ({ page, errors }) => {
  await page.goto('/produk/radar-isu?off=preloader')
  const sec = page.locator('[data-testid="pr-security-data"]')
  await sec.scrollIntoViewIfNeeded()
  await expect(sec).toBeVisible({ timeout: 15_000 })
  for (const s of ['Dasar pemrosesan', 'UU 27/2022', 'Retensi 30 hari', 'Permintaan hapus', 'Handle warga disamarkan', 'AI tidak memvonis', 'teks penuh', 'pengendali data', 'Pasal 46', '3 × 24 jam']) await expect(sec).toContainText(s)
  await page.goto('/produk/radar-isu?off=preloader&lang=en')
  const en = page.locator('[data-testid="pr-security-data"]')
  await en.scrollIntoViewIfNeeded()
  for (const s of ['Legal basis', 'PDP Law 27/2022', '30-day retention', 'Erasure requests', 'pseudonymised', 'The AI never rules', 'data controller', 'Article 46', '3 × 24 hours']) await expect(en).toContainText(s)
  await page.goto('/produk/sapa-warga?off=preloader')
  await expect(page.locator('[data-sec="security"]')).toBeAttached({ timeout: 15_000 })
  await expect(page.locator('[data-testid="pr-security-data"]')).toHaveCount(0)
  expect(errors.filter(notNoise)).toEqual([])
})
