/**
 * region/gov.ts — Tahap 14: who governs a region and what its units are called, in ID + EN, read from the pack
 * (no region hard-coded). Contract: docs/build/tahap14-contract.md §3.
 *
 *   govShort / govLong   "Pemkab Bojonegoro" · "Pemkot Bandung" · "Pemda DIY"          (replaces every literal "Pemkab")
 *   headTitle            the role that signs, approves and is briefed: Bupati · Wali Kota · Sekda DIY (a provinsi pack)
 *   leaderDesk           where a summary goes: "meja Bupati" · "meja Wali Kota" · "meja Gubernur"
 *   areaOf               the kabupaten/kota a unit belongs to (a provinsi pack: from kabupaten[]; else the pack itself)
 *   kecamatanWord/Head   Kecamatan · Kapanewon · Kemantren  /  Camat · Panewu · Mantri Pamong Praja
 *   desaWord/Head        Desa · Kalurahan · Kelurahan  /  Kepala Desa · Lurah
 *
 * HONESTY (spec §9.1, contract §5): officials are titles only. The Gubernur DIY is a real person: nothing here (or in
 * any caller) quotes, signs, decides or greets in the Governor's name; the only use of the title is the destination
 * "dikirim ke meja Gubernur" (leaderDesk / sentToDesk). Approvals and briefings in DIY go to Sekda DIY or a Kepala OPD.
 *
 * Size: zero runtime imports, a few small tables; import only the functions you use (tree-shaken). Not in demo-core,
 * so a demo pays for it only where it calls it.
 */
import type { Kabupaten, UnitTerms } from './types'

type Bi = { id: string; en: string }
type RegionType = 'kabupaten' | 'kota' | 'provinsi'

/** what the government helpers read: a RegionPack, a REGIONS row, or a Kabupaten mapped to { type: kind, … } */
export interface GovSource {
  type?: RegionType | string
  shortName: string
  /** "Kabupaten Bojonegoro" / "Daerah Istimewa Yogyakarta" (govLong; falls back to shortName) */
  name?: string
  nameEn?: string
}

/** what the unit-term helpers read (a RegionPack satisfies it) */
export interface TermSource {
  type?: RegionType | string
  terms?: UnitTerms
  kabupaten?: readonly Kabupaten[]
  kecamatan: readonly { id: string; kabupatenId?: string }[]
}

const kindOf = (r: GovSource): RegionType => (r.type === 'kota' || r.type === 'provinsi' ? r.type : 'kabupaten')

export const isProvince = (r: { type?: string } | null | undefined): boolean => r?.type === 'provinsi'

/** "Pemkab Bojonegoro" / "Bojonegoro Regency Government" · "Pemkot Bandung" / "Bandung City Government" · "Pemda DIY" / "DIY Regional Government" */
export function govShort(r: GovSource): Bi {
  const k = kindOf(r)
  const s = r.shortName
  return k === 'kota'
    ? { id: `Pemkot ${s}`, en: `${s} City Government` }
    : k === 'provinsi'
      ? { id: `Pemda ${s}`, en: `${s} Regional Government` }
      : { id: `Pemkab ${s}`, en: `${s} Regency Government` }
}

/** letterhead form: "Pemerintah Kabupaten Bojonegoro" · "Pemerintah Kota Bandung" · "Pemerintah Daerah Daerah Istimewa Yogyakarta" (callers upper-case) */
export function govLong(r: GovSource): Bi {
  const k = kindOf(r)
  const name = r.name ?? r.shortName
  return {
    id: `Pemerintah ${k === 'provinsi' ? 'Daerah ' : ''}${name}`,
    en: k === 'provinsi' ? `Government of the ${r.nameEn ?? name}` : govShort(r).en,
  }
}

/** the role that signs, approves and receives the briefing (title only, never a name): Bupati · Wali Kota · Sekda DIY */
export function headTitle(r: GovSource): Bi {
  const k = kindOf(r)
  return k === 'kota'
    ? { id: 'Wali Kota', en: 'Mayor' }
    : k === 'provinsi'
      ? { id: `Sekda ${r.shortName}`, en: `${r.shortName} Regional Secretary` }
      : { id: 'Bupati', en: 'Regent' }
}

/** DIY's second replacement role for agency-level approvals / briefings (decision #37) */
export const OPD_HEAD: Bi = { id: 'Kepala OPD', en: 'Head of agency' }

/** where a summary is sent: "meja Bupati" / "the Regent's desk" · "meja Wali Kota" · provinsi: "meja Gubernur" / "the Governor's desk" */
export function leaderDesk(r: GovSource): Bi {
  const k = kindOf(r)
  return k === 'provinsi' ? { id: 'meja Gubernur', en: "the Governor's desk" } : k === 'kota' ? { id: 'meja Wali Kota', en: "the Mayor's desk" } : { id: 'meja Bupati', en: "the Regent's desk" }
}

