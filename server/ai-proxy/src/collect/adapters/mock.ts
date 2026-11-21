/**
 * collect/adapters/mock.ts — `fixtureFetch(dir)`: a FetchLike that answers every adapter request from the synthetic
 * fixtures in server/ai-proxy/test/fixtures (mock mode and all selftests; CI never calls a real API), and
 * MOCK_CATALOG, the fictional outlets those fixtures belong to.
 *
 * The fixtures are NOT recordings: they replicate each source's wire format (namespaces, CDATA / HTML-in-description,
 * entity encoding, date formats, JSON field shapes) with invented items from fictional outlets on .example domains,
 * so no publisher content is redistributed and no invented item carries a real outlet's name (spec §7.3).
 *
 * - Routing is by host and path (adapterOfUrl). A real feed URL (LIVE_CATALOG) and its fictional twin (MOCK_CATALOG)
 *   both answer the twin's file 'rss/<twin id>.xml'. Region-specific files are tried first: '<name>.<region>.<ext>',
 *   then '<name>.<ext>'; a missing file answers 404.
 * - `now`: shifts every date in the body by (now − FIXTURE_RECORDED_AT), so mock mode shows the items as if they
 *   were collected just now (RFC 822, ISO 8601, GDELT 'YYYYMMDDTHHMMSSZ', Reddit `created_utc`).
 * - `fail`: adapter ids (or 'all') that answer HTTP 503, for the fallback demos and tests (RADAR_MOCK_FAIL).
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AdapterId, FetchLike, RegionId } from '../types.js'
import { FACT_FEEDS, FEEDS } from './feeds.js'
import type { FactFeedDef, FeedCatalog, FeedDef } from './feeds.js'

/** the reference clock the fixture dates are written against (Sat 21 Nov 2026 07:00 WIB) */
export const FIXTURE_RECORDED_AT = Date.parse('2026-11-21T07:00:00+07:00')
const REGIONS: readonly RegionId[] = ['bojonegoro', 'bandung', 'padang']

/**
 * Fictional twins of FEEDS, in the same order and with the same region, scope, tier, aiOptOut and snippet flags, so
 * the synthetic fixtures exercise every rule of the real catalog (headline-only feeds, AI opt-out, place scoping).
 */
