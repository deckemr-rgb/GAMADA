#!/usr/bin/env node
/**
 * build-diy.mjs — turn the raw public geography in tools/region/.cache/diy/ (see fetch-diy.mjs), the simulated
 * statistics + base prices in tools/region/data/sim-diy.mjs and the hand-written content in tools/region/content/diy.mjs
 * into the 'diy' (type 'provinsi') pack:
 *   src/demo-kit/region/packs/diy/pack.json + pack.min.json   (RegionPack with kabupaten[], kecamatan[].kabupatenId)
 *   src/demo-kit/region/packs/diy/geo.json  + geo.min.json    (kabupaten (dissolved from the kapanewon/kemantren, so the
 *                                                              arcs are shared), kecamatan, rivers, roads, hazards
 *                                                              flood / lahar / drought)
 *   src/demo-kit/region/packs/diy/desa.json + desa.min.json   (438 kalurahan/kelurahan, lazy)
 * Deterministic: same cache in → byte-identical files out. Works offline from the cache. When an OSM layer is missing
 * (Overpass kept failing: <file>.failed in the cache) the build uses labelled approximations for it and says so in the
 * pack sources. At the end it runs tools/region/validate.mjs and fails on any error.
 *
 *   node tools/region/fetch-diy.mjs && node tools/region/build-diy.mjs
 * Ids follow docs/build/tahap14-contract.md §4 (kapanewon id = `${kabupatenId}-${slug(name)}`, collision-safe:
 * bantul-jetis vs yogyakarta-jetis).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  simplifyTopology, douglasPeucker, roundLine, roundPt, round, centroid, pointInGeom, areaKm2, distToLine, bboxOf, ringArea, projector, quantizeFC,
} from './lib/geo.mjs'
import { SIM, KECAMATAN as SIM_KEC, TOTALS, SECTORS, PRICES } from './data/sim-diy.mjs'
import { encodePack } from './encode-geo.mjs'
import { KABUPATEN, OPD, SERVICES, GREETINGS, COMPLAINTS, MAIN_SECTOR, MAIN_SECTOR_KOTA, HAZARD_NOTE } from './content/diy.mjs'
import { compactPack } from '../../src/demo-kit/region/wire.ts'

const HERE = dirname(fileURLToPath(import.meta.url))
const CACHE = resolve(process.env.REGION_CACHE ?? join(HERE, '.cache', 'diy'))
const OUT = join(HERE, '..', '..', 'src', 'demo-kit', 'region', 'packs', 'diy')

/* ---------------------------------------------------------------- tunables (one block) */
const CFG = {
  /** Douglas-Peucker tolerance (m) per layer; shared borders use the smaller one. Kota Yogyakarta units are tiny
   *  (0.6–8 km²), so they keep a finer tolerance; the kapanewon are coarser to keep geo.min.json near Bojonegoro's */
  tolKota: 30,
  tolKecamatan: 150,
  tolDesa: 120,
  tolRiver: 120,
  tolRoad: 200,
  tolHazard: 90,
  decimals: 5,
  geoDecimals: 4,
  marketMergeM: 150,
  /** hazard grid (degrees, ≈ 165 m) */
  gridDeg: 0.0015,
  floodHigh: 0.55,
  floodMid: 0.25,
  /** roads in geo.json (trunk/primary only); off = no roads layer */
  roads: true,
  zoom: 9.2,
  primaryHue: 140,
}

const log = (...a) => console.log('[build]', ...a)
const has = (f) => existsSync(join(CACHE, f))
const rd = (f) => JSON.parse(readFileSync(join(CACHE, f), 'utf8'))
for (const f of ['hdx-adm3.geojson', 'hdx-adm4.geojson', ...KABUPATEN.map((k) => `wiki-${k.id}-daftar.txt`)]) {
  if (!has(f)) throw new Error(`missing ${f} — run: node tools/region/fetch-diy.mjs`)
}
const osmOk = (f) => has(f) && !has(`${f}.failed`)
const FALLBACK = [] // layers built from labelled approximations (recorded in sources)
const slug = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const squash = (s) => slug(s).replace(/-/g, '')

/* ---------------------------------------------------------------- 1. admin boundaries (HDX COD-AB) */
const adm3 = rd('hdx-adm3.geojson')
const adm4 = rd('hdx-adm4.geojson')
const KAB_BY_ADM2 = Object.fromEntries(KABUPATEN.map((k) => [k.adm2, k]))
/** HDX spelling → official spelling (Permendagri list / Wikipedia) */
const KEC_ALIAS = { 'Bambang Lipuro': 'Bambanglipuro', 'Gedong Tengen': 'Gedongtengen', 'Gedang Sari': 'Gedangsari', 'Sapto Sari': 'Saptosari' }
/** HDX writes many kalurahan split ("Glagah Harjo"): the display name is the id.wikipedia (Permendagri) spelling when the
 *  letters match; these HDX spellings differ in letters too (key = HDX name without spaces, lower case) */
const DESA_ALIAS = { glagahharjo: 'Glagaharjo', kepuhharjo: 'Kepuharjo', ngorooro: 'Ngoro-oro', botodayakan: 'Botodayaan', nglora: 'Ngloro' }
/** wiki typos (letters differ from HDX and from the official name): keep HDX, joined */
const DESA_KEEP = { wukirsari: 'Wukirsari', girijati: 'Girijati', sumberrejo: 'Sumberrejo' }
const kecName = (n) => KEC_ALIAS[n] ?? n
const kabOf = (p) => {
  const k = KAB_BY_ADM2[p.adm2_pcode]
  if (!k) throw new Error(`unknown ADM2 ${p.adm2_pcode}`)
  return k
}
const kecIdOf = (p) => `${kabOf(p).id}-${slug(kecName(p.adm3_name))}`
const UNMATCHED = []
/** official display name of an HDX kalurahan/kelurahan (see DESA_ALIAS) */
function desaName(p) {
  const sq = squash(p.adm4_name)
  const w = WIKI_DESA[kecIdOf(p)]
  const name = DESA_ALIAS[sq] ?? w?.get(sq) ?? DESA_KEEP[sq]
  if (name) return name
  UNMATCHED.push(`${kecIdOf(p)}/${p.adm4_name}`)
  return p.adm4_name
}
if (adm3.features.length !== 78) throw new Error(`expected 78 kapanewon/kemantren, got ${adm3.features.length}`)
const SIM_BY = new Map(SIM_KEC.map((r) => [`${r[0]}-${slug(r[1])}`, r]))
for (const f of adm3.features) if (!SIM_BY.has(kecIdOf(f.properties))) throw new Error(`no simulated figures for ${kecIdOf(f.properties)}`)
if (adm4.features.length !== 438) throw new Error(`expected 438 kalurahan/kelurahan, got ${adm4.features.length}`)
log('kapanewon/kemantren: 78 ✓ · kalurahan/kelurahan: 438 ✓')

