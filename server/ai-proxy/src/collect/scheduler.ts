/**
 * collect/scheduler.ts — the collector core: one adapter call end to end, the background poll loop and presenter
 * search jobs.
 *
 *   adapter.search / lookup (ctx.fetch with the generic UA, ctx.reserve against the cost caps)
 *     → dedupe.ingestPost (§7.3 pass, erased list, canonical url, simhash near-dup)
 *     → enrichment queue (lane C `createEnricher`; a deterministic local fallback until it is wired)
 *     → story rebuild (lane C `buildStory`; fallback here) — published at ≥ 3 posts from ≥ 2 publishers
 *     → hub events: `post` / `story` / `factcheck` / `source_status` on the presenter channel `all:<region>`, the
 *       public channel `pub:<region>` (public_ok only) and the job channel `job:<id>`
 *
 * Poll intervals come from the adapters (rss 5 min, social 15 min, …) with ±10 % jitter; a failing source backs
 * off exponentially (60 s → 15 min, or the source's Retry-After), a blocked one longer. Two calls of one adapter are
 * at least `minIntervalMs` apart (GDELT 6 s), across regions and jobs.
 */
import type {
  AdapterContext,
  AdapterErrorCode,
  AdapterErrorInfo,
  AdapterId,
  Bi,
  DoneEvent,
  EnrichmentResult,
  FactCheckWire,
  FetchLike,
  IsoTime,
  NormalizedFactCheck,
  NormalizedPost,
  Platform,
  PlatformSlice,
  PostWire,
  RegionId,
  ReviewStatus,
  SearchQuery,
  SourceAdapter,
  SourceStatusWire,
  StoryWire,
} from './types.js'
import { dayStartWib, isoWib, parseIso, redact, storyIdOf } from './canon.js'
import type { Pseudonymizer } from './canon.js'
import { ingestPost, prepareFactCheck } from './dedupe.js'
import { tokensOf } from './simhash.js'
import { toFactCheckWire, toNormalizedFactCheck, toNormalizedPost, toPostWire } from './store.js'
import type { PostRow, RadarStore, StoredStory, StoryRow } from './store.js'
import type { CostLedger } from './cost.js'
import type { Hub } from './sse.js'
import { emptyRuntime, isLiveAvailability, toSourceStatusWire } from './health.js'
import type { RuntimeState } from './health.js'

/* ------------------------------------------------------------------ plug-ins (lane C), with local fallbacks */

export interface StoryReview {
  status: ReviewStatus
  factCheckId: string | null
}
export interface QueryInput {
  region: RegionId
  keywords: readonly string[]
  since: IsoTime
  platforms?: readonly Platform[]
}
/**
 * What the core needs from enrichment and the query builder. index.ts adapts lane C's modules onto this shape
 * (`createEnricher(cfg, ledger)`, `enrich/story.ts buildStory`, `query/index.ts buildQuery / watchList`).
 */
export interface RadarPlugins {
  /** one result per post (missing ones get the fallback); fact checks of the last 30 days for matching */
  enrich: (posts: NormalizedPost[], factChecks: NormalizedFactCheck[]) => Promise<EnrichmentResult[]>
  buildStory: (posts: PostWire[], factChecks: FactCheckWire[], review: StoryReview | null, opts?: { id?: string }) => StoryWire
  isPublishable: (posts: readonly PostWire[]) => boolean
  buildQuery: (q: QueryInput) => SearchQuery
  watchList: (region: RegionId) => string[]
  /** the story id of an EnrichmentResult.storyKey (lane C's cluster index knows ids of seeded stories) */
  storyIdOf: (storyKey: string) => string
  /** per-adapter query (length limits); identity by default */
  queryFor?: (q: SearchQuery, adapter: AdapterId) => SearchQuery
  /** seed the clustering from stored stories at boot */
  seed?: (stories: StoryWire[]) => void
  /** forget clusters older than `before` (retention) */
  prune?: (before: number) => void
  /** 'fallback' until lane C is wired */
  source: string
}

/** contract §4.7: a live story is published at ≥ 3 posts from ≥ 2 distinct publishers (lane C owns the constants) */
export const STORY_MIN_POSTS = 3
export const STORY_MIN_PUBLISHERS = 2
export const defaultPublishable = (posts: readonly PostWire[]): boolean =>
  posts.length >= STORY_MIN_POSTS && new Set(posts.map((p) => p.publisher)).size >= STORY_MIN_PUBLISHERS

