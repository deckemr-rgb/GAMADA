import { test, expect } from '../fixtures'
import { closeGuide, openDemo } from '../tahap2/helpers'

test('katalog demo dari tautan pendek menjaga bahasa dan filter', async ({ page, errors }) => {
  await page.goto('/demo?lang=en&eco=usaha-pintar')
  await expect(page).toHaveURL(/\/lab\?lang=en&eco=usaha-pintar/)
  await expect(page.locator('.es-lab-card').getByRole('heading', { name: 'Juara Jualan', exact: true })).toBeVisible()
  await expect(page.locator('.es-lab-card').getByRole('heading', { name: 'Sapa Warga', exact: true })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('poster DIY tidak menampilkan tempat atau angka pengganti', async ({ page, errors }) => {
  await page.goto('/tur/6?region=diy')
  await expect(page.locator('#dk-tour-poster-h')).toContainText('Waduk Sermo')
  await expect(page.locator('.dk-tour-posterpage-grid')).not.toContainText('…')
  await expect(page.getByText('Angka di bab ini dihitung', { exact: false })).toBeVisible()
  expect(errors).toEqual([])
})

test('tur tanpa aset dubbing tetap berjalan dan pengunjung bisa menyembunyikan subtitel', async ({ page, errors }) => {
  const audioRequests: string[] = []
  page.on('request', (request) => { if (/\/audio\//.test(request.url())) audioRequests.push(request.url()) })
  await page.goto('/tur/3?region=diy&e2e=1&off=dubbing')
  await page.locator('[data-tour-ctl="play-chapter"]').click()
  await expect(page.getByText('Narasi teks', { exact: true })).toBeVisible()
  const captions = page.getByRole('button', { name: 'Subtitel', exact: true })
  await expect(captions).toHaveAttribute('aria-pressed', 'true')
  await captions.click()
  await expect(captions).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.dk-tour-narr')).not.toContainText(/0 butir dari 0 produk|(?:^|\s)… butir/)
  await expect(page.locator('.dk-tour-body')).toContainText(/[1-9]\d* butir/, { timeout: 30_000 })
  expect(audioRequests).toEqual([])
  expect(errors).toEqual([])
})

test('Mode Cerita yang belum punya rekaman mempertahankan transkrip', async ({ page, errors }) => {
  await openDemo(page, 'sapa-warga', { extra: 'region=diy' })
  await closeGuide(page)
  await page.locator('[data-story="play"]').click()
  await expect(page.getByText('Mode transkrip. Rekaman suara belum tersedia untuk cerita ini.')).toBeVisible()
  await expect(page.locator('[data-story="voice"]')).toBeDisabled()
  await expect(page.getByRole('list', { name: 'Transkrip' }).locator('li').first()).toBeVisible({ timeout: 30_000 })
  expect(errors).toEqual([])
})
