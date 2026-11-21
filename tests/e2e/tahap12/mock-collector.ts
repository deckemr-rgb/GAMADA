/**
 * Tahap 12 · a Playwright stand-in for the Radar Isu collector (contract docs/build/tahap12-contract.md §4.4). Every
 * /api/radar/* request of the page is answered here from typed fixtures, so the e2e never touches a real network or a
 * real collector. Switches: radar on / off / absent, mode live / mock, one source failing, all sources failing, the
 * stream refusing, public cache on / off, presenter token. `calls` records every request path (with the query) and
 * whether it carried an Authorization header, so tests can assert that public visitors never search and that the
 * token never appears in a URL.
 *
 * Fixture times are relative to "now" (WIB), the way a running collector would answer.
 */
import type { Page, Route } from '@playwright/test'
import type { FactCheckWire, PostWire, RadarHealth, RadarSnapshot, SourceStatusWire, StoryWire } from '../../../src/demos/radar-isu/live/types'

export const TOKEN = 'uji-presenter-token-0123456789abcdef'

export interface MockOpts {
  /** 'off' = radar:false (serverless), 'html' = no collector (the preview server's index.html), 'down' = connection refused */
  collector?: 'on' | 'off' | 'html' | 'down'
  mode?: 'live' | 'mock'
  fail?: 'none' | 'one' | 'all'
  /** the stream answers 503 (proxy up, stream broken) */
  streamDown?: boolean
  publicCache?: boolean
  presenter?: boolean
}

export interface Call {
  method: string
  path: string
  auth: boolean
}

const WIB = 7 * 60 * 60000
/** ISO time with the +07:00 offset, `min` minutes before now */
export function wibIso(min: number, now = Date.now()): string {
  const d = new Date(now - min * 60000 + WIB)
  return `${d.toISOString().slice(0, 19)}+07:00`
}
/** the WIB hour an ISO time falls in ('…T09:00:00+07:00') */
const hourOf = (iso: string): string => `${iso.slice(0, 13)}:00:00+07:00`

/** hourly buckets of oldest-first posts, contiguous (empty hours included), totals = posts */
function timelineOf(posts: readonly PostWire[]): StoryWire['timeline'] {
  const out: StoryWire['timeline'] = []
  if (!posts.length) return out
  const h0 = Date.parse(hourOf(posts[0]!.publishedAt))
  const h1 = Date.parse(hourOf(posts[posts.length - 1]!.publishedAt))
  for (let h = h0; h <= h1; h += 3600_000) out.push({ hourAt: `${new Date(h + WIB).toISOString().slice(0, 19)}+07:00`, total: 0, byPlatform: {} })
  for (const p of posts) {
    const b = out[Math.round((Date.parse(hourOf(p.publishedAt)) - h0) / 3600_000)]!
    b.total++
    b.byPlatform[p.platform] = (b.byPlatform[p.platform] ?? 0) + 1
  }
  return out
}

const STORY_ID = 'ST-live-tanggul-balen'

