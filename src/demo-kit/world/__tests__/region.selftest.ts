/**
 * Tahap 7 self-tests (run from world.selftest.ts): a region switch without reload (loadWorld fresh on another pack),
 * the flood anchor + meeting clip from any pack, the no-dam hoax variant, NIK defaults following the current region,
 * and "no undefined / NaN" in the names the scenario shows. Uses the mini fixture under a SECOND id (plan §5) and the
 * real pack of the run (REGION env, default bojonegoro).
 */
import type { RegionPack } from '../../region/types'
import { meetingBanjirFor, meetingBanjirNotesFor } from '../../media/samples'
import { makeNik, nikRegionName, parseNik } from '../../docs/nik'
import { clock } from '../clock'
import { loadWorld, world } from '../store'
import { hoaxBurst } from '../satu-daerah'
import { gaugeName } from '../sd/gauge'
import { generateWorld } from '../seed'
import { WORLD, currentRegion, rows } from '../util'
import { floodAnchor } from '../../region/anchor'

type Ok = (cond: unknown, msg: string) => void

const DEFAULT_PLACES = /Bojonegoro|Kalitidu|Ngujo|Bengawan/

/** the mini fixture as a different city: new id + names, kota (kelurahan only), no dam, its own Kemendagri codes */
function otherCity(base: RegionPack): RegionPack {
  const p = structuredClone(base) as RegionPack
  p.id = 'kota-uji'
  p.name = 'Kota Uji'
  p.shortName = 'Uji'
  p.type = 'kota'
  p.province = 'Jawa Barat'
  p.landmarks = p.landmarks.filter((l) => l.kind !== 'bendungan')
  delete p.scenario.damLandmarkId
  p.rivers = p.rivers.map((r) => ({ ...r, name: 'Sungai Uji' }))
  p.kecamatan.forEach((k, i) => {
    k.name = `Uji ${i + 1}`
    k.kemendagri = `32.73.${String(i + 1).padStart(2, '0')}`
    k.desa.forEach((d, j) => {
      d.kind = 'kelurahan'
      d.name = `Kel ${i + 1}-${j + 1}`
    })
  })
  return p
}

