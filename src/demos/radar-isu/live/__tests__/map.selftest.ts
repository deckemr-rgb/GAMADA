/**
 * Radar Isu live client self-tests (Tahap 12, lane D): npx tsx src/demos/radar-isu/live/__tests__/map.selftest.ts
 * Pure checks, no network, no DOM:
 *  - gate.ts: no collector on a sub-path (GitHub Pages) build or without a configured URL; health acceptance;
 *  - map.ts: PostWire → Mention (origin live, `at` on the live TimeMap, text in the original language, no translation),
 *    StoryWire → Story (minutes, totals kept), fact checks, health rows (a source that is not live shows 'mati' + its
 *    reason), the live HoaxAlert (≥ 0.6 only), invariant 7 re-checked on the client, all-sources-down rule, keywords;
 *  - client.ts: SSE frame parsing (comments / pings / unknown events / broken JSON ignored).
 */
import { isRadarHealth, radarBaseOf } from '../gate'
import { allSourcesDown, factCheckToWorld, hoaxLabelOk, hoaxOfStory, liveMapOf, minutesAgo, newestCollected, parseKeywords, postToMention, statusToRow, storyPosts, storyToWorld, wibDay } from '../map'
import { parseFrame } from '../client'
import type { FactCheckWire, PostWire, SourceStatusWire, StoryWire } from '../types'

let pass = 0
let fail = 0
const ok = (c: unknown, m: string) => {
  if (c) pass++
  else {
    fail++
    console.error('  ✗', m)
  }
}
const sec = (n: string) => console.log(`\n▸ ${n}`)

/* ------------------------------------------------------------------ gate */
sec('gate: Pages build and missing config make no request')
ok(radarBaseOf('/GAMADA', { VITE_AI_PROXY_URL: '' }) === null, 'sub-path build never probes')
ok(radarBaseOf('/GAMADA', { VITE_RADAR_URL: 'https://radar.example.org' }) === null, 'sub-path build never probes, even with a radar URL')
ok(radarBaseOf('', {}) === null, 'no VITE_* URL → no probe')
ok(radarBaseOf('', undefined) === null, 'no env at all → no probe')
ok(radarBaseOf('', { VITE_AI_PROXY_URL: '' }) === '', 'empty proxy URL = same origin')
ok(radarBaseOf('', { VITE_AI_PROXY_URL: 'https://ai.example.org/' }) === 'https://ai.example.org', 'trailing slash removed')
ok(radarBaseOf('', { VITE_AI_PROXY_URL: 'https://ai.example.org', VITE_RADAR_URL: 'https://radar.example.org' }) === 'https://radar.example.org', 'VITE_RADAR_URL wins')
ok(radarBaseOf('', { VITE_AI_PROXY_URL: 'javascript:alert(1)' }) === null, 'a non-http URL is refused')
ok(isRadarHealth({ radar: true, version: 1, mode: 'live', regions: [] }), 'live health accepted')
ok(isRadarHealth({ radar: true, version: 1, mode: 'mock', regions: ['bojonegoro'] }), 'mock health accepted')
ok(!isRadarHealth({ radar: false, version: 1, mode: 'off', regions: [], reason: 'serverless' }), 'serverless radar:false refused')
ok(!isRadarHealth({ radar: true, version: 2, mode: 'live', regions: [] }), 'unknown wire version refused')
ok(!isRadarHealth('<!doctype html>'), 'an HTML page is refused')
ok(!isRadarHealth(null), 'null refused')