/* ---------------------------------------------------------------- 2. Kemendagri codes + kelurahan status (id.wikipedia) */
function parseWiki(kabId) {
  const lines = readFileSync(join(CACHE, `wiki-${kabId}-daftar.txt`), 'utf8').split('\n')
  const rows = []
  let cur = null, kel = false, pendingName = false
  for (const l of lines) {
    if (/^\|\}/.test(l)) break
    const m = l.match(/^\|(?:[^|[]*\|)?\s*(34\.\d\d\.\d\d)\s*$/)
    if (m) {
      cur = { code: m[1], name: null, desa: [] }
      rows.push(cur)
      pendingName = true
      kel = kabId === 'yogyakarta'
      continue
    }
    if (cur && pendingName) {
      const n = l.match(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/)
      if (n) { cur.name = n[1].trim(); pendingName = false }
      continue
    }
    if (cur && /^\|\s*Kelurahan\s*$/.test(l)) kel = true
    const d = cur && l.match(/^\*\s*\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/)
    if (d) cur.desa.push({ name: d[1].replace(/[ꦀ-꧟].*$/u, '').trim(), kel })
  }
  return rows
}
const KEMENDAGRI = {}
const KELURAHAN = new Set() // desa ids with kelurahan status
const WIKI_DESA = {} // kecId → Map(squashed name → wiki name)
for (const kab of KABUPATEN) {
  for (const r of parseWiki(kab.id)) {
    const kecId = `${kab.id}-${slug(kecName(r.name))}`
    if (!SIM_BY.has(kecId)) throw new Error(`wiki row ${r.name} (${kab.id}) is not a known kapanewon/kemantren`)
    if (!r.code.startsWith(`${kab.kemendagri}.`)) throw new Error(`wiki code ${r.code} outside ${kab.id}`)
    KEMENDAGRI[kecId] = r.code
    WIKI_DESA[kecId] = new Map(r.desa.map((d) => [squash(d.name), d.name]))
    for (const d of r.desa) if (d.kel) KELURAHAN.add(`${kecId}|${squash(d.name)}`)
  }
}
{
  const codes = Object.values(KEMENDAGRI)
  if (codes.length !== 78 || new Set(codes).size !== 78) throw new Error(`kemendagri: expected 78 unique codes, got ${codes.length}`)
  for (const [k, c] of [['yogyakarta-jetis', '34.71.02'], ['bantul-jetis', '34.02.09'], ['sleman-cangkringan', '34.04.17'], ['gunungkidul-wonosari', '34.03.01'], ['kulon-progo-wates', '34.01.02'], ['yogyakarta-gedongtengen', '34.71.05']]) {
    if (KEMENDAGRI[k] !== c) throw new Error(`kemendagri spot check ${k}: ${KEMENDAGRI[k]} ≠ ${c}`)
  }
  log('Kemendagri kapanewon/kemantren codes: 78 unique 34.xx.yy ✓')
}

/* ---------------------------------------------------------------- 3. topology-preserving simplification */
const lat0 = -7.85
const kecFeats = adm3.features
const kecAreas = kecFeats.map((f) => {
  const geom = f.geometry
  return { geom, id: kecIdOf(f.properties), bbox: bboxOf(geom.coordinates.flat(geom.type === 'MultiPolygon' ? 2 : 1)) }
})
const contains = (area, p) => {
  const [west, south, east, north] = area.bbox
  return p[0] >= west && p[0] <= east && p[1] >= south && p[1] <= north && pointInGeom(p, area.geom)
}
const insideProv = (p) => kecAreas.some((area) => contains(area, p))
const kecOf = (p) => {
  return kecAreas.find((area) => contains(area, p))?.id
}
/** kecOf, or the nearest kapanewon (by centroid, ≤ 3 km) for a point just off the coast line (beaches) */
const kecNear = (p) => {
  const k = kecOf(p)
  if (k) return k
  let best, bd = 3000
  for (const f of kecFeats) {
    const ring = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]
    const d = distToLine(p, ring, lat0)
    if (d < bd) { bd = d; best = kecIdOf(f.properties) }
  }
  return best
}
const asF = (f) => ({ type: 'Feature', properties: f.properties, geometry: f.geometry })
const topo = simplifyTopology(
  {
    kota: kecFeats.filter((f) => f.properties.adm2_pcode === 'ID3471').map(asF),
    kec: kecFeats.filter((f) => f.properties.adm2_pcode !== 'ID3471').map(asF),
    desa: adm4.features.map(asF),
  },
  { tol: { kota: CFG.tolKota, kec: CFG.tolKecamatan, desa: CFG.tolDesa }, lat0, decimals: CFG.decimals, minAreaKm2: 0.02 },
)
log(`topology: ${topo.stats.arcs} arcs, ${topo.stats.junctions} junctions, ${topo.stats.ringsDropped} tiny rings dropped`)

const kecGeoOut = []
const kecPack = []
for (const f of [...topo.layers.kota, ...topo.layers.kec]) {
  const p = f.properties
  const kab = kabOf(p)
  const name = kecName(p.adm3_name)
  const id = kecIdOf(p)
  const src = kecFeats.find((k) => k.properties.adm3_pcode === p.adm3_pcode).geometry
  kecGeoOut.push({ type: 'Feature', id, properties: { id, name, kabupatenId: kab.id }, geometry: f.geometry })
  kecPack.push({ id, name, kabupatenId: kab.id, centroid: roundPt(centroid(src), 4), _geom: src })
}

