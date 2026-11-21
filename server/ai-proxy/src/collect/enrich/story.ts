/**
 * enrich/story.ts — Story assembly and the human-review rule (lane C, Tahap 12; contract §4.7, invariants 6 and 7).
 *
 * buildStory()   pure: the posts of one cluster + their matched fact checks + the latest human review → StoryWire.
 * isPublishable() a story is sent to the browser once it has ≥ MIN_STORY_POSTS posts from ≥ MIN_STORY_PUBLISHERS
 *                distinct publishers (live news is mostly one platform, so this replaces Tahap 11's "≥ 2 platforms").
 * hoaxLabelOf()  THE ONLY rule that sets the hoax label: the latest review is 'ditinjau-humas' AND the fact check
 *                that review relied on is matched to the story with verdict 'salah' or 'menyesatkan'. The AI's
 *                likelihood never sets it.
 * reviewStory()  validation hook for lane A's POST /api/radar/review: until a presenter / Humas reviews it, a story
 *                stays 'perlu-verifikasi'.
 * toPostWire() / toFactCheckWire()  the stored records as the browser receives them.
 */
import type {
  Bi,
  EnrichmentResult,
  FactCheckWire,
  NormalizedFactCheck,
  NormalizedPost,
  Platform,
  PlatformSlice,
  PostWire,
  ReviewRequest,
  ReviewStatus,
  StoryWire,
} from '../types.js'
import { storyIdOf, storyKeyOf } from './cluster.js'
import { mockClaim } from './mock.js'

export const MIN_STORY_POSTS = 3
export const MIN_STORY_PUBLISHERS = 2
/** hour buckets between the first and the last post are filled with zeros up to this span */
const MAX_FILLED_BUCKETS = 48

const HOUR = 3600_000
const WIB = 7 * HOUR

/** epoch ms → ISO with the WIB offset, e.g. '2026-11-21T10:00:00+07:00' */
export function isoWib(ms: number): string {
  return `${new Date(ms + WIB).toISOString().slice(0, 19)}+07:00`
}
const hourStart = (ms: number): number => Math.floor((ms + WIB) / HOUR) * HOUR - WIB

/** the latest human review of a story (reviews table, newest row) */
export interface StoryReview {
  status: ReviewStatus
  factCheckId: string | null
}

export function isPublishable(posts: readonly Pick<PostWire, 'publisher'>[]): boolean {
  return posts.length >= MIN_STORY_POSTS && new Set(posts.map((p) => p.publisher)).size >= MIN_STORY_PUBLISHERS
}

/** invariant 7: hoaxLabel ⇒ reviewStatus 'ditinjau-humas' ∧ the reviewed fact check says salah / menyesatkan */
export function hoaxLabelOf(review: StoryReview | null | undefined, factChecks: readonly Pick<FactCheckWire, 'id' | 'verdict'>[]): boolean {
  if (!review || review.status !== 'ditinjau-humas' || !review.factCheckId) return false
  const fc = factChecks.find((f) => f.id === review.factCheckId)
  return !!fc && (fc.verdict === 'salah' || fc.verdict === 'menyesatkan')
}

export type ReviewCheck =
  | { ok: true; review: StoryReview }
  | { ok: false; code: 'invalid_request'; message: string }

/**
 * Validates a presenter's review against the fact checks matched to the story. 'ditinjau-humas' needs a factCheckId
 * that is matched to this story; 'perlu-verifikasi' (taking a review back) needs nothing. The route writes the
 * returned review to `reviews` and rebuilds the story with buildStory().
 */
export function reviewStory(req: ReviewRequest, matched: readonly Pick<FactCheckWire, 'id'>[]): ReviewCheck {
  if (req.status === 'perlu-verifikasi') return { ok: true, review: { status: 'perlu-verifikasi', factCheckId: null } }
  if (req.status !== 'ditinjau-humas') return { ok: false, code: 'invalid_request', message: 'unknown review status' }
  if (!req.factCheckId) return { ok: false, code: 'invalid_request', message: 'ditinjau-humas requires factCheckId' }
  if (!matched.some((f) => f.id === req.factCheckId)) {
    return { ok: false, code: 'invalid_request', message: 'factCheckId is not matched to this story' }
  }
  return { ok: true, review: { status: 'ditinjau-humas', factCheckId: req.factCheckId } }
}

const majority = <T extends string>(xs: readonly T[], skip?: T): T | undefined => {
  const n = new Map<T, number>()
  for (const x of xs) if (x !== skip) n.set(x, (n.get(x) ?? 0) + 1)
  let best: T | undefined
  let bn = 0
  for (const [k, v] of n) if (v > bn) [best, bn] = [k, v]
  return best
}

/**
 * The Story of one cluster. `posts` share one storyId (or pass `opts.id`); they are sorted oldest first here.
 * Throws on an empty list (a story without posts does not exist).
 */
