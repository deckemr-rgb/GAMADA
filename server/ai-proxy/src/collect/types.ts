/**
 * collect/types.ts — the shared shapes of the Radar Isu live collector (Tahap 12). TYPES ONLY, no runtime code.
 *
 * Contract: docs/build/tahap12-contract.md (binding for lanes A–D). Source decisions: docs/build/tahap12-sumber.md.
 * The browser mirror is src/demos/radar-isu/live/types.ts: every `*Wire` type and every event payload below exists
 * there with the same name and the same fields. Bump RADAR_WIRE_VERSION in BOTH files on any wire change.
 *
 * The world types of Tahap 11 (src/demo-kit/world/types.ts) are the target of the wire: a PostWire maps 1:1 onto a
 * Mention with `origin: 'live'`, a StoryWire onto a Story, a SourceStatusWire onto a SourceStatus. The proxy cannot
 * import browser code, so the union types the wire shares with the world are repeated here and must stay identical.
 */

/* ------------------------------------------------------------------ version */

/** wire protocol version; the client refuses a /api/radar/health answer with another value */
export type RadarWireVersion = 1

/* ------------------------------------------------------------------ unions shared with src/demo-kit/world/types.ts */

export type Bi = { id: string; en: string }
/** ISO 8601 date-time with offset, e.g. '2026-11-21T10:04:00+07:00' */
export type IsoTime = string
export type Platform = 'web' | 'news' | 'youtube' | 'tiktok' | 'instagram' | 'threads' | 'x' | 'facebook' | 'forum'
export type SourcePlatform = Platform | 'cek-fakta'
export type PostLang = 'id' | 'jv' | 'su' | 'min' | 'en'
export type PublisherKind = 'media' | 'resmi' | 'terverifikasi' | 'komunitas' | 'warga'
export type Sentiment = 'negatif' | 'netral' | 'positif'
export type MentionKind = 'berita' | 'sosmed' | 'forum'
export type FactVerdict = 'salah' | 'menyesatkan' | 'sebagian-benar' | 'benar' | 'belum-terbukti'
export type ReviewStatus = 'perlu-verifikasi' | 'ditinjau-humas'
/** 'menunggu' = a live source that has not been called yet (no result to judge; never counted as a disruption) */
export type SourceHealth = 'ok' | 'lambat' | 'gangguan' | 'mati' | 'menunggu'
export interface Engagement {
  likes: number
  comments: number
  shares: number
  views: number
}
/** thumbnail DESCRIPTOR (the UI draws the Tahap 11 SVG illustration); never an image URL */
export interface ThumbSpec {
  kind: 'video' | 'photo' | 'article' | 'text'
  motif: 'banjir' | 'bendungan' | 'jalan' | 'kerumunan' | 'dokumen' | 'pasar' | 'peta' | 'umum'
  hue: number
  seed: number
  durationSec?: number
}
export interface PlatformSlice {
  platform: Platform
  count: number
  reach: number
  neg: number
  neu: number
  pos: number
}

/* ------------------------------------------------------------------ regions, modes, availability */

/** region packs the collector knows (src/demo-kit/region/packs/*); a new pack adds its id here and in the mirror */
export type RegionId = 'bojonegoro' | 'bandung' | 'padang'

/**
 * 'live' = the Node/Docker collector with real adapters; 'mock' = the same routes fed by synthetic fixtures (no
 * network, no key; `--mock` / RADAR_MOCK=1); 'off' = no collector (serverless entries, RADAR_ENABLED=0).
 */
export type RadarMode = 'live' | 'mock' | 'off'

/**
 * Whether a source can deliver data in this deployment (the decision table of docs/build/tahap12-sumber.md):
 * - 'live-tanpa-key'  keyless and on (GDELT, publisher RSS, fact-check RSS)
 * - 'live-dengan-key' on because its key / token (and approval flag, when needed) is set
 * - 'belum-live'      adapter built, waiting for a key, an app review or an approval
 * - 'mati'            switched off on purpose (Google News RSS, X without X_ENABLED, Apify without owner approval)
 * - 'tidak-tersedia'  no lawful route for this use (TikTok: the Research API excludes commercial use)
 */
