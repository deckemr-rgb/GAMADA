// node tools/budget.mjs [port=4173] [dist=dist] (run from the repo root; every demo in all 4 regions incl. DIY (Tahap 14), against vite preview of a default-base build; BUDGET_OUT=<file> sets the JSON report, default .shots/budget.json; SITE_ONLY=1 skips the demos) — gzip -9, beyond home, JS + JSON, MapLibre engine/worker excluded (> 300 KB raw JS)
import { chromium } from '@playwright/test'
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join, dirname } from 'node:path'
const [port = '4173', dist = 'dist'] = process.argv.slice(2)
const OUT = process.env.BUDGET_OUT || '.shots/budget.json'
mkdirSync(dirname(OUT), { recursive: true })
const base = `http://127.0.0.1:${port}`
const b = await chromium.launch({ channel: 'chrome' })
const gz = (p) => (existsSync(join(dist, p)) ? gzipSync(readFileSync(join(dist, p)), { level: 9 }).length : 0)
const isMl = (p) => existsSync(join(dist, p)) && statSync(join(dist, p)).size > 300_000 && /\.m?js$/.test(p)
async function run(path, acts) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  page.on('dialog', (d) => d.dismiss())
  await page.addInitScript(() => {
    window.print = () => {}
  })
  const urls = new Set()
  page.on('requestfinished', (r) => {
    const u = new URL(r.url())
    if (u.origin === base) urls.add(u.pathname)
  })
  await page.goto(base + path, { waitUntil: 'networkidle' })
  await page.waitForTimeout(3000)
  const initial = new Set(urls)
  if (acts) {
    try {
      await acts(page)
    } catch (e) {
      console.log('  (action error)', String(e).slice(0, 160))
    }
    await page.waitForTimeout(2500)
  }
  const after = new Set(urls)
  await ctx.close()
  return { initial, after }
}
const sum = (set, minus) => {
  let js = 0
  let json = 0
  for (const u of set) {
    if (minus.has(u) || !/\.(js|json|mjs)$/.test(u) || isMl(u)) continue
    const g = gz(u)
    if (u.endsWith('.json')) json += g
    else js += g
  }
  return { js, json, tot: js + json }
}
const home = (await run('/?off=preloader')).initial
const homeJs = [...home].filter((u) => u.endsWith('.js')).reduce((a, u) => a + gz(u), 0)
const k = (n) => (n / 1024).toFixed(1)
console.log(`HOME initial JS ${(homeJs / 1024).toFixed(2)} KB`)
const W = async (p) => p.waitForFunction(() => window.__gamada?.world.status() === 'ready', null, { timeout: 30000 })
const esc = (p) => p.keyboard.press('Escape')
const SLUGS = ['sapa-warga','meja-pimpinan','naskah-pintar','radar-isu','siaga-wilayah','awas-belanja','cek-berkas','toko-autopilot','pajak-beres','juara-jualan','kenal-mitra','pantau-merek','tenderpilot','katalog-lokal','rapor-usaha','indeks-ekonomi','sinyal-pasar','inti']
const ROLE_LANDINGS = {
  'meja-pimpinan': ['kepala-opd'],
  'naskah-pintar': ['kepala-daerah'],
  'siaga-wilayah': ['pertanian'],
  'awas-belanja': ['inspektorat'],
  'cek-berkas': ['dinsos'],
  'toko-autopilot': ['kasir', 'supplier'],
  'pajak-beres': ['konsultan-pajak'],
  'juara-jualan': ['agen-sales'],
  'kenal-mitra': ['bank-mitra'],
  'pantau-merek': ['pemilik-toko'],
  'katalog-lokal': ['pemilik-toko'],
  'rapor-usaha': ['bank-mitra'],
  'indeks-ekonomi': ['dinkop', 'kepala-daerah'],
  'sinyal-pasar': ['pemilik-toko'],
  inti: ['sekretariat', 'pemilik-toko'],
}
const out = { home: homeJs, demos: {}, site: {} }
// tahap 6 · site pages (beyond home). /produk: the hero mini is in view at 1440, so "initial" includes it.
const SITE = ['/ekosistem', '/ekosistem?lang=en', '/ekosistem/satu-daerah', '/ekosistem/usaha-pintar', '/ekosistem/pasar-daerah', '/ekosistem/inti', '/ekosistem/inti?lang=en', '/lab', '/lab?lang=en', '/faq',
  ...['sapa-warga', 'meja-pimpinan', 'naskah-pintar', 'radar-isu', 'siaga-wilayah', 'awas-belanja', 'cek-berkas', 'toko-autopilot', 'pajak-beres', 'juara-jualan', 'kenal-mitra', 'pantau-merek', 'tenderpilot', 'katalog-lokal', 'rapor-usaha', 'indeks-ekonomi', 'sinyal-pasar'].map((s) => `/produk/${s}`), '/produk/sapa-warga?lang=en']
