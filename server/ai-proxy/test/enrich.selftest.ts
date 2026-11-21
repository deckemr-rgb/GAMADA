/**
 * enrich.selftest.ts — Radar Isu enrichment + query builder (Tahap 12, lane C). No network, no API key, frozen clock.
 * Run: cd server/ai-proxy && npx tsx test/enrich.selftest.ts
 *
 * Covers (contract §8 lane C): regions.gen.ts up to date; query builder (place terms, no person's name, per-adapter
 * length, watch list, keyword tagging); kecamatanOf never invents; language samples id / jv / su / min / en; schema
 * rejects verdict keys and verdict phrases; mock determinism; no hoax verdict in any result; fact-check matching
 * threshold and window; clustering; buildStory invariants 6 and 7, review hook; aiOptOut sends only the title (spy
 * client); real path with a recorded model answer; invalid output and token cap fall back to the mock; batch queue;
 * parity of the enrichment schema with the browser mirror types (text comparison, like ai:test's structured parity).
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type Anthropic from '@anthropic-ai/sdk'
import type { CostState, FactCheckWire, NormalizedFactCheck, NormalizedPost, PostWire, RegionId } from '../src/collect/types.js'
import { REGIONS, buildQuery, kecamatanOf, matchKeyword, mentionsRegion, placeTermsFor, queryFor, watchList, QUERY_LIMITS } from '../src/collect/query/index.js'
import {
  createEnricher,
  buildStory,
  hoaxLabelOf,
  isPublishable,
  reviewStory,
  toPostWire,
  toFactCheckWire,
  EnrichmentResultSchema,
  ModelBatchSchema,
  FORBIDDEN_KEYS,
  TOPIC_KEYS,
  detectLang,
  matchFactChecks,
  MATCH_THRESHOLD,
  assignStory,
  createClusterIndex,
  MIN_STORY_POSTS,
  MIN_STORY_PUBLISHERS,
} from '../src/collect/enrich/index.js'
import type { EnrichClient, EnrichLedger, StoryReview } from '../src/collect/enrich/index.js'
import { ModelItemSchema, STANCES, SENTIMENTS, POST_LANGS, FACT_VERDICTS, VERDICT_PHRASE } from '../src/collect/enrich/schema.js'
import { LIKELIHOOD_CAP } from '../src/collect/enrich/mock.js'
import { ENRICH_TOOL_NAME } from '../prompts/radar-enrich.js'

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
const repo = path.resolve(here, '../../..')

/* ------------------------------------------------------------------ fixtures (frozen clock) */

const NOW = Date.parse('2026-11-21T12:00:00+07:00')
const iso = (minAgo: number) => new Date(NOW - minAgo * 60_000).toISOString().replace('Z', '+00:00')

let seq = 0
function post(over: Partial<NormalizedPost> & Pick<NormalizedPost, 'title' | 'publisher'>): NormalizedPost {
  seq++
  return {
    id: `LV-t${seq.toString(36)}`,
    adapterId: 'rss',
    platform: 'news',
    kind: 'berita',
    url: `https://news.example/${seq}`,
    publisherKind: 'media',
    snippet: '',
    lang: 'id',
    publishedAt: iso(300 - seq),
    collectedAt: iso(0),
    reach: 8000,
    reachEstimated: true,
    matchedKeyword: 'tanggul',
    region: 'bojonegoro',
    thumbnail: { kind: 'article', motif: 'banjir', hue: 200, seed: seq },
    aiOptOut: false,
    ...over,
  }
}

const FC_DAM: NormalizedFactCheck = {
  id: 'FC-dam1',
  adapterId: 'factcheck-rss',
  publisher: 'Pemeriksa Fakta Contoh A',
  url: 'https://pemeriksa-a.example/fc-dam',
  title: '[SALAH] Video Tanggul Bengawan Solo Jebol di Kalitidu',
  claimText: 'Tanggul Bengawan Solo jebol di Kalitidu',
  verdict: 'salah',
  ratingText: 'SALAH',
  lang: 'id',
  publishedAt: null,
  collectedAt: iso(600),
}
const FC_RICE: NormalizedFactCheck = {
  id: 'FC-rice1',
  adapterId: 'factcheck-rss',
  publisher: 'Pemeriksa Fakta Contoh B',
  url: 'https://pemeriksa-b.example/rice',
  title: '[BENAR] Harga beras medium naik di pasar tradisional',
  claimText: null,
  verdict: 'benar',
  ratingText: 'BENAR',
  lang: 'id',
  publishedAt: iso(60 * 24 * 3),
  collectedAt: iso(60 * 24 * 3),
}
const FC_OLD: NormalizedFactCheck = { ...FC_DAM, id: 'FC-old1', url: 'https://pemeriksa-a.example/old', publishedAt: iso(60 * 24 * 40), collectedAt: iso(60 * 24 * 40) }
const FACTS = [FC_DAM, FC_RICE, FC_OLD]

