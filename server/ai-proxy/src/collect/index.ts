/**
 * collect/index.ts — the Radar Isu live collector (Tahap 12), mounted ONLY by the Node/Docker entry (src/node.ts).
 *
 *   createRadar({ env })  → resolves the mode (live | mock | off, contract §4.6), opens the node:sqlite store, loads
 *                           the adapters (lane B `adapters/index.ts createAdapters(env)`) and the plug-ins (lane C
 *                           `enrich/**`, `query/**`), starts retention and the scheduler
 *   radar.mount(app, host) → registers /api/radar/* (routes.ts), or the radar:false answers when the mode is off
 *
 * Lanes B and C are loaded with a dynamic import so this core compiles and runs on its own: while a module is not
 * there, a deterministic local fallback stands in (mock mode: a small built-in fixture set; live mode: no adapters,
 * every source honestly "belum live"). Tests inject adapters, plug-ins, fetch and a frozen clock directly.
 */
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Hono } from 'hono'
import type { AppEnv, RadarHost } from '../app.js'
import { readConfig, readRadarConfig } from '../config.js'
import type { ProxyEnv, RadarConfig } from '../config.js'
import type {
  AdapterId,
  AdapterStatus,
  Bi,
  EnrichmentResult,
  FactCheckWire,
  FetchLike,
  NormalizedFactCheck,
  NormalizedPost,
  PostWire,
  RadarHealth,
  RegionId,
  SearchQuery,
  SourceAdapter,
  SourcePlatform,
  StoryWire,
} from './types.js'
import { createPseudonymizer, isoWib, postIdOf, factCheckIdOf, canonicalUrl } from './canon.js'
import { openStore } from './store.js'
import type { RadarStore } from './store.js'
import { createCost, enrichLedgerOf } from './cost.js'
import type { CostLedger, EnrichLedger } from './cost.js'
import { createHub } from './sse.js'
import type { Hub } from './sse.js'
import { createPresenter } from './presenter.js'
import { forgetDeleted, startRetention } from './retention.js'
import { createCollector, fallbackPlugins } from './scheduler.js'
import type { Collector, QueryInput, RadarPlugins, StoryReview } from './scheduler.js'
import { ALL_ADAPTER_IDS, healthOff, healthOn } from './health.js'
import { fail, registerRadarRoutes } from './routes.js'
import type { RadarRuntime } from './routes.js'

export type { RadarPlugins, StoryReview, QueryInput } from './scheduler.js'
export type { EnrichLedger } from './cost.js'

export interface RadarOptions {
  env: ProxyEnv
  /** injected adapters (tests); default lane B's createAdapters(env) */
  adapters?: SourceAdapter[]
  /** injected plug-ins (tests); missing ones come from lane C, then from the local fallback */
  plugins?: Partial<RadarPlugins>
  /** network for the adapters; default global fetch (live) or lane B's fixture fetch (mock) */
  fetch?: FetchLike
  now?: () => number
  /** background scheduler (default RADAR_POLL) */
  poll?: boolean
  /** mock mode without the scheduler: one collection pass at boot (default true) */
  bootCollect?: boolean
  log?: (msg: string, extra?: Record<string, unknown>) => void
}

export interface Radar {
  cfg: RadarConfig
  mode: RadarConfig['mode']
  ready: Promise<{ collector: Collector; store: RadarStore; hub: Hub; cost: CostLedger }>
  health: () => Promise<RadarHealth>
  mount: (app: Hono<AppEnv>, host: RadarHost) => void
  close: () => void
}

/** the Node entry's AppOptions.mountRadar */
export function mountRadar(app: Hono<AppEnv>, env: ProxyEnv, host: RadarHost, opts: Omit<RadarOptions, 'env'> = {}): Radar {
  const radar = createRadar({ ...opts, env })
  radar.mount(app, host)
  return radar
}

