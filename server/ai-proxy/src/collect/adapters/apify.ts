/**
 * collect/adapters/apify.ts — Apify TikTok scraper actor. OFF: scraping a platform without the platform's
 * permission carries a HIGH terms-of-service risk and costs per result ($1.70 per 1 000, tahap12-sumber.md §2).
 * Live only with APIFY_TOKEN AND APIFY_OWNER_APPROVED=1, the owner's WRITTEN approval of that risk and cost
 * (decision #24), and inside the $2/day cap (the cost of the maximum item count is reserved before the call).
 *
 * Authors are pseudonymised; the link is TikTok's handle-free embed form https://www.tiktok.com/embed/v2/<id>.
 * Only text, counts and the link are kept: no video, no cover image.
 */
import type { NormalizedPost, PostAdapter } from '../types.js'
import { POLL, Tracker, baseFields, readJson, request, reserveOrThrow, timeoutFor } from './base.js'
import type { AdapterOptions, AdapterSpec, Env } from './base.js'
import { keepHandle, socialPublisher } from './accounts.js'
import { inWindow, makePost, matchKeyword, mentionsPlace, newestFirst } from './post.js'
import { cleanSnippet, guessLang, num, parseDate } from './util.js'

export const APIFY_SPEC: AdapterSpec = {
  id: 'apify',
  platform: 'tiktok',
  label: { id: 'TikTok lewat Apify', en: 'TikTok via Apify' },
  requires: {
    env: ['APIFY_TOKEN'],
    approvalEnv: 'APIFY_OWNER_APPROVED',
    approval: {
      id: 'Dimatikan: butuh persetujuan tertulis pemilik atas risiko ToS (scraping tanpa izin platform) dan biaya',
      en: 'Off: needs the owner’s written approval of the terms-of-service risk (scraping without platform permission) and the cost',
    },
  },
  availabilityWhenReady: 'live-dengan-key',
  notReady: 'mati',
  pollEveryMs: POLL.social,
  minIntervalMs: 5000,
  typicalMs: 30_000,
  costUsd: 0.0017,
  costUnit: 'item',
  storage: 'persist',
  timeoutMs: 120_000,
  alternative: { id: 'Berita lokal (RSS) yang mengutip video TikTok publik', en: 'Local news (RSS) quoting public TikTok videos' },
}

export const APIFY_ACTOR_URL = 'https://api.apify.com/v2/acts/clockworks~tiktok-scraper/run-sync-get-dataset-items'
const PER_CALL = 20

interface ApifyItem {
  id?: string
  text?: string
  createTimeISO?: string
  authorMeta?: { name?: string; verified?: boolean }
  playCount?: number
  diggCount?: number
  commentCount?: number
  shareCount?: number
  videoMeta?: { duration?: number }
}

export function createApifyAdapter(env: Env, opts: AdapterOptions = {}): PostAdapter {
  const tracker = new Tracker(APIFY_SPEC, env, opts.now ?? Date.now)
  const timeoutMs = timeoutFor(APIFY_SPEC, opts)
  return {
    ...baseFields(APIFY_SPEC),
    kind: 'post',
    status: () => tracker.status(),
    search: (q, ctx) =>
      tracker.run(ctx, async () => {
        const n = Math.min(PER_CALL, Math.max(1, q.limit))
        const queries = q.keywords.slice(0, 3).map((k) => `${k} ${q.placeTerms[0] ?? q.region}`)
        const maxItems = n * queries.length
        reserveOrThrow(ctx, APIFY_SPEC, APIFY_SPEC.costUsd * maxItems, maxItems)
        const res = await request(ctx, `${APIFY_ACTOR_URL}?${new URLSearchParams({ timeout: '90', maxItems: String(maxItems) }).toString()}`, {
          timeoutMs,
          method: 'POST',
          headers: { authorization: `Bearer ${(env.APIFY_TOKEN ?? '').trim()}`, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ searchQueries: queries, resultsPerPage: n, searchSection: '/video', shouldDownloadVideos: false, shouldDownloadCovers: false }),
        })
        const items = await readJson<ApifyItem[]>(res)
        const now = ctx.now()
        const out: NormalizedPost[] = []
        for (const it of Array.isArray(items) ? items : []) {
          if (!it.id || !/^[0-9]+$/.test(it.id) || !it.text) continue
          if (!mentionsPlace(it.text, q)) continue
          const ms = parseDate(it.createTimeISO ?? null)
          if (!inWindow(ms, q, now)) continue
          const who = socialPublisher(ctx, 'tiktok', it.authorMeta?.name ?? '', q.region)
          const snippet = cleanSnippet(it.text, keepHandle('tiktok', q.region))
          const views = num(it.playCount)
          const likes = num(it.diggCount)
          const comments = num(it.commentCount)
          const shares = num(it.shareCount)
          const draft: Parameters<typeof makePost>[1] = {
            adapterId: 'apify',
            platform: 'tiktok',
            url: `https://www.tiktok.com/embed/v2/${it.id}`,
            publisher: who.publisher,
            publisherKind: who.publisherKind,
            title: null,
            snippet,
            lang: guessLang(snippet),
            publishedMs: ms,
            engagement: { likes, comments, shares, views },
            reach: Math.max(views, 50),
            reachEstimated: !views,
            matchedKeyword: matchKeyword(snippet, q) ?? q.keywords[0] ?? '',
            region: q.region,
            aiOptOut: false,
            video: true,
          }
          if (it.videoMeta?.duration) draft.durationSec = it.videoMeta.duration
          out.push(makePost(ctx, draft))
        }
        return newestFirst(out, q.limit)
      }),
  }
}