/** "Dikirim ke meja Gubernur" / "Sent to the Governor's desk" (the ONLY sentence that may carry the Governor's title) */
export function sentToDesk(r: GovSource): Bi {
  const d = leaderDesk(r)
  return { id: `Dikirim ke ${d.id}`, en: `Sent to ${d.en}` }
}

/* ------------------------------------------------------------------ kabupaten/kota of a unit */

/** the kabupaten/kota of a kecamatan-level unit in a provinsi pack (undefined elsewhere or when unknown) */
export function kabupatenOf(p: TermSource, kecamatanId: string | null | undefined): Kabupaten | undefined {
  if (!p.kabupaten || !kecamatanId) return undefined
  const kid = p.kecamatan.find((k) => k.id === kecamatanId)?.kabupatenId
  return kid ? p.kabupaten.find((b) => b.id === kid) : undefined
}

/**
 * The kabupaten/kota that issues local documents (KTP, KK, NIB …) for a unit: in a provinsi pack the unit's own
 * kabupaten/kota, else the pack. `name` "Kabupaten Sleman", `shortName` "Sleman", `type` 'kabupaten' | 'kota' — so
 * govShort(areaOf(…)) gives "Pemkab Sleman" / "Pemkot Yogyakarta" and headTitle(areaOf(…)) "Bupati" / "Wali Kota".
 */
export function areaOf(p: TermSource & GovSource, kecamatanId?: string | null): { name: string; shortName: string; type: 'kabupaten' | 'kota' } {
  const b = kabupatenOf(p, kecamatanId) ?? (isProvince(p) ? p.kabupaten?.[0] : undefined)
  if (b) return { name: b.name, shortName: b.shortName, type: b.kind }
  return { name: p.name ?? p.shortName, shortName: p.shortName, type: p.type === 'kota' ? 'kota' : 'kabupaten' }
}

/* ------------------------------------------------------------------ unit words */

const DEFAULT_TERMS: UnitTerms = { kecamatan: 'kecamatan', desa: 'desa' }

/** local unit names for a unit (its kabupaten's terms in a provinsi pack, else the pack's, else kecamatan / desa) */
export function unitTerms(p: TermSource, kecamatanId?: string | null): UnitTerms {
  return kabupatenOf(p, kecamatanId)?.terms ?? p.terms ?? DEFAULT_TERMS
}

const KEC_WORD: Record<UnitTerms['kecamatan'], [Bi, Bi]> = {
  kecamatan: [{ id: 'Kecamatan', en: 'District' }, { id: 'Camat', en: 'District head' }],
  kapanewon: [{ id: 'Kapanewon', en: 'Kapanewon' }, { id: 'Panewu', en: 'Panewu' }],
  kemantren: [{ id: 'Kemantren', en: 'Kemantren' }, { id: 'Mantri Pamong Praja', en: 'Mantri Pamong Praja' }],
}

/** "Kecamatan" · "Kapanewon" (4 DIY kabupaten) · "Kemantren" (Kota Yogyakarta); lower-case it mid-sentence in ID */
export const kecamatanWord = (p: TermSource, kecamatanId?: string | null): Bi => KEC_WORD[unitTerms(p, kecamatanId).kecamatan][0]
/** "Camat" · "Panewu" · "Mantri Pamong Praja" (title only) */
export const kecamatanHead = (p: TermSource, kecamatanId?: string | null): Bi => KEC_WORD[unitTerms(p, kecamatanId).kecamatan][1]

/** "Desa" · "Kalurahan" (a `kind: 'desa'` unit in the 4 DIY kabupaten) · "Kelurahan" (any `kind: 'kelurahan'` unit) */
export function desaWord(p: TermSource, kecamatanId: string | null | undefined, kind: 'desa' | 'kelurahan'): Bi {
  if (kind === 'kelurahan') return { id: 'Kelurahan', en: 'Kelurahan' }
  return unitTerms(p, kecamatanId).desa === 'kalurahan' ? { id: 'Kalurahan', en: 'Kalurahan' } : { id: 'Desa', en: 'Village' }
}

/** "Kepala Desa" · "Lurah" (kalurahan and kelurahan) */
export function desaHead(p: TermSource, kecamatanId: string | null | undefined, kind: 'desa' | 'kelurahan'): Bi {
  return kind === 'kelurahan' || unitTerms(p, kecamatanId).desa === 'kalurahan' ? { id: 'Lurah', en: 'Lurah' } : { id: 'Kepala Desa', en: 'Village head' }
}