export const MOCK_FEEDS: readonly FeedDef[] = [
  // national
  { id: 'nasional-a', publisher: 'Kantor Berita Contoh', url: 'https://www.kantorberita-contoh.example/rss/terkini.xml', region: null, scope: 'national', tier: 'national', aiOptOut: true, snippet: false, domains: ['kantorberita-contoh.example'] },
  { id: 'nasional-b', publisher: 'Warta Kilat Contoh', url: 'https://news.wartakilat-contoh.example/rss', region: null, scope: 'national', tier: 'national', aiOptOut: false, snippet: true, domains: ['wartakilat-contoh.example'] },
  { id: 'nasional-c', publisher: 'Kanal Nusa Contoh', url: 'https://www.kanalnusa-contoh.example/nasional/rss', region: null, scope: 'national', tier: 'national', aiOptOut: false, snippet: true, domains: ['kanalnusa-contoh.example'] },
  { id: 'nasional-d', publisher: 'Pekan Warta Contoh', url: 'https://rss.pekanwarta-contoh.example/nasional', region: null, scope: 'national', tier: 'national', aiOptOut: true, snippet: true, domains: ['pekanwarta-contoh.example'] },
  { id: 'nasional-e', publisher: 'Harian Umat Contoh', url: 'https://www.harianumat-contoh.example/rss', region: null, scope: 'national', tier: 'national', aiOptOut: true, snippet: true, domains: ['harianumat-contoh.example'] },
  { id: 'nasional-f', publisher: 'Kabar Ria Contoh', url: 'https://sindikasi.kabarria-contoh.example/rss/0/RSS2.0', region: null, scope: 'national', tier: 'national', aiOptOut: false, snippet: true, domains: ['kabarria-contoh.example'] },
  // Bojonegoro
  { id: 'bojonegoro-a', publisher: 'Kantor Berita Contoh Jatim', url: 'https://jatim.kantorberita-contoh.example/rss/bojonegoro.xml', region: 'bojonegoro', scope: 'local', tier: 'regional', aiOptOut: true, snippet: false, domains: ['jatim.kantorberita-contoh.example'] },
  { id: 'jatim-a', publisher: 'Kantor Berita Contoh Jatim', url: 'https://jatim.kantorberita-contoh.example/rss/terkini.xml', region: 'bojonegoro', scope: 'province', tier: 'regional', aiOptOut: true, snippet: false, domains: ['jatim.kantorberita-contoh.example'] },
  { id: 'bojonegoro-b', publisher: 'Kabar Bengawan Contoh', url: 'https://kabarbengawan.example/rss', region: 'bojonegoro', scope: 'local', tier: 'local', aiOptOut: false, snippet: true, domains: ['kabarbengawan.example'] },
  { id: 'bojonegoro-c', publisher: 'Suara Ledok Contoh', url: 'https://suaraledok.example/feed/', region: 'bojonegoro', scope: 'local', tier: 'local', aiOptOut: false, snippet: true, domains: ['suaraledok.example'] },
  { id: 'jatim-b', publisher: 'Warta Kilat Contoh Jatim', url: 'https://www.wartakilat-contoh.example/jatim/rss', region: 'bojonegoro', scope: 'province', tier: 'regional', aiOptOut: false, snippet: true, domains: [] },
  // Bandung
  { id: 'jabar-a', publisher: 'Kantor Berita Contoh Jabar', url: 'https://jabar.kantorberita-contoh.example/rss/terkini.xml', region: 'bandung', scope: 'province', tier: 'regional', aiOptOut: true, snippet: false, domains: ['jabar.kantorberita-contoh.example'] },
  { id: 'jabar-b', publisher: 'Warta Kilat Contoh Jabar', url: 'https://www.wartakilat-contoh.example/jabar/rss', region: 'bandung', scope: 'province', tier: 'regional', aiOptOut: false, snippet: true, domains: [] },
  { id: 'bandung-a', publisher: 'Lintas Pasundan Contoh', url: 'https://lintaspasundan.example/feed/', region: 'bandung', scope: 'province', tier: 'local', aiOptOut: false, snippet: true, domains: ['lintaspasundan.example'] },
  // Padang
  { id: 'sumbar-a', publisher: 'Kantor Berita Contoh Sumbar', url: 'https://sumbar.kantorberita-contoh.example/rss/terkini.xml', region: 'padang', scope: 'province', tier: 'regional', aiOptOut: true, snippet: false, domains: ['sumbar.kantorberita-contoh.example'] },
  { id: 'padang-a', publisher: 'Kaba Nagari Contoh', url: 'https://kabanagari.example/feed/', region: 'padang', scope: 'province', tier: 'local', aiOptOut: false, snippet: true, domains: ['kabanagari.example'] },
  { id: 'padang-b', publisher: 'Klik Ranah Contoh', url: 'https://klikranah.example/feed/', region: 'padang', scope: 'province', tier: 'local', aiOptOut: false, snippet: true, domains: ['klikranah.example'] },
  { id: 'padang-c', publisher: 'Ranah Kito Contoh', url: 'https://ranahkito.example/feed/', region: 'padang', scope: 'province', tier: 'local', aiOptOut: false, snippet: true, domains: ['ranahkito.example'] },
]

/** fictional twins of FACT_FEEDS (same order) */
export const MOCK_FACT_FEEDS: readonly FactFeedDef[] = [
  { id: 'pemeriksa-a', publisher: 'Pemeriksa Fakta Contoh A', url: 'https://pemeriksa-a.example/feed' },
  { id: 'pemeriksa-b', publisher: 'Pemeriksa Fakta Contoh B', url: 'https://pemeriksa-b.example/feed' },
]

