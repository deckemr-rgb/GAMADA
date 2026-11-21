/**
 * collect/adapters/youtube.ts — YouTube Data API v3 (key-gated: YOUTUBE_API_KEY).
 *
 * Quota (tahap12-sumber.md §2): `search.list` has its own bucket of 100 calls per day; `videos.list` costs 1 unit
 * of the shared 10 000 units. Both reset at midnight Pacific time. One search call per `search()` (the keywords are
 * OR-ed with `|`), then one videos.list for the statistics. When the search bucket is empty the adapter throws
 * 'quota' without calling. Counts are shown as the API gives them; the official thumbnail is kept as a LINK only.
 * Channels are citizens (pseudonymised by channel id) unless listed in accounts.ts. The key travels in the
 * `X-Goog-Api-Key` header.
 */
import type { NormalizedPost, PostAdapter } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readJson, request, reserveOrThrow, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { keepHandle, socialPublisher } from './accounts.js'
import { inWindow, makePost, matchKeyword, newestFirst } from './post.js'
import { cleanSnippet, cleanTitle, guessLang, isoDurationSec, num, parseDate } from './util.js'

export const YOUTUBE_SPEC: AdapterSpec = {
  id: 'youtube',
  platform: 'youtube',
  label: { id: 'YouTube', en: 'YouTube' },
  requires: { env: ['YOUTUBE_API_KEY'] },
  availabilityWhenReady: 'live-dengan-key',
  notReady: 'belum-live',
  pollEveryMs: POLL.youtube,
  minIntervalMs: 0,
  typicalMs: TYPICAL.youtube,
  costUsd: 0,
  costUnit: 'call',
  storage: 'persist',
  timeoutMs: 10_000,
  alternative: { id: 'Berita lokal (RSS) yang mengutip video publik', en: 'Local news (RSS) quoting public videos' },
}

export const YT_SEARCH = 'https://www.googleapis.com/youtube/v3/search'
export const YT_VIDEOS = 'https://www.googleapis.com/youtube/v3/videos'
export const YT_SEARCH_CALLS_PER_DAY = 100
export const YT_UNITS_PER_DAY = 10_000

interface SearchItem {
  id?: { kind?: string; videoId?: string }
  snippet?: {
    publishedAt?: string
    channelId?: string
    title?: string
    description?: string
    thumbnails?: Record<string, { url?: string }>
    channelTitle?: string
    liveBroadcastContent?: string
  }
}
interface VideoItem {
  id?: string
  snippet?: { defaultAudioLanguage?: string; defaultLanguage?: string }
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string }
  contentDetails?: { duration?: string }
}

/** 'YYYY-MM-DD' in Pacific time (YouTube's quota day) */
const pacificDay = (ms: number): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms)

const classifyYt = (res: Response, body: string): AdapterError | undefined => {
  if (res.status === 403 && /quotaExceeded|dailyLimitExceeded|rateLimitExceeded/i.test(body)) return new AdapterError('quota', 'YouTube quota exhausted', { status: 403 })
  if (res.status === 400 && /keyInvalid|API key not valid|API_KEY_INVALID/i.test(body)) return new AdapterError('blocked', 'API key rejected', { status: 400 })
  return undefined
}

export interface YoutubeAdapter extends PostAdapter {
  /** quota left today (Pacific day): search calls and shared units */
  quota(): { day: string; searchCallsLeft: number; unitsLeft: number }
}

