/**
 * naskah-pintar/scan.ts — the incoming letters as the active region's own scans (Tahap 13 realism, spec §8.3 "surat
 * masuk berupa pindaian meyakinkan, tanda tangan dan stempel spesimen generik").
 *
 * The kit's sample letters (docs/samples/letters.ts) are Bojonegoro letters (Kecamatan Kalitidu, Desa Ngujo, Bengawan
 * Solo, "di - BOJONEGORO"). For another region pack this module rewrites a copy of each letter: the letterhead, the
 * addressee ("Bupati" → "Wali Kota" in a kota), kecamatan / desa (a kelurahan gets "Lurah"), the river, the province
 * and the AI summary / disposition texts, so a Bandung or Padang visitor never reads a Bojonegoro letter. In every
 * region the rubber stamp reads SPESIMEN in its centre and the signature line says it is a specimen signature: generic
 * specimen stamps, never an agency's real one. Left-aligned runs that grow push the run after them on the same line
 * and the OCR boxes are re-measured, so the boxes still land on the glyphs. Pure, cached per pack. Loaded only by the
 * lazy Surat Masuk / Assistant chunks (through inbox.ts).
 */
import { runBox, unionBox } from '../../demo-kit/docs/measure'
import type { Bi, Box, LetterMeta, Run, SampleDoc, Shape } from '../../demo-kit/docs/types'
import { floodAnchor } from '../../demo-kit/region/anchor'
import type { RegionPack } from '../../demo-kit/region/types'
import { areaIn, headOf, wordsOf } from '../../demo-kit/docs/words'

/** the centre word of every specimen stamp */
export const SPECIMEN = 'SPESIMEN'
const SIGN_FROM = '( tanda tangan elektronik dummy )'
const SIGN_TO = '( tanda tangan spesimen )'

/** provincial capitals of the packs' provinces (the provincial agency's letter is sent from there) */
const CAPITAL: Readonly<Record<string, string>> = { 'Jawa Timur': 'Surabaya', 'Jawa Barat': 'Bandung', 'Sumatera Barat': 'Padang', 'Daerah Istimewa Yogyakarta': 'Yogyakarta' }