const desaGeoOut = []
const desaByKec = {}
for (const f of topo.layers.desa) {
  const p = f.properties
  const kecId = kecIdOf(p)
  const name = desaName(p)
  const id = `${kecId}-${slug(name)}`
  const kind = kabOf(p).kind === 'kota' || KELURAHAN.has(`${kecId}|${squash(name)}`) ? 'kelurahan' : 'desa'
  if (f.geometry.coordinates.length) desaGeoOut.push({ type: 'Feature', id, properties: { id, name, kecamatanId: kecId, kind }, geometry: f.geometry })
  ;(desaByKec[kecId] ??= []).push({ id, name, kind, centroid: [round(p.center_lon, 4), round(p.center_lat, 4)] })
}
if (UNMATCHED.length) throw new Error(`kalurahan/kelurahan without an official spelling: ${UNMATCHED.join(', ')}`)
for (const list of Object.values(desaByKec)) list.sort((a, b) => a.name.localeCompare(b.name, 'id'))
{
  const all = Object.values(desaByKec).flat()
  const kel = all.filter((d) => d.kind === 'kelurahan')
  if (kel.length !== 46) throw new Error(`expected 46 kelurahan (45 Kota Yogyakarta + Wates), got ${kel.length}`)
  if (new Set(all.map((d) => d.id)).size !== all.length) throw new Error('duplicate kalurahan/kelurahan id')
  for (const id of ['yogyakarta-jetis-cokrodiningratan', 'yogyakarta-gondokusuman-terban', 'yogyakarta-gondomanan-ngupasan', 'sleman-cangkringan-glagaharjo', 'sleman-cangkringan-kepuharjo', 'sleman-pakem-hargobinangun', 'kulon-progo-kokap-hargowilis']) {
    if (!all.some((d) => d.id === id)) throw new Error(`contract desa id missing: ${id}`)
  }
  log(`kelurahan: ${kel.length} (${kel.filter((d) => !d.id.startsWith('yogyakarta-')).map((d) => d.name).join(', ')} outside the kota) ✓`)
}

/* ---------------------------------------------------------------- 4. rivers + reservoirs (OSM, else approximations) */
const provBbox = bboxOf(kecFeats.flatMap((f) => (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates.flatMap((p) => p[0]))))
const M = 0.02
const inBox = (p) => p[0] >= provBbox[0] - M && p[0] <= provBbox[2] + M && p[1] >= provBbox[1] - M && p[1] <= provBbox[3] + M
const lineKm = (pts) => {
  const { kx, ky } = projector(lat0)
  let s = 0
  for (let i = 1; i < pts.length; i++) s += Math.hypot((pts[i][0] - pts[i - 1][0]) * kx, (pts[i][1] - pts[i - 1][1]) * ky)
  return s / 1000
}
const clipRuns = (pts) => {
  const runs = []
  let cur = []
  for (const p of pts) {
    if (inBox(p)) cur.push(p)
    else if (cur.length) { if (cur.length > 1) runs.push(cur); cur = [] }
  }
  if (cur.length > 1) runs.push(cur)
  return runs
}
function joinLines(lines) {
  const k = (p) => `${p[0]},${p[1]}`
  const rest = lines.map((l) => l.slice())
  const out = []
  while (rest.length) {
    let cur = rest.shift()
    let grew = true
    while (grew) {
      grew = false
      for (let i = 0; i < rest.length; i++) {
        const s = rest[i]
        const a = k(cur[0]), b = k(cur[cur.length - 1]), c = k(s[0]), d = k(s[s.length - 1])
        if (b === c) cur = cur.concat(s.slice(1))
        else if (b === d) cur = cur.concat(s.slice().reverse().slice(1))
        else if (a === d) cur = s.concat(cur.slice(1))
        else if (a === c) cur = s.slice().reverse().concat(cur.slice(1))
        else continue
        rest.splice(i, 1)
        grew = true
        break
      }
    }
    out.push(cur)
  }
  return out
}
/** the 8 rivers of the pack (contract §4): id, display name, OSM name pattern (Kali/Sungai X) */
const RIVERS = [
  ['kali-code', 'Kali Code', /^(kali|sungai)\s*code$/i],
  ['kali-gendol', 'Kali Gendol', /^(kali|sungai)\s*gendol$/i],
  ['kali-boyong', 'Kali Boyong', /^(kali|sungai)\s*boyong$/i],
  ['kali-opak', 'Kali Opak', /^(kali|sungai)\s*opak$/i],
  ['kali-progo', 'Kali Progo', /^(kali|sungai)\s*progo$/i],
  ['kali-winongo', 'Kali Winongo', /^(kali|sungai)\s*winongo$/i],
  ['kali-gajah-wong', 'Kali Gajah Wong', /^(kali|sungai)\s*gajah\s*-?\s*wong$/i],
  ['kali-oyo', 'Kali Oyo', /^(kali|sungai)\s*oyo$/i],
]
/** approximate courses (used only when OSM has no way for a river; labelled in sources) */
const APPROX = {
  'kali-code': [[110.392, -7.715], [110.38, -7.75], [110.371, -7.776], [110.374, -7.786], [110.372, -7.795], [110.374, -7.81], [110.385, -7.86], [110.395, -7.9]],
  'kali-boyong': [[110.43, -7.585], [110.418, -7.63], [110.408, -7.665], [110.398, -7.695], [110.392, -7.715]],
  'kali-gendol': [[110.452, -7.575], [110.46, -7.62], [110.468, -7.66], [110.476, -7.7], [110.482, -7.745]],
  'kali-opak': [[110.482, -7.745], [110.47, -7.79], [110.44, -7.85], [110.41, -7.91], [110.36, -7.97], [110.32, -8.01]],
  'kali-progo': [[110.25, -7.56], [110.265, -7.7], [110.255, -7.82], [110.23, -7.92], [110.2, -7.99]],
  'kali-winongo': [[110.352, -7.7], [110.357, -7.76], [110.355, -7.8], [110.35, -7.87]],
  'kali-gajah-wong': [[110.405, -7.7], [110.395, -7.76], [110.39, -7.81], [110.392, -7.86]],
  'kali-oyo': [[110.7, -7.95], [110.62, -7.91], [110.53, -7.92], [110.45, -7.93]],
}
const osmRivers = osmOk('osm-rivers.json') ? rd('osm-rivers.json') : { elements: [] }
const riverLines = {} // id → raw lines (full precision) for hazards
const riverFeatures = []
const reservoirFeatures = []
{
  const pieces = []
  const used = new Set()
  for (const e of osmRivers.elements) if (e.type === 'way' && e.tags?.waterway === 'river' && e.geometry && e.tags.name) { used.add(e.id); pieces.push({ name: e.tags.name.trim(), geometry: e.geometry }) }
  for (const e of osmRivers.elements) {
    if (e.type !== 'relation' || e.tags?.waterway !== 'river' || !e.members || !e.tags.name) continue
    for (const m of e.members) if (m.type === 'way' && m.geometry && !used.has(m.ref)) pieces.push({ name: e.tags.name.trim(), geometry: m.geometry })
  }
  for (const [id, name, re] of RIVERS) {
    let lines = []
    for (const pc of pieces) if (re.test(pc.name)) for (const run of clipRuns(pc.geometry.map((g) => [g.lon, g.lat]))) lines.push(run)
    lines = joinLines(lines)
    if (!lines.length) {
      lines = [APPROX[id]]
      FALLBACK.push(`rivers:${id}`)
    }
    riverLines[id] = lines
    const out = lines.map((l) => roundLine(douglasPeucker(l, CFG.tolRiver, lat0), CFG.decimals)).filter((l) => l.length > 1 && lineKm(l) > 0.3)
    riverFeatures.push({ type: 'Feature', id, properties: { id, name, kind: 'river', main: id === 'kali-code' }, geometry: { type: 'MultiLineString', coordinates: out } })
  }
  // Waduk Sermo (the dam of the hoax scenario) as a reservoir polygon when OSM has it
  for (const e of osmRivers.elements) {
    const t = e.tags ?? {}
    if (!(t.natural === 'water' || t.landuse === 'reservoir') || !/sermo/i.test(t.name ?? '') || e.type !== 'way' || !e.geometry) continue
    const r = e.geometry.map((g) => [g.lon, g.lat])
    const s = roundLine(douglasPeucker(r, CFG.tolRiver / 3, lat0), CFG.decimals)
    if (s[0][0] !== s[s.length - 1][0] || s[0][1] !== s[s.length - 1][1]) s.push(s[0])
    if (s.length < 4) continue
    reservoirFeatures.push({ type: 'Feature', id: 'waduk-sermo-air', properties: { id: 'waduk-sermo-air', name: 'Waduk Sermo', kind: 'reservoir' }, geometry: { type: 'Polygon', coordinates: [ringArea(s) > 0 ? s : s.slice().reverse()] } })
    break
  }
  log(`rivers: ${riverFeatures.map((f) => `${f.id} (${f.geometry.coordinates.reduce((a, l) => a + lineKm(l), 0).toFixed(0)} km)`).join(', ')}${reservoirFeatures.length ? ' · Waduk Sermo polygon' : ''}`)
}