export type SourceAvailability = 'live-tanpa-key' | 'live-dengan-key' | 'belum-live' | 'mati' | 'tidak-tersedia'

/** one adapter per source (server/ai-proxy/src/collect/adapters/<id>.ts) */
export type AdapterId =
  | 'gdelt'
  | 'rss'
  | 'factcheck-rss'
  | 'factcheck-google'
  | 'youtube'
  | 'brave'
  | 'reddit'
  | 'threads'
  | 'instagram'
  | 'facebook'
  | 'x'
  | 'tiktok'
  | 'apify'
  | 'google-news'

/* ------------------------------------------------------------------ adapter interface (lane B implements, lane A calls) */

/** what an adapter needs before it may go live; `status()` reports the first missing item as `reason` */
export interface AdapterRequirement {
  /** env names that must all be non-empty (keys / tokens); [] = keyless */
  env: readonly string[]
  /**
   * env flag that must be '1' as well: an app review / approval the owner confirms (THREADS_APPROVED,
   * INSTAGRAM_APPROVED, FACEBOOK_APPROVED, REDDIT_APPROVED), a paid opt-in (X_ENABLED) or the owner's written
   * approval (APIFY_OWNER_APPROVED). Without it the adapter never calls out.
   */
  approvalEnv?: string
  /** human description of the approval, shown as the reason while it is missing */
  approval?: Bi
}

/** one search of one adapter; built by the query builder (collect/query) from the presenter request or a schedule */
export interface SearchQuery {
  region: RegionId
  /** the presenter's keywords, or the region's watch list for a scheduled poll (1–10, already trimmed) */
  keywords: readonly string[]
  /** extra place terms from the region pack (kecamatan, rivers, landmarks, OPD short names) used to scope */
  placeTerms: readonly string[]
  /**
   * adapter-ready boolean query per keyword, e.g. '"tanggul jebol" (Bojonegoro OR Kalitidu)'. Adapters with a
   * simple keyword API (Threads, Instagram hashtag) use `keywords` instead.
   */
  terms: readonly QueryTerm[]
  since: IsoTime
  until?: IsoTime
  /** maximum posts this call may return (the adapter clamps to the API maximum) */
  limit: number
  /** languages of interest (default ['id','jv','su','min','en']) */
  langs?: readonly PostLang[]
}
export interface QueryTerm {
  /** the keyword this term was built from (becomes NormalizedPost.matchedKeyword) */
  keyword: string
  /** boolean query string in the common syntax: quotes, OR, parentheses, leading '-' */
  q: string
}

