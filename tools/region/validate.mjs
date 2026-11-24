#!/usr/bin/env node
/**
 * validate.mjs — validate every region pack against the zod schemas in src/demo-kit/region/types.ts
 * plus the content rules of spec §7. Exit code 1 on any failure. This is the BUILD-TIME check: the browser
 * loader skips zod in production (dev still parses), so a pack that passes here is trusted at runtime.
 *
 * Files per pack: pack.json (canonical), pack.min.json (wire form, must expand to exactly pack.json),
 * geo.json (no desa) and desa.json (desa FeatureCollection), plus their compact twins geo.min.json / desa.min.json
 * (what the browser fetches; must decode to exactly the canonical files, region/topo.ts). Shipping budgets
 * (gzip -9, of the files the browser fetches) are errors.
 *
 *   npx tsx tools/region/validate.mjs [packId …]
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { gzipSync } from 'node:zlib'
import { RegionPack, RegionGeo } from '../../src/demo-kit/region/types.ts'
import { expandPack } from '../../src/demo-kit/region/wire.ts'
import { decodeTopo } from '../../src/demo-kit/region/topo.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const PACKS = join(HERE, '..', '..', 'src', 'demo-kit', 'region', 'packs')
/** gzip -9 budgets of what the browser fetches (spec §14: ≤ 180 KB gzip per demo excluding MapLibre, JS AND data;
 *  owner 2026-11-17). Map demo kit floor target ≤ 130 KB, so geometry has to stay small. */
const GZ_BUDGET_KB = { 'pack.min.json': 16.5, 'geo.min.json': 16, 'desa.min.json': 24 }
/** Tahap 14 (decision #36): raised for `type: 'provinsi'` packs only. desa.min.json is lazy (never in a first load);
 *  pack.min.json is in EVERY demo's first load and geo.min.json in the map demos', and the 180 KB per demo (Radar Isu
 *  175) still holds in DIY, so above the largest kabupaten/kota pack these two print a warning: every byte over it has
 *  to be paid back elsewhere (docs/build/tahap14-contract.md §6). */
const GZ_BUDGET_KB_PROVINSI = { 'pack.min.json': 17.5, 'geo.min.json': 18, 'desa.min.json': 40 }
/** same slug as region/wire.ts and the builders */
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const ids = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(PACKS).filter((d) => statSync(join(PACKS, d)).isDirectory())

const gzOf = (s) => gzipSync(s, { level: 9 }).length / 1024
/** the largest pack.min / geo.min (gzip KB) of the kabupaten/kota packs: what every first load is measured with */
const firstLoadRef = { 'pack.min.json': 0, 'geo.min.json': 0 }
for (const d of readdirSync(PACKS).filter((x) => statSync(join(PACKS, x)).isDirectory())) {
  try {
    if (JSON.parse(readFileSync(join(PACKS, d, 'pack.json'), 'utf8')).type === 'provinsi') continue
    for (const f of Object.keys(firstLoadRef)) firstLoadRef[f] = Math.max(firstLoadRef[f], gzOf(readFileSync(join(PACKS, d, f), 'utf8')))
  } catch {
    /* a broken pack fails in its own iteration below */
  }
}