/* ---------------------------------------------------------------- 5. roads (OSM trunk/primary) */
const roadFeatures = []
if (CFG.roads && osmOk('osm-roads.json')) {
  const groups = new Map()
  for (const e of rd('osm-roads.json').elements) {
    if (e.type !== 'way' || !e.geometry) continue
    const pts = e.geometry.map((g) => [g.lon, g.lat])
    if (!pts.some(insideProv)) continue
    const cls = e.tags.highway === 'motorway' ? 'trunk' : e.tags.highway
    const g = groups.get(cls) ?? { cls, lines: [] }
    for (const run of clipRuns(pts)) g.lines.push(run)
    groups.set(cls, g)
  }
  const RANK = { trunk: 0, primary: 1 }
  ;[...groups.values()].sort((a, b) => RANK[a.cls] - RANK[b.cls]).forEach((g, i) => {
    const lines = joinLines(g.lines).map((l) => roundLine(douglasPeucker(l, CFG.tolRoad, lat0), CFG.decimals)).filter((l) => l.length > 1 && lineKm(l) > 0.5)
    const id = `road-${g.cls}-${i}`
    if (lines.length) roadFeatures.push({ type: 'Feature', id, properties: { id, class: g.cls, name: null, ref: null }, geometry: { type: 'MultiLineString', coordinates: lines } })
  })
  log(`roads: ${roadFeatures.map((f) => `${f.properties.class} ${f.geometry.coordinates.length} lines`).join(', ')}`)
} else if (CFG.roads) FALLBACK.push('roads (none)')

/* ---------------------------------------------------------------- 6. landmarks + markets (OSM, else approximations) */
const pois = [...(osmOk('osm-pois.json') ? rd('osm-pois.json').elements : []), ...(osmOk('osm-named.json') ? rd('osm-named.json').elements : [])]
const poiList = []
{
  const seen = new Set()
  for (const e of pois) {
    const key = `${e.type}/${e.id}`
    if (seen.has(key)) continue
    seen.add(key)
    const c = e.center ? [e.center.lon, e.center.lat] : e.lat != null ? [e.lon, e.lat] : null
    if (!c || !e.tags?.name) continue
    poiList.push({ tags: e.tags, name: e.tags.name.trim(), coord: roundPt(c, 4) })
  }
}
const distM = (a, b) => Math.hypot((a[0] - b[0]) * projector(lat0).kx, (a[1] - b[1]) * projector(lat0).ky)
const findPoi = (re, pred = () => true) => poiList.filter((p) => re.test(p.name) && pred(p)).sort((a, b) => a.name.length - b.name.length)[0]
const landmarks = []
const addLm = (id, name, kind, coord, approx) => {
  if (landmarks.some((l) => l.id === id)) return
  if (approx) FALLBACK.push(`landmarks:${id}`)
  const k = kecNear(coord)
  landmarks.push({ id, name, kind, coord, ...(k ? { kecamatanId: k } : {}) })
}
/** [id, name, kind, OSM name pattern, tag predicate, approximate coord] — contract §4 landmarks first */
const LANDMARKS = [
  ['gunung-merapi', 'Gunung Merapi', 'gunung', /^(gunung\s+)?merapi$/i, (p) => p.tags.natural === 'volcano' || p.tags.natural === 'peak', [110.4457, -7.5407]],
  ['waduk-sermo', 'Waduk Sermo', 'bendungan', /^(waduk|bendungan) sermo$/i, () => true, [110.118, -7.824]],
  ['kompleks-kepatihan', 'Kompleks Kepatihan', 'kantor', /^(kompleks |bangsal )?kepatihan$/i, (p) => kecOf(p.coord)?.startsWith('yogyakarta-'), [110.368, -7.792]],
  ['rsup-dr-sardjito', 'RSUP Dr. Sardjito', 'rs', /^rsup dr\.? sardjito$/i, (p) => p.tags.amenity === 'hospital', [110.374, -7.7685]],
  ['bandara-yia', 'Bandara Internasional Yogyakarta', 'bandara', /^(yogyakarta international airport|bandara internasional yogyakarta)$/i, () => true, [110.057, -7.9]],
  ['pantai-parangtritis', 'Pantai Parangtritis', 'pantai', /^pantai parangtritis$/i, () => true, [110.326, -8.024]],
  ['pantai-glagah', 'Pantai Glagah', 'pantai', /^pantai glagah$/i, () => true, [110.07, -7.915]],
  ['pantai-indrayanti', 'Pantai Indrayanti', 'pantai', /indrayanti/i, () => true, [110.643, -8.15]],
]
for (const [id, name, kind, re, pred, approx] of LANDMARKS) {
  const p = findPoi(re, pred)
  addLm(id, name, kind, p ? p.coord : approx, !p)
}
const malioboro = findPoi(/^jalan malioboro$/i, (p) => Boolean(p.tags.highway) && kecOf(p.coord)?.startsWith('yogyakarta-'))
if (malioboro) addLm('jalan-malioboro', 'Jalan Malioboro', 'wisata', malioboro.coord)
// seats of the 4 Pemkab + Balai Kota (townhall), the regional hospitals (RSUD) — samples, real public facilities
for (const [id, name, re] of [
  ['kantor-pemkab-sleman', 'Kantor Pemerintah Kabupaten Sleman', /^(kantor )?(pemkab|pemerintah kabupaten|bupati) sleman$/i],
  ['kantor-pemkab-bantul', 'Kantor Pemerintah Kabupaten Bantul', /^(kantor )?(pemkab|pemerintah kabupaten|bupati) bantul$/i],
  ['kantor-pemkab-kulon-progo', 'Kantor Pemerintah Kabupaten Kulon Progo', /^(kantor )?(pemkab|pemerintah kabupaten|bupati) kulon ?progo$/i],
  ['kantor-pemkab-gunungkidul', 'Kantor Pemerintah Kabupaten Gunungkidul', /^(kantor )?(pemkab|pemerintah kabupaten|bupati) gunung ?kidul$/i],
  ['balai-kota-yogyakarta', 'Balai Kota Yogyakarta', /^balai ?kota yogyakarta$/i],
]) {
  const p = findPoi(re)
  if (p) addLm(id, name, 'kantor', p.coord)
}
for (const p of poiList.filter((x) => x.tags.amenity === 'hospital' && /^RSUD\b/i.test(x.name) && insideProv(x.coord)).sort((a, b) => a.name.localeCompare(b.name))) {
  if (landmarks.length >= 16) break
  if (landmarks.some((l) => l.kind === 'rs' && distM(l.coord, p.coord) < 300)) continue
  addLm(slug(p.name), p.name.replace(/\s+/g, ' '), 'rs', p.coord)
}
if (landmarks.length > 30) throw new Error(`landmarks ${landmarks.length} > 30 (size)`)