/* ------------------------------------------------------------------ fixtures */
const DAY = '2026-11-21'
const map = liveMapOf(DAY)
const post = (id: string, over: Partial<PostWire> = {}): PostWire => ({
  id,
  platform: 'news',
  kind: 'berita',
  url: `https://berita.example.org/${id}`,
  publisher: 'Contoh Media',
  publisherKind: 'media',
  title: `Judul ${id}`,
  snippet: `Cuplikan ${id}`,
  lang: 'id',
  publishedAt: '2026-11-21T09:30:00+07:00',
  collectedAt: '2026-11-21T09:34:00+07:00',
  reach: 8000,
  reachEstimated: true,
  matchedKeyword: 'banjir',
  region: 'bojonegoro',
  thumbnail: { kind: 'article', motif: 'banjir', hue: 200, seed: 3 },
  sentiment: null,
  score: null,
  topic: null,
  storyId: 'ST-live-abc',
  kecamatanId: 'balen',
  hoaxLikelihood: null,
  reasons: [],
  claim: null,
  stance: null,
  origin: 'live',
  ...over,
})
const fc = (id: string, verdict: FactCheckWire['verdict'], publishedAt: string | null = '2026-11-21T10:10:00+07:00'): FactCheckWire => ({
  id,
  publisher: 'Pemeriksa Fakta',
  url: `https://cek.example.org/${id}`,
  title: `Cek ${id}`,
  verdict,
  ratingText: verdict.toUpperCase(),
  publishedAt,
  origin: 'live',
})
const story = (over: Partial<StoryWire> = {}): StoryWire => ({
  id: 'ST-live-abc',
  region: 'bojonegoro',
  claim: { id: 'Tanggul jebol di Balen', en: 'Tanggul jebol di Balen' },
  topic: 'banjir',
  sources: ['LV-1', 'LV-2', 'LV-3'],
  firstSeenAt: '2026-11-21T09:30:00+07:00',
  lastSeenAt: '2026-11-21T10:05:00+07:00',
  platformBreakdown: [{ platform: 'news', count: 3, reach: 24000, neg: 2, neu: 1, pos: 0 }],
  timeline: [
    { hourAt: '2026-11-21T09:00:00+07:00', total: 2, byPlatform: { news: 2 } },
    { hourAt: '2026-11-21T10:00:00+07:00', total: 1, byPlatform: { news: 1 } },
  ],
  kecamatanIds: ['balen'],
  kecamatanCounts: { balen: 3 },
  sentiment: [{ at: '2026-11-21T09:30:00+07:00', value: -40 }],
  reach: 24000,
  hoaxLikelihood: 0.72,
  reasons: [{ id: 'Klaim tanpa sumber resmi', en: 'Claim without an official source' }],
  factChecks: [],
  reviewStatus: 'perlu-verifikasi',
  hoaxLabel: false,
  origin: 'live',
  ...over,
})

/* ------------------------------------------------------------------ mention */
sec('map: PostWire → Mention')
{
  const m = postToMention(post('LV-1'), map)
  ok(m.origin === 'live', 'origin live')
  ok(m.at === 9 * 60 + 30, `at on the live TimeMap (09.30 WIB = 570), got ${m.at}`)
  ok(m.text.id === 'Cuplikan LV-1' && m.text.en === 'Cuplikan LV-1', 'text in the original language for both UI languages')
  ok(m.title?.en === 'Judul LV-1', 'title kept, not translated')
  ok(m.sentiment === 'netral' && m.score === 0 && m.topic === 'umum', 'unenriched defaults')
  ok(m.outlet === 'Contoh Media' && m.author === 'Contoh Media', 'publisher as outlet and author')
  ok(m.url === 'https://berita.example.org/LV-1' && m.platform === 'news' && m.kind === 'berita', 'url / platform / kind')
  ok(m.kecamatanId === 'balen' && m.storyId === 'ST-live-abc', 'kecamatan and story ids')
  ok(m.hoaxId === undefined && m.rumor === undefined, 'no hoaxId / rumor on a live mention')
  const headlineOnly = postToMention(post('LV-9', { snippet: '', title: 'Hanya judul' }), map)
  ok(headlineOnly.text.id === 'Hanya judul', 'an empty snippet (headline-only feed) falls back to the title')
  const yday = postToMention(post('LV-8', { publishedAt: '2026-11-20T23:00:00+07:00' }), map)
  ok(yday.at === -60, `a post of the day before gets a negative minute (−60), got ${yday.at}`)
  const utc = postToMention(post('LV-7', { publishedAt: '2026-11-21T02:30:00Z' }), map)
  ok(utc.at === 570, 'a UTC time maps onto the WIB clock')
  ok(wibDay('2026-11-20T18:30:00Z') === '2026-11-21', 'WIB day of an instant')
}

/* ------------------------------------------------------------------ story + fact checks */
sec('map: StoryWire → Story, fact checks')
{
  const s = storyToWorld(story(), map)
  ok(s.origin === 'live' && s.id === 'ST-live-abc', 'story origin and id')
  ok(/^ST-[a-z0-9-]+$/.test(s.id), 'story id passes the Tahap 11 isStoryId rule')
  ok(s.firstSeen === 570 && s.lastSeen === 605, 'first / last seen in minutes')
  ok(s.timeline[0]?.hour === 540 && s.timeline[1]?.hour === 600, 'timeline hours are multiples of 60')
  ok(s.timeline.reduce((n, b) => n + b.total, 0) === s.sources.length, 'timeline total = sources')
  ok(s.sentiment[0]?.at === 570, 'sentiment points in minutes')
  const f = factCheckToWorld(fc('FC-1', 'salah'), map, '2026-11-21T11:00:00+07:00')
  ok(f.at === 610 && f.origin === 'live' && f.title?.id === 'Cek FC-1', 'fact check at publishedAt, origin live')
  const g = factCheckToWorld(fc('FC-2', 'benar', null), map, '2026-11-21T11:00:00+07:00')
  ok(g.at === 660, 'a fact check without a date is placed at the fallback time')
}

