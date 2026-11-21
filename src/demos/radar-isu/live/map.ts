/**
 * radar-isu/live/map.ts — collector wire → Tahap 11 world shapes (contract docs/build/tahap12-contract.md §4.2). Pure,
 * no React, no DOM: the live store and the selftest (__tests__/map.selftest.ts) share it.
 *  - PostWire → Mention (origin 'live', `at` from the live TimeMap: minute 0 = 00:00 WIB of the collector's day; posts
 *    of earlier days get negative minutes);
 *  - StoryWire → Story, FactCheckWire → FactCheck, SourceStatusWire → the SourceHealthPanel row;
 *  - a live HoaxAlert for a story with hoaxLikelihood ≥ 0.6 (still "perlu verifikasi" unless a human reviewed it).
 * Invariant 7 is re-checked here: the label "hoaks" needs reviewStatus 'ditinjau-humas' AND a matched fact check that
 * says salah / menyesatkan. A wire story that claims hoaxLabel without both is shown as "perlu verifikasi".
 */
import { WIB_OFFSET_MIN, isoToMinute } from '../../../demo-kit/world/timemap'
import type { Bi, EvidenceStep, FactCheck, HoaxAlert, HoaxSourcePost, Mention, Minutes, Platform, PlatformSlice, TimeMap } from '../../../demo-kit/world/types'
import type { FactCheckWire, HealthRow, LiveMention, LiveStory, PostWire, SourceStatusWire, StoryWire } from './types'

/** stories at or above this hoax likelihood get a live alert card (contract §4.2) */
export const LIVE_HOAX_MIN = 0.6

/** the live TimeMap of a collector day ('YYYY-MM-DD', WIB) */
export const liveMapOf = (day: string): TimeMap => ({ day, offsetMin: WIB_OFFSET_MIN, origin: 'live' })

/** the WIB calendar day of an instant ('2026-11-21' for 2026-11-20T18:30:00Z) */
export function wibDay(iso: string): string {
  const ms = Date.parse(iso)
  return new Date((Number.isFinite(ms) ? ms : Date.now()) + WIB_OFFSET_MIN * 60000).toISOString().slice(0, 10)
}

const minute = (iso: string, map: TimeMap): Minutes => {
  const m = isoToMinute(iso, map)
  return Number.isFinite(m) ? m : 0
}

export function postToMention(p: PostWire, map: TimeMap): LiveMention {
  const text = p.snippet || p.title || ''
  const m: LiveMention = {
    id: p.id,
    at: minute(p.publishedAt, map),
    outlet: p.publisher,
    kind: p.kind,
    author: p.publisher,
    text: { id: text, en: text },
    sentiment: p.sentiment ?? 'netral',
    score: p.score ?? 0,
    topic: p.topic ?? 'umum',
    reach: p.reach,
    url: p.url,
    platform: p.platform,
    lang: p.lang,
    thumbnail: p.thumbnail,
    publishedAt: p.publishedAt,
    collectedAt: p.collectedAt,
    origin: 'live',
    publisherKind: p.publisherKind,
    matchedKeyword: p.matchedKeyword,
  }
  if (p.title) m.title = { id: p.title, en: p.title }
  if (p.engagement) m.engagement = p.engagement
  if (p.storyId) m.storyId = p.storyId
  if (p.kecamatanId) m.kecamatanId = p.kecamatanId
  return m
}

export function storyToWorld(s: StoryWire, map: TimeMap): LiveStory {
  return {
    id: s.id,
    claim: s.claim,
    topic: s.topic,
    sources: [...s.sources],
    firstSeen: minute(s.firstSeenAt, map),
    firstSeenAt: s.firstSeenAt,
    lastSeen: minute(s.lastSeenAt, map),
    platformBreakdown: s.platformBreakdown,
    timeline: s.timeline.map((b) => ({ hour: minute(b.hourAt, map), total: b.total, byPlatform: b.byPlatform })),
    kecamatanIds: s.kecamatanIds,
    kecamatanCounts: s.kecamatanCounts,
    sentiment: s.sentiment.map((p) => ({ at: minute(p.at, map), value: p.value })),
    reach: s.reach,
    origin: 'live',
  }
}