/** markets: the 6 of the contract + a few well-known ones (one name pattern each); OSM coordinates */
const MARKETS = [
  ['pasar-beringharjo', 'Pasar Beringharjo', /^pasar (beringharjo|bringharjo)$/i, [110.3655, -7.7986]],
  ['pasar-kranggan', 'Pasar Kranggan', /^pasar kranggan$/i, [110.364, -7.7825], 'yogyakarta-'],
  ['pasar-bantul', 'Pasar Bantul', /^pasar bantul$/i, [110.329, -7.887]],
  ['pasar-argosari', 'Pasar Argosari', /argosari/i, [110.601, -7.964]],
  ['pasar-wates', 'Pasar Wates', /^pasar wates$/i, [110.159, -7.859]],
  ['pasar-sleman', 'Pasar Sleman', /^pasar (tradisional )?sleman( baru| unit i)?$/i, [110.355, -7.715]],
  ['pasar-kotagede', 'Pasar Kotagede', /^pasar (legi )?kota ?gede$/i, null],
  ['pasar-godean', 'Pasar Godean', /^pasar godean$/i, null],
  ['pasar-prambanan', 'Pasar Prambanan', /^pasar prambanan$/i, null],
  ['pasar-imogiri', 'Pasar Imogiri', /^pasar imogiri$/i, null],
  ['pasar-sentolo', 'Pasar Sentolo', /^pasar sentolo$/i, null],
  ['pasar-playen', 'Pasar Playen', /^pasar playen$/i, null],
]
const markets = []
for (const [id, name, re, approx, kab = ''] of MARKETS) {
  const p = findPoi(re, (x) => (x.tags.amenity === 'marketplace' || /^pasar/i.test(x.name)) && (kecOf(x.coord) ?? '').startsWith(kab))
  if (!p && !approx) continue
  const coord = p ? p.coord : approx
  if (!p) FALLBACK.push(`markets:${id}`)
  if (markets.some((m) => distM(m.coord, coord) < CFG.marketMergeM)) continue
  const k = kecOf(coord)
  markets.push({ id, name, coord, ...(k ? { kecamatanId: k } : {}) })
}
markets.sort((a, b) => a.name.localeCompare(b.name, 'id'))
log(`markets: ${markets.length}, landmarks: ${landmarks.length} (${Object.entries(landmarks.reduce((a, l) => ((a[l.kind] = (a[l.kind] ?? 0) + 1), a), {})).map(([k, v]) => `${k} ${v}`).join(', ')})`)

/* ---------------------------------------------------------------- 7. derived hazards (simulation) */
const altByKec = Object.fromEntries(SIM_KEC.map((r) => [`${r[0]}-${slug(r[1])}`, r[3]]))
const lowFactor = (kecId) => {
  const a = altByKec[kecId]
  return a == null ? 0.5 : a <= 60 ? 1 : a <= 130 ? 0.8 : a <= 300 ? 0.45 : 0.2
}
const g = CFG.gridDeg
const W = Math.ceil((provBbox[2] - provBbox[0]) / g) + 1
const H = Math.ceil((provBbox[3] - provBbox[1]) / g) + 1
const cellKec = new Array(W * H)
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) cellKec[j * W + i] = kecOf([provBbox[0] + (i + 0.5) * g, provBbox[1] + (j + 0.5) * g]) ?? null
/** distance (m) from every in-province cell to a set of lines, skipping cells far outside their bbox */
function distGrid(lines, maxM) {
  const out = new Float32Array(W * H).fill(Infinity)
  const pts = lines.flat()
  const [w, s, e, n] = bboxOf(pts)
  const pad = maxM / 100000
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!cellKec[j * W + i]) continue
    const p = [provBbox[0] + (i + 0.5) * g, provBbox[1] + (j + 0.5) * g]
    if (p[0] < w - pad || p[0] > e + pad || p[1] < s - pad || p[1] > n + pad) continue
    let d = Infinity
    for (const l of lines) d = Math.min(d, distToLine(p, l, lat0))
    out[j * W + i] = d
  }
  return out
}
/** binary grid → polygon rings (cell-edge tracing), simplified (same tracer as build-bojonegoro.mjs) */
function polygonize(on) {
  const at = (i, j) => i >= 0 && j >= 0 && i < W && j < H && on(j * W + i)
  const edges = new Map()
  const add = (a, b) => {
    const k = `${a[0]},${a[1]}`
    if (!edges.has(k)) edges.set(k, [])
    edges.get(k).push(b)
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    if (!at(i, j)) continue
    if (!at(i, j - 1)) add([i, j], [i + 1, j])
    if (!at(i + 1, j)) add([i + 1, j], [i + 1, j + 1])
    if (!at(i, j + 1)) add([i + 1, j + 1], [i, j + 1])
    if (!at(i - 1, j)) add([i, j + 1], [i, j])
  }
  const rings = []
  for (const [startK, list] of edges) {
    while (list.length) {
      const ring = [startK.split(',').map(Number)]
      let next = list.pop()
      let guard = 0
      while (guard++ < 1e6) {
        ring.push(next)
        const k = `${next[0]},${next[1]}`
        if (k === startK) break
        const l = edges.get(k)
        if (!l || !l.length) break
        next = l.pop()
      }
      if (ring.length >= 4) rings.push(ring.map(([x, y]) => [provBbox[0] + x * g, provBbox[1] + y * g]))
    }
  }
  const outers = [], holes = []
  for (const r of rings) {
    const s = roundLine(douglasPeucker(r, CFG.tolHazard, lat0), CFG.decimals)
    if (s.length < 4) continue
    if (s[0][0] !== s[s.length - 1][0] || s[0][1] !== s[s.length - 1][1]) s.push(s[0])
    ;(ringArea(s) > 0 ? outers : holes).push(s)
  }
  const polys = outers.map((o) => [o])
  for (const h of holes) {
    const target = polys.find((p) => pointInGeom(h[0], { type: 'Polygon', coordinates: [p[0]] }))
    if (target) target.push(h)
  }
  return { type: 'MultiPolygon', coordinates: polys.filter((p) => areaKm2({ type: 'Polygon', coordinates: [p[0]] }) > 0.15) }
}