export function buildStory(
  posts: readonly PostWire[],
  factChecks: readonly FactCheckWire[],
  review: StoryReview | null,
  opts: { id?: string } = {},
): StoryWire {
  if (posts.length === 0) throw new Error('buildStory: no posts')
  const sorted = [...posts].sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt) || (a.id < b.id ? -1 : 1))
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!
  const claim: Bi =
    sorted.find((p) => p.claim)?.claim ?? mockClaim(first.title, first.snippet) ?? { id: first.matchedKeyword, en: first.matchedKeyword }
  const id = opts.id ?? first.storyId ?? storyIdOf(storyKeyOf(claim.id, first.region))

  // platform slices, biggest first
  const slices = new Map<Platform, PlatformSlice>()
  for (const p of sorted) {
    const s = slices.get(p.platform) ?? { platform: p.platform, count: 0, reach: 0, neg: 0, neu: 0, pos: 0 }
    s.count++
    s.reach += p.reach
    if (p.sentiment === 'negatif') s.neg++
    else if (p.sentiment === 'positif') s.pos++
    else s.neu++
    slices.set(p.platform, s)
  }
  const platformBreakdown = [...slices.values()].sort((a, b) => b.count - a.count || (a.platform < b.platform ? -1 : 1))

  // hour buckets (WIB), oldest first; gaps filled with zero buckets when the span is short
  const buckets = new Map<number, PostWire[]>()
  for (const p of sorted) {
    const h = hourStart(Date.parse(p.publishedAt))
    const b = buckets.get(h) ?? []
    b.push(p)
    buckets.set(h, b)
  }
  const hours = [...buckets.keys()].sort((a, b) => a - b)
  const h0 = hours[0]!
  const h1 = hours[hours.length - 1]!
  const span = (h1 - h0) / HOUR + 1
  const allHours = span <= MAX_FILLED_BUCKETS ? Array.from({ length: span }, (_, i) => h0 + i * HOUR) : hours
  const timeline = allHours.map((h) => {
    const b = buckets.get(h) ?? []
    const byPlatform: Partial<Record<Platform, number>> = {}
    for (const p of b) byPlatform[p.platform] = (byPlatform[p.platform] ?? 0) + 1
    return { hourAt: isoWib(h), total: b.length, byPlatform }
  })
  const sentiment = hours.map((h) => {
    const b = buckets.get(h)!
    const avg = b.reduce((s, p) => s + (p.score ?? 0), 0) / b.length
    return { at: isoWib(h), value: Math.round(Math.max(-1, Math.min(1, avg)) * 100) }
  })

  const kecamatanCounts: Record<string, number> = {}
  for (const p of sorted) if (p.kecamatanId) kecamatanCounts[p.kecamatanId] = (kecamatanCounts[p.kecamatanId] ?? 0) + 1
  const kecamatanIds = Object.keys(kecamatanCounts).sort((a, b) => kecamatanCounts[b]! - kecamatanCounts[a]! || (a < b ? -1 : 1))

  let top: PostWire | undefined
  for (const p of sorted) if ((p.hoaxLikelihood ?? 0) > (top?.hoaxLikelihood ?? -1)) top = p
  const hoaxLikelihood = Math.round((top?.hoaxLikelihood ?? 0) * 100) / 100
  const reasons: Bi[] = []
  for (const r of [...(top?.reasons ?? []), ...sorted.flatMap((p) => p.reasons)]) {
    if (reasons.length >= 3) break
    if (!reasons.some((x) => x.id === r.id)) reasons.push(r)
  }

  const fcs = [...factChecks].sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0) || (a.id < b.id ? -1 : 1))
  return {
    id,
    region: first.region,
    claim,
    topic: majority(sorted.map((p) => p.topic ?? 'umum'), 'umum') ?? 'umum',
    sources: sorted.map((p) => p.id),
    firstSeenAt: first.publishedAt,
    lastSeenAt: last.publishedAt,
    platformBreakdown,
    timeline,
    kecamatanIds,
    kecamatanCounts,
    sentiment,
    reach: sorted.reduce((s, p) => s + p.reach, 0),
    hoaxLikelihood,
    reasons,
    factChecks: fcs,
    reviewStatus: review?.status ?? 'perlu-verifikasi',
    hoaxLabel: hoaxLabelOf(review, fcs),
    origin: 'live',
  }
}

/* ------------------------------------------------------------------ record → wire */

/**
 * A stored post as the browser receives it. `storyId` is the story the post is shown under: pass it only once that
 * story is published (isPublishable), so the browser never links to a story it cannot open.
 */
export function toPostWire(p: NormalizedPost, e: EnrichmentResult | null, storyId: string | null): PostWire {
  const w: PostWire = {
    id: p.id,
    platform: p.platform,
    kind: p.kind,
    url: p.url,
    publisher: p.publisher,
    publisherKind: p.publisherKind,
    title: p.title,
    snippet: p.snippet,
    lang: e?.lang ?? p.lang,
    publishedAt: p.publishedAt,
    collectedAt: p.collectedAt,
    reach: p.reach,
    reachEstimated: p.reachEstimated,
    matchedKeyword: p.matchedKeyword,
    region: p.region,
    thumbnail: p.thumbnail,
    sentiment: e?.sentiment ?? null,
    score: e ? e.score : null,
    topic: e?.topic ?? null,
    storyId,
    kecamatanId: e?.kecamatanId ?? null,
    hoaxLikelihood: e ? e.hoaxLikelihood : null,
    reasons: e?.reasons ?? [],
    claim: e?.claim ?? null,
    stance: e?.stance ?? null,
    origin: 'live',
  }
  if (p.engagement) w.engagement = p.engagement
  if (p.officialThumbUrl) w.officialThumbUrl = p.officialThumbUrl
  if (p.durationSec !== undefined) w.durationSec = p.durationSec
  return w
}

export function toFactCheckWire(f: NormalizedFactCheck, similarity?: number): FactCheckWire {
  const w: FactCheckWire = {
    id: f.id,
    publisher: f.publisher,
    url: f.url,
    title: f.title,
    verdict: f.verdict,
    ratingText: f.ratingText,
    publishedAt: f.publishedAt,
    origin: 'live',
  }
  if (similarity !== undefined) w.similarity = similarity
  return w
}