const ledgerOf = (used = 0, cap = 500_000): EnrichLedger & { booked: number } => {
  const l = {
    booked: 0,
    state(): CostState {
      return { day: '2026-11-21', usdToday: 0, usdCap: 2, braveMonthUsd: 0, braveMonthCap: 10, enrichTokensToday: used + l.booked, enrichTokenCap: cap }
    },
    addEnrichTokens(t: number) {
      l.booked += t
    },
  }
  return l
}
const CFG_MOCK = { apiKey: undefined, baseUrl: undefined, modelFast: 'claude-haiku-5-5', effortFast: 'low' as const, mock: false }
const CFG_LIVE = { ...CFG_MOCK, apiKey: 'test-key-not-real' }

/** a spy client answering with a recorded `record_enrichment` tool call built by `answer` */
function spyClient(answer: (params: Anthropic.MessageCreateParamsNonStreaming) => unknown, usage = { input_tokens: 900, output_tokens: 300 }) {
  const calls: Anthropic.MessageCreateParamsNonStreaming[] = []
  const client: EnrichClient = {
    messages: {
      async create(params) {
        calls.push(params)
        return {
          id: 'msg_test',
          type: 'message',
          role: 'assistant',
          model: params.model,
          stop_reason: 'tool_use',
          stop_sequence: null,
          content: [{ type: 'tool_use', id: 'tu_1', name: ENRICH_TOOL_NAME, input: answer(params) }],
          usage: { cache_creation_input_tokens: 0, cache_read_input_tokens: 0, ...usage },
        } as unknown as Anthropic.Message
      },
    },
  }
  return { client, calls }
}
const userText = (p: Anthropic.MessageCreateParamsNonStreaming): string => {
  const c = p.messages[0]?.content
  return typeof c === 'string' ? c : JSON.stringify(c)
}
const idsIn = (p: Anthropic.MessageCreateParamsNonStreaming): string[] => [...userText(p).matchAll(/<unggahan id="([^"]+)"/g)].map((m) => m[1]!)