export function fixturePosts(now = Date.now()): PostWire[] {
  const base = {
    kind: 'berita' as const,
    platform: 'news' as const,
    publisherKind: 'media' as const,
    lang: 'id' as const,
    reachEstimated: true,
    matchedKeyword: 'banjir',
    region: 'bojonegoro' as const,
    engagement: undefined,
    sentiment: 'negatif' as const,
    score: -0.4,
    topic: 'banjir',
    hoaxLikelihood: 0.2,
    reasons: [],
    claim: null,
    stance: 'netral' as const,
    origin: 'live' as const,
  }
  const p = (i: number, over: Partial<PostWire>): PostWire => ({
    ...base,
    id: `LV-uji${i}`,
    url: `https://berita.example.org/bojonegoro/${i}`,
    publisher: 'Kabar Contoh',
    title: `Judul berita uji ${i}`,
    snippet: `Cuplikan berita uji ${i} tentang banjir di Balen.`,
    publishedAt: wibIso(90 - i * 10, now),
    collectedAt: wibIso(88 - i * 10, now),
    reach: 8000,
    thumbnail: { kind: 'article', motif: 'banjir', hue: 200, seed: i },
    storyId: STORY_ID,
    kecamatanId: 'balen',
    ...over,
  })
  return [
    p(1, { publisher: 'Kabar Contoh', title: 'Warga Balen sebut tanggul jebol, BPBD belum mengonfirmasi', hoaxLikelihood: 0.7 }),
    p(2, { publisher: 'Warta Uji Jatim', title: 'Kabar tanggul jebol di Balen beredar di media sosial' }),
    p(3, {
      platform: 'youtube',
      kind: 'sosmed',
      publisher: 'warga-k3f9qa',
      publisherKind: 'warga',
      url: 'https://www.youtube.com/watch?v=uji000000a1',
      title: 'Video air naik di Balen',
      snippet: 'Rekaman air naik, katanya tanggul jebol. @wa***88 ikut membagikan.',
      engagement: { likes: 120, comments: 30, shares: 15, views: 4200 },
      reach: 4200,
      reachEstimated: false,
      thumbnail: { kind: 'video', motif: 'banjir', hue: 210, seed: 3, durationSec: 75 },
      lang: 'jv',
    }),
    p(4, { publisher: 'Kabar Contoh', title: 'BPBD: tanggul di Balen aman, air naik karena hujan', sentiment: 'netral', score: 0, storyId: STORY_ID }),
    p(5, { publisher: 'Harian Uji', title: 'Harga beras di Pasar Kota naik tipis', snippet: '', topic: 'harga', storyId: null, kecamatanId: 'bojonegoro', sentiment: 'netral', score: 0, matchedKeyword: 'harga beras' }),
  ]
}

export function fixtureFactChecks(now = Date.now()): FactCheckWire[] {
  return [
    { id: 'FC-uji1', publisher: 'Pemeriksa Uji', url: 'https://pemeriksa-uji.example.org/tanggul-balen', title: '[SALAH] Tanggul di Balen jebol', verdict: 'salah', ratingText: 'SALAH', publishedAt: wibIso(25, now), similarity: 0.62, origin: 'live' },
  ]
}

export function fixtureStory(now = Date.now(), reviewed = false): StoryWire {
  const posts = fixturePosts(now).filter((p) => p.storyId === STORY_ID)
  return {
    id: STORY_ID,
    region: 'bojonegoro',
    claim: { id: 'Tanggul di Balen jebol', en: 'Tanggul di Balen jebol' },
    topic: 'banjir',
    sources: posts.map((p) => p.id),
    firstSeenAt: posts[0]!.publishedAt,
    lastSeenAt: posts[posts.length - 1]!.publishedAt,
    platformBreakdown: [
      { platform: 'news', count: 3, reach: 24000, neg: 2, neu: 1, pos: 0 },
      { platform: 'youtube', count: 1, reach: 4200, neg: 1, neu: 0, pos: 0 },
    ],
    timeline: timelineOf(posts),
    kecamatanIds: ['balen'],
    kecamatanCounts: { balen: 4 },
    sentiment: posts.map((p, i) => ({ at: p.publishedAt, value: -30 - i * 5 })),
    reach: 28200,
    hoaxLikelihood: 0.72,
    reasons: [{ id: 'Klaim tanpa sumber resmi; BPBD membantah', en: 'Claim without an official source; the disaster agency denies it' }],
    factChecks: fixtureFactChecks(now),
    reviewStatus: reviewed ? 'ditinjau-humas' : 'perlu-verifikasi',
    hoaxLabel: reviewed,
    origin: 'live',
  }
}

