/**
 * collect.selftest.ts — the Radar Isu collector core (lane A, Tahap 12). No network, no key, frozen clock,
 * in-memory node:sqlite, fixture adapters defined below (CI never calls a real API).
 *
 *   npx tsx test/collect.selftest.ts
 */
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { createApp } from '../src/app.js'
import { safeUserAgent, readRadarConfig } from '../src/config.js'
import { createRadar, mountRadar } from '../src/collect/index.js'
import type { Radar, RadarPlugins } from '../src/collect/index.js'
import {
  canonicalUrl,
  createPseudonymizer,
  factCheckIdOf,
  isPseudonym,
  maskHandlesIn,
  postIdOf,
  publicGate,
  redact,
  sanitizePost,
} from '../src/collect/canon.js'
import { hamming, simhashParts } from '../src/collect/simhash.js'
import { ingestPost, nearDuplicateOf } from '../src/collect/dedupe.js'
import { openStore } from '../src/collect/store.js'
import { createCost } from '../src/collect/cost.js'
import { createPresenter } from '../src/collect/presenter.js'
import { frame, createHub } from '../src/collect/sse.js'
import { MAX_PUBLIC_STREAMS_PER_IP } from '../src/collect/routes.js'
import { runRetention, erase } from '../src/collect/retention.js'
import { FEEDS, FACT_FEEDS } from '../src/collect/adapters/feeds.js'
import { fallbackPlugins, hoaxLabelOf } from '../src/collect/scheduler.js'
import type {
  AdapterContext,
  AdapterId,
  AdapterStatus,
  EnrichmentResult,
  FactCheckAdapter,
  NormalizedFactCheck,
  NormalizedPost,
  Platform,
  PostAdapter,
  RadarHealth,
  RadarSnapshot,
  SearchQuery,
  SourceAdapter,
  SourcesHealth,
  StoryDetail,
  StoryWire,
} from '../src/collect/types.js'

let passed = 0
let failed = 0
function ok(cond: unknown, name: string, extra?: unknown): void {
  if (cond) {
    passed++
    console.log(`  ok   ${name}`)
  } else {
    failed++
    console.log(`  FAIL ${name}`, extra ?? '')
  }
}
const section = (s: string) => console.log(`\n# ${s}`)

const here = path.dirname(fileURLToPath(import.meta.url))
const HOUR = 3600_000
const DAY = 24 * HOUR
/** Sat 21 Nov 2026 10:00 WIB */
let NOW = Date.UTC(2026, 10, 21, 3, 0)
const now = () => NOW
const iso = (ms: number) => `${new Date(ms + 7 * HOUR).toISOString().slice(0, 19)}+07:00`
const TOKEN = 'presenter-token-for-selftest-0123456789'
const UA = 'GAMADA-RadarIsu/0.1 (demo)'
const SALT = 'selftest-salt-0123456789'
/** raw handles of the fixtures: none of them may appear in any table */
const RAW_HANDLES = ['RawHandle99', 'rawhandle55', 'RawHandle77', 'rawhandle88', 'rawhandle66']

/* ------------------------------------------------------------------ fixture adapters */

function status(id: AdapterId, platform: AdapterStatus['platform'], availability: AdapterStatus['availability'], reason?: string): AdapterStatus {
  return {
    id, platform, label: { id, en: id }, availability, health: 'ok', latencyMs: null, typicalMs: 600, count: 0, lastOkAt: null, lastAttemptAt: null,
    ...(reason ? { reason: { id: reason, en: reason } } : {}),
  }
}
type Calls = { n: number; queries: SearchQuery[]; ctx: AdapterContext[] }
function postAdapter(
  id: AdapterId,
  platform: Platform,
  items: (q: SearchQuery, ctx: AdapterContext) => NormalizedPost[] | Promise<NormalizedPost[]>,
  o: { storage?: 'persist' | 'transient'; costUsd?: number; availability?: AdapterStatus['availability']; calls?: Calls } = {},
): PostAdapter {
  const calls = o.calls ?? { n: 0, queries: [], ctx: [] }
  return {
    id, platform, kind: 'post', label: { id, en: id }, requires: { env: [] }, availabilityWhenReady: o.availability ?? 'live-tanpa-key',
    pollEveryMs: 5 * 60_000, minIntervalMs: 0, typicalMs: 600, costUsd: o.costUsd ?? 0, costUnit: 'call', storage: o.storage ?? 'persist',
    status: () => status(id, platform, o.availability ?? 'live-tanpa-key', o.availability === 'belum-live' ? 'Menunggu app review' : undefined),
    async search(q, ctx) {
      calls.n++
      calls.queries.push(q)
      calls.ctx.push(ctx)
      if (o.costUsd && !ctx.reserve(o.costUsd)) throw Object.assign(new Error('budget'), { code: 'budget' })
      return items(q, ctx)
    },
  }
}
function fcAdapter(items: () => NormalizedFactCheck[]): FactCheckAdapter {
  return {
    id: 'factcheck-rss', platform: 'cek-fakta', kind: 'factcheck', label: { id: 'cek fakta', en: 'fact check' }, requires: { env: [] },
    availabilityWhenReady: 'live-tanpa-key', pollEveryMs: 30 * 60_000, minIntervalMs: 0, typicalMs: 1500, costUsd: 0, costUnit: 'call', storage: 'persist',
    status: () => status('factcheck-rss', 'cek-fakta', 'live-tanpa-key'),
    lookup: async () => items(),
  }
}
const thumb = { kind: 'article' as const, motif: 'banjir' as const, hue: 200, seed: 1 }
function news(url: string, publisher: string, title: string, snippet: string, hoursAgo: number, extra: Partial<NormalizedPost> = {}): NormalizedPost {
  return {
    id: 'LV-adapter', adapterId: 'rss', platform: 'news', kind: 'berita', url, publisher, publisherKind: 'media', title, snippet, lang: 'id',
    publishedAt: iso(NOW - hoursAgo * HOUR), collectedAt: iso(NOW), reach: 8000, reachEstimated: true, matchedKeyword: 'tanggul',
    region: 'bojonegoro', thumbnail: thumb, aiOptOut: false, ...extra,
  }
}
const FC_URL = 'https://cek-fakta.example/salah-tanggul-jebol?utm_source=rss'
const FC_ID = factCheckIdOf(FC_URL)
const factChecks = (): NormalizedFactCheck[] => [
  {
    id: 'FC-x', adapterId: 'factcheck-rss', publisher: 'Contoh Cek Fakta', url: FC_URL, title: '[SALAH] Tanggul Bengawan Solo jebol malam ini',
    claimText: 'Tanggul Bengawan Solo jebol malam ini', verdict: 'salah', ratingText: 'SALAH', lang: 'id', publishedAt: null, collectedAt: iso(NOW),
  },
]

