/**
 * docs/units.ts — Tahap 14: the short place labels demos print next to a kecamatan / desa name, in the running region's
 * own words (contract §3). Every kabupaten/kota pack keeps the labels it always had ("Kec. Trucuk", "Desa Sranak",
 * "Kel. Sukajadi"); in DIY (a provinsi pack) a unit is named after its kabupaten/kota's terms: "Kapanewon Depok",
 * "Kemantren Jetis", "Kalurahan Glagaharjo", "Kelurahan Terban" (no common abbreviation, so written in full). EN keeps
 * "district" for a kecamatan and uses the local word for a DIY unit ("Kapanewon Depok").
 *
 * Reads the world's current pack (world/util currentRegion, set when a world loads), so a label follows a region switch
 * on the next render. Pass the unit id when you have it: two DIY units share the name "Jetis" (Bantul, Kota
 * Yogyakarta); by name alone the flood story's unit wins. Tiny and import-free beyond util (no gov.ts tables).
 */
import { currentRegion } from '../world/util'

type Unit = { id: string; name: string; kabupatenId?: string }

/** the pack unit of a kecamatan (by id, else by name: a scenario flood unit first) — DIY only */
function unit(name: string, id?: string | null): { word: 'Kapanewon' | 'Kemantren' | null } {
  const p = currentRegion()
  if (p?.type !== 'provinsi') return { word: null }
  const ks: readonly Unit[] = p.kecamatan
  const flood = p.scenario.floodKecamatanIds
  const k = id ? ks.find((x) => x.id === id) : ks.filter((x) => x.name === name).sort((a, b) => +flood.includes(b.id) - +flood.includes(a.id))[0]
  const t = p.kabupaten?.find((b) => b.id === k?.kabupatenId)?.terms.kecamatan
  return { word: t === 'kemantren' ? 'Kemantren' : 'Kapanewon' }
}

/** "Kec. Trucuk" · DIY "Kapanewon Depok" / "Kemantren Jetis" */
export function kecLabel(name: string, id?: string | null): string {
  const w = unit(name, id).word
  return `${w ?? 'Kec.'} ${name}`
}

/** EN: "Trucuk district" · DIY "Kapanewon Depok" */
export function kecLabelEn(name: string, id?: string | null): string {
  const w = unit(name, id).word
  return w ? `${w} ${name}` : `${name} district`
}

/** the word alone, capitalised: "Kecamatan" · DIY "Kapanewon" / "Kemantren" (lower-case it mid-sentence) */
export function kecWord(name = '', id?: string | null): string {
  return unit(name, id).word ?? 'Kecamatan'
}

/**
 * "Desa Sranak" / "Kel. Sukajadi" (`short`, the default) or "Kelurahan Sukajadi" (`short` false) · DIY: "Kalurahan
 * Glagaharjo" (a `kind: 'desa'` unit in the 4 kabupaten) / "Kelurahan Terban". `kind` is the unit's legal status.
 */
export function desaLabel(name: string, kind: string | undefined, short = true): string {
  const prov = currentRegion()?.type === 'provinsi'
  return kind === 'kelurahan' ? `${short && !prov ? 'Kel.' : 'Kelurahan'} ${name}` : `${prov ? 'Kalurahan' : 'Desa'} ${name}`
}

/**
 * A desa-level unit whose legal status the caller does not know: "Desa Sranak" in a kabupaten pack (`abbr`, e.g.
 * "Ds."), "Kelurahan X" / "Kel. X" in a kota pack (a kota has only kelurahan), DIY by its kabupaten/kota: "Kalurahan X"
 * (the 4 kabupaten) / "Kelurahan X" (Kota Yogyakarta).
 */
export function desaIn(desa: string, kecName = '', kecId?: string | null, abbr = 'Desa'): string {
  if (currentRegion()?.type === 'kota') return `${abbr === 'Desa' ? 'Kelurahan' : 'Kel.'} ${desa}`
  const w = unit(kecName, kecId).word
  return `${w === 'Kemantren' ? 'Kelurahan' : w ? 'Kalurahan' : abbr} ${desa}`
}

/**
 * A seeded address ("Desa X, Kec. Y" / "Kel. X, Kec. Y", world/seed.ts) in the running region's words: DIY "Kalurahan X,
 * Kapanewon Y" / "Kelurahan X, Kemantren Y". Any other region gets it back unchanged.
 */
export function placeWords(addr: string): string {
  const p = currentRegion()
  if (p?.type !== 'provinsi') return addr
  return addr.replace(/(?:Desa|Kel\.) ([^,]+), Kec\. ([^,]+)$/, (_, d: string, k: string) => {
    // the unit that holds this desa (two DIY units are called "Jetis")
    const id = p.kecamatan.find((x) => x.name === k && x.desa.some((y) => y.name === d))?.id
    return `${desaIn(d, k, id)}, ${kecLabel(k, id)}`
  })
}
