/**
 * collect/adapters/index.ts — one adapter per AdapterId (contract §3 lane B). Lane A calls createAdapters(env)
 * once at boot; availability comes from env (never guessed) and each adapter keeps its own live status.
 */
import type { AdapterId, SourceAdapter } from '../types.js'
import type { AdapterOptions, Env } from './base.js'
import { createApifyAdapter } from './apify.js'
import { createBraveAdapter } from './brave.js'
import { createFacebookAdapter } from './facebook.js'
import { createFactCheckGoogleAdapter } from './factcheck-google.js'
import { createFactCheckRssAdapter } from './factcheck-rss.js'
import { createGdeltAdapter } from './gdelt.js'
import { createGoogleNewsAdapter } from './google-news.js'
import { createInstagramAdapter } from './instagram.js'
import { createRedditAdapter } from './reddit.js'
import { createRssAdapter } from './rss.js'
import { createThreadsAdapter } from './threads.js'
import { createTiktokAdapter } from './tiktok.js'
import { createXAdapter } from './x.js'
import { createYoutubeAdapter } from './youtube.js'

export type { AdapterOptions, Env } from './base.js'
export { AdapterError, isAdapterError, errorText } from './errors.js'
export { fixtureFetch, mockEnv, adapterOfUrl, defaultFixtureDir, FIXTURE_RECORDED_AT, MOCK_CATALOG, MOCK_FEEDS, MOCK_FACT_FEEDS } from './mock.js'
export { FEEDS, FACT_FEEDS, LIVE_CATALOG, feedsFor } from './feeds.js'
export type { FeedCatalog, FeedDef, FactFeedDef } from './feeds.js'
export { verdictOf } from './verdict.js'

/** the 14 adapter ids in the order of the source table */
export const ADAPTER_IDS: readonly AdapterId[] = [
  'rss',
  'gdelt',
  'factcheck-rss',
  'factcheck-google',
  'youtube',
  'brave',
  'threads',
  'instagram',
  'facebook',
  'reddit',
  'x',
  'tiktok',
  'apify',
  'google-news',
]

const FACTORIES: Record<AdapterId, (env: Env, opts: AdapterOptions) => SourceAdapter> = {
  rss: createRssAdapter,
  gdelt: createGdeltAdapter,
  'factcheck-rss': createFactCheckRssAdapter,
  'factcheck-google': createFactCheckGoogleAdapter,
  youtube: createYoutubeAdapter,
  brave: createBraveAdapter,
  threads: createThreadsAdapter,
  instagram: createInstagramAdapter,
  facebook: createFacebookAdapter,
  reddit: createRedditAdapter,
  x: createXAdapter,
  tiktok: createTiktokAdapter,
  apify: createApifyAdapter,
  'google-news': createGoogleNewsAdapter,
}

/** every adapter, in ADAPTER_IDS order */
export function createAdapters(env: Env, opts: AdapterOptions = {}): SourceAdapter[] {
  return ADAPTER_IDS.map((id) => FACTORIES[id](env, opts))
}