async function main() {
  /* ---------------------------------------------------------------- regions.gen.ts */
  section('regions.gen.ts')
  {
    const tool = (await import(pathToFileURL(path.join(repo, 'tools/radar-regions.mjs')).href)) as { renderRegions: (root: string) => string; OUT: string }
    const fresh = tool.renderRegions(repo)
    const committed = readFileSync(path.join(repo, 'server/ai-proxy/src/collect/query/regions.gen.ts'), 'utf8')
    ok(fresh === committed, 'regions.gen.ts is up to date (regenerate and compare)')
    ok((['bojonegoro', 'bandung', 'padang'] as RegionId[]).every((r) => REGIONS[r]?.kecamatan.length > 5), 'three regions with kecamatan')
    const allTerms = Object.values(REGIONS).flatMap((r) => [...r.rivers, ...r.landmarks, ...r.markets, ...r.opd])
    ok(!allTerms.some((t) => /(^|\s)(dr|drs|h|hj|ir|prof)\.?\s/i.test(t) || /sosodoro|hasan sadikin|djamil|rasidin/i.test(t)), 'no person-named place in the search terms')
  }

  /* ---------------------------------------------------------------- query builder */
  section('query builder')
  {
    const q = buildQuery({ region: 'bojonegoro', keywords: ['tanggul jebol', ' Tanggul Jebol ', 'x', 'banjir'], now: NOW })
    ok(q.keywords.length === 2 && q.keywords[0] === 'tanggul jebol', 'keywords trimmed, de-duplicated, too-short dropped', q.keywords)
    ok(q.placeTerms[0] === 'Bojonegoro' && q.placeTerms.includes('Bengawan Solo') && q.placeTerms.includes('Kalitidu'), 'flood keyword pulls the river and flood kecamatan', q.placeTerms)
    ok(q.placeTerms.length <= 12 && new Set(q.placeTerms).size === q.placeTerms.length, '≤ 12 unique place terms')
    ok(q.terms[0]?.keyword === 'tanggul jebol' && q.terms[0].q.startsWith('"tanggul jebol" (Bojonegoro OR "Bengawan Solo"'), 'term syntax "kw" (Region OR "Place" …)', q.terms[0])
    ok(q.since === new Date(NOW - 24 * 3600_000).toISOString(), 'since defaults to now − 24 h')
    for (const a of ['gdelt', 'youtube', 'threads', 'brave'] as const) {
      const qa = queryFor(q, a)
      ok(qa.terms.every((t) => t.q.length <= QUERY_LIMITS[a]!) && qa.terms.every((t) => t.q.startsWith(`"${t.keyword}"`)), `queryFor(${a}) within ${QUERY_LIMITS[a]} chars`)
    }
    ok(queryFor(q, 'rss') === q, 'adapters without a limit get the query unchanged')
    const price = placeTermsFor('bandung', ['harga beras'])
    ok(price.slice(1, 5).every((t) => t.startsWith('Pasar')), 'price keyword pulls markets', price)
    const wl = watchList('padang')
    ok(wl.length >= 12 && wl.length <= 16 && wl.includes('Padang') && wl.includes('Batang Kuranji') && wl.includes('banjir'), 'watch list: issues + region + river', wl)
    ok(matchKeyword('Warga Kalitidu khawatir TANGGUL JEBOL', ['banjir', 'tanggul jebol']) === 'tanggul jebol', 'matchKeyword finds the phrase, case-insensitive')
    ok(matchKeyword('Tanggulangi banjir', ['tanggul']) === null, 'matchKeyword is whole-word')
    ok(mentionsRegion('Debit Bengawan Solo naik', 'bojonegoro') && !mentionsRegion('Debit Citarum naik', 'bojonegoro'), 'mentionsRegion')
  }

  /* ---------------------------------------------------------------- kecamatanOf */
  section('kecamatanOf never invents')
  {
    const cases: [RegionId, string, string | null][] = [
      ['bojonegoro', 'Tanggul di Kalitidu rembes sejak pagi', 'kalitidu'],
      ['bojonegoro', 'Banjir di Bojonegoro meluas', null],
      ['bojonegoro', 'Harga kapas dunia naik', null],
      ['bojonegoro', 'Warga di Kapas mengungsi', 'kapas'],
      ['bojonegoro', 'Kecamatan Sekar diguyur hujan', 'sekar'],
      ['bojonegoro', 'Jalan Padangan rusak', 'padangan'],
      ['bojonegoro', 'Air naik di Trucuk dan Kanor', 'trucuk'],
      ['padang', 'Genangan di Padang Utara surut', 'padang-utara'],
      ['padang', 'Kota Padang diguyur hujan', null],
      ['bandung', 'Banjir cileuncang di Bandung Kidul', 'bandung-kidul'],
      ['bandung', 'Persib menang di kandang', null],
      ['bandung', 'Kalitidu tidak ada di Bandung', null],
    ]
    for (const [r, t, want] of cases) ok(kecamatanOf(r, t) === want, `${r}: "${t}" → ${want}`, kecamatanOf(r, t))
  }

  /* ---------------------------------------------------------------- language */
  section('language detection')
  {
    const samples: [string, string][] = [
      ['id', 'Warga diminta tetap waspada karena debit sungai yang terus naik sejak pagi'],
      ['id', 'Pemkab Bojonegoro siapkan posko banjir di tiga kecamatan'],
      ['jv', 'Banyune wis mlebu omah, dalan ora iso diliwati, piye iki lur'],
      ['jv', 'Kulanuwun, kula badhe lapor menawi tanggul sampun rembes'],
      ['su', 'Punten, abdi bade lapor, cai na parantos asup ka imah, kumaha ieu teh'],
      ['su', 'Hatur nuhun pisan, jalan na teu acan dibenerkeun'],
      ['min', 'Ambo nio malapor, aia alah masuak ka rumah, indak bisa kalua'],
      ['min', 'Baa kaba sanak, banjir iko lah tibo di kampuang awak'],
      ['en', 'Residents say the river has burst its banks and they were told to evacuate'],
      ['en', 'The dam is safe, officials said after the inspection'],
    ]
    for (const [want, t] of samples) {
      const g = detectLang(t)
      ok(g.lang === want && g.confidence > 0 && g.confidence <= 1, `${want}: "${t.slice(0, 40)}…"`, g)
    }
    ok(detectLang('BPBD 2026', 'jv').lang === 'jv', 'no evidence → the adapter hint')
    for (const r of Object.keys(REGIONS) as RegionId[]) {
      // the pack greeting samples are in the region's regional language
      const pack = JSON.parse(readFileSync(path.join(repo, `src/demo-kit/region/packs/${r}/pack.json`), 'utf8')) as { languages: { samples: { greetings: { lang: string; text: string }[] } } }
      const g = pack.languages.samples.greetings
      const hits = g.filter((s) => detectLang(s.text).lang === s.lang).length
      ok(hits >= Math.ceil(g.length * 0.75), `${r}: pack greeting samples detected (${hits}/${g.length})`)
    }
  }

  /* ---------------------------------------------------------------- schema */
  section('schema rejects verdicts')
  {
    const valid = {
      postId: 'LV-abc',
      claim: { id: 'Tanggul jebol', en: 'Embankment burst' },
      stance: 'mendukung',
      sentiment: 'negatif',
      score: -0.5,
      topic: 'banjir',
      hoaxLikelihood: 0.7,
      reasons: [{ id: 'Memakai kata katanya.', en: 'Uses hearsay.' }],
      factCheckMatches: [],
      lang: 'id',
      langConfidence: 0.8,
      kecamatanId: 'kalitidu',
      storyKey: 'tanggul-jebol',
      model: 'mock',
      tokens: 0,
    }
    ok(EnrichmentResultSchema.safeParse(valid).success, 'a valid result parses')
    for (const k of FORBIDDEN_KEYS) ok(!EnrichmentResultSchema.safeParse({ ...valid, [k]: k === 'verdict' ? 'hoaks' : true }).success, `result with "${k}" is refused`)
    const item = { postId: 'LV-abc', claim: null, stance: 'netral', sentiment: 'netral', score: 0, topic: 'umum', hoaxLikelihood: 0.1, reasons: [{ id: 'a', en: 'b' }], lang: 'id', confirmedFactChecks: [] }
    ok(ModelItemSchema.safeParse(item).success, 'a valid model item parses')
    for (const k of FORBIDDEN_KEYS) ok(!ModelItemSchema.safeParse({ ...item, [k]: 'hoaks' }).success, `model item with "${k}" is refused`)
    ok(!ModelItemSchema.safeParse({ ...item, kecamatanId: 'kalitidu' }).success, 'the model cannot set the kecamatan')
    for (const phrase of ['Ini hoaks yang beredar.', 'Kabar ini adalah berita bohong.', 'This is a hoax.', 'Jelas hoaks.']) {
      ok(!ModelItemSchema.safeParse({ ...item, reasons: [{ id: phrase, en: phrase }] }).success, `reason "${phrase}" is refused`)
    }
    ok(ModelItemSchema.safeParse({ ...item, reasons: [{ id: 'Mirip klaim yang sudah diperiksa lembaga cek fakta.', en: 'Resembles a checked claim.' }] }).success, 'a weighing reason is accepted')
    ok(!ModelItemSchema.safeParse({ ...item, topic: 'politik' }).success && !ModelItemSchema.safeParse({ ...item, hoaxLikelihood: 1.2 }).success, 'topic enum and 0..1 range enforced')
    ok(!ModelBatchSchema.safeParse({ items: [item], verdict: 'x' }).success, 'batch is strict too')
  }

  /* ---------------------------------------------------------------- fact-check matching */
  section('fact-check matching')
  {
    const m = matchFactChecks('Tanggul Bengawan Solo di Kalitidu jebol, warga diminta mengungsi', FACTS, NOW)
    ok(m.length === 1 && m[0]!.factCheckId === 'FC-dam1' && m[0]!.similarity >= MATCH_THRESHOLD, 'similar claim matches the recent fact check', m)
    ok(!m.some((x) => x.factCheckId === 'FC-old1'), 'fact checks older than 30 days are not candidates')
    ok(matchFactChecks('Pemkab resmikan jembatan baru di Dander', FACTS, NOW).length === 0, 'unrelated claim matches nothing')
    ok(matchFactChecks('Harga beras naik', FACTS, NOW).every((x) => x.similarity >= MATCH_THRESHOLD), 'every match is at or above the threshold')
    ok(matchFactChecks('', FACTS, NOW).length === 0 && matchFactChecks(null, FACTS, NOW).length === 0, 'empty claim → no match')
  }

  /* ---------------------------------------------------------------- clustering */
  section('clustering')
  {
    const idx = createClusterIndex()
    const at = NOW - 3 * 3600_000
    const a = assignStory(idx, { region: 'bojonegoro', claim: 'Tanggul Bengawan Solo di Kalitidu jebol', text: 'Tanggul Bengawan Solo di Kalitidu jebol', at })
    const b = assignStory(idx, { region: 'bojonegoro', claim: 'Kabar tanggul Bengawan Solo jebol di Kalitidu', text: 'Kabar tanggul Bengawan Solo jebol di Kalitidu', at: at + 600_000 })
    const c = assignStory(idx, { region: 'bojonegoro', claim: 'Harga cabai rawit naik di Pasar Kota Bojonegoro', text: 'Harga cabai rawit naik', at })
    const d = assignStory(idx, { region: 'padang', claim: 'Tanggul Bengawan Solo di Kalitidu jebol', text: 'x', at })
    const e = assignStory(idx, { region: 'bojonegoro', claim: 'Tanggul Bengawan Solo di Kalitidu jebol', text: 'y', at: at + 3 * 24 * 3600_000 })
    ok(b.merged && b.storyId === a.storyId, 'same claim, other wording, same region → same story')
    ok(!c.merged && c.storyId !== a.storyId, 'other claim → other story')
    ok(d.storyId !== a.storyId, 'other region → other story')
    ok(e.storyId !== a.storyId, 'outside the 24 h window → other story')
    ok([a, c, d, e].every((r) => /^ST-[a-z0-9-]+$/.test(r.storyId) && /^[a-z0-9-]{1,80}$/.test(r.storyKey)), 'story ids match isStoryId, keys are slugs')
    const s1 = assignStory(createClusterIndex(), { region: 'bojonegoro', claim: 'Tanggul Bengawan Solo di Kalitidu jebol', text: '', at })
    ok(s1.storyId === a.storyId, 'story id is stable across indexes (hash of the key)')
  }

  /* ---------------------------------------------------------------- mock path */
  section('mock path: determinism, no verdict')
  const scenario = (): NormalizedPost[] => {
    seq = 0
    return [
      post({ title: 'Tanggul Bengawan Solo di Kalitidu jebol, warga diminta mengungsi', publisher: 'Kabar Bojonegoro', snippet: 'Katanya air sudah masuk desa. Sebarkan!!', publisherKind: 'komunitas', platform: 'facebook', kind: 'sosmed' }),
      post({ title: 'BPBD: tanggul Bengawan Solo di Kalitidu tidak jebol', publisher: 'Kantor Berita Contoh Jatim', aiOptOut: true, snippet: '' }),
      post({ title: 'Kabar tanggul Bengawan Solo jebol di Kalitidu beredar di grup WA', publisher: 'Kabar Bengawan Contoh', snippet: 'Warga di Kalitidu bertanya apakah tanggul benar jebol?' }),
      post({ title: 'Harga cabai rawit naik di Pasar Kota Bojonegoro', publisher: 'Warta Kilat Contoh Jatim', snippet: 'Pedagang mengeluh pasokan berkurang.' }),
      post({ title: 'Banyune wis mlebu omah, dalan ora iso diliwati', publisher: 'warga-a1b2c3', publisherKind: 'warga', platform: 'x', kind: 'sosmed', url: 'https://x.com/i/status/1' }),
    ]
  }
  {
    const e1 = createEnricher(CFG_MOCK, ledgerOf())
    const e2 = createEnricher(CFG_MOCK, ledgerOf())
    const r1 = await e1.enrich(scenario(), { factChecks: FACTS, now: NOW })
    const r2 = await e2.enrich(scenario(), { factChecks: FACTS, now: NOW })
    ok(JSON.stringify(r1) === JSON.stringify(r2), 'same input → identical results')
    ok(r1.length === 5 && r1.every((r) => r.model === 'mock' && r.tokens === 0), 'no key → model "mock", 0 tokens')
    ok(e1.stats.lastMockReason === 'no-key' && e1.stats.mockBatches === 1, 'mock reason recorded: no-key')
    ok(r1.every((r) => EnrichmentResultSchema.safeParse(r).success), 'every result passes the strict schema')
    ok(r1.every((r) => FORBIDDEN_KEYS.every((k) => !(k in r))), 'no verdict key in any result')
    ok(r1.every((r) => r.reasons.every((x) => !VERDICT_PHRASE.test(x.id) && !VERDICT_PHRASE.test(x.en))), 'no reason rules a hoax')
    ok(r1.every((r) => r.hoaxLikelihood <= LIKELIHOOD_CAP), `likelihood capped at ${LIKELIHOOD_CAP}`)
    const [rumour, denial, question, price, jv] = r1 as [typeof r1[0], typeof r1[0], typeof r1[0], typeof r1[0], typeof r1[0]]
    ok(rumour.hoaxLikelihood >= 0.6 && rumour.stance === 'mendukung' && rumour.factCheckMatches[0]?.factCheckId === 'FC-dam1', 'rumour + fact-check match → high likelihood, stance mendukung', rumour)
    ok(denial.stance === 'membantah' && denial.hoaxLikelihood <= 0.15, 'official denial → membantah, low likelihood', denial)
    ok(question.stance === 'bertanya', 'question → bertanya')
    ok(price.topic === 'harga' && price.sentiment === 'negatif' && price.hoaxLikelihood < 0.3, 'price news → topic harga, negative, low likelihood', price)
    ok(rumour.topic === 'banjir' && rumour.kecamatanId === 'kalitidu', 'topic banjir, kecamatan from the text')
    ok(jv.lang === 'jv' && jv.kecamatanId === null, 'Javanese post detected; no kecamatan named → null')
    ok(rumour.storyKey === denial.storyKey && denial.storyKey === question.storyKey && price.storyKey !== rumour.storyKey, 'the three embankment posts form one story')
    ok(r1.every((r) => TOPIC_KEYS.includes(r.topic as (typeof TOPIC_KEYS)[number])), 'topics are scenario keys')
  }

  /* ---------------------------------------------------------------- buildStory + review */
  section('buildStory, invariants 6 and 7, review hook')
  {
    const posts = scenario()
    const res = await createEnricher(CFG_MOCK, ledgerOf()).enrich(posts, { factChecks: FACTS, now: NOW })
    const wires: PostWire[] = posts.map((p, i) => toPostWire(p, res[i]!, null))
    const storyPosts = wires.filter((_w, i) => res[i]!.storyKey === res[0]!.storyKey)
    ok(isPublishable(storyPosts) && storyPosts.length === MIN_STORY_POSTS, `publishable: ≥ ${MIN_STORY_POSTS} posts from ≥ ${MIN_STORY_PUBLISHERS} publishers`)
    ok(!isPublishable(storyPosts.slice(0, 2)) && !isPublishable(storyPosts.map((p) => ({ ...p, publisher: 'Satu' }))), 'not publishable with 2 posts or 1 publisher')
    const fcw: FactCheckWire[] = [toFactCheckWire(FC_DAM, 0.62)]
    const reversed = [...storyPosts].reverse()
    const st = buildStory(reversed, fcw, null)
    const tl = st.timeline.reduce((s, b) => s + b.total, 0)
    const pb = st.platformBreakdown.reduce((s, b) => s + b.count, 0)
    ok(tl === st.sources.length && pb === st.sources.length && st.sources.length === 3, 'sum(timeline) = sum(platformBreakdown) = sources.length', { tl, pb })
    ok(st.sources[0] === storyPosts[0]!.id && st.firstSeenAt <= st.lastSeenAt, 'sources oldest first')
    ok(/^ST-[a-z0-9-]+$/.test(st.id) && st.origin === 'live' && st.region === 'bojonegoro', 'id, origin, region')
    ok(st.reviewStatus === 'perlu-verifikasi' && st.hoaxLabel === false, 'no review → perlu-verifikasi, no label (even at high likelihood)')
    ok(st.hoaxLikelihood >= 0.6 && st.reasons.length >= 1 && st.reasons.length <= 3, 'likelihood = max of posts, 1–3 reasons')
    ok(st.kecamatanIds[0] === 'kalitidu' && st.kecamatanCounts.kalitidu! >= 2, 'kecamatan counts')
    ok(st.timeline.every((b) => /\+07:00$/.test(b.hourAt)) && st.sentiment.every((s) => s.value >= -100 && s.value <= 100), 'WIB hour buckets, sentiment −100…100')

    const reviewed: StoryReview = { status: 'ditinjau-humas', factCheckId: 'FC-dam1' }
    ok(buildStory(storyPosts, fcw, reviewed).hoaxLabel === true, 'review ditinjau-humas + matched SALAH → hoaxLabel')
    ok(buildStory(storyPosts, [], reviewed).hoaxLabel === false, 'review without a matched fact check → no label')
    ok(buildStory(storyPosts, [{ ...fcw[0]!, verdict: 'benar' }], reviewed).hoaxLabel === false, 'matched fact check says benar → no label')
    ok(buildStory(storyPosts, fcw, { status: 'perlu-verifikasi', factCheckId: 'FC-dam1' }).hoaxLabel === false, 'perlu-verifikasi → no label')
    ok(!hoaxLabelOf({ status: 'ditinjau-humas', factCheckId: null }, fcw), 'reviewed without factCheckId → no label')
    const r1 = reviewStory({ storyId: st.id, status: 'ditinjau-humas' }, fcw)
    const r2 = reviewStory({ storyId: st.id, status: 'ditinjau-humas', factCheckId: 'FC-other' }, fcw)
    const r3 = reviewStory({ storyId: st.id, status: 'ditinjau-humas', factCheckId: 'FC-dam1' }, fcw)
    const r4 = reviewStory({ storyId: st.id, status: 'perlu-verifikasi' }, fcw)
    ok(!r1.ok && !r2.ok && r3.ok && r4.ok, 'review hook: needs a factCheckId matched to the story; perlu-verifikasi always allowed')
    ok(r3.ok && r3.review.factCheckId === 'FC-dam1' && r4.ok && r4.review.factCheckId === null, 'review hook returns the review row')

    const w = wires[4]!
    ok(w.origin === 'live' && w.publisher === 'warga-a1b2c3' && w.storyId === null && w.lang === 'jv' && w.sentiment !== null, 'toPostWire maps enrichment, keeps the pseudonym, storyId only when given')
    ok(toPostWire(posts[0]!, null, null).sentiment === null && toPostWire(posts[0]!, null, null).reasons.length === 0, 'toPostWire without enrichment → nulls')
  }

  /* ---------------------------------------------------------------- real path (spy client, recorded answer) */
  section('real path: aiOptOut, recorded answer, fallbacks, token cap')
  {
    const answer = (p: Anthropic.MessageCreateParamsNonStreaming) => ({
      items: idsIn(p).map((id, i) => ({
        postId: id,
        claim: { id: i === 3 ? 'Harga cabai rawit naik' : 'Tanggul Bengawan Solo di Kalitidu jebol', en: i === 3 ? 'Chilli prices rise' : 'Bengawan Solo embankment burst in Kalitidu' },
        stance: i === 1 ? 'membantah' : 'mendukung',
        sentiment: 'negatif',
        score: -0.6,
        topic: i === 3 ? 'harga' : 'banjir',
        hoaxLikelihood: i === 1 ? 0.05 : 0.3,
        reasons: [{ id: 'Belum ada sumber resmi yang mengonfirmasi.', en: 'No official source confirms it yet.' }],
        lang: i === 4 ? 'jv' : 'id',
        confirmedFactChecks: i === 0 ? ['FC-dam1', 'FC-madeup1'] : [],
      })),
    })
    const { client, calls } = spyClient(answer)
    const ledger = ledgerOf()
    const en = createEnricher(CFG_LIVE, ledger, { client })
    const posts = scenario()
    const res = await en.enrich(posts, { factChecks: FACTS, now: NOW })
    ok(calls.length === 1, 'one model call for one batch')
    const sent = userText(calls[0]!)
    const optOut = posts[1]!
    ok(sent.includes(optOut.title!) && /judul_saja="ya"/.test(sent), 'aiOptOut post: title sent, marked title-only')
    ok(sent.includes('Katanya air sudah masuk desa') && sent.includes('Pedagang mengeluh'), 'other posts: snippet sent')
    const optBlock = sent.slice(sent.indexOf(`id="${optOut.id}"`), sent.indexOf('</unggahan>', sent.indexOf(`id="${optOut.id}"`)))
    ok(!/cuplikan:/.test(optBlock), 'aiOptOut post: no snippet line at all')
    const p0 = calls[0]!
    ok(p0.model === 'claude-haiku-5-5' && p0.tools?.[0] && 'name' in p0.tools[0] && p0.tools[0].name === ENRICH_TOOL_NAME, 'AI_MODEL_FAST + record_enrichment tool')
    ok(!JSON.stringify(p0).includes('test-key-not-real'), 'the key is never in the request body')
    ok(res.every((r) => r.model === 'claude-haiku-5-5'), 'results carry the model id')
    ok(ledger.booked === 1200 && res.reduce((s, r) => s + r.tokens, 0) === 1200 && en.stats.tokens === 1200, 'billable tokens booked to the enrich ledger and split over posts', ledger.booked)
    ok(res[0]!.factCheckMatches.length === 1 && res[0]!.factCheckMatches[0]!.factCheckId === 'FC-dam1', 'only confirmed candidates kept; an invented id is ignored')
    ok(res[0]!.hoaxLikelihood >= 0.5 && res[0]!.reasons.length === 2, 'debunked match lifts the likelihood floor and adds the evidence reason')
    ok(res[1]!.hoaxLikelihood === 0.05 && res[1]!.factCheckMatches.length === 0, 'denial keeps its low likelihood')
    ok(res[0]!.kecamatanId === 'kalitidu' && res[4]!.kecamatanId === null, 'kecamatan decided by code, not the model')
    ok(res[0]!.claim?.en === 'Bengawan Solo embankment burst in Kalitidu', 'claim in ID and EN from the model')

    // invalid output (a verdict key) → mock for the whole batch, tokens still booked
    const bad = spyClient((p) => ({ items: idsIn(p).map((id) => ({ ...answer(p).items[0]!, postId: id, verdict: 'hoaks' })) }))
    const l2 = ledgerOf()
    const en2 = createEnricher(CFG_LIVE, l2, { client: bad.client })
    const res2 = await en2.enrich(scenario(), { factChecks: FACTS, now: NOW })
    ok(res2.every((r) => r.model === 'mock') && en2.stats.lastMockReason === 'invalid-output' && l2.booked === 1200, 'verdict key in model output → mock fallback, tokens still booked')

    // a verdict phrase in one item → that batch fails validation → mock
    const phrase = spyClient((p) => ({ items: answer(p).items.map((it, i) => (i === 0 ? { ...it, reasons: [{ id: 'Ini hoaks.', en: 'This is a hoax.' }] } : it)) }))
    const res3 = await createEnricher(CFG_LIVE, ledgerOf(), { client: phrase.client }).enrich(scenario(), { factChecks: FACTS, now: NOW })
    ok(res3.every((r) => r.model === 'mock'), 'verdict phrase in a reason → mock fallback')

    // API error → mock
    const failing: EnrichClient = { messages: { create: async () => Promise.reject(new Error('boom')) } }
    const en4 = createEnricher(CFG_LIVE, ledgerOf(), { client: failing })
    const res4 = await en4.enrich(scenario(), { factChecks: FACTS, now: NOW })
    ok(res4.every((r) => r.model === 'mock') && en4.stats.lastMockReason === 'api-error', 'API error → mock fallback')

    // token cap: near the cap → no call, mock
    const capped = spyClient(answer)
    const en5 = createEnricher(CFG_LIVE, ledgerOf(499_000), { client: capped.client })
    const res5 = await en5.enrich(scenario(), { factChecks: FACTS, now: NOW })
    ok(capped.calls.length === 0 && res5.every((r) => r.model === 'mock') && en5.stats.lastMockReason === 'token-cap', 'token cap reached → mock, no model call')

    // mock mode wins over a key
    const mm = spyClient(answer)
    const en6 = createEnricher({ ...CFG_LIVE, radarMock: true }, ledgerOf(), { client: mm.client })
    await en6.enrich(scenario(), { factChecks: FACTS, now: NOW })
    ok(mm.calls.length === 0 && en6.stats.lastMockReason === 'mock-mode', 'RADAR_MOCK → mock even with a key')

    // batches of ≤ 20, oldest first, a queue across concurrent calls
    const big = spyClient(answer)
    const en7 = createEnricher(CFG_LIVE, ledgerOf(), { client: big.client })
    seq = 0
    const many = Array.from({ length: 45 }, (_, i) => post({ title: `Jalan rusak di Dander nomor ${i}`, publisher: `Media ${i % 3}`, publishedAt: iso(500 - i) }))
    const [ra, rb] = await Promise.all([en7.enrich(many.slice(0, 25), { factChecks: [], now: NOW }), en7.enrich(many.slice(25), { factChecks: [], now: NOW })])
    ok(big.calls.length === 3 && big.calls.every((c) => idsIn(c).length <= 20), '45 posts over two concurrent calls → 3 batches of ≤ 20', big.calls.map((c) => idsIn(c).length))
    ok(ra.length === 25 && rb.length === 20 && ra.every((r, i) => r.postId === many[i]!.id), 'results in input order')
    const firstIds = idsIn(big.calls[0]!)
    ok(firstIds[0] === many[0]!.id, 'oldest first')
  }

  /* ---------------------------------------------------------------- parity with the browser mirror */
  section('parity: enrichment schema ↔ browser mirror types')
  {
    const mirror = readFileSync(path.join(repo, 'src/demos/radar-isu/live/types.ts'), 'utf8')
    const world = readFileSync(path.join(repo, 'src/demo-kit/world/types.ts'), 'utf8')
    const server = readFileSync(path.join(repo, 'server/ai-proxy/src/collect/types.ts'), 'utf8')
    const union = (src: string, name: string): string[] | null => {
      const m = new RegExp(`export type ${name} =([^\\n]+(?:\\n\\s+\\|[^\\n]+)*)`).exec(src)
      return m ? [...m[1]!.matchAll(/'([^']+)'/g)].map((x) => x[1]!).sort() : null
    }
    const fields = (src: string, iface: string): string[] | null => {
      const start = src.indexOf(`export interface ${iface} {`)
      if (start < 0) return null
      const body = src.slice(start, src.indexOf('\n}', start))
      return [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((x) => x[1]!).sort()
    }
    const same = (a: readonly string[] | null, b: readonly string[]) => !!a && JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
    ok(same(union(mirror, 'Stance'), STANCES) && same(union(server, 'Stance'), STANCES), 'Stance: schema = mirror = server')
    ok(same(union(world, 'Sentiment'), SENTIMENTS) && same(union(server, 'Sentiment'), SENTIMENTS), 'Sentiment: schema = world (mirror source) = server')
    ok(same(union(world, 'PostLang'), POST_LANGS) && same(union(server, 'PostLang'), POST_LANGS), 'PostLang: schema = world = server')
    ok(same(union(world, 'FactVerdict'), FACT_VERDICTS) && same(union(server, 'FactVerdict'), FACT_VERDICTS), 'FactVerdict: schema = world = server')
    const schemaKeys = Object.keys(EnrichmentResultSchema.shape)
    ok(same(fields(server, 'EnrichmentResult'), schemaKeys), 'EnrichmentResult fields = schema keys', { server: fields(server, 'EnrichmentResult'), schemaKeys })
    const mf = fields(mirror, 'PostWire')
    const sf = fields(server, 'PostWire')
    ok(!!mf && same(mf, sf ?? []), 'PostWire fields: mirror = server', { mf, sf })
    const enrichOnWire = ['sentiment', 'score', 'topic', 'kecamatanId', 'hoaxLikelihood', 'reasons', 'claim', 'stance', 'storyId']
    ok(!!mf && enrichOnWire.every((k) => mf.includes(k)), 'every enrichment field the client shows is on the mirror PostWire')
    ok(enrichOnWire.filter((k) => k !== 'storyId').every((k) => schemaKeys.includes(k)), 'and each comes from the enrichment schema')
    ok(!mf?.some((k) => (FORBIDDEN_KEYS as readonly string[]).includes(k)) && !fields(mirror, 'StoryWire')?.includes('verdict'), 'no verdict field on the client wire (hoaxLabel only on StoryWire)')
    // a sample result → toPostWire → every mirror field present
    seq = 0
    const p = post({ title: 'Tanggul jebol di Kalitidu', publisher: 'X' })
    const [r] = await createEnricher(CFG_MOCK, ledgerOf()).enrich([p], { factChecks: [], now: NOW })
    const w = toPostWire(p, r!, null) as unknown as Record<string, unknown>
    const optional = ['engagement', 'officialThumbUrl', 'durationSec']
    ok(!!mf && mf.filter((k) => !optional.includes(k)).every((k) => k in w), 'toPostWire output has every required mirror field')
  }

  console.log(`\n${passed} passed, ${failed} failed`)
  if (failed > 0) process.exit(1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
