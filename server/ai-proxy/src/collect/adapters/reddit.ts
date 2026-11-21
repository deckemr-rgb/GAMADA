/**
 * collect/adapters/reddit.ts — Reddit search (belum live until REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET and
 * REDDIT_APPROVED=1: since the Responsible Builder Policy of Nov 2025 every API use needs Reddit's approval, and
 * commercial use a written one).
 *
 * OAuth client credentials (application-only, no user login) → `GET https://oauth.reddit.com/search`. Authors are
 * pseudonymised; the link is the handle-free https://www.reddit.com/comments/<id>/. NSFW posts are dropped.
 */
import type { NormalizedPost, PostAdapter } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readJson, request, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { keepHandle, socialPublisher } from './accounts.js'
import { inWindow, makePost, matchKeyword, newestFirst } from './post.js'
import { cleanSnippet, cleanTitle, guessLang, maskHandle, num, parseDate, socialReach } from './util.js'

/** Reddit's own mention form 'u/name' is masked like an @handle */
export const maskRedditUsers = (s: string): string => s.replace(/(^|[^A-Za-z0-9_/])\/?u\/([A-Za-z0-9_-]{3,20})/g, (_m, pre: string, h: string) => `${pre}u/${maskHandle(h)}`)

export const REDDIT_SPEC: AdapterSpec = {
  id: 'reddit',
  platform: 'forum',
  label: { id: 'Reddit', en: 'Reddit' },
  requires: {
    env: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
    approvalEnv: 'REDDIT_APPROVED',
    approval: {
      id: 'Menunggu persetujuan Reddit (Responsible Builder Policy; pemakaian komersial butuh persetujuan tertulis)',
      en: 'Waiting for Reddit’s approval (Responsible Builder Policy; commercial use needs written approval)',
    },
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
  alternative: { id: 'Forum lokal lewat RSS (belum ditemukan yang layak)', en: 'Local forums via RSS (none suitable found yet)' },
}

export const REDDIT_TOKEN_URL = 'https://www.reddit.com/api/v1/access_token'
export const REDDIT_SEARCH_URL = 'https://oauth.reddit.com/search'
const MAX_TERMS = 3

interface RedditChild {
  kind?: string
  data?: { id?: string; title?: string; selftext?: string; author?: string; created_utc?: number; score?: number; num_comments?: number; over_18?: boolean; subreddit?: string }
}

export function createRedditAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(REDDIT_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(REDDIT_SPEC, opts)
  let token: { value: string; until: number } | null = null

  async function accessToken(ctx: Parameters<PostAdapter['search']>[1]): Promise<string> {
    if (token && token.until > ctx.now() + 60_000) return token.value
    const basic = Buffer.from(`${(env.REDDIT_CLIENT_ID ?? '').trim()}:${(env.REDDIT_CLIENT_SECRET ?? '').trim()}`).toString('base64')
    const res = await request(ctx, REDDIT_TOKEN_URL, {
      timeoutMs,
      method: 'POST',
      headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: 'grant_type=client_credentials',
    })
    const j = await readJson<{ access_token?: string; expires_in?: number }>(res)
    if (!j.access_token) throw new AdapterError('blocked', 'Reddit gave no access token')
    token = { value: j.access_token, until: ctx.now() + (j.expires_in ?? 3600) * 1000 }
    return token.value
  }

  return {
    ...baseFields(REDDIT_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const bearer = await accessToken(ctx)
        const now = ctx.now()
        const since = Date.parse(q.since)
        const t = !Number.isFinite(since) || now - since <= 86_400_000 ? 'day' : now - since <= 7 * 86_400_000 ? 'week' : 'month'
        const terms = (q.terms.length ? q.terms : q.keywords.map((k) => ({ keyword: k, q: k }))).slice(0, MAX_TERMS)
        const out: NormalizedPost[] = []
        for (const term of terms) {
          const p = new URLSearchParams({ q: term.q, sort: 'new', t, limit: String(Math.min(100, Math.max(1, q.limit))), type: 'link', raw_json: '1' })
          const res = await request(ctx, `${REDDIT_SEARCH_URL}?${p.toString()}`, { timeoutMs, headers: { authorization: `Bearer ${bearer}`, accept: 'application/json' } })
          const json = await readJson<{ data?: { children?: RedditChild[] } }>(res)
          for (const c of json.data?.children ?? []) {
            const d = c.data
            if (c.kind !== 't3' || !d?.id || !/^[a-z0-9]+$/i.test(d.id) || d.over_18) continue
            const ms = parseDate(d.created_utc ?? null)
            if (!inWindow(ms, q, now)) continue
            const keep = keepHandle('forum', q.region)
            const title = cleanTitle(maskRedditUsers(d.title ?? ''), keep)
            const snippet = cleanSnippet(maskRedditUsers(d.selftext ?? ''), keep)
            const who = socialPublisher(ctx, 'forum', d.author ?? '', q.region)
            const likes = num(d.score)
            const comments = num(d.num_comments)
            out.push(
              makePost(ctx, {
                adapterId: 'reddit',
                platform: 'forum',
                url: `https://www.reddit.com/comments/${d.id}/`,
                publisher: who.publisher,
                publisherKind: who.publisherKind,
                title,
                snippet,
                lang: guessLang(`${title ?? ''} ${snippet}`),
                publishedMs: ms,
                engagement: { likes, comments, shares: 0, views: 0 },
                reach: socialReach(likes, comments, 0),
                reachEstimated: true,
                matchedKeyword: matchKeyword(`${title ?? ''} ${snippet}`, q) ?? term.keyword,
                region: q.region,
                aiOptOut: false,
              }),
            )
          }
        }
        return newestFirst(out, q.limit)
      }),
  }
}
