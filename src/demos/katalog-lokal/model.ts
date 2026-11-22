/**
 * Katalog Lokal — small helpers shared by the Pemda side and the lazy chunks: formatting, kecamatan names, the
 * example kecamatan of the pack, and the ?focus= router (need / order / match / tender / business ids).
 */
import type { Bi, WorldState } from '../../demo-kit/world'
import { catalogShortlist, splitSuggestion } from '../../demo-kit/world/pasar-daerah'

export const SLUG = 'katalog-lokal' as const

/** run `fn` after the next paint: the pressed control answers in this frame, the heavy work follows (INP) */
export const afterPaint = (fn: () => void): void => {
  requestAnimationFrame(() => setTimeout(fn, 0))
}
export type Side = 'pemda' | 'umkm'
export type Lang = 'id' | 'en'

export const nf = (lang: Lang, n: number, d = 0) => n.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
export const rp = (n: number) => `Rp ${Math.round(n).toLocaleString('id-ID')}`
export const rpShort = (n: number, lang: Lang) =>
  n >= 1e9 ? `Rp ${nf(lang, n / 1e9, 2)} ${lang === 'id' ? 'M' : 'bn'}` : n >= 1e6 ? `Rp ${nf(lang, n / 1e6, 1)} ${lang === 'id' ? 'jt' : 'm'}` : rp(n)
const UNIT_EN: Record<string, [string, string]> = {
  lembar: ['sheet', 'sheets'], karung: ['bag', 'bags'], kotak: ['box', 'boxes'], dus: ['carton', 'cartons'], stel: ['set', 'sets'], paket: ['pack', 'packs'],
  unit: ['unit', 'units'], pcs: ['pc', 'pcs'], biji: ['piece', 'pieces'], batang: ['rod', 'rods'], rol: ['roll', 'rolls'], sak: ['sack', 'sacks'], buah: ['piece', 'pieces'],
}
/** a unit as people say it: sandbags are counted in karung (the world stores the empty sack as "lembar"); in English
 *  the unit is translated and pluralised by the quantity */
export function unitOf(lang: Lang, unit: string, qty = 2, category?: string): string {
  const u = category === 'karung-pasir' && unit === 'lembar' ? 'karung' : unit
  if (lang === 'id') return u
  const e = UNIT_EN[u]
  return e ? e[qty === 1 ? 0 : 1] : u
}
export const kecName = (s: WorldState, id: string) => s.region.kecamatan.find((k) => k.id === id)?.name ?? id
/** names two UMKM of the world share (the generator can repeat "Katering Bu Dewi" in two kecamatan) */
const dupCache = new WeakMap<object, Set<string>>()
function dupNames(t: WorldState['businesses']): Set<string> {
  let d = dupCache.get(t)
  if (!d) {
    const seen = new Set<string>()
    d = new Set<string>()
    for (const id of t.ids) {
      const n = t.byId[id]!.name
      if (seen.has(n)) d.add(n)
      else seen.add(n)
    }
    dupCache.set(t, d)
  }
  return d
}
/** a UMKM's name as shown: a name another UMKM shares carries its kecamatan, so two shops never read as one */
export function shownName(s: WorldState, b: { name: string; kecamatanId: string }): string {
  return dupNames(s.businesses).has(b.name) ? `${b.name} (${kecName(s, b.kecamatanId)})` : b.name
}
export const bizName = (s: WorldState, id: string) => {
  const b = s.businesses.byId[id]
  return b ? shownName(s, b) : id
}

/** the three example kecamatan: the pack's highest flood risk first (the flood example), then the two with most UMKM */
export function exampleKecs(s: WorldState): [string, string, string] {
  const ks = s.region.kecamatan
  const flood = [...ks].sort((a, b) => b.riskFlood - a.riskFlood || a.name.localeCompare(b.name))[0]
  const n = new Map<string, number>()
  for (const id of s.businesses.ids) {
    const k = s.businesses.byId[id]!.kecamatanId
    n.set(k, (n.get(k) ?? 0) + 1)
  }
  const pop = ks.filter((k) => k.id !== flood?.id).sort((a, b) => (n.get(b.id) ?? 0) - (n.get(a.id) ?? 0) || a.name.localeCompare(b.name))
  return [flood?.name ?? '', pop[0]?.name ?? '', pop[1]?.name ?? '']
}

