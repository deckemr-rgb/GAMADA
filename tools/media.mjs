#!/usr/bin/env node
/**
 * tools/media.mjs — realistic-photo pipeline (Tahap 13 lane C, contract docs/build/tahap13-contract.md §2, §7).
 *
 * Source: Canva generate-image (AI) → create-design (single full-bleed photo) → export-design jpg q92 w1600, downloaded
 * to .shots/t13-c/raw/<id>.jpg (scratch, deleted after the run; the Canva media id in ASSETS lets anyone re-export).
 * This script (sharp, run from the repo root):
 *   1. cover-crops each raw photo to the asset's aspect,
 *   2. burns a diagonal "SIMULASI" watermark (~0.22 opacity) and a corner chip "Ilustrasi AI · SIMULASI" (or
 *      "Ilustrasi · SIMULASI" / "Foto stok · SIMULASI") into the pixels; the SVG overlay is rebuilt per output size,
 *   3. writes public/media/<group>/<id>-<w>.{avif,webp} (metadata stripped: sharp drops EXIF/XMP by default),
 *   4. regenerates src/demo-kit/media/manifest.ts (with bytes) and docs/assets/credits.md, and prints the sizes.
 *
 *   node tools/media.mjs            build every asset whose raw file exists (others keep their current files)
 *   node tools/media.mjs --only a,b only these ids
 *   node tools/media.mjs --meta     only rewrite manifest.ts + credits.md from the files already in public/media
 *   node tools/media.mjs --report   print sizes per asset / per story and the total
 */
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(join(process.cwd(), 'package.json'))
const ROOT = process.cwd()
const RAW = join(ROOT, '.shots', 't13-c', 'raw')
const OUT = join(ROOT, 'public', 'media')
const MANIFEST = join(ROOT, 'src', 'demo-kit', 'media', 'manifest.ts')
const CREDITS = join(ROOT, 'docs', 'assets', 'credits.md')

const AVIF_Q = 50
const WEBP_Q = 72
const TAIL = 'No people, no faces, no text, no logos, no signs, no readable license plates'

const A = (id, group, region, aspect, w, p, media, alt, prompt, extra = {}) => ({ id, group, region, aspect, w, p, media, alt: { id: alt[0], en: alt[1] }, prompt: `${prompt} ${extra.tail ?? TAIL}`, label: 'ilustrasi-ai', ...extra })
const W2 = [480, 960]
const W3 = [480, 960, 1600]
const R43 = 4 / 3
const R169 = 16 / 9
const CCTV_TAIL = 'No people, no faces, no text, no logos, no signs, no timestamp, no readable license plates'
const PLAIN_TAIL = 'No people, no faces, no text, no logos, no signs, no readable labels'

/**
 * Every asset (contract §7). `media` = Canva media id of the generated image; `status: 'svg'` = not produced or
 * rejected (the screen keeps its SVG fallback; reason in `note`, rejected media ids in `rejected`).
 * `w` = output widths (1600 only where a wide screen shows it). `aspect` = w/h of the crop.
 */
