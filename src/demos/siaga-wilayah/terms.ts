/**
 * siaga-wilayah/terms.ts — Tahap 14: the unit word in front of a kecamatan-level name, from the pack through
 * region/gov.ts: "Kec. Kalitidu" · "Kapanewon Cangkringan" · "Kemantren Jetis" (DIY). Never hard-coded.
 * The lazy dialog / Geo-AI parts also take the unit labels of a list from here (two DIY units are called "Jetis").
 */
import { isProvince, kabupatenOf, kecamatanWord, type TermSource } from '../../demo-kit/region/gov'

type Pack = Omit<TermSource, 'kecamatan'> & { kecamatan: readonly { id: string; name: string; kabupatenId?: string }[] }

/** Labels for totals that can span both Kota Yogyakarta and the DIY regencies. */
export function forecastUnits(pack: { type?: string } | null | undefined, lang: 'id' | 'en') {
  if (isProvince(pack)) return { local: 'kalurahan/kelurahan', district: 'kapanewon/kemantren' }
  return lang === 'id' ? { local: 'desa', district: 'kecamatan' } : { local: 'villages', district: 'districts' }
}

export function kecPre(pack: TermSource | null | undefined, kecamatanId: string | null | undefined): string {
  const w = pack ? kecamatanWord(pack, kecamatanId).id : 'Kecamatan'
  return w === 'Kecamatan' ? 'Kec.' : w
}

/** a unit's name in a pick list: a provinsi pack adds the kabupaten/kota to a name two units share ("Jetis (Bantul)") */
export function unitLabel(pack: Pack | null | undefined, id: string): string {
  const k = pack?.kecamatan.find((x) => x.id === id)
  if (!pack || !k) return id
  if (!isProvince(pack) || pack.kecamatan.filter((x) => x.name === k.name).length < 2) return k.name
  const b = kabupatenOf(pack, id)
  return b ? `${k.name} (${b.shortName})` : k.name
}

/** the unit behind a label of unitLabel or a bare name (two units share it: the scenario's flood unit first) */
export function unitIdOf(pack: Pack & { scenario?: { floodKecamatanIds: readonly string[] } }, label: string): string | undefined {
  const m = / \(([^)]+)\)$/.exec(label)
  const name = m ? label.slice(0, m.index) : label
  const hits = pack.kecamatan.filter((k) => k.name.toLowerCase() === name.toLowerCase() && (!m || kabupatenOf(pack, k.id)?.shortName === m[1]))
  const fl = pack.scenario?.floodKecamatanIds ?? []
  return hits.sort((a, b) => +fl.includes(b.id) - +fl.includes(a.id))[0]?.id
}

/**
 * The area of a warning in the region's words: "Kec. Kalitidu, Trucuk" (a kabupaten/kota pack, as before) · DIY each
 * unit with its own word, which also tells the two "Jetis" apart: "Kemantren Jetis, Kemantren Gondokusuman, Kapanewon
 * Jetis". EN: "District Kalitidu" / "the districts of …" · DIY "Kemantren Jetis, …".
 */
export function areaWords(pack: Parameters<typeof unitIdOf>[0] | null | undefined, labels: readonly string[], lang: 'id' | 'en'): string {
  const bare = (l: string) => l.replace(/ \([^)]+\)$/, '')
  if (!pack || !isProvince(pack)) return `${lang === 'id' ? 'Kec.' : labels.length > 1 ? 'the districts of' : 'District'} ${labels.join(', ')}`
  return labels.map((l) => `${kecamatanWord(pack, unitIdOf(pack, l))[lang]} ${bare(l)}`).join(', ')
}