const SRC: [SourceStatusWire['adapterId'], SourceStatusWire['platform'], string, SourceStatusWire['availability'], string?][] = [
  ['rss', 'news', 'RSS penerbit', 'live-tanpa-key'],
  ['gdelt', 'news', 'GDELT', 'live-tanpa-key'],
  ['factcheck-rss', 'cek-fakta', 'Cek fakta (RSS)', 'live-tanpa-key'],
  ['factcheck-google', 'cek-fakta', 'Google Fact Check', 'belum-live', 'FACTCHECK_API_KEY belum diisi'],
  ['youtube', 'youtube', 'YouTube', 'belum-live', 'YOUTUBE_API_KEY belum diisi'],
  ['brave', 'web', 'Brave Search', 'belum-live', 'BRAVE_API_KEY belum diisi'],
  ['threads', 'threads', 'Threads', 'belum-live', 'Menunggu Meta App Review untuk threads_keyword_search'],
  ['instagram', 'instagram', 'Instagram', 'belum-live', 'Menunggu Meta App Review'],
  ['facebook', 'facebook', 'Facebook', 'belum-live', 'Menunggu izin Page Public Content Access'],
  ['reddit', 'forum', 'Reddit', 'belum-live', 'Menunggu persetujuan Reddit'],
  ['x', 'x', 'X', 'mati', 'Berbayar; mati sampai disetujui pemilik'],
  ['tiktok', 'tiktok', 'TikTok', 'tidak-tersedia', 'Tidak ada jalur resmi untuk pemakaian komersial'],
  ['apify', 'web', 'Apify', 'mati', 'Butuh persetujuan tertulis pemilik'],
  ['google-news', 'news', 'Google News RSS', 'mati', 'Ketentuan non-komersial'],
]

export function fixtureSources(fail: MockOpts['fail'] = 'none', now = Date.now()): SourceStatusWire[] {
  return SRC.map(([adapterId, platform, label, availability, reason]) => {
    const live = availability === 'live-tanpa-key' || availability === 'live-dengan-key'
    const broken = live && (fail === 'all' || (fail === 'one' && adapterId === 'gdelt'))
    const s: SourceStatusWire = {
      id: `src-${adapterId}`,
      adapterId,
      platform,
      label: { id: label, en: label },
      status: !live ? 'mati' : broken ? 'gangguan' : 'ok',
      latencyMs: broken ? 15000 : 600,
      typicalMs: adapterId === 'gdelt' ? 15000 : 600,
      count: live && !broken ? 4 : 0,
      lastUpdated: wibIso(3, now),
      origin: 'live',
      availability,
    }
    if (reason) s.reason = { id: reason, en: reason }
    if (adapterId === 'tiktok') s.alternative = { id: 'Pantau lewat berita dan cek fakta', en: 'Monitor through news and fact checks' }
    if (broken) s.error = { id: 'GDELT membatasi permintaan (429); dicoba lagi nanti', en: 'GDELT rate-limited the request (429); retried later' }
    return s
  })
}

export function health(o: MockOpts): RadarHealth {
  return {
    radar: true,
    mode: o.mode ?? 'live',
    version: 1,
    presenter: o.presenter ?? false,
    publicCache: o.publicCache ?? true,
    regions: ['bojonegoro', 'bandung', 'padang'],
    sources: { total: 14, live: 3 },
    lastCollectedAt: wibIso(2),
    retentionDays: 30,
    serverTime: wibIso(0),
  }
}

const sse = (events: [string, unknown][]): string => events.map(([n, d]) => `event: ${n}\ndata: ${JSON.stringify(d)}\n\n`).join('') + ': ping\n\n'
const json = (r: Route, status: number, body: unknown) => r.fulfill({ status, contentType: 'application/json', headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify(body) })
const err = (r: Route, status: number, code: string) => json(r, status, { error: { code, message: code, retryable: false } })

