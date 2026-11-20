/**
 * demos/radar-isu/stories.ts — Stories: one narrative / issue and every post that carries it (contract
 * docs/build/tahap11-contract.md, owner: lane A). Derived from the enriched mentions (sources.ts), never stored:
 * a rumour becomes 'ST-<rumor>' (its recovery posts after a clarification included), every other topic of the window
 * 'ST-<topic>'. Pure and deterministic; memoised per mentions + hoax table and world minute of `now`.
 *
 * A topic is a Story only when it is corroborated: at least STORY_MIN_POSTS posts on at least STORY_MIN_PLATFORMS
 * platforms in the window (one account posting three times on one platform is not a story). The same rule holds for a
 * rumour: its story appears once the narrative is corroborated (the 3rd post of the 10.00 burst, 10.11 world time).
 * The claim of a rumour story is the hoax alert's claim; a topic story is named by its representative post (the
 * widest-reaching headline, else the widest-reaching post), the way story-clustering tools label a cluster.
 */
import { rows } from '../../demo-kit/world/util'
import { minuteToIso, timeMapOf } from '../../demo-kit/world/timemap'
import type { HoaxAlert, Mention, Minutes, Platform, PlatformSlice, SpreadBucket, Story, StoryPoint, Table } from '../../demo-kit/world/types'
import { PLATFORMS } from '../../demo-kit/sources/platforms'
import { enrichedMentions, isStoryId, storyIdForFocus, type SourceWorld } from './sources'

export { isStoryId, storyIdForFocus }

/** default window of the story list (world hours before `now`) */
export const STORY_WINDOW_H = 24
/** a topic or rumour needs this many posts (in the window, for a topic) to be a story */
export const STORY_MIN_POSTS = 3
/** … spread over at least this many platforms */
export const STORY_MIN_PLATFORMS = 2
/** half-life-ish decay (world minutes) of the story sentiment line: recent posts weigh more, so a recovery shows */
const SENT_TAU = 45

function breakdownOf(ms: readonly Mention[]): PlatformSlice[] {
  const by = new Map<Platform, PlatformSlice>()
  for (const m of ms) {
    const p = m.platform ?? 'x'
    const sl = by.get(p) ?? { platform: p, count: 0, reach: 0, neg: 0, neu: 0, pos: 0 }
    sl.count++
    sl.reach += m.reach
    if (m.sentiment === 'negatif') sl.neg++
    else if (m.sentiment === 'positif') sl.pos++
    else sl.neu++
    by.set(p, sl)
  }
  return [...by.values()].sort((a, b) => b.count - a.count || PLATFORMS.indexOf(a.platform) - PLATFORMS.indexOf(b.platform))
}

/** contiguous hour buckets from the first post's hour to the last post's hour (empty hours included, total 0) */
function timelineOf(ms: readonly Mention[]): SpreadBucket[] {
  if (!ms.length) return []
  const h0 = Math.floor(ms[0]!.at / 60) * 60
  const h1 = Math.floor(ms[ms.length - 1]!.at / 60) * 60
  const out: SpreadBucket[] = []
  for (let h = h0; h <= h1; h += 60) out.push({ hour: h, total: 0, byPlatform: {} })
  for (const m of ms) {
    const b = out[Math.floor((Math.floor(m.at / 60) * 60 - h0) / 60)]
    if (!b) continue
    const p = m.platform ?? 'x'
    b.total++
    b.byPlatform[p] = (b.byPlatform[p] ?? 0) + 1
  }
  return out
}

/**
 * Sentiment of the story at each post (−100…100): the reach-weighted mean score of the story's posts so far, older
 * posts decaying with SENT_TAU. After a clarification the positive recovery posts pull the line up within minutes.
 */
function sentimentOf(ms: readonly Mention[]): StoryPoint[] {
  return ms.map((m, i) => {
    let w = 0
    let sum = 0
    for (let j = 0; j <= i; j++) {
      const x = ms[j]!
      const k = Math.log10(x.reach + 10) * Math.exp(-(m.at - x.at) / SENT_TAU)
      w += k
      sum += k * x.score
    }
    return { at: m.at, value: Math.round((w > 0 ? sum / w : 0) * 100) }
  })
}

/** representative post of a topic story: the widest-reaching headline, else the widest-reaching post */
function representative(ms: readonly Mention[]): Mention {
  const heads = ms.filter((m) => m.title)
  const pool = heads.length ? heads : ms
  return pool.reduce((a, b) => (b.reach > a.reach ? b : a), pool[0]!)
}

