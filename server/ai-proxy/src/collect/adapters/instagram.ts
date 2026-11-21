/**
 * collect/adapters/instagram.ts — Instagram Graph API hashtag search (belum live until INSTAGRAM_ACCESS_TOKEN,
 * INSTAGRAM_USER_ID and INSTAGRAM_APPROVED=1: Instagram Public Content Access needs App Review and business
 * verification).
 *
 * `ig_hashtag_search` → `/{hashtag-id}/recent_media` (last 24 h only, ≤ 50 per page, `username` cannot be
 * requested). At most 30 unique hashtags per 7 days: a new hashtag beyond that is skipped. The author is unknown,
 * so each post is published as a citizen pseudonym; the link is the handle-free https://www.instagram.com/p/<code>/.
 * The token travels in the Authorization header.
 */
import type { NormalizedPost, PostAdapter } from '../types.js'
import { AdapterError } from './errors.js'
import { POLL, TYPICAL, Tracker, baseFields, readJson, request, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { keepHandle } from './accounts.js'
import { inWindow, makePost, mentionsPlace, newestFirst } from './post.js'
import { cleanSnippet, guessLang, normText, num, parseDate, socialReach } from './util.js'

export const INSTAGRAM_SPEC: AdapterSpec = {
  id: 'instagram',
  platform: 'instagram',
  label: { id: 'Instagram', en: 'Instagram' },
  requires: {
    env: ['INSTAGRAM_ACCESS_TOKEN', 'INSTAGRAM_USER_ID'],
    approvalEnv: 'INSTAGRAM_APPROVED',
    approval: {
      id: 'Menunggu Meta App Review untuk Instagram Public Content Access dan verifikasi bisnis',
      en: 'Waiting for Meta App Review of Instagram Public Content Access and business verification',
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
  alternative: { id: 'Berita lokal (RSS) yang mengutip unggahan publik', en: 'Local news (RSS) quoting public posts' },
}

/** Graph API version (META_GRAPH_VERSION overrides) */
export const graphBase = (env: Env): string => `https://graph.facebook.com/${(env.META_GRAPH_VERSION ?? '').trim() || 'v23.0'}`
export const IG_HASHTAGS_PER_7D = 30
const WEEK = 7 * 86_400_000

interface IgMedia {
  id?: string
  caption?: string
  media_type?: string
  permalink?: string
  timestamp?: string
  like_count?: number
  comments_count?: number
}

/** keyword → hashtag: 'jalan rusak' → 'jalanrusak' (letters and digits only) */
export const hashtagOf = (keyword: string): string => normText(keyword).replace(/\s+/g, '')

/** handle-free permalink https://www.instagram.com/p/<code>/ ; null for any other shape */
export function instagramUrl(permalink: string | undefined): string | null {
  const code = permalink?.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)\/?/)?.[1]
  return code ? `https://www.instagram.com/p/${code}/` : null
}

export function createInstagramAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(INSTAGRAM_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(INSTAGRAM_SPEC, opts)
  /** hashtag → first use (epoch ms) within the rolling 7 days */
  const used = new Map<string, number>()
  const hashIds = new Map<string, string>()
  return {
    ...baseFields(INSTAGRAM_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const token = (env.INSTAGRAM_ACCESS_TOKEN ?? '').trim()
        const userId = (env.INSTAGRAM_USER_ID ?? '').trim()
        const headers = { authorization: `Bearer ${token}`, accept: 'application/json' }
        const base = graphBase(env)
        const now = ctx.now()
        for (const [h, at] of used) if (at < now - WEEK) used.delete(h)
        const tags = [...new Set(q.keywords.map(hashtagOf).filter((t) => t.length >= 3))].slice(0, 5)
        const allowed = tags.filter((t) => used.has(t) || used.size < IG_HASHTAGS_PER_7D)
        if (!allowed.length) throw new AdapterError('quota', 'Instagram: 30 unique hashtags per 7 days reached')
        const out: NormalizedPost[] = []
        for (const tag of allowed) {
          if (!used.has(tag)) used.set(tag, now)
          tracker.quotaLeft = IG_HASHTAGS_PER_7D - used.size
          let hid = hashIds.get(tag)
          if (!hid) {
            const r = await request(ctx, `${base}/ig_hashtag_search?${new URLSearchParams({ user_id: userId, q: tag }).toString()}`, { timeoutMs, headers })
            hid = (await readJson<{ data?: { id?: string }[] }>(r)).data?.[0]?.id
            if (!hid) continue
            hashIds.set(tag, hid)
          }
          const mp = new URLSearchParams({ user_id: userId, fields: 'id,caption,media_type,permalink,timestamp,like_count,comments_count', limit: String(Math.min(50, Math.max(1, q.limit))) })
          const mr = await request(ctx, `${base}/${encodeURIComponent(hid)}/recent_media?${mp.toString()}`, { timeoutMs, headers })
          for (const m of (await readJson<{ data?: IgMedia[] }>(mr)).data ?? []) {
            const url = instagramUrl(m.permalink)
            if (!url || !m.id || !m.caption) continue
            if (!mentionsPlace(m.caption, q)) continue
            const ms = parseDate(m.timestamp ?? null)
            if (!inWindow(ms, q, now)) continue
            const snippet = cleanSnippet(m.caption, keepHandle('instagram', q.region))
            const likes = num(m.like_count)
            const comments = num(m.comments_count)
            out.push(
              makePost(ctx, {
                adapterId: 'instagram',
                platform: 'instagram',
                url,
                // the API gives no author: a pseudonym per post, never an account name
                publisher: ctx.pseudonym('instagram', `media:${m.id}`),
                publisherKind: 'warga',
                title: null,
                snippet,
                lang: guessLang(snippet),
                publishedMs: ms,
                engagement: { likes, comments, shares: 0, views: 0 },
                reach: socialReach(likes, comments, 0),
                reachEstimated: true,
                matchedKeyword: q.keywords.find((k) => hashtagOf(k) === tag) ?? tag,
                region: q.region,
                aiOptOut: false,
                video: m.media_type === 'VIDEO',
                photo: m.media_type !== 'VIDEO',
              }),
            )
          }
        }
        return newestFirst(out, q.limit)
      }),
  }
}
