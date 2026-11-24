/**
 * world/diy/index.ts — Tahap 14 (spec §9.3, contract §2 "Lahar dingin", §7 lajur E): the DIY scenario parts of the
 * world that the shared modules do not carry. The DIY tour, day story, and Siaga Wilayah load it on demand.
 *
 *  - `installDiy()` registers the 'diy-lahar' world extension and `issueLahar()` applies it: a data patch (no
 *    events, so no audit rows and no reactions) that issues the lahar-dingin warnings together with the morning's
 *    Kali Code flood warning (spec §9.3 "peringatan lahar dingin Gendol/Code"): Kali Gendol (Kapanewon Cangkringan,
 *    level 3) and Kali Boyong (Kapanewon Pakem, level 2), at the flood alert's minute. Decision #35: a lahar warning
 *    is a FLOOD VARIANT (`kind: 'banjir'`, `variant: 'lahar'`). The patch puts them at the END of `alerts.ids` (older
 *    than the flood alert) and `activeFloodAlert` (flood-scenario.ts) skips them, so the day's chain (Ibu Siti, the
 *    cluster, the pump package, every `rows(s.alerts).find(…)`) still runs on the Kali Code alert, and the core
 *    flood reactions (pumps, needs, aid, price shocks) never fire twice. Before the flood (06.00, Siaga Wilayah's
 *    forecast step) a DIY world has no active alert, exactly like every other region. Siaga Wilayah draws
 *    `geo.hazards.lahar` for them (lane D).
 *  - text helpers for the day story in DIY (unit words from region/gov.ts: Kemantren / Kapanewon, never "Kec.").
 *
 * Everything here is SIMULATION (levels, times, zones). Real agencies appear only as units; no official is named or
 * quoted (contract §5). Ids of places come from the pack (contract §4); a missing id is skipped, never invented.
 */
import type { RegionPack } from '../../region/types'
import { kecamatanWord } from '../../region/gov'
import type { WorldExtension } from '../ext'
import { registerExtension } from '../ext'
import { nextId } from '../ids'
import { _extendCurrent, world } from '../store'
import type { Alert, Bi, WorldState } from '../types'

/** the lahar rivers of the night (river id → the units on its banks, upstream first; ids of contract §4) */
const LAHAR_ZONES: readonly { riverId: string; level: Alert['level']; kecamatanIds: string[]; desaIds: string[] }[] = [
  { riverId: 'kali-gendol', level: 3, kecamatanIds: ['sleman-cangkringan'], desaIds: ['sleman-cangkringan-glagaharjo', 'sleman-cangkringan-kepuharjo'] },
  { riverId: 'kali-boyong', level: 2, kecamatanIds: ['sleman-pakem'], desaIds: ['sleman-pakem-hargobinangun'] },
]

export const laharZone = (riverId: string) => LAHAR_ZONES.find((zone) => zone.riverId === riverId)

const hasLahar = (p: RegionPack | null | undefined): p is RegionPack & { scenario: { lahar: NonNullable<RegionPack['scenario']['lahar']> } } => !!p?.scenario.lahar

/** "Kemantren Jetis, Gondokusuman" / "Kapanewon Cangkringan": the unit word of the first unit + the names */
export function unitList(p: RegionPack, ids: readonly string[], lang: 'id' | 'en'): string {
  const names = ids.map((id) => p.kecamatan.find((k) => k.id === id)?.name).filter((x): x is string => !!x)
  if (!names.length) return ''
  return `${kecamatanWord(p, ids[0]!)[lang]} ${names.join(', ')}`
}

/** the scenario flood alert the lahar warnings go out with (the newest active, non-variant flood alert) */
const floodOf = (s: WorldState): Alert | undefined => s.alerts.ids.map((id) => s.alerts.byId[id]).find((a): a is Alert => !!a && a.kind === 'banjir' && a.status === 'aktif' && !a.variant)