const TANGGUL = 'Tanggul Bengawan Solo di Kalitidu retak, warga diminta waspada banjir susulan malam ini'
function rssItems(): NormalizedPost[] {
  return [
    news('https://WWW.media-a.example/berita/1/?utm_source=rss&fbclid=abc#top', 'Media A', TANGGUL, 'Retakan sepanjang dua meter terlihat sejak pagi.', 5),
    news('https://media-b.example/2', 'Media B', 'Warga Kalitidu waspada, tanggul Bengawan Solo dilaporkan retak sejak pagi', 'BPBD meminta warga tidak panik.', 4),
    news('https://media-c.example/3/amp', 'Media C', 'BPBD cek tanggul Bengawan Solo yang retak di Kalitidu', 'Petugas memasang karung pasir.', 3),
    // same publisher, same text, other url → near-duplicate dropped
    news('https://media-a.example/berita/1-salinan', 'Media A', TANGGUL, 'Retakan sepanjang dua meter terlihat sejak pagi.', 2),
    // other publisher, same text → stored as spread with dup_of
    news('https://media-d.example/salin', 'Media D', TANGGUL, 'Retakan sepanjang dua meter terlihat sejak pagi.', 2),
    // an unmasked handle in a media snippet → stored, but not public
    news('https://media-e.example/5', 'Media E', 'Jalan rusak di Dander dikeluhkan warga', 'Akun @akunwarga123 mengunggah foto lubang jalan.', 1, { matchedKeyword: 'jalan rusak' }),
    // future publish time is clamped to the collection time; HTML is stripped
    news('https://media-f.example/6', 'Media F', '<b>Harga beras</b> naik &amp; warga mengeluh', '<p>Harga beras medium naik.</p>', -3, { matchedKeyword: 'harga beras' }),
  ]
}
function citizenItems(_q: SearchQuery, ctx: AdapterContext): NormalizedPost[] {
  const base = { adapterId: 'x' as const, platform: 'x' as const, kind: 'sosmed' as const, publisherKind: 'warga' as const, lang: 'id' as const, reach: 300, reachEstimated: true, matchedKeyword: 'tanggul', region: 'bojonegoro' as const, thumbnail: { ...thumb, kind: 'text' as const }, aiOptOut: false, title: null }
  return [
    { ...base, id: 'LV-a', url: 'https://twitter.com/i/status/1234567890', publisher: ctx.pseudonym('x', '@RawHandle99'), snippet: 'kata @rawhandle55 tanggul jebol malam ini, benarkah? hubungi saya di rawhandle66@mail.example', publishedAt: iso(NOW - 1 * HOUR), collectedAt: iso(NOW) },
    // raw handle as publisher → dropped
    { ...base, id: 'LV-b', url: 'https://x.com/i/status/222', publisher: 'RawHandle77', snippet: 'tanggul retak lagi', publishedAt: iso(NOW - HOUR), collectedAt: iso(NOW) },
    // a url with the account segment → dropped
    { ...base, id: 'LV-c', url: 'https://x.com/rawhandle88/status/333', publisher: ctx.pseudonym('x', 'rawhandle88'), snippet: 'tanggul retak', publishedAt: iso(NOW - HOUR), collectedAt: iso(NOW) },
  ]
}
const braveItems = (): NormalizedPost[] => [
  { ...news('https://web.example/tanggul-bojonegoro', 'web.example', 'Info tanggul Bojonegoro', 'Ringkasan dari web.', 1), adapterId: 'brave', platform: 'web' },
]

/** deterministic enrichment: every 'tanggul' post joins one story and matches the fact check */
const enrich: RadarPlugins['enrich'] = async (posts) =>
  posts.map((p): EnrichmentResult => {
    const text = `${p.title ?? ''} ${p.snippet}`.toLowerCase()
    const t = text.includes('tanggul')
    return {
      postId: p.id, claim: { id: p.title ?? p.snippet, en: p.title ?? p.snippet }, stance: 'netral', sentiment: t ? 'negatif' : 'netral', score: t ? -0.4 : 0,
      topic: t ? 'banjir' : 'umum', hoaxLikelihood: text.includes('jebol') ? 0.7 : 0.1, reasons: text.includes('jebol') ? [{ id: 'Klaim belum dikonfirmasi', en: 'Unconfirmed claim' }] : [],
      factCheckMatches: t ? [{ factCheckId: FC_ID, url: canonicalUrl(FC_URL)!, publisher: 'Contoh Cek Fakta', verdict: 'salah', similarity: 0.6 }] : [],
      lang: p.lang, langConfidence: 0.9, kecamatanId: text.includes('kalitidu') ? 'kalitidu' : null, storyKey: t ? 'bojonegoro-tanggul-retak' : `x-${p.id.toLowerCase()}`, model: 'mock', tokens: 0,
    }
  })
const plugins: RadarPlugins = { ...fallbackPlugins(), enrich, source: 'selftest' }

const noNetwork = async (): Promise<Response> => {
  throw new Error('selftest: no network')
}

type Ev = { event: string; id: number | null; data: Record<string, unknown> }
function parseSSE(text: string): Ev[] {
  return text
    .split(/\n\n/)
    .map((block) => {
      let event = 'message'
      let id: number | null = null
      const data: string[] = []
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) data.push(line.slice(5).trimStart())
        else if (line.startsWith('id:')) id = Number(line.slice(3).trim())
      }
      return data.length ? { event, id, data: JSON.parse(data.join('\n')) as Record<string, unknown> } : null
    })
    .filter((e): e is Ev => e !== null)
}
/** read an endless SSE response until `until` holds (or 2 s), then cancel */
async function readUntil(res: Response, until: (evs: Ev[]) => boolean, ms = 2000): Promise<Ev[]> {
  const reader = res.body!.getReader()
  const dec = new TextDecoder()
  let buf = ''
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    const r = await Promise.race([reader.read(), new Promise<{ done: true; value: undefined }>((ok) => setTimeout(() => ok({ done: true, value: undefined }), Math.max(1, deadline - Date.now())))])
    if (r.value) buf += dec.decode(r.value, { stream: true })
    if (until(parseSSE(buf)) || r.done) break
  }
  await reader.cancel().catch(() => {})
  return parseSSE(buf)
}

/** lane B's fake citizen handles (test/fixtures/handles.json), when present */
function fixtureHandles(file: string): string[] {
  if (!existsSync(file)) return []
  const j = JSON.parse(readFileSync(file, 'utf8')) as { handles?: unknown } | unknown[]
  const list = Array.isArray(j) ? j : Array.isArray(j.handles) ? j.handles : []
  return list.filter((h): h is string => typeof h === 'string' && h.length > 2)
}