/** the catalog of mock mode and the tests: fictional outlets only */
export const MOCK_CATALOG: FeedCatalog = {
  feeds: MOCK_FEEDS,
  factFeeds: MOCK_FACT_FEEDS,
  aiOptOutDomains: ['kantorberita-contoh.example', 'pekanwarta-contoh.example', 'harianumat-contoh.example'],
  noSnippetDomains: ['kantorberita-contoh.example'],
  factLabel: { id: 'Cek fakta (RSS contoh)', en: 'Fact checks (sample RSS)' },
}

const sameUrl = (u: URL) => (x: { url: string }) => x.url === `${u.origin}${u.pathname}` || x.url === u.href
/** the synthetic twin of a feed url: a mock url itself, or the twin at the same index of a real (live) url */
function twinOf<T extends { url: string }>(live: readonly T[], mock: readonly T[], u: URL): T | undefined {
  const own = mock.find(sameUrl(u))
  if (own) return own
  const i = live.findIndex(sameUrl(u))
  return i >= 0 ? mock[i] : undefined
}

/** server/ai-proxy/test/fixtures, from src/ (tsx) or dist/src/ (built) */
export function defaultFixtureDir(): string {
  const here = path.dirname(fileURLToPath(import.meta.url))
  const candidates = [path.resolve(here, '../../../test/fixtures'), path.resolve(here, '../../../../test/fixtures')]
  return candidates.find((c) => existsSync(c)) ?? candidates[0]!
}

/** which adapter a request belongs to (null = not a source the collector knows) */
export function adapterOfUrl(url: string): AdapterId | null {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  if (twinOf(FEEDS, MOCK_FEEDS, u)) return 'rss'
  if (twinOf(FACT_FEEDS, MOCK_FACT_FEEDS, u)) return 'factcheck-rss'
  const h = u.hostname
  if (h === 'api.gdeltproject.org') return 'gdelt'
  if (h === 'factchecktools.googleapis.com') return 'factcheck-google'
  if (h === 'www.googleapis.com' && u.pathname.startsWith('/youtube/')) return 'youtube'
  if (h === 'api.search.brave.com') return 'brave'
  if (h === 'graph.threads.com' || h === 'graph.threads.net') return 'threads'
  if (h === 'graph.facebook.com') return /ig_hashtag_search|recent_media/.test(u.pathname) ? 'instagram' : 'facebook'
  if (h === 'oauth.reddit.com' || (h === 'www.reddit.com' && u.pathname.startsWith('/api/v1/access_token'))) return 'reddit'
  if (h === 'api.x.com' || h === 'api.twitter.com') return 'x'
  if (h === 'api.apify.com') return 'apify'
  return null
}

/** fixture file (relative to the fixture dir) of a request, before the region variant */
function fixtureOf(id: AdapterId, u: URL): string | null {
  switch (id) {
    case 'rss': {
      const f = twinOf(FEEDS, MOCK_FEEDS, u)
      return f ? `rss/${f.id}.xml` : null
    }
    case 'factcheck-rss': {
      const f = twinOf(FACT_FEEDS, MOCK_FACT_FEEDS, u)
      return f ? `factcheck/${f.id}.xml` : null
    }
    case 'gdelt':
      return 'gdelt/artlist.json'
    case 'factcheck-google':
      return 'factcheck/google-claims.json'
    case 'youtube':
      return u.pathname.endsWith('/videos') ? 'youtube/videos.json' : 'youtube/search.json'
    case 'brave':
      return 'brave/web.json'
    case 'threads':
      return 'threads/keyword_search.json'
    case 'instagram':
      return u.pathname.includes('ig_hashtag_search') ? 'instagram/hashtag_search.json' : 'instagram/recent_media.json'
    case 'facebook':
      return 'facebook/page_posts.json'
    case 'reddit':
      return u.pathname.startsWith('/api/v1/access_token') ? 'reddit/token.json' : 'reddit/search.json'
    case 'x':
      return 'x/search_recent.json'
    case 'apify':
      return 'apify/tiktok_items.json'
    default:
      return null
  }
}

const p2 = (n: number) => String(n).padStart(2, '0')