export function createRadar(o: RadarOptions): Radar {
  const cfg = readRadarConfig(o.env)
  const now = o.now ?? Date.now
  const silent = o.env.LOG_LEVEL === 'silent'
  const log =
    o.log ??
    ((msg: string, extra?: Record<string, unknown>) => {
      if (!silent) console.log(JSON.stringify({ ts: new Date().toISOString(), svc: 'radar', msg, ...extra }))
    })

  if (cfg.mode === 'off') {
    log('radar_off', { reason: cfg.reason })
    const health = async () => healthOff(cfg.reason ?? 'disabled', now())
    const offReady: Radar['ready'] = Promise.reject(new Error('radar off'))
    offReady.catch(() => {})
    return {
      cfg,
      mode: 'off',
      ready: offReady,
      health,
      mount: (app) => {
        app.get('/api/radar/health', async (c) => c.json(await health()))
        app.all('/api/radar/*', (c) => fail(c, 503, 'radar_off', 'The live radar is not enabled on this server.'))
      },
      close: () => {},
    }
  }
  const mode = cfg.mode
  if (cfg.presenterTokenTooShort) log('presenter_off', { reason: 'RADAR_PRESENTER_TOKEN shorter than 24 characters' })
  if (cfg.userAgentRejected) log('user_agent_rejected', { using: cfg.userAgent })

  const presenter = createPresenter(cfg.presenterToken, now)
  let storeError = false
  let closed = false
  let stopRetention = () => {}
  let collectorRef: Collector | null = null
  let storeRef: RadarStore | null = null

  const ready = (async () => {
    let store: RadarStore
    try {
      store = openStore(cfg.dbPath)
    } catch (e) {
      storeError = true
      log('store_error', { error: (e as Error).name, message: String((e as Error).message).slice(0, 200) })
      throw e
    }
    storeRef = store
    const cost = createCost(store, { dailyUsdCap: cfg.dailyUsdCap, braveMonthlyUsdCap: cfg.braveMonthlyUsdCap, enrichDailyTokens: cfg.enrichDailyTokens }, now)
    const hub = createHub(300, { now })
    const laneB = o.adapters ? null : await loadLaneB(log)
    // mock mode: lane B's placeholder keys make the key-gated sources with fixtures ready; live mode: the real env only
    const adapterEnv: ProxyEnv = mode === 'mock' && laneB?.mockEnv ? { ...o.env, ...laneB.mockEnv() } : o.env
    // mock mode reads the fictional outlet catalog (MOCK_CATALOG), so synthetic items never carry a real outlet's name
    const adapterOpts = mode === 'mock' && laneB?.mockCatalog ? { catalog: laneB.mockCatalog } : {}
    const adapters = withPlaceholders(o.adapters ?? laneB?.createAdapters?.(adapterEnv, adapterOpts) ?? (mode === 'mock' ? fallbackMockAdapters() : []))
    if (!o.adapters && !laneB?.createAdapters) log('adapters_missing', { mode, using: mode === 'mock' ? 'built-in mock set' : 'none' })
    const fetchImpl: FetchLike =
      o.fetch ??
      (mode === 'live'
        ? (input, init) => fetch(input, init)
        : laneB?.fixtureFetch
          ? overlayFetch(laneB.fixtureFetch(path.join(fixturesDir(), 'demo'), { now }), laneB.fixtureFetch(fixturesDir(), { now }))
          : async () => {
              throw Object.assign(new Error('mock mode has no network'), { code: 'network' })
            })
    const plugins = await resolvePlugins(o.plugins, o.env, mode, enrichLedgerOf(cost), log)
    const collector = createCollector({
      store,
      cost,
      hub,
      adapters,
      plugins,
      mode,
      regions: cfg.regions,
      env: adapterEnv,
      userAgent: cfg.userAgent,
      fetch: fetchImpl,
      now,
      log,
      pseudonymizer: createPseudonymizer(cfg.salt),
      mockFail: cfg.mockFail,
      pollPaid: cfg.pollPaid,
    })
    collectorRef = collector
    if (closed) throw new Error('closed')
    if (plugins.seed) {
      try {
        const since = now() - cfg.retentionDays * 86_400_000
        plugins.seed(cfg.regions.flatMap((r) => store.listStories(r, since, 1000)).map((row) => collector.storyFor(row.id, false)).filter((s): s is StoryWire => s !== null))
      } catch (e) {
        log('seed_failed', { error: (e as Error).name })
      }
    }
    stopRetention = startRetention(store, {
      now,
      retentionDays: cfg.retentionDays,
      log,
      onPurged: (r) => {
        plugins.prune?.(now() - cfg.retentionDays * 86_400_000)
        for (const id of r.touched) {
          const s = collector.rebuildStory(id)
          if (s) collector.publishStory(s, null)
        }
        if (r.posts || r.stories) forgetDeleted(hub, store)
        store.checkpoint()
      },
    }).stop
    const poll = o.poll ?? cfg.poll
    if (poll) collector.start({ initialDelayMs: () => (mode === 'mock' ? 0 : 2_000 + Math.round(Math.random() * 8_000)) })
    else if (mode === 'mock' && (o.bootCollect ?? true)) void collector.pollOnce().catch((e) => log('boot_collect_failed', { error: (e as Error).name }))
    log('radar_on', { mode, regions: cfg.regions, adapters: adapters.length, live: adapters.filter(collector.isLive).length, plugins: plugins.source, presenter: presenter.enabled, publicCache: cfg.publicCache, db: cfg.dbPath === ':memory:' ? 'memory' : 'file' })
    return { collector, store, hub, cost }
  })()
  ready.catch(() => {})

  const health = async (): Promise<RadarHealth> => {
    if (storeError) return healthOff('store-error', now())
    try {
      const k = await ready
      return healthOn({
        mode,
        presenter: presenter.enabled,
        publicCache: cfg.publicCache,
        regions: cfg.regions,
        sources: k.collector.statuses(),
        lastCollectedAt: k.store.newestCollectedAt(),
        retentionDays: cfg.retentionDays,
        now: now(),
      })
    } catch {
      return healthOff('store-error', now())
    }
  }

  const runtime: RadarRuntime = { mode, regions: cfg.regions, publicCache: cfg.publicCache, retentionDays: cfg.retentionDays, now, presenter, ready, health, log }
  return {
    cfg,
    mode,
    ready,
    health,
    mount: (app, host) => registerRadarRoutes(app, runtime, host),
    close: () => {
      closed = true
      collectorRef?.stop()
      stopRetention()
      try {
        storeRef?.close()
      } catch {
        /* already closed */
      }
    },
  }
}