interface Rig {
  app: ReturnType<typeof createApp>
  radar: Radar
  calls: Record<string, Calls>
}
function rig(envExtra: Record<string, string> = {}, opts: { adapters?: SourceAdapter[]; withBrave?: boolean } = {}): Rig {
  const calls: Record<string, Calls> = { rss: { n: 0, queries: [], ctx: [] }, x: { n: 0, queries: [], ctx: [] }, brave: { n: 0, queries: [], ctx: [] } }
  const adapters: SourceAdapter[] = opts.adapters ?? [
    fcAdapter(factChecks),
    postAdapter('rss', 'news', () => rssItems(), { calls: calls.rss! }),
    postAdapter('x', 'x', citizenItems, { calls: calls.x! }),
    ...(opts.withBrave ? [postAdapter('brave', 'web', braveItems, { storage: 'transient', costUsd: 0.005, calls: calls.brave! })] : []),
    postAdapter('threads', 'threads', () => [], { availability: 'belum-live' }),
  ]
  let radar: Radar | undefined
  const env = { LOG_LEVEL: 'silent', RADAR_DB_PATH: ':memory:', RADAR_ENABLED: '1', RADAR_PSEUDONYM_SALT: SALT, RADAR_PRESENTER_TOKEN: TOKEN, RADAR_REGIONS: 'bojonegoro', ...envExtra }
  const app = createApp(env, {
    mountRadar: (a, e, host) => {
      radar = mountRadar(a, e, host, { adapters, plugins, fetch: noNetwork, now, poll: false, bootCollect: false, log: () => {} })
    },
  })
  return { app, radar: radar!, calls }
}
const auth = (ip = '10.0.0.1') => ({ authorization: `Bearer ${TOKEN}`, 'x-forwarded-for': ip })
const ORIGIN = 'http://127.0.0.1:5173'
const postJson = (app: Rig['app'], url: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(url, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', origin: ORIGIN, ...headers } })

/** fact checks first (so matches link), then the post sources */
async function collectAll(r: Rig): Promise<void> {
  const k = await r.radar.ready
  const q = plugins.buildQuery({ region: 'bojonegoro', keywords: ['tanggul'], since: iso(NOW - DAY) })
  for (const a of k.collector.adapters) if (a.kind === 'factcheck' && k.collector.isLive(a)) await k.collector.callAdapter(a, q, null, { scheduled: true })
  for (const a of k.collector.adapters) if (a.kind === 'post' && k.collector.isLive(a)) await k.collector.callAdapter(a, q, null, { scheduled: true })
}

/* ================================================================== tests */

section('canonical URL')
{
  ok(canonicalUrl('HTTP://WWW.Media-A.example/berita/1/?utm_source=rss&utm_medium=x&fbclid=abc&gclid=1#top') === 'https://media-a.example/berita/1', 'tracking params, fragment, www, trailing slash, scheme, host case')
  ok(canonicalUrl('https://m.wartakilat-contoh.example/berita/d-1/judul/amp') === 'https://wartakilat-contoh.example/berita/d-1/judul', 'mobile host + /amp suffix')
  ok(canonicalUrl('https://amp.kanalnusa-contoh.example/a/b') === 'https://kanalnusa-contoh.example/a/b', 'amp. host')
  ok(canonicalUrl('https://site.example/amp/a/b?amp=1') === 'https://site.example/a/b', '/amp/ prefix + ?amp=1')
  ok(canonicalUrl('https://site.example/a/b.amp.html') === 'https://site.example/a/b', '.amp.html suffix')
  ok(canonicalUrl('https://www-site-example.cdn.ampproject.org/c/s/www.site.example/a/b') === 'https://site.example/a/b', 'Google AMP cache url')
  ok(canonicalUrl('https://youtu.be/abcDEF123_-?si=xyz') === 'https://youtube.com/watch?v=abcDEF123_-', 'youtu.be short link')
  ok(canonicalUrl('https://www.youtube.com/watch?v=abcDEF123_-&feature=share&ab_channel=SomeChannel') === 'https://youtube.com/watch?v=abcDEF123_-', 'YouTube share params (incl. channel name) stripped')
  ok(canonicalUrl('https://site.example/p?b=2&a=1') === 'https://site.example/p?a=1&b=2', 'remaining query sorted')
  ok(canonicalUrl('https://twitter.com/i/status/42') === 'https://x.com/i/status/42', 'twitter.com → x.com')
  const u = 'https://WWW.Site.example/A/b/?utm_campaign=z&id=7#x'
  ok(canonicalUrl(canonicalUrl(u)!) === canonicalUrl(u), 'idempotent')
  ok(canonicalUrl('ftp://site.example/a') === null && canonicalUrl('not a url') === null, 'non-http → null')
  const id = postIdOf(canonicalUrl(u)!)
  ok(/^LV-[0-9a-z]+$/.test(id) && id === postIdOf('https://site.example/A/b?id=7'), 'post id: LV- + base36, stable for url variants')
  ok(/^FC-[0-9a-z]+$/.test(FC_ID) && FC_ID === factCheckIdOf('https://cek-fakta.example/salah-tanggul-jebol'), 'fact-check id: FC- + base36 of the canonical url')
  const red = redact('https://api.example/search?q=banjir&key=SECRET123&access_token=TOK9 Bearer abc.def')
  ok(!red.includes('SECRET123') && !red.includes('TOK9') && !red.includes('abc.def') && red.includes('q=banjir'), 'redact key=, token=, Bearer')
}

section('simhash')
{
  const a = simhashParts('Tanggul Bengawan Solo di Kalitidu retak, warga diminta waspada!')
  const b = simhashParts('tanggul bengawan solo di kalitidu RETAK warga diminta waspada')
  const c = simhashParts('Harga cabai rawit di Pasar Kota naik dua kali lipat menjelang akhir pekan')
  ok(a.hex.length === 16 && /^[0-9a-f]{16}$/.test(a.hex), '16 hex chars')
  ok(hamming(a.value, b.value) === 0, 'case and punctuation do not change the hash')
  ok(hamming(a.value, c.value) > 3, 'unrelated text is far apart', hamming(a.value, c.value))
  ok(a.bands.every((x) => x >= 0 && x <= 0xffff) && a.bands.length === 4, 'four 16-bit bands')
  // pigeonhole: three flipped bits leave at least one band identical
  const flipped = a.value ^ (1n << 3n) ^ (1n << 20n) ^ (1n << 40n)
  const band = (v: bigint, i: number) => Number((v >> BigInt(16 * i)) & 0xffffn)
  ok(hamming(a.value, flipped) === 3 && [0, 1, 2, 3].some((i) => band(flipped, i) === a.bands[i]), 'Hamming ≤ 3 ⇒ a shared band')
  const d = nearDuplicateOf(a.value, 'Media A', [{ id: 'LV-1', simhash: a.hex, publisher: 'Media A', dup_of: null }])
  ok(d.same === 'LV-1', 'same publisher within distance → same')
  const e = nearDuplicateOf(a.value, 'Media B', [{ id: 'LV-2', simhash: a.hex, publisher: 'Media A', dup_of: 'LV-0' }])
  ok(e.other === 'LV-0' && e.same === null, 'other publisher → points at the original')
}

section('pseudonym + masking + sanitize')
{
  const ps = createPseudonymizer(SALT)
  const p1 = ps.pseudonym('x', '@RawHandle99')
  ok(isPseudonym(p1) && /^warga-[0-9a-z]{6}$/.test(p1), 'format warga-xxxxxx', p1)
  ok(p1 === ps.pseudonym('x', 'rawhandle99'), 'stable, case-insensitive, with or without @')
  ok(p1 !== ps.pseudonym('instagram', 'rawhandle99') && p1 !== createPseudonymizer('another-salt-0000000').pseudonym('x', 'rawhandle99'), 'differs per platform and salt')
  ok(ps.authorHash('x', 'a').length === 64, 'author hash is a full HMAC hex')
  ok(maskHandlesIn('kata @warga.kali88 dan @ab, @wa***88 dan @warga-k3f9qa') === 'kata @wa***88 dan @a***, @wa***88 dan @warga-k3f9qa', 'mask @handles; masked and pseudonyms stay')
  ok(maskHandlesIn('mail me at a.b@site.example') === 'mail me at a.b@site.example', 'an e-mail is not a handle (removed separately)')
  const items = citizenItems({} as SearchQuery, { pseudonym: ps.pseudonym } as AdapterContext)
  const s0 = sanitizePost(items[0]!, NOW, 'persist')
  ok(typeof s0 !== 'string' && s0.url === 'https://x.com/i/status/1234567890' && !s0.snippet.includes('rawhandle55') && s0.snippet.includes('@ra***55') && !s0.snippet.includes('rawhandle66@') && s0.publicOk, 'citizen post: handle-free url, handles masked, e-mail removed, public_ok', s0)
  ok(sanitizePost(items[1]!, NOW, 'persist') === 'citizen-handle', 'citizen publisher that is not a pseudonym → dropped')
  ok(sanitizePost(items[2]!, NOW, 'persist') === 'citizen-url', 'citizen url with an account segment → dropped')
  const html = sanitizePost(rssItems()[6]!, NOW, 'persist')
  ok(typeof html !== 'string' && html.title === 'Harga beras naik & warga mengeluh' && html.snippet === 'Harga beras medium naik.' && html.publishedMs === NOW, 'HTML stripped, entities decoded, future publishedAt clamped')
  const long = sanitizePost(news('https://l.example/1', 'L', 'x'.repeat(500), 'kata '.repeat(200), 1), NOW, 'persist')
  ok(typeof long !== 'string' && (long.title?.length ?? 0) <= 200 && long.snippet.length <= 280, 'title ≤ 200, snippet ≤ 280')
  const handle = sanitizePost(rssItems()[5]!, NOW, 'persist')
  ok(typeof handle !== 'string' && !handle.publicOk, 'unmasked @handle in a media snippet → not public')
  const tr = sanitizePost(braveItems()[0]!, NOW, 'transient')
  ok(typeof tr !== 'string' && tr.transient && !tr.publicOk, 'transient (Brave) → never public')
  ok(!publicGate({ transient: false, publisher: 'Pak Budi', publisherKind: 'warga', platform: 'x', canonicalUrl: 'https://x.com/i/status/1', title: null, snippet: '' }), 'gate: a citizen with a real name is not public')
  ok(safeUserAgent('Bot (owner@mail.example)').rejected && safeUserAgent(undefined).ua === UA && !safeUserAgent('GAMADA-RadarIsu/0.2 (demo)').rejected, 'User-Agent with personal data is rejected')
}

section('store + dedupe')
{
  const store = openStore(':memory:')
  ok(Number((store.db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version) === 1, 'schema user_version = 1')
  ok(Number((store.db.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get() as { n: number }).n) === 1, 'migration recorded')
  const items = rssItems()
  const o1 = ingestPost(store, items[0]!, { now: NOW, storage: 'persist' })
  const o1id = o1.status === 'inserted' ? o1.id : ''
  ok(o1id === postIdOf('https://media-a.example/berita/1'), 'insert: id from the canonical url')
  const again = ingestPost(store, { ...items[0]!, url: 'https://media-a.example/berita/1?utm_campaign=x', reach: 9000 }, { now: NOW, storage: 'persist' })
  ok(again.status === 'updated' && store.getPost(o1id)?.reach === 9000 && store.count('posts') === 1, 'same canonical url → engagement/reach update only')
  ok(ingestPost(store, items[3]!, { now: NOW, storage: 'persist' }).status === 'near-duplicate', 'near-duplicate of the same publisher → dropped')
  const d = ingestPost(store, items[4]!, { now: NOW, storage: 'persist' })
  ok(d.status === 'inserted' && d.dupOf === o1id, 'near-duplicate of another publisher → stored with dup_of')
  const late = ingestPost(store, { ...items[4]!, url: 'https://media-g.example/x', publisher: 'Media G' }, { now: NOW + 4 * DAY, storage: 'persist' })
  ok(late.status === 'inserted' && late.dupOf === null, 'outside the 72 h window → not a duplicate')
  const er = erase(store, 'https://www.media-b.example/2/?utm_source=x', NOW)
  ok(er?.erased === 0, 'erase of a url that is not stored yet → 0 and recorded')
  ok(ingestPost(store, items[1]!, { now: NOW, storage: 'persist' }).status === 'erased', 'erased url is never collected again')
  ok(erase(store, 'https://media-a.example/berita/1', NOW)?.erased === 1 && !store.getPost(o1id) && store.getPost(d.status === 'inserted' ? d.id : '')?.dup_of === null, 'erase deletes the post and clears dup_of pointers')
  store.close()
}

section('retention')
{
  const store = openStore(':memory:')
  const t0 = NOW - 31 * DAY
  ingestPost(store, news('https://old.example/1', 'Old', 'Berita lama tentang tanggul retak di Kalitidu', 'lama', 1), { now: t0, storage: 'persist' })
  ingestPost(store, news('https://new.example/1', 'New', 'Berita baru tentang jalan rusak di Dander', 'baru', 1), { now: NOW - DAY, storage: 'persist' })
  ingestPost(store, braveItems()[0]!, { now: NOW - 2 * HOUR, storage: 'transient' })
  ingestPost(store, { ...braveItems()[0]!, url: 'https://web.example/fresh', title: 'Info terbaru lain sekali' }, { now: NOW - 10 * 60_000, storage: 'transient' })
  store.upsertStory({ id: 'ST-live-empty', region: 'bojonegoro', story_json: '{}', post_count: 0, hoax_likelihood: 0, first_seen: NOW, last_seen: NOW, updated_at: NOW })
  store.addRun({ adapter_id: 'rss', job_id: null, region: 'bojonegoro', started_at: t0, latency_ms: 5, ok: 1, count: 1, http_status: null, error_code: null, error_msg: null, cost_usd: 0 })
  store.ledgerAdd('2026-07-01', 'brave', { calls: 1, usd: 0.005 })
  const r = runRetention(store, NOW, 30)
  ok(r.posts === 2 && store.count('posts') === 2, '31-day-old post and 2-h-old transient post deleted; fresh ones kept', r)
  ok(!store.getStory('ST-live-empty'), 'story without posts deleted')
  ok(store.count('source_runs') === 0 && store.count('cost_ledger') === 0, 'old source runs and > 90-day ledger rows deleted')
  ok(runRetention(store, NOW + 51 * 60_000, 30).posts === 1, 'transient post gone 1 h after collection')
  ok(readRadarConfig({ RADAR_RETENTION_DAYS: '90' }).retentionDays === 30, 'retention is capped at 30 days')
  store.close()
}

section('cost caps')
{
  const store = openStore(':memory:')
  const cost = createCost(store, { dailyUsdCap: 2, braveMonthlyUsdCap: 10, enrichDailyTokens: 500_000 }, now)
  let n = 0
  while (cost.reserve('x', 0.5)) n++
  ok(n === 4 && cost.state().usdToday === 2, '$2/day: four $0.50 calls, the fifth is refused', n)
  ok(!cost.reserve('brave', 0.005) && cost.reserve('rss', 0), 'cap reached: paid refused, free still recorded')
  ok(!cost.canAfford('youtube', 0.01) && cost.canAfford('rss', 0), 'canAfford reflects the cap')
  const cost2 = createCost(openStore(':memory:'), { dailyUsdCap: 100, braveMonthlyUsdCap: 10, enrichDailyTokens: 500_000 }, now)
  const saved = NOW
  ok(cost2.reserve('brave', 6), 'Brave $6 today')
  NOW += DAY
  ok(cost2.reserve('brave', 4) && !cost2.reserve('brave', 0.005), 'Brave $10/month: next day $4 ok, then refused', cost2.state())
  ok(cost2.reserve('youtube', 1), 'the Brave month cap does not block other paid sources')
  NOW = Date.UTC(2026, 11, 1, 3, 0)
  ok(cost2.reserve('brave', 0.005), 'a new calendar month resets the Brave cap')
  NOW = saved
  ok(cost.enrichAllowed(500_000) && !cost.enrichAllowed(500_001), 'enrichment cap 500k tokens/day')
  cost.addEnrichTokens(499_990)
  ok(cost.enrichAllowed(10) && !cost.enrichAllowed(11) && cost.enrichTokensLeft() === 10, 'enrichment tokens booked under "enrich"')
  ok(cost.state().usdToday === 2, 'enrichment tokens never count as USD')
  NOW += DAY
  ok(cost.enrichAllowed(500_000) && cost.reserve('x', 0.5), 'a new WIB day resets both caps')
  NOW = saved
}

section('presenter auth')
{
  const p = createPresenter(TOKEN, now)
  ok(p.enabled && p.check(undefined, 'ip1') === 'none', 'no header → none')
  ok(p.check(`Bearer ${TOKEN}`, 'ip1') === 'ok', 'right token → ok')
  ok(p.check(`Bearer ${TOKEN}x`, 'ip1') === 'bad' && p.check('Basic abc', 'ip1') === 'bad', 'wrong token / scheme → bad')
  for (let i = 0; i < 3; i++) p.check('Bearer wrong', 'ip1')
  ok(p.check(`Bearer ${TOKEN}`, 'ip1') === 'limited', 'after 5 wrong tokens even the right one is limited (per IP)')
  ok(p.check(`Bearer ${TOKEN}`, 'ip2') === 'ok', 'other clients unaffected')
  NOW += 11 * 60_000
  ok(p.check(`Bearer ${TOKEN}`, 'ip1') === 'ok', 'limit window passes')
  NOW -= 11 * 60_000
  ok(!createPresenter(undefined, now).enabled && createPresenter(undefined, now).check(`Bearer ${TOKEN}`, 'ip') === 'bad', 'presenter off → every token bad')
  const short = readRadarConfig({ RADAR_PRESENTER_TOKEN: 'short-token' })
  ok(short.presenterToken === undefined && short.presenterTokenTooShort, 'token < 24 chars → presenter off')
}

section('SSE framing + hub')
{
  const f = frame('done', { jobId: 'job-1', reason: 'complete', counts: { posts: 1, stories: 0, factChecks: 0, failedSources: 0 } }, 7)
  ok(f === 'event: done\ndata: {"jobId":"job-1","reason":"complete","counts":{"posts":1,"stories":0,"factChecks":0,"failedSources":0}}\nid: 7\n\n', 'frame: event, one data line, id, blank line')
  const hub = createHub(3)
  for (let i = 0; i < 5; i++) hub.publish('k', 'error', { code: 'internal', message: { id: String(i), en: String(i) }, retryable: false })
  ok(hub.replay('k', 0).map((e) => e.id).join() === '3,4,5' && hub.replay('k', 4).map((e) => e.id).join() === '5', 'ring buffer + Last-Event-ID replay')
  ok(hub.forget((e) => e.id === 4) === 1 && hub.replay('k', 0).map((e) => e.id).join() === '3,5', 'forget drops matching buffered events')
  let t = 0
  const aged = createHub(10, { now: () => t, maxAgeMs: 1000 })
  aged.publish('k', 'error', { code: 'internal', message: { id: 'a', en: 'a' }, retryable: false })
  t = 600
  aged.publish('k', 'error', { code: 'internal', message: { id: 'b', en: 'b' }, retryable: false })
  t = 1200
  ok(aged.replay('k', 0).map((e) => e.id).join() === '2', 'buffered events past the maximum age are never replayed')
}

section('modes: serverless, off, mock')
{
  const sl = createApp({ LOG_LEVEL: 'silent' })
  const h = (await (await sl.request('/api/radar/health')).json()) as RadarHealth
  ok(h.radar === false && h.mode === 'off' && h.reason === 'serverless' && h.version === 1 && h.sources.total === 0, 'serverless: health radar:false reason serverless')
  const s503 = await sl.request('/api/radar/snapshot?region=bojonegoro')
  ok(s503.status === 503 && ((await s503.json()) as { error: { code: string } }).error.code === 'radar_off', 'serverless: other routes 503 radar_off')
  const s503b = await sl.request('/api/radar/search', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', origin: ORIGIN } })
  ok(s503b.status === 503, 'serverless: search 503')
  const pre = await sl.request('/api/radar/stream?region=bojonegoro', { method: 'OPTIONS', headers: { origin: ORIGIN, 'access-control-request-method': 'GET', 'access-control-request-headers': 'authorization,last-event-id' } })
  ok((pre.headers.get('access-control-allow-headers') ?? '').toLowerCase().includes('authorization') && pre.headers.get('access-control-allow-origin') === ORIGIN, 'CORS preflight allows Authorization from an allowed origin')
  const foreign = await sl.request('/api/radar/search', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', origin: 'https://evil.example' } })
  ok(foreign.status === 403, 'foreign-origin POST refused')

  const offApp = createApp({ LOG_LEVEL: 'silent' }, { mountRadar: (a, e, host) => void mountRadar(a, e, host, { log: () => {} }) })
  const ho = (await (await offApp.request('/api/radar/health')).json()) as RadarHealth
  ok(ho.radar === false && ho.reason === 'disabled', 'node, RADAR_ENABLED unset → radar:false reason disabled')
  const nsApp = createApp({ LOG_LEVEL: 'silent', RADAR_ENABLED: '1' }, { mountRadar: (a, e, host) => void mountRadar(a, e, host, { log: () => {} }) })
  const hn = (await (await nsApp.request('/api/radar/health')).json()) as RadarHealth
  ok(hn.radar === false && hn.reason === 'no-salt', 'live without RADAR_PSEUDONYM_SALT → radar:false reason no-salt')
  ok(readRadarConfig({ RADAR_MOCK: '1' }).mode === 'mock' && readRadarConfig({ RADAR_MOCK: '1' }).dbPath === ':memory:', 'RADAR_MOCK=1 → mock with :memory: DB')

  // mock mode as `--mock` runs it (lane B's adapters on the synthetic fixtures when installed, else the built-in set);
  // the only network is the fixture fetch, which reads files
  const mock = createRadar({ env: { LOG_LEVEL: 'silent', RADAR_MOCK: '1', RADAR_REGIONS: 'bojonegoro' }, plugins, now, poll: false, bootCollect: false, log: () => {} })
  const mk = await mock.ready
  await mk.collector.pollOnce()
  const mh = await mock.health()
  ok(mh.radar === true && mh.mode === 'mock' && mh.sources.total === 14, 'mock: health radar:true, all 14 sources listed', mh)
  ok(mk.store.count('posts') > 0, 'mock: posts collected offline')
  // mock mode reads the fictional outlet catalog: no synthetic item is stored under a real outlet's name or domain
  const mdump = mk.store.dumpAll().toLowerCase()
  const realHosts = [...FEEDS.flatMap((f) => [new URL(f.url).hostname.replace(/^www\./, ''), ...f.domains]), ...FACT_FEEDS.map((f) => new URL(f.url).hostname)]
  const realNames = [...FEEDS, ...FACT_FEEDS].map((f) => `"${f.publisher.toLowerCase()}"`)
  ok(mk.store.count('factchecks') > 0 && ![...realHosts, ...realNames].some((n) => mdump.includes(n)), 'mock: stored posts and fact checks name fictional outlets only', [...realHosts, ...realNames].filter((n) => mdump.includes(n)))
  mock.close()

  for (const [fail, expect] of [['rss', 'one'], ['all', 'all']] as const) {
    const r = createRadar({
      env: { LOG_LEVEL: 'silent', RADAR_MOCK: '1', RADAR_MOCK_FAIL: fail, RADAR_REGIONS: 'bojonegoro' },
      adapters: [fcAdapter(factChecks), postAdapter('rss', 'news', () => rssItems())],
      plugins, now, poll: false, bootCollect: false, fetch: noNetwork, log: () => {},
    })
    const k = await r.ready
    await k.collector.pollOnce()
    const st = k.collector.statuses()
    const rss = st.find((s) => s.adapterId === 'rss')!
    const fc = st.find((s) => s.adapterId === 'factcheck-rss')!
    if (expect === 'one') ok(rss.status === 'gangguan' && !!rss.error && fc.status === 'ok' && k.store.count('factchecks') === 1, 'RADAR_MOCK_FAIL=rss: rss gangguan with error, the rest keeps running')
    else ok(rss.status === 'gangguan' && fc.status === 'gangguan' && k.store.count('posts') === 0, 'RADAR_MOCK_FAIL=all: every live source gangguan')
    ok(st.filter((s) => s.availability === 'belum-live').every((s) => s.status === 'mati' && !!s.reason), `(${expect}) not-live sources are 'mati' with a reason`)
    r.close()
  }
}

section('collection pipeline, health, no-handle scan, public gate')
const R = rig({ RADAR_PUBLIC_CACHE: '1' }, { withBrave: true })
{
  const k = await R.radar.ready
  // public stream open before collection: it must get only public items
  const pubStream = await R.app.request('/api/radar/stream?region=bojonegoro', { headers: { 'x-forwarded-for': '10.9.9.9' } })
  ok(pubStream.status === 200 && (pubStream.headers.get('content-type') ?? '').startsWith('text/event-stream') && pubStream.headers.get('x-accel-buffering') === 'no', 'public stream: 200 text/event-stream, no buffering')
  const presStream = await R.app.request('/api/radar/stream?region=bojonegoro', { headers: auth('10.0.0.2') })
  await collectAll(R)
  const pubEvs = await readUntil(pubStream, (e) => e.some((x) => x.event === 'story'))
  const presEvs = await readUntil(presStream, (e) => e.some((x) => x.event === 'story') && e.filter((x) => x.event === 'post').length >= 7)
  ok(pubEvs[0]?.event === 'hello' && (pubEvs[0].data.timeMap as { offsetMin: number }).offsetMin === 420 && pubEvs[0].data.jobId === null, 'stream starts with hello (timeMap offset 420)')
  const pubPosts = pubEvs.filter((e) => e.event === 'post').map((e) => (e.data.post as { id: string; publicOk?: boolean; url: string; snippet: string }))
  const presPosts = presEvs.filter((e) => e.event === 'post').map((e) => (e.data.post as { id: string; url: string }))
  ok(pubPosts.length > 0 && pubPosts.every((p) => !p.url.includes('web.example') && !p.snippet.includes('@akunwarga123')), 'public stream: no transient Brave post, no unmasked handle')
  ok(presPosts.length > pubPosts.length, 'presenter stream: every new post', { pres: presPosts.length, pub: pubPosts.length })
  ok(presEvs.some((e) => e.event === 'source_status'), 'source_status events after each call')
  const story = presEvs.find((e) => e.event === 'story')?.data.story as StoryWire | undefined
  ok(!!story && /^ST-[a-z0-9-]+$/.test(story.id) && story.origin === 'live' && story.sources.length >= 3, 'a story is published at ≥ 3 posts / ≥ 2 publishers', story?.sources)
  if (story) {
    const sumT = story.timeline.reduce((s, t) => s + t.total, 0)
    const sumP = story.platformBreakdown.reduce((s, p) => s + p.count, 0)
    ok(sumT === story.sources.length && sumP === story.sources.length, 'story totals: timeline = platforms = sources (invariant 6)')
    ok(story.hoaxLabel === false && story.reviewStatus === 'perlu-verifikasi' && story.factChecks.some((f) => f.id === FC_ID), 'fact check matched, but no label without a human review')
  }

  const dump = k.store.dumpAll()
  const handlesFile = path.join(here, 'fixtures', 'handles.json')
  const handles = [...RAW_HANDLES, ...fixtureHandles(handlesFile)]
  ok(handles.every((h) => !dump.toLowerCase().includes(h.replace(/^@/, '').toLowerCase())), 'no raw handle in any table', handles.filter((h) => dump.toLowerCase().includes(h.toLowerCase())))
  ok(!dump.includes('mail.example'), 'no e-mail address stored')
  const x = k.store.getPost(postIdOf('https://x.com/i/status/1234567890'))
  ok(!!x && isPseudonym(x.publisher) && x.author_hash === null && x.public_ok === 1, 'citizen post stored with pseudonym, no handle column filled')
  ok(k.store.count('posts') === 8, 'stored: 6 rss (1 near-dup dropped) + 1 citizen (2 dropped) + 1 brave', k.store.count('posts'))
  const brave = k.store.getPost(postIdOf('https://web.example/tanggul-bojonegoro'))
  ok(brave?.transient === 1 && brave.public_ok === 0 && brave.expires_at === NOW + HOUR, 'Brave post transient, expires in 1 h, not public')
  ok(k.cost.state().usdToday === 0.005 && k.store.lastRuns().find((r) => r.adapter_id === 'brave')?.cost_usd === 0.005, 'paid call reserved and recorded on the run')
  const ctx = R.calls.rss!.ctx[0]!
  let seenUa = ''
  const probeFetch = ctx.fetch
  void probeFetch
  ok(typeof ctx.fetch === 'function' && ctx.env.RADAR_PSEUDONYM_SALT === SALT, 'adapter context carries fetch and env')

  // the network door sets the generic UA and drops any adapter UA
  const uaRig = createRadar({
    env: { LOG_LEVEL: 'silent', RADAR_DB_PATH: ':memory:', RADAR_ENABLED: '1', RADAR_PSEUDONYM_SALT: SALT, RADAR_REGIONS: 'bojonegoro' },
    adapters: [postAdapter('rss', 'news', async (_q, c) => {
      await c.fetch('https://feed.example/rss?key=SECRET', { headers: { 'user-agent': 'Owner Name <owner@mail.example>' } })
      return []
    })],
    plugins, now, poll: false, bootCollect: false, log: () => {},
    fetch: async (_u, init) => {
      seenUa = Object.entries(init?.headers ?? {}).filter(([k2]) => k2.toLowerCase() === 'user-agent').map(([, v]) => v).join('|')
      return new Response('<rss/>', { status: 200 })
    },
  })
  const uk = await uaRig.ready
  await uk.collector.pollOnce()
  ok(seenUa === UA, 'outbound User-Agent is the generic one (adapter UA replaced)', seenUa)
  uaRig.close()

  // health routes
  const hh = (await (await R.app.request('/api/radar/health')).json()) as RadarHealth
  ok(hh.radar && hh.mode === 'live' && hh.version === 1 && hh.presenter && hh.publicCache && hh.sources.total === 14 && hh.sources.live === 4 && hh.lastCollectedAt === iso(NOW), 'health: live, presenter, public cache, 14 sources (4 live), lastCollectedAt', hh)
  const sh = (await (await R.app.request('/api/radar/sources/health')).json()) as SourcesHealth
  const rssRow = sh.sources.find((s) => s.adapterId === 'rss')!
  ok(sh.sources.length === 14 && rssRow.id === 'src-rss' && rssRow.status === 'ok' && rssRow.count === 6 && rssRow.origin === 'live' && rssRow.lastUpdated === iso(NOW), 'sources/health: honest live row (count today, lastUpdated)', rssRow)
  const thr = sh.sources.find((s) => s.adapterId === 'threads')!
  const tk = sh.sources.find((s) => s.adapterId === 'tiktok')!
  ok(thr.status === 'mati' && thr.availability === 'belum-live' && !!thr.reason && tk.status === 'mati' && !!tk.reason, 'not-live rows: mati + reason (invariant 9)')

  // snapshot: public vs presenter
  const snapPub = (await (await R.app.request('/api/radar/snapshot?region=bojonegoro', { headers: { 'x-forwarded-for': '10.1.1.1' } })).json()) as RadarSnapshot
  const snapPres = (await (await R.app.request('/api/radar/snapshot?region=bojonegoro', { headers: auth() })).json()) as RadarSnapshot
  ok(snapPres.posts.length === 8 && snapPub.posts.length === 6 && snapPub.posts.every((p) => p.origin === 'live'), 'snapshot: presenter sees all, public only public_ok', { pub: snapPub.posts.length, pres: snapPres.posts.length })
  ok(snapPub.posts.every((p, i, a) => i === 0 || a[i - 1]!.publishedAt >= p.publishedAt), 'snapshot posts newest first')
  ok(snapPres.stories.length === 1 && snapPub.stories.length === 1, 'snapshot carries the story for both')
  const x2 = snapPub.posts.find((p) => p.platform === 'x')
  ok(!!x2 && x2.url === 'https://x.com/i/status/1234567890' && x2.publisher.startsWith('warga-') && x2.sentiment !== null && x2.storyId === story?.id, 'citizen post wire: handle-free url, pseudonym, enriched')
  const harga = snapPres.posts.find((p) => p.title?.startsWith('Harga beras'))
  ok(!!harga && harga.publishedAt === harga.collectedAt && harga.title === 'Harga beras naik & warga mengeluh', 'collectedAt ≥ publishedAt (future clamped), HTML-free title')
  ok((await R.app.request('/api/radar/snapshot?region=jakarta')).status === 400, 'unknown region → 400')

  const sd = await R.app.request(`/api/radar/stories/${story?.id}`, { headers: { 'x-forwarded-for': '10.1.1.2' } })
  const det = (await sd.json()) as StoryDetail
  ok(sd.status === 200 && det.story.id === story?.id && det.posts.length >= 3 && det.posts.every((p) => p.storyId === story?.id), 'stories/:id → StoryDetail')
  ok((await R.app.request('/api/radar/stories/ST-live-nope')).status === 404, 'unknown story → 404')
}

section('public streams: per-client cap')
{
  const streams: Response[] = []
  for (let i = 0; i < MAX_PUBLIC_STREAMS_PER_IP; i++) streams.push(await R.app.request('/api/radar/stream?region=bojonegoro', { headers: { 'x-forwarded-for': '10.7.7.7' } }))
  ok(streams.every((r) => r.status === 200), `${MAX_PUBLIC_STREAMS_PER_IP} public streams from one client are allowed`)
  const extra = await R.app.request('/api/radar/stream?region=bojonegoro', { headers: { 'x-forwarded-for': '10.7.7.7' } })
  ok(extra.status === 429, 'one more from the same client → 429 (one client cannot hold every slot)')
  const other = await R.app.request('/api/radar/stream?region=bojonegoro', { headers: { 'x-forwarded-for': '10.7.7.8' } })
  ok(other.status === 200, 'another client still gets a stream')
  for (const r of [...streams, other]) await r.body?.cancel().catch(() => {})
  await new Promise((r) => setTimeout(r, 20))
  const again = await R.app.request('/api/radar/stream?region=bojonegoro', { headers: { 'x-forwarded-for': '10.7.7.7' } })
  ok(again.status === 200, 'closing the streams frees the client slots')
  await again.body?.cancel().catch(() => {})
}

section('presenter routes: search job SSE, review, erase')
{
  const k = await R.radar.ready
  const noTok = await postJson(R.app, '/api/radar/search', { keywords: ['tanggul'], region: 'bojonegoro' })
  ok(noTok.status === 401 && ((await noTok.json()) as { error: { code: string } }).error.code === 'unauthorized', 'search without token → 401')
  const bad = await postJson(R.app, '/api/radar/search', { keywords: ['x'], region: 'bojonegoro' }, auth())
  const badBody = (await bad.json()) as { error: { code: string; issues?: string[] } }
  ok(bad.status === 400 && badBody.error.code === 'invalid_request' && !!badBody.error.issues?.length, 'keyword < 2 chars → 400 with issues')
  const old = await postJson(R.app, '/api/radar/search', { keywords: ['tanggul'], region: 'bojonegoro', since: iso(NOW - 8 * DAY) }, auth())
  ok(old.status === 400, 'since > 7 days back → 400')

  const res = await postJson(R.app, '/api/radar/search', { keywords: ['tanggul', 'banjir'], region: 'bojonegoro', platforms: ['news', 'x'] }, auth())
  const acc = (await res.json()) as { jobId: string; adapters: string[]; streamUrl: string; startedAt: string }
  ok(res.status === 202 && acc.jobId.startsWith('job-') && acc.adapters.includes('rss') && acc.adapters.includes('x') && acc.adapters.includes('factcheck-rss') && !acc.adapters.includes('brave'), '202 SearchAccepted with the live adapters of the requested platforms', acc)
  ok(acc.streamUrl === `/api/radar/stream?jobId=${acc.jobId}`, 'streamUrl without a token')
  const q = R.calls.rss!.queries.at(-1)!
  ok(q.keywords.join() === 'tanggul,banjir' && q.region === 'bojonegoro', 'the job query carries the keywords')
  const noAuthStream = await R.app.request(acc.streamUrl)
  ok(noAuthStream.status === 401, 'job stream needs the presenter token')
  const js = await R.app.request(acc.streamUrl, { headers: auth() })
  const evs = parseSSE(await js.text())
  const names = evs.map((e) => e.event)
  ok(names[0] === 'hello' && evs[0]!.data.jobId === acc.jobId && names.at(-1) === 'done', 'job stream: hello first, done last (stream closes)', names)
  ok(names.filter((n) => n === 'source_status').length >= 3 && names.includes('post') && names.includes('factcheck'), 'job stream: posts, fact checks and a source_status per adapter')
  const done = evs.at(-1)!.data as { reason: string; counts: { posts: number; failedSources: number } }
  ok(done.reason === 'complete' && done.counts.posts >= 7 && done.counts.failedSources === 0, 'done: complete with counts (already stored posts count too)', done)
  const ids = evs.filter((e) => e.id !== null).map((e) => e.id!)
  ok(ids.every((v, i) => i === 0 || v > ids[i - 1]!), 'event ids increase')
  const resume = parseSSE(await (await R.app.request(acc.streamUrl, { headers: { ...auth(), 'last-event-id': String(ids.at(-3)) } })).text())
  ok(resume[0]?.event === 'hello' && resume.slice(1).map((e) => e.id).join() === ids.slice(-2).join(), 'Last-Event-ID resume replays only what was missed', resume.map((e) => e.id))
  ok((await R.app.request('/api/radar/stream?jobId=job-unknown', { headers: auth() })).status === 404, 'unknown job → 404')

  // review: the only path to hoaxLabel
  const sid = k.store.listStories('bojonegoro', 0, 10)[0]!.id
  const noFc = await postJson(R.app, '/api/radar/review', { storyId: sid, status: 'ditinjau-humas' }, auth())
  ok(noFc.status === 400, 'ditinjau-humas without a matched fact check → 400')
  const wrongFc = await postJson(R.app, '/api/radar/review', { storyId: sid, status: 'ditinjau-humas', factCheckId: 'FC-zzz' }, auth())
  ok(wrongFc.status === 400, 'ditinjau-humas with an unmatched fact check → 400')
  const pub = await postJson(R.app, '/api/radar/review', { storyId: sid, status: 'ditinjau-humas', factCheckId: FC_ID }, { 'x-forwarded-for': '10.3.3.3' })
  ok(pub.status === 401, 'review without token → 401')
  const rv = await postJson(R.app, '/api/radar/review', { storyId: sid, status: 'ditinjau-humas', factCheckId: FC_ID, note: 'cek lapangan' }, auth())
  const rvBody = (await rv.json()) as { story: StoryWire }
  ok(rv.status === 200 && rvBody.story.hoaxLabel === true && rvBody.story.reviewStatus === 'ditinjau-humas', 'human review + matched salah fact check → hoaxLabel (invariant 7)')
  const back = (await (await postJson(R.app, '/api/radar/review', { storyId: sid, status: 'perlu-verifikasi' }, auth())).json()) as { story: StoryWire }
  ok(back.story.hoaxLabel === false && k.store.count('reviews') === 2, 'a later review back to perlu-verifikasi clears the label; audit rows kept')
  ok(!hoaxLabelOf({ status: 'ditinjau-humas', factCheckId: 'FC-a' }, [{ id: 'FC-a', verdict: 'benar' }]), 'a "benar" fact check never yields the label')

  // erase (UU PDP)
  const before = k.store.count('posts')
  const er = await postJson(R.app, '/api/radar/erase', { url: 'https://www.media-c.example/3/amp?utm_source=x' }, auth())
  ok(er.status === 200 && ((await er.json()) as { erased: number }).erased === 1 && k.store.count('posts') === before - 1, 'erase by any url variant')
  // the SSE buffers must not bring the erased post back: a new public or presenter stream replays without it
  const erasedId = postIdOf('https://media-c.example/3')
  const carries = (evs: Ev[]) =>
    evs.some((e) => (e.event === 'post' && (e.data.post as { id: string }).id === erasedId) || (e.event === 'story' && (e.data.story as StoryWire).sources.includes(erasedId)))
  const pubAfter = await readUntil(await R.app.request('/api/radar/stream?region=bojonegoro', { headers: { 'x-forwarded-for': '10.9.9.8' } }), () => false, 300)
  const presAfter = await readUntil(await R.app.request('/api/radar/stream?region=bojonegoro', { headers: auth('10.0.0.3') }), () => false, 300)
  ok(pubAfter.some((e) => e.event === 'post') && !carries(pubAfter), 'erase: a new public stream replays other posts but never the erased one (or a story listing it)')
  ok(presAfter.some((e) => e.event === 'post') && !carries(presAfter), 'erase: a new presenter stream does not replay the erased post either')
  await collectAll(R)
  ok(!k.store.getPost(postIdOf('https://media-c.example/3')), 'an erased url is not collected again')
  ok((await postJson(R.app, '/api/radar/erase', { url: 'https://x.example' }, { 'x-forwarded-for': '10.4.4.4' })).status === 401, 'erase without token → 401')
}

section('presenter limits: wrong tokens, busy job, search rate, budget')
{
  const r = rig()
  for (let i = 0; i < 5; i++) {
    const w = await postJson(r.app, '/api/radar/search', { keywords: ['banjir'], region: 'bojonegoro' }, { authorization: 'Bearer nope', 'x-forwarded-for': '10.7.7.7' })
    if (w.status !== 401) ok(false, 'wrong token → 401', w.status)
  }
  const lim = await postJson(r.app, '/api/radar/search', { keywords: ['banjir'], region: 'bojonegoro' }, auth('10.7.7.7'))
  ok(lim.status === 429 && !!lim.headers.get('retry-after'), '5 wrong tokens → 429 for that client, even with the right token')
  ok((await r.app.request('/api/radar/snapshot?region=bojonegoro', { headers: { 'x-forwarded-for': '10.8.8.8' } })).status === 403, 'no public cache → snapshot without token 403')

  // busy: a slow adapter keeps the job running
  let release: () => void = () => {}
  const gate = new Promise<void>((ok2) => (release = ok2))
  const slow = rig({}, { adapters: [postAdapter('rss', 'news', async () => (await gate, rssItems()))] })
  const j1 = await postJson(slow.app, '/api/radar/search', { keywords: ['banjir'], region: 'bojonegoro' }, auth())
  const j2 = await postJson(slow.app, '/api/radar/search', { keywords: ['banjir'], region: 'bojonegoro' }, auth())
  ok(j1.status === 202 && j2.status === 409 && ((await j2.json()) as { error: { code: string } }).error.code === 'job_busy', 'one running job at a time → 409 job_busy')
  release()
  const j1b = (await j1.json()) as { streamUrl: string }
  await (await slow.app.request(j1b.streamUrl, { headers: auth() })).text()
  let last = 0
  for (let i = 0; i < 6; i++) {
    const s = await postJson(slow.app, '/api/radar/search', { keywords: ['banjir'], region: 'bojonegoro' }, auth())
    last = s.status
    if (s.status === 202) await (await slow.app.request(((await s.json()) as { streamUrl: string }).streamUrl, { headers: auth() })).text()
  }
  ok(last === 429, '6 searches per 10 min → the 7th is 429 rate_limited', last)
  slow.radar.close()

  // budget: only a paid source, cap 0
  const paid = rig({ RADAR_DAILY_USD_CAP: '0' }, { adapters: [postAdapter('brave', 'web', braveItems, { storage: 'transient', costUsd: 0.005 })] })
  const b = await postJson(paid.app, '/api/radar/search', { keywords: ['banjir'], region: 'bojonegoro' }, auth())
  ok(b.status === 429 && ((await b.json()) as { error: { code: string } }).error.code === 'budget_exhausted', 'every paid source capped and no free one → 429 budget_exhausted')
  paid.radar.close()

  // a failing source: honest status, backoff, a job does not hammer a rate-limited source
  const calls = { n: 0, queries: [] as SearchQuery[], ctx: [] as AdapterContext[] }
  const flaky = rig({}, {
    adapters: [
      postAdapter('gdelt', 'news', () => {
        throw Object.assign(new Error('429 from https://api.example/?key=SECRET'), { code: 'rate-limited', status: 429, retryAfterMs: 60_000 })
      }, { calls }),
      postAdapter('rss', 'news', () => rssItems()),
    ],
  })
  const fk = await flaky.radar.ready
  await fk.collector.pollOnce()
  const g = fk.collector.statuses().find((s) => s.adapterId === 'gdelt')!
  ok(g.status === 'gangguan' && !!g.error && fk.collector.statuses().find((s) => s.adapterId === 'rss')!.status === 'ok', 'one source fails → its row gangguan, the other ok')
  ok(!fk.store.dumpAll().includes('SECRET'), 'keys are redacted from stored error messages')
  const n0 = calls.n
  const fj = (await (await postJson(flaky.app, '/api/radar/search', { keywords: ['banjir'], region: 'bojonegoro' }, auth())).json()) as { streamUrl: string }
  const fev = parseSSE(await (await flaky.app.request(fj.streamUrl, { headers: auth() })).text())
  ok(calls.n === n0 && fev.some((e) => e.event === 'source_status' && (e.data.status as { adapterId: string }).adapterId === 'gdelt'), 'a rate-limited source in backoff is not called by a search, but reported')
  ok((fev.at(-1)!.data as { reason: string }).reason === 'complete', 'job completes with the healthy source')
  flaky.radar.close()

  const allFail = rig({}, { adapters: [postAdapter('rss', 'news', () => { throw Object.assign(new Error('x'), { code: 'http', status: 500 }) })] })
  const af = (await (await postJson(allFail.app, '/api/radar/search', { keywords: ['banjir'], region: 'bojonegoro' }, auth())).json()) as { streamUrl: string }
  const afe = parseSSE(await (await allFail.app.request(af.streamUrl, { headers: auth() })).text())
  ok((afe.at(-1)!.data as { reason: string; counts: { failedSources: number } }).reason === 'all-failed', 'every source fails → done reason all-failed')
  allFail.radar.close()
  r.radar.close()
}

section('honest status before the first call; paid sources not polled in the background')
{
  const fresh = rig({}, { withBrave: true })
  const fk = await fresh.radar.ready
  const st = fk.collector.statuses()
  const liveRows = st.filter((x) => x.availability === 'live-tanpa-key' || x.availability === 'live-dengan-key')
  ok(liveRows.length >= 3 && liveRows.every((x) => x.status === 'menunggu' && !x.error), 'a live source never called yet is "menunggu", not "gangguan" (no error)', liveRows.map((x) => [x.adapterId, x.status]))
  ok(st.find((x) => x.adapterId === 'threads')?.status === 'mati', 'a source that is not live stays "mati" with its reason')
  fk.collector.start({ initialDelayMs: () => 0 })
  for (let i = 0; i < 50 && fresh.calls.rss!.n === 0; i++) await new Promise((r) => setTimeout(r, 10))
  await new Promise((r) => setTimeout(r, 30))
  fk.collector.stop()
  ok(fresh.calls.rss!.n > 0 && fresh.calls.brave!.n === 0, 'background polling calls the free source but not the paid one (RADAR_POLL_PAID off)', { rss: fresh.calls.rss!.n, brave: fresh.calls.brave!.n })
  fresh.radar.close()
  const paid = rig({ RADAR_POLL_PAID: '1' }, { withBrave: true })
  const pk = await paid.radar.ready
  pk.collector.start({ initialDelayMs: () => 0 })
  for (let i = 0; i < 50 && paid.calls.brave!.n === 0; i++) await new Promise((r) => setTimeout(r, 10))
  pk.collector.stop()
  ok(paid.calls.brave!.n > 0, 'RADAR_POLL_PAID=1: the paid source is polled too')
  paid.radar.close()
}

section('wire version parity (server ↔ browser mirror)')
{
  const server = readFileSync(path.join(here, '../src/collect/types.ts'), 'utf8')
  const browser = readFileSync(path.join(here, '../../../src/demos/radar-isu/live/types.ts'), 'utf8')
  const ver = (s: string) => s.match(/export type RadarWireVersion = (\d+)/)?.[1]
  const ids = (s: string) => {
    const out: string[] = []
    for (const l of s.slice(s.indexOf('export type AdapterId =')).split(/\r?\n/).slice(1)) {
      const m = l.match(/^\s*\|\s*'([a-z-]+)'\s*$/)
      if (!m) break
      out.push(m[1]!)
    }
    return out.join(',')
  }
  ok(ver(server) === '1' && ver(server) === ver(browser), 'RadarWireVersion equal in both files', [ver(server), ver(browser)])
  ok(ids(server).split(',').length === 14 && ids(server) === ids(browser), 'AdapterId list equal in both files', [ids(server), ids(browser)])
}

R.radar.close()
console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
