import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [out = 'dist', published = 'https://deckemr-rgb.github.io/GAMADA/'] = process.argv.slice(2)
const base = new URL(published)
if (base.protocol !== 'https:' || base.search || base.hash || base.username || base.password) throw new Error('Gunakan URL publik HTTPS tanpa kueri atau kredensial.')
if (!base.pathname.endsWith('/')) base.pathname += '/'
const url = (path) => new URL(path.replace(/^\//, ''), base).href
const esc = (value) => value.replace(/[&"<>]/g, (c) => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[c])
const template = readFileSync(join(out, 'index.html'), 'utf8').replace(/<!-- GAMADA_META_START -->[\s\S]*?<!-- GAMADA_META_END -->/, '<!-- GAMADA_META -->')
if (!template.includes('<!-- GAMADA_META -->')) throw new Error('Marker metadata tidak ada di build aplikasi.')
const paths = [...readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => new URL(loc).pathname)
if (paths.some((p) => !/^\/(?:[a-z-]+\/)*[a-z-]*$/.test(p))) throw new Error('Sitemap berisi rute yang tidak didukung.')

const descriptions = {
  '/': 'GAMADA menghubungkan aduan warga, kegiatan usaha, dan harga pasar dalam 18 demo interaktif.',
  '/ekosistem': 'Kenali Satu Daerah, Usaha Pintar, Pasar Daerah, dan GAMADA Inti.',
  '/lab': 'Pilih demo interaktif GAMADA berdasarkan ekosistem dan waktu yang tersedia.',
  '/tur': 'Ikuti 20 bab tur simulasi sehari di Bojonegoro atau Daerah Istimewa Yogyakarta.',
  '/faq': 'Jawaban tentang layanan, demo, dan cara bekerja bersama GAMADA.',
}
const titles = { '/': 'GAMADA — Ekosistem AI untuk pemda dan pelaku usaha', '/ekosistem': 'Ekosistem GAMADA', '/lab': 'Katalog demo GAMADA', '/tur': 'Tur Satu Hari — GAMADA', '/faq': 'Tanya jawab — GAMADA' }
const named = (p) => p === 'tenderpilot' ? 'TenderPilot' : p.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(' ')

for (const path of [...new Set(paths)]) {
  const name = named(path.split('/').at(-1))
  const title = titles[path] ?? `${name} — GAMADA`
  const description = descriptions[path] ?? `Kenali ${name} dan coba alur simulasi GAMADA langsung di browser.`
  const canonical = url(path === '/' ? '/' : `${path}/`)
  const info = [
    `<link rel="canonical" href="${esc(canonical)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    '<meta property="og:site_name" content="GAMADA" />',
    '<meta property="og:type" content="website" />',
    '<meta name="twitter:card" content="summary" />',
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
  ].join('\n    ')
  const html = template.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(description)}" />`)
    .replace('<!-- GAMADA_META -->', `<!-- GAMADA_META_START -->\n    ${info}\n    <!-- GAMADA_META_END -->`)
    .replaceAll('https://gamada.id/', url('/'))
  const dest = join(out, ...path.split('/').filter(Boolean))
  mkdirSync(dest, { recursive: true })
  writeFileSync(join(dest, 'index.html'), html)
}

// Serve the catalog alias as a static page too, with /lab/ as its canonical URL.
mkdirSync(join(out, 'demo'), { recursive: true })
copyFileSync(join(out, 'lab', 'index.html'), join(out, 'demo', 'index.html'))

writeFileSync(join(out, '404.html'), template.replace('<!-- GAMADA_META -->', '<meta name="robots" content="noindex" />').replaceAll('https://gamada.id/', url('/')))
writeFileSync(join(out, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + paths.map((p) => `  <url><loc>${esc(url(p === '/' ? '/' : `${p}/`))}</loc></url>`).join('\n') + '\n</urlset>\n')
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${url('/sitemap.xml')}\n`)
writeFileSync(join(out, '.nojekyll'), '')
console.log(`Metadata Pages dibuat untuk ${paths.length} rute di ${base.href}.`)
