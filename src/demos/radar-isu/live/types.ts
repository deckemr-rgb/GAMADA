/**
 * radar-isu/live/types.ts — browser mirror of the Radar Isu live collector wire (Tahap 12). TYPES ONLY: this file
 * must never hold runtime code, so importing it costs 0 bytes on the first load.
 *
 * Source of truth: server/ai-proxy/src/collect/types.ts (the proxy cannot import browser code, so the wire is
 * repeated here). Every type below has the same name and fields as there. Bump RadarWireVersion in BOTH files on
 * any wire change; the collector selftest compares the two declarations.
 *
 * The unions the wire shares with the Tahap 11 world (Platform, PublisherKind, FactVerdict, …) are imported from
 * src/demo-kit/world/types.ts here, so a drift between world and wire fails `tsc -b`.
 * Contract: docs/build/tahap12-contract.md.
 */
import type {
  Bi,
  Engagement,
  FactVerdict,
  IsoTime,
  Mention,
  Platform,
  PlatformSlice,
  PostLang,
  PublisherKind,
  ReviewStatus,
  Sentiment,
  SourceHealth,
  SourceStatus,
  Story,
  ThumbSpec,
} from '../../../demo-kit/world/types'

export type RadarWireVersion = 1

export type SourcePlatform = Platform | 'cek-fakta'
export type MentionKind = Mention['kind']
export type RegionId = 'bojonegoro' | 'bandung' | 'padang'
export type RadarMode = 'live' | 'mock' | 'off'
export type SourceAvailability = 'live-tanpa-key' | 'live-dengan-key' | 'belum-live' | 'mati' | 'tidak-tersedia'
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
export type Stance = 'mendukung' | 'membantah' | 'netral' | 'bertanya'

export interface PostWire {
  id: string
  platform: Platform
  kind: MentionKind
  url: string
  publisher: string
  publisherKind: PublisherKind
  title: string | null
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
  sentiment: Sentiment | null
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
  similarity?: number
  origin: 'live'
}

export interface StoryWire {
  id: string
  region: RegionId
  claim: Bi
  topic: string
  sources: string[]
  firstSeenAt: IsoTime
  lastSeenAt: IsoTime
  platformBreakdown: PlatformSlice[]
  timeline: { hourAt: IsoTime; total: number; byPlatform: Partial<Record<Platform, number>> }[]
  kecamatanIds: string[]
  kecamatanCounts: Record<string, number>
  sentiment: { at: IsoTime; value: number }[]
  reach: number
  hoaxLikelihood: number
  reasons: Bi[]
  factChecks: FactCheckWire[]
  reviewStatus: ReviewStatus
  hoaxLabel: boolean
  origin: 'live'
}

export interface SourceStatusWire {
  id: string
  adapterId: AdapterId
  platform: SourcePlatform
  label: Bi
  status: SourceHealth
  latencyMs: number
  typicalMs: number
  count: number
  lastUpdated: IsoTime
  origin: 'live'
  error?: Bi
  quotaLeft?: number | null
  availability: SourceAvailability
  reason?: Bi
  alternative?: Bi
}

export interface RadarHealth {
  radar: boolean
  mode: RadarMode
  version: RadarWireVersion
  presenter: boolean
  publicCache: boolean
  regions: RegionId[]
  sources: { total: number; live: number }
  lastCollectedAt: IsoTime | null
  retentionDays: number
  serverTime: IsoTime
  reason?: string
}

export interface SearchRequest {
  keywords: string[]
  region: RegionId
  since?: IsoTime
  platforms?: Platform[]
}
export interface SearchAccepted {
  jobId: string
  startedAt: IsoTime
  adapters: AdapterId[]
  streamUrl: string
}
export interface RadarSnapshot {
  region: RegionId
  mode: RadarMode
  serverTime: IsoTime
  posts: PostWire[]
  stories: StoryWire[]
  sources: SourceStatusWire[]
}
export interface StoryDetail {
  story: StoryWire
  posts: PostWire[]
}
export interface SourcesHealth {
  mode: RadarMode
  generatedAt: IsoTime
  sources: SourceStatusWire[]
}
export interface ReviewRequest {
  storyId: string
  status: ReviewStatus
  factCheckId?: string
  note?: string
}
export interface EraseRequest {
  url: string
}

export type RadarEventName = 'hello' | 'post' | 'story' | 'factcheck' | 'source_status' | 'done' | 'error'
export interface HelloEvent {
  mode: RadarMode
  region: RegionId
  jobId: string | null
  serverTime: IsoTime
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
export interface RadarErrorBody {
  error: { code: RadarErrorCode; message: string; retryable: boolean; issues?: string[] }
}

/* ------------------------------------------------------------------ compile-time bridges to the Tahap 11 world */

/**
 * The SourceStatus the Tahap 11 SourceHealthPanel draws. A SourceStatusWire must stay assignable to it, so the
 * panel can render live rows unchanged (the extra availability fields ride along).
 */
export type HealthRow = SourceStatus & Pick<SourceStatusWire, 'availability' | 'reason' | 'alternative' | 'adapterId'>

/** the Mention the live store builds from a PostWire (contract §4): origin 'live', `at` from the live TimeMap */
export type LiveMention = Mention & { origin: 'live'; url: string; platform: Platform; publishedAt: IsoTime; collectedAt: IsoTime }

/** the Story the live store builds from a StoryWire (world minutes from the live TimeMap) */
export type LiveStory = Story & { origin: 'live' }

/* type-level checks (no runtime): a wire row satisfies the panel row, a wire platform list satisfies the world */
type Assert<T extends true> = T
type Extends<A, B> = [A] extends [B] ? true : false
export type _WireStatusFitsWorld = Assert<Extends<Omit<SourceStatusWire, 'adapterId' | 'availability' | 'reason' | 'alternative'>, SourceStatus>>
export type _WireLangFitsWorld = Assert<Extends<PostWire['lang'], PostLang>>
