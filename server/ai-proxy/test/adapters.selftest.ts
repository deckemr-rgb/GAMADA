/**
 * adapters.selftest.ts — contract tests of the Radar Isu source adapters (lane B, docs/build/tahap12-contract.md
 * §4.1, §5, §8). No network: every request is answered by fixtureFetch(test/fixtures) or a local stub, and the
 * clock is frozen at the fixtures' reference time. The fixtures are synthetic replicas of each source's wire format and
 * belong to the fictional outlets of MOCK_CATALOG (no recording of publisher content). Run: npx tsx test/adapters.selftest.ts
 */
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { AdapterContext, AdapterId, FetchLike, NormalizedFactCheck, NormalizedPost, PostAdapter, FactCheckAdapter, SearchQuery, SourceAdapter } from '../src/collect/types.js'
import { ADAPTER_IDS, AdapterError, FIXTURE_RECORDED_AT, MOCK_CATALOG, createAdapters, fixtureFetch, mockEnv, verdictOf } from '../src/collect/adapters/index.js'
import { FACT_FEEDS, FEEDS } from '../src/collect/adapters/feeds.js'
import { parseFeed, parseXml } from '../src/collect/adapters/xml.js'
import { clip, guessLang, isoWib, maskHandles, parseDate, stripHtml } from '../src/collect/adapters/util.js'
import { splitLabel } from '../src/collect/adapters/verdict.js'
import { readText } from '../src/collect/adapters/base.js'
import { shiftDates } from '../src/collect/adapters/mock.js'
import { gdeltQuery, gdeltTimespan } from '../src/collect/adapters/gdelt.js'
import { createYoutubeAdapter } from '../src/collect/adapters/youtube.js'
import { createRssAdapter } from '../src/collect/adapters/rss.js'
import { maskRedditUsers } from '../src/collect/adapters/reddit.js'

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
async function throwsCode(p: Promise<unknown>, code: string): Promise<AdapterError | null> {
  try {
    await p
    return null
  } catch (e) {
    return e instanceof AdapterError && e.code === code ? e : null
  }
}

const here = path.dirname(fileURLToPath(import.meta.url))
const FIX = path.join(here, 'fixtures')
const HANDLES: string[] = (JSON.parse(readFileSync(path.join(FIX, 'handles.json'), 'utf8')) as { handles: string[] }).handles
const NOW = FIXTURE_RECORDED_AT
const DAY = 86_400_000
const SALT = 'adapters-selftest-salt'

const pseudonym = (platform: string, handle: string) =>
  `warga-${parseInt(createHmac('sha256', SALT).update(`${platform}|${handle}`).digest('hex').slice(0, 10), 16).toString(36).padStart(6, '0').slice(0, 6)}`

interface Spy {
  urls: string[]
  inits: (Parameters<FetchLike>[1] | undefined)[]
  reserved: { usd: number; units: number | undefined }[]
  logs: string[]
}
function makeCtx(fetch: FetchLike, opts: { allowSpend?: boolean; env?: Record<string, string> } = {}): { ctx: AdapterContext; spy: Spy } {
  const spy: Spy = { urls: [], inits: [], reserved: [], logs: [] }
  const ctx: AdapterContext = {
    fetch: (u, i) => {
      spy.urls.push(u)
      spy.inits.push(i)
      return fetch(u, i)
    },
    signal: new AbortController().signal,
    env: opts.env ?? {},
    now: () => NOW,
    pseudonym,
    reserve: (usd, units) => {
      spy.reserved.push({ usd, units })
      return opts.allowSpend !== false
    },
    log: (m) => {
      spy.logs.push(m)
    },
  }
  return { ctx, spy }
}

const KEYWORDS = ['banjir', 'tanggul', 'jalan rusak', 'air bersih', 'beras', 'migas', 'Bengawan Solo', 'Bojonegoro']
const PLACES = ['Bojonegoro', 'Kanor', 'Kalitidu', 'Baureno', 'Bengawan Solo']
function query(over: Partial<SearchQuery> = {}): SearchQuery {
  const keywords = over.keywords ?? KEYWORDS
  return {
    region: 'bojonegoro',
    keywords,
    placeTerms: PLACES,
    terms: keywords.map((k) => ({ keyword: k, q: `"${k}" (Bojonegoro OR Kanor OR Kalitidu)` })),
    since: isoWib(NOW - 90 * DAY),
    limit: 50,
    ...over,
  }
}
const SOCIAL_ENV: Record<string, string> = {
  ...mockEnv(),
  THREADS_ACCESS_TOKEN: 'tok-threads-secret',
  THREADS_APPROVED: '1',
  INSTAGRAM_ACCESS_TOKEN: 'tok-ig-secret',
  INSTAGRAM_USER_ID: '1789',
  INSTAGRAM_APPROVED: '1',
  FACEBOOK_ACCESS_TOKEN: 'tok-fb-secret',
  FACEBOOK_APPROVED: '1',
  FACEBOOK_PAGE_IDS: '100000000000001',
  REDDIT_CLIENT_ID: 'reddit-id-secret',
  REDDIT_CLIENT_SECRET: 'reddit-secret-secret',
  REDDIT_APPROVED: '1',
  X_BEARER_TOKEN: 'tok-x-secret',
  X_ENABLED: '1',
  APIFY_TOKEN: 'tok-apify-secret',
  APIFY_OWNER_APPROVED: '1',
}
const SECRETS = ['mock-key', 'tok-threads-secret', 'tok-ig-secret', 'tok-fb-secret', 'reddit-id-secret', 'reddit-secret-secret', 'tok-x-secret', 'tok-apify-secret']
const byId = (list: SourceAdapter[], id: AdapterId) => list.find((a) => a.id === id)!
const asPost = (a: SourceAdapter) => a as PostAdapter
const asFact = (a: SourceAdapter) => a as FactCheckAdapter
const ISO_OFF = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/
/** the fixtures' fictional outlets (MOCK_CATALOG): the twin of the real headline-only outlet, and the name lookups */
const CAT = MOCK_CATALOG
const NO_SNIPPET = CAT.noSnippetDomains
const pubOf = (id: string) => CAT.feeds.find((f) => f.id === id)!.publisher
const factPubOf = (id: string) => CAT.factFeeds.find((f) => f.id === id)!.publisher

