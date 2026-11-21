/**
 * collect/routes.ts — /api/radar/* on the Node entry (contract §4.4, §4.5).
 *
 *   GET  /api/radar/health           RadarHealth (no auth)
 *   GET  /api/radar/sources/health   SourcesHealth, all 14 adapters with honest states (no auth)
 *   GET  /api/radar/snapshot?region= RadarSnapshot (presenter token, or public_ok cache when RADAR_PUBLIC_CACHE=1)
 *   GET  /api/radar/stream?region=   SSE of new items (same access as snapshot; public = public_ok only)
 *   GET  /api/radar/stream?jobId=    SSE of one presenter search job (hello, results, source_status, done)
 *   GET  /api/radar/stories/:id      StoryDetail
 *   POST /api/radar/search           presenter → 202 SearchAccepted
 *   POST /api/radar/review           presenter → the only path to hoaxLabel
 *   POST /api/radar/erase            presenter → UU PDP erasure
 *
 * Every non-2xx answer is a RadarErrorBody. The presenter token rides in `Authorization: Bearer …`, never in a URL.
 */
import type { Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import { z } from 'zod'
import type { AppEnv, RadarHost } from '../app.js'
import { hashIp } from '../log.js'
import type {
  HelloEvent,
  Platform,
  RadarErrorBody,
  RadarErrorCode,
  RadarHealth,
  RadarSnapshot,
  RegionId,
  SearchAccepted,
  SourcesHealth,
  StoryDetail,
} from './types.js'
import { dayWib, isoWib, parseIso } from './canon.js'
import { toPostWire } from './store.js'
import type { RadarStore } from './store.js'
import type { Collector } from './scheduler.js'
import type { CostLedger } from './cost.js'
import type { Hub } from './sse.js'
import { lastEventId, sseResponse } from './sse.js'
import type { Presenter } from './presenter.js'
import { WindowLimiter } from './presenter.js'
import { erase, forgetDeleted } from './retention.js'

export interface RadarRuntime {
  mode: 'live' | 'mock'
  regions: RegionId[]
  publicCache: boolean
  retentionDays: number
  now: () => number
  presenter: Presenter
  /** resolves once adapters and plug-ins are loaded; rejects when the store failed */
  ready: Promise<{ collector: Collector; store: RadarStore; hub: Hub; cost: CostLedger }>
  health: () => Promise<RadarHealth>
  log: (msg: string, extra?: Record<string, unknown>) => void
}

const REGIONS = ['bojonegoro', 'bandung', 'padang'] as const
const PLATFORMS = ['web', 'news', 'youtube', 'tiktok', 'instagram', 'threads', 'x', 'facebook', 'forum'] as const
const RETRYABLE = new Set([429, 500, 502, 503, 504])
export const MAX_PUBLIC_STREAMS = 20
/** open public streams per client (IP hash), so one client cannot hold every slot */
export const MAX_PUBLIC_STREAMS_PER_IP = 3
/** a public stream ends after this long; the client reopens it (and gets the buffer again) */
export const PUBLIC_STREAM_LIFETIME_MS = 30 * 60_000
const SNAPSHOT_WINDOW_MS = 24 * 3600_000
const STORY_WINDOW_MS = 72 * 3600_000
const MAX_SINCE_MS = 7 * 86_400_000

const SearchSchema = z.object({
  keywords: z.array(z.string().trim().min(2).max(60)).min(1).max(10),
  region: z.enum(REGIONS),
  since: z.string().max(40).optional(),
  platforms: z.array(z.enum(PLATFORMS)).max(PLATFORMS.length).optional(),
})
const ReviewSchema = z.object({
  storyId: z.string().regex(/^ST-[a-z0-9-]+$/).max(80),
  status: z.enum(['perlu-verifikasi', 'ditinjau-humas']),
  factCheckId: z.string().regex(/^FC-[a-z0-9]+$/).max(40).optional(),
  note: z.string().max(500).optional(),
})
const EraseSchema = z.object({ url: z.string().min(8).max(2000) })

const issuesOf = (e: z.ZodError) => e.issues.slice(0, 8).map((i) => `${i.path.map(String).join('.') || '(root)'}: ${i.message}`)

export function fail(c: Context, status: ContentfulStatusCode, code: RadarErrorCode, message: string, issues?: string[]): Response {
  const body: RadarErrorBody = { error: { code, message, retryable: RETRYABLE.has(status), ...(issues ? { issues } : {}) } }
  return c.json(body, status)
}

export function registerRadarRoutes(app: Hono<AppEnv>, rt: RadarRuntime, host: RadarHost): void {
  const reads = new WindowLimiter(240, 60_000, rt.now)
  const searches = new WindowLimiter(6, 10 * 60_000, rt.now)
  let publicStreams = 0
  const streamsPerIp = new Map<string, number>()
  const ipOf = (c: Context) => hashIp(host.clientIp(c))
  const isRegion = (r: string | undefined): r is RegionId => (REGIONS as readonly string[]).includes(r ?? '')

  type Access = { presenter: boolean } | Response
  /** presenter token → presenter; no token → public when allowed (`publicOk`), else 403 / 401 */
  const access = (c: Context, publicOk: boolean): Access => {
    const r = rt.presenter.check(c.req.header('authorization'), ipOf(c))
    if (r === 'ok') return { presenter: true }
    if (r === 'limited') {
      c.header('Retry-After', String(rt.presenter.retryAfterSec()))
      return fail(c, 429, 'rate_limited', 'Too many wrong presenter tokens; try again later.')
    }
    if (r === 'bad') return fail(c, 401, 'unauthorized', 'Presenter token is not valid.')
    if (publicOk && rt.publicCache) return { presenter: false }
    return publicOk ? fail(c, 403, 'unauthorized', 'Live data needs the presenter token on this server.') : fail(c, 401, 'unauthorized', 'Presenter token required.')
  }
  const readLimit = (c: Context): Response | null => {
    const h = reads.hit(ipOf(c))
    if (h.ok) return null
    c.header('Retry-After', String(h.retryAfterSec))
    return fail(c, 429, 'rate_limited', 'Too many requests.')
  }
  const core = async (c: Context) => {
    try {
      return await rt.ready
    } catch {
      return fail(c, 503, 'store_error', 'The radar store is not available.')
    }
  }
  const json = async (c: Context): Promise<unknown> => {
    try {
      return await c.req.json()
    } catch {
      return undefined
    }
  }
  const hello = (region: RegionId, jobId: string | null): string => {
    const now = rt.now()
    const payload: HelloEvent = { mode: rt.mode, region, jobId, serverTime: isoWib(now), timeMap: { day: dayWib(now), offsetMin: 420, origin: 'live' } }
    return `event: hello\ndata: ${JSON.stringify(payload)}\n\n`
  }
  const post = bodyLimit({ maxSize: 16 * 1024, onError: (c) => fail(c, 400, 'invalid_request', 'Body over 16 KB.') })

  /* ---------------------------------------------------------------- health */

  app.get('/api/radar/health', async (c) => c.json(await rt.health()))

  app.get('/api/radar/sources/health', async (c) => {
    const lim = readLimit(c)
    if (lim) return lim
    const k = await core(c)
    if (k instanceof Response) return k
    const body: SourcesHealth = { mode: rt.mode, generatedAt: isoWib(rt.now()), sources: k.collector.statuses() }
    return c.json(body)
  })

  /* ---------------------------------------------------------------- snapshot / stories */

  app.get('/api/radar/snapshot', async (c) => {
    const lim = readLimit(c)
    if (lim) return lim
    const region = c.req.query('region')
    if (!isRegion(region)) return fail(c, 400, 'invalid_request', 'Unknown region.', [`region: one of ${REGIONS.join(', ')}`])
    const a = access(c, true)
    if (a instanceof Response) return a
    const k = await core(c)
    if (k instanceof Response) return k
    const now = rt.now()
    const publicOnly = !a.presenter
    const posts = k.store.listPosts({ region, sinceCollected: now - SNAPSHOT_WINDOW_MS, publicOnly, limit: 200 }).map(toPostWire)
    const stories = k.store
      .listStories(region, now - STORY_WINDOW_MS, 50)
      .map((s) => k.collector.storyFor(s.id, publicOnly))
      .filter((s): s is NonNullable<typeof s> => s !== null)
    // a post links only to a story this answer carries (an unpublished cluster has no story to open)
    const shown = new Set(stories.map((s) => s.id))
    for (const p of posts) if (p.storyId && !shown.has(p.storyId)) p.storyId = null
    const body: RadarSnapshot = { region, mode: rt.mode, serverTime: isoWib(now), posts, stories, sources: k.collector.statuses() }
    return c.json(body)
  })

  app.get('/api/radar/stories/:id', async (c) => {
    const lim = readLimit(c)
    if (lim) return lim
    const id = c.req.param('id')
    if (!/^ST-[a-z0-9-]{1,76}$/.test(id)) return fail(c, 404, 'not_found', 'Unknown story.')
    const a = access(c, true)
    if (a instanceof Response) return a
    const k = await core(c)
    if (k instanceof Response) return k
    const story = k.collector.storyFor(id, !a.presenter)
    if (!story) return fail(c, 404, 'not_found', 'Unknown story.')
    const posts = k.store
      .postsOfStory(id)
      .filter((p) => a.presenter || p.public_ok === 1)
      .map(toPostWire)
    const body: StoryDetail = { story, posts }
    return c.json(body)
  })

  /* ---------------------------------------------------------------- stream */

  app.get('/api/radar/stream', async (c) => {
    const lim = readLimit(c)
    if (lim) return lim
    const jobId = c.req.query('jobId')
    const after = lastEventId(c.req.header('last-event-id'))
    if (jobId) {
      const a = access(c, false)
      if (a instanceof Response) return a
      const k = await core(c)
      if (k instanceof Response) return k
      const job = k.collector.job(jobId)
      if (!job || !k.hub.has(`job:${jobId}`)) return fail(c, 404, 'not_found', 'Unknown or expired job.')
      const region = (k.store.getJob(jobId)?.region ?? rt.regions[0] ?? 'bojonegoro') as RegionId
      return sseResponse({ hub: k.hub, key: `job:${jobId}`, hello: hello(region, jobId), afterId: after, endOn: 'done', signal: c.req.raw.signal })
    }
    const region = c.req.query('region')
    if (!isRegion(region)) return fail(c, 400, 'invalid_request', 'Unknown region.', [`region: one of ${REGIONS.join(', ')}`])
    const a = access(c, true)
    if (a instanceof Response) return a
    const k = await core(c)
    if (k instanceof Response) return k
    const ip = ipOf(c)
    if (!a.presenter) {
      if (publicStreams >= MAX_PUBLIC_STREAMS || (streamsPerIp.get(ip) ?? 0) >= MAX_PUBLIC_STREAMS_PER_IP) {
        c.header('Retry-After', '30')
        return fail(c, 429, 'rate_limited', 'Too many open public streams.')
      }
      publicStreams++
      streamsPerIp.set(ip, (streamsPerIp.get(ip) ?? 0) + 1)
    }
    let released = false
    const release = () => {
      if (!released && !a.presenter) {
        publicStreams--
        const n = (streamsPerIp.get(ip) ?? 1) - 1
        if (n > 0) streamsPerIp.set(ip, n)
        else streamsPerIp.delete(ip)
      }
      released = true
    }
    return sseResponse({
      hub: k.hub,
      key: `${a.presenter ? 'all' : 'pub'}:${region}`,
      hello: hello(region, null),
      afterId: after,
      signal: c.req.raw.signal,
      ...(a.presenter ? {} : { maxLifetimeMs: PUBLIC_STREAM_LIFETIME_MS }),
      onClose: release,
    })
  })

  /* ---------------------------------------------------------------- presenter actions */

  app.post('/api/radar/search', post, async (c) => {
    const a = access(c, false)
    if (a instanceof Response) return a
    const parsed = SearchSchema.safeParse(await json(c))
    if (!parsed.success) return fail(c, 400, 'invalid_request', 'Request failed validation.', issuesOf(parsed.error))
    const req = parsed.data
    const now = rt.now()
    let since = now - 24 * 3600_000
    if (req.since !== undefined) {
      const t = parseIso(req.since)
      if (t === null) return fail(c, 400, 'invalid_request', 'Request failed validation.', ['since: not an ISO date-time'])
      if (t < now - MAX_SINCE_MS) return fail(c, 400, 'invalid_request', 'Request failed validation.', ['since: at most 7 days back'])
      since = Math.min(t, now)
    }
    const k = await core(c)
    if (k instanceof Response) return k
    if (k.collector.runningJob()) return fail(c, 409, 'job_busy', 'A search is still running.')
    const plan = k.collector.jobAdapters(req.platforms)
    // budget_exhausted: every live POST source is paid and capped (fact-check feeds return no posts)
    const postRun = plan.run.filter((x) => x.kind === 'post')
    const anyFree = postRun.some((x) => x.costUsd <= 0)
    if (postRun.length && !anyFree && postRun.every((x) => !k.cost.canAfford(x.id, x.costUsd))) {
      return fail(c, 429, 'budget_exhausted', 'Every paid source reached its cost cap and no free source is live.')
    }
    const lim = searches.hit('presenter')
    if (!lim.ok) {
      c.header('Retry-After', String(lim.retryAfterSec))
      return fail(c, 429, 'rate_limited', 'At most 6 searches per 10 minutes.')
    }
    const keywords = [...new Set(req.keywords.map((s) => s.replace(/\s+/g, ' ').trim()))]
    const job = k.collector.startJob({ region: req.region, keywords, since, ...(req.platforms ? { platforms: req.platforms as Platform[] } : {}) })
    rt.log('search', { region: req.region, keywords: keywords.length, adapters: job.adapters.length })
    const body: SearchAccepted = {
      jobId: job.jobId,
      startedAt: isoWib(job.startedAt),
      adapters: job.adapters,
      streamUrl: `/api/radar/stream?jobId=${encodeURIComponent(job.jobId)}`,
    }
    return c.json(body, 202)
  })

  app.post('/api/radar/review', post, async (c) => {
    const a = access(c, false)
    if (a instanceof Response) return a
    const parsed = ReviewSchema.safeParse(await json(c))
    if (!parsed.success) return fail(c, 400, 'invalid_request', 'Request failed validation.', issuesOf(parsed.error))
    const r = parsed.data
    const k = await core(c)
    if (k instanceof Response) return k
    if (!k.store.getStory(r.storyId)) return fail(c, 404, 'not_found', 'Unknown story.')
    if (r.status === 'ditinjau-humas' && (!r.factCheckId || !k.store.isMatched(r.storyId, r.factCheckId))) {
      return fail(c, 400, 'invalid_request', 'A reviewed story needs a fact check already matched to it.', ['factCheckId: not matched to this story'])
    }
    k.store.addReview({ story_id: r.storyId, status: r.status, factcheck_id: r.factCheckId ?? null, note: r.note ?? null, at: rt.now() })
    const story = k.collector.rebuildStory(r.storyId) ?? k.collector.storyFor(r.storyId, false)
    if (!story) return fail(c, 404, 'not_found', 'Unknown story.')
    k.collector.publishStory(story, null)
    rt.log('review', { status: r.status, label: story.hoaxLabel })
    return c.json({ story })
  })

  app.post('/api/radar/erase', post, async (c) => {
    const a = access(c, false)
    if (a instanceof Response) return a
    const parsed = EraseSchema.safeParse(await json(c))
    if (!parsed.success) return fail(c, 400, 'invalid_request', 'Request failed validation.', issuesOf(parsed.error))
    const k = await core(c)
    if (k instanceof Response) return k
    const res = erase(k.store, parsed.data.url, rt.now())
    if (!res) return fail(c, 400, 'invalid_request', 'Request failed validation.', ['url: not an http(s) URL'])
    for (const id of res.storyIds) {
      const s = k.collector.rebuildStory(id)
      if (s) k.collector.publishStory(s, null)
    }
    // the SSE buffers must not replay the erased post (or a story version that lists it) to a new stream
    const dropped = forgetDeleted(k.hub, k.store)
    k.store.checkpoint()
    rt.log('erase', { erased: res.erased, dropped })
    return c.json({ erased: res.erased })
  })
}