function storyOf(id: string, ms: Mention[], s: SourceWorld, hoax: HoaxAlert | undefined): Story {
  ms.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
  const first = ms[0]!
  const rep = representative(ms)
  const kc: Record<string, number> = {}
  for (const m of ms) if (m.kecamatanId) kc[m.kecamatanId] = (kc[m.kecamatanId] ?? 0) + 1
  return {
    id,
    claim: hoax?.claim ?? rep.title ?? rep.text,
    topic: hoax?.topic ?? first.topic,
    rumor: first.rumor ?? hoax?.rumor,
    hoaxId: hoax?.id ?? first.hoaxId,
    sources: ms.map((m) => m.id),
    firstSeen: first.at,
    firstSeenAt: minuteToIso(first.at, timeMapOf(s)),
    lastSeen: ms[ms.length - 1]!.at,
    platformBreakdown: breakdownOf(ms),
    timeline: timelineOf(ms),
    kecamatanIds: Object.keys(kc).sort((a, b) => (kc[b] ?? 0) - (kc[a] ?? 0) || a.localeCompare(b)),
    kecamatanCounts: kc,
    sentiment: sentimentOf(ms),
    reach: ms.reduce((n, m) => n + m.reach, 0),
    origin: 'sim',
  }
}

const cache = new WeakMap<Table<Mention>, { hoax: Table<HoaxAlert>; byKey: Map<string, Story[]> }>()

/**
 * Stories of the window (`hours` before `now`, posts with `at ≤ now` only): rumour stories first, then by post
 * count. A rumour story keeps ALL its posts (also those before the window), so its spread is complete. Every story
 * (topic or rumour) needs STORY_MIN_POSTS posts on STORY_MIN_PLATFORMS platforms.
 */
export function deriveStories(s: SourceWorld, now: Minutes, hours: number = STORY_WINDOW_H): Story[] {
  const end = Math.floor(now)
  const key = `${end}|${hours}`
  let c = cache.get(s.mentions)
  if (!c || c.hoax !== s.hoaxAlerts) {
    c = { hoax: s.hoaxAlerts, byKey: new Map() }
    cache.set(s.mentions, c)
  }
  const hit = c.byKey.get(key)
  if (hit) return hit
  const groups = new Map<string, Mention[]>()
  for (const m of rows(enrichedMentions(s))) {
    if (m.at > end || !m.storyId) continue
    const isRumor = !!(m.rumor || m.hoaxId)
    if (!isRumor && m.at <= end - hours * 60) continue
    const g = groups.get(m.storyId)
    if (g) g.push(m)
    else groups.set(m.storyId, [m])
  }
  const hoaxByStory = new Map<string, HoaxAlert>()
  for (const h of rows(s.hoaxAlerts)) hoaxByStory.set(`ST-${h.rumor ?? h.topic}`, h)
  const out: Story[] = []
  for (const [id, ms] of groups) {
    const hoax = hoaxByStory.get(id)
    if (ms.length < STORY_MIN_POSTS || new Set(ms.map((m) => m.platform)).size < STORY_MIN_PLATFORMS) continue
    out.push(storyOf(id, ms, s, hoax))
  }
  out.sort((a, b) => Number(!!b.rumor) - Number(!!a.rumor) || b.sources.length - a.sources.length || b.reach - a.reach || a.id.localeCompare(b.id))
  if (c.byKey.size > 64) c.byKey.clear()
  c.byKey.set(key, out)
  return out
}

/**
 * One story by id (for `?focus=ST-…`, the hoax card and the stream). Looks in the window first, then in the whole
 * history (an arrival from another product may point at an older topic). Null when it has no post up to `now`.
 */
export function storyById(s: SourceWorld, now: Minutes, id: string, hours: number = STORY_WINDOW_H): Story | null {
  return deriveStories(s, now, hours).find((x) => x.id === id) ?? deriveStories(s, now, Number.POSITIVE_INFINITY).find((x) => x.id === id) ?? null
}

/** the story of a hoax alert (its narrative), null before its first post */
export function storyOfHoax(s: SourceWorld, now: Minutes, h: HoaxAlert): Story | null {
  return storyById(s, now, `ST-${h.rumor ?? h.topic}`)
}

/** the enriched mentions of a story, oldest first (source table rows) */
export function storyMentions(s: SourceWorld, story: Story): Mention[] {
  const t = enrichedMentions(s)
  return story.sources.map((id) => t.byId[id]).filter((m): m is Mention => !!m)
}