/** a fact check without a publication date is placed at the moment it was collected (`fallbackIso`) */
export function factCheckToWorld(f: FactCheckWire, map: TimeMap, fallbackIso: string): FactCheck {
  const fc: FactCheck = { id: f.id, publisher: f.publisher, url: f.url, verdict: f.verdict, at: minute(f.publishedAt ?? fallbackIso, map), origin: 'live' }
  if (f.title) fc.title = { id: f.title, en: f.title }
  return fc
}

/** a SourceHealthPanel row; a source that is not live shows its reason in the status cell */
export function statusToRow(s: SourceStatusWire, map: TimeMap): HealthRow {
  const notLive = s.availability !== 'live-tanpa-key' && s.availability !== 'live-dengan-key'
  const row: HealthRow = {
    id: s.id,
    adapterId: s.adapterId,
    platform: s.platform,
    label: s.label,
    status: notLive ? 'mati' : s.status,
    latencyMs: s.latencyMs,
    typicalMs: s.typicalMs,
    count: s.count,
    lastUpdated: s.lastUpdated,
    lastUpdatedMin: minute(s.lastUpdated, map),
    origin: 'live',
    availability: s.availability,
  }
  const err = s.error ?? (notLive ? s.reason : undefined)
  if (err) row.error = err
  if (s.reason) row.reason = s.reason
  if (s.alternative) row.alternative = s.alternative
  if (s.quotaLeft !== undefined) row.quotaLeft = s.quotaLeft
  return row
}

export const isLiveAvailability = (a: SourceStatusWire['availability']): boolean => a === 'live-tanpa-key' || a === 'live-dengan-key'

/**
 * Every live source failing (contract §7 fallback): of the live sources that have been called, none answers
 * ('gangguan' / 'mati'), or no source can be live at all. A source still 'menunggu' (never called: just booted, or a
 * paid source kept for presenter searches) is no evidence either way. An empty list, or only waiting sources, means
 * "not reported yet", not a failure.
 */
export function allSourcesDown(sources: readonly SourceStatusWire[]): boolean {
  if (!sources.length) return false
  const live = sources.filter((s) => isLiveAvailability(s.availability))
  if (!live.length) return true
  const called = live.filter((s) => s.status !== 'menunggu')
  return called.length > 0 && called.every((s) => s.status === 'gangguan' || s.status === 'mati')
}

/** invariant 7, re-checked on the client: "hoaks" only after a human review AND a matching salah / menyesatkan check */
export function hoaxLabelOk(s: Pick<StoryWire, 'hoaxLabel' | 'reviewStatus' | 'factChecks'>): boolean {
  return s.hoaxLabel && s.reviewStatus === 'ditinjau-humas' && s.factChecks.some((f) => f.verdict === 'salah' || f.verdict === 'menyesatkan')
}

const fillBi = (b: Bi, v: Record<string, string | number>): Bi => {
  const f = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m))
  return { id: f(b.id), en: f(b.en) }
}
const STEP = {
  claim: { id: 'Unggahan pertama yang terlacak: {o}', en: 'Earliest post traced: {o}' },
  spread: { id: 'Puncak {n} unggahan per jam', en: 'Peak of {n} posts per hour' },
  check: { id: 'Cek fakta oleh {o}', en: 'Fact check by {o}' },
} as const

/** claim (first post) → spread peak → every fact check, the steps of the spread timeline */
export function evidenceOf(story: LiveStory, posts: readonly LiveMention[], checks: readonly FactCheck[]): EvidenceStep[] {
  const steps: EvidenceStep[] = []
  const first = posts[0]
  if (first) steps.push({ kind: 'klaim', at: first.at, label: fillBi(STEP.claim, { o: first.outlet }), url: first.url })
  const peak = story.timeline.reduce<(typeof story.timeline)[number] | null>((a, b) => (!a || b.total > a.total ? b : a), null)
  if (peak && peak.total > 1) steps.push({ kind: 'sebaran', at: peak.hour, label: fillBi(STEP.spread, { n: peak.total }) })
  for (const c of checks) steps.push({ kind: 'cek-fakta', at: c.at, label: fillBi(STEP.check, { o: c.publisher }), url: c.url })
  return steps.sort((a, b) => a.at - b.at)
}