const REGION_NAME: Record<RegionId, string> = { bojonegoro: 'Bojonegoro', bandung: 'Bandung', padang: 'Padang' }
const REGION_RIVER: Record<RegionId, string> = { bojonegoro: 'Bengawan Solo', bandung: 'Citarum', padang: 'Batang Kuranji' }

function fallbackEnrichOne(p: NormalizedPost): EnrichmentResult {
  const text = p.title ?? p.snippet
  const key = tokensOf(text).filter((t) => t.length >= 4).slice(0, 4).join('-') || p.id.toLowerCase()
  return {
    postId: p.id,
    claim: text ? { id: text, en: text } : null,
    stance: 'netral',
    sentiment: 'netral',
    score: 0,
    topic: 'umum',
    hoaxLikelihood: 0,
    reasons: [],
    factCheckMatches: [],
    lang: p.lang,
    langConfidence: 0.5,
    kecamatanId: null,
    storyKey: `${p.region}-${key}`,
    model: 'mock',
    tokens: 0,
  }
}

const hourStart = (ms: number) => Math.floor(ms / 3_600_000) * 3_600_000

/** a StoryWire from its posts (oldest first) — the fallback of lane C's buildStory, same invariants (contract §5) */
export function fallbackBuildStory(posts: PostWire[], factChecks: FactCheckWire[], review: StoryReview | null): StoryWire {
  const sorted = [...posts].sort((a, b) => (parseIso(a.publishedAt) ?? 0) - (parseIso(b.publishedAt) ?? 0) || a.id.localeCompare(b.id))
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!
  const slices = new Map<Platform, PlatformSlice>()
  const hours = new Map<number, { total: number; byPlatform: Partial<Record<Platform, number>>; scores: number[] }>()
  const kec: Record<string, number> = {}
  const topics = new Map<string, number>()
  let top: PostWire = first
  for (const p of sorted) {
    const s = slices.get(p.platform) ?? { platform: p.platform, count: 0, reach: 0, neg: 0, neu: 0, pos: 0 }
    s.count++
    s.reach += p.reach
    if (p.sentiment === 'negatif') s.neg++
    else if (p.sentiment === 'positif') s.pos++
    else s.neu++
    slices.set(p.platform, s)
    const h = hourStart(parseIso(p.publishedAt) ?? 0)
    const b = hours.get(h) ?? { total: 0, byPlatform: {}, scores: [] }
    b.total++
    b.byPlatform[p.platform] = (b.byPlatform[p.platform] ?? 0) + 1
    b.scores.push(p.score ?? 0)
    hours.set(h, b)
    if (p.kecamatanId) kec[p.kecamatanId] = (kec[p.kecamatanId] ?? 0) + 1
    if (p.topic) topics.set(p.topic, (topics.get(p.topic) ?? 0) + 1)
    if ((p.hoaxLikelihood ?? 0) > (top.hoaxLikelihood ?? 0)) top = p
  }
  const timeline = [...hours.entries()].sort((a, b) => a[0] - b[0]).map(([h, b]) => ({ hourAt: isoWib(h), total: b.total, byPlatform: b.byPlatform }))
  const sentiment = [...hours.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([h, b]) => ({ at: isoWib(h), value: Math.round((b.scores.reduce((x, y) => x + y, 0) / b.scores.length) * 100) }))
  const topic = [...topics.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'umum'
  const claimText = first.title ?? first.snippet
  return {
    id: first.storyId ?? storyIdOf(`${first.region}-${first.id}`),
    region: first.region,
    claim: first.claim ?? { id: claimText, en: claimText },
    topic,
    sources: sorted.map((p) => p.id),
    firstSeenAt: first.publishedAt,
    lastSeenAt: last.publishedAt,
    platformBreakdown: [...slices.values()],
    timeline,
    kecamatanIds: Object.keys(kec),
    kecamatanCounts: kec,
    sentiment,
    reach: sorted.reduce((s, p) => s + p.reach, 0),
    hoaxLikelihood: Math.max(0, ...sorted.map((p) => p.hoaxLikelihood ?? 0)),
    reasons: top.reasons.slice(0, 3),
    factChecks,
    reviewStatus: review?.status ?? 'perlu-verifikasi',
    hoaxLabel: hoaxLabelOf(review, factChecks),
    origin: 'live',
  }
}

export function fallbackPlugins(): RadarPlugins {
  return {
    enrich: async (posts) => posts.map(fallbackEnrichOne),
    buildStory: fallbackBuildStory,
    isPublishable: defaultPublishable,
    buildQuery: ({ region, keywords, since }) => ({
      region,
      keywords: [...keywords],
      placeTerms: [REGION_NAME[region]],
      terms: keywords.map((k) => ({ keyword: k, q: `"${k}" ${REGION_NAME[region]}` })),
      since,
      limit: 50,
    }),
    watchList: (region) => ['banjir', 'tanggul', 'jalan rusak', 'bansos', 'harga beras', 'hoaks', REGION_NAME[region], REGION_RIVER[region]],
    storyIdOf,
    source: 'fallback',
  }
}

/** contract §5 invariant 7: the label exists only after a human review that relied on a matched salah/menyesatkan check */
export function hoaxLabelOf(review: StoryReview | null, factChecks: readonly Pick<FactCheckWire, 'id' | 'verdict'>[]): boolean {
  if (!review || review.status !== 'ditinjau-humas' || !review.factCheckId) return false
  return factChecks.some((f) => f.id === review.factCheckId && (f.verdict === 'salah' || f.verdict === 'menyesatkan'))
}

/* ------------------------------------------------------------------ errors */

const ERROR_CODES = new Set<AdapterErrorCode>(['not-configured', 'not-approved', 'rate-limited', 'quota', 'budget', 'http', 'timeout', 'parse', 'blocked', 'network'])
export function toAdapterError(e: unknown): AdapterErrorInfo {
  const o = (e ?? {}) as { code?: unknown; message?: unknown; status?: unknown; retryAfterMs?: unknown; name?: unknown }
  const message = redact(String(o.message ?? '')).slice(0, 300)
  if (typeof o.code === 'string' && ERROR_CODES.has(o.code as AdapterErrorCode)) {
    const info: AdapterErrorInfo = { code: o.code as AdapterErrorCode, message }
    if (typeof o.status === 'number') info.status = o.status
    if (typeof o.retryAfterMs === 'number' && o.retryAfterMs > 0) info.retryAfterMs = o.retryAfterMs
    return info
  }
  if (o.name === 'AbortError' || o.name === 'TimeoutError') return { code: 'timeout', message: message || 'timeout' }
  return { code: 'network', message: message || 'network error' }
}

/* ------------------------------------------------------------------ collector */

export interface CollectorDeps {
  store: RadarStore
  cost: CostLedger
  hub: Hub
  adapters: SourceAdapter[]
  plugins: RadarPlugins
  mode: 'live' | 'mock'
  regions: RegionId[]
  env: Readonly<Record<string, string | undefined>>
  userAgent: string
  /** the network (global fetch in live mode, lane B's fixture fetch in mock mode) */
  fetch: FetchLike
  now: () => number
  log: (msg: string, extra?: Record<string, unknown>) => void
  pseudonymizer: Pseudonymizer
  mockFail: ReadonlySet<string> | 'all'
  /** background polling also calls paid sources (costUsd > 0); default false so the caps stay for presenter searches */
  pollPaid?: boolean
}

export interface CallResult {
  adapterId: AdapterId
  ok: boolean
  error?: AdapterErrorInfo
  /** post ids returned by this call (new or already stored) */
  postIds: string[]
  factCheckIds: string[]
  storyIds: string[]
  status: SourceStatusWire
}

export const JOB_TIMEOUT_MS = 120_000
export const JOB_LIFETIME_MS = 10 * 60_000
const ENRICH_BATCH = 20
const FACTCHECK_WINDOW_MS = 30 * 86_400_000
const SCHEDULE_LOOKBACK_MS = 24 * 3600_000

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const jitter = (ms: number, frac = 0.1) => Math.round(ms * (1 - frac + Math.random() * 2 * frac))

export function createCollector(d: CollectorDeps) {
  const startedAt = d.now()
  const runtime = new Map<AdapterId, RuntimeState>()
  const rt = (id: AdapterId): RuntimeState => {
    let r = runtime.get(id)
    if (!r) {
      r = emptyRuntime()
      runtime.set(id, r)
    }
    return r
  }
  // restore the last known state after a restart (health stays honest)
  for (const run of d.store.lastRuns()) {
    const r = rt(run.adapter_id as AdapterId)
    r.lastAttemptAt = run.started_at
    r.latencyMs = run.latency_ms
    if (run.ok) r.lastOkAt = run.started_at
    else {
      r.lastError = { code: (run.error_code as AdapterErrorCode) ?? 'http', message: run.error_msg ?? '' }
      r.lastOkAt = d.store.lastOkRun(run.adapter_id)?.started_at ?? null
    }
  }

  const byId = new Map(d.adapters.map((a) => [a.id, a]))
  const isLive = (a: SourceAdapter) => {
    try {
      return isLiveAvailability(a.status().availability)
    } catch {
      return false
    }
  }
  const statusOf = (a: SourceAdapter): SourceStatusWire =>
    toSourceStatusWire(a, rt(a.id), { startedAt, countToday: countToday(a) })
  const countToday = (a: SourceAdapter): number => {
    const since = dayStartWib(d.now())
    if (a.kind === 'post') return d.store.countCollectedSince(a.id, since)
    return d.store.countFactChecksSince(a.id, since)
  }

  /* ---------------------------------------------------------------- network door */

  const ctxFetch = (signal: AbortSignal, timeoutMs: number): FetchLike => async (input, init = {}) => {
    const headers: Record<string, string> = {}
    for (const [k, v] of Object.entries(init.headers ?? {})) if (k.toLowerCase() !== 'user-agent') headers[k] = v
    headers['User-Agent'] = d.userAgent
    const ac = new AbortController()
    const t = setTimeout(() => ac.abort(), timeoutMs)
    const relay = () => ac.abort()
    signal.addEventListener('abort', relay, { once: true })
    init.signal?.addEventListener('abort', relay, { once: true })
    try {
      return await d.fetch(input, { ...init, headers, signal: ac.signal })
    } finally {
      clearTimeout(t)
      signal.removeEventListener('abort', relay)
      init.signal?.removeEventListener('abort', relay)
    }
  }

  /** per-adapter spacing (minIntervalMs) across regions and jobs; real time, so a frozen test clock never stalls */
  const nextSlot = new Map<AdapterId, number>()
  const chains = new Map<AdapterId, Promise<void>>()
  const spacing = (a: SourceAdapter): Promise<void> => {
    const prev = chains.get(a.id) ?? Promise.resolve()
    const mine = prev.then(async () => {
      const wait = (nextSlot.get(a.id) ?? 0) - Date.now()
      if (wait > 0) await sleep(wait)
      nextSlot.set(a.id, Date.now() + Math.max(0, a.minIntervalMs))
    })
    chains.set(a.id, mine.catch(() => {}))
    return mine
  }

  /* ---------------------------------------------------------------- enrichment + stories */

  const safeStoryId = (key: string): string => {
    try {
      const id = d.plugins.storyIdOf(key)
      if (/^ST-[a-z0-9-]+$/.test(id)) return id
    } catch {
      /* fall through */
    }
    return storyIdOf(key)
  }

  let enrichChain: Promise<Set<string>> = Promise.resolve(new Set())
  /** enrich every unenriched post (oldest first, batches of 20); returns the touched story ids. Serialised. */
  const enrichPending = (): Promise<Set<string>> => {
    const run = enrichChain.then(async () => {
      const touched = new Set<string>()
      for (let round = 0; round < 25; round++) {
        const rows = d.store.unenriched(ENRICH_BATCH)
        if (!rows.length) break
        const posts = rows.map(toNormalizedPost)
        const fcs = d.store.recentFactChecks(d.now() - FACTCHECK_WINDOW_MS).map(toNormalizedFactCheck)
        let results: EnrichmentResult[] = []
        try {
          results = await d.plugins.enrich(posts, fcs)
        } catch (e) {
          d.log('enrich_failed', { error: (e as Error).name, message: redact(String((e as Error).message ?? '')).slice(0, 200) })
        }
        const byPost = new Map(results.filter((r) => r && typeof r.postId === 'string').map((r) => [r.postId, r]))
        const at = d.now()
        d.store.tx(() => {
          for (const p of posts) {
            const r = byPost.get(p.id) ?? fallbackEnrichOne(p)
            const storyId = r.storyKey ? safeStoryId(r.storyKey) : null
            d.store.setEnrichment(p.id, r, storyId, at)
            if (storyId) {
              touched.add(storyId)
              for (const m of r.factCheckMatches ?? []) {
                if (d.store.getFactCheck(m.factCheckId)) d.store.linkFactCheck(storyId, m.factCheckId, Math.max(0, Math.min(1, m.similarity)))
              }
            }
          }
        })
      }
      return touched
    })
    enrichChain = run.catch(() => new Set<string>())
    return run
  }

  const reviewOf = (storyId: string): StoryReview | null => {
    const r = d.store.latestReview(storyId)
    return r ? { status: r.status, factCheckId: r.factcheck_id } : null
  }
  const factChecksOf = (storyId: string): FactCheckWire[] => d.store.factChecksOfStory(storyId).map(toFactCheckWire)

  /** stored row → full StoryWire (factChecks, reviewStatus and hoaxLabel always from the authoritative tables) */
  const assemble = (row: StoryRow): StoryWire => {
    const stored = JSON.parse(row.story_json) as StoredStory
    const fcs = factChecksOf(row.id)
    const review = reviewOf(row.id)
    return { ...stored, factChecks: fcs, reviewStatus: review?.status ?? 'perlu-verifikasi', hoaxLabel: hoaxLabelOf(review, fcs), origin: 'live' }
  }

  const buildFrom = (id: string, wires: PostWire[]): StoryWire => {
    const fcs = factChecksOf(id)
    const review = reviewOf(id)
    let s: StoryWire
    try {
      s = d.plugins.buildStory(wires, fcs, review, { id })
    } catch (e) {
      d.log('story_build_failed', { error: (e as Error).name })
      s = fallbackBuildStory(wires, fcs, review)
    }
    // the core re-checks what the plug-in returned: id, region, origin and invariant 7
    return { ...s, id, region: wires[0]!.region, factChecks: fcs, reviewStatus: review?.status ?? 'perlu-verifikasi', hoaxLabel: hoaxLabelOf(review, fcs), origin: 'live' }
  }

  /** rebuild a story from its posts; stored and returned when publishable, deleted otherwise */
  const rebuildStory = (id: string): StoryWire | null => {
    const rows = d.store.postsOfStory(id)
    const wires = rows.map(toPostWire)
    if (!wires.length || !d.plugins.isPublishable(wires)) {
      if (d.store.getStory(id)) d.store.deleteStory(id)
      return null
    }
    const s = buildFrom(id, wires)
    const { factChecks: _f, reviewStatus: _r, hoaxLabel: _h, ...stored } = s
    void _f
    void _r
    void _h
    d.store.upsertStory({
      id,
      region: s.region,
      story_json: JSON.stringify(stored),
      post_count: s.sources.length,
      hoax_likelihood: s.hoaxLikelihood,
      first_seen: parseIso(s.firstSeenAt) ?? d.now(),
      last_seen: parseIso(s.lastSeenAt) ?? d.now(),
      updated_at: d.now(),
    })
    return assemble(d.store.getStory(id)!)
  }

  /** the story as a visitor without the presenter token may see it: public_ok posts only, or nothing */
  const publicStory = (id: string): StoryWire | null => {
    const row = d.store.getStory(id)
    if (!row) return null
    const rows = d.store.postsOfStory(id)
    const pub = rows.filter((r) => r.public_ok === 1)
    if (pub.length === rows.length) return assemble(row)
    const wires = pub.map(toPostWire)
    if (!wires.length || !d.plugins.isPublishable(wires)) return null
    return buildFrom(id, wires)
  }
  const storyFor = (id: string, publicOnly: boolean): StoryWire | null => {
    if (publicOnly) return publicStory(id)
    const row = d.store.getStory(id)
    return row ? assemble(row) : null
  }

  /* ---------------------------------------------------------------- publishing */

  const publishPost = (row: PostRow, jobKey: string | null, isNew: boolean) => {
    const post = toPostWire(row)
    // link only to a published story (the stories table holds published ones only)
    if (post.storyId && !d.store.getStory(post.storyId)) post.storyId = null
    if (isNew) {
      d.hub.publish(`all:${post.region}`, 'post', { post })
      if (row.public_ok === 1) d.hub.publish(`pub:${post.region}`, 'post', { post })
    }
    if (jobKey) d.hub.publish(jobKey, 'post', { post })
  }
  const publishStory = (s: StoryWire, jobKey: string | null) => {
    d.hub.publish(`all:${s.region}`, 'story', { story: s })
    const pub = publicStory(s.id)
    if (pub) d.hub.publish(`pub:${s.region}`, 'story', { story: pub })
    if (jobKey) d.hub.publish(jobKey, 'story', { story: s })
  }
  const publishStatus = (status: SourceStatusWire, region: RegionId | null, jobKey: string | null) => {
    for (const r of region ? [region] : d.regions) {
      d.hub.publish(`all:${r}`, 'source_status', { status })
      d.hub.publish(`pub:${r}`, 'source_status', { status })
    }
    if (jobKey) d.hub.publish(jobKey, 'source_status', { status })
  }

  /* ---------------------------------------------------------------- one adapter call */

  const mockFails = (id: AdapterId) => d.mode === 'mock' && (d.mockFail === 'all' || d.mockFail.has(id))

  async function callAdapter(a: SourceAdapter, query: SearchQuery, jobId: string | null, opts: { scheduled: boolean }): Promise<CallResult> {
    const jobKey = jobId ? `job:${jobId}` : null
    const r = rt(a.id)
    const region = query.region
    const ac = new AbortController()
    const timeoutMs = Math.min(60_000, Math.max(20_000, 3 * (a.typicalMs || 1000)))
    let usd = 0
    const ctx: AdapterContext = {
      fetch: ctxFetch(ac.signal, timeoutMs),
      signal: ac.signal,
      env: d.env,
      now: d.now,
      pseudonym: d.pseudonymizer.pseudonym,
      reserve: (cost, units) => {
        const ok = d.cost.reserve(a.id, cost, units)
        if (ok && cost > 0) usd += cost
        return ok
      },
      log: (msg, extra) => d.log('adapter', { adapter: a.id, msg: redact(msg).slice(0, 200), ...redactExtra(extra) }),
    }

    let items: (NormalizedPost | NormalizedFactCheck)[] = []
    let error: AdapterErrorInfo | undefined
    const startedAt = d.now()
    const t0 = performance.now()
    try {
      if (mockFails(a.id)) throw { code: 'network', message: 'Simulated failure (RADAR_MOCK_FAIL).' }
      await spacing(a)
      const hard = setTimeout(() => ac.abort(), timeoutMs + 5_000)
      try {
        let q = query
        try {
          q = d.plugins.queryFor?.(query, a.id) ?? query
        } catch {
          q = query
        }
        items = a.kind === 'post' ? await a.search(q, ctx) : await a.lookup(q, ctx)
      } finally {
        clearTimeout(hard)
      }
      if (!Array.isArray(items)) throw { code: 'parse', message: 'Adapter returned no list.' }
    } catch (e) {
      error = toAdapterError(e)
      items = []
    }
    const latencyMs = Math.round(performance.now() - t0)

    // runtime + backoff
    r.lastAttemptAt = startedAt
    r.latencyMs = latencyMs
    if (error) {
      r.lastError = { code: error.code, message: error.message }
      r.failures++
      const cap = Math.max(15 * 60_000, a.pollEveryMs) * (error.code === 'blocked' ? 4 : 1)
      const base = error.code === 'budget' ? 3600_000 : Math.min(cap, 60_000 * 2 ** (r.failures - 1))
      if (opts.scheduled || error.code === 'rate-limited') r.backoffUntil = startedAt + Math.max(base, error.retryAfterMs ?? 0)
    } else {
      r.lastOkAt = startedAt
      r.lastError = null
      r.failures = 0
      r.backoffUntil = 0
    }

    const postIds: string[] = []
    const factCheckIds: string[] = []
    const fresh: string[] = []
    const now = d.now()
    if (!error) {
      d.store.tx(() => {
        for (const it of items) {
          if (a.kind === 'post') {
            const o = ingestPost(d.store, it as NormalizedPost, { now, storage: a.storage })
            if (o.status === 'inserted') {
              postIds.push(o.id)
              fresh.push(o.id)
            } else if (o.status === 'updated') postIds.push(o.id)
          } else {
            const f = prepareFactCheck(it as NormalizedFactCheck, now)
            if (!f) continue
            const isNew = d.store.upsertFactCheck(f)
            factCheckIds.push(f.id)
            const row = d.store.getFactCheck(f.id)
            if (row) {
              const factCheck = toFactCheckWire(row)
              if (isNew) {
                d.hub.publish(`all:${region}`, 'factcheck', { factCheck })
                d.hub.publish(`pub:${region}`, 'factcheck', { factCheck })
              }
              if (jobKey) d.hub.publish(jobKey, 'factcheck', { factCheck })
            }
          }
        }
      })
    }
    d.store.addRun({
      adapter_id: a.id,
      job_id: jobId,
      region,
      started_at: startedAt,
      latency_ms: latencyMs,
      ok: error ? 0 : 1,
      count: error ? 0 : postIds.length + factCheckIds.length,
      http_status: error?.status ?? null,
      error_code: error?.code ?? null,
      error_msg: error ? redact(error.message).slice(0, 300) : null,
      cost_usd: usd,
    })

    // enrichment, then posts (with their enrichment), then the stories they touch
    const storyIds = new Set<string>()
    if (postIds.length) {
      const touched = await enrichPending()
      const rows = d.store.postsByIds(postIds)
      const freshSet = new Set(fresh)
      for (const row of rows) {
        publishPost(row, jobKey, freshSet.has(row.id))
        if (row.story_id) storyIds.add(row.story_id)
      }
      for (const id of touched) storyIds.add(id)
      for (const id of storyIds) {
        const s = touched.has(id) ? rebuildStory(id) : storyFor(id, false)
        if (s && touched.has(id)) publishStory(s, jobKey)
        else if (s && jobKey) d.hub.publish(jobKey, 'story', { story: s })
      }
    }

    const status = statusOf(a)
    publishStatus(status, region, jobKey)
    if (error) d.log('source_failed', { adapter: a.id, code: error.code, http: error.status ?? null })
    return { adapterId: a.id, ok: !error, ...(error ? { error } : {}), postIds, factCheckIds, storyIds: [...storyIds].filter((id) => d.store.getStory(id)), status }
  }

  /* ---------------------------------------------------------------- background polling */

  let stopped = true
  const timers = new Map<AdapterId, ReturnType<typeof setTimeout>>()
  const schedule = (a: SourceAdapter, delayMs: number) => {
    if (stopped) return
    const t = setTimeout(() => void tick(a), Math.max(0, delayMs))
    t.unref?.()
    timers.set(a.id, t)
  }
  /** regions a scheduled poll of this adapter covers (the fact-check feeds have no search: one call is enough) */
  const regionsOf = (a: SourceAdapter): RegionId[] => (a.id === 'factcheck-rss' ? d.regions.slice(0, 1) : d.regions)
  const queryFor = (region: RegionId, since: number): SearchQuery => {
    try {
      return d.plugins.buildQuery({ region, keywords: d.plugins.watchList(region).slice(0, 20), since: isoWib(since) })
    } catch (e) {
      d.log('query_failed', { error: (e as Error).name })
      return fallbackPlugins().buildQuery({ region, keywords: fallbackPlugins().watchList(region), since: isoWib(since) })
    }
  }
  async function tick(a: SourceAdapter) {
    if (stopped) return
    const r = rt(a.id)
    const wait = r.backoffUntil - d.now()
    if (wait > 0) return schedule(a, wait)
    // paid sources (Brave, X, Apify) are not polled in the background unless RADAR_POLL_PAID=1: their cost caps are
    // kept for the presenter's searches
    if (isLive(a) && (a.costUsd <= 0 || d.pollPaid)) {
      for (const region of regionsOf(a)) {
        if (stopped) return
        await callAdapter(a, queryFor(region, d.now() - SCHEDULE_LOOKBACK_MS), null, { scheduled: true }).catch((e) =>
          d.log('poll_failed', { adapter: a.id, error: (e as Error).name }),
        )
        if (r.backoffUntil > d.now()) break
      }
    }
    schedule(a, Math.max(jitter(a.pollEveryMs || 15 * 60_000), r.backoffUntil - d.now()))
  }

  /** one pass over every live adapter × region, awaited (boot in mock mode, tests) */
  async function pollOnce(): Promise<CallResult[]> {
    const out: CallResult[] = []
    await Promise.all(
      d.adapters.filter(isLive).map(async (a) => {
        for (const region of regionsOf(a)) out.push(await callAdapter(a, queryFor(region, d.now() - SCHEDULE_LOOKBACK_MS), null, { scheduled: true }))
      }),
    )
    return out
  }

  /* ---------------------------------------------------------------- presenter search jobs */

  const jobs = new Map<string, { createdAt: number; done: boolean }>()
  let running: string | null = null

  /** adapters a search runs: live post adapters of the requested platforms plus the live fact-check adapters */
  const jobAdapters = (platforms: readonly Platform[] | undefined): { run: SourceAdapter[]; notLive: SourceAdapter[] } => {
    const wanted = (a: SourceAdapter) => a.kind === 'factcheck' || !platforms?.length || platforms.includes(a.platform as Platform)
    const all = d.adapters.filter(wanted)
    return { run: all.filter(isLive), notLive: all.filter((a) => !isLive(a) && a.kind === 'post') }
  }

  function startJob(o: { region: RegionId; keywords: string[]; since: number; platforms?: Platform[] }): { jobId: string; adapters: AdapterId[]; startedAt: number } {
    const jobId = `job-${crypto.randomUUID()}`
    const key = `job:${jobId}`
    const createdAt = d.now()
    const { run, notLive } = jobAdapters(o.platforms)
    d.store.createJob({ id: jobId, region: o.region, keywords: o.keywords, platforms: o.platforms ?? [], since: o.since, createdAt })
    d.hub.open(key, 5000)
    jobs.set(jobId, { createdAt, done: false })
    running = jobId
    const expire = setTimeout(() => {
      jobs.delete(jobId)
      d.hub.drop(key)
    }, JOB_LIFETIME_MS)
    expire.unref?.()

    const query = (() => {
      try {
        return d.plugins.buildQuery({ region: o.region, keywords: o.keywords, since: isoWib(o.since), ...(o.platforms ? { platforms: o.platforms } : {}) })
      } catch {
        return fallbackPlugins().buildQuery({ region: o.region, keywords: o.keywords, since: isoWib(o.since) })
      }
    })()
    const counts: DoneEvent['counts'] = { posts: 0, stories: 0, factChecks: 0, failedSources: 0 }
    const seenPosts = new Set<string>()
    const seenStories = new Set<string>()
    const seenFc = new Set<string>()
    let finished = false
    const finish = (reason: DoneEvent['reason']) => {
      if (finished) return
      finished = true
      clearTimeout(timeout)
      d.hub.publish(key, 'done', { jobId, reason, counts })
      d.hub.close(key)
      const j = jobs.get(jobId)
      if (j) j.done = true
      if (running === jobId) running = null
      d.store.setJobStatus(jobId, reason === 'complete' ? 'done' : 'failed')
    }
    const timeout = setTimeout(() => finish('timeout'), JOB_TIMEOUT_MS)
    timeout.unref?.()

    // honest rows for the requested sources that cannot run here
    for (const a of notLive) d.hub.publish(key, 'source_status', { status: statusOf(a) })

    void (async () => {
      if (!run.length) return finish('all-failed')
      const results = await Promise.all(
        run.map(async (a) => {
          const r = rt(a.id)
          // a source that told us to wait is not hammered by a search either
          if (r.backoffUntil > d.now() && r.lastError?.code === 'rate-limited') {
            const status = statusOf(a)
            d.hub.publish(key, 'source_status', { status })
            return { adapterId: a.id, ok: false, error: { code: 'rate-limited' as const, message: 'backoff' }, postIds: [], factCheckIds: [], storyIds: [], status }
          }
          const res = await callAdapter(a, query, jobId, { scheduled: false }).catch((e) => {
            d.log('job_call_failed', { adapter: a.id, error: (e as Error).name })
            return null
          })
          if (res) {
            res.postIds.forEach((id) => seenPosts.add(id))
            res.storyIds.forEach((id) => seenStories.add(id))
            res.factCheckIds.forEach((id) => seenFc.add(id))
            counts.posts = seenPosts.size
            counts.stories = seenStories.size
            counts.factChecks = seenFc.size
          }
          if (!res || !res.ok) counts.failedSources++
          return res
        }),
      )
      const failed = results.filter((x) => !x || !x.ok)
      if (failed.length === results.length) {
        finish(failed.every((x) => x?.error?.code === 'budget') ? 'budget' : 'all-failed')
      } else finish('complete')
    })()
    return { jobId, adapters: run.map((a) => a.id), startedAt: createdAt }
  }

  return {
    startedAt,
    adapters: d.adapters,
    byId,
    isLive,
    statusOf,
    statuses: (): SourceStatusWire[] => d.adapters.map(statusOf),
    callAdapter,
    pollOnce,
    enrichPending,
    rebuildStory,
    storyFor,
    publicStory,
    publishStory,
    startJob,
    jobAdapters,
    job: (id: string) => jobs.get(id) ?? null,
    runningJob: () => running,
    start(opts: { initialDelayMs: (a: SourceAdapter) => number }) {
      if (!stopped) return
      stopped = false
      for (const a of d.adapters) schedule(a, opts.initialDelayMs(a))
    },
    stop() {
      stopped = true
      for (const t of timers.values()) clearTimeout(t)
      timers.clear()
    },
  }
}
export type Collector = ReturnType<typeof createCollector>

function redactExtra(extra: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!extra) return {}
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(extra)) {
    if (/key|token|secret|authorization/i.test(k)) continue
    out[k] = typeof v === 'string' ? redact(v).slice(0, 200) : typeof v === 'number' || typeof v === 'boolean' ? v : undefined
  }
  return out
}

/** bilingual text helper for route answers */
export const bi = (id: string, en: string): Bi => ({ id, en })