export const ASSETS = [
  // ── Sapa Warga (P1 first) ──────────────────────────────────────────────────────────────────────────
  A('sw-genangan-bojonegoro', 'sapa-warga', 'bojonegoro', R43, W3, 1, 'MAHbhk0fwP8',
    ['Jalan desa tergenang air cokelat di dekat tanggul, sawah dan rumah bata berpagar bambu (ilustrasi AI)', 'Village road under brown floodwater near the embankment, rice fields and brick houses with bamboo fences (AI illustration)'],
    'Realistic smartphone photo, eye level: a village road in Bojonegoro, East Java, Indonesia flooded knee-deep with brown water near the Bengawan Solo river embankment, rice paddies on one side, teak trees and banana plants, simple brick houses with bamboo fences, overcast grey monsoon sky.'),
  A('sw-air-rumah-bojonegoro', 'sapa-warga', 'bojonegoro', R43, W2, 1, 'MAHbht3H1QU',
    ['Air banjir cokelat masuk ke teras rumah desa, kursi plastik dan sandal hanyut (ilustrasi AI)', 'Brown floodwater on the terrace of a village house, a plastic chair and sandals afloat (AI illustration)'],
    'Realistic smartphone photo: brown floodwater flowing onto the front terrace of a simple village house in Bojonegoro, East Java, Indonesia, ceramic tile floor, a plastic chair and rubber sandals floating, brick wall, potted plants, overcast daylight.'),
  A('sw-surut-bojonegoro', 'sapa-warga', 'bojonegoro', R43, W2, 1, 'MAHbhqja00c',
    ['Jalan desa sesudah banjir surut: lumpur tipis dan karung pasir di tepi jalan (ilustrasi AI)', 'The village road after the flood receded: thin mud and sandbags along the edge (AI illustration)'],
    'Realistic smartphone photo, eye level: a village road in Bojonegoro, East Java, Indonesia after a flood has receded, thin layer of drying mud on the asphalt, stacked sandbags along the roadside, rice paddies, teak and banana trees, brick houses with bamboo fences, clear blue sky with a few clouds.'),
  A('sw-genangan-bandung', 'sapa-warga', 'bandung', R43, W3, 1, 'MAHbhlq9a8s',
    ['Gang permukiman padat tergenang air, rumah dua lantai berdempetan dan kabel listrik di atas (ilustrasi AI)', 'Flooded alley between packed two-storey houses, power cables overhead (AI illustration)'],
    'Realistic smartphone photo, eye level: a narrow dense residential alley (gang) in the Citarum river lowland of Bandung, West Java, Indonesia, flooded with brown water, closely packed two-storey concrete houses with tiled roofs, tangled overhead electric cables, potted plants, overcast sky.'),
  A('sw-air-rumah-bandung', 'sapa-warga', 'bandung', R43, W2, 1, 'MAHbhjiorik',
    ['Air banjir masuk ruang depan rumah lewat pintu besi lipat (ilustrasi AI)', 'Floodwater entering the front room through an iron folding door (AI illustration)'],
    'Realistic smartphone photo: brown floodwater entering the front room of an urban house in Bandung, West Java, Indonesia, seen through an open iron folding door, ceramic tile floor under water, a wooden cabinet, plastic stool, daylight.'),
  A('sw-surut-bandung', 'sapa-warga', 'bandung', R43, W2, 2, 'MAHbia-f1oQ',
    ['Gang permukiman sesudah banjir surut, lumpur sedang disemprot (ilustrasi AI)', 'The alley after the flood receded, mud being hosed away (AI illustration)'],
    'Realistic smartphone photo, eye level: the same kind of narrow residential alley in Bandung, West Java, Indonesia after a flood receded, wet concrete path with a thin layer of mud, a garden hose spraying water, two-storey houses, overhead cables, bright overcast sky.'),
  A('sw-genangan-padang', 'sapa-warga', 'padang', R43, W3, 1, 'MAHbhhfEsmk',
    ['Jalan kota pesisir tergenang, pohon kelapa dan deretan ruko beratap seng (ilustrasi AI)', 'Flooded coastal town street, coconut palms and low zinc-roofed shophouses (AI illustration)'],
    'Realistic smartphone photo, eye level: a flooded street in coastal Padang, West Sumatra, Indonesia, brown water covering the road, coconut palm trees, a row of low shophouses with corrugated zinc roofs and closed shutters with no signboards, humid overcast sky.'),
  A('sw-air-rumah-padang', 'sapa-warga', 'padang', R43, W2, 1, 'MAHbhv0o7OA',
    ['Air banjir menggenangi halaman rumah panggung kayu, pisang dan tanaman tropis (ilustrasi AI)', 'Floodwater in the yard of a wooden stilt house, banana plants and tropical shrubs (AI illustration)'],
    'Realistic smartphone photo: brown floodwater filling the front yard of a semi-permanent raised wooden stilt house in Padang, West Sumatra, Indonesia, wooden steps and pillars, banana plants and tropical shrubs, corrugated zinc roof, humid overcast daylight.'),
  A('sw-surut-padang', 'sapa-warga', 'padang', R43, W2, 2, 'MAHbiqjBKdk',
    ['Jalan kota pesisir sesudah banjir surut (ilustrasi AI)', 'The coastal town street after the flood receded (AI illustration)'],
    'Realistic smartphone photo, eye level: a street in coastal Padang, West Sumatra, Indonesia after a flood receded, wet asphalt with patches of mud, coconut palms, low shophouses with zinc roofs and closed shutters with no signboards, clearing sky.'),
  A('sw-petugas', 'sapa-warga', undefined, R43, W2, 1, 'MAHbhu_wXqA',
    ['Petugas memasang pompa portabel dan selang di samping karung pasir; hanya tangan dan sepatu bot (ilustrasi AI)', 'A responder sets up a portable pump and hose beside sandbags; only hands and boots shown (AI illustration)'],
    "Realistic close-up photo of flood response equipment on a wet Indonesian village road: an unbranded portable water pump, a long blue hose, a row of sandbags, a worker's gloved hands and rubber boots only (no face, no head visible), muddy water.",
    { tail: "No people's faces, no text, no logos, no signs, no readable license plates" }),
  A('sw-lampu', 'sapa-warga', undefined, R43, W2, 1, 'MAHbhn8QD7Q',
    ['Lampu jalan padam di pertigaan desa pada malam hari, satu rumah menyala di kejauhan (ilustrasi AI)', 'A dark street light at a village junction at night, one lit house far away (AI illustration)'],
    'Realistic smartphone photo at night: a dark village road junction in rural Java, Indonesia, a street light on a concrete pole that is switched off, the road barely visible, one house with a warm lit window far in the distance, banana trees silhouetted, dim blue night sky.'),
  A('sw-lubang', 'sapa-warga', undefined, R43, W2, 1, 'MAHbhm8R2mg',
    ['Lubang besar berisi air hujan di jalan aspal desa (ilustrasi AI)', 'A large rain-filled pothole in a village asphalt road (AI illustration)'],
    'Realistic smartphone photo: a large pothole filled with rainwater in a cracked asphalt village road in Java, Indonesia, broken asphalt edges and gravel, green roadside grass and trees, daylight after rain.'),
  A('sw-sesudah', 'sapa-warga', undefined, R43, W2, 2, 'MAHbitfifzg',
    ['Jalan desa yang sudah ditambal dengan aspal baru (ilustrasi AI)', 'The village road patched with fresh asphalt (AI illustration)'],
    'Realistic photo of a dry season village scene: an empty village road in Java, Indonesia with a newly patched asphalt section, fresh dark asphalt patch on old grey asphalt, roadside grass and trees, clear daylight.'),
  A('sw-genangan', 'sapa-warga', undefined, R43, W2, 2, 'MAHbil3-k0A',
    ['Jalan permukiman tergenang air cokelat (ilustrasi AI)', 'A residential road under brown floodwater (AI illustration)'],
    'Realistic smartphone photo, eye level: a residential road in Indonesia flooded with brown water, simple houses, banana plants, overcast sky.'),
  // ── Siaga Wilayah: CCTV stills (time / place drawn by the UI) ─────────────────────────────────────
  A('sg-cctv-sungai-normal-bojonegoro', 'siaga-wilayah', 'bojonegoro', R169, W3, 1, 'MAHbhorISzg',
    ['Kamera pantau: sungai besar dari jembatan, muka air normal, tepian bervegetasi (ilustrasi AI)', 'Monitoring camera: a wide river seen from a bridge, normal water level, vegetated banks (AI illustration)'],
    'High-angle CCTV still image looking down from a bridge at the wide Bengawan Solo river in Bojonegoro, East Java, Indonesia, normal water level, calm brown-green water, vegetated riverbanks with bamboo and teak trees, grassy embankment, slightly soft surveillance camera look, daylight.',
    { tail: CCTV_TAIL }),
  A('sg-cctv-sungai-siaga-bojonegoro', 'siaga-wilayah', 'bojonegoro', R169, W3, 1, 'MAHbhl-UlE0',
    ['Kamera pantau: air sungai cokelat deras dan tinggi mendekati bibir tanggul saat hujan (ilustrasi AI)', 'Monitoring camera: fast high brown river water close to the embankment top in the rain (AI illustration)'],
    'High-angle CCTV still image looking down from a bridge at the wide Bengawan Solo river in Bojonegoro, East Java, Indonesia during a flood alert, fast high muddy brown water almost reaching the top of the grassy embankment, partly submerged bamboo and trees, heavy rain streaks, grey sky, slightly soft surveillance camera look.',
    { tail: CCTV_TAIL }),
  A('sg-cctv-sungai-siaga-bandung', 'siaga-wilayah', 'bandung', R169, W3, 1, 'MAHbhsquxYg',
    ['Kamera pantau: sungai kota meluap deras di antara permukiman padat (ilustrasi AI)', 'Monitoring camera: an urban river running high between dense housing (AI illustration)'],
    'High-angle CCTV still image looking down at an urban river in Bandung, West Java, Indonesia during a flood alert, high fast muddy brown water close to the top of concrete retaining walls, densely packed houses with tiled roofs on both banks, light rain, grey sky, slightly soft surveillance camera look.',
    { tail: CCTV_TAIL }),
  A('sg-cctv-sungai-siaga-padang', 'siaga-wilayah', 'padang', R169, W3, 2, 'MAHbirSyLMc',
    ['Kamera pantau: muara sungai kota pesisir dengan air tinggi dan perahu nelayan (ilustrasi AI)', 'Monitoring camera: a coastal river mouth running high, fishing boats moored (AI illustration)'],
    'High-angle CCTV still image of a river mouth in coastal Padang, West Sumatra, Indonesia during a flood alert, high brown water, small unnamed wooden fishing boats moored, coconut palms, low houses with zinc roofs, rain, slightly soft surveillance camera look.',
    { tail: CCTV_TAIL }),
  // ── Radar Isu: comparison evidence ──────────────────────────────────────────────────────────────
  A('ri-bendungan-normal', 'radar-isu', undefined, 3 / 2, W2, 2, 'MAHbiuT5oIk',
    ['Pelimpah bendungan dengan muka air normal (ilustrasi AI)', 'A dam spillway at normal water level (AI illustration)'],
    'Realistic photo of a generic concrete dam spillway in a green hilly area of Java, Indonesia, normal water level, a gentle flow over the spillway, calm reservoir, daylight.'),
  // ── Markets and businesses ──────────────────────────────────────────────────────────────────────
  A('tk-warung-etalase', 'toko-autopilot', undefined, R43, W2, 1, 'MAHbhkTpinQ',
    ['Rak toko kelontong: toples camilan, bungkusan polos, botol dan karung beras (ilustrasi AI)', 'Grocery kiosk shelves: snack jars, plain packets, bottles and rice sacks (AI illustration)'],
    'Realistic photo of the shelves of a small Indonesian neighbourhood grocery kiosk (warung kelontong): glass jars of snacks, stacked plain unbranded packets, bottles and sacks of rice, wooden shelves, warm daylight. All packaging plain with no brand names.',
    { tail: PLAIN_TAIL }),
  A('tk-produk-keripik', 'toko-autopilot', undefined, R43, W2, 1, 'MAHbhtrIn8E',
    ['Keripik singkong dalam kemasan kraft polos di meja kayu (ilustrasi AI)', 'Cassava chips in plain kraft pouches on a wooden table (AI illustration)'],
    'Realistic product photo: cassava chips in plain brown kraft paper stand-up pouches with no labels, a few chips spilled on a rustic wooden table, soft natural window light, Indonesian home industry style.',
    { tail: PLAIN_TAIL }),
  A('tk-produk-batik', 'katalog-lokal', undefined, R43, W2, 2, 'MAHbixU65PY',
    ['Kain batik terlipat dengan motif generik (ilustrasi AI)', 'Folded batik cloth with a generic pattern (AI illustration)'],
    'Realistic product photo: several folded batik cloths with generic floral and geometric patterns in brown, indigo and cream, stacked on a wooden table, soft natural light.',
    { tail: PLAIN_TAIL }),
  A('tk-produk-kopi', 'katalog-lokal', undefined, R43, W2, 2, 'MAHbjAeGdao',
    ['Biji kopi sangrai dalam kantong kraft polos (ilustrasi AI)', 'Roasted coffee beans in a plain kraft bag (AI illustration)'],
    'Realistic product photo: roasted coffee beans in an open plain kraft paper bag with no label, some beans spilled on a wooden table, a small wooden scoop, warm light.',
    { tail: PLAIN_TAIL }),
  A('kl-karung-pasir', 'katalog-lokal', undefined, R43, W2, 1, 'MAHbhljbOwc',
    ['Tumpukan karung pasir putih polos di gudang (ilustrasi AI)', 'A stack of plain white sandbags in a warehouse (AI illustration)'],
    'Realistic photo: a tall stack of filled plain white woven sandbags in a small Indonesian warehouse with a concrete floor, corrugated roof, daylight from an open door.',
    { tail: 'No people, no faces, no text, no logos, no signs, no printed markings on the sacks' }),
  A('kl-pompa-air', 'katalog-lokal', undefined, R43, W2, 1, 'MAHbhnbZ3-8',
    ['Pompa air portabel tanpa merek dengan selang isap (ilustrasi AI)', 'An unbranded portable water pump with a suction hose (AI illustration)'],
    'Realistic product photo: a small portable gasoline water pump with a plain unbranded metal frame and a coiled suction hose, standing on a concrete floor in a simple Indonesian shop, daylight.',
    { tail: 'No people, no faces, no text, no logos, no signs, no brand names, no stickers' }),
  A('kl-terpal', 'katalog-lokal', undefined, R43, W2, 2, 'MAHbrtr3S_g',
    ['Gulungan terpal biru di toko (ilustrasi AI)', 'Rolls of blue tarpaulin in a shop (AI illustration)'],
    'Realistic product photo: several rolls of plain blue plastic tarpaulin stacked on a concrete floor in a small Indonesian hardware shop, daylight.',
    { date: '2026-11-23', tail: PLAIN_TAIL }),
  A('sp-pasar-cabai', 'sinyal-pasar', undefined, R43, W2, 1, 'MAHbhkRXFto',
    ['Tumpukan cabai merah di tampah bambu lapak pasar (ilustrasi AI)', 'A heap of red chilies on bamboo trays at a market stall (AI illustration)'],
    'Realistic close-up photo: a heap of fresh red chili peppers on a traditional Indonesian market stall, woven bamboo trays, some green chilies and shallots beside, morning light.',
    { tail: 'No people, no faces, no text, no logos, no signs, no price tags' }),
  A('sp-pasar-lapak', 'sinyal-pasar', undefined, R43, W2, 1, 'MAHbhpcTd1A',
    ['Lorong pasar tradisional pagi hari dengan lapak sayur (ilustrasi AI)', 'A traditional market aisle in the morning with vegetable stalls (AI illustration)'],
    'Realistic photo of an empty traditional Indonesian wet market aisle in the early morning: wooden and tiled stalls piled with fresh vegetables (cabbage, tomatoes, long beans, chilies), plastic baskets, tarpaulin roof, hanging bulbs, wet concrete floor, seen from behind the stalls with no shoppers.',
    { tail: 'No people, no faces, no text, no logos, no signs, no price tags' }),
  A('sp-pasar-beras', 'sinyal-pasar', undefined, R43, W2, 2, 'MAHbru4Pxhs',
    ['Karung beras polos dan takaran di lapak pasar (ilustrasi AI)', 'Plain rice sacks and a measuring scoop at a market stall (AI illustration)'],
    'Realistic photo: open plain woven sacks of white rice at a traditional Indonesian market stall, a metal measuring scoop and a tin cup, wooden stall, morning light.',
    { date: '2026-11-23', tail: 'No people, no faces, no text, no logos, no signs, no price tags, no printed markings on the sacks' }),
  A('ru-tempat-usaha', 'rapor-usaha', undefined, R43, W2, 1, 'MAHbhgCXGkI',
    ['Bagian depan toko kecil dengan rolling door setengah terbuka, tanpa papan nama (ilustrasi AI)', 'The front of a small shop with a half-open rolling door, no signboard (AI illustration)'],
    'Realistic smartphone photo of the front of a small one-room shop in an Indonesian town with its metal rolling door half open, painted plaster wall, a small tiled terrace and a potted plant, a motorbike parking area with no motorbikes, daylight. No signboard.'),
  A('km-lokasi-usaha', 'kenal-mitra', undefined, R43, W2, 1, 'MAHbhvV9ReM',
    ['Usaha tempe rumahan: tangan menata tempe berbungkus daun pisang di tampah (ilustrasi AI)', 'Home tempeh business: hands arranging leaf-wrapped tempeh on a bamboo tray (AI illustration)'],
    'Realistic close-up photo of a home tempeh-making business in Indonesia: hands only (no face) arranging soybean tempeh wrapped in banana leaves on bamboo trays, a wooden table, steam, simple kitchen, natural light.',
    { tail: 'No faces, no text, no logos, no signs' }),
  A('km-gudang', 'kenal-mitra', undefined, R43, W2, 2, 'MAHbrik7ZvE',
    ['Gudang kecil berisi tumpukan kardus polos (ilustrasi AI)', 'A small storeroom with stacks of plain cardboard boxes (AI illustration)'],
    'Realistic photo: a small storeroom of an Indonesian home business with neat stacks of plain brown cardboard boxes on wooden pallets, concrete floor, one window, daylight.',
    { date: '2026-11-23', tail: 'No people, no faces, no text, no logos, no signs, no shipping labels' }),
  A('pm-ulasan-pesanan', 'pantau-merek', undefined, R43, W2, 1, 'MAHbhvib-r0',
    ['Foto ulasan pelanggan: nasi ayam goreng dan sambal dalam kotak kertas polos (ilustrasi AI)', 'Customer review photo: fried chicken rice and sambal in a plain paper box (AI illustration)'],
    'Realistic customer review photo taken with a phone: an Indonesian rice meal delivered in a plain brown paper food box, opened on a wooden table, with rice, fried chicken, sambal and vegetables, a plain paper bag beside it, home lighting. Plain packaging with no printing.',
    { statusNote: 'tidak dipakai (cadangan untuk toko makanan; Pantau Merek kini memakai pm-ulasan-kemasan-rusak dan pm-ulasan-produk)', tail: 'No people, no faces, no text, no logos, no signs, no stickers' }),
  A('pm-ulasan-kemasan-rusak', 'pantau-merek', undefined, R43, W2, 1, 'MAHbhgS60Bk',
    ['Foto keluhan pelanggan: kardus kiriman penyok dan robek di satu sudut (ilustrasi AI)', 'Customer complaint photo: a delivery box dented and torn at one corner (AI illustration)'],
    'Realistic customer complaint photo taken with a phone: a plain brown cardboard delivery box that arrived dented and torn at one corner, with the plain kraft product pouch inside slightly crushed, on a tiled floor at home. Plain packaging with no printing.',
    { tail: 'No people, no faces, no text, no logos, no signs, no shipping labels' }),
  A('pm-ulasan-produk', 'pantau-merek', undefined, R43, W2, 2, 'MAHbrmKJxyc',
    ['Foto ulasan: kemasan produk polos dipegang tangan di dekat jendela (ilustrasi AI)', 'Review photo: a plain product pouch held in a hand near a window (AI illustration)'],
    'Realistic customer review photo taken with a phone: a hand holding a plain kraft paper snack pouch with no label near a window, soft daylight, blurred home interior.',
    { date: '2026-11-23', tail: 'No faces, no text, no logos, no signs, no readable labels' }),
  A('ie-panen-padi', 'indeks-ekonomi', undefined, R169, W3, 2, 'MAHbr_XMgZg',
    ['Sawah menguning siap panen (ilustrasi AI)', 'Golden rice fields ready for harvest (AI illustration)'],
    'Realistic landscape photo: golden ripe rice paddies ready for harvest in Java, Indonesia, coconut palms and distant hills, small irrigation channel, clear morning light.', { date: '2026-11-23' }),
]