/* ------------------------------------------------------------------ lane B / C loading */

interface LaneB {
  createAdapters?: (env: ProxyEnv, opts?: { catalog?: unknown }) => SourceAdapter[]
  /** lane B: fixtureFetch(dir, { now }) shifts the fixture dates to the clock */
  fixtureFetch?: (dir: string, opts?: { now?: () => number }) => FetchLike
  /** placeholder keys that make the key-gated sources with fixtures ready in mock mode (never real keys) */
  mockEnv?: () => Record<string, string>
  /** lane B: the fictional outlet catalog of mock mode */
  mockCatalog?: unknown
}

/** import a sibling module by path, trying .js (dist / tsx) then .ts; null when it does not exist */
async function importOptional(rel: string, log: (m: string, e?: Record<string, unknown>) => void): Promise<Record<string, unknown> | null> {
  for (const ext of ['.js', '.ts']) {
    const url = new URL(`${rel}${ext}`, import.meta.url)
    if (!existsSync(fileURLToPath(url))) continue
    try {
      return (await import(url.href)) as Record<string, unknown>
    } catch (e) {
      log('module_load_failed', { module: rel, error: (e as Error).name, message: String((e as Error).message).slice(0, 200) })
      return null
    }
  }
  return null
}

async function loadLaneB(log: (m: string, e?: Record<string, unknown>) => void): Promise<LaneB | null> {
  const idx = await importOptional('./adapters/index', log)
  const mock = await importOptional('./adapters/mock', log)
  const out: LaneB = {}
  if (typeof idx?.createAdapters === 'function') out.createAdapters = idx.createAdapters as LaneB['createAdapters']
  if (typeof mock?.fixtureFetch === 'function') out.fixtureFetch = mock.fixtureFetch as LaneB['fixtureFetch']
  if (typeof mock?.mockEnv === 'function') out.mockEnv = mock.mockEnv as LaneB['mockEnv']
  if (mock?.MOCK_CATALOG && typeof mock.MOCK_CATALOG === 'object') out.mockCatalog = mock.MOCK_CATALOG
  return out.createAdapters || out.fixtureFetch ? out : null
}

/**
 * mock mode: the synthetic demo overlay (test/fixtures/demo, one Story cluster per region) answers first; anything
 * it does not have (404) comes from the normal fixtures. Failures (RADAR_MOCK_FAIL) are applied by the collector.
 */
function overlayFetch(first: FetchLike, then: FetchLike): FetchLike {
  return async (input, init) => {
    const r = await first(input, init)
    return r.status === 404 ? then(input, init) : r
  }
}

/** server/ai-proxy/test/fixtures from src/collect (tsx) or dist/src/collect (built) */
function fixturesDir(): string {
  const here = path.dirname(fileURLToPath(import.meta.url))
  for (const up of ['../../test/fixtures', '../../../test/fixtures']) {
    const p = path.resolve(here, up)
    if (existsSync(p)) return p
  }
  return path.resolve(here, '../../test/fixtures')
}

interface LaneCEnricher {
  enrich: (posts: readonly NormalizedPost[], ctx: { factChecks: readonly NormalizedFactCheck[]; now?: number }) => Promise<EnrichmentResult[]>
  seed?: (stories: readonly StoryWire[]) => void
  prune?: (before: number) => void
  index?: { entries?: { storyKey: string; storyId: string }[] }
}