/** shift every date in a fixture body by `delta` ms (the date formats of the real sources) */
export function shiftDates(body: string, delta: number): string {
  if (!delta) return body
  let out = body.replace(
    /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4} \d{2}:\d{2}:\d{2} (?:[+-]\d{4}|GMT|UT|UTC|WIB)/g,
    (m) => {
      const v = Date.parse(m.replace(/WIB$/, '+0700'))
      return Number.isFinite(v) ? new Date(v + delta).toUTCString() : m
    },
  )
  out = out.replace(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g, (m) => {
    const iso = /(?:Z|[+-]\d{2}:?\d{2})$/.test(m) ? m.replace(/([+-]\d{2})(\d{2})$/, '$1:$2') : `${m}Z`
    const v = Date.parse(iso)
    return Number.isFinite(v) ? new Date(v + delta).toISOString().replace(/\.000Z$/, 'Z') : m
  })
  out = out.replace(/\b(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z\b/g, (_m, y: string, mo: string, d: string, h: string, mi: string, s: string) => {
    const v = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) + delta)
    return `${v.getUTCFullYear()}${p2(v.getUTCMonth() + 1)}${p2(v.getUTCDate())}T${p2(v.getUTCHours())}${p2(v.getUTCMinutes())}${p2(v.getUTCSeconds())}Z`
  })
  out = out.replace(/("created_utc"\s*:\s*)(\d+(?:\.\d+)?)/g, (_m, k: string, v: string) => `${k}${Math.round(+v + delta / 1000)}`)
  return out
}

export interface FixtureFetchOptions {
  /** shift fixture dates to this clock (mock mode); omitted = dates as written (tests with a frozen clock) */
  now?: () => number
  /** adapters whose requests answer HTTP 503 */
  fail?: readonly AdapterId[] | 'all'
  /** every request made (tests count calls and check that keys never sit in a url) */
  onRequest?: (url: string, init: Parameters<FetchLike>[1]) => void
}

const TYPES: Record<string, string> = { '.xml': 'application/rss+xml; charset=utf-8', '.json': 'application/json; charset=utf-8' }

export function fixtureFetch(dir: string = defaultFixtureDir(), opts: FixtureFetchOptions = {}): FetchLike {
  return async (input, init) => {
    opts.onRequest?.(input, init)
    if (init?.signal?.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' })
    const id = adapterOfUrl(input)
    if (!id) return new Response('unknown fixture host', { status: 404, headers: { 'content-type': 'text/plain' } })
    if (opts.fail === 'all' || opts.fail?.includes(id)) return new Response('mock failure', { status: 503, headers: { 'content-type': 'text/plain' } })
    const u = new URL(input)
    const rel = fixtureOf(id, u)
    if (!rel) return new Response('no fixture', { status: 404, headers: { 'content-type': 'text/plain' } })
    const hay = `${decodeURIComponent(u.search).toLowerCase()} ${(init?.body ?? '').toLowerCase()}`
    const region = REGIONS.find((r) => hay.includes(r))
    const ext = path.extname(rel)
    const tries = region ? [rel.replace(ext, `.${region}${ext}`), rel] : [rel]
    const file = tries.map((t) => path.join(dir, t)).find((f) => existsSync(f))
    if (!file) return new Response('no fixture', { status: 404, headers: { 'content-type': 'text/plain' } })
    let body = readFileSync(file, 'utf8')
    if (opts.now) body = shiftDates(body, opts.now() - FIXTURE_RECORDED_AT)
    return new Response(body, { status: 200, headers: { 'content-type': TYPES[ext] ?? 'text/plain' } })
  }
}

/**
 * The env of mock mode: the keyless sources plus the three key-gated sources that have wire-format fixtures
 * (YouTube, Google Fact Check Tools, Brave) are ready; the social adapters stay 'belum live' and X / Apify 'mati',
 * exactly as in a real deployment without app reviews. The values are placeholders, never real keys.
 */
export function mockEnv(): Record<string, string> {
  return { YOUTUBE_API_KEY: 'mock-key', FACTCHECK_API_KEY: 'mock-key', BRAVE_API_KEY: 'mock-key' }
}
