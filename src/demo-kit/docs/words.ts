/**
 * docs/words.ts — Tahap 14: region/gov.ts in short, for modules in a demo's first load (Cek Berkas, Naskah Pintar,
 * Awas Belanja): gov.ts is one shared chunk (about 0.8 KB gz), these few lines are not. Same answers as gov.ts
 * kecamatanWord / kecamatanHead / desaWord / desaHead / areaOf / headTitle for every pack, read from the pack passed in
 * (titles only; the Governor is never a head here, contract §5). Label helpers that read the running world's region
 * are in docs/units.ts.
 */
type Kab = { id: string; name: string; shortName: string; kind: 'kabupaten' | 'kota'; terms: { kecamatan: string; desa: string } }
/** what the pack-driven helpers read (a RegionPack satisfies it) */
export interface UnitPack {
  type?: string
  shortName: string
  kabupaten?: readonly Kab[]
  kecamatan: readonly { id: string; kabupatenId?: string }[]
}
const kabIn = (p: UnitPack, kecId?: string | null) => p.kabupaten?.find((b) => b.id === p.kecamatan.find((k) => k.id === kecId)?.kabupatenId)

/** the ID words of a unit: kec "Kecamatan" / "Kapanewon" / "Kemantren", its head, the desa word by legal `kind`, its head */
export function wordsOf(p: UnitPack, kecId: string | null | undefined, kind?: string): { kec: string; head: string; desa: string; desaHead: string } {
  const t = kabIn(p, kecId)?.terms
  const kec = t?.kecamatan === 'kemantren' ? 'Kemantren' : t?.kecamatan === 'kapanewon' ? 'Kapanewon' : 'Kecamatan'
  const kal = kind !== 'kelurahan' && t?.desa === 'kalurahan'
  return {
    kec,
    head: kec === 'Kemantren' ? 'Mantri Pamong Praja' : kec === 'Kapanewon' ? 'Panewu' : 'Camat',
    desa: kind === 'kelurahan' ? 'Kelurahan' : kal ? 'Kalurahan' : 'Desa',
    desaHead: kind === 'kelurahan' || kal ? 'Lurah' : 'Kepala Desa',
  }
}

/** the kabupaten/kota that issues a unit's local documents (DIY: the unit's own; else the pack) */
export function areaIn(p: UnitPack, kecId?: string | null): { shortName: string; kota: boolean } {
  const b = kabIn(p, kecId) ?? (p.type === 'provinsi' ? p.kabupaten?.[0] : undefined)
  return b ? { shortName: b.shortName, kota: b.kind === 'kota' } : { shortName: p.shortName, kota: p.type === 'kota' }
}

/** the role that signs / approves / is briefed: Bupati · Wali Kota · Sekda DIY (title only) */
export const headOf = (p: { type?: string; shortName: string }): { id: string; en: string } =>
  p.type === 'kota' ? { id: 'Wali Kota', en: 'Mayor' } : p.type === 'provinsi' ? { id: `Sekda ${p.shortName}`, en: `${p.shortName} Regional Secretary` } : { id: 'Bupati', en: 'Regent' }