export async function runRegionSwitchSelftest(ok: Ok, section: (n: string) => void, packs: { label: string; pack: RegionPack }[]): Promise<void> {
  const real = packs[packs.length - 1]!.pack
  const other = otherCity(packs[0]!.pack)

  section(`tahap-7 · flood anchor + meeting clip (${packs.map((p) => p.label).join(', ')}, kota-uji)`)
  for (const p of [...packs.map((x) => x.pack), other]) {
    const a = floodAnchor(p)
    ok(!!a.kecamatanId && !!a.kecamatan && !!a.desa, `${p.id}: anchor names a kecamatan + desa (${a.kecamatan} / ${a.desa})`)
    ok(p.kecamatan.some((k) => k.id === a.kecamatanId && k.desa.some((d) => d.id === a.desaId)), `${p.id}: the anchor desa lies in the anchor kecamatan`)
    ok(a.floodKecamatan.length === p.scenario.floodKecamatanIds.filter((id) => p.kecamatan.some((k) => k.id === id)).length, `${p.id}: every flood kecamatan is named`)
    const clip = meetingBanjirFor(a)
    const notes = meetingBanjirNotesFor(a)
    const text = JSON.stringify([clip, notes])
    ok(!/undefined|NaN|\[object/.test(text), `${p.id}: meeting clip has no undefined / NaN`)
    ok(clip.segments.length === 11 && clip.speakers.some((s) => s.label.id === `Camat ${a.kecamatan}`), `${p.id}: clip keeps 11 segments, camat from the anchor`)
    if (p.id !== 'bojonegoro' && p !== packs[0]!.pack) ok(!DEFAULT_PLACES.test(text), `${p.id}: clip names no default-world place`)
    if (p.type === 'kota') ok(text.includes('Kelurahan ') && !text.includes('Desa '), `${p.id}: a kota says "Kelurahan", never "Desa"`)
  }

  section('tahap-7 · no-dam hoax variant (kota-uji)')
  const s = generateWorld(other, 42)
  const h = s.meta.facts.hoax
  ok(h.damName === 'Pintu air Sungai Uji' && h.damNameEn === 'Sungai Uji sluice gate', `no dam: the hoax is about the sluice gate (${h.damName} / ${h.damNameEn})`)
  const g = s.gauges.byId[h.gaugeId]
  ok(!!g && g.kind === 'waduk' && g.name === h.damName, 'no dam: the sluice gate has its own (simulated) gauge as evidence')
  ok(!!g && gaugeName(g).en === h.damNameEn, 'gaugeName EN of the gate reads "<river> sluice gate"')
  const burst = hoaxBurst(s, WORLD.hoaxAt)
  ok(burst.length > 0 && burst.every((m) => m.text.id.includes(h.damName) && m.text.en.includes(h.damNameEn!)), 'burst posts name the gate in ID and EN')
  ok(burst.every((m) => !m.text.id.includes('Bendungan')), 'no "Bendungan" in the no-dam posts')
  ok(!JSON.stringify(rows(s.meetings)).includes('Kalitidu'), 'meeting participants come from the anchor, not a default-world name')

  section('tahap-7 · region switch without reload (loadWorld fresh) + NIK defaults')
  await loadWorld(real, 7, { scope: 'default' })
  clock.setTime(WORLD.clockStart + 180)
  ok(world.get().regionId === real.id && currentRegion()?.id === real.id, `world + current region = ${real.id}`)
  await loadWorld(other, 7, { scope: 'default', fresh: true })
  const w = world.get()
  ok(w.regionId === 'kota-uji' && currentRegion()?.id === 'kota-uji', 'switch: world + current region = kota-uji')
  ok(clock.get().minutes === WORLD.clockStart, `switch: the clock is back at the seed start (${clock.get().minutes})`)
  const kecIds = new Set(other.kecamatan.map((k) => k.id))
  ok(rows(w.complaints).every((c) => kecIds.has(c.kecamatanId)), 'switch: every complaint lies in the new region')
  const nik = makeNik(other.kecamatan[0]!, '1990-05-04', 'L', 9123)
  ok(nik.startsWith('327301') && parseNik(nik).ok, `NIK of the new region passes the default parseNik (${nik})`)
  ok(nikRegionName(nik) === other.kecamatan[0]!.name, 'nikRegionName reads the current region first')
  ok(parseNik(makeNik('kalitidu', '1980-01-02', 'P', 9001)).ok, 'the bundled specimens (built-in table) still pass')
  // back to the run's pack
  await loadWorld(real, 7, { scope: 'default', fresh: true })
  ok(world.get().regionId === real.id, `switch back: ${real.id}`)
}

/**
 * Tahap 14 · region/gov.ts (docs/build/tahap14-contract.md §3): government names, the head role, the summary desk and the
 * unit words, for every pack of the run plus a synthetic provinsi (two kabupaten with a colliding kecamatan name).
 * Honesty guard: only leaderDesk / sentToDesk may carry the Governor's title.
 */
export async function runGovSelftest(ok: Ok, section: (n: string) => void, packs: { label: string; pack: RegionPack }[]): Promise<void> {
  const g = await import('../../region/gov')
  section(`tahap-14 · gov helpers (${packs.map((p) => p.label).join(', ')}, synthetic provinsi)`)
  const kab = { type: 'kabupaten', shortName: 'Bojonegoro', name: 'Kabupaten Bojonegoro' }
  const kota = { type: 'kota', shortName: 'Bandung', name: 'Kota Bandung' }
  const prov = { type: 'provinsi', shortName: 'DIY', name: 'Daerah Istimewa Yogyakarta', nameEn: 'Special Region of Yogyakarta' }
  ok(g.govShort(kab).id === 'Pemkab Bojonegoro' && g.govShort(kota).id === 'Pemkot Bandung' && g.govShort(prov).id === 'Pemda DIY', 'govShort: Pemkab / Pemkot / Pemda DIY')
  ok(g.govLong(kab).id === 'Pemerintah Kabupaten Bojonegoro' && g.govLong(prov).id === 'Pemerintah Daerah Daerah Istimewa Yogyakarta', 'govLong: letterhead forms')
  ok(g.headTitle(kab).id === 'Bupati' && g.headTitle(kota).en === 'Mayor' && g.headTitle(prov).id === 'Sekda DIY', 'headTitle: Bupati / Wali Kota / Sekda DIY')
  ok(g.leaderDesk(prov).id === 'meja Gubernur' && g.sentToDesk(prov).id === 'Dikirim ke meja Gubernur' && g.sentToDesk(prov).en === "Sent to the Governor's desk", 'provinsi summary: "dikirim ke meja Gubernur"')
  for (const r of [kab, kota, prov]) {
    const txt = JSON.stringify([g.govShort(r), g.govLong(r), g.headTitle(r), g.OPD_HEAD])
    ok(!/Gubernur|Governor|Sultan/.test(txt), `${r.shortName}: no role helper but the desk names the Governor`)
  }

  const synth = {
    type: 'provinsi',
    shortName: 'Uji',
    name: 'Provinsi Uji',
    kabupaten: [
      { id: 'a', name: 'Kabupaten A', shortName: 'A', kind: 'kabupaten' as const, kemendagri: '34.01', terms: { kecamatan: 'kapanewon' as const, desa: 'kalurahan' as const } },
      { id: 'b', name: 'Kota B', shortName: 'B', kind: 'kota' as const, kemendagri: '34.71', terms: { kecamatan: 'kemantren' as const, desa: 'desa' as const } },
    ],
    kecamatan: [{ id: 'a-jetis', kabupatenId: 'a' }, { id: 'b-jetis', kabupatenId: 'b' }],
  }
  ok(g.kabupatenOf(synth, 'a-jetis')?.id === 'a' && g.kabupatenOf(synth, 'b-jetis')?.id === 'b', 'same kecamatan name in two kabupaten: each id resolves to its own kabupaten')
  ok(g.kecamatanWord(synth, 'a-jetis').id === 'Kapanewon' && g.kecamatanHead(synth, 'a-jetis').id === 'Panewu', 'kabupaten: Kapanewon / Panewu')
  ok(g.kecamatanWord(synth, 'b-jetis').id === 'Kemantren' && g.kecamatanHead(synth, 'b-jetis').id === 'Mantri Pamong Praja', 'kota: Kemantren / Mantri Pamong Praja')
  ok(g.desaWord(synth, 'a-jetis', 'desa').id === 'Kalurahan' && g.desaHead(synth, 'a-jetis', 'desa').id === 'Lurah', 'kabupaten desa: Kalurahan / Lurah')
  ok(g.desaWord(synth, 'b-jetis', 'kelurahan').id === 'Kelurahan' && g.desaHead(synth, 'b-jetis', 'kelurahan').id === 'Lurah', 'kota: Kelurahan / Lurah')
  const ar = g.areaOf(synth, 'b-jetis')
  ok(ar.name === 'Kota B' && ar.type === 'kota' && g.govShort(ar).id === 'Pemkot B' && g.headTitle(ar).id === 'Wali Kota', 'areaOf: the unit\'s kabupaten/kota issues local documents (Pemkot B, Wali Kota)')

  for (const { label, pack: p } of packs) {
    const k0 = p.kecamatan[0]!
    if (p.type === 'provinsi') {
      ok(!!p.kabupaten?.length && p.kecamatan.every((k) => !!g.kabupatenOf(p, k.id)), `${label}: every kecamatan has its kabupaten/kota`)
      ok(p.kecamatan.every((k) => g.kecamatanWord(p, k.id).id !== 'Kecamatan'), `${label}: no unit is called "Kecamatan" in DIY`)
      ok(p.kecamatan.every((k) => k.desa.every((d) => g.desaWord(p, k.id, d.kind).id !== 'Desa')), `${label}: no unit is called "Desa" in DIY`)
      ok(g.areaOf(p, k0.id).name === g.kabupatenOf(p, k0.id)!.name, `${label}: areaOf = the unit's kabupaten/kota`)
    } else {
      ok(g.kecamatanWord(p, k0.id).id === 'Kecamatan' && g.kecamatanHead(p, k0.id).id === 'Camat', `${label}: Kecamatan / Camat`)
      ok(k0.desa.every((d) => g.desaWord(p, k0.id, d.kind).id === (d.kind === 'kelurahan' ? 'Kelurahan' : 'Desa')), `${label}: Desa / Kelurahan from the desa kind`)
      ok(g.areaOf(p, k0.id).name === p.name, `${label}: areaOf = the pack`)
    }
  }
}
