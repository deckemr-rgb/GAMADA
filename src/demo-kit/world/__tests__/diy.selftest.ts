/**
 * Tahap 14 kit self-tests (lane E, DIY scenario + tour): the 'diy-lahar' extension (the night's lahar warnings as a
 * FLOOD VARIANT, older than the morning flood, skipped by activeFloodAlert), its idempotence and its no-op on every other
 * pack; DIY unit words in the warning recipients and the day story titles; and the honesty rules of the DIY narration
 * (contract §5: the Governor only as the desk the summary is sent to, never "Sultan", bodies ≤ 60 words).
 * Run by world.selftest.ts (every REGION); the DIY parts run when the real pack is the DIY one.
 */
import type { RegionPack } from '../../region/types'
import type { Alert, WorldState } from '../types'
import { rows } from '../util'

type Ok = (cond: unknown, msg: string) => void

export async function runDiySelftest(ok: Ok, section: (n: string) => void, packs: { label: string; pack: RegionPack }[]): Promise<void> {
  const { generateWorld } = await import('../seed')
  const diy = await import('../diy')
  const { activeFloodAlert } = await import('../flood-scenario')
  const { alertRecipients } = await import('../sd/siaga')

  section('tahap-14 · DIY lahar extension: a flood variant, a no-op elsewhere')
  for (const { label, pack } of packs) {
    const s0 = generateWorld(pack, 2026)
    ok(diy.DIY_EXTENSION.extend!(s0, pack) === s0, `${label}: no flood alert yet (06.00) ⇒ the extension returns the world unchanged`)
    // the morning's scenario flood alert (what the day story emits at 06.20)
    const flood: Alert = { id: 'PW-T14', at: 380, kind: 'banjir', level: 3, title: { id: 'Banjir', en: 'Flood' }, kecamatanIds: pack.scenario.floodKecamatanIds, desaIds: [], riverId: pack.scenario.floodRiverId, expectedAt: null, status: 'aktif', broadcast: null }
    const s: WorldState = { ...s0, alerts: { byId: { ...s0.alerts.byId, [flood.id]: flood }, ids: [flood.id, ...s0.alerts.ids] } }
    const x = diy.DIY_EXTENSION.extend!(s, pack)
    if (!pack.scenario.lahar) {
      ok(x === s, `${label}: no lahar rivers ⇒ the extension returns the world unchanged`)
      continue
    }
    const la = rows(x.alerts).filter((a) => a.variant === 'lahar')
    ok(la.length === 2, `${label}: 2 lahar warnings (Gendol, Boyong) (${la.length})`)
    ok(la.every((a) => a.kind === 'banjir' && a.status === 'aktif' && !!a.riverId && pack.scenario.lahar!.riverIds.includes(a.riverId)), `${label}: kind banjir + variant lahar, river in scenario.lahar.riverIds`)
    ok(la.every((a) => a.kecamatanIds.length > 0 && a.kecamatanIds.every((k) => pack.kecamatan.some((p) => p.id === k))), `${label}: lahar zones are pack units`)
    ok(la.every((a) => a.at === flood.at && /Kapanewon/.test(a.title.id) && !/Kec\./.test(a.title.id)), `${label}: issued with the flood warning, titled with the DIY unit word (Kapanewon)`)
    ok(x.alerts.ids.slice(-la.length).every((id) => x.alerts.byId[id]?.variant === 'lahar'), `${label}: the warnings sit at the END of alerts.ids (older than any morning alert)`)
    ok(activeFloodAlert(x)?.id === flood.id, `${label}: activeFloodAlert stays the Kali Code flood (lahar warnings skipped)`)
    ok(rows(x.alerts).find((a) => a.kind === 'banjir' && a.status === 'aktif')?.id === flood.id, `${label}: every rows(alerts).find(banjir aktif) still lands on the flood alert`)
    const ids = new Set(s.alerts.ids)
    ok(la.every((a) => !ids.has(a.id)) && new Set(x.alerts.ids).size === x.alerts.ids.length, `${label}: new unique alert ids (seq advanced)`)
    const y = diy.DIY_EXTENSION.extend!(x, pack)
    ok(y === x, `${label}: extend twice ⇒ no second set`)
    ok(JSON.stringify(diy.DIY_EXTENSION.extend!(s, pack).alerts) === JSON.stringify(x.alerts), `${label}: deterministic`)
    const t = diy.diyFloodTitle(x, pack, 3)
    ok(!!t && /Kemantren/.test(t.id) && /Kali Code/.test(t.id) && !/Kec\./.test(t.id), `${label}: the flood title names Kali Code + Kemantren (${t?.id})`)
    const r = alertRecipients(x, pack.scenario.floodKecamatanIds, { pack })
    ok(r.length > 0 && r.every((p) => !/^(Camat|Kepala Desa) /.test(p.title.id)), `${label}: warning recipients carry DIY titles (Mantri Pamong Praja, Lurah), never Camat / Kepala Desa`)
    ok(r.some((p) => p.title.id.startsWith('Mantri Pamong Praja ')) && r.some((p) => p.title.id.startsWith('Lurah ')), `${label}: Mantri Pamong Praja + Lurah among the recipients`)
  }

  section('tahap-14 · DIY tour narration: honesty + length')
  const nid = (await import('../../tour/narration.diy.id')) as { default: Record<number, { title: string; body: string; happened: string[]; caps: string[] }>; TITLES: Record<number, string> }
  const nen = (await import('../../tour/narration.diy.en')) as typeof nid
  for (const [lang, m] of [['id', nid], ['en', nen]] as const) {
    const texts: string[] = []
    for (let n = 1; n <= 20; n++) {
      const e = m.default[n]
      ok(!!e && !!m.TITLES[n], `${lang} ch ${n}: narration + title`)
      if (!e) continue
      ok(e.body.split(/\s+/).filter(Boolean).length <= 60, `${lang} ch ${n}: body ≤ 60 words`)
      texts.push(e.title, e.body, ...e.happened, ...e.caps, m.TITLES[n]!)
    }
    const all = texts.join('\n')
    ok(!/Sultan|Sri Sultan|Hamengku/i.test(all), `${lang}: no personal name of the Governor`)
    const gov = all.match(/[^\n]{0,24}(Gubernur|Governor)[^\n]{0,8}/g) ?? []
    ok(gov.every((g) => /meja Gubernur|Governor’s desk|Governor's desk/.test(g)), `${lang}: "Gubernur/Governor" only as the summary's desk (${gov.length})`)
    ok(/\{desk\}/.test(m.default[20]?.body ?? ''), `${lang}: the summary names the desk ({desk} = sentToDesk)`)
    ok(!/Bupati|Regent/.test(all), `${lang}: no Bupati / Regent in the province narration`)
  }
}