type Fn = (...args: never[]) => unknown
const fnOf = (m: Record<string, unknown> | null, ...names: string[]): Fn | null => {
  for (const n of names) if (typeof m?.[n] === 'function') return m[n] as Fn
  return null
}

/** injected → lane C → fallback, per plug-in */
async function resolvePlugins(
  injected: Partial<RadarPlugins> | undefined,
  env: ProxyEnv,
  mode: 'live' | 'mock',
  ledger: EnrichLedger,
  log: (m: string, e?: Record<string, unknown>) => void,
): Promise<RadarPlugins> {
  const fb = fallbackPlugins()
  const out: RadarPlugins = { ...fb, ...injected, source: injected ? 'injected' : 'fallback' }
  if (injected?.enrich && injected.buildStory && injected.buildQuery && injected.watchList) return out
  const used: string[] = []

  if (!injected?.enrich) {
    const m = await importOptional('./enrich/index', log)
    const create = fnOf(m, 'createEnricher')
    if (create) {
      const aiCfg = readConfig(env)
      // lane C: createEnricher(cfg, ledger, { log }) → { enrich(posts, { factChecks, now }), seed(stories), prune(before), index }
      const enricher = (create as unknown as (cfg: unknown, ledger: EnrichLedger, opts: unknown) => LaneCEnricher)(
        { ...aiCfg, radarMock: mode === 'mock' },
        ledger,
        { log },
      )
      if (enricher && typeof enricher.enrich === 'function') {
        out.enrich = (posts, factChecks) => Promise.resolve(enricher.enrich(posts, { factChecks }))
        if (typeof enricher.seed === 'function') out.seed = (stories) => enricher.seed!(stories)
        if (typeof enricher.prune === 'function') out.prune = (before) => enricher.prune!(before)
        const laneIdOf = fnOf(m, 'storyIdOf') as ((k: string) => string) | null
        out.storyIdOf = (key) => enricher.index?.entries?.find((e) => e.storyKey === key)?.storyId ?? laneIdOf?.(key) ?? fb.storyIdOf(key)
        used.push('enrich')
      }
    }
  }
  if (!injected?.buildStory) {
    const m = await importOptional('./enrich/story', log)
    const build = fnOf(m, 'buildStory')
    if (build) {
      out.buildStory = build as unknown as (p: PostWire[], f: FactCheckWire[], r: StoryReview | null) => StoryWire
      used.push('story')
    }
    const pub = fnOf(m, 'isPublishable', 'publishable', 'isStoryPublishable')
    if (pub && !injected?.isPublishable) out.isPublishable = pub as unknown as (p: readonly PostWire[]) => boolean
  }
  if (!injected?.buildQuery || !injected.watchList) {
    const m = await importOptional('./query/index', log)
    const bq = fnOf(m, 'buildQuery')
    const wl = fnOf(m, 'watchList')
    const qf = fnOf(m, 'queryFor')
    if (bq && !injected?.buildQuery) out.buildQuery = bq as unknown as (q: QueryInput) => SearchQuery
    if (wl && !injected?.watchList) out.watchList = wl as unknown as (r: RegionId) => string[]
    if (qf && !injected?.queryFor) out.queryFor = qf as unknown as (q: SearchQuery, a: AdapterId) => SearchQuery
    if (bq || wl) used.push('query')
  }
  if (used.length) out.source = `lane-c:${used.join('+')}`
  return out
}

/* ------------------------------------------------------------------ placeholders + built-in mock set */

const PLATFORM_OF: Record<AdapterId, SourcePlatform> = {
  gdelt: 'news', rss: 'news', 'factcheck-rss': 'cek-fakta', 'factcheck-google': 'cek-fakta', youtube: 'youtube', brave: 'web',
  reddit: 'forum', threads: 'threads', instagram: 'instagram', facebook: 'facebook', x: 'x', tiktok: 'tiktok', apify: 'web', 'google-news': 'news',
}
const LABEL_OF: Record<AdapterId, string> = {
  gdelt: 'GDELT DOC 2.0', rss: 'RSS penerbit', 'factcheck-rss': 'RSS cek fakta', 'factcheck-google': 'Google Fact Check Tools',
  youtube: 'YouTube Data API', brave: 'Brave Search', reddit: 'Reddit', threads: 'Threads', instagram: 'Instagram', facebook: 'Facebook',
  x: 'X', tiktok: 'TikTok', apify: 'Apify', 'google-news': 'Google News RSS',
}
const NOT_INSTALLED: Bi = { id: 'Adapter belum terpasang di server ini.', en: 'The adapter is not installed on this server.' }