// flood: city rivers (Code, Winongo, Gajah Wong) with a narrow decay, Opak/Progo/Oyo with a wide one, × low-lying factor
const FLOOD_RIVERS = [['kali-code', 1, 450], ['kali-winongo', 0.8, 400], ['kali-gajah-wong', 0.8, 400], ['kali-opak', 0.9, 900], ['kali-progo', 0.8, 900], ['kali-oyo', 0.6, 600]]
const floodScore = new Float32Array(W * H)
for (const [rid, w, decay] of FLOOD_RIVERS) {
  const d = distGrid(riverLines[rid], decay * 3)
  for (let c = 0; c < W * H; c++) if (cellKec[c] && d[c] < Infinity) floodScore[c] = Math.max(floodScore[c], w * Math.exp(-d[c] / decay) * lowFactor(cellKec[c]))
}
const floodFeatures = [
  ['sedang', CFG.floodMid],
  ['tinggi', CFG.floodHigh],
].map(([level, th]) => ({ type: 'Feature', id: `flood-${level}`, properties: { id: `flood-${level}`, level, derived: true, note: HAZARD_NOTE.flood }, geometry: polygonize((c) => floodScore[c] >= th) }))

// lahar dingin: corridors along Gendol, Boyong and the upper Code (decision #35: a flood variant with its own layer)
const LAHAR = [
  ['kali-gendol', 'tinggi', 450, -7.79],
  ['kali-boyong', 'sedang', 300, -7.7],
  ['kali-code', 'sedang', 220, -7.83],
]
const laharFeatures = LAHAR.map(([rid, level, width, southLimit]) => {
  const lines = riverLines[rid].map((l) => l.filter((p) => p[1] >= southLimit)).filter((l) => l.length > 1)
  const d = distGrid(lines, width * 2)
  const id = `lahar-${rid.replace(/^kali-/, '')}`
  const name = RIVERS.find((r) => r[0] === rid)[1]
  return { type: 'Feature', id, properties: { id, name, riverId: rid, level, derived: true, note: HAZARD_NOTE.lahar }, geometry: polygonize((c) => d[c] <= width) }
})

/* risk per kapanewon/kemantren from the same derivation */
const kecCells = {}
for (let c = 0; c < W * H; c++) if (cellKec[c]) (kecCells[cellKec[c]] ??= []).push(floodScore[c])
const riskFlood = {}
const riskLandslide = {}
for (const k of kecPack) {
  const arr = (kecCells[k.id] ?? [0]).slice().sort((a, b) => b - a)
  const top = arr.slice(0, Math.max(1, Math.ceil(arr.length * 0.4)))
  // steps of 0.05 (a simulated index; coarser steps also compress better in every first load)
  const q05 = (v) => round(Math.round(v * 20) / 20, 2)
  riskFlood[k.id] = q05(Math.min(0.95, 0.05 + (top.reduce((a, b) => a + b, 0) / top.length) * 1.1))
  riskLandslide[k.id] = q05(0.05 + Math.max(0, Math.min(1, (altByKec[k.id] - 100) / 1200)) * 0.8)
}

/* ---------------------------------------------------------------- 8. assemble */
/** kabupaten = dissolve of its kapanewon/kemantren on the quantised grid (internal edges cancel), so geo.min.json
 *  re-uses the kecamatan arcs */
const Qf = (features) => quantizeFC({ type: 'FeatureCollection', features }, CFG.geoDecimals)
const kecFC = Qf(kecGeoOut.sort((a, b) => a.id.localeCompare(b.id)))
function dissolve(features) {
  const K = (p) => `${p[0]},${p[1]}`
  const edges = new Map()
  for (const f of features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
    for (const poly of polys) for (const r of poly) for (let i = 0; i + 1 < r.length; i++) {
      const rev = `${K(r[i + 1])}>${K(r[i])}`
      if (edges.has(rev)) edges.delete(rev)
      else edges.set(`${K(r[i])}>${K(r[i + 1])}`, [r[i], r[i + 1]])
    }
  }
  const from = new Map()
  for (const [, [a, b]] of edges) {
    const k = K(a)
    if (!from.has(k)) from.set(k, [])
    from.get(k).push(b)
  }
  const rings = []
  for (const [k0, list] of from) {
    while (list.length) {
      const start = k0.split(',').map(Number)
      const ring = [start]
      let next = list.pop()
      let guard = 0
      while (guard++ < 1e6) {
        ring.push(next)
        const k = K(next)
        if (k === k0) break
        const l = from.get(k)
        if (!l || !l.length) break
        next = l.pop()
      }
      if (ring.length >= 4 && K(ring[0]) === K(ring[ring.length - 1])) rings.push(ring)
    }
  }
  const outers = rings.filter((r) => ringArea(r) > 0)
  const holes = rings.filter((r) => ringArea(r) < 0)
  const polys = outers.map((o) => [o])
  for (const h of holes) {
    const t = polys.find((p) => pointInGeom(h[0], { type: 'Polygon', coordinates: [p[0]] }))
    if (t) t.push(h)
  }
  return polys.length === 1 ? { type: 'Polygon', coordinates: polys[0] } : { type: 'MultiPolygon', coordinates: polys }
}
const kabFeatures = KABUPATEN.map((b) => ({
  type: 'Feature', id: b.id, properties: { id: b.id, name: b.name, kind: b.kind }, geometry: dissolve(kecFC.features.filter((f) => f.properties.kabupatenId === b.id)),
}))
/** drought (simulated): the southern karst kapanewon of Gunungkidul (tinggi) and the rest of the plateau (sedang),
 *  dissolved like the kabupaten so it costs almost nothing */