/** the lahar warnings issued with flood alert `at` (pure, deterministic; [] for every other pack) */
export function laharAlerts(s: WorldState, p: RegionPack, seq: Record<string, number>, at: number): Alert[] {
  if (!hasLahar(p)) return []
  const rivers = new Set(p.scenario.lahar.riverIds)
  const out: Alert[] = []
  for (const z of LAHAR_ZONES) {
    const river = p.rivers.find((r) => r.id === z.riverId)
    const kec = z.kecamatanIds.filter((id) => s.region.kecamatan.some((k) => k.id === id))
    if (!rivers.has(z.riverId) || !river || !kec.length || hasWarning(s, z.riverId)) continue
    const desa = z.desaIds.filter((d) => s.region.kecamatan.some((k) => k.desa.some((x) => x.id === d)))
    const title: Bi = {
      id: `Peringatan lahar dingin level ${z.level} — ${river.name} · ${unitList(p, kec, 'id')}`,
      en: `Cold lahar (volcanic mudflow) warning level ${z.level} — ${river.name} · ${unitList(p, kec, 'en')}`,
    }
    out.push({
      id: nextId(seq, 'alerts'), at, kind: 'banjir', variant: 'lahar', level: z.level, title, kecamatanIds: kec, desaIds: desa, riverId: river.id,
      expectedAt: at + 120, status: 'aktif', broadcast: null,
    })
  }
  return out
}

export const DIY_EXTENSION: WorldExtension = {
  id: 'diy-lahar',
  version: 1,
  reducers: {},
  reactions: [],
  describe: () => null,
  // pure: same world ⇒ same patch. No flood alert yet (a generated / reset world at 06.00) ⇒ unchanged.
  extend(s, pack) {
    const flood = floodOf(s)
    if (!hasLahar(pack) || s.regionId !== pack.id || !flood) return s
    const seq = { ...s.meta.seq }
    const add = laharAlerts(s, pack, seq, flood.at)
    if (!add.length) return s
    const byId = { ...s.alerts.byId }
    for (const a of add) byId[a.id] = a
    // the newest row leads `ids` (util.upsert): the night's warnings go to the END (oldest), so a flood alert of the
    // morning stays first for every `rows(s.alerts).find(…)` even when this patch lands after it (Inti, a reload)
    return { ...s, alerts: { byId, ids: [...s.alerts.ids, ...add.map((a) => a.id).reverse()] }, meta: { ...s.meta, seq } }
  },
}

/** register the DIY world parts (idempotent; a world that already has its flood alert gets the warnings now) */
export function installDiy(): void {
  registerExtension(DIY_EXTENSION)
  _extendCurrent()
}

/**
 * Issue the lahar warnings into the installed world once its flood alert exists. A world carries
 * `meta.ext['diy-lahar'] = version` once patched, and a generated world was
 * already marked at 06.00 (no flood ⇒ no-op), so the version moves on to let the store apply the patch again;
 * `extend` stays idempotent (one set per world) and pure.
 */
export function issueLahar(): void {
  installDiy()
  const s = world.get()
  if (!hasLahar(world.pack()) || !floodOf(s) || LAHAR_ZONES.every((z) => hasWarning(s, z.riverId))) return
  ;(DIY_EXTENSION as { version: number }).version++
  _extendCurrent()
}

function hasWarning(s: WorldState, riverId: string): boolean {
  return Object.values(s.alerts.byId).some((a) => a.variant === 'lahar' && a.riverId === riverId)
}

/** the day story's texts in DIY (world/story.ts): the flood alert title and the instruction's unit word */
export function diyFloodTitle(s: WorldState, p: RegionPack, level: number): Bi | undefined {
  const river = p.rivers.find((r) => r.id === s.region.floodRiverId)?.name
  const units = s.region.floodKecamatanIds
  if (!river || !units.length) return undefined
  return { id: `Peringatan banjir ${river} level ${level} — ${unitList(p, units, 'id')}`, en: `${river} flood warning level ${level} — ${unitList(p, units, 'en')}` }
}