/** install the stand-in; returns the request log */
export async function mockCollector(page: Page, o: MockOpts = {}): Promise<{ calls: Call[]; reviewed: () => boolean }> {
  const calls: Call[] = []
  let reviewed = false
  await page.route('**/api/radar/**', async (r) => {
    const req = r.request()
    const u = new URL(req.url())
    const auth = req.headers()['authorization'] ?? ''
    calls.push({ method: req.method(), path: `${u.pathname}${u.search}`, auth: !!auth })
    const collector = o.collector ?? 'on'
    if (collector === 'down') return r.abort('connectionrefused')
    if (collector === 'html') return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>GAMADA</title>' })
    if (u.pathname.endsWith('/api/radar/health')) {
      if (collector === 'off') return json(r, 200, { ...health(o), radar: false, mode: 'off', presenter: false, publicCache: false, regions: [], reason: 'serverless' })
      return json(r, 200, health(o))
    }
    if (collector === 'off') return err(r, 503, 'radar_off')
    const tokenOk = auth === `Bearer ${TOKEN}`
    if (auth && !tokenOk) return err(r, 401, 'unauthorized')
    const now = Date.now()
    const p = u.pathname.replace(/^.*\/api\/radar/, '')
    if (p === '/snapshot') {
      if (!tokenOk && !(o.publicCache ?? true)) return err(r, 403, 'unauthorized')
      const snap: RadarSnapshot = { region: 'bojonegoro', mode: o.mode ?? 'live', serverTime: wibIso(0, now), posts: fixturePosts(now).slice(0, 4), stories: [fixtureStory(now, reviewed)], sources: fixtureSources(o.fail, now) }
      if (u.searchParams.get('region') !== 'bojonegoro') return json(r, 200, { ...snap, region: u.searchParams.get('region'), posts: [], stories: [] })
      return json(r, 200, snap)
    }
    if (p === '/stream') {
      if (o.streamDown) return err(r, 503, 'upstream_failed')
      const jobId = u.searchParams.get('jobId')
      const hello = { mode: o.mode ?? 'live', region: 'bojonegoro', jobId, serverTime: wibIso(0, now), timeMap: { day: wibIso(0, now).slice(0, 10), offsetMin: 420, origin: 'live' } }
      if (jobId) {
        if (!tokenOk) return err(r, 401, 'unauthorized')
        const fresh: PostWire = { ...fixturePosts(now)[1]!, id: 'LV-ujicari1', url: 'https://berita.example.org/bojonegoro/cari-1', title: 'Hasil pencarian presenter: jalan rusak di Dander', snippet: 'Cuplikan hasil pencarian.', publisher: 'Warta Uji Jatim', storyId: null, kecamatanId: 'dander', matchedKeyword: 'jalan rusak', collectedAt: wibIso(0, now), publishedAt: wibIso(5, now) }
        const status = fixtureSources('none', now).find((s) => s.adapterId === 'rss')!
        return r.fulfill({ status: 200, contentType: 'text/event-stream', headers: { 'Cache-Control': 'no-store' }, body: sse([['hello', hello], ['post', { post: fresh }], ['source_status', { status }], ['done', { jobId, reason: 'complete', counts: { posts: 1, stories: 0, factChecks: 0, failedSources: 0 } }]]) })
      }
      if (!tokenOk && !(o.publicCache ?? true)) return err(r, 403, 'unauthorized')
      const extra = fixturePosts(now)[4]!
      return r.fulfill({ status: 200, contentType: 'text/event-stream', headers: { 'Cache-Control': 'no-store' }, body: sse([['hello', hello], ['post', { post: extra }], ['factcheck', { factCheck: fixtureFactChecks(now)[0] }]]) })
    }
    if (p.startsWith('/stories/')) {
      const id = decodeURIComponent(p.slice('/stories/'.length))
      if (id !== STORY_ID) return err(r, 404, 'not_found')
      return json(r, 200, { story: fixtureStory(now, reviewed), posts: fixturePosts(now).filter((x) => x.storyId === STORY_ID) })
    }
    if (p === '/search' && req.method() === 'POST') {
      if (!tokenOk) return err(r, 401, 'unauthorized')
      return json(r, 202, { jobId: 'job-uji-1', startedAt: wibIso(0, now), adapters: ['rss', 'gdelt'], streamUrl: '/api/radar/stream?jobId=job-uji-1' })
    }
    if (p === '/review' && req.method() === 'POST') {
      if (!tokenOk) return err(r, 401, 'unauthorized')
      reviewed = true
      return json(r, 200, { story: fixtureStory(now, true) })
    }
    if (p === '/erase' && req.method() === 'POST') {
      if (!tokenOk) return err(r, 401, 'unauthorized')
      return json(r, 200, { erased: 1 })
    }
    if (p === '/sources/health') return json(r, 200, { mode: o.mode ?? 'live', generatedAt: wibIso(0, now), sources: fixtureSources(o.fail, now) })
    return err(r, 404, 'not_found')
  })
  return { calls, reviewed: () => reviewed }
}
