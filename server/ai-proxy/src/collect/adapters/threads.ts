/**
 * collect/adapters/threads.ts — Threads API keyword search (belum live until THREADS_ACCESS_TOKEN is set AND
 * THREADS_APPROVED=1, i.e. Meta approved `threads_keyword_search` in App Review).
 *
 * `GET https://graph.threads.com/v1.0/keyword_search?q=&search_type=RECENT&fields=…` (tahap12-sumber.md §2), at
 * most 2 200 queries per rolling 24 h. The `username` is pseudonymised at once; the link is the handle-free form
 * https://www.threads.net/t/<shortcode> (a post without a shortcode is dropped). The token travels in the
 * Authorization header.
 */
import type { NormalizedPost, PostAdapter } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readJson, request, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { keepHandle, socialPublisher } from './accounts.js'
import { inWindow, makePost, matchKeyword, mentionsPlace, newestFirst } from './post.js'
import { cleanSnippet, guessLang, num, parseDate, socialReach } from './util.js'

export const THREADS_SPEC: AdapterSpec = {
  id: 'threads',
  platform: 'threads',
  label: { id: 'Threads', en: 'Threads' },
  requires: {
    env: ['THREADS_ACCESS_TOKEN'],
    approvalEnv: 'THREADS_APPROVED',
    approval: { id: 'Menunggu Meta App Review untuk izin threads_keyword_search', en: 'Waiting for Meta App Review of the threads_keyword_search permission' },
  },
  availabilityWhenReady: 'live-dengan-key',
  notReady: 'belum-live',
  pollEveryMs: POLL.social,
  minIntervalMs: 1000,
  typicalMs: TYPICAL.social,
  costUsd: 0,
  costUnit: 'call',
  storage: 'persist',
  timeoutMs: 10_000,
  alternative: { id: 'Berita lokal (RSS) yang mengutip unggahan publik', en: 'Local news (RSS) quoting public posts' },
}

export const THREADS_ENDPOINT = 'https://graph.threads.com/v1.0/keyword_search'
export const THREADS_QUERIES_PER_24H = 2200
const MAX_KEYWORDS = 5

interface ThreadsPost {
  id?: string
  text?: string
  media_type?: string
  permalink?: string
  shortcode?: string
  timestamp?: string
  username?: string
  like_count?: number
  replies_count?: number
  reposts_count?: number
  quotes_count?: number
  views?: number
}

/** handle-free permalink: https://www.threads.net/t/<code>; null when the post has no code */
export function threadsUrl(p: ThreadsPost): string | null {
  const code = p.shortcode ?? p.permalink?.match(/\/(?:post|t)\/([A-Za-z0-9_-]+)/)?.[1]
  return code ? `https://www.threads.net/t/${code}` : null
}

export function createThreadsAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(THREADS_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(THREADS_SPEC, opts)
  const calls: number[] = []
  return {
    ...baseFields(THREADS_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const token = (env.THREADS_ACCESS_TOKEN ?? '').trim()
        const now = ctx.now()
        const out: NormalizedPost[] = []
        for (const kw of q.keywords.slice(0, MAX_KEYWORDS)) {
          while (calls.length && calls[0]! < ctx.now() - 86_400_000) calls.shift()
          if (calls.length >= THREADS_QUERIES_PER_24H) {
            if (out.length) break
            throw new AdapterError('quota', 'Threads 24 h query limit reached')
          }
          calls.push(ctx.now())
          tracker.quotaLeft = THREADS_QUERIES_PER_24H - calls.length
          const p = new URLSearchParams({
            q: kw,
            search_type: 'RECENT',
            fields: 'id,text,media_type,permalink,shortcode,timestamp,username',
            limit: String(Math.min(100, Math.max(1, q.limit))),
          })
          const since = Date.parse(q.since)
          if (Number.isFinite(since)) p.set('since', String(Math.floor(since / 1000)))
          const res = await request(ctx, `${THREADS_ENDPOINT}?${p.toString()}`, { timeoutMs, headers: { authorization: `Bearer ${token}`, accept: 'application/json' } })
          const json = await readJson<{ data?: ThreadsPost[] }>(res)
          for (const t of json.data ?? []) {
            const url = threadsUrl(t)
            if (!url || !t.text) continue
            // the API searches all of Threads: keep only posts that name the region or one of its places
            if (!mentionsPlace(t.text, q)) continue
            const ms = parseDate(t.timestamp ?? null)
            if (!inWindow(ms, q, now)) continue
            const who = socialPublisher(ctx, 'threads', t.username ?? '', q.region)
            const snippet = cleanSnippet(t.text, keepHandle('threads', q.region))
            const likes = num(t.like_count)
            const comments = num(t.replies_count)
            const shares = num(t.reposts_count) + num(t.quotes_count)
            const views = num(t.views)
            out.push(
              makePost(ctx, {
                adapterId: 'threads',
                platform: 'threads',
                url,
                publisher: who.publisher,
                publisherKind: who.publisherKind,
                title: null,
                snippet,
                lang: guessLang(snippet),
                publishedMs: ms,
                engagement: { likes, comments, shares, views },
                reach: views || socialReach(likes, comments, shares),
                reachEstimated: !views,
                matchedKeyword: matchKeyword(snippet, q) ?? kw,
                region: q.region,
                aiOptOut: false,
                photo: t.media_type === 'IMAGE' || t.media_type === 'CAROUSEL_ALBUM',
                video: t.media_type === 'VIDEO',
              }),
            )
          }
        }
        return newestFirst(out, q.limit)
      }),
  }
}
