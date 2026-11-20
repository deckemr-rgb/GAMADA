/**
 * Tahap-1 polish regressions: NEW-1 (toast auto-dismiss after closing a focused toast), NEW-3 (EN then ID clicked
 * quickly ends in ID), no interim preview panel any more (Tahap 10 deleted the placeholder module: a deep link with
 * ?role= and ?t= opens the real sandbox), and lazy desa (desa.min.json is not fetched on the first load of the map kit
 * page).
 */
import { test, expect, settle } from './fixtures'
import { ROOT } from './tahap2/helpers'

test('NEW-1: after closing the only toast while it has focus, the next toast still auto-dismisses', async ({ page, errors }) => {
  await page.goto('/lab/_kit?only=ui&off=preloader')
  await settle(page)
  const sim = page.getByRole('button', { name: 'Simulasikan tiket baru' }).first()
  await sim.scrollIntoViewIfNeeded()
  await page.mouse.move(5, 5) // keep the pointer off the toast region (hover also pauses it)
  await sim.focus()
  await page.keyboard.press('Enter')
  const toasts = page.locator('.dk-toasts .dk-toast')
  await expect(toasts).toHaveCount(1)
  // close it from the keyboard while focus is inside the toast
  await toasts.first().locator('.dk-toast-x').focus()
  await page.keyboard.press('Enter')
  await expect(toasts).toHaveCount(0)
  // push the next toast; it must go by itself (≈ 6 s), not stay paused forever
  await sim.focus()
  await page.keyboard.press('Enter')
  await expect(toasts).toHaveCount(1)
  await expect(toasts).toHaveCount(0, { timeout: 12_000 })
  expect(errors).toEqual([])
})

test('NEW-3: EN then ID clicked while the EN chunk is still loading ends in ID (and stores ID)', async ({ page, errors }) => {
  await page.route(/\/assets\/en-[^/]+\.js$/, async (r) => {
    await new Promise((res) => setTimeout(res, 1500))
    await r.continue()
  })
  await page.goto('/ekosistem?off=preloader')
  await settle(page)
  await expect(page.locator('html')).toHaveAttribute('lang', 'id')
  await page.getByRole('button', { name: /^EN, / }).first().click()
  await page.waitForTimeout(150)
  await page.getByRole('button', { name: /^ID, / }).first().click()
  // the EN chunk arrives ~1.4 s later: it must not win
  await page.waitForTimeout(2500)
  await expect(page.locator('html')).toHaveAttribute('lang', 'id')
  expect(await page.evaluate(() => localStorage.getItem('gamada.lang'))).toBe('id')
  expect(errors).toEqual([])
})

// Tahap 10: the interim placeholder (the "Yang akan bisa Anda coba" panel) is deleted with src/demos/_placeholder; the
// skipped interim test is replaced by its opposite: the same deep link now opens the real demo in ID and EN.
test('no interim panel: /demo/indeks-ekonomi?role=kepala-daerah&t=09:15 opens the real sandbox (ID + EN)', async ({ page, errors }) => {
  test.setTimeout(90_000)
  for (const [lang, heading, role] of [
    ['id', 'Yang akan bisa Anda coba', 'Kepala Daerah'],
    ['en', 'What you will be able to try', 'Regional Head'],
  ] as const) {
    await page.goto(`/demo/indeks-ekonomi?role=kepala-daerah&t=09:15&off=preloader${lang === 'en' ? '&lang=en' : ''}`)
    await settle(page)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    // the real shell (role switcher with the session role) and the product's own root, not a preview panel
    await expect(page.locator('.dk-topbar')).toContainText(role, { timeout: 20_000 })
    await expect(page.locator(ROOT['indeks-ekonomi']).first()).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.dk-ph-try')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: heading })).toHaveCount(0)
    await expect(page).not.toHaveTitle(/^404/)
  }
  expect(errors).toEqual([])
})

test('map kit: desa.min.json is not fetched on first load, only after a flood scrub', async ({ page, errors }) => {
  const files: string[] = []
  page.on('request', (r) => {
    const p = new URL(r.url()).pathname
    if (/\.json$/.test(p)) files.push(p.split('/').pop()!)
  })
  await page.goto('/lab/_kit?only=map&off=preloader')
  await settle(page)
  await page.waitForTimeout(1500)
  expect(files.some((f) => f.startsWith('geo.min'))).toBe(true)
  expect(files.some((f) => f.startsWith('pack.min'))).toBe(true)
  expect(files.filter((f) => f.startsWith('desa'))).toEqual([])
  // moving the flood scrubber past +0 h is a desa trigger
  const scrub = page.locator('input[type="range"]').first()
  await scrub.scrollIntoViewIfNeeded()
  await scrub.focus()
  for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
  await expect.poll(() => files.filter((f) => f.startsWith('desa.min')).length, { timeout: 10_000 }).toBe(1)
  expect(errors).toEqual([])
})
