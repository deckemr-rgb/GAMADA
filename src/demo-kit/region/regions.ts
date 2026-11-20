/**
 * region/regions.ts — the static region registry (spec §7), kept free of import.meta.glob so Node-side checks
 * (src/content/ecoNav.check.ts via tests/e2e/tahap6/contracts.spec.ts) can import it. loader.ts re-exports it.
 */

/** Static registry so region pickers render without loading any pack. */
export const REGIONS = [
  { id: 'bojonegoro', name: 'Kabupaten Bojonegoro', shortName: 'Bojonegoro', type: 'kabupaten', province: 'Jawa Timur' },
  { id: 'bandung', name: 'Kota Bandung', shortName: 'Bandung', type: 'kota', province: 'Jawa Barat' },
  { id: 'padang', name: 'Kota Padang', shortName: 'Padang', type: 'kota', province: 'Sumatera Barat' },
] as const satisfies readonly {
  id: string
  name: string
  shortName: string
  type: 'kabupaten' | 'kota'
  province: string
}[]

export type KnownRegionId = (typeof REGIONS)[number]['id']
export const DEFAULT_REGION_ID: KnownRegionId = 'bojonegoro'

export function isRegionId(id: string): id is KnownRegionId {
  return REGIONS.some((r) => r.id === id)
}
