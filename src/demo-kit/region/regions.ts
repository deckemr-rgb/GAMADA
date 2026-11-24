/**
 * region/regions.ts — the static region registry (spec §7), kept free of import.meta.glob so Node-side checks
 * (src/content/ecoNav.check.ts via tests/e2e/tahap6/contracts.spec.ts) can import it. loader.ts re-exports it.
 * Tahap 14: 'diy' is a `type: 'provinsi'` pack (5 kabupaten/kota); it is never the default (DEFAULT_REGION_ID).
 * A provinsi entry has no `province` (picker sub-line "Provinsi · DIY", regionLabel) and an English `nameEn`.
 */

/** Static registry so region pickers render without loading any pack. */
export const REGIONS = [
  { id: 'bojonegoro', name: 'Kabupaten Bojonegoro', shortName: 'Bojonegoro', type: 'kabupaten', province: 'Jawa Timur' },
  { id: 'bandung', name: 'Kota Bandung', shortName: 'Bandung', type: 'kota', province: 'Jawa Barat' },
  { id: 'padang', name: 'Kota Padang', shortName: 'Padang', type: 'kota', province: 'Sumatera Barat' },
  { id: 'diy', name: 'Daerah Istimewa Yogyakarta', nameEn: 'Special Region of Yogyakarta', shortName: 'DIY', type: 'provinsi' },
] as const satisfies readonly RegionEntry[]

/** One REGIONS row (also what the pickers and regionLabel() read). */
export type RegionEntry = {
  id: string
  name: string
  nameEn?: string
  shortName: string
  type: 'kabupaten' | 'kota' | 'provinsi'
  province?: string
}

export type KnownRegionId = (typeof REGIONS)[number]['id']
export const DEFAULT_REGION_ID: KnownRegionId = 'bojonegoro'

export function isRegionId(id: string): id is KnownRegionId {
  return REGIONS.some((r) => r.id === id)
}