let failed = 0
for (const id of ids) {
  const errors = []
  const warns = []
  const warn = (m) => warns.push(m)
  const err = (m) => errors.push(m)
  const rd = (f) => readFileSync(join(PACKS, id, f), 'utf8')
  const packRaw = rd('pack.json')
  const geoRaw = rd('geo.json')
  const hasDesa = existsSync(join(PACKS, id, 'desa.json'))
  const desaRaw = hasDesa ? rd('desa.json') : null
  const minRaw = existsSync(join(PACKS, id, 'pack.min.json')) ? rd('pack.min.json') : null
  if (!minRaw) err('pack.min.json missing (the browser loads it; rebuild with tools/region/build-*.mjs)')
  const geoMinRaw = existsSync(join(PACKS, id, 'geo.min.json')) ? rd('geo.min.json') : null
  const desaMinRaw = hasDesa && existsSync(join(PACKS, id, 'desa.min.json')) ? rd('desa.min.json') : null
  if (!geoMinRaw) err('geo.min.json missing (the browser loads it; run node tools/region/encode-geo.mjs)')
  if (hasDesa && !desaMinRaw) err('desa.min.json missing (the browser loads it; run node tools/region/encode-geo.mjs)')
  if (geoMinRaw && !isDeepStrictEqual(decodeTopo(JSON.parse(geoMinRaw)), JSON.parse(geoRaw))) err('geo.min.json does not decode to geo.json (stale? run node tools/region/encode-geo.mjs)')
  if (desaMinRaw && !isDeepStrictEqual(decodeTopo(JSON.parse(desaMinRaw)), JSON.parse(desaRaw))) err('desa.min.json does not decode to desa.json (stale? run node tools/region/encode-geo.mjs)')
  if (JSON.parse(geoRaw).desa) err('geo.json must not contain desa (it lives in desa.json)')

  const packJson = JSON.parse(packRaw)
  if (minRaw && !isDeepStrictEqual(expandPack(JSON.parse(minRaw)), packJson)) err('pack.min.json does not expand to pack.json (wire round trip)')
  const p = RegionPack.safeParse(packJson)
  const g = RegionGeo.safeParse({ ...JSON.parse(geoRaw), ...(desaRaw ? { desa: JSON.parse(desaRaw) } : {}) })
  if (!p.success) err('pack.json schema: ' + p.error.issues.slice(0, 8).map((i) => `${i.path.join('.')}: ${i.message}`).join('; '))
  if (!g.success) err('geo.json schema: ' + g.error.issues.slice(0, 8).map((i) => `${i.path.join('.')}: ${i.message}`).join('; '))

  if (p.success && g.success) {
    const pack = p.data
    const geo = g.data
    if (pack.id !== id) err(`pack.id "${pack.id}" ≠ folder "${id}"`)
    const kb = (s) => Buffer.byteLength(s) / 1024
    const gz = (s) => gzipSync(s, { level: 9 }).length / 1024
    const sizes = []
    const prov = pack.type === 'provinsi'
    const budget = prov ? GZ_BUDGET_KB_PROVINSI : GZ_BUDGET_KB
    for (const [f, raw] of [['pack.min.json', minRaw], ['geo.min.json', geoMinRaw], ['desa.min.json', desaMinRaw]]) {
      if (!raw) continue
      sizes.push(`${f} ${kb(raw).toFixed(1)} KB / ${gz(raw).toFixed(1)} KB gz`)
      if (gz(raw) > budget[f]) err(`${f} ${gz(raw).toFixed(1)} KB gzip > budget ${budget[f]} KB${prov ? ' (provinsi)' : ''}`)
      if (prov && firstLoadRef[f] && gz(raw) > firstLoadRef[f]) warn(`${f} ${gz(raw).toFixed(1)} KB gz > ${firstLoadRef[f].toFixed(1)} KB (largest kabupaten/kota pack): +${((gz(raw) - firstLoadRef[f]) * 1024).toFixed(0)} B on first loads in this region; 180 KB per demo (Radar Isu 175) still applies`)
    }

    const uniq = (arr, what) => {
      const s = new Set()
      for (const x of arr) {
        if (s.has(x)) err(`duplicate ${what} id "${x}"`)
        s.add(x)
      }
      return s
    }
    const kecIds = uniq(pack.kecamatan.map((k) => k.id), 'kecamatan')
    // Kemendagri codes (NIK digits): optional, but when present all kecamatan have one, unique, inside the kabupaten code
    const kmd = pack.kecamatan.map((k) => k.kemendagri).filter(Boolean)
    if (kmd.length && kmd.length !== pack.kecamatan.length) err(`kemendagri code on ${kmd.length}/${pack.kecamatan.length} kecamatan`)
    uniq(kmd, 'kemendagri code')
    if (!prov && kmd.length && new Set(kmd.map((c) => c.slice(0, 5))).size !== 1) err(`kemendagri codes span several kabupaten: ${[...new Set(kmd.map((c) => c.slice(0, 5)))]}`)
    // Tahap 14 · provinsi invariants (docs/build/tahap14-contract.md §2): kabupaten[] only and always in a provinsi pack;
    // every kecamatan in exactly one kabupaten with id `${kabupatenId}-${slug(name)}` (collision-safe: Jetis in Bantul and in
    // Kota Yogyakarta), its Kemendagri code inside its kabupaten's code, all kabupaten codes inside one province
    if (prov) {
      const kabs = pack.kabupaten ?? []
      if (kabs.length < 2) err(`a provinsi pack needs >= 2 kabupaten/kota, has ${kabs.length}`)
      const kabIds = uniq(kabs.map((b) => b.id), 'kabupaten')
      uniq(kabs.map((b) => b.kemendagri), 'kabupaten kemendagri code')
      if (new Set(kabs.map((b) => b.kemendagri.slice(0, 2))).size > 1) err(`kabupaten codes span several provinces: ${kabs.map((b) => b.kemendagri)}`)
      const byKab = new Map(kabs.map((b) => [b.id, b]))
      for (const k of pack.kecamatan) {
        const b = k.kabupatenId ? byKab.get(k.kabupatenId) : undefined
        if (!b) {
          err(`kecamatan ${k.id}: kabupatenId ${k.kabupatenId ?? '(missing)'} not in kabupaten[]`)
          continue
        }
        if (k.id !== `${b.id}-${slug(k.name)}`) err(`kecamatan ${k.id}: id must be "${b.id}-${slug(k.name)}" (kabupaten prefix)`)
        if (k.kemendagri && !k.kemendagri.startsWith(`${b.kemendagri}.`)) err(`kecamatan ${k.id}: kemendagri ${k.kemendagri} outside ${b.id} (${b.kemendagri})`)
        if (b.kind === 'kota' && k.desa.some((d) => d.kind !== 'kelurahan')) err(`kecamatan ${k.id}: a kota has only kelurahan`)
      }
      for (const b of kabs) if (!pack.kecamatan.some((k) => k.kabupatenId === b.id)) err(`kabupaten ${b.id} has no kecamatan`)
      if (geo.kabupaten) {
        const gk = new Set(geo.kabupaten.features.map((f) => f.properties?.id))
        for (const b of kabIds) if (!gk.has(b)) err(`geo.kabupaten has no feature for ${b}`)
        if (gk.size !== kabIds.size) err(`geo.kabupaten has ${gk.size} features, pack has ${kabIds.size}`)
      } else warn('provinsi pack without geo.kabupaten (the map draws no kabupaten/kota borders)')
    } else {
      if (pack.kabupaten) err('kabupaten[] is only for type "provinsi" packs')
      for (const k of pack.kecamatan) if (k.kabupatenId) err(`kecamatan ${k.id}: kabupatenId only in a provinsi pack`)
      if (geo.kabupaten) err('geo.kabupaten is only for type "provinsi" packs')
    }
    if (id === 'bojonegoro') for (const [k, c] of [['kalitidu', '35.22.16'], ['bojonegoro', '35.22.15'], ['trucuk', '35.22.23'], ['kasiman', '35.22.20']]) {
      const got = pack.kecamatan.find((x) => x.id === k)?.kemendagri
      if (got !== c) err(`kemendagri ${k}: ${got} ≠ ${c}`)
    }
    // markets: no two within 150 m (one market mapped twice), no ALL-CAPS names
    for (let i = 0; i < pack.markets.length; i++) for (let j = i + 1; j < pack.markets.length; j++) {
      const a = pack.markets[i].coord, b = pack.markets[j].coord
      const m = Math.hypot((a[0] - b[0]) * 110540 * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * 110574)
      if (m < 150) err(`markets ${pack.markets[i].id} / ${pack.markets[j].id} only ${m.toFixed(0)} m apart`)
    }
    for (const x of pack.markets) if (!/[a-z]/.test(x.name)) err(`market name in all caps: ${x.name}`)
    uniq(pack.kecamatan.flatMap((k) => k.desa.map((d) => d.id)), 'desa')
    const lmIds = uniq(pack.landmarks.map((l) => l.id), 'landmark')
    const mkIds = uniq(pack.markets.map((m) => m.id), 'market')
    const rvIds = uniq(pack.rivers.map((r) => r.id), 'river')
    const opdIds = uniq(pack.opd.map((o) => o.id), 'opd')
    const layers0 = new Set(pack.sources.map((x) => x.layer))
    uniq(pack.services.map((s) => s.id), 'service')
    uniq(pack.languages.samples.complaintTemplates.map((t) => t.id), 'complaint template')

    if (id === 'diy' && !prov) err('diy must be a provinsi pack')
    if (id === 'bojonegoro' && pack.kecamatan.length !== 28) err(`Bojonegoro must have 28 kecamatan, has ${pack.kecamatan.length}`)
    const tpl = pack.languages.samples.complaintTemplates
    if (tpl.length < 12) err(`≥ 12 complaint templates required, has ${tpl.length}`)
    if (tpl.filter((t) => t.category === 'banjir').length < 3) err('≥ 3 banjir templates required')
    if (pack.languages.samples.greetings.length < 4) err('≥ 4 greetings required')
    for (const t of tpl) if (!pack.languages.regional.includes(t.lang)) err(`template ${t.id}: lang ${t.lang} not in languages.regional`)
    if (pack.services.length < 14) err(`≥ 14 services required, has ${pack.services.length}`)
    for (const s of pack.services) if (!opdIds.has(s.opdId)) err(`service ${s.id}: unknown opdId ${s.opdId}`)

    const sc = pack.scenario
    if (!rvIds.has(sc.floodRiverId)) err(`scenario.floodRiverId ${sc.floodRiverId} not in rivers`)
    if (sc.damLandmarkId && !lmIds.has(sc.damLandmarkId)) err(`scenario.damLandmarkId ${sc.damLandmarkId} not in landmarks`)
    if (!mkIds.has(sc.shopMarketId)) err(`scenario.shopMarketId ${sc.shopMarketId} not in markets`)
    for (const k of sc.floodKecamatanIds) if (!kecIds.has(k)) err(`scenario.floodKecamatanIds: unknown ${k}`)
    for (const x of [...pack.landmarks, ...pack.markets]) if (x.kecamatanId && !kecIds.has(x.kecamatanId)) err(`${x.id}: unknown kecamatanId ${x.kecamatanId}`)
    if (sc.meetingKecamatanId && !kecIds.has(sc.meetingKecamatanId)) err(`scenario.meetingKecamatanId ${sc.meetingKecamatanId} not in kecamatan`)
    if (sc.embankmentDesaId && !pack.kecamatan.some((k) => k.desa.some((d) => d.id === sc.embankmentDesaId))) err(`scenario.embankmentDesaId ${sc.embankmentDesaId} not a desa`)
    // Tahap 14 · lahar dingin = a flood variant: the rivers exist, the volcano is a gunung landmark, every lahar feature is a
    // labelled simulation on one of those rivers
    if (sc.lahar) {
      for (const r of sc.lahar.riverIds) if (!rvIds.has(r)) err(`scenario.lahar.riverIds: unknown river ${r}`)
      const v = pack.landmarks.find((l) => l.id === sc.lahar.volcanoLandmarkId)
      if (!v || v.kind !== 'gunung') err(`scenario.lahar.volcanoLandmarkId ${sc.lahar.volcanoLandmarkId} must be a "gunung" landmark`)
      const lf = geo.hazards.lahar?.features ?? []
      if (!lf.length) err('scenario.lahar is set but geo.hazards.lahar is empty')
      for (const f of lf) {
        if (!sc.lahar.riverIds.includes(String(f.properties?.riverId))) err(`hazards.lahar ${f.properties?.id}: riverId ${f.properties?.riverId} not in scenario.lahar.riverIds`)
        if (!f.properties?.derived || !String(f.properties.note ?? '').includes('bukan peta resmi')) err(`hazards.lahar ${f.properties?.id}: must be derived: true with a note saying "bukan peta resmi"`)
      }
      if (!layers0.has('hazards.lahar')) err('sources: missing layer "hazards.lahar"')
    } else if (geo.hazards.lahar) err('geo.hazards.lahar without scenario.lahar')

    const [w, s, e, n] = pack.bbox
    const inBbox = ([x, y]) => x >= w - 0.01 && x <= e + 0.01 && y >= s - 0.01 && y <= n + 0.01
    if (!inBbox(pack.center)) err('center outside bbox')
    for (const k of pack.kecamatan) if (!inBbox(k.centroid)) err(`kecamatan ${k.id} centroid outside bbox`)
    for (const x of [...pack.landmarks, ...pack.markets]) if (!inBbox(x.coord)) err(`${x.id} outside bbox`)

    const sumPop = pack.kecamatan.reduce((a, k) => a + k.population, 0)
    if (Math.abs(sumPop - pack.stats.population) / pack.stats.population > 0.005) err(`Σ kecamatan population ${sumPop} vs stats ${pack.stats.population}`)
    const sumShare = pack.economy.sectors.reduce((a, x) => a + x.share, 0)
    if (Math.abs(sumShare - 100) > 0.5) err(`Σ sector shares = ${sumShare.toFixed(2)}`)
    for (const c of pack.economy.commodities) if (!(c.basePrice > 0)) err(`commodity ${c.id}: basePrice ${c.basePrice}`)

    if (hasDesa) {
      const desaIds = new Set(pack.kecamatan.flatMap((k) => k.desa.map((d) => d.id)))
      const geoDesa = new Set((geo.desa?.features ?? []).map((f) => f.properties?.id))
      for (const d of desaIds) if (!geoDesa.has(d)) err(`desa.json has no feature for ${d}`)
    }
    const geoKec = new Set(geo.kecamatan.features.map((f) => f.properties?.id))
    for (const k of kecIds) if (!geoKec.has(k)) err(`geo.kecamatan has no feature for ${k}`)
    if (geoKec.size !== kecIds.size) err(`geo.kecamatan has ${geoKec.size} features, pack has ${kecIds.size}`)
    const geoRivers = new Set(geo.rivers.features.map((f) => f.properties?.id))
    for (const r of rvIds) if (!geoRivers.has(r)) err(`geo.rivers has no feature for river ${r}`)
    // shipped geometry: ≤ 4 decimals (≈ 11 m)
    for (const [f, raw] of [['geo.json', geoRaw], ['desa.json', desaRaw]]) {
      const bad = raw?.match(/-?\d+\.\d{5,}/g)
      if (bad) err(`${f} has ${bad.length} coordinates with > 4 decimals (e.g. ${bad[0]})`)
    }
    // statistics, sectors and prices are simulated (owner decision 2026-11-17): say so, and never present them as
    // official figures or as taken from a price panel
    for (const x of pack.sources) if (['stats', 'economy', 'prices'].includes(x.layer) && !/simulasi/i.test(`${x.name} ${x.license} ${x.note ?? ''}`)) err(`sources.${x.layer}: must be labelled as simulasi`)
    for (const [where, txt] of [['stats.source', pack.stats.source], ['economy.source', pack.economy.source]]) if (!/simulasi/i.test(txt)) err(`${where} must say "simulasi"`)
    if (/panel\s*harga|badan\s*pangan|panelharga/i.test(packRaw)) err('pack cites a price panel; staple prices are simulated base prices')
    // every layer attributed
    const layers = new Set(pack.sources.map((x) => x.layer))
    for (const l of ['kecamatan', 'stats', 'rivers', 'landmarks', 'hazards.flood', 'prices']) if (!layers.has(l)) err(`sources: missing layer "${l}"`)
    for (const f of geo.hazards.flood.features) if (f.properties?.derived && !String(f.properties.note ?? '').includes('bukan peta resmi')) err('derived flood feature must say "bukan peta resmi"')

    console.log(
      `${errors.length ? '✗' : '✓'} ${id}: ${pack.kecamatan.length} kecamatan, ${pack.kecamatan.reduce((a, k) => a + k.desa.length, 0)} desa, ` +
        `${pack.markets.length} markets, ${pack.landmarks.length} landmarks, ${tpl.length} templates, ${pack.services.length} services · ` +
        `pack.json ${kb(packRaw).toFixed(1)} KB · ${sizes.join(' · ')}`,
    )
  }
  for (const w of warns) console.log(`  ! ${w}`)
  for (const m of errors) console.log(`  ✗ ${m}`)
  if (errors.length) failed++
}
process.exit(failed ? 1 : 0)
