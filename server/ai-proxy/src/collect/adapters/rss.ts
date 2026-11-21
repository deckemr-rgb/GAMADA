/**
 * collect/adapters/rss.ts — publisher RSS feeds, the main keyless source (tahap12-sumber.md §2).
 *
 * A feed has no search, so one call reads the region's feeds plus the national ones and keeps the items whose
 * headline or description names a query keyword. National and provincial items must also name the region or one of
 * its places; the region's own outlets need only the keyword. Stored: headline, link, a ≤ 280-char snippet from
 * `<description>` (never `content:encoded`), date. Antara: headline + link only. One feed failing does not fail the
 * call; every feed failing does.
 */
import type { AdapterContext, NormalizedPost, PostAdapter, SearchQuery } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readText, request, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { LIVE_CATALOG, feedsFor } from './feeds.js'
import type { FeedDef } from './feeds.js'
import { inWindow, makePost, matchKeyword, mentionsPlace, newestFirst } from './post.js'
import { TIER_REACH, cleanSnippet, cleanTitle, guessLang, parseDate, stripHtml } from './util.js'
import { parseFeed } from './xml.js'

export const RSS_SPEC: AdapterSpec = {
  id: 'rss',
  platform: 'news',
  label: { id: 'RSS penerbit berita', en: 'News publisher RSS' },
  requires: { env: [] },
  availabilityWhenReady: 'live-tanpa-key',
  notReady: 'belum-live',
  pollEveryMs: POLL.rss,
  minIntervalMs: 0,
  typicalMs: TYPICAL.rss,
  costUsd: 0,
  costUnit: 'call',
  storage: 'persist',
  timeoutMs: 10_000,
  alternative: { id: 'GDELT DOC 2.0', en: 'GDELT DOC 2.0' },
}

export interface FeedRun {
  feed: FeedDef
  ok: boolean
  items: number
  error?: AdapterError
}

/** read one feed into posts (exported for the network check and the tests) */
export async function readFeed(ctx: AdapterContext, feed: FeedDef, q: SearchQuery, timeoutMs: number): Promise<{ posts: NormalizedPost[]; items: number }> {
  const res = await request(ctx, feed.url, { timeoutMs, headers: { accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8' } })
  const text = await readText(res)
  let parsed
  try {
    parsed = parseFeed(text)
  } catch {
    throw new AdapterError('parse', `${feed.id}: not a feed`)
  }
  const now = ctx.now()
  const posts: NormalizedPost[] = []
  for (const it of parsed.items) {
    if (!it.link || !/^https?:\/\//.test(it.link) || !it.title) continue
    const plain = `${stripHtml(it.title)} ${stripHtml(it.description)}`
    const kw = matchKeyword(plain, q)
    if (!kw) continue
    if (feed.scope !== 'local' && !mentionsPlace(plain, q)) continue
    const ms = parseDate(it.published)
    // an undated news item cannot be placed in the window: skipped rather than shown as new
    if (ms === null || !inWindow(ms, q, now)) continue
    const title = cleanTitle(it.title)
    const snippet = feed.snippet ? cleanSnippet(it.description) : ''
    posts.push(
      makePost(ctx, {
        adapterId: 'rss',
        platform: 'news',
        url: it.link.replace(/^http:\/\//, 'https://'),
        publisher: feed.publisher,
        publisherKind: 'media',
        title,
        snippet,
        lang: guessLang(`${title ?? ''} ${snippet}`, parsed.language),
        publishedMs: ms,
        reach: TIER_REACH[feed.tier],
        reachEstimated: true,
        matchedKeyword: kw,
        region: q.region,
        aiOptOut: feed.aiOptOut,
      }),
    )
  }
  return { posts, items: parsed.items.length }
}

export interface RssAdapter extends PostAdapter {
  /** per-feed result of the last call (health detail; never holds a key) */
  lastFeedRuns(): FeedRun[]
}

export function createRssAdapter(env: Env, opts: AdapterOptions = {}): RssAdapter {
  const tracker = new Tracker(RSS_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(RSS_SPEC, opts)
  const catalog = opts.catalog ?? LIVE_CATALOG
  let runs: FeedRun[] = []
  return {
    ...baseFields(RSS_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    lastFeedRuns: () => runs,
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const feeds = feedsFor(q.region, catalog.feeds)
        const settled = await Promise.allSettled(feeds.map((f) => readFeed(ctx, f, q, timeoutMs)))
        const out: NormalizedPost[] = []
        runs = settled.map((s, i) => {
          const feed = feeds[i]!
          if (s.status === 'fulfilled') {
            out.push(...s.value.posts)
            return { feed, ok: true, items: s.value.items }
          }
          const error = s.reason instanceof AdapterError ? s.reason : new AdapterError('network', 'feed failed')
          return { feed, ok: false, items: 0, error }
        })
        const failed = runs.filter((r) => !r.ok)
        if (failed.length === runs.length && runs.length > 0) throw failed[0]!.error!
        if (failed.length) ctx.log('radar rss: some feeds failed', { failed: failed.map((r) => `${r.feed.id}:${r.error?.code}`) })
        return newestFirst(out, q.limit)
      }),
  }
}