/** fetch as the adapters may use it; tests inject a fixture fetch (CI never calls a real API) */
export type FetchLike = (input: string, init?: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<Response>

/** everything an adapter call receives from the collector core */
export interface AdapterContext {
  /** the only network door; carries the generic User-Agent RADAR_USER_AGENT and no personal data */
  fetch: FetchLike
  signal: AbortSignal
  /** environment (keys, flags); adapters never read process.env themselves */
  env: Readonly<Record<string, string | undefined>>
  /** epoch ms clock (tests freeze it) */
  now: () => number
  /** pseudonymise a citizen handle at collection: 'warga-xxxxxx' (HMAC with RADAR_PSEUDONYM_SALT) */
  pseudonym: (platform: Platform, handle: string) => string
  /** reserve the cost of a call BEFORE making it; false = cap reached, the adapter must not call (throws 'budget') */
  reserve: (usd: number, units?: number) => boolean
  log: (msg: string, extra?: Record<string, unknown>) => void
}

/** error codes an adapter throws (adapters/errors.ts `AdapterError implements AdapterErrorInfo`) */
export type AdapterErrorCode =
  | 'not-configured'
  | 'not-approved'
  | 'rate-limited'
  | 'quota'
  | 'budget'
  | 'http'
  | 'timeout'
  | 'parse'
  | 'blocked'
  | 'network'
export interface AdapterErrorInfo {
  code: AdapterErrorCode
  message: string
  /** HTTP status when there was one */
  status?: number
  /** ms to wait before the next call (429 Retry-After, GDELT's "one request every 5 seconds") */
  retryAfterMs?: number
}

/** live state of one adapter; the health route maps it onto SourceStatusWire */
export interface AdapterStatus {
  id: AdapterId
  platform: SourcePlatform
  label: Bi
  availability: SourceAvailability
  health: SourceHealth
  /** last measured call latency; null before the first call */
  latencyMs: number | null
  /** usual latency of this source ('lambat' when latencyMs > 1.5 × typicalMs) */
  typicalMs: number
  /** posts (or fact checks) collected today, 00:00 WIB */
  count: number
  /** last successful call; null when never */
  lastOkAt: IsoTime | null
  /** last call attempt; null when never */
  lastAttemptAt: IsoTime | null
  lastError?: { code: AdapterErrorCode; message: Bi }
  /** calls / units left today (YouTube search calls, Brave $ budget as calls); null = no quota */
  quotaLeft?: number | null
  /** why it is not live (missing key, waiting for app review, off by decision); set unless availability is live-* */
  reason?: Bi
  /** what to use instead (shown in the source table) */
  alternative?: Bi
}

export interface AdapterBase {
  id: AdapterId
  platform: SourcePlatform
  label: Bi
  requires: AdapterRequirement
  /** availability when every requirement is met (live-tanpa-key | live-dengan-key), or the fixed state (mati / tidak-tersedia) */
  availabilityWhenReady: SourceAvailability
  /** scheduled poll interval: news / web ≤ 5 min, social ≤ 15 min (spec §7.1) */
  pollEveryMs: number
  /** minimum spacing between two calls (GDELT 6000) */
  minIntervalMs: number
  /** typical latency for the health row */
  typicalMs: number
  /** USD per call, or per returned item for X / Apify (0 for free sources) */
  costUsd: number
  costUnit: 'call' | 'item'
  /**
   * 'persist' = stored up to RADAR_RETENTION_DAYS; 'transient' = Brave (its terms forbid storing results beyond
   * transient use): kept 1 hour, never in the public cache
   */
  storage: 'persist' | 'transient'
  status(): AdapterStatus
}
/** a source of posts (news, web, social) */
export interface PostAdapter extends AdapterBase {
  kind: 'post'
  search(q: SearchQuery, ctx: AdapterContext): Promise<NormalizedPost[]>
}
/** a source of published fact checks (turnbackhoax / cekfakta RSS, Google Fact Check Tools) */
export interface FactCheckAdapter extends AdapterBase {
  kind: 'factcheck'
  /** recent fact checks matching the query (or the feed's latest items when the feed has no search) */
  lookup(q: SearchQuery, ctx: AdapterContext): Promise<NormalizedFactCheck[]>
}
export type SourceAdapter = PostAdapter | FactCheckAdapter

/* ------------------------------------------------------------------ normalized records */

/**
 * One collected post, already safe to store (spec §7.3): link + snippet + metadata, citizen handles pseudonymised,
 * no full text, no media. Maps 1:1 onto a Tahap 11 Mention (see PostWire and the contract §4 table).
 */
export interface NormalizedPost {
  /**
   * 'LV-' + base36 FNV-1a of the url. The adapter sets it from its own permalink; the store canonicalises the url
   * (collect/canon.ts) and recomputes the id on insert, so stored ids are stable across polls and machines.
   */
  id: string
  adapterId: AdapterId
  platform: Platform
  /** derived from platform: news | web → 'berita', forum → 'forum', the rest → 'sosmed' */
  kind: MentionKind
  /** the platform's permalink; for a citizen post the handle-free permalink form, else the post is dropped */
  url: string
  /** publisher as it may be shown: outlet / official / verified name in full, a citizen as 'warga-xxxxxx' */
  publisher: string
  publisherKind: PublisherKind
  /** headline / video title in the original language, ≤ 200 chars; null for posts without a title */
  title: string | null
  /** description / caption snippet in the original language, ≤ 280 chars, '@handles' of citizens masked; '' when the source opts out */
  snippet: string
  /** language of title + snippet (adapter hint, refined by enrichment) */
  lang: PostLang
  publishedAt: IsoTime
  collectedAt: IsoTime
  engagement?: Engagement
  /** audience estimate: views when the platform gives them, else a publisher-tier estimate (`reachEstimated`) */
  reach: number
  reachEstimated: boolean
  /** keyword of the query that matched */
  matchedKeyword: string
  region: RegionId
  /** illustration descriptor for the Tahap 11 PostThumb */
  thumbnail: ThumbSpec
  /** official platform thumbnail URL (YouTube i.ytimg.com only), shown as a LINK, never fetched or rehosted */
  officialThumbUrl?: string
  durationSec?: number
  /** publisher opted out of AI agents in robots.txt: enrichment sees only the title */
  aiOptOut: boolean
}

/** one published fact check (the fact-check organisation's own verdict, never the AI's) */
export interface NormalizedFactCheck {
  /** 'FC-' + base36 FNV-1a of the url */
  id: string
  adapterId: 'factcheck-rss' | 'factcheck-google'
  /** organisation as published ('TurnBackHoax (Mafindo)', 'CekFakta.com', a Google claimReview publisher name) */
  publisher: string
  url: string
  title: string
  /** the claim the organisation checked, when given */
  claimText: string | null
  /** mapped from the organisation's label ('[SALAH]', textualRating); 'belum-terbukti' when unclear */
  verdict: FactVerdict
  /** the organisation's own label as published, e.g. 'SALAH', 'Keliru' */
  ratingText: string
  lang: PostLang
  /** null when the feed gives no date (turnbackhoax, cekfakta items carry no pubDate) */
  publishedAt: IsoTime | null
  collectedAt: IsoTime
}

/* ------------------------------------------------------------------ enrichment (lane C) */

export type Stance = 'mendukung' | 'membantah' | 'netral' | 'bertanya'

export interface FactCheckMatch {
  factCheckId: string
  url: string
  publisher: string
  verdict: FactVerdict
  /** 0..1 similarity of the post's claim to the checked claim */
  similarity: number
}

/**
 * AI enrichment of one post. There is NO hoax verdict field on purpose (spec §7.3): the AI gives a likelihood and
 * reasons; the label "hoaks" exists only on a Story after a fact-check match AND a human review (StoryWire.hoaxLabel).
 */
export interface EnrichmentResult {
  postId: string
  /** the claim the post makes, normalised (ID + EN); null when the post makes no checkable claim */
  claim: Bi | null
  stance: Stance
  sentiment: Sentiment
  /** -1..1 */
  score: number
  /** region topic key (same keys as the simulated topics: 'banjir', 'jalan', …; 'umum' otherwise) */
  topic: string
  /** 0..1 likelihood that the claim is false or misleading */
  hoaxLikelihood: number
  /** 1–3 short reasons for the likelihood, ID + EN */
  reasons: Bi[]
  factCheckMatches: FactCheckMatch[]
  lang: PostLang
  /** 0..1 */
  langConfidence: number
  /** kecamatan named in the text (region pack id), never guessed */
  kecamatanId: string | null
  /** cluster key; posts with the same key form one Story ('ST-live-<key>') */
  storyKey: string
  /** model id, or 'mock' in mock mode / without ANTHROPIC_API_KEY */
  model: string
  tokens: number
}

/* ------------------------------------------------------------------ wire (the browser mirror repeats these) */

/** A post as the browser receives it: a Tahap 11 Mention minus the world minute (`at` comes from the TimeMap). */
export interface PostWire {
  id: string
  platform: Platform
  kind: MentionKind
  url: string
  /** → Mention.outlet and Mention.author */
  publisher: string
  publisherKind: PublisherKind
  /** → Mention.title as { id: title, en: title } (original language, not translated) */
  title: string | null
  /** → Mention.text as { id: snippet, en: snippet } */
  snippet: string
  lang: PostLang
  publishedAt: IsoTime
  collectedAt: IsoTime
  engagement?: Engagement
  reach: number
  reachEstimated: boolean
  matchedKeyword: string
  region: RegionId
  thumbnail: ThumbSpec
  officialThumbUrl?: string
  durationSec?: number
  /* enrichment, null until enriched */
  sentiment: Sentiment | null
  /** -1..1, null until enriched */
  score: number | null
  topic: string | null
  storyId: string | null
  kecamatanId: string | null
  hoaxLikelihood: number | null
  reasons: Bi[]
  claim: Bi | null
  stance: Stance | null
  origin: 'live'
}

export interface FactCheckWire {
  id: string
  publisher: string
  url: string
  title: string
  verdict: FactVerdict
  ratingText: string
  publishedAt: IsoTime | null
  /** similarity to the story's claim (only inside a story) */
  similarity?: number
  origin: 'live'
}

/** A story as the browser receives it: a Tahap 11 Story keyed by real time instead of world minutes. */
export interface StoryWire {
  /** 'ST-live-<storyKey>' (matches isStoryId: /^ST-[a-z0-9-]+$/) */
  id: string
  region: RegionId
  claim: Bi
  topic: string
  /** post ids, oldest first (sources[0] is the first post) */
  sources: string[]
  firstSeenAt: IsoTime
  lastSeenAt: IsoTime
  platformBreakdown: PlatformSlice[]
  /** hour buckets, oldest first; `hourAt` = start of the hour */
  timeline: { hourAt: IsoTime; total: number; byPlatform: Partial<Record<Platform, number>> }[]
  kecamatanIds: string[]
  kecamatanCounts: Record<string, number>
  /** −100…100 */
  sentiment: { at: IsoTime; value: number }[]
  reach: number
  /** max hoaxLikelihood of the story's posts, 0..1 (shown as "perlu verifikasi" + score) */
  hoaxLikelihood: number
  reasons: Bi[]
  factChecks: FactCheckWire[]
  reviewStatus: ReviewStatus
  /**
   * true ONLY when reviewStatus === 'ditinjau-humas' AND a matched fact check says 'salah' or 'menyesatkan'
   * (computed by the server, re-checked by the client). Never set by the AI.
   */
  hoaxLabel: boolean
  origin: 'live'
}

/** health row: exactly the Tahap 11 SourceStatus plus the availability fields */
export interface SourceStatusWire {
  /** 'src-<adapterId>' */
  id: string
  adapterId: AdapterId
  platform: SourcePlatform
  label: Bi
  status: SourceHealth
  latencyMs: number
  typicalMs: number
  count: number
  /** last successful call; the collector start time when never (status is then 'mati' or 'gangguan') */
  lastUpdated: IsoTime
  origin: 'live'
  error?: Bi
  quotaLeft?: number | null
  availability: SourceAvailability
  reason?: Bi
  alternative?: Bi
}

/** GET /api/radar/health */
export interface RadarHealth {
  radar: boolean
  mode: RadarMode
  version: RadarWireVersion
  /** RADAR_PRESENTER_TOKEN is configured (live search possible with it) */
  presenter: boolean
  /** public visitors may read the cached posts that passed §7.3 (RADAR_PUBLIC_CACHE=1) */
  publicCache: boolean
  regions: RegionId[]
  sources: { total: number; live: number }
  /** newest collectedAt in the store; null when empty */
  lastCollectedAt: IsoTime | null
  retentionDays: number
  serverTime: IsoTime
  /** why radar is false / off ('serverless', 'disabled', 'store-error') */
  reason?: string
}

/** POST /api/radar/search body (presenter only) */
export interface SearchRequest {
  keywords: string[]
  region: RegionId
  /** default now − 24 h; at most 7 days back */
  since?: IsoTime
  /** default every live post adapter */
  platforms?: Platform[]
}
/** 202 answer of POST /api/radar/search */
export interface SearchAccepted {
  jobId: string
  startedAt: IsoTime
  /** adapters the job runs (live ones among the requested platforms) */
  adapters: AdapterId[]
  /** 'GET /api/radar/stream?jobId=…' */
  streamUrl: string
}

/** GET /api/radar/snapshot?region= — the cached state the client draws before the stream opens */
export interface RadarSnapshot {
  region: RegionId
  mode: RadarMode
  serverTime: IsoTime
  /** newest first, at most 200, last 24 h */
  posts: PostWire[]
  stories: StoryWire[]
  sources: SourceStatusWire[]
}

/** GET /api/radar/stories/:id */
export interface StoryDetail {
  story: StoryWire
  posts: PostWire[]
}

/** GET /api/radar/sources/health */
export interface SourcesHealth {
  mode: RadarMode
  generatedAt: IsoTime
  sources: SourceStatusWire[]
}

/** POST /api/radar/review (presenter): a human (Humas) reviews a story */
export interface ReviewRequest {
  storyId: string
  status: ReviewStatus
  /** the fact check the reviewer relied on (required for 'ditinjau-humas') */
  factCheckId?: string
  note?: string
}

/** POST /api/radar/erase (presenter): delete a post by url and never collect it again (UU PDP erasure request) */
export interface EraseRequest {
  url: string
}

/* ------------------------------------------------------------------ SSE events of GET /api/radar/stream */

export type RadarEventName = 'hello' | 'post' | 'story' | 'factcheck' | 'source_status' | 'done' | 'error'

export interface HelloEvent {
  mode: RadarMode
  region: RegionId
  /** null on the public (cache) stream */
  jobId: string | null
  serverTime: IsoTime
  /** the client's TimeMap for live data: { day: today WIB, offsetMin: 420, origin: 'live' } */
  timeMap: { day: string; offsetMin: number; origin: 'live' }
}
export interface PostEvent {
  post: PostWire
}
export interface StoryEvent {
  story: StoryWire
}
export interface FactCheckEvent {
  factCheck: FactCheckWire
}
export interface SourceStatusEvent {
  status: SourceStatusWire
}
export interface DoneEvent {
  jobId: string | null
  reason: 'complete' | 'timeout' | 'budget' | 'all-failed' | 'cancelled'
  counts: { posts: number; stories: number; factChecks: number; failedSources: number }
}
export interface ErrorEvent {
  code: RadarErrorCode
  message: Bi
  retryable: boolean
}
export interface RadarEventMap {
  hello: HelloEvent
  post: PostEvent
  story: StoryEvent
  factcheck: FactCheckEvent
  source_status: SourceStatusEvent
  done: DoneEvent
  error: ErrorEvent
}

/* ------------------------------------------------------------------ errors (JSON body before streaming, SSE `error`) */

export type RadarErrorCode =
  | 'radar_off'
  | 'unauthorized'
  | 'invalid_request'
  | 'not_found'
  | 'rate_limited'
  | 'budget_exhausted'
  | 'job_busy'
  | 'store_error'
  | 'upstream_failed'
  | 'internal'
/** every non-2xx JSON answer of /api/radar/* (same envelope as /api/ai/*) */
export interface RadarErrorBody {
  error: { code: RadarErrorCode; message: string; retryable: boolean; issues?: string[] }
}

/* ------------------------------------------------------------------ cost ledger (lane A) */

/** 'enrich' = the Claude enrichment tokens (own daily cap, separate from AI_DAILY_TOKEN_BUDGET) */
export type LedgerKey = AdapterId | 'enrich'
export interface CostState {
  /** WIB date 'YYYY-MM-DD' */
  day: string
  /** paid sources today, USD (cap RADAR_DAILY_USD_CAP, default 2) */
  usdToday: number
  usdCap: number
  /** Brave this calendar month, USD (cap RADAR_BRAVE_MONTHLY_USD_CAP, default 10) */
  braveMonthUsd: number
  braveMonthCap: number
  /** enrichment tokens today (cap RADAR_ENRICH_DAILY_TOKENS, default 500000) */
  enrichTokensToday: number
  enrichTokenCap: number
}
