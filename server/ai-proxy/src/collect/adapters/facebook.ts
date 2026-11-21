/**
 * collect/adapters/facebook.ts — public Facebook Pages (belum live until FACEBOOK_ACCESS_TOKEN and
 * FACEBOOK_APPROVED=1: Page Public Content Access needs App Review and business verification).
 *
 * Facebook offers no search of users' posts. The adapter reads only the posts of public Pages: the accounts.ts
 * entries for Facebook plus the page ids the owner lists in FACEBOOK_PAGE_IDS (comma list, e.g. media and
 * government pages), and keeps the posts naming a query keyword and the region. A Page that is not on the accounts
 * list is treated as a citizen account: pseudonymised, with the handle-free link https://www.facebook.com/<post id>.
 * The token travels in the Authorization header.
 */
import type { NormalizedPost, PostAdapter } from '../types.js'
import { POLL, TYPICAL, Tracker, baseFields, readJson, request, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { KNOWN_ACCOUNTS, keepHandle, socialPublisher } from './accounts.js'
import { graphBase } from './instagram.js'
import { inWindow, makePost, matchKeyword, mentionsPlace, newestFirst } from './post.js'
import { cleanSnippet, guessLang, num, parseDate, socialReach } from './util.js'

export const FACEBOOK_SPEC: AdapterSpec = {
  id: 'facebook',
  platform: 'facebook',
  label: { id: 'Facebook (Page publik)', en: 'Facebook (public Pages)' },
  requires: {
    env: ['FACEBOOK_ACCESS_TOKEN'],
    approvalEnv: 'FACEBOOK_APPROVED',
    approval: {
      id: 'Menunggu Meta App Review untuk Page Public Content Access (hanya Page publik, bukan unggahan warga)',
      en: 'Waiting for Meta App Review of Page Public Content Access (public Pages only, not citizens’ posts)',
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
  alternative: { id: 'Berita lokal (RSS); Meta Content Library hanya untuk lembaga akademik/nirlaba', en: 'Local news (RSS); Meta Content Library is for academic / non-profit bodies only' },
}

const MAX_PAGES = 10

interface FbPost {
  id?: string
  message?: string
  created_time?: string
  permalink_url?: string
  from?: { id?: string; name?: string }
  shares?: { count?: number }
  reactions?: { summary?: { total_count?: number } }
  comments?: { summary?: { total_count?: number } }
}

/** the page ids to read for a region: accounts.ts entries plus FACEBOOK_PAGE_IDS */
export function facebookPages(env: Env, region: Parameters<PostAdapter['search']>[0]['region']): string[] {
  const listed = KNOWN_ACCOUNTS.filter((a) => a.platform === 'facebook' && (a.region === null || a.region === region)).map((a) => a.handle)
  const extra = (env.FACEBOOK_PAGE_IDS ?? '').split(',').map((s) => s.trim()).filter((s) => /^[0-9A-Za-z.]{3,64}$/.test(s))
  return [...new Set([...listed, ...extra])].slice(0, MAX_PAGES)
}

export function createFacebookAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(FACEBOOK_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(FACEBOOK_SPEC, opts)
  return {
    ...baseFields(FACEBOOK_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const pages = facebookPages(env, q.region)
        if (!pages.length) {
          ctx.log('radar facebook: no public pages configured (accounts.ts / FACEBOOK_PAGE_IDS)')
          return []
        }
        const token = (env.FACEBOOK_ACCESS_TOKEN ?? '').trim()
        const base = graphBase(env)
        const now = ctx.now()
        const since = Date.parse(q.since)
        const out: NormalizedPost[] = []
        for (const page of pages) {
          const p = new URLSearchParams({
            fields: 'id,message,created_time,permalink_url,from{id,name},shares,reactions.summary(true).limit(0),comments.summary(true).limit(0)',
            limit: '25',
          })
          if (Number.isFinite(since)) p.set('since', String(Math.floor(since / 1000)))
          const res = await request(ctx, `${base}/${encodeURIComponent(page)}/posts?${p.toString()}`, { timeoutMs, headers: { authorization: `Bearer ${token}`, accept: 'application/json' } })
          for (const f of (await readJson<{ data?: FbPost[] }>(res)).data ?? []) {
            if (!f.id || !f.message || !/^[0-9_]+$/.test(f.id)) continue
            const kw = matchKeyword(f.message, q)
            if (!kw || !mentionsPlace(f.message, q)) continue
            const ms = parseDate(f.created_time ?? null)
            if (!inWindow(ms, q, now)) continue
            const who = socialPublisher(ctx, 'facebook', f.from?.id ?? page, q.region)
            const url = !who.citizen && f.permalink_url?.startsWith('https://www.facebook.com/') ? f.permalink_url : `https://www.facebook.com/${f.id}`
            const snippet = cleanSnippet(f.message, keepHandle('facebook', q.region))
            const likes = num(f.reactions?.summary?.total_count)
            const comments = num(f.comments?.summary?.total_count)
            const shares = num(f.shares?.count)
            out.push(
              makePost(ctx, {
                adapterId: 'facebook',
                platform: 'facebook',
                url,
                publisher: who.publisher,
                publisherKind: who.publisherKind,
                title: null,
                snippet,
                lang: guessLang(snippet),
                publishedMs: ms,
                engagement: { likes, comments, shares, views: 0 },
                reach: socialReach(likes, comments, shares),
                reachEstimated: true,
                matchedKeyword: kw,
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