for (const path of SITE) {
  const i = sum((await run(path + (path.includes('?') ? '&' : '?') + 'off=preloader')).initial, home)
  out.site[path] = i
  console.log(`${path.padEnd(32)} initial ${k(i.tot)} (JS ${k(i.js)} + JSON ${k(i.json)})`)
}
{
  const { initial, after } = await run('/lab?off=preloader', async (p) => {
    await p.locator('.es-lab-card').filter({ hasText: 'Sapa Warga' }).first().locator('.es-lab-art').hover()
    await p.waitForTimeout(1500)
  })
  const x = sum(after, new Set([...initial, ...home]))
  out.site['/lab hover'] = x
  console.log(`/lab hover preview (Sapa Warga) +${k(x.tot)}`)
}
if (process.env.SITE_ONLY) { writeFileSync(OUT, JSON.stringify(out, null, 1)); await b.close(); process.exit(0) }
// tahap 5 · tour: /tur and a cold /tur/7 (poster), ID and EN
for (const path of ['/tur', '/tur/7', '/tur?region=diy']) {
  const i = sum((await run(path)).initial, home)
  const en = sum((await run(path + (path.includes('?') ? '&' : '?') + 'lang=en')).initial, home)
  out.demos[path] = { initial: i, en }
  console.log(`${path.padEnd(14)} initial ${k(i.tot)} (JS ${k(i.js)} + JSON ${k(i.json)}) · EN initial ${k(en.tot)}`)
}
for (const slug of SLUGS) {
  const i = sum((await run(`/demo/${slug}`)).initial, home)
  const en = sum((await run(`/demo/${slug}?lang=en`)).initial, home)
  const bd = sum((await run(`/demo/${slug}?region=bandung`)).initial, home)
  const pd = sum((await run(`/demo/${slug}?region=padang&lang=en`)).initial, home)
  // tahap 14 · Provinsi DIY (its own pack + lazy DIY chunks), ID and EN
  const dy = sum((await run(`/demo/${slug}?region=diy`)).initial, home)
  const dyEn = sum((await run(`/demo/${slug}?region=diy&lang=en`)).initial, home)
  out.demos[slug] = { initial: i, en, bandung: bd, padangEn: pd, diy: dy, diyEn: dyEn }
  console.log(`${slug.padEnd(14)} ID ${k(i.tot)} (JS ${k(i.js)} + JSON ${k(i.json)}) · EN ${k(en.tot)} · Bandung ID ${k(bd.tot)} · Padang EN ${k(pd.tot)} · DIY ID ${k(dy.tot)} · DIY EN ${k(dyEn.tot)}`)
  for (const role of ROLE_LANDINGS[slug] ?? []) {
    const r = sum((await run(`/demo/${slug}?role=${role}`)).initial, home)
    const re = sum((await run(`/demo/${slug}?role=${role}&lang=en`)).initial, home)
    const rd = sum((await run(`/demo/${slug}?role=${role}&region=diy&lang=en`)).initial, home)
    out.demos[`${slug}?role=${role}`] = { initial: r, en: re, diyEn: rd }
    console.log(`${(slug + ' ·' + role).padEnd(30)} initial ${k(r.tot)} · EN ${k(re.tot)} · DIY EN ${k(rd.tot)}`)
  }
}
writeFileSync(OUT, JSON.stringify(out, null, 1))
await b.close()
