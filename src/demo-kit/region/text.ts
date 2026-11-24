/**
 * region/text.ts — the full language-aware label set of one pack (the lab, src/demo-kit/_showcase/region.tsx).
 * Moved out of loader.ts in Tahap 14 so no demo chunk carries these tables; demos use regionLabel() (demo-kit/i18n)
 * for pickers and region/gov.ts for government and unit names.
 */
import type { Lang } from '../../lib/i18n'
import type { ComplaintCategory, RegionPack } from './types'
import { REGION_TYPE_LABEL, provinceLabel } from '../i18n'

type Bi = { id: string; en: string }
type Template = RegionPack['languages']['samples']['complaintTemplates'][number]

const CATEGORY_LABEL: Record<ComplaintCategory, Bi> = {
  banjir: { id: 'Banjir', en: 'Flood' },
  'jalan-rusak': { id: 'Jalan rusak', en: 'Damaged road' },
  sampah: { id: 'Sampah', en: 'Rubbish' },
  pju: { id: 'Lampu jalan', en: 'Street light' },
  'air-bersih': { id: 'Air bersih', en: 'Clean water' },
  'pohon-tumbang': { id: 'Pohon tumbang', en: 'Fallen tree' },
  pungli: { id: 'Pungli', en: 'Illegal levy' },
  kesehatan: { id: 'Kesehatan', en: 'Health' },
  sekolah: { id: 'Sekolah', en: 'School' },
  adminduk: { id: 'Adminduk', en: 'Civil registry' },
  bansos: { id: 'Bansos', en: 'Social aid' },
  lainnya: { id: 'Lainnya', en: 'Other' },
}

const LANG_NAME: Record<string, Bi> = {
  jv: { id: 'Basa Jawa', en: 'Javanese' },
  su: { id: 'Basa Sunda', en: 'Sundanese' },
  min: { id: 'Baso Minang', en: 'Minangkabau' },
  bug: { id: 'Basa Ugi', en: 'Buginese' },
  bjn: { id: 'Bahasa Banjar', en: 'Banjarese' },
  mad: { id: 'Bhasa Madhura', en: 'Madurese' },
  bal: { id: 'Basa Bali', en: 'Balinese' },
  bat: { id: 'Bahasa Batak', en: 'Batak' },
  other: { id: 'Bahasa daerah', en: 'Regional language' },
}

export const pick = (b: Bi, lang: Lang): string => b[lang]

/** Intl formatters are costly to build: one pair per language */
const NF = new Map<Lang, [Intl.NumberFormat, Intl.NumberFormat]>()
function formatters(lang: Lang): [Intl.NumberFormat, Intl.NumberFormat] {
  let f = NF.get(lang)
  if (!f) {
    const loc = lang === 'id' ? 'id-ID' : 'en-GB'
    f = [new Intl.NumberFormat(loc), new Intl.NumberFormat(loc, { maximumFractionDigits: 1, minimumFractionDigits: 1 })]
    NF.set(lang, f)
  }
  return f
}

/**
 * Language-aware labels for one pack. `name` is localised ("Bojonegoro Regency" in EN, a provinsi pack's `nameEn`),
 * numbers use the locale's separators, and template text can be read in the regional language or a translation.
 */
export function regionText(pack: RegionPack, lang: Lang) {
  const [nf, nf1] = formatters(lang)
  const type = REGION_TYPE_LABEL[pack.type][lang]
  const desaCount = pack.kecamatan.reduce((a, k) => a + k.desa.length, 0)
  const prov = pack.type === 'provinsi'
  const name = lang === 'id' ? pack.name : (pack.nameEn ?? `${pack.shortName} ${type}`)
  return {
    /** "Kabupaten Bojonegoro" / "Bojonegoro Regency" */
    name,
    shortName: pack.shortName,
    typeLabel: type,
    /** "Bojonegoro, Jawa Timur" / "Bojonegoro, East Java"; a provinsi pack: its name */
    place: prov ? name : `${pack.shortName}, ${provinceLabel(pack.province, lang)}`,
    num: (n: number) => nf.format(n),
    /** "1,4 juta" / "1.4 million" */
    millions: (n: number) => `${nf1.format(n / 1e6)} ${lang === 'id' ? 'juta' : 'million'}`,
    /** "1,4 juta jiwa · 28 kecamatan · 430 desa/kelurahan · 2.307 km²" (provinsi: "· 5 kabupaten/kota ·" first, generic unit words) */
    summary:
      `${nf1.format(pack.stats.population / 1e6)} ${lang === 'id' ? 'juta jiwa' : 'million people'} · ` +
      (prov ? `${pack.kabupaten?.length ?? 0} ${lang === 'id' ? 'kabupaten/kota' : 'regencies/cities'} · ` : '') +
      `${pack.kecamatan.length} ${lang === 'id' ? (prov ? 'kapanewon/kemantren/kecamatan' : 'kecamatan') : 'districts'} · ` +
      `${nf.format(desaCount)} ${lang === 'id' ? (prov ? 'kalurahan/kelurahan/desa' : 'desa/kelurahan') : 'villages'} · ${nf.format(Math.round(pack.stats.area_km2))} km²`,
    statsSource: `${lang === 'id' ? 'Sumber' : 'Source'}: ${pack.stats.source}`,
    languageName: (code: string) => (LANG_NAME[code] ?? LANG_NAME.other!)[lang],
    category: (c: ComplaintCategory) => CATEGORY_LABEL[c][lang],
    /** template text in the regional language ('regional') or translated to the UI language */
    template: (t: Template, mode: 'regional' | 'translation' = 'translation') => (mode === 'regional' ? t.text : t.translation[lang]),
    kecamatanName: (id: string) => pack.kecamatan.find((k) => k.id === id)?.name ?? id,
    /** short attribution line for a map corner: every distinct licence, de-duplicated */
    attribution: [...new Set(pack.sources.filter((s) => /ODbL|CC BY/.test(s.license)).map((s) => (/ODbL/.test(s.license) ? '© OpenStreetMap contributors' : `HDX COD-AB (${s.license})`)))].join(' · '),
  }
}
export type RegionText = ReturnType<typeof regionText>
