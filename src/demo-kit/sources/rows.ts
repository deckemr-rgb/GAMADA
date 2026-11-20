/**
 * demo-kit/sources/rows.ts — the ONE row shape every source panel renders (SourceTable, PostPreviewCard,
 * SimSourcePreview), plus pure adapters from the world types. Radar Isu builds rows from enriched Mentions and hoax
 * source posts; Pantau Merek from BrandMentions (its own adapter, in its folder). No React, no DOM.
 */
import type { Bi, DataOrigin, Engagement, FactCheck, HoaxSourcePost, IsoTime, Mention, Minutes, Platform, PublisherKind, Sentiment, ThumbSpec } from '../world/types'
import { kindOfPlatform } from './platforms'

export interface SourceRow {
  /** stable key: the Mention id, or '<hoaxId>:<n>' / a fact-check id */
  id: string
  platform: Platform
  /** outlet / account as published (the UI masks a 'warga' handle) */
  publisher: string
  publisherKind?: PublisherKind
  /** headline (articles, videos); null for a plain post */
  title: Bi | null
  /** body text or excerpt */
  excerpt: Bi
  /** world minute */
  at: Minutes
  publishedAt?: IsoTime
  /** fictional `.example` link in the simulation; opened in-demo by SimSourcePreview */
  url: string
  reach: number
  engagement?: Engagement
  thumbnail?: ThumbSpec
  sentiment?: Sentiment
  /** "Unggahan pertama" badge */
  firstPost?: boolean
  /** a post of the story AFTER the clarification (rebuttal / follow-up coverage), not a spreader of the claim */
  followUp?: boolean
  origin: DataOrigin
  /** Mention id behind the row (for "Nilai dengan AI", focus links) */
  mentionId?: string
}

export type SourceSort = 'newest' | 'biggest'

/** fallback platform of a Mention that was not enriched (kind only) */
export const platformOfKind = (k: Mention['kind']): Platform => (k === 'berita' ? 'news' : k === 'forum' ? 'forum' : 'x')

/**
 * Row of a Mention. A mention without a url (not enriched) gets no link: callers should enrich first
 * (radar-isu/sources.ts enrichMention); the row then carries '' and the UI hides "Buka sumber".
 */
export function rowOfMention(m: Mention, firstPost = false): SourceRow {
  // a hoax's recovery posts carry hoaxId but no rumour key: they belong to the story, not to the spreaders
  const followUp = !!m.hoaxId && !m.rumor
  const platform = m.platform ?? platformOfKind(m.kind)
  return {
    id: m.id,
    mentionId: m.id,
    platform,
    publisher: m.outlet,
    publisherKind: m.publisherKind,
    title: m.title ?? null,
    excerpt: m.text,
    at: m.at,
    publishedAt: m.publishedAt,
    url: m.url ?? '',
    reach: m.reach,
    engagement: m.engagement,
    thumbnail: m.thumbnail,
    sentiment: m.sentiment,
    firstPost,
    ...(followUp ? { followUp } : {}),
    origin: m.origin ?? 'sim',
  }
}

/** Row of a hoax source post; `m` (the Mention behind it, when known) supplies text, engagement and thumbnail. */
export function rowOfHoaxPost(hoaxId: string, p: HoaxSourcePost, i: number, m?: Mention): SourceRow {
  return {
    id: p.mentionId ?? `${hoaxId}:${i}`,
    mentionId: p.mentionId,
    platform: p.platform,
    publisher: p.publisher,
    publisherKind: p.publisherKind ?? m?.publisherKind,
    title: m?.title ?? null,
    excerpt: m?.text ?? { id: '', en: '' },
    at: p.at,
    publishedAt: p.publishedAt ?? m?.publishedAt,
    url: p.url,
    reach: p.reach,
    engagement: m?.engagement,
    thumbnail: m?.thumbnail,
    sentiment: m?.sentiment,
    firstPost: !!p.firstPost,
    origin: m?.origin ?? 'sim',
  }
}

/** Row of a fact check (opened in the same in-demo preview). */
export function rowOfFactCheck(c: FactCheck): SourceRow {
  return {
    id: c.id,
    platform: 'web',
    publisher: c.publisher,
    publisherKind: 'media',
    title: c.title ?? null,
    excerpt: c.title ?? { id: '', en: '' },
    at: c.at,
    url: c.url,
    reach: 0,
    firstPost: false,
    origin: c.origin ?? 'sim',
  }
}

/** filter + sort, the SourceTable rule (pure, so the report / exports list sources in the same order) */
export function sortRows(rows: readonly SourceRow[], sort: SourceSort, platform: Platform | 'all' = 'all'): SourceRow[] {
  const list = platform === 'all' ? [...rows] : rows.filter((r) => r.platform === platform)
  return list.sort((a, b) => (sort === 'newest' ? b.at - a.at || b.reach - a.reach : b.reach - a.reach || b.at - a.at))
}

/** platforms present in rows, in PLATFORMS order (filter chips only offer these) */
export function platformsOf(rows: readonly SourceRow[], order: readonly Platform[]): Platform[] {
  const seen = new Set(rows.map((r) => r.platform))
  return order.filter((p) => seen.has(p))
}

/** sanity check used by self-tests: an enriched mention's kind agrees with its platform */
export const kindAgrees = (m: Mention): boolean => !m.platform || kindOfPlatform(m.platform) === m.kind

/** "1:05" for 65 s, "12:00" for 720 s, "1:02:03" past an hour */
export function durationText(sec: number): string {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}
