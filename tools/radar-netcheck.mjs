#!/usr/bin/env node
/**
 * tools/radar-netcheck.mjs — OPT-IN real network check of the KEYLESS Radar Isu sources only: every publisher RSS
 * feed, both fact-check feeds and GDELT DOC 2.0 (docs/build/tahap12-contract.md §3 lane B). Never run by CI,
 * `ai:test` or any selftest; it refuses to run when CI is set.
 *
 *   node tools/radar-netcheck.mjs            # all feeds + one GDELT call
 *   node tools/radar-netcheck.mjs --no-gdelt # feeds only
 *   node tools/radar-netcheck.mjs --only-gdelt
 *
 * It sends the generic User-Agent "GAMADA-RadarIsu/0.1 (demo)" and no personal data, reads robots.txt first and
 * skips a path robots.txt disallows, never retries a 401/403, and makes at most one GDELT call (GDELT 429 is
 * reported as "terbatas", not as a failure). The feed list and the parser are the collector's own
 * (server/ai-proxy/src/collect/adapters/feeds.ts and xml.ts, loaded with Node's type stripping).
 */
import { FEEDS, FACT_FEEDS } from '../server/ai-proxy/src/collect/adapters/feeds.ts'
import { parseFeed } from '../server/ai-proxy/src/collect/adapters/xml.ts'

if (process.env.CI) {
  console.log('radar-netcheck: CI is set, skipped (this check is opt-in and never runs in CI).')
  process.exit(0)
}

const UA = 'GAMADA-RadarIsu/0.1 (demo)'
const TIMEOUT = 20_000
const withGdelt = !process.argv.includes('--no-gdelt')
const onlyGdelt = process.argv.includes('--only-gdelt')

async function get(url, accept) {
  const t0 = performance.now()
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept }, redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT) })
    const buf = new Uint8Array(await res.arrayBuffer())
    const ct = res.headers.get('content-type') ?? ''
    let charset = /charset=([^;\s]+)/i.exec(ct)?.[1]
    if (!charset) charset = /encoding=["']([^"']+)["']/i.exec(new TextDecoder('latin1').decode(buf.slice(0, 200)))?.[1]
    let text
    try {
      text = new TextDecoder(charset ?? 'utf-8').decode(buf)
    } catch {
      text = new TextDecoder('utf-8').decode(buf)
    }
    return { status: res.status, ms: Math.round(performance.now() - t0), text, ct }
  } catch (e) {
    return { status: 0, ms: Math.round(performance.now() - t0), text: '', ct: '', error: e?.name === 'TimeoutError' ? 'timeout' : 'network', cause: String(e?.cause?.code ?? e?.cause?.message ?? e?.message ?? e?.name ?? '').slice(0, 40) }
  }
}

/** robots.txt: is `path` allowed for '*' (and for our UA token)? null = robots.txt not readable (treated as allowed) */
const robotsCache = new Map()
async function robotsAllows(url) {
  const u = new URL(url)
  if (!robotsCache.has(u.origin)) robotsCache.set(u.origin, await get(`${u.origin}/robots.txt`, 'text/plain'))
  const r = robotsCache.get(u.origin)
  if (r.status !== 200 || /<html/i.test(r.text.slice(0, 200))) return null
  const groups = []
  let cur = null
  for (const raw of r.text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/)
    if (!m) continue
    const key = m[1].toLowerCase()
    const val = m[2].trim()
    if (key === 'user-agent') {
      if (!cur || cur.rules.length) groups.push((cur = { agents: [], rules: [] }))
      cur.agents.push(val.toLowerCase())
    } else if ((key === 'disallow' || key === 'allow') && cur) cur.rules.push({ allow: key === 'allow', path: val })
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== '*' && a.length > 2 && 'gamada-radarisu'.includes(a)))
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules)
  const path = u.pathname + u.search
  let best = null
  for (const rule of rules) {
    if (!rule.path) continue
    const re = new RegExp(`^${rule.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')}`)
    if (re.test(path) && (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow))) best = rule
  }
  return best ? best.allow : true
}

