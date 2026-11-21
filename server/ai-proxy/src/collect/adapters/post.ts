/**
 * collect/adapters/post.ts — builds a NormalizedPost from an adapter's draft, applying the invariants of contract
 * §5 in one place: id from the url, kind from the platform, ISO times in WIB with `collectedAt ≥ publishedAt`, the
 * thumbnail descriptor, and the title / snippet caps.
 */
import type { AdapterContext, AdapterId, Engagement, NormalizedPost, Platform, PostLang, PublisherKind, SearchQuery } from '../types.js'
import { SNIPPET_MAX, TITLE_MAX, clip, hasPhrase, isoWib, kindOfPlatform, normText, postId, thumbFor } from './util.js'

export interface PostDraft {
  adapterId: AdapterId
  platform: Platform
  url: string
  publisher: string
  publisherKind: PublisherKind
  /** already cleaned (cleanTitle / cleanSnippet) */
  title: string | null
  snippet: string
  lang: PostLang
  /** epoch ms; null = unknown (then the collection time) */
  publishedMs: number | null
  engagement?: Engagement
  reach: number
  reachEstimated: boolean
  matchedKeyword: string
  region: SearchQuery['region']
  aiOptOut: boolean
  officialThumbUrl?: string
  durationSec?: number
  photo?: boolean
  video?: boolean
}

export function makePost(ctx: AdapterContext, d: PostDraft): NormalizedPost {
  const now = ctx.now()
  // a future publishedAt is clamped to collectedAt (invariant 5)
  const pub = d.publishedMs === null ? now : Math.min(d.publishedMs, now)
  const thumbOpts: { video?: boolean; photo?: boolean; durationSec?: number } = {}
  if (d.video) thumbOpts.video = true
  if (d.photo) thumbOpts.photo = true
  if (d.durationSec !== undefined) thumbOpts.durationSec = d.durationSec
  const p: NormalizedPost = {
    id: postId(d.url),
    adapterId: d.adapterId,
    platform: d.platform,
    kind: kindOfPlatform(d.platform),
    url: d.url,
    publisher: d.publisher,
    publisherKind: d.publisherKind,
    title: d.title === null ? null : clip(d.title, TITLE_MAX),
    snippet: clip(d.snippet, SNIPPET_MAX),
    lang: d.lang,
    publishedAt: isoWib(pub),
    collectedAt: isoWib(now),
    reach: Math.max(0, Math.round(d.reach)),
    reachEstimated: d.reachEstimated,
    matchedKeyword: d.matchedKeyword,
    region: d.region,
    thumbnail: thumbFor(d.url, `${d.title ?? ''} ${d.snippet}`, d.platform, thumbOpts),
    aiOptOut: d.aiOptOut,
  }
  if (d.engagement) p.engagement = d.engagement
  if (d.officialThumbUrl && d.platform === 'youtube' && /^https:\/\/i\.ytimg\.com\//.test(d.officialThumbUrl)) p.officialThumbUrl = d.officialThumbUrl
  if (d.durationSec !== undefined && d.durationSec > 0) p.durationSec = Math.round(d.durationSec)
  return p
}

/** the first query keyword the text contains (whole-word phrase), else null */
export function matchKeyword(text: string, q: SearchQuery): string | null {
  const t = normText(text)
  for (const k of q.keywords) if (hasPhrase(t, k)) return k
  return null
}
/** true when the text names the region or one of its place terms */
export function mentionsPlace(text: string, q: SearchQuery): boolean {
  const t = normText(text)
  return q.placeTerms.some((p) => hasPhrase(t, p)) || hasPhrase(t, q.region)
}
/** keep a post only when it was published inside the query window */
export const inWindow = (ms: number | null, q: SearchQuery, now: number): boolean => {
  if (ms === null) return true
  const since = Date.parse(q.since)
  const until = q.until ? Date.parse(q.until) : now + 5 * 60_000
  return (!Number.isFinite(since) || ms >= since) && (!Number.isFinite(until) || ms <= until)
}
/** one post per url (the same article in two feeds), newest first, at most `limit` */
export function newestFirst(posts: NormalizedPost[], limit: number): NormalizedPost[] {
  const seen = new Set<string>()
  const uniq = posts.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
  return uniq.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, Math.max(0, limit))
}