const LABEL_CHIP = { 'ilustrasi-ai': 'Ilustrasi AI · SIMULASI', ilustrasi: 'Ilustrasi · SIMULASI', 'foto-stok': 'Foto stok · SIMULASI' }
const LABEL_LONG = { 'ilustrasi-ai': 'Ilustrasi AI', ilustrasi: 'Ilustrasi', 'foto-stok': 'Foto stok' }

/** the watermark overlay for one output size (rebuilt per size so the text stays crisp and proportional) */
function overlaySvg(w, h, label) {
  const diag = Math.hypot(w, h)
  const angle = (-Math.atan2(h, w) * 180) / Math.PI
  const big = Math.round(diag * 0.11)
  const chipFs = Math.max(11, Math.round(w * 0.022))
  const chipText = LABEL_CHIP[label]
  const chipW = Math.round(chipText.length * chipFs * 0.6 + chipFs * 1.4)
  const chipH = Math.round(chipFs * 1.9)
  const m = Math.round(w * 0.02)
  const cx = w - m - chipW
  const cy = h - m - chipH
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <g transform="translate(${w / 2} ${h / 2}) rotate(${angle.toFixed(2)})" font-family="Arial, Helvetica, sans-serif" font-weight="700" text-anchor="middle">
    <text x="0" y="${Math.round(big * 0.35)}" font-size="${big}" letter-spacing="${Math.round(big * 0.12)}" fill="#ffffff" fill-opacity="0.22" stroke="#000000" stroke-opacity="0.10" stroke-width="${Math.max(1, Math.round(big * 0.02))}">SIMULASI</text>
  </g>
  <rect x="${cx}" y="${cy}" width="${chipW}" height="${chipH}" rx="${Math.round(chipH * 0.25)}" fill="#0a0818" fill-opacity="0.66"/>
  <text x="${cx + chipW / 2}" y="${cy + chipH * 0.66}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${chipFs}" fill="#ffffff" text-anchor="middle">${chipText}</text>
</svg>`)
}

const fileOf = (a, w, fmt) => join(OUT, a.group, `${a.id}-${w}.${fmt}`)

async function build(a) {
  const sharp = require('sharp')
  const src = join(RAW, `${a.id}.jpg`)
  if (!existsSync(src)) return false
  mkdirSync(join(OUT, a.group), { recursive: true })
  const meta = await sharp(src).metadata()
  for (const w of a.w) {
    if (w > meta.width) throw new Error(`${a.id}: raw is ${meta.width}px, cannot make ${w}`)
    const h = Math.round(w / a.aspect)
    const base = await sharp(src).rotate().resize(w, h, { fit: 'cover', position: 'attention' }).toBuffer()
    const marked = sharp(base).composite([{ input: overlaySvg(w, h, a.label), top: 0, left: 0 }])
    const buf = await marked.toBuffer()
    await sharp(buf).avif({ quality: AVIF_Q, effort: 5 }).toFile(fileOf(a, w, 'avif'))
    await sharp(buf).webp({ quality: WEBP_Q, effort: 5 }).toFile(fileOf(a, w, 'webp'))
  }
  return true
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`
function sizes(a) {
  const out = {}
  for (const w of a.w) {
    const f = { avif: fileOf(a, w, 'avif'), webp: fileOf(a, w, 'webp') }
    if (!existsSync(f.avif) || !existsSync(f.webp)) return null
    out[w] = { avif: statSync(f.avif).size, webp: statSync(f.webp).size }
  }
  return out
}

function writeMeta() {
  const ready = []
  for (const a of ASSETS) {
    const s = a.media && a.status !== 'svg' ? sizes(a) : null
    if (s) ready.push({ a, s })
  }
  const esc = (s) => JSON.stringify(s)
  const lines = ready.map(({ a, s }) => {
    const bytes = Object.entries(s).map(([w, v]) => `${w}: ${Math.max(v.avif, v.webp)}`).join(', ')
    return `  { id: ${esc(a.id)}, group: ${esc(a.group)}, kind: 'photo',${a.region ? ` region: ${esc(a.region)},` : ''} widths: [${a.w.join(', ')}], formats: ['avif', 'webp'], aspect: ${+a.aspect.toFixed(4)}, alt: { id: ${esc(a.alt.id)}, en: ${esc(a.alt.en)} }, label: ${esc(a.label)}, credit: ${esc(a.id)}, bytes: { ${bytes} } },`
  })
  writeFileSync(
    MANIFEST,
    `/**
 * media/manifest.ts (LAZY: import only through \`loadMediaManifest()\` in SimPhoto.tsx, never statically) — every
 * realistic photo the demos may show. GENERATED by tools/media.mjs (lane C, Tahap 13): edit ASSETS there, then run
 * \`node tools/media.mjs --meta\`. Files: public/media/<group>/<id>-<w>.<avif|webp>, SIMULASI watermark burnt in.
 * Credits per id: docs/assets/credits.md. An id that is not listed here shows the caller's SVG fallback.
 * \`bytes\` = the larger of the AVIF / WebP file per width.
 */
import type { MediaAsset, MediaManifest } from './photo-types'

export const MEDIA: MediaManifest = [
${lines.join('\n')}
]

export const MEDIA_BY_ID: ReadonlyMap<string, MediaAsset> = new Map(MEDIA.map((a) => [a.id, a]))
`,
  )
  // credits
  const date = '2026-11-21'
  const rows = ASSETS.map((a) => {
    const prod = a.media && a.status !== 'svg' && sizes(a)
    const why = a.note ?? (a.media ? 'file belum dibangun' : 'belum dibangkitkan: kuota Canva generate-image masuk quota_cooldown setelah 23 gambar P1 pada 21 Nov 2026; prompt di bawah siap dipakai')
    const status = a.statusNote ?? (prod ? 'dipakai' : `fallback SVG (${why})`)
    return `### ${a.id}\n- Status: ${status}\n- Grup/region: ${a.group}${a.region ? ` / ${a.region}` : ' / netral'}\n- Label: ${LABEL_LONG[a.label]} (chip "${LABEL_CHIP[a.label]}" + watermark SIMULASI diagonal di piksel)\n- Sumber: ${a.media ? `Canva generate-image (AI), lalu create-design + export-design JPG q92 w1600` : '—'}\n- Canva media id: ${a.media ?? '—'}${a.rejected?.length ? `\n- Ditolak (media id): ${a.rejected.join(', ')}` : ''}\n- Tanggal: ${a.date ?? date}\n- Prompt: "${a.prompt}"\n`
  })
  mkdirSync(join(ROOT, 'docs', 'assets'), { recursive: true })
  writeFileSync(
    CREDITS,
    `# Kredit aset foto (Tahap 13)

Dibangkitkan oleh \`tools/media.mjs\` (lajur C). Semua foto di \`public/media/\` adalah **ilustrasi buatan AI**
(Canva generate-image) untuk simulasi; tidak ada yang merupakan foto kejadian nyata. Setiap file membawa watermark
"SIMULASI" diagonal (opasitas ±0,22) dan chip label di sudut kanan bawah yang ditanam di piksel; SimPhoto juga
menampilkan chip "SIMULASI" + label di atas gambar. Metadata (EXIF/XMP) dibuang.

Aturan isi yang diperiksa visual per foto: tanpa wajah yang bisa dikenali, tanpa logo/merek, tanpa lambang daerah atau
stempel, tanpa plat nomor atau teks yang terbaca, tampilan sesuai region. Catatan pemeriksaan ulang (Tahap 13 bagian 3):
dua foto memuat sosok manusia kecil yang tidak bisa dikenali — \`sw-air-rumah-bandung\` (bingkai foto berisi potret
seseorang di atas lemari, ±10 px tinggi pada varian 960) dan \`sp-pasar-lapak\` (satu orang buram berbaju putih di lorong
jauh, tanpa wajah terlihat). Keduanya bukan orang nyata yang bisa dikenali; dibangkitkan ulang tanpa sosok/bingkai
bila kuota Canva memungkinkan.

Resep yang terbukti (23 Nov 2026): brief \`create-design\` harus tegas meminta satu foto penuh tanpa kolase, judul,
ikon, panel warna, atau teks; brief pendek "single full-bleed photo, no text" dua kali menghasilkan kolase/judul.

**Lisensi / pertanyaan pemilik:** gambar dibangkitkan di akun Canva milik pemilik proyek (konektor claude.ai Canva).
Pemilik perlu memastikan paket Canva-nya mengizinkan penggunaan komersial gambar hasil AI (Canva AI / Magic Media
terms) sebelum situs dipakai untuk penawaran berbayar. Sampai dikonfirmasi, perlakukan sebagai aset demo.

Membuat ulang: buka media id di Canva, \`create-design\` (referensi = media id, "single full-bleed photo, no text"),
\`export-design\` JPG q92 lebar 1600, simpan ke \`.shots/t13-c/raw/<id>.jpg\`, lalu \`node tools/media.mjs --only <id>\`.

${rows.join('\n')}`,
  )
  return ready
}

function report(ready) {
  let total = 0
  for (const f of readdirSync(OUT, { recursive: true })) {
    const p = join(OUT, String(f))
    if (statSync(p).isFile()) total += statSync(p).size
  }
  console.log('id'.padEnd(36), 'w'.padStart(5), 'avif'.padStart(10), 'webp'.padStart(10))
  for (const { a, s } of ready) for (const [w, v] of Object.entries(s)) console.log(a.id.padEnd(36), String(w).padStart(5), kb(v.avif).padStart(10), kb(v.webp).padStart(10))
  // per-story weight: a story shows at most ~4 photos of one product at 960 px (DPR 2 at the 320-480 CSS px cards)
  const byGroup = new Map()
  for (const { a, s } of ready) {
    const v = s[960] ?? s[Math.max(...Object.keys(s).map(Number))]
    byGroup.set(a.group, [...(byGroup.get(a.group) ?? []), { avif: v.avif, webp: v.webp }])
  }
  for (const [g, list] of byGroup) {
    const top = (k) => list.map((x) => x[k]).sort((x, y) => y - x).slice(0, 4).reduce((t, x) => t + x, 0)
    console.log(`story budget ${g.padEnd(16)} worst 4 photos @960: avif ${kb(top('avif'))}, webp ${kb(top('webp'))} (limit 400 KB)`)
  }
  console.log(`assets: ${ready.length} ready, ${ASSETS.length - ready.length} fallback SVG; public/media total ${kb(total)} (${(total / 1048576).toFixed(2)} MB)`)
}

const args = process.argv.slice(2)
const only = args.includes('--only') ? new Set(args[args.indexOf('--only') + 1].split(',')) : null
if (!args.includes('--meta') && !args.includes('--report')) {
  mkdirSync(OUT, { recursive: true })
  for (const a of ASSETS) {
    if (only && !only.has(a.id)) continue
    if (a.status === 'svg') continue
    const done = await build(a)
    if (done) console.log('built', a.id)
  }
}
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true })
const ready = args.includes('--report') ? ASSETS.map((a) => ({ a, s: sizes(a) })).filter((x) => x.s) : writeMeta()
report(ready)