const rows = []
async function checkFeed(kind, id, publisher, url) {
  const robots = await robotsAllows(url)
  if (robots === false) {
    rows.push({ kind, id, publisher, status: 'robots melarang', http: '-', items: '-', ms: '-', robots: 'tidak' })
    return
  }
  const r = await get(url, 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8')
  let items = '-'
  let status
  if (r.status === 200) {
    try {
      items = parseFeed(r.text).items.length
      status = items > 0 ? 'ok' : 'kosong'
    } catch {
      status = 'bukan feed'
    }
  } else if (r.status === 401 || r.status === 403) status = 'ditolak (tidak ditembus)'
  else if (r.status === 429) status = 'terbatas'
  else if (r.status === 0) status = r.error === 'timeout' ? 'waktu habis' : `gagal sambung (${r.cause})`
  else status = `HTTP ${r.status}`
  rows.push({ kind, id, publisher, status, http: r.status || '-', items, ms: r.ms, robots: robots === null ? '?' : 'ya' })
}

console.log(`radar-netcheck ${new Date().toISOString()} · UA "${UA}" · ${FEEDS.length} feed penerbit, ${FACT_FEEDS.length} feed cek fakta${withGdelt ? ', 1 panggilan GDELT' : ''}\n`)
// a few at a time, so no publisher sees a burst
const jobs = [...FEEDS.map((f) => ['rss', f.id, f.publisher, f.url]), ...FACT_FEEDS.map((f) => ['cek-fakta', f.id, f.publisher, f.url])]
if (!onlyGdelt) for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j) => checkFeed(...j)))

if (withGdelt) {
  const q = new URLSearchParams({ query: 'Bojonegoro', mode: 'artlist', format: 'json', maxrecords: '25', timespan: '3d', sort: 'datedesc' })
  const r = await get(`https://api.gdeltproject.org/api/v2/doc/doc?${q}`, 'application/json')
  let status
  let items = '-'
  if (r.status === 429) status = 'terbatas (429; bukan gagal)'
  else if (r.status === 200) {
    const body = r.text.trim()
    if (body.startsWith('{')) {
      try {
        items = (JSON.parse(body).articles ?? []).length
        status = items > 0 ? 'ok' : 'kosong ({})'
      } catch {
        status = 'JSON rusak'
      }
    } else status = /limit requests/i.test(body) ? 'terbatas (pesan teks)' : `pesan: ${body.slice(0, 60)}`
  } else if (r.status === 0) status = r.error === 'timeout' ? 'waktu habis' : `gagal sambung (${r.cause})`
  else status = `HTTP ${r.status}`
  rows.push({ kind: 'gdelt', id: 'gdelt', publisher: 'GDELT DOC 2.0 ("Bojonegoro", 3 hari)', status, http: r.status || '-', items, ms: r.ms, robots: '-' })
}

const cols = [
  ['jenis', (r) => r.kind],
  ['id', (r) => r.id],
  ['penerbit', (r) => r.publisher],
  ['status', (r) => r.status],
  ['http', (r) => String(r.http)],
  ['item', (r) => String(r.items)],
  ['ms', (r) => String(r.ms)],
  ['robots ok', (r) => r.robots],
]
const width = cols.map(([h, f]) => Math.max(h.length, ...rows.map((r) => f(r).length)))
const line = (vals) => vals.map((v, i) => v.padEnd(width[i])).join('  ')
console.log(line(cols.map(([h]) => h)))
console.log(line(width.map((w) => '-'.repeat(w))))
for (const r of rows) console.log(line(cols.map(([, f]) => f(r))))
const okCount = rows.filter((r) => r.status === 'ok').length
const limited = rows.filter((r) => String(r.status).startsWith('terbatas')).length
console.log(`\n${okCount}/${rows.length} sumber ok, ${limited} terbatas, ${rows.length - okCount - limited} lain (lihat status).`)
process.exit(!onlyGdelt && okCount === 0 ? 1 : 0)