export function createYoutubeAdapter(env: Env, opts: AdapterOptions = {}): YoutubeAdapter {
  const clock = opts.now ?? Date.now
  const tracker = new Tracker(YOUTUBE_SPEC, env, clock)
  const timeoutMs = timeoutFor(YOUTUBE_SPEC, opts)
  let day = ''
  let searchUsed = 0
  let unitsUsed = 0
  const roll = (now: number) => {
    const d = pacificDay(now)
    if (d !== day) {
      day = d
      searchUsed = 0
      unitsUsed = 0
    }
  }
  const quota = () => {
    roll(clock())
    return { day, searchCallsLeft: Math.max(0, YT_SEARCH_CALLS_PER_DAY - searchUsed), unitsLeft: Math.max(0, YT_UNITS_PER_DAY - unitsUsed) }
  }
  if (tracker.ready()) tracker.quotaLeft = YT_SEARCH_CALLS_PER_DAY

  return {
    ...baseFields(YOUTUBE_SPEC),
    kind: 'post',
    quota,
    status: () => {
      if (tracker.ready()) tracker.quotaLeft = quota().searchCallsLeft
      return tracker.status()
    },
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const key = (env.YOUTUBE_API_KEY ?? '').trim()
        roll(ctx.now())
        if (searchUsed >= YT_SEARCH_CALLS_PER_DAY) throw new AdapterError('quota', 'YouTube search calls used up today')
        const kws = q.keywords.slice(0, 5).map((k) => (/\s/.test(k) ? `"${k}"` : k))
        const place = q.placeTerms[0] ?? q.region
        const qs = new URLSearchParams({
          part: 'snippet',
          type: 'video',
          order: 'date',
          maxResults: String(Math.min(50, Math.max(1, q.limit))),
          q: `${kws.join('|')} ${place}`.trim(),
          publishedAfter: new Date(Date.parse(q.since) || ctx.now() - 86_400_000).toISOString(),
          regionCode: 'ID',
          relevanceLanguage: 'id',
          safeSearch: 'moderate',
        })
        if (q.until) qs.set('publishedBefore', new Date(Date.parse(q.until)).toISOString())
        const headers = { 'x-goog-api-key': key, accept: 'application/json' }
        reserveOrThrow(ctx, YOUTUBE_SPEC, 0, 1)
        searchUsed++
        tracker.quotaLeft = YT_SEARCH_CALLS_PER_DAY - searchUsed
        const sres = await request(ctx, `${YT_SEARCH}?${qs.toString()}`, { timeoutMs, headers, classify: classifyYt })
        const sjson = await readJson<{ items?: SearchItem[] }>(sres)
        const items = (sjson.items ?? []).filter((i) => i.id?.videoId && i.snippet && i.snippet.liveBroadcastContent !== 'upcoming')
        if (!items.length) return []

        // statistics + duration (1 unit); a failure here keeps the posts without counts
        const stats = new Map<string, VideoItem>()
        if (unitsUsed < YT_UNITS_PER_DAY) {
          try {
            unitsUsed++
            const vq = new URLSearchParams({ part: 'statistics,contentDetails,snippet', id: items.map((i) => i.id!.videoId!).join(','), maxResults: '50' })
            const vres = await request(ctx, `${YT_VIDEOS}?${vq.toString()}`, { timeoutMs, headers, classify: classifyYt })
            for (const v of (await readJson<{ items?: VideoItem[] }>(vres)).items ?? []) if (v.id) stats.set(v.id, v)
          } catch (e) {
            ctx.log('radar youtube: videos.list failed, posts kept without counts', { code: e instanceof AdapterError ? e.code : 'unknown' })
          }
        }

        const now = ctx.now()
        const out: NormalizedPost[] = []
        for (const it of items) {
          const vid = it.id!.videoId!
          const sn = it.snippet!
          const ms = parseDate(sn.publishedAt ?? null)
          if (!inWindow(ms, q, now)) continue
          const keep = keepHandle('youtube', q.region)
          const title = cleanTitle(sn.title, keep)
          const snippet = cleanSnippet(sn.description, keep)
          const who = socialPublisher(ctx, 'youtube', sn.channelId ?? '', q.region)
          const v = stats.get(vid)
          const views = num(v?.statistics?.viewCount)
          const likes = num(v?.statistics?.likeCount)
          const comments = num(v?.statistics?.commentCount)
          const durationSec = isoDurationSec(v?.contentDetails?.duration)
          const thumb = sn.thumbnails?.medium?.url ?? sn.thumbnails?.default?.url
          const draft: Parameters<typeof makePost>[1] = {
            adapterId: 'youtube',
            platform: 'youtube',
            url: `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}`,
            publisher: who.publisher,
            publisherKind: who.publisherKind,
            title,
            snippet,
            lang: guessLang(`${title ?? ''} ${snippet}`, v?.snippet?.defaultAudioLanguage ?? v?.snippet?.defaultLanguage ?? null),
            publishedMs: ms,
            reach: v ? Math.max(views, 1) : 50,
            reachEstimated: !v,
            matchedKeyword: matchKeyword(`${title ?? ''} ${snippet}`, q) ?? q.keywords[0] ?? '',
            region: q.region,
            aiOptOut: false,
            video: true,
          }
          if (v) draft.engagement = { likes, comments, shares: 0, views }
          if (durationSec !== undefined) draft.durationSec = durationSec
          if (thumb) draft.officialThumbUrl = thumb
          out.push(makePost(ctx, draft))
        }
        return newestFirst(out, q.limit)
      }),
  }
}
