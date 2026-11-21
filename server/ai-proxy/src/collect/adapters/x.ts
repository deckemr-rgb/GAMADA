/**
 * collect/adapters/x.ts — X API v2 recent search. OFF by default: paid per post read ($0.005, tahap12-sumber.md
 * §2) and not approved (decision #23). Live only with X_BEARER_TOKEN AND X_ENABLED=1, inside the $2/day cap.
 *
 * The cost of the maximum number of posts a call may return is reserved BEFORE the call. Authors are
 * pseudonymised unless listed in accounts.ts or verified by X as an institution (`verified_type` government /
 * business; a paid blue check is a citizen). The link is the handle-free https://x.com/i/status/<id>.
 */
import type { NormalizedPost, PostAdapter } from '../types.js'
import { POLL, TYPICAL, Tracker, baseFields, readJson, request, reserveOrThrow, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { keepHandle, socialPublisher } from './accounts.js'
import { inWindow, makePost, matchKeyword, newestFirst } from './post.js'
import { cleanSnippet, guessLang, num, parseDate, socialReach } from './util.js'

export const X_SPEC: AdapterSpec = {
  id: 'x',
  platform: 'x',
  label: { id: 'X (Twitter)', en: 'X (Twitter)' },
  requires: {
    env: ['X_BEARER_TOKEN'],
    approvalEnv: 'X_ENABLED',
    approval: { id: 'Dimatikan: berbayar ($0,005 per post dibaca) dan belum disetujui pemilik', en: 'Off: paid ($0.005 per post read) and not approved by the owner' },
  },
  availabilityWhenReady: 'live-dengan-key',
  notReady: 'mati',
  pollEveryMs: POLL.social,
  minIntervalMs: 1000,
  typicalMs: TYPICAL.social,
  costUsd: 0.005,
  costUnit: 'item',
  storage: 'persist',
  timeoutMs: 10_000,
  alternative: { id: 'Berita lokal (RSS) yang mengutip unggahan publik', en: 'Local news (RSS) quoting public posts' },
}

export const X_SEARCH_URL = 'https://api.x.com/2/tweets/search/recent'
const MAX_TERMS = 3
/** posts per call (X minimum 10); kept small because every post read is paid */
const PER_CALL = 20

interface XTweet {
  id?: string
  text?: string
  created_at?: string
  author_id?: string
  lang?: string
  public_metrics?: { like_count?: number; reply_count?: number; retweet_count?: number; quote_count?: number; impression_count?: number }
}
interface XUser {
  id?: string
  username?: string
  name?: string
  verified_type?: string
}

export function createXAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(X_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(X_SPEC, opts)
  return {
    ...baseFields(X_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const bearer = (env.X_BEARER_TOKEN ?? '').trim()
        const now = ctx.now()
        const since = Date.parse(q.since)
        const terms = (q.terms.length ? q.terms : q.keywords.map((k) => ({ keyword: k, q: k }))).slice(0, MAX_TERMS)
        const max = Math.min(100, Math.max(10, Math.min(PER_CALL, q.limit)))
        const out: NormalizedPost[] = []
        for (const term of terms) {
          reserveOrThrow(ctx, X_SPEC, X_SPEC.costUsd * max, max)
          const p = new URLSearchParams({
            query: `${term.q} -is:retweet`.slice(0, 512),
            max_results: String(max),
            'tweet.fields': 'created_at,public_metrics,lang,author_id',
            expansions: 'author_id',
            'user.fields': 'username,name,verified_type',
          })
          // recent search covers 7 days; start_time must lie inside it
          if (Number.isFinite(since)) p.set('start_time', new Date(Math.max(since, now - 7 * 86_400_000 + 60_000)).toISOString())
          const res = await request(ctx, `${X_SEARCH_URL}?${p.toString()}`, { timeoutMs, headers: { authorization: `Bearer ${bearer}`, accept: 'application/json' } })
          const json = await readJson<{ data?: XTweet[]; includes?: { users?: XUser[] } }>(res)
          const users = new Map((json.includes?.users ?? []).map((u) => [u.id ?? '', u]))
          for (const t of json.data ?? []) {
            if (!t.id || !/^[0-9]+$/.test(t.id) || !t.text) continue
            const ms = parseDate(t.created_at ?? null)
            if (!inWindow(ms, q, now)) continue
            const u = users.get(t.author_id ?? '')
            const inst = u?.verified_type === 'government' || u?.verified_type === 'business'
            const pubOpts: { institutionVerified?: boolean; displayName?: string } = {}
            if (inst && u?.name) {
              pubOpts.institutionVerified = true
              pubOpts.displayName = u.name
            }
            const who = socialPublisher(ctx, 'x', u?.username ?? t.author_id ?? '', q.region, pubOpts)
            const snippet = cleanSnippet(t.text, keepHandle('x', q.region))
            const m = t.public_metrics ?? {}
            const likes = num(m.like_count)
            const comments = num(m.reply_count)
            const shares = num(m.retweet_count) + num(m.quote_count)
            const views = num(m.impression_count)
            out.push(
              makePost(ctx, {
                adapterId: 'x',
                platform: 'x',
                url: `https://x.com/i/status/${t.id}`,
                publisher: who.publisher,
                publisherKind: who.publisherKind,
                title: null,
                snippet,
                lang: guessLang(snippet, t.lang ?? null),
                publishedMs: ms,
                engagement: { likes, comments, shares, views },
                reach: views || socialReach(likes, comments, shares),
                reachEstimated: !views,
                matchedKeyword: matchKeyword(snippet, q) ?? term.keyword,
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