export interface FocusHit { side: Side; needId?: string | null; bizId?: string; orderId?: string }
/** where a ?focus= id lands (plan P14 "Focus arrivals"); null = unknown id */
export function resolveFocus(s: WorldState, id: string, role: string): FocusHit | null {
  if (s.catalogNeeds.byId[id]) return { side: 'pemda', needId: id }
  const o = s.orders.byId[id]
  if (o) return role === 'pemilik-toko' || !o.needId ? { side: 'umkm', bizId: o.businessId, orderId: id } : { side: 'pemda', needId: o.needId, orderId: id }
  const m = s.matches.byId[id]
  if (m) return { side: 'pemda', needId: m.needId, bizId: m.businessId }
  const t = s.tenders.byId[id]
  if (t) return t.needId && s.catalogNeeds.byId[t.needId] ? { side: 'pemda', needId: t.needId } : null
  if (s.businesses.byId[id]) {
    const needs = s.catalogNeeds.ids.map((x) => s.catalogNeeds.byId[x]!).sort((a, b) => b.at - a.at || b.id.localeCompare(a.id))
    for (const n of needs) {
      const sl = catalogShortlist(s, n.id)
      if (sl.top.some((c) => c.business.id === id) || sl.waiting.some((c) => c.business.id === id)) return { side: 'pemda', needId: n.id, bizId: id }
    }
    return { side: 'umkm', bizId: id }
  }
  return null
}

/** scroll an element into view and flash it (focus arrivals, new rows) */
export function flashEl(el: Element | null, flash: (el: HTMLElement) => void) {
  if (!(el instanceof HTMLElement)) return
  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  flash(el)
}

export interface SplitLine { bizId: string; category: string; name: Bi; qty: number; unit: string }
export interface SplitPlan { lines: SplitLine[]; missing: { category: string; name: Bi; qty: number; unit: string }[] }
/**
 * "Usulan bagi pesanan" over the WHOLE need list, offered when the best card cannot cover an item alone (the world's
 * `splitSuggestion`). Every item is allocated by stock: the split's two UMKM first, then shortlist order, each verified
 * supplier of the item getting at most what it has (`qtyAvailable`), until the item is covered. What no verified local
 * UMKM can supply (no supplier, or not enough stock between them) is listed in `missing` with the quantity left, so
 * the suggestion never gives a UMKM more than it holds nor silently drops an item. null = no split needed.
 */
export function splitPlan(s: WorldState, needId: string): SplitPlan | null {
  const n = s.catalogNeeds.byId[needId]
  const sp = splitSuggestion(s, needId)
  if (!n || sp.length !== 2) return null
  const top = catalogShortlist(s, needId).top
  const lines: SplitLine[] = []
  const missing: SplitPlan['missing'] = []
  const pref = (id: string) => { const i = sp.findIndex((x) => x.bizId === id); return i < 0 ? 2 : i }
  for (const it of n.items) {
    const avail = (c: (typeof top)[number]) => c.offer.lines.find((l) => l.category === it.category)?.qtyAvailable ?? 0
    const sups = top
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => c.business.supplies.includes(it.category) && avail(c) > 0)
      .sort((a, b) => pref(a.c.business.id) - pref(b.c.business.id) || a.i - b.i)
    let left = it.qty
    for (const { c } of sups) {
      if (left <= 0) break
      const q = Math.min(left, avail(c))
      lines.push({ bizId: c.business.id, category: it.category, name: it.name, qty: q, unit: it.unit })
      left -= q
    }
    if (left > 0) missing.push({ category: it.category, name: it.name, qty: left, unit: it.unit })
  }
  return { lines, missing }
}

/** the split lines grouped per UMKM, in first-appearance order ("A: karung 80, terpal 50 + B: karung 1.920") */
export function splitByBiz<T extends { bizId: string }>(lines: readonly T[]): { bizId: string; lines: T[] }[] {
  const out: { bizId: string; lines: T[] }[] = []
  for (const l of lines) {
    const g = out.find((x) => x.bizId === l.bizId)
    if (g) g.lines.push(l)
    else out.push({ bizId: l.bizId, lines: [l] })
  }
  return out
}
