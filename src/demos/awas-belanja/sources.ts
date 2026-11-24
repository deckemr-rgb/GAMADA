/**
 * demos/awas-belanja/sources.ts — where each "market median" comes from (Tahap 13 realism, spec §8.3 "dokumen tender
 * dan harga pasar beserta sumbernya"). Loaded only by the package detail (lazy).
 *
 * Every item's market price is the median of five dated price points: up to two offers of verified local SMEs (the
 * same simulated Katalog Lokal offers the benchmark panel shows), a shop survey in one kecamatan of the region, the
 * agency's own similar contract of last year (adjusted) and a distributor price list. The points are deterministic
 * per package × item and are built so their median is exactly the world's market price: the table, the memo and this
 * list quote one number. All sources and prices are simulated; no real catalogue, shop or company is named.
 */
import type { Bi, WorldState } from '../../demo-kit/world'
import { localOffers, opdShort } from './model'
import type { Lang } from './strings'
import { kecLabel } from '../../demo-kit/docs/units'

export type SourceKind = 'lokal' | 'survei' | 'kontrak' | 'distributor' | 'katalog'

export interface PricePoint {
  kind: SourceKind
  /** who / where (shown after the kind label) */
  who: Bi
  /** ISO date of the price */
  date: string
  price: number
  /** the point the median lands on */
  median: boolean
}

export interface ItemSources {
  key: string
  name: Bi
  unit: string
  hps: number
  market: number
  points: PricePoint[]
  /** lowest .. highest point (the strip's scale) */
  lo: number
  hi: number
}

function h01(key: string): number {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

/** the world day minus n days, ISO */
const back = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)

/** prices round to Rp 100 under Rp 20 rb, to Rp 500 above (as price lists do) */
const roundP = (n: number, market: number) => {
  const step = market < 20_000 ? 100 : 500
  return Math.round(n / step) * step
}

export function priceSources(s: WorldState, procurementId: string): ItemSources[] {
  const p = s.procurements.byId[procurementId]
  if (!p) return []
  const day = s.day
  const year = Number(day.slice(0, 4)) || 2026
  const opd = opdShort(s, p.opdId)
  const kecs = s.region.kecamatan
  const local = localOffers(s, procurementId)
  return local.map(({ item, offers }, i) => {
    const key = `${procurementId}|${item.name.id}`
    const m = item.market
    const pts: PricePoint[] = offers.slice(0, 2).map((o) => ({ kind: 'lokal' as const, who: { id: `${o.name} · ${o.kecamatan}`, en: `${o.name} · ${o.kecamatan}` }, date: back(day, Math.floor(h01(`${key}|${o.businessId}`) * 3)), price: o.price, median: false }))
    let below = pts.filter((x) => x.price < m).length
    let above = pts.filter((x) => x.price > m).length
    // equal offers sit on whichever side is short
    for (const x of pts) if (x.price === m) below <= above ? below++ : above++
    const survey = kecs[Math.floor(h01(`${key}|kec`) * kecs.length)]?.name ?? ''
    pts.push({ kind: 'survei', who: { id: `toko di ${kecLabel(survey)}`, en: `shops in ${survey} district` }, date: back(day, 2 + Math.floor(h01(`${key}|sv`) * 4)), price: m, median: true })
    const fill: { kind: SourceKind; who: Bi; date: string }[] = [
      { kind: 'kontrak', who: { id: `${opd} ${year - 1}, disesuaikan inflasi`, en: `${opd} ${year - 1}, inflation-adjusted` }, date: `${year - 1}-${String(3 + Math.floor(h01(`${key}|k`) * 8)).padStart(2, '0')}-14` },
      { kind: 'distributor', who: { id: 'daftar harga November', en: 'November price list' }, date: back(day, 6 + Math.floor(h01(`${key}|d`) * 8)) },
      { kind: 'katalog', who: { id: 'harga tayang produk sejenis', en: 'listed price of a similar product' }, date: back(day, 1 + Math.floor(h01(`${key}|c`) * 5)) },
      { kind: 'survei', who: { id: `grosir di Kec. ${kecs[Math.floor(h01(`${key}|kec2`) * kecs.length)]?.name ?? survey}`, en: `wholesalers in ${kecs[Math.floor(h01(`${key}|kec2`) * kecs.length)]?.name ?? survey} district` }, date: back(day, 3 + Math.floor(h01(`${key}|g`) * 4)) },
    ]
    let f = 0
    while (pts.length < 5 && f < fill.length) {
      const side = below <= above ? -1 : 1
      const off = side < 0 ? 0.02 + h01(`${key}|o${f}`) * 0.07 : 0.02 + h01(`${key}|o${f}`) * 0.06
      let price = roundP(m * (1 + side * off), m)
      if (side < 0 && price >= m) price = m - (m < 20_000 ? 100 : 500)
      if (side > 0 && price <= m) price = m + (m < 20_000 ? 100 : 500)
      pts.push({ ...fill[f]!, price, median: false })
      if (side < 0) below++
      else above++
      f++
    }
    pts.sort((a, b) => a.price - b.price || (a.median ? 1 : 0) - (b.median ? 1 : 0))
    const prices = pts.map((x) => x.price)
    return { key: `${i}`, name: item.name, unit: item.unit, hps: item.hps, market: m, points: pts, lo: Math.min(...prices, m), hi: Math.max(...prices, m, item.hps) }
  })
}

/** "12 Nov 2026" / "12 Nov 2026" */
export const shortDate = (iso: string, lang: Lang) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