/** the story's posts, oldest first (only the ones the client holds) */
export function storyPosts(s: StoryWire, byId: Readonly<Record<string, PostWire>>, map: TimeMap): LiveMention[] {
  const out: LiveMention[] = []
  for (const id of s.sources) {
    const p = byId[id]
    if (p) out.push(postToMention(p, map))
  }
  return out.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
}

/** the live HoaxAlert of a story (contract §4.2), or null below LIVE_HOAX_MIN */
export function hoaxOfStory(s: StoryWire, byId: Readonly<Record<string, PostWire>>, map: TimeMap): HoaxAlert | null {
  if (!(s.hoaxLikelihood >= LIVE_HOAX_MIN)) return null
  const story = storyToWorld(s, map)
  const posts = storyPosts(s, byId, map)
  const checks = s.factChecks.map((f) => factCheckToWorld(f, map, s.lastSeenAt))
  const sourcePosts: HoaxSourcePost[] = posts.map((m, i) => ({
    mentionId: m.id,
    url: m.url,
    platform: m.platform,
    at: m.at,
    publishedAt: m.publishedAt,
    reach: m.reach,
    publisher: m.outlet,
    ...(m.publisherKind ? { publisherKind: m.publisherKind } : {}),
    firstPost: i === 0,
  }))
  const last = s.timeline[s.timeline.length - 1]
  return {
    id: `HX-${s.id.slice(3)}`,
    at: story.firstSeen,
    claim: s.claim,
    score: s.hoaxLikelihood,
    spreadPerHour: last?.total ?? 0,
    accounts: posts.slice(0, 3).map((m) => m.outlet),
    evidence: s.reasons[0] ?? null,
    topic: s.topic,
    status: 'aktif',
    clarification: null,
    sourcePosts,
    factChecks: checks,
    evidenceTrail: evidenceOf(story, posts, checks),
    // a label without its evidence is never shown: the client trusts only a review the invariant supports
    reviewStatus: hoaxLabelOk(s) ? 'ditinjau-humas' : 'perlu-verifikasi',
    storyId: s.id,
  }
}

/* ------------------------------------------------------------------ panel data (same rules as SourceDetail.tsx) */

export function breakdownOf(ms: readonly Mention[], order: readonly Platform[]): PlatformSlice[] {
  const by = new Map<Platform, PlatformSlice>()
  for (const m of ms) {
    const p = m.platform ?? 'web'
    const sl = by.get(p) ?? { platform: p, count: 0, reach: 0, neg: 0, neu: 0, pos: 0 }
    sl.count++
    sl.reach += m.reach
    if (m.sentiment === 'negatif') sl.neg++
    else if (m.sentiment === 'positif') sl.pos++
    else sl.neu++
    by.set(p, sl)
  }
  return [...by.values()].sort((a, b) => b.count - a.count || order.indexOf(a.platform) - order.indexOf(b.platform))
}

export function kecOf(ms: readonly Mention[]): { counts: Record<string, number>; unplaced: number } {
  const counts: Record<string, number> = {}
  let unplaced = 0
  for (const m of ms) {
    if (m.kecamatanId) counts[m.kecamatanId] = (counts[m.kecamatanId] ?? 0) + 1
    else unplaced++
  }
  return { counts, unplaced }
}

/** newest collectedAt of a set of posts (ISO), or null */
export function newestCollected(posts: Iterable<Pick<PostWire, 'collectedAt'>>): string | null {
  let best: string | null = null
  let bestMs = -Infinity
  for (const p of posts) {
    const ms = Date.parse(p.collectedAt)
    if (Number.isFinite(ms) && ms > bestMs) {
      bestMs = ms
      best = p.collectedAt
    }
  }
  return best
}

/** whole minutes from `iso` to `nowMs` (never negative) */
export function minutesAgo(iso: string, nowMs: number): number {
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? Math.max(0, Math.floor((nowMs - ms) / 60000)) : 0
}

/** keywords typed by the presenter: comma / newline separated, 2–60 chars, at most 10, no duplicates */
export function parseKeywords(raw: string): string[] {
  const out: string[] = []
  for (const k of raw.split(/[,\n;]+/)) {
    const w = k.trim().replace(/\s+/g, ' ')
    if (w.length >= 2 && w.length <= 60 && !out.some((x) => x.toLowerCase() === w.toLowerCase())) out.push(w)
  }
  return out.slice(0, 10)
}