/* ------------------------------------------------------------------ invariant 7 */
sec('map: the label "hoaks" only after review AND a matching check')
{
  ok(!hoaxLabelOk(story({ hoaxLabel: true })), 'hoaxLabel without review or check is not trusted')
  ok(!hoaxLabelOk(story({ hoaxLabel: true, reviewStatus: 'ditinjau-humas' })), 'review without a fact check is not enough')
  ok(!hoaxLabelOk(story({ hoaxLabel: true, reviewStatus: 'ditinjau-humas', factChecks: [fc('FC-3', 'benar')] })), 'a "benar" check is not enough')
  ok(!hoaxLabelOk(story({ hoaxLabel: false, reviewStatus: 'ditinjau-humas', factChecks: [fc('FC-3', 'salah')] })), 'no label when the server did not set it')
  ok(hoaxLabelOk(story({ hoaxLabel: true, reviewStatus: 'ditinjau-humas', factChecks: [fc('FC-3', 'salah')] })), 'review + salah check → label')
  ok(hoaxLabelOk(story({ hoaxLabel: true, reviewStatus: 'ditinjau-humas', factChecks: [fc('FC-4', 'menyesatkan')] })), 'review + menyesatkan check → label')
}

/* ------------------------------------------------------------------ hoax alert */
sec('map: live HoaxAlert')
{
  const byId = { 'LV-1': post('LV-1'), 'LV-2': post('LV-2', { publishedAt: '2026-11-21T09:50:00+07:00', publisher: 'warga-abc123', publisherKind: 'warga', platform: 'x', kind: 'sosmed', url: 'https://x.com/i/status/2' }), 'LV-3': post('LV-3', { publishedAt: '2026-11-21T10:05:00+07:00' }) }
  ok(hoaxOfStory(story({ hoaxLikelihood: 0.59 }), byId, map) === null, 'below 0.6 → no alert')
  const h = hoaxOfStory(story(), byId, map)
  ok(!!h, 'alert at 0.72')
  if (h) {
    ok(h.id === 'HX-live-abc' && h.storyId === 'ST-live-abc', 'alert id from the story id')
    ok(h.status === 'aktif' && h.clarification === null, 'active, no clarification')
    ok(h.reviewStatus === 'perlu-verifikasi', 'needs verification without review')
    ok(h.spreadPerHour === 1, 'spread = last hour bucket')
    ok(h.accounts.length === 3 && h.accounts[1] === 'warga-abc123', 'first 3 publishers, oldest first (pseudonym kept)')
    ok(h.sourcePosts?.filter((p) => p.firstPost).length === 1 && h.sourcePosts?.[0]?.firstPost === true, 'exactly one first post, the oldest')
    ok(h.evidence?.id === 'Klaim tanpa sumber resmi', 'evidence = first reason')
    ok((h.evidenceTrail ?? []).some((s) => s.kind === 'klaim'), 'evidence trail starts with the claim')
  }
  const lied = hoaxOfStory(story({ hoaxLabel: true }), byId, map)
  ok(lied?.reviewStatus === 'perlu-verifikasi', 'a label without its evidence stays "perlu verifikasi"')
  const real = hoaxOfStory(story({ hoaxLabel: true, reviewStatus: 'ditinjau-humas', factChecks: [fc('FC-5', 'salah')] }), byId, map)
  ok(real?.reviewStatus === 'ditinjau-humas' && real.factChecks?.length === 1, 'reviewed + matched → ditinjau-humas with the check')
  const ps = storyPosts(story({ sources: ['LV-3', 'LV-1', 'LV-404'] }), byId, map)
  ok(ps.length === 2 && ps[0]?.id === 'LV-1', 'story posts: only the ones held, oldest first')
}