const DROUGHT_HIGH = ['tepus', 'tanjungsari', 'girisubo', 'rongkop', 'saptosari', 'panggang', 'purwosari', 'paliyan'].map((s) => `gunungkidul-${s}`)
const DROUGHT_MID = ['semanu', 'ponjong', 'wonosari', 'playen', 'karangmojo'].map((s) => `gunungkidul-${s}`)
const droughtFeatures = [['sedang', DROUGHT_MID], ['tinggi', DROUGHT_HIGH]].map(([level, ids]) => ({
  type: 'Feature', id: `drought-${level}`, properties: { id: `drought-${level}`, level, derived: true, note: HAZARD_NOTE.drought },
  geometry: dissolve(kecFC.features.filter((f) => ids.includes(f.properties.id))),
}))

const allCoords = kecGeoOut.flatMap((f) => (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates.flatMap((p) => p[0])))
const bb = bboxOf([...allCoords, ...landmarks.map((l) => l.coord)])
const bbox = bb.map((v) => round(v, 4))
const areaW = (list) => {
  let cx = 0, cy = 0, ca = 0
  for (const k of list) {
    const a = areaKm2(k._geom)
    cx += k.centroid[0] * a
    cy += k.centroid[1] * a
    ca += a
  }
  return [round(cx / ca, 4), round(cy / ca, 4)]
}
const center = areaW(kecPack)
const kabupaten = KABUPATEN.map(({ adm2: _a, ...b }) => ({ ...b, centroid: areaW(kecPack.filter((k) => k.kabupatenId === b.id)) }))
const KAB_ORDER = Object.fromEntries(KABUPATEN.map((k, i) => [k.id, i]))
const kecamatan = kecPack
  .map((k) => ({
    id: k.id,
    name: k.name,
    kabupatenId: k.kabupatenId,
    kemendagri: KEMENDAGRI[k.id],
    population: SIM_BY.get(k.id)[2],
    centroid: k.centroid,
    riskFlood: riskFlood[k.id],
    riskLandslide: riskLandslide[k.id],
    mainSector: MAIN_SECTOR[k.id] ?? (k.kabupatenId === 'yogyakarta' ? MAIN_SECTOR_KOTA : 'Pertanian'),
    desa: desaByKec[k.id] ?? [],
  }))
  .sort((a, b) => KAB_ORDER[a.kabupatenId] - KAB_ORDER[b.kabupatenId] || a.kemendagri.localeCompare(b.kemendagri))

const commodities = PRICES.map(([id, nid, nen, unit, price]) => {
  if (!(price > 0) || price % 50) throw new Error(`price ${id}: ${price} must be > 0 and a multiple of Rp 50`)
  return { id, name: { id: nid, en: nen }, unit, basePrice: price }
})
const sectors = SECTORS.map(([nid, nen, share]) => ({ name: { id: nid, en: nen }, share })).sort((a, b) => b.share - a.share)
const sectorSum = sectors.reduce((a, x) => a + x.share, 0)
if (sectorSum > 100) throw new Error(`sector shares Σ ${sectorSum} > 100`)
sectors.push({ name: { id: 'Lainnya', en: 'Other' }, share: 100 - sectorSum })