/** contract §5 invariants of a list of posts */
function checkPosts(name: string, posts: NormalizedPost[], adapterId: AdapterId): void {
  const bad: string[] = []
  const blob = JSON.stringify(posts)
  for (const p of posts) {
    if (!/^LV-[0-9a-z]+$/.test(p.id)) bad.push(`id ${p.id}`)
    if (p.adapterId !== adapterId) bad.push(`adapterId ${p.adapterId}`)
    const kind = p.platform === 'news' || p.platform === 'web' ? 'berita' : p.platform === 'forum' ? 'forum' : 'sosmed'
    if (p.kind !== kind) bad.push(`kind ${p.kind}`)
    if (!/^https:\/\//.test(p.url)) bad.push(`url ${p.url}`)
    if (p.title !== null && (p.title.length > 200 || /<[a-z/]/i.test(p.title))) bad.push(`title ${p.title}`)
    if (p.snippet.length > 280 || /<[a-z/]/i.test(p.snippet)) bad.push(`snippet ${p.snippet.slice(0, 40)}`)
    if (!ISO_OFF.test(p.publishedAt) || !ISO_OFF.test(p.collectedAt)) bad.push('iso')
    if (Date.parse(p.collectedAt) < Date.parse(p.publishedAt)) bad.push('collectedAt < publishedAt')
    if (!(p.reach > 0)) bad.push('reach')
    if (!p.matchedKeyword) bad.push('matchedKeyword')
    if (p.region !== 'bojonegoro') bad.push('region')
    if (p.officialThumbUrl && (p.platform !== 'youtube' || !p.officialThumbUrl.startsWith('https://i.ytimg.com/'))) bad.push('officialThumbUrl')
    if (!['video', 'photo', 'article', 'text'].includes(p.thumbnail.kind) || p.thumbnail.hue < 0 || p.thumbnail.hue > 359) bad.push('thumbnail')
    if (p.publisherKind === 'warga') {
      if (!/^warga-[0-9a-z]{6}$/.test(p.publisher)) bad.push(`warga publisher ${p.publisher}`)
      if (/\/@|\/u\/|\/user\//.test(p.url)) bad.push(`account segment in url ${p.url}`)
    }
    // no unmasked @handle (masked form keeps '***')
    for (const m of `${p.title ?? ''} ${p.snippet}`.matchAll(/@([A-Za-z0-9_.]+)(\*{3})?/g)) if (!m[2]) bad.push(`unmasked ${m[0]}`)
    if (NO_SNIPPET.some((d) => p.url.includes(d)) && p.snippet !== '') bad.push('headline-only outlet: snippet must be empty')
  }
  for (const h of HANDLES) if (blob.toLowerCase().includes(h.toLowerCase())) bad.push(`raw handle "${h}" in output`)
  ok(bad.length === 0, `${name}: ${posts.length} posts satisfy the §5 invariants`, bad.slice(0, 5))
}

/* ================================================================== */
section('xml reader')
{
  const rss = parseFeed(readFileSync(path.join(FIX, 'rss/bojonegoro-b.xml'), 'utf8'))
  ok(rss.format === 'rss' && rss.items.length === 6 && rss.items.every((i) => i.title && i.link.startsWith('https://')), 'RSS 2.0 fixture: 6 items with title + link')
  const atom = parseFeed(`<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom" xml:lang="id"><title>T</title>
    <entry><title type="html">Banjir &amp;amp; jalan</title><link rel="alternate" href="https://a.example/1"/><summary>Ringkas &lt;b&gt;tebal&lt;/b&gt;</summary><content>FULL TEXT</content><updated>2026-11-20T10:00:00Z</updated></entry></feed>`)
  ok(atom.format === 'atom' && atom.items[0]?.link === 'https://a.example/1' && atom.items[0]?.published === '2026-11-20T10:00:00Z' && atom.language === 'id', 'Atom: link href, date, xml:lang')
  ok(atom.items[0]?.description.includes('Ringkas') && !atom.items[0]?.description.includes('FULL TEXT'), 'Atom: summary read, <content> (full text) never read')
  const rdf = parseFeed(`<rdf:RDF xmlns:rdf="r" xmlns="http://purl.org/rss/1.0/" xmlns:dc="d"><channel><title>R</title></channel><item><title>Satu</title><link>https://r.example/1</link><dc:date>2026-11-20T01:00:00+07:00</dc:date></item></rdf:RDF>`)
  ok(rdf.format === 'rdf' && rdf.items.length === 1 && rdf.items[0]?.published === '2026-11-20T01:00:00+07:00', 'RSS 1.0 (RDF): items beside <channel>, dc:date')
  const enc = parseFeed(`<rss><channel><item><title><![CDATA[A & B <i>x</i>]]></title><link>https://e.example/</link><description>no</description><content:encoded><![CDATA[FULL ARTICLE]]></content:encoded></item></channel></rss>`)
  ok(enc.items[0]?.title === 'A & B <i>x</i>' && enc.items[0]?.description === 'no', 'CDATA kept raw; content:encoded ignored')
  let threw = false
  try {
    parseFeed('<!doctype html><html><body>Not found</body></html>')
  } catch {
    threw = true
  }
  ok(threw, 'an HTML page is not a feed')
  const bad = parseXml('<a><b>x</c></b><d attr="1>2">y</a>')
  ok(bad.children[0]?.children.length === 2 && bad.children[0]?.children[1]?.attrs.attr === '1>2', 'malformed markup tolerated (stray close tag, ">" inside attribute)')
}

section('text helpers')
{
  ok(parseDate('Sat, 21 Nov 2026 06:48:01 +0700') === Date.parse('2026-11-21T06:48:01+07:00'), 'RFC 822 with offset')
  ok(parseDate('Fri, 20 Nov 2026 14:00:00 WIB') === Date.parse('2026-11-20T14:00:00+07:00'), 'RFC 822 with WIB')
  ok(parseDate('2026-11-21T03:12:45+0000') === Date.parse('2026-11-21T03:12:45Z'), 'ISO with +0000')
  ok(parseDate('2026-11-20T08:00:00') === Date.parse('2026-11-20T08:00:00Z'), 'ISO without zone = UTC')
  ok(parseDate('20261121T013000Z') === Date.parse('2026-11-21T01:30:00Z'), 'GDELT seendate')
  ok(parseDate(1763670000) === 1763670000000 && parseDate('kemarin') === null, 'epoch seconds; unreadable → null')
  ok(isoWib(Date.parse('2026-11-20T23:30:00Z')) === '2026-11-21T06:30:00+07:00', 'isoWib')
  const long = 'kata '.repeat(100)
  ok(clip(long, 280).length <= 280 && clip(long, 280).endsWith('…'), 'clip ≤ max with ellipsis')
  ok(maskHandles('cek @warga.kali88 dan @ab, email a@b.co') === 'cek @wa***88 dan @a***, email a@b.co', 'maskHandles (not e-mail addresses)', maskHandles('cek @warga.kali88 dan @ab, email a@b.co'))
  ok(maskHandles('halo @pemkab', (h) => h === 'pemkab') === 'halo @pemkab', 'allowlisted handle kept')
  ok(maskRedditUsers('tanya ke u/bjn_lurker_mock ya') === 'tanya ke u/bj*** ya' && !maskRedditUsers('/r/indonesia').includes('***'), 'Reddit u/name masked')
  ok(stripHtml('<p>Isi &amp;quot;kutip&amp;quot;</p><p>The post <a href="x">Judul</a> appeared first on Kaba Nagari Contoh.</p>') === 'Isi "kutip"', 'stripHtml: double-escaped entities, WordPress footer removed', stripHtml('<p>Isi &amp;quot;kutip&amp;quot;</p><p>The post <a href="x">Judul</a> appeared first on Kaba Nagari Contoh.</p>'))
  ok(stripHtml('a<script>alert(1)</script>b') === 'a b', 'stripHtml drops scripts')
  ok(guessLang('The flood in the city is getting worse for the residents') === 'en', 'lang en')
  ok(guessLang('Banyune wis tekan omah, ora iso metu, piye iki') === 'jv', 'lang jv')
  ok(guessLang('Abdi teu terang naon nu kajadian di dieu, kumaha atuh') === 'su', 'lang su')
  ok(guessLang('Awak indak tau baa caronyo, urang sadang di jalan') === 'min', 'lang min')
  ok(guessLang('Warga mengeluhkan jalan yang rusak di desa') === 'id' && guessLang('x', 'en-US') === 'en', 'lang id; hint wins')
}

section('fact-check verdict mapping (organisation label, never the AI)')
{
  const table: [string, string][] = [
    ['SALAH', 'salah'], ['Hoaks', 'salah'], ['HOAX', 'salah'], ['Fitnah', 'salah'], ['Penipuan', 'salah'], ['Keliru', 'salah'], ['False', 'salah'], ['Tidak Benar', 'salah'],
    ['DISINFORMASI', 'menyesatkan'], ['Misinformasi', 'menyesatkan'], ['Menyesatkan', 'menyesatkan'], ['Misleading', 'menyesatkan'], ['Satire', 'menyesatkan'],
    ['Sebagian benar', 'sebagian-benar'], ['Partly false', 'sebagian-benar'], ['BENAR', 'benar'], ['Fakta', 'benar'], ['True', 'benar'],
    ['Unproven', 'belum-terbukti'], ['', 'belum-terbukti'],
  ]
  const wrong = table.filter(([l, v]) => verdictOf(l) !== v)
  ok(wrong.length === 0, `verdictOf: ${table.length} labels`, wrong)
  const s1 = splitLabel('[SALAH] Foto Kereta Terguling di Perlintasan Tengah Kota')
  const s2 = splitLabel('Keliru, Video Presiden Minta Gubernur Jadi Wakil Presiden')
  const s3 = splitLabel('Cek Fakta: Tidak Benar Video Gubernur Gabung Partai Baru')
  const s4 = splitLabel('Salah satu jembatan di Kanor diperbaiki')
  ok(s1.label === 'SALAH' && s1.claim.startsWith('Foto'), 'splitLabel [SALAH]')
  ok(s2.label === 'Keliru' && s2.claim.startsWith('Video'), 'splitLabel "Keliru, …"')
  ok(s3.label === 'Tidak Benar' && s3.claim.startsWith('Video'), 'splitLabel "Cek Fakta: Tidak Benar …"')
  ok(s4.label === '', '"Salah satu …" is not a label')
}

section('registry, availability and status per env')
{
  const typesSrc = readFileSync(path.join(here, '../src/collect/types.ts'), 'utf8')
  const union = typesSrc.match(/export type AdapterId =([\s\S]*?)\n\n/)?.[1] ?? ''
  const declared = [...union.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]).sort()
  ok(JSON.stringify(declared) === JSON.stringify([...ADAPTER_IDS].sort()), 'ADAPTER_IDS = the AdapterId union of types.ts', declared)
  const none = createAdapters({}, { now: () => NOW })
  ok(none.length === 14 && none.map((a) => a.id).join() === ADAPTER_IDS.join(), 'createAdapters: 14 adapters in table order')
  const avail = Object.fromEntries(none.map((a) => [a.id, a.status().availability]))
  const expectNone: Record<string, string> = {
    rss: 'live-tanpa-key', gdelt: 'live-tanpa-key', 'factcheck-rss': 'live-tanpa-key',
    'factcheck-google': 'belum-live', youtube: 'belum-live', brave: 'belum-live',
    threads: 'belum-live', instagram: 'belum-live', facebook: 'belum-live', reddit: 'belum-live',
    x: 'mati', apify: 'mati', tiktok: 'tidak-tersedia', 'google-news': 'mati',
  }
  ok(Object.entries(expectNone).every(([k, v]) => avail[k] === v), 'no env: keyless live, key-gated belum-live, X/Apify/Google News mati, TikTok tidak-tersedia', avail)
  const notLive = none.filter((a) => !a.status().availability.startsWith('live'))
  ok(notLive.every((a) => a.status().health === 'mati' && a.status().reason?.id && a.status().reason?.en), 'every non-live source: health mati + reason ID/EN (invariant 9)')
  ok(none.filter((a) => a.status().availability.startsWith('live')).every((a) => a.status().reason === undefined && a.status().health === 'ok' && a.status().lastOkAt === null), 'live sources before the first call: ok, no reason, lastOkAt null')
  ok(byId(none, 'threads').status().reason?.id.includes('threads_keyword_search') === true, 'Threads reason names the App Review permission')
  ok(byId(none, 'tiktok').status().reason?.en.includes('Research API') === true && byId(none, 'tiktok').status().alternative !== undefined, 'TikTok reason + alternative')
  const all = createAdapters(SOCIAL_ENV, { now: () => NOW })
  ok(all.filter((a) => !['tiktok', 'google-news', 'rss', 'gdelt', 'factcheck-rss'].includes(a.id)).every((a) => a.status().availability === 'live-dengan-key'), 'with keys + approvals: key-gated sources live-dengan-key')
  const xTokenOnly = createAdapters({ X_BEARER_TOKEN: 't' }).find((a) => a.id === 'x')!.status()
  const xFlagOnly = createAdapters({ X_ENABLED: '1' }).find((a) => a.id === 'x')!.status()
  ok(xTokenOnly.availability === 'mati' && xFlagOnly.availability === 'belum-live' && xFlagOnly.reason?.id.includes('X_BEARER_TOKEN') === true, 'X: token without X_ENABLED stays mati; X_ENABLED without token is belum-live naming the env')
  const apifyTokenOnly = createAdapters({ APIFY_TOKEN: 't' }).find((a) => a.id === 'apify')!.status()
  ok(apifyTokenOnly.availability === 'mati' && apifyTokenOnly.reason?.id.includes('persetujuan tertulis') === true, 'Apify: token without APIFY_OWNER_APPROVED stays mati')
  const thrNoFlag = createAdapters({ THREADS_ACCESS_TOKEN: 't' }).find((a) => a.id === 'threads')!.status()
  ok(thrNoFlag.availability === 'belum-live', 'Threads: token without approval flag stays belum-live')
  const ytEmpty = createAdapters({ YOUTUBE_API_KEY: '   ' }).find((a) => a.id === 'youtube')!.status()
  ok(ytEmpty.availability === 'belum-live', 'a whitespace-only key is not a key')
  const spec = (id: AdapterId) => byId(none, id)
  ok(
    spec('rss').pollEveryMs === 300_000 && spec('gdelt').pollEveryMs === 900_000 && spec('factcheck-rss').pollEveryMs === 1_800_000 && spec('youtube').pollEveryMs === 1_800_000 && spec('brave').pollEveryMs === 3_600_000 && spec('threads').pollEveryMs === 900_000 && spec('x').pollEveryMs === 900_000,
    'poll intervals as contract §4.1',
  )
  ok(spec('gdelt').minIntervalMs === 6000 && spec('rss').typicalMs === 600 && spec('gdelt').typicalMs === 15000 && spec('youtube').typicalMs === 700 && spec('brave').typicalMs === 900 && spec('threads').typicalMs === 1200, 'GDELT spacing 6 s; typical latencies')
  ok(spec('brave').costUsd === 0.005 && spec('brave').costUnit === 'call' && spec('x').costUsd === 0.005 && spec('x').costUnit === 'item' && spec('apify').costUsd === 0.0017 && spec('rss').costUsd === 0, 'costs: Brave $0.005/call, X $0.005/item, Apify $0.0017/item, rest $0')
  ok(spec('brave').storage === 'transient' && none.filter((a) => a.id !== 'brave').every((a) => a.storage === 'persist'), 'Brave transient, the rest persist')
}

section('not-ready adapters never touch the network')
{
  const { ctx, spy } = makeCtx(fixtureFetch(FIX))
  const list = createAdapters({}, { now: () => NOW })
  const notReady = list.filter((a) => !a.status().availability.startsWith('live'))
  const results: string[] = []
  for (const a of notReady) {
    try {
      if (a.kind === 'post') await a.search(query(), ctx)
      else await a.lookup(query(), ctx)
      results.push(`${a.id}:no-throw`)
    } catch (e) {
      results.push(`${a.id}:${e instanceof AdapterError ? e.code : 'other'}`)
    }
  }
  ok(spy.urls.length === 0, `${notReady.length} not-ready adapters made 0 requests`, spy.urls)
  ok(results.every((r) => /:(not-configured|not-approved)$/.test(r)), 'each throws not-configured / not-approved', results)
  ok(results.includes('threads:not-approved') && results.includes('x:not-approved') && results.includes('youtube:not-configured') && results.includes('tiktok:not-configured'), 'missing approval → not-approved; missing key / fixed state → not-configured', results)
  ok(notReady.every((a) => a.status().lastAttemptAt === null), 'a refused call is not counted as an attempt')
}

section('adapters on fixtures (frozen clock, no network)')
const outputs: unknown[] = []
{
  const { ctx, spy } = makeCtx(fixtureFetch(FIX), { env: SOCIAL_ENV })
  const list = createAdapters(SOCIAL_ENV, { now: () => NOW, sleep: async () => {}, catalog: CAT })

  const rss = await asPost(byId(list, 'rss')).search(query(), ctx)
  outputs.push(rss)
  checkPosts('rss', rss, 'rss')
  ok(rss.length >= 8, `rss: Bojonegoro posts from local feeds (${rss.length})`)
  ok(rss.every((p) => p.publisherKind === 'media' && p.platform === 'news' && p.reachEstimated), 'rss: media, news, estimated reach')
  const headlineOnly = rss.filter((p) => NO_SNIPPET.some((d) => p.url.includes(d)))
  ok(headlineOnly.length > 0 && headlineOnly.every((p) => p.snippet === '' && p.aiOptOut && p.title), 'rss: headline-only outlet (twin of the real one): headline + link only, aiOptOut')
  const local = rss.filter((p) => p.publisher === pubOf('bojonegoro-b'))
  ok(local.length > 0 && local.every((p) => p.snippet.length > 0 && !p.aiOptOut && p.reach === 2000), 'rss: local outlet keeps a snippet, reach 2 000')
  const national = rss.filter((p) => CAT.feeds.find((f) => f.publisher === p.publisher)?.scope === 'national')
  ok(national.every((p) => /bojonegoro|kanor|kalitidu|baureno|bengawan/i.test(`${p.title} ${p.snippet}`)), 'rss: national items count only when they name the region / a place')
  const provinceOk = rss.filter((p) => p.publisher === pubOf('jatim-b'))
  ok(provinceOk.length === 0, 'rss: provincial desk items without a Bojonegoro place are left out')
  ok(rss.every((p, i) => i === 0 || Date.parse(rss[i - 1]!.publishedAt) >= Date.parse(p.publishedAt)), 'rss: newest first')
  ok(new Set(rss.map((p) => p.id)).size === rss.length, 'rss: one post per url')
  const recent = await asPost(byId(list, 'rss')).search(query({ since: isoWib(NOW - DAY) }), ctx)
  ok(recent.every((p) => Date.parse(p.publishedAt) >= NOW - DAY) && recent.length < rss.length, `rss: the since window filters (${recent.length} in 24 h)`)
  const bandung = await asPost(byId(list, 'rss')).search(query({ region: 'bandung', keywords: ['banjir', 'hujan', 'Bandung'], placeTerms: ['Bandung', 'Coblong'], terms: [] }), ctx)
  ok(bandung.length > 0 && bandung.every((p) => p.region === 'bandung' && /bandung|coblong/i.test(`${p.title} ${p.snippet}`)), `rss: Bandung reads its own feeds (${bandung.length})`)

  const gdelt = await asPost(byId(list, 'gdelt')).search(query(), ctx)
  outputs.push(gdelt)
  checkPosts('gdelt', gdelt, 'gdelt')
  ok(gdelt.length === 3 && gdelt.every((p) => p.snippet === ''), 'gdelt: 3 Indonesian articles (Malay dropped), no snippet (ArtList has none)')
  ok(gdelt.find((p) => p.url.includes('kantorberita-contoh.example'))?.aiOptOut === true && gdelt.find((p) => p.url.includes('suaraledok.example'))?.publisher === pubOf('bojonegoro-c'), 'gdelt: domain → outlet name, AI opt-out outlet flagged')

  const fcr = await asFact(byId(list, 'factcheck-rss')).lookup(query(), ctx)
  outputs.push(fcr)
  checkFacts('factcheck-rss', fcr)
  ok(fcr.length >= 15 && fcr.every((f) => f.publishedAt === null && f.adapterId === 'factcheck-rss'), `factcheck-rss: ${fcr.length} checks from both feeds, no dates`)
  const fcA = fcr.filter((f) => f.publisher === factPubOf('pemeriksa-a'))
  ok(fcA.length > 0 && fcA.every((f) => f.verdict === 'salah' && f.ratingText === 'SALAH' && f.claimText !== null && !f.claimText.startsWith('[')), 'factcheck-rss: "[SALAH] …" → salah, claim without the label')
  ok(fcr.some((f) => f.publisher === factPubOf('pemeriksa-b') && f.ratingText === 'Keliru' && f.verdict === 'salah'), 'factcheck-rss: "Keliru, …" from the second feed')
  ok(fcr.every((f) => f.url.startsWith('https://')), 'factcheck-rss: links forced to https')

  const fcg = await asFact(byId(list, 'factcheck-google')).lookup(query({ keywords: ['tanggul'] }), ctx)
  outputs.push(fcg)
  checkFacts('factcheck-google', fcg)
  ok(fcg.length === 3 && fcg.map((f) => f.verdict).join() === 'salah,sebagian-benar,menyesatkan', 'factcheck-google: textualRating → verdict', fcg.map((f) => f.verdict))
  ok(fcg[0]?.claimText === 'Tanggul Bengawan Solo di Kanor jebol malam ini' && fcg[2]?.url.startsWith('https://') && fcg[2]?.lang === 'en', 'factcheck-google: claim text, https, language')

  const ytAdapter = byId(list, 'youtube')
  const yt = await asPost(ytAdapter).search(query(), ctx)
  outputs.push(yt)
  checkPosts('youtube', yt, 'youtube')
  ok(yt.length === 2, 'youtube: upcoming broadcast dropped')
  const v1 = yt.find((p) => p.url.endsWith('zzMockBjn01'))
  ok(v1?.engagement?.views === 18234 && v1.reach === 18234 && !v1.reachEstimated && v1.durationSec === 253 && v1.thumbnail.kind === 'video' && v1.thumbnail.durationSec === 253, 'youtube: counts as the API gives them, duration')
  ok(v1?.officialThumbUrl === 'https://i.ytimg.com/vi/zzMockBjn01/mqdefault.jpg' && v1.title?.includes("'malam ini'") === true, 'youtube: official thumbnail as a link; entities decoded')
  ok(v1?.snippet.includes('@wa***88') === true && v1.publisherKind === 'warga', 'youtube: channel pseudonymised, @handle masked')
  ok(yt.find((p) => p.url.endsWith('zzMockBjn02'))?.lang === 'jv', 'youtube: API language hint')
  ok(ytAdapter.status().quotaLeft === 99 && ytAdapter.status().health === 'ok' && ytAdapter.status().count === 2, 'youtube: search quota 99 left, count 2')

  const brave = await asPost(byId(list, 'brave')).search(query({ terms: [{ keyword: 'banjir', q: '"banjir" Bojonegoro' }] }), ctx)
  outputs.push(brave)
  checkPosts('brave', brave, 'brave')
  ok(brave.length === 2 && !brave.some((p) => /facebook|blogspot|news\.example/.test(p.url)), 'brave: social, personal-blog and off-region results dropped')
  ok(brave.find((p) => p.url.includes('kantorberita-contoh.example'))?.snippet === '' && brave.find((p) => p.url.includes('suaraledok.example'))?.title?.includes('<strong>') === false, 'brave: headline-only outlet no snippet, <strong> stripped')
  ok(spy.reserved.some((r) => r.usd === 0.005), 'brave: $0.005 reserved before the call')

  const threads = await asPost(byId(list, 'threads')).search(query({ keywords: ['tanggul'] }), ctx)
  outputs.push(threads)
  checkPosts('threads', threads, 'threads')
  ok(threads.length === 2 && threads.every((p) => /^https:\/\/www\.threads\.net\/t\/DMockThr00[12]$/.test(p.url)), 'threads: handle-free /t/<code> links (also from the permalink); off-region and code-less posts dropped', threads.map((p) => p.url))
  ok(threads.some((p) => p.snippet.includes('@mb***')), 'threads: @mention masked')

  const ig = await asPost(byId(list, 'instagram')).search(query({ keywords: ['banjir'] }), ctx)
  outputs.push(ig)
  checkPosts('instagram', ig, 'instagram')
  ok(ig.length === 1 && ig[0]?.url === 'https://www.instagram.com/p/DMockIg0001/' && ig[0]?.thumbnail.kind === 'photo', 'instagram: one regional post, /p/<code>/ link; profile url dropped')

  const fb = await asPost(byId(list, 'facebook')).search(query({ keywords: ['banjir'] }), ctx)
  outputs.push(fb)
  checkPosts('facebook', fb, 'facebook')
  ok(fb.length === 1 && fb[0]?.url === 'https://www.facebook.com/100000000000001_200000000000001' && fb[0]?.engagement?.shares === 41, 'facebook: unlisted Page = citizen, handle-free link; post without a keyword dropped')

  const reddit = await asPost(byId(list, 'reddit')).search(query(), ctx)
  outputs.push(reddit)
  checkPosts('reddit', reddit, 'reddit')
  ok(reddit.length === 1 && reddit[0]?.url === 'https://www.reddit.com/comments/mock1bj/' && reddit[0]?.platform === 'forum' && reddit[0]?.kind === 'forum', 'reddit: NSFW dropped, /comments/<id>/ link, forum')
  ok(reddit[0]?.snippet.includes('u/bj***') === true, 'reddit: u/name masked')
  const tokenCall = spy.inits[spy.urls.findIndex((u) => u.includes('access_token'))]
  ok(tokenCall?.method === 'POST' && tokenCall.headers?.authorization?.startsWith('Basic ') === true, 'reddit: client-credentials token with Basic auth')

  spy.reserved.length = 0
  const x = await asPost(byId(list, 'x')).search(query({ terms: [{ keyword: 'banjir', q: 'banjir Bojonegoro' }] }), ctx)
  outputs.push(x)
  checkPosts('x', x, 'x')
  ok(x.length === 3 && x.every((p) => /^https:\/\/x\.com\/i\/status\/\d+$/.test(p.url)), 'x: handle-free /i/status/<id>')
  const inst = x.find((p) => p.publisherKind === 'terverifikasi')
  ok(inst?.publisher === 'Contoh Akun Instansi (mock)' && x.filter((p) => p.publisherKind === 'warga').length === 2, 'x: government-verified shown in full; paid blue check stays a citizen')
  ok(inst?.reach === 48210 && inst.reachEstimated === false, 'x: impressions as reach')
  ok(spy.reserved.length === 1 && Math.abs(spy.reserved[0]!.usd - 0.005 * 20) < 1e-9, 'x: cost of the maximum item count reserved before the call', spy.reserved)

  spy.reserved.length = 0
  const apify = await asPost(byId(list, 'apify')).search(query({ keywords: ['banjir'] }), ctx)
  outputs.push(apify)
  checkPosts('apify', apify, 'apify')
  ok(apify.length === 1 && apify[0]?.url === 'https://www.tiktok.com/embed/v2/7400000000000000001' && apify[0]?.platform === 'tiktok' && apify[0]?.durationSec === 27, 'apify: embed link without the account, off-region dropped')
  ok(spy.reserved.length === 1 && spy.reserved[0]!.usd > 0, 'apify: cost reserved before the call')

  const leaked = spy.urls.filter((u) => SECRETS.some((s) => u.includes(s)))
  ok(leaked.length === 0, 'keys / tokens never sit in a request url', leaked)
  const hdrs = spy.inits.map((i) => JSON.stringify(i?.headers ?? {}))
  ok(hdrs.some((h) => h.includes('x-goog-api-key')) && hdrs.some((h) => h.includes('x-subscription-token')) && hdrs.some((h) => h.includes('Bearer tok-x-secret')), 'keys travel in headers')
  ok(spy.inits.every((i) => !i?.headers || !Object.keys(i.headers).some((k) => k.toLowerCase() === 'user-agent')), 'adapters never set their own User-Agent (ctx.fetch does)')
  ok(list.filter((a) => a.status().availability.startsWith('live')).every((a) => a.status().health === 'ok' || a.status().health === 'lambat'), 'after successful calls: health ok / lambat')
}

function checkFacts(name: string, list: NormalizedFactCheck[]): void {
  const bad = list.filter((f) => !/^FC-[0-9a-z]+$/.test(f.id) || !f.title || f.title.length > 200 || !/^https:\/\//.test(f.url) || !ISO_OFF.test(f.collectedAt) || (f.publishedAt !== null && !ISO_OFF.test(f.publishedAt)))
  ok(bad.length === 0, `${name}: ${list.length} fact checks well-formed`, bad.slice(0, 2))
}

section('no raw handle anywhere in the outputs')
{
  const blob = JSON.stringify(outputs).toLowerCase()
  const found = HANDLES.filter((h) => blob.includes(h.toLowerCase()))
  ok(found.length === 0, `${HANDLES.length} fixture handles absent from every adapter output`, found)
}

section('synthetic fixtures: fictional twins of the live catalog (spec §7.3)')
{
  const same = (a: (typeof FEEDS)[number], b: (typeof FEEDS)[number]) => a.region === b.region && a.scope === b.scope && a.tier === b.tier && a.aiOptOut === b.aiOptOut && a.snippet === b.snippet && a.domains.length === b.domains.length
  ok(CAT.feeds.length === FEEDS.length && FEEDS.every((f, i) => same(f, CAT.feeds[i]!)) && CAT.factFeeds.length === FACT_FEEDS.length, 'MOCK_CATALOG: one twin per live feed, same region / scope / tier / flags')
  const hosts = [...CAT.feeds, ...CAT.factFeeds].map((f) => new URL(f.url).hostname)
  ok(hosts.every((h) => h.endsWith('.example')) && [...CAT.feeds.flatMap((f) => f.domains), ...CAT.aiOptOutDomains, ...CAT.noSnippetDomains].every((d) => d.endsWith('.example')), 'MOCK_CATALOG: every outlet on a .example domain')
  const blob = JSON.stringify(outputs).toLowerCase()
  const realNames = [...FEEDS.map((f) => f.publisher), ...FACT_FEEDS.map((f) => f.publisher)].map((n) => n.toLowerCase())
  const realHosts = [...FEEDS.flatMap((f) => [new URL(f.url).hostname.replace(/^www\./, ''), ...f.domains]), ...FACT_FEEDS.map((f) => new URL(f.url).hostname)]
  const leaked = [...realNames.filter((n) => blob.includes(`"${n}"`)), ...realHosts.filter((h) => blob.includes(h))]
  ok(outputs.length > 0 && leaked.length === 0, 'no adapter output on the fixtures carries a real outlet name or domain', leaked)
}

section('honest errors')
{
  const respond = (status: number, body = '', headers: Record<string, string> = {}): FetchLike => async () => new Response(body, { status, headers })

  const rss403 = createRssAdapter({}, { now: () => NOW, catalog: CAT })
  const c403 = makeCtx(respond(403, 'Forbidden'))
  ok((await throwsCode(rss403.search(query(), c403.ctx), 'blocked')) !== null, 'rss: every feed 403 → blocked')
  const st = rss403.status()
  ok(st.health === 'gangguan' && st.lastError?.code === 'blocked' && st.lastError.message.id.includes('menolak') && st.lastAttemptAt !== null && st.lastOkAt === null, 'status: gangguan + honest error text (invariant 9)', st)

  const rssPartial = createRssAdapter({}, { now: () => NOW, catalog: CAT })
  const fx = fixtureFetch(FIX)
  const partial = makeCtx(async (u, i) => (u.includes('kabarbengawan.example') ? new Response('down', { status: 503 }) : fx(u, i)))
  const got = await rssPartial.search(query(), partial.ctx)
  ok(got.length > 0 && !got.some((p) => p.publisher === pubOf('bojonegoro-b')) && rssPartial.status().health !== 'gangguan', 'rss: one feed failing keeps the others; the source stays up')
  ok(rssPartial.lastFeedRuns().some((r) => r.feed.id === 'bojonegoro-b' && !r.ok && r.error?.code === 'http'), 'rss: the failed feed is recorded per feed')

  const g = createAdapters({}, { now: () => NOW, sleep: async () => {} }).find((a) => a.id === 'gdelt') as PostAdapter
  const c429 = makeCtx(respond(429, 'Please limit requests to one every 5 seconds'))
  const e429 = await throwsCode(g.search(query(), c429.ctx), 'rate-limited')
  ok(e429?.retryAfterMs === 60_000, 'gdelt: 429 → rate-limited, backoff 60 s')
  const before = c429.spy.urls.length
  const e2 = await throwsCode(g.search(query(), c429.ctx), 'rate-limited')
  ok(e2 !== null && c429.spy.urls.length === before, 'gdelt: a call inside the backoff makes no request')
  ok(g.status().health === 'gangguan' && g.status().lastError?.message.id.includes('dicoba lagi pukul') === true, 'gdelt: health row says when it retries', g.status().lastError)
  const g2 = createAdapters({}, { now: () => NOW }).find((a) => a.id === 'gdelt') as PostAdapter
  ok((await throwsCode(g2.search(query(), makeCtx(respond(200, 'Your search contained a keyword that was too short')).ctx), 'parse')) !== null, 'gdelt: a text error answer → parse')
  ok(gdeltQuery(query({ keywords: ['jalan rusak', 'ab'] }), {}) === '"jalan rusak" (Bojonegoro OR Kanor OR Kalitidu OR Baureno OR "Bengawan Solo")', 'gdelt: keywords ≥ 3 chars OR-ed, scoped by places', gdeltQuery(query({ keywords: ['jalan rusak', 'ab'] }), {}))
  ok(gdeltQuery(query({ langs: ['id'] }), { GDELT_COUNTRY_FILTER: '1' }).endsWith('sourcelang:ind sourcecountry:ID'), 'gdelt: sourcelang / optional sourcecountry filters')
  ok(gdeltTimespan(query({ since: isoWib(NOW - 5 * 60_000) }), NOW) === '15min' && gdeltTimespan(query({ since: isoWib(NOW - DAY) }), NOW) === '24h' && gdeltTimespan(query({ since: isoWib(NOW - 7 * DAY) }), NOW) === '7d', 'gdelt: timespan ≥ 15 min')
  let slept = 0
  const g3 = createAdapters({}, { now: () => NOW, sleep: async (ms) => void (slept += ms), catalog: CAT }).find((a) => a.id === 'gdelt') as PostAdapter
  const cOk = makeCtx(fixtureFetch(FIX))
  await Promise.all([g3.search(query(), cOk.ctx), g3.search(query(), cOk.ctx)])
  ok(slept === 6000 && cOk.spy.urls.length === 2, 'gdelt: two concurrent searches run one after the other, 6 s apart', slept)

  const yt = createYoutubeAdapter(mockEnv(), { now: () => NOW })
  const cq = makeCtx(respond(403, '{"error":{"errors":[{"reason":"quotaExceeded"}]}}'), { env: mockEnv() })
  ok((await throwsCode(yt.search(query(), cq.ctx), 'quota')) !== null && yt.status().lastError?.code === 'quota', 'youtube: 403 quotaExceeded → quota')
  const ytFull = createYoutubeAdapter(mockEnv(), { now: () => NOW })
  const cf = makeCtx(fixtureFetch(FIX))
  for (let i = 0; i < 100; i++) await ytFull.search(query(), cf.ctx)
  const n = cf.spy.urls.length
  ok((await throwsCode(ytFull.search(query(), cf.ctx), 'quota')) !== null && cf.spy.urls.length === n && ytFull.quota().searchCallsLeft === 0, 'youtube: 100 search calls a day, the 101st makes no request')

  const ra = createAdapters(mockEnv(), { now: () => NOW }).find((a) => a.id === 'brave') as PostAdapter
  const e = await throwsCode(ra.search(query(), makeCtx(respond(429, 'slow down', { 'retry-after': '30' })).ctx), 'rate-limited')
  ok(e?.retryAfterMs === 30_000, 'Retry-After header → retryAfterMs')
  const garbage = createAdapters(mockEnv(), { now: () => NOW }).find((a) => a.id === 'brave') as PostAdapter
  ok((await throwsCode(garbage.search(query(), makeCtx(respond(200, '<html>oops</html>')).ctx), 'parse')) !== null, 'brave: non-JSON answer → parse')

  for (const id of ['brave', 'x', 'apify'] as const) {
    const a = createAdapters(SOCIAL_ENV, { now: () => NOW }).find((ad) => ad.id === id) as PostAdapter
    const c = makeCtx(fixtureFetch(FIX), { allowSpend: false })
    const err = await throwsCode(a.search(query(), c.ctx), 'budget')
    ok(err !== null && c.spy.urls.length === 0 && a.status().lastError?.message.id.includes('Batas biaya') === true, `${id}: cost cap reached → budget, no request`)
  }

  const hang: FetchLike = (_u, init) =>
    new Promise((_res, rej) => {
      init?.signal?.addEventListener('abort', () => rej(init.signal?.reason ?? Object.assign(new Error('aborted'), { name: 'AbortError' })))
    })
  const slow = createAdapters({}, { now: () => NOW, timeoutMs: 50 }).find((a) => a.id === 'factcheck-rss') as FactCheckAdapter
  ok((await throwsCode(slow.lookup(query(), makeCtx(hang).ctx), 'timeout')) !== null, 'timeout → timeout')
  const ac = new AbortController()
  const cAbort = makeCtx(hang)
  cAbort.ctx.signal = ac.signal
  const pending = (createAdapters({}, { now: () => NOW }).find((a) => a.id === 'factcheck-rss') as FactCheckAdapter).lookup(query(), cAbort.ctx)
  ac.abort()
  ok((await throwsCode(pending, 'timeout')) !== null, 'the collector aborting a call ends it')
  const netErr = createRssAdapter({}, { now: () => NOW })
  ok((await throwsCode(netErr.search(query(), makeCtx(async () => { throw new TypeError('fetch failed') }).ctx), 'network')) !== null, 'connection failure → network')
}

section('fixtureFetch (mock mode)')
{
  const failing = fixtureFetch(FIX, { fail: ['gdelt'] })
  const twinUrl = CAT.feeds.find((f) => f.id === 'bojonegoro-b')!.url
  ok((await failing('https://api.gdeltproject.org/api/v2/doc/doc?query=x')).status === 503 && (await failing(twinUrl)).status === 200, 'fail: listed adapters answer 503, others 200')
  ok((await fixtureFetch(FIX, { fail: 'all' })(twinUrl)).status === 503, "fail: 'all'")
  // a real (live) feed url answers its fictional twin's synthetic file: the same body as the twin url
  const liveIdx = FEEDS.findIndex((f) => f.id === 'blokbojonegoro')
  const viaLive = await (await fixtureFetch(FIX)(FEEDS[liveIdx]!.url)).text()
  ok(viaLive.length > 0 && viaLive === (await (await fixtureFetch(FIX)(CAT.feeds[liveIdx]!.url)).text()) && viaLive.includes('kabarbengawan.example'), 'a live feed url is answered by its synthetic twin file')
  const viaLiveFc = await fixtureFetch(FIX)(FACT_FEEDS[0]!.url)
  ok(viaLiveFc.status === 200 && (await viaLiveFc.text()).includes('pemeriksa-a.example'), 'a live fact-check feed url is answered by its synthetic twin file')
  ok((await fixtureFetch(FIX)('https://unknown.example/')).status === 404, 'unknown host → 404')
  const later = NOW + 3 * DAY
  const shifted = createRssAdapter({}, { now: () => later, catalog: CAT })
  const cs = makeCtx(fixtureFetch(FIX, { now: () => later }))
  cs.ctx.now = () => later
  const sp = await shifted.search(query({ since: isoWib(later - DAY) }), cs.ctx)
  const plain = await createRssAdapter({}, { now: () => NOW, catalog: CAT }).search(query({ since: isoWib(NOW - DAY) }), makeCtx(fixtureFetch(FIX)).ctx)
  ok(sp.length === plain.length && sp.length > 0, `now: dates shifted with the clock (${sp.length} posts in the last 24 h, as at the reference time)`)
  ok(shiftDates('<pubDate>Sat, 21 Nov 2026 06:48:01 +0700</pubDate>', 3_600_000) === '<pubDate>Sat, 21 Nov 2026 00:48:01 GMT</pubDate>', 'shiftDates RFC 822')
  ok(shiftDates('"seendate": "20261119T141500Z", "t": "2026-11-20T22:14:05Z"', 60_000) === '"seendate": "20261119T141600Z", "t": "2026-11-20T22:15:05Z"', 'shiftDates GDELT + ISO')
  const latin = new Response(new Uint8Array([0x3c, 0x61, 0x3e, 0xe9, 0x3c, 0x2f, 0x61, 0x3e]), { headers: { 'content-type': 'application/xml; charset=ISO-8859-15' } })
  ok((await readText(latin)) === '<a>é</a>', 'readText decodes ISO-8859-15 (one live national feed serves it)')
}

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