function statusAdapter(id: AdapterId, over: Partial<AdapterStatus>, items?: () => (NormalizedPost | NormalizedFactCheck)[]): SourceAdapter {
  const label = { id: LABEL_OF[id], en: LABEL_OF[id] }
  const base = {
    id,
    platform: PLATFORM_OF[id],
    label,
    requires: { env: [] as string[] },
    availabilityWhenReady: (over.availability ?? 'belum-live') as AdapterStatus['availability'],
    pollEveryMs: 5 * 60_000,
    minIntervalMs: 0,
    typicalMs: 600,
    costUsd: 0,
    costUnit: 'call' as const,
    storage: 'persist' as const,
    status: (): AdapterStatus => ({
      id,
      platform: PLATFORM_OF[id],
      label,
      availability: 'belum-live',
      health: 'mati',
      latencyMs: null,
      typicalMs: 600,
      count: 0,
      lastOkAt: null,
      lastAttemptAt: null,
      reason: NOT_INSTALLED,
      ...over,
    }),
  }
  const run = async () => {
    if (!items) throw Object.assign(new Error('not installed'), { code: 'not-configured' })
    return items()
  }
  return PLATFORM_OF[id] === 'cek-fakta'
    ? { ...base, kind: 'factcheck', lookup: run as () => Promise<NormalizedFactCheck[]> }
    : { ...base, kind: 'post', search: run as () => Promise<NormalizedPost[]> }
}

/** every AdapterId appears in /sources/health; a missing adapter is an honest "belum live" row */
function withPlaceholders(adapters: SourceAdapter[]): SourceAdapter[] {
  const have = new Set(adapters.map((a) => a.id))
  return [...adapters, ...ALL_ADAPTER_IDS.filter((id) => !have.has(id)).map((id) => statusAdapter(id, {}))]
}

/**
 * Built-in mock set, used ONLY in mock mode while lane B's fixtures are not installed: a deterministic handful of
 * clearly generic test items ("Data uji"), so the client and e2e can run offline. No real outlet names.
 */
function fallbackMockAdapters(): SourceAdapter[] {
  const at = (h: number) => isoWib(Date.UTC(2026, 10, 21, h - 7, 5))
  const regions: RegionId[] = ['bojonegoro', 'bandung', 'padang']
  const items = (): NormalizedPost[] =>
    regions.flatMap((region, ri) =>
      [
        ['Contoh Media Satu', 'Tanggul di bantaran sungai dilaporkan retak, warga diminta waspada banjir'],
        ['Contoh Media Dua', 'Warga diminta waspada banjir setelah tanggul di bantaran sungai retak'],
        ['Contoh Media Tiga', 'BPBD pantau tanggul retak di bantaran sungai, warga waspada banjir susulan'],
        ['Contoh Media Satu', 'Perbaikan jalan rusak di jalur kabupaten dijadwalkan pekan depan'],
      ].map(([publisher, title], i) => {
        const url = `https://contoh-media.example/${region}/berita-${i + 1}`
        return {
          id: postIdOf(canonicalUrl(url) ?? url),
          adapterId: 'rss' as const,
          platform: 'news' as const,
          kind: 'berita' as const,
          url,
          publisher: publisher!,
          publisherKind: 'media' as const,
          title: title!,
          snippet: `${title} (data uji rekaman).`,
          lang: 'id' as const,
          publishedAt: at(6 + ri + i),
          collectedAt: at(12),
          reach: 8000,
          reachEstimated: true,
          matchedKeyword: i < 3 ? 'banjir' : 'jalan rusak',
          region,
          thumbnail: { kind: 'article' as const, motif: i < 3 ? ('banjir' as const) : ('jalan' as const), hue: 200 + i * 10, seed: ri * 10 + i },
          aiOptOut: false,
        }
      }),
    )
  const checks = (): NormalizedFactCheck[] => [
    {
      id: factCheckIdOf('https://cek-fakta.example/salah-tanggul-jebol'),
      adapterId: 'factcheck-rss',
      publisher: 'Contoh Cek Fakta',
      url: 'https://cek-fakta.example/salah-tanggul-jebol',
      title: '[SALAH] Video tanggul jebol hari ini',
      claimText: 'Video tanggul jebol hari ini',
      verdict: 'salah',
      ratingText: 'SALAH',
      lang: 'id',
      publishedAt: null,
      collectedAt: at(12),
    },
  ]
  const live = { availability: 'live-tanpa-key' as const, health: 'ok' as const }
  const reasonless = { reason: undefined }
  const rss = statusAdapter('rss', { ...live, ...reasonless }, items)
  const fc = statusAdapter('factcheck-rss', { ...live, ...reasonless }, checks)
  return [rss, fc]
}