interface Swap {
  re: RegExp
  map: Map<string, string>
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const swapCache = new WeakMap<RegionPack, Swap | null>()

/** the replacement table of a pack (null for Bojonegoro, the letters' own region) */
function swapFor(pack: RegionPack | null): Swap | null {
  if (!pack || pack.id === 'bojonegoro') return null
  const hit = swapCache.get(pack)
  if (hit !== undefined) return hit
  const a = floodAnchor(pack)
  // Tahap 14, a provinsi pack (DIY): the local letters come from the anchor's kabupaten/kota (Kota Yogyakarta, its
  // kemantren and kelurahan), and what a kabupaten letter addresses to the Bupati goes to the Sekda DIY (docs/words headOf;
  // never the Governor, contract §5); the provincial agency's circular comes from the Pemerintah Daerah DIY
  const prov = pack.type === 'provinsi'
  const area = areaIn(pack, a.kecamatanId)
  const kota = area.kota
  const S = area.shortName
  const head = headOf(prov ? pack : { type: area.kota ? 'kota' : 'kabupaten', shortName: S })
  const ws = wordsOf(pack, a.kecamatanId, a.desaKind)
  const kecW = ws.kec
  const kecH = ws.head
  const desaW = ws.desa
  const flood = a.floodKecamatan.filter((k) => k !== a.kecamatan)
  const others = pack.kecamatan.map((k) => k.name).filter((n) => n !== a.kecamatan && !a.floodKecamatan.includes(n))
  const pick = (list: string[], i: number, fb: string) => list[i] ?? list[0] ?? fb
  const kel = a.desaKind === 'kelurahan'
  const kal = desaW === 'Kalurahan'
  const pairs: [string, string][] = []
  const add = (from: string, to: string) => {
    pairs.push([from, to])
    pairs.push([from.toUpperCase(), to.toUpperCase()])
  }
  // the provincial circular keeps "Bupati/Wali Kota se-<province>"
  add('Bupati/Wali Kota se-Jawa Timur', `Bupati/Wali Kota se-${pack.province}`)
  if (prov) add('Pemerintah Provinsi Jawa Timur', `Pemerintah Daerah ${pack.name}`)
  add('Pemerintah Kabupaten Bojonegoro', `Pemerintah ${kota ? 'Kota' : 'Kabupaten'} ${S}`)
  add('Kabupaten Bojonegoro', `${kota ? 'Kota' : 'Kabupaten'} ${S}`)
  add('Kab. Bojonegoro', `${kota ? 'Kota' : 'Kab.'} ${S}`)
  add('Bupati Bojonegoro', prov ? head.id : `${kota ? 'Wali Kota' : 'Bupati'} ${S}`)
  add('Pemerintah Desa Ngujo', `${kel ? 'Kelurahan' : `Pemerintah ${desaW}`} ${a.desa}`)
  add('Kepala Desa Ngujo', `${ws.desaHead} ${a.desa}`)
  add('Desa Ngujo', `${desaW} ${a.desa}`)
  pairs.push(['Ngujo village hall', `${a.desa} ${kel ? 'kelurahan' : kal ? 'kalurahan' : 'village'} hall`])
  pairs.push(['Head of Ngujo village', kel || kal ? `Head of ${a.desa} ${desaW.toLowerCase()}` : `Head of ${a.desa} village`])
  add('Kecamatan Kalitidu', `${kecW} ${a.kecamatan}`)
  const o0 = pick(others, 0, S)
  add('Kecamatan Kapas', `${wordsOf(pack, pack.kecamatan.find((k) => k.name === o0)?.id).kec} ${o0}`)
  add('Camat Kalitidu', `${kecH} ${a.kecamatan}`)
  // the town kecamatan "Bojonegoro" in the flood lists is a kecamatan, not the kabupaten
  const third = pick(flood, 2, pick(others, 0, a.kecamatan))
  add('Kalitidu, Bojonegoro', `${a.kecamatan}, ${third}`)
  add('Kalitidu, dan Bojonegoro', `${a.kecamatan}, dan ${third}`)
  pairs.push(['Kalitidu and Bojonegoro', `${a.kecamatan} and ${third}`])
  add('Ngujo', a.desa)
  add('Kalitidu', a.kecamatan)
  add('Trucuk', pick(flood, 0, a.kecamatan))
  add('Kanor', pick(flood, 1, a.kecamatan))
  add('Kapas', pick(others, 0, S))
  add('Balen', pick(others, 1, S))
  add('Sumberrejo', pick(others, 2, S))
  if (a.river) add('Bengawan Solo', a.river)
  add('Jawa Timur', pack.province)
  add('Surabaya', CAPITAL[pack.province] ?? S)
  add('Bojonegoro', S)
  if (kota || prov) {
    pairs.push(['Bupati', head.id])
    pairs.push(['the Regent', `the ${head.en}`])
    pairs.push(['Regent', head.en])
  }
  const map = new Map<string, string>()
  for (const [f, t] of pairs) if (!map.has(f)) map.set(f, t)
  const words = [...map.keys()].sort((x, y) => y.length - x.length)
  const out: Swap = { re: new RegExp(`(?<![\\w-])(?:${words.map(esc).join('|')})(?![\\w])`, 'g'), map }
  swapCache.set(pack, out)
  return out
}

const tx = (s: string, w: Swap | null): string => (w ? s.replace(w.re, (m) => w.map.get(m) ?? m) : s)
const bi = <T extends Bi>(b: T, w: Swap | null): T => ({ ...b, id: tx(b.id, w), en: tx(b.en, w) })

function rewrite(doc: SampleDoc, w: Swap | null): SampleDoc {
  const runs: Run[] = doc.runs.map((r) => ({ ...r }))
  const touched = new Set<string>()
  const shifts: { y: number; from: number; dx: number }[] = []
  for (const r of runs) {
    const next = r.text === SIGN_FROM ? SIGN_TO : tx(r.text, w)
    if (next === r.text) continue
    const before = runBox(r, 0)
    r.text = next
    if (r.field) touched.add(r.field)
    if (!r.anchor || r.anchor === 'start') {
      const dx = runBox(r, 0).w - before.w
      if (Math.abs(dx) > 0.5) shifts.push({ y: r.y, from: before.x + before.w - 10, dx })
    }
  }
  for (const s of shifts)
    for (const r of runs)
      if (Math.abs(r.y - s.y) < 2.5 && r.x > s.from) {
        r.x += s.dx
        if (r.field) touched.add(r.field)
      }
  const overlays: Shape[] = doc.overlays.map((s) => (s.t === 'seal' ? { ...s, top: tx(s.top, w), center: SPECIMEN } : s))
  const fields = doc.fields.map((f) => {
    const value = tx(f.value, w)
    const own = runs.filter((r) => r.field === f.key)
    const box: Box = touched.has(f.key) && own.length ? unionBox(own.map((r) => runBox(r))) : f.box
    return value === f.value && box === f.box ? f : { ...f, value, box }
  })
  const m = doc.meta as LetterMeta
  const meta: LetterMeta =
    m.kind === 'letter'
      ? {
          ...m,
          from: tx(m.from, w),
          to: tx(m.to, w),
          subject: bi(m.subject, w),
          summary: m.summary.map((x) => bi(x, w)) as LetterMeta['summary'],
          disposition: { ...m.disposition, instruction: bi(m.disposition.instruction, w), note: bi(m.disposition.note, w) },
        }
      : m
  return { ...doc, title: bi(doc.title, w), caption: bi(doc.caption, w), runs, overlays, fields, meta }
}

const docCache = new WeakMap<object, Map<string, SampleDoc>>()
const NO_PACK = {}

/** the sample letter as a scan of the active region, with a specimen stamp and signature line (cached) */
export function regionalLetter(doc: SampleDoc, pack: RegionPack | null): SampleDoc {
  const w = swapFor(pack)
  const key: object = (w && pack) || NO_PACK
  let m = docCache.get(key)
  if (!m) docCache.set(key, (m = new Map()))
  const hit = m.get(doc.id)
  if (hit) return hit
  const out = rewrite(doc, w)
  m.set(doc.id, out)
  return out
}

/** a pack-aware text swap for strings outside the scan (fallback captions) */
export const regionalText = (s: string, pack: RegionPack | null): string => tx(s, swapFor(pack))