const SIM_URL = 'tools/region/data/sim-diy.mjs'
const SIM_LICENSE = 'Angka simulasi GAMADA (bukan statistik resmi)'
const HDX = 'https://data.humdata.org/dataset/cod-ab-idn'
const OSM = 'https://www.openstreetmap.org/copyright'
const ODBL = 'ODbL 1.0 · © OpenStreetMap contributors'
const fb = (prefix) => FALLBACK.filter((x) => x.startsWith(prefix)).map((x) => x.split(':')[1])
const approxNote = (prefix, what) => (fb(prefix).length ? `; ${what} ${fb(prefix).join(', ')}: posisi perkiraan (simulasi), OSM tidak tersedia saat build` : '')
const pack = {
  id: 'diy',
  name: 'Daerah Istimewa Yogyakarta',
  shortName: 'DIY',
  type: 'provinsi',
  nameEn: 'Special Region of Yogyakarta',
  province: 'Daerah Istimewa Yogyakarta',
  slogan: null,
  center,
  zoom: CFG.zoom,
  bbox,
  stats: {
    population: TOTALS.population,
    households: TOTALS.households,
    area_km2: TOTALS.area_km2,
    year: SIM.year,
    source: `${SIM.label}. Rumah tangga = pemilik Kartu Keluarga. Skala mengacu ke publikasi BPS kabupaten/kota di DIY (dikutip, dibulatkan).`,
  },
  kabupaten,
  kecamatan,
  rivers: RIVERS.map(([id, name]) => ({ id, name })),
  landmarks,
  markets,
  economy: {
    sectors,
    commodities,
    source: 'Struktur sektor (persen bulat) dan harga dasar: angka simulasi untuk demo, berskala wajar untuk DIY tahun 2026; bukan statistik atau harga resmi.',
  },
  opd: OPD,
  services: SERVICES,
  languages: {
    primary: 'id',
    regional: ['jv'],
    speechCodes: ['jv-ID', 'id-ID'],
    samples: { greetings: GREETINGS, complaintTemplates: COMPLAINTS },
  },
  weather: {},
  branding: { emblem: 'generic', primaryHue: CFG.primaryHue },
  scenario: {
    floodRiverId: 'kali-code',
    damLandmarkId: 'waduk-sermo',
    floodKecamatanIds: ['yogyakarta-jetis', 'yogyakarta-gondokusuman', 'yogyakarta-danurejan'],
    shopMarketId: 'pasar-beringharjo',
    meetingKecamatanId: 'yogyakarta-jetis',
    embankmentDesaId: 'yogyakarta-jetis-cokrodiningratan',
    lahar: { riverIds: ['kali-gendol', 'kali-boyong', 'kali-code'], volcanoLandmarkId: 'gunung-merapi' },
  },
  sources: [
    { layer: 'kabupaten', name: 'HDX COD-AB Indonesia — kabupaten/kota (gabungan kapanewon/kemantren)', url: HDX, license: 'CC BY-IGO', year: 2020, note: 'BPS / OCHA ROAP, ADM2 ID3401–3404, ID3471' },
    { layer: 'kecamatan', name: 'HDX COD-AB Indonesia — kapanewon/kemantren (adm3)', url: HDX, license: 'CC BY-IGO', year: 2020, note: 'disederhanakan oleh tools/region/build-diy.mjs; kode Kemendagri dari id.wikipedia.org (Permendagri 72/2019)' },
    { layer: 'desa', name: 'HDX COD-AB Indonesia — kalurahan/kelurahan (adm4)', url: HDX, license: 'CC BY-IGO', year: 2020, note: 'ejaan dan status kelurahan dari id.wikipedia.org' },
    { layer: 'stats', name: 'Angka simulasi: penduduk, KK, luas, ketinggian', url: SIM_URL, license: SIM_LICENSE, year: SIM.year, note: `${SIM.label}; ${SIM.attribution}` },
    { layer: 'economy', name: 'Struktur ekonomi simulasi', url: SIM_URL, license: SIM_LICENSE, year: SIM.year },
    { layer: 'prices', name: 'Harga dasar simulasi', url: SIM_URL, license: SIM_LICENSE, year: 2026, note: 'bukan harga resmi' },
    { layer: 'rivers', name: 'OpenStreetMap — sungai', url: OSM, license: ODBL, year: 2026, ...(fb('rivers:').length ? { note: approxNote('rivers:', 'alur').slice(2) } : {}) },
    ...(roadFeatures.length ? [{ layer: 'roads', name: 'OpenStreetMap — jalan trunk/primary', url: OSM, license: ODBL, year: 2026 }] : []),
    { layer: 'landmarks', name: 'OpenStreetMap — landmark dan pasar', url: OSM, license: ODBL, year: 2026, ...(fb('landmarks:').length + fb('markets:').length ? { note: `${approxNote('landmarks:', 'landmark')}${approxNote('markets:', 'pasar')}`.slice(2) } : {}) },
    { layer: 'hazards.flood', name: 'Zona risiko banjir turunan', url: 'tools/region/build-diy.mjs', license: 'Turunan HDX/OSM', year: 2026, note: HAZARD_NOTE.flood },
    { layer: 'hazards.lahar', name: 'Koridor lahar dingin turunan (Gendol, Boyong, Code)', url: 'tools/region/build-diy.mjs', license: 'Turunan OSM', year: 2026, note: HAZARD_NOTE.lahar },
    { layer: 'hazards.drought', name: 'Zona rawan kekeringan turunan (Gunungkidul)', url: 'tools/region/build-diy.mjs', license: 'Turunan HDX', year: 2026, note: HAZARD_NOTE.drought },
    { layer: 'mainSector', name: 'Sektor utama per kapanewon/kemantren', url: 'tools/region/content/diy.mjs', license: 'Konten editorial GAMADA', note: 'ringkasan editorial (simulasi)' },
    { layer: 'opd', name: 'Daftar OPD (nomenklatur umum)', url: 'tools/region/content/diy.mjs', license: 'Konten editorial GAMADA', note: 'unit saja, bukan SOTK resmi' },
    { layer: 'services', name: 'Layanan & persyaratan', url: 'tools/region/content/diy.mjs', license: 'Konten editorial GAMADA', note: 'ringkasan umum; adminduk dan perizinan di kabupaten/kota; cek ketentuan resmi' },
    { layer: 'languages', name: 'Basa Jawa: contoh ngoko/krama', url: 'tools/region/content/diy.mjs', license: 'Konten editorial GAMADA', note: 'contoh fiktif, belum diperiksa penutur asli' },
  ],
}

const geo = {
  kabupaten: Qf(kabFeatures),
  kecamatan: kecFC,
  rivers: Qf([...riverFeatures, ...reservoirFeatures]),
  ...(roadFeatures.length ? { roads: Qf(roadFeatures) } : {}),
  hazards: { flood: Qf(floodFeatures), drought: Qf(droughtFeatures), lahar: Qf(laharFeatures) },
}
const desaFC = Qf(desaGeoOut.sort((a, b) => a.id.localeCompare(b.id)))

const packStr = JSON.stringify(pack)
const minStr = JSON.stringify(compactPack(pack))
const geoStr = JSON.stringify(geo)
const desaStr = JSON.stringify(desaFC)
if (process.env.DRY) {
  // dry run (no files written): print the gzip sizes the validator would see
  const { gzipSync } = await import('node:zlib')
  const { encodeTopo } = await import('./lib/topo.mjs')
  const gz = (s) => (gzipSync(s, { level: 9 }).length / 1024).toFixed(2) + ' KB gz'
  const enc = (v) => JSON.stringify(encodeTopo(v))
  const parts = Object.fromEntries(['kabupaten', 'kecamatan', 'rivers', 'roads'].filter((k) => geo[k]).map((k) => [k, gz(enc(geo[k]))]))
  log(`DRY pack.min ${gz(minStr + '\n')} · geo.min ${gz(enc(geo) + '\n')} ${JSON.stringify(parts)} hazards ${gz(enc(geo.hazards))} · desa.min ${gz(enc(desaFC))}`)
  if (FALLBACK.length) log(`APPROXIMATIONS: ${FALLBACK.join(', ')}`)
  process.exit(0)
}
mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'pack.json'), packStr + '\n')
writeFileSync(join(OUT, 'pack.min.json'), minStr + '\n')
writeFileSync(join(OUT, 'geo.json'), geoStr + '\n')
writeFileSync(join(OUT, 'desa.json'), desaStr + '\n')
const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(1) + ' KB'
const part = (o) => kb(JSON.stringify(o))
for (const line of encodePack('diy')) log(line)
log(`pack.json ${kb(packStr)} · pack.min.json ${kb(minStr)} · geo.json ${kb(geoStr)} (kabupaten ${part(geo.kabupaten)}, kecamatan ${part(geo.kecamatan)}, rivers ${part(geo.rivers)}, roads ${part(geo.roads ?? {})}, hazards ${part(geo.hazards)}) · desa.json ${kb(desaStr)}`)
if (FALLBACK.length) log(`APPROXIMATIONS (OSM missing, labelled in sources): ${FALLBACK.join(', ')}`)

if (!process.env.SKIP_VALIDATE) {
  const v = spawnSync(process.execPath, [join(HERE, 'validate.mjs'), 'diy'], { stdio: 'inherit' })
  if (v.status !== 0) {
    console.error('[build] validate.mjs failed')
    process.exit(1)
  }
}
