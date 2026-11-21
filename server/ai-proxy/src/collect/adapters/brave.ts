/**
 * collect/adapters/brave.ts — Brave Search web results (key-gated: BRAVE_API_KEY; $0.005 per call, inside the
 * $2/day total and the $10/month Brave cap that the cost ledger enforces through ctx.reserve).
 *
 * Brave's terms forbid storing results beyond transient use: storage is 'transient' (kept ≤ 1 h by the store,
 * never in the public cache). Results on social platforms (their urls carry account names) and on personal-blog
 * hosts are dropped; web pages are published by sites, shown by host name. The key travels in the
 * `X-Subscription-Token` header.
 */
import type { NormalizedPost, PostAdapter } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readJson, request, reserveOrThrow, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { LIVE_CATALOG } from './feeds.js'
import { inWindow, makePost, matchKeyword, mentionsPlace, newestFirst } from './post.js'
import { TIER_REACH, cleanSnippet, cleanTitle, guessLang, hostIn, hostOf, parseDate } from './util.js'

export const BRAVE_SPEC: AdapterSpec = {
  id: 'brave',
  platform: 'web',
  label: { id: 'Pencarian web (Brave)', en: 'Web search (Brave)' },
  requires: { env: ['BRAVE_API_KEY'] },
  availabilityWhenReady: 'live-dengan-key',
  notReady: 'belum-live',
  pollEveryMs: POLL.brave,
  minIntervalMs: 1000,
  typicalMs: TYPICAL.brave,
  costUsd: 0.005,
  costUnit: 'call',
  storage: 'transient',
  timeoutMs: 10_000,
  alternative: { id: 'SerpApi (tanpa adapter), GDELT, RSS penerbit', en: 'SerpApi (no adapter), GDELT, publisher RSS' },
}

export const BRAVE_ENDPOINT = 'https://api.search.brave.com/res/v1/web/search'
/** at most this many paid calls per search (the first terms) */
export const BRAVE_MAX_CALLS = 3

/** social platforms: their result urls name an account, so web search never takes them */
const SOCIAL_HOSTS = ['facebook.com', 'fb.com', 'x.com', 'twitter.com', 'instagram.com', 'tiktok.com', 'threads.net', 'threads.com', 'youtube.com', 'youtu.be', 'reddit.com', 'linkedin.com', 'pinterest.com', 't.me', 'kaskus.co.id']
/** hosts where a subdomain is usually a private person's blog */
const PERSONAL_HOSTS = ['blogspot.com', 'wordpress.com', 'medium.com', 'substack.com', 'tumblr.com', 'wixsite.com', 'kompasiana.com']

interface BraveResult {
  title?: string
  url?: string
  description?: string
  page_age?: string
  age?: string
  language?: string
  profile?: { name?: string }
  meta_url?: { hostname?: string }
}

export function createBraveAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(BRAVE_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(BRAVE_SPEC, opts)
  const catalog = opts.catalog ?? LIVE_CATALOG
  return {
    ...baseFields(BRAVE_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const key = (env.BRAVE_API_KEY ?? '').trim()
        const since = Date.parse(q.since)
        const ageMs = ctx.now() - (Number.isFinite(since) ? since : ctx.now() - 86_400_000)
        const freshness = ageMs <= 86_400_000 ? 'pd' : ageMs <= 7 * 86_400_000 ? 'pw' : 'pm'
        const terms = (q.terms.length ? q.terms : q.keywords.map((k) => ({ keyword: k, q: k }))).slice(0, BRAVE_MAX_CALLS)
        const now = ctx.now()
        const out: NormalizedPost[] = []
        for (const term of terms) {
          reserveOrThrow(ctx, BRAVE_SPEC, BRAVE_SPEC.costUsd, 1)
          const p = new URLSearchParams({ q: term.q, count: String(Math.min(20, Math.max(1, q.limit))), country: 'id', search_lang: 'id', freshness, safesearch: 'moderate', text_decorations: 'false' })
          const res = await request(ctx, `${BRAVE_ENDPOINT}?${p.toString()}`, {
            timeoutMs,
            headers: { 'x-subscription-token': key, accept: 'application/json' },
            classify: (r, body) => (r.status === 402 || (r.status === 429 && /quota|plan/i.test(body)) ? new AdapterError('quota', 'Brave plan quota exhausted', { status: r.status }) : undefined),
          })
          const json = await readJson<{ web?: { results?: BraveResult[] } }>(res)
          for (const r of json.web?.results ?? []) {
            if (!r.url || !/^https:\/\//.test(r.url) || !r.title) continue
            const host = (r.meta_url?.hostname ?? hostOf(r.url)).toLowerCase().replace(/^www\./, '')
            if (hostIn(host, SOCIAL_HOSTS)) continue
            if (PERSONAL_HOSTS.some((d) => host.endsWith(`.${d}`) || host === d)) continue
            const title = cleanTitle(r.title)
            const snippet = hostIn(host, catalog.noSnippetDomains) ? '' : cleanSnippet(r.description)
            const text = `${title ?? ''} ${snippet}`
            if (!mentionsPlace(`${text} ${r.description ?? ''}`, q)) continue
            const ms = parseDate(r.page_age ?? null)
            if (ms !== null && !inWindow(ms, q, now)) continue
            const feed = catalog.feeds.find((f) => hostIn(host, f.domains))
            out.push(
              makePost(ctx, {
                adapterId: 'brave',
                platform: 'web',
                url: r.url,
                publisher: feed?.publisher ?? host,
                publisherKind: feed ? 'media' : 'komunitas',
                title,
                snippet,
                lang: guessLang(text, r.language ?? null),
                publishedMs: ms,
                reach: TIER_REACH[feed?.tier ?? 'local'],
                reachEstimated: true,
                matchedKeyword: matchKeyword(text, q) ?? term.keyword,
                region: q.region,
                aiOptOut: hostIn(host, catalog.aiOptOutDomains),
              }),
            )
          }
        }
        return newestFirst(out, q.limit)
      }),
  }
}