/* ------------------------------------------------------------------ health */
sec('map: source health and the fallback rule')
{
  const src = (adapterId: SourceStatusWire['adapterId'], over: Partial<SourceStatusWire> = {}): SourceStatusWire => ({
    id: `src-${adapterId}`,
    adapterId,
    platform: 'news',
    label: { id: adapterId, en: adapterId },
    status: 'ok',
    latencyMs: 500,
    typicalMs: 600,
    count: 12,
    lastUpdated: '2026-11-21T10:00:00+07:00',
    origin: 'live',
    availability: 'live-tanpa-key',
    ...over,
  })
  const rss = statusToRow(src('rss'), map)
  ok(rss.status === 'ok' && rss.lastUpdatedMin === 600 && rss.origin === 'live', 'a live row keeps its status, minute of last update')
  const th = statusToRow(src('threads', { platform: 'threads', availability: 'belum-live', status: 'ok', reason: { id: 'Menunggu Meta App Review', en: 'Waiting for Meta App Review' } }), map)
  ok(th.status === 'mati' && th.error?.id === 'Menunggu Meta App Review', 'a source that is not live shows mati + its reason')
  const gd = statusToRow(src('gdelt', { status: 'gangguan', error: { id: 'GDELT membatasi permintaan', en: 'GDELT rate-limited the request' } }), map)
  ok(gd.status === 'gangguan' && gd.error?.en === 'GDELT rate-limited the request', 'a failing live source keeps its honest error')
  ok(!allSourcesDown([]), 'no sources reported yet is not a failure')
  ok(!allSourcesDown([src('rss'), src('gdelt', { status: 'gangguan' }), src('x', { availability: 'mati', status: 'mati' })]), 'one source failing is not all')
  ok(allSourcesDown([src('rss', { status: 'gangguan' }), src('gdelt', { status: 'mati' }), src('x', { availability: 'mati', status: 'mati' })]), 'every live source failing → fallback')
  ok(allSourcesDown([src('x', { availability: 'mati', status: 'mati' }), src('tiktok', { availability: 'tidak-tersedia', status: 'mati' })]), 'no source can be live → fallback')
  ok(!allSourcesDown([src('rss', { status: 'lambat' })]), 'a slow source still counts as running')
  ok(!allSourcesDown([src('rss', { status: 'menunggu' }), src('gdelt', { status: 'menunggu' })]), 'sources not called yet (just booted) are not a failure')
  ok(allSourcesDown([src('rss', { status: 'gangguan' }), src('brave', { status: 'menunggu' })]), 'every called source failing → fallback, a paid source still waiting does not hold it back')
}

/* ------------------------------------------------------------------ helpers */
sec('helpers')
ok(newestCollected([{ collectedAt: '2026-11-21T09:00:00+07:00' }, { collectedAt: '2026-11-21T10:00:00+07:00' }, { collectedAt: 'x' }]) === '2026-11-21T10:00:00+07:00', 'newest collectedAt')
ok(newestCollected([]) === null, 'no posts → null')
ok(minutesAgo('2026-11-21T10:00:00+07:00', Date.parse('2026-11-21T10:07:30+07:00')) === 7, 'minutes ago')
ok(minutesAgo('2026-11-21T10:10:00+07:00', Date.parse('2026-11-21T10:07:30+07:00')) === 0, 'a future time is 0 minutes ago')
ok(JSON.stringify(parseKeywords(' banjir, Banjir ,tanggul;  jalan   rusak\nx')) === JSON.stringify(['banjir', 'tanggul', 'jalan rusak']), 'keywords: trimmed, deduped, 2–60 chars')
ok(parseKeywords(Array.from({ length: 14 }, (_, i) => `kata${i}`).join(',')).length === 10, 'at most 10 keywords')

/* ------------------------------------------------------------------ SSE frames */
sec('client: SSE frames')
{
  const f = parseFrame('event: post\ndata: {"post":{"id":"LV-1"}}')
  ok(f?.[0] === 'post' && (f[1] as { post: { id: string } }).post.id === 'LV-1', 'post frame')
  ok(parseFrame(': ping') === null, 'ping comment ignored')
  ok(parseFrame('event: nope\ndata: {}') === null, 'unknown event ignored')
  ok(parseFrame('event: story\ndata: {broken') === null, 'broken JSON ignored')
  const multi = parseFrame('event: hello\ndata: {"a":\ndata: 1}')
  ok(multi?.[0] === 'hello' && (multi[1] as { a: number }).a === 1, 'multi-line data joined')
  ok(parseFrame('event: done\r\ndata: {"reason":"complete"}')?.[0] === 'done', 'CRLF lines')
}

console.log(`\n${fail ? '✗' : '✓'} ${pass} passed, ${fail} failed`)
if (fail) throw new Error(`${fail} live-client checks failed`)
